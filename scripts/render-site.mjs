#!/usr/bin/env node

/**
 * Writes the benchmark data that amigo-labs.dev/native/ shows, from
 * docs/packages.json and docs/benchmarks/:
 *
 *   docs/site/benchmarks/speedup.json    median speed-up per package (chart)
 *   docs/site/pages/benchmarks.md, .de.md   every scenario of every package
 *
 * Format: https://github.com/amigo-labs/website/blob/main/docs/project-data.md
 * CI runs this after each benchmark. Pass --check to exit non-zero when the
 * files are stale.
 */

import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const check = process.argv.includes('--check')
const readJson = (path) => JSON.parse(readFileSync(join(root, path), 'utf-8'))

const packages = readJson('docs/packages.json')
  .packages.map((pkg) => {
    const path = `docs/benchmarks/${pkg.name}.json`
    return { ...pkg, shard: existsSync(join(root, path)) ? readJson(path) : null }
  })
  .filter((pkg) => pkg.shard && pkg.speedupDetails)

// --- The chart -------------------------------------------------------------

function results(tier) {
  return packages
    .filter((pkg) => pkg.speedupDetails[tier])
    .map((pkg) => ({ name: pkg.name, value: pkg.speedupDetails[tier].vsJs, own: true }))
    .sort((a, b) => b.value - a.value || a.name.localeCompare(b.name))
}

const chart = {
  title: { en: 'Speed-up per package', de: 'Geschwindigkeitsgewinn je Paket' },
  intro: {
    en: 'Median over all scenarios, against the fastest alternative in each. 1 × is equally fast.',
    de: 'Median über alle Szenarien, jeweils gegen die schnellste Alternative. 1 × ist gleich schnell.',
  },
  better: 'higher',
  unit: '×',
  machine: 'Node.js, linux/x64',
  method: 'https://github.com/amigo-labs/native#benchmark',
  groups: [
    { label: { en: 'Native (Node.js)', de: 'Nativ (Node.js)' }, results: results('napi') },
    { label: { en: 'WASM (browser build, run in Node.js)', de: 'WASM (Browser-Build, in Node.js gemessen)' }, results: results('wasm') },
  ],
}

// --- The page --------------------------------------------------------------

const TEXT = {
  en: {
    locale: 'en-GB',
    intro:
      'Every scenario of every package, in operations per second (higher is better). The factor in brackets compares with the fastest alternative in the same scenario. WASM is measured in Node.js, not in a browser.',
    head: ['Scenario', 'Native', 'WASM', 'Fastest alternative'],
    median: 'Median',
    measured: 'Measured with Node.js',
    on: 'on',
    review: 'Perf review',
  },
  de: {
    locale: 'de-DE',
    intro:
      'Jedes Szenario jedes Pakets, in Operationen pro Sekunde (höher ist besser). Der Faktor in Klammern vergleicht mit der schnellsten Alternative im selben Szenario. WASM ist in Node.js gemessen, nicht im Browser.',
    head: ['Szenario', 'Nativ', 'WASM', 'Schnellste Alternative'],
    median: 'Median',
    measured: 'Gemessen mit Node.js',
    on: 'am',
    review: 'Perf-Review',
  },
}

const isOwn = (e) => e.name.includes('@amigo')
const isWasm = (e) => e.name.includes('(wasm)')
const fastest = (entries) => entries.reduce((a, b) => (!a || b.hz > a.hz ? b : a), null)
const cell = (text) => text.replaceAll('|', '\\|').replaceAll('<', '&lt;')

function section(pkg, t) {
  const number = new Intl.NumberFormat(t.locale, { maximumSignificantDigits: 3 })
  const factor = (x) => `${number.format(x)}\u00a0×`
  const rows = pkg.shard.suites.flatMap((suite) => {
    const entries = suite.entries.filter((e) => e.hz > 0)
    const other = fastest(entries.filter((e) => !isOwn(e)))
    const own = (wasm) => {
      const e = fastest(entries.filter((e) => isOwn(e) && isWasm(e) === wasm))
      if (!e) return '–'
      return number.format(e.hz) + (other ? ` (${factor(e.hz / other.hz)})` : '')
    }
    const native = own(false)
    const wasm = own(true)
    if (native === '–' && wasm === '–') return []
    const alternative = other ? `${cell(other.name)}: ${number.format(other.hz)}` : '–'
    return [`| ${cell(suite.name)} | ${native} | ${wasm} | ${alternative} |`]
  })
  const { napi, wasm } = pkg.speedupDetails
  const medians = [
    napi && `${t.head[1]} ${factor(napi.vsJs)}`,
    wasm && `${t.head[2]} ${factor(wasm.vsJs)}`,
  ].filter(Boolean)
  const links = [`[npm](${pkg.npmUrl})`, `[README](${pkg.readmeUrl})`]
  if (pkg.perfReviewUrl) links.push(`[${t.review}](${pkg.perfReviewUrl})`)
  const date = new Date(pkg.shard.generatedAt).toLocaleDateString(t.locale, { dateStyle: 'medium', timeZone: 'UTC' })
  return [
    `## ${pkg.name}`,
    '',
    `**${t.median}:** ${medians.join(', ')} · ${links.join(' · ')}`,
    '',
    // Scrolls sideways on narrow screens instead of widening the page.
    '<div style="overflow-x: auto; contain: inline-size">',
    '',
    `| ${t.head.join(' | ')} |`,
    '|:---|---:|---:|:---|',
    ...rows,
    '',
    '</div>',
    '',
    `${t.measured} ${pkg.shard.nodeVersion.replace(/^v/, '')} ${t.on} ${date}.`,
    '',
  ].join('\n')
}

function page(lang) {
  const t = TEXT[lang]
  return `<!-- Generated by scripts/render-site.mjs -->\n\n${t.intro}\n\n${packages.map((p) => section(p, t)).join('\n')}`
}

// --- Write or check --------------------------------------------------------

const files = {
  'docs/site/benchmarks/speedup.json': `${JSON.stringify(chart, null, 2)}\n`,
  'docs/site/pages/benchmarks.md': page('en'),
  'docs/site/pages/benchmarks.de.md': page('de'),
}

const stale = Object.entries(files).filter(([path, content]) => {
  const full = join(root, path)
  return !existsSync(full) || readFileSync(full, 'utf-8') !== content
})

if (check && stale.length) {
  console.error(`render-site: stale: ${stale.map(([path]) => path).join(', ')}. Run node scripts/render-site.mjs`)
  process.exit(1)
}
for (const [path, content] of stale) {
  mkdirSync(dirname(join(root, path)), { recursive: true })
  writeFileSync(join(root, path), content)
}
console.log(stale.length ? `render-site: wrote ${stale.length} files.` : `render-site: up to date (${packages.length} packages).`)
