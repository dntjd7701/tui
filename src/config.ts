import { resolve } from 'node:path';
import { readJson, writeJson } from './utils/fs';
import type { AppConfig, EngineName } from './types';

export async function loadConfig(rootDir: string): Promise<AppConfig> {
  return await readJson<AppConfig>(resolve(rootDir, 'claude-codex.config.json'));
}

export async function saveConfig(rootDir: string, config: AppConfig): Promise<void> {
  await writeJson(resolve(rootDir, 'claude-codex.config.json'), config);
}

export async function setActiveEngine(rootDir: string, engine: EngineName): Promise<AppConfig> {
  const config = await loadConfig(rootDir);
  config.activeEngine = engine;
  await saveConfig(rootDir, config);
  return config;
}
