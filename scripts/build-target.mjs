import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');

const target = (process.argv[2] || '').trim().toLowerCase();
if (target !== 'itch' && target !== 'capacitor') {
  console.error(
    'Sử dụng: node scripts/build-target.mjs <itch|capacitor>'
  );
  process.exit(1);
}

const defaultApiBase = 'https://lexiquest-1.onrender.com';
const apiBaseUrl =
  process.env.VITE_API_BASE_URL?.trim() || defaultApiBase;

console.log(
  `[build-target] Đang build frontend cho target="${target}" với VITE_API_BASE_URL="${apiBaseUrl}"...`
);

const viteBin = path.resolve(rootDir, 'node_modules', 'vite', 'bin', 'vite.js');
const result = spawnSync(process.execPath, [viteBin, 'build'], {
  cwd: rootDir,
  stdio: 'inherit',
  env: {
    ...process.env,
    BUILD_TARGET: target,
    VITE_API_BASE_URL: apiBaseUrl,
  },
});

if (result.status !== 0) {
  process.exit(result.status ?? 1);
}
