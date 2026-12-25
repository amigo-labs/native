# Divergences — fuse

> Differences from the `fuse.js` npm package. With its default options, hits,
> order and scores are the same; `upstream.spec.ts` checks this with fixed and
> random data.

## Empty query

- **Input:** `search('')`
- **Upstream:** every record, without a score
- **@amigo-labs/fuse:** no result
- **Why:** each of our results has a score, and an empty query matches nothing.

## Order of equal scores

- **Input:** records whose scores are mathematically equal
- **Upstream:** the last digit of the score can decide the order
- **@amigo-labs/fuse:** the same, but the last digit can differ
- **Why:** `Math.pow` and Rust's `powf` round differently.

## API shape

- **Input:** the constructor and the results
- **Upstream:** takes objects, returns `{ item, refIndex }`
- **@amigo-labs/fuse:** takes one JSON string per record, returns
  `{ refIndex, score }`
- **Why:** strings are cheaper to pass to native code than objects.
- **Workaround:** `records[result.refIndex]`.

## Unsupported options

- **Input:** `includeMatches`, `ignoreLocation`, `distance`, `location`,
  `useExtendedSearch`, `useTokenSearch`, logical queries, `getFn`
- **Upstream:** supported
- **@amigo-labs/fuse:** not available; the fuse.js defaults apply
- **Why:** not implemented.
