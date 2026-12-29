export type G = 'mt' | 'mk' | 'lk' | 'jn'
export const GOSPELS: G[] = ['mt', 'mk', 'lk', 'jn']
export const NAME: Record<G, string> = { mt: 'Matthew', mk: 'Mark', lk: 'Luke', jn: 'John' }
export const ABBR: Record<G, string> = { mt: 'Mt', mk: 'Mk', lk: 'Lk', jn: 'Jn' }

/** [surface, punctuation after, lemma, gloss, morph, class, strong, louw-nida, verse, doubtful(1 = inside [[double brackets]])] */
export type Token = [string, string, string, string, string, string, string, string, string, number]
/** other gospel -> [token index in that gospel's sequence, level 3=exact 2=lemma 1=synonym] */
export type Align = Partial<Record<G, [number, number]>>

export type Tradition = 'triple' | 'double' | 'mt-mk' | 'mk-lk' | 'mt-only' | 'mk-only' | 'lk-only' | 'jn-only'

export interface PairStat { pctA: number; pctB: number; run: number; exact?: number; lemma?: number; runText?: string }

export interface UnitMeta {
  id: string
  title: string
  section: string
  refs: Partial<Record<G, string>>
  tradition: Tradition
  jn: boolean
  words: Partial<Record<G, number>>
  pairs: Record<string, PairStat>
  minor: number
  variants: number
}

export interface Segment { u: string; start: string; end: string; n: number }

export interface Index {
  units: UnitMeta[]
  segments: Record<G, Segment[]>
  chapters: Record<G, number[]>
  stats: {
    words: Record<G, number>
    markReuse: { mt: number; lk: number }
    markWordsEchoed: number
    traditionWords: Record<G, Record<string, number>>
    pairTotals: Record<string, Record<string, number>>
    minorAgreements: number
  }
}

export interface Minor { mt: number; lk: number; l: number; word: string; gloss: string; content: number; sig: number }

export interface Unit {
  id: string
  title: string
  section: string
  refs: Partial<Record<G, string>>
  tradition: Tradition
  text: Partial<Record<G, { tokens: Token[]; align: Align[]; verses: string[]; en: Record<string, string> }>>
  pairs: Record<string, PairStat>
  minor: Minor[]
}

export interface Verse { r: string; u: string; en: string; w: Token[]; var: number }

/** [greek, english, inNA, inTR, doubleBracketed, significant, note] */
export type VarWord = [string, string, number, number, number, number, string]
export type Variants = Record<G, Record<string, VarWord[]>>

export interface Fingerprint {
  lemma: string; z: number; count: number; per1000: number; gloss: string
  others: Partial<Record<G, number>>
}

/** A rendered note: text with ⟦n⟧ placeholders + resolved cites. */
export interface Cite { g: G; ref: string; words: string; tokens: number[] }
export interface RichText { text: string; cites: Cite[] }
export interface Note {
  id: string
  note: RichText
  deep: null | { lede: RichText; sections: { heading: string; body: RichText }[] }
}
export interface Discovery {
  id: string
  title: string
  teaser: RichText
  body: RichText
  unit: string
  pin: G
  kind: string
  link?: string
}
export interface NotesFile { notes: Record<string, Note>; discoveries: Discovery[]; gospels: Record<G, RichText> }

const cache = new Map<string, Promise<unknown>>()
function load<T>(path: string): Promise<T> {
  if (!cache.has(path)) {
    const answer = fetch(`./data/${path}`).then(r => {
      if (!r.ok) throw new Error(`Failed to load ${path}`)
      return r.json()
    })
    cache.set(path, answer)
    // Don't hand out a failed answer again: the next one who asks tries anew.
    answer.catch(() => cache.delete(path))
  }
  return cache.get(path) as Promise<T>
}

export const loadIndex = () => load<Index>('index.json')
export const loadUnit = (id: string) => load<Unit>(`units/${id}.json`)
/** The same, but null when there is no passage of that name. */
export const findUnit = (id: string) => loadUnit(id).catch(async e => {
  if ((await loadIndex()).units.some(u => u.id === id)) throw e
  return null
})
export const loadGospel = (g: G) => load<Verse[]>(`gospels/${g}.json`)
export const loadVariants = () => load<Variants>('variants.json')
export const loadFingerprints = () => load<Record<G, Fingerprint[]>>('fingerprints.json')
export const loadNotes = () => load<NotesFile>('notes.json')

const TRADITION_LABEL: Record<Tradition, string> = {
  triple: 'Triple tradition',
  double: 'Double tradition',
  'mt-mk': 'Matthew & Mark',
  'mk-lk': 'Mark & Luke',
  'mt-only': 'Only in Matthew',
  'mk-only': 'Only in Mark',
  'lk-only': 'Only in Luke',
  'jn-only': 'Only in John',
}
const TRADITION_HINT: Record<Tradition, string> = {
  triple: 'Told by Matthew, Mark and Luke',
  double: 'Shared by Matthew and Luke but absent from Mark: the so-called "Q" material',
  'mt-mk': 'Shared by Matthew and Mark only',
  'mk-lk': 'Shared by Mark and Luke only',
  'mt-only': 'Material found only in Matthew (scholars call it "M")',
  'mk-only': 'One of the very few passages found only in Mark',
  'lk-only': 'Material found only in Luke (scholars call it "L")',
  'jn-only': 'Material found only in John',
}

