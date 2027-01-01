import { expect, test as base, type Page } from '@playwright/test';

interface RectBox {
  x: number;
  y: number;
  width: number;
  height: number;
}

/**
 * Shared Playwright Overlap Guard helper (Wave 42):
 * Fails immediately if two HUD bounding boxes intersect beyond `tolerancePx`.
 */
function assertNoBoundingBoxOverlap(
  boxA: RectBox,
  boxB: RectBox,
  labelA: string,
  labelB: string,
  tolerancePx = 1
): void {
  const overlapX = Math.min(boxA.x + boxA.width, boxB.x + boxB.width) - Math.max(boxA.x, boxB.x);
  const overlapY = Math.min(boxA.y + boxA.height, boxB.y + boxB.height) - Math.max(boxA.y, boxB.y);
  const intersects = overlapX > tolerancePx && overlapY > tolerancePx;
  expect(
    intersects,
    `HUD overlap detected between "${labelA}" (${JSON.stringify(boxA)}) and "${labelB}" (${JSON.stringify(boxB)}): overlap ${overlapX.toFixed(1)}×${overlapY.toFixed(1)}px`
  ).toBe(false);
}

interface LayoutFixtures {
  pageErrors: string[];
  seedGame: (seedHero?: Record<string, unknown>) => Promise<void>;
}

const test = base.extend<LayoutFixtures>({
  pageErrors: async ({ page }, use) => {
    const errors: string[] = [];
    page.on('pageerror', (err) => {
      errors.push(err instanceof Error ? err.message : String(err));
    });
    await use(errors);
  },

  seedGame: async ({ page }, use) => {
    const setup = async (seedHero?: Record<string, unknown>) => {
      await page.context().route('**/api/**', async (route) => {
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({ ok: true }),
        });
      });

      await page.addInitScript((heroSeed) => {
        window.localStorage.setItem('lexiquest_lang', 'vi');
        window.localStorage.setItem(
          'lexiquest_save_v2',
          JSON.stringify(
            heroSeed ?? {
              tutorialCompleted: true,
              seenCutscenes: ['enter_meadow'],
              seenUnlockMilestones: [1],
              clearedNodeIds: [],
            }
          )
        );
      }, seedHero ?? null);
    };

    await use(setup);
  },
});

async function dismissOverlays(page: Page): Promise<void> {
  for (let i = 0; i < 4; i += 1) {
    const skipCutscene = page.getByRole('button', {
      name: /Bỏ qua \(Skip\)|Skip/i,
    });
    if (await skipCutscene.isVisible().catch(() => false)) {
      await skipCutscene.click();
      await page.waitForTimeout(120);
      continue;
    }

    const closeCeremony = page.getByRole('button', {
      name: /^(Bắt Đầu Khám Phá|Tiếp tục|Đóng)$/i,
    });
    if (await closeCeremony.first().isVisible().catch(() => false)) {
      await closeCeremony.first().click();
      await page.waitForTimeout(120);
      continue;
    }
    break;
  }
}

async function enterTown(page: Page): Promise<void> {
  await page.goto('/');
  await page.getByTestId('landing-enter-map').click();
  await dismissOverlays(page);
  await expect(page.getByTestId('town-hub-view')).toBeVisible({ timeout: 15000 });
}

