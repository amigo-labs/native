import { test } from 'vitest'
import amigoMerge from '../wrapper.js'
import upstream from 'deepmerge'
// WASM is build output, not committed: run `pnpm build:wasm` to include it.
let wasm: any = null
try {
  // @ts-expect-error — generated artifact path; not in source tree
  wasm = await import('../wasm/pkg/amigo_deepmerge_wasm.js')
} catch {
  console.warn('[bench] WASM artifact missing — run `pnpm build:wasm` to include WASM comparator')
}

function makeFlat(): { a: number; b: string; c: boolean; d: number } {
  return { a: 1, b: 'x', c: true, d: 3.14 }
}

function makeNested(depth: number): Record<string, unknown> {
  let o: Record<string, unknown> = { v: 1 }
  for (let i = 0; i < depth; i++) o = { ['k' + i]: o }
  return o
}

const flatA = makeFlat()
const flatB = { b: 'y', e: 5 }

const deepA = makeNested(10)
const deepB = makeNested(10)

function makeArray(n: number): Record<string, unknown> {
  const l: unknown[] = []
  for (let i = 0; i < n; i++) l.push({ id: i, v: i * 2 })
  return { items: l }
}

const arrA = makeArray(1000)
const arrB = makeArray(1000)

test('deepmerge — flat 4-key objects', async ({ bench }) => {
  await bench('@amigo-labs/deepmerge (napi)', () => {
    amigoMerge(flatA, flatB)
  }).run()
  if (wasm) {
    await bench('@amigo-labs/deepmerge (wasm)', () => {
      wasm.mergeJson(flatA, flatB)
    }).run()
  }
  await bench('deepmerge', () => {
    upstream(flatA, flatB)
  }).run()
})

test('deepmerge — deep (10 levels)', async ({ bench }) => {
  await bench('@amigo-labs/deepmerge (napi)', () => {
    amigoMerge(deepA, deepB)
  }).run()
  if (wasm) {
    await bench('@amigo-labs/deepmerge (wasm)', () => {
      wasm.mergeJson(deepA, deepB)
    }).run()
  }
  await bench('deepmerge', () => {
    upstream(deepA, deepB)
  }).run()
})

test('deepmerge — 1000 items arrays', async ({ bench }) => {
  await bench('@amigo-labs/deepmerge (napi)', () => {
    amigoMerge(arrA, arrB)
  }).run()
  if (wasm) {
    await bench('@amigo-labs/deepmerge (wasm)', () => {
      wasm.mergeJson(arrA, arrB)
    }).run()
  }
  await bench('deepmerge', () => {
    upstream(arrA, arrB)
  }).run()
})
