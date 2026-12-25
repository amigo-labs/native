import * as zlib from 'node:zlib'
import { decompress as fzstdDecompress } from 'fzstd'
import { describe, expect, it } from 'vitest'
import { compress, decompress } from '../index.js'

// Cross-checks against two independent implementations: libzstd in node:zlib
// (Node >= 22.15) and the pure-JS decoder `fzstd`.
const node = zlib as unknown as {
  zstdCompressSync(input: Buffer): Buffer
  zstdDecompressSync(input: Buffer): Buffer
}

let seed = 1
const noise = Buffer.from(Array.from({ length: 50_000 }, () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) >> 16))
const CASES: Array<[string, Buffer]> = [
  ['one byte', Buffer.from('x')],
  ['text', Buffer.from('Schöne Grüße, the quick brown fox. '.repeat(500))],
  ['zeros', Buffer.alloc(200_000)],
  ['incompressible', noise],
]

describe('zstd — interoperability', () => {
  it.each(CASES)('node:zlib and fzstd read our output: %s', (_, input) => {
    const packed = compress(input)
    expect(node.zstdDecompressSync(packed).equals(input)).toBe(true)
    expect(Buffer.from(fzstdDecompress(packed)).equals(input)).toBe(true)
  })

  it.each(CASES)('we read node:zlib output: %s', (_, input) => {
    expect(decompress(node.zstdCompressSync(input)).equals(input)).toBe(true)
  })

  it('reads all concatenated frames (RFC 8878, section 3; node:zlib stops after one)', () => {
    const joined = Buffer.concat([compress(Buffer.from('ab')), compress(Buffer.from('cd'))])
    expect(decompress(joined).toString()).toBe('abcd')
  })
})
