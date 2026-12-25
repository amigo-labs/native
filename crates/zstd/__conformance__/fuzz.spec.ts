import fc from 'fast-check'
import { describe, expect, it } from 'vitest'
import { compress, decompress } from '../index.js'

const runs = Number(process.env.FUZZ_RUNS ?? 200)
const bytes = fc.uint8Array({ maxLength: 5000 }).map((b) => Buffer.from(b))

describe('zstd — fuzz', () => {
  it('round-trips arbitrary bytes', () => {
    fc.assert(
      fc.property(bytes, fc.integer({ min: 1, max: 12 }), (input, level) => {
        expect(decompress(compress(input, level)).equals(input)).toBe(true)
      }),
      { numRuns: runs },
    )
  })

  it('returns or throws an Error on arbitrary compressed input', () => {
    const packed = compress(Buffer.from('some text to corrupt '.repeat(50)))
    fc.assert(
      fc.property(fc.nat(packed.length - 1), fc.nat(255), (at, value) => {
        const damaged = Buffer.from(packed)
        damaged[at] = value
        try {
          expect(Buffer.isBuffer(decompress(damaged))).toBe(true)
        } catch (error) {
          expect(error).toBeInstanceOf(Error)
        }
      }),
      { numRuns: runs },
    )
  })
})
