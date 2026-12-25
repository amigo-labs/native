# @amigo-labs/fuse

> Rust-powered fuzzy search index with the matching and scoring of fuse.js. Smaller API than [`fuse.js`](https://www.npmjs.com/package/fuse.js), same results with its default options.

## Install

```bash
npm install @amigo-labs/fuse
```

## Usage

```ts
import { Fuse } from '@amigo-labs/fuse'

const records = [
  JSON.stringify({ title: 'The Hitchhiker’s Guide', author: 'Adams' }),
  JSON.stringify({ title: 'Brave New World',          author: 'Huxley' }),
]
const fuse = new Fuse(records, {
  keys: [{ name: 'title', weight: 2.0 }, { name: 'author' }],
  threshold: 0.4,
})

fuse.search('hitchhiker')
// [{ refIndex: 0, score: … }]
```

Records are passed as JSON strings to skip the cost of `Vec<serde_json::Value>` marshalling across the FFI; the index keeps record fields in pre-extracted form.

## Install for the browser

The same `import` works in Angular, React, Vite, esbuild, and webpack ≥ 5 — the bundler picks the WASM build via the `browser` conditional export:

```ts
import { Fuse } from '@amigo-labs/fuse'
```

## Parity

Same hits, order and scores as `fuse.js` 7 with its default options. The API is smaller, see [`__conformance__/divergences.md`](./__conformance__/divergences.md).

## License

MIT
