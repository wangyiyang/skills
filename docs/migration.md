# 从四个旧仓库迁移

`wangyiyang/skills` 是新的维护和安装入口。技能名称不变。原仓库的提交历史、分支和 PR 仍可在 GitHub 查阅。

## 已安装用户

1. 在原项目中运行 `npx skills list`，用户级安装用 `npx skills list -g`。如有本地修改，先备份。
2. 用新地址重新安装原来的技能，沿用原 Agent 和安装范围。例如，更新 Codex 用户级的 `rss-fetcher`：

   ```bash
   npx skills add wangyiyang/skills --skill rss-fetcher -a codex -g
   ```

3. 检查安装结果。旧地址不会自动重定向；手动安装、软链接和定时任务也要切换到新的技能目录。原来的一键全装命令现在会覆盖四个领域，建议用 `--skill` 明确选择。

## 来源快照

以下链接固定在迁移公告发布前的 `main` 提交。迁移不合并原 Git 历史，也不引入未合入 `main` 的分支内容。

| 来源 | 提交 | 原技能目录 | 新技能目录 |
| --- | --- | --- | --- |
| dev-agent-skills | [f91ee9378b6329f72c3c2504067b996261ab20fd](https://github.com/wangyiyang/dev-agent-skills/tree/f91ee9378b6329f72c3c2504067b996261ab20fd) | 仓库根目录 | [skills/dev/](../skills/dev/) |
| fin-agent-skills | [9683fcd3d27170b29b3f031a60ba436c7a9cc58b](https://github.com/wangyiyang/fin-agent-skills/tree/9683fcd3d27170b29b3f031a60ba436c7a9cc58b) | 仓库根目录 | [skills/fin/](../skills/fin/) |
| design-agent-skills | [7690d2437bc8762c73c92cfa18092d9dd1228195](https://github.com/wangyiyang/design-agent-skills/tree/7690d2437bc8762c73c92cfa18092d9dd1228195) | `skills/` | [skills/design/](../skills/design/) |
| writing-agent-skills | [9821deabb5b3031b7d385e90bf38661171a26b36](https://github.com/wangyiyang/writing-agent-skills/tree/9821deabb5b3031b7d385e90bf38661171a26b36) | `skills/` | [skills/writing/](../skills/writing/) |

## 配套文件与许可

- 各仓库的入口文档和忽略规则已合并。设计技能的仓库级测试位于 [tests/](../tests/)，随技能发布的测试保留在各自目录中。
- 金融回测、数据和评测记录位于 [eval-workspaces/asymmetric-grid-strategy/](../eval-workspaces/asymmetric-grid-strategy/)，分发包位于 [packages/](../packages/)。运行回测会在脚本旁写入同名结果文件，复现时请先复制工作区。
- 写作技能、[原创性评测](../eval-workspaces/content-originality-check/) 和[原写作文档](writing/)保留 [MIT 许可](../skills/writing/LICENSE)。每个写作技能带有该许可的副本，便于独立安装。历史评测和旧版设计记录中的路径仅表示运行时的环境。
- 开发、金融、设计仓库没有声明仓库级许可证，本次迁移不改变其授权范围。
