"""可选的本机中文语音。用户指定或环境缺插件时才使用。"""
import json
import os
import platform
import re
import shutil
import subprocess
from pathlib import Path

SPEECH = r"""
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Speech
$voice = New-Object System.Speech.Synthesis.SpeechSynthesizer
try {
    $voices = @($voice.GetInstalledVoices() | Where-Object {
        $_.Enabled -and $_.VoiceInfo.Culture.Name -eq 'zh-CN'
    } | ForEach-Object { $_.VoiceInfo.Name })
    [Console]::OutputEncoding = [System.Text.Encoding]::UTF8
    if ($env:FILM_TTS_OUTPUT) {
        if ($voices -notcontains $env:FILM_TTS_NAME) { throw 'No matching zh-CN SAPI voice' }
        $voice.SelectVoice($env:FILM_TTS_NAME)
        $voice.Rate = 1
        $voice.SetOutputToWaveFile($env:FILM_TTS_OUTPUT)
        $voice.Speak($env:FILM_TTS_TEXT)
    } else { ConvertTo-Json -InputObject $voices -Compress }
} finally { $voice.Dispose() }
"""


def windows_voice(name='', words='', dest=''):
    env = dict(os.environ, FILM_TTS_NAME=name, FILM_TTS_TEXT=words, FILM_TTS_OUTPUT=str(dest))
    cmd = ['powershell.exe', '-NoLogo', '-NoProfile', '-NonInteractive', '-Command', SPEECH]
    data = subprocess.check_output(cmd, env=env, timeout=90)
    return json.loads(data.decode('utf-8-sig')) if not dest else None


def list_local():
    if platform.system() == 'Darwin' and shutil.which('say'):
        listing = subprocess.check_output(['say', '-v', '?'], encoding='utf-8')
        names = re.findall(r'^(.+?)\s+zh_CN\s+#', listing, re.MULTILINE)
        unique = {}
        for name in sorted(names, key=lambda n: (not n.startswith('Ting'), '(' in n, n)):
            unique.setdefault(name.split(' (', 1)[0].casefold(), name)
        return list(unique.values())
    if platform.system() == 'Windows' and shutil.which('powershell.exe'):
        return list(dict.fromkeys(windows_voice()))
    return []


def voice_plan(roles, preferred):
    names = list_local()
    if not isinstance(preferred, dict) or any(r not in roles or n not in names for r, n in preferred.items()):
        raise ValueError(f'核对 systemVoices 中的角色及本机可用音色 {names}')
    remaining = [name for name in names if name not in preferred.values()]
    if len(names) < len(roles) or len(set(preferred.values())) < len(preferred):
        raise ValueError(f'需要 {len(roles)} 个不同的中文语音。可用 {names}，请补装或提供录音。')
    return {role: preferred[role] if role in preferred else remaining.pop(0) for role in roles}


def synthesize(rows, folder, preferred):
    plan = voice_plan(list(dict.fromkeys(r['role'] for r in rows)), preferred)
    for i, row in enumerate(rows):
        name = plan[row['role']]
        words = row.get('read', row['text'])
        if not isinstance(words, str) or not words.strip() or any(x in words for x in ['\0', '[[', ']]']):
            raise ValueError(f'第 {i+1} 行口播稿为空或含不支持的控制字符')
        stem = folder / f'local-{i+1:03d}'
        if platform.system() == 'Darwin':
            path = stem.with_suffix('.aiff')
            subprocess.run(['say', '-v', name, '-r', '212', '-o', path], input=words,
                           encoding='utf-8', timeout=90, check=True)
        else:
            path = stem.with_suffix('.wav')
            windows_voice(name, words, path)
        row['file'] = path.name
    return plan
