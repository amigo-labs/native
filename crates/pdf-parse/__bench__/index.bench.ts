import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { deflateSync } from 'node:zlib'
import { test } from 'vitest'
import { PDFParse } from 'pdf-parse'
import { parseSync } from '../index.js'
// WASM is build output, not committed: run `pnpm build:wasm` to include it.
let wasm: any = null
try {
  // @ts-expect-error — generated artifact path; not in source tree
  wasm = await import('../wasm/pkg/amigo_pdf_parse_wasm.js')
} catch {
  console.warn('[bench] WASM artifact missing — run `pnpm build:wasm` to include WASM comparator')
}

// A text report: Helvetica, Flate-compressed content streams.
function report(pages: number, lines: number): Buffer {
  const objects: Buffer[] = []
  const add = (body: string | Buffer) => objects.push(Buffer.from(body))
  add('<< /Type /Catalog /Pages 2 0 R >>')
  add(`<< /Type /Pages /Count ${pages} /Kids [${Array.from({ length: pages }, (_, i) => `${4 + i * 2} 0 R`).join(' ')}] >>`)
  add('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>')
  for (let p = 0; p < pages; p++) {
    add(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 3 0 R >> >> /Contents ${5 + p * 2} 0 R >>`)
    const text = Array.from({ length: lines }, (_, i) =>
      `(Page ${p + 1} line ${i + 1}: the quarterly figures are listed in the table below.) Tj T*`,
    ).join('\n')
    const stream = deflateSync(`BT /F1 10 Tf 14 TL 50 800 Td\n${text}\nET`)
    add(Buffer.concat([
      Buffer.from(`<< /Length ${stream.length} /Filter /FlateDecode >>\nstream\n`),
      stream,
      Buffer.from('\nendstream'),
    ]))
  }
  const parts = [Buffer.from('%PDF-1.4\n')]
  let offset = parts[0]!.length
  const offsets: number[] = []
  objects.forEach((body, i) => {
    const part = Buffer.concat([Buffer.from(`${i + 1} 0 obj\n`), body, Buffer.from('\nendobj\n')])
    offsets.push(offset)
    offset += part.length
    parts.push(part)
  })
  const xref = offsets.map((o) => `${String(o).padStart(10, '0')} 00000 n \n`).join('')
  parts.push(Buffer.from(
    `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n${xref}trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${offset}\n%%EOF\n`,
  ))
  return Buffer.concat(parts)
}

// pdf-parse 2.x: class API. pdf.js may detach the buffer, so pass a copy.
async function upstream(input: Buffer): Promise<string> {
  const parser = new PDFParse({ data: new Uint8Array(input) })
  try {
    return (await parser.getText()).text
  } finally {
    await parser.destroy()
  }
}

const EXAMPLE = readFileSync(join(__dirname, '..', '__conformance__', 'corpus', 'example.pdf'))
const REPORT = report(20, 50)

// Guard against measuring an implementation that fails or extracts nothing.
for (const text of [parseSync(REPORT).text, await upstream(REPORT)]) {
  if (!text.includes('Page 20 line 50')) throw new Error('PDF text extraction is incomplete')
}

for (const [name, input] of [['example.pdf (~580 bytes)', EXAMPLE], ['20-page text report', REPORT]] as const) {
  test(name, async ({ bench }) => {
    await bench('@amigo-labs/pdf-parse (napi) parseSync', () => {
      parseSync(input)
    }).run()
    if (wasm) {
      await bench('@amigo-labs/pdf-parse (wasm) parseSync', () => {
        wasm.parseSync(input)
      }).run()
    }
    await bench('pdf-parse', async () => {
      await upstream(input)
    }).run()
  })
}
