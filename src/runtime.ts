import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const THIS_FILE = fileURLToPath(import.meta.url);

export const ROOT_DIR = resolve(dirname(THIS_FILE), '..');
export const CLI_ENTRY_FILE = resolve(ROOT_DIR, 'src/index.ts');

