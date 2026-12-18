---
name: dureclaw-direct
description: >-
  Dispatch tasks to DureClaw fleet nodes directly over the Phoenix REST API without
  spawning an MCP server or relaying through another bot. Use when a coding agent on
  Windows, macOS, or Linux needs to inspect online nodes, send a targeted task, and
  verify real execution results via HTTP (`/api/presence`, `/api/task`,
  `/api/task-result/{task_id}`) using local DureClaw credentials.
---

# DureClaw Direct REST API (`dureclaw-direct`)

Call the DureClaw Phoenix server REST API directly from PowerShell (Windows) or POSIX
shell (macOS/Linux) when you do not want to spawn an MCP bridge process or relay
through another bot.

## Configuration & Credential Sources

Read connection settings dynamically from the local DureClaw MCP config file (never
hardcode hostnames, work keys, or secrets in prompts or scripts):

| OS | Default `mcp.json` path | Local node token path |
| --- | --- | --- |
| **Windows** | `%LOCALAPPDATA%\DureClaw\mcp\mcp.json` | `%USERPROFILE%\.dureclaw\token` |
| **macOS** | `~/Library/Application Support/DureClaw/mcp/mcp.json` | `~/.dureclaw/token` |
| **Linux** | `~/.config/DureClaw/mcp/mcp.json` | `~/.dureclaw/token` |

- **Base API URL:** Read `PHOENIX_URL` from `mcp.json` (under `mcpServers.dureclaw.env`
  or top-level `env`, or from environment variables) and convert:
  - `ws://<MASTER_HOST>:4000` → `http://<MASTER_HOST>:4000/api`
  - `wss://<MASTER_HOST>:4000` → `https://<MASTER_HOST>:4000/api`
