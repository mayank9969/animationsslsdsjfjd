import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const scriptArgs = process.argv.slice(2);
if (!scriptArgs.length) {
  console.error('Usage: node scripts/run_python.mjs <script.py> [args…]');
  process.exit(2);
}

const localPython = process.platform === 'win32'
  ? path.join(root, '.venv', 'Scripts', 'python.exe')
  : path.join(root, '.venv', 'bin', 'python');
const candidates = [
  process.env.PYTHON,
  existsSync(localPython) ? localPython : undefined,
  process.platform === 'win32' ? 'python' : 'python3',
  'python',
].filter((candidate, index, all) => candidate && all.indexOf(candidate) === index);

for (const executable of candidates) {
  const result = spawnSync(executable, scriptArgs, { cwd: root, stdio: 'inherit' });
  if (result.error?.code === 'ENOENT') continue;
  if (result.error) {
    console.error(`Could not run ${executable}: ${result.error.message}`);
    process.exit(1);
  }
  process.exit(result.status ?? 1);
}

console.error('Python 3 was not found. Set PYTHON or install Python 3.');
process.exit(1);
