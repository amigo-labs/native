# Post-Mortem: `@amigo-labs/encoding`

**Status:** archived 2026-12-25 at version 0.4.0. Use `npm install iconv-lite`, or the built-in `TextDecoder` for decoding instead.

## Expected gain

A package stays in the portfolio only if its native build is at least 1.5x as
fast as the fastest alternative, taken as the median over its benchmark
scenarios.

## Measured gain

Node.js 26.15.1 LTS, linux/x64, one run:

- Native median: **1.03x**
- WASM median: 0.61x (shown for information, not part of the rule)

| Scenario | Comparison | Speed-up |
| :--- | :--- | ---: |
| encoding — encode utf-8 (small/medium/large) | encoding (napi) small vs Buffer.from small | 0.87x |
| encoding — encode utf-8 (small/medium/large) | encoding (napi) 100KB vs Buffer.from 100KB | 1.00x |
| encoding — encode utf-8 (small/medium/large) | encoding (napi) 10MB vs iconv-lite 10MB | 1.06x |
| encoding — decode utf-16le 100KB | encoding (napi) vs iconv-lite | 0.99x |
| encoding — decode shift_jis 100KB | encoding (napi) vs iconv-lite | 1.20x |
| encoding — decode latin1 10MB | encoding (napi) vs iconv-lite | 18.38x |
| encoding — encode utf-8 (small/medium/large) | encoding (wasm) small vs Buffer.from small | 0.04x |
| encoding — encode utf-8 (small/medium/large) | encoding (wasm) 100KB vs Buffer.from 100KB | 0.69x |
| encoding — encode utf-8 (small/medium/large) | encoding (wasm) 10MB vs iconv-lite 10MB | 0.53x |
| encoding — decode utf-16le 100KB | encoding (wasm) vs iconv-lite | 0.11x |
| encoding — decode shift_jis 100KB | encoding (wasm) vs iconv-lite | 1.35x |
| encoding — decode latin1 10MB | encoding (wasm) vs iconv-lite | 0.97x |

## Root cause

UTF-8 and UTF-16 already run in native code inside V8 and Node. Only decoding large latin1 buffers is much faster; that one case does not carry the package.

## Lesson

Check first whether the runtime already does the common case natively.
