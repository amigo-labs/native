import { test } from 'vitest'
import upstream from 'jpeg-js'
import { decode, encode } from '../index.js'
// WASM is build output, not committed: run `pnpm build:wasm` to include it.
let wasm: any = null
try {
  // @ts-expect-error — generated artifact path; not in source tree
  wasm = await import('../wasm/pkg/amigo_jpeg_js_wasm.js')
} catch {
  console.warn('[bench] WASM artifact missing — run `pnpm build:wasm` to include WASM comparator')
}

// Photo-like RGBA: smooth gradients plus a little noise.
function photo(w: number, h: number): Buffer {
  const data = Buffer.alloc(w * h * 4)
  let seed = 7
  for (let y = 0, i = 0; y < h; y++)
    for (let x = 0; x < w; x++, i += 4) {
      seed = (seed * 1103515245 + 12345) & 0x7fffffff
      const noise = (seed >> 16) & 7
      data[i] = ((x * 255) / w + noise) & 0xff
      data[i + 1] = ((y * 255) / h + noise) & 0xff
      data[i + 2] = (((x + y) * 127) / (w + h) + noise) & 0xff
      data[i + 3] = 255
    }
  return data
}

for (const [name, width, height] of [['128×128', 128, 128], ['1024×768', 1024, 768]] as const) {
  const image = { width, height, data: photo(width, height) }
  const encoded = upstream.encode(image, 80).data

  test(`decode ${name}`, async ({ bench }) => {
    await bench('@amigo-labs/jpeg-js (napi)', () => {
      decode(encoded)
    }).run()
    if (wasm) {
      await bench('@amigo-labs/jpeg-js (wasm)', () => {
        wasm.decode(encoded)
      }).run()
    }
    await bench('jpeg-js', () => {
      upstream.decode(encoded)
    }).run()
  })
  test(`encode ${name}, quality 80`, async ({ bench }) => {
    await bench('@amigo-labs/jpeg-js (napi)', () => {
      encode(image, 80)
    }).run()
    if (wasm) {
      await bench('@amigo-labs/jpeg-js (wasm)', () => {
        wasm.encodeRgba(image.data, width, height, 80)
      }).run()
    }
    await bench('jpeg-js', () => {
      upstream.encode(image, 80)
    }).run()
  })
}
