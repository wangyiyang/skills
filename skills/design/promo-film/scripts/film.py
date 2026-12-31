#!/usr/bin/env python3
"""从可编辑分镜和本地音轨生成有声动画。运行 doctor、demo、new 或 build -h。"""
import argparse
import json
import platform
import re
import shutil
import subprocess
import sys
import tempfile
import zipfile
from pathlib import Path
from types import SimpleNamespace

sys.dont_write_bytecode = True

import finish
import timeline
import system_voice

HERE = Path(__file__).resolve().parent
BASE = HERE.parent


def execute(args, cwd=None):
    subprocess.run(args, cwd=cwd, check=True)


def pnpm(offline):
    if shutil.which('pnpm'):
        return [shutil.which('pnpm')]
    if not offline and shutil.which('npx'):
        return [shutil.which('npx'), '--yes', 'pnpm@10.32.1']
    raise ValueError('需要 pnpm 10，或带 npx 的 Node.js 与首次联网授权')


def setup(studio, offline):
    args = pnpm(offline) + ['install','--frozen-lockfile','--ignore-scripts']
    if offline:
        args.append('--offline')
    execute(args, cwd=studio)


def check_env(offline=False):
    print(f'{platform.system()} {platform.machine()} / Python {sys.version.split()[0]}')
    if sys.version_info < (3, 9):
        raise ValueError('需要 Python 3.9 或更高版本')
    missing = []
    for name in ['node','ffmpeg','ffprobe']:
        if not shutil.which(name):
            missing.append(name)
            continue
        flag = '--version' if name == 'node' else '-version'
        desc = subprocess.check_output([name,flag], text=True, errors='replace').splitlines()[0]
        if name == 'node' and int(desc.lstrip('v').split('.')[0]) < 20:
            missing.append('Node.js 20+')
        print(desc[:85])
    if missing:
        raise ValueError('请先安装或升级 ' + ', '.join(missing) + '，见环境说明')
    print('依赖工具', *pnpm(offline))
    enc = subprocess.check_output(['ffmpeg','-hide_banner','-encoders'],text=True,errors='replace')
    for name in ('aac','mjpeg','flac'):
        if not re.search(r'\s' + name + r'\s', enc):
            raise ValueError(f'FFmpeg 缺少 {name} 编码器')
    if 'libx264 ' not in enc:
        print('FFmpeg 缺少 libx264，浏览器不能编码 H.264 时将无法走备选路径。')
    filters = subprocess.check_output(['ffmpeg','-hide_banner','-filters'], text=True, errors='replace')
    needs = 'adelay amix aresample loudnorm acompressor highpass apad atrim atempo afade'
    absent = [n for n in needs.split() if not re.search(r'\s'+n+r'\s', filters)]
    if absent:
        raise ValueError('缺少 FFmpeg 滤镜 ' + ', '.join(absent))


def doctor(args):
    check_env(args.offline)
    try:
        print('可选本机中文声音', system_voice.list_local() or '未发现，示例使用随附录音')
    except (OSError, ValueError, subprocess.SubprocessError) as err:
        print(f'本机语音查询失败，随附录音仍可用。{err}',file=sys.stderr)
    print('Sound 插件需由 Agent 查询账号和可用工具，本地检查不读取账号。')
    if not args.probe:
        print('静态检查完成。加 --probe 实测浏览器、中文字体、图形和编码。')
        return
    with tempfile.TemporaryDirectory() as temp:
        studio = Path(temp)/'studio'
        seed = BASE/'assets'/'film' if (BASE/'assets'/'film').exists() else BASE/'studio'
        studio.mkdir()
        for filename in ('package.json','pnpm-lock.yaml'):
            shutil.copyfile(seed/filename, studio/filename)
        shutil.copyfile(HERE/'check.html', studio/'check.html')
        setup(studio, args.offline)
        cmd = ['node', HERE/'render_canvas.mjs', 'check.html', 'test.mp4',
               '--start','0','--end','.5','--fps','30']
        execute(cmd, studio)
        stream, d = finish.probe(studio/'test.mp4','v:0')
        if int(stream['nb_frames']) != 15 or abs(d-.5) > .001:
            raise ValueError('浏览器编码测试帧数或片长有误')
        print('已渲染 15 帧，中文字符区分、WebGL2 和 H.264 通过。')


def blank(path):
    value = path.expanduser().absolute()
    if value.is_symlink() or value.exists():
        raise ValueError(f'拒绝覆盖，请换个新目录 {value}')
    value.parent.mkdir(parents=True, exist_ok=True)
    return value


