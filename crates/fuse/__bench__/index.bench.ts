import { test } from 'vitest'
import FuseJs from 'fuse.js'
import { Fuse } from '../index.js'

const WORDS = 'alpha river stone market engine garden silver window planet orange bridge castle winter summer coffee ticket'.split(' ')
const DOCS = Array.from({ length: 1000 }, (_, i) => ({
  title: `${WORDS[i % 16]} ${WORDS[(i * 7 + 3) % 16]} ${WORDS[(i * 5 + 1) % 16]} ${i}`,
  author: `${WORDS[(i * 3) % 16]} ${WORDS[(i * 11 + 5) % 16]}`,
}))
const KEYS = [{ name: 'title' }, { name: 'author' }]
const JSON_DOCS = DOCS.map((d) => JSON.stringify(d))
const ours = new Fuse(JSON_DOCS, { keys: KEYS })
const upstream = new FuseJs(DOCS, { keys: KEYS, includeScore: true })

test('index build (1000 docs)', async ({ bench }) => {
  // The JSON.stringify is part of our API's cost for object records.
  await bench('@amigo-labs/fuse (napi)', () => {
    new Fuse(DOCS.map((d) => JSON.stringify(d)), { keys: KEYS })
  }).run()
  await bench('fuse.js', () => {
    new FuseJs(DOCS, { keys: KEYS, includeScore: true })
  }).run()
})

// Single-term queries only: the matchers treat multi-word queries differently
// (ours returns no hits where fuse.js does), so timing those says nothing.
for (const [name, query] of [['exact word', 'garden'], ['typo', 'gardne']]) {
  test(`query, 1000 docs — ${name}`, async ({ bench }) => {
    await bench('@amigo-labs/fuse (napi)', () => {
      ours.search(query, 10)
    }).run()
    await bench('fuse.js', () => {
      upstream.search(query, { limit: 10 })
    }).run()
  })
}
