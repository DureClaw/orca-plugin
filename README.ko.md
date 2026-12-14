# Orca용 DureClaw

지금 쓰는 코딩 도구에서 다른 컴퓨터에 빌드를 맡기고 결과를 확인할 수 있습니다.
이 [Orca](https://github.com/stablyai/orca) 플러그인은 Orca가 실행하는 코딩 에이전트를 내
[DureClaw](https://dureclaw.baryon.ai/) 기기에 연결합니다.

[English](README.md)

## 시작하기

- **Orca** — **Settings → Plugins → Community**에서 DureClaw v0.1.0을 설치하고
  [플러그인을 설정하세요](docs/setup.ko.md#orca). [Orca 커뮤니티 목록](https://orca.dev/plugins/dureclaw/orca-plugin-dureclaw)
- **Codex** — [DureClaw MCP 서버를 등록하세요](docs/setup.ko.md#codex). Codex는 Orca와
  Claude Code 없이 연결할 수 있습니다.

### 원격 컴퓨터 연결하기

1. **같은 테일넷에 연결합니다.** **DureClaw 서버**와 작업을 맡길 모든 원격 컴퓨터에 Tailscale을
   설치합니다. 코딩 도구가 다른 컴퓨터에서 실행된다면 그 컴퓨터도 같은 사설망을 통해 서버에
   접속할 수 있어야 합니다. 이 가이드는 Tailscale을 사용합니다. DureClaw는 Headscale도 안내합니다.
   [네트워크와 서버 설정](docs/setup.ko.md#1-사설망-연결)
2. **각 원격 컴퓨터에 DureClaw Agent를 설치합니다.** 실제 빌드는 이 별도 프로그램이 실행합니다.
   Windows 공식 노드 설치 프로그램이나 운영체제별 가이드를 사용하세요. 서버의 Tailscale IP 또는
   호스트 이름을 노드 연결 주소에 입력하고 Agent가 DureClaw 서버의 버스에 연결됐는지 확인합니다.
   [원격 Agent 설치](docs/setup.ko.md#2-원격-agent-설치)
3. **코딩 도구를 연결하고 노드를 확인합니다.** Orca 플러그인은 Orca 컴퓨터에서 실행되며 서버의
   별도 원격 MCP 주소(기본 포트 4001, 경로 `/sse`)에 연결합니다. 새 세션을 열어 내 노드가 보이는지
   확인하세요. [코딩 도구 설정과 첫 빌드](docs/setup.ko.md#3-코딩-도구-연결)

[설치 가이드](docs/setup.ko.md)에서 네트워크 접속 확인부터 Windows 빌드 결과 확인까지 따라 할 수 있습니다.

## 운영체제 및 플랫폼별 고려 사항

머신을 연결하기 전에 각 OS에 맞는 서버·워커 패키지와 운영 제약 사항을 확인하세요(전체
바이너리 표와 세부 안내는
[운영체제 및 플랫폼별 고려 사항](docs/setup.ko.md#운영체제-및-플랫폼별-고려-사항) 참고).

- **서버 OS(macOS / Windows / Linux):** v0.5.7은 macOS Apple Silicon, Windows x64,
  Linux x86_64/arm64 서버 사전빌드(및 미서명 macOS `.dmg`·Windows x64 트레이 설치 프로그램)를
  제공합니다. **Intel Mac**과 **Windows ARM64**용 서버 사전빌드는 공개되지 않았으므로 Intel
  Mac에서는 Docker를 사용하세요. 서버는 `OAH_BIND_IP`로, 별도 Bun SSE 서비스(`:4001`)는
  `--host`로 사설망에 바인드하고 최신 Bun을 사용하며 서버 절전을 끄세요(SSE가 끊기면 Orca는
  새 세션이 필요합니다).
  [서버 OS 가이드](docs/setup.ko.md#서버-os-고려-사항)
- **원격 Agent OS(Windows / macOS / Linux):** v0.5.7은 Windows x64(설치 프로그램·단독 `.exe`),
  macOS Apple Silicon/Intel, Linux x64/arm64 워커 바이너리를 제공합니다(32비트 ARM은 JS/Python
  폴백). **Windows ARM64** 네이티브 `oah-agent` 바이너리는 없으므로 ARM64 Node.js로
  `agent.ps1`을 실행하거나 x64 에뮬레이션을 사용하세요. 워커는 아웃바운드 연결만 사용하며
  절전 해제 후 자동 재연결되고, 자연어 작업을 처리하려면 빌드 도구와 코딩 백엔드가 `PATH`에
  있어야 합니다.
  [원격 Agent OS 가이드](docs/setup.ko.md#원격-agent-os-및-플랫폼별-고려-사항)
- **이종 OS 라우팅 및 확인:** `[SHELL]`은 Windows에서 `cmd.exe /c`, macOS/Linux에서 `sh -c`로
  실행됩니다. 여러 OS가 `builder` 같은 역할을 공유할 때는 반드시 `get_presence`로 `os`·`arch`·`capabilities`를
  확인한 뒤 `send_task`의 `to`에 정확한 노드 이름을 지정하세요.
  [이종 OS 라우팅](docs/setup.ko.md#이종-os-라우팅-및-검증)

## 다른 코딩 도구

Codex, Cursor, VS Code의 MCP 연결과 Gemini CLI 확장, Claude Code 플러그인의 설치 방법이
공식 문서에 있습니다. 다른 MCP 호환 코딩 도구도 각 도구의 설정을 통해 연결할 수 있습니다.
선택 사항인 Agent Skills(`SKILL.md`)는 MCP 연결 후 버스 사용 방법을 알려 줍니다.
[DureClaw README](https://github.com/DureClaw/dureclaw/blob/main/README.md)

## Orca 호환성

macOS의 Orca 1.4.309에서 커뮤니티 목록의 v0.1.0을 새로 설치해 `dureclaw` MCP 서버 등록을
확인했습니다. 실제 서버 인증과 노드 접속 상태는 [연결 확인](docs/setup.ko.md#4-연결과-노드-확인)에서
내 서버로 확인하세요. 별도의 개발용 플러그인 테스트에서는 실제 Windows PC에 빌드 작업을 보내고
결과를 받았습니다. [세부 검증 결과와 권한 안내](README.md#compatibility-what-was-and-was-not-verified)

## 라이선스

이 플러그인은 [MIT](LICENSE)입니다. DureClaw 서버·에이전트·설치 프로그램은 별도 약관을 따릅니다:
<https://dureclaw.baryon.ai/terms/>
