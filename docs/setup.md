# Connect DureClaw and run your first remote build

[한국어](setup.ko.md) · [Plugin README](../README.md)

Set up the private network and a remote Agent first, then choose [Orca](#orca) or
[Codex](#codex). A Windows PC with the .NET SDK makes a good first build target.
For platform-specific binaries, firewalls, sleep, persistence, and cross-OS routing, see
[OS and platform considerations](#os-and-platform-considerations) below.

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

## OS and platform considerations

The facts below reflect the published
[DureClaw v0.5.7 release assets](https://github.com/DureClaw/homepage/releases/tag/v0.5.7),
[official platform guide](https://dureclaw.baryon.ai/start/),
[architecture notes](https://dureclaw.baryon.ai/how/), and
[`DureClaw/dureclaw`](https://github.com/DureClaw/dureclaw) MCP server sources.

### Server OS considerations

You can host **DureClaw Server** (the Phoenix bus on default port `4000`) on macOS, Windows,
or Linux. Always keep the bus and the separate remote MCP SSE service (default port `4001`)
bound to a private network.

| Server OS & arch | Published v0.5.7 binaries / install methods | Limitations & notes |
| --- | --- | --- |
| **macOS Apple Silicon (`arm64`)** | `DureClaw-Server-mac-arm64-0.5.7.dmg` (menu bar app), `oah-server-darwin-arm64.tar.gz`, `bash <(curl -fsSL https://dureclaw.baryon.ai/server)`, Docker | The `.dmg` app is **unsigned** (Gatekeeper prompt on first run). `DureClaw-MCP-mac-arm64.zip` is also published. |
| **macOS Intel (`x86_64`)** | Docker (`USE_DOCKER=1 bash <(curl -fsSL https://dureclaw.baryon.ai/server)` or `ghcr.io/dureclaw/dureclaw:latest`) | **No prebuilt Intel Mac server archive or `.dmg` is published in v0.5.7**, and the server source is private (so curl-bash cannot compile from source). Run the server via Docker and `@dureclaw/mcp` via Bun. |
| **Windows x64 (`x86_64`)** | `DureClaw-Server-Setup-0.5.7.exe` (tray installer, no admin required), `oah-server-windows-x64.zip` (`harness_server\bin\harness_server.bat start`), Docker | No Elixir/Erlang required. `DureClaw-MCP-Windows.zip` is also published. |
| **Windows ARM64** | **No native ARM64 server binary or installer in v0.5.7** | Use Windows 11 x64 emulation with the x64 package or run the Docker image under WSL2/Docker Desktop. |
| **Linux x86_64 & arm64** | `oah-server-linux-x86_64.tar.gz`, `oah-server-linux-arm64.tar.gz` (e.g. Raspberry Pi 4/5 64-bit), `bash <(curl -fsSL https://dureclaw.baryon.ai/server)`, Docker | No GUI/tray installer; best suited for always-on headless hosting. **No 32-bit ARM (`armv7l`/`armv6l`) server archive is published.** Run `@dureclaw/mcp` from source with Bun. |

Key operational points for the Server host:

- **Code signing (SmartScreen & Gatekeeper):**
  - **macOS:** `DureClaw-Server-mac-arm64-0.5.7.dmg` is unsigned; on first launch, right-click
    the app → **Open** (or **System Settings → Privacy & Security → Open Anyway**). If you
    download a tarball via a browser, clear quarantine with
    `xattr -dr com.apple.quarantine ./harness_server` if macOS blocks execution.
  - **Windows:** `DureClaw-Server-Setup-0.5.7.exe` may trigger Windows Defender SmartScreen
    ("Windows protected your PC"); verify the official GitHub Releases URL and choose
    **More info → Run anyway**.
  - **Linux:** No Gatekeeper/SmartScreen prompt; verify permissions (`chmod +x`) and checksums.
- **Tailscale / Headscale private binding (`OAH_BIND_IP` & SSE `--host`):**
  - When running the v0.5.7 standalone server binary directly, set `OAH_BIND_IP` to the
    server's private Tailscale IP (or `127.0.0.1` for loopback-only testing). The binary can
    auto-select a detected `100.64.0.0/10` Tailscale interface even when `HOST` is set, so
    confirm the actual listening address and port in startup logs.
  - The separate remote MCP SSE server (`@dureclaw/mcp`) defaults `MCP_HOST` to `0.0.0.0`.
    Pass `--host SERVER_TAILSCALE_IP` (or set `MCP_HOST`) so `/sse` and `/message` stay off
    LAN and public interfaces.
  - With Docker, restrict port publishing to the tailnet IP
    (for example `-p SERVER_TAILSCALE_IP:4000:4000`) instead of `-p 4000:4000` on `0.0.0.0`.
- **OS firewalls (inbound on the Server only):**
  - Workers connect **outbound** to the server, so worker machines do not need inbound ports
    opened. On the **Server**, allow inbound TCP `4000` (bus + REST/dashboard) from your
    tailnet for remote Agents and stdio MCP clients (Codex), plus TCP `4001` (remote MCP SSE)
    if Orca connects from another machine.
  - **Windows Defender Firewall:** Allow inbound TCP `4000` (and `4001` for SSE) scoped to
    the Tailscale adapter or `100.64.0.0/10` rather than opening Public Wi-Fi profiles.
  - **macOS Application Firewall:** If enabled (**System Settings → Network → Firewall**),
    allow incoming connections for the DureClaw Server app / `beam.smp` and `bun` (SSE).
    Unsigned updates can require re-approval.
  - **Linux (`ufw` / `nftables`):** Scope rules to the Tailscale interface, e.g.
    `sudo ufw allow in on tailscale0 to any port 4000 proto tcp` (and `4001` if serving SSE),
    keeping default-deny on public interfaces.
- **Sleep and power management:**
  - If the server sleeps, both the bus and any open SSE streams drop. Remote Agents reconnect
    automatically with exponential backoff (1 s up to 30 s) after wake, **but** the Orca
    adapter does not reconnect a dropped SSE stream—you must start a new coding agent session.
  - Disable automatic sleep on AC power on Windows/macOS servers (or wrap CLI launches with
    `caffeinate -s` on macOS).
- **Reboot and background persistence:**
  - **Windows:** `DureClaw-Server-Setup-0.5.7.exe` runs as a user-session tray app (starts on
    desktop login, stops on sign-out). For unattended servers, run `oah-server-windows-x64.zip`
    (and the SSE service) via Task Scheduler at startup or a dedicated service wrapper.
  - **macOS:** `DureClaw-Server-mac-arm64-0.5.7.dmg` is tied to the logged-in GUI session
    (add it to **Login Items**). Note that `./harness_server/bin/harness_server daemon` runs
    in the background for the current boot only; use a `launchd` LaunchAgent/LaunchDaemon to
    survive reboots.
  - **Linux:** Use a `systemd` service (`Restart=on-failure`, ordered after
    `network-online.target` and `tailscaled.service`) or Docker with
    `--restart unless-stopped`.
- **Bus and MCP/SSE reachability:**
  - Treat the two ports separately when diagnosing connectivity:
    - **Bus (`:4000`):** `curl http://SERVER-TAILNET-HOST:4000/api/health` (or on Windows
      PowerShell, `Test-NetConnection SERVER-TAILNET-HOST -Port 4000`). Used by remote Agents
      and local stdio MCP clients (Codex, Claude Code, Cursor, VS Code).
    - **Remote MCP SSE (`:4001`):** `curl http://SERVER-TAILNET-HOST:4001/health`, expecting
      `"transport": "sse"` and `"connected": true`. Used by the Orca plugin.
  - **Bun version for SSE:** Run a current Bun release (verified on Bun 1.4.5). Older Bun
    (1.0.25) can report `"connected": true` on `/health` while failing to flush the initial
    SSE event, causing the Orca adapter to time out after 15 s.

### Worker Agent OS and platform considerations

Remote **DureClaw Agents** (`oah-agent`) connect outbound to `ws://SERVER-TAILNET-HOST:4000`,
advertise their OS/architecture/capabilities in presence, and execute dispatched tasks.

| Worker OS & arch | Published v0.5.7 binaries / install methods | Limitations & notes |
| --- | --- | --- |
| **Windows x64 (`x86_64`)** | `DureClaw-Agent-Setup-0.5.7.exe` (GUI tray installer), `oah-agent-windows-x64.exe` (standalone binary), `irm https://dureclaw.baryon.ai/agent.ps1 \| iex` (JS bundle via Bun/Node) | Installer requires no admin rights, defaults role to `builder`, supports `/VERYSILENT /SERVER=ws://... /ROLE=builder`. |
| **Windows ARM64** | **No native `oah-agent-windows-arm64.exe` or ARM64 installer in v0.5.7** | Use `agent.ps1` (`oah-agent.js` on native ARM64 Node.js) or run the x64 binary/installer under Windows 11 x64 emulation. (The separate lightweight Go `edgeclaw` release publishes `edgeclaw-windows-arm64.exe`, which is distinct from `oah-agent`.) |
| **macOS Apple Silicon (`arm64`)** | `oah-agent-darwin-arm64`, `bash <(curl -fsSL https://dureclaw.baryon.ai/agent)` | Automatically selected by the `agent` script. |
| **macOS Intel (`x86_64`)** | `oah-agent-darwin-x64`, `bash <(curl -fsSL https://dureclaw.baryon.ai/agent)` | Published in v0.5.7 release assets and selected automatically by the `agent` script (unlike the Server, which has no v0.5.7 Intel prebuilt). |
| **Linux x64 (`x86_64`)** | `oah-agent-linux-x64`, `bash <(curl -fsSL https://dureclaw.baryon.ai/agent)` | Native binary; requires glibc-compatible userspace. |
| **Linux ARM64 (`aarch64`)** | `oah-agent-linux-arm64`, `bash <(curl -fsSL https://dureclaw.baryon.ai/agent)` | For ARM64 VMs and Raspberry Pi 4/5 (64-bit OS). |
| **Linux 32-bit ARM (`armv7l`, `armv6l`)** | Fallback via `bash <(curl -fsSL https://dureclaw.baryon.ai/agent)` | **No native binary.** Script falls back to `oah-agent.js` + Node.js (`armv7l`) or `agent.py` + Python 3 (`armv6l`, e.g. Raspberry Pi Zero W). |

#### Windows workers

- **Installer vs standalone binary vs PowerShell:** Use `DureClaw-Agent-Setup-0.5.7.exe` on
  interactive desktop PCs where you want per-user installation (no UAC/admin prompt),
  login auto-start, and a tray icon with connection tests and logs. Use
  `oah-agent-windows-x64.exe` or `agent.ps1` for terminal, SSH, CI, or headless sessions—and
  use `agent.ps1` (with ARM64 Node.js) on Windows ARM64 when you want to avoid x64 emulation.
- **SmartScreen on unsigned binaries:** Windows Defender SmartScreen can prompt on
  `DureClaw-Agent-Setup-0.5.7.exe` or `oah-agent-windows-x64.exe`. Verify the GitHub release
  URL and approve via **More info → Run anyway** (or `Unblock-File` in PowerShell for
  manually downloaded files).
- **Tray/GUI session vs headless/service behavior:** The tray installer runs inside the
  signed-in user's desktop session; signing out stops the Agent, and it will not start until
  that user signs in. GUI actions (such as `[SCREENSHOT]` or `deskclaw`) also require an
  interactive desktop session and fail inside non-interactive Windows Services (Session 0).
  For unattended/headless machines (such as Windows Server or CI runners), launch
  `oah-agent-windows-x64.exe` or `agent.ps1` via Task Scheduler or your runner session, and
  keep track of the cached per-node token at `%USERPROFILE%\.dureclaw\token`.
- **`cmd.exe`, PowerShell, and `PATH` for coding backends:**
  - Direct `[SHELL]` tasks execute via `cmd.exe /c <command>`, not PowerShell or bash.
    Wrap PowerShell commands explicitly (`powershell -NoProfile -Command "..."`) when needed.
  - Natural-language tasks require a supported coding backend (`claude`, `baryon`/`pi`,
    `opencode`, `zeroclaw`, `aider`, `codex`, `gemini`) on the Agent process's `PATH`;
    without one, natural-language tasks block while `[SHELL]` tasks still succeed.
  - After installing new SDKs or CLIs, restart the Agent (or sign out and back in) so the
    running process picks up the updated Windows `PATH`.
- **Windows toolchains (.NET and MSVC):** The .NET SDK adds `dotnet` to `PATH`
  automatically, but **Visual Studio / MSVC Build Tools** (`cl.exe`, `msbuild`) are not on
  the default `PATH`. Load the developer environment inside the task (for example via
  `vsdevcmd.bat` / `vcvars64.bat` located with `vswhere.exe`) before invoking MSVC builds.
- **Sleep and reconnect:** Windows Modern Standby or automatic sleep pauses the Agent and
  drops the bus connection. Disable sleep on AC power for dedicated build PCs. When the PC
  wakes or the server restarts, the Agent reconnects with exponential backoff (1 s to 30 s)
  and reuses its cached per-node token (re-enrolling automatically if the token was revoked).

#### macOS workers

- **Apple Silicon vs Intel:** Both `oah-agent-darwin-arm64` and `oah-agent-darwin-x64` are
  published in v0.5.7. Match the binary to `uname -m`, and keep in mind Homebrew's default
  prefix differs (`/opt/homebrew/bin` on Apple Silicon vs `/usr/local/bin` on Intel).
- **Gatekeeper and quarantine:** Downloading with `curl` (as the official `agent` script
  does) avoids browser quarantine. If you download `oah-agent-darwin-*` via a browser, clear
  quarantine with `xattr -d com.apple.quarantine <path>` (or approve in **System Settings →
  Privacy & Security**) and run `chmod +x <path>`.
- **Xcode / Command Line Tools and keychain access:** Confirm `xcode-select -p` points to
  the intended Xcode or Command Line Tools and accept the license
  (`sudo xcodebuild -license accept`). Builds that run `codesign` or `xcodebuild` need an
  unlocked login keychain: over SSH or in a background session the login keychain can lock
  and fail with `errSecInteractionNotAllowed`. Run signing workers in an interactive GUI
  LaunchAgent session (`Aqua`) or unlock the keychain explicitly (`security unlock-keychain`)
  in your build step.
- **Non-interactive shell `PATH`:** `[SHELL]` runs via `sh -c`, and `launchd` agents do not
  load `~/.zshrc` or `~/.zprofile`. Explicitly set `PATH` in your LaunchAgent plist (including
  `/opt/homebrew/bin` or `/usr/local/bin`, `~/.local/bin`, `~/.bun/bin`, and version-manager
  shims) so build tools and coding backends (`claude`, `baryon`, `codex`, etc.) are found.
- **`caffeinate` and sleep:** Disable automatic sleep on AC power in **System Settings →
  Energy / Battery**, or launch the Agent under `caffeinate -s` (prevents system sleep on
  AC) so long builds and presence do not pause when the display sleeps. On headless Mac
  minis, enable automatic restart after power failure.
- **LaunchAgent persistence:** To survive reboots and restart after crashes, install a user
  LaunchAgent in `~/Library/LaunchAgents/` with `RunAtLoad`, `KeepAlive`, explicit
  `EnvironmentVariables` (`PATH`, `STATE_SERVER`, `AGENT_ROLE`, `AGENT_NAME`, `PROJECT_DIR`),
  and stdout/stderr log paths. Prefer a user LaunchAgent over a root LaunchDaemon whenever
  tasks need your user keychain, SSH keys, or GUI access (`screencapture`).

#### Linux workers

- **Architecture matching and libc (x64, ARM64, 32-bit ARM, containers):** Match `uname -m`
  to `oah-agent-linux-x64` (`x86_64`) or `oah-agent-linux-arm64` (`aarch64`). On 32-bit ARM
  (`armv7l`/`armv6l`), the official `agent` script automatically uses `oah-agent.js`
  (Node.js) or `agent.py` (Python 3). In minimal Alpine/musl containers where a glibc binary
  cannot run, use a glibc base image (Debian/Ubuntu) or run `oah-agent.js` with Node.js/Bun.
- **`systemd` persistence:** Run the Agent under `systemd` (either a system unit in
  `/etc/systemd/system/` with `User=<build-user>`, or a user unit in
  `~/.config/systemd/user/` paired with `loginctl enable-linger <user>` so it stays up after
  SSH logout). Include `After=network-online.target tailscaled.service`, `Restart=always`,
  `RestartSec=5`, and an explicit `Environment="PATH=..."` containing your toolchains and
  coding backend CLIs.
- **Permissions:** Avoid running build workers as `root` unless required. Use a dedicated
  build user, grant only needed groups (such as `docker`, `video`/`render` for GPU, or `gpio`
  on Raspberry Pi), and keep `~/.dureclaw/token` restricted (`chmod 600`).
- **TUN vs userspace Tailscale (VMs, containers, CI):** Bare-metal Linux and standard VMs
  have `/dev/net/tun` and run `tailscaled` in kernel TUN mode, giving direct `100.x.x.x`
  connectivity. Unprivileged containers and restricted CI runners without `/dev/net/tun`
  must either share the host network (`--network=host` where acceptable), pass
  `--cap-add=NET_ADMIN --device=/dev/net/tun`, or run `tailscaled --tun=userspace-networking`
  with an outbound proxy configured—see
  [Tailscale userspace networking](https://tailscale.com/docs/concepts/userspace-networking). In
  userspace mode without proxy wiring, direct outbound connections to `100.x.x.x` will fail.
- **Headless / SSH / CI automation:** Without an interactive TTY,
  `bash <(curl -fsSL https://dureclaw.baryon.ai/agent)` skips Tailscale install prompts and
  the multi-server picker. Always pass `PHOENIX=ws://SERVER-TAILNET-HOST:4000` and
  `ROLE=...` explicitly (and `JOIN=dcj1:...` for Headscale). Tailscale/Headscale peers
  auto-approve during keyless enrollment; agents connecting from outside the tailnet wait
  for operator approval in the Server dashboard.

### Cross-OS routing and verification

- **Choosing node roles and names:** Agents default to `<role>@<hostname>` (for example
  `builder@WINDOWS-PC`, `builder@mac-mini`, `tester@ubuntu-gpu`, `executor@raspberrypi`).
  Because roles (`builder`, `tester`, `analyst`, `executor`) are not OS-specific, leaving
  `to` empty in `send_task` broadcasts to **every** connected node with that role. When you
  run multiple OSes under the same role, give machines clear hostnames (or set `AGENT_NAME`)
  and always target a specific node via `to` for OS-specific builds.
- **Paths, shells, encoding, and line endings:**
  - `[SHELL]` runs `cmd.exe /c` on Windows and `sh -c` on macOS/Linux; do not reuse
    POSIX-only shell syntax on Windows nodes or `cmd`-only syntax on Unix nodes.
  - Account for drive letters and backslashes (`C:\work\repo`) vs POSIX paths,
    case-sensitive filesystems on Linux vs case-insensitive defaults on Windows/macOS,
    `.exe` suffixes, and `CRLF` vs `LF` line endings (commit a `.gitattributes` file in
    shared repos).
  - When transferring raw scripts or files across OSes without Git, DureClaw's
    `[WRITE:b64]` task directive writes exact decoded bytes on the target node, avoiding
    Windows codepage and line-ending corruption.
- **How Orca and Codex clients verify which OS node executes a task:**
  1. Call `get_presence` before dispatching (never guess node names). Each entry includes
     `name`, `role`, `machine`, `os` (`windows`, `macos`, or `linux`), `arch` (`x64` or
     `arm64`), and `capabilities` (including `os:win32`/`os:darwin`/`os:linux`, `arch:...`,
     available coding backends such as `claude-cli`/`pi`/`codex`, and detected tools such as
     `visual-studio`, `powershell`, `wsl`, `nvidia-gpu`, or `apple-gpu`).
  2. Pass that exact `name` in `send_task`'s `to` argument so the task cannot fan out to a
     node on another OS.
  3. On a new node or before an expensive build, run a quick identity probe (for example
     `[SHELL] ver && where dotnet` on Windows or `[SHELL] uname -sm` on macOS/Linux) and
     confirm the executing node name in `get_notifications` or the Server dashboard task
     record.

For organizations or more than two computers connected at once (including the server),
see [DureClaw Personal and Enterprise](https://dureclaw.baryon.ai/pricing/).
