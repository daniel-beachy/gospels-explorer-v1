"""Open every source quoted in data/ot/readings/ and check that the quoted words are on the page.

Usage: python3 scripts/check_sources.py [--all] [passage id ...]      (needs the network; --all takes about a minute)
Without --all it opens only the sources that are new or have a quote not yet confirmed.
Writes data/ot/readings/checked.json: for each source its address, the date it was opened and the quotes found.
build_readings.py refuses any quote that isn't in that file, so words can't change without the source being opened again.

It asks as plain curl and goes easy on each site. A site that refuses is reported, never worked around.
"""
import concurrent.futures as cf
import datetime, html, json, re, subprocess, sys, time, unicodedata, urllib.parse
from collections import defaultdict
from pathlib import Path

HERE = Path(__file__).resolve().parent.parent / "data" / "ot" / "readings"
PAUSE = {"bible.usccb.org": 3}  # refuses for a while when asked faster
QUOTE = re.compile(r"\{([a-z0-9-]+)\| ?([^}]+)\}")


def words(s):
    """Letters and digits only, so that a site's links, quotation marks and spacing don't matter."""
    s = unicodedata.normalize("NFKD", s.lower())
    return " " + " ".join(re.findall(r"[^\W_]+", "".join(c for c in s if unicodedata.category(c) != "Mn"))) + " "


def flat(t):
    return t if isinstance(t, str) else " ".join(flat(x) for x in t)


def plain(s):
    s = re.sub(r"(?s)<(script|style).*?</\1>|<sup.*?</sup>|<i class=\"footnote\">.*?</i>", " ", s)
    return html.unescape(re.sub(r"<[^>]+>", " ", s))


def open_source(src):
    """The text a reader finds at the address. Sefaria's pages are filled in by script, so its public API is read instead."""
    url = src["url"]
    m = re.match(r"https://www\.sefaria\.org/([^?]+)", url)
    if m:
        url = "https://www.sefaria.org/api/v3/texts/" + urllib.parse.quote(urllib.parse.unquote(m[1])) + "?version=english&version=source"
    r = subprocess.run(["curl", "-sL", "-m", "40", "-w", "\n%{http_code}", url], capture_output=True)
    body, code = r.stdout.decode("utf-8", "replace").rsplit("\n", 1)
    if code != "200":
        return None, f"HTTP {code}"
    if m:
        v = sorted(json.loads(body).get("versions") or [], key=lambda x: x["language"] != "en")  # English if there is any
        return (plain(flat(v[0]["text"])), "") if v else (None, "no text")
    return plain(body), ""


def quotes_in(files):
    want = defaultdict(set)
    for f in files:
        for part in json.loads(f.read_text(encoding="utf-8"))["parts"].values():
            for k, q in QUOTE.findall(part):
                want[k].add(q.strip())
            for k in re.findall(r"\[\[([a-z0-9-]+)\]\]", part):
                want[k]
    return want


def main():
    sources = json.loads((HERE / "sources.json").read_text(encoding="utf-8"))
    everything, only = "--all" in sys.argv, [a for a in sys.argv[1:] if a != "--all"]
    files = [f for f in sorted(HERE.glob("*-*.json")) if not only or f.stem in only]
    want = quotes_in(files)
    out = HERE / "checked.json"
    checked = json.loads(out.read_text(encoding="utf-8")) if out.exists() else {}
    bad = [f"unknown source: {k}" for k in want if k not in sources]
    hosts = defaultdict(list)
    for k in sorted(want):
        done = checked.get(k, {})
        if k in sources and (everything or done.get("url") != sources[k]["url"] or not want[k] <= set(done.get("quotes", []))):
            hosts[urllib.parse.urlparse(sources[k]["url"]).netloc].append(k)

    def one_host(keys):
        problems = []
        for k in keys:
            text, why = open_source(sources[k])
            time.sleep(PAUSE.get(urllib.parse.urlparse(sources[k]["url"]).netloc, 0.7))
            if text is None:
                problems.append(f"{k}: could not open {sources[k]['url']} ({why})"); continue
            page = words(text)
            found = [q for q in sorted(want[k]) if words(q) in page]
            problems += [f"{k}: not on the page: {q}" for q in sorted(want[k]) if q not in found]
            old = checked.get(k, {})
            keep = [q for q in old.get("quotes", []) if words(q) in page] if old.get("url") == sources[k]["url"] else []
            checked[k] = {"url": sources[k]["url"], "opened": datetime.date.today().isoformat(), "quotes": sorted({*keep, *found})}
        return problems

    with cf.ThreadPoolExecutor(len(hosts) or 1) as ex:  # one request at a time per site
        for p in ex.map(one_host, hosts.values()):
            bad += p
    out.write_text(json.dumps(dict(sorted(checked.items())), ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    print(f"{len(want)} sources, {sum(map(len, want.values()))} quotes, {len(bad)} problems")
    if bad:
        print("\n".join(bad)); sys.exit(1)


if __name__ == "__main__":
    main()
