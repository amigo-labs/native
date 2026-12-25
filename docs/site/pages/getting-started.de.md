## Installieren

```bash
pnpm add @amigo-labs/slugify
# oder: npm install @amigo-labs/slugify
```

Es gibt keinen Build-Schritt und du brauchst keinen Compiler: Das Binary für dein System kommt als optionale Abhängigkeit mit. Vorausgesetzt wird Node.js 22 oder neuer.

| System | Ziel |
|:---|:---|
| Linux x64 (glibc) | `x86_64-unknown-linux-gnu` |
| Linux x64 (musl, z. B. Alpine) | `x86_64-unknown-linux-musl` |
| Linux ARM64 (glibc) | `aarch64-unknown-linux-gnu` |
| macOS x64 | `x86_64-apple-darwin` |
| macOS ARM64 | `aarch64-apple-darwin` |
| Windows x64 | `x86_64-pc-windows-msvc` |

Beispiele stehen im README des jeweiligen Pakets. Weicht ein Paket vom Original ab, beschreibt das seine `MIGRATION.md` oder `DIFFERENCES.md`.

## Wann sich ein natives Paket lohnt

Jeder Aufruf von Node.js in nativen Code hat feste Kosten, noch bevor etwas berechnet wird. Gemessen mit Node.js 22 auf Linux x64:

| Aufruf | Kosten |
|:---|---:|
| Leerer Aufruf | 109 ns |
| String mit 100 KB übergeben und zurückgeben | etwa 35 µs |
| Buffer übergeben und zurückgeben, von 1 KB bis 10 MB | etwa 180 ns |
| Array mit Zahlen übergeben | etwa 43 ns je Element |

Daraus folgt:

- Eine Funktion, die in JavaScript weniger als etwa 1 µs braucht, gewinnt wenig. Ab 10 µs fallen die festen Kosten kaum noch ins Gewicht.
- Strings werden zwischen UTF-16 und UTF-8 umgewandelt, das kostet für jedes Byte Zeit. Buffer werden nur weitergereicht. Nimm die Buffer-Variante einer Funktion, wenn es eine gibt.
- Ein Aufruf mit vielen Daten ist besser als viele kleine Aufrufe.

Alle Messwerte stehen in der [FFI-Baseline](https://github.com/amigo-labs/native/blob/main/docs/BASELINE.md) (englisch).

## Node.js und Browser

Alle Pakete außer jose enthalten zwei Builds: einen nativen für Node.js und einen WASM-Build für Browser. Vite, esbuild, webpack 5 und Rollup wählen über die `exports` in der `package.json` den passenden aus, dein Import bleibt gleich.

WASM ist meist langsamer als der native Build, bei den meisten Paketen aber immer noch schneller als die JavaScript-Alternative. Die [Benchmarks](../benchmarks/) zeigen beide Werte für jedes Szenario.

WASM ist auch der Build für Edge-Laufzeiten wie Cloudflare Workers, denn die können keine nativen Addons laden.

**jose** gibt es nur für den Server: Private Signaturschlüssel gehören nicht in den Browser.

## Fehlerbehebung

**„Cannot find native binding“**: Die optionale Abhängigkeit mit dem Binary fehlt. Installiere noch einmal ohne `--no-optional` oder `--omit=optional`. Hilft das nicht, lösche vorher `node_modules` und die Lock-Datei; npm hat hier einen [bekannten Fehler](https://github.com/npm/cli/issues/4828).

**Dein System fehlt in der Tabelle**: Dafür gibt es noch kein Binary. Bitte [eröffne ein Issue](https://github.com/amigo-labs/native/issues) mit dem Ziel, das du brauchst.
