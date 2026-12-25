import { test } from 'vitest'
import upstream from 'pixelmatch'
import { pixelmatch } from '../index.js'
// WASM is build output, not committed: run `pnpm build:wasm` to include it.
let wasm: any = null
try {
  // @ts-expect-error — generated artifact path; not in source tree
  wasm = await import('../wasm/pkg/amigo_pixelmatch_wasm.js')
} catch {
  console.warn('[bench] WASM artifact missing — run `pnpm build:wasm` to include WASM comparator')
}

// Screenshot-like: flat areas with text-like noise, `changed` of the rows differ.
function screenshot(w: number, h: number, changed: number): [Buffer, Buffer] {
  const a = Buffer.alloc(w * h * 4, 255)
  let seed = 7
  for (let i = 0; i < w * h; i++) {
    seed = (seed * 1103515245 + 12345) & 0x7fffffff
    if ((i >> 5) % 3 === 0 && (seed >> 8) % 4 === 0) a.fill((seed >> 12) & 0x7f, i * 4, i * 4 + 3)
  }
  const b = Buffer.from(a)
  for (let y = 0; y < Math.floor(h * changed); y++)
    for (let x = 0; x < w; x += 2) b.fill((x * 5 + y) & 0xff, (y * w + x) * 4, (y * w + x) * 4 + 3)
  return [a, b]
}

for (const [name, w, h, changed] of [
  ['256×256, 5% changed', 256, 256, 0.05],
  ['1280×720, 5% changed', 1280, 720, 0.05],
  ['1280×720, identical', 1280, 720, 0],
] as const) {
  const [a, b] = screenshot(w, h, changed)
  test(name, async ({ bench }) => {
    await bench('@amigo-labs/pixelmatch (napi)', () => {
      pixelmatch(a, b, w, h)
    }).run()
    if (wasm) {
      await bench('@amigo-labs/pixelmatch (wasm)', () => {
        wasm.pixelmatch(a, b, w, h)
      }).run()
    }
    await bench('pixelmatch', () => {
      upstream(a, b, Buffer.alloc(w * h * 4), w, h)
    }).run()
  })
}
