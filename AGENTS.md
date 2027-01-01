# AGENTS.md

Guidance for every coding agent working in this repository (Claude Code reads
it through `CLAUDE.md`, which only imports this file).

## Agent skills

The repository's skills (`audit-crates`, `rust-check`) live in
`.agents/skills/` — read by Codex, Gemini CLI, Copilot, Cursor and other
agents — and are mirrored to `.claude/skills/` for Claude Code. Edit them in
`.agents/skills/` only, then run `node .agents/sync.mjs --mirror`;
`node .agents/sync.mjs --check` fails when a mirror is stale. The sync script
comes from [amigo-labs/skills](https://github.com/amigo-labs/skills), which
also holds the shared skills (spec workflow, qa) should this repository adopt
them (`.agents/skills.json`).

## Language

All repository content — documentation, code comments, commit messages, PR
descriptions, and perf-review / post-mortem documents — must be written in
**English**. This applies to every file under `docs/`, every crate
`README.md`, `BACKLOG.md`, `CONTRIBUTING.md`, and all source-code comments.

Non-English strings are only allowed when they are deliberate test fixtures
for Unicode handling (e.g. `"Schöne Grüße"` in a slugify test, `"café"` in
an encoding test). Those are data, not prose, and should stay as-is.

When adding new documentation or translating existing content, keep the
tone and formatting consistent with the surrounding English text.

## Commands and toolchain

Rust 1.99.0 is pinned in `rust-toolchain.toml` and again in the CI workflows
(`dtolnay/rust-toolchain@1.99.0`): bump both together. Edition 2024, pnpm,
Node ≥ 22.12 (CI uses 24).

```bash
pnpm install
pnpm --filter @amigo-labs/<name> build          # napi binding of one package; `pnpm build` = all
pnpm --filter @amigo-labs/<name> test           # also: test:conformance, test:wasm, build:wasm
cargo test --workspace
pnpm lint                                       # oxlint, cargo fmt --check, clippy, clippy for wasm32
node scripts/sync-registry.mjs --check          # docs/packages.json; without --check it writes
node scripts/render-site.mjs --check            # benchmark data for amigo-labs.dev; without --check it writes
node .agents/sync.mjs --check
./scripts/new-package.sh <name>                 # scaffold from crates/_template
```

- `Cargo.lock` is gitignored, so every CI run resolves fresh versions; a
  break without a code change is usually a new dependency release. CI runs
  `cargo audit --deny warnings`.
- Lints are silenced with `#[expect(…, reason = "…")]`, not `#[allow(…)]`.
- `BROKEN_CRATES` in `.github/workflows/ci.yml` (now empty) mirrors
  `[workspace] exclude` in the root `Cargo.toml`. Remove a crate from both in
  the same commit.
- `[full-build]` / `[full-bench]` in the commit message make CI build /
  benchmark every crate. CI pushes benchmark updates to `main` itself
  (`docs: update benchmarks [skip ci]`).
- **A change only in `crates/_<name>-core/` is not tested per crate and not
  released.** CI's change detection skips underscore-prefixed folders, and
  release-please assigns commits to packages by path (`crates/<name>`). Use
  `[full-build]` and touch the public crate in the same commit.
- The release profile sets `panic = "abort"`: a panic ends the Node process
  and `catch_unwind` does nothing. Return errors for bad input. The same goes
  for what no `Result` catches: recursion over nested input and an allocation
  sized by a number from the caller or a file header. `pdf-parse` is built
  with the `release-unwind` profile, because `pdf-extract` panics on PDFs it
  does not understand.
- `napi build` rewrites the committed `index.js` / `index.d.ts`. After a build
  for testing only, `git checkout` them.
- The website is [amigo-labs.dev/native](https://amigo-labs.dev/native/), built in
  `amigo-labs/website` from `docs/site/` and `docs/packages.json`. Every text
  there is in English and German. `docs/site/benchmarks/` and
  `docs/site/pages/benchmarks*.md` are generated.
- Releases: release-please opens the PR and tags `<crate>@<version>`;
  `release.yml` builds and publishes to npm. A new crate needs an entry in
  `release-please-config.json` and `.release-please-manifest.json`.

## Dual-target convention (Node + Browser)

Every public crate ships both an napi binding (Node) and a wasm-bindgen
binding (Angular / React / Vite / esbuild / webpack ≥ 5) inside a single
`@amigo-labs/<name>` npm package, with the right artifact picked via
conditional `exports`. One crate intentionally stays Node-only — see
"Node.js server-only tier" below.

### Crate layout

```
crates/_<name>-core/        # pure-Rust algorithm. publish = false.
                            # No napi / wasm-bindgen attributes; just the logic.
crates/<name>/              # the napi binding + npm package
  Cargo.toml                # depends on `amigo-<name>-core` via path
  src/lib.rs                # #[napi] wrappers
  npm/<6 platforms>/        # napi platform-stub packages
  wasm/Cargo.toml           # depends on `amigo-<name>-core` via path
  wasm/src/lib.rs           # #[wasm_bindgen] wrappers
  wasm/tests/web.rs         # wasm-bindgen-test parity tests
  package.json              # conditional `exports` + `browser` + files list
```

The pure-Rust core is the **single source of truth** for the algorithm.
The napi crate translates `Buffer` / `BigInt` / option structs to/from
the core types; the wasm crate does the same with `Uint8Array` /
JS BigInt / serde-wasm-bindgen. `serde_wasm_bindgen::to_value` turns a Rust
map into a JS `Map`; where the napi side returns a plain object, serialize
with `Serializer::new().serialize_maps_as_objects(true)`.

Exceptions: `bm25` and `minisearch` share `_search-core`; `jose`
has no core crate; `csv` has a hand-written
`index.js` on top of the generated `native.cjs` / `native.d.ts`.
`crates/_template` (scaffold) and `crates/_ffi-bench` are not packages.

### Cargo.toml conventions for the wasm sub-crate

```toml
[lib]
crate-type = ["cdylib", "rlib"]   # rlib needed for wasm-bindgen-test
                                  # to link against the crate's symbols

[dependencies]
amigo-<name>-core = { path = "../../_<name>-core" }
wasm-bindgen = { workspace = true }
serde-wasm-bindgen = { workspace = true }
serde = { version = "1", features = ["derive"] }   # for option-struct deserialization

[dev-dependencies]
wasm-bindgen-test = { workspace = true }

[package.metadata.wasm-pack.profile.release]
# wasm-pack tries to download a prebuilt binaryen at build time;
# we disable it and run wasm-opt -Oz in CI as a separate step.
wasm-opt = false
```

### package.json conventions

```jsonc
{
  "main": "./index.js",                              // existing napi loader
  "types": "./index.d.ts",
  "browser": "./wasm/pkg/amigo_<name>_wasm.js",
  "exports": {
    ".": {
      "browser": {                                   // Vite, esbuild, webpack ≥ 5
        "types": "./wasm/pkg/amigo_<name>_wasm.d.ts",
        "default": "./wasm/pkg/amigo_<name>_wasm.js"
      },
      "default": {
        "types": "./index.d.ts",
        "default": "./index.js"
      }
    }
  },
  "files": [
    "index.js", "index.d.ts", "README.md",
    "wasm/pkg/amigo_<name>_wasm.js",
    "wasm/pkg/amigo_<name>_wasm_bg.js",
    "wasm/pkg/amigo_<name>_wasm_bg.wasm",
    "wasm/pkg/amigo_<name>_wasm.d.ts",
    "wasm/pkg/amigo_<name>_wasm_bg.wasm.d.ts"
  ],
  "scripts": {
    "build:wasm": "cd wasm && wasm-pack build --target bundler --release --out-dir pkg && node -e \"require('node:fs').rmSync('pkg/.gitignore',{force:true})\"",
    "build:all":  "pnpm build && pnpm build:wasm",
    "prepublishOnly": "pnpm build:wasm && napi pre-publish --skip-optional-publish --no-gh-release",
    "test:wasm":  "cd wasm && wasm-pack test --node"
  },
  "amigo": {
    "targets": ["node", "browser"]                   // surfaced in docs/packages.json
  }
}
```

**wasm-pack filename gotcha**: `amigo-<crate>-wasm` becomes
`amigo_<crate>_wasm.js` (dashes → underscores). For crates with dashes
(`pdf-parse`, `file-type`, `sanitize-html`, etc.) the
`files` field and `exports` paths must use the underscored form, e.g.
`wasm/pkg/amigo_pdf_parse_wasm.js`.

**wasm-pack .gitignore gotcha**: `wasm-pack build` writes a
`pkg/.gitignore` containing `*`, and npm's packlist honours nested
`.gitignore` files — every `wasm/pkg/*` file is silently dropped from
the published tarball even though it is listed in `files`. That is why
`build:wasm` removes `pkg/.gitignore` right after the build (the CI
bundle-size job and `scripts/build-all-wasm.mjs` do the same), and why
CI runs a `pack-verify` step that fails when a tarball would ship
without the WASM artifacts.

### Node.js server-only tier

One crate intentionally stays napi-only and does **not** have a `wasm/`
sub-directory:

| Crate | Reason |
|---|---|
| `jose`   | Server-only crypto — private signing keys must not ship to the browser |

The crate declares `amigo.targets: ["node"]` in `package.json` and
has a "WASM-target exclusion" section in its
`docs/perf-review/<name>.md`. The full policy lives in
[`docs/specs/expansion-2026.md`](docs/specs/expansion-2026.md)
§ Node.js server-only tier.

The **single source of truth** for the group is the constant
`NODE_ONLY_CRATES = {jose}`, duplicated in six places:

- `.agents/skills/audit-crates/scripts/audit.mjs`
- `scripts/sync-registry.mjs`
- `scripts/build-all-wasm.mjs`
- `scripts/scaffold-wasm-bench.mjs`
- `.github/workflows/ci.yml` (env var)
- `.github/workflows/release.yml` (env var + `contains(fromJSON('…'))`)

To add or remove a crate from the group, edit all six together and
update the policy section in `expansion-2026.md`. The audit-crates
skill verifies the invariants are upheld.

### Randomness in WASM

Crates that depend on `getrandom` (cryptographic RNG, salts, key
generation) need an explicit feature in their core crate when targeting
wasm32:

```toml
[target.'cfg(target_arch = "wasm32")'.dependencies]
getrandom = { version = "0.3", features = ["wasm_js"] }   # 0.2 uses "js"
```

`.cargo/config.toml` sets the matching `--cfg getrandom_backend="wasm_js"`
for wasm32. `_pdf-core`, `_pdf-parse-core`
and `_xlsx-core` carry the entry for transitive dependencies
only (`_pdf-parse-core` for getrandom 0.4 as well). `jose` uses getrandom
directly, but it is Node-only.
