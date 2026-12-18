# Direct Phoenix REST API (`dureclaw-direct`)

[한국어](direct-api.ko.md) · [Plugin README](../README.md) · [Bundled Skill](../skills/dureclaw-direct/SKILL.md)

Call your DureClaw master server directly over HTTP when you want to inspect nodes,
dispatch targeted tasks, and verify results from **Windows (PowerShell)**, **macOS**, or
**Linux** without spawning an MCP server process or relaying through another bot.

## When to use Direct REST vs. the Orca MCP Plugin

| Capability | Orca Remote MCP Plugin | Direct REST API (`dureclaw-direct`) |
| --- | --- | --- |
| Extra MCP process | Spawns `node` stdio-to-SSE bridge per session | None (native PowerShell or `curl`) |
| Server ports required | Remote MCP SSE (`:4001`) + Bus (`:4000`) | Bus / REST (`:4000`) only |
| Works in scripts, CI, & any agent | MCP-capable Orca agents | Any shell, CI runner, or coding agent |
| Full task output & metadata | `get_notifications` may truncate long logs | `GET /api/task-result/{task_id}` returns full `status`, `sys.machine`, `exit_code`, and `output` |
| Survives server sleep/restart | Dropped SSE stream requires a new session | Stateless HTTP requests recover immediately |

## Install the Global Agent Skill

Copy [`skills/dureclaw-direct/SKILL.md`](../skills/dureclaw-direct/SKILL.md) into your
global Agent Skills directory so Orca, Claude Code, Codex, and other skill-aware agents
load it automatically:

### macOS & Linux

```bash
mkdir -p ~/.agents/skills/dureclaw-direct
cp skills/dureclaw-direct/SKILL.md ~/.agents/skills/dureclaw-direct/SKILL.md

# Optional: expose in Claude Code if it symlinks to ~/.agents/skills
ln -sfn ../../.agents/skills/dureclaw-direct ~/.claude/skills/dureclaw-direct

# Verify in Orca
orca skills installed | grep -A 3 dureclaw-direct
```

### Windows (PowerShell)

```powershell
$dest = Join-Path $env:USERPROFILE '.agents\skills\dureclaw-direct'
New-Item -ItemType Directory -Force -Path $dest | Out-Null
Copy-Item -Path 'skills\dureclaw-direct\SKILL.md' -Destination (Join-Path $dest 'SKILL.md')
```

## Credential & Config Resolution

Always read `PHOENIX_URL`, `WORK_KEY`, and `OAH_SECRET` dynamically from the local
DureClaw MCP configuration rather than hardcoding endpoints or secrets:

| OS | Default `mcp.json` path | Local node token |
| --- | --- | --- |
| **Windows** | `%LOCALAPPDATA%\DureClaw\mcp\mcp.json` | `%USERPROFILE%\.dureclaw\token` |
| **macOS** | `~/Library/Application Support/DureClaw/mcp/mcp.json` | `~/.dureclaw/token` |
| **Linux** | `~/.config/DureClaw/mcp/mcp.json` | `~/.dureclaw/token` |

- **URL conversion:** Convert `PHOENIX_URL` from `ws://<MASTER_HOST>:4000` → `http://<MASTER_HOST>:4000/api`
  (or `wss://` → `https://` + `/api`).
- **Least-privilege auth split:**
  - `GET /api/presence` and `GET /api/task-result/{task_id}` → use local node token
    (`~/.dureclaw/token` / `%USERPROFILE%\.dureclaw\token`), falling back to `OAH_SECRET`.
  - `POST /api/task` → **always** use `OAH_SECRET` (the master server's `server.secret`).

## Security Guardrails

1. **Never print or log credentials:** Keep tokens, `OAH_SECRET`, `Authorization` headers,
   and full config files out of stdout, stderr, chat logs, and task instructions.
2. **No redirects & strict timeouts:** Always disable HTTP redirects
   (`-MaximumRedirection 0` / `--max-redirs 0`) and enforce a 10-second timeout
   (`-TimeoutSec 10` / `--max-time 10`).
3. **Presence before dispatch:** Check `GET /api/presence` first to verify `WORK_KEY` and
   copy the exact target node `name` (e.g. `builder@<NODE_NAME>`).
4. **Never broadcast:** Always set an explicit `to` target and pass a unique `task_id`,
   `work_key`, `instructions`, and `"depends_on": []`.
5. **Verify real execution:** Confirm `status`, `sys.machine`, `exit_code`, and `output`
   from `GET /api/task-result/{task_id}` — never assume success from a notification alone.
6. **Private network or HTTPS:** DureClaw's default `:4000` listener uses plain HTTP.
   Restrict traffic to Tailscale, Headscale, WireGuard, or a TLS reverse proxy.

## End-to-End Examples

See [`skills/dureclaw-direct/SKILL.md`](../skills/dureclaw-direct/SKILL.md) for full
copy-pasteable **Windows PowerShell** and **macOS/Linux (`bash` + `curl` + `jq`)**
workflows, including stdin-passed `curl -K -` headers that keep secrets out of `ps`.

## Troubleshooting

| Error | Root cause | Resolution |
| --- | --- | --- |
| **`401 Unauthorized`** | `OAH_SECRET` in local `mcp.json` does not match the master server's `server.secret` (common when a Windows machine holds its own local server key instead of the remote master key). | Look up `server.secret` privately on the master host (`~/.dureclaw/config.json` or master service env — never echo it into chat), then update `mcp.json` using the secure prompt below. |
| **`403 master_required`** | `POST /api/task` was sent with a worker node token (`~/.dureclaw/token`) instead of `OAH_SECRET`. | Use the node token for read-only `GET` endpoints and `OAH_SECRET` for `POST /api/task`. |
| **Redirect refused (`301`/`302`)** | Intermediary proxy attempted to redirect an authenticated request. | Point `PHOENIX_URL` directly at the master host on your tailnet; do not re-enable redirects. |
| **10 s timeout** | Master server is down, asleep, or tailnet is disconnected. | Run `tailscale ping <MASTER_HOST>` and check `GET http://<MASTER_HOST>:4000/api/health`. |
| **Empty `agents` list** | Wrong `WORK_KEY` or node pending operator approval. | Compare `WORK_KEY` with `/api/presence` and approve pending nodes in the DureClaw dashboard. |

### Safely updating `OAH_SECRET` on Windows (no echo, no history)

```powershell
$cfgPath = Join-Path $env:LOCALAPPDATA 'DureClaw\mcp\mcp.json'
$sec = Read-Host -Prompt 'Enter master server.secret' -AsSecureString
$bstr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($sec)
try {
  $plain = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($bstr)
  $cfg = Get-Content -Raw -Path $cfgPath | ConvertFrom-Json
  $cfg.mcpServers.dureclaw.env.OAH_SECRET = $plain
  $cfg | ConvertTo-Json -Depth 10 | Set-Content -Path $cfgPath -Encoding UTF8
  Write-Host 'Updated OAH_SECRET in mcp.json.'
} finally {
  [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($bstr)
  Clear-Variable plain, sec -ErrorAction SilentlyContinue
}
```
