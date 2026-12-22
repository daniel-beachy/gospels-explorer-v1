"""Cuts the chapters named in quotations-seed.tsv out of STEPBible's Hebrew text (TAHOT). Usage: extract.py <folder with TAHOT-*.txt> <out.json>
Hebrew chapter numbers differ from English in a few places; TAHOT gives both, and the English one is used as the key."""
import json, re, sys, pathlib
here = pathlib.Path(__file__).parent
want = set()
for line in (here / 'quotations-seed.tsv').read_text().splitlines():
    if line and not line.startswith('#'):
        b, cv = line.split('\t')[1].split(' ')
        want.add(f"{b}.{cv.split(':')[0]}")
out, seen = {}, set()
for f in sorted(pathlib.Path(sys.argv[1]).glob('TAHOT-*.txt')):
    for line in f.read_text(encoding='utf-8').splitlines():
        m = re.match(r'^([1-3]?[A-Z][A-Za-z]{1,2})\.(\d+)\.(\d+)(\([\d.]+\))?#(\d+)=(\S+)\t', line)
        if not m or f'{m[1]}.{m[2]}' not in want: continue
        c = line.split('\t')
        seen.add(f'{m[1]}.{m[2]}')
        v = out.setdefault(f'{m[1]} {m[2]}:{m[3]}', {'heb': (m[4] or '').strip('()') or None, 'words': []})
        v['words'].append([c[1], c[2], c[3], c[4], c[5], m[6]])
missing = sorted(want - seen)
json.dump({'_about': 'Hebrew text of selected chapters. word = [Hebrew, transliteration, English gloss, Strong numbers, grammar, text type]. heb = Hebrew chapter.verse where it differs from the English one.',
 '_source': 'Extract from TAHOT, Translators Amalgamated Hebrew Old Testament, Tyndale House Cambridge and STEPBible.org, CC BY 4.0, https://github.com/STEPBible/STEPBible-Data', 'verses': out}, open(sys.argv[2], 'w'), ensure_ascii=False, separators=(',', ':'))
print(len(want), 'chapters wanted;', len(out), 'verses;', 'missing:', missing)
