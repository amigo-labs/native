# Divergences — fuse

> Differences from the `fuse.js` npm package. Each behavioural one has an `it.fails`
> test, so a fix shows up as a failing test here.

## Subsequence matching, not edit distance

- **Input:** `jeevez`, `silmarrillion`, `cdoe`
- **Upstream:** finds the title
- **@amigo-labs/fuse:** no match
- **Why:** The `nucleo` matcher needs every query character to occur in order. Missing letters are tolerated; wrong, extra or swapped ones are not.

## Word order

- **Input:** `symbol lost`
- **Upstream:** finds `The Lost Symbol`
- **@amigo-labs/fuse:** no match
- **Why:** Same reason.
- **Workaround:** Search the words separately.

## Scores are not comparable

- **Input:** `HTML5` against `HTML5`
- **Upstream:** 0
- **@amigo-labs/fuse:** about 0.45
- **Why:** Different scale, so a `threshold` tuned for fuse.js filters differently.
- **Workaround:** Tune `threshold` again.

## Nested keys

- **Input:** `author.name`
- **Upstream:** resolved
- **@amigo-labs/fuse:** never matches
- **Why:** The core only looks up top-level keys.
- **Workaround:** Flatten the records.
