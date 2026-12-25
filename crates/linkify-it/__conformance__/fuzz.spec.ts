import fc from 'fast-check'
import { describe, expect, it } from 'vitest'
import { matches, matchOffsets, test as hasLink } from '../index.js'

const runs = Number(process.env.FUZZ_RUNS ?? 200)

describe('linkify-it — fuzz', () => {
  it('handles arbitrary text, with ordered and non-overlapping matches', () => {
    fc.assert(
      fc.property(fc.string({ unit: 'binary' }), (text) => {
        const found = matches(text)
        expect(hasLink(text)).toBe(found.length > 0)
        expect(matchOffsets(Buffer.from(text)).length).toBe(found.length * 12)
        let end = 0
        for (const m of found) {
          expect(m.index).toBeGreaterThanOrEqual(end)
          expect(m.lastIndex).toBeGreaterThan(m.index)
          end = m.lastIndex
        }
      }),
      { numRuns: runs },
    )
  })

  it('finds any well-formed URL between ASCII words', () => {
    fc.assert(
      fc.property(fc.stringMatching(/^[a-z]{1,10}$/), fc.stringMatching(/^[a-z0-9]{1,10}$/), (host, path) => {
        const url = `https://${host}.com/${path}`
        expect(matches(`before ${url} after`)).toMatchObject([{ index: 7, lastIndex: 7 + url.length, text: url }])
      }),
      { numRuns: runs },
    )
  })
})
