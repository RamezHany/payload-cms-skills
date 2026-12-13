#!/usr/bin/env node
// Validates every skill in skills/ against the Agent Skills format and repo rules.
// Node.js built-ins only. Exit code 1 when any error is found.

import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { dirname, extname, join, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

// VALIDATE_ROOT lets the regression tests run the same checks against fixtures.
const ROOT = process.env.VALIDATE_ROOT
  ? resolve(process.env.VALIDATE_ROOT)
  : resolve(dirname(fileURLToPath(import.meta.url)), '..')
const SKILLS_DIR = join(ROOT, 'skills')
const NAME_PATTERN = /^[a-z0-9]+(-[a-z0-9]+)*$/
// Keep in sync with read_reference in scripts/library-mcp.mjs.
const REFERENCE_BASENAME_PATTERN = /^[a-z0-9-]+\.md$/
const MAX_NAME = 64
const MAX_DESCRIPTION = 1024
const MAX_SKILL_LINES = 500
const TOKEN_WARNING = 5000
const TEXT_EXTENSIONS = new Set(['.md', '.mdx', '.mjs', '.js', '.ts', '.tsx', '.json', '.yml', '.yaml', '.scss', '.css', '.txt', ''])
const IGNORED_DIRS = new Set(['.git', 'node_modules'])
const ARABIC_SCRIPT = /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF]/

const INLINE_PATH_PATTERN = /`((?:references|assets)\/[A-Za-z0-9._/-]+)`/g
const OS_COMMAND_PATTERN = /\bcurl\.exe\b|\bNUL\b/
const WINDOWS_ALTERNATIVE_PATTERN = /\bOn Windows\b/i

const errors = []
const warnings = []

const toPosix = (path) => relative(ROOT, path).split('\\').join('/')
const readText = (path) => readFileSync(path, 'utf8').replace(/\r\n/g, '\n')

function walk(dir) {
  const files = []
  for (const entry of readdirSync(dir)) {
    if (IGNORED_DIRS.has(entry)) continue
    const full = join(dir, entry)
    if (statSync(full).isDirectory()) files.push(...walk(full))
    else files.push(full)
  }
  return files
}

function parseFrontmatter(text) {
  if (!text.startsWith('---\n')) return null
  const end = text.indexOf('\n---\n', 4)
  if (end === -1) return null
  const fields = {}
  let parent = null
  for (const line of text.slice(4, end).split('\n')) {
    if (!line.trim() || line.trim().startsWith('#')) continue
    const nested = line.match(/^\s+([A-Za-z0-9_-]+):\s*(.*)$/)
    if (nested && parent) {
      fields[parent][nested[1]] = unquote(nested[2])
      continue
    }
    const top = line.match(/^([A-Za-z0-9_-]+):\s*(.*)$/)
    if (!top) return { invalidLine: line }
    const [, key, value] = top
    if (value === '') {
      fields[key] = {}
      parent = key
    } else {
      fields[key] = unquote(value)
      parent = null
    }
  }
  return { fields, body: text.slice(end + 5) }
}

