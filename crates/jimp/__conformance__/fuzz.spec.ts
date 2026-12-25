import fc from 'fast-check'
import { describe, expect, it } from 'vitest'
import { Jimp } from '../index.js'

const runs = Number(process.env.FUZZ_RUNS ?? 200)
const size = fc.integer({ min: 1, max: 24 })
const color = fc.nat(0xffffffff)

describe('jimp — fuzz', () => {
  it('survives any sequence of operations with consistent dimensions', () => {
    const operation = fc.oneof(
      fc.record({ op: fc.constant('resize' as const), w: size, h: size }),
      fc.record({ op: fc.constantFrom('flip' as const, 'greyscale' as const, 'invert' as const) }),
      fc.record({ op: fc.constant('rotate' as const), deg: fc.constantFrom(-90, 0, 90, 180, 450) }),
      fc.record({ op: fc.constant('brightness' as const), v: fc.double() }),
      fc.record({ op: fc.constant('contrast' as const), v: fc.double({ min: -1, max: 1, noNaN: true }) }),
      fc.record({ op: fc.constant('composite' as const), w: size, h: size, x: fc.integer({ min: -30, max: 30 }), y: fc.integer({ min: -30, max: 30 }) }),
    )
    fc.assert(
      fc.property(size, size, color, fc.array(operation, { maxLength: 8 }), (w, h, fill, operations) => {
        const image = Jimp.create(w, h, fill)
        for (const o of operations) {
          if (o.op === 'resize') image.resize(o.w, o.h)
          else if (o.op === 'flip') image.flip(true, false)
          else if (o.op === 'rotate') image.rotate(o.deg)
          else if (o.op === 'composite') image.composite(Jimp.create(o.w, o.h, fill), o.x, o.y)
          else if (o.op === 'brightness' || o.op === 'contrast') image[o.op](o.v)
          else image[o.op]()
        }
        const { width, height, data } = image.bitmap()
        expect([width, height, data.length]).toEqual([image.width, image.height, image.width * image.height * 4])
        expect(Jimp.fromBuffer(image.getBufferSync('image/png')).bitmap().data.equals(data)).toBe(true)
      }),
      { numRuns: runs },
    )
  })

  it('throws on arbitrary bytes', () => {
    fc.assert(
      fc.property(fc.uint8Array({ maxLength: 200 }), (bytes) => {
        expect(() => Jimp.fromBuffer(Buffer.from(bytes))).toThrow()
      }),
      { numRuns: runs },
    )
  })
})
