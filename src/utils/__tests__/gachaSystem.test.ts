import { describe, expect, it } from 'vitest';
import { INITIAL_HERO_STATE } from '../../data/gameData';
import {
  GACHA_CATALOG_300,
  GACHA_RARITY_META,
  LEGENDARY_GACHA_ITEMS,
} from '../../data/gachaCatalog300';
import { applyBattleRewardsToHero } from '../../hooks/useBattleRewards';
import {
  normalizeGearRarity,
  type EncounterNode,
  type GachaRarity,
  type GearSlot,
  type HeroSaveState,
} from '../../types/game';
import {
  ADVANCED_BASE_RATE,
  BASE_LEGENDARY_RATE,
  BASIC_BASE_RATE,
  computeEncyclopediaBonuses,
  DUPLICATE_SHARDS_REWARD,
  ENCYCLOPEDIA_MILESTONES,
  EPIC_BASE_RATE,
  executeGachaFusion,
  executeGachaPull,
  getEquippedCompanionPerks,
  getFusionMaterialSummary,
  getGachaPoolByRarity,
  getLegendaryRate,
  HARD_PITY_MAX,
  INTERMEDIATE_BASE_RATE,
  MAX_GACHA_HISTORY,
  rollSingleRarity,
  SINGLE_PULL_GOLD_COST,
  SOFT_PITY_START,
  TEN_PULL_GOLD_COST,
} from '../gachaSystem';
import { computeHeroStats } from '../stats';

function createHeroFixture(
  overrides: Partial<HeroSaveState> = {}
): HeroSaveState {
  return {
    ...INITIAL_HERO_STATE,
    gold: 2500,
    runeShards: 10,
    hintScrolls: 3,
    summonTickets: 15,
    gachaPityCount: 0,
    gachaTotalPulls: 0,
    ownedCompanions: [],
    equippedCompanion: null,
    gachaHistory: [],
    discoveredItemIds: [],
    gachaDuplicateCounts: {},
    equipped: {
      weapon: null,
      helm: null,
      armor: null,
      relic: null,
    },
    inventory: [],
    gems: [],
    ...overrides,
  };
}

function makeSequenceRng(values: number[], fallback = 0.99): () => number {
  let idx = 0;
  return () => {
    const val = idx < values.length ? values[idx] : fallback;
    idx += 1;
    return val;
  };
}