function unquote(value) {
  const trimmed = value.trim()
  if (/^(['"]).*\1$/.test(trimmed)) return trimmed.slice(1, -1)
  return trimmed
}

function stripCode(markdown) {
  return markdown.replace(/```[\s\S]*?```/g, '').replace(/`[^`\n]*`/g, '')
}

function checkLinks(file, text) {
  const linkPattern = /\[[^\]]*\]\(([^)\s]+)(?:\s+"[^"]*")?\)/g
  for (const match of stripCode(text).matchAll(linkPattern)) {
    const target = match[1]
    if (/^(https?:|mailto:|#)/.test(target)) continue
    let path
    try {
      path = decodeURI(target.split('#')[0])
    } catch {
      // decodeURI throws URIError on a malformed percent escape (for example %zz).
      // Report that target as a broken link instead of crashing the whole run.
      errors.push(`${toPosix(file)}: broken link "${target}"`)
      continue
    }
    if (!path) continue
    if (!existsSync(resolve(dirname(file), path))) {
      errors.push(`${toPosix(file)}: broken link "${target}"`)
    }
  }
}

function checkSkill(dir, skillNames) {
  const name = dir.split(/[\\/]/).pop()
  const skillFile = join(dir, 'SKILL.md')
  if (!existsSync(skillFile)) {
    errors.push(`skills/${name}: missing SKILL.md`)
    return null
  }
  const text = readText(skillFile)
  const parsed = parseFrontmatter(text)
  if (!parsed) {
    errors.push(`skills/${name}/SKILL.md: missing or unterminated frontmatter`)
    return null
  }
  if (parsed.invalidLine) {
    errors.push(`skills/${name}/SKILL.md: unparseable frontmatter line "${parsed.invalidLine}"`)
    return null
  }
  const { fields, body } = parsed
  if (typeof fields.name !== 'string' || !fields.name) errors.push(`skills/${name}: frontmatter "name" is required`)
  else {
    if (!NAME_PATTERN.test(fields.name)) errors.push(`skills/${name}: name "${fields.name}" must be lowercase letters, digits, and single hyphens`)
    if (fields.name.length > MAX_NAME) errors.push(`skills/${name}: name exceeds ${MAX_NAME} characters`)
    if (fields.name !== name) errors.push(`skills/${name}: name "${fields.name}" must equal the folder name`)
  }
  if (typeof fields.description !== 'string' || !fields.description) errors.push(`skills/${name}: frontmatter "description" is required`)
  else if (fields.description.length > MAX_DESCRIPTION) errors.push(`skills/${name}: description is ${fields.description.length} characters (max ${MAX_DESCRIPTION})`)
  if (typeof fields.license !== 'string' || !fields.license) errors.push(`skills/${name}: frontmatter "license" is required`)
  const metadata = fields.metadata
  if (!metadata || typeof metadata !== 'object' || typeof metadata.version !== 'string' || !metadata.version) {
    errors.push(`skills/${name}: frontmatter "metadata.version" is required`)
  }

  const lines = text.split('\n').length
  if (lines > MAX_SKILL_LINES) errors.push(`skills/${name}/SKILL.md: ${lines} lines (max ${MAX_SKILL_LINES})`)
  const tokens = Math.round(body.length / 4)
  if (tokens > TOKEN_WARNING) warnings.push(`skills/${name}/SKILL.md: about ${tokens} tokens; move detail into references/`)

  for (const file of walk(dir).filter((f) => extname(f) === '.md')) {
    const content = readText(file)
    checkLinks(file, content)
    for (const match of content.matchAll(/`([a-z0-9]+(?:-[a-z0-9]+)+)` skill/g)) {
      if (!skillNames.has(match[1])) errors.push(`${toPosix(file)}: references unknown skill "${match[1]}"`)
    }
    for (const match of content.matchAll(INLINE_PATH_PATTERN)) {
      const inlinePath = match[1]
      // A references/ or assets/ path is local to the skill that writes it.
      // A file in another skill is never a valid target: name that skill instead.
      if (!existsSync(join(dir, inlinePath))) {
        errors.push(`${toPosix(file)}: broken inline path "${inlinePath}"`)
      }
    }
  }

  const referencesDir = join(dir, 'references')
  if (existsSync(referencesDir)) {
    for (const entry of readdirSync(referencesDir)) {
      if (statSync(join(referencesDir, entry)).isDirectory()) {
        errors.push(`skills/${name}/references/${entry}: references must be one level deep`)
      } else if (!REFERENCE_BASENAME_PATTERN.test(entry)) {
        errors.push(`skills/${name}/references/${entry}: reference basename must use lowercase letters, digits, hyphens, and .md (read_reference accepts only these)`)
      }
    }
  }
  return { name, lines, tokens }
}

function checkEnglishOnly() {
  for (const file of walk(ROOT)) {
    if (!TEXT_EXTENSIONS.has(extname(file))) continue
    const lines = readText(file).split('\n')
    lines.forEach((line, index) => {
      if (ARABIC_SCRIPT.test(line)) errors.push(`${toPosix(file)}:${index + 1}: Arabic script found; repo content must be English`)
    })
  }
}

function checkRootLinks() {
  for (const file of walk(ROOT)) {
    const rel = toPosix(file)
    if (extname(file) !== '.md' || rel.startsWith('skills/')) continue
    checkLinks(file, readText(file))
  }
}

function checkOsSpecificCommands() {
  for (const file of walk(ROOT)) {
    const rel = toPosix(file)
    if (!TEXT_EXTENSIONS.has(extname(file)) || rel.startsWith('scripts/')) continue
    readText(file).split('\n').forEach((line, index) => {
      if (WINDOWS_ALTERNATIVE_PATTERN.test(line)) return
      if (OS_COMMAND_PATTERN.test(line)) {
        warnings.push(`${rel}:${index + 1}: OS-specific command; prefer curl and /dev/null with a Windows alternative`)
      }
    })
  }
}

// The project pack builds AGENTS.md and PROJECT.md from its own copy of the
// kickoff rules. These two lines changed once and the pack kept the old text.
// Compare the rule lines so both entry points stay in sync.
const PACK_RULE_PATTERNS = [/^- Stop after /, /^Record which accounts exist\./]
function checkProjectPack() {
  const packPath = join(ROOT, 'project-pack', 'index.html')
  if (!existsSync(packPath)) return
  const pack = readText(packPath).replace(/\\`/g, '`')
  const templateDir = join(ROOT, 'skills', 'payload-project-kickoff', 'assets')
  for (const name of ['AGENTS.template.md', 'PROJECT.template.md']) {
    for (const line of readText(join(templateDir, name)).split('\n')) {
      if (!PACK_RULE_PATTERNS.some((pattern) => pattern.test(line))) continue
      if (!pack.includes(line)) {
        errors.push(`project-pack/index.html: out of sync with ${name}: ${line}`)
      }
    }
  }
}

if (!existsSync(SKILLS_DIR)) {
  console.error('skills/ directory not found')
  process.exit(1)
}

const skillDirs = readdirSync(SKILLS_DIR)
  .map((entry) => join(SKILLS_DIR, entry))
  .filter((path) => statSync(path).isDirectory())
const skillNames = new Set(skillDirs.map((dir) => dir.split(/[\\/]/).pop()))
const results = skillDirs.map((dir) => checkSkill(dir, skillNames)).filter(Boolean)

function checkPinnedInstallCommands() {
  // Capture payload / @payloadcms/* install specs, including placeholders that contain spaces.
  const pkgSpec =
    /(payload|@payloadcms\/[a-z0-9-]+)(@(?:\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?|3|latest|<[^>]+>))?/g
  for (const file of walk(join(ROOT, 'skills'))) {
    if (extname(file) !== '.md') continue
    const rel = toPosix(file)
    readText(file).split('\n').forEach((line, index) => {
      const stripped = line.replace(/`/g, '')
      if (!/\b(?:pnpm|npm|yarn)\s+add\b/.test(stripped)) return
      const addTail = stripped.split(/\b(?:pnpm|npm|yarn)\s+add\s+/)[1]
      if (!addTail) return
      for (const match of addTail.matchAll(pkgSpec)) {
        const name = match[1]
        const version = match[2]
        if (!version) {
          errors.push(
            `${rel}:${index + 1}: ${name} must be pinned as ${name}@<version> from versions.json`,
          )
          continue
        }
        if (version === '@3' || version === '@latest') {
          errors.push(
            `${rel}:${index + 1}: install must use exact versions from versions.json (not ${version}) for ${name}`,
          )
        }
      }
    })
  }
}

function checkScaffoldCommands() {
  // Pin the CLI majors, the framework versions they install, and the official
  // skill ref. A CLI pin alone does not pin the generated Payload version.
  const { packages } = JSON.parse(readFileSync(join(ROOT, 'versions.json'), 'utf8'))
  const payload = packages.payload
  const cli = packages['create-payload-app']
  const nextCli = packages['create-next-app']
  for (const file of walk(join(ROOT, 'skills'))) {
    if (extname(file) !== '.md') continue
    const rel = toPosix(file)
    readText(file).split('\n').forEach((line, index) => {
      const stripped = line.replace(/`/g, '')
      const bootstrap = /\bnpx\s+create-payload-app(?:@([^\s]+)|\s+(?=--))/.exec(stripped)
      if (bootstrap && !bootstrap[1]?.startsWith('<')) {
        const version = bootstrap[1]
        if (!version) errors.push(`${rel}:${index + 1}: create-payload-app must be pinned to ${cli} from versions.json`)
        else if (version !== cli) errors.push(`${rel}:${index + 1}: create-payload-app must be pinned to ${cli} from versions.json, not ${version}`)
        if (!stripped.includes(`--version ${payload}`)) {
          errors.push(`${rel}:${index + 1}: create-payload-app command must pass --version ${payload}`)
        }
      }
      const nextApp = /\bpnpm\s+create\s+next-app(?:@([^\s]+)|\s+(?=--))/.exec(stripped)
      if (nextApp && !nextApp[1]?.startsWith('<')) {
        const version = nextApp[1]
        if (!version) errors.push(`${rel}:${index + 1}: create-next-app must be pinned to ${nextCli} from versions.json`)
        else if (version !== nextCli) errors.push(`${rel}:${index + 1}: create-next-app must be pinned to ${nextCli} from versions.json, not ${version}`)
      }
      if (/\bnpx\s+degit\s+[^\s]+\/[^\s]+/.test(stripped) && !stripped.includes('#3.x')) {
        errors.push(`${rel}:${index + 1}: npx degit must use the 3.x ref of the official Payload skill`)
      }
    })
  }
}

function checkPinReachability() {
  // A skills-CLI install copies skill folders, not the repository-root
  // versions.json. Any install instruction that defers to that file must
  // either inline the exact pin or point at the pin table shipped inside a
  // skill (which the validator checks exists here).
  const DEFERRED = /(?:at the version|version recorded|versions recorded|pinned|pin) in `versions\.json`|`versions\.json` for/i
  const SHIPPED_TABLE = /pin table shipped with `agent-guardrails`|`((?:references|assets)\/[A-Za-z0-9._/-]+)`/g
  for (const file of walk(join(ROOT, 'skills'))) {
    if (extname(file) !== '.md') continue
    const dir = dirname(file)
    readText(file).split('\n').forEach((line, index) => {
      if (!DEFERRED.test(line)) return
      if (/\d+\.\d+\.\d+/.test(line)) return
      const paths = [...line.matchAll(SHIPPED_TABLE)]
      if (paths.some((match) => match[1] && existsSync(join(dir, match[1])))) return
      if (/pin table shipped with `agent-guardrails`/.test(line)) return
      errors.push(
        `${toPosix(file)}:${index + 1}: install instruction points at versions.json, which the skills CLI does not install; inline the exact pin or point to the pin table shipped with agent-guardrails`,
      )
    })
  }
}

checkEnglishOnly()
checkRootLinks()
checkOsSpecificCommands()
checkProjectPack()
checkPinnedInstallCommands()
checkScaffoldCommands()
checkPinReachability()

console.log('Skill                              Lines  ~Tokens')
for (const { name, lines, tokens } of results) {
  console.log(`${name.padEnd(34)} ${String(lines).padStart(5)}  ${String(tokens).padStart(7)}`)
}
console.log(`\n${results.length} skills checked.`)

for (const warning of warnings) console.warn(`warning: ${warning}`)
if (errors.length) {
  for (const error of errors) console.error(`error: ${error}`)
  console.error(`\n${errors.length} error(s).`)
  process.exit(1)
}
console.log('All checks passed.')
