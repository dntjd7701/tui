#!/usr/bin/env bun

import { spawn } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { resolve } from 'node:path';
import { existsSync } from 'node:fs';
import { loadConfig } from './config';
import { buildExecPlan, buildInteractiveArgs, buildReviewArgs } from './codex';
import { CLI_ENTRY_FILE, ROOT_DIR } from './runtime';
import { ensureState, getLogPath, getResultPath, listTasks, loadTask, saveTask } from './storage';
import { runTaskWorker } from './task-runner';
import type { ParsedArgs, RunMode, TaskRecord } from './types';
import { readText } from './utils/fs';
import { timestamp } from './utils/shell';

const BOOLEAN_FLAGS = new Set(['foreground', 'print', 'help', 'h']);
const PASSTHROUGH_COMMANDS = new Set([
  'resume',
  'mcp',
  'login',
  'logout',
  'completion',
  'features',
  'fork',
  'app',
  'cloud',
  'debug',
  'exec',
]);

function printHelp(): void {
  console.log(`Claude Code Codex

Usage:
  bun run ./src/index.ts [prompt]
  bun run ./src/index.ts -p "<prompt>"
  bun run ./src/index.ts <command> [options]

Commands:
  run [--foreground] "<prompt>"   관리형 codex exec 실행
  plan "<prompt>"                 실제 실행 계획 출력
  tasks                           저장된 작업 목록
  task <task-id>                  작업 상세 JSON
  logs <task-id>                  작업 로그 출력
  retry <task-id>                 동일 prompt로 재실행
  cancel <task-id>                실행 중 작업 취소
  doctor                          codex/bun/config 상태 점검
  review [args...]                codex review 위임
  auth login|logout               codex 인증 위임
  resume [args...]                codex resume 위임
  mcp [args...]                   codex mcp 위임

Options:
  -p, --print                     print/headless 모드
  --foreground                    run 명령을 현재 터미널에서 실행
`);
}

function parseArgs(argv: string[]): ParsedArgs {
  const flags: Record<string, string | boolean> = {};
  const positionals: string[] = [];

  for (let index = 0; index < argv.length; index += 1) {
    const value = argv[index]!;
    if (value === '-p') {
      flags.print = true;
      continue;
    }
    if (value === '-h') {
      flags.help = true;
      continue;
    }
    if (value.startsWith('--')) {
      const [rawKey, rawValue] = value.slice(2).split('=');
      const key = rawKey.trim();
      if (rawValue !== undefined) {
        flags[key] = rawValue;
        continue;
      }
      if (BOOLEAN_FLAGS.has(key)) {
        flags[key] = true;
        continue;
      }
      const next = argv[index + 1];
      if (next && !next.startsWith('-')) {
        flags[key] = next;
        index += 1;
      } else {
        flags[key] = true;
      }
      continue;
    }
    positionals.push(value);
  }

  return { flags, positionals };
}

function createTask(rootDir: string, prompt: string, workingDirectory: string): TaskRecord {
  const id = randomUUID();
  return {
    id,
    prompt,
    status: 'queued',
    createdAt: timestamp(),
    updatedAt: timestamp(),
    workingDirectory,
    logFile: getLogPath(rootDir, id),
    resultFile: getResultPath(rootDir, id),
  };
}

async function startWorker(rootDir: string, taskId: string, runMode: RunMode): Promise<number> {
  const child = spawn('bun', [CLI_ENTRY_FILE, '__worker', taskId], {
    cwd: rootDir,
    env: process.env,
    detached: runMode === 'background',
    stdio: 'ignore',
  });
  if (runMode === 'background') {
    child.unref();
  }
  if (!child.pid) {
    throw new Error('worker spawn 실패');
  }
  return child.pid;
}

async function createManagedTask(prompt: string, runMode: RunMode): Promise<TaskRecord> {
  await ensureState(ROOT_DIR);
  const config = await loadConfig(ROOT_DIR);
  const workingDirectory = resolve(ROOT_DIR, config.workingDirectory);
  const task = createTask(ROOT_DIR, prompt, workingDirectory);
  await saveTask(ROOT_DIR, task);

  const pid = await startWorker(ROOT_DIR, task.id, runMode);
  task.workerPid = pid;
  task.updatedAt = timestamp();
  await saveTask(ROOT_DIR, task);
  return task;
}

