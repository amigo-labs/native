## Install

```bash
pnpm add @amigo-labs/slugify
# or: npm install @amigo-labs/slugify
```

There is no build step and no compiler involved: the binary for your system comes as an optional dependency. Node.js 22 or newer is required.

| System | Target |
|:---|:---|
| Linux x64 (glibc) | `x86_64-unknown-linux-gnu` |
| Linux x64 (musl, e.g. Alpine) | `x86_64-unknown-linux-musl` |
| Linux ARM64 (glibc) | `aarch64-unknown-linux-gnu` |
| macOS x64 | `x86_64-apple-darwin` |
| macOS ARM64 | `aarch64-apple-darwin` |
| Windows x64 | `x86_64-pc-windows-msvc` |

Each package's README has examples. If a package differs from the original, its `MIGRATION.md` or `DIFFERENCES.md` says how.

## When a native package pays off

Every call from Node.js into native code has a fixed cost, before any work happens. Measured with Node.js 22 on Linux x64:

| Call | Cost |
|:---|---:|
| Empty call | 109 ns |
| Pass and return a 100 KB string | about 35 µs |
| Pass and return a buffer, from 1 KB to 10 MB | about 180 ns |
| Pass an array of numbers | about 43 ns per element |

What follows from that:

- A function that needs less than about 1 µs in JavaScript gains little. Above 10 µs the fixed cost hardly matters.
- Strings are converted between UTF-16 and UTF-8, which costs time for every byte. Buffers are only handed over. Use the buffer variant of a function where there is one.
- One call with a lot of data is better than many small calls.

The [FFI baseline](https://github.com/amigo-labs/native/blob/main/docs/BASELINE.md) has all measurements.

## Node.js and browser

All packages except jose contain two builds: a native one for Node.js and a WASM one for browsers. Vite, esbuild, webpack 5 and Rollup pick the right one through the `exports` in `package.json`; your import stays the same.

WASM is usually slower than the native build, but in most packages still faster than the JavaScript alternative. The [benchmarks](../benchmarks/) show both for every scenario.

WASM is also the build for edge runtimes such as Cloudflare Workers, because they cannot load native addons.

**jose** is for the server only: private signing keys do not belong in the browser.

## Troubleshooting

**"Cannot find native binding"**: the optional dependency with the binary is missing. Install again without `--no-optional` or `--omit=optional`. If that does not help, delete `node_modules` and the lock file first; npm has a [known bug](https://github.com/npm/cli/issues/4828) here.

**Your system is not in the table**: there is no binary for it yet. Please [open an issue](https://github.com/amigo-labs/native/issues) with the target you need.
