# DureClaw for Orca

**DureClaw connects your computers to the coding tool you already use, not only to Claude.
In [Orca](https://github.com/stablyai/orca), this plugin is the native way in:** it connects
the agents Orca launches to your own [DureClaw](https://dureclaw.baryon.ai) devices.

Where DureClaw plugs in, by kind of connection:

- **Orca, native plugin (this repository).** Installed from Orca; every agent Orca launches
  gets the `dureclaw` tools.
- **Other coding tools, over MCP (set up in each tool).** The
  [DureClaw README](https://github.com/DureClaw/dureclaw#readme) documents the setup for
  Codex, Cursor, VS Code, Gemini CLI (as an extension) and Claude Code (as a plugin), and the
  same MCP server works in other MCP-compatible coding tools. Those setups are DureClaw's
  own; this plugin neither installs nor tests them.
- **Agent Skills (instructions only).** DureClaw also ships `SKILL.md` files that tell an
  agent when and how to use the bus. Installing the skills alone does not connect a tool to
  your devices; that needs one of the two connections above.

The plugin adds one MCP server, `dureclaw`, to Orca. It forwards the agent's MCP messages to
the DureClaw remote MCP endpoint **you** configure, so an agent in Orca can list your nodes,
send one of them a task (for example a build on your Windows PC) and read the result back.

[한국어 빠른 시작](README.ko.md)

> **Status: 0.1.0, early.** Verified with Orca on macOS against a local test fixture, and end
> to end against a real DureClaw server: an Orca-launched agent sent a build to a physical
> Windows PC through this plugin and the result came back. Installing from GitHub with
> `orca plugin install` has not been verified yet. See
> [Compatibility](#compatibility-what-was-and-was-not-verified).

## What it does and does not do

- It does **not** install, start, expose or reconfigure a DureClaw server or node. You bring an
  endpoint that already runs.
- It ships **no** address and **no** credential. Nothing connects anywhere until you write a
  config file.
- It installs nothing: no `npx`, no downloads, no dependencies. It needs `node` already on the
  `PATH` of the machine that runs Orca's agents.

## Prerequisites

| You need | Notes |
| --- | --- |
| Orca 1.4.276 or newer | The first release that reads plugin MCP servers. |
| Node.js 18 or newer on the Orca host's `PATH` | `node --version`. The plugin runs `node`; it does not install it. |
| A running DureClaw server with its **remote MCP (SSE) endpoint** enabled | Default port 4001, path `/sse`. Set it up with the [DureClaw docs](https://dureclaw.baryon.ai). |
| The endpoint reachable from the Orca host | Same machine, LAN, or a private network such as Tailscale. |
| The server secret, if your server has one | The value DureClaw calls `OAH_SECRET`. |
| At least one connected node | For the demo below: a Windows PC running the DureClaw agent. |

Check the endpoint from the Orca host before you touch Orca (replace the placeholders):

```sh
curl http://<your-server>:4001/health
# {"status":"ok", ..., "transport":"sse", "connected":true, "endpoints":{"sse":"/sse","message":"/message"}}
```

`"connected": true` means the endpoint has joined your DureClaw bus. With `false`, tools answer
but tasks go nowhere: fix the server side first.

## 1. Install

```sh
orca plugin install DureClaw/orca-plugin-dureclaw
```

Orca refuses the first time and prints what the plugin would be granted: one MCP server named
`dureclaw`, started with `node -e …`. Read it, then run the command it prints with
`--approve <fingerprint>`. You can also install from **Settings → Plugins**.

## 2. Configure your endpoint

Create `~/.dureclaw/orca-plugin.json` on the machine that runs Orca's agents
(`%USERPROFILE%\.dureclaw\orca-plugin.json` on Windows):

```json
{
  "url": "http://<your-server>:4001",
  "token": "<your server secret>"
}
```

```sh
chmod 600 ~/.dureclaw/orca-plugin.json
```

- `url`: your endpoint. A bare origin gets `/sse` appended; a full `…/sse` URL is used as is.
- `token`: optional. Sent as `Authorization: Bearer …` to that origin only. Leave it out when
  your server has no secret.

Environment variables override the file when the agent's environment carries them:
`DURECLAW_MCP_URL`, `DURECLAW_MCP_TOKEN`, and `DURECLAW_ORCA_CONFIG` (another path for the
file). Orca decides what environment an agent gets, so the file is the dependable way.

Changes apply to **new** agent sessions.

## 3. Verify the connection and your node

1. In Orca, open **Settings → MCP servers**. `dureclaw` is listed under **From plugins**
   (`orca mcp list` shows it too). A row that says **Command not found** means `node` is not on
   the `PATH`.
2. Start a new agent and ask:

   > Call the dureclaw `get_presence` tool and show me the raw result.

   You should see `"connected": true` and your node in `agents`, for example
   `builder@MY-WINDOWS-PC`. If the list is empty, the node is not connected to your DureClaw
   server: fix that on the node, not here.

## 4. First demo: a sample build on your Windows node

Use a throwaway project so nothing of value is touched. Ask the agent (use the node name from
step 3):

> Use the dureclaw tools. Send a task to `builder@MY-WINDOWS-PC` with these instructions:
> "In a new empty folder under %TEMP%, run `dotnet new console -o dureclaw-sample` and then
> `dotnet build dureclaw-sample`. Report the exit code and the last 20 lines of output."
> Then poll `get_notifications` with the returned task_id until the task finishes, and show me
> the result.

The agent calls `send_task`, gets a `task_id`, and reads the node's result through
`get_notifications`. Any small build your node already has tools for works the same way
(`cargo build`, `npm run build`, `msbuild`). How the node carries out the instructions, and
what its result looks like, is decided by DureClaw and the node, not by this plugin.

A task runs with the node's own permissions on that machine. Send tasks only to machines you
own or are allowed to use.

## Optional: DureClaw Enterprise

This plugin is free and open source (MIT). It has no paid tier, licence check, tracking or
limit of its own, and nothing in it changes with the DureClaw plan you use.

The DureClaw server you connect it to has its own terms. Its Personal edition is free for one
person on up to 2 computers connected at the same time, including the server. Connecting 3 or
more computers at the same time, or use by an organisation (several people sharing one
server), needs DureClaw Enterprise. If that is your situation, the official page has the
details: [compare DureClaw Personal and Enterprise](https://dureclaw.baryon.ai/pricing/) (in
Korean).

## Permissions

What Orca shows before you approve, and what it means:

- **Execution level `declarative`**, the lowest level that can add an MCP server. No worker, no
  panel, no hooks, and **no capabilities**: the plugin cannot read your workspaces, terminals,
  agents or secrets through Orca.
- **One MCP server, `dureclaw`**, started as `node -e <script>`. The script is
  [`src/adapter.js`](src/adapter.js), embedded in the manifest as one line (about 3.9 KB).

The adapter is an ordinary process started by each agent, with your user's permissions like any
command MCP server; Orca does not sandbox it. It:

- reads one file (`~/.dureclaw/orca-plugin.json`, or `DURECLAW_ORCA_CONFIG`) and the three
  environment variables above;
- opens connections only to the origin in your `url`, and refuses to post anywhere else even if
  the endpoint asks it to;
- writes no files, listens on no port, starts no other program, and contacts nothing else.

Once connected, the agent can use every tool your DureClaw endpoint offers, including sending
tasks to your nodes. In **Settings → MCP servers** you choose which agents and workspaces get
the server; turn it off where you don't want it.

**Your token.** The DureClaw server secret is a powerful credential: it is the one an
orchestrator uses. Keep the config file private (`chmod 600`), and remember that DureClaw's
default endpoint is plain `http`, so the token crosses the network unencrypted. Use it on the
same machine or over a private network (Tailscale, WireGuard), or put the endpoint behind TLS.
The adapter warns on stderr when it sends a token over plain http to another machine.

## Troubleshooting

The adapter writes one line to stderr and exits; the agent shows it as the server's startup
error (in Claude Code: `/mcp`). You can also run it by hand:
`node -e "$(node -p 'require("./orca-plugin.json").contributes.mcpServers[0].args[1]')"`.

| Message or symptom | Cause and fix |
| --- | --- |
| `no endpoint configured` | No config file. Do step 2 on the machine that runs the agent. |
| `cannot read …/orca-plugin.json` | The file is not valid JSON, or not readable. |
| `answered HTTP 401 (check the token)` | Wrong or missing `token`. |
| `do not put credentials in the url` | Move the secret from `?token=` or `user:pass@` into `token`. |
| `cannot reach http://…: …` | Wrong address, server down, firewall, or VPN off. Try the `curl …/health` check from the Orca host. |
| `cannot reach …: This operation was aborted` | The server accepted the connection but sent nothing for 15 s. Seen when the public DureClaw MCP server ran under an old Bun (1.0.25), which did not flush the event stream; update Bun on the server. |
| `the connection to … closed` | The server went away. The session cannot be resumed; start a new agent session. |
| `Command not found` on the server's row in Orca | `node` is not on the `PATH` Orca's agents get. |
| Tools work, but `get_presence` shows `"connected": false` or no agents | Server side: the endpoint has not joined the bus, or no node is connected. |
| The agent has no `dureclaw` tools | Server switched off for that agent or workspace in Settings → MCP servers, or the session started before you installed or configured the plugin. |

## Compatibility: what was and was not verified

Why an adapter instead of a plain `url`: Orca's plugin MCP servers accept a fixed Streamable
HTTP `url` with no headers, or a fixed `command`. DureClaw's remote endpoint speaks the older
MCP HTTP+SSE transport (`GET /sse`, `POST /message`), expects a bearer token, and lives at an
address only you know. A fixed `url` cannot express any of the three, so the plugin contributes
a `command` that reads your config and bridges stdio to that endpoint. Orca also has no
"plugin folder" variable for commands, which is why the adapter is embedded in the manifest.

| Check | Result |
| --- | --- |
| `orca plugin validate` (Orca 1.4.309, macOS) | Passes; `declarative`, no capabilities. |
| Install path: `orca plugin dev load` + approval, server listed by `orca mcp list` | Verified on Orca 1.4.309, macOS. |
| An Orca-launched agent (Claude Code terminal) calling `get_presence`, `send_task`, `get_notifications` through the plugin | Verified against the **local fixture** in [`test/`](test/fixture-server.mjs). The fixture returns canned text; nothing was built. |
| Wire compatibility with the public DureClaw MCP server (`@dureclaw/mcp` 0.5.9, SSE mode, on loopback, **no bus**) | Verified: bearer auth, handshake, tool list and tool calls pass through. Rejected token reported as 401. |
| A real DureClaw server with nodes attached | Verified with Orca 1.4.308 on macOS, plugin loaded as a development folder: an Orca-launched Claude Code agent called `get_presence` through the plugin and got the real connected nodes, including a physical Windows PC. |
| A real build on a real Windows node, result back in Orca | Verified on a physical Windows 11 x64 PC running the DureClaw agent with Node 24.15.0. The agent in Orca sent one task with `send_task`; the PC fetched this repository at the tested commit into a new temporary folder, rebuilt `orca-plugin.json` with `node scripts/build-manifest.mjs` (byte-identical to the committed file), ran the adapter tests (8 of 8 pass) and removed the folder. `get_notifications` reported the finished task in Orca. Limit: `get_notifications` shortens long output, so the complete output and exit code were read from the DureClaw server's task record. |
| Adapter shutdown on Windows with Node 24 | Fixed and covered. On Node 24.15.0 on Windows, 0.1.0 as first merged exited with `0xC0000409` instead of `0` or `1` when it stopped after forwarding a request; the adapter no longer calls `process.exit()` with a stream open. CI runs Node 18, 22, 24 and 24.15.0 on Windows. |
| `orca plugin install DureClaw/orca-plugin-dureclaw` from GitHub | **Not verified.** Only the development-folder path was exercised. |
| Orca on Windows or Linux as the host | Not verified in Orca. The adapter's own tests run on Linux, macOS and Windows in CI. |
| Agents other than Claude Code | Not verified. Orca hands every agent the same command. |
| Streamable HTTP DureClaw endpoints | Not supported; none is documented today. |

Known limits: no reconnect (a dropped stream ends the session), one endpoint per Orca host
user, and the token lives in a plain file.

## Development

```sh
node scripts/build-manifest.mjs          # after editing src/adapter.js
node scripts/build-manifest.mjs --check  # CI: manifest embeds the current adapter
node --test test/adapter.test.mjs        # runs the manifest's command against the local fixture
orca plugin validate .
```

`test/fixture-server.mjs` is a stand-in written for these tests. It listens on `127.0.0.1`
only and is not DureClaw.

## License

[MIT](LICENSE) for this plugin. It contains no DureClaw server code. The DureClaw server,
agents and installers are separate software under their own terms: see
<https://dureclaw.baryon.ai/terms/>.
