import { describe, expect, it } from 'vitest'
import { decode, decodeRgba, encode, encodeRgba } from '../index.js'

const WIDTH = 32
const HEIGHT = 24
const data = Buffer.alloc(WIDTH * HEIGHT * 4)
for (let i = 0; i < WIDTH * HEIGHT; i++) data.set([(i % WIDTH) * 8, Math.floor(i / WIDTH) * 10, 128, 255], i * 4)
const image = { width: WIDTH, height: HEIGHT, data }

describe('jpeg-js — invariants', () => {
  it('keeps dimensions, returns opaque RGBA and stays close to the source', () => {
    const decoded = decode(encode(image, 90).data)
    expect([decoded.width, decoded.height, decoded.data.length]).toEqual([WIDTH, HEIGHT, data.length])
    let worst = 0
    decoded.data.forEach((v, i) => (worst = Math.max(worst, Math.abs(v - data[i]!))))
    expect(worst).toBeLessThanOrEqual(8)
    for (let i = 3; i < decoded.data.length; i += 4) expect(decoded.data[i]).toBe(255)
  })

  it('both API styles agree', () => {
    const encoded = encode(image, 80).data
    expect(encodeRgba(data, WIDTH, HEIGHT, { quality: 80 }).equals(encoded)).toBe(true)
    expect(decodeRgba(encoded).data.equals(decode(encoded).data)).toBe(true)
  })

  it('higher quality gives larger files, and out-of-range values do not crash', () => {
    const size = (quality: number) => encode(image, quality).data.length
    expect(size(10)).toBeLessThan(size(50))
    expect(size(50)).toBeLessThan(size(95))
    for (const quality of [0, 101, 1000]) expect(size(quality)).toBeGreaterThan(0)
  })

  it('rejects invalid input', () => {
    const encoded = encode(image, 80).data
    for (const bad of [Buffer.alloc(0), Buffer.from('not a jpeg'), encoded.subarray(0, 200)]) expect(() => decode(bad)).toThrow()
    expect(() => encodeRgba(data, WIDTH, HEIGHT + 1)).toThrow()
    expect(() => encodeRgba(Buffer.alloc(0), 0, 0)).toThrow()
  })
})
