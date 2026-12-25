import FuseJs from 'fuse.js'
import { describe, expect, it } from 'vitest'
import { Fuse } from '../index.js'

// Differential tests against `fuse.js`. The scoring algorithms differ by
// design, so these compare which record comes first, not the score. Known
// differences are `it.fails` and described in divergences.md.
const BOOKS = [
  "Old Man's War", 'The Lock Artist', 'HTML5', 'Right Ho Jeeves', 'The Code of the Wooster', 'Thank You Jeeves',
  'The DaVinci Code', 'Angels & Demons', 'The Silmarillion', 'Syrup', 'The Lost Symbol', 'The Book of Lies', 'Lamb',
  'Fool', 'Incompetence', 'Fat', 'Colony', 'Backwards, Red Dwarf', 'The Grand Design', 'The Book of Samson',
  'The Preservationist', 'Fallen', 'Monster 1959',
].map((title) => ({ title }))
const KEYS = [{ name: 'title' }]
const ours = new Fuse(BOOKS.map((b) => JSON.stringify(b)), { keys: KEYS })
const upstream = new FuseJs(BOOKS, { keys: ['title'] })
const best = (query: string) => ours.search(query)[0]?.refIndex
const upstreamBest = (query: string) => upstream.search(query)[0]?.refIndex

describe('fuse — same best match as fuse.js', () => {
  it.each(['HTML5', 'jeeves', 'JEEVES', 'code', 'lost symbol', 'the lost symbol', 'symbl', 'silmarilion', 'jeevs', 'colny', 'DaVinci Code', 'xyzzy'])(
    '%j',
    (query) => {
      expect(best(query)).toBe(upstreamBest(query))
    },
  )
})

describe('fuse — known divergences', () => {
  it.fails.each(['jeevez', 'silmarrillion', 'cdoe'])('tolerates wrong, extra or swapped letters: %j', (query) => {
    expect(best(query)).toBe(upstreamBest(query))
  })
  it.fails('matches words in a different order', () => {
    const query = 'symbol lost'
    expect(upstreamBest(query)).toBeDefined()
    expect(best(query)).toBe(upstreamBest(query))
  })
  it.fails('an exact match scores (almost) 0', () => {
    expect(ours.search('HTML5')[0]?.score).toBeLessThan(0.01)
  })
  it.fails('nested keys are resolved', () => {
    const records = [{ author: { name: 'Scalzi' } }]
    const keys = [{ name: 'author.name' }]
    expect(new FuseJs(records, { keys }).search('scalzi')).toHaveLength(1)
    expect(new Fuse(records.map((r) => JSON.stringify(r)), { keys }).search('scalzi')).toHaveLength(1)
  })
})
