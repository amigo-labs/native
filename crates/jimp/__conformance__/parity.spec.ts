import { describe, expect, it } from 'vitest'
import { Jimp } from '../index.js'

const pixel = (image: Jimp, x: number, y: number) => {
  const { width, data } = image.bitmap()
  return [...data.subarray((y * width + x) * 4, (y * width + x) * 4 + 4)]
}

describe('jimp — invariants', () => {
  it('create() fills with an RRGGBBAA colour and defaults to transparent', () => {
    const image = Jimp.create(3, 2, 0x11223344)
    expect([image.width, image.height, image.bitmap().data.length]).toEqual([3, 2, 24])
    expect(pixel(image, 2, 1)).toEqual([0x11, 0x22, 0x33, 0x44])
    expect(pixel(Jimp.create(1, 1), 0, 0)).toEqual([0, 0, 0, 0])
  })

  it('round-trips PNG exactly', () => {
    const image = Jimp.create(5, 4, 0x80ff4020)
    expect(Jimp.fromBuffer(image.getBufferSync('image/png')).bitmap()).toEqual(image.bitmap())
  })

  it('flipping twice, inverting twice and four quarter turns change nothing', () => {
    const image = Jimp.create(4, 3, 0x102030ff)
    image.composite(Jimp.create(1, 1, 0xff0000ff), 0, 0)
    const before = image.bitmap()
    for (let i = 0; i < 2; i++) {
      image.flip(true, true)
      image.invert()
    }
    for (let i = 0; i < 4; i++) image.rotate(90)
    expect(image.bitmap()).toEqual(before)
  })

  it('rejects bad input', () => {
    expect(() => Jimp.fromBuffer(Buffer.from('not an image'))).toThrow()
    expect(() => Jimp.create(4, 4).crop(2, 2, 3, 3)).toThrow()
    expect(() => Jimp.create(4, 4).rotate(45)).toThrow()
    expect(() => Jimp.create(4, 4).getBufferSync('image/x-nope')).toThrow()
  })

  // Known bug, see divergences.md.
  it.fails('encodes JPEG', () => {
    const { width, height } = Jimp.fromBuffer(Jimp.create(8, 6, 0x336699ff).getBufferSync('image/jpeg'))
    expect([width, height]).toEqual([8, 6])
  })
})
