# Post-Mortem: `@amigo-labs/linkify-it`

**Status:** archived 2026-12-25 at version 0.4.0. Use `npm install linkify-it` instead.

## Expected gain

A package stays in the portfolio only if its native build is at least 1.5x as
fast as the fastest alternative, taken as the median over its benchmark
scenarios.

## Measured gain

Node.js 26.15.1 LTS, linux/x64, three runs, median:

- Native median: **1.37x**
- WASM median: 0.94x (shown for information, not part of the rule)

| Scenario | Comparison | Speed-up |
| :--- | :--- | ---: |
| chat message (~190 B) | linkify-it (napi) vs linkify-it | 1.29x |
| email body (~5 KB) | linkify-it (napi) vs linkify-it | 1.25x |
| document (~100 KB) | linkify-it (napi) vs linkify-it | 1.39x |
| prose without links (~5 KB) | linkify-it (napi) vs linkify-it | 19.77x |
| chat message (~190 B) | linkify-it (wasm) vs linkify-it | 0.83x |
| email body (~5 KB) | linkify-it (wasm) vs linkify-it | 1.01x |
| document (~100 KB) | linkify-it (wasm) vs linkify-it | 1.07x |
| prose without links (~5 KB) | linkify-it (wasm) vs linkify-it | 0.60x |

## Known bug

`index` and `lastIndex` are UTF-8 byte offsets, so they are wrong for any text
with a non-ASCII character before the link.

## Root cause

Text without links is scanned about 20x faster. As soon as there are matches, copying them to JavaScript objects costs most of the gain. The lead shrank from about 3.3x on Node 22 to 1.3-1.4x on Node 26.

## Lesson

Results made of many small objects are expensive across the FFI boundary, and a lead over JavaScript can disappear with a new V8.
