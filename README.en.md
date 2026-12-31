# Agent Skills

[中文](README.md) · English · [Online Catalog](https://www.wangyiyang.cc/skills/)

Install development, finance, design, and writing skills by name with the [Skills CLI](https://skills.sh/docs/cli). Each skill includes its own instructions and supporting files.

## Install

```bash
# List available skills without installing anything
npx skills add wangyiyang/skills --list

# Select skills and agents interactively
npx skills add wangyiyang/skills

# Install a single skill
npx skills add wangyiyang/skills --skill yy-design
```

The default scope is the current project. Use `-a codex` to select an agent or `-g` for a user-wide installation. For manual installs, copy the entire `skills/<domain>/<name>/` directory, including scripts and assets.

**Moving from an earlier repository?** Skill names are unchanged. Reinstall the skills you use from the new repository, keeping the same agent and scope. Existing installations do not switch update sources automatically. See the [migration notes](docs/migration.md).

## Catalog

| Domain | Skill | What it does |
| --- | --- | --- |
| Development | [agree-and-execute](skills/dev/agree-and-execute/SKILL.md) | Connect a brief approval to the previously agreed plan |
| Development | [changelog-generator](skills/dev/changelog-generator/SKILL.md) | Turn Git commits into changelogs and release notes |
| Development | [commit-push-pr](skills/dev/commit-push-pr/SKILL.md) | Organize changes, push a branch, and open a GitHub PR |
| Development | [dev-tools-update](skills/dev/dev-tools-update/SKILL.md) | Preview and explicitly apply configured tool updates |
| Development | [fetch-github-issue-images](skills/dev/fetch-github-issue-images/SKILL.md) | Extract and download images from GitHub issues |
| Development | [issue-worktree](skills/dev/issue-worktree/SKILL.md) | Create a branch and worktree for a GitHub or Linear issue |
| Development | [prompt-engineering](skills/dev/prompt-engineering/SKILL.md) | Write and refine prompts, commands, and agent instructions |
| Finance | [asymmetric-grid-strategy](skills/fin/asymmetric-grid-strategy/SKILL.md) | Calculate asymmetric grid signals from positions and prices |
| Design | [ai-cockpit](skills/design/ai-cockpit/SKILL.md) | Build an offline AI capability cockpit for executive briefings from three visual tiers |
| Design | [promo-film](skills/design/promo-film/SKILL.md) | Turn guides or data into 3D animated films with Mandarin narration or dialogue, music, subtitles, and editable projects |
| Design | [yy-design](skills/design/yy-design/SKILL.md) | Create and review prototypes, slide decks, animations, and infographics |
| Writing | [content-originality-check](skills/writing/content-originality-check/SKILL.md) | Review and revise drafts for originality before publication |
| Writing | [notion-to-blog](skills/writing/notion-to-blog/SKILL.md) | Turn Notion pages into Jekyll posts with images |
| Writing | [rss-fetcher](skills/writing/rss-fetcher/SKILL.md) | Fetch, filter, and score RSS entries by date and keywords |

## Resources

- [Standalone tool updater](skills/dev/dev-tools-update/references/standalone.md) · [YY Design examples](skills/design/yy-design/README.md)
- [Produce a film or rebuild the demos](skills/design/promo-film/references/workflow.md) · [Requirements and optional plugins](skills/design/promo-film/references/components.md)
- [Finance skill package](packages/asymmetric-grid-strategy.skill) · [Grid strategy backtests and evaluations](eval-workspaces/asymmetric-grid-strategy/) (research only)
- [Writing evaluations](eval-workspaces/content-originality-check/) · [Maintenance and tests](AGENTS.md)

## Follow the WeChat Official Account

![WeChat Official Account QR code](https://www.wangyiyang.cc/images/qrcode.jpg)

## Licensing

Material imported from the writing repository retains its [MIT license](skills/writing/LICENSE). It does not apply to the other domains. There is no repository-wide license grant.
