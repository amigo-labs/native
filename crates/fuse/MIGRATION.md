# Migration — `fuse.js` → `@amigo-labs/fuse`

## Summary

Same hits, order and scores as `fuse.js` 7 with its default options, but a
smaller API. The differences are listed in
[`__conformance__/divergences.md`](./__conformance__/divergences.md).

## From an earlier version of this package

- **Scores** follow fuse.js: 0 is a perfect match, and typos no longer hide a
  record. Check a custom `threshold`; the default stays 0.6.
- **Keys** may be nested (`author.name`) and may point at arrays.
- **`weight`** must be positive, otherwise the constructor throws.
