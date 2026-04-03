import type { EngineName } from './types';

const BANNER_LINES = [
  '=============================================================',
  '   /\\_/\\\\         __      __   _____',
  '  ( o.o )         \\ \\ /\\ / /  / ___/                WS',
  '   > ^ <           \\ V  V /   \\__ \\',
  '  /  _  \\          \\_/\\_/    /____/',
  ' (_/   \\_)',
  '=============================================================',
];

export function shouldPrintBanner(command: string | undefined, isPrintMode: boolean): boolean {
  if (!process.stdout.isTTY || isPrintMode) {
    return false;
  }

  return !new Set(['__worker', 'plan', 'tasks', 'task', 'logs']).has(command ?? '');
}

export function getBannerText(engine: EngineName): string {
  return [
    ...BANNER_LINES,
    ` engine: ${engine}`,
    ' switch: claude-codex switch codex|copilot "handoff note"',
    '',
  ].join('\n');
}

export function printBanner(engine: EngineName): void {
  console.log(getBannerText(engine));
}
