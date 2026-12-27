import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { decodeMorph, translit } from '../src/greek.ts'

const cases: Record<string, string> = {
  'P-1NS': 'personal pronoun · 1st person · nominative singular',
  'P-2NP': 'personal pronoun · 2nd person · nominative plural',
  'P-1NS-K': 'personal pronoun · 1st person · nominative singular · joined with "and"',
  'P-AS-': 'personal pronoun · accusative singular',
  'P-NSM': 'personal pronoun · nominative singular masculine',
  'PRT-N': 'particle · negative',
  'CONJ-N': 'conjunction · negative',
  'ADV-N': 'adverb · negative',
  'ADV-S': 'adverb · superlative',
  'PRT-I': 'particle · interrogative',
  'N-PRI': 'proper noun · does not change form',
  'A-NUI': 'numeral · does not change form',
  'S-1SNSM': 'possessive adjective · 1st person singular owner · nominative singular masculine',
  'A-NSM-N': 'adjective · nominative singular masculine · negative',
  'A-ASN-S': 'adjective · accusative singular neuter · superlative',
  'N-NSN': 'noun · nominative singular neuter',
  'V-AAI-3S': 'verb · aorist active indicative · 3rd person singular',
  'V-2AAP-NSM': 'verb · 2nd aorist active participle · nominative singular masculine',
  'V-PAN': 'verb · present active infinitive',
}
for (const [code, want] of Object.entries(cases)) {
  test(`decodeMorph ${code}`, () => assert.equal(decodeMorph(code), want))
}

test('every code in the data is read in full', () => {
  const codes = new Set<string>()
  for (const g of ['mt', 'mk', 'lk', 'jn']) {
    const verses = JSON.parse(readFileSync(new URL(`../public/data/gospels/${g}.json`, import.meta.url), 'utf8'))
    for (const v of verses) for (const w of v.w) codes.add(w[4])
  }
  assert.ok(codes.size > 800)
  // Nothing left as a raw letter code, and never two cases for one word.
  const bad = [...codes].filter(c => {
    const s = decodeMorph(c)
    const kases = s.match(/nominative|genitive|dative|accusative|vocative/g) ?? []
    return /[A-Z]{2,}|\bundefined\b|\d(?!st|nd|rd)/.test(s) || kases.length > 1 || s.split(' · ').some(p => /^[A-Z0-9-]+$/.test(p))
  })
  assert.deepEqual(bad, [])
})

const sounds: Record<string, string> = {
  υἱός: 'huios', Υἱὸν: 'Huion', εἰδυῖα: 'eiduia', κύριος: 'kyrios', ὑπό: 'hypo', αὐτοῦ: 'autou', οὐρανός: 'ouranos',
  Δαυίδ: 'Dauid', Λευί: 'Leui', Μωϋσῆς: 'Mōysēs', ἰσχύϊ: 'ischyi', πραΰς: 'prays', ἄγγελος: 'angelos', ῥῆμα: 'rhēma',
}
for (const [word, want] of Object.entries(sounds)) {
  test(`translit ${word}`, () => assert.equal(translit(word), want))
}
