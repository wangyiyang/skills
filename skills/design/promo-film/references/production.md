# 单独制作镜头与精剪旧片

新片优先用[完整工作流](workflow.md)导出有声片。下文供接手旧工程、独立调试一项技术或精剪长片时使用。A 只有八秒无声动画，用于验证渲染器。

依次执行 A 独立镜头、B 录音组装、C 统一时间、D 字幕渲染、E 混音交付。接手旧片时可从相应步骤开始。

命令用 Bash 或 Zsh。从解压后的技能根目录开始。K 指向含 SKILL.md 的目录，工程放到指定项目下的全新版本目录，保持文件名不冲突。Python 3.9+ 只使用标准库，准备 FFmpeg 和 ffprobe。示例需要 Node.js 20+、pnpm 10、支持 WebGL2 的 Chrome 或 Edge、WebCodecs H.264 或 FFmpeg libx264、可显示中文的字体。生成环境与接手环境都要检查字体。

## A. 跑一个独立镜头

```sh
K="$PWD"
WORK="$(mktemp -d)"
cp -R "$K/assets/starter" "$WORK/film"
cd "$WORK/film"
pnpm install --frozen-lockfile --ignore-scripts
node "$K/scripts/render_canvas.mjs" motion.html example.mp4 --start 0 --end 8 --fps 60
```

检查 480 帧、1920×1080、无声。确认 09:40–10:10 的讨论会与 10:00 的评审重叠 10 分钟，讨论会提前到 09:00，评审前留下 30 分钟。示例只演示运动和状态变化，成片需按脚本重新设计场景。

在正式工程目录继续，保持 K 不变。使用已有 Python、Blender、ModernGL 等工程时，可沿用其渲染器和原生帧率，直接复用下面的语音与交付环节。

## B. 用实长建立时间轴

把已剪好头尾、声音获准使用的文件放在工程内，写成 `takes.json`。`text` 用屏幕字形，录音读法另存。`pause` 是本句后额外保留的秒数，包括尾句。

```json
[
  {"scene":"desk","role":"提问者","file":"takes/q.wav","text":"总数涨了，每家都涨了吗？","pause":0.36},
  {"scene":"chart","role":"助手","file":"takes/a.wav","text":"有两家低于去年。","pause":0.6}
]
```

```sh
FPS=60
python3 "$K/scripts/assemble.py" takes.json raw --lead 0.5 --fps "$FPS"
python3 "$K/scripts/voice_reel.py" raw/voice.wav raw/lines.json role.wav --role 助手
python3 "$K/scripts/voice_reel.py" raw/voice.wav raw/subs.json compare.wav --seconds 30
```

- `assemble.py` 输出 48 kHz 单声道干声、`lines.json` 角色与镜头表、`subs.json` 初始字幕。每段保留录音内的静音和音量，尾部补到整帧。常用 24、30、60 fps。重叠说话需独立分轨编辑。
- 用 `--role` 对听单个角色，用 `--picks 1,3,5` 指定 `subs.json` 中从 1 开始的序号，默认按时间分散抽取完整片段。工具只拼接，需实际试听。按实际停顿细分字幕，第一帧、末帧与发音对齐。
- 有成品干声和字幕时，从此处接入。`subs.json` 每行为 `[开始秒,结束秒,"文本"]`，按时间排序且不重叠。用 `[源秒,"动作",可选参数]` 记录音效等事件，用 `[[0,"开场"],[下一章源秒,"追问"]]` 记录章节。

## C. 统一调整声音、字幕、事件和镜头

```sh
D=$(ffprobe -v error -select_streams a:0 -show_entries stream=duration -of csv=p=0 raw/voice.wav)
python3 "$K/scripts/retime.py" raw/subs.json cut --duration "$D" --voice raw/voice.wav
```

