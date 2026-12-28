# 技术设计

## 结论

一份配置 → 校验并算好合计 → 各档的数据适配 → esbuild 打包成单个 HTML。三档共用配置、字形和验收脚本，绘制引擎各自独立。

## 目录

```
skills/design/ai-cockpit/
  SKILL.md
  package.json
  THIRD_PARTY.md            three（MIT）、Studio Small 06（CC0）
  config/
    example.json            示例集团，6 组 × 6 项、20 个单位，主题词 HUB
  templates/
    shared/                 三档共用：cockpit.js（数据出口）、glyphs.js（字形）
    v3/ v5/ v6/             template.html + src/*.js + src/*.css
  scripts/
    config.mjs              读取、校验、计算
    build.mjs               构建命令
    browser.mjs             打开页面、检查越界与遮挡
    shoot.mjs               实拍
    check.mjs               验收
  references/               选档、配置、设计规则、工艺、参考图
  tests/*.test.mjs          不需要浏览器的测试
  tests/browser/*.test.mjs  需要浏览器的测试
```

共用代码放在技能目录内，满足「只装一个技能也能用」。

## 数据约定

### 配置（人和 AI 填写）

```jsonc
{
  "brand": { "company": "示例集团", "title": "示例集团 AI 工作台驾驶舱", "topic": "HUB", "logo": "logo.svg" },
  "demo": { "badge": "演示数据", "time": "2026-12-28T09:58:00" },
  "location": { "name": "北京", "latitude": 39.9042, "longitude": 116.4074, "utcOffset": 8 },
  "staff": { "total": 52, "online": 45, "tasks": 17860 },
  "bots": [{ "name": "项目机器人", "total": 72, "online": 63, "runs": 38420 }],
  "groups": [{
    "name": "财务与规划", "short": "财务规划",
    "skills": [{ "id": "S01", "name": "", "short": "", "owner": "", "status": "ok|busy|warn",
      "calls": 0, "qps": 0, "rate": 0, "ms": 0, "summary": "", "sources": [52, 32, 16] }]
  }],
  "units": [{ "name": "", "short": "", "category": "", "gb": 0, "items": 0, "docs": 0,
    "todayGb": 0, "todayItems": 0,
    "mix": { "domain": [], "usage": [], "format": [] },
    "samples": [{ "title": "", "tier": "", "format": "", "size": "", "cites": 0 }] }],
  "dimensions": { "domain": { "labels": [], "share": [] }, "usage": {}, "format": {} },
  "trend": { "days": [{ "label": "", "gb": 0, "items": 0 }], "months": [] },
  "activity": [{ "actor": "", "skill": "S08", "seconds": 0.78, "status": "ok" }],
  "cases": [{ "skill": "S32", "title": "", "result": "", "question": "", "advice": "", "note": "" }],
  "floors": { "staff": [{ "name": "", "short": "", "members": [{ "tag": "", "name": "",
    "status": "working|waiting|error|idle|done", "task": "", "metric": "",
    "stats": { "steps": 0, "done": 0, "hours": 0, "load": 0 },
    "history": [{ "time": "", "text": "", "status": "done" }] }] }], "bots": [] },
  "metrics": { "savedDays": 0, "closure": 0, "gpu": 0, "tokens": "", "growth": 0, "indexed": 0,
    "recall": 0, "searchP95": 0, "catalogs": 0, "tiers": "" }
}
```

- 必填：`brand.company/title/topic`、`staff`、`bots`、`groups`、`units`。其余可选，缺了就不显示。
- `items` 的单位是万条。技能放在组内，不写组号，避免下标填错。
- `cases`、`activity` 用技能 `id` 引用。没填时由技能自身的摘要、耗时、状态推出，不编造执行者。

### 计算后的数据（`scripts/config.mjs` 输出，页面里由 `templates/shared/cockpit.js` 导出）

在配置基础上增加：

- `groups[i]`：`{ index, name, short }`；`skills[i]`：配置字段加 `index`、`group`（组下标）、`slot`（组内序号）。
- `units[i]`：配置字段加 `index`、`id`（从 1 起）。
- `categories`：`[{ name, count }]`，按首次出现排序。
- `totals`：`skills, ok, busy, warn, calls, qps, rate, ms, units, gb, items, docs, todayGb, todayItems, maxGb, minGb, ratio, hasToday, bots, botsOnline, botRuns`。成功率和耗时按调用量加权。
- `floors.staff/bots`：加 `floor`（从上到下编号 n…1）、成员 `id`。
- `brand.logo`：data URL；没填时用占位徽标。

