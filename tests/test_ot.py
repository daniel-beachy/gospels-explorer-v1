"""Five passages worked out by hand from the texts, before the build was run on them, and the verse numbers.
"root" is the same word in another form, or another word from the same root (ekalesa for metekalesa, argyria for argyrous).
Run: python3 -m unittest discover tests"""
import json, sys, unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "scripts"))
from ot_texts import heb_ref, lxx, lxx_ref  # noqa: E402


def link(pid, g, ref):
    p = json.loads((ROOT / "public" / "data" / "ot" / f"{pid}.json").read_text(encoding="utf-8"))
    l = next(l for l in p["links"] if l["g"] == g and l["ref"] == ref)
    verses = {v["r"]: v for v in p["verses"]}
    out = []
    for w in l["words"]:
        if w[5]:
            greek = f"{w[6][2]} {verses[w[6][0]]['g'][w[6][1]][0]}" if w[6] else "added"
            hebrew = f"{w[7][2]} {verses[w[7][0]]['h'][w[7][1]][2]}" if w[7] else "added"
            out.append((w[0], greek, hebrew))
    return out


class ByHand(unittest.TestCase):
    maxDiff = None

    def greek(self, pid, g, ref, want):
        got = [(a, b) for a, b, _ in link(pid, g, ref)]
        want = [tuple(x.split(" = ")) for x in want.strip().split("\n")]
        self.assertEqual(got, [(a.strip(), b.strip()) for a, b in want])

    def hebrew(self, pid, g, ref, want):
        got = {a: c for a, _, c in link(pid, g, ref)}
        for a, c in want.items():
            self.assertEqual(got[a], c, a)

    def test_isaiah_7_14(self):
        self.greek("isa-7-14", "mt", "1:23", """Ἰδοὺ = same ἰδοὺ
            ἡ = same ἡ
            παρθένος = same παρθένος
            ἐν = same ἐν
            γαστρὶ = same γαστρὶ
            ἕξει = changed λήψεται
            καὶ = same καὶ
            τέξεται = same τέξεται
            υἱόν = same υἱὸν
            καὶ = same καὶ
            καλέσουσιν = root καλέσεις
            τὸ = same τὸ
            ὄνομα = same ὄνομα
            αὐτοῦ = same αὐτοῦ
            Ἐμμανουήλ = same Ἐμμανουήλ""")
        # Hebrew almah is "young woman"; the verb is "she will call"
        self.hebrew("isa-7-14", "mt", "1:23", {"παρθένος": "changed the young woman", "τέξεται": "same and will bear",
                                               "υἱόν": "same a son", "καλέσουσιν": "changed and she will call",
                                               "Ἐμμανουήλ": "same Immanuel"})

    def test_isaiah_40_3(self):
        want = """Φωνὴ = same Φωνὴ
            βοῶντος = same βοῶντος
            ἐν = same ἐν
            τῇ = same τῇ
            ἐρήμῳ = same ἐρήμῳ
            Ἑτοιμάσατε = same ἑτοιμάσατε
            τὴν = same τὴν
            ὁδὸν = same ὁδὸν
            κυρίου = same Κυρίου
            εὐθείας = same εὐθείας
            ποιεῖτε = same ποιεῖτε
            τὰς = same τὰς
            τρίβους = same τρίβους
            αὐτοῦ = changed Θεοῦ"""
        self.greek("isa-40-3", "mt", "3:3", want)
        self.greek("isa-40-3", "mk", "1:3", want.replace("Φωνὴ = ", "φωνὴ = ", 1))
        # John alone runs the two commands into one verb
        got = {a: b for a, b, _ in link("isa-40-3", "jn", "1:23")}
        self.assertEqual(got["ὁδὸν"], "same ὁδὸν")
        self.assertNotIn("same", got["Εὐθύνατε"])

    def test_hosea_11_1(self):
        self.greek("hos-11-1", "mt", "2:15", """Ἐξ = same ἐξ
            Αἰγύπτου = same Αἰγύπτου
            ἐκάλεσα = root μετεκάλεσα
            τὸν = root τὰ
            υἱόν = changed τέκνα
            μου = changed αὐτοῦ""")
        # against the Hebrew nothing is changed
        self.assertTrue(all(c.startswith("same") for _, _, c in link("hos-11-1", "mt", "2:15")))

    def test_psalm_22_18(self):
        self.greek("psa-22", "jn", "19:24", """Διεμερίσαντο = same Διεμερίσαντο
            τὰ = same τὰ
            ἱμάτιά = same ἱμάτιά
            μου = same μου
            ἑαυτοῖς = same ἑαυτοῖς
            καὶ = same καὶ
            ἐπὶ = same ἐπὶ
            τὸν = same τὸν
            ἱματισμόν = same ἱματισμόν
            μου = same μου
            ἔβαλον = same ἔβαλον
            κλῆρον = same κλῆρον""")
        mark = {a: b for a, b, _ in link("psa-22", "mk", "15:24")}
        self.assertEqual(mark["διαμερίζονται"], "root Διεμερίσαντο")
        self.assertEqual(mark["ἱμάτια"], "same ἱμάτιά")
        self.assertEqual(mark["βάλλοντες"], "root ἔβαλον")
        self.assertEqual(mark["κλῆρον"], "same κλῆρον")

    def test_zechariah_11(self):
        got = link("zec-11-12", "mt", "27:9-10")
        greek = [(a, b) for a, b, _ in got]
        self.assertIn(("ἔλαβον", "same ἔλαβον"), greek)
        self.assertIn(("τριάκοντα", "same τριάκοντα"), greek)
        self.assertIn(("ἀργύρια", "root ἀργυροῦς"), greek)
        self.assertIn(("κεραμέως", "changed χωνευτήριον"), greek)   # potter, where this Greek has a furnace
        self.assertIn(("ἀγρὸν", "added"), greek)                     # the field is in neither text
        hebrew = {a: c for a, _, c in got}
        self.assertEqual(hebrew["ἀγρὸν"], "added")
        self.assertTrue(hebrew["κεραμέως"].startswith("same"))


class Numbers(unittest.TestCase):
    def test_numbers(self):
        for english, heb, greek, word in [
            ("Isa 9:1", "8:23", "8:23", "Ζαβυλὼν"), ("Isa 9:2", "9:1", "9:1", "λαὸς"), ("Jer 31:15", "31:15", "38:15", "Ῥαχὴλ"),
            ("Psa 22:18", "22:19", "21:19", "ἱμάτιά"), ("Psa 82:6", "82:6", "81:6", "θεοί"), ("Psa 8:2", "8:3", "8:3", "νηπίων"),
            ("Mic 5:2", "5:1", "5:1", "Βηθλεὲμ"), ("Mal 4:5", "3:23", "3:22", "Ἠλίαν"), ("Jon 1:17", "2:1", "2:1", "κήτει"),
            ("Exo 21:17", "21:17", "21:16", "κακολογῶν"), ("Exo 20:13", "20:13", "20:15", "φονεύσεις"),
            ("Zec 11:13", "11:13", "11:13", "χωνευτήριον"), ("Dan 9:27", "9:27", "9:27", "βδέλυγμα"),
        ]:
            self.assertEqual((heb_ref(english), lxx_ref(english)), (heb, greek), english)
            self.assertIn(word, lxx(english), english)


if __name__ == "__main__":
    unittest.main()
