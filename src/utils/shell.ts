export function timestamp(): string {
  return new Date().toISOString();
}

export function shellEscape(value: string): string {
  return `'${value.replace(/'/g, `'\\''`)}'`;
}

