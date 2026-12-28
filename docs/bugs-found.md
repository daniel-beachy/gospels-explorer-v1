# Bugs found by a second hunt (Z1, 2026-12-28)

Worst first. Every one was reproduced in headless Chromium on a build of `main` (the same code as the live site), or by counting in the published data where it says so. Item Z2, by another run, should reproduce each one again, then mark it fixed, dropped or left.

Paths are under `src/` unless they start with `scripts/` or `public/`. The raw downloads (`data/raw`) aren't in the repo, so a fix that needs new data has to work from the files in `public/data` or fetch the sources again.

## Major

### 1. Fingerprints says far too much of Matthew and Luke comes from Mark
`#/fingerprints`: "About 44.5% of Matthew's wording and 32.8% of Luke's lines up word-for-word or by root with Mark." The build divides by Mark's words, not theirs: 44.5% of *Mark's* words (in passages both have) have a counterpart in Matthew. Counted from `public/data/units/`, the share of Matthew's own words that line up with Mark is 26.2% (26.4% with synonyms, which the figure includes though the sentence doesn't say so), and of Luke's 16.0% (16.2%).

Where: `scripts/build_data.py`, `mark_reuse` (loops over `d["text"]["mk"]["align"]`); the sentence is in `pages/Fingerprints.tsx`.

### 2. "KJV's Greek" leaves out about 1,500 of the KJV's own words
Open `#/read/jn/1?v=18` and press "KJV's Greek (TR)": it reads "the only begotten … who is being in the bosom", with no noun. The word that makes the difference, υἱός (son), is nowhere but in the folded "Manuscript notes". "Compare" doesn't show it either, though the Variants page sends people here to "compare both Greek texts word by word". The same at Luke 2:14 (no εὐδοκία, "good will") and wherever the KJV's text has another form in the same place: 1,505 words by a count of the notes that name the TR. In four more places the TR's different word is shown as if both texts agreed (Matthew 2:11, Mark 15:46, Luke 11:12, 23:34), and in the story of the adulteress (and Mark 16:18) ten words of the modern text are missing in the same way.

Where: `scripts/build_data.py`, `build_variants`, keeps only the main word of each line and puts the other reading in the note (`w[6]`, for example `υἱός (T=huios) son - G5207=N-NSM in: Tyn+TR+Byz`); `VariantBox` in `pages/Reader.tsx` draws only the main words.

### 3. Forms of "them" and "her" are listed as "himself", which makes a false signature word for Luke
Click αὐτοὺς ("them") in Mark 1:20 in the synopsis `#/p/call-disciples`: "Dictionary form ἑαυτοῦ (heautou)", though the grammar line rightly says personal pronoun. It should be αὐτός. This holds for 288 words in the four Gospels: every αὐτούς, αὐτήν and αὐτάς but five. (αὐτόν and the rest are right.) So Fingerprints shows ἑαυτοῦ, 178 times, among the words Luke reaches for; the real reflexive stands there 59 times. The Reader lights these words up as Luke's signature, and the counts of αὐτός are too low (it is one of Mark's top three).

Where: the lemma column that `scripts/build_data.py`, `load_tokens`, takes over as it is. The code (`P-…` against `F-…`) tells them apart. Lemmas also decide what counts as the same word in the alignment, so look at the synopsis numbers after a fix.

### 4. The names over the columns are hidden while you scroll the synopsis
At every desktop width tried (1024 to 2000 px), open `#/p/sower` and scroll down. The heading with the Gospel's name is meant to stay in view, but it sticks at 118 px while the bar of controls reaches down to 160 px (its buttons take two rows), so the heading is completely behind it. Three columns of Greek, and nothing says which is whose.

Where: `styles.css`, `.col-head { top: 118px }`, and `.side` and `.toc` at 130 px; the bar is `.controls`.

### 5. When a file doesn't load, the page says "Loading…" for ever, also after the connection is back
Block `data/index.json` once and open `#/`: "Loading the Gospels…" with no message. Let it through again, go to About and back to the map: still "Loading", until a full reload. The failed answer is kept and handed out again. Every page does this. On an Old Testament passage a failed readings file makes the whole "How it is read" section vanish without a word, and in the Reader "◆ variant" does nothing.

Where: `load` in `data.ts` keeps a rejected promise; `usePromise` in `ui.tsx` only writes errors to the console.

## Medium

### 6. On a phone, tapping a Greek citation can leave its words off the screen
At 375 px, open `#/p/sanhedrin` and tap the first citation in the AI note (Mark 14:65). The page scrolls to the right height, but the columns stay where they were: the marked words start at 445 px, beyond the right edge. The same with the first citation at `#/p/leper`, and arriving from the discovery `#/p/leper?hl=angry-jesus` shows only the edge of the word. Nothing on the screen is marked, so the tap seems to do nothing. Now and then the columns do move.

Where: `showCite` in `pages/Passage.tsx` (one smooth `scrollIntoView` for two scrolling boxes) and `.synopsis` with `scroll-snap-type: x mandatory` in `styles.css`.

### 7. The theory lens makes claims about numbers that say the opposite
Choose "Two-Source" on a passage:
- `#/p/genealogy`: "Here 4% of Matthew's words align with Luke's. High verbatim agreement like this is the main argument that Q was a written Greek document". The same at 3.9% (`rewards`), 5.5% (`forgive-brother`) and every low passage; 11 of the 36 are under 20%. "Farrer" says there "The 4% word agreement reflects Luke copying Matthew". (The two genealogies are also said to come from Q.)
- `#/p/galilee-begins`: "The 0 dashed words are 'minor agreements'…". 14 passages have none and 19 have one ("The 1 dashed words"). Farrer has the same sentence.

Where: `components/Lens.tsx`, the `triple` and `double` texts.

