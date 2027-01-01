import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { validateDistIndexHtml } from './smoke-test-helpers.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');
const distDir = path.resolve(rootDir, 'dist');
const distAssetsDir = path.resolve(distDir, 'assets');
const indexPath = path.join(distDir, 'index.html');

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.webmanifest': 'application/manifest+json',
};

function startStaticServer(root) {
  return new Promise((resolve, reject) => {
    const server = http.createServer((req, res) => {
      try {
        const reqUrl = new URL(req.url || '/', 'http://127.0.0.1');
        const pathname = decodeURIComponent(reqUrl.pathname);
        const relPath = pathname.replace(/^\/+/, '');
        let targetPath = path.resolve(root, relPath || 'index.html');

        if (!targetPath.startsWith(root)) {
          res.statusCode = 403;
          res.end('Forbidden');
          return;
        }

        if (!fs.existsSync(targetPath) || fs.statSync(targetPath).isDirectory()) {
          if (path.extname(targetPath)) {
            res.statusCode = 404;
            res.end('Not found');
            return;
          }
          targetPath = path.join(root, 'index.html');
        }

        const ext = path.extname(targetPath).toLowerCase();
        res.setHeader(
          'Content-Type',
          MIME_TYPES[ext] || 'application/octet-stream'
        );
        fs.createReadStream(targetPath).pipe(res);
      } catch (err) {
        res.statusCode = 500;
        res.end(String(err));
      }
    });

    server.on('error', reject);
    server.listen(0, '127.0.0.1', () => {
      const address = server.address();
      if (!address || typeof address === 'string') {
        reject(new Error('Không lấy được cổng server cục bộ.'));
        return;
      }
      resolve({ server, port: address.port });
    });
  });
}

async function loadPlaywrightChromium() {
  for (const pkgName of ['playwright', '@playwright/test']) {
    try {
      const mod = await import(pkgName);
      if (mod?.chromium) {
        return mod.chromium;
      }
    } catch {
      // Package not installed; continue checking fallback.
    }
  }
  return null;
}

async function run() {
  if (!fs.existsSync(distDir) || !fs.existsSync(indexPath)) {
    console.error(
      '[smoke-test] LỖI: Không tìm thấy dist/ hoặc dist/index.html. Hãy chạy npm run build trước.'
    );
    process.exit(1);
  }

  const indexHtml = fs.readFileSync(indexPath, 'utf8');
  const validation = validateDistIndexHtml(indexHtml, {
    maxStartupTags: 10,
    maxScriptTags: 7,
    existingFiles: (relPath) => {
      const fullPath = path.resolve(distDir, relPath);
      if (!fullPath.startsWith(distDir) || !fs.existsSync(fullPath)) {
        return false;
      }
      if (relPath.startsWith('assets/')) {
        const assetFile = path.resolve(
          distAssetsDir,
          relPath.slice('assets/'.length)
        );
        return fs.existsSync(assetFile) && fs.statSync(assetFile).isFile();
      }
      return fs.statSync(fullPath).isFile();
    },
  });

  if (!validation.ok) {
    console.error('[smoke-test] Kiểm tra tĩnh dist/index.html THẤT BẠI:');
    for (const err of validation.errors) {
      console.error(`  - ${err}`);
    }
    process.exit(1);
  }

  console.log(
    `[smoke-test] Kiểm tra tĩnh đạt: #root hợp lệ, ${validation.stats.scriptCount}/7 thẻ <script>, ${validation.stats.startupTagCount}/10 thẻ script+modulepreload, ${validation.stats.localAssetRefs.length} asset tồn tại trong dist/assets/.`
  );

  const chromium = await loadPlaywrightChromium();
  if (!chromium) {
    console.warn(
      '[smoke-test] Cảnh báo nhẹ: Môi trường chưa cài Playwright — bỏ qua kiểm tra trình duyệt headless, kiểm tra tĩnh đã hoàn tất.'
    );
    return;
  }

  let serverHandle = null;
  let browser = null;

  try {
    serverHandle = await startStaticServer(distDir);
    try {
      browser = await chromium.launch({ headless: true });
    } catch (launchErr) {
      console.warn(
        `[smoke-test] Cảnh báo nhẹ: Không thể khởi chạy Chromium headless (${launchErr instanceof Error ? launchErr.message : String(launchErr)}). Kiểm tra tĩnh đã đạt.`
      );
      return;
    }

    const page = await browser.newPage();
    const pageErrors = [];
    page.on('pageerror', (err) => {
      pageErrors.push(err instanceof Error ? err.message : String(err));
    });

    await page.goto(`http://127.0.0.1:${serverHandle.port}/`, {
      waitUntil: 'domcontentloaded',
      timeout: 5000,
    });

    await page.waitForFunction(
      () => {
        const root = document.getElementById('root');
        return Boolean(root && (root.innerText || '').trim().length > 20);
      },
      { timeout: 5000 }
    );

    const renderedLength = await page.evaluate(() => {
      const root = document.getElementById('root');
      return (root?.innerText || '').trim().length;
    });

    if (pageErrors.length > 0 || renderedLength <= 20) {
      console.error('[smoke-test] LỖI render runtime trên Chromium headless:');
      console.error(`  - pageErrors: ${JSON.stringify(pageErrors)}`);
      console.error(`  - #root innerText length: ${renderedLength}`);
      process.exitCode = 1;
      return;
    }

    console.log(
      `[smoke-test] Headless Chromium render thành công (#root=${renderedLength} ký tự, 0 pageerror).`
    );
  } finally {
    if (browser) {
      await browser.close().catch(() => {});
    }
    if (serverHandle?.server) {
      await new Promise((resolve) =>
        serverHandle.server.close(() => resolve(undefined))
      );
    }
  }
}

await run();
