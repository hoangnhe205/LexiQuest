import { describe, expect, it } from 'vitest';
import { INITIAL_HERO_STATE } from '../../data/gameData';
import type { CursedWord, HeroSaveState } from '../../types/game';
import { getFeatureUnlockMap } from '../featureUnlocks';
import {
  DAILY_PASS_QUESTS,
  LEXI_PASS_MAX_XP,
  LEXI_PASS_TIERS,
  WEEKLY_PASS_QUESTS,
  claimAllPassRewards,
  claimPassQuest,
  claimPassTierReward,
  createInitialLexiPassState,
  equipAvatarFrame,
  getLexiPassTier,
  getSeasonThemeForKey,
  recordLexiPassProgress,
  syncLexiPassPeriod,
} from '../lexiPass';
import {
  CURSED_SEED_BONUS_MULTIPLIER,
  DEEP_SEED_BONUS_MULTIPLIER,
  DISPATCH_ROUTES_BY_ID,
  HARVEST_RETRY_DELAY_MS,
  MAX_BATTLE_ARCANE_DEW,
  SEED_DURATION_MS,
  acceleratePlotWithDew,
  calculateHarvestRewards,
  claimCompanionDispatch,
  createInitialScholarEstateState,
  getPlotStage,
  grantBattleArcaneDew,
  plantWordSeed,
  resolveGardenHarvest,
  startCompanionDispatch,
  unlockGardenPlot,
} from '../scholarEstate';

function makeHero(overrides: Partial<HeroSaveState> = {}): HeroSaveState {
  return {
    ...INITIAL_HERO_STATE,
    gold: 500,
    runeShards: 10,
    summonTickets: 2,
    unlockedAvatarFrames: [],
    equippedAvatarFrame: null,
    cursedQueue: [],
    lexiPass: createInitialLexiPassState(new Date('2026-03-10T05:00:00Z')),
    scholarEstate: createInitialScholarEstateState(),
    ...overrides,
  };
}

function makeCursedWord(word: string, meaningVi: string): CursedWord {
  return {
    id: `cursed-${word}`,
    word,
    meaningVi,
    chapterId: 'meadow',
    addedAt: 1_700_000_000_000,
    challenge: {
      id: `ch-${word}`,
      skill: 'reading',
      focusWord: word,
      focusMeaningVi: meaningVi,
      exampleEn: `Example sentence using ${word}.`,
      passage: `This is a passage about ${word}.`,
      clueSubstring: word,
      question: `What does "${word}" mean?`,
      options: [meaningVi, 'nghĩa sai 1', 'nghĩa sai 2', 'nghĩa sai 3'],
      correctIndex: 0,
      explanationVi: `${word} nghĩa là ${meaningVi}.`,
    },
  };
}

