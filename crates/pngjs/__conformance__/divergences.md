# Divergences — pngjs

> Differences from the `pngjs` npm package. Each behavioural one has an `it.fails`
> test, so a fix shows up as a failing test here.

## 16-bit images are rejected

- **Input:** any PNG with bit depth 16
- **Upstream:** decoded, scaled to 8 bit
- **@amigo-labs/pngjs:** throws `unsupported color/depth combo`
- **Why:** The core only handles 8-bit samples.

## Indexed images are rejected

- **Input:** any palette PNG (common in web graphics)
- **Upstream:** decoded
- **@amigo-labs/pngjs:** throws `unsupported color/depth combo`
- **Why:** The core does not ask the `png` crate to expand palettes, nor greyscale below 8 bit.

## `deflateLevel` is ignored

- **Input:** `encodeRgba(…, { deflateLevel: 0 })`
- **Upstream:** uncompressed output
- **@amigo-labs/pngjs:** same output as every other level
- **Why:** The option is accepted by the binding but not passed on.

## `colorType` is always `rgba`

- **Input:** an RGB file
- **Upstream:** `2`
- **@amigo-labs/pngjs:** `'rgba'`
- **Why:** Ours describes the returned pixels, upstream the file.
