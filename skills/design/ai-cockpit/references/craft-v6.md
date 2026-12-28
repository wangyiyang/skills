# 旗舰档工艺

改构图、道路、标签、日照或性能时读本文。画面规则见 [画面规则](design.md)。源码在 `templates/v6/src/`。

## 模块

| 要改的东西 | 先看 |
| --- | --- |
| 入口和交互 | `main.js` |
| 场景循环、总览机位 | `scene.js` 的 `home`、`draw` |
| 组方位、台位、组名指向 | `layout.js` 的 `sites`、`spread`、`pads` |
| 地形高度、书廊位置 | `terrain.js` 的 `height`、`library`、`shelfAngle` |
| 知识库镜头 | `stacks.js` 的 `survey`、`closeup` |
| 道路走向和宽度 | `routes.js` 的 `network`、`halfWidth` |
| 总览标签 | `labels.js` 的 `offsetLabel` |
| 知识库标签 | `library.js` 的 `placeFlag` |
| 中央铭牌 | `metal.js` 的 `badge` |
| 日照 | `sun.js`、`lighting.js` |
| 性能 | `quality.js`、`optics.js` |
| 无图形加速 | `compat.js` |

数据只从 `data.js` 读。合计、排序、缺项隐藏都在这里和共用的 `scripts/config.mjs` 完成。

## 总览

六个组方位写在 `sites`。不足六组时，`spread` 取环上夹角最均匀的一组方位，空方位不立台、不修路。

每组六个台位写在 `pads`。技能不足六项时，`choosePads` 从原台位里挑分布最匀的一组，支路不交叉。

道路两端都引用实体坐标。组或技能不存在时，`network` 整段不画，避免断头。路宽由 `halfWidth` 在两端收窄，近看时接缝藏在底座下。

总览标签用 `offsetLabel` 按实测文字宽高避让。放不下时换一侧或上下错开，选中项优先保留。

中央铭牌画在 640×130 的画布上，字号从 86px 往下收，直到主题词宽度不超过 430px。

## 知识库

书廊位置在 `terrain.js` 的 `library`。单位按弧线 `shelfAngle` 排列。少于 20 个单位时从左端依次放下，`survey` 把镜头收近，让整排书柜仍占满面板左侧。

总览最多同时标 4 个单位。`placeFlag` 按实测宽高试几个位置：同一行、钉点另一侧、上一行。靠近右侧面板时改到上方或左侧，名称保持可见。选中最后一个单位时也要能看到名称。

有 `trend` 时，总览和单位详情都画入库曲线，标题按实际点数写「近 N 天」「近 N 个月」。单位没有自己的历史，曲线按容量占比折算并标「模拟」；日趋势最后一天用该单位的今日新增。没有 `trend`、`dimensions` 或代表文档时，对应区块隐藏，面板收短。

## 日照

`sun.js` 用配置里的经纬度和时区计算太阳方位。没填 `location` 时按北京。点击顶部时间可预览一天的光线，只改场景光影。

## 性能

`quality.js` 每秒看一次帧间隔。持续偏低时先关多重采样，再把分辨率降到 1、0.956、0.82、0.68；负载下降后再升回去。`optics.js` 负责泛光。

这档面向独立显卡或苹果 M 系列。1280×720 总览应能稳住交互；明显掉帧时先查分辨率档和阴影更新频率，再动构图。

## 退路

没有 WebGL2 时，`compat.js` 改成可点击的列表，技能和单位都能打开。

系统开启「减弱动态效果」时，开场、运镜和装饰循环立即到位或停止。

## 改完

用示例配置构建，再跑：

```bash
node scripts/shoot.mjs --html <成品.html> --out <截图目录>
node scripts/check.mjs --html <成品.html>
node --test tests/v6-roads.test.mjs tests/v6-sun.test.mjs
node --test --test-concurrency=1 tests/browser/v6-*.test.mjs
```

数量变化时，用 2 组和 6 组、4 个单位和 20 个单位各看一次总览和知识库。
