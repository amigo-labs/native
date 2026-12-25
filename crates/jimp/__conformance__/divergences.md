# Divergences — jimp

> Differences from the `jimp` npm package. Each behavioural one has an `it.fails`
> test, so a fix shows up as a failing test here.

## JPEG encoding fails

- **Input:** `getBufferSync('image/jpeg')`
- **Upstream:** JPEG file
- **@amigo-labs/jimp:** throws `does not support the color type Rgba8`
- **Why:** **Bug**: the RGBA buffer is not converted to RGB before encoding, so JPEG output never works.
- **Workaround:** Encode as PNG.

## Quarter turns go the other way

- **Input:** `rotate(90)`
- **Upstream:** counter-clockwise
- **@amigo-labs/jimp:** clockwise
- **Why:** The core uses `rotate90` of the `image` crate.
- **Workaround:** Negate the angle.

## Greyscale weights

- **Input:** `greyscale()`
- **Upstream:** Rec. 709 luminance
- **@amigo-labs/jimp:** Rec. 601 (0.299 / 0.587 / 0.114)
- **Why:** Different formula in the core.

## `brightness` scale

- **Input:** `brightness(0.5)`
- **Upstream:** multiplies each channel by the value
- **@amigo-labs/jimp:** moves each channel towards white (or black below 0)
- **Why:** Different definition; the value range is -1 to 1.

## `contrast` scale

- **Input:** `contrast(0.3)`
- **Upstream:** slope `(1 + v) / (1 - v)` around 127
- **@amigo-labs/jimp:** slope `1 / (1 - v)`, or `1 + v` below 0, around 127.5
- **Why:** Different formula in the core.

## Resizing images with hard edges

- **Input:** `resize(w, h)`
- **Upstream:** bilinear
- **@amigo-labs/jimp:** triangle filter
- **Why:** Smooth images match within 2 of 255; sharp pixel patterns differ visibly.
