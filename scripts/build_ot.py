"""Lines up each Gospel use of the Old Testament with the Greek and the Hebrew -> public/data/ot/

  build_ot.py            build index.json and one file per passage
  build_ot.py --packet   print the numbered words of every passage, for writing the hand-made files below

What is computed here, from the texts alone:
  same   the Gospel word stands in the Greek Old Testament passage in the same form
  root   the same dictionary word in a different form, or a word from the same root (KIN below)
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
# Different dictionary words from one root, among those that stand in for each other in these passages.
KIN = [set(x.split()) for x in """καλέω μετακαλέω ἐπικαλέω|κολλάω προσκολλάω|στρέφω ἐπιστρέφω|σκοτία σκότος|κλαίω ἀποκλαίω|κράζω κραυγάζω
ἀποστέλλω ἐξαποστέλλω|ἐμπτύω ἔμπτυσμα|ῥαπίζω ῥάπισμα|ἀναβλέπω ἀνάβλεψις|εὐθύνω εὐθύς|ἀργύριον ἀργυροῦς|ἅγιος ἁγιάζω|ὁράω ἐφοράω
πτέρνα πτερνισμός|ἀκούω ἀκοή|ἀνίστημι ἐξανίστημι|οἰκιακός οἶκος|μαρτυρία μάρτυς|ὁδός εὐοδόω|κρύπτω ἀποκρύπτω|βασιλεύω βασιλεία
ἱστάνω ἵστημι|εὐθεῖα εὐθύς|φέρω ἐκφέρω|ἔρχομαι ἐξέρχομαι""".replace("\n", "|").split("|")]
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
    for w in re.sub(r"\bμή ποτε\b", "μήποτε", lxx(ref)).split():      # printed as two words in Psalm 91:12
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


# ---------- the hand-made files ----------
def load_annotations():
    greek, links = {}, {}
    for f in sorted((OT / "annot").glob("*.json")):
        d = json.loads(f.read_text(encoding="utf-8"))
        for part, into in ((d.get("greek", {}), greek), (d.get("links", {}), links)):
            for k, v in part.items():
                if k in into:
                    errors.append(f"{f.name}: {k} is there twice")
                into[k] = v
    return greek, links


def greek_verse(ref, greek, known):
    """The verse as [word, punctuation, dictionary form, gloss]."""
    toks = lxx_tokens(ref)
    a = greek.get(ref)
    if a is None:
        errors.append(f"{ref}: no glosses for the Greek")
        return [[*t, "", ""] for t in toks]
    if len(a["gloss"]) != len(toks):
        errors.append(f"{ref}: {len(a['gloss'])} glosses for {len(toks)} Greek words")
        return [[*t, "", ""] for t in toks]
    out = []
    for i, (w, p) in enumerate(toks):
        lemma = a.get("lemma", {}).get(str(i)) or known.get(form(w), [None])[0]
        if not lemma:
            errors.append(f"{ref}: no dictionary form for word {i}, {w}")
        if not a["gloss"][i].strip():
            errors.append(f"{ref}: no gloss for word {i}, {w}")
        out.append([w, p, unicodedata.normalize("NFC", lemma or ""), a["gloss"][i].strip()])
    return out


def ranges(x):
    if isinstance(x, int):
        return [x]
    a, _, b = str(x).partition("-")
    return list(range(int(a), int(b or a) + 1))


# ---------- the match with the Greek ----------
def level(g, o):
    """g = Gospel token, o = Old Testament token. 0 none, 1 same root, 2 same form."""
    lg, lo = bare(g[2]), bare(o[2])
    # short words can look alike and be different words (ἡ "the", ἤ "or", ᾖ "is")
    if form(g[0]) == form(o[0]) and (len(form(g[0])) > 3 or lg == lo or not lo):
        return 2
    if lg != lo:
        kin = any({unicodedata.normalize("NFC", g[2]), unicodedata.normalize("NFC", o[2])} <= k for k in KIN)
        return 1 if kin else 0
    return 2 if g[4] == "N-PRI" else 1       # a name spelled differently is still the same name


def weight(g, lv):
    content = unicodedata.normalize("NFC", g[2]) not in FUNCTION
    return (4 if content else 1) + (1 if lv == 2 else 0)


def match_greek(G, span, O, fixed=None):
    """Pairs Gospel word -> (Old Testament word, level).

    Takes the best run of matching words in the same order (one missing word on either side allowed inside a run),
    then the next best among what is left, so clauses that changed places are still found. A run needs a word that
    carries meaning: "and the" alone is no evidence of anything, though three small words in a row in the same form are."""
    fixed = fixed or {}                                 # hand-made pairs; they also steady the small words beside them
    free_g, free_o, pairs = set(span) - set(fixed), set(range(len(O))) - set(fixed.values()), {}
    lv = {(i, j): l for i in span for j in free_o if (l := level(G[i], O[j]))}
    while True:
        best, best_s = None, 0
        for i, j in lv:
            if i not in free_g or j not in free_o:
                continue
            run, s, a, b = [(i, j)], weight(G[i], lv[i, j]), i, j
            while True:
                nxt = next(((a + x, b + y) for x, y in ((1, 1), (1, 2), (2, 1), (2, 2), (1, 3), (3, 1), (2, 3), (3, 2))
                            if (a + x, b + y) in lv and a + x in free_g and b + y in free_o), None)
                if not nxt:
                    break
                s += weight(G[nxt[0]], lv[nxt]) - 0.6 * (nxt[0] - a + nxt[1] - b - 2)
                a, b = nxt
                run.append(nxt)
            # ties go to the run nearest what is already matched
            near = min((abs((i - j) - (p - q)) for p, (q, _) in pairs.items()), default=0)
            s -= min(near, 50) * 0.02
            exact = sum(1 for (x, y), (x2, y2) in zip(run, run[1:]) if x2 - x == 1 and y2 - y == 1 and lv[x2, y2] == 2)
            if s > best_s and (any(weight(G[x], 1) > 1 for x, _ in run) or (exact == len(run) - 1 >= 2 and lv[run[0]] == 2)):
                best, best_s = run, s
        if not best:
            break
        for i, j in best:
            pairs[i] = (j, lv[i, j])
            free_g.discard(i)
            free_o.discard(j)
        if not any(weight(G[x], 1) > 1 for x, _ in best):
            fixed = {**fixed, **{i: j for i, j in best}}
    # Small words are placed afresh, each beside the words around it: "me" next to its own verb, not an earlier "me".
    small = {i for i, (j, l) in pairs.items() if weight(G[i], 1) == 1 and i not in fixed}
    for i in small:
        free_g.add(i)
        free_o.add(pairs.pop(i)[0])
    while True:
        anchors = {**{i: j for i, (j, _) in pairs.items()}, **fixed}
        best = None
        for (i, j), l in lv.items():
            if i not in free_g or j not in free_o or weight(G[i], 1) != 1:
                continue
            for a, b in anchors.items():
                far, slip = abs(i - a), abs((i - a) - (j - b))
                if far <= 4 and slip <= 2 and (l == 2 or (far == 1 and slip == 0)):
                    cost = (slip * 2 + far + (0 if l == 2 else 1.5) + (0 if a > i else 0.1), i, j)   # they lean on what follows
                    if best is None or cost < best:
                        best = cost
        if best is None:
            return pairs
        _, i, j = best
        pairs[i] = (j, lv[i, j])
        free_g.discard(i)
        free_o.discard(j)


def build_link(link, a, books, greek, known):
    where = f"{link['ot']} > {link['at']}"
    refs = expand(link["ot"])
    G = [w for v in verses_of(link["at"], books) for w in v["w"]]
    O, at_o = [], []                                   # Greek words of the passage, and "verse.word" for each
    for r in refs:
        for i, w in enumerate(greek_verse(r, greek, known)):
            O.append(w)
            at_o.append((r, i))
    v_of = {}
    for r in refs:
        v_of.setdefault(str(split_ref(r)[2]), r)
    span = [i for x, y in a["span"] for i in range(x, y + 1)]
    if not span or max(span) >= len(G) or len(set(span)) != len(span):
        errors.append(f"{where}: bad span")
        return None

    def spot(s, size):
        v, _, i = str(s).partition(".")
        if v not in v_of or not i.isdigit() or int(i) >= size(v_of[v]):
            errors.append(f"{where}: no word {s}")
            return None
        return v_of[v], int(i)

    fixed = {}
    for part in ("changed", "same"):
        for x, s in a.get(part, []):
            o = spot(s, lambda r: len(lxx_tokens(r)))
            for i in ranges(x):
                if i not in span:
                    errors.append(f"{where}: {part} word {i} is outside the span")
                elif o:
                    fixed[i] = at_o.index(o)
                    alike = form(G[i][0]) == form(O[fixed[i]][0]) or bare(G[i][2]) == bare(O[fixed[i]][2])
                    if alike if part == "changed" else not level(G[i], O[fixed[i]]):
                        errors.append(f"{where}: {i} {G[i][0]} is called {part} against {O[fixed[i]][0]}")
    alone = set(a.get("none", []))                       # words that only look as if they had a partner
    pairs = match_greek(G, [i for i in span if i not in alone], O, fixed)
    pairs.update({i: (j, level(G[i], O[j])) for i, j in fixed.items() if level(G[i], O[j])})
    g = {i: {"g": [at_o[j], SAME if l == 2 else ROOT_]} for i, (j, l) in pairs.items()}
    g.update({i: {"g": [at_o[j], CHANGED]} for i, j in fixed.items() if i not in pairs})
    for x, s, kind in a.get("heb", []):
        o = spot(s, lambda r: len(hebrew()[r]["words"]))
        if kind not in ("=", "~"):
            errors.append(f"{where}: heb mark {kind!r}")
        for i in ranges(x):
            if i not in span:
                errors.append(f"{where}: heb word {i} is outside the span")
            elif o:
                if "h" in g.get(i, {}):
                    errors.append(f"{where}: {i} {G[i][0]} has two Hebrew words")
                g.setdefault(i, {})["h"] = [o, "same" if kind == "=" else "changed"]
    return {"G": G, "O": O, "at_o": at_o, "span": span, "map": g, "refs": refs}


def show(link, b):
    G, name = b["G"], f"{link['ot']} > {link['at']} ({link['kind']})"
    word = {k: w[0] for k, w in zip(b["at_o"], b["O"])}
    print(f"\n{name}")
    for i in b["span"]:
        m = b["map"].get(i, {})
        gk = f"{m['g'][1]}: {word[m['g'][0]]}" if "g" in m else "ADDED"
        he = "ADDED"
        if "h" in m:
            r, j = m["h"][0]
            w = hebrew()[r]["words"][j]
            he = f"{m['h'][1]}: {w[2]}"
        print(f"  {i:3} {G[i][0]:16} [{G[i][3]}]".ljust(46), gk.ljust(30), he)
    used = {tuple(m["g"][0]) for m in b["map"].values() if "g" in m}
    print("  left out of the Greek:", " ".join(w[0] for k, w in zip(b["at_o"], b["O"]) if k not in used) or "nothing")


def load_passages():
    return json.loads((OT / "quotations.json").read_text(encoding="utf-8"))["passages"]


def check(only):
    books = gospel()
    known = lemma_table(books)
    greek, links = load_annotations()
    done = 0
    for p in load_passages():
        if p["id"].split("-")[0] not in only:
            continue
        for l in p["links"]:
            a = links.get(f"{l['ot']} > {l['at']}")
            if a is None:
                errors.append(f"{l['ot']} > {l['at']}: not written")
                continue
            b = build_link(l, a, books, greek, known)
            if b:
                done += 1
                show(l, b)
    print(f"\n{done} links; {len(set(errors))} problems")
    print("\n".join(sorted(set(errors))))



# ---------- output ----------
def vowels_only(s):
    """Hebrew letters and vowel points, without the signs for chanting."""
    return re.sub("[\u0591-\u05af\u05bd\u05c0]", "", s)


def heb_word(w):
    """[Hebrew, transliteration, English] without the data set's division marks."""
    word = vowels_only(w[0].split("\\")[0].replace("/", ""))
    sound = re.sub(r"[./\\-]", "", w[1]).lower()
    parts = [x.strip() for x in re.sub(r"<obj\.>", "", w[2]).split("/")]
    noun = re.search(r"/?(?:H?N|H?A|H?V.[crs])[^/]*/Sp", w[4])     # not "he will take her"
    if len(parts) > 1 and noun and parts[-1] in ("my", "your", "his", "her", "its", "our", "their"):
        parts.insert(-1, parts.pop())                    # "father/ his" is "his father"
    gloss = " ".join(parts)
    gloss = re.sub(r"<[^>]*>", "", gloss)                # words English doesn't need
    gloss = re.sub(r"[\[\]/¿]|(?<=\s)!", "", gloss).replace("Yahweh", "the LORD")
    gloss = re.sub(r"\s+", " ", gloss).strip().replace("the the LORD", "the LORD")
    return [word, sound, gloss or "–"]


