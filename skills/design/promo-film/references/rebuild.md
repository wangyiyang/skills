# 重建有声短片

在含 `project.json` 的目录运行。准备 Python 3.9+、Node.js 20+、pnpm 10、支持 WebGL2 的 Chrome 或 Edge、中文字体，以及有 AAC 和 H.264 支持的 FFmpeg 与 ffprobe。首次联网安装锁定依赖。已有本地 pnpm 和缓存时可加 `--offline`。Windows 把 `python3` 换成 `py -3`。命令可交给有本机执行能力的 Agent。

```sh
python3 scripts/film.py doctor --probe
python3 scripts/film.py build . ../export-01
```

- 交付包里的 `command.txt` 记录原片渲染参数。重建时优先按该文件运行，将输出目录换成工程外的全新目录。参考字幕、导出时间表和检测结果在 `reference`，不要把它们当作编辑入口。
- `brief.md` 是可交付的材料摘要。按 `project.json` 的 lines 顺序检查 audio 里的录音。替换台词时同步更新录音、字幕、专名读法与画面。音效、背景乐和不同角色的声音分别处理。
- 使用 `--system-voice` 会用本机中文语音重读整片。若交付包含 `system-voices.json`，请核对原本的声音名称，可在 `project.json` 的 `systemVoices` 中指定本机可用的角色映射。系统语音工程不含系统声音文件，其他电脑重建效果可能不同。随包两支示例使用选定的分句录音，重建无需声音插件。
- `studio/main.mjs` 负责画面。scene 指定动作，role 指定角色，text 是字幕，read 为可选的数字与专名读法，pause 为句末额外等待秒数。fx.at 为本句发声片段长度的比例，可以延伸到本句结束后的停顿内，gain 为 dB。所有音频放在工程内，核对使用和交付权限。
- 换题材同时修改 studio 下的模型、镜头、场景文字与数据校验。先以 `--width 960 --no-zip` 导出预览。修改后听完整片，核对音画、字幕、业务数值和章节。
