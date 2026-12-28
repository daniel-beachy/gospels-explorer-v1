# Cruise log

Newest last. One line per event: `YYYY-MM-DD HH:MM UTC | lock, done or blocked | item | note`.

## Log

2026-12-27 13:06 UTC | lock | O1
2026-12-27 13:13 UTC | done | O1 | `data/ot/quotations.json`: 74 passages, 177 links, each with its kind and reason. All 79 seed rows read against the Hebrew, Greek and English, and compared with Swete's tables (1914) and Kalvesmaki's list. Added Gen 1:1, Exo 3:14, Jer 31:31 and Hos 6:2; merged Isa 52-53, Psa 22, Psa 69 and Dan 9. `scripts/ot_texts.py` maps the verse numbers, `scripts/check_quotations.py` checks the list. Not read by a second person or subagent
2026-12-27 13:13 UTC | lock | B1
2026-12-27 13:14 UTC | done | B1 | `hover` is cleared when the passage changes and a missing Gospel is allowed for. New `npm run check:site` (headless Chromium) follows the reported steps: failed before, passes now
2026-12-27 13:14 UTC | lock | B2
2026-12-27 13:14 UTC | done | B2 | the scroll waits for the verses and the passage list; checked with a second added to every data file (failed before, passes now)
2026-12-27 13:14 UTC | lock | B3
2026-12-27 13:15 UTC | done | B3 | `decodeMorph` reads each part of a code by its place; `npm test` covers 19 worked cases and every code in the data (failed before, passes now). Words that don't change form say so
2026-12-27 13:15 UTC | lock | B4
2026-12-27 13:15 UTC | done | B4 | υι is read as a pair, and a vowel with two dots stands alone (`ischyi`, `prays`). 14 words tested; `kyrios` and `hypo` unchanged
2026-12-27 13:15 UTC | lock | B5
2026-12-27 13:17 UTC | done | B5 | label and hint name John for all 29 passages he shares, the three reported ones included; the theory text is unchanged. Tests failed before and pass now. Seen at 1440, 1024 and 375 px, light and dark
2026-12-27 13:17 UTC | lock | O2
2026-12-27 13:26 UTC | done | O2 | `scripts/build_ot.py` writes one file per passage to `public/data/ot/` (74 passages, 177 links). Same word and same root are computed; glosses for the Greek, words that stand in for others and the Hebrew line-up are AI-written in `data/ot/annot/`, checked by script and read through once by me. Tests: five passages by hand and 13 verse numbers. Not checked by anyone who reads Hebrew
2026-12-27 13:26 UTC | lock | O3
2026-12-27 13:28 UTC | done | O3 | `#/ot/<passage>`: Gospel, old Greek translation and Hebrew side by side with English under each word, stacked on phones; a card for any word names its partner; verses around it one tap away; arrow keys walk the words. Browser checks open all 177 links. Seen at 1440, 1024 and 375 px, light and dark, on Isa 7:14, 42:1-4, 53, Psa 22, Zec 12, Dan 7. No menu entry until O4; the readings say they aren't written yet
2026-12-27 13:28 UTC | lock | O4
2026-12-27 13:32 UTC | done | O4 | `#/ot`: 74 passages joined by 177 lines to the four Gospels, colored by how much of the wording is shared (old Greek or Hebrew), filters by Gospel, book and kind kept in the address, and a full list below. New menu entry, a card on the home page, a panel on Passage and flags in Reader. Also fixed on the old pages: headings covering the first words of the synopsis on phones, and Discoveries scrolling sideways at 375 px. Menu button now from 1100 px. Seen at 1440, 1024 and 375 px, light and dark. Not tried on a real phone, Safari or Firefox
2026-12-27 14:06 UTC | lock | O5
2026-12-27 14:20 UTC | done | O5 | Readings for 13 passages, live: setting, Jewish, Christian, then what's disputed and what the texts can and can't show. 113 quotations from 85 sources, each found on its page by `scripts/check_sources.py`; `scripts/build_readings.py` refuses unchecked quotes, a source from the wrong tradition and lopsided lengths. That checks quotations, not every summary: O7 should check the summaries and the dates in `sources.json`. Seen at 1440, 1024 and 375 px, light and dark (six of the 13). Not read by a second person or subagent, and not by anyone who reads Hebrew. Subagents: none
2026-12-27 15:06 UTC | lock | O6
2026-12-27 15:30 UTC | done | O6 | Shorter readings for the other 61 passages, live, so all 74 have them. 206 new quotations, each found on its page by `scripts/check_sources.py`. A new browser check opens every passage and wants all five parts and working source numbers. O7 must be done by another run: besides quotations it should check the summaries around them, and the dates in `sources.json`. Statements in "What's disputed" without a source number (for example on Greek wording or church practice) rest on the texts or general knowledge, so look at those first. Seen at 1440, 1024 and 375 px, light and dark (six of the 61). Not read by a second person or subagent, nor by anyone who reads Hebrew. Subagents: none
2026-12-27 16:06 UTC | lock | O7
2026-12-27 16:20 UTC | done | O7 | Fact-check, live; record in `data/ot/checks.json`. The 13 long passages and 22 of the short ones claim by claim (740 claims), and the sources of the other 39. 1 wrong detail, 19 misleading, 10 without support and 36 small points, all changed in the texts; one vague sentence on Psalm 22 left. Both sides gained something that was missing: Calvin's own view of Zechariah 12 and Augustine's of Zechariah 11, a midrash with the Messiah in Psalm 110, Ibn Ezra's question on Isaiah 53. The build now refuses a commentator named without a source. Not checked: every statement in the last two parts of those 39. No Jewish or Christian reader has been asked, nor anyone who reads Hebrew. Seen at 1440, 1024 and 375 px, light and dark (five of the changed passages). Subagents: four, as fact-checkers; their finds were checked again before use
2026-12-27 16:20 UTC | lock | O8
2026-12-27 16:22 UTC | done | O8 | Published (workflow green). About page and README cover the Old Testament section: sources, licences, STEPBible TAHOT with a link, what is computed, what is AI, and what nobody has reviewed. Every kind of page seen at 1440, 1024 and 375 px, light and dark; no console errors, on the live site either. Ten old pages compared with a build from before this work: nothing gone but the reported label on `walking-water`, only links to the new section added. Every item above the extra round is done. Not tried on a real phone, Safari or Firefox. Subagents: none
2026-12-28 23:06 UTC | lock | Z1

