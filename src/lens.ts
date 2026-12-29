import type { Unit } from './data.ts'

/** What the theories say about a passage only Matthew and Luke share, fitted to how close the wording is there. */
export function doubleText(lens: 'two-source' | 'farrer', unit: Pick<Unit, 'id' | 'pairs'>): string {
  const { pctA: mt, pctB: lk } = unit.pairs['mt-lk'] ?? { pctA: 0, pctB: 0 }
  // The shorter version decides: one saying of Luke's inside a long passage of Matthew's can still be word for word.
  const close = Math.max(mt, lk)
  if (unit.id === 'genealogy') {
    return lens === 'two-source'
      ? `Mark has no genealogy. Matthew and Luke each have one, but the lists part ways after David, and only ${lk}% of Luke's words align with Matthew's. Scholars who accept "Q", the lost collection of sayings behind much of what these two share, don't usually trace the genealogies to it.`
      : `No Q is needed. Luke knew Matthew's genealogy, on this theory, and gave a different one: the lists part ways after David, and only ${lk}% of Luke's words align with Matthew's. Why he did so is a question the theory has to answer.`
  }
  if (lens === 'two-source') {
    const share = `Mark lacks this, so Matthew and Luke must have had a second shared source: "Q", a lost collection of Jesus' sayings. Here ${mt}% of Matthew's words align with Luke's, and ${lk}% of Luke's with Matthew's.`
    if (close >= 60) return `${share} High verbatim agreement like this is the main argument that Q was a written Greek document and not just oral memory.`
    if (close >= 25) return `${share} The case for Q as a written Greek document rests mostly on passages that agree more closely than this one.`
    return `${share} That is little, so this passage says little about a written Q. Proposed explanations include heavy rewriting, two different versions of Q, and separate traditions.`
  }
  const how = close >= 60 ? `The word agreement (${lk}% of Luke's words align with Matthew's) reflects Luke copying Matthew.`
    : close >= 25 ? `${lk}% of Luke's words align with Matthew's; the rest is put down to Luke's editing.`
      : `Only ${lk}% of Luke's words align with Matthew's here, so he must have rewritten it freely, or known another version too.`
  return `No Q is needed. Luke took this material directly from Matthew, editing and rearranging it. ${how} The theory's challenge is explaining why Luke often places these sayings in very different settings from Matthew's.`
}

/** The sentences about minor agreements in a passage all three tell. */
export function minorText(lens: 'two-source' | 'farrer', n: number): string {
  if (lens === 'two-source') {
    if (n === 0) return 'The count finds no "minor agreements" here, places where Matthew and Luke make the same change to Mark. In other passages they are the theory\'s chief puzzle.'
    const what = n === 1 ? 'The one dashed word is a "minor agreement", in which Matthew and Luke make the same change to Mark.'
      : `The ${n} dashed words are "minor agreements" in which Matthew and Luke make the same change to Mark.`
    return `${what} These are the theory's chief puzzle. Proposed explanations include coincidence, overlap with Q or oral tradition, and later scribes harmonizing the Gospels.`
  }
  if (n === 0) return 'The count finds no "minor agreements" here. Where they occur, they need no special explanation: Luke followed Matthew\'s wording instead of Mark\'s.'
  return n === 1
    ? 'The one dashed "minor agreement" needs no special explanation: it is a place where Luke followed Matthew\'s wording instead of Mark\'s.'
    : `The ${n} dashed "minor agreements" need no special explanation: they are places where Luke followed Matthew's wording instead of Mark's.`
}
