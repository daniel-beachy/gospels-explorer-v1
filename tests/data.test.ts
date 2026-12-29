import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import type { Fingerprint, G, Index, Unit, Variants, VarWord, Verse } from '../src/data.ts'
import { doubleText, minorText } from '../src/lens.ts'
import { findUnits } from '../src/search.ts'
import { noteReadings, ownReadings } from '../src/variants.ts'

const dir = new URL('../public/data/', import.meta.url)
const read = <T>(p: string) => JSON.parse(readFileSync(new URL(p, dir), 'utf8')) as T
const GS: G[] = ['mt', 'mk', 'lk', 'jn']
const index = read<Index>('index.json')
const gospels = Object.fromEntries(GS.map(g => [g, read<Verse[]>(`gospels/${g}.json`)])) as Record<G, Verse[]>
const units = readdirSync(new URL('units/', dir)).map(f => read<Unit>(`units/${f}`))
const variants = read<Variants>('variants.json')
const prints = read<Record<G, Fingerprint[]>>('fingerprints.json')
const words = GS.flatMap(g => gospels[g].flatMap(v => v.w.map(t => ({ g, r: v.r, t }))))
const plain = (s: string) => s.normalize('NFD').replace(/[^\p{L}]/gu, '').toLowerCase()

test('the share of Matthew and Luke that lines up with Mark is a share of their own words', () => {
  for (const g of ['mt', 'lk'] as const) {
    let hit = 0
    for (const u of units) for (const a of u.text[g]?.align ?? []) if (a.mk && a.mk[1] >= 2) hit++
    assert.equal(index.stats.markReuse[g], Math.round(1000 * hit / index.stats.words[g]) / 10)
  }
  assert.ok(index.stats.markReuse.mt < 30 && index.stats.markReuse.lk < 20)
})

const texts = (g: G, r: string) => ({
  na: variants[g][r].filter(w => w[2]).map(w => w[0]).join(' ').normalize('NFC'),
  tr: variants[g][r].filter(w => w[3]).map(w => w[0]).join(' ').normalize('NFC'),
})
test('each of the two texts has its own words, also where only the form differs', () => {
  assert.match(texts('jn', '1:18').tr, /ὁ μονογενὴς υἱός ὁ ὢν/)
  assert.match(texts('jn', '1:18').na, /μονογενὴς θεὸς ὁ ὢν/)
  assert.match(texts('lk', '2:14').tr, /ἀνθρώποις εὐδοκία$/)
  // the KJV says "they saw" here, whatever the TR of 1550 has
  assert.match(texts('mt', '2:11').tr, /οἰκίαν εἶδον τὸ/)
  assert.match(texts('mk', '15:46').tr, /κατέθηκεν αὐτὸν/)
  assert.match(texts('jn', '8:7').na, /ἀνέκυψεν .*αὐτοῖς/)
  assert.doesNotMatch(texts('jn', '8:7').na, /ἀνακύψας/)
})

const all = GS.flatMap(g => Object.entries(variants[g]).map(([r, ws]) => ({ g, r, ws })))
test('every note that names an edition compared here has its word in that text', () => {
  let n = 0
  for (const { g, r, ws } of all) ws.forEach((w, i) => {
    const forms = noteReadings(w[6])
    assert.equal(forms.length, w[6] ? w[6].split(' ¦ ').length : 0, `${g} ${r}: ${w[6]}`)
    const tr = forms.find(f => f.editions.includes('TR'))
    if (tr && w[2] && `${g} ${r}` !== 'mt 2:11') { n++; assert.deepEqual([ws[i + 1][0], w[3], ws[i + 1][2], ws[i + 1][3]], [tr.word, 0, 0, 1], `${g} ${r}`) }
    const na = forms.find(f => f.editions.includes('NA28'))
    if (na && !w[2]) assert.deepEqual([ws[i - 1][0], ws[i - 1][2], ws[i - 1][3]], [na.word, 1, 0], `${g} ${r}`)
  })
  assert.equal(n, 1567)
})

test('a verse marked as a variant has something to show', () => {
  const shows = (w: VarWord) => w[2] !== w[3] || !w[2] || w[4] || w[6]
  for (const { g, r, ws } of all) assert.ok(ws.some(shows), `${g} ${r}`)
  for (const g of GS) for (const v of gospels[g]) assert.equal(v.var, variants[g][v.r] ? 1 : 0, `${g} ${v.r}`)
})

test('where this site prints a third word, the comparison can say so', () => {
  const own = (g: G, r: string) => ownReadings(variants[g][r], gospels[g].find(v => v.r === r)!.w.map(t => t[0])).map(x => [x.word, x.gloss.trim(), x.main])
  assert.deepEqual(own('mk', '1:41'), [['ὀργισθεὶς', 'being angered', 'σπλαγχνισθεὶς']])
  // the note names SBL, but this site has φωνήσει like the modern text
  assert.deepEqual(own('lk', '22:34'), [])
})

