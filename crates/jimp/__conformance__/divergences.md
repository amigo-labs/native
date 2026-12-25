# Divergences — jimp

> Differences from the `jimp` npm package.

## Resizing images with hard edges

- **Input:** `resize(w, h)`
- **Upstream:** bilinear
- **@amigo-labs/jimp:** triangle filter
- **Why:** Smooth images match within 2 of 255; sharp pixel patterns differ visibly.

## Not supported

- **Input:** rotation by other angles, blur, `print`, BMP / GIF / TIFF
- **Upstream:** supported
- **@amigo-labs/jimp:** throws, or the method does not exist
- **Why:** outside of the scope of this package.
