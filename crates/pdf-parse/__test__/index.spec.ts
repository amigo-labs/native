import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { parse, parseSync } from '../index.js'

const CORPUS = join(__dirname, '..', '__conformance__', 'corpus')

function fixture(name: string): Buffer {
  return readFileSync(join(CORPUS, name))
}

describe('parseSync', () => {
  it('extracts text from example.pdf', () => {
    const result = parseSync(fixture('example.pdf'))
    expect(result.text).toBeTypeOf('string')
    expect(result.numpages).toBeGreaterThanOrEqual(1)
    expect(result.version).toMatch(/^\d/)
  })

  it('exposes info and metadata', () => {
    const result = parseSync(fixture('example.pdf'))
    expect(result.info).toBeTypeOf('object')
    // metadata is undefined (no XMP stream) or a string
    expect(result.metadata == null || typeof result.metadata === 'string').toBe(true)
  })

  it('handles unicode fixtures', () => {
    const result = parseSync(fixture('unicode.pdf'))
    expect(result.numpages).toBeGreaterThanOrEqual(1)
  })

  it('max option caps page-separator count', () => {
    const full = parseSync(fixture('example.pdf'))
    const limited = parseSync(fixture('example.pdf'), { max: 1 })
    // Page separator is U+000C (form feed); limited should have <= full pages.
    const FORM_FEED = String.fromCharCode(0x0c)
    const fullFormFeeds = full.text.split(FORM_FEED).length - 1
    const limitedFormFeeds = limited.text.split(FORM_FEED).length - 1
    expect(limitedFormFeeds).toBeLessThanOrEqual(fullFormFeeds)
  })

  it('returns empty-ish result on random bytes', () => {
    const result = parseSync(Buffer.from('not a pdf'))
    expect(result.text).toBe('')
  })
})

describe('parse (async)', () => {
  it('returns a promise that resolves', async () => {
    const result = await parse(fixture('example.pdf'))
    expect(result.numpages).toBeGreaterThanOrEqual(1)
  })

  it('async and sync agree on text', async () => {
    const sync = parseSync(fixture('example.pdf'))
    const async_ = await parse(fixture('example.pdf'))
    expect(async_.text).toBe(sync.text)
    expect(async_.numpages).toBe(sync.numpages)
  })
})

/** One page with one line of text in a font that carries `encoding`. */
function pdfWithEncoding(encoding: string): Buffer {
  const content = 'BT /F1 12 Tf 10 10 Td (Hi) Tj ET'
  const objects = [
    '<</Type/Catalog/Pages 2 0 R>>',
    '<</Type/Pages/Kids[3 0 R]/Count 1>>',
    '<</Type/Page/Parent 2 0 R/MediaBox[0 0 200 200]/Contents 4 0 R/Resources<</Font<</F1 5 0 R>>>>>>',
    `<</Length ${content.length}>>\nstream\n${content}\nendstream`,
    `<</Type/Font/Subtype/Type1/BaseFont/Helvetica/Encoding/${encoding}>>`,
  ]
  let pdf = '%PDF-1.4\n'
  const offsets = objects.map((object, i) => {
    const offset = pdf.length
    pdf += `${i + 1} 0 obj\n${object}\nendobj\n`
    return offset
  })
  const xref = pdf.length
  pdf += `xref\n0 6\n0000000000 65535 f \n`
  for (const offset of offsets) pdf += `${String(offset).padStart(10, '0')} 00000 n \n`
  pdf += `trailer\n<</Size 6/Root 1 0 R>>\nstartxref\n${xref}\n%%EOF\n`
  return Buffer.from(pdf, 'latin1')
}

describe('a PDF that pdf-extract gives up on', () => {
  // pdf-extract panics on an encoding it does not know. With `panic = "abort"`
  // in the build that ends the Node process, so this only shows in a build
  // made by `pnpm build`.
  it('comes back without text instead of ending the process', async () => {
    expect(parseSync(pdfWithEncoding('WinAnsiEncoding')).text).toContain('Hi')
    const broken = pdfWithEncoding('NoSuchEncoding')
    expect(parseSync(broken)).toMatchObject({ text: '', numpages: 1 })
    expect(await parse(broken)).toMatchObject({ text: '', numpages: 1 })
  })
})
