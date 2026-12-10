import { describe, expect, it } from 'vitest';
import type { EquipmentAffix, GemItem } from '../../types/forge';
import type { GearItem, HeroSaveState, LexiconEntry } from '../../types/game';
import {
  canUnlockSkill,
  computeEquipStatDelta,
  computeHeroStats,
  getGearStats,
} from '../stats';

function createBaseHero(overrides: Partial<HeroSaveState> = {}): HeroSaveState {
  return {
    level: 1,
    xp: 0,
    xpToNext: 100,
    baseMaxHp: 120,
    baseAtk: 24,
    baseDef: 5,
    gold: 500,
    runeShards: 10,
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
    unlockedSkills: {},
    gems: [],
    ...overrides,
  };
}

function makeGear(partial: Partial<GearItem> & Pick<GearItem, 'id' | 'slot'>): GearItem {
  return {
    nameVi: partial.id,
    rarity: 'common',
    upgradeLevel: 0,
    baseAtk: 0,
    baseHp: 0,
    baseDef: 0,
    perkLabelVi: '',
    perk: {},
    ...partial,
  };
}

function makeGoldLexicon(count: number): Record<string, LexiconEntry> {
  const lexicon: Record<string, LexiconEntry> = {};
  for (let i = 0; i < count; i += 1) {
    const word = `word_${i}`;
    lexicon[word] = {
      word,
      phonetic: '',
      meaningVi: `nghia_${i}`,
      exampleEn: `Example ${i}.`,
      chapterId: 'meadow',
      monsterSourceVi: 'Slime',
      correctCount: 5,
      wrongCount: 0,
      lastSeenAt: 1000,
    };
  }
  return lexicon;
}

