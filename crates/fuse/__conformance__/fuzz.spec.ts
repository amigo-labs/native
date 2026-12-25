import fc from 'fast-check'
import { describe, expect, it } from 'vitest'
import { Fuse } from '../index.js'

const runs = Number(process.env.FUZZ_RUNS ?? 200)
const text = fc.string({ unit: 'binary', maxLength: 40 })

describe('fuse — fuzz', () => {
  it('handles arbitrary records and queries', () => {
    fc.assert(
      fc.property(fc.array(text, { maxLength: 10 }), text, fc.integer({ min: 0, max: 12 }), (titles, query, limit) => {
        const fuse = new Fuse(titles.map((title) => JSON.stringify({ title })), { keys: [{ name: 'title' }] })
        const found = fuse.search(query, limit)
        expect(fuse.size()).toBe(titles.length)
        expect(found.length).toBeLessThanOrEqual(Math.min(limit, titles.length))
        expect(new Set(found.map((r) => r.refIndex)).size).toBe(found.length)
        for (const r of found) expect(r.refIndex < titles.length && r.score >= 0 && r.score <= 1).toBe(true)
      }),
      { numRuns: runs },
    )
  })

  it('accepts records that are not valid JSON', () => {
    fc.assert(
      fc.property(fc.array(text, { maxLength: 5 }), (records) => {
        expect(new Fuse(records, { keys: [{ name: 'title' }] }).size()).toBe(records.length)
        expect(new Fuse(records).size()).toBe(records.length)
      }),
      { numRuns: runs },
    )
  })

  it('finds a record by its own ASCII word when the threshold allows any score', () => {
    fc.assert(
      fc.property(fc.uniqueArray(fc.stringMatching(/^[a-z]{4,12}$/), { minLength: 1, maxLength: 8 }), (words) => {
        const fuse = new Fuse(words.map((w) => JSON.stringify(w)), { threshold: 1 })
        words.forEach((w, i) => expect(fuse.search(w).map((r) => r.refIndex)).toContain(i))
      }),
      { numRuns: runs },
    )
  })
})
