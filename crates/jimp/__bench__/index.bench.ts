import { test } from 'vitest'
import { Jimp as Upstream } from 'jimp'
import { Jimp } from '../index.js'
// WASM is build output, not committed: run `pnpm build:wasm` to include it.
let wasm: any = null
try {
  // @ts-expect-error — generated artifact path; not in source tree
  wasm = await import('../wasm/pkg/amigo_jimp_wasm.js')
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

const WIDTH = 1024
const HEIGHT = 768
const source = new Upstream({ width: WIDTH, height: HEIGHT })
photo(WIDTH, HEIGHT).copy(source.bitmap.data as Buffer)
const PNG_INPUT = await source.getBuffer('image/png')
const JPEG_INPUT = await source.getBuffer('image/jpeg')

// PNG output: our encoder rejects RGBA images for JPEG.
test('JPEG thumbnail (1024×768 → 256×192, PNG out)', async ({ bench }) => {
  await bench('@amigo-labs/jimp (napi)', () => {
    const img = Jimp.fromBuffer(JPEG_INPUT)
    img.resize(256, 192)
    img.getBufferSync('image/png')
  }).run()
  if (wasm) {
    await bench('@amigo-labs/jimp (wasm)', () => {
      const img = wasm.Jimp.fromBuffer(JPEG_INPUT)
      img.resize(256, 192)
      img.getBufferSync('image/png')
      img.free()
    }).run()
  }
  await bench('jimp', async () => {
    const img = await Upstream.fromBuffer(JPEG_INPUT)
    img.resize({ w: 256, h: 192 })
    await img.getBuffer('image/png')
  }).run()
})

test('PNG thumbnail (1024×768 → 256×192, PNG out)', async ({ bench }) => {
  await bench('@amigo-labs/jimp (napi)', () => {
    const img = Jimp.fromBuffer(PNG_INPUT)
    img.resize(256, 192)
    img.getBufferSync('image/png')
  }).run()
  if (wasm) {
    await bench('@amigo-labs/jimp (wasm)', () => {
      const img = wasm.Jimp.fromBuffer(PNG_INPUT)
      img.resize(256, 192)
      img.getBufferSync('image/png')
      img.free()
    }).run()
  }
  await bench('jimp', async () => {
    const img = await Upstream.fromBuffer(PNG_INPUT)
    img.resize({ w: 256, h: 192 })
    await img.getBuffer('image/png')
  }).run()
})

test('filters on a decoded 1024×768 image (greyscale + invert)', async ({ bench }) => {
  const ours = Jimp.fromBuffer(PNG_INPUT)
  const oursWasm = wasm?.Jimp.fromBuffer(PNG_INPUT)
  const theirs = await Upstream.fromBuffer(PNG_INPUT)
  await bench('@amigo-labs/jimp (napi)', () => {
    ours.greyscale()
    ours.invert()
  }).run()
  if (wasm) {
    await bench('@amigo-labs/jimp (wasm)', () => {
      oursWasm.greyscale()
      oursWasm.invert()
    }).run()
  }
  await bench('jimp', () => {
    theirs.greyscale()
    theirs.invert()
  }).run()
})
