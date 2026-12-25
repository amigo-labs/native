import fc from 'fast-check'
import { describe, expect, it } from 'vitest'
import { decode, encode } from '../index.js'

const runs = Number(process.env.FUZZ_RUNS ?? 200)

describe('jpeg-js — fuzz', () => {
  it('encodes and decodes arbitrary pixels at any size and quality', () => {
    fc.assert(
      fc.property(fc.integer({ min: 1, max: 40 }), fc.integer({ min: 1, max: 40 }), fc.integer({ min: 1, max: 100 }), fc.nat(), (width, height, quality, seed) => {
        const data = Buffer.from(Array.from({ length: width * height * 4 }, (_, i) => (i * 31 + seed * (i % 7)) & 0xff))
        const decoded = decode(encode({ width, height, data }, quality).data)
        expect([decoded.width, decoded.height, decoded.data.length]).toEqual([width, height, data.length])
      }),
      { numRuns: runs },
    )
  })

  it('returns or throws an Error on damaged files', () => {
    const encoded = encode({ width: 16, height: 16, data: Buffer.alloc(1024, 90) }, 80).data
    fc.assert(
      fc.property(fc.nat(encoded.length - 1), fc.nat(255), (at, value) => {
        const damaged = Buffer.from(encoded)
        damaged[at] = value
        try {
          expect(Buffer.isBuffer(decode(damaged).data)).toBe(true)
        } catch (error) {
          expect(error).toBeInstanceOf(Error)
        }
      }),
      { numRuns: runs },
    )
  })
})