describe('Đợt 14 — Seasonal LexiPass Engine', () => {
  it('1. LEXI_PASS_TIERS có đủ 30 bậc (100 XP/bậc, tối đa 3000 XP), mốc Cuộn Triệu Hồi 5/10/15/20/25/30, 3 Khung Avatar & 2 Danh Hiệu', () => {
    expect(LEXI_PASS_TIERS).toHaveLength(30);
    expect(LEXI_PASS_MAX_XP).toBe(3000);
    expect(LEXI_PASS_TIERS[0].tier).toBe(1);
    expect(LEXI_PASS_TIERS[0].requiredXp).toBe(100);
    expect(LEXI_PASS_TIERS[29].tier).toBe(30);
    expect(LEXI_PASS_TIERS[29].requiredXp).toBe(3000);

    const ticketTiers = LEXI_PASS_TIERS.filter((t) => t.summonTickets > 0).map(
      (t) => t.tier
    );
    expect(ticketTiers).toEqual([5, 10, 15, 20, 25, 30]);

    const frameTiers = LEXI_PASS_TIERS.filter((t) => t.avatarFrameSlot).map(
      (t) => t.tier
    );
    expect(frameTiers).toEqual([10, 20, 30]);

    const titleTiers = LEXI_PASS_TIERS.filter((t) => t.titleSlot).map(
      (t) => t.tier
    );
    expect(titleTiers).toEqual([15, 30]);

    expect(getLexiPassTier(0)).toBe(0);
    expect(getLexiPassTier(99)).toBe(0);
    expect(getLexiPassTier(100)).toBe(1);
    expect(getLexiPassTier(1550)).toBe(15);
    expect(getLexiPassTier(3000)).toBe(30);
    expect(getLexiPassTier(9999)).toBe(30);
  });

  it('2. Xoay vòng tự động đủ 4 chủ đề mùa theo tháng YYYY-MM & đủ 3 nhiệm vụ ngày + 5 nhiệm vụ tuần', () => {
    expect(DAILY_PASS_QUESTS).toHaveLength(3);
    expect(WEEKLY_PASS_QUESTS).toHaveLength(5);

    const themeIds = ['2026-01', '2026-02', '2026-03', '2026-04'].map(
      (key) => getSeasonThemeForKey(key).id
    );
    expect(new Set(themeIds).size).toBe(4);
    expect(getSeasonThemeForKey('2026-05').id).toBe(themeIds[0]);
  });

  it('3. recordLexiPassProgress & claimPassQuest cộng đúng XP và chặn nhận trùng 2 lần', () => {
    const fixedNow = new Date('2026-03-10T05:00:00Z');
    let hero = makeHero({ lexiPass: createInitialLexiPassState(fixedNow) });

    // Chưa đủ tiến độ -> không thể nhận
    const earlyClaim = claimPassQuest(hero, 'daily_battle_win', fixedNow);
    expect(earlyClaim.ok).toBe(false);

    // Thắng 2 trận -> đủ điều kiện nhận
    hero = recordLexiPassProgress(hero, 'battle_win', 1, fixedNow);
    hero = recordLexiPassProgress(hero, 'battle_win', 1, fixedNow);
    const firstClaim = claimPassQuest(hero, 'daily_battle_win', fixedNow);
    expect(firstClaim.ok).toBe(true);
    expect(firstClaim.xpGained).toBeGreaterThan(0);
    expect(firstClaim.nextState.lexiPass?.xp).toBe(firstClaim.xpGained);

    // Nhận lần 2 phải bị chặn
    const duplicateClaim = claimPassQuest(
      firstClaim.nextState,
      'daily_battle_win',
      fixedNow
    );
    expect(duplicateClaim.ok).toBe(false);
    expect(duplicateClaim.nextState.lexiPass?.xp).toBe(firstClaim.xpGained);
  });

  it('4. claimPassTierReward & claimAllPassRewards cộng đúng tài nguyên, mở Khung Avatar/Danh Hiệu và chặn nhận trùng 2 lần', () => {
    const fixedNow = new Date('2026-03-10T05:00:00Z');
    const hero = makeHero({
      gold: 100,
      runeShards: 5,
      summonTickets: 1,
      lexiPass: {
        ...createInitialLexiPassState(fixedNow),
        xp: 1500, // Bậc 15
      },
    });

    // Nhận bậc 10 (có Cuộn Triệu Hồi + Khung Avatar Bậc 10)
    const claim10 = claimPassTierReward(hero, 10, fixedNow);
    expect(claim10.ok).toBe(true);
    expect(claim10.ticketsGained).toBe(1);
    expect(claim10.unlockedFrameId).toBeTruthy();
    expect(claim10.nextState.unlockedAvatarFrames).toContain(
      claim10.unlockedFrameId
    );

    // Chặn nhận trùng bậc 10
    const dup10 = claimPassTierReward(claim10.nextState, 10, fixedNow);
    expect(dup10.ok).toBe(false);

    // Trang bị khung đã mở
    const equipped = equipAvatarFrame(
      claim10.nextState,
      claim10.unlockedFrameId!
    );
    expect(equipped.equippedAvatarFrame).toBe(claim10.unlockedFrameId);

    // Nhận tất cả 14 bậc còn lại (1..9 và 11..15)
    const claimAll = claimAllPassRewards(equipped, fixedNow);
    expect(claimAll.ok).toBe(true);
    expect(claimAll.claimedTiers).toHaveLength(14);
    expect(claimAll.nextState.lexiPass?.claimedTiers).toHaveLength(15);
    expect(claimAll.unlockedTitles).toHaveLength(1); // Danh hiệu bậc 15

    // Gọi lại claimAll lần 2 -> không nhận thêm gì
    const claimAllAgain = claimAllPassRewards(claimAll.nextState, fixedNow);
    expect(claimAllAgain.ok).toBe(false);
    expect(claimAllAgain.claimedTiers).toHaveLength(0);
  });

  it('5. syncLexiPassPeriod tự reset ngày, tuần, tháng theo UTC+7 nhưng vẫn giữ nguyên unlockedAvatarFrames & danh hiệu mùa', () => {
    const day1 = new Date('2026-03-29T10:00:00Z'); // Chủ nhật 2026-03-29 17:00 UTC+7 (W13)
    const nextDayNewWeek = new Date('2026-03-30T01:00:00Z'); // Thứ 2 2026-03-30 08:00 UTC+7 (W14)
    const nextMonth = new Date('2026-04-02T05:00:00Z'); // Tháng mới 2026-04

    let hero = makeHero({
      lexiPass: {
        ...createInitialLexiPassState(day1),
        xp: 1500,
      },
    });
    hero = recordLexiPassProgress(hero, 'battle_win', 2, day1);
    hero = recordLexiPassProgress(hero, 'labyrinth_floor', 1, day1);
    hero = claimPassTierReward(hero, 10, day1).nextState;
    hero = claimPassTierReward(hero, 15, day1).nextState;

    const savedFrames = [...(hero.unlockedAvatarFrames ?? [])];
    const savedTitles = [...(hero.lexiPass?.unlockedSeasonalTitles ?? [])];
    expect(savedFrames.length).toBe(1);
    expect(savedTitles.length).toBe(1);

    // Sang ngày mới + tuần mới (nhưng cùng tháng 2026-03)
    const syncedNewWeek = syncLexiPassPeriod(hero.lexiPass, nextDayNewWeek);
    expect(syncedNewWeek.seasonKey).toBe('2026-03');
    expect(syncedNewWeek.xp).toBe(1500);
    expect(syncedNewWeek.claimedTiers).toEqual([10, 15]);
    expect(syncedNewWeek.dailyProgress).toEqual({});
    expect(syncedNewWeek.weeklyProgress).toEqual({});

    // Sang tháng mới (2026-04) -> reset XP & claimedTiers, giữ danh hiệu & frames
    const syncedNewMonth = syncLexiPassPeriod(syncedNewWeek, nextMonth);
    expect(syncedNewMonth.seasonKey).toBe('2026-04');
    expect(syncedNewMonth.xp).toBe(0);
    expect(syncedNewMonth.claimedTiers).toEqual([]);
    expect(syncedNewMonth.unlockedSeasonalTitles).toEqual(savedTitles);
    // unlockedAvatarFrames nằm trên HeroSaveState nên được bảo toàn tuyệt đối
    expect(hero.unlockedAvatarFrames).toEqual(savedFrames);
  });
});

