import { describe, expect, it } from 'vitest'
import { Fuse } from '../index.js'

const BOOKS = [
  { title: "Old Man's War", author: 'John Scalzi' },
  { title: 'The Lock Artist', author: 'Steve Hamilton' },
  { title: 'Right Ho Jeeves', author: 'P.D. Woodhouse' },
  { title: 'The Code of the Wooster', author: 'P.D. Woodhouse' },
]
const RECORDS = BOOKS.map((b) => JSON.stringify(b))
const KEYS = [{ name: 'title' }, { name: 'author' }]

describe('fuse — invariants', () => {
  it('searches every key, ignoring case', () => {
    const fuse = new Fuse(RECORDS, { keys: KEYS })
    expect(fuse.search('JEEVES')[0]?.refIndex).toBe(2)
    expect(fuse.search('scalzi')[0]?.refIndex).toBe(0)
    expect(new Set(fuse.search('woodhouse').map((r) => r.refIndex))).toEqual(new Set([2, 3]))
  })

  it('scores lie in 0..1 with the best match first', () => {
    const scores = new Fuse(RECORDS, { keys: KEYS, threshold: 1 }).search('the').map((r) => r.score)
    expect(scores.length).toBeGreaterThan(1)
    expect(scores).toEqual([...scores].sort((a, b) => a - b))
    for (const s of scores) expect(s >= 0 && s <= 1).toBe(true)
  })

  it('applies limit, defaultLimit and threshold', () => {
    const fuse = new Fuse(RECORDS, { keys: KEYS, defaultLimit: 1 })
    expect(fuse.search('woodhouse')).toHaveLength(1)
    expect(fuse.search('woodhouse', 2)).toHaveLength(2)
    const strict = new Fuse(RECORDS, { keys: KEYS, threshold: 0 })
    expect(strict.search('jeevez')).toEqual([])
    expect(strict.search('right ho jeeves').map((r) => r.refIndex)).toEqual([2])
  })

  it('accepts plain string records', () => {
    const fuse = new Fuse(['"apple"', '"banana"'])
    expect(fuse.size()).toBe(2)
    expect(fuse.search('banana').map((r) => r.refIndex)).toEqual([1])
  })

  it('returns nothing for an empty or unmatched query', () => {
    const fuse = new Fuse(RECORDS, { keys: KEYS })
    expect(fuse.search('')).toEqual([])
    expect(fuse.search('xyzzy')).toEqual([])
  })
})
