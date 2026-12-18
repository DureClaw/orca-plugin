<div align="center">

<img src="assets/icon.png" alt="DureClaw icon" width="76" height="76" />

# DureClaw for Orca

**Dispatch builds, tests, and shell tasks to your Windows, macOS, Linux, and browser nodes—from Orca agents or stateless REST calls.**

[![Orca Plugin](https://img.shields.io/badge/Orca_Plugin-v0.1.0-0284c7?style=flat-square)](https://orca.dev/plugins/dureclaw/orca-plugin-dureclaw)
[![Execution](https://img.shields.io/badge/execution-declarative-0f766e?style=flat-square)](#security--permissions)
[![Capabilities](https://img.shields.io/badge/capabilities-none-15803d?style=flat-square)](#security--permissions)
[![Node](https://img.shields.io/badge/node-%3E%3D18-334155?style=flat-square)](#development)
[![License: MIT](https://img.shields.io/badge/license-MIT-475569?style=flat-square)](LICENSE)

[Quick Start](#quick-start) · [Direct REST API](#option-b--direct-rest-api-skill) · [Architecture](#architecture) · [Security](#security--permissions) · [Troubleshooting](#troubleshooting) · [한국어](README.ko.md)

<br />

<img src="assets/cover.png" alt="DureClaw for Orca: remote MCP SSE bridge and direct Phoenix REST API dispatching targeted tasks to Windows, macOS, and Linux fleet nodes." width="100%" />

</div>

---

## Why DureClaw for Orca?

Your coding agent runs on one machine, while real builds live across many: a Windows PC with Visual Studio and `.NET`, an Apple Silicon Mac with Xcode, a Linux GPU box, or a logged-in Chrome browser.

This repository ships **two ways** to reach your private [DureClaw](https://dureclaw.baryon.ai/) fleet:

1. **Orca Remote MCP Plugin** ([`orca-plugin.json`](orca-plugin.json)) — A `declarative` plugin with **zero Orca host capabilities** that adds the `dureclaw` MCP server to Orca-launched agents.
2. **Direct Phoenix REST Skill** ([`skills/dureclaw-direct/SKILL.md`](skills/dureclaw-direct/SKILL.md)) — A cross-platform Agent Skill for **Windows (PowerShell), macOS, and Linux** that calls the master REST API directly, with no MCP daemon and no bot relay.

---

## Architecture

```mermaid
flowchart TB
  Agent["Orca Agent · Shell · CI"]

  subgraph Paths["Dispatch Path"]
    direction LR
    MCP["Path A · Orca MCP Plugin\nNode stdio-to-SSE bridge → :4001/sse"]
    REST["Path B · dureclaw-direct Skill\nPowerShell / curl → :4000/api"]
  end

  Bus["DureClaw Master Bus\nPrivate Tailscale / Headscale network"]

  subgraph Fleet["Private Fleet Nodes (outbound-only)"]
    direction LR
    Win["builder@win-pc\nWindows x64 · .NET / MSVC"]
    Mac["builder@mac-box\nmacOS arm64 · Xcode"]
    Lin["tester@gpu-node\nLinux · Docker / CUDA"]
  end

  Agent -->|MCP tools| MCP
  Agent -->|no redirects · 10s timeout| REST
  MCP -->|Bearer token| Bus
  REST -->|OAH_SECRET / node token| Bus
  Bus -->|explicit to| Win
  Bus -->|explicit to| Mac
  Bus -->|explicit to| Lin
```

### Orca MCP Plugin vs. Direct REST Skill

| Dimension | Orca MCP Plugin | Direct REST Skill |
| --- | --- | --- |
| **Extra process** | Spawns a zero-dependency `node` stdio bridge per session | None — native PowerShell or `curl` |
| **Server ports** | Remote MCP SSE (`:4001`) + Bus (`:4000`) | Bus / REST (`:4000`) only |
| **Best fit** | Interactive Orca chats calling `get_presence` and `send_task` | Windows/macOS/Linux shells, CI runners, or zero-MCP agents |
| **Result fidelity** | `get_notifications` may shorten long output | `/api/task-result/{task_id}` returns full `status`, `sys.machine`, `exit_code`, and `output` |
| **Server sleep** | Dropped SSE stream requires a new agent session | Stateless HTTP recovers on the next request |
| **Auth model** | Single token in `~/.dureclaw/orca-plugin.json` | Split auth: local node token for reads, `OAH_SECRET` for `POST /api/task` |

---

## Quick Start

> **Prerequisite:** Join your DureClaw Server, remote nodes, and client machine to the same private network (Tailscale or Headscale) and install the DureClaw Agent on each remote machine. Full walkthrough: [`docs/setup.md`](docs/setup.md).

### Option A — Orca Community Plugin (60 s)

**1. Install in Orca**

Open **Settings → Plugins → Community**, install **DureClaw** ([Orca Community listing](https://orca.dev/plugins/dureclaw/orca-plugin-dureclaw)), or run:

```sh
orca plugin install dureclaw.dureclaw --catalog community
```

**2. Configure your private remote MCP endpoint** (requires Node.js 18+ on the agent's `PATH`)

<details open>
<summary><strong>macOS &amp; Linux</strong> — <code>~/.dureclaw/orca-plugin.json</code></summary>

```bash
mkdir -p ~/.dureclaw
cat > ~/.dureclaw/orca-plugin.json << 'EOF'
{
  "url": "http://<MASTER_HOST>:4001/sse",
  "token": "<OAH_SECRET>"
}
EOF
chmod 600 ~/.dureclaw/orca-plugin.json
```

</details>

<details>
<summary><strong>Windows (PowerShell)</strong> — <code>%USERPROFILE%\.dureclaw\orca-plugin.json</code></summary>

```powershell
$dir = Join-Path $env:USERPROFILE '.dureclaw'
New-Item -ItemType Directory -Force -Path $dir | Out-Null
@{
  url   = 'http://<MASTER_HOST>:4001/sse'
  token = '<OAH_SECRET>'
} | ConvertTo-Json | Set-Content -Encoding UTF8 `
    -Path (Join-Path $dir 'orca-plugin.json')
```

</details>

Omit `"token"` if your server does not require authentication. `DURECLAW_MCP_URL`, `DURECLAW_MCP_TOKEN`, and `DURECLAW_ORCA_CONFIG` override the file when set.

**3. Enable and verify**

Enable **`dureclaw`** under **Settings → MCP servers → From plugins** for your agent and workspace, start a fresh session, and call `get_presence` to confirm `"connected": true` and your target node `name`.

---

### Option B — Direct REST API Skill

Install the bundled [`dureclaw-direct`](skills/dureclaw-direct/SKILL.md) skill for direct HTTP dispatch on **Windows, macOS, and Linux** with zero MCP overhead.

**1. Install globally**

<details open>
<summary><strong>macOS &amp; Linux</strong></summary>

```bash
SKILL_DIR="$HOME/.agents/skills/dureclaw-direct"
mkdir -p "$SKILL_DIR"
cp skills/dureclaw-direct/SKILL.md "$SKILL_DIR/SKILL.md"

# Optional: expose in Claude Code
ln -sfn ../../.agents/skills/dureclaw-direct \
  "$HOME/.claude/skills/dureclaw-direct"

# Verify in Orca
orca skills installed | grep -A 3 dureclaw-direct
```

</details>

<details>
<summary><strong>Windows (PowerShell)</strong></summary>

```powershell
$dest = Join-Path $env:USERPROFILE '.agents\skills\dureclaw-direct'
New-Item -ItemType Directory -Force -Path $dest | Out-Null
Copy-Item -Path 'skills\dureclaw-direct\SKILL.md' `
          -Destination (Join-Path $dest 'SKILL.md')
```

</details>

**2. Dynamic config & least-privilege auth**

| OS | Local `mcp.json` | Node token (`GET` reads) |
| --- | --- | --- |
| **Windows** | `%LOCALAPPDATA%\DureClaw\mcp\mcp.json` | `%USERPROFILE%\.dureclaw\token` |
| **macOS** | `~/Library/Application Support/DureClaw/mcp/mcp.json` | `~/.dureclaw/token` |
| **Linux** | `~/.config/DureClaw/mcp/mcp.json` | `~/.dureclaw/token` |

> `GET /api/presence` and `GET /api/task-result/{task_id}` use the local node token (falling back to `OAH_SECRET` if absent). `POST /api/task` **always** uses `OAH_SECRET` (`server.secret`) from `mcp.json`.

**3. Execution contract**

1. Convert `PHOENIX_URL` (`ws://` → `http://`, `wss://` → `https://` + `/api`) dynamically; fall back to `OAH_SECRET` for reads only if no node token file exists.
2. Call `GET /api/presence` first to verify `WORK_KEY` and copy the exact target node `name` (never broadcast).
3. Send `{ task_id, work_key, to, instructions, depends_on: [] }` with redirects disabled and a 10 s timeout.
4. Poll `GET /api/task-result/{task_id}` and verify `status`, `sys.machine`, `exit_code`, and `output` — never rely on a notification alone.

Full PowerShell and `bash`/`curl` scripts live in [`docs/direct-api.md`](docs/direct-api.md) and [`skills/dureclaw-direct/SKILL.md`](skills/dureclaw-direct/SKILL.md).

---

## Other Clients & Platform Matrix

- **Codex, Cursor, VS Code, Gemini CLI, Claude Code:** Codex connects directly over stdio without Orca ([Codex setup](docs/setup.md#codex)). Other MCP clients follow the [DureClaw README](https://github.com/DureClaw/dureclaw/blob/main/README.md).
- **OS & Binary Matrix:** Server prebuilts cover macOS Apple Silicon, Windows x64, and Linux x86_64/arm64 (use Docker on Intel Mac; no native Windows ARM64 server in v0.5.7). Workers connect outbound-only on Windows x64, macOS Apple Silicon/Intel, and Linux x64/arm64 (`agent.ps1` / JS / Python fallback on Windows ARM64 and 32-bit ARM). Note that `[SHELL]` runs `cmd.exe /c` on Windows and `sh -c` on macOS/Linux. See [`docs/setup.md#os-and-platform-considerations`](docs/setup.md#os-and-platform-considerations).

---

## Security & Permissions

### Orca approval & manifest boundaries

- **Execution level `declarative` · zero capabilities** — No worker, panel, or hooks. The plugin cannot read your Orca workspaces, terminals, agents, or secrets.
- **One MCP server (`dureclaw`)** — Runs `node -e <script>` compiled from [`src/adapter.js`](src/adapter.js) (~4 KB, zero dependencies). Orca's v2 manifest has no `${pluginDir}` variable and does not support custom auth headers on `url` entries, so embedding the adapter keeps the plugin self-contained and auditable.
- **Strict origin pinning** — The adapter reads only your local config/env, refuses cross-origin endpoint redirects, writes no files, listens on no port, and spawns no child processes.

### Credential & network guardrails

- **Never log secrets** — Keep tokens, `OAH_SECRET`, `Authorization` headers, and full config files out of stdout, stderr, prompts, and chat.
- **Disable redirects & bound timeouts** — Always pass `-MaximumRedirection 0` and `-TimeoutSec 10` (PowerShell) or `--max-redirs 0` and `--max-time 10` (`curl`).
- **Private network or HTTPS** — Default ports `:4000` and `:4001` use plain HTTP. Restrict them to **Tailscale**, **Headscale**, **WireGuard**, or a **TLS** reverse proxy, and set `chmod 600` on config files. The MCP adapter warns on stderr if a token is sent over plain `http://` to a non-loopback host.

---

## Troubleshooting

Run the embedded adapter manually to see its single-line stderr error:

```sh
node -e "$(node -p \
  'require("./orca-plugin.json").contributes.mcpServers[0].args[1]')"
```

| Symptom or HTTP status | Path | Cause & fix |
| --- | --- | --- |
| **`401 Unauthorized`** | Direct REST | Mismatched `OAH_SECRET` (e.g. local Windows server key instead of remote master `server.secret`). Check `server.secret` privately on the master host and update `mcp.json` via [`Read-Host -AsSecureString`](docs/direct-api.md#safely-updating-oah_secret-on-windows-no-echo-no-history). |
| **`403 master_required`** | Direct REST | `POST /api/task` used a worker node token (`~/.dureclaw/token`) instead of `OAH_SECRET`. Keep node tokens for `GET` reads and pass `OAH_SECRET` for `POST /api/task`. |
| **`answered HTTP 401`** | Orca MCP | Wrong or missing `token` in `~/.dureclaw/orca-plugin.json`. Match the server's `OAH_SECRET` and open a fresh session. |
| **`no endpoint configured`** | Orca MCP | Missing `~/.dureclaw/orca-plugin.json` on the Orca host. See [Option A](#option-a--orca-community-plugin-60-s). |
| **`do not put credentials in the url`** | Orca MCP | Secret placed in `?token=` or `user:pass@`. Move it to the JSON `token` field. |
| **`This operation was aborted` (15s)** | Orca MCP | Older Bun (1.0.25) failed to flush the initial SSE event. Upgrade Bun on the server (verified on Bun 1.4.5). |
| **`the connection to … closed`** | Orca MCP | Server restarted or slept. Start a new agent session, or use `dureclaw-direct` for stateless recovery. |
| **`Command not found`** | Orca MCP | `node` (18+) is not on the `PATH` inherited by Orca's agents. |
| **Empty `agents` / `connected: false`** | Both | `WORK_KEY` mismatch, MCP service not joined to the bus, or remote Agent waiting for approval in the DureClaw dashboard. |
| **Redirect refused / 10 s timeout** | Direct REST | Proxy tried to redirect or master is unreachable. Check `tailscale ping <MASTER_HOST>` and `GET /api/health`; never re-enable redirects. |

---

## Compatibility: what was and was not verified

Orca Community `v0.1.0` installed cleanly on macOS (Orca 1.4.309) and registered `dureclaw`. End-to-end task delivery and a real build were verified on a physical Windows 11 x64 PC running Node 24.15.0.

<details>
<summary><strong>Full verification matrix &amp; known limits</strong></summary>

<br />

| Check | Result |
| --- | --- |
| `orca plugin validate .` | Passes; `declarative`, zero capabilities. |
| Community catalog install of `v0.1.0` (Orca 1.4.309, macOS) | Verified from a clean plugin state (`orca plugin list` + `orca mcp list`). |
| Wire compatibility with `@dureclaw/mcp` 0.5.9 (SSE, loopback) | Verified: bearer auth, handshake, tool list, tool calls, and `401` rejection. |
| Real DureClaw server + physical Windows 11 x64 PC (Node 24.15.0) | Verified: `get_presence`, `send_task`, byte-identical manifest rebuild, 8/8 adapter tests passing, and result returned. |
| Windows Node 24 shutdown regression (`0xC0000409`) | Fixed and covered in CI across Linux, macOS, and Windows (Node 18, 22, 24, and `24.15.0`). |
| Orca host on Windows or Linux | Not verified in Orca app; adapter tests pass on all three OSes in CI. |
| Agents other than Claude Code in Orca | Not individually verified; Orca passes every agent the same MCP command. |
| Streamable HTTP DureClaw endpoints | Not supported today (DureClaw remote MCP uses HTTP+SSE). |

**Known MCP plugin limits:** no automatic SSE reconnect after server sleep, one endpoint per Orca host user, and token stored in a local mode-`600` file. Use [`dureclaw-direct`](docs/direct-api.md) for stateless recovery and untruncated task output.

</details>

---

## Development

```sh
# Rebuild orca-plugin.json after editing src/adapter.js
node scripts/build-manifest.mjs

# Verify manifest embeds current src/adapter.js (CI check)
node scripts/build-manifest.mjs --check

# Run adapter tests against test/fixture-server.mjs
node --test test/adapter.test.mjs

# Validate Orca plugin v2 manifest and assets
orca plugin validate .
```

`test/fixture-server.mjs` is a standalone loopback (`127.0.0.1`) test double and contains no DureClaw server code.

## License

[MIT](LICENSE) for this plugin and bundled skill. The DureClaw server, agents, and installers are separate software under their own terms: <https://dureclaw.baryon.ai/terms/>.
