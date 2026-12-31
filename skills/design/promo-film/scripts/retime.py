#!/usr/bin/env python3
"""把源字幕、章节、音效和可选的单声道干声放到同一条新时间线上。"""
import argparse
import array
import bisect
import json
import math
import shutil
import subprocess
import sys
import tempfile
import wave
from pathlib import Path

RATE = 48000


def check(ok, message):
    if not ok:
        raise ValueError(message)


def number(n):
    return type(n) in (int, float) and math.isfinite(n) and n >= 0


def read(path):
    obj = json.loads(path.read_text('utf-8-sig'))
    check(isinstance(obj, list) and obj, f'{path} 需要非空数组')
    return obj


def label(s):
    return isinstance(s, str) and bool(s.strip()) and not any(c in s for c in '\r\n\0')


def validate_subs(rows, end):
    last = 0
    for i, row in enumerate(rows, 1):
        check(isinstance(row, list) and len(row) == 3, f'字幕 {i} 的列数应为 3')
        a, b, text = row
        check(number(a) and number(b) and last <= a < b <= end and label(text),
              f'字幕 {i} 为空、重叠、越界或格式有误')
        last = b


def auto_points(rows, cfg):
    check(number(cfg.duration) and cfg.duration > 0, '指定源片总秒数 --duration')
    check(.5 <= cfg.tempo <= 2, '语速倍率需在 0.5 到 2 之间')
    check(cfg.max_gap is None or (number(cfg.max_gap) and cfg.max_gap >= .25),
          '需保留至少 0.25 秒供衔接')
    check(all(0 <= i <= len(rows) for i in cfg.keep_after), '保留停顿的字幕序号超出范围')
    validate_subs(rows, cfg.duration)
    knots, cuts = [[0., 0.]], []
    for i, (a, b, _) in enumerate(rows + [[cfg.duration, cfg.duration, '']]):
        start, t = knots[-1]
        gap = (a - start) / cfg.tempo
        if cfg.max_gap and gap > cfg.max_gap and i not in cfg.keep_after:
            cuts.append((start, a, t, t + cfg.max_gap))
            gap = cfg.max_gap
        if a > start:
            knots.append([a, t + gap])
        if b > a:
            knots.append([b, t + gap + (b-a) / cfg.tempo])
    return knots, cuts


def make_mapper(pts):
    last = [-1, -1]
    for row in pts:
        check(isinstance(row, list) and len(row) == 2 and
              all(number(x) and x > old for x, old in zip(row, last)), '映射两列都须严格递增')
        last = row
    check(pts[0] == [0, 0] and len(pts) >= 2, '映射需含 [0,0] 和片尾')
    old, new = zip(*pts)

    def convert(x):
        check(number(x) and x <= old[-1], f'时间越界 {x}')
        i = min(len(old) - 2, bisect.bisect_right(old, x)-1)
        q = (x-old[i])/(old[i+1]-old[i])
        return round(new[i] + q*(new[i+1]-new[i]), 3)
    return convert


def srt_stamp(t):
    s, ms = divmod(round(t*1000), 1000)
    m, s = divmod(s, 60)
    return f'{m//60:02d}:{m%60:02d}:{s:02d},{ms:03d}'


def write_cues(dst, rows, pts):
    for name, data in [('subs', rows), ('times', pts)]:
        (dst / (name+'.json')).write_text(json.dumps(data, ensure_ascii=False,
                                                     allow_nan=False), encoding='utf-8')
    subs = ''.join(f'{i}\n{srt_stamp(a)} --> {srt_stamp(b)}\n{s}\n\n'
                   for i, (a,b,s) in enumerate(rows, 1))
    (dst/'captions.srt').write_text(subs, encoding='utf-8-sig')
    shutil.copyfile(Path(__file__).resolve().parents[1]/'assets/pacing.mjs', dst/'pacing.mjs')


def map_events(path, convert):
    events = []
    for row in read(path):
        check(isinstance(row, list) and len(row) >= 2 and label(row[1]), '事件需要时间和名称')
        events.append([convert(row[0]), *row[1:]])
    return events


def chapters(path, convert, duration):
    rows = map_events(path, convert)
    check(rows[0][0] == 0 and all(len(r) == 2 for r in rows), '章节应以 [0,标题] 开始')
    parts = [';FFMETADATA1']
    for (a, title), (b, _) in zip(rows, rows[1:]+[[duration,'']]):
        check(a < b, '章节需严格递增，且片尾不得新增章节')
        title = ''.join(('\\' if c in '\\;#=' else '')+c for c in title)
        parts.extend(['[CHAPTER]', 'TIMEBASE=1/1000', f'START={round(a*1000)}',
                      f'END={round(b*1000)}', 'title='+title])
    return '\n'.join(parts)+'\n'


