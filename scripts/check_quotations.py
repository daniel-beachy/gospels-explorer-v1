"""Checks data/ot/quotations.json against the texts, the seed file and two published lists. Exits 1 on any problem."""
import json, re, sys, unicodedata
from common import OUT, ROOT
from ot_texts import expand, lxx, lxx_ref, hebrew, english

OT = ROOT / "data" / "ot"
GOS = {"Mt": "mt", "Mk": "mk", "Lk": "lk", "Jn": "jn"}
KINDS = ["quoted", "alluded", "linked"]
errors = []


def plain(s):
    s = unicodedata.normalize("NFD", s.lower().replace("ʼ", ""))
    return "".join(c for c in s if unicodedata.category(c) != "Mn" and (c.isalpha() or c.isspace()))


def verses(at, books={}):
    g, cv = at.split(" ")
    if not books:
        for k, f in GOS.items():
            books[k] = {v["r"]: v for v in json.loads((OUT / "gospels" / f"{f}.json").read_text())}
    c, v = cv.split(":")
    a, _, b = v.partition("-")
    return [books[g][f"{c}:{i}"] for i in range(int(a), int(b or a) + 1)]


def main():
    ps = json.loads((OT / "quotations.json").read_text())["passages"]
    lists = json.loads((OT / "published-lists.json").read_text())
    ids = [p["id"] for p in ps]
    if len(ids) != len(set(ids)):
        errors.append("ids repeat")
    if not 55 <= len(ps) <= 75:
        errors.append(f"{len(ps)} entries, expected 55 to 75")
    have, runs = {}, []
    for p in ps:
        whole = expand(p["ref"])
        if not p["reason"]:
            errors.append(f"{p['id']}: no reason")
        if p["kind"] != min((l["kind"] for l in p["links"]), key=KINDS.index):
            errors.append(f"{p['id']}: kind isn't the strongest of its links")
        for r in whole:
            if not lxx(r):
                errors.append(f"{r}: no Greek at {lxx_ref(r)}")
            if not english()[r] or not hebrew()[r]["words"]:
                errors.append(f"{r}: no Hebrew or English")
        for l in p["links"]:
            part = expand(l["ot"])
            if not set(part) <= set(whole):
                errors.append(f"{p['id']}: {l['ot']} is outside {p['ref']}")
            vs = verses(l["at"])
            if not all(v["w"] for v in vs):
                errors.append(f"{p['id']}: {l['at']} has no text")
            if l["kind"] == "quoted" and not l["formula"]:
                # with no "it is written", the wording itself has to show it
                a = set(plain(" ".join(lxx(r) for r in part)).split())
                b = plain(" ".join(w[0] for v in vs for w in v["w"])).split()
                n = sum(w in a for w in b if len(w) > 3)
                runs.append((n, l["ot"], l["at"]))
                if n < 2:
                    errors.append(f"{l['ot']} -> {l['at']}: called quoted, but only {n} words shared")
            for r in part:
                have.setdefault(r, set()).update((l["at"][:2], v["r"]) for v in vs)
    # every row of the seed list is covered
    seed = {}
    for line in (OT / "quotations-seed.tsv").read_text().splitlines():
        if line and not line.startswith("#"):
            seed[line.split("\t")[1]] = None
    for p in ps:
        for s in p["seed"]:
            if s not in seed:
                errors.append(f"{p['id']}: {s} isn't a seed row")
            seed[s] = p["id"]
    errors.extend(f"seed row {s} has no entry" for s, v in seed.items() if v is None)
    # every link on the published lists is here or explained
    for name in ("swete", "kalvesmaki"):
        n = 0
        for link in lists[name]["links"]:
            ot, at = link.split("@")
            if link in lists["left_out"]:
                continue
            g, cv = at.split(" ")
            c, v = cv.split(":")
            a, _, b = v.partition("-")
            want = {(g, f"{c}:{i}") for i in range(int(a), int(b or a) + 1)}
            got = set().union(*(have.get(r, set()) for r in expand(ot)))
            if want <= got:
                n += 1
            else:
                errors.append(f"{name}: {link} isn't in quotations.json")
        print(f"{name}: {n} of {len(lists[name]['links'])} links found, the rest explained")
    print(f"{len(ps)} entries, {sum(len(p['links']) for p in ps)} links,",
          ", ".join(f"{sum(p['kind'] == k for p in ps)} {k}" for k in KINDS), f"; {len(seed)} seed rows covered")
    if errors:
        print("\n".join(errors))
        sys.exit(1)


if __name__ == "__main__":
    main()
