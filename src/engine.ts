import { resolve } from 'node:path';
import type { AppConfig, EngineConfig, EngineName, ExecPlan, TaskRecord } from './types';

function fillTemplate(values: string[], replacements: Record<string, string>): string[] {
  return values.map(value => value.replace(/\{(\w+)\}/g, (_, key: string) => replacements[key] ?? ''));
}

function composePrompt(config: AppConfig, prompt: string): string {
  const trimmedPreamble = config.compatibilityPreamble.trim();
  const trimmedPrompt = prompt.trim();
  if (!trimmedPreamble) {
    return trimmedPrompt;
  }
  return `${trimmedPreamble}\n\n<user_request>\n${trimmedPrompt}\n</user_request>`;
}

export function isEngineName(value: string): value is EngineName {
  return value === 'codex' || value === 'copilot';
}

export function getEngineConfig(config: AppConfig, engineName: EngineName): EngineConfig {
  return config.engines[engineName];
}

function applyDefaults(values: string[] | undefined, replacements: Record<string, string>): string[] {
  return fillTemplate(values ?? [], replacements).filter(Boolean);
}

export function buildExecPlan(rootDir: string, config: AppConfig, prompt: string, engineName = config.activeEngine): ExecPlan {
  const engine = getEngineConfig(config, engineName);
  const workingDirectory = resolve(rootDir, config.workingDirectory);
  const composedPrompt = composePrompt(config, prompt);
  const replacements = {
    cwd: workingDirectory,
    prompt: composedPrompt,
    outputFile: '',
  };

  const args = engine.execArgsTemplate
    ? applyDefaults(engine.execArgsTemplate, replacements)
    : ['exec', ...applyDefaults(engine.execDefaults, replacements), composedPrompt];

  return {
    engine: engineName,
    mode: 'exec',
    command: engine.command,
    args,
    workingDirectory,
    prompt: composedPrompt,
    notes: [
      `active engine '${engineName}' 사용`,
      'compatibility preamble 자동 주입',
    ],
  };
}

export function buildTaskExecInvocation(rootDir: string, config: AppConfig, task: TaskRecord): { command: string; args: string[]; prompt: string } {
  const engine = getEngineConfig(config, task.engine);
  const workingDirectory = resolve(rootDir, config.workingDirectory);
  const composedPrompt = composePrompt(config, task.prompt);
  const replacements = {
    cwd: workingDirectory,
    prompt: composedPrompt,
    outputFile: task.resultFile,
  };

  const args = engine.execArgsTemplate
    ? applyDefaults(engine.execArgsTemplate, replacements)
    : [
        'exec',
        ...applyDefaults(engine.execDefaults, replacements),
        '--output-last-message',
        task.resultFile,
        composedPrompt,
      ];

  return {
    command: engine.command,
    args,
    prompt: composedPrompt,
  };
}

export function buildReviewInvocation(rootDir: string, config: AppConfig, args: string[], engineName = config.activeEngine): { command: string; args: string[] } {
  const engine = getEngineConfig(config, engineName);
  const workingDirectory = resolve(rootDir, config.workingDirectory);
  const replacements = {
    cwd: workingDirectory,
    prompt: args.join(' ').trim(),
    outputFile: '',
  };

  if (engine.reviewArgsTemplate) {
    return {
      command: engine.command,
      args: applyDefaults(engine.reviewArgsTemplate, replacements),
    };
  }

  if (!engine.reviewDefaults) {
    throw new Error(`현재 엔진 '${engineName}'은 review passthrough를 지원하지 않는다.`);
  }

  return {
    command: engine.command,
    args: ['review', ...applyDefaults(engine.reviewDefaults, replacements), ...args],
  };
}

export function buildInteractiveInvocation(rootDir: string, config: AppConfig, args: string[], engineName = config.activeEngine): { command: string; args: string[] } {
  const engine = getEngineConfig(config, engineName);
  const workingDirectory = resolve(rootDir, config.workingDirectory);
  return {
    command: engine.command,
    args: [
      ...applyDefaults(engine.interactiveDefaults, {
        cwd: workingDirectory,
        prompt: '',
        outputFile: '',
      }),
      ...args,
    ],
  };
}

