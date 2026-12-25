# Post-Mortem: `@amigo-labs/pixelmatch`

**Status:** archived 2026-12-25 at version 0.4.0. Use `npm install pixelmatch` instead.

## Expected gain

A package stays in the portfolio only if its native build is at least 1.5x as
fast as the fastest alternative, taken as the median over its benchmark
scenarios.

## Measured gain

Node.js 26.15.1 LTS, linux/x64, one run:

- Native median: **1.20x**
- WASM median: 0.07x (shown for information, not part of the rule)

| Scenario | Comparison | Speed-up |
| :--- | :--- | ---: |
| 256×256, 5% changed | pixelmatch (napi) vs pixelmatch | 1.11x |
| 1280×720, 5% changed | pixelmatch (napi) vs pixelmatch | 1.20x |
| 1280×720, identical | pixelmatch (napi) vs pixelmatch | 1.39x |
| 256×256, 5% changed | pixelmatch (wasm) vs pixelmatch | 0.09x |
| 1280×720, 5% changed | pixelmatch (wasm) vs pixelmatch | 0.07x |
| 1280×720, identical | pixelmatch (wasm) vs pixelmatch | 0.03x |

## Root cause

The inner loop is plain arithmetic over typed arrays, which V8 compiles well. Upstream 8 also changed its colour metric, so ours was no longer bit-identical.

## Lesson

Numeric loops over typed arrays leave little room for a native port.
