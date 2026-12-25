# Post-Mortem: `@amigo-labs/typst`

**Status:** archived 2026-12-25 at version 0.4.0.

## Expected gain

Typst typesetting as an npm package, without a separate binary.

## Measured gain

None. A package stays in the portfolio only if its native build is at least
1.5x as fast as the fastest alternative. This one has no JavaScript competitor
to compare with, and it could not be built for the 2026-12 benchmark run.

## Root cause

`typst-library` 0.14 fails with a type-inference error (E0282) on the current
stable Rust. The crate had been excluded from the workspace and from CI since.

## Lesson

A package that wraps a whole application depends on that application's release
schedule. Check that a comparable package exists before shipping a port.
