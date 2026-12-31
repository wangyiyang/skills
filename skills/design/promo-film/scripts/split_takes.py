#!/usr/bin/env python3
"""按试听后标记的起止秒裁出分句 FLAC。原始录音保留在工程外。"""
import argparse
import json
import math
import re
import subprocess
import tempfile
from pathlib import Path

import sys
sys.dont_write_bytecode = True
from timeline import media
from finish import probe, run


def cut(root, dst, row):
    if not isinstance(row, dict) or not isinstance(row.get('name'), str):
        raise ValueError('每句都要指定导出的 name')
    name = row['name']
    if not re.fullmatch(r'[A-Za-z0-9_-]+\.flac', name) or (dst/name).exists():
        raise ValueError(f'请使用未重复的英文或数字文件名及 .flac 后缀 {name}')
    path = media(root, row.get('file'))
    a, b = row.get('start'), row.get('end')
    if (not all(type(x) in (float,int) and math.isfinite(x) for x in (a,b))
            or not 0 <= a < b <= probe(path, 'a:0')[1] + .001 or b-a < .12):
        raise ValueError(f'{name} 起止秒数超出录音或片段太短')
    filters = f'atrim=start={a}:end={b},asetpts=PTS-STARTPTS,aresample=48000,aformat=channel_layouts=mono'
    inputs = ['-protocol_whitelist','file','-i',path,'-map','0:a:0']
    log = run([*inputs,'-af',filters+',volumedetect','-f','null','-'],True)
    levels = [re.search(k+r'_volume: ([-.0-9]+)',log) for k in ('mean','max')]
    if not all(levels):
        raise ValueError(f'{name} 未能测出音量，请核对音轨和 FFmpeg 的 volumedetect 滤镜')
    mean, peak = (float(m[1]) for m in levels)
    if peak < -65:
        raise ValueError(f'{name} 没有可用语音，请复查实际发音位置')
    db = min(-1.5-peak, -20.8-mean, 15)
    filters += f',volume={db}dB,afade=t=in:d=0.006,afade=t=out:st={b-a-.009}:d=0.009'
    run([*inputs,'-af',filters,'-sample_fmt','s16','-c:a','flac',dst/name])
    if abs(probe(dst/name,'a:0')[1] - (b-a)) > .002:
        raise ValueError(f'{name} 长度有误，请优先使用无损录音')
    print(f'{name}  {b-a:.3f} 秒  增益 {db:.1f} dB')


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('manifest', type=Path)
    parser.add_argument('out', type=Path)
    args = parser.parse_args()
    try:
        rows = json.loads(args.manifest.read_text('utf-8-sig'))
        if not isinstance(rows,list) or not rows:
            raise ValueError('剪辑清单应为非空数组')
        if args.out.exists() or args.out.is_symlink():
            raise ValueError('请指定未占用的输出目录')
        args.out.parent.mkdir(parents=True,exist_ok=True)
        with tempfile.TemporaryDirectory(dir=args.out.parent) as tmp:
            dst = Path(tmp)/'lines'
            dst.mkdir()
            for row in rows:
                cut(args.manifest.resolve().parent, dst, row)
            dst.rename(args.out)
    except (OSError, ValueError, OverflowError, subprocess.CalledProcessError) as exc:
        parser.error(str(exc))


if __name__ == '__main__':
    main()
