import { chromium } from '@playwright/test';
import ffmpegPath from 'ffmpeg-static';
import { execFileSync, spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { buildShowcaseHeroSave } from '../e2e/showcaseSeed.mjs';

const PORT = 4173;
const BASE_URL = `http://127.0.0.1:${PORT}`;
const TMP_DIR = path.resolve('tmp-demo-recording');
const OUT_MP4 = path.resolve('demo.mp4');
const OUT_GIF = path.resolve('docs/screenshots/demo-gameplay.gif');
const PALETTE = path.join(TMP_DIR, 'palette.png');
const MAX_GIF_BYTES = 4 * 1024 * 1024;

async function waitForServer(url, previewProc, timeoutMs = 20000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    if (previewProc.exitCode !== null) {
      throw new Error(`vite preview đã thoát sớm với mã ${previewProc.exitCode}`);
    }
    try {
      const res = await fetch(url);
      if (res.ok) return;
    } catch {
      // Chờ vite preview khởi động
    }
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error(`Không kết nối được server tại ${url}`);
}

async function dismissOverlays(page) {
  for (let i = 0; i < 3; i += 1) {
    const skipBtn = page.getByRole('button', {
      name: /Bỏ qua \(Skip\)|Skip/i,
    });
    if (await skipBtn.isVisible().catch(() => false)) {
      await skipBtn.click();
      await page.waitForTimeout(120);
    } else {
      break;
    }
  }
}

async function openTopBarMenuItem(page, itemId) {
  const menuItem = page.getByTestId(`topbar-menu-${itemId}`);
  const toggle = page.getByTestId('topbar-menu-toggle');
  if (!(await menuItem.isVisible().catch(() => false))) {
    await toggle.hover();
    await page.waitForTimeout(100);
    if (!(await menuItem.isVisible().catch(() => false))) {
      await toggle.click();
    }
  }
  await menuItem.waitFor({ state: 'visible', timeout: 10000 });
  await menuItem.click();
}

async function pinForgeViewScroll(page) {
  await page.evaluate(() => {
    const aside = document.querySelector('aside');
    if (aside) {
      const top = aside.getBoundingClientRect().top + window.scrollY - 76;
      window.scrollTo({ top: Math.max(0, top), behavior: 'instant' });
    }
  });
}

async function equipWeaponByName(page, weaponName) {
  const inventorySection = page
    .locator('section')
    .filter({ hasText: 'Hành trang' })
    .first();
  const itemCard = inventorySection
    .locator('.space-y-3 > div')
    .filter({ hasText: weaponName })
    .first();
  const equipBtn = itemCard.getByRole('button', { name: /^Trang bị$/ });
  await equipBtn.waitFor({ state: 'visible', timeout: 10000 });
  await equipBtn.click();
  await pinForgeViewScroll(page);
}

function encodePixelGif({ fps, width }) {
  execFileSync(
    ffmpegPath,
    [
      '-i',
      OUT_MP4,
      '-vf',
      `fps=${fps},scale=${width}:-1:flags=neighbor,palettegen=stats_mode=diff`,
      '-frames:v',
      '1',
      '-update',
      '1',
      '-y',
      PALETTE,
    ],
    { stdio: 'inherit' }
  );

  execFileSync(
    ffmpegPath,
    [
      '-i',
      OUT_MP4,
      '-i',
      PALETTE,
      '-lavfi',
      `fps=${fps},scale=${width}:-1:flags=neighbor [x]; [x][1:v] paletteuse=dither=bayer:bayer_scale=5:diff_mode=rectangle`,
      '-y',
      OUT_GIF,
    ],
    { stdio: 'inherit' }
  );
}

async function run() {
  if (!ffmpegPath) {
    throw new Error('Chưa tìm thấy ffmpeg-static. Hãy chạy: npm install -D ffmpeg-static');
  }
  if (!fs.existsSync(path.resolve('dist/index.html'))) {
    throw new Error('Chưa có dist/index.html. Hãy chạy npm run build trước.');
  }

  fs.mkdirSync(TMP_DIR, { recursive: true });
  fs.mkdirSync(path.dirname(OUT_GIF), { recursive: true });

  const viteBin = path.resolve('node_modules/vite/bin/vite.js');
  const preview = spawn(
    process.execPath,
    [viteBin, 'preview', '--host', '127.0.0.1', '--port', String(PORT), '--strictPort'],
    { stdio: 'ignore' }
  );

  let browser;
  let context;
  try {
    await waitForServer(BASE_URL, preview);

    browser = await chromium.launch({ headless: true });
    context = await browser.newContext({
      viewport: { width: 1280, height: 720 },
      recordVideo: {
        dir: TMP_DIR,
        size: { width: 1280, height: 720 },
      },
    });

    const page = await context.newPage();

    // Mock nhẹ API để quay mượt mà không phụ thuộc mạng hoặc quota Gemini
    await page.route('**/api/**', async (route) => {
      const url = route.request().url();
      if (url.includes('/api/writing/evaluate')) {
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({
            verdict: 'CRITICAL',
            score: 94,
            correctedSentence:
              'The scholar solved the ancient riddle with confidence.',
            feedbackVi: 'Câu viết mạch lạc, đúng ngữ pháp và dùng chuẩn từ khóa.',
          }),
        });
        return;
      }
      if (url.includes('/api/audio/tts')) {
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({ audioBase64: '', mimeType: 'audio/mpeg' }),
        });
        return;
      }
      if (url.includes('/api/roleplay/turn')) {
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({
            npcReplyEn: 'Solid architectural thinking!',
            rubric: { fluency: 92, grammar: 89, relevance: 95 },
            overallScore: 92,
            damage: 36,
            grade: 'S',
            feedback: 'Phản xạ xuất sắc!',
            betterExpressionEn:
              'We can decouple the queue to isolate failures.',
            isFinalTurn: false,
          }),
        });
        return;
      }
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ ok: true }),
      });
    });

    const baseSeed = buildShowcaseHeroSave();
    const heroSeed = {
      ...baseSeed,
      clearedNodeIds: [
        ...Array.from({ length: 36 }, (_, i) => `meadow-stage-${i + 1}`),
        ...Array.from({ length: 36 }, (_, i) => `clockwork-stage-${i + 1}`),
        ...Array.from({ length: 11 }, (_, i) => `citadel-stage-${i + 1}`),
      ],
    };
    await page.addInitScript((seed) => {
      window.localStorage.setItem('lexiquest_lang', 'vi');
      window.localStorage.setItem('lexiquest_save_v2', JSON.stringify(seed));
    }, heroSeed);

    const video = page.video();

    // Mở trang & vào thẳng game
    await page.goto(BASE_URL, { waitUntil: 'domcontentloaded' });
    const enterBtn = page.getByTestId('landing-enter-map').first();
    await enterBtn.waitFor({ state: 'visible', timeout: 15000 });
    await enterBtn.click();
    await dismissOverlays(page);

    // 1. (~3s) Ngoại Trang Gacha & Canvas Xem Trước
    await openTopBarMenuItem(page, 'forge');
    const equipCanvas = page
      .locator('canvas[aria-label*="Hiệp Sĩ"], canvas[aria-label*="Knight"]')
      .first();
    await equipCanvas.waitFor({ state: 'visible', timeout: 15000 });
    await pinForgeViewScroll(page);
    await page.waitForTimeout(500);

    await equipWeaponByName(page, 'Thương Nhật Thực Cổ Tự');
    await page.waitForTimeout(750);

    await equipWeaponByName(page, 'Quyền Trượng Long Mực');
    await page.waitForTimeout(750);

    await equipWeaponByName(page, 'Thánh Kiếm Phá Ngữ — Wordbreaker');
    await page.waitForTimeout(300);

    // 2. (~4.5s) Chiến Đấu BattleArena: Parallax + Hiệp Sĩ + Đánh Thường + pixelfx
    await page.getByTestId('topbar-quick-battle').click();
    await dismissOverlays(page);

    const battleCanvas = page.getByTestId('battle-stage-canvas');
    await battleCanvas.waitFor({ state: 'visible', timeout: 15000 });
    await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
    await page.waitForTimeout(650);

    const normalAttackBtn = page.getByTestId('battle-normal-attack');
    await normalAttackBtn.waitFor({ state: 'visible', timeout: 10000 });
    await normalAttackBtn.click();

    await page.getByTestId('battle-challenge-box').waitFor({ state: 'visible', timeout: 10000 });
    const firstOption = page.getByTestId('battle-option-0');
    await firstOption.waitFor({ state: 'visible', timeout: 10000 });
    await page.waitForTimeout(650);

    await firstOption.click();
    await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
    await page.waitForTimeout(1800);

    // Đóng bảng tổng kết nếu chẳng may hạ gục quái chỉ trong 1 đòn
    const outcomeDialog = page.locator('[aria-labelledby="battle-outcome-title"]');
    if (await outcomeDialog.isVisible().catch(() => false)) {
      const returnBtn = outcomeDialog.getByRole('button', {
        name: /Về Bản Đồ|Return to Map|Bỏ qua/i,
      });
      if (await returnBtn.isVisible().catch(() => false)) {
        await returnBtn.click();
        await page.waitForTimeout(200);
      }
    }

    // 3. (~4s) Biên Niên Sử Visual Novel (StoryVNModal)
    await openTopBarMenuItem(page, 'town');
    const storyOpenBtn = page.getByTestId('town-open-story-chronicles');
    await storyOpenBtn.waitFor({ state: 'visible', timeout: 15000 });
    await storyOpenBtn.scrollIntoViewIfNeeded();
    await storyOpenBtn.click();

    const storyDialog = page.getByRole('dialog');
    await storyDialog.waitFor({ state: 'visible', timeout: 10000 });
    const chapter1Btn = storyDialog
      .locator('[data-testid^="story-chapter-start-"]')
      .first();
    await chapter1Btn.waitFor({ state: 'visible', timeout: 10000 });
    await chapter1Btn.click();

    const dialogueBox = page.getByTestId('story-vn-dialogue-box');
    await dialogueBox.waitFor({ state: 'visible', timeout: 10000 });
    await page.waitForTimeout(800);

    await dialogueBox.click();
    await page.waitForTimeout(250);

    const firstChoice = storyDialog.getByTestId('story-vn-choice').first();
    await firstChoice.waitFor({ state: 'visible', timeout: 10000 });
    await firstChoice.click();
    await page.waitForTimeout(1200);

    // Đóng context để Playwright hoàn tất ghi tệp .webm xuống đĩa
    await context.close();
    context = null;
    const rawWebm = await video.path();

    // Bước 1: Cắt bỏ 0.6s đầu và xuất demo.mp4
    execFileSync(
      ffmpegPath,
      [
        '-ss',
        '0.6',
        '-i',
        rawWebm,
        '-c:v',
        'libx264',
        '-pix_fmt',
        'yuv420p',
        '-movflags',
        '+faststart',
        '-y',
        OUT_MP4,
      ],
      { stdio: 'inherit' }
    );

    // Bước 2: Xuất GIF pixel 2-pass (fps=15, scale=800:-1:flags=neighbor)
    const gifTiers = [
      { fps: 15, width: 800 },
      { fps: 12, width: 720 },
      { fps: 10, width: 640 },
    ];
    let selectedTier = gifTiers[0];
    encodePixelGif(selectedTier);

    let gifBytes = fs.statSync(OUT_GIF).size;
    for (let i = 1; i < gifTiers.length && gifBytes > MAX_GIF_BYTES; i += 1) {
      selectedTier = gifTiers[i];
      console.log(
        `GIF vuot qua 4 MB (${(gifBytes / (1024 * 1024)).toFixed(2)} MB), dang nen lai voi fps=${selectedTier.fps}, scale=${selectedTier.width}:-1...`
      );
      encodePixelGif(selectedTier);
      gifBytes = fs.statSync(OUT_GIF).size;
    }

    const sizeMb = (gifBytes / (1024 * 1024)).toFixed(2);
    const sizeKb = Math.round(gifBytes / 1024);
    console.log(`\nHoan tat! MP4: ${OUT_MP4}`);
    console.log(
      `GIF pixel sac net (${selectedTier.fps}fps, ${selectedTier.width}px): ${OUT_GIF} (${sizeMb} MB / ${sizeKb} KB)`
    );
  } finally {
    if (context) {
      await context.close().catch(() => {});
    }
    if (browser) {
      await browser.close().catch(() => {});
    }
    if (!preview.killed) {
      preview.kill();
    }
    fs.rmSync(TMP_DIR, { recursive: true, force: true });
  }
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
