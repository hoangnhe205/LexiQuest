import fs from 'node:fs';
import path from 'node:path';
import { expect, test, type Page } from '@playwright/test';
import { buildShowcaseHeroSave } from './showcaseSeed.mjs';

const SCREENSHOTS_DIR = path.resolve(process.cwd(), 'docs/screenshots');

async function openTopBarMenuItem(page: Page, itemId: string): Promise<void> {
  const menuItem = page.getByTestId(`topbar-menu-${itemId}`);
  const toggle = page.getByTestId('topbar-menu-toggle');
  if (!(await menuItem.isVisible().catch(() => false))) {
    await toggle.hover();
    await page.waitForTimeout(100);
    if (!(await menuItem.isVisible().catch(() => false))) {
      await toggle.click();
    }
  }
  await expect(menuItem).toBeVisible();
  await menuItem.click();
}

test('Chụp 4 ảnh Showcase v2.0 vào docs/screenshots/', async ({ page }) => {
  fs.mkdirSync(SCREENSHOTS_DIR, { recursive: true });
  await page.setViewportSize({ width: 1280, height: 720 });

  const pageErrors: string[] = [];
  page.on('pageerror', (err) => {
    pageErrors.push(err instanceof Error ? err.message : String(err));
  });

  await page.route('**/api/**', async (route) => {
    const url = route.request().url();
    if (url.includes('/api/roleplay/turn')) {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          npcReplyEn:
            'Solid architectural thinking! How would you handle zero-downtime database migrations during peak traffic?',
          rubric: { fluency: 92, grammar: 89, relevance: 95 },
          overallScore: 92,
          damage: 36,
          grade: 'S',
          feedback:
            'Phản xạ xuất sắc! Bạn dùng thuật ngữ kỹ thuật chính xác và cấu trúc câu rõ ràng.',
          betterExpressionEn:
            'We can decouple the ingestion queue and apply exponential backoff to isolate cascading failures.',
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

  const heroSeed = buildShowcaseHeroSave();
  await page.addInitScript((seed) => {
    window.localStorage.setItem('lexiquest_lang', 'vi');
    window.localStorage.setItem('lexiquest_save_v2', JSON.stringify(seed));
  }, heroSeed);

  await page.goto('/');
  await page.getByTestId('landing-enter-map').click();
  await page.waitForTimeout(250);
  for (let i = 0; i < 3; i += 1) {
    const skipBtn = page.getByRole('button', { name: /Bỏ qua \(Skip\)|Skip/i });
    if (await skipBtn.isVisible().catch(() => false)) {
      await skipBtn.click();
      await page.waitForTimeout(150);
    } else {
      break;
    }
  }

  // 1. v2-equipment-preview.png (Trang Bị & Hiệp Sĩ trên Canvas)
  await openTopBarMenuItem(page, 'forge');
  const equipCanvas = page
    .locator('canvas[aria-label*="Hiệp Sĩ"], canvas[aria-label*="Knight"]')
    .first();
  await expect(equipCanvas).toBeVisible({ timeout: 15000 });
  await equipCanvas.scrollIntoViewIfNeeded();
  await page.waitForTimeout(450);
  await page.screenshot({
    path: path.join(SCREENSHOTS_DIR, 'v2-equipment-preview.png'),
  });

  // 2. v2-analytics-radar.png (Bản Đồ Năng Lực Radar + Heatmap 12 tuần)
  await openTopBarMenuItem(page, 'analytics_view');
  const radarSvg = page.getByTestId('analytics-radar-svg');
  await expect(radarSvg).toBeVisible({ timeout: 15000 });
  await radarSvg.scrollIntoViewIfNeeded();
  await page.waitForTimeout(350);
  await page.screenshot({
    path: path.join(SCREENSHOTS_DIR, 'v2-analytics-radar.png'),
  });

  // 3. v2-story-vn.png (Biên Niên Sử Visual Novel)
  await openTopBarMenuItem(page, 'town');
  const storyOpenBtn = page.getByTestId('town-open-story-chronicles');
  await expect(storyOpenBtn).toBeVisible({ timeout: 15000 });
  await storyOpenBtn.click();

  const storyDialog = page.getByRole('dialog');
  await expect(storyDialog).toBeVisible();
  await storyDialog.locator('[data-testid^="story-chapter-start-"]').first().click();
  const dialogueBox = page.getByTestId('story-vn-dialogue-box');
  await expect(dialogueBox).toBeVisible();
  await dialogueBox.click();
  await page.waitForTimeout(300);
  await page.screenshot({
    path: path.join(SCREENSHOTS_DIR, 'v2-story-vn.png'),
  });

  // Đóng StoryVNModal
  await storyDialog.getByRole('button', { name: /Đóng|Close/i }).click();
  await expect(storyDialog).toBeHidden();

  // 4. v2-roleplay-duel.png (AI Đấu Khẩu Nhập Vai)
  const duelOpenBtn = page.getByTestId('town-open-roleplay-duel');
  await duelOpenBtn.scrollIntoViewIfNeeded();
  await duelOpenBtn.click();

  const duelDialog = page.getByRole('dialog');
  await expect(duelDialog).toBeVisible();
  await duelDialog.locator('[data-testid^="roleplay-start-"]').first().click();

  const duelInput = page.getByTestId('roleplay-duel-input');
  await expect(duelInput).toBeVisible();
  await duelInput.fill(
    'We should optimize latency and ensure high scalability before deploying the service.'
  );
  await page.getByTestId('roleplay-duel-send').click();

  await expect(duelDialog).toContainText('Solid architectural thinking!');
  await page.waitForTimeout(350);
  await page.screenshot({
    path: path.join(SCREENSHOTS_DIR, 'v2-roleplay-duel.png'),
  });

  expect(pageErrors).toEqual([]);
});
