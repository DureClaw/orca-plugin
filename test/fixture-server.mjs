// A controlled stand-in for a DureClaw remote MCP endpoint, for tests and smoke checks only.
//
// It is NOT DureClaw and contains no DureClaw code. It speaks the same wire shape the
// public DureClaw MCP server documents for its remote mode: the legacy MCP HTTP+SSE
// transport (`GET /sse`, then `POST /message?sessionId=…`) guarded by a bearer token.
// Its "node" and "build" are canned text: nothing is built and no machine is contacted.
//
//   node test/fixture-server.mjs [port]     listens on 127.0.0.1 only
import http from 'node:http'
import { randomUUID } from 'node:crypto'
import { pathToFileURL } from 'node:url'

export const FIXTURE_TOKEN = 'fixture-token-not-a-secret'
export const FIXTURE_NODE = 'builder@FIXTURE-WIN'

const TOOLS = [
  {
    name: 'get_presence',
    description: 'FIXTURE: list the (fake) connected nodes.',
    inputSchema: { type: 'object', properties: {} }
  },
  {
    name: 'send_task',
    description: 'FIXTURE: accept a task for a (fake) node.',
    inputSchema: {
      type: 'object',
      properties: { to: { type: 'string' }, instructions: { type: 'string' } },
      required: ['instructions']
    }
  },
  {
    name: 'get_notifications',
    description: 'FIXTURE: return the canned result of a task.',
    inputSchema: { type: 'object', properties: { task_id: { type: 'string' } } }
  }
]

const text = (value) => ({ content: [{ type: 'text', text: value }] })

function answer(request, tasks) {
  const { method, params = {} } = request
  if (method === 'initialize') {
    return {
      protocolVersion: params.protocolVersion ?? '2024-11-05',
      capabilities: { tools: {} },
      serverInfo: { name: 'dureclaw-fixture', version: '0.0.0' }
    }
  }
  if (method === 'ping') {
    return {}
  }
  if (method === 'tools/list') {
    return { tools: TOOLS }
  }
  if (method === 'tools/call') {
    const args = params.arguments ?? {}
    if (params.name === 'get_presence') {
      return text(
        JSON.stringify({
          fixture: true,
          connected: true,
          agents: [{ name: FIXTURE_NODE, role: 'builder', machine: 'FIXTURE-WIN' }]
        })
      )
    }
    if (params.name === 'send_task') {
      const taskId = `fixture-${tasks.size + 1}`
      tasks.set(taskId, String(args.instructions ?? ''))
      return text(`FIXTURE task accepted (task_id: ${taskId}, to: ${args.to ?? 'broadcast'})`)
    }
    if (params.name === 'get_notifications') {
      const instructions = tasks.get(args.task_id)
      return text(
        JSON.stringify({
          fixture: true,
          notifications:
            instructions === undefined
              ? []
              : [
                  {
                    event: 'task.result',
                    task_id: args.task_id,
                    from: FIXTURE_NODE,
                    exit_code: 0,
                    output: `FIXTURE OUTPUT (nothing was run) for: ${instructions}`
                  }
                ]
        })
      )
    }
  }
  return undefined
}

/**
 * Starts the fixture on 127.0.0.1. `endpoint` overrides the address the `endpoint` event
 * announces, to test that the adapter refuses to post anywhere but the configured origin.
 */
export function startFixture({ port = 0, token = FIXTURE_TOKEN, endpoint } = {}) {
  const sessions = new Map()
  const tasks = new Map()
  const seen = { posts: 0, authorizedStreams: 0 }
  const allowed = (req) => !token || req.headers.authorization === `Bearer ${token}`
  const server = http.createServer((req, res) => {
    const url = new URL(req.url ?? '/', 'http://fixture')
    if (req.method === 'GET' && url.pathname === '/sse') {
      if (!allowed(req)) {
        res.writeHead(401, { 'content-type': 'application/json' }).end('{"error":"Unauthorized"}')
        return
      }
      seen.authorizedStreams += 1
      const id = randomUUID()
      sessions.set(id, res)
      req.on('close', () => sessions.delete(id))
      res.writeHead(200, { 'content-type': 'text/event-stream', 'cache-control': 'no-cache' })
      res.write(`event: endpoint\ndata: ${endpoint ?? `/message?sessionId=${id}`}\n\n`)
      return
    }
    if (req.method === 'POST' && url.pathname === '/message') {
      const stream = sessions.get(url.searchParams.get('sessionId') ?? '')
      if (!stream || !allowed(req)) {
        res.writeHead(stream ? 401 : 404).end()
        return
      }
      let body = ''
      req.on('data', (chunk) => (body += chunk))
      req.on('end', () => {
        seen.posts += 1
        res.writeHead(202).end('Accepted')
        const request = JSON.parse(body)
        if (request.id === undefined) {
          return
        }
        const result = answer(request, tasks)
        const reply =
          result === undefined
            ? { jsonrpc: '2.0', id: request.id, error: { code: -32601, message: 'Method not found' } }
            : { jsonrpc: '2.0', id: request.id, result }
        stream.write(`event: message\ndata: ${JSON.stringify(reply)}\n\n`)
      })
      return
    }
    res.writeHead(404).end()
  })
  return new Promise((resolve) => {
    server.listen(port, '127.0.0.1', () => {
      resolve({
        url: `http://127.0.0.1:${server.address().port}`,
        seen,
        dropStreams: () => sessions.forEach((stream) => stream.destroy()),
        close: () =>
          new Promise((done) => {
            server.closeAllConnections()
            server.close(done)
          })
      })
    })
  })
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const fixture = await startFixture({ port: Number(process.argv[2]) || 0 })
  console.log(`DureClaw FIXTURE endpoint (not a real server): ${fixture.url}/sse`)
  console.log(`token: ${FIXTURE_TOKEN}`)
}
