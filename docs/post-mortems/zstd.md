# Post-Mortem: `@amigo-labs/zstd`

**Status:** archived 2026-12-25 at version 0.4.0. Use the built-in `node:zlib` (`zstdCompressSync`, `zstdDecompressSync`); `fzstd` in the browser instead.

## Expected gain

A package stays in the portfolio only if its native build is at least 1.5x as
fast as the fastest alternative, taken as the median over its benchmark
scenarios.

## Measured gain

Node.js 26.15.1 LTS, linux/x64, one run:

- Native median: **0.95x**
- WASM median: 0.33x (shown for information, not part of the rule)

| Scenario | Comparison | Speed-up |
| :--- | :--- | ---: |
| compress 1 KB | zstd (napi) vs node:zlib (zstd) | 0.95x |
| decompress 1 KB | zstd (napi) vs fzstd | 0.94x |
| compress 100 KB | zstd (napi) vs node:zlib (zstd) | 1.07x |
| decompress 100 KB | zstd (napi) vs node:zlib (zstd) | 0.93x |
| compress 1 MB | zstd (napi) vs node:zlib (zstd) | 1.05x |
| decompress 1 MB | zstd (napi) vs node:zlib (zstd) | 0.93x |
| decompress 1 KB | zstd (wasm) vs fzstd | 1.71x |
| decompress 100 KB | zstd (wasm) vs node:zlib (zstd) | 0.33x |
| decompress 1 MB | zstd (wasm) vs node:zlib (zstd) | 0.32x |

## Root cause

Node ships the same C library that this package wrapped, so both sides run the same code.

## Lesson

When Node adopts a library, a separate native binding for it loses its reason to exist.
