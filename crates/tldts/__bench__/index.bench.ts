import { test } from 'vitest'
import * as upstream from 'tldts'
import { getDomain, parse, parseMany } from '../index.js'
// WASM is build output, not committed: run `pnpm build:wasm` to include it.
let wasm: any = null
try {
  // @ts-expect-error — generated artifact path; not in source tree
  wasm = await import('../wasm/pkg/amigo_tldts_wasm.js')
} catch {
  console.warn('[bench] WASM artifact missing — run `pnpm build:wasm` to include WASM comparator')
}

const TLDS = ['com', 'co.uk', 'de', 'github.io', 'com.au', 'org', 'k12.ca.us', 'dev']
const URLS = Array.from({ length: 1000 }, (_, i) =>
  i % 2 ? `https://www.shop${i}.example${i % 97}.${TLDS[i % 8]}/path?q=${i}` : `api.host${i}.${TLDS[i % 8]}`,
)

test('parse — single URL', async ({ bench }) => {
  await bench('@amigo-labs/tldts (napi)', () => {
    parse(URLS[1]!)
  }).run()
  if (wasm) {
    await bench('@amigo-labs/tldts (wasm)', () => {
      wasm.parse(URLS[1]!)
    }).run()
  }
  await bench('tldts', () => {
    upstream.parse(URLS[1]!)
  }).run()
})

test('getDomain — single URL', async ({ bench }) => {
  await bench('@amigo-labs/tldts (napi)', () => {
    getDomain(URLS[1]!)
  }).run()
  if (wasm) {
    await bench('@amigo-labs/tldts (wasm)', () => {
      wasm.getDomain(URLS[1]!)
    }).run()
  }
  await bench('tldts', () => {
    upstream.getDomain(URLS[1]!)
  }).run()
})

test('batch — 1000 URLs', async ({ bench }) => {
  await bench('@amigo-labs/tldts (napi) parseMany', () => {
    parseMany(URLS)
  }).run()
  if (wasm) {
    await bench('@amigo-labs/tldts (wasm) parseMany', () => {
      wasm.parseMany(URLS)
    }).run()
  }
  await bench('tldts parse loop', () => {
    for (const u of URLS) upstream.parse(u)
  }).run()
})
