# Post-Mortem: `@amigo-labs/argon2`

**Status:** archived 2026-12-25 at version 0.3.1. Use `npm install argon2` (same PHC hash strings, so stored hashes stay valid) instead.

## Expected gain

A package stays in the portfolio only if its native build is at least 1.5x as
fast as the fastest alternative, taken as the median over its benchmark
scenarios.

## Measured gain

Node.js 26.15.1 LTS, linux/x64, three runs, median:

- Native median: **1.44x**
- WASM median: no WASM build (Node-only)

| Scenario | Comparison | Speed-up |
| :--- | :--- | ---: |
| argon2 - hash (low-cost) | argon2 vs argon2 (npm, C-bindings) | 1.40x |
| argon2 - verify | argon2 vs argon2 (npm, C-bindings) | 1.47x |

## Root cause

Both sides spend their time in the same memory-hard loop, ours in Rust and upstream in the reference C code. The FFI overhead is irrelevant here, so there is nothing left to optimise.

## Lesson

A port that competes with a C implementation of the same algorithm ends near parity, as `bcrypt` did before.