def heb_words(ref):
    """The words to show, and where each word of the data set ended up: "Immanu-" and "-el" are shown as one."""
    out, place = [], []
    for w in map(heb_word, hebrew()[ref]["words"]):
        if out and out[-1][2].endswith("-") and w[2].startswith("-"):
            a = out[-1]
            out[-1] = [a[0] + ("" if a[0].endswith("־") else " ") + w[0], a[1] + " " + w[1], a[2][:-1] + w[2][1:]]
        else:
            out.append(w)
        place.append(len(out) - 1)
    return out, place


def curly(s):
    s = re.sub(r'(^|[\s(])"', "\\1“", s)
    return s.replace('"', "”").replace("'", "’")


def heb_text(ref):
    out = ""
    for w in hebrew()[ref]["words"]:
        out += vowels_only(w[0].split("\\")[0].replace("/", "")) + ("־" if "\\־" in w[0] else " ")
    return out.strip()


def chapter_verses(ref):
    b, c, _ = split_ref(ref)
    return [k for k in hebrew() if k.startswith(f"{b} {c}:") and not k.endswith(":0")]


def around(refs, reach=4):
    """The passage and up to four verses on each side, in the same chapter."""
    first, last = chapter_verses(refs[0]), chapter_verses(refs[-1])
    a, b = first.index(refs[0]), last.index(refs[-1])
    return first[max(0, a - reach):a] + refs + last[b + 1:b + 1 + reach]


