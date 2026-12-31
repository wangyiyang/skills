# 从一句要求到有声成片

以下步骤由 Agent 执行。新片先读资料、做事实核对、写故事和场景，再让渲染器处理确定的工程。命令行不能自行理解任意 Word 文件。每个示例的时长只服务于该示例。

## 1. 检查本机，必要时跑样片

先看[组件清单](components.md)。在材料所在的工作目录运行。`K` 是解压后含 SKILL.md 的绝对目录。首次允许联网时，把锁文件指定的包安装在临时工作区，完成后清理。已缓存且装有 pnpm 时可加 `--offline`。

macOS 终端

```sh
K="/实际目录/promo-film"
python3 "$K/scripts/film.py" doctor --probe
python3 "$K/scripts/film.py" demo wind "./风场-01"
python3 "$K/scripts/film.py" demo stock "./仓库-01"
```

Windows PowerShell

```powershell
$K = 'D:\实际目录\promo-film'
$env:PYTHONUTF8 = '1'
py -3 "$K\scripts\film.py" doctor --probe
py -3 "$K\scripts\film.py" demo wind ".\风场-01"
py -3 "$K\scripts\film.py" demo stock ".\仓库-01"
```

`doctor` 查依赖、编码器、滤镜与本机声音。`--probe` 再实际渲染 15 帧，验证中文、WebGL2 与 H.264。示例使用随包 FLAC，无需 Sound、系统语音或原制作者的账号。后续命令在 PowerShell 中将 `python3` 换为 `py -3`，或使用对应的 Python 3 解释器。

## 2. 把本次材料写进新工程

1. 读授权资料，核实单位、时间、数字、功能状态和受众。列出原始依据、片中表达与可见结果。原件和敏感对应表留在工程外。把可随工程交付的精简事实写到 UTF-8 文件 `摘要.md`，结构可参考[风场](../examples/wind/brief.md)或[仓库](../examples/stock/brief.md)。
2. 根据问题选起点。个人视角用 `wind`，双人追问用 `stock`。建全新目录，后续重新导出也换目录。以下以双人片为例。

```sh
python3 "$K/scripts/film.py" new stock "./项目-01" --brief "./摘要.md"
```

3. `--brief` 将摘要写入 `brief.md`，清掉示例标题、数字、章节、角色、台词与逐句录音。保留动作和声音的参考位置、示例配乐与音效。省略该参数得到可修改的完整样片。**由 Agent 完成**新的分镜、对白、场景代码和音频，不能把空工程交给用户。
4. 对照[示例清单](../examples/stock/project.json)填写 `project.json`。每条台词一个独立镜头标识。长句在自然停顿处拆开，画面可跨多句继续。把数据直接绑定到实体、标签与核算式，口播和字幕另行对账。

| 字段 | 内容 |
| --- | --- |
| `kind`、`title`、`label`、`data` | 场景注册名、片名、持续可见的事实状态和业务数据。自定义场景也要有 data 对象 |
| `lead`、`lines` | 片头秒数、按先后顺序排列的非空台词数组 |
| `scene`、`role`、`text`、`read` | 唯一动作标识、角色、单行字幕、可选的口播读法。read 供本机语音使用，发给配音工具时也按读法稿 |
| `file`、`pause` | 如 `audio/01.flac` 的工程内相对路径、说完额外停顿秒数。录音中的空白已经计时 |
| `fx` | 可选对象。file 为音效，gain 为 dB，at 为相对于本句发声段长度的非负比例，1 代表句尾。允许落入本句后的停顿，不能越过下一句起点 |
| `music`、`musicDb` | 背景乐的相对路径与增益 dB。根据听感调整。音乐需覆盖全片，过短时按自然乐句剪接或重新配乐 |
| `chapters` | 以 scene 为键、短章名为值，第一章绑定第一句。无章节可留空对象 |
| `systemVoices` | 可选。仅在本机合成时按角色指定 `doctor` 列出的名称，每个角色独占一个 |

## 3. 以原始材料重新设计三维动作

两个已有故事沿用各自的 `scene` 顺序和动作约束。对照 [wind.mjs](../assets/film/wind.mjs) 与 [stock.mjs](../assets/film/stock.mjs)。