## For the owner

- 2026-12-27, all items: merged `claude/wip-` branches can't be deleted from here (the git server answers 403). An item logged `done` is finished even if its branch still exists. They can be deleted on GitHub's branches page.
- 2026-12-27, O1: "quoted" is kept for places where the Gospel points to Scripture or repeats a clause nearly whole, so Daniel 7:13 ("Son of Man ... with the clouds") is "alluded". To change one, edit its `kind` in `data/ot/quotations.json` and run `python3 scripts/check_quotations.py`.
- 2026-12-27, O5: the three readings and "What's disputed" are labeled Scholarship (sourced summaries, with a line saying an AI wrote them), and "What the texts can and can't show" is labeled AI. To change the labels, edit `src/components/Readings.tsx`.
- 2026-12-27, O5: many "in its own setting" parts lean on the notes of the Catholic New American Bible, because they are open and give the historical view; they are named and marked Christian each time. To use others, change `data/ot/readings/<passage>.json` and `sources.json`, then run the two scripts.
- 2026-12-27, for O6 and O7: Sefaria shows a bot check to a script that calls itself a browser. My first script did, and was refused; I dropped that, and its public API serves plain `curl` under its own name. The scripts do it that way. The bishops' site refuses for a while after quick requests, so leave three seconds between them.
- 2026-12-27, O6: some passages have only one Jewish or one Christian source; their files say `"short": true`, which lets the build accept that. To ask for two everywhere, take the line out and add a source. The setting parts of these 61 use the Catholic notes less than O5 did and mostly retell the passage itself.
- 2026-12-27, O7: “fair to both” is an AI's judgment. If you know a Jewish and a Christian reader who would look, Isaiah 7:14, Isaiah 53, Zechariah 12:10 and Psalm 110 are the ones to show them. Every change is in `data/ot/checks.json` with the old words, so any of them can be put back.
