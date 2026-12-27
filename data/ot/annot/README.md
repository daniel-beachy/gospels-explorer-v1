# Hand-made line-ups for `scripts/build_ot.py`

Written by AI and checked by the build. `build_ot.py --packet isa` prints the numbered words they refer to. `L` is the Greek Old Testament (Brenton), `H` the Hebrew, `G` the Gospel verse.

One JSON file per group of books:

```json
{
 "greek": {
  "Isa 7:14": { "gloss": ["therefore", "will give", "..."], "lemma": { "0": "διά", "16": "καλέω" } }
 },
 "links": {
  "Isa 7:14 > Mt 1:23": {
   "span": [[0, 14]],
   "changed": [[5, "14.11"]],
   "heb": [[0, "14.6", "="], ["1-2", "14.7", "~"]]
  }
 }
}
```

- `greek.gloss`: one short English gloss for every word on the `L` line, in order. It says what the word means here, in the Greek, even where the Hebrew says something else.
- `greek.lemma`: only for words where the packet shows `<?>`, two choices, or a wrong form. Standard dictionary form with accents, spelled as in the Gospel data.
- `span`: the Gospel words that are the quotation or the echo, as ranges of `G` numbers, both ends included. Leave out "it is written" and other framing, and words that only tell the story.
- `changed`: a Gospel word standing in the place of a *different* Greek word. `"14.11"` means verse 14, word 11 of `L`. Never list the same word or another form of it: the build finds those.
- `same` (rarely needed): `[[3, "14.2"]]` pairs a word the build missed. It must be the same word or one from the same root.
- `none` (rarely needed): `[7]` keeps the build from pairing a word that has no real partner.
- `heb`: which Hebrew word each Gospel word answers to. `=` same sense, `~` same place but a different sense. Articles, pronouns and prepositions go with the Hebrew word that contains them. Several Gospel words may share a Hebrew word. A Gospel word with no Hebrew behind it is left unlisted and will show as added.

Check a file with `python3 scripts/build_ot.py --check isa`: it lists every problem and prints each line-up as words.
