# 实施计划

## 顺序

1. **共用部分**：`scripts/config.mjs`、`scripts/build.mjs`、`templates/shared/`、`config/example.json`、`package.json`、配置与字形测试。
   → 验证：`pnpm test` 通过；示例配置校验通过；坏配置能一次列出全部问题。
2. **本机比对工具**（仓库外）：从原型抽取真实数据生成临时配置；固定时间和随机数截图；并排图与差异图。
   → 验证：原型自身两次截图完全一致。
3. **三档模板**（目录互不重叠，可并行）：
   - v3：拆模块 → 抽配置 → 支持数量变化 → 比对。
   - v5：拆模块 → 抽配置 → 比对 → 四处修整。
   - v6：抽配置 → 支持数量变化 → 迁移测试 → 比对。
   → 验证：真实数据构建与原型逐张比对；示例、最小、上限三种配置都能构建且无报错。
4. **v5 质感提升**：抗锯齿 → 高精度缓冲 → 阴影 → 材质 → 泛光，每步截图对比。
   → 验证：同机位前后对比，不如原版就回退；1280×720 帧率不低于提升前的一半且不低于 30。
5. **文档**：`SKILL.md`、`references/`、参考图、两份 README、`yy-design` 分流说明。
   → 验证：`tests/` 全部通过；`npx skills add . --list` 能发现。
6. **验收**：A1–A6。
7. **提交**：泄密检查 → 按关注点分次提交 → 推送 → 开 PR → 删除临时配置。

## 子任务规则

- 子任务只改自己那一档的目录：`templates/v3/`、`templates/v5/`、`templates/v6/` 和对应的 `tests/<档>*.mjs`。需要改共用部分时写进结果，由主任务统一改。
- 先用脚本按行切分原型再修改，不手抄绘制代码。
- 不执行 `git add`、`git commit`、`git push`。
- 真实数据只出现在临时目录。代码注释、测试数据、提交内容都用虚构名称。

## 验证命令

```bash
cd skills/design/ai-cockpit
pnpm install --ignore-scripts
pnpm test
node scripts/build.mjs --tier v3 --config config/example.json --out /tmp/cockpit-v3.html
node scripts/check.mjs --html /tmp/cockpit-v3.html
```

从仓库根目录：

```bash
uv run --no-project --python 3.12 python -m unittest discover -s tests
npx skills add . --list
```

## 风险与回退点

| 风险 | 应对 |
| --- | --- |
| 拆分大文件时改动绘制顺序，画面变化 | 先只拆不改，比对通过后再抽配置 |
| 数量减少后出现断头路、空洞或越界 | 最小配置和 4 组 12 单位配置都截图检查 |
| 质感提升降低帧率或画面变差 | 单独提交，保留未提升版本 |
| 内部信息进入提交历史 | 每次提交前检查暂存内容，图片只用虚构数据截图 |
