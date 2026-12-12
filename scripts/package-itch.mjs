import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');
const distDir = path.resolve(rootDir, 'dist');
const indexPath = path.join(distDir, 'index.html');
const zipFileName = 'lexiquest-itch-html5.zip';
const zipOutputPath = path.resolve(rootDir, zipFileName);
const MIN_VALID_ZIP_BYTES = 100 * 1024;

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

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

function removeZipIfExists() {
  if (fs.existsSync(zipOutputPath)) {
    fs.rmSync(zipOutputPath, { force: true });
  }
}

async function packageOnWindows() {
  const maxAttempts = 3; // 1 lần chính + tối đa 2 lần thử lại
  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    removeZipIfExists();
    await sleep(800);

    const res = spawnSync(
      'tar',
      ['-a', '-c', '-f', zipFileName, '-C', 'dist', '.'],
      {
        cwd: rootDir,
        stdio: 'inherit',
      }
    );

    if (res.status === 0 && fs.existsSync(zipOutputPath)) {
      return true;
    }

    if (attempt < maxAttempts) {
      console.warn(
        `[package-itch] Nén tar thử lần ${attempt}/${maxAttempts} chưa thành công (có thể do Windows Defender khóa tệp). Thử lại...`
      );
    }
  }
  return false;
}

function packageOnPosix() {
  removeZipIfExists();
  const zipRes = spawnSync('zip', ['-r', '-q', `../${zipFileName}`, '.'], {
    cwd: distDir,
    stdio: 'inherit',
  });
  if (zipRes.status === 0 && fs.existsSync(zipOutputPath)) {
    return true;
  }

  removeZipIfExists();
  const tarRes = spawnSync(
    'tar',
    ['-a', '-c', '-f', zipFileName, '-C', 'dist', '.'],
    {
      cwd: rootDir,
      stdio: 'inherit',
    }
  );
  return tarRes.status === 0 && fs.existsSync(zipOutputPath);
}

const stats = walkStats(distDir);
const sizeMb = (stats.totalBytes / (1024 * 1024)).toFixed(2);

console.log('====================================================');
console.log(' LexiQuest HTML5 (itch.io) Verification Report');
console.log('====================================================');
console.log('- Đường dẫn tương đối (./): HỢP LỆ');
console.log('- PWA Service Worker: ĐÃ TẮT');
console.log(`- Tổng số tệp trong dist/: ${stats.fileCount}`);
console.log(`- Tổng dung lượng dist/: ${sizeMb} MB`);

removeZipIfExists();

const zipped =
  process.platform === 'win32' ? await packageOnWindows() : packageOnPosix();

if (!zipped || !fs.existsSync(zipOutputPath)) {
  console.error(
    `[package-itch] LỖI: Không thể tạo tệp ${zipFileName} từ thư mục dist/.`
  );
  process.exit(1);
}

const zipBytes = fs.statSync(zipOutputPath).size;
if (zipBytes <= MIN_VALID_ZIP_BYTES) {
  console.error(
    `[package-itch] LỖI: Tệp ${zipFileName} quá nhỏ (${zipBytes} bytes <= 102400 bytes).`
  );
  process.exit(1);
}

const zipMb = (zipBytes / (1024 * 1024)).toFixed(2);
console.log(`- Đã nén thành công: ${zipFileName} (${zipMb} MB)`);
console.log('=> Sẵn sàng upload lên itch.io (Kind: HTML, Viewport: 1280x720).');
console.log('====================================================');