- 风场的 `site` 是地点，`record` 是工单号，`target` 和 `mismatch` 用末位相同、首位不同的两位数字字符串。让遮挡、取景、重拍和归档可见。
- 仓库的 `site`、`source`、`sku` 表示主仓、调出仓与型号。整数满足 `total − reserved − pending = order − 1`，预留量 1 至 5、待验量 1 至 2、需求量 2 至 6。货位、缺口和跨仓运输对应同一批实体。
- **其他题材要重做镜头。** 先确定能改变故事结果的物体与动作。在工程 `studio` 内创建新模块，在 `main.mjs` 中 import 并注册到 Map，设置匹配的 kind。用新场景的核算规则和 `checkOrder` 替代原限制。删掉未使用的业务模型、模块导入与音效。只改清单不足以完成新题材。

场景工厂接收 `(data, renderer)`，初始化场景、模型、材质、光源，返回 `(g,t,s,voice,line) => { ... }`。`g` 为按 1920×1080 设计的画布，`t` 为绝对秒，`s` 为从 0 开始的句序加本句进度，`voice` 为每秒 30 次采样的音量包络，`line` 为当前台词。用 [core.mjs](../assets/film/core.mjs) 的 path、view、sun 等编排运动、机位和光。每帧重算状态，调用 `renderer.render(scene,camera)` 并将 `renderer.domElement` 画到 g。公共层自动画字幕、角色名及演示标识。先验证静音也能看懂的关键动作。换色或场景时复核文字对比度和角色避让。

## 4. 录音与配乐

优先按[声音导演方法](direction.md)获取获准的干声。先按角色分别听，锁定语气、数字和专名。获准的 Sound 仅接收本次允许发送的内容。遵循其当前技能，确认每次生成的结果，再保留选用的音频。需要保存新声音时，按工具要求单独获同意。不要把私人声音标识、原始续接文件、临时链接或密钥写入工程。

- **逐句录音**。在 `audio` 放好获准的音频，清单路径用正斜杠。本地导入优先用无损 WAV 或 FLAC。
- **整段干声**。试听并标时间。将 `[{"file":"take.wav","start":0.2,"end":3.4,"name":"01.flac"}]` 写入 `录音/manifest.json`，原录音放在清单旁，按实际情况增改条目。运行 `python3 "$K/scripts/split_takes.py" "录音/manifest.json" "分句-01"`。工具裁切、轻微淡入淡出并匹配增益。检查首尾字，复制选定文件到工程 audio 下。
- **没有插件**。用获准录音，或在 build 末尾加 `--system-voice` 让系统重读全部台词。macOS 用 say，Windows 用 Windows PowerShell 和 System.Speech，双人片要两个可用普通话声音。缺少时列出缺口，不能冒充已完成配音。系统音色通常较机械。系统语音模式的工程记录选声及命令，重建需相应的本机声音。
- **配乐与音效**。新音乐默认用获准的 Sound 制作原创器乐，也可使用用户提供的获准素材。无插件时可用随包示例原创音轨，先确认风格和长度。保留原分轨，音效落到真实动作上。不得自行下载商业歌曲。外部服务返回失败时遵守工具的处理规则。

## 5. 预览、检查和交付

```sh
python3 "$K/scripts/film.py" build "./项目-01" "./预览-01" --width 960 --fps 24 --no-zip
python3 "$K/scripts/film.py" build "./项目-01" "./成片-01" --fps 30
python3 "$K/scripts/voice_reel.py" "./成片-01/film.mp4" "./成片-01/timeline.json" "./抽听.wav" --role 仓库助手
```

- 把示例角色名替换为实际角色。`--role` 可从成片抽听同一角色的不同句子，`--picks 1,3,5` 可指定顺序。纯干声对听见[分轨命令](production.md)。
- 默认 1920×1080、30 fps。可选宽度 960、1280、1920，帧率 24、25、30、48、50、60。感觉慢先精简台词和停顿，再试 `--tempo 1.05`，复听语气并重新检查动作。两段命令使用相同的配音模式。
- 输出在工程外的全新目录。`film.mp4` 含烧录字幕，另有 `captions.srt`、`cover.jpg`、`subs.json`、`timeline.json`、`checks.json`。配置了章节或音效时会生成 `chapters.txt` 或 `events.json`。`editable.zip` 内含脚本、项目、实际使用的可交付音轨、重建命令和本次字幕时间等参考文件。
- 依[交付清单](delivery.md)解码、抽帧、试听、核对压缩包。技术报告的空警告列表不能证明台词、音色和事实正确。解压后按 [REBUILD](rebuild.md) 从新位置重建。把检查结果和未验证部分一起告诉用户。
