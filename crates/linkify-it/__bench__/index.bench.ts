import { test } from 'vitest'
import { LinkifyIt } from 'linkify-it'
import { matches } from '../index.js'
// WASM is build output, not committed: run `pnpm build:wasm` to include it.
let wasm: any = null
try {
  // @ts-expect-error — generated artifact path; not in source tree
  wasm = await import('../wasm/pkg/amigo_linkify_it_wasm.js')
} catch {
  console.warn('[bench] WASM artifact missing — run `pnpm build:wasm` to include WASM comparator')
}

const upstream = new LinkifyIt()
const SENTENCE =
  'Please read https://example.com/docs/page?id=42 first, then mail support@example.org or visit www.example.net. The rest of this paragraph is ordinary prose without any links in it at all. '
const CASES: Array<[string, string]> = [
  ['chat message (~190 B)', SENTENCE],
  ['email body (~5 KB)', SENTENCE.repeat(27)],
  ['document (~100 KB)', SENTENCE.repeat(540)],
  ['prose without links (~5 KB)', 'This is ordinary prose without any links in it at all. '.repeat(92)],
]

for (const [name, text] of CASES) {
  test(name, async ({ bench }) => {
    await bench('@amigo-labs/linkify-it (napi)', () => {
      matches(text)
    }).run()
    if (wasm) {
      await bench('@amigo-labs/linkify-it (wasm)', () => {
        wasm.matches(text)
      }).run()
    }
    await bench('linkify-it', () => {
      upstream.match(text)
    }).run()
  })
}
