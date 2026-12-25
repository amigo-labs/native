import { describe, expect, it } from 'vitest'
import { decodeRgba, encodeRgba, read, write } from '../index.js'

const WIDTH = 7
const HEIGHT = 5
const PIXELS = Buffer.from(Array.from({ length: WIDTH * HEIGHT * 4 }, (_, i) => (i * 37) & 0xff))

describe('pngjs — invariants', () => {
  it('round-trips pixels exactly, transparency included', () => {
    for (const encoded of [encodeRgba(PIXELS, WIDTH, HEIGHT), write({ width: WIDTH, height: HEIGHT, data: PIXELS, depth: 8, colorType: 'rgba' })]) {
      for (const decode of [read, decodeRgba]) {
        const png = decode(encoded)
        expect([png.width, png.height, png.depth]).toEqual([WIDTH, HEIGHT, 8])
        expect(png.data.equals(PIXELS)).toBe(true)
      }
    }
  })

  it('writes the PNG signature', () => {
    expect(encodeRgba(PIXELS, WIDTH, HEIGHT).subarray(0, 8)).toEqual(Buffer.from('89504e470d0a1a0a', 'hex'))
  })

  it('rejects wrong buffer sizes and empty images', () => {
    expect(() => encodeRgba(PIXELS, WIDTH, HEIGHT + 1)).toThrow()
    expect(() => encodeRgba(Buffer.alloc(0), 0, 0)).toThrow()
  })

  it('rejects empty, foreign and truncated input', () => {
    const encoded = encodeRgba(PIXELS, WIDTH, HEIGHT)
    for (const bad of [Buffer.alloc(0), Buffer.from('not a png'), encoded.subarray(0, encoded.length - 30)]) {
      expect(() => read(bad)).toThrow()
    }
  })

  it('deflateLevel changes the output, and invalid levels are rejected', () => {
    const flat = Buffer.alloc(100 * 100 * 4, 7)
    expect(encodeRgba(flat, 100, 100, { deflateLevel: 0 }).length).toBeGreaterThan(
      encodeRgba(flat, 100, 100, { deflateLevel: 9 }).length,
    )
    for (let deflateLevel = 0; deflateLevel <= 9; deflateLevel++) {
      expect(read(encodeRgba(PIXELS, WIDTH, HEIGHT, { deflateLevel })).data.equals(PIXELS)).toBe(true)
    }
    expect(() => encodeRgba(flat, 100, 100, { deflateLevel: 10 })).toThrow()
  })
})
