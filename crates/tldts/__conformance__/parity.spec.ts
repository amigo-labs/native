import { describe, expect, it } from 'vitest'
import { getDomain, getHostname, getPublicSuffix, getSubdomain, parse, parseMany } from '../index.js'

describe('tldts — invariants', () => {
  it('splits a hostname into subdomain, domain and suffix', () => {
    expect(parse('https://a.b.example.co.uk:8080/p?q#f')).toMatchObject({
      hostname: 'a.b.example.co.uk',
      subdomain: 'a.b',
      domain: 'example.co.uk',
      publicSuffix: 'co.uk',
      isIcann: true,
      isIp: false,
    })
  })

  it('has no domain for a bare public suffix or an IP address', () => {
    expect(getDomain('co.uk')).toBeNull()
    expect(getDomain('192.168.0.1')).toBeNull()
    expect(parse('192.168.0.1').isIp).toBe(true)
  })

  it('shortcuts agree with parse()', () => {
    for (const input of ['example.com', 'https://www.example.co.uk/x', 'localhost', '10.0.0.1']) {
      const r = parse(input)
      expect(getHostname(input)).toBe(r.hostname ?? null)
      expect(getDomain(input)).toBe(r.domain ?? null)
      expect(getSubdomain(input)).toBe(r.subdomain ?? null)
      expect(getPublicSuffix(input)).toBe(r.publicSuffix ?? null)
    }
  })

  it('parseMany agrees with parse()', () => {
    const inputs = ['example.com', 'https://www.example.co.uk/x', '10.0.0.1', '', 'foo.unknowntld']
    const many = parseMany(inputs)
    inputs.forEach((input, i) => {
      const r = parse(input)
      expect(many.domains[i] ?? null).toBe(r.domain ?? null)
      expect(many.publicSuffixes[i] ?? null).toBe(r.publicSuffix ?? null)
      const flags = (r.isIcann ? 1 : 0) | (r.isPrivate ? 2 : 0) | (r.isIp ? 4 : 0) | (r.hostname ? 8 : 0)
      expect(many.flags[i]).toBe(flags)
    })
  })
})