describe('GACHA_CATALOG_300 — Toàn vẹn kho 300 vật phẩm 5 bậc', () => {
  it('có đúng 300 vật phẩm, không trùng id/tên và đếm chính xác từng bậc phẩm chất', () => {
    expect(GACHA_CATALOG_300).toHaveLength(300);

    const uniqueIds = new Set(GACHA_CATALOG_300.map((item) => item.id));
    expect(uniqueIds.size).toBe(300);

    const uniqueNames = new Set(GACHA_CATALOG_300.map((item) => item.nameVi));
    expect(uniqueNames.size).toBe(300);

    const rarityCounts: Record<GachaRarity, number> = {
      basic: 0,
      intermediate: 0,
      advanced: 0,
      epic: 0,
      legendary: 0,
    };
    const slotCounts: Record<GearSlot, number> = {
      weapon: 0,
      helm: 0,
      armor: 0,
      relic: 0,
    };

    for (const item of GACHA_CATALOG_300) {
      rarityCounts[item.rarity] += 1;
      slotCounts[item.slot] += 1;
    }

    expect(rarityCounts).toEqual({
      legendary: 2,
      epic: 20,
      advanced: 50,
      intermediate: 70,
      basic: 158,
    });

    // Phân bổ đều đúng 75 món cho mỗi slot (75 * 4 = 300)
    expect(slotCounts).toEqual({
      weapon: 75,
      helm: 75,
      armor: 75,
      relic: 75,
    });
  });

  it('mọi vật phẩm đều có chỉ số ATK/HP/DEF nằm trong dải quy định của bậc và 2 Huyền Thoại độc nhất', () => {
    for (const item of GACHA_CATALOG_300) {
      const { atk, hp, def } = GACHA_RARITY_META[item.rarity].statRanges;
      expect(item.baseAtk).toBeGreaterThanOrEqual(atk[0]);
      expect(item.baseAtk).toBeLessThanOrEqual(atk[1]);
      expect(item.baseHp).toBeGreaterThanOrEqual(hp[0]);
      expect(item.baseHp).toBeLessThanOrEqual(hp[1]);
      expect(item.baseDef).toBeGreaterThanOrEqual(def[0]);
      expect(item.baseDef).toBeLessThanOrEqual(def[1]);

      if (item.rarity === 'epic' || item.rarity === 'legendary') {
        expect(Object.keys(item.perk).length).toBeGreaterThan(0);
        expect(item.perkLabelVi.length).toBeGreaterThan(0);
      }
    }

    const legNames = LEGENDARY_GACHA_ITEMS.map((i) => i.nameVi);
    expect(legNames).toContain('Thánh Kiếm Phá Ngữ — Wordbreaker');
    expect(legNames).toContain('Vương Miện Toàn Tri — Crown of Lexiconia');
  });

  it('tương thích ngược các bậc cũ (common -> basic, rare -> advanced)', () => {
    expect(normalizeGearRarity('common')).toBe('basic');
    expect(normalizeGearRarity('rare')).toBe('advanced');
    expect(normalizeGearRarity('basic')).toBe('basic');
    expect(normalizeGearRarity('intermediate')).toBe('intermediate');
    expect(normalizeGearRarity('advanced')).toBe('advanced');
    expect(normalizeGearRarity('epic')).toBe('epic');
    expect(normalizeGearRarity('legendary')).toBe('legendary');
    expect(normalizeGearRarity(undefined)).toBe('basic');
  });
});

describe('gachaSystem — Tỉ lệ rơi 5 bậc, Soft Pity 45 & Hard Pity 60', () => {
  it('tổng tỉ lệ rơi 5 bậc bằng đúng 100% và phân vùng chính xác từng bậc', () => {
    const sum =
      BASE_LEGENDARY_RATE +
      EPIC_BASE_RATE +
      ADVANCED_BASE_RATE +
      INTERMEDIATE_BASE_RATE +
      BASIC_BASE_RATE;
    expect(sum).toBeCloseTo(1, 6);

    expect(rollSingleRarity(0, false, () => 0.005)).toBe('legendary'); // < 1.0%
    expect(rollSingleRarity(0, false, () => 0.05)).toBe('epic'); // 1.0%..7.5%
    expect(rollSingleRarity(0, false, () => 0.15)).toBe('advanced'); // 7.5%..24.0%
    expect(rollSingleRarity(0, false, () => 0.35)).toBe('intermediate'); // 24.0%..50.0%
    expect(rollSingleRarity(0, false, () => 0.75)).toBe('basic'); // 50.0%..100%
  });

  it('giữ 1.0% trước Soft Pity 45, tăng đều từ lượt 45..59 và đạt 100% ở Hard Pity 60', () => {
    expect(SOFT_PITY_START).toBe(45);
    expect(HARD_PITY_MAX).toBe(60);

    expect(getLegendaryRate(0)).toBe(0.01);
    expect(getLegendaryRate(20)).toBe(0.01);
    expect(getLegendaryRate(43)).toBe(0.01);
    expect(getLegendaryRate(-5)).toBe(0.01);

    // Lượt 45 (pityCount = 44) bắt đầu Soft Pity (+6%/lượt)
    expect(getLegendaryRate(44)).toBeCloseTo(0.07, 4);
    expect(getLegendaryRate(45)).toBeCloseTo(0.13, 4);
    expect(getLegendaryRate(58)).toBeCloseTo(0.91, 4);

    // Lượt 60 (pityCount >= 59) chạm Hard Pity 100%
    expect(getLegendaryRate(59)).toBe(1);
    expect(getLegendaryRate(60)).toBe(1);
    expect(getLegendaryRate(100)).toBe(1);
  });
});

