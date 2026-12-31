# 外部组件、插件和替代方式

重建两套示例只需要下表中的本机环境和已锁定的开源依赖。制作新片时，再按素材、配音和授权范围选择插件。

## 随包内容与运行环境

| 环节 | 随包提供 | 运行环境需提供 |
| --- | --- | --- |
| 内容策划 | 两份虚构原始材料、分镜清单、导演和录音方法 | 能读文件、写代码、执行本地命令的 Agent。云文档按原权限读取，可用等价本地导出 |
| 任务入口 | `scripts/film.py` 的 doctor / new / demo / build，Python 脚本只用标准库 | [Python](https://www.python.org/downloads/) 3.9+。Windows 用 `py -3` 或 `python`。建议启用 UTF-8 |
| 渲染程序 | 原创场景、镜头、动画、角色、图表、字幕、相对路径项目、依赖清单和锁文件 | [Node.js](https://nodejs.org/en/download) 20+ 和 [pnpm](https://pnpm.io/installation) 10。缺 pnpm 且允许联网时入口可用 npx 执行锁定版 pnpm |
| 三维与浏览器 | `assets/film/package.json` 与 `pnpm-lock.yaml`。运行时在临时工作区用冻结锁文件安装，不执行依赖生命周期脚本 | [Three.js](https://threejs.org/manual/pages/installation.html) 0.180.0，含 RoundedBoxGeometry。Playwright 1.62.1 和 playwright-core 1.62.1，macOS 还含可选 fsevents 2.3.2。首次需要可访问包仓库或已有缓存 |
| 图形与编码 | Three.js 建模、Canvas 2D 叠字、按绝对帧取景、回环地址加载，拦截外部页面请求 | [Chrome 或 Edge 浏览器](https://playwright.dev/docs/browsers)，需 WebGL2。优先 WebCodecs H.264，可用逐帧 JPEG 加 FFmpeg libx264 备选。支持 CHROME_PATH，最后尝试已装的 Playwright Chromium |
| 中文字体 | 字形区分自检和字体回退。字体需在本机安装 | Windows 先核对微软雅黑，macOS 先核对苹方，可自行安装有使用权的思源黑体或 Noto Sans CJK SC。跨平台字宽会变，重查每句 |
| 语音与音乐 | 单人、双人示例的逐句 FLAC、原创配乐和拟音，均为本次虚构示例制作。打开已有工程不需声音账号 | 新片优先用获准的 Sound 或用户录音。无插件可选本机普通话。新音乐优先使用 Sound 或用户提供的授权音乐，按成片长度剪辑 |
| 混音与检查 | 拼接、对白抽听、调速、章节、两遍响度、解码、黑帧和定格检测 | [FFmpeg 和 ffprobe](https://ffmpeg.org/download.html) 在 PATH 内。需 AAC、FLAC、MJPEG，建议有 libx264。用 doctor 核对滤镜 |
| 交付 | MP4、SRT、封面、时间表、章节、检查报告、可编辑工程 ZIP 和重建命令 | 可写且空间充足的本地目录。临时目录在输出父目录下，JPEG 备选占用更高。输出新建，旧版保留 |

### 首次使用

- 在带终端能力的 Agent 中指向解压后含 SKILL.md 的目录，读取其中的制作步骤。若宿主支持安装本地 Skill，可按该宿主的方式安装。单独打开网页或把文件贴到纯文字聊天里无法执行本机渲染。
- 执行 `python3 scripts/film.py doctor --probe`。Windows 用 `py -3 scripts/film.py doctor --probe`。没有可用命令时用上表官方入口或本机软件中心准备缺失组件。Agent 有权限时自行配置并复查，勿把安装包、密钥或全局环境目录打进技能。
- 不在标准位置时，macOS 用 `export CHROME_PATH="/实际路径/Google Chrome"`，PowerShell 用 `$env:CHROME_PATH = 'C:\实际路径\msedge.exe'`。路径指向可执行文件。浏览器编码异常可设置 `FILM_ENCODER=ffmpeg` 再测，仍需 WebGL2。
- 锁定依赖已缓存时加 `--offline`。它约束 pnpm 安装。此模式制作应使用本地材料和本地语音或已保存的音频，避免调用外部插件。渲染页面自身只取本地素材，预先将外链转为获准的本地副本。
- 若提示找不到编解码器、中文显示成方块，或本机禁止回环服务，先修复对应环境。不要把字幕、静音或黑帧缺失当作可接受的降级。

## 插件怎么选

| 需要的能力 | 工具和实际用途 | 没有时 |
| --- | --- | --- |
| 文档取材与调研 | 对应文档连接器、Notion、获准打开页面的浏览器、Web 搜索。只查任务所需内容，保留事实来源 | 使用本地 DOCX、PDF、Markdown、图片及用户导出的材料。区分不曾核实的内容 |
| 核对 Word 和成片 | Documents、PDF、Video Understanding 或本地可用的解读工具。画面另用 FFmpeg 与浏览器抽查 | 对已提供资料做本地提取，不能只用文件名或零星转写猜测全文 |
| 视觉素材 | ImageGen 可用于制作获准的新背景或贴图，原型用 Playwright 在脱敏状态下采集。两套样片均用代码建模 | 自建几何和可编辑矢量纹理，不依赖图片接口 |
| 有声制作 | Sound 的 audiogen:generate-audio 技能，使用 list_voices / get_voice 选声，获准后才 create_voice，extend_audio 按角色生成干声，generate_audio 生成配乐与拟音，get_audio_result 检查回执，必要时 list_generations 找旧片 | 未配置插件时优先导入录音，或用 `--system-voice`。服务已经拒绝、失败或结果未确认时遵循插件恢复规则，不能换工具绕过 |
| 本机语音 | macOS `say`，Windows PowerShell 和 [System.Speech 的已安装语音](https://learn.microsoft.com/en-us/dotnet/api/system.speech.synthesis.speechsynthesizer.getinstalledvoices?view=net-10.0-pp)。按角色分配不同的 zh-CN 声音 | 系统语音可能比较机械。双角色需两个可用中文声音。缺少时提供真人录音或通过系统设置补齐声音 |
| 工具交接 | Sound 在部分宿主会给文件链接。按宿主技能用本地文件、Library、download_file 或 Node REPL 加插件的 save_track.py 保存 | 先确认可以取回 WAV。工程只带选用的成品录音。任务编号、私人声音标识、原始续接文件和临时链接只在制作方环境保管 |
