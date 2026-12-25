# Divergences — pngjs

> Differences from the `pngjs` npm package. Each behavioural one has an `it.fails`
> test, so a fix shows up as a failing test here.

## `colorType` is always `rgba`

- **Input:** an RGB file
- **Upstream:** `2`
- **@amigo-labs/pngjs:** `'rgba'`
- **Why:** Ours describes the returned pixels, upstream the file.
