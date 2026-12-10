import type {
  BossRushAugmentDefinition,
  BossRushAugmentId,
  EncounterNode,
} from '../types/game';

export const BOSS_RUSH_BASE_IDS = [
  'meadow-stage-36',
  'clockwork-stage-36',
  'citadel-stage-36',
] as const;

export const BOSS_RUSH_HP_MULTIPLIER = 1.3; // +30% HP
export const BOSS_RUSH_ATK_MULTIPLIER = 1.2; // +20% ATK

export const BOSS_RUSH_FULL_REWARD = {
  gold: 300,
  runeShards: 12,
  summonTickets: 2,
} as const;

export const BOSS_RUSH_REPEAT_RATIO = 0.4;

export const BOSS_RUSH_AUGMENTS: BossRushAugmentDefinition[] = [
  {
    id: 'rune_spring',
    nameVi: 'Suối Nguồn Cổ Ngữ',
    tagVi: 'Hồi Phục Tức Thì',
    descriptionVi: 'Hồi ngay 45% Max HP trước khi bước vào trận Boss kế tiếp.',
    accentColor: '#34d399',
    effects: { instantHealPercent: 0.45 },
  },
  {
    id: 'grammar_blade',
    nameVi: 'Lưỡi Kiếm Ngữ Pháp',
    tagVi: 'Sát Thương',
    descriptionVi: '+25% sát thương Trọng Kích (Heavy Attack) & Hô Chú Ngữ (Voice Chant).',
    accentColor: '#f59e0b',
    effects: { heavyAndVoiceDmgBonus: 0.25 },
  },
  {
    id: 'chrono_lens',
    nameVi: 'Kính Thời Không',
    tagVi: 'Phản Xạ',
    descriptionVi: '+3 giây thời gian Parry và Né Đòn (Dodge) trước mọi đòn đánh của Boss.',
    accentColor: '#38bdf8',
    effects: { extraParryDodgeSec: 3 },
  },
  {
    id: 'obsidian_shield',
    nameVi: 'Khiên Hắc Diện',
    tagVi: 'Phòng Thủ',
    descriptionVi: 'Giảm 25% mọi sát thương nhận phải từ Boss Thức Tỉnh.',
    accentColor: '#a78bfa',
    effects: { damageReductionPercent: 0.25 },
  },
  {
    id: 'knowledge_leech',
    nameVi: 'Hấp Huyết Tri Thức',
    tagVi: 'Hút Máu',
    descriptionVi: 'Hồi 12 HP mỗi khi trả lời đúng (tấn công, Hô Chú Ngữ, Parry hoặc Né đòn).',
    accentColor: '#fb7185',
    effects: { healOnCorrectAnswer: 12 },
  },
  {
    id: 'crit_burst',
    nameVi: 'Bùng Nổ Chí Mạng',
    tagVi: 'Chí Mạng',
    descriptionVi: '+20% tỉ lệ Chí Mạng cho mọi đòn tấn công trong lượt Tử Chiến.',
    accentColor: '#f43f5e',
    effects: { critRateBonus: 0.2 },
  },
];

export interface AggregatedBossRushAugments {
  instantHealPercent: number;
  heavyAndVoiceDmgBonus: number;
  extraParryDodgeSec: number;
  damageReductionPercent: number;
  healOnCorrectAnswer: number;
  critRateBonus: number;
}

export interface BossRushRewardSummary {
  gold: number;
  runeShards: number;
  summonTickets: number;
  isFullClear: boolean;
  isFullDailyReward: boolean;
  bossesDefeated: number;
}

/**
 * Xây dựng 3 Boss Thức Tỉnh từ 3 Boss cuối chương (meadow/clockwork/citadel-stage-36)
 * với hậu tố "(Thức Tỉnh)", HP +30%, ATK +20%.
 */
export function buildBossRushEncounters(
  allEncounters: EncounterNode[]
): EncounterNode[] {
  return BOSS_RUSH_BASE_IDS.map((baseId, idx) => {
    const base = allEncounters.find((n) => n.id === baseId);
    if (!base) {
      throw new Error(`Không tìm thấy Boss gốc ${baseId} để khởi tạo Boss Rush.`);
    }

    const stageNumber = idx + 1;
    const baseName = base.nameVi.replace(/\s*\(Thức Tỉnh\)\s*$/i, '').trim();

    return {
      ...base,
      id: `boss_rush_${stageNumber}`,
      stageNumber,
      nameVi: `${baseName} (Thức Tỉnh)`,
      subtitleEn: `${base.subtitleEn} · Awakened Boss ${stageNumber}/3`,
      kind: 'boss',
      maxHp: Math.round(base.maxHp * BOSS_RUSH_HP_MULTIPLIER),
      atk: Math.round(base.atk * BOSS_RUSH_ATK_MULTIPLIER),
      rewardXp: Math.round(base.rewardXp * 1.15),
      rewardGold: 0,
      rewardShards: 0,
      lootPoolIds: [],
      isRepeatable: false,
      unlockRequirementId: undefined,
    };
  });
}

