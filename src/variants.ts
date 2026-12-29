/** The forms a TAGNT note gives, with the editions that print each:
 *  "υἱός (T=huios) son - G5207=N-NSM in: Tyn+TR+Byz ¦ …" */
export function noteReadings(note: string): { word: string; gloss: string; editions: string[] }[] {
  if (!note) return []
  return note.split(' ¦ ').flatMap(part => {
    const m = /^(.+?) \([A-Za-z]=.*?\) (.+?) +- G\S+=.* in: (\S+)$/.exec(part.trim())
    return m ? [{ word: m[1], gloss: m[2], editions: m[3].split('+').map(e => e.replace(/[»«].*/, '')) }] : []
  })
}

/** Verses where the two texts compared agree, and what the variant is about needs saying. */
export const VERSE_NOTE: Record<string, string> = {
  'mt 2:11': 'The printed editions behind the KJV differ here. Stephanus (1550) has εὗρον, “they found”, which is the form in the note below; the KJV itself says “they saw”, like the modern text.',
  'mk 1:1': 'Both texts this site compares, the modern critical text and the KJV\'s Greek, have “Son of God” here. The Greek printed on this site (SBLGNT) leaves the words out and ends at “Christ”. The English is translated from an edition that has them.',
}

const plain = (s: string) => s.normalize('NFD').replace(/[^\p{L}]/gu, '').toLowerCase()
/** Places where the Greek printed on this site has another word than the text the comparison starts from. */
export function ownReadings(words: readonly (readonly [string, ...unknown[]])[], printed: string[]) {
  const have = new Set(printed.map(plain))
  return words.flatMap(w => noteReadings(w[6] as string)
    .filter(r => r.editions.includes('SBL') && r.word.split(' ').every(x => have.has(plain(x))))
    .map(r => ({ word: r.word, gloss: r.gloss, main: w[0] })))
}
