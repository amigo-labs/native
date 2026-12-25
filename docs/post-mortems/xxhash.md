# Post-Mortem: `@amigo-labs/xxhash`

**Status:** archived 2026-12-25 at version 0.5.0. Use `npm install xxhash-wasm` instead.

## Expected gain

A package stays in the portfolio only if its native build is at least 1.5x as
fast as the fastest alternative, taken as the median over its benchmark
scenarios.

## Measured gain

Node.js 26.15.1 LTS, linux/x64, three runs, median:

- Native median: **1.25x**
- WASM median: 0.88x (shown for information, not part of the rule)

| Scenario | Comparison | Speed-up |
| :--- | :--- | ---: |
| xxh32 - 64 bytes | xxhash (napi) vs xxhash-wasm | 0.44x |
| xxh32 - 1 MB | xxhash (napi) vs xxhash-wasm | 1.25x |
| xxh64 - 1 MB | xxhash (napi) vs xxhash-wasm | 1.50x |
| xxh3_64 - 1 MB | xxhash (napi) (xxh3) vs xxhash-wasm (h64) | 2.66x |
| xxh32 batch - 1000 × 64 bytes | xxhash (napi) (many, Buffer in/out) vs xxhash-wasm (loop) | 2.50x |
| xxh32 batch - 1000 × 64 bytes | xxhash (napi) (loop) vs xxhash-wasm (loop) | 0.22x |
| xxh32 batch - 1000 × 64 bytes | xxhash (napi) (streaming) vs xxhash-wasm (loop) | 0.13x |
| xxh3_64 batch - 1000 × 64 bytes | xxhash (napi) (many, Buffer in/out) vs xxhash-wasm (loop) | 3.97x |
| xxh3_64 batch - 1000 × 64 bytes | xxhash (napi) (streaming) vs xxhash-wasm (loop) | 0.13x |
| xxh32 - 64 bytes | xxhash (wasm) vs xxhash-wasm | 0.61x |
| xxh32 - 1 MB | xxhash (wasm) vs xxhash-wasm | 1.00x |
| xxh64 - 1 MB | xxhash (wasm) vs xxhash-wasm | 0.98x |
| xxh3_64 - 1 MB | xxhash (wasm) (xxh3) vs xxhash-wasm (h64) | 0.77x |
| xxh32 batch - 1000 × 64 bytes | xxhash (wasm) (many, Buffer in/out) vs xxhash-wasm (loop) | 2.40x |
| xxh32 batch - 1000 × 64 bytes | xxhash (wasm) (streaming) vs xxhash-wasm (loop) | 0.41x |
| xxh3_64 batch - 1000 × 64 bytes | xxhash (wasm) (many, Buffer in/out) vs xxhash-wasm (loop) | 1.99x |
| xxh3_64 batch - 1000 × 64 bytes | xxhash (wasm) (streaming) vs xxhash-wasm (loop) | 0.40x |

## Root cause

Hashing one short key costs less than the FFI call. Only the batch API over one large buffer is clearly faster.

## Lesson

If only a special batch API wins, a drop-in replacement does not.
