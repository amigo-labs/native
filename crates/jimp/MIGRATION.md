# Migration — `jimp` → `@amigo-labs/jimp`

## Summary

The most used methods with the same pixels as `jimp`. What is missing or differs
is listed in [`__conformance__/divergences.md`](./__conformance__/divergences.md).

## From an earlier version of this package

- **`rotate(90)`** turns counter-clockwise like jimp. Negate the angle to keep
  the old direction.
- **`brightness(v)`** multiplies: 1 changes nothing. Before, 0 changed nothing.
- **`contrast(v)`** uses jimp's curve and throws outside of -1 to 1.
- **`greyscale()`** uses Rec. 709 luminance.
- **`bitmap()`** in the browser returns `{ width, height, data }` like in
  Node.js, not only the data.
