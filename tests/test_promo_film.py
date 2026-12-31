import json
from pathlib import Path
import subprocess
import sys
from tempfile import TemporaryDirectory
import unittest


SKILL = Path(__file__).resolve().parents[1] / "skills" / "design" / "promo-film"


class PromoFilmTests(unittest.TestCase):
    def test_both_demos_include_all_referenced_audio(self):
        for kind, roles in (("wind", 1), ("stock", 2)):
            with self.subTest(kind=kind):
                project = SKILL / "examples" / kind
                doc = json.loads((project / "project.json").read_text(encoding="utf-8"))
                lines = doc["lines"]
                self.assertEqual(len({line["role"] for line in lines}), roles)
                files = {doc["music"]} | {line["file"] for line in lines}
                files.update(line["fx"]["file"] for line in lines if "fx" in line)
                bundled = {p.relative_to(project).as_posix() for p in (project / "audio").glob("*")}
                self.assertEqual(files, bundled)
                for name in files:
                    with (project / name).open("rb") as track:
                        self.assertEqual(track.read(4), b"fLaC", name)

    def test_new_brief_removes_demo_content_and_keeps_renderer(self):
        for kind in ("wind", "stock"):
            with self.subTest(kind=kind), TemporaryDirectory() as folder:
                base = Path(folder)
                brief = base / "新材料.md"
                brief.write_text("一份新材料", encoding="utf-8")
                target = base / "新片 01"
                command = [sys.executable, SKILL / "scripts/film.py", "new", kind, target, "--brief", brief]
                subprocess.run(command, cwd=base, check=True, stdout=subprocess.DEVNULL)
                self.assertEqual((target / "brief.md").read_text(encoding="utf-8"), "一份新材料")
                doc = json.loads((target / "project.json").read_text(encoding="utf-8"))
                self.assertFalse(doc["data"] or doc["title"] or doc["chapters"])
                self.assertTrue(doc["lines"])
                for line in doc["lines"]:
                    self.assertFalse(line["role"] or line["text"] or line.get("read"))
                    self.assertFalse((target / line["file"]).exists())
                self.assertTrue((target / doc["music"]).is_file())
                for name in ("scripts/film.py", "studio/main.mjs", "studio/pnpm-lock.yaml"):
                    self.assertTrue((target / name).is_file(), name)
