# 维护技能目录

- 在 `skills/<dev|fin|design|writing>/<name>/SKILL.md` 维护技能。YAML 头部的 `name` 必须与目录名相同且全仓唯一，`description` 要说明何时使用。
- 用户可只安装一个技能。脚本、资源和运行时引用都应位于该技能目录内，文件路径以技能或脚本所在目录为基准。配置与凭据留在本机。
- 增删或更名时同步更新 `README.md` 与 `README.en.md` 的链接。变更已发布名称或路径时说明兼容性影响，参见 [迁移记录](docs/migration.md)。
- `eval-workspaces/` 存放历史评测和研究资料。复跑回测时使用临时副本，避免覆盖原记录。变更金融技能时检查 `packages/` 中的分发包是否仍匹配。
- 写作仓库的 MIT 许可仅适用于该来源的内容。独立分发写作技能时保留许可副本。

## 验证

从仓库根目录检查技能目录、文档和 CLI 发现结果：

```bash
uv run --no-project --python 3.12 python -m unittest discover -s tests
npx skills add . --list
```

变更对应技能时再运行其测试：

```bash
uv run --no-project --python 3.12 python -m unittest discover -s skills/dev/dev-tools-update/tests
uv run --no-project --python 3.12 python -m unittest discover -s skills/writing/notion-to-blog/tests
```

设计渲染测试需要 Node.js、pnpm、Playwright 的 Chromium Headless Shell，并会从 jsDelivr 加载 Mermaid。渲染器会保留浏览器实例，使用 `--test-force-exit` 让 Node 在所有测试完成后退出（已验证 Node.js 26）：

```bash
cd skills/design/yy-design
pnpm install --ignore-scripts --lockfile=false
pnpm exec playwright install chromium --only-shell
node --test --test-force-exit tests/*.test.mjs
```

通过功能分支向 `main` 提交 PR，列出已验证的安装方式和测试结果。
<!-- TRELLIS:START -->
# Trellis Instructions

These instructions are for AI assistants working in this project.

This project is managed by Trellis. The working knowledge you need lives under `.trellis/`:

- `.trellis/workflow.md` — development phases, when to create tasks, skill routing
- `.trellis/spec/` — package- and layer-scoped coding guidelines (read before writing code in a given layer)
- `.trellis/workspace/` — per-developer journals and session traces
- `.trellis/tasks/` — active and archived tasks (PRDs, research, jsonl context)

If a Trellis command is available on your platform (e.g. `/trellis:finish-work`, `/trellis:continue`), prefer it over manual steps. Not every platform exposes every command.

If you're using Codex or another agent-capable tool, additional project-scoped helpers may live in:
- `.agents/skills/` — reusable Trellis skills
- `.codex/agents/` — optional custom subagents

Managed by Trellis. Edits outside this block are preserved; edits inside may be overwritten by a future `trellis update`.

<!-- TRELLIS:END -->
