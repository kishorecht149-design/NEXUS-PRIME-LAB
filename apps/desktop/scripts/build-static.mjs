import { cpSync, existsSync, mkdirSync, rmSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const appRoot = resolve(__dirname, '..');
const sourceDir = resolve(appRoot, 'static');
const outDir = resolve(appRoot, 'out');

if (!existsSync(sourceDir)) {
  throw new Error(`Static source directory not found: ${sourceDir}`);
}

rmSync(outDir, { recursive: true, force: true });
mkdirSync(outDir, { recursive: true });
cpSync(sourceDir, outDir, { recursive: true });

console.log(`NEXUS static desktop shell generated at ${outDir}`);
