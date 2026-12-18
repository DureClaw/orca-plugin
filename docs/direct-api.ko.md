# Phoenix REST API 직접 호출 (`dureclaw-direct`)

[English](direct-api.md) · [플러그인 README](../README.ko.md) · [번들 스킬](../skills/dureclaw-direct/SKILL.md)

별도의 MCP 서버 프로세스를 띄우거나 다른 봇을 경유하지 않고, **Windows(PowerShell)**, **macOS**, **Linux**에서 DureClaw 마스터 서버의 Phoenix REST API를 직접 호출해 온라인 노드 조회·작업 전달·실행 검증을 수행하는 방법입니다.

## Orca MCP 플러그인 vs. Direct REST API 비교

| 항목 | Orca 원격 MCP 플러그인 | Direct REST API (`dureclaw-direct`) |
| --- | --- | --- |
| 추가 MCP 프로세스 | 세션마다 `node` stdio-to-SSE 브리지 실행 | 없음 (PowerShell 또는 `curl` 직접 호출) |
| 필요한 서버 포트 | 원격 MCP SSE(`:4001`) + 버스(`:4000`) | 버스 / REST(`:4000`)만 필요 |
| 적용 대상 | MCP를 지원하는 Orca 에이전트 | 모든 셸, CI 러너, 코딩 에이전트 |
| 결과 및 출력 확인 | `get_notifications`는 긴 로그를 축약할 수 있음 | `GET /api/task-result/{task_id}`로 전체 `status`·`sys.machine`·`exit_code`·`output` 확인 |
| 서버 절전·재시작 대응 | SSE 연결이 끊기면 새 세션 필요 | 무상태(stateless) HTTP 요청으로 즉시 복구 |

## 전역 에이전트 스킬 설치

[`skills/dureclaw-direct/SKILL.md`](../skills/dureclaw-direct/SKILL.md)를 전역 Agent Skills 디렉터리에 복사하면 Orca, Claude Code, Codex 등 스킬 지원 에이전트가 자동으로 인식합니다.

### macOS 및 Linux

```bash
mkdir -p ~/.agents/skills/dureclaw-direct
cp skills/dureclaw-direct/SKILL.md ~/.agents/skills/dureclaw-direct/SKILL.md

# 선택: Claude Code가 ~/.agents/skills 심볼릭 링크를 쓰는 경우 연결
ln -sfn ../../.agents/skills/dureclaw-direct ~/.claude/skills/dureclaw-direct

# Orca 설치 확인
orca skills installed | grep -A 3 dureclaw-direct
```

### Windows (PowerShell)

```powershell
$dest = Join-Path $env:USERPROFILE '.agents\skills\dureclaw-direct'
New-Item -ItemType Directory -Force -Path $dest | Out-Null
Copy-Item -Path 'skills\dureclaw-direct\SKILL.md' -Destination (Join-Path $dest 'SKILL.md')
```

## 설정 파일 및 인증 분리

엔드포인트나 비밀값을 스크립트에 하드코딩하지 말고 로컬 DureClaw MCP 설정에서 동적으로 읽습니다.

| 운영체제 | 기본 `mcp.json` 경로 | 로컬 노드 토큰 경로 |
| --- | --- | --- |
| **Windows** | `%LOCALAPPDATA%\DureClaw\mcp\mcp.json` | `%USERPROFILE%\.dureclaw\token` |
| **macOS** | `~/Library/Application Support/DureClaw/mcp/mcp.json` | `~/.dureclaw/token` |
| **Linux** | `~/.config/DureClaw/mcp/mcp.json` | `~/.dureclaw/token` |

