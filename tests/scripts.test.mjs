// Regression tests for the repository scripts. Node built-ins only: node --test.
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import test from 'node:test'

import { buildReport, classify } from '../scripts/check-upstream.mjs'

const ROOT = resolve(fileURLToPath(new URL('..', import.meta.url)))
const VALIDATOR = join(ROOT, 'scripts', 'validate-skills.mjs')
const MCP = join(ROOT, 'scripts', 'library-mcp.mjs')
const PINS = JSON.parse(readFileSync(join(ROOT, 'versions.json'), 'utf8'))

function fixture() {
  const dir = mkdtempSync(join(tmpdir(), 'payload-skills-test-'))
  mkdirSync(join(dir, 'skills'))
  writeFileSync(join(dir, 'versions.json'), JSON.stringify(PINS))
  return dir
}

function skill(dir, name, body = '# Test\n') {
  const path = join(dir, 'skills', name)
  mkdirSync(path, { recursive: true })
  writeFileSync(
    join(path, 'SKILL.md'),
    `---\nname: ${name}\ndescription: A test skill.\nlicense: MIT\nmetadata:\n  version: "1.0.0"\n---\n\n${body}\n`,
  )
  return path
}

function validate(dir) {
  return spawnSync(process.execPath, [VALIDATOR], {
    encoding: 'utf8',
    env: { ...process.env, VALIDATE_ROOT: dir },
  })
}

test('validator reports a malformed percent escape instead of crashing (#70)', () => {
  const dir = fixture()
  try {
    skill(dir, 'test-skill', 'Read [this](docs/%zz.md) now.\n')
    const result = validate(dir)
    assert.equal(result.status, 1)
    assert.match(result.stderr + result.stdout, /broken link/)
    assert.doesNotMatch(result.stderr, /URIError/)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

test('validator scopes inline reference paths to the skill that writes them (#157)', () => {
  const dir = fixture()
  try {
    const withRef = skill(dir, 'has-reference')
    mkdirSync(join(withRef, 'references'))
    writeFileSync(join(withRef, 'references', 'notes.md'), '# Notes\n')
    skill(dir, 'no-reference', 'Read `references/notes.md`.\n')
    const result = validate(dir)
    assert.equal(result.status, 1)
    assert.match(result.stderr, /skills\/no-reference\/SKILL.md:.*broken inline path "references\/notes.md"/)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

test('validator rejects unpinned scaffolders, missing --version and non-3.x degit refs (#290)', () => {
  const dir = fixture()
  try {
    skill(
      dir,
      'bad-scaffold',
      [
        '```bash',
        'npx create-payload-app --name demo --template website',
        'pnpm create next-app@latest demo-next',
        'npx degit payloadcms/payload/tools/claude-plugin/skills/payload#4.x .agents/skills/payload',
        '```',
      ].join('\n'),
    )
    const result = validate(dir)
    assert.equal(result.status, 1)
    assert.match(result.stderr, /create-payload-app must be pinned/)
    assert.match(result.stderr, /must pass --version/)
    assert.match(result.stderr, /create-next-app must be pinned/)
    assert.match(result.stderr, /must use the 3.x ref/)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

test('validator accepts pinned scaffold commands from the unmodified repository', () => {
  const result = spawnSync(process.execPath, [VALIDATOR], { encoding: 'utf8', cwd: ROOT })
  assert.equal(result.status, 0, result.stderr)
  assert.match(result.stdout, /All checks passed/)
})

test('MCP server answers empty and invalid JSON-RPC batches (#171)', () => {
  const dir = fixture()
  try {
    skill(dir, 'test-skill')
    const result = spawnSync(process.execPath, [MCP], {
      input: '[]\nnot-json\n{"jsonrpc":"2.0","id":1,"method":"tools/list"}\n',
      encoding: 'utf8',
      env: { ...process.env, LIBRARY_MCP_ROOT: dir },
    })
    assert.equal(result.status, 0)
    const lines = result.stdout.trim().split('\n').map((line) => JSON.parse(line))
    assert.equal(lines.length, 3)
    assert.deepEqual([lines[0].error.code, lines[1].error.code], [-32600, -32700])
    assert.equal(lines[2].result.tools.length, 3)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

test('graphql 17 stays a major drift while Payload 3 pins graphql 16 (#254)', () => {
  assert.equal(classify('16.15.0', '17.1.0'), 'major')
  assert.equal(classify('16.15.0', '16.16.0'), 'minor')
  assert.equal(classify('16.15.0', '16.15.1'), 'patch')
  assert.equal(classify('16.15.0', '16.15.0'), 'same')
  const rows = [
    { name: 'graphql', pinned: '16.15.0', latest: '17.1.0', level: 'major' },
    { name: 'next', pinned: '16.5.1', latest: '16.5.2', level: 'patch' },
    { name: 'bad', pinned: '1.0.0', latest: 'error', level: 'error', note: 'bad: registry returned 500' },
  ]
  const report = buildReport(rows, '2026-12-13')
  assert.match(report, /graphql.*major/)
  assert.match(report, /Review patch-level drift/)
  assert.match(report, /Investigate the failed lookups/)
  assert.doesNotMatch(report, /No drift/)
  assert.match(buildReport([], '2026-12-13'), /No drift/)
})
