# Post-Mortem: `@amigo-labs/inflate`

**Status:** archived 2026-12-25 at version 0.3.0. Use the built-in `node:zlib`; `pako` or `fflate` in the browser instead.

## Expected gain

A package stays in the portfolio only if its native build is at least 1.5x as
fast as the fastest alternative, taken as the median over its benchmark
scenarios.

## Measured gain

Node.js 26.15.1 LTS, linux/x64, one run:

- Native median: **0.62x**
- WASM median: 0.70x (shown for information, not part of the rule)

| Scenario | Comparison | Speed-up |
| :--- | :--- | ---: |
| inflate — deflate 1KB text | inflate (napi) vs node:zlib | 0.62x |
| inflate — deflate 100KB text | inflate (napi) vs node:zlib | 2.00x |
| inflate — deflate 100KB random | inflate (napi) vs node:zlib | 1.87x |
| inflate — deflate 10MB text | inflate (napi) vs node:zlib | 2.12x |
| inflate — inflate 1KB | inflate (napi) vs node:zlib | 0.56x |
| inflate — inflate 100KB | inflate (napi) vs node:zlib | 0.61x |
| inflate — inflate 10MB | inflate (napi) vs node:zlib | 0.50x |
| inflate — deflate 1KB text | inflate (wasm) vs node:zlib | 0.60x |
| inflate — deflate 100KB text | inflate (wasm) vs node:zlib | 0.90x |
| inflate — deflate 100KB random | inflate (wasm) vs node:zlib | 0.90x |
| inflate — deflate 10MB text | inflate (wasm) vs node:zlib | 0.70x |
| inflate — inflate 1KB | inflate (wasm) vs node:zlib | 0.61x |
| inflate — inflate 100KB | inflate (wasm) vs node:zlib | 0.91x |
| inflate — inflate 10MB | inflate (wasm) vs node:zlib | 0.65x |

## Root cause

The competitor is Node's built-in zlib, which is native code itself. Deflate wins on larger inputs, but inflate takes about twice as long as upstream at every size.

## Lesson

Do not compete with a native module that ships with Node.
