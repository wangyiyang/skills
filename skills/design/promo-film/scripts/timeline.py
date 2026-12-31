"""根据短句实长排分镜。所有输出相对成片零点，不推断镜头语义。"""
import array
import json
import math
import shutil
import sys
import wave
from pathlib import Path
from types import SimpleNamespace

import assemble
import retime
import system_voice
from finish import run, probe


def save(path, value):
    path.write_text(json.dumps(value, ensure_ascii=False, indent=2, allow_nan=False) + '\n',
                    encoding='utf-8')


def media(root, text):
    if not isinstance(text, str) or not text.strip() or Path(text).is_absolute() or '\\' in text:
        raise ValueError('文件字段使用工程内相对路径及正斜杠')
    path = (root / text).resolve()
    if root not in path.parents or not path.is_file() or path.suffix.lower() not in {
            '.wav', '.mp3', '.aif', '.aiff', '.flac', '.m4a', '.ogg'}:
        raise ValueError(f'音频应为工程内存在的本地文件 {text}')
    return path


def gain(value):
    if type(value) not in (int, float) or not -90 <= value <= 18:
        raise ValueError('分轨增益应在 -90 至 18 dB 之间')
    return value


def load_project(root, local):
    doc = json.loads((root / 'project.json').read_text('utf-8-sig'))
    if not isinstance(doc, dict) or not all(retime.label(doc.get(k)) for k in ('title','kind','label')):
        raise ValueError('请填写 title、kind、label')
    if not isinstance(doc.get('data'), dict) or not isinstance(doc.get('lines'), list) or not doc['lines']:
        raise ValueError('需要业务数据 data 和非空台词 lines')
    if doc['kind'] in ('wind', 'stock'):
        fields = ['site','record'] if doc['kind']=='wind' else ['site','sku','source']
        if not all(retime.label(doc['data'].get(k)) for k in fields):
            raise ValueError('请补全画面数据 ' + ', '.join(fields))
    if doc['kind'] == 'wind' and any(not isinstance(doc['data'].get(k), str)
                                     for k in ('target','mismatch')):
        raise ValueError('风机编号 target 和 mismatch 应为两位数字字符串')
    scenes = []
    for i, row in enumerate(doc['lines'], 1):
        if not isinstance(row, dict) or not all(retime.label(row.get(k)) for k in ('role','scene','text')):
            raise ValueError(f'第 {i} 条台词需要角色、镜头和字幕')
        assemble.samples(row.get('pause'), f'第 {i} 句停顿')
        scenes.append(row['scene'])
        if not local:
            media(root, row.get('file'))
        if 'fx' in row:
            fx = row['fx']
            if not isinstance(fx, dict) or not retime.number(fx.get('at')):
                raise ValueError(f'第 {i} 句音效时间无效')
            media(root, fx.get('file'))
            gain(fx.get('gain', 0))
    if len(set(scenes)) != len(scenes):
        raise ValueError('镜头标识应唯一，按台词顺序定义动作')
    if doc.get('music'):
        media(root, doc['music'])
    gain(doc.get('musicDb', -8))
    chapters = doc.get('chapters', {})
    if not isinstance(chapters, dict) or set(chapters) - set(scenes):
        raise ValueError('章节名应绑定已有镜头')
    if not all(retime.label(value) for value in chapters.values()):
        raise ValueError('章节标题应为非空单行文本')
    if chapters and scenes[0] not in chapters:
        raise ValueError('第一章需要绑定首句')
    return doc


def envelope(voice):
    with wave.open(str(voice)) as clip:
        step = clip.getframerate() // 30
        result = []
        while True:
            block = array.array('h', clip.readframes(step))
            if not block:
                break
            if sys.byteorder != 'little':
                block.byteswap()
            rms = math.sqrt(sum(v*v for v in block)/len(block))
            result.append(round(min(1, rms/3700), 3))
    return result


