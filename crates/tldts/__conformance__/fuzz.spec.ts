import fc from 'fast-check'
import * as upstream from 'tldts'
import { describe, expect, it } from 'vitest'
import { parse, parseMany } from '../index.js'

const runs = Number(process.env.FUZZ_RUNS ?? 200)
const label = fc.stringMatching(/^[a-z]([a-z0-9]{0,8}[a-z0-9])?$/)

describe('tldts — fuzz', () => {
  it('handles arbitrary text', () => {
    fc.assert(
      fc.property(fc.array(fc.string({ unit: 'binary' }), { maxLength: 5 }), (inputs) => {
        for (const input of inputs) {
          const r = parse(input)
          if (r.domain) expect(r.hostname?.endsWith(r.domain)).toBe(true)
        }
        expect(parseMany(inputs).flags.length).toBe(inputs.length)
      }),
      { numRuns: runs },
    )
  })

  it('agrees with upstream on ordinary URLs', () => {
    fc.assert(
      fc.property(
        fc.array(label, { minLength: 1, maxLength: 4 }),
        fc.constantFrom('com', 'co.uk', 'de', 'org', 'com.au', 'k12.ca.us'),
        fc.constantFrom('', 'https://', 'http://'),
        fc.constantFrom('', '/path', ':8080/x?y=z', '#frag'),
        (labels, tld, scheme, rest) => {
          const input = `${scheme}${labels.join('.')}.${tld}${rest}`
          const [ours, theirs] = [parse(input), upstream.parse(input)]
          expect([ours.hostname, ours.domain, ours.publicSuffix]).toEqual([
            theirs.hostname,
            theirs.domain ?? undefined,
            theirs.publicSuffix,
          ])
        },
      ),
      { numRuns: runs },
    )
  })
})
