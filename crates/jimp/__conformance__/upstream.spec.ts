import { Jimp as Upstream } from 'jimp'
import { describe, expect, it } from 'vitest'
import { Jimp } from '../index.js'

// Differential tests against the `jimp` npm package. What still differs is
// described in divergences.md.
type Theirs = InstanceType<typeof Upstream>

function source(width: number, height: number, rgba: (x: number, y: number) => number[]): Theirs {
  const image = new Upstream({ width, height })
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) (image.bitmap.data as Buffer).set(rgba(x, y), (y * width + x) * 4)
  return image as Theirs
}
const SMALL = await source(6, 4, (x, y) => [x * 40, y * 60, (x * y * 13) & 0xff, (x + y) % 5 ? 255 : 128]).getBuffer('image/png')
const smooth = source(200, 150, (x, y) => [x, y, 128, 255])
const SMOOTH = await smooth.getBuffer('image/png')
const JPEG = await smooth.getBuffer('image/jpeg')

async function compare(input: Buffer, ours: (i: Jimp) => void, theirs: (i: Theirs) => void, tolerance = 0) {
  const a = Jimp.fromBuffer(input)
  ours(a)
  const b = (await Upstream.fromBuffer(input)) as Theirs
  theirs(b)
  const { width, height, data } = a.bitmap()
  expect([width, height]).toEqual([b.bitmap.width, b.bitmap.height])
  let worst = 0
  data.forEach((v, i) => (worst = Math.max(worst, Math.abs(v - b.bitmap.data[i]!))))
  expect(worst).toBeLessThanOrEqual(tolerance)
}
const none = () => {}

describe('jimp — same pixels as upstream', () => {
  it('decodes PNG', () => compare(SMALL, none, none))
  it('decodes JPEG (within rounding)', () => compare(JPEG, none, none, 4))
  it('crop', () => compare(SMALL, (i) => i.crop(1, 1, 3, 2), (i) => i.crop({ x: 1, y: 1, w: 3, h: 2 })))
  it.each([
    [true, false],
    [false, true],
    [true, true],
  ])('flip(%s, %s)', (horizontal, vertical) => compare(SMALL, (i) => i.flip(horizontal, vertical), (i) => i.flip({ horizontal, vertical })))
  it.each([90, 180, 270, 360, -90])('rotate(%i)', (deg) => compare(SMALL, (i) => i.rotate(deg), (i) => i.rotate(deg)))
  it('invert', () => compare(SMALL, (i) => i.invert(), (i) => i.invert()))
  it('greyscale', () => compare(SMALL, (i) => i.greyscale(), (i) => i.greyscale()))
  it.each([0, 0.5, 1, 1.5, 20])('brightness(%f)', (v) => compare(SMALL, (i) => i.brightness(v), (i) => i.brightness(v)))
  it.each([-1, -0.5, 0, 0.3, 1])('contrast(%f)', (v) => compare(SMALL, (i) => i.contrast(v), (i) => i.contrast(v)))
  it('contrast outside of -1..1 throws', () => {
    expect(() => Jimp.create(1, 1).contrast(1.1)).toThrow()
    expect(() => new Upstream({ width: 1, height: 1 }).contrast(1.1)).toThrow()
  })
  it('encodes JPEG about as accurately, without the alpha channel', async () => {
    const pixels = (b: Buffer) => Jimp.fromBuffer(b).bitmap().data
    const original = pixels(SMOOTH)
    const worst = (b: Buffer) => pixels(b).reduce((max, v, i) => Math.max(max, Math.abs(v - original[i]!)), 0)
    const ours = Jimp.fromBuffer(SMOOTH).getBufferSync('image/jpeg')
    expect(worst(ours)).toBeLessThanOrEqual(worst(JPEG) + 2)
  })
  it('downscales a smooth image (within rounding)', () => compare(SMOOTH, (i) => i.resize(50, 40), (i) => i.resize({ w: 50, h: 40 }), 2))
  it.each([
    ['opaque, partly outside', 0xff0000ff, -1],
    ['half transparent', 0xff000080, 1],
  ])('composite, %s', (_, color, at) =>
    compare(
      SMALL,
      (i) => i.composite(Jimp.create(3, 3, color), at, at),
      (i) => i.composite(new Upstream({ width: 3, height: 3, color }), at, at),
      1,
    ))
})