describe('gachaSystem — executeGachaPull', () => {
  it('chạm Hard Pity 60 (pityCount = 59) chắc chắn nổ 1 trong 2 món Huyền Thoại và reset pity về 0', () => {
    const hero = createHeroFixture({ gachaPityCount: 59, summonTickets: 5 });
    const legIds = new Set(LEGENDARY_GACHA_ITEMS.map((i) => i.id));

    // Kể cả khi rng trả 0.99 cho rarity, Hard Pity 60 ép nổ legendary; rng thứ 2 = 0 chọn Wordbreaker
    const outcome = executeGachaPull(
      hero,
      1,
      'ticket',
      makeSequenceRng([0.99, 0])
    );

    expect(outcome.ok).toBe(true);
    expect(outcome.results).toHaveLength(1);
    expect(outcome.results[0].rarity).toBe('legendary');
    expect(outcome.highestRarity).toBe('legendary');
    expect(legIds.has(outcome.results[0].itemId!)).toBe(true);
    expect(outcome.nextState.gachaPityCount).toBe(0);
    expect(outcome.nextState.gachaTotalPulls).toBe(1);
    expect(outcome.nextState.summonTickets).toBe(4);
    expect(outcome.nextState.discoveredItemIds).toContain(
      outcome.results[0].itemId
    );
    expect(outcome.nextState.inventory).toHaveLength(1);
  });

  it('quay x10 với rng luôn rơi vào basic/intermediate vẫn cam kết lượt thứ 10 ra tối thiểu advanced', () => {
    const hero = createHeroFixture({ gachaPityCount: 0, summonTickets: 10 });
    // Mọi roll = 0.95 (rơi vào basic), lượt thứ 10 bị ép nâng lên tối thiểu advanced
    const outcome = executeGachaPull(hero, 10, 'ticket', () => 0.95);

    expect(outcome.ok).toBe(true);
    expect(outcome.results).toHaveLength(10);
    expect(
      outcome.results.slice(0, 9).every((r) => r.rarity === 'basic')
    ).toBe(true);
    expect(outcome.results[9].rarity).toBe('advanced');
    expect(outcome.highestRarity).toBe('advanced');
    expect(outcome.nextState.gachaPityCount).toBe(10);
    expect(outcome.nextState.gachaTotalPulls).toBe(10);
    expect(outcome.nextState.summonTickets).toBe(0);
  });

  it('chặn quay an toàn và giữ nguyên state khi thiếu Cuộn Triệu Hồi hoặc thiếu Vàng', () => {
    const heroLowTickets = createHeroFixture({ summonTickets: 2, gold: 5000 });
    const ticketRes = executeGachaPull(heroLowTickets, 10, 'ticket', () => 0.5);
    expect(ticketRes.ok).toBe(false);
    expect(ticketRes.nextState).toBe(heroLowTickets);

    const heroSingle = createHeroFixture({ gold: SINGLE_PULL_GOLD_COST - 1 });
    const res1 = executeGachaPull(heroSingle, 1, 'gold', () => 0.5);
    expect(res1.ok).toBe(false);
    expect(res1.nextState).toBe(heroSingle);

    const heroTen = createHeroFixture({ gold: TEN_PULL_GOLD_COST - 1 });
    const res10 = executeGachaPull(heroTen, 10, 'gold', () => 0.5);
    expect(res10.ok).toBe(false);
    expect(res10.nextState).toBe(heroTen);
  });

  it('trừ đúng 120V cho x1, 1080V cho x10 và giới hạn lịch sử tối đa 50 lượt', () => {
    const existingHistory = Array.from({ length: 48 }, (_, idx) => ({
      id: `old_${idx}`,
      timestamp: 1000 + idx,
      rarity: 'basic' as const,
      rewardType: 'gear' as const,
      nameVi: 'Kiếm Bút Gỗ Sồi',
      isDuplicate: false,
    }));
    const hero = createHeroFixture({
      gold: 1500,
      gachaHistory: existingHistory,
    });

    const res1 = executeGachaPull(hero, 1, 'gold', () => 0.9);
    expect(res1.ok).toBe(true);
    expect(res1.nextState.gold).toBe(1500 - SINGLE_PULL_GOLD_COST);
    expect(res1.nextState.gachaHistory).toHaveLength(49);

    const res10 = executeGachaPull(res1.nextState, 10, 'gold', () => 0.9);
    expect(res10.ok).toBe(true);
    expect(res10.nextState.gold).toBe(
      1500 - SINGLE_PULL_GOLD_COST - TEN_PULL_GOLD_COST
    );
    expect(res10.nextState.gachaHistory).toHaveLength(MAX_GACHA_HISTORY);
  });

  it('đồ trùng cộng đúng Mảnh Cổ Ngữ theo bậc và tích lũy Phôi Hợp Thành thay vì nhân đôi kho', () => {
    const advGear = getGachaPoolByRarity('advanced')[0];
    const epicGear = getGachaPoolByRarity('epic')[0];
    const legGear = getGachaPoolByRarity('legendary')[0];

    const baseHero = createHeroFixture({
      runeShards: 10,
      inventory: [advGear, epicGear, legGear],
      discoveredItemIds: [advGear.id, epicGear.id, legGear.id],
    });

    // Advanced duplicate: r = 0.15 (0.075..0.24), pick = 0 -> advGear
    const advRes = executeGachaPull(
      baseHero,
      1,
      'ticket',
      makeSequenceRng([0.15, 0])
    );
    expect(advRes.results[0].rarity).toBe('advanced');
    expect(advRes.results[0].isDuplicate).toBe(true);
    expect(advRes.results[0].duplicateShards).toBe(
      DUPLICATE_SHARDS_REWARD.advanced
    );
    expect(advRes.nextState.runeShards).toBe(10 + 4);
    expect(advRes.nextState.gachaDuplicateCounts?.advanced).toBe(1);
    expect(advRes.nextState.inventory).toHaveLength(3);

    // Epic duplicate: r = 0.04 (0.01..0.075), pick = 0 -> epicGear
    const epicRes = executeGachaPull(
      baseHero,
      1,
      'ticket',
      makeSequenceRng([0.04, 0])
    );
    expect(epicRes.results[0].rarity).toBe('epic');
    expect(epicRes.results[0].isDuplicate).toBe(true);
    expect(epicRes.results[0].duplicateShards).toBe(DUPLICATE_SHARDS_REWARD.epic);
    expect(epicRes.nextState.runeShards).toBe(10 + 10);
    expect(epicRes.nextState.gachaDuplicateCounts?.epic).toBe(1);

    // Legendary duplicate: r = 0.005 (< 0.01), pick = 0 -> legGear
    const legRes = executeGachaPull(
      baseHero,
      1,
      'ticket',
      makeSequenceRng([0.005, 0])
    );
    expect(legRes.results[0].rarity).toBe('legendary');
    expect(legRes.results[0].isDuplicate).toBe(true);
    expect(legRes.results[0].duplicateShards).toBe(
      DUPLICATE_SHARDS_REWARD.legendary
    );
    expect(legRes.nextState.runeShards).toBe(10 + 25);
  });
});

