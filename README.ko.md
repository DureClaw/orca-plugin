# Orca용 DureClaw — 빠른 시작

**DureClaw는 Claude만이 아니라, 지금 쓰는 코딩 도구에 내 컴퓨터들을 연결합니다.
[Orca](https://github.com/stablyai/orca)에서는 이 플러그인이 기본 연결 방법입니다.** Orca가 실행하는
에이전트를 내 [DureClaw](https://dureclaw.baryon.ai) 기기에 연결합니다. 플러그인은 Orca에 `dureclaw`
MCP 서버 하나를 추가하고, 에이전트의 MCP 메시지를 **내가 설정한** DureClaw 원격 MCP 주소로 전달합니다.

DureClaw가 연결되는 방식은 세 가지로 나뉩니다.

- **Orca — 네이티브 플러그인(이 저장소).** Orca에서 설치하면 Orca가 실행하는 모든 에이전트가
  `dureclaw` 도구를 받습니다.
- **다른 코딩 도구 — MCP 연결(각 도구에서 설정).** [DureClaw README](https://github.com/DureClaw/dureclaw#readme)에
  Codex, Cursor, VS Code, Gemini CLI(확장), Claude Code(플러그인) 설정 방법이 있고, 같은 MCP 서버를
  다른 MCP 호환 코딩 도구에서도 쓸 수 있습니다. 이 설정들은 DureClaw 쪽 기능이며, 이 플러그인이
  설치하거나 테스트하지 않습니다.
- **Agent Skills — 사용 안내만.** DureClaw는 에이전트에게 버스를 언제 어떻게 쓰는지 알려 주는
  `SKILL.md`도 제공합니다. 스킬만 설치해서는 도구가 내 기기에 연결되지 않습니다. 위 두 연결 중
  하나가 필요합니다.

자세한 설명(권한, 문제 해결, 호환성)은 [영문 README](README.md)에 있습니다.

> **상태: 0.1.0, 초기 버전.** macOS의 Orca에서 로컬 테스트용 가짜 서버(fixture)로 확인했고, 실제
> DureClaw 서버에서도 끝까지 확인했습니다. Orca가 띄운 에이전트가 이 플러그인으로 실제 Windows PC
> (Windows 11 x64, Node 24.15.0)에 빌드 작업을 보냈고, PC가 이 저장소를 새 임시 폴더에 받아
> `orca-plugin.json`을 다시 만들고(저장소의 파일과 바이트 단위로 동일) 어댑터 테스트 8개를 모두
> 통과한 뒤 결과가 Orca로 돌아왔습니다. 긴 출력은 `get_notifications`에서 잘려 보이므로 전체 출력과
> 종료 코드는 DureClaw 서버의 작업 기록에서 확인했습니다. GitHub에서 `orca plugin install`로
> 설치하는 경로는 **아직 확인하지 않았습니다.**

## 하지 않는 일

- DureClaw 서버나 노드를 설치·실행·노출·재설정하지 않습니다. 이미 돌아가는 주소를 직접 넣어야 합니다.
- 주소와 비밀값이 들어 있지 않습니다. 설정 파일을 만들기 전에는 어디에도 접속하지 않습니다.
- 아무것도 설치하지 않습니다. Orca를 돌리는 컴퓨터의 `PATH`에 `node`가 이미 있어야 합니다.

## 준비물

- Orca 1.4.276 이상
- Orca를 돌리는 컴퓨터에 Node.js 18 이상 (`node --version`)
- **원격 MCP(SSE)** 가 켜진 DureClaw 서버 (기본 포트 4001, 경로 `/sse`)
- Orca 컴퓨터에서 그 주소로 접속 가능할 것 (같은 컴퓨터, 내부망, Tailscale 등)
- 서버 비밀값(`OAH_SECRET`), 서버에 설정돼 있다면
- 연결된 노드 하나 이상 (아래 데모는 DureClaw 에이전트가 깔린 Windows PC)

먼저 Orca 컴퓨터에서 주소를 확인하세요.

```sh
curl http://<서버 주소>:4001/health
```

`"connected": true`여야 작업이 노드로 전달됩니다.

## 1. 설치

```sh
orca plugin install DureClaw/orca-plugin-dureclaw
```

처음에는 Orca가 거절하면서 플러그인이 받게 될 권한(`node -e …`로 시작하는 MCP 서버 `dureclaw` 하나)을
보여 줍니다. 읽어 본 뒤, 안내된 `--approve <fingerprint>` 명령을 다시 실행하세요.

## 2. 주소 설정

Orca를 돌리는 컴퓨터에 `~/.dureclaw/orca-plugin.json`을 만듭니다
(Windows는 `%USERPROFILE%\.dureclaw\orca-plugin.json`).

```json
{
  "url": "http://<서버 주소>:4001",
  "token": "<서버 비밀값>"
}
```

```sh
chmod 600 ~/.dureclaw/orca-plugin.json
```

`token`은 서버에 비밀값이 없으면 생략합니다. 주소(URL) 안에 비밀값을 넣지 마세요. 설정은 **새로 시작한**
에이전트 세션부터 적용됩니다.

## 3. 연결과 노드 확인

1. Orca **Settings → MCP servers**의 **From plugins**에 `dureclaw`가 보이는지 확인합니다.
2. 새 에이전트를 열고 이렇게 요청합니다.

   > dureclaw의 `get_presence` 도구를 호출하고 결과를 그대로 보여 줘.

   `"connected": true`와 내 노드(예: `builder@MY-WINDOWS-PC`)가 보이면 됩니다. 목록이 비어 있으면
   노드가 서버에 붙지 않은 것이므로 노드 쪽을 확인하세요.

## 4. 첫 데모: Windows 노드에서 샘플 빌드

버려도 되는 샘플 프로젝트로 해 보세요.

> dureclaw 도구를 써서 `builder@MY-WINDOWS-PC`에 작업을 보내 줘. 지시: "%TEMP% 아래 새 빈 폴더에서
> `dotnet new console -o dureclaw-sample` 실행 후 `dotnet build dureclaw-sample` 실행. 종료 코드와
> 출력 마지막 20줄을 보고." 그다음 돌려받은 task_id로 `get_notifications`를 확인해서 결과를 보여 줘.

작업은 그 컴퓨터에서 노드의 권한으로 실행됩니다. 내가 소유했거나 사용 허락을 받은 컴퓨터에만 보내세요.

## 선택 사항: DureClaw 엔터프라이즈

이 플러그인은 무료 오픈소스(MIT)입니다. 플러그인 자체에는 유료 기능, 라이선스 확인, 사용 추적, 대수
제한이 없고, 어떤 DureClaw 플랜을 쓰든 똑같이 동작합니다.

연결하는 DureClaw 서버에는 별도 약관이 있습니다. 개인판은 1인이 서버 포함 2대까지 동시에 연결해
무료로 쓸 수 있습니다. 3대 이상을 동시에 연결하거나 조직에서(여러 사람이 한 서버를 함께) 쓰려면
DureClaw 엔터프라이즈가 필요합니다. 해당된다면 공식 페이지에서 확인하세요:
[DureClaw 개인판·엔터프라이즈 비교](https://dureclaw.baryon.ai/pricing/)

## 비밀값 주의

서버 비밀값은 오케스트레이터가 쓰는 강한 권한입니다. 설정 파일은 본인만 읽게 두고(`chmod 600`),
DureClaw 기본 주소는 암호화되지 않은 `http`이므로 같은 컴퓨터나 사설망(Tailscale, WireGuard)에서만
쓰거나 TLS 뒤에 두세요.

## 자주 나오는 문제

| 메시지 | 해결 |
| --- | --- |
| `no endpoint configured` | 2단계의 설정 파일이 없습니다. |
| `answered HTTP 401 (check the token)` | `token`이 틀렸거나 없습니다. |
| `cannot reach …` | 주소 오타, 서버 꺼짐, 방화벽, VPN 꺼짐. `curl …/health`로 확인하세요. |
| Orca에 `Command not found` | 에이전트의 `PATH`에 `node`가 없습니다. |
| 도구는 되는데 노드가 없음 | 서버가 버스에 붙지 않았거나 노드가 연결되지 않았습니다. |

## 라이선스

이 플러그인은 [MIT](LICENSE)입니다. DureClaw 서버·에이전트·설치 프로그램은 별도 약관을 따릅니다:
<https://dureclaw.baryon.ai/terms/>
