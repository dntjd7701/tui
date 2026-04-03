# 아키텍처

## 목적

이 프로젝트는 `claude-code` 전체를 다시 쓰는 대신, 사용자가 기대하는 상위 사용 흐름을 유지하면서 실제 엔진만 `codex`로 교체하는 호환 셸이다.

## 계층

```text
user argv
  -> compatibility router
  -> managed task layer (optional)
  -> codex process launcher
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
- `tasks`
- `task`
- `logs`
- `retry`
- `cancel`
- `doctor`

## 실행 모델

### interactive

- 사용자가 별도 하위 명령 없이 CLI를 실행하면 `codex` interactive TUI로 전달한다.
- 필요하면 초기 프롬프트만 붙여서 Codex가 그대로 세션을 시작한다.

### print / run

- 상위 CLI가 prompt에 compatibility preamble을 붙인다.
- `codex exec --output-last-message <file>` 형태로 실행한다.
- stdout/stderr는 로그 파일에 남기고 최종 메시지는 결과 파일에 저장한다.

## 상태 저장

- task 1건당 JSON 1개
- log 1건당 `.log` 1개
- result 1건당 `.md` 1개
- 백그라운드 실행은 별도 worker 프로세스로 분리

## 설계 원칙

- 사용자 경험의 1차 진입점은 Claude 스타일로 제공한다.
- 실제 모델/툴 실행은 Codex에 위임한다.
- 아직 없는 기능은 조용히 흉내 내지 않고 명시적으로 범위를 제한한다.
- task 추적과 진단은 상위 CLI가 책임진다.