def fresh_project(folder, path):
    if not path.is_file() or path.suffix.lower() not in ('.md', '.txt'):
        raise ValueError('--brief 需要经脱敏的 Markdown 或纯文本摘要')
    content = path.read_text('utf-8-sig')
    if not content.strip():
        raise ValueError('项目摘要为空')
    doc = json.loads((folder/'project.json').read_text('utf-8'))
    doc.update(title='', chapters={}, data={}, label='场景演示')
    doc.pop('systemVoices', None)
    for row in doc['lines']:
        row.update(text='', role='')
        row.pop('read', None)
    for stem in (folder/'audio').glob('[0-9][0-9].flac'):
        stem.unlink()
    timeline.save(folder/'project.json', doc)
    (folder/'brief.md').write_text(content, encoding='utf-8')


def new(args):
    out = blank(args.output)
    with tempfile.TemporaryDirectory(dir=out.parent) as tmp:
        folder = Path(tmp)/'project'
        shutil.copytree(BASE/'examples'/args.kind, folder)
        shutil.copytree(BASE/'assets'/'film', folder/'studio', ignore=shutil.ignore_patterns('node_modules'))
        shutil.copytree(HERE, folder/'scripts', ignore=shutil.ignore_patterns('__pycache__'))
        (folder/'assets').mkdir()
        shutil.copyfile(BASE/'assets'/'pacing.mjs', folder/'assets'/'pacing.mjs')
        shutil.copyfile(BASE/'references'/'rebuild.md', folder/'REBUILD.md')
        if args.brief:
            fresh_project(folder, args.brief)
        folder.rename(out)
    print('新工程', out)


def archive(project, target, args, tmp):
    sources = [project/f for f in ('project.json','brief.md','REBUILD.md') if (project/f).is_file()]
    doc = json.loads((project/'project.json').read_text('utf-8-sig'))
    included = [r.get('fx',{}).get('file') for r in doc['lines']] + [doc.get('music')]
    if not args.system_voice:
        included += [r['file'] for r in doc['lines']]
    sources += [timeline.media(project, m) for m in included if m]
    for name in ('assets','studio','scripts'):
        for item in sorted((project/name).rglob('*')):
            if not item.is_file() or any(p.startswith('.') or p in ('node_modules','__pycache__')
                                         for p in item.relative_to(project).parts):
                continue
            if item.is_symlink() or project not in item.resolve().parents:
                raise ValueError(f'不能打包外链 {item.name}')
            if item.suffix.lower() in {'.py','.mjs','.glb','.bin','.woff','.woff2',
                                       '.js','.html','.css','.jpg','.jpeg','.png','.webp','.svg','.json','.yaml'}:
                sources.append(item)
    with zipfile.ZipFile(target, 'x', zipfile.ZIP_DEFLATED) as bundle:
        command = f'python3 scripts/film.py build . ../rebuild --fps {args.fps} --width {args.width} --tempo {args.tempo}'
        if args.system_voice:
            command += ' --system-voice'
            bundle.write(tmp/'system-voices.json', 'project/system-voices.json')
        bundle.writestr('project/command.txt', (command + '\n').encode('utf-8'))
        for name in ('captions.srt','subs.json','events.json','chapters.txt','timeline.json','checks.json'):
            if (target.parent/name).is_file():
                bundle.write(target.parent/name, 'project/reference/'+name)
        for path in dict.fromkeys(sources):
            if path.is_symlink() or project not in path.resolve().parents:
                raise ValueError(f'交付文件不能是外链 {path.name}')
            bundle.write(path, 'project/' + path.relative_to(project).as_posix())
    with zipfile.ZipFile(target) as bundle:
        if bundle.testzip() or 'project/project.json' not in bundle.namelist():
            raise ValueError('工程压缩包未通过校验')


def verify(film, end, args, cut):
    video, duration = finish.probe(film,'v:0')
    audio, length = finish.probe(film,'a:0')
    count = int(video['nb_frames'])
    if (count != round(end*args.fps) or abs(duration-end) > .002 or int(video['width']) != args.width
            or int(video['height']) != args.width * 9 // 16 or video['codec_name'] != 'h264'
            or audio['codec_name'] != 'aac' or audio['sample_rate'] != '48000'):
        raise ValueError('请检查帧数、时长、编码和画布尺寸')
    levels = finish.levels(film)
    report = finish.run(['-i',film,'-an','-vf','scale=320:-2,blackdetect=d=0.16,'
                         'freezedetect=n=-55dB:d=1','-f','null','-'],True)
    notices = [ln.split(']')[-1].strip() for ln in report.splitlines()
               if 'black_start:' in ln or 'freeze_start:' in ln]
    return dict(width=args.width, height=int(video['height']), frames=count, fps=args.fps,
                videoSeconds=duration, audioSeconds=length, integratedLUFS=levels['input_i'],
                truePeakDB=levels['input_tp'], warnings=notices, decoded=True,
                captions=len(json.loads((cut/'subs.json').read_text('utf-8'))),
                chapters=len(finish.read_chapters(film)) if (cut/'chapters.txt').exists() else 0)


