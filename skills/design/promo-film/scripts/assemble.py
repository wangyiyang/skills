#!/usr/bin/env python3
"""逐句拼接本地干声，以实际采样数同步镜头、对白和字幕。"""

import argparse
import json
import subprocess
import tempfile
import wave
from pathlib import Path

RATE = 48000
MAX_SAMPLES = (2**32 - 45) // 2  # 16 位单声道 RIFF/WAV 的长度上限


def samples(seconds, name):
    if type(seconds) not in (int, float) or not 0 <= seconds <= MAX_SAMPLES / RATE:
        raise ValueError(f"{name} 需为非负秒数，且不超过 WAV 长度上限")
    return round(seconds * RATE)


def read_takes(manifest):
    rows = json.loads(manifest.read_text("utf-8-sig"))
    if not isinstance(rows, list) or not rows:
        raise ValueError("清单必须是非空数组")
    for i, row in enumerate(rows, 1):
        if not isinstance(row, dict):
            raise ValueError(f"第 {i} 行需要对象")
        for field in ("scene", "role", "file", "text"):
            value = row.get(field)
            if not isinstance(value, str) or not value.strip() or any(c in value for c in "\r\n\0"):
                raise ValueError(f"第 {i} 行 {field} 需要非空单行文本")
        path = Path(row["file"])
        if path.is_absolute() or not (manifest.parent / path).is_file():
            raise ValueError(f"第 {i} 行需要相对清单目录的本地音频文件，收到 {path}")
        yield row, (manifest.parent / path).resolve(), samples(row.get("pause"), f"第 {i} 行 pause")


def decode(path):
    command = ["ffmpeg", "-nostdin", "-v", "error", "-xerror", "-protocol_whitelist", "file",
               "-i", path, "-map", "0:a:0", "-ar", str(RATE), "-ac", "1", "-f", "s16le", "pipe:1"]
    result = subprocess.run(command, capture_output=True)
    if result.returncode:
        raise ValueError(f"解码失败 {path}，{result.stderr.decode(errors='replace').strip()}")
    if len(result.stdout) < 2 * RATE // 1000 or not any(result.stdout):
        raise ValueError(f"音频不足一毫秒或全静音 {path}")
    return result.stdout


def silence(track, length):
    if track.tell() + length > MAX_SAMPLES:
        raise ValueError("音频过长，请分段拼接")
    while length:
        count = min(length, RATE)
        track.writeframesraw(bytes(count * 2))
        length -= count


def assemble(cfg, folder):
    lines, subs = [], []
    frame = RATE // cfg.fps
    with wave.open(str(folder / "voice.wav"), "wb") as track:
        track.setparams((1, 2, RATE, 0, "NONE", ""))
        silence(track, samples(cfg.lead, "--lead"))
        for row, path, pause in read_takes(cfg.manifest):
            pcm = decode(path)
            start = track.tell() / RATE
            if track.tell() + len(pcm) // 2 > MAX_SAMPLES:
                raise ValueError("音频过长，请分段拼接")
            track.writeframesraw(pcm)
            end = track.tell() / RATE
            lines.append(dict(scene=row["scene"], role=row["role"], text=row["text"],
                              start=start, end=end))
            subs.append([start, end, row["text"]])
            silence(track, pause)
        silence(track, -track.tell() % frame)
        total = track.tell()
    for name, data in (("lines.json", lines), ("subs.json", subs)):
        (folder / name).write_text(json.dumps(data, ensure_ascii=False, indent=2), encoding="utf-8")
    return len(lines), total


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("manifest", type=Path)
    parser.add_argument("out", type=Path)
    parser.add_argument("--lead", type=float, default=0.5, help="片头留白秒数，默认 0.5")
    parser.add_argument("--fps", type=int, default=24, help="可整除 48000 的正整数，默认 24")
    cfg = parser.parse_args()
    if cfg.fps <= 0 or RATE % cfg.fps:
        parser.error("帧率必须是可整除 48000 的正整数")
    if cfg.out.exists() or cfg.out.is_symlink():
        parser.error("输出路径已存在，请使用新的版本目录")
    try:
        cfg.out.parent.mkdir(parents=True, exist_ok=True)
        with tempfile.TemporaryDirectory(dir=cfg.out.parent) as temp:
            folder = Path(temp) / "out"
            folder.mkdir()
            count, total = assemble(cfg, folder)
            folder.rename(cfg.out)
    except (OSError, ValueError, OverflowError, wave.Error) as exc:
        parser.error(str(exc))
    print(f"已拼接 {count} 句，共 {total // (RATE // cfg.fps)} 帧，{total / RATE} 秒，输出至 {cfg.out}")


if __name__ == "__main__":
    main()
