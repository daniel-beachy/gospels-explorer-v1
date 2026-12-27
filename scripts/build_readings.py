"""Compile data/ot/readings/ into public/data/ot/readings/, checking every quoted word on the way.

One file per passage: {"id", "parts": {setting, jewish, christian, disputed, limits}}. sources.json lists the sources.
In the text:
  {key| words}          words quoted from a source; must be in checked.json (written by check_sources.py) and at most 15 words
  [[key]]               a source without a quotation
  {he 7:14 עלמה}        a Hebrew word, {gr 7:14 παρθένος} a word of the old Greek; must be in that verse (accents ignored)
  {en 7:16 words}       English of the passage's own book, {en mt 1:23 words} of a Gospel; must be in the Berean text
  {mt 1:23 παρθένος}    Greek of a Gospel
  {tr words}            our own translation of the word before it, at most 6 words
Passages without readings yet get a file that says so.
"""
import hashlib, json, re, sys, unicodedata
from common import OUT, ROOT
from check_sources import words

HERE = ROOT / "data" / "ot" / "readings"
PARTS = ("setting", "jewish", "christian", "disputed", "limits")
ALLOWED = {"jewish": {"jewish"}, "christian": {"christian"}}
MARK = re.compile(r"\[\[([a-z0-9-]+)\]\]|\{([^}]+)\}")
# The section never says that a prophecy did or didn't come true, and never declares a winner.
# Whoever is named in the Jewish or the Christian reading needs a source in that reading: name -> start of the source's key.
NAMED = {"Rashi": "rashi-", "Ibn Ezra": "ezra-", "Rashbam": "rashbam-", "Nachmanides": "ramban-", "Radak": "radak-", "Sforno": "sforno-",
         "Maimonides": "maimonides-", "Targum": "targum-", "Mishnah": "mishnah-", "Genesis Rabbah": "genesis-rabbah", "Chrysostom": "chrysostom-",
         "Augustine": "augustine-", "Calvin": "calvin-", "Justin": "justin-", "Irenaeus": "irenaeus", "Jerome": "jerome", "Origen": "origen",
         "Cyril": "cyril-", "Tertullian": "tertullian-"}
BANNED = re.compile(r"came true|come true|proves|disproves|debunk|obviously|clearly|of course", re.I)


def bare(s):
    s = unicodedata.normalize("NFD", s.lower())
    return "".join(c for c in s if unicodedata.category(c) != "Mn" and (c.isalpha() or c.isspace())).split()


def has(run, text):
    want, have = bare(run), bare(re.sub("[־\\-]", " ", text))
    return bool(want) and any(have[i:i + len(want)] == want for i in range(len(have) - len(want) + 1))