def render(root, tmp, out, args):
    studio = tmp/'studio'
    shutil.copytree(root/'studio', studio, ignore=shutil.ignore_patterns('node_modules','.git'))
    cut, end, bed = timeline.create(root, tmp, studio, args)
    setup(studio, args.offline)
    video = tmp/'picture.mp4'
    execute(['node', HERE/'render_canvas.mjs','motion.html',video,'--start','0','--end',str(end),
             '--fps',str(args.fps)], studio)
    film = out/'film.mp4'
    chap = cut/'chapters.txt'
    finish.finish(SimpleNamespace(video=video, voice=cut/'voice.wav', out=film,
                                  chapters=chap if chap.exists() else None, bed=bed, bed_db=0))
    check = verify(film, end, args, cut)
    print('验收', check)
    timeline.save(out/'checks.json',check)
    finish.run(['-ss',str(min(1.55,end/4)),'-i',film,'-frames:v','1','-q:v','2',out/'cover.jpg'])
    for f in ('captions.srt','chapters.txt','subs.json','events.json'):
        if (cut/f).is_file():
            shutil.copyfile(cut/f, out/f)
    shutil.copyfile(studio/'timeline.json', out/'timeline.json')
    if args.system_voice:
        shutil.copyfile(tmp/'system-voices.json', out/'system-voices.json')
    if not args.no_zip:
        archive(root, out/'editable.zip', args, tmp)


def build(args):
    root = args.project.expanduser().resolve(strict=True)
    if not (root/'studio'/'main.mjs').is_file():
        raise ValueError('请选择包含 studio/main.mjs 的完整工程。直接跑样片请用 demo 指令')
    if root == args.output.resolve() or root in args.output.resolve().parents:
        raise ValueError('输出目录放到工程外，避免污染原始材料')
    out = blank(args.output)
    if not .5 <= args.tempo <= 2:
        raise ValueError('语速倍率范围为 0.5 到 2')
    check_env(args.offline)
    with tempfile.TemporaryDirectory(dir=out.parent) as temp:
        tmp = Path(temp)
        dest = tmp/'deliver'
        dest.mkdir()
        render(root,tmp,dest,args)
        dest.rename(out)
    print(f'完成 {out / "film.mp4"}')


def demo(args):
    blank(args.output)
    with tempfile.TemporaryDirectory() as tmp:
        args.project = Path(tmp)/'project'
        new(SimpleNamespace(kind=args.kind, output=args.project, brief=None))
        build(args)


def output_options(parser):
    parser.add_argument('output', type=Path)
    parser.add_argument('--fps',type=int,choices=[24,25,30,48,50,60],default=30)
    parser.add_argument('--width',type=int,choices=[960,1280,1920],default=1920)
    parser.add_argument('--tempo',type=float,default=1)
    parser.add_argument('--system-voice',action='store_true',help='改用本机语音重读全部台词')
    parser.add_argument('--offline',action='store_true',help='只从已存在的 pnpm 缓存安装')
    parser.add_argument('--no-zip',action='store_true')


def main():
    p = argparse.ArgumentParser(description=__doc__)
    sub = p.add_subparsers(dest='command', required=True)
    d = sub.add_parser('doctor', help='环境检查')
    d.add_argument('--probe', action='store_true', help='安装锁定依赖到临时目录，做浏览器冒烟测试')
    d.add_argument('--offline', action='store_true')
    if (BASE/'examples').is_dir():
        n = sub.add_parser('new', help='复制一份可编辑工程')
        n.add_argument('kind', choices=['wind','stock'])
        n.add_argument('output', type=Path)
        n.add_argument('--brief', type=Path, help='用脱敏摘要新建，清空示例数字、台词及人声')
        example = sub.add_parser('demo', help='直接导出随包示例及可编辑工程')
        example.add_argument('kind', choices=['wind','stock'])
        output_options(example)
    b = sub.add_parser('build', help='渲染并导出，输出路径不能已存在')
    b.add_argument('project', type=Path)
    output_options(b)
    args = p.parse_args()
    try:
        {'doctor': doctor, 'new': new, 'demo': demo, 'build': build}[args.command](args)
    except (OSError, ValueError, KeyError, OverflowError, subprocess.SubprocessError) as error:
        p.error(str(error))


if __name__ == '__main__':
    main()
