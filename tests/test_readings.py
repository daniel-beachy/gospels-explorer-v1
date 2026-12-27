"""The build refuses readings that quote something their source or verse doesn't say, or that take sides.
Run: python3 -m unittest discover tests"""
import json, shutil, sys, tempfile, unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "scripts"))
import build_readings  # noqa: E402


class Readings(unittest.TestCase):
    def setUp(self):
        self.real = build_readings.HERE
        self.tmp = Path(tempfile.mkdtemp())
        shutil.copytree(self.real, self.tmp / "r")
        build_readings.HERE = self.tmp / "r"

    def tearDown(self):
        build_readings.HERE = self.real
        shutil.rmtree(self.tmp)

    def errors_with(self, part, old, new):
        f = build_readings.HERE / "isa-7-14.json"
        d = json.loads(f.read_text(encoding="utf-8"))
        self.assertIn(old, d["parts"][part])
        d["parts"][part] = d["parts"][part].replace(old, new)
        f.write_text(json.dumps(d), encoding="utf-8")
        return " | ".join(build_readings.compile_all()[1])

    def test_as_written(self):
        out, errors = build_readings.compile_all()
        self.assertEqual(errors, [])
        written = json.loads((ROOT / "public/data/ot/readings/isa-7-14.json").read_text(encoding="utf-8"))
        self.assertEqual(out["isa-7-14"], written, "run scripts/build_readings.py")

    def test_changed_quotation(self):
        self.assertIn("not checked against rashi-isa-7", self.errors_with("jewish", "My wife will conceive this year", "My wife will conceive next year"))

    def test_named_without_source(self):
        self.assertIn("Chrysostom is named without a source", self.errors_with("christian", "Many Christians today", "Chrysostom agrees. Many Christians today"))

    def test_changed_verse(self):
        self.assertIn("not in Isa 7:16", self.errors_with("setting", "before the boy knows enough", "before the child knows enough"))

    def test_wrong_hebrew(self):
        self.assertIn("not in the he of 7:14", self.errors_with("setting", "העלמה", "הבתולה"))

    def test_source_from_the_other_side(self):
        self.assertIn("is a christian source", self.errors_with("jewish", "Neither of them", "[[irenaeus]] Neither of them"))

    def test_quotation_without_a_source(self):
        self.assertIn("quotation without a source", self.errors_with("limits", "They can show", "“A line that nobody has checked”. They can show"))

    def test_takes_a_side(self):
        self.assertIn("says too much", self.errors_with("limits", "They can show", "This proves"))

    def test_lopsided(self):
        self.assertIn("balance", self.errors_with("jewish", "Neither of them", "more " * 90 + "Neither of them"))


if __name__ == "__main__":
    unittest.main()
