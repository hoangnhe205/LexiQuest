import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');
const distDir = path.resolve(rootDir, 'dist');
const indexPath = path.join(distDir, 'index.html');
const zipOutputPath = path.resolve(rootDir, 'lexiquest-itch-html5.zip');

if (!fs.existsSync(distDir) || !fs.existsSync(indexPath)) {
  console.error(
    '[package-itch] Không tìm thấy thư mục dist/ hoặc dist/index.html. Hãy chạy build itch trước.'
  );
  process.exit(1);
}

const indexHtml = fs.readFileSync(indexPath, 'utf8');
const usesRelativeAssets =
  indexHtml.includes('src="./assets/') || indexHtml.includes('href="./assets/');
const hasRootAbsoluteAssets =
  indexHtml.includes('src="/assets/') || indexHtml.includes('href="/assets/');
const hasServiceWorker = indexHtml.includes('registerSW.js');

if (!usesRelativeAssets || hasRootAbsoluteAssets) {
  console.error(
    '[package-itch] Cảnh báo: dist/index.html chưa dùng hoàn toàn đường dẫn tương đối ./assets/. Hãy kiểm tra BUILD_TARGET=itch.'
  );
  process.exit(1);
}

if (hasServiceWorker) {
  console.error(
    '[package-itch] Cảnh báo: dist/index.html vẫn còn registerSW.js. Service Worker phải tắt khi đóng gói itch.io.'
  );
  process.exit(1);
}

function walkStats(dir) {
  let fileCount = 0;
  let totalBytes = 0;
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      const sub = walkStats(full);
      fileCount += sub.fileCount;
      totalBytes += sub.totalBytes;
    } else if (entry.isFile()) {
      fileCount += 1;
      totalBytes += fs.statSync(full).size;
    }
  }
  return { fileCount, totalBytes };
}

const stats = walkStats(distDir);
const sizeMb = (stats.totalBytes / (1024 * 1024)).toFixed(2);

console.log('====================================================');
console.log(' LexiQuest HTML5 (itch.io) Verification Report');
console.log('====================================================');
console.log(`- Đường dẫn tương đối (./): HỢP LỆ`);
console.log(`- PWA Service Worker: ĐÃ TẮT`);
console.log(`- Tổng số tệp trong dist/: ${stats.fileCount}`);
console.log(`- Tổng dung lượng dist/: ${sizeMb} MB`);

if (fs.existsSync(zipOutputPath)) {
  fs.rmSync(zipOutputPath, { force: true });
}

let zipped = false;
if (process.platform === 'win32') {
  const psCmd = `Compress-Archive -Path "${path.join(distDir, '*')}" -DestinationPath "${zipOutputPath}" -Force`;
  const res = spawnSync(
    'powershell',
    ['-NoProfile', '-NonInteractive', '-Command', psCmd],
    { stdio: 'inherit' }
  );
  zipped = res.status === 0 && fs.existsSync(zipOutputPath);
} else {
  const res = spawnSync('zip', ['-r', '-q', zipOutputPath, '.'], {
    cwd: distDir,
    stdio: 'inherit',
  });
  zipped = res.status === 0 && fs.existsSync(zipOutputPath);
}

if (zipped) {
  const zipMb = (fs.statSync(zipOutputPath).size / (1024 * 1024)).toFixed(2);
  console.log(`- Đã nén thành công: lexiquest-itch-html5.zip (${zipMb} MB)`);
  console.log('=> Sẵn sàng upload lên itch.io (Kind: HTML, Viewport: 1280x720).');
} else {
  console.log(
    '- Không thể tự động gọi zip/PowerShell. Hãy nén toàn bộ nội dung bên trong thư mục dist/ thành lexiquest-itch-html5.zip.'
  );
}
console.log('====================================================');