describe('gachaSystem — Bách Khoa 300 Món & Hợp Thành 5→1', () => {
  it('tính chuẩn các mốc thưởng vĩnh viễn Bách Khoa (30 / 80 / 150 / 250 / 300) và cộng vào computeHeroStats', () => {
    expect(ENCYCLOPEDIA_MILESTONES.map((m) => m.threshold)).toEqual([
      30, 80, 150, 250, 300,
    ]);

    const allIds = GACHA_CATALOG_300.map((i) => i.id);

    // 29 món: chưa mở mốc 30
    const b29 = computeEncyclopediaBonuses(allIds.slice(0, 29));
    expect(b29.discoveredCount).toBe(29);
    expect(b29.unlockedMilestones).toHaveLength(0);
    expect(b29.bonusAtk).toBe(0);
    expect(b29.bonusHp).toBe(0);
    expect(b29.bonusDef).toBe(0);
    expect(b29.nextMilestone?.threshold).toBe(30);

    // 30 món: mở mốc 1 (+4 ATK, +20 HP, +2 DEF)
    const b30 = computeEncyclopediaBonuses([
      ...allIds.slice(0, 30),
      allIds[0], // trùng phải được khử
      'invalid_item_id', // ID ngoài catalog bị bỏ qua
    ]);
    expect(b30.discoveredCount).toBe(30);
    expect(b30.unlockedMilestones).toHaveLength(1);
    expect(b30.bonusAtk).toBe(4);
    expect(b30.bonusHp).toBe(20);
    expect(b30.bonusDef).toBe(2);

    // 150 món: cộng dồn mốc 30 + 80 + 150
    const b150 = computeEncyclopediaBonuses(allIds.slice(0, 150));
    expect(b150.unlockedMilestones).toHaveLength(3);
    expect(b150.bonusAtk).toBe(4 + 8 + 14);
    expect(b150.bonusHp).toBe(20 + 40 + 70);
    expect(b150.bonusDef).toBe(2 + 5 + 8);
    expect(b150.extraGoldPercent).toBeCloseTo(0.05, 4);
    expect(b150.critRateBonus).toBeCloseTo(0.03, 4);

    // 300 món: mở toàn bộ 5 mốc
    const b300 = computeEncyclopediaBonuses(allIds);
    expect(b300.discoveredCount).toBe(300);
    expect(b300.progressPercent).toBe(100);
    expect(b300.unlockedMilestones).toHaveLength(5);
    expect(b300.nextMilestone).toBeNull();
    expect(b300.bonusAtk).toBe(4 + 8 + 14 + 22 + 35);
    expect(b300.bonusHp).toBe(20 + 40 + 70 + 110 + 180);
    expect(b300.bonusDef).toBe(2 + 5 + 8 + 12 + 20);
    expect(b300.extraGoldPercent).toBeCloseTo(0.3, 4);
    expect(b300.critRateBonus).toBeCloseTo(0.16, 4);

    // Xác minh computeHeroStats thực sự cộng thưởng vĩnh viễn từ Bách Khoa
    const baseHero = createHeroFixture({ discoveredItemIds: [] });
    const collectorHero = createHeroFixture({
      discoveredItemIds: allIds.slice(0, 80),
    });
    const baseStats = computeHeroStats(baseHero);
    const collectorStats = computeHeroStats(collectorHero);

    expect(collectorStats.atk - baseStats.atk).toBe(4 + 8);
    expect(collectorStats.maxHp - baseStats.maxHp).toBe(20 + 40);
    expect(collectorStats.def - baseStats.def).toBe(2 + 5);
    expect(collectorStats.perks.extraGoldPercent - baseStats.perks.extraGoldPercent).toBeCloseTo(
      0.05,
      4
    );
  });

  it('Hợp Thành 5→1 đổi 5 món trùng/dư lên bậc kế tiếp (tối đa lên epic), không dùng đồ đang mặc và giữ tiến độ Bách Khoa', () => {
    const basicPool = getGachaPoolByRarity('basic');
    const equippedBasic = basicPool[0];
    const surplusBasics = basicPool.slice(1, 5); // 4 món dư trong túi

    const hero = createHeroFixture({
      equipped: {
        weapon: equippedBasic.id,
        helm: null,
        armor: null,
        relic: null,
      },
      inventory: [equippedBasic, ...surplusBasics],
      discoveredItemIds: [equippedBasic.id, ...surplusBasics.map((i) => i.id)],
      gachaDuplicateCounts: { basic: 2 }, // 2 phôi trùng + 4 món dư = 6 >= 5
    });

    const summary = getFusionMaterialSummary(hero, 'basic');
    expect(summary.duplicateCount).toBe(2);
    expect(summary.surplusInventoryCount).toBe(4);
    expect(summary.totalAvailable).toBe(6);
    expect(summary.canFuse).toBe(true);

    const fused = executeGachaFusion(hero, 'basic', () => 0);
    expect(fused.ok).toBe(true);
    expect(fused.resultItem?.rarity).toBe('intermediate');
    expect(fused.consumedDuplicates).toBe(2);
    expect(fused.consumedInventoryIds).toHaveLength(3);
    // Không bao giờ tiêu thụ món đang mặc
    expect(
      fused.nextState.inventory.some((i) => i.id === equippedBasic.id)
    ).toBe(true);
    // Tiến độ Bách Khoa không bị mất sau khi hợp thành, đồng thời thêm món mới
    expect(fused.nextState.discoveredItemIds).toHaveLength(6);
    expect(fused.nextState.discoveredItemIds).toContain(
      fused.resultItem?.itemId
    );

    // Chặn Hợp Thành bậc epic (chỉ hỗ trợ tối đa lên epic)
    const epicHero = createHeroFixture({ gachaDuplicateCounts: { epic: 10 } });
    const epicAttempt = executeGachaFusion(epicHero, 'epic', () => 0);
    expect(epicAttempt.ok).toBe(false);
    expect(epicAttempt.nextState).toBe(epicHero);
  });
});

