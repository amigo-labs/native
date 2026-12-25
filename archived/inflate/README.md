# @amigo-labs/inflate — archived

> 🗄️ **Archived 2026-12-25.** Source removed from the tree after the Node 26
> benchmark run.

Native median **0.62x** against `node:zlib`, below the 1.5x the portfolio requires.
See the [post-mortem](../../docs/post-mortems/inflate.md) and the
[perf-review](../../docs/perf-review/inflate.md).

**Migration:** the built-in `node:zlib`; `pako` or `fflate` in the browser.

**Source history:** last full tree at commit `e739a2b` (PR #300). The npm package
`@amigo-labs/inflate` remains at its last release; nothing new ships from this tree.