def compile_all():
    errors, out = [], {}
    sources = json.loads((HERE / "sources.json").read_text(encoding="utf-8"))
    checked = json.loads((HERE / "checked.json").read_text(encoding="utf-8"))
    bsb = json.loads((ROOT / "data" / "ot" / "bsb-chapters.json").read_text(encoding="utf-8"))["verses"]
    gospels = {g: {v["r"]: v for v in json.loads((OUT / "gospels" / f"{g}.json").read_text(encoding="utf-8"))} for g in ("mt", "mk", "lk", "jn")}
    passages = json.loads((OUT / "ot" / "index.json").read_text(encoding="utf-8"))["passages"]
    known = {p["id"] for p in passages}
    for f in HERE.glob("*-*.json"):
        if f.stem not in known:
            errors.append(f"{f.name}: no such passage")
    for meta in passages:
        pid = meta["id"]
        f = HERE / f"{pid}.json"
        if not f.exists():
            out[pid] = {"id": pid, "parts": None, "sources": []}
            continue
        raw = json.loads(f.read_text(encoding="utf-8"))
        p = json.loads((OUT / "ot" / f"{pid}.json").read_text(encoding="utf-8"))
        verses = {v["r"]: v for v in p["around"]}
        order, parts = [], {}

        def err(part, msg):
            errors.append(f"{pid} {part}: {msg}")

        def number(part, k):
            if k not in sources:
                err(part, f"unknown source {k}"); return 0
            if k not in checked or checked[k]["url"] != sources[k]["url"]:
                err(part, f"{k} has not been opened: run check_sources.py")
            if sources[k]["tradition"] not in ALLOWED.get(part, {"jewish", "christian", "scholarly"}):
                err(part, f"{k} is a {sources[k]['tradition']} source")
            if k not in order:
                order.append(k)
            return order.index(k) + 1

        def segment(part, m):
            if m[1]:
                return {"n": number(part, m[1])}
            body = m[2]
            q = re.match(r"([a-z0-9-]+)\| ?(.+)$", body, re.S)
            if q:
                k, t = q[1], q[2].strip()
                if len(t.split()) > 15:
                    err(part, f"more than 15 words: {t}")
                if t not in checked.get(k, {}).get("quotes", []):
                    err(part, f"not checked against {k}: {t}")
                return {"q": t, "n": number(part, k)}
            if body.startswith("tr "):
                if len(body.split()) > 7:
                    err(part, f"translation too long: {body[3:]}")
                return f"“{body[3:]}”"
            s = re.match(r"(he|gr|mt|mk|lk|jn|en(?: (?:mt|mk|lk|jn))?) (\d+:\d+) (.+)$", body, re.S)
            if not s:
                err(part, f"can't read {{{body}}}"); return body
            kind, ref, t = s[1], s[2], s[3].strip()
            if kind == "en":
                if words(t) not in words(bsb.get(f"{p['book']} {ref}", "")):
                    err(part, f"not in {p['book']} {ref}: {t}")
                return {"q": t, "r": f"{p['name']} {ref}"}
            if kind.startswith("en "):
                g = kind[3:]
                if words(t) not in words(gospels[g].get(ref, {}).get("en", "")):
                    err(part, f"not in {g} {ref}: {t}")
                return {"q": t, "r": ref, "g": g}
            if kind in ("he", "gr"):
                v = verses.get(ref)
                if not v or not has(t, v["h" if kind == "he" else "g"]):
                    err(part, f"not in the {kind} of {ref}: {t}")
                return {"w": t, "l": kind}
            if not has(t, " ".join(w[0] for w in gospels[kind].get(ref, {}).get("w", []))):
                err(part, f"not in the Greek of {kind} {ref}: {t}")
            return {"w": t, "l": "gr"}

        for part in PARTS:
            text = raw["parts"].get(part, "")
            if not text:
                err(part, "missing"); continue
            loose = MARK.sub("", text)
            for q in re.findall(r"“([^”]*)”", loose):
                if len(q.split()) > 3:
                    err(part, f"quotation without a source: “{q}”")
            if BANNED.search(loose):
                err(part, f"says too much: {BANNED.search(loose)[0]}")
            if part in ALLOWED:
                keys = [a or b for a, b in re.findall(r"\[\[([a-z0-9-]+)\]\]|\{([a-z0-9-]+)\|", text)]
                for name, start in NAMED.items():
                    if re.search(rf"\b{name}\b", loose) and not any(k.startswith(start) for k in keys):
                        err(part, f"{name} is named without a source")
            paras = []
            for para in text.split("\n\n"):
                segs, at = [], 0
                for m in MARK.finditer(para):
                    if m.start() > at:
                        segs.append(para[at:m.start()])
                    if m[1] and segs and isinstance(segs[-1], str):
                        segs[-1] = segs[-1].rstrip()  # a source number belongs to the word before it
                    segs.append(segment(part, m)); at = m.end()
                if at < len(para):
                    segs.append(para[at:])
                paras.append(segs)
            parts[part] = paras
        n = {k: len(re.sub(r"\[\[.*?\]\]", "", raw["parts"].get(k, "")).split()) for k in PARTS}
        three = [n["setting"], n["jewish"], n["christian"]]
        if max(three) > 1.5 * min(three):
            err("balance", f"the three readings run to {three} words; none may be more than half as long again as another")
        for t in ("jewish", "christian"):
            if len({k for k in order if sources.get(k, {}).get("tradition") == t}) < 2 and not raw.get("short"):
                err(t, "fewer than two sources")
        out[pid] = {"id": pid, "parts": parts, "sources": [{**{x: sources[k][x] for x in ("title", "when", "tradition", "url")}, "opened": checked.get(k, {}).get("opened")} for k in order if k in sources]}
    return out, errors


def fingerprint(pid):
    parts = json.loads((HERE / f"{pid}.json").read_text(encoding="utf-8"))["parts"]
    return hashlib.sha256(json.dumps(parts, ensure_ascii=False, sort_keys=True).encode()).hexdigest()[:12]


def main():
    out, errors = compile_all()
    if errors:
        print("\n".join(errors)); sys.exit(1)
    d = OUT / "ot" / "readings"
    d.mkdir(parents=True, exist_ok=True)
    for pid, r in out.items():
        (d / f"{pid}.json").write_text(json.dumps(r, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    done = [r for r in out.values() if r["parts"]]
    # data/ot/checks.json records the fact-check. Say so when a text has changed since.
    record = json.loads((ROOT / "data" / "ot" / "checks.json").read_text(encoding="utf-8"))["passages"]
    changed = [r["id"] for r in done if record.get(r["id"], {}).get("words") != fingerprint(r["id"])]
    if changed:
        print("not fact-checked in this wording:", ", ".join(changed))
    print(f"readings: {len(done)} of {len(out)} passages, {sum(len(r['sources']) for r in done)} source links")


if __name__ == "__main__":
    main()
