import upstream from 'jpeg-js'
import { describe, expect, it } from 'vitest'
import { decode, encode } from '../index.js'

// Differential tests against the `jpeg-js` npm package. JPEG decoders may
// round differently, so pixels are compared with a small tolerance.
function picture(width: number, height: number, rgb: (x: number, y: number) => [number, number, number]) {
  const data = Buffer.alloc(width * height * 4)
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) data.set([...rgb(x, y), 255], (y * width + x) * 4)
  return { width, height, data }
}
function difference(a: Uint8Array, b: Uint8Array) {
  expect(a.length).toBe(b.length)
  let max = 0
  let sum = 0
  for (let i = 0; i < a.length; i++) {
    const d = Math.abs(a[i]! - b[i]!)
    max = Math.max(max, d)
    sum += d
  }
  return { max, mean: sum / a.length }
}

const PICTURES = [
  ['gradient', picture(64, 48, (x, y) => [x * 4, y * 5, 128])],
  ['size not a multiple of 8', picture(17, 13, (x, y) => [x * 15, y * 19, (x + y) * 8])],
  ['single pixel', picture(1, 1, () => [200, 30, 60])],
  ['greyscale', picture(32, 32, (x) => [x * 8, x * 8, x * 8])],
] as const

describe.each(PICTURES)('jpeg-js — %s', (_, image) => {
  it.each([10, 50, 90, 100])('decodes upstream output like upstream (quality %i)', (quality) => {
    const encoded = upstream.encode(image, quality).data
    expect(difference(decode(encoded).data, upstream.decode(encoded).data).max).toBeLessThanOrEqual(4)
  })

  it.each([50, 90, 100])('encodes about as accurately as upstream (quality %i)', (quality) => {
    const ours = difference(upstream.decode(encode(image, quality).data).data, image.data)
    const theirs = difference(upstream.decode(upstream.encode(image, quality).data).data, image.data)
    expect(ours.mean).toBeLessThanOrEqual(theirs.mean + 2)
  })
})

describe('jpeg-js — defaults and errors', () => {
  // Known divergence (ours is 75), see divergences.md.
  it.fails('uses quality 50 by default', () => {
    const image = picture(16, 16, (x, y) => [x * 16, y * 16, 0])
    expect(encode(image).data.equals(encode(image, 50).data)).toBe(true)
  })

  it('both reject data that is not JPEG', () => {
    expect(() => decode(Buffer.from('nope'))).toThrow()
    expect(() => upstream.decode(Buffer.from('nope'))).toThrow()
  })
})
