// DureClaw adapter for Orca: a stdio MCP server that forwards every message to the
// DureClaw remote MCP endpoint the user configured (legacy HTTP+SSE transport).
//
// This file is the readable source. `node scripts/build-manifest.mjs` embeds it as one
// line in orca-plugin.json, where Orca runs it with `node -e`. For that reason:
//   - every statement ends with `;`, comments are whole `//` lines only,
//   - strings use single quotes and never span lines,
//   - no dependencies: Node 18+ built-ins only.
const fs = require('fs');
const say = (message) => process.stderr.write('dureclaw-orca: ' + message + '\n');
const die = (message) => {
  say(message);
  process.exit(1);
};
// Once the stream is being opened, shutdown never calls process.exit() directly: with a
// stream or request still open that crashes Node 24 on Windows (exit code 0xC0000409)
// instead of reporting 0 or 1. quit() sets the exit code, aborts what is open and lets
// Node end by itself; its timer only fires if something still holds the process.
const stop = new AbortController();
let code;
const quit = (status, message) => {
  if (code === undefined) {
    code = process.exitCode = status;
    message && say(message);
    stop.abort();
    process.stdin.destroy();
    setTimeout(() => process.exit(code), 3000).unref();
  }
};
const env = process.env;
const file = env.DURECLAW_ORCA_CONFIG || require('path').join(require('os').homedir(), '.dureclaw', 'orca-plugin.json');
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
  say('warning: the token is sent over plain http to ' + sse.host + '; use a private network or https.');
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
    const response = await fetch(post, { method: 'POST', headers: { ...auth, 'content-type': 'application/json' }, body: line, signal: stop.signal });
    await response.arrayBuffer();
    if (!response.ok) {
      failure = 'HTTP ' + response.status;
    }
  } catch (error) {
    failure = error.message;
  }
  if (failure) {
    say('request failed: ' + failure);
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
}).on('close', () => chain.then(() => quit(0)));
const dispatch = (event, data) => {
  if (event === 'endpoint') {
    const target = new URL(data, sse);
    if (target.origin !== sse.origin) {
      return quit(1, 'the endpoint tried to redirect messages to another origin.');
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
  const timer = setTimeout(() => stop.abort(), 15000).unref();
  let response;
  try {
    response = await fetch(sse, { headers: { ...auth, accept: 'text/event-stream' }, signal: stop.signal });
  } catch (error) {
    return quit(1, 'cannot reach ' + sse.origin + ': ' + (error.cause ? error.cause.message : error.message));
  }
  if (!response.ok) {
    return quit(1, sse.origin + ' answered HTTP ' + response.status + (response.status === 401 ? ' (check the token)' : '') + '.');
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
  quit(1, 'the connection to ' + sse.origin + ' closed.');
})();
