import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { traditionHint, traditionLabel, type Index } from '../src/data.ts'

const { units } = JSON.parse(readFileSync(new URL('../public/data/index.json', import.meta.url), 'utf8')) as Index

test('three passages John shares with Matthew and Mark say so', () => {
  for (const id of ['walking-water', 'anointing', 'appearance-women']) {
    const u = units.find(x => x.id === id)!
    assert.equal(traditionLabel(u), 'Matthew, Mark & John')
    assert.equal(traditionHint(u), "Shared by Matthew, Mark and John; Luke doesn't have it")
  }
})

test('no label or hint leaves out a Gospel that has the passage, or says "only" of a shared one', () => {
  for (const u of units) {
    const text = `${traditionLabel(u)} ${traditionHint(u)}`
    if (u.refs.jn) assert.match(text, /John|All four/, u.id)
    else assert.doesNotMatch(text, /John/, u.id)
    if (/ only/.test(text) && u.refs.jn) assert.equal(u.tradition, 'jn-only', u.id)
  }
})