test('"them" and "her" belong to αὐτός, the reflexive to ἑαυτοῦ', () => {
  for (const { g, r, t } of words) {
    if (/^αὐτ(ούς|οὺς|ήν|ὴν|άς|ὰς)$/i.test(t[0])) assert.equal(t[2], 'αὐτός', `${g} ${r} ${t[0]}`)
    if (t[0].toLowerCase().startsWith('ἑαυτ')) assert.equal(t[2], 'ἑαυτοῦ', `${g} ${r} ${t[0]}`)
  }
  assert.ok(!prints.lk.some(f => f.lemma === 'ἑαυτοῦ'))
  assert.equal(prints.mk.find(f => f.lemma === 'αὐτός')?.count, words.filter(w => w.g === 'mk' && w.t[2] === 'αὐτός').length)
})

test('an identical word is never called a synonym', () => {
  for (const u of units) for (const g of GS) u.text[g]?.align.forEach((a, i) => {
    for (const [o, x] of Object.entries(a)) if (x![1] === 1) assert.notEqual(plain(u.text[g]!.tokens[i][0]), plain(u.text[o as G]!.tokens[x![0]][0]), `${u.id} ${g} ${i}`)
  })
  assert.equal(units.find(u => u.id === 'apoc-signs')!.minor.filter(m => m.sig).length, 0)
})

test('dictionary forms are spelled one way, and the seven wrong ones are right', () => {
  for (const { g, r, t } of words) assert.equal(t[2], t[2].normalize('NFC'), `${g} ${r} ${t[0]}`)
  const lemma = (g: G, r: string, form: string) => words.filter(w => w.g === g && w.r === r && w.t[0] === form).map(w => w.t[2]).join()
  assert.equal(lemma('jn', '4:30', 'ἤρχοντο'), 'ἔρχομαι')
  assert.equal(lemma('jn', '6:17', 'ἤρχοντο'), 'ἔρχομαι')
  assert.equal(lemma('jn', '8:2', 'ἤρχετο'), 'ἔρχομαι')
  assert.equal(lemma('mt', '5:32', 'ἀπολελυμένην'), 'ἀπολύω')
  assert.equal(lemma('lk', '16:18', 'ἀπολελυμένην'), 'ἀπολύω')
  assert.equal(lemma('mt', '9:4', 'εἰδὼς'), 'οἶδα')
  assert.equal(lemma('jn', '17:6', 'σοὶ'), 'σός')
})

test('the theory texts fit the numbers beside them', () => {
  for (const u of index.units.filter(x => x.tradition === 'double')) {
    const { pctA, pctB } = u.pairs['mt-lk'], q = doubleText('two-source', u), f = doubleText('farrer', u)
    assert.equal(/High verbatim agreement/.test(q), Math.max(pctA, pctB) >= 60, u.id)
    assert.equal(/reflects Luke copying Matthew/.test(f), Math.max(pctA, pctB) >= 60, u.id)
    assert.ok(q.includes(`${pctB}%`) && f.includes(`${pctB}%`), u.id)
  }
  const gen = index.units.find(u => u.id === 'genealogy')!
  assert.doesNotMatch(doubleText('two-source', gen), /must have had a second/)
  for (const lens of ['two-source', 'farrer'] as const) {
    assert.doesNotMatch(minorText(lens, 0), /dashed|\b0\b/)
    assert.match(minorText(lens, 1), /one dashed/)
    assert.match(minorText(lens, 4), /The 4 dashed/)
  }
})

const found = (q: string) => findUnits(index.units, q).map(u => u.id)
test('searching for a chapter, a range or a verse finds every passage in it', () => {
  const inChapter = (g: G, from: number, to = from) => index.segments[g].filter(s => +s.end.split(':')[0] >= from && +s.start.split(':')[0] <= to).map(s => s.u)
  for (const [q, g, a, b] of [['John 3', 'jn', 3, 3], ['Mk 4', 'mk', 4, 4], ['Mt 5-7', 'mt', 5, 7], ['mt 5–7', 'mt', 5, 7]] as const) {
    assert.deepEqual(new Set(found(q)), new Set(inChapter(g, a, b)), q)
  }
  assert.ok(found('Mk 4').length > 1 && found('Mt 5-7').length > 10)
  assert.equal(found('Lk 15:11').length, 1)
  assert.deepEqual(found('Mk 4:3'), found('Mark 4:3'))
  assert.ok(found('Mk 4:1-34').length >= found('Mk 4:3').length)
  assert.deepEqual(found('Mk 99'), [])
  for (const q of ['Mt 5.3', 'Mt 5:3ff', 'Mt 5:3f', 'Mt 5:3, 7', 'Mt 5 3', 'mt. 5:3', 'Mt 5:3b', 'Mt 5:3 beatitudes']) assert.deepEqual(found(q), ['beatitudes'], q)
})

test('searching with curly quotation marks finds the same as with straight ones', () => {
  assert.deepEqual(found('lord’s prayer'), ['lords-prayer'])
  for (const u of index.units) if (/['"]/.test(u.title)) {
    const curly = u.title.replace(/'/g, '’').replace(/"/g, '“')
    assert.ok(found(curly).includes(u.id), u.title)
  }
})

test('an AI note that counts minor agreements has the count of the panel beside it', () => {
  const { notes } = read<{ notes: Record<string, { note: { text: string } }> }>('notes.json')
  let n = 0
  for (const u of index.units) for (const m of notes[u.id].note.text.matchAll(/(\d+) minor agreements|minor agreements \((\d+)\)/g)) { n++; assert.equal(+(m[1] ?? m[2]), u.minor, u.id) }
  assert.ok(n >= 2)
})
