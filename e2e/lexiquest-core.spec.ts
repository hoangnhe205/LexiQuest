import { expect, test as base, type Page } from '@playwright/test';

interface LexiFixtures {
  pageErrors: string[];
  setupApiAndLang: (seedHero?: Record<string, unknown>) => Promise<void>;
}

const test = base.extend<LexiFixtures>({
  pageErrors: async ({ page }, use) => {
    const errors: string[] = [];
    page.on('pageerror', (err) => {
      errors.push(err instanceof Error ? err.message : String(err));
    });
    await use(errors);
  },

  setupApiAndLang: async ({ page }, use) => {
    const setup = async (seedHero?: Record<string, unknown>) => {
      await page.context().route('**/api/**', async (route) => {
        const url = route.request().url();
        if (url.includes('/api/roleplay/turn')) {
          await route.fulfill({
            status: 200,
            contentType: 'application/json',
            body: JSON.stringify({
              npcReplyEn:
                'Impressive proposal! Let us review the delivery timeline together.',
              rubric: { fluency: 90, grammar: 88, relevance: 94 },
              overallScore: 91,
              damage: 32,
              grade: 'S',
              feedback: 'Câu trả lời tự nhiên, đúng trọng tâm và dùng từ khóa chuẩn.',
              betterExpressionEn:
                'We can commit to this timeline if we prioritize the core milestone first.',
              isFinalTurn: false,
            }),
          });
          return;
        }
        if (url.includes('/api/writing/evaluate')) {
          await route.fulfill({
            status: 200,
            contentType: 'application/json',
            body: JSON.stringify({
              verdict: 'CRITICAL',
              score: 92,
              correctedSentence: 'The scholar solved the ancient riddle with confidence.',
              feedbackVi: 'Câu viết rõ ràng, đúng ngữ pháp và dùng đúng từ khóa.',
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
        if (url.includes('/api/daily-dungeon')) {
          await route.fulfill({
            status: 200,
            contentType: 'application/json',
            body: JSON.stringify({ ok: true, leaderboard: [] }),
          });
          return;
        }
        if (url.includes('/api/captured-words/K7M9P2')) {
          await route.fulfill({
            status: 200,
            contentType: 'application/json',
            body: JSON.stringify({
              syncCode: 'K7M9P2',
              words: [
                {
                  id: 'cw-1',
                  syncCode: 'K7M9P2',
                  word: 'resilient',
                  contextSentence:
                    'A resilient distributed system recovers gracefully from spikes.',
                  sourceUrl: 'https://developer.mozilla.org',
                  sourceTitle: 'MDN Architecture Notes',
                  meaningHint: 'bền bỉ, chịu lỗi tốt',
                  status: 'pending',
                  createdAt: '2026-12-31T08:00:00.000Z',
                },
              ],
              pendingCount: 1,
              masteredCount: 4,
              storage: 'memory',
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

      await page.addInitScript((heroSeed) => {
        window.localStorage.setItem('lexiquest_lang', 'vi');
        if (heroSeed) {
          window.localStorage.setItem(
            'lexiquest_save_v2',
            JSON.stringify(heroSeed)
          );
        }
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
      await page.waitForTimeout(150);
      continue;
    }

    const closeCeremony = page.getByRole('button', {
      name: /Bắt Đầu Khám Phá|Tiếp tục|Đóng/i,
    });
    if (await closeCeremony.first().isVisible().catch(() => false)) {
      await closeCeremony.first().click();
      await page.waitForTimeout(150);
      continue;
    }

    break;
  }
}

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

test.describe('LexiQuest v2.0 Core E2E', () => {
  test('1. Landing v2.0 hiển thị 108 ải và chuyển ngôn ngữ VI / EN mượt mà', async ({
    page,
    pageErrors,
    setupApiAndLang,
  }) => {
    await setupApiAndLang();
    await page.goto('/');

    const root = page.locator('#root');
    await expect(root).toContainText('LEXIQUEST v2.0');
    await expect(root).toContainText('108 Ải');
    await expect(root).not.toContainText('18 Ải');
    await expect(root).toContainText(
      'Chinh phục Tiếng Anh qua từng đòn đánh Pixel'
    );

    const langToggle = page.getByTestId('landing-lang-toggle');
    await langToggle.click();
    await expect(root).toContainText(
      'Master English Through Every 16-Bit Pixel Strike'
    );
    await expect(root).toContainText('108 Stages');

    await langToggle.click();
    await expect(root).toContainText(
      'Chinh phục Tiếng Anh qua từng đòn đánh Pixel'
    );
    await expect(root).toContainText('108 Ải');

    expect(pageErrors).toEqual([]);
  });

  test('2. Vào trận chiến, render Canvas BattleArena và tương tác câu hỏi Đánh Thường', async ({
    page,
    pageErrors,
    setupApiAndLang,
  }) => {
    await setupApiAndLang({
      tutorialCompleted: true,
      seenCutscenes: ['enter_meadow'],
      clearedNodeIds: [],
    });
    await page.goto('/');

    await page.getByTestId('landing-enter-map').click();
    await dismissOverlays(page);

    await page.getByTestId('topbar-quick-battle').click();
    await dismissOverlays(page);

    const canvas = page.getByTestId('battle-stage-canvas');
    await expect(canvas).toBeVisible({ timeout: 15000 });
    const box = await canvas.boundingBox();
    expect(box).not.toBeNull();
    expect(box!.width).toBeGreaterThanOrEqual(200);
    expect(box!.height).toBeGreaterThanOrEqual(120);

    const normalBtn = page.getByTestId('battle-normal-attack');
    await expect(normalBtn).toBeVisible();
    await normalBtn.click();

    const challengeBox = page.getByTestId('battle-challenge-box');
    await expect(challengeBox).toBeVisible();

    const firstOption = page.getByTestId('battle-option-0');
    await expect(firstOption).toBeVisible();
    await firstOption.click();

    await expect(challengeBox).toBeVisible();
    expect(pageErrors).toEqual([]);
  });

  test('3. Cửa sổ Trang Bị Canvas & Biên Niên Sử Visual Novel (StoryVNModal)', async ({
    page,
    pageErrors,
    setupApiAndLang,
  }) => {
    await setupApiAndLang({
      tutorialCompleted: true,
      level: 5,
      clearedNodeIds: ['meadow-stage-1', 'meadow-stage-2', 'meadow-stage-3'],
      seenCutscenes: ['enter_meadow'],
      seenUnlockMilestones: [1],
    });
    await page.goto('/');

    await page.getByTestId('landing-enter-map').click();
    await dismissOverlays(page);

    // Mở Trang Bị & Lò Rèn, xác nhận Canvas ngoại trang Hiệp Sĩ hiển thị
    await openTopBarMenuItem(page, 'forge');
    const equipCanvas = page
      .locator('canvas[aria-label*="Hiệp Sĩ"], canvas[aria-label*="Knight"]')
      .first();
    await expect(equipCanvas).toBeVisible({ timeout: 15000 });
    const equipBox = await equipCanvas.boundingBox();
    expect(equipBox).not.toBeNull();
    expect(equipBox!.width).toBeGreaterThanOrEqual(60);
    expect(equipBox!.height).toBeGreaterThanOrEqual(60);

    // Vào Thị Trấn -> mở Biên Niên Sử Visual Novel
    await openTopBarMenuItem(page, 'town');
    const storyBtn = page.getByTestId('town-open-story-chronicles');
    await expect(storyBtn).toBeVisible({ timeout: 15000 });
    await storyBtn.click();

    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible();

    const chapter1Btn = dialog
      .locator('[data-testid^="story-chapter-start-"]')
      .first();
    await expect(chapter1Btn).toBeVisible();
    await chapter1Btn.click();

    const npcCanvas = dialog.locator('canvas').first();
    await expect(npcCanvas).toBeVisible();
    const npcBox = await npcCanvas.boundingBox();
    expect(npcBox).not.toBeNull();
    expect(npcBox!.width).toBeGreaterThan(0);
    expect(npcBox!.height).toBeGreaterThan(0);

    const dialogueBox = page.getByTestId('story-vn-dialogue-box');
    await expect(dialogueBox).toBeVisible();
    await dialogueBox.click();

    const beforeText = await dialogueBox.innerText();
    const firstChoice = dialog.getByTestId('story-vn-choice').first();
    await expect(firstChoice).toBeVisible();
    await firstChoice.click();

    await expect(dialogueBox).toBeVisible();
    const afterText = await dialogueBox.innerText();
    expect(afterText.trim().length).toBeGreaterThan(0);
    expect(afterText).not.toEqual(beforeText);

    expect(pageErrors).toEqual([]);
  });

  test('4. Bản Đồ Năng Lực (Radar + Heatmap >= 80 ô) & Responsive Mobile 375x812', async ({
    page,
    pageErrors,
    setupApiAndLang,
  }) => {
    await setupApiAndLang({
      tutorialCompleted: true,
      seenCutscenes: ['enter_meadow'],
      learningTelemetry: {
        skills: { listening: 78, speaking: 64, reading: 86, writing: 72 },
        dailyActivity: {},
        roleplaySessionsCompleted: 3,
      },
    });
    await page.goto('/');

    await page.getByTestId('landing-enter-map').click();
    await dismissOverlays(page);

    await openTopBarMenuItem(page, 'analytics_view');

    const radarSvg = page.getByTestId('analytics-radar-svg');
    await expect(radarSvg).toBeVisible({ timeout: 15000 });
    expect(await radarSvg.locator('polygon').count()).toBeGreaterThanOrEqual(5);

    const heatmapSvg = page.getByTestId('analytics-heatmap-svg');
    await expect(heatmapSvg).toBeVisible();
    const rectCount = await heatmapSvg.locator('rect').count();
    expect(rectCount).toBeGreaterThanOrEqual(80);

    // Kiểm tra responsive trên kích thước điện thoại 375x812
    await page.setViewportSize({ width: 375, height: 812 });
    await page.waitForTimeout(200);

    const overflowCheck = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      innerWidth: window.innerWidth,
    }));
    expect(overflowCheck.scrollWidth).toBeLessThanOrEqual(
      overflowCheck.innerWidth + 8
    );

    expect(pageErrors).toEqual([]);
  });

  test('5. Đợt 30: Nút "AI Giải thích Tại sao?" khi chọn sai trong trận & Kho Từ Bắt Trên Web ở Thị Trấn', async ({
    page,
    pageErrors,
    setupApiAndLang,
  }) => {
    await setupApiAndLang({
      tutorialCompleted: true,
      cloudSyncCode: 'K7M9P2',
      seenCutscenes: ['enter_meadow'],
      seenUnlockMilestones: [1],
      clearedNodeIds: ['meadow-stage-1'],
    });
    await page.goto('/');

    await page.getByTestId('landing-enter-map').click();
    await dismissOverlays(page);

    // 1) Mở Thị Trấn -> kiểm tra badge số lượng Từ Bắt Trên Web & mở CapturedWordsModal
    await openTopBarMenuItem(page, 'town');
    const webLootBtn = page.getByTestId('town-open-captured-words');
    await expect(webLootBtn).toBeVisible({ timeout: 15000 });
    await expect(page.getByTestId('town-captured-words-badge')).toContainText(
      '1'
    );
    await webLootBtn.click();

    const webLootDialog = page.getByRole('dialog');
    await expect(webLootDialog).toBeVisible();
    await expect(
      webLootDialog.getByTestId('captured-word-card-resilient')
    ).toBeVisible();
    await page.keyboard.press('Escape');

    // 2) Vào trận -> trả lời sai để xuất hiện nút "🤖 Giải thích Tại sao?"
    await page.getByTestId('topbar-quick-battle').click();
    await dismissOverlays(page);

    await page.getByTestId('battle-normal-attack').click();
    const challengeBox = page.getByTestId('battle-challenge-box');
    await expect(challengeBox).toBeVisible();

    // Thử chọn đáp án sai: kiểm tra 4 phương án, nếu lỡ chọn trúng câu đúng ở lượt 1 thì sang lượt kế chọn phương án khác
    let explainBtn = page.getByTestId('battle-explain-why-btn');
    await page.getByTestId('battle-option-3').click();
    if (!(await explainBtn.isVisible().catch(() => false))) {
      // Nếu option-3 tình cờ là đáp án đúng, bấm tiếp sang pha phòng thủ và chọn option-2 / option-1
      const continueBtn = challengeBox
        .locator('button')
        .filter({ hasText: /Đỡ Trọng Kích|Kẻ địch phản công|Tới lượt bạn/i })
        .first();
      await continueBtn.click();
      await page.getByTestId('battle-option-2').click();
      if (!(await explainBtn.isVisible().catch(() => false))) {
        await continueBtn.click();
        await page.getByTestId('battle-normal-attack').click();
        await page.getByTestId('battle-option-1').click();
      }
    }

    await expect(explainBtn).toBeVisible();
    await explainBtn.click();

    const explainPanel = page.getByTestId('battle-explain-panel');
    await expect(explainPanel).toBeVisible();
    await expect(explainPanel).toContainText('Tại sao sai');
    await expect(explainPanel).toContainText('Quy tắc cốt lõi');
    await expect(explainPanel).toContainText('Phân biệt nhanh');

    expect(pageErrors).toEqual([]);
  });

  test('6. Đợt 38: Kiếm Khí Thanh Điệu (Cặp Tối Thiểu) & Bút Pháp Thiên Giới trên Desktop & Mobile 375x812', async ({
    page,
    pageErrors,
    setupApiAndLang,
  }) => {
    await setupApiAndLang({
      tutorialCompleted: true,
      seenCutscenes: ['enter_meadow'],
      seenUnlockMilestones: [1],
      clearedNodeIds: ['meadow-stage-1'],
    });
    await page.goto('/');

    await page.getByTestId('landing-enter-map').click();
    await dismissOverlays(page);
    await openTopBarMenuItem(page, 'town');

    // Open Tone Blade modal -> pick a Minimal Pair
    const toneBtn = page.getByTestId('town-open-tone-blade');
    await expect(toneBtn).toBeVisible({ timeout: 15000 });
    await toneBtn.click();
    const toneModal = page.getByTestId('tone-blade-modal');
    await expect(toneModal).toBeVisible();
    await toneModal.getByTestId('minimal-pair-option-0').click();
    await expect(toneModal.getByTestId('minimal-pair-feedback')).toBeVisible();
    await page.keyboard.press('Escape');

    // Open Celestial Brush modal (lazy-loads hanzi-writer)
    const brushBtn = page.getByTestId('town-open-celestial-brush');
    await expect(brushBtn).toBeVisible();
    await brushBtn.click();
    const brushModal = page.getByTestId('celestial-brush-modal');
    await expect(brushModal).toBeVisible();
    await expect(brushModal.getByTestId('celestial-brush-board')).toBeVisible();

    // Check mobile 375x812 responsiveness with zero horizontal overflow
    await page.setViewportSize({ width: 375, height: 812 });
    await page.waitForTimeout(200);
    const overflowCheck = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      innerWidth: window.innerWidth,
    }));
    expect(overflowCheck.scrollWidth).toBeLessThanOrEqual(
      overflowCheck.innerWidth + 8
    );

    await page.keyboard.press('Escape');
    expect(pageErrors).toEqual([]);
  });
});