describe('gachaSystem — getEquippedCompanionPerks', () => {
  it('trả về bộ chỉ số rỗng (0 / false / null) khi chưa trang bị Linh Thú', () => {
    const nonePerks = getEquippedCompanionPerks(
      createHeroFixture({ equippedCompanion: null })
    );
    expect(nonePerks).toEqual({
      companion: null,
      heavyAndVoiceBonus: 0,
      critBonus: 0,
      extraParryDodgeSec: 0,
      parryHeal: 0,
      freeHintPerBattle: false,
      extraGoldPercent: 0,
      mistakeShieldPercent: 0,
      extraXpPercent: 0,
    });
  });

  it('trả về đúng toàn bộ nội tại cho từng Linh Thú trong COMPANION_CATALOG', () => {
    const drake = getEquippedCompanionPerks(
      createHeroFixture({ equippedCompanion: 'ink_drake' })
    );
    expect(drake.companion?.id).toBe('ink_drake');
    expect(drake.heavyAndVoiceBonus).toBeCloseTo(0.15, 5);
    expect(drake.critBonus).toBeCloseTo(0.1, 5);

    const owl = getEquippedCompanionPerks(
      createHeroFixture({ equippedCompanion: 'chrono_owl' })
    );
    expect(owl.companion?.id).toBe('chrono_owl');
    expect(owl.extraParryDodgeSec).toBe(3);
    expect(owl.parryHeal).toBe(10);

    const fox = getEquippedCompanionPerks(
      createHeroFixture({ equippedCompanion: 'lexi_fox' })
    );
    expect(fox.companion?.id).toBe('lexi_fox');
    expect(fox.freeHintPerBattle).toBe(true);
    expect(fox.extraGoldPercent).toBeCloseTo(0.2, 5);

    const slime = getEquippedCompanionPerks(
      createHeroFixture({ equippedCompanion: 'azure_slime' })
    );
    expect(slime.companion?.id).toBe('azure_slime');
    expect(slime.mistakeShieldPercent).toBeCloseTo(0.12, 5);
    expect(slime.extraXpPercent).toBeCloseTo(0.1, 5);
  });
});

