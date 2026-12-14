# DureClaw 연결과 첫 원격 빌드

[English](setup.md) · [플러그인 README](../README.ko.md)

사설망을 연결하고 원격 Agent를 설치한 다음 [Orca](#orca) 또는 [Codex](#codex)를 설정하세요.
첫 빌드에는 .NET SDK가 설치된 Windows PC를 사용할 수 있습니다.
운영체제별 바이너리, 방화벽, 절전, 재부팅 유지, 이종 OS 라우팅은 아래
[운영체제 및 플랫폼별 고려 사항](#운영체제-및-플랫폼별-고려-사항)을 참고하세요.

## 1. 사설망 연결

작업을 분배할 컴퓨터에 버스를 제공하는 DureClaw 서버를 설치합니다. 서버와 작업을 맡길 모든
원격 컴퓨터에 Tailscale을 설치하고 같은 테일넷에 가입하세요. Orca나 Codex가 별도 컴퓨터에서
실행된다면 그 컴퓨터도 같은 사설망을 통해 서버에 접속할 수 있어야 합니다. DureClaw 포트는
사설망에서만 접근할 수 있게 두세요. 이 가이드는 Tailscale을 사용하며, DureClaw는 사설망 구성
방법으로 Headscale도 안내합니다.
[DureClaw 서버 및 운영체제별 가이드](https://dureclaw.baryon.ai/start/) ·
[Tailscale 다운로드](https://tailscale.com/download) · [DureClaw의 Headscale 안내](https://dureclaw.baryon.ai/#safe)

v0.5.7 서버 바이너리를 직접 실행할 때는 `OAH_BIND_IP`에 서버의 사설 IP를 설정하세요.
`HOST`를 설정해도 바이너리가 자동으로 감지한 Tailscale IP를 사용할 수 있습니다. 시작 로그에서
실제로 수신하는 주소와 포트를 확인하세요.

**확인:** 원격 컴퓨터와 코딩 도구를 실행하는 컴퓨터에서 `tailscale ping SERVER-TAILNET-HOST`를
실행하세요. 서버의 Tailscale IP 또는 호스트 이름을 사용합니다. 코딩 도구가 서버에서 실행된다면
원격 컴퓨터에서만 접속을 확인하면 됩니다.
[Tailscale CLI 문서](https://tailscale.com/docs/reference/tailscale-cli#ping)

## 2. 원격 Agent 설치

작업을 맡길 Windows PC마다 별도의 **DureClaw Agent**를 설치합니다. 설치 프로그램에 서버의
노드 연결 주소(예: `ws://SERVER-TAILNET-HOST:4000`)를 입력하고 역할 입력란에 기본값
`builder`를 그대로 둔 뒤 Agent를 실행하세요. 서버에서 다른 노드 포트를 쓰면 해당 포트를
입력하세요. macOS, Linux, 라즈베리파이는 운영체제별 가이드를 참고하세요.
[공식 Windows Agent 설치 프로그램(x64)](https://github.com/DureClaw/homepage/releases/download/v0.5.7/DureClaw-Agent-Setup-0.5.7.exe) ·
[DureClaw 운영체제별 가이드](https://dureclaw.baryon.ai/start/)

설치 프로그램에서 서버에 접속할 수 없다고 나오면 Windows PC에서 서버의 호스트 이름과 노드
포트를 확인하세요. PowerShell에서 실제 호스트 이름과 포트로
`Test-NetConnection SERVER-TAILNET-HOST -Port 4000`을 실행해 `TcpTestSucceeded : True`가
나오는지 확인합니다.

**확인:** DureClaw 서버 제어판을 여세요. 새 Agent가 승인 대기 중이면 해당 컴퓨터의 등록을
승인하고 기기 목록에서 온라인으로 표시되는지 확인하세요. 아직 Work Key가 없는 새 서버에서는
Agent가 연결된 상태로 대기하다가 Work Key가 생성되면(다음 단계에서 MCP 서비스가 연결될 때
자동으로 만들어집니다) 참가해 `get_presence`에 표시됩니다. Agent는 해당 컴퓨터에서 빌드를
실행하고 버스를 통해 결과를 돌려줍니다.

## 3. 코딩 도구 연결

### Orca

1. Orca 컴퓨터에서 Orca 1.4.276 이상을 사용하고, Orca가 띄운 에이전트의 `PATH`에 Node.js 18
   이상이 있는지 확인합니다. **Settings → Plugins**의 커뮤니티 목록에서 **DureClaw**를 찾고,
   MCP 서버 하나를 등록하는 권한을 확인한 뒤 설치하세요.
   [Orca 커뮤니티 목록](https://orca.dev/plugins/dureclaw/orca-plugin-dureclaw)

   CLI로 설치하려면 `orca plugin install dureclaw.dureclaw --catalog community`를 실행하세요.
   권한을 검토한 뒤 Orca가 출력한 승인 명령을 다시 실행합니다.
2. DureClaw 서버에서 별도의 원격 MCP 서비스를 SSE 모드로 켭니다. 공식 저장소의 소스로 MCP
   서버를 실행한다면 `mcp` 디렉터리에서 `bun install`로 의존성을 설치한 뒤
   `bun run src/index.ts --sse --host SERVER_TAILSCALE_IP`를 실행하세요. 서버의 실제 Tailscale
   IP를 사용하고, 실행 환경의 `PHOENIX_URL`에 버스 주소를 설정합니다. 서버가 요구하면
   `OAH_SECRET`도 로컬 실행 환경에 설정하세요. 기본 MCP 주소는
   `http://SERVER-TAILNET-HOST:4001/sse`입니다. Orca 컴퓨터에서
   `curl http://SERVER-TAILNET-HOST:4001/health`를 실행하세요. 실제 서버 주소와 포트를 사용해
   `"transport": "sse"`와 `"connected": true`가 나오는지 확인합니다. 이 결과는 원격 MCP에
   접속할 수 있고 서비스가 DureClaw 버스에 연결됐다는 뜻입니다.
   [DureClaw SSE 서버 설정](https://github.com/DureClaw/dureclaw/blob/main/mcp/src/index.ts#L27-L36)

   SSE에는 최신 Bun 릴리스를 사용하세요. 루프백 테스트에서 Bun 1.0.25는 `/health`에서 버스에
   연결됐다고 응답했지만, Orca 플러그인은 첫 SSE 이벤트를 기다리다 시간 초과로 종료됐습니다.
   Bun 1.4.5에서는 첫 이벤트가 전달됐고 플러그인이 `get_presence`를 완료했습니다. 이전 버전의
   Bun에서 이 시간 초과가 발생하면 서버의 Bun을 업데이트하고 SSE 서비스를 재시작한 뒤 새 코딩
   세션에서 다시 확인하세요.
3. Orca의 코딩 에이전트가 실행되는 컴퓨터에 `~/.dureclaw/orca-plugin.json`을 만듭니다.
   Windows 경로는 `%USERPROFILE%\.dureclaw\orca-plugin.json`입니다.

   ```json
   {
     "url": "http://SERVER-TAILNET-HOST:4001/sse"
   }
   ```

   서버가 비밀값을 요구하면 로컬 설정 파일의 `token`에 서버의 `OAH_SECRET` 값을 넣으세요.
   파일은 본인만 읽을 수 있게 하고(macOS/Linux에서는 `chmod 600 ~/.dureclaw/orca-plugin.json`),
   비밀값은 URL이나 채팅에 넣지 마세요. MCP 서버 주소에서 경로를 생략하면 플러그인이 `/sse`를
   붙입니다. 에이전트 환경에 `DURECLAW_MCP_URL`, `DURECLAW_MCP_TOKEN`,
   `DURECLAW_ORCA_CONFIG`가 설정돼 있으면 해당 값이 우선합니다.

**확인:** **Settings → MCP servers**의 **From plugins**에 `dureclaw`가 있는지 확인하고 사용 중인
에이전트와 워크스페이스에서 활성화하세요. `orca mcp list`로도 등록을 확인할 수 있습니다.

### Codex

Codex는 Bun으로 로컬 DureClaw MCP 서버를 실행해 stdio로 통신합니다. 이 MCP 서버는
`ws://SERVER-TAILNET-HOST:4000`에서 DureClaw 서버의 **버스**에 연결합니다. Orca, Claude Code,
Agent Skill 없이 설정할 수 있습니다.
[DureClaw의 Codex 설정](https://github.com/DureClaw/dureclaw#codex--cursor--vs-code--그-밖의-mcp-클라이언트) ·
[Codex MCP 문서](https://developers.openai.com/codex/mcp)

Codex 컴퓨터에 Git과 Bun을 설치한 뒤 다음을 실행하세요.

```sh
git clone https://github.com/DureClaw/dureclaw.git
cd dureclaw/mcp
bun install
```

Codex 사용자 설정 파일(`~/.codex/config.toml`)에 MCP 서버를 등록합니다. 내려받은 저장소의 절대
경로와 실제 노드 연결 주소를 사용하세요.

```toml
[mcp_servers.dureclaw]
command = "bun"
args = ["run", "/absolute/path/to/dureclaw/mcp/src/index.ts"]
env_vars = ["OAH_SECRET"]

[mcp_servers.dureclaw.env]
PHOENIX_URL = "ws://SERVER-TAILNET-HOST:4000"
```

서버가 비밀값을 요구하면 Codex를 실행하는 환경에 `OAH_SECRET`을 설정하세요. 설정 파일에는
환경 변수 이름만 적습니다. `codex mcp list`로 등록을 확인하고, 새 Codex 세션에서 `/mcp`로
실행 중인 MCP 서버를 확인하세요. 이어서 아래에서 실제 연결을 확인합니다.

## 4. 연결과 노드 확인

새 코딩 에이전트 세션을 열고 DureClaw의 `get_presence` 도구를 호출해 달라고 요청하세요.
`"connected": true`와 함께 `agents`에 내 원격 노드가 보이면 실제 서버에서 MCP 도구를 사용할
수 있습니다. Orca의 상태 확인과 Codex의 MCP 등록 확인은 그 전 단계입니다.

- **Tailscale에는 PC가 보이지만 DureClaw에는 없음:** 원격 Agent를 실행하고 노드 연결 주소를
  확인하세요. 원격 PC에서 `localhost`는 그 PC 자신을 가리킵니다. 서버의 Tailscale IP 또는
  호스트 이름을 사용하세요.
- **Orca에서 HTTP 401:** 로컬 설정의 `token`이 서버의 `OAH_SECRET`과 같은지 본인만 확인하고
  새 세션을 시작하세요. Codex에서는 서버가 비밀값을 요구하는 경우 실행 환경에 같은
  `OAH_SECRET`이 설정돼 있는지 확인하세요.
- **연결이 끊겼거나 노드가 없음:** `connected`가 false면 MCP 서비스의 버스 연결을 확인하세요.
  새 Codex 세션에서는 MCP 프로세스가 버스에 연결되도록 몇 초 기다린 뒤 `get_presence`를 다시
  호출하세요. 버스는 연결돼 있고 노드만 없으면 Agent 실행 상태, 서버 제어판의 승인 상태,
  그리고 Work Key 생성 여부(MCP 서비스가 연결되면 자동으로 생성됩니다)를 확인하세요.

## 5. Windows에서 샘플 빌드 실행

본인이 소유했거나 사용 허락을 받은 노드를 사용하세요. .NET SDK를 설치하고 Windows Agent의
`PATH`에서 `dotnet`을 실행할 수 있는지 확인하세요. Agent를 시작한 뒤에 .NET SDK를 설치했다면
바뀐 `PATH`가 반영되도록 Agent를 재시작하세요. 아래와 같은 자연어 작업을 처리하려면 Agent
실행 계정에 지원되는 코딩 백엔드도 설정돼 있어야 합니다(기본 Windows 정책에서 `[SHELL]`
명령은 코딩 백엔드 없이 직접 실행됩니다). 실행 파일이 없어 자연어 작업이 차단되면 Agent가
사용하는 백엔드를 확인하고 해당 실행 파일이 Agent의 `PATH`에 있는지 확인하세요.

`builder@WINDOWS-PC`를 `get_presence`에서 확인한 정확한 `name`으로 바꾸세요(Windows에서는
기본적으로 15자 컴퓨터 이름을 쓰므로 Tailscale 호스트 이름보다 짧을 수 있습니다). 다음과 같이
요청할 수 있습니다.

> DureClaw로 `builder@WINDOWS-PC`에 작업을 하나 보내 줘. 새 임시 폴더에서
> `dotnet new console -o dureclaw-sample`과 `dotnet build dureclaw-sample`을 실행하고,
> 종료 코드와 빌드 출력의 마지막 20줄을 보고하도록 요청해 줘. 돌려받은 작업 ID로
> `get_notifications`를 확인해서 작업이 끝나면 결과를 보여 줘.

**확인:** 작업이 완료됐는지, 종료 코드가 `0`인지 확인하세요. 알림에서 출력이 잘리면 DureClaw
서버 제어판의 작업 기록에서 전체 결과를 확인할 수 있습니다. 별도로 진행한 실제 Windows PC
테스트는 [검증 기록](../README.md#compatibility-what-was-and-was-not-verified)에 있습니다.

## 운영체제 및 플랫폼별 고려 사항

아래 내용은 공식
[DureClaw v0.5.7 릴리스 파일](https://github.com/DureClaw/homepage/releases/tag/v0.5.7),
[운영체제별 설치 가이드](https://dureclaw.baryon.ai/start/),
[구조와 원리 문서](https://dureclaw.baryon.ai/how/),
[`DureClaw/dureclaw`](https://github.com/DureClaw/dureclaw) MCP 서버 소스를 기준으로 확인한
내용입니다.

### 서버 OS 고려 사항

**DureClaw 서버**(기본 포트 `4000`의 Phoenix 버스)는 macOS, Windows, Linux에서 실행할 수
있습니다. 버스와 별도 원격 MCP SSE 서비스(기본 포트 `4001`)는 항상 사설망에만 바인드하세요.

| 서버 OS 및 아키텍처 | v0.5.7 공개 바이너리 / 설치 방법 | 제한 사항 및 참고 |
| --- | --- | --- |
| **macOS Apple Silicon (`arm64`)** | `DureClaw-Server-mac-arm64-0.5.7.dmg`(메뉴 막대 앱), `oah-server-darwin-arm64.tar.gz`, `bash <(curl -fsSL https://dureclaw.baryon.ai/server)`, Docker | `.dmg` 앱은 **미서명**이라 첫 실행 시 Gatekeeper 경고가 뜹니다. `DureClaw-MCP-mac-arm64.zip`도 함께 제공됩니다. |
| **macOS Intel (`x86_64`)** | Docker (`USE_DOCKER=1 bash <(curl -fsSL https://dureclaw.baryon.ai/server)` 또는 `ghcr.io/dureclaw/dureclaw:latest`) | **v0.5.7에는 Intel Mac용 서버 사전빌드 아카이브나 `.dmg`가 공개되지 않았고**, 서버 소스가 비공개라 `curl-bash` 스크립트로 소스 빌드를 할 수 없습니다. 서버는 Docker로, `@dureclaw/mcp`는 Bun으로 실행하세요. |
| **Windows x64 (`x86_64`)** | `DureClaw-Server-Setup-0.5.7.exe`(트레이 설치 프로그램, 관리자 권한 불필요), `oah-server-windows-x64.zip`(`harness_server\bin\harness_server.bat start`), Docker | Elixir/Erlang 설치가 필요 없습니다. `DureClaw-MCP-Windows.zip`도 함께 제공됩니다. |
| **Windows ARM64** | **v0.5.7에 네이티브 ARM64 서버 바이너리·설치 프로그램 없음** | Windows 11 x64 에뮬레이션으로 x64 패키지를 쓰거나 WSL2/Docker Desktop에서 Docker 이미지를 실행하세요. |
| **Linux x86_64 및 arm64** | `oah-server-linux-x86_64.tar.gz`, `oah-server-linux-arm64.tar.gz`(라즈베리파이 4/5 64비트 등), `bash <(curl -fsSL https://dureclaw.baryon.ai/server)`, Docker | GUI/트레이 설치 프로그램은 없으며 상시 가동 헤드리스 서버에 가장 적합합니다. **32비트 ARM(`armv7l`/`armv6l`) 서버 아카이브는 공개되지 않았습니다.** `@dureclaw/mcp`는 Bun으로 소스에서 실행합니다. |

서버 호스트 운영 시 핵심 확인 사항:

- **코드 서명(SmartScreen·Gatekeeper):**
  - **macOS:** `DureClaw-Server-mac-arm64-0.5.7.dmg`는 서명되지 않은 앱이므로 처음 실행할 때
    우클릭 → **열기**(또는 **시스템 설정 → 개인정보 보호 및 보안 → 그래도 열기**)가 필요합니다.
    브라우저로 아카이브를 내려받아 실행이 막히면
    `xattr -dr com.apple.quarantine ./harness_server`로 격리 속성을 제거하세요.
  - **Windows:** `DureClaw-Server-Setup-0.5.7.exe` 실행 시 Windows Defender SmartScreen
    ("Windows의 PC 보호") 경고가 나타날 수 있습니다. 공식 GitHub Releases URL인지 확인한 뒤
    **추가 정보 → 실행**을 선택하세요.
  - **Linux:** OS 수준의 SmartScreen/Gatekeeper 경고는 없으며 실행 권한(`chmod +x`)과 파일
    무결성만 확인하면 됩니다.
- **Tailscale / Headscale 사설 바인딩(`OAH_BIND_IP` 및 SSE `--host`):**
  - v0.5.7 단독 서버 바이너리를 직접 실행할 때는 `OAH_BIND_IP`에 서버의 Tailscale 사설 IP(또는
    로컬 전용 테스트 시 `127.0.0.1`)를 명시하세요. `HOST`를 지정해도 바이너리가 감지된
    `100.64.0.0/10` Tailscale 인터페이스를 자동 선택할 수 있으므로 시작 로그에서 실제 수신
    주소와 포트를 확인하세요.
  - 별도 원격 MCP SSE 서버(`@dureclaw/mcp`)는 `MCP_HOST` 기본값이 `0.0.0.0`입니다. LAN이나
    공용 인터페이스에 `/sse`, `/message`가 노출되지 않도록 `--host SERVER_TAILSCALE_IP`(또는
    `MCP_HOST`)를 지정하세요.
  - Docker로 실행할 때도 `-p 4000:4000`(`0.0.0.0`) 대신
    `-p SERVER_TAILSCALE_IP:4000:4000`처럼 사설망 IP로 포트 바인딩을 제한하세요.
- **OS 방화벽(서버 쪽 인바운드만 허용):**
  - 원격 워커는 서버로 **아웃바운드** 연결만 맺으므로 워커 컴퓨터에는 인바운드 포트를 열 필요가
    없습니다. **서버**에서는 사설망(Tailscale/Headscale)에서 들어오는 TCP `4000`(버스·REST·제어판,
    원격 Agent와 Codex 같은 stdio MCP 클라이언트용)과, 다른 컴퓨터의 Orca가 접속하는 경우 TCP
    `4001`(원격 MCP SSE)을 허용하세요.
  - **Windows Defender 방화벽:** 공용 Wi-Fi 프로필에 열지 말고 Tailscale 어댑터 또는
    `100.64.0.0/10` 대역으로 범위를 제한해 TCP `4000`(SSE 사용 시 `4001` 포함) 인바운드를
    허용하세요.
  - **macOS 응용 프로그램 방화벽:** 방화벽(**시스템 설정 → 네트워크 → 방화벽**)이 켜져 있으면
    DureClaw 서버 앱 / `beam.smp`와 `bun`(SSE)의 들어오는 연결을 허용하세요. 미서명 바이너리는
    업데이트 후 다시 허용이 필요할 수 있습니다.
  - **Linux(`ufw` / `nftables`):** 공용 인터페이스는 기본 차단으로 두고 `tailscale0` 인터페이스에만
    규칙을 추가하세요(예: `sudo ufw allow in on tailscale0 to any port 4000 proto tcp`, SSE 사용 시
    `4001`도 동일하게 추가).
- **절전 및 전원 관리:**
  - 서버가 절전 모드에 들어가면 버스와 열린 SSE 스트림이 모두 끊깁니다. 깨어난 뒤 원격 Agent는
    지수 백오프(1초~30초)로 자동 재연결되지만, **Orca 어댑터는 끊긴 SSE 스트림을 자동 재연결하지
    않으므로** 새 코딩 에이전트 세션을 시작해야 합니다.
  - Windows·macOS 서버는 AC 전원 연결 시 자동 절전을 끄거나(macOS CLI 실행 시 `caffeinate -s`
    활용), 상시 가동 머신에 서버를 두세요.
- **재부팅 및 백그라운드 유지:**
  - **Windows:** `DureClaw-Server-Setup-0.5.7.exe`는 사용자 세션 트레이 앱으로 동작합니다(로그인
    시 시작, 로그아웃 시 종료). 무인 서버라면 `oah-server-windows-x64.zip`(및 SSE 서비스)을 작업
    스케줄러(시스템 시작 시 실행)나 서비스 래퍼로 등록하세요.
  - **macOS:** `DureClaw-Server-mac-arm64-0.5.7.dmg`는 로그인한 GUI 세션에 종속됩니다(**로그인
    항목**에 등록). `./harness_server/bin/harness_server daemon`은 현재 부팅 동안만 백그라운드로
    유지되므로, 재부팅 후에도 자동 실행하려면 `launchd` LaunchAgent/LaunchDaemon을 등록하세요.
  - **Linux:** `systemd` 서비스(`Restart=on-failure`, `network-online.target`·`tailscaled.service`
    이후 시작) 또는 Docker `--restart unless-stopped` 구성이 가장 안정적입니다.
- **버스와 원격 MCP/SSE 도달성 확인:**
  - 장애 진단 시 두 포트를 나누어 확인하세요.
    - **버스(`:4000`):** `curl http://SERVER-TAILNET-HOST:4000/api/health`(Windows PowerShell에서는
      `Test-NetConnection SERVER-TAILNET-HOST -Port 4000`). 원격 Agent와 로컬 stdio MCP
      클라이언트(Codex, Claude Code, Cursor, VS Code)가 사용합니다.
    - **원격 MCP SSE(`:4001`):** `curl http://SERVER-TAILNET-HOST:4001/health`에서
      `"transport": "sse"`와 `"connected": true`가 나오는지 확인합니다. Orca 플러그인이 사용합니다.
  - **SSE용 Bun 버전:** 최신 Bun 릴리스(Bun 1.4.5에서 검증됨)를 사용하세요. 이전 Bun(1.0.25)은
    `/health`에서 `"connected": true`를 반환하면서도 첫 SSE 이벤트를 플러시하지 않아 Orca 어댑터가
    15초 후 시간 초과로 종료될 수 있습니다.

### 원격 Agent OS 및 플랫폼별 고려 사항

원격 **DureClaw Agent**(`oah-agent`)는 `ws://SERVER-TAILNET-HOST:4000`으로 아웃바운드 연결을
맺고, presence에 자신의 OS·아키텍처·기능을 알린 뒤 전달된 작업을 실행합니다.

| 워커 OS 및 아키텍처 | v0.5.7 공개 바이너리 / 설치 방법 | 제한 사항 및 참고 |
| --- | --- | --- |
| **Windows x64 (`x86_64`)** | `DureClaw-Agent-Setup-0.5.7.exe`(GUI 트레이 설치 프로그램), `oah-agent-windows-x64.exe`(단독 바이너리), `irm https://dureclaw.baryon.ai/agent.ps1 \| iex`(Bun/Node용 JS 번들) | 설치 프로그램은 관리자 권한이 필요 없고, 역할 기본값이 `builder`이며 `/VERYSILENT /SERVER=ws://... /ROLE=builder` 무인 설치를 지원합니다. |
| **Windows ARM64** | **v0.5.7에 네이티브 `oah-agent-windows-arm64.exe`·ARM64 설치 프로그램 없음** | 네이티브 ARM64 Node.js로 `agent.ps1`(`oah-agent.js`)을 실행하거나, Windows 11 x64 에뮬레이션으로 x64 바이너리·설치 프로그램을 사용하세요. (별도 경량 Go 노드인 `edgeclaw` 릴리스에는 `edgeclaw-windows-arm64.exe`가 있지만 `oah-agent`와는 별개입니다.) |
| **macOS Apple Silicon (`arm64`)** | `oah-agent-darwin-arm64`, `bash <(curl -fsSL https://dureclaw.baryon.ai/agent)` | `agent` 스크립트가 자동으로 선택합니다. |
| **macOS Intel (`x86_64`)** | `oah-agent-darwin-x64`, `bash <(curl -fsSL https://dureclaw.baryon.ai/agent)` | v0.5.7 릴리스 파일에 포함돼 있으며 `agent` 스크립트가 자동 선택합니다(서버와 달리 워커는 Intel 사전빌드 제공). |
| **Linux x64 (`x86_64`)** | `oah-agent-linux-x64`, `bash <(curl -fsSL https://dureclaw.baryon.ai/agent)` | 네이티브 바이너리이며 glibc 호환 환경이 필요합니다. |
| **Linux ARM64 (`aarch64`)** | `oah-agent-linux-arm64`, `bash <(curl -fsSL https://dureclaw.baryon.ai/agent)` | ARM64 VM 및 라즈베리파이 4/5(64비트 OS)용입니다. |
| **Linux 32비트 ARM (`armv7l`, `armv6l`)** | `bash <(curl -fsSL https://dureclaw.baryon.ai/agent)` 자동 폴백 | **네이티브 바이너리 없음.** 스크립트가 자동으로 `oah-agent.js` + Node.js(`armv7l`) 또는 `agent.py` + Python 3(`armv6l`, 라즈베리파이 Zero W 등)으로 전환합니다. |

#### Windows 워커

- **설치 프로그램 vs 단독 바이너리 vs PowerShell:** 대화형 데스크톱 PC에서는 관리자 권한(UAC)
  없이 설치되고 로그인 시 자동 실행되며 트레이에서 연결 시험·로그를 볼 수 있는
  `DureClaw-Agent-Setup-0.5.7.exe`가 편리합니다. 터미널·SSH·CI·헤드리스 환경에서는
  `oah-agent-windows-x64.exe` 또는 `agent.ps1`을 사용하고, Windows ARM64에서 x64 에뮬레이션을
  피하려면 ARM64 Node.js와 함께 `agent.ps1`을 사용하세요.
- **미서명 바이너리 SmartScreen 경고:** `DureClaw-Agent-Setup-0.5.7.exe`나
  `oah-agent-windows-x64.exe` 실행 시 Windows Defender SmartScreen 경고가 뜰 수 있습니다. 공식
  GitHub 릴리스 URL을 확인한 뒤 **추가 정보 → 실행**(수동 다운로드 파일은 PowerShell에서
  `Unblock-File`)으로 허용하세요.
- **트레이/GUI 세션 vs 헤드리스/서비스 동작:** 트레이 설치 프로그램은 로그인한 사용자의 데스크톱
  세션에서 실행되므로 로그아웃하면 중단되고 다시 로그인해야 시작됩니다. `[SCREENSHOT]`이나
  `deskclaw` 같은 GUI 작업도 대화형 데스크톱 세션이 필요해 비대화형 Windows 서비스(Session 0)에서는
  실패합니다. Windows Server나 CI 러너 같은 무인·헤드리스 환경에서는 `oah-agent-windows-x64.exe`
  또는 `agent.ps1`을 작업 스케줄러나 러너 세션에서 직접 실행하고, 노드별 캐시 토큰이
  `%USERPROFILE%\.dureclaw\token`에 저장된다는 점을 염두에 두세요.
- **`cmd.exe`, PowerShell, 코딩 백엔드 `PATH`:**
  - 직접 셸 실행(`[SHELL]`)은 PowerShell이나 bash가 아니라 `cmd.exe /c <명령>`으로 실행됩니다.
    PowerShell 문법이 필요하면 `powershell -NoProfile -Command "..."`로 명시적으로 감싸세요.
  - 자연어 작업을 처리하려면 Agent 프로세스의 `PATH`에 지원되는 코딩 백엔드(`claude`,
    `baryon`/`pi`, `opencode`, `zeroclaw`, `aider`, `codex`, `gemini`)가 있어야 합니다. 백엔드가
    없으면 자연어 작업은 차단되지만 `[SHELL]` 작업은 정상 동작합니다.
  - 새 SDK나 CLI를 설치한 뒤에는 기존 트레이·백그라운드 프로세스가 예전 `PATH`를 유지하므로
    Agent를 재시작(또는 재로그인)하세요.
- **Windows 툴체인(.NET 및 MSVC):** .NET SDK는 `dotnet`을 시스템 `PATH`에 자동 추가하지만,
  **Visual Studio / MSVC 빌드 도구**(`cl.exe`, `msbuild`)는 기본 `PATH`에 없습니다. MSVC 빌드
  작업에서는 `vswhere.exe`로 찾은 `vsdevcmd.bat` / `vcvars64.bat`을 먼저 불러오도록 구성하세요.
- **절전 및 자동 재연결:** Windows 모던 대기(Modern Standby)나 자동 절전은 Agent를 멈추고 버스
  연결을 끊습니다. 전용 빌드 PC는 AC 전원 절전을 끄세요. PC가 깨어나거나 서버가 재시작되면
  Agent는 지수 백오프(1초~30초)로 자동 재연결하고 `%USERPROFILE%\.dureclaw\token`을 재사용합니다
  (토큰이 폐기된 경우 자동으로 다시 등록 요청).

#### macOS 워커

- **Apple Silicon vs Intel:** v0.5.7에는 `oah-agent-darwin-arm64`와 `oah-agent-darwin-x64`가 모두
  공개돼 있습니다. `uname -m`에 맞는 바이너리를 쓰고, Homebrew 기본 경로가 다르다는 점(Apple
  Silicon `/opt/homebrew/bin` vs Intel `/usr/local/bin`)을 유의하세요.
- **Gatekeeper 및 격리 속성:** 공식 `agent` 스크립트처럼 `curl`로 받으면 브라우저 격리 속성이
  붙지 않습니다. 브라우저로 `oah-agent-darwin-*`를 직접 내려받은 경우
  `xattr -d com.apple.quarantine <경로>`(또는 **시스템 설정 → 개인정보 보호 및 보안**)로
  허용하고 `chmod +x <경로>`를 실행하세요.
- **Xcode / Command Line Tools 및 키체인 접근:** `xcode-select -p`가 원하는 Xcode 또는 CLT를
  가리키는지 확인하고 라이선스에 동의하세요(`sudo xcodebuild -license accept`). `codesign`이나
  `xcodebuild` 서명 빌드는 잠금 해제된 로그인 키체인이 필요한데, SSH나 백그라운드 세션에서는
  키체인이 잠겨 `errSecInteractionNotAllowed`로 실패할 수 있습니다. 서명 빌드 워커는 대화형 GUI
  세션의 LaunchAgent(`Aqua`)로 실행하거나 빌드 스크립트에서 `security unlock-keychain`으로 명시적
  잠금 해제를 수행하세요.
- **비대화형 셸 `PATH`:** `[SHELL]`은 `sh -c`로 실행되고 `launchd` 에이전트는 `~/.zshrc`나
  `~/.zprofile`을 읽지 않습니다. LaunchAgent plist의 `EnvironmentVariables`에 `PATH`(`/opt/homebrew/bin`
  또는 `/usr/local/bin`, `~/.local/bin`, `~/.bun/bin`, 버전 관리자 shim 등)를 명시해야 빌드 도구와
  코딩 백엔드(`claude`, `baryon`, `codex` 등)를 찾을 수 있습니다.
- **`caffeinate` 및 절전:** 긴 빌드나 노드 대기 중 절전으로 끊기지 않도록 **시스템 설정 → 에너지 /
  배터리**에서 AC 전원 자동 절전을 끄거나 `caffeinate -s`로 Agent를 감싸 실행하세요. 헤드리스
  Mac mini라면 정전 후 자동 시동 옵션도 켜 두는 것이 좋습니다.
- **LaunchAgent 유지:** 재부팅 후 자동 시작과 충돌 시 재시작을 위해 `~/Library/LaunchAgents/`에
  사용자 LaunchAgent를 등록하세요(`RunAtLoad`, `KeepAlive`, `PATH`·`STATE_SERVER`·`AGENT_ROLE`·`AGENT_NAME`·`PROJECT_DIR`
  환경 변수 및 로그 경로 명시). 사용자 키체인, SSH 키, GUI 캡처(`screencapture`)가 필요한 워커는
  루트 LaunchDaemon보다 사용자 LaunchAgent가 적합합니다.

#### Linux 워커

- **아키텍처 일치 및 libc(x64, ARM64, 32비트 ARM, 컨테이너):** `uname -m`에 맞춰
  `oah-agent-linux-x64`(`x86_64`) 또는 `oah-agent-linux-arm64`(`aarch64`)를 사용하세요. 32비트
  ARM(`armv7l`/`armv6l`)에서는 공식 `agent` 스크립트가 자동으로 `oah-agent.js`(Node.js) 또는
  `agent.py`(Python 3)를 사용합니다. glibc 바이너리가 돌지 않는 Alpine/musl 최소 컨테이너에서는
  Debian/Ubuntu 같은 glibc 기반 이미지를 쓰거나 Node.js/Bun으로 `oah-agent.js`를 실행하세요.
- **`systemd` 유지:** 헤드리스 서버·VM에서는 `systemd`로 Agent를 관리하세요(`/etc/systemd/system/`의
  시스템 유닛에 `User=<빌드사용자>` 지정, 또는 `~/.config/systemd/user/` 사용자 유닛 +
  `loginctl enable-linger <사용자>`로 SSH 로그아웃 후에도 유지). `After=network-online.target tailscaled.service`,
  `Restart=always`, `RestartSec=5`, 그리고 툴체인과 코딩 백엔드가 포함된 `Environment="PATH=..."`를
  명시하세요.
- **권한:** 꼭 필요하지 않다면 워커를 `root`로 실행하지 말고 전용 빌드 계정을 사용하세요. 필요한
  그룹(`docker`, GPU용 `video`/`render`, 라즈베리파이용 `gpio` 등)만 부여하고 `~/.dureclaw/token`은
  본인만 읽을 수 있게 두세요(`chmod 600`).
- **TUN vs 유저스페이스 Tailscale(VM·컨테이너·CI):** 베어메탈 Linux와 일반 VM은 `/dev/net/tun`이
  있어 커널 TUN 모드의 `tailscaled`로 `100.x.x.x`에 직접 연결됩니다. `/dev/net/tun`이 없는 비특권
  컨테이너나 제한된 CI 러너는 호스트 네트워크를 공유(`--network=host`)하거나
  `--cap-add=NET_ADMIN --device=/dev/net/tun`을 부여하거나,
  `tailscaled --tun=userspace-networking`에 아웃바운드 프록시를 연결해야 합니다—자세한 내용은
  [Tailscale 유저스페이스 네트워킹](https://tailscale.com/docs/concepts/userspace-networking)을 참고하세요.
  유저스페이스 모드에서 프록시 설정 없이 `100.x.x.x`로 직접 연결하면 실패합니다.
- **헤드리스 / SSH / CI 자동화:** 대화형 TTY가 없으면
  `bash <(curl -fsSL https://dureclaw.baryon.ai/agent)`가 Tailscale 설치 프롬프트와 다중 서버
  선택 메뉴를 건너뜁니다. `PHOENIX=ws://SERVER-TAILNET-HOST:4000`과 `ROLE=...`(Headscale 사용 시
  `JOIN=dcj1:...`)을 반드시 명시하세요. 사설망(Tailscale/Headscale) 피어는 키리스 등록 시 자동
  승인되지만, 사설망 밖에서 접속한 에이전트는 서버 제어판에서 운영자 승인이 필요합니다.

### 이종 OS 라우팅 및 검증

- **노드 역할과 이름 정하기:** Agent 기본 이름은 `<역할>@<호스트이름>`입니다(예:
  `builder@WINDOWS-PC`, `builder@mac-mini`, `tester@ubuntu-gpu`, `executor@raspberrypi`).
  역할(`builder`, `tester`, `analyst`, `executor`)은 OS를 제한하지 않으므로, `send_task`에서 `to`를
  비우면 해당 역할을 가진 **모든** 온라인 노드로 브로드캐스트됩니다. 여러 OS에서 같은 역할을
  운영한다면 호스트 이름(또는 `AGENT_NAME`)을 알아보기 쉽게 정하고 OS 전용 빌드는 반드시 `to`로
  특정 노드를 지정하세요.
- **경로·셸·인코딩·개행 차이:**
  - `[SHELL]`은 Windows에서 `cmd.exe /c`, macOS/Linux에서 `sh -c`로 실행되므로 한 OS 전용 셸
    문법을 다른 OS 노드에 그대로 쓰지 마세요.
  - 드라이브 문자·역슬래시(`C:\work\repo`)와 POSIX 경로, Linux의 대소문자 구분 파일시스템과
    Windows/macOS 기본 설정, `.exe` 확장자, `CRLF`/`LF` 개행 차이(공유 저장소는 `.gitattributes`
    커밋 권장)를 고려하세요.
  - Git 없이 원격 노드에 스크립트나 파일을 직접 써야 할 때는 DureClaw의 `[WRITE:b64]` 지시문을
    쓰면 디코딩된 원본 바이트 그대로 기록돼 Windows 코드페이지 깨짐과 개행 변환을 피할 수 있습니다.
- **Orca·Codex 클라이언트에서 실행 OS 노드를 확인하는 방법:**
  1. 작업을 보내기 전에 반드시 `get_presence`를 호출하세요(노드 이름을 추측하지 마세요). 각
     항목에는 `name`, `role`, `machine`, `os`(`windows`, `macos`, `linux`), `arch`(`x64`, `arm64`)와
     함께 `capabilities`(`os:win32`/`os:darwin`/`os:linux`, `arch:...`, 감지된 코딩 백엔드
     `claude-cli`/`pi`/`codex` 및 `visual-studio`, `powershell`, `wsl`, `nvidia-gpu`, `apple-gpu` 등)가
     포함됩니다.
  2. 다른 OS 노드로 팬아웃되지 않도록 확인한 정확한 `name`을 `send_task`의 `to`에 지정하세요.
  3. 새 노드이거나 무거운 빌드를 보내기 전에는 가벼운 확인 명령(예: Windows는
     `[SHELL] ver && where dotnet`, macOS/Linux는 `[SHELL] uname -sm`)을 먼저 실행하고
     `get_notifications`나 서버 제어판 작업 기록에서 실제 실행 노드 이름을 확인하세요.

조직에서 쓰거나 서버를 포함해 3대 이상을 동시에 연결하려면
[DureClaw 개인판·엔터프라이즈 비교](https://dureclaw.baryon.ai/pricing/)를 참고하세요.