- **Authentication split:**
  - **Read-only calls** (`GET /api/presence`, `GET /api/task-result/{task_id}`):
    use the local node token (`~/.dureclaw/token` or `%USERPROFILE%\.dureclaw\token`),
    falling back to `OAH_SECRET` when no node token file exists.
  - **Task dispatch** (`POST /api/task`):
    **always** use `OAH_SECRET` (the master server's `server.secret`). A worker node
    token returns `403 master_required`.

## Security Guardrails (Mandatory)

1. **Never leak secrets:** Never log, echo, print, or include `OAH_SECRET`, node tokens,
   `Authorization` headers, or full config files in stdout, stderr, task instructions,
   commits, or chat replies.
2. **Disable HTTP redirects & bound timeouts:** Always disable redirects
   (`-MaximumRedirection 0` in PowerShell; `--max-redirs 0` in `curl`) so bearer
   tokens cannot be forwarded to another origin, and set a **10-second timeout**
   (`-TimeoutSec 10` / `--max-time 10`).
3. **Verify presence first:** Always call `GET /api/presence` to confirm the active
   `WORK_KEY` and the exact target node `name` (e.g. `builder@<NODE_NAME>`) before
   dispatching. Never guess node names.
4. **Never broadcast:** Always pass an explicit `to` field naming one verified node.
   Do not omit `to` or fan out blindly across a role.
5. **Send a complete task payload:** Include a unique `task_id`, `work_key`, explicit
   `to`, concrete `instructions`, and `"depends_on": []`.
6. **Verify real execution:** Poll `GET /api/task-result/{task_id}` and inspect
   `status`, `sys.machine`, `exit_code`, and `output`. Never treat a completion
   notification alone as proof of execution.

## Workflow: Windows (PowerShell)

```powershell
# 1. Load config dynamically (never print secrets or full config)
$cfgPath = Join-Path $env:LOCALAPPDATA 'DureClaw\mcp\mcp.json'
$cfg = Get-Content -Raw -Path $cfgPath | ConvertFrom-Json
$dcEnv = if ($cfg.mcpServers.dureclaw.env) { $cfg.mcpServers.dureclaw.env } elseif ($cfg.env) { $cfg.env } else { $cfg }

$phoenixUrl = if ($dcEnv.PHOENIX_URL) { $dcEnv.PHOENIX_URL } else { $env:PHOENIX_URL }
$workKey    = if ($dcEnv.WORK_KEY)    { $dcEnv.WORK_KEY }    else { $env:WORK_KEY }
$oahSecret  = if ($dcEnv.OAH_SECRET)  { $dcEnv.OAH_SECRET }  else { $env:OAH_SECRET }

$apiBase = ($phoenixUrl.TrimEnd('/') -replace '^ws://', 'http://' -replace '^wss://', 'https://') + '/api'

$tokenFile = Join-Path $env:USERPROFILE '.dureclaw\token'
$readToken = if (Test-Path $tokenFile) { (Get-Content -Raw -Path $tokenFile).Trim() } else { $oahSecret }

$readHeaders  = @{ Authorization = "Bearer $readToken" }
$writeHeaders = @{ Authorization = "Bearer $oahSecret"; 'Content-Type' = 'application/json' }

# 2. Verify WORK_KEY and target node name via /api/presence
$presence = Invoke-RestMethod -Method Get -Uri "$apiBase/presence" `
  -Headers $readHeaders -MaximumRedirection 0 -TimeoutSec 10
$presence.agents | Select-Object name, role, os, arch, machine | Format-Table -AutoSize

# 3. Dispatch a single targeted task (never broadcast)
$targetNode = '<NODE_NAME>'  # exact `name` copied from /api/presence
$taskId = "task-$([DateTimeOffset]::UtcNow.ToUnixTimeSeconds())-$([Guid]::NewGuid().ToString('N').Substring(0,8))"
$payload = @{
  task_id      = $taskId
  work_key     = $workKey
  to           = $targetNode
  instructions = '[SHELL] uname -a'
  depends_on   = @()
} | ConvertTo-Json -Compress

Invoke-RestMethod -Method Post -Uri "$apiBase/task" `
  -Headers $writeHeaders -Body $payload -MaximumRedirection 0 -TimeoutSec 10 | Out-Null

# 4. Verify real execution via /api/task-result/{task_id}
for ($i = 0; $i -lt 30; $i++) {
  try {
    $res = Invoke-RestMethod -Method Get -Uri "$apiBase/task-result/$taskId" `
      -Headers $readHeaders -MaximumRedirection 0 -TimeoutSec 10
    if ($res.status -in @('completed', 'failed', 'error')) {
      [PSCustomObject]@{
        task_id   = $taskId
        status    = $res.status
        machine   = $res.sys.machine
        exit_code = $res.exit_code
      } | Format-List
      $res.output
      break
    }
  } catch {
    if ($_.Exception.Response.StatusCode.value__ -notin @(202, 404)) { throw }
  }
  Start-Sleep -Seconds 2
}
```

## Workflow: macOS & Linux (`bash` + `curl` + `jq`)

```bash
set -euo pipefail

# 1. Load config dynamically (never print secrets or full config)
if [[ "$(uname -s)" == "Darwin" ]]; then
  CFG_PATH="$HOME/Library/Application Support/DureClaw/mcp/mcp.json"
else
  CFG_PATH="$HOME/.config/DureClaw/mcp/mcp.json"
fi

PHOENIX_URL="${PHOENIX_URL:-$(jq -r '.mcpServers.dureclaw.env.PHOENIX_URL // .env.PHOENIX_URL // .PHOENIX_URL // empty' "$CFG_PATH")}"
WORK_KEY="${WORK_KEY:-$(jq -r '.mcpServers.dureclaw.env.WORK_KEY // .env.WORK_KEY // .WORK_KEY // empty' "$CFG_PATH")}"
OAH_SECRET="${OAH_SECRET:-$(jq -r '.mcpServers.dureclaw.env.OAH_SECRET // .env.OAH_SECRET // .OAH_SECRET // empty' "$CFG_PATH")}"

API_BASE="$(printf '%s' "${PHOENIX_URL%/}" | sed -E 's|^ws://|http://|; s|^wss://|https://|')/api"

if [[ -r "$HOME/.dureclaw/token" ]]; then
  READ_TOKEN="$(tr -d '\r\n' < "$HOME/.dureclaw/token")"
else
  READ_TOKEN="$OAH_SECRET"
fi

