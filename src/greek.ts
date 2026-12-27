// Greek helpers: transliteration (SBL-style) and morphology-code decoding.

const BASE: Record<string, string> = {
  α: 'a', β: 'b', γ: 'g', δ: 'd', ε: 'e', ζ: 'z', η: 'ē', θ: 'th', ι: 'i', κ: 'k', λ: 'l', μ: 'm',
  ν: 'n', ξ: 'x', ο: 'o', π: 'p', ρ: 'r', σ: 's', ς: 's', τ: 't', υ: 'y', φ: 'ph', χ: 'ch', ψ: 'ps', ω: 'ō',
}
const VOWELS = 'αεηιουω'

/** Transliterate polytonic Greek into SBL-style Latin letters. */
export function translit(word: string): string {
  const letters: { ch: string; rough: boolean; apart: boolean; upper: boolean }[] = []
  for (const c of word.normalize('NFD')) {
    if (c === '\u0314') { if (letters.length) letters[letters.length - 1].rough = true; continue }
    // two dots: this vowel is said on its own (Μωϋσῆς)
    if (c === '\u0308') { if (letters.length) letters[letters.length - 1].apart = true; continue }
    if (/\p{M}/u.test(c)) continue
    const lower = c.toLowerCase()
    if (BASE[lower] === undefined) continue
    letters.push({ ch: lower, rough: false, apart: false, upper: c !== lower })
  }
  let out = ''
  letters.forEach(({ ch, apart }, i) => {
    const next = letters[i + 1]?.ch
    // υ is u as part of a pair (αυ, ευ, ηυ, ου, υι) and y by itself
    const paired = !apart && ((i > 0 && 'αεηο'.includes(letters[i - 1].ch)) || (next === 'ι' && !letters[i + 1].apart))
    if (ch === 'γ' && next && 'γκξχ'.includes(next)) out += 'n'
    else if (ch === 'υ' && paired) out += 'u'
    else if (ch === 'ρ' && i === 0) out += 'rh'
    else out += BASE[ch]
  })
  const initialRough = letters.length > 0 && VOWELS.includes(letters[0].ch) &&
    (letters[0].rough || (letters.length > 1 && VOWELS.includes(letters[1].ch) && letters[1].rough))
  if (initialRough) out = 'h' + out
  if (letters[0]?.upper) out = out.charAt(0).toUpperCase() + out.slice(1)
  return out
}

/** Strip accents/breathings and lowercase, for matching. */
export function plain(word: string) {
  return word.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
}

const POS: Record<string, string> = {
  N: 'noun', V: 'verb', T: 'article', CONJ: 'conjunction', P: 'personal pronoun', PREP: 'preposition',
  A: 'adjective', ADV: 'adverb', PRT: 'particle', D: 'demonstrative pronoun', R: 'relative pronoun',
  COND: 'conditional', I: 'interrogative pronoun', X: 'indefinite pronoun', F: 'reflexive pronoun',
  HEB: 'Hebrew word', ARAM: 'Aramaic word', S: 'possessive adjective', K: 'correlative pronoun',
  INJ: 'interjection', C: 'reciprocal pronoun', Q: 'correlative pronoun',
}
/** Whole codes for words that don't change their form. */
const FIXED: Record<string, string> = {
  'N-PRI': 'proper noun · does not change form',
  'N-OI': 'noun · does not change form',
  'N-LI': 'name of a letter · does not change form',
  'A-NUI': 'numeral · does not change form',
}
const TENSE: Record<string, string> = { P: 'present', I: 'imperfect', F: 'future', A: 'aorist', R: 'perfect', L: 'pluperfect' }
const VOICE: Record<string, string> = {
  A: 'active', M: 'middle', P: 'passive', E: 'middle or passive', D: 'middle (deponent)',
  O: 'passive (deponent)', N: 'middle/passive (deponent)', Q: 'impersonal active', X: 'no voice',
}
const MOOD: Record<string, string> = {
  I: 'indicative', S: 'subjunctive', O: 'optative', M: 'imperative', N: 'infinitive', P: 'participle',
}
const CASE: Record<string, string> = { N: 'nominative', G: 'genitive', D: 'dative', A: 'accusative', V: 'vocative' }
const NUM: Record<string, string> = { S: 'singular', P: 'plural' }
const GEN: Record<string, string> = { M: 'masculine', F: 'feminine', N: 'neuter' }
const PERSON: Record<string, string> = { '1': '1st person', '2': '2nd person', '3': '3rd person' }
/** The last part of a code, after the case and so on (or straight after ADV, PRT, CONJ, COND). */
const SUFFIX: Record<string, string> = {
  N: 'negative', I: 'interrogative', S: 'superlative', C: 'comparative', K: 'joined with "and"', ATT: 'Attic form',
}

/** Case, number and gender by position: "NSM", "GP" (no gender), "AS-" (gender not marked). */
function declension(s: string): string | undefined {
  const m = /^([NGDAV])([SP])([MFN-])?$/.exec(s)
  return m ? [CASE[m[1]], NUM[m[2]], GEN[m[3] ?? '']].filter(Boolean).join(' ') : undefined
}

/** The middle part of a code, which reads differently for each part of speech. Undefined if it isn't one. */
function inflection(pos: string, s: string): string | undefined {
  let m: RegExpExecArray | null
  if (pos === 'V') {
    if ((m = /^([123])([SP])$/.exec(s))) return `${PERSON[m[1]]} ${NUM[m[2]]}`
    return declension(s)
  }
  // possessives name the owner first: S-1SNSM is "my", nominative singular masculine
  if (pos === 'S') {
    if (!(m = /^([12])([SP])(.+)$/.exec(s))) return undefined
    const d = declension(m[3])
    return d && `${PERSON[m[1]]} ${NUM[m[2]]} owner · ${d}`
  }
  if ((pos === 'P' || pos === 'F') && (m = /^([123])(.+)$/.exec(s))) {
    const d = declension(m[2])
    return d && `${PERSON[m[1]]} · ${d}`
  }
  return declension(s)
}

/** Decode a Robinson-style morphology code, e.g. V-AAI-3S → "verb · aorist active indicative · 3rd person singular".
 *  Letters mean different things in different places (N is nominative, neuter or negative), so each part is read by
 *  its position. A part it doesn't know is shown as it is. */
export function decodeMorph(code: string): string {
  if (!code) return ''
  if (FIXED[code]) return FIXED[code]
  const [head, ...rest] = code.replace(/-$/, '~').split('-').map(p => p.replace('~', '-'))
  const out = [POS[head] ?? head]
  if (head === 'V' && rest.length) {
    const m = /^(2?)([PIFARL])([AMPEDONQX])([ISOMNP])$/.exec(rest[0])
    out.push(m ? `${m[1] ? '2nd ' : ''}${TENSE[m[2]]} ${VOICE[m[3]]} ${MOOD[m[4]]}` : rest[0])
    rest.shift()
  }
  const inflects = !['ADV', 'PRT', 'CONJ', 'COND', 'PREP', 'INJ', 'HEB', 'ARAM'].includes(head)
  rest.forEach((p, i) => out.push((i === 0 && inflects ? inflection(head, p) : undefined) ?? SUFFIX[p] ?? p))
  return out.join(' · ')
}
