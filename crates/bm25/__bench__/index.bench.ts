import { test } from 'vitest'
import { Bm25Index } from '../index.js'
// WASM is built as build output, not committed. On a fresh checkout
// run `pnpm build:wasm` before `pnpm bench` to include the WASM
// comparator; otherwise the bench skips those entries with a warning.
let wasmBm25Index: typeof Bm25Index | null = null
try {
  // @ts-expect-error — generated artifact path; not in source tree
  const mod = await import('../wasm/pkg/amigo_bm25_wasm.js')
  wasmBm25Index = mod.Bm25Index
} catch {
  console.warn('[bench] WASM artifact missing — run `pnpm build:wasm` to include WASM comparator')
}
// @ts-expect-error — no types
import BM25 from 'okapibm25'
// @ts-expect-error — no types
import winkBm25 from 'wink-bm25-text-search'

const CORPUS = Array.from({ length: 1000 }, (_, i) =>
  `document ${i} contains some common words like alpha beta gamma and a unique term ${i}`,
)

// Same tokenization as ours: lowercase, split on non-alphanumerics.
function winkIndex() {
  const engine = winkBm25()
  engine.defineConfig({ fldWeights: { text: 1 } })
  engine.definePrepTasks([(t: string) => t.toLowerCase().split(/[^a-z0-9]+/).filter(Boolean)])
  CORPUS.forEach((text, i) => engine.addDoc({ text }, i))
  engine.consolidate()
  return engine
}

test('index build (1000 docs)', async ({ bench }) => {
  await bench('@amigo-labs/bm25 (napi) addAll', () => {
    const idx = new Bm25Index()
    idx.addAll(CORPUS.map((text, i) => ({ id: `${i}`, text })))
  }).run()
  if (wasmBm25Index) await bench('@amigo-labs/bm25 (wasm) addAll', () => {
    const idx = new wasmBm25Index!()
    idx.addAll(CORPUS.map((text, i) => ({ id: `${i}`, text })))
  }).run()
  await bench('wink-bm25-text-search', () => { winkIndex() }).run()
})

const builtIdx = (() => {
  const idx = new Bm25Index()
  idx.addAll(CORPUS.map((text, i) => ({ id: `${i}`, text })))
  return idx
})()

const wasmBuiltIdx = wasmBm25Index
  ? (() => {
      const idx = new wasmBm25Index!()
      idx.addAll(CORPUS.map((text, i) => ({ id: `${i}`, text })))
      return idx
    })()
  : null

const builtWink = winkIndex()

test('query (1000 docs indexed)', async ({ bench }) => {
  await bench('@amigo-labs/bm25 (napi) search', () => {
    builtIdx.search('alpha')
  }).run()
  if (wasmBuiltIdx) await bench('@amigo-labs/bm25 (wasm) search', () => {
    wasmBuiltIdx.search('alpha')
  }).run()
  await bench('wink-bm25-text-search', () => { builtWink.search('alpha', 10) }).run()
  await bench('okapibm25 (rebuild every query)', () => {
    BM25(CORPUS, ['alpha'])
  }).run()
})
