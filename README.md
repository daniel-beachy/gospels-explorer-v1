# Gospels Explorer

**Live site: https://daniel-beachy.github.io/gospels-explorer-v1/**

See the four Gospels the way someone reading the Greek does: where Matthew and Luke copy Mark word for word, where they change him, what only one Gospel tells, and how differently John tells the story. You don't need to know any Greek.

- **Map**: all four Gospels drawn to scale, with ribbons linking every parallel passage and numbered discoveries to start from.
- **Synopsis**: 228 parallel passages side by side, aligned word by word with an English gloss under each Greek word. Minor agreements are outlined, and an optional "theory lens" shows how the Two-Source, Farrer and Griesbach hypotheses would read each passage.
- **Reader**: each Gospel straight through, with an interlinear toggle, signature-word highlighting and manuscript variants (modern critical text vs. the KJV's Textus Receptus).
- **Old Testament**: 74 passages that the Gospels quote, echo or are said to fulfill, beside the Hebrew and the old Greek word by word. Each has three sourced readings of equal weight (its own setting, Jewish, Christian), what is disputed, and what the texts can and can't show. It never says whether a prophecy was fulfilled.
- **Fingerprints**: the words each author over-uses, measured statistically.
- **Variants**: the textual variants that matter, and why.

## What to trust

Every element is labeled as one of three kinds:

| Label | Meaning |
|---|---|
| **Data** | Computed by the build scripts directly from the Greek text (alignment, colors, statistics). |
| **Scholarship** | Standard summaries of mainstream scholarship (source theories, textual variants). In the Old Testament section: summaries of Jewish, Christian and scholarly sources, written by AI, each source linked and every quoted phrase machine-checked on its page. |
| **AI** | Interpretation written by Claude Opus 5.5. Every quoted Greek word is machine-checked against the text at build time. |

## Sources

- Greek: SBL Greek New Testament, with morphology, glosses and Louw–Nida domains from [MACULA Greek](https://github.com/Clear-Bible/macula-greek) (CC BY 4.0)
- Variants: [STEPBible TAGNT](https://github.com/STEPBible/STEPBible-Data), Tyndale House (CC BY 4.0). Only derived data is published here.
- Hebrew Old Testament: [STEPBible TAHOT](https://github.com/STEPBible/STEPBible-Data), Tyndale House (CC BY 4.0), the chapters the Gospels use
- Greek Old Testament: the Septuagint as printed by Brenton, from [eBible.org](https://ebible.org/) (public domain)
- Readings of the Old Testament passages: about 300 pages, mostly on [Sefaria](https://www.sefaria.org), [New Advent](https://www.newadvent.org/fathers/) and the [US bishops' site](https://bible.usccb.org), listed in `data/ot/readings/sources.json` and quoted in 15 words or fewer
- English: [Berean Standard Bible](https://berean.bible) (public domain)

## Run locally

```bash
npm install
npm run dev
```

The processed data in `public/data` is committed. To rebuild it from the sources:

```bash
scripts/fetch_data.sh                 # downloads into data/raw (gitignored)
python3 scripts/check_pericopes.py    # validates the parallel table
python3 scripts/build_data.py         # alignment, statistics, variants -> public/data
python3 scripts/check_quotations.py    # the list of Old Testament passages against the texts and two published lists
python3 scripts/build_ot.py            # lines up each Gospel use with the Greek and Hebrew -> public/data/ot
python3 scripts/check_sources.py       # opens the sources quoted in data/ot/readings and checks every quotation (needs the network)
python3 scripts/build_readings.py      # the readings of each passage -> public/data/ot/readings, refusing anything unchecked
python3 -m unittest discover tests     # five passages worked by hand, and the verse numbers
python3 scripts/build_notes.py        # compiles data/ai into public/data/notes.json, verifying every Greek citation
```

Without the downloads, `build_data.py` starts from the words already in `public/data`, which is enough to change a rule and rebuild everything. Checks: `npm test` (grammar, data, search, texts) and, after `npm run build`, `npm run check:site` (needs Playwright). `docs/bugs-found.md` lists the bugs found so far and how each was fixed.

`data/ot/readings/` holds the readings of the Old Testament passages, one file each, with their sources. `data/ot/checks.json` records their fact-check: what was checked, what was wrong and what changed.

`data/pericopes.txt` is the hand-built table of parallel passages; `data/ai/` holds the AI-written notes, deep readings and discoveries.
