import fs from 'node:fs';
import path from 'node:path';
import { chromium } from '@playwright/test';

const URL = 'https://lexiquest-1.onrender.com/';
const OUT_DIR = path.resolve('ui-audit-shots');
fs.mkdirSync(OUT_DIR, { recursive: true });

async function clickFirstMatch(page, patterns) {
  for (const pattern of patterns) {
    const btn = page.getByRole('button', { name: pattern }).first();
    if (await btn.isVisible().catch(() => false)) {
      await btn.click();
      await page.waitForTimeout(700);
      return true;
    }
  }
  return false;
}

async function captureAndCheck(page, filename) {
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(500);

  const metrics = await page.evaluate(() => ({
    vw: window.innerWidth,
    vh: window.innerHeight,
    sw: document.documentElement.scrollWidth,
    sh: document.documentElement.scrollHeight,
  }));

  await page.screenshot({ path: path.join(OUT_DIR, filename), fullPage: false });

  const xOverflow = metrics.sw > metrics.vw ? `TRAN NGANG +${metrics.sw - metrics.vw}px` : 'OK';
  const yOverflow = metrics.sh > metrics.vh ? `CUON DOC +${metrics.sh - metrics.vh}px` : '0px cuon doc';
  console.log(`📸 ${filename.padEnd(26)} | ${metrics.vw}x${metrics.vh} | X: ${xOverflow} | Y: ${yOverflow}`);
}

async function enterTownIfLanding(page) {
  await clickFirstMatch(page, [
    /bắt đầu|chơi ngay|vào game|khởi hành|tiếp tục|start|play now|enter/i,
  ]);
  await clickFirstMatch(page, [/bỏ qua|skip/i]);
  await page.waitForTimeout(800);
  // Nếu tài khoản trắng tự đẩy vào trận Hướng dẫn H1 thì rút về Thị Trấn để chụp Town & Workbench trước
  await clickFirstMatch(page, [/retreat|rút lui/i]);
  await page.waitForTimeout(800);
}

async function runAudit() {
  const browser = await chromium.launch({ headless: true });
  const errors = [];

  try {
    // 1. DESKTOP 1280x720 (Town Hub -> Workbench -> BattleArena)
    const desktopCtx = await browser.newContext({ viewport: { width: 1280, height: 720 } });
    const desktop = await desktopCtx.newPage();
    desktop.on('pageerror', (err) => errors.push(`[Desktop pageerror] ${err.message}`));
    desktop.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(`[Desktop console] ${msg.text()}`);
    });

    console.log(`⏳ Đang mở ${URL} (chờ tối đa 60s nếu Render đang cold-start)...`);
    await desktop.goto(URL, { waitUntil: 'domcontentloaded', timeout: 60000 });
    await desktop.waitForTimeout(1500);
    await enterTownIfLanding(desktop);

    // Màn 1: Thị Trấn (Desktop)
    await captureAndCheck(desktop, '01-desktop-town.png');

    // Màn 2: Mở 1 Workbench (Học Viện hoặc Xưởng Rèn)
    const openedWb = await clickFirstMatch(desktop, [
      /học viện|scholar academy|xưởng rèn|hero & armory|kho đồ/i,
    ]);
    if (openedWb) {
      await captureAndCheck(desktop, '02-desktop-workbench.png');
      await desktop.keyboard.press('Escape');
      await desktop.waitForTimeout(500);
    } else {
      console.log('⚠️ Không tìm thấy nút mở Workbench trên Desktop.');
    }

    // Màn 3: Vào trận BattleArena (Desktop)
    const enteredBattle = await clickFirstMatch(desktop, [
      /tiếp tục chiến đấu|vào trận|chiến đấu ngay|continue battle|quick battle/i,
    ]);
    if (!enteredBattle) {
      // Dự phòng: mở Adventure Atlas rồi chọn ải đầu tiên
      await clickFirstMatch(desktop, [/viễn chinh|adventure atlas|chiến dịch|campaign/i]);
      await clickFirstMatch(desktop, [/chiến đấu|vào ải|bắt đầu|battle|stage 1|ải 1/i]);
    }
    await captureAndCheck(desktop, '03-desktop-battle.png');
    await desktopCtx.close();

    // 2. MOBILE PWA 375x812 (Town Hub + BattleArena)
    const mobileCtx = await browser.newContext({
      viewport: { width: 375, height: 812 },
      isMobile: true,
      hasTouch: true,
    });
    const mobile = await mobileCtx.newPage();
    mobile.on('pageerror', (err) => errors.push(`[Mobile pageerror] ${err.message}`));

    await mobile.goto(URL, { waitUntil: 'domcontentloaded', timeout: 60000 });
    await mobile.waitForTimeout(1500);
    await enterTownIfLanding(mobile);

    // Màn 4: Thị Trấn (Mobile)
    await captureAndCheck(mobile, '04-mobile-town.png');

    // Chụp thêm màn Chiến Đấu trên Mobile để soi luôn 4 nút đáp án
    const mobileBattle = await clickFirstMatch(mobile, [
      /tiếp tục chiến đấu|vào trận|chiến đấu ngay|continue battle|quick battle/i,
    ]);
    if (mobileBattle) {
      await captureAndCheck(mobile, '05-mobile-battle.png');
    }
    await mobileCtx.close();
  } finally {
    await browser.close();
  }

  console.log(`\n✅ Đã lưu toàn bộ ảnh tại: ${OUT_DIR}`);
  if (errors.length > 0) {
    console.log('\n❌ Phát hiện lỗi Console/Runtime:');
    errors.forEach((e) => console.log('  -', e));
  } else {
    console.log('🟢 Không phát hiện lỗi Console/Runtime.');
  }
}

runAudit().catch((err) => {
  console.error('❌ Lỗi chạy script:', err);
  process.exit(1);
});