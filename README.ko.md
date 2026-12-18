<div align="center">

<img src="assets/icon.png" alt="DureClaw 아이콘" width="76" height="76" />

# Orca용 DureClaw

**Orca 코딩 에이전트나 무상태 REST 호출로 원격 Windows·macOS·Linux·브라우저 노드에 빌드·테스트·셸 작업을 직접 맡기세요.**

[![Orca 커뮤니티 플러그인](https://img.shields.io/badge/Orca_Plugin-v0.1.0-0284c7?style=flat-square)](https://orca.dev/plugins/dureclaw/orca-plugin-dureclaw)
[![실행 수준](https://img.shields.io/badge/execution-declarative-0f766e?style=flat-square)](#보안-및-권한)
[![호스트 권한](https://img.shields.io/badge/capabilities-none-15803d?style=flat-square)](#보안-및-권한)
[![Node](https://img.shields.io/badge/node-%3E%3D18-334155?style=flat-square)](README.md#development)
[![License: MIT](https://img.shields.io/badge/license-MIT-475569?style=flat-square)](LICENSE)

[빠른 시작](#빠른-시작) · [Direct REST API](#방법-b--direct-rest-api-스킬) · [아키텍처](#아키텍처) · [보안 및 권한](#보안-및-권한) · [문제 해결](#문제-해결) · [English](README.md)

<br />

<img src="assets/cover.png" alt="Orca용 DureClaw: 원격 MCP SSE 브리지와 Phoenix REST 직접 호출로 Windows, macOS, Linux 노드에 작업을 전달하는 아키텍처" width="100%" />

</div>

---

## 두 가지 연결 방식

이 저장소는 사설 [DureClaw](https://dureclaw.baryon.ai/) 플릿에 작업을 보내는 **두 가지 경로**를 제공합니다.

1. **Orca 원격 MCP 플러그인** ([`orca-plugin.json`](orca-plugin.json)) — 호스트 권한(`capabilities`)이 **0개**인 `declarative` 플러그인으로, Orca가 실행하는 에이전트에 `dureclaw` MCP 서버를 등록합니다.
2. **Direct Phoenix REST 스킬** ([`skills/dureclaw-direct/SKILL.md`](skills/dureclaw-direct/SKILL.md)) — MCP 프로세스를 띄우거나 다른 봇을 경유하지 않고 **Windows(PowerShell)·macOS·Linux**에서 마스터 서버 REST API를 직접 호출합니다.

---

## 아키텍처

```mermaid
flowchart TB
  Agent["Orca 에이전트 · 셸 · CI"]

  subgraph Paths["작업 전달 경로"]
    direction LR
    MCP["경로 A · Orca MCP 플러그인\nNode stdio-to-SSE 브리지 → :4001/sse"]
    REST["경로 B · dureclaw-direct 스킬\nPowerShell / curl → :4000/api"]
  end

  Bus["DureClaw 마스터 버스\nTailscale / Headscale 사설망"]

  subgraph Fleet["사설 플릿 노드 (아웃바운드 전용)"]
    direction LR
    Win["builder@win-pc\nWindows x64 · .NET / MSVC"]
    Mac["builder@mac-box\nmacOS arm64 · Xcode"]
    Lin["tester@gpu-node\nLinux · Docker / CUDA"]
  end

  Agent -->|MCP 도구| MCP
  Agent -->|리다이렉트 차단 · 10초 제한| REST
  MCP -->|Bearer 토큰| Bus
  REST -->|OAH_SECRET / 노드 토큰| Bus
  Bus -->|to: 단일 노드 지정| Win
  Bus -->|to: 단일 노드 지정| Mac
  Bus -->|to: 단일 노드 지정| Lin
```

### Orca MCP 플러그인 vs. Direct REST 스킬

| 구분 | Orca MCP 플러그인 | Direct REST 스킬 |
| --- | --- | --- |
| **추가 프로세스** | 세션마다 무의존성 `node` stdio 브리지 실행 | 없음 (기본 PowerShell 또는 `curl`) |
| **필요한 포트** | 원격 MCP SSE(`:4001`) + 버스(`:4000`) | 버스 / REST(`:4000`)만 필요 |
| **적합한 상황** | Orca 세션에서 `get_presence`, `send_task` 호출 | Windows·macOS·Linux 셸, CI 러너, MCP 없는 에이전트 |
| **결과 확인 범위** | `get_notifications`는 긴 로그를 축약할 수 있음 | `/api/task-result/{task_id}`로 전체 `status`·`sys.machine`·`exit_code`·`output` 검증 |
| **서버 절전 대응** | SSE가 끊기면 새 에이전트 세션 필요 | 무상태 HTTP 요청으로 즉시 복구 |
| **인증 분리** | `~/.dureclaw/orca-plugin.json`의 단일 토큰 | 읽기 전용은 로컬 노드 토큰, 작업 전송(`POST /api/task`)은 `OAH_SECRET` |

---

## 빠른 시작

> **사전 준비:** DureClaw 서버, 원격 노드, 클라이언트 머신을 같은 사설망(Tailscale 또는 Headscale)에 연결하고 각 원격 머신에 DureClaw Agent를 설치합니다. 전체 단계별 안내는 [`docs/setup.ko.md`](docs/setup.ko.md)를 참고하세요.

### 방법 A — Orca 커뮤니티 플러그인 (60초)

1. **플러그인 설치:** Orca의 **Settings → Plugins → Community**에서 **DureClaw**를 설치합니다([Orca 커뮤니티 목록](https://orca.dev/plugins/dureclaw/orca-plugin-dureclaw)). CLI: `orca plugin install dureclaw.dureclaw --catalog community`
2. **로컬 설정 파일 생성:** Orca 실행 머신에 설정 파일을 만듭니다(에이전트 `PATH`에 Node.js 18+ 필요).
   - **macOS / Linux:** `~/.dureclaw/orca-plugin.json` (`chmod 600`)
   - **Windows:** `%USERPROFILE%\.dureclaw\orca-plugin.json`

   ```json
   {
     "url": "http://<MASTER_HOST>:4001/sse",
     "token": "<OAH_SECRET>"
   }
   ```
3. **활성화 및 확인:** **Settings → MCP servers → From plugins**에서 `dureclaw`를 켜고 새 세션에서 `get_presence`를 호출해 `"connected": true`와 대상 노드를 확인합니다.

### 방법 B — Direct REST API 스킬

번들 스킬 [`skills/dureclaw-direct/SKILL.md`](skills/dureclaw-direct/SKILL.md)를 전역 스킬 디렉터리에 설치합니다.

```bash
# macOS / Linux
SKILL_DIR="$HOME/.agents/skills/dureclaw-direct"
mkdir -p "$SKILL_DIR"
cp skills/dureclaw-direct/SKILL.md "$SKILL_DIR/SKILL.md"
ln -sfn ../../.agents/skills/dureclaw-direct \
  "$HOME/.claude/skills/dureclaw-direct"
orca skills installed | grep -A 3 dureclaw-direct
```

| 운영체제 | 로컬 `mcp.json` | 노드 토큰 (`GET` 읽기) |
| --- | --- | --- |
| **Windows** | `%LOCALAPPDATA%\DureClaw\mcp\mcp.json` | `%USERPROFILE%\.dureclaw\token` |
| **macOS** | `~/Library/Application Support/DureClaw/mcp/mcp.json` | `~/.dureclaw/token` |
| **Linux** | `~/.config/DureClaw/mcp/mcp.json` | `~/.dureclaw/token` |

> `GET /api/presence`·`GET /api/task-result/{task_id}`는 로컬 노드 토큰(없으면 `OAH_SECRET` 폴백)을, 작업 전송(`POST /api/task`)은 항상 `mcp.json`의 마스터 `OAH_SECRET`(`server.secret`)을 사용합니다.

- 리다이렉트 차단(`-MaximumRedirection 0` / `--max-redirs 0`), 10초 제한, 사전 `GET /api/presence` 확인, 브로드캐스트 금지, `GET /api/task-result/{task_id}` 실실행 검증을 강제합니다.
- 전체 PowerShell 및 `bash`/`curl` 예제는 [`docs/direct-api.ko.md`](docs/direct-api.ko.md)와 [`skills/dureclaw-direct/SKILL.md`](skills/dureclaw-direct/SKILL.md)에 있습니다.

---

## 다른 코딩 도구 및 운영체제 안내

- **Codex / Cursor / VS Code / Gemini CLI / Claude Code:** Codex는 Orca 없이 로컬 stdio MCP로 연결할 수 있습니다([Codex 설정](docs/setup.ko.md#codex)). 그 밖의 클라이언트는 [DureClaw 공식 README](https://github.com/DureClaw/dureclaw/blob/main/README.md)를 참고하세요.
- **OS별 바이너리·방화벽·이종 OS 라우팅:** Intel Mac(Docker) 및 Windows ARM64(`agent.ps1`/에뮬레이션) 주의 사항과 `[SHELL]` 구문 차이(`cmd.exe /c` vs `sh -c`)는 [`docs/setup.ko.md#운영체제-및-플랫폼별-고려-사항`](docs/setup.ko.md#운영체제-및-플랫폼별-고려-사항)을 참고하세요.

---

## 보안 및 권한

- **실행 수준 `declarative` · 호스트 권한 없음:** 워커·패널·훅·capabilities가 없으며 Orca 워크스페이스·터미널·비밀값에 접근할 수 없습니다.
- **인라인 어댑터(`src/adapter.js`):** Orca 매니페스트 v2가 커스텀 헤더 SSE URL이나 플러그인 폴더 변수를 지원하지 않아 무의존성 Node 어댑터를 `node -e`로 내장합니다. 설정한 origin 외 리다이렉트를 거부하고 파일을 쓰거나 포트를 열지 않습니다.
- **비밀값 및 네트워크 수칙:** `OAH_SECRET`과 토큰을 출력·로그·채팅에 남기지 말고, 평문 HTTP 포트(`:4000`, `:4001`)는 반드시 Tailscale·Headscale·WireGuard 또는 HTTPS 프록시 안에서만 사용하세요.

---

## 문제 해결

| 증상 / HTTP 상태 | 경로 | 원인 및 조치 |
| --- | --- | --- |
| **`401 Unauthorized`** | Direct REST | 로컬 `mcp.json`의 `OAH_SECRET`이 마스터 `server.secret`과 불일치. 마스터 호스트에서 비밀값을 비공개 확인한 뒤 [`Read-Host -AsSecureString`](docs/direct-api.ko.md#windows에서-oah_secret-안전하게-갱신하기-화면-출력히스토리-노출-없음) 절차로 갱신하세요. |
| **`403 master_required`** | Direct REST | `POST /api/task`에 `OAH_SECRET` 대신 노드 토큰(`~/.dureclaw/token`)을 전달함. 읽기·전송 토큰을 분리하세요. |
| **`answered HTTP 401`** | Orca MCP | `~/.dureclaw/orca-plugin.json`의 `token` 오류. 서버 `OAH_SECRET`과 맞춘 뒤 새 세션을 여세요. |
| **`This operation was aborted` (15초)** | Orca MCP | 구버전 Bun(1.0.25)의 SSE 플러시 지연. 서버 Bun을 최신 버전(1.4.5 검증)으로 업데이트하세요. |
| **`the connection to … closed`** | Orca MCP | 서버 절전·재시작으로 SSE 종료. 새 세션을 열거나 무상태 `dureclaw-direct`를 사용하세요. |
| **`agents` 목록 비어 있음** | 공통 | `WORK_KEY` 불일치 또는 DureClaw 대시보드에서 노드 승인 대기 상태. |

검증 범위와 알려진 제한 사항은 [영문 README 검증 표](README.md#compatibility-what-was-and-was-not-verified)에 기록되어 있습니다.

## 라이선스

이 플러그인과 번들 스킬은 [MIT](LICENSE)입니다. DureClaw 서버·에이전트·설치 프로그램은 별도 약관을 따릅니다: <https://dureclaw.baryon.ai/terms/>
