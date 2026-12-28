# 进阶档工艺

改构图、地形、金属大字、书架或标签时读本文。画面规则见 [画面规则](design.md)。源码在 `templates/v5/src/`。

## 模块

| 要改的东西 | 先看 |
| --- | --- |
| 入口和交互 | `main.js`、`events.js`、`actions.js` |
| 场景循环 | `scene/render.js` |
| 组方位、柱位、书架、大字缩放 | `layout.js` 的 `planRoutes`、`planPillars`、`planShelves`、`fitTitle` |
| 地面高度 | `ground.js` 的 `groundHeight` |
| 主题字网格 | `scene/mesh/letters.js` |
| 总览实体和光效 | `scene/overview.js` |
| 书架 | `scene/shelves.js` |
| 标注 | `labels.js` 的 `titleBox`、`place` |
| 面板和趋势 | `panels.js`、`charts.js`、`data.js` 的 `trendOf` |
| 无图形加速 | `compat.js` |

数据只从 `data.js` 读。合计、排序、缺项隐藏都在这里和共用的 `scripts/config.mjs` 完成。

## 总览

六个组方位写在 `layout.js` 的 `SEATS`，正前方留空，不挡主题字。不足六组时，取分布最匀的一组方位。

技能沿本组线路排列。技能不足六项时，`planRoutes` 缩短线路终点，柱子不会拉得过稀。柱高表示调用量的相对多少，高负载和告警再加高。

主题字由共用字形倒角挤出。`fitTitle` 按字宽和字数缩放到台座上。标注用投影后的字形外框避让大字，并按实测文字宽高换位置；放不下就隐藏次要标签。

## 知识库

书架每行最多五个。`shelfRows` 让各行数量尽量接近，多出来的放后排。容量越大书架越高、书越多。少于 20 个单位时仍按行排满，不留半行空洞。

有 `trend` 时画入库曲线，标题按实际点数写「近 N 天」「近 N 个月」。折线画相邻两期累计差额；选中单位时，只有最后一天改用该单位的今日新增。没有 `trend` 就隐藏趋势。单位没有自己的历史时，曲线按容量占比折算并标「模拟」。

## 性能和退路

这一档用原生 WebGL2，成品大约 150KB。柱冠旋转时会重建总览网格，演示电脑明显掉帧时先查这里，再动构图。

没有 WebGL2 时，`compat.js` 改成可点击的列表，技能和单位都能打开。

系统开启「减弱动态效果」时，开场、运镜和装饰循环立即到位或停止。

质感提升如果不能让材质、光影和边缘明显好过当前画面，就保留现在这一版。构图、镜头、面板和操作不要一起改。

## 改完

用示例配置构建，再跑：

```bash
node scripts/shoot.mjs --html <成品.html> --out <截图目录>
node scripts/check.mjs --html <成品.html>
node --test tests/v5.test.mjs
node --test --test-concurrency=1 tests/browser/v5.test.mjs
```

数量变化时，用 2 组和 6 组、4 个单位和 20 个单位各看一次总览和知识库。