/** The same groups when John has the passage too. The theories about sources still count only the first three. */
const WITH_JOHN: Partial<Record<Tradition, { label: string; hint: string }>> = {
  triple: { label: 'All four Gospels', hint: 'Told by Matthew, Mark, Luke and John' },
  double: { label: 'Double tradition & John', hint: 'Shared by Matthew and Luke but absent from Mark (the so-called "Q" material); John has it too' },
  'mt-mk': { label: 'Matthew, Mark & John', hint: 'Shared by Matthew, Mark and John; Luke doesn\'t have it' },
  'mk-lk': { label: 'Mark, Luke & John', hint: 'Shared by Mark, Luke and John; Matthew doesn\'t have it' },
}
type Told = { tradition: Tradition; refs: Partial<Record<G, string>> }
export const traditionLabel = (u: Told) => (u.refs.jn && WITH_JOHN[u.tradition]?.label) || TRADITION_LABEL[u.tradition]
export const traditionHint = (u: Told) => (u.refs.jn && WITH_JOHN[u.tradition]?.hint) || TRADITION_HINT[u.tradition]

export const SECTION_LABEL: Record<string, string> = {
  beginnings: 'Beginnings',
  john: "John's signs & discourses",
  galilee: 'Ministry in Galilee',
  sermon: 'The great sermon',
  parables: 'Parables',
  turning: 'The turning point',
  journey: 'The journey to Jerusalem',
  jerusalem: 'In Jerusalem',
  discourse: 'Last things',
  passion: 'The Passion',
  resurrection: 'Resurrection',
}

export function cmpRef(a: string, b: string) {
  const [c1, v1] = a.split(':').map(Number)
  const [c2, v2] = b.split(':').map(Number)
  return c1 - c2 || v1 - v2
}

export function gospelsOf(u: { refs: Partial<Record<G, string>> }): G[] {
  return GOSPELS.filter(g => u.refs[g])
}

export function prettyRefs(refs: string) {
  return refs.replace(/;/g, '; ').replace(/-/g, '–')
}

// ---------- the Old Testament in the Gospels ----------
export type OtKind = 'quoted' | 'alluded' | 'linked'
export type OtLevel = 'same' | 'root' | 'changed'
/** Where a Gospel word points: [verse, word number, how close]. */
export type OtRef = [string, number, OtLevel]
/** [word, punctuation, gloss, lemma, morph, 1 if part of the quotation or echo, match in the Greek, match in the Hebrew] */
export type OtGospelWord = [string, string, string, string, string, 0 | 1, OtRef | null, OtRef | null]
export interface OtLinkMeta {
  ot: string; g: G; ref: string; unit: string; kind: OtKind; formula: boolean
  /** words of the Gospel before this verse */
  pos: number
  /** words in the quotation or echo; then how many are the same, the same in another form, changed */
  n: number; greek: [number, number, number]; hebrew: [number, number]
}
export interface OtLink extends OtLinkMeta { note?: string; en: [string, string][]; starts: [number, string][]; words: OtGospelWord[] }
export interface OtVerse {
  r: string; heb: string; lxx: string; en: string
  /** [Hebrew, transliteration, gloss] */
  h: [string, string, string][]
  /** [Greek, punctuation, lemma, gloss] */
  g: [string, string, string, string][]
}
interface OtHead { id: string; book: string; name: string; ref: string; title: string; kind: OtKind }
export interface OtMeta extends OtHead { links: OtLinkMeta[] }
export interface OtPassage extends OtHead {
  reason: string; also?: string; verses: OtVerse[]; links: OtLink[]
  around: { r: string; heb: string; lxx: string; in: 0 | 1; en: string; h: string; g: string }[]
}
export const loadOtIndex = () => load<{ passages: OtMeta[] }>('ot/index.json')
export const loadOt = (id: string) => load<OtPassage>(`ot/${id}.json`)
export const findOt = (id: string) => loadOt(id).then(p => (p.id === id ? p : null)).catch(async e => {
  if ((await loadOtIndex()).passages.some(p => p.id === id)) throw e
  return null
})

/** A piece of a reading: text, a source number, words quoted from a source or a verse, or a Hebrew or Greek word. */
export type ReadingBit = string | { n: number } | { q: string; n?: number; r?: string; g?: G } | { w: string; l: 'he' | 'gr' }
export type ReadingPart = 'setting' | 'jewish' | 'christian' | 'disputed' | 'limits'
export interface OtReadings {
  id: string
  parts: Record<ReadingPart, ReadingBit[][]> | null
  sources: { title: string; when: string; tradition: 'jewish' | 'christian' | 'scholarly'; url: string; opened: string }[]
}
export const loadOtReadings = (id: string) => load<OtReadings>(`ot/readings/${id}.json`)
export const OT_KIND: Record<OtKind, { label: string; hint: string }> = {
  quoted: { label: 'Quoted', hint: 'The Gospel points to Scripture, or repeats a clause of it nearly whole' },
  alluded: { label: 'Echoed', hint: "The Gospel's own sentence takes up words or figures of the passage without citing it" },
  linked: { label: 'Linked by readers', hint: 'Later readers joined the two; the Gospel does not quote the passage' },
}

export const otHref = (id: string, l: { g: G; ref: string }) => `#/ot/${id}?in=${l.g}-${l.ref}`
export type OtSide = 'g' | 'h'
/** Share of the quoted or echoed words that match: the same word or root in the old Greek, the same sense in the Hebrew. */
export const otShare = (l: OtLinkMeta, side: OtSide) => (side === 'g' ? l.greek[0] + l.greek[1] : l.hebrew[0]) / l.n
export const otClose = (l: OtLinkMeta, side: OtSide): 0 | 1 | 2 => { const s = otShare(l, side); return s >= 0.8 ? 2 : s >= 0.5 ? 1 : 0 }
