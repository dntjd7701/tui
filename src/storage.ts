import { resolve } from 'node:path';
import type { TaskRecord } from './types';
import { ensureDir, readJson, readJsonFiles, writeJson } from './utils/fs';

export function getStatePaths(rootDir: string) {
  const stateDir = resolve(rootDir, 'state');
  return {
    stateDir,
    tasksDir: resolve(stateDir, 'tasks'),
    logsDir: resolve(stateDir, 'logs'),
    resultsDir: resolve(stateDir, 'results'),
  };
}

export async function ensureState(rootDir: string): Promise<void> {
  const paths = getStatePaths(rootDir);
  await ensureDir(paths.tasksDir);
  await ensureDir(paths.logsDir);
  await ensureDir(paths.resultsDir);
}

export function getTaskPath(rootDir: string, id: string): string {
  return resolve(getStatePaths(rootDir).tasksDir, `${id}.json`);
}

export function getLogPath(rootDir: string, id: string): string {
  return resolve(getStatePaths(rootDir).logsDir, `${id}.log`);
}

export function getResultPath(rootDir: string, id: string): string {
  return resolve(getStatePaths(rootDir).resultsDir, `${id}.md`);
}

export async function saveTask(rootDir: string, task: TaskRecord): Promise<void> {
  await writeJson(getTaskPath(rootDir, task.id), task);
}

export async function loadTask(rootDir: string, id: string): Promise<TaskRecord> {
  return await readJson<TaskRecord>(getTaskPath(rootDir, id));
}

export async function listTasks(rootDir: string): Promise<TaskRecord[]> {
  const tasks = await readJsonFiles<TaskRecord>(getStatePaths(rootDir).tasksDir);
  return tasks.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

