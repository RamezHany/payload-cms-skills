#!/usr/bin/env node
// Stdio MCP server for this skills library. Node.js built-ins only.
// Logs go to stderr. Stdout is newline-delimited JSON-RPC and nothing else.

import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

// LIBRARY_MCP_ROOT lets the regression tests run the same server against fixtures.
const ROOT = process.env.LIBRARY_MCP_ROOT
  ? resolve(process.env.LIBRARY_MCP_ROOT)
  : resolve(dirname(fileURLToPath(import.meta.url)), '..')
const SKILLS_DIR = join(ROOT, 'skills')
const SUPPORTED_PROTOCOLS = ['2025-03-26', '2024-11-05']
const SERVER_INFO = { name: 'payload-cms-skills', version: '1.3.1' }

// Invalid tool names and malformed arguments are protocol errors (-32602).
// A failure while reading a skill or reference stays a tool result with isError.
class InvalidParamsError extends Error {}

const TOOLS = [
  {
    name: 'list_skills',
    description: 'List every skill in this repository with its description. Call this before read_skill.',
    inputSchema: { type: 'object', properties: {}, additionalProperties: false },
  },
  {
    name: 'read_skill',
    description: 'Read one skill SKILL.md by its folder name, plus the reference filenames it ships.',
    inputSchema: {
      type: 'object',
      properties: {
        name: { type: 'string', description: 'Skill folder name, for example payload-live-preview.' },
      },
      required: ['name'],
      additionalProperties: false,
    },
  },
  {
    name: 'read_reference',
    description: 'Read one references/*.md file from a skill. The file argument is the basename, not a path.',
    inputSchema: {
      type: 'object',
      properties: {
        name: { type: 'string', description: 'Skill folder name.' },
        file: { type: 'string', description: 'Reference basename, for example licenses.md.' },
      },
      required: ['name', 'file'],
      additionalProperties: false,
    },
  },
]

function parseFrontmatter(text) {
  if (!text.startsWith('---\n')) return ''
  const end = text.indexOf('\n---\n', 4)
  if (end === -1) return ''
  for (const line of text.slice(4, end).split('\n')) {
    const match = line.match(/^description:\s*(.*)$/)
    if (match) {
      const value = match[1].trim()
      if (value.startsWith('"') && value.endsWith('"')) return value.slice(1, -1)
      return value
    }
  }
  return ''
}

function skillNames() {
  return readdirSync(SKILLS_DIR)
    .filter((entry) => {
      const dir = join(SKILLS_DIR, entry)
      try {
        // statSync throws on a dangling symlink, and a work-in-progress folder
        // may not have a SKILL.md yet. Keep only real skill directories.
        return statSync(dir).isDirectory() && existsSync(join(dir, 'SKILL.md'))
      } catch {
        return false
      }
    })
    .sort()
}

function assertSkill(name) {
  if (typeof name !== 'string' || !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(name)) {
    throw new InvalidParamsError('Skill name must be a lowercase folder name.')
  }
  const dir = join(SKILLS_DIR, name)
  if (!existsSync(join(dir, 'SKILL.md'))) throw new Error(`Unknown skill: ${name}`)
  return dir
}

function listSkills() {
  return skillNames()
    .map((name) => {
      try {
        const text = readFileSync(join(SKILLS_DIR, name, 'SKILL.md'), 'utf8').replace(/\r\n/g, '\n')
        return `${name}: ${parseFrontmatter(text)}`
      } catch {
        // A folder can vanish or lose SKILL.md between skillNames() and here.
        // Skip that one skill instead of failing the whole list.
        return null
      }
    })
    .filter((line) => line !== null)
    .join('\n')
}

function readSkill(name) {
  const dir = assertSkill(name)
  const body = readFileSync(join(dir, 'SKILL.md'), 'utf8').replace(/\r\n/g, '\n')
  const referencesDir = join(dir, 'references')
  const references = existsSync(referencesDir)
    ? readdirSync(referencesDir).filter((file) => file.endsWith('.md')).sort()
    : []
  const listing = references.length ? references.join(', ') : 'none'
  return `${body}\n\nReference files: ${listing}\nRead one with read_reference name=${name} file=<basename>.`
}