### 8. A wrong or old address says "Loading…" for ever
`#/p/nope`, `#/p`, `#/ot/nope` and `#/read/xx/1` never get past "Loading…"; the last one says "Loading …" with no name. `#/read/mk/99` shows an empty "Chapter 99" with "← Previous Mark 98", and `#/read/mk/abc` "Chapter NaN". Nothing says the page doesn't exist or leads back.

Where: `App.tsx` passes the parts of the address on unchecked; `pages/Passage.tsx`, `OldPassage.tsx`, `Reader.tsx`.

### 9. The phone menu stays open when you choose the page you're on
At 375 px: open `#/about`, open the menu, tap About. Nothing changes and the menu still covers the page. The same with "Old Testament" on `#/ot?gospel=mt`, where the page behind it does change, and with "Synopsis" on `#/p/baptism`. Escape doesn't close it, nor does tapping beside it, and the button doesn't tell a screen reader whether it is open.

Where: `App.tsx`: `setOpen(false)` runs only when the path changes.

### 10. "◆ variant" on 142 verses opens a comparison where nothing differs
Open `#/read/mt/4?v=10` in Matthew. The verse has the flag, and the box shows the text with nothing marked, under a legend that explains the green and struck words. In 115 of the 142 the reason is in the folded notes or in dashed words (another edition or old manuscripts differ, not the KJV's text); in 16 there is nothing to see at all, such as Matthew 6:8 and 16:21.

Where: `scripts/build_data.py`, `build_variants` keeps a verse when `w[5]` is set, without showing why; `VariantBox` in `pages/Reader.tsx`. Words that neither text has are dropped there (`if (!w[2] && !w[3]) return null`).

### 11. "Compare the Greek" for Mark 1:1 compares nothing, and Mark 1:41 doesn't show "angered"
On `#/variants`, the card about "Son of God" in Mark's first line opens `#/read/mk/1?v=1`, where no comparison opens and the verse has no flag, because both printed texts have the words. The card for Mark 1:41 opens a box in which both texts say "moved with compassion"; "angered", the reading the card is about and the one this site's own Greek prints, is only in the folded notes. The page promises "Open any one in the reader to compare both Greek texts word by word."

Where: `pages/Variants.tsx` (the sentence and the button), `VariantBox` in `pages/Reader.tsx`.

### 12. The box about a word runs off the screen
In the synopsis, click a word near the bottom of the window. The box's lower part, with the matches in the other Gospels, is cut off: by up to 65 px at 1440 × 900, 45 px at 1280 × 600 and 105 px at 667 × 375. The box doesn't scroll, and scrolling the page doesn't move it. On a 320 px screen it starts 32 px off the left edge.

Where: `WordPop` in `pages/Passage.tsx` assumes a height of 340 px and a width of 340 px.

### 13. With the keyboard, the box about a word can't be closed or read in place
In the synopsis, move to a word and press Enter: the box opens, Escape doesn't close it (it does in the Old Testament section), and its close button comes after every remaining word: 374 presses of Tab on `#/p/sower`.

Where: `WordPop` in `pages/Passage.tsx`.

### 14. Searching for a chapter finds only the passage that holds its first verse
In "Find a passage" (on every synopsis page), "John 3" gives only "Nicodemus and the new birth" and "Mk 4" only the sower, though each chapter has more. "Mt 5-7" gives only the Beatitudes.

Where: `components/UnitSearch.tsx`: a missing verse becomes verse 1.

### 15. Searching with a phone's own apostrophe finds nothing
"lord’s prayer" with the curly apostrophe that iPhones type by default gives no result; "lord's prayer" does. 24 titles have an apostrophe or a quotation mark. When nothing matches, nothing says so.

Where: `components/UnitSearch.tsx`.

### 16. On a phone, changing a filter after tapping a line fades the whole Old Testament picture
At 375 px on `#/ot`, tap a line (its box opens), then choose a Gospel that the line doesn't belong to. Every line that should now be shown is drawn at 8% strength, and the box about the hidden line stays.

Where: `components/OtMap.tsx`: `touched` outlives the filter.

## Minor

### 17. The story of the adulteress uses other letters for its dictionary forms, so its words count apart
101 dictionary forms (all of John 7:53 to 8:11, and one word in Luke 14:29) are spelled with a different code for the same accent, so `λέγω` there isn't equal to `λέγω` elsewhere. In the Reader's interlinear view John's signature words aren't lit up in those verses (ἐγώ in 8:11), and they are missing from the counts on Fingerprints.

Where: `load_tokens` in `scripts/build_data.py`: no Unicode normalization (NFC) of the lemma.

### 18. The card for a word says "Not part of the quotation" where there is no quotation
`#/ot/gen-1-1` (John 1:1, "Echoed") and `#/ot/exo-3-14` ("Linked by readers"): click a gray word. It says "Not part of the quotation" twice. The other columns say "Not echoed" there.

Where: `WordCard` in `pages/OldPassage.tsx`.

### 19. Leaving a discovery at once marks unrelated words on the next page
Open `#/p/baptist-repent?hl=verbatim-baptist` and go to another passage within a third of a second after the words appear: the new passage has words marked and scrolls to them.

Where: the `setTimeout` in the discovery effect and in `showCite`, `pages/Passage.tsx`, is never cancelled.

### 20. Five words have the wrong dictionary form
ἤρχοντο ("they were coming") in John 4:30 and 6:17 is listed under ἄρχω, "begin", instead of ἔρχομαι; so is ἤρχετο in 8:2. ἀπολελυμένην ("divorced") in Matthew 5:32 and Luke 16:18 is listed under ἀπολείπω, "leave behind", but under ἀπολύω in Matthew 19:9.

Where: taken over from the source data in `scripts/build_data.py`.
