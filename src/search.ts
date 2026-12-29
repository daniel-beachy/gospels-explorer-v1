import type { G, UnitMeta } from './data.ts'

const ALIASES: [RegExp, G][] = [
  [/^(mt|mat|matt|matthew)$/, 'mt'], [/^(mk|mr|mar|mark)$/, 'mk'], [/^(lk|lu|luk|luke)$/, 'lk'], [/^(jn|jhn|joh|john)$/, 'jn'],
]
const END = 999
const at = (c: string | number, v: string | number) => Number(c) * 1000 + Number(v)
/** Phones type curly quotation marks; the titles have straight ones. */
const plain = (s: string) => s.toLowerCase().replace(/[‘’ʼ′]/g, "'").replace(/[“”]/g, '"').replace(/[–—]/g, '-').replace(/\s+/g, ' ').trim()

/** What a reference starts with; anything after it is ignored ("16b", "3ff"). "4:3" one verse, "4:3-9" and "4:3-5:2" verses, "4" a whole chapter, "5-7" chapters -> [from, to] */
function span(s: string): [number, number] | null {
  const m = /^(\d+)(?::(\d+))?(?: ?- ?(\d+)(?::(\d+))?)?/.exec(s)
  if (!m) return null
  const [, c1, v1, x, y] = m
  if (!v1) return [at(c1, 0), y ? at(x, y) : at(x ?? c1, END)]
  return [at(c1, v1), y ? at(x, y) : x ? at(c1, x) : at(c1, v1)]
}

/** Passages by title or reference ("prodigal", "Lord's prayer", "Mk 4:3", "John 3", "Mt 5-7"). */
export function findUnits(units: UnitMeta[], query: string): UnitMeta[] {
  const s = plain(query)
  if (!s) return []
  const ref = /^([a-z]+)\.? ?(\d.*)$/.exec(s)
  const g = ref && ALIASES.find(([re]) => re.test(ref[1]))?.[1]
  const want = ref && span(ref[2].replace(/(\d) ?[.:] ?(?=\d)/g, '$1:').replace(/^(\d+) (?=\d)/, '$1:'))
  if (g && want) return units.filter(u => u.refs[g]?.split(';').some(r => { const [a, b] = span(r)!; return a <= want[1] && b >= want[0] }))
  return units.filter(u => plain(u.title).includes(s) || u.id.includes(s.replace(/ /g, '-'))).slice(0, 10)
}