async function runManagedForeground(prompt: string): Promise<number> {
  await ensureState(ROOT_DIR);
  const config = await loadConfig(ROOT_DIR);
  const task = createTask(ROOT_DIR, prompt, resolve(ROOT_DIR, config.workingDirectory));
  await saveTask(ROOT_DIR, task);

  const code = await runTaskWorker(ROOT_DIR, task.id);
  const finished = await loadTask(ROOT_DIR, task.id);
  if (existsSync(finished.resultFile)) {
    const text = await readText(finished.resultFile).catch(() => '');
    if (text.trim()) {
      console.log(text.trim());
    }
  }
  return code;
}

async function forwardToCodex(args: string[]): Promise<number> {
  const config = await loadConfig(ROOT_DIR);
  const child = spawn(config.codex.command, args, {
    cwd: resolve(ROOT_DIR, config.workingDirectory),
    env: process.env,
    stdio: 'inherit',
  });

  return await new Promise<number>(resolveCode => {
    child.once('close', code => resolveCode(code ?? 1));
    child.once('error', () => resolveCode(1));
  });
}

async function planCommand(prompt: string): Promise<void> {
  if (!prompt.trim()) {
    throw new Error('plan 명령에는 prompt가 필요하다.');
  }
  const config = await loadConfig(ROOT_DIR);
  const plan = buildExecPlan(ROOT_DIR, config, prompt);
  console.log(JSON.stringify(plan, null, 2));
}

async function runCommand(prompt: string, foreground: boolean): Promise<number> {
  if (!prompt.trim()) {
    throw new Error('run 명령에는 prompt가 필요하다.');
  }

  if (foreground) {
    return await runManagedForeground(prompt);
  }

  const task = await createManagedTask(prompt, 'background');
  console.log(`task created: ${task.id}`);
  console.log(`worker pid: ${task.workerPid}`);
  console.log(`log file: ${task.logFile}`);
  console.log(`result file: ${task.resultFile}`);
  return 0;
}

async function tasksCommand(): Promise<void> {
  const tasks = await listTasks(ROOT_DIR);
  for (const task of tasks) {
    console.log(`${task.id} | ${task.status} | ${task.createdAt} | ${task.prompt}`);
  }
}

async function taskCommand(taskId: string): Promise<void> {
  console.log(JSON.stringify(await loadTask(ROOT_DIR, taskId), null, 2));
}

async function logsCommand(taskId: string): Promise<void> {
  const task = await loadTask(ROOT_DIR, taskId);
  console.log(await readText(task.logFile).catch(() => ''));
}

async function retryCommand(taskId: string): Promise<number> {
  const task = await loadTask(ROOT_DIR, taskId);
  const retried = await createManagedTask(task.prompt, 'background');
  console.log(`retry task created: ${retried.id}`);
  console.log(`worker pid: ${retried.workerPid}`);
  return 0;
}

async function cancelCommand(taskId: string): Promise<number> {
  const task = await loadTask(ROOT_DIR, taskId);
  task.status = 'cancel_requested';
  task.updatedAt = timestamp();
  await saveTask(ROOT_DIR, task);

  if (task.workerPid) {
    try {
      process.kill(task.workerPid, 'SIGTERM');
      console.log(`cancel signal sent to pid=${task.workerPid}`);
      return 0;
    } catch (error) {
      task.status = 'cancelled';
      task.lastError = error instanceof Error ? error.message : String(error);
      task.updatedAt = timestamp();
      task.completedAt = timestamp();
      await saveTask(ROOT_DIR, task);
      console.log(`cancel failed, marked as cancelled: ${task.lastError}`);
      return 1;
    }
  }

  task.status = 'cancelled';
  task.updatedAt = timestamp();
  task.completedAt = timestamp();
  await saveTask(ROOT_DIR, task);
  console.log('task marked as cancelled');
  return 0;
}

