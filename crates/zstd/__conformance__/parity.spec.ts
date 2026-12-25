import { describe, expect, it } from 'vitest'
import { compress, Compressor, decompress, Decompressor, trainDictionary } from '../index.js'

const TEXT = Buffer.from('the quick brown fox jumps over the lazy dog. '.repeat(200))

describe('zstd — invariants', () => {
  it('writes the zstd magic number and shrinks repetitive input', () => {
    const packed = compress(TEXT)
    expect(packed.readUInt32LE(0)).toBe(0xfd2fb528)
    expect(packed.length).toBeLessThan(TEXT.length / 10)
  })

  it.each([undefined, 1, 3, 9, 19])('round-trips at level %s', (level) => {
    expect(decompress(compress(TEXT, level)).equals(TEXT)).toBe(true)
  })

  it('round-trips empty input', () => {
    expect(decompress(compress(Buffer.alloc(0))).length).toBe(0)
  })

  it('rejects corrupt, truncated and non-zstd input', () => {
    const packed = compress(TEXT)
    expect(() => decompress(Buffer.from('not zstd at all'))).toThrow()
    expect(() => decompress(packed.subarray(0, packed.length - 5))).toThrow()
  })

  it('classes agree with the functions, one by one and in batches', () => {
    const inputs = [TEXT, Buffer.from('a'), Buffer.alloc(0)]
    const packed = new Compressor().compressMany(inputs)
    const unpacked = new Decompressor().decompressMany(packed)
    inputs.forEach((input, i) => {
      expect(decompress(packed[i]!).equals(input)).toBe(true)
      expect(unpacked[i]!.equals(input)).toBe(true)
    })
  })

  it('enforces maxOutputSize', () => {
    const packed = compress(TEXT)
    expect(() => new Decompressor(null, BigInt(TEXT.length - 1)).decompress(packed)).toThrow()
    expect(new Decompressor(null, BigInt(TEXT.length)).decompress(packed).equals(TEXT)).toBe(true)
  })

  it('needs the dictionary the data was compressed with', () => {
    const samples = Array.from({ length: 500 }, (_, i) => Buffer.from(`{"id":${i},"name":"user-${i * 7}","active":${i % 2 === 0}}`))
    const dictionary = trainDictionary(samples, 2048)
    const packed = new Compressor(3, dictionary).compress(samples[3]!)
    expect(packed.length).toBeLessThan(compress(samples[3]!).length)
    expect(new Decompressor(dictionary).decompress(packed).equals(samples[3]!)).toBe(true)
    expect(() => new Decompressor().decompress(packed)).toThrow()
  })
})
