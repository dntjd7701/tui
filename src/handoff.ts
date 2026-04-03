import { randomUUID } from 'node:crypto';
import { spawn } from 'node:child_process';
import { resolve } from 'node:path';
import type { AppConfig, EngineName, HandoffDocument, LatestTaskSummary } from './types';
import { listTasks, saveHandoff } from './storage';
import { readText } from './utils/fs';
import { timestamp } from './utils/shell';

async function runCapture(command: string, args: string[], cwd: string): Promise<{ code: number | null; output: string }> {
  const child = spawn(command, args, {
    cwd,
    env: process.env,
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  const chunks: Buffer[] = [];
  child.stdout.on('data', chunk => chunks.push(Buffer.from(chunk)));
  child.stderr.on('data', chunk => chunks.push(Buffer.from(chunk)));
  const code = await new Promise<number | null>(resolveCode => {
    child.once('close', exitCode => resolveCode(exitCode));
    child.once('error', () => resolveCode(null));
  });
  return {
    code,
    output: Buffer.concat(chunks).toString('utf8').trim(),
  };
}

function compactText(value: string, limit = 2400): string {
  const normalized = value.replace(/\s+/g, ' ').trim();
  if (normalized.length <= limit) {
    return normalized;
  }
  return `${normalized.slice(0, limit - 3)}...`;
}

async function buildLatestTaskSummary(rootDir: string): Promise<LatestTaskSummary | undefined> {
  const tasks = await listTasks(rootDir);
  const latest = tasks[0];
  if (!latest) {
    return undefined;
  }
  const resultPreview = latest.resultFile
    ? compactText(await readText(latest.resultFile).catch(() => ''), 1200)
    : undefined;

  return {
    id: latest.id,
    engine: latest.engine,
    status: latest.status,
    prompt: compactText(latest.prompt, 600),
    createdAt: latest.createdAt,
    resultPreview: resultPreview || undefined,
    resultFile: latest.resultFile,
  };
}

export async function createHandoffDocument(rootDir: string, config: AppConfig, targetEngine: EngineName, note?: string): Promise<{ handoff: HandoffDocument; path: string }> {
  const workingDirectory = resolve(rootDir, config.workingDirectory);
  const repositoryRoot = await runCapture('git', ['rev-parse', '--show-toplevel'], workingDirectory);
  const gitBranch = await runCapture('git', ['branch', '--show-current'], workingDirectory);
  const gitStatus = await runCapture('git', ['status', '--short'], workingDirectory);

  const handoff: HandoffDocument = {
    handoffId: randomUUID(),
    createdAt: timestamp(),
    sourceEngine: config.activeEngine,
    targetEngine,
    workingDirectory,
    repositoryRoot: repositoryRoot.code === 0 ? repositoryRoot.output : undefined,
    gitBranch: gitBranch.code === 0 ? gitBranch.output : undefined,
    gitStatus: gitStatus.output ? gitStatus.output.split('\n').slice(0, 100) : [],
    note: note?.trim() || undefined,
    latestTask: await buildLatestTaskSummary(rootDir),
  };

  const path = await saveHandoff(rootDir, handoff);
  return { handoff, path };
}

export function buildHandoffPrompt(handoff: HandoffDocument, handoffPath: string): string {
  return [
    '이 세션은 다른 엔진에서 handoff 받아 이어서 시작하는 새 세션이다.',
    `handoff 문서 경로: ${handoffPath}`,
    '먼저 아래 JSON을 기준으로 현재 작업 상태를 파악한 뒤 이어서 작업하라.',
    '<handoff_json>',
    JSON.stringify(handoff, null, 2),
    '</handoff_json>',
  ].join('\n\n');
}
