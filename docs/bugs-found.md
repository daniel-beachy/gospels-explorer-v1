# Bugs found by a second hunt (Z1, 2026-12-28)

Worst first. Every one was reproduced in headless Chromium on a build of `main` (the same code as the live site), or by counting in the published data where it says so. A separate subagent then tried to disprove each one: none fell, and its corrections, checked again, are in. Item Z2, by another run, should reproduce each one again, then mark it fixed, dropped or left.

Paths are under `src/` unless they start with `scripts/` or `public/`. The raw downloads (`data/raw`) aren't in the repo, so a fix that needs new data has to work from the files in `public/data` or fetch the sources again.

**Z2, 2026-12-29:** all 21 reproduced on the old build and fixed; none dropped. Every one has a check that fails on the old build and passes now: `npm test` (`tests/data.test.ts`) for the data, the search and the theory texts, `npm run check:site` (the checks with a #) for the screen. The raw downloads weren't at hand, so `scripts/build_data.py` learned to start from the published files; without the new rules it gives back the same bytes.

## Major

### 1. Fingerprints says far too much of Matthew and Luke comes from Mark
`#/fingerprints`: "About 44.5% of Matthew's wording and 32.8% of Luke's lines up word-for-word or by root with Mark." The build divides by Mark's words, not theirs: 44.5% of *Mark's* words (in passages both have) have a counterpart in Matthew. Counted from `public/data/units/`, the share of Matthew's own words that line up with Mark is 26.2% (26.4% with synonyms, which the figure includes though the sentence doesn't say so), and of Luke's 16.0% (16.2%).

Where: `scripts/build_data.py`, `mark_reuse` (loops over `d["text"]["mk"]["align"]`); the sentence is in `pages/Fingerprints.tsx`.

**Fixed** (2026-12-29): now 26.2% and 16%, a share of all their own words, without synonyms; the sentence says so.

### 2. "KJV's Greek" leaves out more than 1,500 of the KJV's own words
Open `#/read/jn/1?v=18` and press "KJV's Greek (TR)": it reads "the only begotten … who is being in the bosom", with no noun. The word that makes the difference, υἱός (son), is nowhere but in the folded "Manuscript notes". "Compare" doesn't show it either, though the Variants page sends people here to "compare both Greek texts word by word". The same at Luke 2:14 (no εὐδοκία, "good will") and wherever the KJV's text has another form in the same place: 1,564 words by a count of the notes that name the TR (in 6 only the accents differ). In four more places the TR's different word is shown as if both texts agreed (Matthew 2:11, Mark 15:46, Luke 11:12, 23:34), and in the story of the adulteress (and Mark 16:18) ten words of the modern text are missing in the same way.

Where: `scripts/build_data.py`, `build_variants`, keeps only the main word of each line and puts the other reading in the note (`w[6]`, for example `υἱός (T=huios) son - G5207=N-NSM in: Tyn+TR+Byz`); `VariantBox` in `pages/Reader.tsx` draws only the main words.

**Fixed** (2026-12-29): where a note names one of the two texts, its form is now a word of its own (`spell_out_readings`): 1,567 for the KJV's Greek, 10 for the modern text. Words stand in the modern order; the box says so where the KJV's differs. Left: in a dozen places in Mark the notes give NA28 the KJV's form, while the "modern" reading shown is the one the source itself puts first. Matthew 2:11 keeps "they saw" in both texts, as the KJV has it, with a line on the 1550 edition's "they found". John 7:39 follows the source, which gives the KJV οὔπω; another copy of the TR has οὐδέπω, with the same meaning.

