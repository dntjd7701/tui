# Claude Code Codex

`claude-code`의 사용 흐름을 닮은 상위 CLI를 만들고, 실제 실행 엔진은 `codex`를 사용하도록 구성한 실험 프로젝트다.

핵심 목표는 다음과 같다.

- 기본 인터랙티브 실행은 `codex` TUI에 그대로 위임한다.
- `claude-code`처럼 `-p/--print`, `resume`, `mcp`, `login/logout`, `doctor` 같은 상위 진입점을 제공한다.
- 장시간 실행과 결과 추적은 자체 task store로 관리한다.
- `codex exec` 호출 시 호환용 preamble을 자동으로 앞에 붙인다.

## 빠른 시작

```bash
cd claude-code-codex
bun install
bun run ./src/index.ts doctor
bun run ./src/index.ts plan "현재 프로젝트를 분석해줘"
bun run ./src/index.ts -p "현재 프로젝트를 분석해줘"
```

기본 인터랙티브 모드:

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
- Codex 기반 interactive / headless 실행
- 백그라운드 작업 저장소와 로그/결과 파일
- 진단 명령과 실행 계획 미리보기

`server`, `ssh`, IDE bridge, 원본 수준의 Ink UI, 원격 세션 프로토콜 같은 대규모 기능은 아직 포함하지 않았다.

## 설정

설정 파일은 [claude-codex.config.json](/Users/woosung/Documents/claude-code/claude-code-codex/claude-codex.config.json) 이다.

- `workingDirectory`: 실제 Codex가 작업할 디렉터리
- `compatibilityPreamble`: `codex exec` 앞에 붙일 호환 프롬프트
- `codex.command`: Codex 실행 파일 경로
- `codex.interactiveDefaults`: interactive 모드 기본 인자
- `codex.execDefaults`: print/run 모드 기본 인자
- `codex.reviewDefaults`: `review` 위임 시 기본 인자

## 상태 파일

작업 상태는 아래에 저장된다.

- `state/tasks/*.json`
- `state/logs/*.log`
- `state/results/*.md`

## 아키텍처

개요 문서는 [docs/architecture.md](/Users/woosung/Documents/claude-code/claude-code-codex/docs/architecture.md) 에 정리했다.