### 校验

一次列出全部问题，每条带字段路径和处理办法，有问题就以非零状态退出。检查数量上下限、文字宽度、数值范围、枚举、占比合计、引用是否存在、在线不超过总数、楼层成员不超过总数。

页面用 `innerHTML` 拼接，所以配置文字拒绝 `<`、`>`、英文双引号和 HTML 实体。这样不需要在三套模板里逐处转义。

## 构建

`node scripts/build.mjs --tier v3|v5|v6 --config <文件> [--out <文件>]`

1. `loadConfig()` 得到计算后的数据。
2. esbuild 打包 `src/main.js`，用 `define` 注入 `COCKPIT_DATA`；`.hdr` 按二进制内联。
3. 打包 `src/style.css`。
4. 填 `template.html`：`{{brand.title}}` 这类占位取数据字段并转义，`@@css`、`@@js`、`@@license` 填产物。占位取不到值时报错。

`shared/cockpit.js` 是数据的唯一出口。各档 `src/data.js` 把它转成引擎原有的字段名，绘制代码不直接读配置。

## 页面约定

每档页面提供 `window.cockpit`，验收和实拍脚本靠它切换画面，不依赖各档的元素编号：

```js
window.cockpit = {
  tier: 'v3',
  views: ['overview', 'staff', 'bots', 'library'], // v5、v6 只有 overview、library；没有数据的视图不列出
  count(view),        // 该视图可选中的项数：技能数、楼层数或单位数
  show(view, index),  // 不填 index 回到全景；填了就选中第几项
  theme('dark' | 'light')
}
```

## 字形

`shared/glyphs.js` 用凸多边形描述 A–Z、0–9，单位与 v5 原字相同：高 ±0.76，横笔粗 0.28，竖笔粗 0.42，两道横缝，字距 0.34。

- v5 取多边形做倒角挤出。
- v3 把多边形按 30 行扫描成横向线段，左斜 7 列，第 8、21 行留空。
- 36 个字母和数字统一由多边形生成，两档共用。
- v6 用系统字体绘制金属铭牌，直接换字。

## 各档改动

### v3

- 按数据、工具、配色、状态、光纤字、总览、书壁、图表、指挥塔、右栏、事件、主循环拆成模块；指挥塔工厂拆为状态、界面、几何、绘制、交互。
- 组数、组内技能数、单位数、楼层数、分布轴数改为按数据计算。
- 单元详情的步骤、工时、负载、历史改读 `stats` 和 `history`，缺失则不显示该区块。
- 没有 `floors.staff` 或 `floors.bots` 时隐藏对应视图和入口。
- 告警、最大容量、日期、KPI 目标改为计算。
- 删除没有调用方的代码。

### v5

- 按数据、数学、地形、布局、着色器、网格、渲染、相机、标注、面板、图表、事件拆分。
- 方位、灯柱、书架槽位按数据生成；最大容量取自数据；告警可以是 0 个。
- 四处修整见需求文档。无 WebGL2 时用列表显示技能和单位。
- 质感提升单独提交，便于回退。

### v6

- 原本已模块化。`data.js` 改读共用数据；写死的人数、案例、分类、巡览目标和地点改为计算。
- 组区和道路保持六个方位；技能不足时只生成存在的站点，端点缺失的连线不画，相邻道路仍接到实体。
- 单位不足 20 个时从书廊左端依次排列，入口不动。

## 验收脚本

- `browser.mjs`：打开页面，收集报错和外部请求；检查面板越界、文字溢出、按钮被遮挡。
- `check.mjs --html <文件>`：两种浏览器 × 三种分辨率 × 深浅主题 × 全部视图，断网运行。
- `shoot.mjs --html <文件> --out <目录>`：各视图、主题的实拍图。

原型比对在仓库外进行：固定随机数、时间和帧循环，原型与新版各截一张，生成并排图和差异图。

## 取舍

- **不抽公共渲染引擎**：三档的投影、材质、相机不同，合并会让每档都变复杂。
- **不用占位数字**：选填项缺失就隐藏，页面会空一些，但不会被追问出假数据。
- **字形自绘而不用字体文件**：避免字体授权，体积小，两档风格一致。
- **校验严格**：文字长度和数量超限直接报错，换来不用逐页检查溢出。

## 兼容与回退

新增目录，不改已发布技能的名称和路径。`yy-design` 只加一句分流说明。回退时删除目录和两份 README 的对应行即可。v5 质感提升单独一次提交。
