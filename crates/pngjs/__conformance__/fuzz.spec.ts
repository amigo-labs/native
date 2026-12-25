import fc from 'fast-check'
import { PNG } from 'pngjs'
import { describe, expect, it } from 'vitest'
import { encodeRgba, read } from '../index.js'

const runs = Number(process.env.FUZZ_RUNS ?? 200)
const image = fc
  .tuple(fc.integer({ min: 1, max: 24 }), fc.integer({ min: 1, max: 24 }))
  .chain(([w, h]) => fc.tuple(fc.constant(w), fc.constant(h), fc.uint8Array({ minLength: w * h * 4, maxLength: w * h * 4 })))

describe('pngjs — fuzz', () => {
  it('round-trips arbitrary pixels, and upstream agrees', () => {
    fc.assert(
      fc.property(image, ([w, h, data]) => {
        const encoded = encodeRgba(Buffer.from(data), w, h)
        expect(read(encoded).data.equals(Buffer.from(data))).toBe(true)
        expect(PNG.sync.read(encoded).data.equals(Buffer.from(data))).toBe(true)
      }),
      { numRuns: runs },
    )
  })

  it('returns or throws an Error on damaged files', () => {
    const encoded = encodeRgba(Buffer.alloc(8 * 8 * 4, 9), 8, 8)
    fc.assert(
      // Bytes 16-23 hold the dimensions; huge ones only test the allocator.
      fc.property(fc.integer({ min: 24, max: encoded.length - 1 }), fc.nat(255), (at, value) => {
        const damaged = Buffer.from(encoded)
        damaged[at] = value
        try {
          expect(read(damaged).width).toBe(8)
        } catch (error) {
          expect(error).toBeInstanceOf(Error)
        }
      }),
      { numRuns: runs },
    )
  })
})
