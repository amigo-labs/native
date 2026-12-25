# @amigo-labs/argon2 — archived

> 🗄️ **Archived 2026-12-25.** Source removed from the tree after the Node 26
> benchmark run.

Native median **1.44x** against `argon2`, below the 1.5x the portfolio requires.
See the [post-mortem](../../docs/post-mortems/argon2.md) and the
[perf-review](../../docs/perf-review/argon2.md).

**Migration:** `npm install argon2` (same PHC hash strings, so stored hashes stay valid).

**Source history:** last full tree at commit `e739a2b` (PR #300). The npm package
`@amigo-labs/argon2` remains at its last release; nothing new ships from this tree.
