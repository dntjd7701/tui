# Claude Code Codex

`claude-code`의 사용 흐름을 닮은 상위 CLI를 만들고, 실제 실행 엔진은 `codex` 또는 `copilot`로 바꿔가며 사용할 수 있게 구성한 실험 프로젝트다. interactive UI는 상위가 다시 그리지 않고, 각 엔진의 native UI를 그대로 passthrough 한다.

핵심 목표는 다음과 같다.

- 기본 interactive UI는 현재 활성 엔진의 native UI를 그대로 사용한다.
- 엔진 전환은 `engine set`으로 기본 엔진만 바꾸거나, `switch`로 handoff JSON을 만든 뒤 다른 엔진 세션을 즉시 다시 띄운다.
- `claude-code`처럼 `-p/--print`, `resume`, `mcp`, `login/logout`, `doctor` 같은 상위 진입점을 제공한다.
- 장시간 실행과 결과 추적은 자체 task store로 관리한다.
- 엔진 전환은 설정 파일에 저장되며 `engine set codex|copilot`으로 바꾼다.
- 실행 시 활성 엔진과 전환 힌트를 담은 ASCII 배너를 출력한다.

## 빠른 시작

```bash
cd claude-code-codex
bun install
bun run ./src/index.ts doctor
bun run ./src/index.ts engine
bun run ./src/index.ts engine set copilot
bun run ./src/index.ts switch codex "방금까지 진행 상황을 이어서 계속해"
bun run ./src/index.ts plan "현재 프로젝트를 분석해줘"
bun run ./src/index.ts -p "현재 프로젝트를 분석해줘"
```

기본 interactive 모드:

```bash
bun run ./src/index.ts
```

또는 초기 프롬프트와 함께:

```bash
bun run ./src/index.ts "현재 저장소를 살펴보고 구조를 설명해줘"
```

## 주요 명령

- 기본 실행: `claude-codex [prompt]`
- print 모드: `claude-codex -p "<prompt>"`
- 관리형 실행: `claude-codex run [--foreground] "<prompt>"`
- 엔진 확인: `claude-codex engine`
- 엔진 전환: `claude-codex engine set codex|copilot`
- 엔진 토글: `claude-codex engine toggle`
- handoff 전환: `claude-codex switch codex|copilot [note]`
- 계획 확인: `claude-codex plan "<prompt>"`
- 작업 목록: `claude-codex tasks`
- 로그 보기: `claude-codex logs <task-id>`
- 재시도: `claude-codex retry <task-id>`
- 취소: `claude-codex cancel <task-id>`
- 세션 재개: `claude-codex resume [args...]`
- MCP 위임: `claude-codex mcp [args...]`
- 인증: `claude-codex auth login`, `claude-codex auth logout`

## 현재 범위

이 프로젝트는 `claude-code` 전체 기능을 재구현하지 않는다. 대신 다음 계층을 우선 구현했다.

- Claude 스타일 진입점과 일부 명령 이름 호환
- Codex/Copilot 기반 interactive / headless 실행
- 백그라운드 작업 저장소와 로그/결과 파일
- 진단 명령과 실행 계획 미리보기

`server`, `ssh`, IDE bridge, 원본 수준의 Ink UI, 원격 세션 프로토콜 같은 대규모 기능은 아직 포함하지 않았다.

## 설정

설정 파일은 [claude-codex.config.json](/Users/woosung/Documents/claude-code/claude-code-codex/claude-codex.config.json) 이다.

- `workingDirectory`: 실제 활성 엔진이 작업할 디렉터리
- `activeEngine`: 현재 활성 엔진
- `compatibilityPreamble`: managed 실행 앞에 붙일 호환 프롬프트
- `engines.codex.command`: Codex 실행 파일 경로
- `engines.copilot.command`: Copilot 실행 파일 경로
- `engines.*.interactiveDefaults`: interactive 모드 기본 인자
- `engines.*.execDefaults` 또는 `execArgsTemplate`: print/run 모드 인자
- `engines.*.reviewDefaults` 또는 `reviewArgsTemplate`: review 위임 인자

현재 기본 `copilot` 설정은 가장 보수적인 템플릿만 넣어 두었다. 로컬 CLI 형식이 다르면 `execArgsTemplate`를 수정하면 된다.

## handoff 전환

`switch` 명령은 다음 순서로 동작한다.

1. 현재 활성 엔진, 최신 task 결과, git 상태를 모아 handoff JSON을 만든다.
2. `state/handoffs/*.json`에 저장한다.
3. target 엔진을 기본 엔진으로 설정한다.
4. handoff JSON 내용을 초기 프롬프트로 넘겨 새 interactive 세션을 띄운다.

예시:

```bash
bun run ./src/index.ts switch copilot "방금 수정한 파일 기준으로 다음 작업을 이어가"
```

## 상태 파일

작업 상태는 아래에 저장된다.

- `state/tasks/*.json`
- `state/logs/*.log`
- `state/results/*.md`
- `state/handoffs/*.json`

## 아키텍처

개요 문서는 [docs/architecture.md](/Users/woosung/Documents/claude-code/claude-code-codex/docs/architecture.md) 에 정리했다.
