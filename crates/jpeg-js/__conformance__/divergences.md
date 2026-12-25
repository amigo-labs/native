# Divergences — jpeg-js

> Differences from the `jpeg-js` npm package. Each behavioural one has an `it.fails`
> test, so a fix shows up as a failing test here.

## Default quality

- **Input:** `encode(image)`
- **Upstream:** quality 50
- **@amigo-labs/jpeg-js:** quality 75
- **Why:** The core has its own default.
- **Workaround:** Pass the quality explicitly.

## Pixel values

- **Input:** any JPEG
- **Upstream:** —
- **@amigo-labs/jpeg-js:** up to 4 of 255 different
- **Why:** Decoders may round differently; `upstream.spec.ts` checks the bound.
