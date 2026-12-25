import * as zlib from 'node:zlib'
import { test } from 'vitest'
import { decompress as fzstdDecompress } from 'fzstd'
import { compress, decompress } from '../index.js'
// WASM is build output, not committed: run `pnpm build:wasm` to include it.
let wasm: any = null
try {
  // @ts-expect-error — generated artifact path; not in source tree
  wasm = await import('../wasm/pkg/amigo_zstd_wasm.js')
} catch {
  console.warn('[bench] WASM artifact missing — run `pnpm build:wasm` to include WASM comparator')
}

// node:zlib ships zstd since Node 22.15 and is the alternative every user
// already has. @types/node may lag behind, hence the cast.
const node = zlib as unknown as {
  zstdCompressSync(input: Buffer): Buffer
  zstdDecompressSync(input: Buffer): Buffer
}

function payload(size: number): Buffer {
  const rows: string[] = []
  let length = 0
  let seed = 1
  for (let i = 0; length < size; i++) {
    seed = (seed * 1103515245 + 12345) & 0x7fffffff
    const row = `{"id":${i},"user":"user-${seed % 5000}","value":${seed},"status":"${seed % 3 ? 'ok' : 'error'}"}\n`
    rows.push(row)
    length += row.length
  }
  return Buffer.from(rows.join('').slice(0, size))
}

for (const [name, size] of [['1 KB', 1024], ['100 KB', 100 * 1024], ['1 MB', 1024 * 1024]] as const) {
  const input = payload(size)
  const packed = node.zstdCompressSync(input)
  test(`compress ${name}`, async ({ bench }) => {
    await bench('@amigo-labs/zstd (napi)', () => {
      compress(input)
    }).run()
    await bench('node:zlib (zstd)', () => {
      node.zstdCompressSync(input)
    }).run()
  })
  test(`decompress ${name}`, async ({ bench }) => {
    await bench('@amigo-labs/zstd (napi)', () => {
      decompress(packed)
    }).run()
    if (wasm) {
      await bench('@amigo-labs/zstd (wasm)', () => {
        wasm.decompress(packed)
      }).run()
    }
    await bench('node:zlib (zstd)', () => {
      node.zstdDecompressSync(packed)
    }).run()
    await bench('fzstd', () => {
      fzstdDecompress(packed)
    }).run()
  })
}