test.describe('LexiQuest Responsive & Overlap Layout Guard (Wave 42)', () => {
  test('1. Desktop 1280×720: Thị Trấn 0px tràn ngang, không hover dropdown, inert + Escape', async ({
    page,
    pageErrors,
    seedGame,
  }) => {
    await seedGame();
    await page.setViewportSize({ width: 1280, height: 720 });
    await enterTown(page);

    const overflow = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      innerWidth: window.innerWidth,
      scrollHeight: document.documentElement.scrollHeight,
      innerHeight: window.innerHeight,
    }));
    expect(overflow.scrollWidth).toBeLessThanOrEqual(overflow.innerWidth);
    expect(overflow.scrollHeight).toBeLessThanOrEqual(overflow.innerHeight);

    await expect(page.getByTestId('town-hero-banner')).toBeVisible();
    await expect(page.getByTestId('topbar-lang-pill')).toBeVisible();
    await expect(page.getByTestId('town-hub-view').locator('svg.lucide-globe-2, svg.lucide-globe')).toHaveCount(0);
    await expect(page.getByTestId('topbar-menu-toggle')).toHaveCount(0);

    await page.getByTestId('town-pillar-armory').click();
    const wb = page.getByTestId('workbench-armory');
    await expect(wb).toBeVisible({ timeout: 15000 });
    await expect(page.getByTestId('layer-root')).toHaveAttribute('inert', '');

    await page.keyboard.press('Escape');
    await expect(wb).toBeHidden();
    await expect(page.getByTestId('layer-root')).toHaveAttribute('data-root-inert', 'false');

    expect(pageErrors).toEqual([]);
  });

  test('2. Desktop 1280×720: BattleArena 0px cuộn dọc & 0 giao cắt giữa 5 cụm HUD chính', async ({
    page,
    pageErrors,
    seedGame,
  }) => {
    await seedGame();
    await page.setViewportSize({ width: 1280, height: 720 });
    await enterTown(page);

    await page.getByTestId('town-quick-fight-btn').click();
    await dismissOverlays(page);
    await expect(page.getByTestId('battle-arena-root')).toBeVisible({ timeout: 15000 });

    const assertBattleDesktopMetricsAndOverlaps = async () => {
      const metrics = await page.evaluate(() => ({
        scrollHeight: document.documentElement.scrollHeight,
        innerHeight: window.innerHeight,
        scrollWidth: document.documentElement.scrollWidth,
        innerWidth: window.innerWidth,
      }));
      expect(metrics.scrollHeight).toBeLessThanOrEqual(metrics.innerHeight);
      expect(metrics.scrollWidth).toBeLessThanOrEqual(metrics.innerWidth);

      const clusters = [
        { label: 'TopBar', testId: 'battle-header-bar' },
        { label: 'LeftWing', testId: 'battle-left-wing' },
        { label: 'Stage/Canvas', testId: 'battle-stage-canvas' },
        { label: 'RightWing', testId: 'battle-right-wing' },
        { label: 'QuestionTray', testId: 'battle-command-tray' },
      ];

      const boxes: Array<{ label: string; box: RectBox }> = [];
      for (const item of clusters) {
        const box = await page.getByTestId(item.testId).boundingBox();
        expect(box, `Missing boundingBox for ${item.label}`).not.toBeNull();
        boxes.push({ label: item.label, box: box! });
      }

      for (let i = 0; i < boxes.length; i += 1) {
        for (let j = i + 1; j < boxes.length; j += 1) {
          assertNoBoundingBoxOverlap(
            boxes[i].box,
            boxes[j].box,
            boxes[i].label,
            boxes[j].label
          );
        }
      }
    };

    await assertBattleDesktopMetricsAndOverlaps();

    // Vietnamese HUD synchronization checks (zero mixed EN-VI strings)
    const headerText = await page.getByTestId('battle-header-bar').innerText();
    const rightWingText = await page.getByTestId('battle-right-wing').innerText();
    const trayText = await page.getByTestId('battle-command-tray').innerText();
    expect(headerText).toContain('Rút lui');
    expect(headerText).not.toContain('Retreat');
    expect(rightWingText).toContain('Điểm yếu');
    expect(rightWingText).not.toContain('Weakness');
    expect(rightWingText).not.toContain('No active effects');
    expect(trayText).toContain('Chọn Đòn Tấn Công');
    expect(trayText).not.toContain('Choose Your Attack');
    expect(trayText).toContain('Đánh Thường');
    expect(trayText).not.toContain('Normal Attack');

    await page.getByTestId('battle-normal-attack').click();
    await expect(page.getByTestId('battle-challenge-box')).toBeVisible();
    await assertBattleDesktopMetricsAndOverlaps();

    expect(pageErrors).toEqual([]);
  });

  test('3. itch.io 960×540: Thị Trấn & BattleArena không tràn ngang và không cắt nút chính', async ({
    page,
    pageErrors,
    seedGame,
  }) => {
    await seedGame();
    await page.setViewportSize({ width: 960, height: 540 });
    await enterTown(page);

    const townOverflow = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      innerWidth: window.innerWidth,
    }));
    expect(townOverflow.scrollWidth).toBeLessThanOrEqual(townOverflow.innerWidth);

    for (const id of ['town-quick-fight-btn', 'town-open-memory-hub']) {
      const box = await page.getByTestId(id).boundingBox();
      expect(box).not.toBeNull();
      expect(box!.x).toBeGreaterThanOrEqual(0);
      expect(box!.x + box!.width).toBeLessThanOrEqual(960 + 1);
    }

    await page.getByTestId('town-quick-fight-btn').click();
    await dismissOverlays(page);
    await expect(page.getByTestId('battle-arena-root')).toBeVisible({ timeout: 15000 });

    const battleMetrics = await page.evaluate(() => ({
      scrollHeight: document.documentElement.scrollHeight,
      innerHeight: window.innerHeight,
      scrollWidth: document.documentElement.scrollWidth,
      innerWidth: window.innerWidth,
    }));
    expect(battleMetrics.scrollWidth).toBeLessThanOrEqual(battleMetrics.innerWidth);
    expect(battleMetrics.scrollHeight).toBeLessThanOrEqual(battleMetrics.innerHeight);

    const normalBtn = page.getByTestId('battle-normal-attack');
    await expect(normalBtn).toBeVisible({ timeout: 10000 });
    const normalBox = await normalBtn.boundingBox();
    expect(normalBox).not.toBeNull();
    expect(normalBox!.x).toBeGreaterThanOrEqual(0);
    expect(normalBox!.x + normalBox!.width).toBeLessThanOrEqual(960 + 1);
    expect(normalBox!.y + normalBox!.height).toBeLessThanOrEqual(540 + 1);

    await normalBtn.click();
    await expect(page.getByTestId('battle-challenge-box')).toBeVisible();
    for (let i = 0; i < 4; i += 1) {
      const optBox = await page.getByTestId(`battle-option-${i}`).boundingBox();
      expect(optBox).not.toBeNull();
      expect(optBox!.x).toBeGreaterThanOrEqual(0);
      expect(optBox!.x + optBox!.width).toBeLessThanOrEqual(960 + 1);
      expect(optBox!.y + optBox!.height).toBeLessThanOrEqual(540 + 1);
    }

    expect(pageErrors).toEqual([]);
  });

  test('4. Mobile PWA 375×812: 0px tràn ngang & tất cả nút chạm chính >= 44×44 px', async ({
    page,
    pageErrors,
    seedGame,
  }) => {
    await seedGame();
    await page.setViewportSize({ width: 375, height: 812 });
    await enterTown(page);

    const townOverflow = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      innerWidth: window.innerWidth,
    }));
    expect(townOverflow.scrollWidth).toBeLessThanOrEqual(townOverflow.innerWidth);
    await expect(page.getByTestId('town-pillars-hint')).toBeHidden();

    for (const id of ['town', 'atlas', 'academy', 'armory', 'hall']) {
      const navBox = await page.getByTestId(`mobile-nav-${id}`).boundingBox();
      expect(navBox).not.toBeNull();
      expect(navBox!.width).toBeGreaterThanOrEqual(44);
      expect(navBox!.height).toBeGreaterThanOrEqual(44);
    }

    await page.getByTestId('town-quick-fight-btn').click();
    await dismissOverlays(page);
    await expect(page.getByTestId('battle-arena-root')).toBeVisible({ timeout: 15000 });

    const battleSelectOverflow = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      innerWidth: window.innerWidth,
    }));
    expect(battleSelectOverflow.scrollWidth).toBeLessThanOrEqual(battleSelectOverflow.innerWidth);

    const attackBtn = page.getByTestId('battle-normal-attack-mobile');
    await expect(attackBtn).toBeVisible({ timeout: 10000 });
    await expect(page.getByTestId('battle-mobile-summary-card')).toBeVisible();
    const attackBox = await attackBtn.boundingBox();
    expect(attackBox).not.toBeNull();
    expect(attackBox!.width).toBeGreaterThanOrEqual(44);
    expect(attackBox!.height).toBeGreaterThanOrEqual(44);

    await attackBtn.click();
    await expect(page.getByTestId('battle-challenge-box')).toBeVisible();

    const battleChallengeOverflow = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      innerWidth: window.innerWidth,
    }));
    expect(battleChallengeOverflow.scrollWidth).toBeLessThanOrEqual(
      battleChallengeOverflow.innerWidth
    );

    for (let i = 0; i < 4; i += 1) {
      const optBox = await page.getByTestId(`battle-option-${i}`).boundingBox();
      expect(optBox).not.toBeNull();
      expect(optBox!.width).toBeGreaterThanOrEqual(44);
      expect(optBox!.height).toBeGreaterThanOrEqual(44);
    }

    expect(pageErrors).toEqual([]);
  });

  test('5. Trợ Năng XAG: Tương phản cao + Phông dễ đọc + 115% giữ 0px tràn ngang', async ({
    page,
    pageErrors,
    seedGame,
  }) => {
    await seedGame();
    await page.setViewportSize({ width: 1280, height: 720 });
    await enterTown(page);

    await page.getByTestId('topbar-system-btn').click();
    const sysDrawer = page.getByTestId('workbench-system');
    await expect(sysDrawer).toBeVisible({ timeout: 15000 });
    await sysDrawer.getByTestId('workbench-tab-visual_a11y').click();

    const preview = page.getByTestId('a11y-live-preview');
    await expect(preview).toBeVisible();
    await expect(preview.locator('ruby')).toHaveCount(2);

    await page.getByTestId('a11y-high-contrast-toggle').click();
    await page.getByTestId('a11y-high-legibility-toggle').click();
    await page.getByTestId('a11y-scale-115').click();

    const attrs = await page.evaluate(() => ({
      highContrast: document.documentElement.getAttribute('data-high-contrast'),
      highLegibility: document.documentElement.getAttribute('data-high-legibility'),
      textScale: document.documentElement.getAttribute('data-text-scale'),
      scrollWidth: document.documentElement.scrollWidth,
      innerWidth: window.innerWidth,
    }));
    expect(attrs.highContrast).toBe('true');
    expect(attrs.highLegibility).toBe('true');
    expect(attrs.textScale).toBe('115');
    expect(attrs.scrollWidth).toBeLessThanOrEqual(attrs.innerWidth);

    await page.setViewportSize({ width: 375, height: 812 });
    await page.waitForTimeout(200);
    const mobileOverflow = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      innerWidth: window.innerWidth,
    }));
    expect(mobileOverflow.scrollWidth).toBeLessThanOrEqual(mobileOverflow.innerWidth);

    expect(pageErrors).toEqual([]);
  });

  test('6. Cutscene mở đầu khóa chặt 100dvh, 0px cuộn dọc trên Desktop 1280×720 & Mobile 375×812', async ({
    page,
    pageErrors,
    seedGame,
  }) => {
    await seedGame({
      tutorialCompleted: false,
      seenCutscenes: [],
      seenUnlockMilestones: [1],
      clearedNodeIds: [],
    });

    await page.setViewportSize({ width: 1280, height: 720 });
    await page.goto('/');
    await page.getByTestId('landing-enter-map').click();
    const cutscene = page.getByTestId('cutscene-overlay');
    await expect(cutscene).toBeVisible({ timeout: 10000 });

    const desktopMetrics = await page.evaluate(() => ({
      scrollHeight: document.documentElement.scrollHeight,
      innerHeight: window.innerHeight,
      scrollWidth: document.documentElement.scrollWidth,
      innerWidth: window.innerWidth,
    }));
    expect(desktopMetrics.scrollHeight).toBeLessThanOrEqual(desktopMetrics.innerHeight);
    expect(desktopMetrics.scrollWidth).toBeLessThanOrEqual(desktopMetrics.innerWidth);

    await page.setViewportSize({ width: 375, height: 812 });
    await page.waitForTimeout(150);
    const mobileMetrics = await page.evaluate(() => ({
      scrollHeight: document.documentElement.scrollHeight,
      innerHeight: window.innerHeight,
      scrollWidth: document.documentElement.scrollWidth,
      innerWidth: window.innerWidth,
    }));
    expect(mobileMetrics.scrollHeight).toBeLessThanOrEqual(mobileMetrics.innerHeight);
    expect(mobileMetrics.scrollWidth).toBeLessThanOrEqual(mobileMetrics.innerWidth);

    expect(pageErrors).toEqual([]);
  });
});
