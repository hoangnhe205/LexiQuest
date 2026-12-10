import { describe, expect, it } from 'vitest';
import type { GearItem, HeroSaveState } from '../../types/game';
import {
  applySkillBreakProgress,
  computeActiveSetBonuses,
  computeScholarStreakDamageBonus,
  computeScholarStreakShield,
  getEnemyWeakness,
  getHeroClassSpec,
  getVoiceChantCooldown,
  HERO_CLASSES,
  normalizeHeroClassId,
} from '../tacticalBuild';

function createHero(overrides: Partial<HeroSaveState> = {}): HeroSaveState {
  return {
    heroClass: 'duelist',
    level: 5,
    xp: 0,
    xpToNext: 100,
    baseMaxHp: 120,
    baseAtk: 24,
    baseDef: 5,
    gold: 100,
    runeShards: 5,
    hintScrolls: 3,
    tutorialCompleted: true,
    equipped: {
      weapon: null,
      helm: null,
      armor: null,
      relic: null,
    },
    inventory: [],
    clearedNodeIds: [],
    lexicon: {},
    cursedQueue: [],
    telemetry: {
      listening: { correct: 0, total: 0 },
      reading: { correct: 0, total: 0 },
      writing: { correct: 0, total: 0, totalScore: 0 },
      parrySuccess: 0,
      parryTotal: 0,
      dodgeSuccess: 0,
      dodgeTotal: 0,
      heavyHits: 0,
      bestStreak: 0,
      currentStreak: 0,
      purifiedCount: 0,
      battlesWon: 0,
      writingHistory: [],
    },
    soundEnabled: false,
    gems: [],
    ...overrides,
  };
}

function makeGear(
  partial: Partial<GearItem> & Pick<GearItem, 'id' | 'slot'>
): GearItem {
  return {
    nameVi: partial.id,
    rarity: 'advanced',
    upgradeLevel: 0,
    baseAtk: 10,
    baseHp: 20,
    baseDef: 5,
    perkLabelVi: '',
    perk: {},
    ...partial,
  };
}

describe('tacticalBuild: Chức Nghiệp (HERO_CLASSES)', () => {
  it('định nghĩa đầy đủ 3 Chức Nghiệp với tên tiếng Việt, mô tả và icon', () => {
    expect(Object.keys(HERO_CLASSES).sort()).toEqual([
      'arcanist',
      'duelist',
      'scholar',
    ]);
    expect(HERO_CLASSES.duelist.nameVi).toBe('Kiếm Sĩ Phản Xạ');
    expect(HERO_CLASSES.arcanist.nameVi).toBe('Pháp Sư Cổ Ngữ');
    expect(HERO_CLASSES.scholar.nameVi).toBe('Học Giả Bền Bỉ');
    for (const cls of Object.values(HERO_CLASSES)) {
      expect(cls.icon.length).toBeGreaterThan(0);
      expect(cls.shortDescVi.length).toBeGreaterThan(10);
    }
  });

  it('duelist cộng đúng +2s Parry/Dodge và +35% sát thương phản công Parry', () => {
    const duelist = getHeroClassSpec('duelist');
    expect(duelist.passives.extraParryDodgeSec).toBe(2);
    expect(duelist.passives.parryCounterBonus).toBeCloseTo(0.35, 5);
    expect(getVoiceChantCooldown('duelist', 2)).toBe(2);
  });

  it('arcanist giảm 1 lượt hồi chiêu Voice Chant (tối thiểu 1) và +25% sát thương Trọng Kích Viết & Voice Chant', () => {
    const arcanist = getHeroClassSpec('arcanist');
    expect(arcanist.passives.voiceChantCooldownReduction).toBe(1);
    expect(arcanist.passives.heavyWritingAndVoiceBonus).toBeCloseTo(0.25, 5);
    expect(getVoiceChantCooldown('arcanist', 2)).toBe(1);
    expect(getVoiceChantCooldown('arcanist', 1)).toBe(1);
    expect(getVoiceChantCooldown('arcanist', 3)).toBe(2);
  });

  it('scholar cộng dồn +8% sát thương theo currentStreak và chạm trần +40%', () => {
    expect(computeScholarStreakDamageBonus('scholar', 0)).toBe(0);
    expect(computeScholarStreakDamageBonus('scholar', 1)).toBeCloseTo(0.08, 5);
    expect(computeScholarStreakDamageBonus('scholar', 3)).toBeCloseTo(0.24, 5);
    expect(computeScholarStreakDamageBonus('scholar', 5)).toBeCloseTo(0.4, 5);
    expect(computeScholarStreakDamageBonus('scholar', 9)).toBeCloseTo(0.4, 5);
    expect(computeScholarStreakDamageBonus('duelist', 5)).toBe(0);
  });

  it('scholar nhận lá chắn 10% Max HP đúng khi chạm chuỗi 3 câu đúng', () => {
    expect(computeScholarStreakShield('scholar', 2, 200)).toBe(0);
    expect(computeScholarStreakShield('scholar', 3, 200)).toBe(20);
    expect(computeScholarStreakShield('scholar', 4, 200)).toBe(0);
    expect(computeScholarStreakShield('arcanist', 3, 200)).toBe(0);
  });

  it('normalizeHeroClassId tương thích ngược với ID cũ và mặc định duelist', () => {
    expect(normalizeHeroClassId(undefined)).toBe('duelist');
    expect(normalizeHeroClassId(null)).toBe('duelist');
    expect(normalizeHeroClassId('reflex_blade')).toBe('duelist');
    expect(normalizeHeroClassId('wordweaver')).toBe('arcanist');
    expect(normalizeHeroClassId('lore_scholar')).toBe('scholar');
    expect(normalizeHeroClassId('unknown_class')).toBe('duelist');
  });
});

