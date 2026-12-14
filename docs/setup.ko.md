# DureClaw 연결과 첫 원격 빌드

[English](setup.md) · [플러그인 README](../README.ko.md)

사설망을 연결하고 원격 Agent를 설치한 다음 [Orca](#orca) 또는 [Codex](#codex)를 설정하세요.
첫 빌드에는 .NET SDK가 설치된 Windows PC를 사용할 수 있습니다.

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

조직에서 쓰거나 서버를 포함해 3대 이상을 동시에 연결하려면
[DureClaw 개인판·엔터프라이즈 비교](https://dureclaw.baryon.ai/pricing/)를 참고하세요.