describe('useBattleRewards — Thưởng Cuộn Triệu Hồi (+1 summonTickets)', () => {
  const baseEncounter: EncounterNode = {
    id: 'meadow-stage-36',
    chapterId: 'meadow',
    stageNumber: 36,
    nameVi: 'Vua Slime Thảo Nguyên',
    subtitleEn: 'Slime King',
    kind: 'boss',
    sprite: 'slime_king',
    cefrLevel: 'A2',
    maxHp: 300,
    atk: 20,
    recommendedLevel: 5,
    rewardXp: 150,
    rewardGold: 100,
    rewardShards: 4,
    lootPoolIds: [],
    isRepeatable: true,
    normalPool: [],
    heavyPool: [],
    parryPool: [],
    dodgePool: [],
  };

  it('tặng +1 Cuộn Triệu Hồi khi hạ Boss chương lần đầu và không cộng lặp khi đánh lại', () => {
    const hero = createHeroFixture({ summonTickets: 3, clearedNodeIds: [] });
    const firstClear = applyBattleRewardsToHero(
      hero,
      {
        victory: true,
        encounter: baseEncounter,
        xpGained: 150,
        goldGained: 100,
        shardsGained: 4,
        droppedItem: null,
        purifiedWordIds: [],
        turnResults: [],
      },
      null
    );

    expect(firstClear.summonTicketGained).toBe(1);
    expect(firstClear.nextHero.summonTickets).toBe(4);

    const repeatClear = applyBattleRewardsToHero(
      firstClear.nextHero,
      {
        victory: true,
        encounter: baseEncounter,
        xpGained: 150,
        goldGained: 100,
        shardsGained: 4,
        droppedItem: null,
        purifiedWordIds: [],
        turnResults: [],
      },
      null
    );

    expect(repeatClear.summonTicketGained).toBe(0);
    expect(repeatClear.nextHero.summonTickets).toBe(4);
  });

  it('tặng +1 Cuộn Triệu Hồi khi hoàn thành Hầm Ngục Ngày lần đầu trong ngày', () => {
    const dailyEncounter: EncounterNode = {
      ...baseEncounter,
      id: 'daily_dungeon_2026-12-10',
      kind: 'elite',
      dailyRunDate: '2026-12-10',
    };
    const hero = createHeroFixture({ summonTickets: 3 });

    const firstDaily = applyBattleRewardsToHero(
      hero,
      {
        victory: true,
        encounter: dailyEncounter,
        xpGained: 120,
        goldGained: 80,
        shardsGained: 3,
        droppedItem: null,
        purifiedWordIds: [],
        turnResults: [],
        dailyDungeonScore: 1500,
        clearTimeMs: 42000,
      },
      null
    );

    expect(firstDaily.summonTicketGained).toBe(1);
    expect(firstDaily.nextHero.summonTickets).toBe(4);

    const secondDailySameDay = applyBattleRewardsToHero(
      firstDaily.nextHero,
      {
        victory: true,
        encounter: dailyEncounter,
        xpGained: 120,
        goldGained: 80,
        shardsGained: 3,
        droppedItem: null,
        purifiedWordIds: [],
        turnResults: [],
        dailyDungeonScore: 1600,
        clearTimeMs: 40000,
      },
      null
    );

    expect(secondDailySameDay.summonTicketGained).toBe(0);
    expect(secondDailySameDay.nextHero.summonTickets).toBe(4);
  });

  it('khởi tạo lười getGachaPoolByRarity đủ 300 món theo 5 bậc và an toàn khi inventory/equipped bị thiếu', () => {
    const rarities: GachaRarity[] = [
      'basic',
      'intermediate',
      'advanced',
      'epic',
      'legendary',
    ];
    const total = rarities.reduce(
      (sum, r) => sum + getGachaPoolByRarity(r).length,
      0
    );
    expect(total).toBe(300);

    const malformedHero = {
      ...createHeroFixture(),
      inventory: undefined,
      equipped: undefined,
    } as unknown as HeroSaveState;

    const summary = getFusionMaterialSummary(malformedHero, 'basic');
    expect(summary.surplusInventoryCount).toBe(0);
    expect(summary.totalAvailable).toBe(0);
    expect(summary.canFuse).toBe(false);
  });
});