### 3. Forms of "them" and "her" are listed as "himself", which makes a false signature word for Luke
Click αὐτούς ("them") in Mark 1:20 in the synopsis `#/p/call-disciples`: "Dictionary form ἑαυτοῦ (heautou)", though the grammar line rightly says personal pronoun. It should be αὐτός. This holds for 286 words in the four Gospels: every αὐτούς, αὐτήν and αὐτάς but five. (αὐτόν and the rest are right.) Their Strong's number in the box, G848, is off in the same way. So Fingerprints shows ἑαυτοῦ, 178 times, among the words Luke reaches for; the real reflexive stands there 60 times. The Reader lights these words up as Luke's signature, and the counts of αὐτός are too low (it is one of Mark's top three).

Where: the lemma column that `scripts/build_data.py`, `load_tokens`, takes over as it is. The wrong ones have a code starting `P-` *and* Strong's 848. The code alone won't do: ἑαυτοὺς in Mark 1:27 and one ἑαυτοῦ in Luke 14:26 are real reflexives coded `P-`. Lemmas also decide what counts as the same word in the alignment, so look at the synopsis numbers after a fix.

**Fixed** (2026-12-29): 286 words moved to αὐτός (G846); ἑαυτοῦ is gone from Luke's signature words. The alignment moved a little with it (599 minor agreements, 603 before); two AI notes that quote a count were put right.

### 4. The names over the columns are hidden while you scroll the synopsis
At every desktop width tried (1024 to 2000 px), open a passage told by two or more Gospels, such as `#/p/sower`, and scroll down. The heading with the Gospel's name is meant to stay in view, but it sticks at 118 px while the bar of controls reaches down to 160 px (its buttons take two rows), so the heading is completely behind it. Three columns of Greek, and nothing says which is whose.

Where: `styles.css`, `.col-head { top: 118px }`, and `.side` at 130 px (above 1100 px wide); the bar is `.controls`. With one Gospel the bar has one row, ends at 115 px and all is well.

**Fixed** (2026-12-29): the heading and the side column stick below the bar, however many rows it has.

### 5. When a file doesn't load, the page says "Loading…" for ever, also after the connection is back
Block `data/index.json` once and open `#/`: "Loading the Gospels…" with no message. Let it through again, go to About and back to the map: still "Loading", until a full reload. The failed answer is kept and handed out again. Every page that waits for a file does this; Variants shows itself without its counts. On an Old Testament passage a failed readings file makes the whole "How it is read" section vanish without a word, and in the Reader "◆ variant" does nothing.

Where: `load` in `data.ts` keeps a rejected promise; `usePromise` in `ui.tsx` only writes errors to the console.

**Fixed** (2026-12-29): a failed file is asked for again, a message with "Try again" stands at the foot of the page, and it retries by itself when the connection is back.

### 6. The theory lens makes claims about numbers that say the opposite
Choose "Two-Source" on a passage:
- `#/p/genealogy`: "Here 4% of Matthew's words align with Luke's. High verbatim agreement like this is the main argument that Q was a written Greek document". The same at 3.9% (`rewards`), 5.5% (`forgive-brother`) and every low passage; 12 of the 37 are under 20%. "Farrer" says there "The 4% word agreement reflects Luke copying Matthew". (The two genealogies are also said to come from Q.)
- `#/p/galilee-begins`: "The 0 dashed words are 'minor agreements'…". 14 passages have none and 19 have one ("The 1 dashed words"). Farrer has the same sentence.

Where: `components/Lens.tsx`, the `triple` and `double` texts.

**Fixed** (2026-12-29): the texts now follow the numbers (`src/lens.ts`): high, middling or little agreement, and none, one or several minor agreements. The genealogies are no longer said to come from Q.

## Medium

### 7. On a phone, tapping a Greek citation can leave its words off the screen
At 375 px, open the discovery `#/p/leper?hl=angry-jesus`. The page scrolls to the right height, but the columns stay where they were: the marked word, in Mark, runs from 326 to 461 px, so only its edge shows. At `#/p/sanhedrin`, tap the first citation in the AI note (Ἐγώ εἰμι, Mark 14:62): Ἐγώ is at 445 px, beyond the right edge, and only εἰμι can be seen. A few times, with other citations, the columns did move.

Where: `showCite` in `pages/Passage.tsx` (one smooth `scrollIntoView` for two scrolling boxes) and `.synopsis` with `scroll-snap-type: x mandatory` in `styles.css`.

**Fixed** (2026-12-29): the column is brought in first, then the word.

### 8. A wrong or old address says "Loading…" for ever
`#/p/nope`, `#/p`, `#/ot/nope` and `#/read/xx/1` never get past "Loading…"; the last one says "Loading …" with no name. `#/read/mk/99` shows an empty "Chapter 99" with "← Previous Mark 98", and `#/read/mk/abc` "Chapter NaN". Nothing says the page doesn't exist or leads back.

Where: `App.tsx` passes the parts of the address on unchecked; `pages/Passage.tsx`, `OldPassage.tsx`, `Reader.tsx`.

**Fixed** (2026-12-29): the page says there is no such page and leads back.

### 9. The same Greek word counts as a "synonym" of itself
`#/p/arrest`: click ἱερῷ ("temple") in Mark 14:49. The identical ἱερῷ in Matthew and in Luke is called "synonym", because the source lists the word under ἱερόν in Mark and ἱερός in the other two. Six pairs in the synopsis are like this (also `temptation`, `walking-water`, `anointing`, `triumphal-entry`), and they are left out of the percentages. On `#/p/apoc-signs` it makes a false minor agreement: ἱεροῦ is outlined in Matthew and Luke as against Mark, who has ἱεροῦ too (13:1).

Where: the lemma column in `load_tokens`, then `match_level`, `scripts/build_data.py`.

**Fixed** (2026-12-29): one dictionary form each for the six pairs; the false minor agreement on `apoc-signs` is gone.

### 10. "◆ variant" on 142 verses opens a comparison where nothing differs
Open `#/read/mt/4?v=10` in Matthew. The verse has the flag, and the box shows the text with nothing marked, under a legend that explains the green and struck words. In 115 of the 142 the reason is in the folded notes (mostly another edition that differs; in Matthew 2:11 and Luke 23:34 the KJV's text does, see 2), 11 have only dashed words, and in 16, this one among them, there is nothing to see at all.

Where: `scripts/build_data.py`, `build_variants` keeps a verse when `w[4]` or `w[5]` is set, without showing why; `VariantBox` in `pages/Reader.tsx`. Words that neither text has are dropped there (`if (!w[2] && !w[3]) return null`).

**Fixed** (2026-12-29): the box says that the two texts agree and shows what other editions have, notes unfolded. Four verses with nothing to show at all lost their flag.

### 11. "Compare the Greek" for Mark 1:1 compares nothing, and Mark 1:41 doesn't show "angered"
On `#/variants`, the card about "Son of God" in Mark's first line opens `#/read/mk/1?v=1`, where no comparison opens and the verse has no flag, because both texts compared have the words. This site's own Greek doesn't: the interlinear view ends at "Christ" while the English says "the Son of God", and nothing explains it. The card for Mark 1:41 opens a box in which both texts have σπλαγχνισθεὶς, "having compassion", and only small words differ; "angered", the reading the card is about and the one this site's own Greek prints, is only in the folded notes. The page promises "Open any one in the reader to compare both Greek texts word by word."

Where: `pages/Variants.tsx` (the sentence and the button), `VariantBox` in `pages/Reader.tsx`.

**Fixed** (2026-12-29): Mark 1:1 has a flag and a line on what each text has; the box for Mark 1:41 (and wherever this site's Greek has a third word) says what it prints instead.

### 12. The box about a word runs off the screen
In the synopsis, click a word near the bottom of the window. The box's lower part, with the matches in the other Gospels, is cut off, by as much as the box is taller than 340 px: up to 105 px, at any window size (65 px measured at 1440 × 900 on `#/p/baptism`). The box doesn't scroll, and scrolling the page doesn't move it. On a 320 px screen it starts 32 px off the left edge.

Where: `WordPop` in `pages/Passage.tsx` assumes a height of 340 px and a width of 340 px.

**Fixed** (2026-12-29): the box measures itself, goes above the word when there is no room below, and scrolls if the window is too small.

### 13. With the keyboard, the box about a word can't be closed or read in place
In the synopsis, move to a word and press Enter: the box opens, Escape doesn't close it (it does in the Old Testament section), and its close button comes after every remaining word: about 375 presses of Tab on `#/p/sower`.

Where: `WordPop` in `pages/Passage.tsx`.

**Fixed** (2026-12-29): the box takes the focus, Escape and the close button close it, and the focus goes back to the word.

### 14. Searching for a chapter finds only the passage that holds its first verse
In "Find a passage" (on every synopsis page), "John 3" gives only "Nicodemus and the new birth" and "Mk 4" only the sower, though each chapter has more. "Mt 5-7" gives only the Beatitudes.

Where: `components/UnitSearch.tsx`: a missing verse becomes verse 1.

**Fixed** (2026-12-29): chapters and ranges find every passage in them, and "Mt 5.3", "5:3ff" or "3:16b" work too.

### 15. Searching with a phone's own apostrophe finds nothing
"lord’s prayer" with the curly apostrophe that iPhones type by default gives no result; "lord's prayer" does. 24 titles have an apostrophe or a quotation mark. When nothing matches, nothing says so.

Where: `components/UnitSearch.tsx`.

**Fixed** (2026-12-29): curly and straight marks are the same, and an empty result says so.

### 16. On a phone, changing a filter after tapping a line fades the whole Old Testament picture
At 375 px on `#/ot`, tap a line (its box opens), then choose a Gospel that the line doesn't belong to. Every line that should now be shown is drawn at 8% strength, and the box about the hidden line stays.

Where: `components/OtMap.tsx`: `touched` outlives the filter.

**Fixed** (2026-12-29): a line that the filter takes away is let go. Left: a tap on a faded passage, which has no line under the filter, does nothing.

## Minor

### 17. The phone menu stays open when you choose the page you're on
At 375 px: open `#/about`, open the menu, tap About. Nothing changes and the menu still covers the page. The same with "Old Testament" on `#/ot?gospel=mt`, where the page behind it does change, and with "Synopsis" on `#/p/baptism`. Escape doesn't close it, nor does tapping beside it, and the button doesn't tell a screen reader whether it is open.

Where: `App.tsx`: `setOpen(false)` runs only when the path changes.

**Fixed** (2026-12-29): it closes on any choice, on Escape and on a tap beside it, and the button says whether it is open.

### 18. The story of the adulteress uses other letters for its dictionary forms, so its words count apart
The dictionary forms of 101 words (100 in John 7:53 to 8:11, and one in Luke 14:29) are spelled with a different code for the same accent, so `λέγω` there isn't equal to `λέγω` elsewhere. In the Reader's interlinear view John's signature words aren't lit up in those verses (ἐγώ in 8:11, ἡμῖν in 8:5, οὖσα in 8:9), and they are missing from the counts on Fingerprints.

Where: `load_tokens` in `scripts/build_data.py`: no Unicode normalization (NFC) of the lemma.

**Fixed** (2026-12-29): all dictionary forms are in one spelling (NFC).

### 19. The card for a word says "Not part of the quotation" where there is no quotation
`#/ot/gen-1-1` (John 1:1, "Echoed") and `#/ot/exo-3-14` ("Linked by readers"): click a gray word. It says "Not part of the quotation" twice. The other columns say "Not echoed" there.

Where: `WordCard` in `pages/OldPassage.tsx`.

**Fixed** (2026-12-29): it says "Not echoed" there, like the other columns.

### 20. Leaving a discovery at once marks unrelated words on the next page
Open `#/p/baptist-repent?hl=verbatim-baptist` and go to another passage within a third of a second after the words appear: the new passage has words marked and scrolls to them.

Where: the `setTimeout` in the discovery effect and in `showCite`, `pages/Passage.tsx`, is never cancelled.

**Fixed** (2026-12-29): what was still to happen on a passage is cancelled when you leave it.

### 21. Seven words have the wrong dictionary form
ἤρχοντο ("they were coming") in John 4:30 and 6:17 is listed under ἄρχω, "begin", instead of ἔρχομαι; so is ἤρχετο in 8:2. ἀπολελυμένην ("divorced") in Matthew 5:32 and Luke 16:18 is listed under ἀπολείπω, "leave behind", but under ἀπολύω in Matthew 19:9. εἰδὼς ("knowing") in Matthew 9:4 is under ὁράω, "see", instead of οἶδα, and the first σοὶ ("yours") in John 17:6 is under σύ instead of σός.

Where: taken over from the source data in `scripts/build_data.py`.

**Fixed** (2026-12-29): all seven corrected (`fix_lemma`).

## Found while fixing

### 22. Two filters chosen in quick succession: the second undoes the first
`#/ot`: the check for the picture failed now and then, on the old build too. A second choice within a moment of the first started from the old address and dropped the first one.

Where: `set` in `pages/OldTestament.tsx`.

**Fixed** (2026-12-29): it starts from the address itself. The check fails about two times in three on the old build.
