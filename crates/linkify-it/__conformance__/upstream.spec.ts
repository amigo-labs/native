import { LinkifyIt } from 'linkify-it'
import { describe, expect, it } from 'vitest'
import { matches, test as hasLink } from '../index.js'

// Differential tests against the `linkify-it` npm package. Known differences
// are `it.fails` and described in divergences.md.
const upstream = new LinkifyIt()
type Span = { index: number; lastIndex: number; text: string }
const spans = (found: Span[] | null) => (found ?? []).map((m) => [m.index, m.lastIndex, m.text])

describe('linkify-it — same spans as upstream', () => {
  it.each([
    'http://example.com',
    'https://example.com/a?b=c#d',
    'see (https://example.com/x) now',
    'end https://example.com.',
    'mail bob@example.com',
    'ftp://files.example.com/x',
    'http://192.168.0.1/',
    'https://example.com:8080/',
    'http://localhost:3000',
    'https://en.wikipedia.org/wiki/Foo_(bar)',
    'a https://a.com, https://b.com; c',
    '"https://example.com/q"',
    'HTTP://EXAMPLE.COM',
    'https://example.com/a,b',
    'www.example.com',
    'visit google.com/foo ok',
    'javascript:alert(1)',
    'https://',
    'foo.bar',
    'no links',
    '',
  ])('%j', (text) => {
    expect(spans(matches(text))).toEqual(spans(upstream.match(text)))
    expect(hasLink(text)).toBe(upstream.test(text))
  })
})

describe('linkify-it — known divergences', () => {
  it.fails('offsets are UTF-16 indices when the text is not ASCII', () => {
    const text = 'Grüße: https://example.com'
    expect(spans(matches(text))).toEqual(spans(upstream.match(text)))
  })
  it.fails('schema is the matched prefix', () => {
    expect(matches('https://example.com')[0]?.schema).toBe(upstream.match('https://example.com')![0]!.schema)
  })
  it.fails('email url has a mailto: prefix', () => {
    expect(matches('bob@example.com')[0]?.url).toBe(upstream.match('bob@example.com')![0]!.url)
  })
  it.fails.each(['mailto:bob@example.com', '//example.com/x', 'https://пример.рф/путь', 'https://user:pw@example.com/'])(
    'same spans for %j',
    (text) => {
      expect(spans(matches(text))).toEqual(spans(upstream.match(text)))
    },
  )
})
