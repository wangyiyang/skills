#!/usr/bin/env python3
"""用等长人声、可选配乐和章节合成 MP4，测量两遍响度，保留 H.264 原画。"""
import argparse
import json
import math
import shutil
import subprocess
import tempfile
from fractions import Fraction
from pathlib import Path

TARGET = 'loudnorm=I=-16:TP=-1.6:LRA=10'


def probe(path, select):
    if not path.is_file():
        raise ValueError(f'找不到文件 {path}')
    command = ['ffprobe', '-v', 'error', '-select_streams', select,
               '-show_streams', '-of', 'json', path.resolve()]
    streams = json.loads(subprocess.check_output(command))['streams']
    if not streams:
        raise ValueError(f'{path} 缺少 {select} 轨道')
    stream = streams[0]
    duration = float(stream.get('duration', 0))
    if not math.isfinite(duration) or duration <= 0 or abs(float(stream.get('start_time', 0))) > .001:
        raise ValueError(f'{path} 需要有效时长，且从零起始')
    return stream, duration


def run(args, report=False):
    cmd = ['ffmpeg', '-hide_banner', '-nostdin', '-nostats', '-v', 'info' if report else 'error',
           '-xerror', '-n', *args]
    result = subprocess.run(cmd, stderr=subprocess.PIPE, encoding='utf-8', errors='replace')
    if result.returncode:
        raise ValueError('FFmpeg 失败\n' + result.stderr[-1400:])
    return result.stderr


def levels(path):
    log = run(['-i', path, '-map', '0:a:0', '-af', TARGET + ':print_format=json',
               '-f', 'null', '-'], True)
    info = json.loads(log[log.rfind('{'):log.rfind('}') + 1])
    if not all(math.isfinite(float(info[k])) for k in ('input_i', 'input_tp', 'target_offset')):
        raise ValueError('响度无法测量，请检查静音或过短的输入')
    return info


def mix(cfg, dst, duration):
    inputs = ['-i', cfg.voice.resolve()]
    filt = ('[0:a:0]aresample=48000,highpass=f=65,'
            'acompressor=threshold=0.175:ratio=2:attack=8:release=130:makeup=1.66,'
            'aformat=channel_layouts=stereo')
    if cfg.bed:
        inputs += ['-i', cfg.bed.resolve()]
        filt += (f'[vo];[1:a:0]aresample=48000,aformat=channel_layouts=stereo,'
                 f'volume={cfg.bed_db}dB[bg];[vo][bg]amix=inputs=2:normalize=0')
    filt += f',apad,atrim=duration={duration}[mix]'
    run([*inputs, '-filter_complex', filt, '-map', '[mix]', '-c:a', 'pcm_f32le', dst])


def mux(cfg, temp, mixfile):
    normalization = (TARGET + ':linear=true:measured_I={input_i}:measured_TP={input_tp}'
                     ':measured_LRA={input_lra}:measured_thresh={input_thresh}'
                     ':offset={target_offset},aresample=48000').format(**levels(mixfile))
    # 动态响度处理可能补齐最后一个分析块。仅对齐它增加的尾部和编码舍入。
    samples = round(probe(cfg.video, 'v:0')[1] * 48000)
    normalization += f',apad=whole_len={samples},atrim=end_sample={samples},asetpts=N/SR/TB'
    cmd = ['-i', cfg.video.resolve(), '-i', mixfile]
    if cfg.chapters:
        if not cfg.chapters.is_file():
            raise ValueError('找不到章节文件')
        cmd += ['-f', 'ffmetadata', '-i', cfg.chapters.resolve(), '-map_chapters', '2']
    else:
        cmd += ['-map_chapters', '-1']
    run([*cmd, '-map', '0:v:0', '-map', '1:a:0', '-map_metadata:g', '-1',
         '-c:v', 'copy', '-af', normalization, '-c:a', 'aac', '-b:a', '256k',
         '-movflags', '+faststart', temp])


def read_chapters(path):
    cmd = ['ffprobe', '-v', 'error', '-show_chapters', '-of', 'json', path.resolve()]
    rows = json.loads(subprocess.check_output(cmd)).get('chapters', [])
    if not rows or not all(row.get('tags', {}).get('title', '').strip() for row in rows):
        raise ValueError(f'{path} 缺少章节或标题')
    return [(r['tags']['title'], float(r['start_time']), float(r['end_time'])) for r in rows]


def verify_chapters(source, movie, error):
    before, after = read_chapters(source), read_chapters(movie)
    if len(before) != len(after):
        raise ValueError('导出后章节数量不符')
    for (name, start, end), (title, a, b) in zip(before, after):
        if title != name or abs(start - a) > error or abs(end - b) > error:
            raise ValueError(f'导出后章节标题或时间不符，检查 {name}')


def finish(cfg):
    if cfg.out.exists() or cfg.out.is_symlink() or cfg.out.suffix.lower() != '.mp4':
        raise ValueError('指定一个尚不存在的 .mp4 输出文件')
    if not math.isfinite(cfg.bed_db) or abs(cfg.bed_db) > 100:
        raise ValueError('背景增益应在 ±100 dB 内')
    stream, duration = probe(cfg.video, 'v:0')
    fps = float(Fraction(stream['avg_frame_rate']))
    if stream['codec_name'] != 'h264' or fps <= 0:
        raise ValueError('输入应为有明确帧率的 H.264 画面')
    for stem in [cfg.voice] + ([cfg.bed] if cfg.bed else []):
        if abs(probe(stem, 'a:0')[1] - duration) > 1 / fps + .001:
            raise ValueError(f'{stem} 与画面相差超过一帧，请先对齐')
    cfg.out.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(dir=cfg.out.parent) as tmp:
        temp, mixfile = Path(tmp)/'film.mp4', Path(tmp)/'mix.wav'
        mix(cfg, mixfile, duration)
        mux(cfg, temp, mixfile)
        if abs(probe(temp, 'a:0')[1] - duration) > max(.022, 1 / fps) + .001:
            raise ValueError('输出音画长度异常')
        if cfg.chapters:
            verify_chapters(cfg.chapters, temp, 1 / fps + .001)
        info = levels(temp)
        run(['-i', temp, '-map', '0:v:0', '-map', '0:a:0', '-f', 'null', '-'])
        with temp.open('rb') as src, cfg.out.open('xb') as out:
            shutil.copyfileobj(src, out)
    print(f"{cfg.out}  {duration:.3f} 秒  {info['input_i']} LUFS  {info['input_tp']} dBTP")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('video', type=Path)
    parser.add_argument('voice', type=Path)
    parser.add_argument('out', type=Path)
    parser.add_argument('--bed', type=Path)
    parser.add_argument('--bed-db', type=float, default=-8)
    parser.add_argument('--chapters', type=Path)
    try:
        finish(parser.parse_args())
    except (KeyError, ZeroDivisionError, ValueError, OSError, subprocess.CalledProcessError) as exc:
        parser.error(str(exc))


if __name__ == '__main__':
    main()
