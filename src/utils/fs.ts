import { mkdir, readFile, readdir, writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';

export async function ensureDir(path: string): Promise<void> {
  await mkdir(path, { recursive: true });
}

export async function writeJson(path: string, data: unknown): Promise<void> {
  await ensureDir(dirname(path));
  await writeFile(path, `${JSON.stringify(data, null, 2)}\n`, 'utf8');
}

export async function readJson<T>(path: string): Promise<T> {
  const raw = await readFile(path, 'utf8');
  return JSON.parse(raw) as T;
}

export async function readJsonFiles<T>(dir: string): Promise<T[]> {
  const entries = await readdir(dir, { withFileTypes: true }).catch(() => []);
  const values: T[] = [];
  for (const entry of entries) {
    if (!entry.isFile() || !entry.name.endsWith('.json')) {
      continue;
    }
    values.push(await readJson<T>(`${dir}/${entry.name}`));
  }
  return values;
}

export async function appendText(path: string, text: string): Promise<void> {
  await ensureDir(dirname(path));
  const current = await readFile(path, 'utf8').catch(() => '');
  await writeFile(path, `${current}${text}`, 'utf8');
}

export async function readText(path: string): Promise<string> {
  return await readFile(path, 'utf8');
}