默认不变速，生成 `cut/voice.wav`、`subs.json`、`captions.srt`、`times.json` 和 `pacing.mjs`。可在上述命令中加 `--events events.json --chapters chapters.json`，同时生成换算后的事件与 FFmetadata 章节文件。每次尝试用新目录。

- 自动试剪加 `--tempo 1.05 --max-gap 0.75 --keep-after 0 2`。按整轨速度变换，再限缩句间空白。0 表示片头，2 表示第二条字幕后，保护项仍随整体语速改变。只用与源片等长、起点为零的干声。非静音被截时工具会中止，重新标记或保护这段。变速后逐句复听和修正字幕，不要用配乐混合轨推断停顿。
- 精剪不同句速、特定镜头留白时，先剪好新版干声。把旧秒和新秒按 `[[0,0],[4,3],[8,6.5]]` 写入 `knots.json`，首尾与每个变速点都要有锚点，两列严格递增。用 `python3 "$K/scripts/retime.py" raw/subs.json cut2 --map knots.json`，可附事件和章节。此模式不生成干声。删整句、交换场序先编辑台本并重新组装。
- 原始镜头取 `sourceTime(新秒)`。原音效和转场取 `outputTime(旧秒)`。已换算的事件、字幕与章节直接读新秒，避免二次换算。配乐按乐句重剪和交叉淡化，再加重新定位的音效。

## D. 把字幕绘进画面并渲染

以示例的 `scene.mjs` 为起点。画面函数保留原时间，把原文件从 `window.drawFrame = drawFrame` 起的尾部替换为下例。按工程字体和最长句宽度重新排版。字幕过长按停顿拆句，不能让缩放破坏可读性。

```js
import { makeClock } from './cut/pacing.mjs'
const load = async name => (await fetch('./cut/' + name + '.json')).json()
const clock = makeClock(await load('times'))
const subs = await load('subs')
window.drawFrame = t => {
  drawFrame(clock.sourceTime(t))
  const row = subs.find(([a, b]) => a <= t && t < b)
  if (!row) return
  ctx.save()
  ctx.font = font(44)
  ctx.textAlign = 'center'
  ctx.fillStyle = 'rgba(0,0,0,.76)'
  const w = ctx.measureText(row[2]).width + 64
  if (w > 1740) throw Error('请拆分字幕 ' + row[2])
  ctx.fillRect(960 - w / 2, 927, w, 78)
  ctx.fillStyle = '#fff'
  ctx.fillText(row[2], 960, 981)
  ctx.restore()
}
window.drawFrame(0)
window.filmReady = true
if (!window.__seekRender) {
  const start = performance.now()
  requestAnimationFrame(function play(now) {
    window.drawFrame((now - start) / 1000 % clock.duration)
    requestAnimationFrame(play)
  })
}
```

在 HTML 目录树内放入所有依赖和字体。输出画布为正偶数尺寸的 `window.finalCanvas`，资源就绪后置 `window.filmReady=true`。仅渲染可信本地工程。需要时用 `CHROME_PATH` 指定本机浏览器。锁定随机种子，禁用渲染时的实时循环。测试乱序跳转和相同帧复现。

```sh
END=$(node -e 'const f=Number(process.argv[1]), t=require("./cut/times.json").at(-1)[1];console.log(Math.ceil(t*f-1e-8)/f)' "$FPS")
node "$K/scripts/render_canvas.mjs" motion.html picture.mp4 --start 0 --end "$END" --fps "$FPS"
```

渲染区间左闭右开，两端必须在整帧上。长片按场景拆成相同规格的片段，相邻段首尾帧号衔接。局部修改时按原片段起止重渲染，重拼后检查接缝。用 `ffmpeg -n -f concat -safe 1 -i parts.txt -c:v copy picture.mp4` 无损拼接，每行写 `file 'part-01.mp4'`，按播放顺序排列。

## E. 混音与交付

按[混音和验收清单](delivery.md) 用等长的画面、干声和可选背景轨输出成片。字幕已在 D 步绘制，封装不会自动读取 SRT。
