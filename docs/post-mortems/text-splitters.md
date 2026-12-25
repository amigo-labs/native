# Post-Mortem: `@amigo-labs/text-splitters`

**Status:** archived 2026-12-25 at version 0.3.0. Use `npm install @langchain/textsplitters` instead.

## Expected gain

A package stays in the portfolio only if its native build is at least 1.5x as
fast as the fastest alternative, taken as the median over its benchmark
scenarios.

## Measured gain

Node.js 26.15.1 LTS, linux/x64, three runs, median:

- Native median: **1.17x**
- WASM median: 0.68x (shown for information, not part of the rule)

| Scenario | Comparison | Speed-up |
| :--- | :--- | ---: |
| short (~240 bytes) | text-splitters (napi) splitText vs @langchain/textsplitters | 3.05x |
| medium (~14 KB) | text-splitters (napi) splitText vs @langchain/textsplitters | 1.17x |
| long (~140 KB) | text-splitters (napi) splitText vs @langchain/textsplitters | 0.17x |
| short (~240 bytes) | text-splitters (wasm) splitText vs @langchain/textsplitters | 1.58x |
| medium (~14 KB) | text-splitters (wasm) splitText vs @langchain/textsplitters | 0.68x |
| long (~140 KB) | text-splitters (wasm) splitText vs @langchain/textsplitters | 0.11x |

## Root cause

Short texts are about 3x faster, but the lead is gone at 14 KB and at 140 KB ours needs about six times as long as upstream. Long documents are the main use of a text splitter.

## Lesson

Measure the input size people really use, not only the small one.