- **API 주소 변환:** `PHOENIX_URL`의 `ws://<MASTER_HOST>:4000`을 `http://<MASTER_HOST>:4000/api`로 변환합니다(`wss://`는 `https://` + `/api`).
- **최소 권한 인증 분리:**
  - 읽기 전용 호출(`GET /api/presence`, `GET /api/task-result/{task_id}`): 로컬 노드 토큰(`~/.dureclaw/token` / `%USERPROFILE%\.dureclaw\token`) 사용, 없을 때만 `OAH_SECRET` 폴백
  - 작업 전송(`POST /api/task`): **항상** 마스터 서버의 `OAH_SECRET`(`server.secret`) 사용

## 보안 가드레일

1. **비밀값 출력 금지:** 토큰, `OAH_SECRET`, `Authorization` 헤더, 전체 설정 파일을 stdout·stderr·채팅·작업 지시문에 출력하지 않습니다.
2. **리다이렉트 차단 및 10초 제한:** 인증 헤더 유출과 무한 대기를 막기 위해 `-MaximumRedirection 0` / `--max-redirs 0`과 `-TimeoutSec 10` / `--max-time 10`을 항상 지정합니다.
3. **사전 Presence 확인:** 작업을 보내기 전에 `GET /api/presence`로 `WORK_KEY`와 정확한 대상 노드 `name`(예: `builder@<NODE_NAME>`)을 확인합니다.
4. **브로드캐스트 금지:** `to`에 단일 검증 노드를 명시하고 고유 `task_id`, `work_key`, `instructions`, `"depends_on": []`를 함께 보냅니다.
5. **실행 결과 직접 검증:** 완료 알림만 믿지 말고 `GET /api/task-result/{task_id}`의 `status`, `sys.machine`, `exit_code`, `output`을 확인합니다.
6. **사설망 또는 HTTPS:** 기본 `:4000` 포트는 평문 HTTP이므로 Tailscale·Headscale·WireGuard 또는 TLS 리버스 프록시 내부에서만 사용합니다.

## 전체 실행 스크립트

복사해 바로 쓸 수 있는 **Windows PowerShell** 및 **macOS/Linux(`bash` + `curl` + `jq`)** 스크립트는 [`skills/dureclaw-direct/SKILL.md`](../skills/dureclaw-direct/SKILL.md)에 수록되어 있습니다(`curl -K -`로 토큰이 프로세스 목록에 남지 않도록 처리).

## 문제 해결

| 오류 | 원인 | 해결 방법 |
| --- | --- | --- |
| **`401 Unauthorized`** | 로컬 `mcp.json`의 `OAH_SECRET`이 마스터 서버의 `server.secret`과 불일치(Windows 클라이언트에 원격 마스터 키 대신 로컬 서버 키가 들어 있는 경우 흔함). | 마스터 호스트의 비공개 설정(`~/.dureclaw/config.json`의 `server.secret` 또는 서비스 환경변수)을 확인한 뒤 채팅에 노출하지 않고 아래 보안 프롬프트로 `mcp.json`을 갱신합니다. |
| **`403 master_required`** | `POST /api/task`에 `OAH_SECRET` 대신 워커 노드 토큰(`~/.dureclaw/token`)을 사용함. | 읽기 전용 `GET`에는 노드 토큰, 작업 전송 `POST /api/task`에는 `OAH_SECRET`을 사용합니다. |
| **리다이렉트 거부(`301`/`302`)** | 중간 프록시가 인증 요청을 리다이렉트하려 함. | `PHOENIX_URL`을 테일넷의 마스터 호스트로 직접 지정하고 리다이렉트를 다시 켜지 마세요. |
| **10초 시간 초과** | 마스터 서버 중단·절전 또는 사설망 연결 해제. | `tailscale ping <MASTER_HOST>` 및 `GET http://<MASTER_HOST>:4000/api/health`를 확인합니다. |
| **`agents` 목록 비어 있음** | `WORK_KEY` 불일치 또는 노드 승인 대기. | `/api/presence`의 `work_key`와 일치 여부를 확인하고 DureClaw 대시보드에서 대기 노드를 승인합니다. |

### Windows에서 `OAH_SECRET` 안전하게 갱신하기 (화면 출력·히스토리 노출 없음)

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
