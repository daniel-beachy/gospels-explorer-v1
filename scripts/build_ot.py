"""Lines up each Gospel use of the Old Testament with the Greek and the Hebrew -> public/data/ot/

  build_ot.py            build index.json and one file per passage
  build_ot.py --packet   print the numbered words of every passage, for writing the hand-made files below

What is computed here, from the texts alone:
  same   the Gospel word stands in the Greek Old Testament passage in the same form
  root   the same dictionary word in a different form
What is written by hand (by AI, see data/ot/annot/) and only checked here:
  the dictionary form and plain English of each word of the Greek Old Testament
  span      which words of the Gospel verse are the quotation or echo
  changed   Gospel word -> the different Greek word whose place it takes
  heb       Gospel word -> Hebrew word it answers to: "=" same sense, "~" same place but a different sense
Anything in the span with no partner is added; anything in the Old Testament words with no partner is left out.
"""
import json, re, sys, unicodedata
from common import OUT, ROOT
from ot_texts import english, expand, heb_ref, hebrew, lxx, lxx_ref, split_ref

OT = ROOT / "data" / "ot"
GOS = {"Mt": "mt", "Mk": "mk", "Lk": "lk", "Jn": "jn"}
SAME, ROOT_, CHANGED = "same", "root", "changed"
CONTENT = {"noun", "verb", "adj", "num", "adv", "pron"}
FUNCTION = {"ὁ", "καί", "δέ", "ἐν", "εἰς", "ἐκ", "ἐπί", "ἀπό", "αὐτός", "σύ", "ἐγώ", "ὅτι", "γάρ", "οὗτος", "πρός", "ὅς",
            "κατά", "μετά", "διά", "εἰμί", "οὐ", "μή", "ἵνα", "ἡμεῖς", "ὑμεῖς", "ἀλλά", "ἤ", "τίς", "τις", "ἐάν", "ἄν", "ὡς",
            "περί", "πρό", "ὑπέρ", "παρά", "ὑπό", "ἀντί", "ἕως", "οὐδέ", "μηδέ", "τε", "ἑαυτοῦ", "πᾶς"}
errors = []


def bare(s):
    s = unicodedata.normalize("NFD", s.lower())
    return "".join(c for c in s if unicodedata.category(c) != "Mn" and c.isalpha())


def form(s):
    """A spelling-neutral form: no accents, no movable nu, elided prepositions restored."""
    b = bare(s.replace("ʼ", ""))
    b = {"επ": "επι", "εφ": "επι", "απ": "απο", "αφ": "απο", "αλλ": "αλλα", "κατ": "κατα", "καθ": "κατα", "μετ": "μετα",
         "μεθ": "μετα", "δι": "δια", "παρ": "παρα", "υπ": "υπο", "ανθ": "αντι", "αντ": "αντι", "εξ": "εκ", "ουκ": "ου",
         "ουχ": "ου", "δαυειδ": "δαυιδ", "εινεκε": "ενεκα", "εινεκεν": "ενεκα", "ενεκεν": "ενεκα"}.get(b, b)
    return re.sub(r"(?<=[ιε])ν$", "", b) if len(b) > 3 else b


def lxx_tokens(ref):
    """[word, punctuation after] for one verse."""
    out = []
    for w in lxx(ref).split():
        m = re.match(r"^(.*?)([.,;·:]*)$", w)
        if bare(m[1]):
            out.append([m[1].replace("ʼ", "’"), m[2]])
    return out


def gospel():
    books = {}
    for k, f in GOS.items():
        books[k] = {v["r"]: v for v in json.loads((OUT / "gospels" / f"{f}.json").read_text(encoding="utf-8"))}
    return books


def verses_of(at, books):
    g, cv = at.split(" ")
    c, v = cv.split(":")
    a, _, b = v.partition("-")
    return [books[g][f"{c}:{i}"] for i in range(int(a), int(b or a) + 1)]


def lemma_table(books):
    """Dictionary forms known from the Gospels: form -> the lemmas it stands for there, commonest first."""
    t = {}
    for b in books.values():
        for v in b.values():
            for w in v["w"]:
                d = t.setdefault(form(w[0]), {})
                k = unicodedata.normalize("NFC", w[2])
                d[k] = d.get(k, 0) + 1
    return {k: sorted(d, key=d.get, reverse=True) for k, d in t.items()}


def packet(books, only=None):
    known = lemma_table(books)
    ps = json.loads((OT / "quotations.json").read_text(encoding="utf-8"))["passages"]
    seen = set()
    for p in ps:
        if only and p["id"].split("-")[0] not in only:
            continue
        print(f"\n=== {p['id']}  {p['ref']}  {p['title']}")
        for l in p["links"]:
            for r in expand(l["ot"]):
                if r in seen:
                    continue
                seen.add(r)
                print(f"\n{r}  (Brenton {lxx_ref(r)}, Hebrew {heb_ref(r)})  BSB: {english()[r]}")
                print("  L " + "  ".join(f"{i}:{w[0]}{w[1]}<{'|'.join(known.get(form(w[0]), ['?'])[:2])}>" for i, w in enumerate(lxx_tokens(r))))
                print("  H " + "  ".join(f"{i}:{w[0].split(chr(92))[0]}[{w[2]}]" for i, w in enumerate(hebrew()[r]["words"])))
        for l in p["links"]:
            toks = [w for v in verses_of(l["at"], books) for w in v["w"]]
            print(f"\n{l['ot']} > {l['at']}  ({l['kind']})")
            print("  G " + "  ".join(f"{i}:{w[0]}[{w[3]}]" for i, w in enumerate(toks)))


if __name__ == "__main__":
    if sys.argv[1:2] == ["--packet"]:
        packet(gospel(), set(sys.argv[2:]) or None)