function readReference(name, file) {
  if (typeof file !== 'string' || !/^[a-z0-9-]+\.md$/.test(file)) {
    throw new InvalidParamsError('File must be a basename such as licenses.md.')
  }
  const dir = assertSkill(name)
  const path = join(dir, 'references', file)
  if (!existsSync(path)) throw new Error(`No reference ${file} on ${name}.`)
  return readFileSync(path, 'utf8').replace(/\r\n/g, '\n')
}

function callTool(name, args) {
  switch (name) {
    case 'list_skills':
      return listSkills()
    case 'read_skill':
      return readSkill(args.name)
    case 'read_reference':
      return readReference(args.name, args.file)
    default: {
      const unhandled = name
      throw new InvalidParamsError(`Unknown tool: ${String(unhandled)}`)
    }
  }
}

function send(message) {
  process.stdout.write(`${JSON.stringify(message)}\n`)
}

function invalidRequest() {
  return { jsonrpc: '2.0', id: null, error: { code: -32600, message: 'Invalid Request' } }
}

function responseFor(message) {
  // Anything that is not a JSON-RPC 2.0 request object is an Invalid Request.
  // It still needs a reply, even when it has no id, so a client never waits.
  if (!message || typeof message !== 'object' || Array.isArray(message) || message.jsonrpc !== '2.0') {
    return invalidRequest()
  }
  if (message.id === undefined || message.id === null) return null // notification: no reply

  const { id, method, params } = message
  if (method === 'initialize') {
    const requested = params?.protocolVersion
    const protocolVersion = SUPPORTED_PROTOCOLS.includes(requested) ? requested : SUPPORTED_PROTOCOLS[0]
    return {
      jsonrpc: '2.0',
      id,
      result: { protocolVersion, capabilities: { tools: {} }, serverInfo: SERVER_INFO },
    }
  }
  if (method === 'ping') return { jsonrpc: '2.0', id, result: {} }
  if (method === 'tools/list') return { jsonrpc: '2.0', id, result: { tools: TOOLS } }
  if (method === 'tools/call') {
    try {
      const text = callTool(params?.name, params?.arguments ?? {})
      return { jsonrpc: '2.0', id, result: { content: [{ type: 'text', text }] } }
    } catch (error) {
      if (error instanceof InvalidParamsError) {
        return { jsonrpc: '2.0', id, error: { code: -32602, message: error.message } }
      }
      const text = error instanceof Error ? error.message : 'Tool failed'
      return { jsonrpc: '2.0', id, result: { content: [{ type: 'text', text }], isError: true } }
    }
  }
  return { jsonrpc: '2.0', id, error: { code: -32601, message: `Method not found: ${String(method)}` } }
}

function handle(message) {
  // A batch is an array (2025-03-26 requires batch support). Answer each entry
  // and send the responses as one array. A batch of only notifications gets no
  // reply, but an empty array is one Invalid Request object, not silence.
  if (Array.isArray(message)) {
    if (message.length === 0) {
      send(invalidRequest())
      return
    }
    const responses = message.map((entry) => responseFor(entry)).filter((response) => response !== null)
    if (responses.length > 0) send(responses)
    return
  }
  const response = responseFor(message)
  if (response !== null) send(response)
}

let buffer = ''
process.stdin.setEncoding('utf8')
process.stdin.on('data', (chunk) => {
  buffer += chunk
  let newline = buffer.indexOf('\n')
  while (newline !== -1) {
    const line = buffer.slice(0, newline).replace(/\r$/, '')
    buffer = buffer.slice(newline + 1)
    if (line.trim()) {
      try {
        handle(JSON.parse(line))
      } catch {
        process.stderr.write('library-mcp: sent a parse error for a line that was not JSON\n')
        send({ jsonrpc: '2.0', id: null, error: { code: -32700, message: 'Parse error' } })
      }
    }
    newline = buffer.indexOf('\n')
  }
})
