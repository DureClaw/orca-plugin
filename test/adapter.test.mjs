// Runs the adapter exactly as Orca does: `command` and `args` are read from orca-plugin.json.
// Everything here talks to the local fixture; no DureClaw server or device is involved.
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createInterface } from 'node:readline'
import { test } from 'node:test'
import { FIXTURE_NODE, FIXTURE_TOKEN, startFixture } from './fixture-server.mjs'

const manifest = JSON.parse(readFileSync(new URL('../orca-plugin.json', import.meta.url), 'utf8'))
const { command, args } = manifest.contributes.mcpServers[0]

function startAdapter(config, extraEnv = {}) {
  const dir = mkdtempSync(join(tmpdir(), 'dureclaw-orca-'))
  const file = join(dir, 'orca-plugin.json')
  if (config !== null) {
    writeFileSync(file, JSON.stringify(config))
  }
  // Why a bare env: the test must not pick up a real endpoint from the developer's shell.
  const child = spawn(command, args, {
    env: { PATH: process.env.PATH, DURECLAW_ORCA_CONFIG: file, ...extraEnv },
    stdio: ['pipe', 'pipe', 'pipe']
  })
  let stderr = ''
  child.stderr.on('data', (chunk) => (stderr += chunk))
  const waiting = new Map()
  createInterface({ input: child.stdout }).on('line', (line) => {
    const message = JSON.parse(line)
    waiting.get(message.id)?.(message)
  })
  let nextId = 1
  return {
    request(method, params) {
      const id = nextId++
      child.stdin.write(`${JSON.stringify({ jsonrpc: '2.0', id, method, params })}\n`)
      return new Promise((resolve) => waiting.set(id, resolve))
    },
    notify: (method) => child.stdin.write(`${JSON.stringify({ jsonrpc: '2.0', method })}\n`),
    exited: new Promise((resolve) => child.on('exit', (code) => resolve({ code, stderr }))),
    end: () => child.stdin.end()
  }
}

const toolText = (reply) => reply.result.content[0].text

test('forwards an MCP session to the configured endpoint and returns a task result', async () => {
  const fixture = await startFixture()
  const adapter = startAdapter({ url: fixture.url, token: FIXTURE_TOKEN })
  try {
    const init = await adapter.request('initialize', {
      protocolVersion: '2024-11-05',
      capabilities: {},
      clientInfo: { name: 'test', version: '0' }
    })
    assert.equal(init.result.serverInfo.name, 'dureclaw-fixture')
    adapter.notify('notifications/initialized')

    const tools = await adapter.request('tools/list', {})
    assert.deepEqual(
      tools.result.tools.map((tool) => tool.name),
      ['get_presence', 'send_task', 'get_notifications']
    )

    const presence = JSON.parse(toolText(await adapter.request('tools/call', { name: 'get_presence' })))
    assert.equal(presence.agents[0].name, FIXTURE_NODE)

    const sent = toolText(
      await adapter.request('tools/call', {
        name: 'send_task',
        arguments: { to: FIXTURE_NODE, instructions: 'dotnet build sample.sln' }
      })
    )
    const taskId = /task_id: ([\w-]+)/.exec(sent)[1]
    const result = JSON.parse(
      toolText(
        await adapter.request('tools/call', { name: 'get_notifications', arguments: { task_id: taskId } })
      )
    )
    assert.equal(result.notifications[0].exit_code, 0)
    assert.match(result.notifications[0].output, /dotnet build sample\.sln/)

    adapter.end()
    assert.equal((await adapter.exited).code, 0)
  } finally {
    await fixture.close()
  }
})

test('environment variables override the config file', async () => {
  const fixture = await startFixture()
  const adapter = startAdapter(
    { url: 'http://127.0.0.1:9', token: 'wrong' },
    { DURECLAW_MCP_URL: `${fixture.url}/sse`, DURECLAW_MCP_TOKEN: FIXTURE_TOKEN }
  )
  try {
    const tools = await adapter.request('tools/list', {})
    assert.equal(tools.result.tools.length, 3)
    adapter.end()
    assert.equal((await adapter.exited).code, 0)
  } finally {
    await fixture.close()
  }
})

test('exits with a clear message when nothing is configured', async () => {
  const { code, stderr } = await startAdapter(null).exited
  assert.equal(code, 1)
  assert.match(stderr, /no endpoint configured/)
})

test('exits with a clear message when the token is wrong', async () => {
  const fixture = await startFixture()
  try {
    const { code, stderr } = await startAdapter({ url: fixture.url, token: 'nope' }).exited
    assert.equal(code, 1)
    assert.match(stderr, /HTTP 401 \(check the token\)/)
    assert.equal(fixture.seen.authorizedStreams, 0)
  } finally {
    await fixture.close()
  }
})

test('refuses credentials inside the url', async () => {
  for (const url of ['http://user:pw@127.0.0.1:9', 'http://127.0.0.1:9/sse?token=abc']) {
    const { code, stderr } = await startAdapter({ url }).exited
    assert.equal(code, 1)
    assert.match(stderr, /do not put credentials in the url/)
  }
})

test('never posts (or sends the token) to an origin other than the configured one', async () => {
  const other = await startFixture()
  const fixture = await startFixture({ endpoint: `${other.url}/message?sessionId=x` })
  try {
    const adapter = startAdapter({ url: fixture.url, token: FIXTURE_TOKEN })
    adapter.notify('notifications/initialized')
    const { code, stderr } = await adapter.exited
    assert.equal(code, 1)
    assert.match(stderr, /another origin/)
    assert.equal(other.seen.posts, 0)
  } finally {
    await fixture.close()
    await other.close()
  }
})

test('answers a request with a JSON-RPC error when the endpoint rejects it', async () => {
  const fixture = await startFixture({ endpoint: '/message?sessionId=unknown' })
  try {
    const adapter = startAdapter({ url: fixture.url, token: FIXTURE_TOKEN })
    const reply = await adapter.request('tools/list', {})
    assert.equal(reply.error.code, -32000)
    assert.match(reply.error.message, /HTTP 404/)
    adapter.end()
    assert.equal((await adapter.exited).code, 0)
  } finally {
    await fixture.close()
  }
})

test('exits when the endpoint drops the stream, so the agent can restart it', async () => {
  const fixture = await startFixture()
  try {
    const adapter = startAdapter({ url: fixture.url, token: FIXTURE_TOKEN })
    await adapter.request('tools/list', {})
    fixture.dropStreams()
    const { code, stderr } = await adapter.exited
    assert.equal(code, 1)
    assert.match(stderr, /closed/)
  } finally {
    await fixture.close()
  }
})
