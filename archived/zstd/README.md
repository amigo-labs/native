# @amigo-labs/zstd — archived

> 🗄️ **Archived 2026-12-25.** Source removed from the tree after the Node 26
> benchmark run.

Native median **0.95x** against `node:zlib` and `fzstd`, below the 1.5x the portfolio requires.
See the [post-mortem](../../docs/post-mortems/zstd.md) and the
[perf-review](../../docs/perf-review/zstd.md).

**Migration:** the built-in `node:zlib` (`zstdCompressSync`, `zstdDecompressSync`); `fzstd` in the browser.

**Source history:** last full tree at commit `e739a2b` (PR #300). The npm package
`@amigo-labs/zstd` remains at its last release; nothing new ships from this tree.