/**
 * Bốc ngẫu nhiên `count` Bùa Chú không trùng lặp (ưu tiên loại trừ các Bùa Chú đã sở hữu).
 */
export function rollBossRushAugmentChoices(
  ownedIds: BossRushAugmentId[] = [],
  count = 3,
  randomFn: () => number = Math.random
): BossRushAugmentDefinition[] {
  const unowned = BOSS_RUSH_AUGMENTS.filter((a) => !ownedIds.includes(a.id));
  const pool = unowned.length >= count ? [...unowned] : [...BOSS_RUSH_AUGMENTS];

  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(randomFn() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }

  return pool.slice(0, Math.min(count, pool.length));
}

/**
 * Cộng dồn toàn bộ hiệu ứng Bùa Chú đã chọn trong lượt Boss Rush hiện tại.
 */
export function aggregateBossRushAugments(
  augmentIds: BossRushAugmentId[] = []
): AggregatedBossRushAugments {
  const agg: AggregatedBossRushAugments = {
    instantHealPercent: 0,
    heavyAndVoiceDmgBonus: 0,
    extraParryDodgeSec: 0,
    damageReductionPercent: 0,
    healOnCorrectAnswer: 0,
    critRateBonus: 0,
  };

  for (const id of augmentIds) {
    const aug = BOSS_RUSH_AUGMENTS.find((a) => a.id === id);
    if (!aug) continue;
    const e = aug.effects;
    if (e.instantHealPercent) agg.instantHealPercent += e.instantHealPercent;
    if (e.heavyAndVoiceDmgBonus) {
      agg.heavyAndVoiceDmgBonus += e.heavyAndVoiceDmgBonus;
    }
    if (e.extraParryDodgeSec) agg.extraParryDodgeSec += e.extraParryDodgeSec;
    if (e.damageReductionPercent) {
      agg.damageReductionPercent = Math.min(
        0.75,
        agg.damageReductionPercent + e.damageReductionPercent
      );
    }
    if (e.healOnCorrectAnswer) agg.healOnCorrectAnswer += e.healOnCorrectAnswer;
    if (e.critRateBonus) agg.critRateBonus += e.critRateBonus;
  }

  return agg;
}

/**
 * Tính HP mang sang trận Boss tiếp theo (KHÔNG tự hồi máu, chỉ hồi nếu chọn Suối Nguồn Cổ Ngữ).
 */
export function computeBossRushNextHp(
  remainingHp: number,
  maxHp: number,
  pickedAugmentId: BossRushAugmentId
): number {
  const aug = BOSS_RUSH_AUGMENTS.find((a) => a.id === pickedAugmentId);
  const healRatio = aug?.effects.instantHealPercent ?? 0;
  const instantHeal = healRatio > 0 ? Math.round(maxHp * healRatio) : 0;
  return Math.max(1, Math.min(maxHp, remainingHp + instantHeal));
}

/**
 * Tính phần thưởng Boss Rush khi hạ đủ 3 Boss (100% lần đầu trong ngày, 40% các lần sau)
 * hoặc thưởng an ủi nếu dừng bước giữa chừng.
 */
export function calculateBossRushRewards(params: {
  bossesDefeated: number;
  alreadyClaimedFullToday: boolean;
}): BossRushRewardSummary {
  const bossesDefeated = Math.max(0, Math.min(3, Math.floor(params.bossesDefeated)));

  if (bossesDefeated >= 3) {
    if (!params.alreadyClaimedFullToday) {
      return {
        gold: BOSS_RUSH_FULL_REWARD.gold,
        runeShards: BOSS_RUSH_FULL_REWARD.runeShards,
        summonTickets: BOSS_RUSH_FULL_REWARD.summonTickets,
        isFullClear: true,
        isFullDailyReward: true,
        bossesDefeated: 3,
      };
    }
    return {
      gold: Math.round(BOSS_RUSH_FULL_REWARD.gold * BOSS_RUSH_REPEAT_RATIO),
      runeShards: Math.round(
        BOSS_RUSH_FULL_REWARD.runeShards * BOSS_RUSH_REPEAT_RATIO
      ),
      summonTickets: Math.max(
        1,
        Math.round(BOSS_RUSH_FULL_REWARD.summonTickets * BOSS_RUSH_REPEAT_RATIO)
      ),
      isFullClear: true,
      isFullDailyReward: false,
      bossesDefeated: 3,
    };
  }

  // Thưởng an ủi theo số Boss đã hạ khi thua giữa chừng
  if (bossesDefeated === 2) {
    return {
      gold: 160,
      runeShards: 6,
      summonTickets: 0,
      isFullClear: false,
      isFullDailyReward: false,
      bossesDefeated: 2,
    };
  }
  if (bossesDefeated === 1) {
    return {
      gold: 80,
      runeShards: 3,
      summonTickets: 0,
      isFullClear: false,
      isFullDailyReward: false,
      bossesDefeated: 1,
    };
  }
  return {
    gold: 25,
    runeShards: 1,
    summonTickets: 0,
    isFullClear: false,
    isFullDailyReward: false,
    bossesDefeated: 0,
  };
}
