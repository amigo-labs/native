# @amigo-labs/encoding — archived

> 🗄️ **Archived 2026-12-25.** Source removed from the tree after the Node 26
> benchmark run.

Native median **1.03x** against `iconv-lite`, below the 1.5x the portfolio requires.
See the [post-mortem](../../docs/post-mortems/encoding.md) and the
[perf-review](../../docs/perf-review/encoding.md).

**Migration:** `npm install iconv-lite`, or the built-in `TextDecoder` for decoding.

**Source history:** last full tree at commit `e739a2b` (PR #300). The npm package
`@amigo-labs/encoding` remains at its last release; nothing new ships from this tree.
