---
name: audit-crates
description: Audit and fix crate/package consistency in the amigo-native monorepo. Use whenever new crates are added, branches are merged that introduced new crates, or you need to verify every crate follows the reference conventions established by csv/sanitize-html/slugify. Checks __conformance__ test infrastructure (parity.spec.ts/upstream.spec.ts + fuzz.spec.ts), package.json scripts (test:conformance, test:all) and dev-deps (fast-check), README presence, npm/ platform-stub directories (6 NAPI targets), docs/packages.json registration with all metadata fields, and marquee PACKAGES count. Flags the legacy __parity__/test:parity convention as outdated. Reports the gaps and, on request, applies the fix plan. Run this before publishing, before opening PRs that add crates, after merging feature branches, or when CI fails on test:conformance or missing platform binaries.
---

# audit-crates

Verify every `crates/*` entry in the amigo-native monorepo conforms to the reference conventions established by **csv**, **sanitize-html**, and **slugify** — then offer to fix the gaps.

## When to use

- After adding a new crate under `crates/`
- After merging a branch that introduced new crates (conventions diverge easily in parallel work)
- Before publishing or opening a PR that touches package layout
- When CI complains about `test:conformance` or missing platform stubs
- When the website (amigo-labs.dev/native) shows wrong package count or missing entries

## Workflow

1. Run the audit. It exits non-zero when there are gaps; without gaps, say so and stop.

   ```bash
   node .agents/skills/audit-crates/scripts/audit.mjs
   ```

2. With gaps, get the fix plan:

   ```bash
   node .agents/skills/audit-crates/scripts/audit.mjs --plan
   ```

   It has four sections: automatable commands (renames, script rewrites, `napi create-npm-dirs`, `pnpm add -D fast-check`, marquee updates), README templates, `docs/packages.json` entries with TODO placeholders, and a `fuzz.spec.ts` skeleton.

3. If the request was only to check, report the gaps and offer the fixes. If it was to fix them, apply the whole plan. Two parts need more than the template:
   - **Speedups**: take the number from `docs/data.json`. If it is not measured, write `"TBD"`, never an invented number.
   - **Fuzz tests**: read the crate's `src/lib.rs` and `__test__/` first, so that the properties fit the API.

4. Run the audit again and report what is left. Commit one logical group at a time (mechanical fixes, READMEs, registry entries) with Conventional Commits.

## What it checks

For each crate (excluding `_template`):

| Check | Why it matters |
|---|---|
| `__conformance__/` with `parity.spec.ts` **or** `upstream.spec.ts` | Drop-in parity coverage vs. the npm original (either pattern counts) |
| `__conformance__/fuzz.spec.ts` | Property-based tests that catch semantic drift |
| `package.json` scripts: `test`, `test:conformance`, `test:all`, `bench` | Reference-convention test entrypoints |
| `fast-check` in devDependencies | Only needed when `fuzz.spec.ts` exists |
| `README.md` | Every published package needs one |
| `npm/` with 6 platform subdirs (`darwin-arm64`, `darwin-x64`, `linux-arm64-gnu`, `linux-x64-gnu`, `linux-x64-musl`, `win32-x64-msvc`) | NAPI-RS platform-stub packages — without them, `npm install` fails on that platform |
| `__bench__/index.bench.ts` | Vitest benchmark suite consumed by `bench:report` |
| Registered in `docs/packages.json` with all metadata fields | Appears on the website (amigo-labs.dev/native) |
| **WASM dual-target scaffolding** (`wasm/Cargo.toml`, `wasm/src/lib.rs`, `wasm/tests/web.rs`, `build:wasm` script, `browser` export, the five underscored `wasm/pkg/*` entries in `files`, an "Install for the browser" README section, a declared `amigo.targets`) | Browser bundlers (Vite, webpack, Angular CLI) resolve the `browser` conditional export; the `files` entries make sure the tarball actually ships the WASM artifact. Required for every crate **not** in `NODE_ONLY_CRATES`. |

### Node.js server-only group

An explicit allow-list, currently one crate, intentionally stays Node-only and
**must NOT** have a `wasm/` directory:

| Crate | Reason |
|---|---|
| `jose` | Server-only crypto — private signing keys must not ship to the browser |

The list is the single source of truth — duplicated as a constant in
`audit.mjs` (`NODE_ONLY_CRATES`), `scripts/sync-registry.mjs`,
`scripts/build-all-wasm.mjs`, `scripts/scaffold-wasm-bench.mjs`,
`.github/workflows/ci.yml`, and `.github/workflows/release.yml`. To add
or remove a crate from the group, edit all six spots together. See
`docs/specs/expansion-2026.md § Node.js server-only tier` for the policy.

Globally:

- `docs/packages.json` marquee `PACKAGES` value equals the crate count (`docs/data.json` is auto-generated benchmark output; `packages.json` holds the hand-edited brand/marquee/registry)
- `docs/packages.json` marquee `TARGETS` reflects the dual-target / Node-only split
- Every crate is registered in `release-please-config.json` **and** `.release-please-manifest.json` (both hand-maintained; a missing entry means no release PRs / npm publishes)
- Legacy `__parity__/` dirs or `test:parity` scripts are flagged as **must modernize**

## Invocation flags

| Flag | Purpose |
|---|---|
| _(none)_ | Markdown report (default — what you show the user first) |
| `--plan` | Executable fix plan — bash commands + templates |
| `--json` | Machine-readable output for scripting or CI gates |

All modes exit non-zero on gaps.

## Why the conventions matter

- Each crate owns its conformance suite, so parity with the npm original is checked per crate (`pnpm --filter <crate> run test:conformance`) and CI can gate on it selectively.
- The `npm/` stubs are published as `optionalDependencies`. Without them `npm install` leaves that platform without a binary.
- A package missing from `docs/packages.json` is invisible on the website even if it is on npm.

## Extending the audit

If you add a new convention (e.g. a required `CHANGELOG.md`, a new lint step), add the check to `scripts/audit.mjs` in the `auditCrate` function, then extend the `--plan` output with the corresponding fix template. Keep checks cheap (no network, no subprocess) so the audit stays fast and CI-friendly.
