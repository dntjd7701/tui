import { resolve } from 'node:path';
import { readJson } from './utils/fs';
import type { AppConfig } from './types';

export async function loadConfig(rootDir: string): Promise<AppConfig> {
  return await readJson<AppConfig>(resolve(rootDir, 'claude-codex.config.json'));
}