def build():
    from ot_texts import BOOKS
    books = gospel()
    known = lemma_table(books)
    greek, notes = load_annotations()
    folder = OUT / "ot"
    folder.mkdir(exist_ok=True)
    index = []
    offset = {}                                          # how many words of the Gospel come before each verse
    for g, verses in books.items():
        n = 0
        for r, v in verses.items():
            offset[g, r] = n
            n += len(v["w"])
    wanted = set()
    for p in load_passages():
        used, links = [], []
        for l in p["links"]:
            key = f"{l['ot']} > {l['at']}"
            wanted.add(key)
            if key not in notes:
                errors.append(f"{key}: not written")
                continue
            b = build_link(l, notes[key], books, greek, known)
            if not b:
                continue
            used += [r for r in b["refs"] if r not in used]
            span = set(b["span"])
            words = []
            for i, w in enumerate(b["G"]):
                m = b["map"].get(i, {})
                words.append([w[0], w[1].strip(), w[3], w[2], w[4], int(i in span),
                              [split_ref(m["g"][0][0])[1:], m["g"][0][1], m["g"][1]] if "g" in m else None,
                              [split_ref(m["h"][0][0])[1:], heb_words(m["h"][0][0])[1][m["h"][0][1]], m["h"][1]] if "h" in m else None])
            for w in words:                              # [(chapter, verse), n, kind] -> ["c:v", n, kind]
                for k in (6, 7):
                    if w[k]:
                        w[k][0] = "{}:{}".format(*w[k][0])
            vs = verses_of(l["at"], books)
            g, cv = l["at"].split(" ")
            n = len(span)
            count = lambda k, kind: sum(1 for i in span if b["map"].get(i, {}).get(k, [0, 0])[1] == kind)
            links.append({"ot": l["ot"].split(" ")[1], "g": GOS[g], "ref": cv, "unit": vs[0]["u"], "kind": l["kind"],
                          "formula": l["formula"], "pos": offset[g, vs[0]["r"]], **({"note": curly(l["note"])} if "note" in l else {}),
                          "en": [[v["r"], v["en"]] for v in vs], "starts": starts(vs), "words": words,
                          "n": n, "greek": [count("g", SAME), count("g", ROOT_), count("g", CHANGED)],
                          "hebrew": [count("h", "same"), count("h", "changed")]})
        whole = expand(p["ref"])
        used.sort(key=lambda r: split_ref(r)[1:])
        num = lambda r: r.split(" ")[1]
        verses = [{"r": num(r), "heb": heb_ref(r), "lxx": lxx_ref(r), "en": english()[r],
                   "h": heb_words(r)[0], "g": greek_verse(r, greek, known)} for r in used]
        near = [{"r": num(r), "heb": heb_ref(r), "lxx": lxx_ref(r), "in": int(r in whole), "en": english()[r],
                 "h": heb_text(r), "g": re.sub(r"\s+", " ", lxx(r)).replace("ʼ", "’")} for r in around(whole)]
        book = p["ref"].split(" ")[0]
        head = {"id": p["id"], "book": book, "name": BOOKS[book], "ref": num(p["ref"]), "title": curly(p["title"]), "kind": p["kind"]}
        dump(folder / f"{p['id']}.json", {**head, "reason": curly(p["reason"]), **({"also": curly(p["also"])} if "also" in p else {}),
                                          "verses": verses, "around": near, "links": links})
        index.append({**head, "links": [{k: l[k] for k in ("ot", "g", "ref", "unit", "kind", "formula", "pos", "n", "greek", "hebrew")}
                                        for l in links]})
    errors.extend(f"{k}: a line-up with no link in quotations.json" for k in notes if k not in wanted)
    if errors:
        print("\n".join(sorted(set(errors))))
        sys.exit(1)
    dump(folder / "index.json", {"passages": index})
    for f in folder.glob("*.json"):
        if f.stem != "index" and f.stem not in {p["id"] for p in index}:
            f.unlink()
    print(f"{len(index)} passages, {sum(len(p['links']) for p in index)} links")


def starts(vs):
    """Where each verse begins in the run of words."""
    out, n = [], 0
    for v in vs:
        out.append([n, v["r"]])
        n += len(v["w"])
    return out


def dump(path, data):
    path.write_text(json.dumps(data, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")


if __name__ == "__main__":
    if sys.argv[1:2] == ["--packet"]:
        packet(gospel(), set(sys.argv[2:]) or None)
    elif sys.argv[1:2] == ["--check"]:
        check(set(sys.argv[2:]))
    else:
        build()
