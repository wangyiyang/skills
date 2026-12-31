# Agent Skills

中文 · [English](README.en.md) · [在线技能目录](https://www.wangyiyang.cc/skills/)

这里统一维护开发、金融、设计和写作四类技能。使用 [Skills CLI](https://skills.sh/docs/cli) 按名称安装即可，不必复制整个仓库。

## 安装

```bash
# 只查看，不安装
npx skills add wangyiyang/skills --list

# 交互选择技能和目标 Agent
npx skills add wangyiyang/skills

# 只安装一个技能
npx skills add wangyiyang/skills --skill yy-design
```

默认安装到当前项目。加 `-a codex` 指定 Agent，加 `-g` 安装到用户目录。手动安装时，复制 `skills/<领域>/<技能名>/` 整个目录，包括脚本和资源。

**从旧仓库迁移？** 技能名不变。请在原来的安装范围内，用新仓库地址重新安装所需技能。旧安装的更新来源不会自动切换。详见[迁移说明](docs/migration.md)。

## 技能目录

| 领域 | 技能 | 用途 |
| --- | --- | --- |
| 开发 | [agree-and-execute](skills/dev/agree-and-execute/SKILL.md) | 将简短确认关联到上一步已明确的执行方案 |
| 开发 | [changelog-generator](skills/dev/changelog-generator/SKILL.md) | 根据 Git 提交生成更新日志和发布说明 |
| 开发 | [commit-push-pr](skills/dev/commit-push-pr/SKILL.md) | 整理改动、推送分支并创建 GitHub PR |
| 开发 | [dev-tools-update](skills/dev/dev-tools-update/SKILL.md) | 预览开发工具更新，确认后按配置执行 |
| 开发 | [fetch-github-issue-images](skills/dev/fetch-github-issue-images/SKILL.md) | 提取并下载 GitHub Issue 中的图片 |
| 开发 | [issue-worktree](skills/dev/issue-worktree/SKILL.md) | 从 GitHub 或 Linear Issue 创建分支和工作树 |
| 开发 | [prompt-engineering](skills/dev/prompt-engineering/SKILL.md) | 编写和改进提示词、命令及 Agent 指令 |
| 金融 | [asymmetric-grid-strategy](skills/fin/asymmetric-grid-strategy/SKILL.md) | 根据持仓和价格计算非对称网格策略信号 |
| 设计 | [ai-cockpit](skills/design/ai-cockpit/SKILL.md) | 用三档模板制作给领导汇报的 AI 能力驾驶舱，离线可演示 |
| 设计 | [promo-film](skills/design/promo-film/SKILL.md) | 把手册或业务数据做成中文三维动画宣传片，含旁白或双人问答、配乐、字幕和可编辑工程 |
| 设计 | [yy-design](skills/design/yy-design/SKILL.md) | 制作和评审交互原型、幻灯片、动画与信息图 |
| 写作 | [content-originality-check](skills/writing/content-originality-check/SKILL.md) | 在发布前检查稿件原创性并提出修改建议 |
| 写作 | [notion-to-blog](skills/writing/notion-to-blog/SKILL.md) | 将 Notion 页面转换为带图片的 Jekyll 文章 |
| 写作 | [rss-fetcher](skills/writing/rss-fetcher/SKILL.md) | 按时间范围抓取 RSS，过滤关键词并评分 |

## 配套资料

- [开发工具独立脚本与配置](skills/dev/dev-tools-update/references/standalone.md) · [YY Design 示例](skills/design/yy-design/README.md)
- [有声动画制作与样片重建](skills/design/promo-film/references/workflow.md) · [运行环境与可选插件](skills/design/promo-film/references/components.md)
- [金融技能分发包](packages/asymmetric-grid-strategy.skill) · [网格策略回测与评测](eval-workspaces/asymmetric-grid-strategy/)（仅供研究参考）
- [写作原创性评测](eval-workspaces/content-originality-check/) · [维护与测试](AGENTS.md)

## 关注公众号

![微信公众号二维码](https://www.wangyiyang.cc/images/qrcode.jpg)

## 许可

写作仓库迁入的内容保留 [MIT 许可](skills/writing/LICENSE)。该许可不覆盖其他领域；本仓库不另行授予统一许可。
