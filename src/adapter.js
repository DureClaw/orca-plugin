// DureClaw adapter for Orca: a stdio MCP server that forwards every message to the
// DureClaw remote MCP endpoint the user configured (legacy HTTP+SSE transport).
//
// This file is the readable source. `node scripts/build-manifest.mjs` embeds it as one
// line in orca-plugin.json, where Orca runs it with `node -e`. For that reason:
//   - every statement ends with `;`, comments are whole `//` lines only,
//   - strings use single quotes and never span lines,
//   - no dependencies: Node 18+ built-ins only.
const fs = require('fs');
const os = require('os');
const path = require('path');
const die = (message) => {
  process.stderr.write('dureclaw-orca: ' + message + '\n');
  process.exit(1);
};
const env = process.env;
const file = env.DURECLAW_ORCA_CONFIG || path.join(os.homedir(), '.dureclaw', 'orca-plugin.json');
let config = {};
try {
  config = JSON.parse(fs.readFileSync(file, 'utf8'));
} catch (error) {
  if (error.code !== 'ENOENT') {
    die('cannot read ' + file + ': ' + error.message);
  }
}
const raw = env.DURECLAW_MCP_URL || config.url;
const token = env.DURECLAW_MCP_TOKEN || config.token || '';
if (!raw) {
  die('no endpoint configured. Set url in ' + file + ' (see the plugin README).');
}
let sse;
try {
  sse = new URL(raw);
} catch {
  die('the configured url is not a valid URL.');
}
if (!/^https?:$/.test(sse.protocol)) {
  die('the configured url must start with http:// or https://.');
}
if (sse.username || sse.password || sse.searchParams.has('token')) {
  die('do not put credentials in the url; use the token setting instead.');
}
if (sse.pathname === '/') {
  sse.pathname = '/sse';
}
if (token && sse.protocol === 'http:' && !/^(localhost|127\.|\[::1\])/.test(sse.host)) {
  process.stderr.write('dureclaw-orca: warning: the token is sent over plain http to ' + sse.host + '; use a private network or https.\n');
}
const auth = token ? { authorization: 'Bearer ' + token } : {};
const out = (message) => process.stdout.write(JSON.stringify(message) + '\n');
let post;
let ready;
const opened = new Promise((resolve) => {
  ready = resolve;
});
// Requests are posted one at a time, in the order the agent wrote them.
const forward = async (line) => {
  await opened;
  let failure = '';
  try {
    const response = await fetch(post, { method: 'POST', headers: { ...auth, 'content-type': 'application/json' }, body: line });
    await response.arrayBuffer();
    if (!response.ok) {
      failure = 'HTTP ' + response.status;
    }
  } catch (error) {
    failure = error.message;
  }
  if (failure) {
    process.stderr.write('dureclaw-orca: request failed: ' + failure + '\n');
    let id;
    try {
      id = JSON.parse(line).id;
    } catch {}
    if (id !== undefined) {
      out({ jsonrpc: '2.0', id, error: { code: -32000, message: 'DureClaw endpoint: ' + failure } });
    }
  }
};
let chain = Promise.resolve();
require('readline').createInterface({ input: process.stdin }).on('line', (line) => {
  if (line.trim()) {
    chain = chain.then(() => forward(line));
  }
}).on('close', () => chain.then(() => process.exit(0)));
const dispatch = (event, data) => {
  if (event === 'endpoint') {
    const target = new URL(data, sse);
    if (target.origin !== sse.origin) {
      die('the endpoint tried to redirect messages to another origin.');
    }
    post = target;
    ready();
  } else if (event === 'message' && data) {
    try {
      out(JSON.parse(data));
    } catch {}
  }
};
(async () => {
  const abort = new AbortController();
  const timer = setTimeout(() => abort.abort(), 15000);
  let response;
  try {
    response = await fetch(sse, { headers: { ...auth, accept: 'text/event-stream' }, signal: abort.signal });
  } catch (error) {
    die('cannot reach ' + sse.origin + ': ' + (error.cause ? error.cause.message : error.message));
  }
  if (!response.ok) {
    die(sse.origin + ' answered HTTP ' + response.status + (response.status === 401 ? ' (check the token)' : '') + '.');
  }
  opened.then(() => clearTimeout(timer));
  const decoder = new TextDecoder();
  let buffer = '';
  let event = 'message';
  let data = [];
  try {
    for await (const chunk of response.body) {
      buffer += decoder.decode(chunk, { stream: true });
      let end;
      while ((end = buffer.indexOf('\n')) >= 0) {
        const line = buffer.slice(0, end).replace(/\r$/, '');
        buffer = buffer.slice(end + 1);
        if (line === '') {
          dispatch(event, data.join('\n'));
          event = 'message';
          data = [];
        } else if (line.startsWith('event:')) {
          event = line.slice(6).trim();
        } else if (line.startsWith('data:')) {
          data.push(line.slice(5).replace(/^ /, ''));
        }
      }
    }
  } catch {}
  die('the connection to ' + sse.origin + ' closed.');
})();