async function doctorCommand(): Promise<number> {
  await ensureState(ROOT_DIR);
  const config = await loadConfig(ROOT_DIR);
  const taskCount = (await listTasks(ROOT_DIR)).length;
  const checks: Array<{ label: string; args: string[] }> = [
    { label: 'codex', args: ['--version'] },
    { label: 'bun', args: ['--version'] },
  ];

  console.log(`root: ${ROOT_DIR}`);
  console.log(`workingDirectory: ${resolve(ROOT_DIR, config.workingDirectory)}`);
  console.log(`taskCount: ${taskCount}`);
  console.log(`compatibilityPreamble: ${config.compatibilityPreamble ? 'configured' : 'empty'}`);

  for (const check of checks) {
    const command = check.label === 'bun' ? 'bun' : config.codex.command;
    const code = await new Promise<number>(resolveCode => {
      const child = spawn(command, check.args, {
        cwd: ROOT_DIR,
        env: process.env,
        stdio: ['ignore', 'pipe', 'pipe'],
      });
      const chunks: Buffer[] = [];
      child.stdout.on('data', chunk => chunks.push(Buffer.from(chunk)));
      child.stderr.on('data', chunk => chunks.push(Buffer.from(chunk)));
      child.once('close', exitCode => {
        const output = Buffer.concat(chunks).toString('utf8').trim();
        console.log(`${check.label}: exit=${String(exitCode ?? 1)} ${output}`);
        resolveCode(exitCode ?? 1);
      });
      child.once('error', error => {
        console.log(`${check.label}: error ${error.message}`);
        resolveCode(1);
      });
    });
    if (code !== 0) {
      return 1;
    }
  }

  return 0;
}

async function passthroughReview(args: string[]): Promise<number> {
  const config = await loadConfig(ROOT_DIR);
  const prepared = buildReviewArgs(ROOT_DIR, config, args);
  return await forwardToCodex(prepared.args);
}

async function passthroughInteractive(args: string[]): Promise<number> {
  const config = await loadConfig(ROOT_DIR);
  const prepared = buildInteractiveArgs(ROOT_DIR, config, args);
  return await forwardToCodex(prepared.args);
}

async function main(): Promise<void> {
  await ensureState(ROOT_DIR);
  const rawArgs = process.argv.slice(2);
  const parsed = parseArgs(rawArgs);
  const [first, ...rest] = parsed.positionals;

  if (parsed.flags.help || first === 'help') {
    printHelp();
    return;
  }

  if (first === '__worker') {
    const taskId = rest[0];
    if (!taskId) {
      throw new Error('__worker requires task id');
    }
    process.exitCode = await runTaskWorker(ROOT_DIR, taskId);
    return;
  }

  if (parsed.flags.print) {
    const prompt = parsed.positionals.join(' ').trim();
    if (!prompt) {
      throw new Error('-p/--print 모드에는 prompt가 필요하다.');
    }
    process.exitCode = await runManagedForeground(prompt);
    return;
  }

  if (!first) {
    process.exitCode = await passthroughInteractive([]);
    return;
  }

  switch (first) {
    case 'plan':
      await planCommand(rest.join(' ').trim());
      return;
    case 'run':
      process.exitCode = await runCommand(rest.join(' ').trim(), Boolean(parsed.flags.foreground));
      return;
    case 'tasks':
      await tasksCommand();
      return;
    case 'task':
      if (!rest[0]) {
        throw new Error('task id가 필요하다.');
      }
      await taskCommand(rest[0]);
      return;
    case 'logs':
      if (!rest[0]) {
        throw new Error('task id가 필요하다.');
      }
      await logsCommand(rest[0]);
      return;
    case 'retry':
      if (!rest[0]) {
        throw new Error('task id가 필요하다.');
      }
      process.exitCode = await retryCommand(rest[0]);
      return;
    case 'cancel':
      if (!rest[0]) {
        throw new Error('task id가 필요하다.');
      }
      process.exitCode = await cancelCommand(rest[0]);
      return;
    case 'doctor':
      process.exitCode = await doctorCommand();
      return;
    case 'review':
      process.exitCode = await passthroughReview(rest);
      return;
    case 'auth':
      if (rest[0] === 'login') {
        process.exitCode = await forwardToCodex(['login', ...rest.slice(1)]);
        return;
      }
      if (rest[0] === 'logout') {
        process.exitCode = await forwardToCodex(['logout', ...rest.slice(1)]);
        return;
      }
      throw new Error('auth는 login 또는 logout만 지원한다.');
    default:
      if (PASSTHROUGH_COMMANDS.has(first)) {
        process.exitCode = await forwardToCodex([first, ...rest]);
        return;
      }
      process.exitCode = await passthroughInteractive(rawArgs);
  }
}

main().catch(error => {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
});
