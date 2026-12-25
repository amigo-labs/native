import FuseJs from 'fuse.js'
import fc from 'fast-check'
import { describe, expect, it } from 'vitest'
import { Fuse } from '../index.js'

// Differential tests against `fuse.js` with its default options: same records,
// same order, same scores. What differs is described in divergences.md.
const BOOKS = [
  "Old Man's War", 'The Lock Artist', 'HTML5', 'Right Ho Jeeves', 'The Code of the Wooster', 'Thank You Jeeves',
  'The DaVinci Code', 'Angels & Demons', 'The Silmarillion', 'Syrup', 'The Lost Symbol', 'The Book of Lies', 'Lamb',
  'Fool', 'Incompetence', 'Fat', 'Colony', 'Backwards, Red Dwarf', 'The Grand Design', 'The Book of Samson',
  'The Preservationist', 'Fallen', 'Monster 1959',
].map((title) => ({ title }))

type Options = { keys?: { name: string; weight?: number }[]; threshold?: number }
type Hit = { refIndex: number; score?: number }

function compare(records: unknown[], options: Options, query: string, limit?: number) {
  const ours: Hit[] = new Fuse(records.map((r) => JSON.stringify(r)), options).search(query, limit)
  const theirs: Hit[] = new FuseJs(records, { ...options, includeScore: true }).search(query, limit === undefined ? undefined : { limit })
  ours.forEach((r, i) => expect(r.score).toBeCloseTo(theirs[i]!.score!, 12))
  // Records may only swap places if their scores are equal except for the
  // last digits, where `Math.pow` and Rust's `powf` round differently.
  const scores = new Map(theirs.map((r) => [r.refIndex, r.score!]))
  const order = ours.map((r, i) => {
    const score = scores.get(r.refIndex)
    return score !== undefined && Math.abs(score - theirs[i]!.score!) < 1e-12 ? theirs[i]!.refIndex : r.refIndex
  })
  expect(order).toEqual(theirs.map((r) => r.refIndex))
  expect(new Set(ours.map((r) => r.refIndex)).size).toBe(ours.length)
  return ours
}
const TITLE = { keys: [{ name: 'title' }] }

describe('fuse — same result as fuse.js', () => {
  it.each([
    'HTML5', 'jeeves', 'JEEVES', 'code', 'lost symbol', 'the lost symbol', 'xyzzy', 'DaVinci Code', 'symbl', 'silmarilion', 'jeevs', 'colny',
    'jeevez', 'silmarrillion', 'cdoe', 'symbol lost', 'the', 'a', 'a query with more than thirty-two characters in it',
  ])('%j', (query) => {
    compare(BOOKS, TITLE, query)
    compare(BOOKS.map((b) => b.title), {}, query)
  })

  it('limit, threshold and weights', () => {
    expect(compare(BOOKS, TITLE, 'the', 3)).toHaveLength(3)
    for (const threshold of [0, 0.2, 1]) compare(BOOKS, { ...TITLE, threshold }, 'jeevez')
    const records = [{ a: 'river', b: 'stone' }, { a: 'stone', b: 'river' }]
    const keys = [{ name: 'a', weight: 3 }, { name: 'b', weight: 0.5 }]
    expect(compare(records, { keys }, 'river')[0]?.refIndex).toBe(0)
    for (const make of [() => new Fuse([], { keys: [{ name: 'a', weight: 0 }] }), () => new FuseJs([], { keys: [{ name: 'a', weight: 0 }] })]) expect(make).toThrow()
  })

  it('nested keys, arrays, numbers and missing values', () => {
    const records = [
      { author: { name: 'Scalzi' }, tags: ['war', 'space'], year: 2005, editions: [{ isbn: 'abc' }, { isbn: 'def' }] },
      { author: { name: 'Hamilton' }, tags: [], year: 1.5, editions: [] },
      { author: null, tags: [null, 7, true, ' '], year: 1e21 },
      {},
    ]
    const keys = ['author.name', 'tags', 'year', 'editions.isbn', 'author', 'tags.0'].map((name) => ({ name }))
    for (const query of ['scalzi', 'space', '2005', '1.5', '1e+21', 'def', '7', 'true', 'object', 'war']) {
      compare(records, { keys }, query)
      for (const key of keys) compare(records, { keys: [key] }, query)
    }
  })

  it('scores that are equal except for rounding', () => {
    const records = [{ title: 'a', tags: [] }, { title: '', tags: ['a', 'a'] }]
    compare(records, { keys: [{ name: 'title', weight: 2 }, { name: 'tags' }], threshold: 2 / 3 }, 'aaa')
  })

  it('arbitrary words with typos', () => {
    const word = fc.string({ unit: fc.constantFrom(...'abcdeäß 😀İ'), maxLength: 45 })
    const record = fc.record({ title: word, tags: fc.array(word, { maxLength: 3 }) })
    fc.assert(
      fc.property(fc.array(record, { maxLength: 8 }), word, fc.double({ min: 0, max: 1, noNaN: true }), (records, query, threshold) => {
        fc.pre(query.trim() !== '')
        compare(records, { keys: [{ name: 'title', weight: 2 }, { name: 'tags' }], threshold }, query)
        if (records.length) compare(records.map((r) => r.title), { threshold }, query)
      }),
      { numRuns: Number(process.env.FUZZ_RUNS ?? 500) },
    )
  })
})

describe('fuse — known divergences', () => {
  it.fails('an empty query returns every record', () => {
    expect(ours('')).toHaveLength(new FuseJs(BOOKS, TITLE).search('').length)
  })
})

function ours(query: string) {
  return new Fuse(BOOKS.map((b) => JSON.stringify(b)), TITLE).search(query)
}
