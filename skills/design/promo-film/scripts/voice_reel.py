#!/usr/bin/env python3
"""从首条音轨按字幕抽取试听片段。仅依赖 Python 3 标准库、ffmpeg 和 ffprobe。"""

import argparse
import json
import math
import shutil
from pathlib import Path
import subprocess
import tempfile


GAP = 0.18


def audio_info(source):
    if not source.is_file():
        raise ValueError(f"找不到输入文件 {source}")
    command = ["ffprobe", "-v", "error", "-select_streams", "a:0", "-show_entries",
               "stream=sample_rate,duration:format=duration", "-of", "json", source.absolute()]
    info = json.loads(subprocess.check_output(command))
    if not info["streams"]:
        raise ValueError("输入文件没有音轨")
    stream = info["streams"][0]
    duration = float(stream.get("duration", info["format"].get("duration", 0)))
    if not math.isfinite(duration) or duration <= 0:
        raise ValueError("无法确认音轨时长")
    return int(stream["sample_rate"]), duration


def read_segments(path, duration, automatic, role):
    rows = json.loads(path.read_text(encoding="utf-8-sig"))
    if isinstance(rows, dict):
        rows = rows.get('lines')
    if not isinstance(rows, list) or not rows:
        raise ValueError("字幕必须是非空数组")
    if role is not None or isinstance(rows[0], dict):
        fields = ("start", "end", "text", "role")
        if (role is not None and not role.strip()) or any(not isinstance(r, dict) or not all(k in r for k in fields) for r in rows):
            raise ValueError("--role 需指定角色名，输入使用 lines.json 或 timeline.json")
        selected = {i for i, r in enumerate(rows, 1) if role is None or r["role"] == role}
        if not selected:
            raise ValueError(f"找不到角色 {role}")
        rows = [[r["start"], r["end"], r["text"]] for r in rows]
    segments = []
    first, previous_end = 1, 0
    for number, row in enumerate(rows, 1):
        if not isinstance(row, list) or len(row) != 3:
            raise ValueError(f"第 {number} 条字幕应为 [起始秒, 结束秒, 文本]")
        start, end, text = row
        if not isinstance(text, str) or not text.strip():
            raise ValueError(f"第 {number} 条字幕缺少文本")
        if not all(type(t) in (int, float) for t in (start, end)) or not 0 <= start < end <= duration:
            raise ValueError(f"第 {number} 条字幕时间无效或越界，音轨长 {duration:.3f} 秒")
        if start < previous_end:
            raise ValueError(f"第 {number} 条字幕重叠或乱序")
        previous_end = end
        if role is not None:
            if number in selected:
                segments.append((number, number, start, end))
            continue
        if automatic and number < len(rows) and text.rstrip().endswith(tuple("，、：；,;:")):
            continue
        segments.append((first, number, rows[first - 1][0], end))
        first = number + 1
    return segments


def select_segments(segments, seconds, picks):
    if not math.isfinite(seconds) or seconds <= 0:
        raise ValueError("--seconds 必须是有限正数")
    if picks is not None:
        try:
            numbers = [int(value) for value in picks.split(",")]
        except ValueError:
            raise ValueError("--picks 需要用逗号分隔字幕序号，例如 1,10,23") from None
        if len(set(numbers)) != len(numbers) or not all(1 <= n <= len(segments) for n in numbers):
            raise ValueError(f"--picks 序号重复或越界，有效范围为 1 至 {len(segments)}")
        return [segments[n - 1] for n in numbers]

    # 从开头起，每次选离已选句最远的一句，依次覆盖结尾、中间和各段空缺。
    selected = [segments[0]]
    elapsed = segments[0][3] - segments[0][2]
    distances = {item: item[2] - segments[0][2] for item in segments[1:]}
    while distances and elapsed < seconds:
        item = max(distances, key=distances.get)
        extra = item[3] - item[2] + GAP
        if elapsed + extra - seconds > seconds - elapsed:
            break
        selected.append(item)
        elapsed += extra
        del distances[item]
        for other in distances:
            distances[other] = min(distances[other], abs(other[2] - item[2]))
    return sorted(selected)


def render(source, output, selected, rate):
    filters, labels = [], []
    samples = 0
    for index, (first, last, start, end) in enumerate(selected):
        left, right = round(start * rate), round(end * rate)
        size = right - left
        fade = min(round(rate * 0.012), size // 2)
        if not fade:
            raise ValueError(f"第 {first} 条字幕过短")
        gap = round(rate * GAP) if index < len(selected) - 1 else 0
        label = f"[s{index}]"
        filters.append(f"[0:a:0]atrim=start_sample={left}:end_sample={right},asetpts=PTS-STARTPTS,"
                       f"afade=t=in:ns={fade},afade=t=out:ss={size - fade}:ns={fade},"
                       f"apad=pad_len={gap}{label}")
        labels.append(label)
        samples += size + gap
    filters.append(f"{''.join(labels)}concat=n={len(labels)}:v=0:a=1[out]")
    with tempfile.TemporaryDirectory(dir=output.parent) as folder:
        wav = Path(folder) / "reel.wav"
        subprocess.run(["ffmpeg", "-nostdin", "-v", "error", "-xerror", "-n", "-i",
                        source.absolute(), "-filter_complex", ";".join(filters), "-map", "[out]",
                        "-c:a", "pcm_s16le", wav], check=True)
        if round(audio_info(wav)[1] * rate) != samples:
            raise ValueError("输出时长与所选字幕不符，请检查音轨是否完整")
        with wav.open('rb') as src, output.open('xb') as out:
            shutil.copyfileobj(src, out)
    return samples / rate


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("input", type=Path, metavar="INPUT_AUDIO_OR_VIDEO")
    parser.add_argument("subs", type=Path, metavar="SUBS_OR_LINES_JSON")
    parser.add_argument("output", type=Path, metavar="OUTPUT_WAV")
    parser.add_argument("--seconds", type=float, default=30, help="自动抽检目标秒数，默认 30")
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument("--role", help="从 lines.json 或 timeline.json 中只试听该角色，按台词原编号输出")
    mode.add_argument("--picks", help="按指定顺序截取字幕，序号从 1 开始，如 1,10,23，优先于目标时长")
    args = parser.parse_args()
    try:
        if args.output.exists() or args.output.is_symlink():
            raise ValueError(f"输出已存在，拒绝覆盖 {args.output}")
        if args.output.suffix.lower() != ".wav":
            raise ValueError("输出文件名应以 .wav 结尾")
        rate, duration = audio_info(args.input)
        segments = read_segments(args.subs, duration, args.picks is None, args.role)
        selected = select_segments(segments, args.seconds, args.picks)
        actual = render(args.input, args.output, selected, rate)
    except (OSError, ValueError, subprocess.CalledProcessError) as error:
        parser.error(str(error))
    for first, last, start, end in selected:
        label = str(first) if first == last else f"{first}–{last}"
        print(f"字幕 {label}  {start:.3f} → {end:.3f} 秒")
    print(f"已输出 {args.output}，共 {actual:.3f} 秒")


if __name__ == "__main__":
    main()
