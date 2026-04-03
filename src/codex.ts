import { resolve } from 'node:path';
import type { AppConfig, ExecPlan, TaskRecord } from './types';

function composePrompt(config: AppConfig, prompt: string): string {
  const trimmedPreamble = config.compatibilityPreamble.trim();
  const trimmedPrompt = prompt.trim();
  if (!trimmedPreamble) {
    return trimmedPrompt;
  }
  return `${trimmedPreamble}\n\n<user_request>\n${trimmedPrompt}\n</user_request>`;
}

export function buildExecPlan(rootDir: string, config: AppConfig, prompt: string): ExecPlan {
  const workingDirectory = resolve(rootDir, config.workingDirectory);
  return {
    mode: 'exec',
    command: config.codex.command,
    args: [
      'exec',
      ...config.codex.execDefaults,
      '--cd',
      workingDirectory,
      composePrompt(config, prompt),
    ],
    workingDirectory,
    prompt: composePrompt(config, prompt),
    notes: [
      'managed print/run 경로',
      'compatibility preamble 자동 주입',
    ],
  };
}

export function buildTaskExecArgs(rootDir: string, config: AppConfig, task: TaskRecord): string[] {
  const plan = buildExecPlan(rootDir, config, task.prompt);
  return [
    'exec',
    ...plan.args.slice(1, -1),
    '--output-last-message',
    task.resultFile,
    plan.prompt,
  ];
}

export function buildReviewArgs(rootDir: string, config: AppConfig, args: string[]): { command: string; args: string[] } {
  const workingDirectory = resolve(rootDir, config.workingDirectory);
  return {
    command: config.codex.command,
    args: [
      'review',
      ...config.codex.reviewDefaults,
      '--cd',
      workingDirectory,
      ...args,
    ],
  };
}

export function buildInteractiveArgs(rootDir: string, config: AppConfig, args: string[]): { command: string; args: string[] } {
  const workingDirectory = resolve(rootDir, config.workingDirectory);
  return {
    command: config.codex.command,
    args: [
      ...config.codex.interactiveDefaults,
      '--cd',
      workingDirectory,
      ...args,
    ],
  };
}