describe('tacticalBuild: Set Bonus 2/4 món (computeActiveSetBonuses)', () => {
  it('không kích hoạt mốc Set Bonus nào khi chỉ mặc 1 món cùng bộ', () => {
    const item = makeGear({ id: 'w1', slot: 'weapon', setId: 'clockwork' });
    const hero = createHero({
      inventory: [item],
      equipped: { weapon: item.id, helm: null, armor: null, relic: null },
    });

    const result = computeActiveSetBonuses(hero);
    expect(result.counts.clockwork).toBe(1);
    expect(result.activeTiers).toHaveLength(0);
    expect(result.totals).toEqual({
      hpPercent: 0,
      atkPercent: 0,
      extraParryDodgeSec: 0,
      critDamageBonus: 0,
      freeMistakeShieldPerBattle: 0,
      comboHealPercent: 0,
      bonusBreakPoints: 0,
    });
  });

  it('chuẩn hóa tương thích nhóm scholar/meadow và đồ gacha 300 món cho mốc 2/4 và 4/4', () => {
    const items: GearItem[] = [
      makeGear({ id: 'w_meadow', slot: 'weapon', setId: 'meadow' }),
      makeGear({ id: 'h_scholar', slot: 'helm', setId: 'scholar' }),
      makeGear({
        id: 'gacha_basic_armor_01',
        nameVi: 'Áo Vải Thảo Nguyên',
        slot: 'armor',
      }),
      makeGear({
        id: 'gacha_epic_relic_03',
        nameVi: 'Ấn Ký Hoàng Kim Học Viện',
        slot: 'relic',
      }),
    ];

    const hero2 = createHero({
      inventory: items,
      equipped: { weapon: items[0].id, helm: items[1].id, armor: null, relic: null },
    });
    const res2 = computeActiveSetBonuses(hero2);
    expect(res2.counts.scholar).toBe(2);
    expect(res2.activeTiers.map((t) => t.piecesRequired)).toEqual([2]);
    expect(res2.totals.hpPercent).toBeCloseTo(0.1, 5);
    expect(res2.totals.comboHealPercent).toBeCloseTo(0.05, 5);
    expect(res2.totals.atkPercent).toBe(0);

    const hero4 = createHero({
      inventory: items,
      equipped: {
        weapon: items[0].id,
        helm: items[1].id,
        armor: items[2].id,
        relic: items[3].id,
      },
    });
    const res4 = computeActiveSetBonuses(hero4);
    expect(res4.counts.scholar).toBe(4);
    expect(res4.activeTiers.map((t) => t.piecesRequired)).toEqual([2, 4]);
    expect(res4.totals.atkPercent).toBeCloseTo(0.12, 5);
    expect(res4.totals.bonusBreakPoints).toBe(1);
  });

  it('kích hoạt mốc 2/4 và 4/4 của Bộ Đồng Hồ (clockwork) gồm miễn nhiễm 1 lần sai mỗi trận', () => {
    const items: GearItem[] = [
      makeGear({ id: 'c1', slot: 'weapon', setId: 'clockwork' }),
      makeGear({ id: 'c2', slot: 'helm', setId: 'clockwork' }),
      makeGear({ id: 'c3', slot: 'armor', setId: 'clockwork' }),
      makeGear({ id: 'c4', slot: 'relic', setId: 'clockwork' }),
    ];

    const hero2 = createHero({
      inventory: items,
      equipped: { weapon: 'c1', helm: 'c2', armor: null, relic: null },
    });
    const res2 = computeActiveSetBonuses(hero2);
    expect(res2.totals.extraParryDodgeSec).toBe(1.5);
    expect(res2.totals.atkPercent).toBeCloseTo(0.08, 5);
    expect(res2.totals.freeMistakeShieldPerBattle).toBe(0);

    const hero4 = createHero({
      inventory: items,
      equipped: { weapon: 'c1', helm: 'c2', armor: 'c3', relic: 'c4' },
    });
    const res4 = computeActiveSetBonuses(hero4);
    expect(res4.activeTiers).toHaveLength(2);
    expect(res4.totals.freeMistakeShieldPerBattle).toBe(1);
    expect(res4.totals.hpPercent).toBeCloseTo(0.1, 5);
  });

  it('kích hoạt đúng mốc 4/4 cho obsidian và mythic, đồng thời cộng gộp khi mặc phối 2+2', () => {
    const obsidianItems: GearItem[] = [
      makeGear({ id: 'o1', slot: 'weapon', setId: 'obsidian' }),
      makeGear({ id: 'o2', slot: 'helm', setId: 'obsidian' }),
      makeGear({ id: 'o3', slot: 'armor', setId: 'obsidian' }),
      makeGear({ id: 'o4', slot: 'relic', setId: 'obsidian' }),
    ];
    const obsidianRes = computeActiveSetBonuses(
      createHero({
        inventory: obsidianItems,
        equipped: { weapon: 'o1', helm: 'o2', armor: 'o3', relic: 'o4' },
      })
    );
    expect(obsidianRes.totals.critDamageBonus).toBeCloseTo(0.35, 5);
    expect(obsidianRes.totals.bonusBreakPoints).toBe(1);

    const mythicItems: GearItem[] = [
      makeGear({ id: 'm1', slot: 'weapon', setId: 'mythic' }),
      makeGear({ id: 'm2', slot: 'helm', setId: 'mythic' }),
      makeGear({ id: 'm3', slot: 'armor', setId: 'mythic' }),
      makeGear({ id: 'm4', slot: 'relic', setId: 'mythic' }),
    ];
    const mythicRes = computeActiveSetBonuses(
      createHero({
        inventory: mythicItems,
        equipped: { weapon: 'm1', helm: 'm2', armor: 'm3', relic: 'm4' },
      })
    );
    expect(mythicRes.totals.hpPercent).toBeCloseTo(0.15, 5);
    expect(mythicRes.totals.atkPercent).toBeCloseTo(0.15, 5);
    expect(mythicRes.totals.critDamageBonus).toBeCloseTo(0.3, 5);
    expect(mythicRes.totals.comboHealPercent).toBeCloseTo(0.08, 5);
    expect(mythicRes.totals.bonusBreakPoints).toBe(1);

    // Phối 2 obsidian + 2 mythic
    const hybridRes = computeActiveSetBonuses(
      createHero({
        inventory: [...obsidianItems.slice(0, 2), ...mythicItems.slice(2, 4)],
        equipped: { weapon: 'o1', helm: 'o2', armor: 'm3', relic: 'm4' },
      })
    );
    expect(hybridRes.activeTiers).toHaveLength(2);
    expect(hybridRes.totals.atkPercent).toBeCloseTo(0.27, 5);
    expect(hybridRes.totals.critDamageBonus).toBeCloseTo(0.2, 5);
    expect(hybridRes.totals.extraParryDodgeSec).toBe(1.5);
  });
});