def takes(root, tmp, doc, args):
    source = tmp / 'takes'
    source.mkdir()
    rows = [dict(r) for r in doc['lines']]
    if args.system_voice:
        used = system_voice.synthesize(rows, source, doc.get('systemVoices', {}))
        save(tmp / 'system-voices.json', used)
    else:
        for i, row in enumerate(rows):
            original = media(root, row['file'])
            row['file'] = f'clip-{i:03d}' + original.suffix
            shutil.copyfile(original, source / row['file'])
    save(source / 'takes.json', rows)
    raw = tmp / 'raw'
    raw.mkdir()
    cfg = SimpleNamespace(manifest=source / 'takes.json', lead=doc.get('lead', .5), fps=args.fps)
    _, samples = assemble.assemble(cfg, raw)
    data = json.loads((raw/'lines.json').read_text('utf-8'))
    return data, samples / assemble.RATE


def arrange(lines, tmp, doc, duration, tempo):
    chapters, events = [], []
    for i, (cue, row) in enumerate(zip(lines, doc['lines'])):
        name = row['scene']
        if name in doc.get('chapters', {}):
            chapters.append([cue['start'] if i else 0, doc['chapters'][name]])
        if 'fx' in row:
            fx = row['fx']
            when = cue['start'] + (cue['end']-cue['start']) * fx['at']
            bound = lines[i+1]['start'] if i+1 < len(lines) else duration
            if when >= bound:
                raise ValueError(f'音效超出镜头 {name}，请调整 fx.at')
            events.append([when,fx['file'],fx.get('gain',0)])
    save(tmp / 'chapters.json', chapters)
    save(tmp / 'events.json', events)
    source = tmp/'raw'
    cfg = SimpleNamespace(subs=source/'subs.json', duration=duration, out=tmp/'cut',
                          tempo=tempo, max_gap=None, keep_after=[], mapping=None,
                          voice=source/'voice.wav', events=tmp/'events.json' if events else None,
                          chapters=tmp/'chapters.json' if chapters else None)
    retime.transform(cfg)
    subs = json.loads((cfg.out/'subs.json').read_text('utf-8'))
    for line, (a,b,_) in zip(lines, subs):
        line.update(start=a, end=b)
    return cfg.out


def background(root, doc, cut, duration):
    inputs, filters, labels = [], [], []
    tracks = []
    if doc.get('music'):
        tracks.append((0, doc['music'], doc.get('musicDb', -8), True))
    if (cut/'events.json').is_file():
        tracks.extend([(*c, False) for c in json.loads((cut/'events.json').read_text('utf-8'))])
    if not tracks:
        return None
    for i,(t, file, db, is_music) in enumerate(tracks):
        path = media(root, file)
        if is_music and probe(path, 'a:0')[1] < duration - .12:
            raise ValueError('配乐短于成片，请按乐句剪接足够长度，或移除 music 字段')
        inputs.extend(['-protocol_whitelist', 'file', '-i', path])
        labels.append(f'[m{i}]')
        filters.append(f'[{i}:a:0]aresample=48000,aformat=channel_layouts=stereo,'
                       f'volume={gain(db)}dB,adelay={round(t*1000)}:all=1[m{i}]')
    filters.append(''.join(labels)+f'amix=inputs={len(tracks)}:normalize=0,apad,'
                   f'atrim=duration={duration},afade=t=out:st={max(0,duration-1.5)}:d=1.5[bg]')
    path = cut/'bed.wav'
    run([*inputs, '-filter_complex', ';'.join(filters), '-map', '[bg]', '-c:a', 'pcm_f32le', path])
    return path


def create(root, tmp, studio, args):
    doc = load_project(root, args.system_voice)
    lines, duration = takes(root, tmp, doc, args)
    cut = arrange(lines, tmp, doc, duration, args.tempo)
    end = math.ceil(duration*args.fps/args.tempo-1e-8)/args.fps
    payload = dict(title=doc['title'], label=doc['label'], kind=doc['kind'], data=doc['data'],
                   duration=end, lines=lines, level=envelope(cut/'voice.wav'), width=args.width)
    save(studio/'timeline.json', payload)
    return cut, end, background(root, doc, cut, end)