# Pass Authorization via stdin (-K -) so tokens stay out of argv / `ps`
dc_get() {
  printf 'header = "Authorization: Bearer %s"\n' "$READ_TOKEN" | \
    curl -fsS --max-redirs 0 --max-time 10 -K - "$1"
}

dc_post() {
  printf 'header = "Authorization: Bearer %s"\n' "$OAH_SECRET" | \
    curl -fsS --max-redirs 0 --max-time 10 -K - \
      -H 'Content-Type: application/json' -X POST --data-binary "$2" "$1"
}

# 2. Verify WORK_KEY and target node name via /api/presence
dc_get "$API_BASE/presence" | jq '{work_key, agents: [.agents[] | {name, role, os, arch, machine}]}'

# 3. Dispatch a single targeted task (never broadcast)
TARGET_NODE="<NODE_NAME>"   # exact `name` copied from /api/presence
TASK_ID="task-$(date +%s)-$(od -An -N4 -tx1 /dev/urandom | tr -d ' \n')"
PAYLOAD="$(jq -nc \
  --arg task_id "$TASK_ID" \
  --arg work_key "$WORK_KEY" \
  --arg to "$TARGET_NODE" \
  --arg instructions '[SHELL] uname -a' \
  '{task_id: $task_id, work_key: $work_key, to: $to, instructions: $instructions, depends_on: []}')"

dc_post "$API_BASE/task" "$PAYLOAD" > /dev/null

# 4. Verify real execution via /api/task-result/{task_id}
for _ in $(seq 1 30); do
  RES="$(dc_get "$API_BASE/task-result/$TASK_ID" || true)"
  STATUS="$(printf '%s' "$RES" | jq -r '.status // empty' 2>/dev/null || true)"
  if [[ "$STATUS" == "completed" || "$STATUS" == "failed" || "$STATUS" == "error" ]]; then
    printf '%s' "$RES" | jq '{task_id: "'"$TASK_ID"'", status, machine: .sys.machine, exit_code, output}'
    break
  fi
  sleep 2
done
```

## Troubleshooting

### `401 Unauthorized`

Most commonly caused by a mismatched `OAH_SECRET` — for example, a Windows client still
holding its local DureClaw server's secret instead of the remote master server's
`server.secret`.

1. **Locate `server.secret` safely on the master host** (never paste the secret into
   chat logs or shared terminals; copy it privately out-of-band):
   - Check the master DureClaw server's private config file (e.g. `~/.dureclaw/config.json`
     or the master server's service environment for `server.secret` / `OAH_SECRET`) and
     confirm the target `PHOENIX_URL` points to that same master host.
   - Verify length/checksum only if debugging in a terminal:
     `jq -r '.server.secret | length' ~/.dureclaw/config.json`
2. **Update `OAH_SECRET` safely on Windows without exposing it in history or output:**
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
   On macOS/Linux, edit `mcp.json` directly in a private editor and ensure `chmod 600` on
   the config file.

### `403 master_required`

`POST /api/task` was called with a worker/node token (`~/.dureclaw/token` or
`%USERPROFILE%\.dureclaw\token`) instead of `OAH_SECRET`. Keep the node token for
read-only `GET /api/presence` and `GET /api/task-result/{task_id}` calls, and pass
`OAH_SECRET` in the `Authorization: Bearer ...` header for `POST /api/task`.

### Other common failures

| Symptom | Cause | Fix |
| --- | --- | --- |
| `301`/`302` redirect error | Proxy or misconfigured URL tried to redirect | Fix `PHOENIX_URL` to point directly at the master host; never re-enable redirects with bearer headers. |
| Timeout after 10 s | Master server unreachable, stopped, or VPN/Tailscale disconnected | Check private network connectivity (`tailscale ping <MASTER_HOST>`) and `GET /api/health`. |
| Empty `agents` list | `WORK_KEY` mismatch or no agent approved yet | Confirm `WORK_KEY` matches `/api/presence` and approve pending nodes in the DureClaw dashboard. |
| `exit_code != 0` or wrong `sys.machine` | Shell syntax mismatch (`cmd.exe /c` on Windows vs `sh -c` on Unix) or wrong target | Check `os` and `arch` in `/api/presence` and tailor `[SHELL]` syntax to that OS. |
