import { crc32 } from 'node:zlib'
import { PNG } from 'pngjs'
import UPNG from 'upng-js'
import { describe, expect, it } from 'vitest'
import { read, write } from '../index.js'

// Differential tests against the `pngjs` npm package. Known differences are
// `it.fails` and described in divergences.md.
const WIDTH = 16
const HEIGHT = 9
const source = new PNG({ width: WIDTH, height: HEIGHT })
for (let i = 0; i < WIDTH * HEIGHT; i++) source.data.set([(i * 17) & 0xff, (i * 5) & 0xff, (i * 29) & 0xff, i % 4 ? 255 : 90], i * 4)

const encode = (colorType: 0 | 2 | 4 | 6, bitDepth: 8 | 16) => PNG.sync.write(source, { colorType, bitDepth })
function indexed(colors: number, alpha = 255): Buffer {
  const data = Uint8Array.from({ length: WIDTH * HEIGHT * 4 }, (_, i) => (i % 4 === 3 ? (i % 3 ? 255 : alpha) : (((i >> 2) % colors) * 255) / colors))
  return Buffer.from(UPNG.encode([data.buffer], WIDTH, HEIGHT, 0))
}
/** Inserts a tRNS chunk behind IHDR (which ends at byte 33). */
function withTransparentColor(file: Buffer, color: number[]): Buffer {
  const body = Buffer.concat([Buffer.from('tRNS'), ...color.map((c) => Buffer.from([c >> 8, c & 0xff]))])
  const length = Buffer.alloc(4)
  const crc = Buffer.alloc(4)
  length.writeUInt32BE(body.length - 4)
  crc.writeUInt32BE(crc32(body))
  return Buffer.concat([file.subarray(0, 33), length, body, crc, file.subarray(33)])
}
function samePixels(file: Buffer) {
  const [ours, theirs] = [read(file), PNG.sync.read(file)]
  expect([ours.width, ours.height]).toEqual([theirs.width, theirs.height])
  expect(ours.data.equals(theirs.data)).toBe(true)
}

describe('pngjs — same pixels as upstream', () => {
  it.each([
    ['greyscale', 0],
    ['RGB', 2],
    ['greyscale + alpha', 4],
    ['RGBA', 6],
  ] as const)('decodes 8-bit %s', (_, colorType) => samePixels(encode(colorType, 8)))

  it.each([0, 2, 4, 6] as const)('decodes 16-bit, colour type %i', (colorType) => samePixels(encode(colorType, 16)))
  it.each([2, 4, 16, 100])('decodes an indexed image with %i colours', (colors) => samePixels(indexed(colors)))
  it('decodes an indexed image with transparency', () => samePixels(indexed(5, 90)))
  it.each([8, 16] as const)('decodes RGB with one transparent colour (%i-bit)', (bitDepth) => {
    const [r, g, b] = source.data
    samePixels(withTransparentColor(encode(2, bitDepth), [r!, g!, b!].map((c) => (bitDepth === 16 ? c * 257 : c))))
  })

  it('upstream reads our output', () => {
    const decoded = PNG.sync.read(write({ width: WIDTH, height: HEIGHT, data: source.data, depth: 8, colorType: 'rgba' }))
    expect([decoded.width, decoded.height]).toEqual([WIDTH, HEIGHT])
    expect(decoded.data.equals(source.data)).toBe(true)
  })

  it('both reject a damaged checksum', () => {
    const file = Buffer.from(encode(6, 8))
    file[file.length - 17]! ^= 1 // CRC of the last IDAT chunk (IEND is 12 bytes)
    file[file.length - 16]! ^= 1
    expect(() => read(file)).toThrow()
    expect(() => PNG.sync.read(file)).toThrow()
  })
})

describe('pngjs — known divergences', () => {
  it.fails('reports the numeric colorType of the file', () => {
    expect(read(encode(2, 8)).colorType).toBe((PNG.sync.read(encode(2, 8)) as unknown as { colorType: number }).colorType)
  })
})
