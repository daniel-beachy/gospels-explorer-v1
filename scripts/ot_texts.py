"""Loads the three Old Testament texts and answers for any of them by English verse number.

  Hebrew   data/ot/tahot-chapters.json      STEPBible TAHOT (CC BY 4.0), keyed by English number, Hebrew number kept
  Greek    data/ot/lxx-brenton-usfm.zip     Brenton's Septuagint (public domain); Daniel is Theodotion's version
  English  data/ot/bsb-chapters.json        Berean Standard Bible (public domain), cut by fetch_bsb() below

Rebuild the English extract with: python3 scripts/ot_texts.py --bsb <path to bsb.txt from bereanbible.com>
"""
import json, re, sys, zipfile
from functools import lru_cache
from common import ROOT

OT = ROOT / "data" / "ot"
BOOKS = {"Gen": "Genesis", "Exo": "Exodus", "Lev": "Leviticus", "Num": "Numbers", "Deu": "Deuteronomy",
         "2Sa": "2 Samuel", "Psa": "Psalm", "Isa": "Isaiah", "Jer": "Jeremiah", "Dan": "Daniel", "Hos": "Hosea",
         "Jon": "Jonah", "Mic": "Micah", "Zec": "Zechariah", "Mal": "Malachi"}
LXX_FILE = {"Gen": "02-GEN", "Exo": "03-EXO", "Lev": "04-LEV", "Num": "05-NUM", "Deu": "06-DEU", "2Sa": "11-2SA",
            "Psa": "20-PSA", "Isa": "24-ISA", "Jer": "25-JER", "Dan": "66-DAG", "Hos": "29-HOS", "Jon": "33-JON",
            "Mic": "34-MIC", "Zec": "39-ZEC", "Mal": "40-MAL"}
# Places where Brenton's number is neither the English nor the Hebrew one (English -> Brenton).
LXX_ODD = {"Exo 20:13": "20:15", "Exo 20:14": "20:13", "Exo 20:15": "20:14",   # his order: adultery, theft, murder
           "Exo 21:15": "21:15", "Exo 21:16": "21:17", "Exo 21:17": "21:16",
           "Mal 4:4": "3:24", "Mal 4:5": "3:22", "Mal 4:6": "3:23"}

# Last words of each psalm's title, which the BSB file runs into verse 1.
TITLES = {"8": "A Psalm of David.", "16": "A Miktam of David.", "22": "A Psalm of David.", "31": "A Psalm of David.",
          "34": "the king drove him away.", "41": "A Psalm of David.", "69": "Of David.", "78": "A Maskil of Asaph.",
          "82": "A Psalm of Asaph.", "110": "A Psalm of David."}


def split_ref(ref):
    b, cv = ref.split(" ")
    c, v = cv.split(":")
    return b, int(c), int(v)


def expand(ref):
    """'Isa 52:13-53:12' or 'Isa 7:14' -> list of single English refs."""
    m = re.fullmatch(r"(\w+) (\d+):(\d+)(?:-(?:(\d+):)?(\d+))?", ref)
    if not m:
        raise ValueError(f"bad reference {ref!r}")
    b, c1, v1, c2, v2 = m[1], int(m[2]), int(m[3]), int(m[4] or m[2]), int(m[5] or m[3])
    out, c, v = [], c1, v1
    while (c, v) <= (c2, v2):
        if f"{b} {c}:{v}" in hebrew():
            out.append(f"{b} {c}:{v}")
            v += 1
        else:
            if c == c2:
                raise ValueError(f"{ref}: no verse {b} {c}:{v}")
            c, v = c + 1, 1
    return out


@lru_cache(None)
def hebrew():
    return json.loads((OT / "tahot-chapters.json").read_text(encoding="utf-8"))["verses"]


@lru_cache(None)
def english():
    return json.loads((OT / "bsb-chapters.json").read_text(encoding="utf-8"))["verses"]


@lru_cache(None)
def _lxx_book(b):
    z = zipfile.ZipFile(OT / "lxx-brenton-usfm.zip")
    name = next(n for n in z.namelist() if n.startswith(LXX_FILE[b]))
    out, ch, cur = {}, None, None
    for line in z.read(name).decode("utf-8").splitlines():
        line = line.strip()
        if m := re.match(r"\\c (\d+)", line):
            ch, cur = int(m[1]), None
        elif m := re.match(r"\\v (\d+)\s*(.*)", line):
            cur = f"{ch}:{m[1]}"
            out[cur] = (out.get(cur, "") + " " + m[2]).strip()
        elif cur and (t := re.sub(r"^\\\w+\s*", "", line)):
            out[cur] += " " + t
    return out


def heb_ref(ref):
    """English ref -> 'chapter:verse' in the Hebrew Bible."""
    return (hebrew()[ref]["heb"] or ref.split(" ")[1]).replace(".", ":")


def lxx_ref(ref):
    """English ref -> 'chapter:verse' in Brenton's Septuagint."""
    if ref in LXX_ODD:
        return LXX_ODD[ref]
    b, c, _ = split_ref(ref)
    hc, hv = heb_ref(ref).split(":")
    if b == "Psa" and 11 <= c <= 113:      # Psalms 9 and 10 are one psalm in Greek
        hc = str(c - 1)
    elif b == "Psa" and 117 <= c <= 146:
        hc = str(c - 1)
    elif b == "Jer" and c == 31:           # the Greek puts the oracles against the nations earlier
        hc = "38"
    return f"{hc}:{hv}"


def lxx(ref):
    return _lxx_book(split_ref(ref)[0]).get(lxx_ref(ref), "")


def fetch_bsb(path):
    want = {k.split(":")[0] for k in hebrew()}
    long = {v: k for k, v in BOOKS.items()}
    out = {}
    for line in open(path, encoding="utf-8-sig"):
        m = re.match(r"(.+?) (\d+):(\d+)\t(.*)", line)
        if m and m[1] in long and f"{long[m[1]]} {m[2]}" in want:
            out[f"{long[m[1]]} {m[2]}:{m[3]}"] = m[4].strip()
        # The psalm titles are part of verse 1 in the BSB file; the Hebrew extract has them as verse 0.
        title = TITLES.get(m[2]) if m and m[1] == "Psalm" and m[3] == "1" else None
        if title and f"Psa {m[2]}" in want:
            body = out[f"Psa {m[2]}:1"]
            cut = body.index(title) + len(title)
            out[f"Psa {m[2]}:0"], out[f"Psa {m[2]}:1"] = body[:cut].strip(), body[cut:].strip()
    assert set(out) == set(hebrew()), sorted(set(out) ^ set(hebrew()))[:10]
    (OT / "bsb-chapters.json").write_text(json.dumps(
        {"_source": "Berean Standard Bible, public domain, https://bereanbible.com/bsb.txt", "verses": out},
        ensure_ascii=False, indent=0) + "\n", encoding="utf-8")
    print(len(out), "verses")


if __name__ == "__main__":
    if sys.argv[1:2] == ["--bsb"]:
        fetch_bsb(sys.argv[2])
