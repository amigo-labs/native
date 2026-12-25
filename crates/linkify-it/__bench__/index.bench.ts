import { test } from 'vitest'
import { LinkifyIt } from 'linkify-it'
import { matches } from '../index.js'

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
    await bench('linkify-it', () => {
      upstream.match(text)
    }).run()
  })
}
