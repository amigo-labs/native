# Post-Mortem: `@amigo-labs/tldts`

**Status:** archived 2026-12-25 at version 0.4.0. Use `npm install tldts` instead.

## Expected gain

A package stays in the portfolio only if its native build is at least 1.5x as
fast as the fastest alternative, taken as the median over its benchmark
scenarios.

## Measured gain

Node.js 26.15.1 LTS, linux/x64, one run:

- Native median: **0.97x**
- WASM median: 0.62x (shown for information, not part of the rule)

| Scenario | Comparison | Speed-up |
| :--- | :--- | ---: |
| parse — single URL | tldts (napi) vs tldts | 0.39x |
| getDomain — single URL | tldts (napi) vs tldts | 1.35x |
| batch — 1000 URLs | tldts (napi) parseMany vs tldts parse loop | 0.97x |
| parse — single URL | tldts (wasm) vs tldts | 0.33x |
| getDomain — single URL | tldts (wasm) vs tldts | 0.62x |
| batch — 1000 URLs | tldts (wasm) parseMany vs tldts parse loop | 0.70x |

## Known security problem

For a URL with an `@` after the host, such as `https://example.com/a@b.com`,
the published version reports `b.com` instead of `example.com`. Do not use it
for allow-lists; pass `new URL(input).hostname` until you have migrated.

## Root cause

Parsing one URL takes less time than crossing the FFI boundary, and the batch API only reaches parity.

## Lesson

Sub-microsecond work per call cannot win through NAPI.
