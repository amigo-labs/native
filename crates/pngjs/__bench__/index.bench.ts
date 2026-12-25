import { test } from 'vitest'
import { PNG } from 'pngjs'
import { read, write } from '../index.js'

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
  const data = photo(width, height)
  const png = new PNG({ width, height })
  data.copy(png.data)
  const encoded = PNG.sync.write(png)
  const image = read(encoded)

  test(`decode ${name}`, async ({ bench }) => {
    await bench('@amigo-labs/pngjs (napi)', () => {
      read(encoded)
    }).run()
    await bench('pngjs', () => {
      PNG.sync.read(encoded)
    }).run()
  })
  test(`encode ${name}`, async ({ bench }) => {
    await bench('@amigo-labs/pngjs (napi)', () => {
      write(image)
    }).run()
    await bench('pngjs', () => {
      PNG.sync.write(png)
    }).run()
  })
}
