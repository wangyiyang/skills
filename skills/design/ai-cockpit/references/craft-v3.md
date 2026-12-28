# 轻量档工艺

改构图、光纤大字、指挥塔、书壁或标签时读本文。画面规则见 [画面规则](design.md)。源码在 `templates/v3/src/`。

## 模块

| 要改的东西 | 先看 |
| --- | --- |
| 入口和交互 | `main.js`、`events.js` |
| 总览机位和大字范围 | `overview/scene.js` 的 `wordView`、`cameraOf` |
| 轨道、大字宽度、舞台尺寸 | `overview/layout.js` 的 `pickOrbits`、`wordWidth`、`stageSize` |
| 光纤大字 | `fiber.js` 的 `createWord`、`drawWord` |
| 技能节点 | `overview/skills.js` |
| 总览标签 | `overview/labels.js` 的 `drawLabels` |
| 指挥塔 | `tower/index.js`、`tower/draw.js`、`tower/slots.js` |
| 书壁 | `library/project.js` 的 `shelfPlan`、`library/shelves.js` |
| 指标和右栏 | `kpi.js`、`panel.js` |

数据只从 `data.js` 读。合计、排序、缺项隐藏都在这里和共用的 `scripts/config.mjs` 完成。

## 总览

六条轨道写在 `layout.js` 的 `ORBITS`。不足六组时，`pickOrbits` 取夹角最均匀的一组，空轨道不画。

组内技能按实际数量均分一圈，`slotRadius` 让相邻技能内外错开。

大字由共用字形扫成横向光纤。`wordWidth` 以三个字母为基准：两个字母收窄并长高，四个字母略放宽。`wordView` 用投影后的四角算出大字外框，标签避开这块区域。

标签按实测文字宽度放在节点左侧或右侧。放不下就隐藏次要标签，选中、告警和高负载优先保留。

## 数字员工和机器人

没有 `floors.staff` 或 `floors.bots` 时，对应视图和入口隐藏。楼层自上而下编号。每层成员由 `placeMembers` 安排：休息中的人先坐休息位，其余坐工位。

成员详情读配置里的 `stats` 和 `history`。缺了就隐藏该区块，不补演示数字。

## 知识库

书壁按单位数量分行，`shelfPlan` 决定层数和每层格数，末行不留半格空洞。少于上限时整体放大，让书壁仍占满舞台。

选中单位后右侧显示该单位明细。没有 `mix` 时改用全部单位的分布，并标明「全部单位」。

## 性能和退路

这一档只用 Canvas 2D，不依赖显卡。高分屏最多按 2 倍绘制。

系统开启「减弱动态效果」时，开场、镜头和装饰循环立即到位或停止。

## 改完

用示例配置构建，再跑：

```bash
node scripts/shoot.mjs --html <成品.html> --out <截图目录>
node scripts/check.mjs --html <成品.html>
node --test tests/v3.test.mjs
node --test --test-concurrency=1 tests/browser/v3.test.mjs
```

数量变化时，用 2 组和 6 组、4 个单位和 20 个单位各看一次总览、楼层和知识库。