describe('computeHeroStats', () => {
  it('tính đúng chỉ số cơ bản theo cấp độ và trang bị có cường hóa', () => {
    const sword = makeGear({
      id: 'weapon_wooden_quill',
      slot: 'weapon',
      setId: 'scholar',
      upgradeLevel: 2, // mult = 1.44
      baseAtk: 10, // round(14.4) = 14
      baseHp: 20, // round(28.8) = 29
      baseDef: 5, // round(7.2) = 7
      perk: { writingCritBonus: 0.12 }, // + 2 * 0.04 = 0.20
    });

    expect(getGearStats(sword)).toEqual({ atk: 14, hp: 29, def: 7 });

    const hero = createBaseHero({
      level: 3, // +2*14 HP (+28), +2*4 ATK (+8), +2*2 DEF (+4)
      inventory: [sword],
      equipped: { weapon: sword.id, helm: null, armor: null, relic: null },
    });

    const stats = computeHeroStats(hero);
    expect(stats.maxHp).toBe(120 + 28 + 29);
    expect(stats.atk).toBe(24 + 8 + 14);
    expect(stats.def).toBe(5 + 4 + 7);
    expect(stats.perks.writingCritBonus).toBeCloseTo(0.2, 5);
  });

  it('kích hoạt chính xác Set Bonus 2 món và 4 món', () => {
    const items: GearItem[] = [
      makeGear({ id: 'weapon_wooden_quill', slot: 'weapon', setId: 'scholar', baseAtk: 8 }),
      makeGear({ id: 'helm_traveler_hood', slot: 'helm', setId: 'scholar', baseHp: 14 }),
      makeGear({ id: 'armor_linen_tunic', slot: 'armor', setId: 'scholar', baseDef: 5 }),
      makeGear({ id: 'relic_brass_compass', slot: 'relic', setId: 'scholar', baseAtk: 3 }),
    ];

    // 2 món Bộ Học Giả: +18 HP, +15% Vàng, +20% Vàng thanh tẩy
    const hero2 = createBaseHero({
      inventory: items,
      equipped: {
        weapon: items[0].id,
        helm: items[1].id,
        armor: null,
        relic: null,
      },
    });
    const stats2 = computeHeroStats(hero2);
    expect(stats2.activeSets[0].equippedCount).toBe(2);
    expect(stats2.activeSets[0].unlockedTiers).toHaveLength(1);
    expect(stats2.maxHp).toBe(120 + 14 + 18);
    expect(stats2.perks.extraGoldPercent).toBeCloseTo(0.15, 5);
    expect(stats2.perks.purifyGoldBonus).toBeCloseTo(0.2, 5);

    // 4 món Bộ Học Giả: thêm +6 ATK, +15% XP, +10 comboHeal
    const hero4 = createBaseHero({
      inventory: items,
      equipped: {
        weapon: items[0].id,
        helm: items[1].id,
        armor: items[2].id,
        relic: items[3].id,
      },
    });
    const stats4 = computeHeroStats(hero4);
    expect(stats4.activeSets[0].equippedCount).toBe(4);
    expect(stats4.activeSets[0].unlockedTiers).toHaveLength(2);
    expect(stats4.atk).toBe(24 + 8 + 3 + 6);
    expect(stats4.perks.extraXpPercent).toBeCloseTo(0.15, 5);
    expect(stats4.perks.comboHeal).toBe(10);
  });

  it('cộng đúng Skill Tree, Pet Passives và Tower Augments', () => {
    const hero = createBaseHero({
      level: 5,
      companionId: 'echo_cat',
      lexicon: makeGoldLexicon(20), // Stage 3 echo_cat: slowAudioFree, +16% listening, +2s parry, +1s dodge
      unlockedSkills: {
        rb_1_swift_ear: 2, // +24% listening, +2s parry
        rb_2_phantom_step: 1, // +1.5s dodge, +12 HP, +2 DEF
        ww_1_sharp_ink: 2, // +8 ATK, +20% writingCritBonus
      },
    });

    // Tower Augments: aug_iron_bastion (+45 HP, +0.2 shield) + aug_glass_cannon (+35% ATK, -0.2 shield)
    const stats = computeHeroStats(hero, ['aug_iron_bastion', 'aug_glass_cannon']);

    // Level 5 base: HP = 120 + 4*14 = 176; ATK = 24 + 4*4 = 40; DEF = 5 + 4*2 = 13
    // Skills: +12 HP, +8 ATK, +2 DEF; Augments: +45 HP, *1.35 ATK
    expect(stats.maxHp).toBe(176 + 12 + 45);
    expect(stats.atk).toBe(Math.round((40 + 8) * 1.35));
    expect(stats.def).toBe(13 + 2);
    expect(stats.perks.slowAudioFree).toBe(true);
    expect(stats.perks.listeningDmgBonus).toBeCloseTo(0.24 + 0.16, 5);
    expect(stats.perks.parryTimeBonusSec).toBe(4); // 2 + 2
    expect(stats.perks.dodgeTimeBonusSec).toBe(2.5); // 1.5 + 1
    expect(stats.perks.writingCritBonus).toBeCloseTo(0.2, 5);
    expect(stats.perks.mistakeShieldPercent).toBeCloseTo(0, 5);

    // Kiểm tra điều kiện mở skill tầng 3 khi đã có tầng 2
    expect(canUnlockSkill(hero, 'rb_3_sonic_blade')).toBe(false); // đã tiêu 5/5 điểm
    expect(canUnlockSkill({ ...hero, level: 6 }, 'rb_3_sonic_blade')).toBe(true);
  });

  it('cộng đầy đủ chỉ số từ computeForgeBonuses (Dòng Phụ + Ngọc Khảm) vào HeroStats', () => {
    const affixes: EquipmentAffix[] = [
      { id: 'a1', stat: 'atk', value: 12, tier: 'epic', locked: false },
      { id: 'a2', stat: 'maxHp', value: 55, tier: 'rare', locked: false },
      { id: 'a3', stat: 'def', value: 8, tier: 'rare', locked: false },
      { id: 'a4', stat: 'parryTime', value: 1.2, tier: 'epic', locked: false },
      { id: 'a5', stat: 'goldBonus', value: 10, tier: 'rare', locked: false },
      { id: 'a6', stat: 'xpBonus', value: 15, tier: 'epic', locked: false },
      { id: 'a7', stat: 'critRate', value: 7, tier: 'epic', locked: false },
      { id: 'a8', stat: 'critDmg', value: 20, tier: 'legendary', locked: false },
    ];
    const sockets: (GemItem | null)[] = [
      { id: 'g1', type: 'ruby', tier: 2 }, // +14 ATK
      { id: 'g2', type: 'sapphire', tier: 2 }, // +0.8s parryTime
      { id: 'g3', type: 'topaz', tier: 2 }, // +6% critRate
    ];

    const forgedWeapon = makeGear({
      id: 'weapon_forged',
      slot: 'weapon',
      rarity: 'epic',
      baseAtk: 10,
      affixes,
      maxSockets: 3,
      sockets,
    });

    const hero = createBaseHero({
      inventory: [forgedWeapon],
      equipped: { weapon: forgedWeapon.id, helm: null, armor: null, relic: null },
    });

    const stats = computeHeroStats(hero);
    // ATK: 24 base + 10 weapon + 12 affix + 14 ruby = 60
    expect(stats.atk).toBe(60);
    // HP: 120 base + 55 affix = 175
    expect(stats.maxHp).toBe(175);
    // DEF: 5 base + 8 affix = 13
    expect(stats.def).toBe(13);
    // Parry: 1.2 + 0.8 = 2.0s; Dodge bonus from forge = parryTime * 0.5 = 1.0s
    expect(stats.perks.parryTimeBonusSec).toBe(2);
    expect(stats.perks.dodgeTimeBonusSec).toBe(1);
    // Gold/XP bonus
    expect(stats.perks.extraGoldPercent).toBeCloseTo(0.1, 5);
    expect(stats.perks.extraXpPercent).toBeCloseTo(0.15, 5);
    // Crit Rate (tách riêng, không cộng nhầm vào writingCritBonus) & Crit Damage
    expect(stats.perks.critRateBonus).toBeCloseTo(0.13, 5); // 7% + 6%
    expect(stats.perks.writingCritBonus).toBe(0);
    expect(stats.perks.critDamageBonus).toBeCloseTo(0.2, 5);
  });

  it('computeEquipStatDelta tính đúng chênh lệch ATK/HP/DEF kể cả Dòng Phụ và Ngọc', () => {
    const currentWeapon = makeGear({
      id: 'w1',
      slot: 'weapon',
      baseAtk: 10,
      affixes: [{ id: 'a1', stat: 'atk', value: 5, tier: 'common', locked: false }],
      sockets: [{ id: 'g1', type: 'ruby', tier: 1 }], // +6 ATK -> tổng 21 ATK
    });
    const betterWeapon = makeGear({
      id: 'w2',
      slot: 'weapon',
      baseAtk: 16,
      baseHp: 20,
      affixes: [{ id: 'a2', stat: 'def', value: 4, tier: 'rare', locked: false }],
      sockets: [{ id: 'g2', type: 'ruby', tier: 3 }], // +26 ATK -> tổng 42 ATK, +20 HP, +4 DEF
    });

    const hero = createBaseHero({
      inventory: [currentWeapon, betterWeapon],
      equipped: { weapon: currentWeapon.id, helm: null, armor: null, relic: null },
    });

    const delta = computeEquipStatDelta(hero, betterWeapon);
    expect(delta).toEqual({ atk: 21, hp: 20, def: 4 });
  });
});
