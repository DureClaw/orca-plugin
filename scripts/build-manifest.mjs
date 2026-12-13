#!/usr/bin/env node
// Embeds src/adapter.js into orca-plugin.json as the one-line `node -e` argument.
// Orca passes a plugin's MCP command through unchanged and has no "plugin folder"
// variable, so the adapter has to travel inside the manifest itself.
//
//   node scripts/build-manifest.mjs           rewrite orca-plugin.json
//   node scripts/build-manifest.mjs --check   fail when it is out of date
import { readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const root = new URL('..', import.meta.url)
const manifestPath = fileURLToPath(new URL('orca-plugin.json', root))
const source = readFileSync(new URL('src/adapter.js', root), 'utf8')

// Orca limits: one argument is at most 4096 characters and a single line.
const ARG_LIMIT = 4096

export function oneLine(text) {
  const lines = text
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line !== '' && !line.startsWith('//'))
  for (const line of lines) {
    if (line.includes('`')) {
      throw new Error(`template literals are not allowed in the adapter: ${line}`)
    }
    if (!/[;{}(,:]$/.test(line) && !/^[})]/.test(line)) {
      throw new Error(`adapter line must end a statement or open a block: ${line}`)
    }
  }
  return lines.join(' ')
}

const script = oneLine(source)
if (script.length > ARG_LIMIT) {
  throw new Error(`adapter is ${script.length} characters; Orca allows ${ARG_LIMIT} per argument`)
}

const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'))
const server = manifest.contributes.mcpServers.find((entry) => entry.name === 'dureclaw')
const current = server.args?.[1]
server.args = ['-e', script]
const next = `${JSON.stringify(manifest, null, 2)}\n`

if (process.argv.includes('--check')) {
  if (current !== script || readFileSync(manifestPath, 'utf8') !== next) {
    console.error('orca-plugin.json is out of date: run `node scripts/build-manifest.mjs`.')
    process.exit(1)
  }
  console.log(`orca-plugin.json is up to date (adapter: ${script.length}/${ARG_LIMIT} characters).`)
} else {
  writeFileSync(manifestPath, next)
  console.log(`wrote orca-plugin.json (adapter: ${script.length}/${ARG_LIMIT} characters).`)
}
