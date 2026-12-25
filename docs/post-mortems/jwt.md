# Post-Mortem: `@amigo-labs/jwt`

**Status:** archived 2026-12-25 at version 0.3.0. Use `npm install jsonwebtoken` instead.

## Expected gain

A package stays in the portfolio only if its native build is at least 1.5x as
fast as the fastest alternative, taken as the median over its benchmark
scenarios.

## Measured gain

Node.js 26.15.1 LTS, linux/x64, one run:

- Native median: **0.70x**
- WASM median: no WASM build (Node-only)

| Scenario | Comparison | Speed-up |
| :--- | :--- | ---: |
| jwt — sign HS256 | jwt vs jsonwebtoken | 5.92x |
| jwt — verify HS256 | jwt vs jsonwebtoken | 5.30x |
| jwt — sign RS256 | jwt vs jsonwebtoken | 0.35x |
| jwt — verify RS256 | jwt vs jsonwebtoken | 0.76x |
| jwt — sign ES256 | jwt vs jsonwebtoken | 0.54x |
| jwt — verify ES256 | jwt vs jsonwebtoken | 0.65x |

## Root cause

HS256 is 5-6x faster, but RS256 and ES256 lose to the OpenSSL code behind `node:crypto`, which has optimised assembly for both.

## Lesson

For asymmetric crypto, OpenSSL behind `node:crypto` is the baseline, not the JavaScript wrapper around it.
