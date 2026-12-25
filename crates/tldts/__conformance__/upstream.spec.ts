import * as upstream from 'tldts'
import { describe, expect, it } from 'vitest'
import { parse } from '../index.js'

// Differential tests against the `tldts` npm package. "Absent" is null
// upstream, undefined here, and '' for an empty upstream subdomain. Known
// differences are `it.fails` and described in divergences.md.
interface Fields {
  hostname?: string | null
  domain?: string | null
  subdomain?: string | null
  publicSuffix?: string | null
  isIcann?: boolean | null
  isPrivate?: boolean | null
  isIp?: boolean | null
}
const fields = (r: Fields) => ({
  hostname: r.hostname || null,
  domain: r.domain || null,
  subdomain: r.subdomain || null,
  publicSuffix: r.publicSuffix || null,
  isIcann: r.isIcann ?? false,
  isPrivate: r.isPrivate ?? false,
  isIp: r.isIp ?? false,
})
const same = (input: string, options?: { allowPrivateDomains?: boolean }) =>
  expect(fields(parse(input, options))).toEqual(fields(upstream.parse(input, options)))

describe('tldts — same result as upstream', () => {
  it.each([
    'example.com',
    'www.example.co.uk',
    'https://a.b.example.com:80/p?q#f',
    'https://user:pw@example.com/',
    'http://a@b@example.com',
    'com',
    'co.uk',
    'localhost',
    '192.168.0.1',
    'EXAMPLE.COM',
    'xn--mnchen-3ya.de',
    'foo.unknowntld',
    'www.ck',
    'a.b.ck',
    '  example.com ',
    'mailto:a@example.com',
    '',
  ])('%j', (input) => {
    same(input)
    same(input, { allowPrivateDomains: true })
  })
})

describe('tldts — known divergences', () => {
  it.fails('an @ after the authority does not change the host', () => same('https://example.com/a@b.com'))
  it.fails('an @ in the query does not change the host', () => same('http://example.com?x=a/b@c'))
  it.fails('private suffixes are ignored by default', () => same('foo.github.io'))
  it.fails('allowPrivateDomains reports isPrivate', () => same('foo.github.io', { allowPrivateDomains: true }))
  it.fails('a trailing dot is dropped', () => same('example.com.'))
  it.fails('IPv6 hosts lose their brackets', () => same('http://[::1]:80/'))
  it.fails('a bare IPv6 address is an IP', () => same('::1'))
  it.fails('Unicode hostnames stay Unicode', () => same('münchen.de'))
  it.fails.each(['a..b.com', '-bad-.com'])('invalid hostname %j is rejected', (input) => same(input))
})
