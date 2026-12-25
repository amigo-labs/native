import { describe, expect, it } from 'vitest'
import { matches, matchOffsets, test as hasLink } from '../index.js'

describe('linkify-it — invariants', () => {
  const TEXT = 'See https://example.com/a?b=c#d, or mail bob@example.org.'

  it('reports text that matches its own offsets', () => {
    const found = matches(TEXT)
    expect(found).toHaveLength(2)
    for (const m of found) expect(TEXT.slice(m.index, m.lastIndex)).toBe(m.text)
  })

  it('excludes trailing sentence punctuation and surrounding brackets', () => {
    expect(matches('Go to https://example.com.')[0]?.text).toBe('https://example.com')
    expect(matches('(https://example.com/x)')[0]?.text).toBe('https://example.com/x')
    expect(matches('"https://example.com/q"')[0]?.text).toBe('https://example.com/q')
  })

  it('packs the same matches into matchOffsets as u32 LE triplets', () => {
    const packed = matchOffsets(Buffer.from(TEXT))
    const rows = Array.from({ length: packed.length / 12 }, (_, i) => [0, 4, 8].map((o) => packed.readUInt32LE(i * 12 + o)))
    expect(rows).toEqual(matches(TEXT).map((m) => [m.index, m.lastIndex, m.schema === 'email' ? 1 : 0]))
  })

  it('honours fuzzyEmail: false', () => {
    expect(matches(TEXT, { fuzzyEmail: false }).map((m) => m.text)).toEqual(['https://example.com/a?b=c#d'])
  })

  it('never links script URLs', () => {
    for (const t of ['javascript:alert(1)', 'data:text/html,<b>x</b>', 'vbscript:x']) {
      expect(matches(t)).toEqual([])
      expect(hasLink(t)).toBe(false)
    }
  })
})
