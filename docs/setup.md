# Connect DureClaw and run your first remote build

[한국어](setup.ko.md) · [Plugin README](../README.md)

Set up the private network and a remote Agent first, then choose [Orca](#orca) or
[Codex](#codex). A Windows PC with the .NET SDK makes a good first build target.

## 1. Connect the private network

Install DureClaw Server on the computer that will host the bus and distribute tasks.
Install Tailscale there and on every remote computer, and join them to the same tailnet.
If Orca or Codex runs on a separate computer, connect it to the same private network so
it can reach the server. Keep the DureClaw ports private. This walkthrough uses Tailscale.
DureClaw also describes Headscale as a private network option.
[DureClaw server and platform guide](https://dureclaw.baryon.ai/start/) ·
[Tailscale downloads](https://tailscale.com/download) · [Headscale in DureClaw](https://dureclaw.baryon.ai/#safe)

When starting the v0.5.7 server binary directly, set `OAH_BIND_IP` to the server's
private IP. The binary can choose a detected Tailscale IP even when `HOST` is set.
Check the address and port it reports at startup.

**Check:** From the remote computer and the coding tool's computer, run
`tailscale ping SERVER-TAILNET-HOST` using the server's Tailscale IP or hostname. If the
coding tool runs on the server itself, check reachability from the remote computer.
[Tailscale CLI reference](https://tailscale.com/docs/reference/tailscale-cli#ping)

## 2. Install the remote Agent

Install the separate **DureClaw Agent** on each remote Windows PC. Enter the server's node
address in the installer (for example, `ws://SERVER-TAILNET-HOST:4000`), leave `builder`
in the role field, and start the Agent. Use the server's actual node port if it differs.
Follow the platform guide for macOS, Linux, or Raspberry Pi.
[Official Windows Agent installer (x64)](https://github.com/DureClaw/homepage/releases/download/v0.5.7/DureClaw-Agent-Setup-0.5.7.exe) ·
[DureClaw platform guide](https://dureclaw.baryon.ai/start/)

If Setup reports that it cannot reach the server, verify the hostname and node port
from the Windows PC. In PowerShell, run
`Test-NetConnection SERVER-TAILNET-HOST -Port 4000` with your actual hostname and port
and look for `TcpTestSucceeded : True`.

**Check:** Open the DureClaw Server dashboard. If the new Agent is waiting for approval,
approve that computer's registration, then check that it appears online in the device
list. On a new server with no Work Key yet, the Agent connects and waits until a Work Key
is created (which happens automatically when your MCP service connects in the next step),
then joins and appears in `get_presence`. The Agent runs the build on that computer and
returns the result through the bus.

## 3. Connect your coding tool

### Orca

1. On the Orca computer, use Orca 1.4.276 or newer and make sure Node.js 18 or newer is on
   the `PATH` of the agent that Orca launches. In **Settings → Plugins**, find
   **DureClaw** in the Community catalog, review the single MCP server grant, and install
   it. [Orca Community listing](https://orca.dev/plugins/dureclaw/orca-plugin-dureclaw)

   For a CLI install, run `orca plugin install dureclaw.dureclaw --catalog community`,
   then rerun the approval command Orca prints after reviewing the grant.
2. Enable the separate remote MCP service in SSE mode on the DureClaw Server. If you
   run the upstream MCP server from source, install its dependencies with `bun install`
   in the `mcp` directory and start it with
   `bun run src/index.ts --sse --host SERVER_TAILSCALE_IP` using the server's actual
   Tailscale IP. Configure its `PHOENIX_URL` for the bus and give it `OAH_SECRET` through
   its local environment if required. The default MCP URL is
   `http://SERVER-TAILNET-HOST:4001/sse`. From the Orca computer, run
   `curl http://SERVER-TAILNET-HOST:4001/health` with your server's address and port.
   Look for `"transport": "sse"` and `"connected": true`. This checks that the MCP
   service is reachable and has joined the DureClaw bus.
   [DureClaw's SSE server settings](https://github.com/DureClaw/dureclaw/blob/main/mcp/src/index.ts#L27-L36)

   Use a current Bun release for SSE. In a loopback test, Bun 1.0.25 reported a healthy
   bus connection at `/health` but the Orca plugin timed out waiting for the first SSE
   event. Bun 1.4.5 served the event and the plugin completed `get_presence`. If you
   see that timeout with an older Bun, update Bun on the server and restart the SSE
   service before retrying in a fresh coding session.
3. On the machine running Orca's coding agents, create `~/.dureclaw/orca-plugin.json`
   (`%USERPROFILE%\.dureclaw\orca-plugin.json` on Windows).

   ```json
   {
     "url": "http://SERVER-TAILNET-HOST:4001/sse"
   }
   ```

   If the server requires a secret, add a `token` field with its `OAH_SECRET` in that
   local file. Keep the file private (`chmod 600 ~/.dureclaw/orca-plugin.json` on
   macOS/Linux) and keep the secret out of URLs and chat. A bare MCP origin also works
   because the plugin adds `/sse`. `DURECLAW_MCP_URL`, `DURECLAW_MCP_TOKEN`, and
   `DURECLAW_ORCA_CONFIG` override the corresponding settings when available in the
   agent environment.

**Check:** In **Settings → MCP servers**, find `dureclaw` under **From plugins** and
enable it for your agent and workspace. `orca mcp list` also shows the registration.

### Codex

Use the DureClaw MCP server over stdio. Codex launches it locally with Bun, and it connects
to the server's **bus** at `ws://SERVER-TAILNET-HOST:4000`. This path works with Codex
without Orca, Claude Code, or an Agent Skill.
[DureClaw's Codex instructions](https://github.com/DureClaw/dureclaw#codex--cursor--vs-code--그-밖의-mcp-클라이언트) ·
[Codex MCP documentation](https://developers.openai.com/codex/mcp)

With Git and Bun on the Codex computer, run:

```sh
git clone https://github.com/DureClaw/dureclaw.git
cd dureclaw/mcp
bun install
```

In Codex's user config (`~/.codex/config.toml`), register the server using the absolute
path to the checkout and your actual node address:

```toml
[mcp_servers.dureclaw]
command = "bun"
args = ["run", "/absolute/path/to/dureclaw/mcp/src/index.ts"]
env_vars = ["OAH_SECRET"]

[mcp_servers.dureclaw.env]
PHOENIX_URL = "ws://SERVER-TAILNET-HOST:4000"
```

If your server requires a secret, provide `OAH_SECRET` in the environment that starts
Codex. The config passes that variable through by name and keeps its value out of the
file. Use `codex mcp list` to check the registration and `/mcp` in a fresh Codex session
to check the running server. Continue with the live connection check below.

## 4. Check the connection and node

Start a fresh coding agent session and ask it to call DureClaw's `get_presence` tool.
Look for `"connected": true` and your remote node in `agents`. This call checks that the
client can use the MCP tools with your server. A healthy Orca MCP endpoint or a
registered Codex server is an earlier checkpoint.

- **PC online in Tailscale, missing in DureClaw:** Start the remote Agent and check its
  node address. On that PC, `localhost` points to the PC itself. Use the server's
  Tailscale IP or hostname instead.
- **Orca returns HTTP 401:** Check the local `token` against the server's `OAH_SECRET`
  privately, then restart the coding session. For Codex, check that its launch
  environment contains the matching `OAH_SECRET` when required.
- **Presence is disconnected or empty:** If `connected` is false, check the MCP service's
  connection to the bus. In a fresh Codex session, allow a few seconds for the MCP
  process to join the bus and call `get_presence` again. If the bus is connected but
  your node is absent, check that the Agent is running, check its approval status in the
  server dashboard, and make sure a Work Key exists (connecting the MCP service creates
  one automatically).

## 5. Run a sample Windows build

Use a node you own or are authorized to use. Install the .NET SDK and make sure
`dotnet` is on the Windows Agent's `PATH`; if you installed the SDK after starting the
Agent, restart the Agent so it picks up the updated `PATH`. The Agent also needs a
supported coding backend configured for its account to handle a natural-language task
like this one (direct `[SHELL]` commands run without a coding backend under the default
Windows policy). If a natural-language task is blocked because a backend executable is
missing, check which backend the Agent uses and make sure that executable is on its
`PATH`.

Replace `builder@WINDOWS-PC` with the exact `name` you saw in `get_presence` (Windows
uses the 15-character computer name by default, which can be shorter than the Tailscale
hostname). Here is a sample prompt:

> Use DureClaw to send one task to `builder@WINDOWS-PC`. In a new temporary directory,
> run `dotnet new console -o dureclaw-sample` and `dotnet build dureclaw-sample`.
> Report the exit code and the last 20 lines of build output. Use the returned task ID
> to check `get_notifications` until the task finishes, then show me the result.

**Check:** Look for the completed task and exit code `0`. If the notification shortens
the output, open the task record in the DureClaw Server dashboard for the full result.
For the separate test run on a physical Windows PC, see the
[verification record](../README.md#compatibility-what-was-and-was-not-verified).

For organizations or more than two computers connected at once (including the server),
see [DureClaw Personal and Enterprise](https://dureclaw.baryon.ai/pricing/).
