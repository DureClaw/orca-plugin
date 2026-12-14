# DureClaw for Orca

Run a build on another computer from the coding tool you already use. The
[Orca](https://github.com/stablyai/orca) plugin connects Orca-launched coding agents to your
[DureClaw](https://dureclaw.baryon.ai/) devices, so you can send a task and read the result back.

[한국어](README.ko.md)

## Start here

- **Orca** — install DureClaw v0.1.0 from **Settings → Plugins → Community**, then
  [configure the plugin](docs/setup.md#orca). [Orca Community listing](https://orca.dev/plugins/dureclaw/orca-plugin-dureclaw)
- **Codex** — [register the DureClaw MCP server](docs/setup.md#codex). Codex can connect
  independently of Orca and Claude Code.

### Connect a remote computer

1. **Join the same tailnet.** Install Tailscale on the **DureClaw Server** and every remote
   computer. If your coding tool runs on another machine, give it access to the server over
   that same private network. This walkthrough uses Tailscale. DureClaw also documents
   Headscale. [Network and server setup](docs/setup.md#1-connect-the-private-network)
2. **Install the DureClaw Agent on each remote computer.** This separate Agent runs the
   build. Use the official Windows node installer or the guide for your OS, set the server
   node address with its Tailscale IP or hostname, and check that the Agent connects to the
   DureClaw Server bus. [Remote Agent setup](docs/setup.md#2-install-the-remote-agent)
3. **Connect your coding tool and check presence.** The Orca plugin runs on the Orca machine
   and connects to the server over its separate remote MCP address (default port 4001,
   `/sse`). Then start a fresh session and check for your node.
   [Client setup and first build](docs/setup.md#3-connect-your-coding-tool)

The [installation guide](docs/setup.md) walks through each check, from network reachability
to seeing the result of a Windows build.

## OS and platform considerations

Choose the right server and worker packages for your machines before setting up the fleet
(details and full binary matrices in
[OS and platform considerations](docs/setup.md#os-and-platform-considerations)):

- **Server OS (macOS / Windows / Linux):** v0.5.7 publishes prebuilt server binaries for
  macOS Apple Silicon, Windows x64, and Linux x86_64/arm64 (plus unsigned macOS `.dmg` and
  Windows x64 tray installers). **Intel Mac** and **Windows ARM64** have no v0.5.7 prebuilt
  server archive—use Docker on Intel Mac. Bind the server privately with `OAH_BIND_IP`, bind
  the separate Bun SSE service (`:4001`) with `--host`, use a current Bun release for SSE,
  and keep server sleep disabled (dropped SSE streams require a new Orca session).
  [Server OS guide](docs/setup.md#server-os-considerations)
- **Worker Agent OS (Windows / macOS / Linux):** v0.5.7 publishes native Agent binaries for
  Windows x64 (installer or standalone `.exe`), macOS Apple Silicon and Intel, and Linux
  x64/arm64 (with JS/Python fallbacks on 32-bit ARM). **Windows ARM64** has no native
  `oah-agent` binary—use `agent.ps1` with ARM64 Node.js or x64 emulation. Workers connect
  outbound only (no inbound firewall ports), reconnect automatically after sleep, and need
  build toolchains plus a coding backend on `PATH` for natural-language tasks.
  [Worker Agent OS guide](docs/setup.md#worker-agent-os-and-platform-considerations)
- **Cross-OS routing & verification:** `[SHELL]` uses `cmd.exe /c` on Windows and `sh -c` on
  macOS/Linux. Always inspect `os`, `arch`, and `capabilities` via `get_presence` and pass
  an explicit `to` target in `send_task` when multiple OSes share a role such as `builder`.
  [Cross-OS routing](docs/setup.md#cross-os-routing-and-verification)

## Other coding tools

MCP setup is documented for Codex, Cursor, and VS Code, alongside a Gemini CLI extension
and a Claude Code plugin. Other MCP-compatible tools can use DureClaw through their own
setup. Optional Agent Skills (`SKILL.md`) explain how to use the bus once MCP is
connected. [DureClaw README](https://github.com/DureClaw/dureclaw/blob/main/README.md)

## Orca compatibility

Orca Community v0.1.0 installed cleanly on macOS with Orca 1.4.309 and registered the
`dureclaw` MCP server. Use the [connection check](docs/setup.md#4-check-the-connection-and-node)
to verify live authentication and presence with your own server. A separate
development-plugin run verified task delivery and a successful build on a physical
Windows PC. [Verification details](#compatibility-what-was-and-was-not-verified)

## Permissions

What Orca shows before you approve, and what it means:

- **Execution level `declarative`**, the lowest level that can add an MCP server. No worker, no
  panel, no hooks, and **no capabilities**: the plugin cannot read your workspaces, terminals,
  agents or secrets through Orca.
- **One MCP server, `dureclaw`**, started as `node -e <script>`. The script is
  [`src/adapter.js`](src/adapter.js), embedded in the manifest as one line (about 3.9 KB).

The adapter is an ordinary process started by each agent, with your user's permissions like any
command MCP server; Orca does not sandbox it. It:

- reads the [local configuration file and environment variables](docs/setup.md#orca);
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
| `no endpoint configured` | No config file. Set up the [Orca config file](docs/setup.md#orca) on the machine that runs the agent. |
| `cannot read …/orca-plugin.json` | The file is not valid JSON, or not readable. |
| `answered HTTP 401 (check the token)` | Wrong or missing `token`. |
| `do not put credentials in the url` | Move the secret from `?token=` or `user:pass@` into `token`. |
| `cannot reach http://…: …` | Wrong address, server down, firewall, or VPN off. Run the [health check](docs/setup.md#orca) from the Orca host. |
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
| Community catalog install of v0.1.0 (Orca 1.4.309, macOS) | Verified from a clean plugin state. The installed plugin appeared in `orca plugin list` and registered `dureclaw` in `orca mcp list`. Live authentication is a separate check. |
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