describe('Đợt 14 — Dinh Thự Học Giả (SRS Garden & Companion Dispatch)', () => {
  it('6. Mặc định mở 4 ô đất; mở ô 5 giá 200 Vàng, ô 6 giá 400 Vàng và chặn mở sai thứ tự / thiếu Vàng', () => {
    const hero = makeHero({ gold: 250 });
    expect(hero.scholarEstate?.unlockedPlots).toBe(4);

    // Chặn mở ô 6 trước ô 5
    const skipPlot = unlockGardenPlot(hero, 5);
    expect(skipPlot.ok).toBe(false);

    // Mở ô 5 (index 4) tốn 200 Vàng
    const unlock5 = unlockGardenPlot(hero, 4);
    expect(unlock5.ok).toBe(true);
    expect(unlock5.costGold).toBe(200);
    expect(unlock5.nextState.gold).toBe(50);
    expect(unlock5.nextState.scholarEstate?.unlockedPlots).toBe(5);

    // Thiếu vàng mở ô 6 (cần 400V, còn 50V)
    const unlock6Fail = unlockGardenPlot(unlock5.nextState, 5);
    expect(unlock6Fail.ok).toBe(false);

    // Đủ 400V -> mở ô 6 thành công
    const richHero = { ...unlock5.nextState, gold: 450 };
    const unlock6Ok = unlockGardenPlot(richHero, 5);
    expect(unlock6Ok.ok).toBe(true);
    expect(unlock6Ok.costGold).toBe(400);
    expect(unlock6Ok.nextState.gold).toBe(50);
    expect(unlock6Ok.nextState.scholarEstate?.unlockedPlots).toBe(6);
  });

  it('7. plantWordSeed, getPlotStage & acceleratePlotWithDew hoạt động đúng mốc quick (15m) / deep (60m) và trừ 1 Sương Cổ Ngữ', () => {
    const t0 = 1_700_000_000_000;
    const hero = makeHero({
      scholarEstate: {
        ...createInitialScholarEstateState(),
        arcaneDew: 2,
      },
    });

    const quickPlant = plantWordSeed(
      hero,
      0,
      { word: 'resilient', meaningVi: 'kiên cường' },
      'quick',
      t0
    );
    expect(quickPlant.ok).toBe(true);
    expect(quickPlant.seed?.readyAt).toBe(t0 + SEED_DURATION_MS.quick); // +15m
    expect(SEED_DURATION_MS.quick).toBe(15 * 60 * 1000);

    const deepPlant = plantWordSeed(
      quickPlant.nextState,
      1,
      { word: 'negotiate', meaningVi: 'đàm phán' },
      'deep',
      t0
    );
    expect(deepPlant.ok).toBe(true);
    expect(deepPlant.seed?.readyAt).toBe(t0 + SEED_DURATION_MS.deep); // +60m
    expect(SEED_DURATION_MS.deep).toBe(60 * 60 * 1000);

    const quickPlot = deepPlant.nextState.scholarEstate!.plots[0]!;
    expect(getPlotStage(quickPlot, t0 + 2 * 60 * 1000)).toBe('seed');
    expect(getPlotStage(quickPlot, t0 + 8 * 60 * 1000)).toBe('sprout');
    expect(getPlotStage(quickPlot, t0 + 15 * 60 * 1000)).toBe('bloom');

    // Dùng 1 Sương Cổ Ngữ làm chín ngay ô 1 (deep 60m)
    const accelerated = acceleratePlotWithDew(
      deepPlant.nextState,
      1,
      t0 + 60_000
    );
    expect(accelerated.ok).toBe(true);
    expect(accelerated.nextState.scholarEstate?.arcaneDew).toBe(1);
    const accelPlot = accelerated.nextState.scholarEstate!.plots[1]!;
    expect(getPlotStage(accelPlot, t0 + 60_000)).toBe('bloom');
  });

  it('8. resolveGardenHarvest: chế độ deep thưởng cao hơn 35% so với quick & cập nhật nhiệm vụ garden_harvest', () => {
    const t0 = 1_700_000_000_000;
    let hero = makeHero();
    hero = plantWordSeed(
      hero,
      0,
      { word: 'clarify', meaningVi: 'làm rõ' },
      'quick',
      t0
    ).nextState;
    hero = plantWordSeed(
      hero,
      1,
      { word: 'evaluate', meaningVi: 'đánh giá' },
      'deep',
      t0
    ).nextState;

    const quickReward = calculateHarvestRewards(hero.scholarEstate!.plots[0]!);
    const deepReward = calculateHarvestRewards(hero.scholarEstate!.plots[1]!);
    expect(deepReward.gold).toBe(
      Math.round(quickReward.gold * DEEP_SEED_BONUS_MULTIPLIER)
    );
    expect(deepReward.passXp).toBeGreaterThan(quickReward.passXp);

    // Chưa chín không thể thu hoạch
    const premature = resolveGardenHarvest(hero, 0, true, t0 + 5 * 60 * 1000);
    expect(premature.ok).toBe(false);

    // Đủ thời gian chín -> thu hoạch thành công
    const harvestTime = t0 + SEED_DURATION_MS.quick;
    const res = resolveGardenHarvest(hero, 0, true, harvestTime);
    expect(res.ok).toBe(true);
    expect(res.harvested).toBe(true);
    expect(res.nextState.scholarEstate?.plots[0]).toBeUndefined();
    expect(res.nextState.scholarEstate?.totalHarvests).toBe(1);
    expect(res.nextState.lexiPass?.dailyProgress.daily_garden_harvest).toBe(1);
  });

  it('9. resolveGardenHarvest: trả lời đúng hạt Từ Bị Nguyền (isCursedSource) nhân 1.5x thưởng và gỡ khỏi cursedQueue', () => {
    const t0 = 1_700_000_000_000;
    const cursed = makeCursedWord('resilient', 'kiên cường');
    const hero = makeHero({
      gold: 100,
      runeShards: 4,
      cursedQueue: [cursed],
    });

    const planted = plantWordSeed(
      hero,
      0,
      {
        word: cursed.word,
        meaningVi: cursed.meaningVi,
        isCursedSource: true,
        cursedWordId: cursed.id,
      },
      'quick',
      t0
    ).nextState;

    const normalPreview = calculateHarvestRewards({
      ...planted.scholarEstate!.plots[0]!,
      isCursedSource: false,
    });
    const harvestRes = resolveGardenHarvest(
      planted,
      0,
      true,
      t0 + SEED_DURATION_MS.quick
    );

    expect(harvestRes.ok).toBe(true);
    expect(harvestRes.harvested).toBe(true);
    expect(harvestRes.rewards?.gold).toBe(
      Math.round(normalPreview.gold * CURSED_SEED_BONUS_MULTIPLIER)
    );
    expect(harvestRes.rewards?.passXp).toBe(
      Math.round(normalPreview.passXp * CURSED_SEED_BONUS_MULTIPLIER)
    );
    expect(harvestRes.rewards?.purifiedCursed).toBe(true);
    expect(harvestRes.nextState.cursedQueue).toHaveLength(0);
    expect(harvestRes.nextState.telemetry.purifiedCount).toBe(
      hero.telemetry.purifiedCount + 1
    );
  });

  it('10. resolveGardenHarvest: trả lời sai giữ nguyên hạt giống và lùi hẹn 5 phút', () => {
    const t0 = 1_700_000_000_000;
    const planted = plantWordSeed(
      makeHero(),
      0,
      { word: 'strategy', meaningVi: 'chiến lược' },
      'quick',
      t0
    ).nextState;

    const bloomTime = t0 + SEED_DURATION_MS.quick;
    const wrongRes = resolveGardenHarvest(planted, 0, false, bloomTime);

    expect(wrongRes.ok).toBe(true);
    expect(wrongRes.harvested).toBe(false);
    expect(wrongRes.retryReadyAt).toBe(bloomTime + HARVEST_RETRY_DELAY_MS);
    expect(HARVEST_RETRY_DELAY_MS).toBe(5 * 60 * 1000);

    const plotAfter = wrongRes.nextState.scholarEstate?.plots[0];
    expect(plotAfter).toBeTruthy();
    expect(plotAfter?.word).toBe('strategy');
    expect(plotAfter?.readyAt).toBe(bloomTime + 5 * 60 * 1000);
    expect(getPlotStage(plotAfter!, bloomTime + 60_000)).not.toBe('bloom');
    expect(getPlotStage(plotAfter!, bloomTime + 5 * 60 * 1000)).toBe('bloom');
  });

  it('11. startCompanionDispatch chặn cử Linh Thú chưa sở hữu, đang xuất trận hoặc đang đi tuyến khác', () => {
    const t0 = 1_700_000_000_000;
    const hero = makeHero({
      ownedCompanions: ['ink_drake', 'chrono_owl'],
      equippedCompanion: 'ink_drake',
    });

    // Chưa sở hữu lexi_fox -> chặn
    const unowned = startCompanionDispatch(hero, 'lexi_fox', 'ink_woods', t0);
    expect(unowned.ok).toBe(false);

    // Đang xuất trận ink_drake -> chặn
    const equipped = startCompanionDispatch(hero, 'ink_drake', 'ink_woods', t0);
    expect(equipped.ok).toBe(false);

    // Dự bị chrono_owl -> cho phép
    const dispatched = startCompanionDispatch(
      hero,
      'chrono_owl',
      'clockwork_vault',
      t0
    );
    expect(dispatched.ok).toBe(true);
    expect(dispatched.dispatch?.endsAt).toBe(
      t0 + DISPATCH_ROUTES_BY_ID.clockwork_vault.durationMs
    );

    // Cử chrono_owl thêm lần nữa khi đang bận -> chặn
    const busy = startCompanionDispatch(
      dispatched.nextState,
      'chrono_owl',
      'ink_woods',
      t0 + 5_000
    );
    expect(busy.ok).toBe(false);
  });

  it('12. claimCompanionDispatch nhân đúng hệ số Tiến Hóa (1.0x / 1.25x / 1.5x) & thưởng +1 Cuộn Triệu Hồi cho obsidian_ruins', () => {
    const t0 = 1_700_000_000_000;
    const route = DISPATCH_ROUTES_BY_ID.obsidian_ruins;
    const levels: Array<{ lv: 1 | 2 | 3; mult: number }> = [
      { lv: 1, mult: 1.0 },
      { lv: 2, mult: 1.25 },
      { lv: 3, mult: 1.5 },
    ];

    for (const { lv, mult } of levels) {
      const hero = makeHero({
        gold: 0,
        runeShards: 0,
        summonTickets: 0,
        ownedCompanions: ['lexi_fox'],
        equippedCompanion: null,
        companionLevels: { lexi_fox: lv },
        scholarEstate: {
          ...createInitialScholarEstateState(),
          arcaneDew: 0,
        },
      });

      const started = startCompanionDispatch(
        hero,
        'lexi_fox',
        'obsidian_ruins',
        t0
      ).nextState;

      // Chưa hết giờ -> chặn nhận
      const tooEarly = claimCompanionDispatch(
        started,
        'lexi_fox',
        t0 + route.durationMs - 1000
      );
      expect(tooEarly.ok).toBe(false);

      // Đủ thời gian -> nhận thưởng nhân đúng hệ số
      const claimed = claimCompanionDispatch(
        started,
        'lexi_fox',
        t0 + route.durationMs
      );
      expect(claimed.ok).toBe(true);
      expect(claimed.rewards?.multiplier).toBe(mult);
      expect(claimed.rewards?.gold).toBe(Math.round(route.baseGold * mult));
      expect(claimed.rewards?.runeShards).toBe(
        Math.round(route.baseRuneShards * mult)
      );
      expect(claimed.rewards?.arcaneDew).toBe(
        Math.round(route.baseArcaneDew * mult)
      );
      expect(claimed.rewards?.summonTickets).toBe(1);
      expect(claimed.nextState.summonTickets).toBe(1);
      expect(claimed.nextState.scholarEstate?.activeDispatches.lexi_fox).toBeUndefined();
    }
  });

  it('13. grantBattleArcaneDew cộng +1 Sương Cổ Ngữ tối đa chạm trần 20', () => {
    let hero = makeHero({
      scholarEstate: {
        ...createInitialScholarEstateState(),
        arcaneDew: 19,
      },
    });
    hero = grantBattleArcaneDew(hero, 1);
    expect(hero.scholarEstate?.arcaneDew).toBe(MAX_BATTLE_ARCANE_DEW);
    hero = grantBattleArcaneDew(hero, 1);
    expect(hero.scholarEstate?.arcaneDew).toBe(MAX_BATTLE_ARCANE_DEW);
  });

  it('14. Tích hợp Progressive Unlocks: scholar_estate ở Mốc 1 (Qua Ải 3) và lexi_pass ở Mốc 2 (Qua Ải 8)', () => {
    const map0 = getFeatureUnlockMap({ clearedNodeIds: [], level: 1 });
    expect(map0.scholar_estate.unlocked).toBe(false);
    expect(map0.scholar_estate.milestoneId).toBe(1);
    expect(map0.lexi_pass.unlocked).toBe(false);
    expect(map0.lexi_pass.milestoneId).toBe(2);

    const map1 = getFeatureUnlockMap({
      clearedNodeIds: ['meadow-stage-1', 'meadow-stage-2', 'meadow-stage-3'],
      level: 2,
    });
    expect(map1.scholar_estate.unlocked).toBe(true);
    expect(map1.lexi_pass.unlocked).toBe(false);

    const map2 = getFeatureUnlockMap({
      clearedNodeIds: Array.from({ length: 8 }, (_, i) => `meadow-stage-${i + 1}`),
      level: 4,
    });
    expect(map2.scholar_estate.unlocked).toBe(true);
    expect(map2.lexi_pass.unlocked).toBe(true);
  });
});
