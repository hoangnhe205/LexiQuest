import { describe, expect, it } from 'vitest';
import { COMPANION_CATALOG, GEAR_CATALOG, INITIAL_HERO_STATE } from '../../data/gameData';
import { applyBattleRewardsToHero } from '../../hooks/useBattleRewards';
import type { EncounterNode, HeroSaveState } from '../../types/game';
import {
  DUPLICATE_SHARDS_REWARD,
  executeGachaPull,
  getEquippedCompanionPerks,
  getLegendaryRate,
  HARD_PITY_MAX,
  MAX_GACHA_HISTORY,
  SINGLE_PULL_GOLD_COST,
  SOFT_PITY_START,
  TEN_PULL_GOLD_COST,
} from '../gachaSystem';

function createHeroFixture(overrides: Partial<HeroSaveState> = {}): HeroSaveState {
  return {
    ...INITIAL_HERO_STATE,
    gold: 2000,
    runeShards: 10,
    hintScrolls: 3,
    summonTickets: 15,
    gachaPityCount: 0,
    gachaTotalPulls: 0,
    ownedCompanions: [],
    equippedCompanion: null,
    gachaHistory: [],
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

describe('gachaSystem — Pity & Drop Rates', () => {
  it('trả về tỉ lệ 0.025 (2.5%) khi chưa chạm mốc Soft Pity (< 39)', () => {
    expect(SOFT_PITY_START).toBe(40);
    expect(HARD_PITY_MAX).toBe(50);
    expect(getLegendaryRate(0)).toBe(0.025);
    expect(getLegendaryRate(15)).toBe(0.025);
    expect(getLegendaryRate(38)).toBe(0.025);
    expect(getLegendaryRate(-5)).toBe(0.025);
  });

  it('tăng đều +0.075 mỗi lượt trong vùng Soft Pity (pityCount 39..48)', () => {
    expect(getLegendaryRate(39)).toBeCloseTo(0.1, 4);
    expect(getLegendaryRate(40)).toBeCloseTo(0.175, 4);
    expect(getLegendaryRate(44)).toBeCloseTo(0.475, 4);
    expect(getLegendaryRate(48)).toBeCloseTo(0.775, 4);
  });

  it('trả về 1 (100%) khi chạm Hard Pity (pityCount >= 49)', () => {
    expect(getLegendaryRate(49)).toBe(1);
    expect(getLegendaryRate(50)).toBe(1);
    expect(getLegendaryRate(100)).toBe(1);
  });
});

describe('gachaSystem — executeGachaPull', () => {
  it('chạm Hard Pity (49 -> lượt 50) chắc chắn nổ legendary và reset pity về 0', () => {
    const hero = createHeroFixture({ gachaPityCount: 49, summonTickets: 5 });
    // rng trả 0.99 cho roll rarity nhưng Hard Pity = 100%, rng thứ 2 = 0 chọn item đầu tiên trong pool legendary
    const rng = makeSequenceRng([0.99, 0]);

    const outcome = executeGachaPull(hero, 1, 'ticket', rng);

    expect(outcome.ok).toBe(true);
    expect(outcome.results).toHaveLength(1);
    expect(outcome.results[0].rarity).toBe('legendary');
    expect(outcome.highestRarity).toBe('legendary');
    expect(outcome.nextState.gachaPityCount).toBe(0);
    expect(outcome.nextState.gachaTotalPulls).toBe(1);
    expect(outcome.nextState.summonTickets).toBe(4);
    expect(outcome.results[0].isDuplicate).toBe(false);
    expect(outcome.nextState.inventory).toHaveLength(1);
    expect(outcome.nextState.inventory[0].rarity).toBe('legendary');
  });

  it('quay x10 với rng luôn ở mức common vẫn đảm bảo lượt thứ 10 ra tối thiểu rare', () => {
    const hero = createHeroFixture({ gachaPityCount: 0, summonTickets: 10 });
    // Mọi roll đều = 0.95 (rơi vào common), riêng lượt 10 bị ép lên tối thiểu rare
    const outcome = executeGachaPull(hero, 10, 'ticket', () => 0.95);

    expect(outcome.ok).toBe(true);
    expect(outcome.results).toHaveLength(10);
    expect(outcome.results.slice(0, 9).every((r) => r.rarity === 'common')).toBe(true);
    expect(outcome.results[9].rarity).toBe('rare');
    expect(outcome.highestRarity).toBe('rare');
    expect(outcome.nextState.gachaPityCount).toBe(10);
    expect(outcome.nextState.gachaTotalPulls).toBe(10);
    expect(outcome.nextState.summonTickets).toBe(0);
  });

  it('chặn quay an toàn và giữ nguyên state khi thiếu Cuộn Triệu Hồi', () => {
    const hero = createHeroFixture({ summonTickets: 2, gold: 5000 });
    const outcome = executeGachaPull(hero, 10, 'ticket', () => 0.5);

    expect(outcome.ok).toBe(false);
    expect(outcome.error).toBeTruthy();
    expect(outcome.results).toHaveLength(0);
    expect(outcome.nextState).toBe(hero);
    expect(outcome.nextState.summonTickets).toBe(2);
    expect(outcome.nextState.gold).toBe(5000);
  });

  it('chặn quay an toàn và giữ nguyên state khi thiếu Vàng cho x1 (120V) hoặc x10 (1080V)', () => {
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
      rarity: 'common' as const,
      rewardType: 'shards' as const,
      nameVi: '+3 Mảnh Cổ Ngữ',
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

  it('tự động tách đồ trùng thành đúng số Mảnh Cổ Ngữ (+4 rare / +10 epic / +25 legendary) mà không nhân đôi kho', () => {
    const rareGear = GEAR_CATALOG.find((g) => g.rarity === 'rare')!;
    const epicGear = GEAR_CATALOG.find((g) => g.rarity === 'epic')!;
    const legendaryGear = GEAR_CATALOG.find((g) => g.rarity === 'legendary')!;
    const legendaryCompanion = COMPANION_CATALOG.find((c) => c.rarity === 'legendary')!;

    const baseHero = createHeroFixture({
      runeShards: 10,
      inventory: [rareGear, epicGear, legendaryGear],
      ownedCompanions: [legendaryCompanion.id],
    });

    // Rare duplicate: r = 0.2 (0.125 <= r < 0.375 -> rare), pick = 0 -> rareGear
    const rareRes = executeGachaPull(
      baseHero,
      1,
      'ticket',
      makeSequenceRng([0.2, 0])
    );
    expect(rareRes.results[0].rarity).toBe('rare');
    expect(rareRes.results[0].isDuplicate).toBe(true);
    expect(rareRes.results[0].duplicateShards).toBe(DUPLICATE_SHARDS_REWARD.rare);
    expect(rareRes.nextState.runeShards).toBe(10 + 4);
    expect(rareRes.nextState.inventory).toHaveLength(3);

    // Epic duplicate: r = 0.05 (0.025 <= r < 0.125 -> epic), pick = 0 -> epicGear
    const epicRes = executeGachaPull(
      baseHero,
      1,
      'ticket',
      makeSequenceRng([0.05, 0])
    );
    expect(epicRes.results[0].rarity).toBe('epic');
    expect(epicRes.results[0].isDuplicate).toBe(true);
    expect(epicRes.results[0].duplicateShards).toBe(DUPLICATE_SHARDS_REWARD.epic);
    expect(epicRes.nextState.runeShards).toBe(10 + 10);
    expect(epicRes.nextState.inventory).toHaveLength(3);

    // Legendary gear duplicate: r = 0.01 (< 0.025 -> legendary), pick = 0 -> legendaryGear
    const legGearRes = executeGachaPull(
      baseHero,
      1,
      'ticket',
      makeSequenceRng([0.01, 0])
    );
    expect(legGearRes.results[0].rarity).toBe('legendary');
    expect(legGearRes.results[0].isDuplicate).toBe(true);
    expect(legGearRes.results[0].duplicateShards).toBe(
      DUPLICATE_SHARDS_REWARD.legendary
    );
    expect(legGearRes.nextState.runeShards).toBe(10 + 25);
    expect(legGearRes.nextState.inventory).toHaveLength(3);

    // Legendary companion duplicate: pool có 4 gear + 2 companions => index 4 là ink_drake (4/6 = 0.68)
    const legCompRes = executeGachaPull(
      baseHero,
      1,
      'ticket',
      makeSequenceRng([0.01, 0.7])
    );
    expect(legCompRes.results[0].rewardType).toBe('companion');
    expect(legCompRes.results[0].itemId).toBe(legendaryCompanion.id);
    expect(legCompRes.results[0].isDuplicate).toBe(true);
    expect(legCompRes.results[0].duplicateShards).toBe(25);
    expect(legCompRes.nextState.runeShards).toBe(10 + 25);
    expect(legCompRes.nextState.ownedCompanions).toEqual([legendaryCompanion.id]);
  });

  it('xử lý chính xác các phần thưởng common (Ngọc bậc 1, +2 Cuộn Gợi Ý, +3 Mảnh Cổ Ngữ)', () => {
    const hero = createHeroFixture({ gems: [], hintScrolls: 3, runeShards: 10 });

    // Common pool có 3 phần tử: [gem tier 1, scrolls +2, shards +3]
    const gemPull = executeGachaPull(
      hero,
      1,
      'ticket',
      makeSequenceRng([0.8, 0.1, 0.0])
    );
    expect(gemPull.results[0].rewardType).toBe('gem');
    expect(gemPull.results[0].gem?.tier).toBe(1);
    expect(gemPull.nextState.gems).toHaveLength(1);

    const scrollPull = executeGachaPull(
      hero,
      1,
      'ticket',
      makeSequenceRng([0.8, 0.5])
    );
    expect(scrollPull.results[0].rewardType).toBe('scrolls');
    expect(scrollPull.nextState.hintScrolls).toBe(5);

    const shardPull = executeGachaPull(
      hero,
      1,
      'ticket',
      makeSequenceRng([0.8, 0.9])
    );
    expect(shardPull.results[0].rewardType).toBe('shards');
    expect(shardPull.nextState.runeShards).toBe(13);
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
});
