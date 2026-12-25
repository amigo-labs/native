import { test } from 'vitest'
import PDFDocument from 'pdfkit'
import { generate, generateMany } from '../index.js'

// WASM is built as build output, not committed. On a fresh checkout
// run `pnpm build:wasm` before `pnpm bench` to include the WASM
// comparator; otherwise the bench skips those entries with a warning.
let wasmGenerate: typeof generate | null = null
let wasmGenerateMany: typeof generateMany | null = null
try {
  // @ts-expect-error — generated artifact path; not in source tree
  const mod = await import('../wasm/pkg/amigo_pdf_wasm.js')
  wasmGenerate = mod.generate
  wasmGenerateMany = mod.generateMany
} catch {
  console.warn('[bench] WASM artifact missing — run `pnpm build:wasm` to include WASM comparator')
}
// Same content through pdfkit: millimetres → points, y axis flipped.
const PT = 72 / 25.4
interface Spec {
  pages: Array<{
    width: number
    height: number
    elements: Array<{ text: { x: number; y: number; text: string; fontSize: number } }>
  }>
}
function pdfkit(spec: Spec): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ autoFirstPage: false, margin: 0 })
    const chunks: Buffer[] = []
    doc.on('data', (c: Buffer) => chunks.push(c))
    doc.on('end', () => resolve(Buffer.concat(chunks)))
    doc.on('error', reject)
    for (const page of spec.pages) {
      doc.addPage({ size: [page.width * PT, page.height * PT], margin: 0 })
      for (const { text: t } of page.elements)
        doc.fontSize(t.fontSize).text(t.text, t.x * PT, (page.height - t.y) * PT, { lineBreak: false })
    }
    doc.end()
  })
}

const SIMPLE_LABEL = {
  pages: [
    {
      width: 100,
      height: 50,
      elements: [
        {
          kind: 'text',
          text: { kind: 'text', x: 10, y: 25, text: 'Label', fontSize: 12 },
        },
      ],
    },
  ],
}

const A4_REPORT = {
  pages: Array.from({ length: 5 }, () => ({
    width: 210,
    height: 297,
    elements: Array.from({ length: 30 }, (_, i) => ({
      kind: 'text',
      text: {
        kind: 'text',
        x: 20,
        y: 280 - i * 8,
        text: `Line ${i} with some filler content`,
        fontSize: 10,
      },
    })),
  })),
}

test('simple label', async ({ bench }) => {
  await bench('@amigo-labs/pdf (napi) generate', () => {
    generate(SIMPLE_LABEL)
  }).run()
  if (wasmGenerate) await bench('@amigo-labs/pdf (wasm) generate', () => { wasmGenerate!(SIMPLE_LABEL) }).run()
  await bench('pdfkit', async () => { await pdfkit(SIMPLE_LABEL) }).run()
})

test('A4 multi-page report', async ({ bench }) => {
  await bench('@amigo-labs/pdf (napi) generate', () => {
    generate(A4_REPORT)
  }).run()
  if (wasmGenerate) await bench('@amigo-labs/pdf (wasm) generate', () => { wasmGenerate!(A4_REPORT) }).run()
  await bench('pdfkit', async () => { await pdfkit(A4_REPORT) }).run()
})

test('batch 100 labels', async ({ bench }) => {
  await bench('@amigo-labs/pdf (napi) generateMany', () => {
    generateMany(Array.from({ length: 100 }, () => SIMPLE_LABEL))
  }).run()
  if (wasmGenerateMany) await bench('@amigo-labs/pdf (wasm) generateMany', () => { wasmGenerateMany!(Array.from({ length: 100 }, () => SIMPLE_LABEL)) }).run()
  await bench('pdfkit (loop)', async () => { for (let i = 0; i < 100; i++) await pdfkit(SIMPLE_LABEL) }).run()
})
