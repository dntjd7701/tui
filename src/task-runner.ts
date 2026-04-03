import { spawn } from 'node:child_process';
import { writeFile } from 'node:fs/promises';
import { loadConfig } from './config';
import { buildTaskExecInvocation } from './engine';
import { loadTask, saveTask } from './storage';
import type { TaskRecord } from './types';
import { appendText, readText } from './utils/fs';
import { shellEscape, timestamp } from './utils/shell';

async function appendLog(task: TaskRecord, message: string): Promise<void> {
  await appendText(task.logFile, `[${timestamp()}] ${message}\n`);
}

export async function runTaskWorker(rootDir: string, taskId: string): Promise<number> {
  const config = await loadConfig(rootDir);
  const task = await loadTask(rootDir, taskId);
  const invocation = buildTaskExecInvocation(rootDir, config, task);

  let cancelled = false;
  let activeChild: ReturnType<typeof spawn> | undefined;

  process.on('SIGTERM', () => {
    cancelled = true;
    if (activeChild && !activeChild.killed) {
      activeChild.kill('SIGTERM');
    }
  });

  task.status = 'running';
  task.updatedAt = timestamp();
  task.workerPid = process.pid;
  await saveTask(rootDir, task);
  await appendLog(task, `worker started pid=${process.pid}`);
  await appendLog(task, `spawn ${shellEscape(invocation.command)} ${invocation.args.map(shellEscape).join(' ')}`);

  const child = spawn(invocation.command, invocation.args, {
    cwd: task.workingDirectory,
    env: process.env,
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  activeChild = child;
  task.enginePid = child.pid;
  task.updatedAt = timestamp();
  await saveTask(rootDir, task);

  const stdoutChunks: Buffer[] = [];
  const stderrChunks: Buffer[] = [];
  child.stdout.on('data', chunk => {
    const buffer = Buffer.from(chunk);
    stdoutChunks.push(buffer);
    void appendText(task.logFile, buffer.toString('utf8'));
  });
  child.stderr.on('data', chunk => {
    const buffer = Buffer.from(chunk);
    stderrChunks.push(buffer);
    void appendText(task.logFile, buffer.toString('utf8'));
  });

  const exitCode = await new Promise<number | null>((resolve, reject) => {
    child.once('close', code => resolve(code));
    child.once('error', reject);
  }).catch(error => {
    task.lastError = error instanceof Error ? error.message : String(error);
    return null;
  });

  task.exitCode = exitCode;
  task.enginePid = undefined;

  if (cancelled) {
    task.status = 'cancelled';
    task.completedAt = timestamp();
    task.updatedAt = timestamp();
    task.lastError = 'cancelled by user';
    await saveTask(rootDir, task);
    await appendLog(task, 'task cancelled');
    return 1;
  }

  const stdout = Buffer.concat(stdoutChunks).toString('utf8').trim();
  const stderr = Buffer.concat(stderrChunks).toString('utf8').trim();
  const fileText = await readText(task.resultFile).catch(() => '');
  const resultText = fileText.trim() || stdout || stderr;

  if (exitCode === 0 && resultText.trim()) {
    task.status = 'completed';
    task.completedAt = timestamp();
    task.updatedAt = timestamp();
    task.lastError = undefined;
    await writeFile(task.resultFile, `${resultText.trim()}\n`, 'utf8');
    await saveTask(rootDir, task);
    await appendLog(task, 'task completed successfully');
    return 0;
  }

  task.status = 'failed';
  task.completedAt = timestamp();
  task.updatedAt = timestamp();
  task.lastError = stderr || stdout || `exit=${String(exitCode)}`;
  await saveTask(rootDir, task);
  await appendLog(task, `task failed: ${task.lastError}`);
  return 1;
}