describe('tacticalBuild: Điểm Yếu Kỹ Năng (Skill Break)', () => {
  it('getEnemyWeakness nhất quán theo encounter.id và gán đúng số khiên theo kind', () => {
    const normalA = getEnemyWeakness({ id: 'meadow-stage-1', kind: 'normal' });
    const normalB = getEnemyWeakness({ id: 'meadow-stage-1', kind: 'normal' });
    const elite = getEnemyWeakness({ id: 'clockwork-stage-18', kind: 'elite' });
    const boss = getEnemyWeakness({ id: 'citadel-stage-36', kind: 'boss' });

    expect(normalA).toEqual(normalB);
    expect(['listening', 'reading', 'writing', 'speaking']).toContain(normalA.skill);
    expect(normalA.maxShield).toBe(3);
    expect(elite.maxShield).toBe(4);
    expect(boss.maxShield).toBe(5);
  });

  it('applySkillBreakProgress trừ đúng 1 điểm (và bonusPoints) khi trúng điểm yếu', () => {
    const hit1 = applySkillBreakProgress(4, 4, 'listening', 'listening', 0);
    expect(hit1).toEqual({ nextShield: 3, triggeredBreak: false });

    const hitWithBonus = applySkillBreakProgress(4, 4, 'writing', 'writing', 1);
    expect(hitWithBonus).toEqual({ nextShield: 2, triggeredBreak: false });
  });

  it('applySkillBreakProgress kích hoạt triggeredBreak = true khi khiên về 0', () => {
    const breakExact = applySkillBreakProgress(1, 3, 'reading', 'reading', 0);
    expect(breakExact).toEqual({ nextShield: 0, triggeredBreak: true });

    const breakOverkill = applySkillBreakProgress(2, 5, 'speaking', 'speaking', 2);
    expect(breakOverkill).toEqual({ nextShield: 0, triggeredBreak: true });
  });

  it('applySkillBreakProgress không trừ khiên khi đánh sai hệ điểm yếu', () => {
    const wrongSkill = applySkillBreakProgress(3, 3, 'reading', 'listening', 1);
    expect(wrongSkill).toEqual({ nextShield: 3, triggeredBreak: false });
  });
});
