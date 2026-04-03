# 아키텍처

## 목적

이 프로젝트는 `claude-code` 전체를 다시 쓰는 대신, 사용자가 기대하는 상위 사용 흐름을 유지하면서 실제 엔진만 `codex` 또는 `copilot`로 교체하는 호환 셸이다. 인터랙티브 UX는 상위가 재구현하지 않고 엔진의 native UI를 그대로 사용한다.

## 계층

```text
user argv
  -> compatibility router
  -> native interactive passthrough or headless runner
  -> handoff document builder
  -> managed task layer (optional)
  -> codex/copilot subprocess launcher
  -> task/log/result store
```

## 명령 분류

### 1. passthrough

아래 명령은 최대한 Codex 원형을 유지한 채 그대로 전달한다.

- 기본 interactive 실행
- `resume`
- `mcp`
- `login`
- `logout`
- `completion`
- `features`
- `fork`
- `app`
- `cloud`
- `debug`

### 2. managed

아래 명령은 상위 CLI가 상태를 관리한 뒤 `codex exec`를 호출한다.

- `-p`, `--print`
- `run`
- `plan`
- `engine`
- `switch`
- `tasks`
- `task`
- `logs`
- `retry`
- `cancel`
- `doctor`

## 실행 모델

### interactive

- 사용자가 별도 하위 명령 없이 CLI를 실행하면 현재 활성 엔진의 native interactive UI로 전달한다.
- 상위 CLI는 화면을 직접 그리지 않는다.
- 따라서 실행 중 무중단 전환 대신 `switch` 명령으로 세션을 재기동한다.

### print / run

- 상위 CLI가 prompt에 compatibility preamble을 붙인다.
- `codex`는 `exec --output-last-message <file>` 경로를 사용한다.
- `copilot`은 설정된 `execArgsTemplate` 경로를 사용한다.
- stdout/stderr는 로그 파일에 남기고 최종 메시지는 결과 파일에 저장한다.

## handoff 모델

- `switch <target> [note]` 실행 시 handoff JSON을 생성한다.
- handoff JSON에는 source/target engine, working directory, git branch, git status, latest task/result preview, 사용자 note를 넣는다.
- target 엔진은 이 JSON을 초기 프롬프트로 받아 새 세션을 시작한다.

## 상태 저장

- task 1건당 JSON 1개
- log 1건당 `.log` 1개
- result 1건당 `.md` 1개
- 백그라운드 실행은 별도 worker 프로세스로 분리

## 설계 원칙

- 사용자 경험의 1차 진입점은 Claude 스타일로 제공한다.
- 실제 모델/툴 실행은 현재 활성 엔진에 위임한다.
- 아직 없는 기능은 조용히 흉내 내지 않고 명시적으로 범위를 제한한다.
- task 추적과 진단은 상위 CLI가 책임진다.
