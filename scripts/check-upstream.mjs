#!/usr/bin/env node
// Compares versions.json with the npm registry and writes upstream-report.md.
// Sets drift, patches and errors in $GITHUB_OUTPUT. Major/minor drift keeps the
// P1 gate; patch drift and failed lookups get a separate tracked issue.

import { appendFileSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

export const parse = (version) => version.split('-')[0].split('.').map(Number)

export function classify(pinned, latest) {
  const [pMajor, pMinor, pPatch] = parse(pinned)
  const [lMajor, lMinor, lPatch] = parse(latest)
  if (lMajor !== pMajor) return 'major'
  if (lMinor !== pMinor) return 'minor'
  if (lPatch !== pPatch) return 'patch'
  return 'same'
}

export function buildReport(rows, verifiedAt) {
  const lines = [
    '# Upstream version report',
    '',
    `Pinned versions were verified on ${verifiedAt}.`,
    '',
    '| Package | Pinned | Latest | Change |',
    '| --- | --- | --- | --- |',
    ...rows.filter((row) => row.level !== 'same').map((row) => `| \`${row.name}\` | ${row.pinned} | ${row.latest} | ${row.level} |`),
    '',
  ]

  if (rows.some((row) => row.name === 'payload' && row.level === 'major')) {
    lines.push('**Payload has a new major version on the latest tag.** Open a migration issue before editing skills.', '')
  }

  const drifted = rows.filter((row) => row.level === 'major' || row.level === 'minor')
  const patched = rows.filter((row) => row.level === 'patch')
  const failed = rows.filter((row) => row.level === 'error')

  if (drifted.length) {
    lines.push('- [ ] Re-verify the affected skills against the new major/minor versions, then update `versions.json`.', '')
  }
  if (patched.length) {
    lines.push('- [ ] Review patch-level drift below and bump the pins when the snippets still match.', '')
  }
  if (failed.length) {
    lines.push('- [ ] Investigate the failed lookups below; a registry error is not evidence that a pin is current.', '')
  }
  if (!drifted.length && !patched.length && !failed.length) lines.push('No drift.', '')

  if (rows.some((row) => row.level !== 'same')) {
    lines.push('## Changed packages', '', ...rows.filter((row) => row.level !== 'same').map((row) => `- \`${row.name}\`: ${row.pinned} -> ${row.latest} (${row.level})`), '')
  }
  if (failed.length) {
    lines.push('## Failed lookups', '', ...failed.map((row) => `- ${row.note}`), '')
  }
  return lines.join('\n')
}

async function latestVersion(name) {
  const response = await fetch(`https://registry.npmjs.org/${name.replace('/', '%2F')}/latest`, {
    signal: AbortSignal.timeout(10_000),
  })
  if (!response.ok) throw new Error(`${name}: registry returned ${response.status}`)
  const body = await response.json()
  return body.version
}

export async function collectRows(packages) {
  // Run the lookups in parallel. Each entry keeps its own try/catch, so one
  // failed lookup still produces an error row instead of rejecting Promise.all.
  return Promise.all(
    Object.entries(packages).map(async ([name, pinned]) => {
      try {
        const latest = await latestVersion(name)
        return { name, pinned, latest, level: classify(pinned, latest) }
      } catch (error) {
        return { name, pinned, latest: 'error', level: 'error', note: error.message }
      }
    }),
  )
}

export async function main() {
  const root = process.env.UPSTREAM_ROOT
    ? resolve(process.env.UPSTREAM_ROOT)
    : resolve(dirname(fileURLToPath(import.meta.url)), '..')
  const { packages, verifiedAt } = JSON.parse(readFileSync(join(root, 'versions.json'), 'utf8'))
  const rows = await collectRows(packages)
  const report = buildReport(rows, verifiedAt)
  const has = (level) => rows.some((row) => row.level === level)
  const drift = has('major') || has('minor')
  const patches = has('patch')
  const errors = has('error')

  writeFileSync(join(root, 'upstream-report.md'), report)
  console.log(report)

  if (process.env.GITHUB_OUTPUT) {
    appendFileSync(
      process.env.GITHUB_OUTPUT,
      `drift=${drift}\npatches=${patches}\nerrors=${errors}\n`,
    )
  }
  return { drift, patches, errors }
}

const invokedDirectly = process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)
if (invokedDirectly) await main()