def ffmpeg(inputs, options):
    cmd = ['ffmpeg', '-nostdin', '-loglevel', 'error', '-xerror'] + inputs + options
    cmd += ['-ar', str(RATE), '-ac', '1', '-f', 's16le', 'pipe:1']
    return subprocess.run(cmd, stdout=subprocess.PIPE, check=True).stdout


def render_voice(cfg, cuts, folder, duration):
    check(cfg.voice.is_file(), '找不到本地干声文件')
    pcm = ffmpeg(['-protocol_whitelist', 'file', '-i', str(cfg.voice.resolve())], ['-map','0:a:0'])
    check(abs(len(pcm)/(2*RATE)-cfg.duration) <= .04, '干声需与源片等长，从 0 秒对齐')
    intervals, previous = [], 0
    for a,b,ta,tb in cuts:
        guard = (tb-ta)*cfg.tempo/2
        left, right = a+guard, b-guard
        margin = min(.025, guard/2)
        middle = array.array('h', pcm[2*round((left-margin)*RATE):2*round((right+margin)*RATE)])
        if sys.byteorder != 'little':
            middle.byteswap()
        check(max(map(abs, middle), default=0) <= 420,
              f'{left:.2f} 至 {right:.2f} 秒并非静音，请保护该停顿或修正字幕')
        intervals.append((previous, left, (ta+tb)/2))
        previous = right
    intervals.append((previous, cfg.duration, duration))
    output = bytearray()
    for a,b,t in intervals:
        length = 2*round(t*RATE)-len(output)
        chunk = pcm[2*round(a*RATE):2*round(b*RATE)]
        if cfg.tempo != 1:
            chunk = stretch(chunk, cfg.tempo)
        check(abs(len(chunk)-length) < .09*RATE*2, '变速偏差过大，需手工分段')
        output.extend(chunk[:length].ljust(length,b'\0'))
    with wave.open(str(folder/'voice.wav'),'wb') as wav:
        wav.setparams((1,2,RATE,0,'NONE',''))
        wav.writeframes(output)


def stretch(chunk, tempo):
    cmd = ['ffmpeg','-v','error','-f','s16le','-ar',str(RATE),'-ac','1',
           '-i','pipe:0','-af',f'atempo={tempo}','-f','s16le','pipe:1']
    return subprocess.run(cmd, input=chunk, stdout=subprocess.PIPE, check=True).stdout


def transform(cfg):
    rows = read(cfg.subs)
    if cfg.mapping:
        check(not (cfg.voice or cfg.tempo != 1 or cfg.max_gap is not None or cfg.keep_after
                   or cfg.duration is not None),
              '--map 单独使用，按现有剪辑重排字幕和事件，干声另行剪辑')
        pts, cuts = read(cfg.mapping), []
    else:
        pts, cuts = auto_points(rows, cfg)
    convert = make_mapper(pts)
    validate_subs(rows, pts[-1][0])
    target = convert(pts[-1][0])
    moved = [[convert(a), convert(b), s] for a, b, s in rows]
    validate_subs(moved, target)
    check(not (cfg.out.exists() or cfg.out.is_symlink()), '输出路径已存在，请使用新的版本目录')
    cfg.out.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(dir=cfg.out.parent) as tmp:
        dst = Path(tmp)/'out'
        dst.mkdir()
        write_cues(dst, moved, pts)
        if cfg.events:
            result = json.dumps(map_events(cfg.events, convert), ensure_ascii=False, allow_nan=False)
            (dst/'events.json').write_text(result, encoding='utf-8')
        if cfg.chapters:
            (dst/'chapters.txt').write_text(chapters(cfg.chapters,convert,target), encoding='utf-8')
        if cfg.voice:
            render_voice(cfg, cuts, dst, target)
        dst.rename(cfg.out)
    print(f'源片 {pts[-1][0]:.3f} 秒，成片 {target:.3f} 秒，共 {len(rows)} 句，输出至 {cfg.out}')


def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('subs', type=Path)
    p.add_argument('out', type=Path)
    p.add_argument('--duration', type=float)
    p.add_argument('--tempo', type=float, default=1.)
    p.add_argument('--max-gap', type=float)
    p.add_argument('--keep-after', type=int, nargs='+', default=[])
    p.add_argument('--map', type=Path, dest='mapping')
    p.add_argument('--voice', type=Path)
    p.add_argument('--events', type=Path)
    p.add_argument('--chapters', type=Path)
    try:
        transform(p.parse_args())
    except (ValueError, OSError, OverflowError, subprocess.CalledProcessError) as exc:
        p.error(str(exc))


if __name__ == '__main__':
    main()
