from pathlib import Path
import unittest


ROOT = Path(__file__).resolve().parents[1]


class CatalogTests(unittest.TestCase):
    def test_migrated_skills_keep_their_public_names(self):
        expected = {
            "dev": (
                "agree-and-execute", "changelog-generator", "commit-push-pr",
                "dev-tools-update", "fetch-github-issue-images", "issue-worktree",
                "prompt-engineering",
            ),
            "fin": ("asymmetric-grid-strategy",),
            "design": ("yy-design",),
            "writing": ("content-originality-check", "notion-to-blog", "rss-fetcher"),
        }
        for domain, names in expected.items():
            for name in names:
                with self.subTest(skill=name):
                    entry = ROOT / "skills" / domain / name / "SKILL.md"
                    self.assertTrue(entry.is_file(), str(entry))
                    metadata = entry.read_text(encoding="utf-8").split("---", 2)[1]
                    self.assertIn(f"name: {name}", metadata.splitlines())

    def test_both_readmes_link_to_every_skill(self):
        entries = list((ROOT / "skills").glob("*/*/SKILL.md"))
        names = [entry.parent.name for entry in entries]
        self.assertEqual(len(names), len(set(names)), "Skill names must be unique across domains")
        for filename in ("README.md", "README.en.md"):
            with self.subTest(readme=filename):
                text = (ROOT / filename).read_text(encoding="utf-8")
                for entry in entries:
                    self.assertIn(f"({entry.relative_to(ROOT).as_posix()})", text)
