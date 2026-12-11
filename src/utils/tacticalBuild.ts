import type {
  BreakWeaknessSkill,
  EncounterNode,
  GearItem,
  HeroClassId,
  HeroSaveState,
  LegacyHeroClassId,
  TacticalHeroClassId,
} from '../types/game';
import { getEffectiveEquippedGear } from './guildVaultAndStories';

export type TacticalSetId = 'scholar' | 'clockwork' | 'obsidian' | 'mythic';

export interface TacticalHeroClassPassives {
  extraParryDodgeSec: number;
  parryCounterBonus: number;
  voiceChantCooldownReduction: number;
  heavyWritingAndVoiceBonus: number;
  streakDamagePerStack: number;
  streakDamageMaxBonus: number;
  streakShieldTrigger: number;
  streakShieldMaxHpPercent: number;
}

export interface TacticalHeroClassSpec {
  id: TacticalHeroClassId;
  legacyId: LegacyHeroClassId;
  nameVi: string;
  titleEn: string;
  shortDescVi: string;
  passiveBulletsVi: string[];
  icon: string;
  accentColor: string;
  passives: TacticalHeroClassPassives;
}

export const HERO_CLASS_ORDER: TacticalHeroClassId[] = [
  'duelist',
  'arcanist',
  'scholar',
];

export const HERO_CLASSES: Record<TacticalHeroClassId, TacticalHeroClassSpec> = {
  duelist: {
    id: 'duelist',
    legacyId: 'reflex_blade',
    nameVi: 'Kiếm Sĩ Phản Xạ',
    titleEn: 'Reflex Duelist',
    shortDescVi:
      '+2s thời gian Parry/Né Đòn và +35% sát thương phản công khi Parry thành công.',
    passiveBulletsVi: [
      '+2 giây cửa sổ phản xạ Parry & Né Đòn (Dodge)',
      '+35% sát thương phản công khi Parry thành công',
    ],
    icon: '⚔️',
    accentColor: '#38bdf8',
    passives: {
      extraParryDodgeSec: 2,
      parryCounterBonus: 0.35,
      voiceChantCooldownReduction: 0,
      heavyWritingAndVoiceBonus: 0,
      streakDamagePerStack: 0,
      streakDamageMaxBonus: 0,
      streakShieldTrigger: 0,
      streakShieldMaxHpPercent: 0,
    },
  },
  arcanist: {
    id: 'arcanist',
    legacyId: 'wordweaver',
    nameVi: 'Pháp Sư Cổ Ngữ',
    titleEn: 'Runic Arcanist',
    shortDescVi:
      'Giảm 1 lượt hồi chiêu Voice Chant (tối thiểu 1 lượt), +25% sát thương Trọng Kích Viết & Voice Chant.',
    passiveBulletsVi: [
      'Giảm 1 lượt hồi chiêu Hô Chú Ngữ (Voice Chant, tối thiểu 1 lượt)',
      '+25% sát thương Trọng Kích Viết câu & Hô Chú Ngữ (Voice Chant)',
    ],
    icon: '🔮',
    accentColor: '#c084fc',
    passives: {
      extraParryDodgeSec: 0,
      parryCounterBonus: 0,
      voiceChantCooldownReduction: 1,
      heavyWritingAndVoiceBonus: 0.25,
      streakDamagePerStack: 0,
      streakDamageMaxBonus: 0,
      streakShieldTrigger: 0,
      streakShieldMaxHpPercent: 0,
    },
  },
  scholar: {
    id: 'scholar',
    legacyId: 'lore_scholar',
    nameVi: 'Học Giả Bền Bỉ',
    titleEn: 'Resilient Scholar',
    shortDescVi:
      '+8% sát thương cộng dồn theo chuỗi đúng (tối đa +40%), nhận lá chắn 10% Max HP khi chạm chuỗi 3.',
    passiveBulletsVi: [
      '+8% sát thương mỗi chuỗi đúng liên tiếp (tối đa +40% ở chuỗi 5)',
      'Nhận lá chắn 10% Max HP ngay khi chạm chuỗi 3 câu đúng',
    ],
    icon: '📖',
    accentColor: '#10b981',
    passives: {
      extraParryDodgeSec: 0,
      parryCounterBonus: 0,
      voiceChantCooldownReduction: 0,
      heavyWritingAndVoiceBonus: 0,
      streakDamagePerStack: 0.08,
      streakDamageMaxBonus: 0.4,
      streakShieldTrigger: 3,
      streakShieldMaxHpPercent: 0.1,
    },
  },
};

export function normalizeHeroClassId(raw?: string | null): TacticalHeroClassId {
  switch (raw) {
    case 'duelist':
    case 'reflex_blade':
      return 'duelist';
    case 'arcanist':
    case 'wordweaver':
      return 'arcanist';
    case 'scholar':
    case 'lore_scholar':
      return 'scholar';
    default:
      return 'duelist';
  }
}

export function toLegacyHeroClassId(raw?: HeroClassId | string | null): LegacyHeroClassId {
  const normalized = normalizeHeroClassId(raw);
  return HERO_CLASSES[normalized].legacyId;
}

export function getHeroClassSpec(classId?: string | null): TacticalHeroClassSpec {
  return HERO_CLASSES[normalizeHeroClassId(classId)];
}

export function getVoiceChantCooldown(
  classId?: string | null,
  baseCooldown = 2
): number {
  const spec = getHeroClassSpec(classId);
  return Math.max(1, Math.floor(baseCooldown) - spec.passives.voiceChantCooldownReduction);
}

export function computeScholarStreakDamageBonus(
  classId: string | null | undefined,
  currentStreak: number
): number {
  const spec = getHeroClassSpec(classId);
  if (spec.passives.streakDamagePerStack <= 0 || currentStreak <= 0) {
    return 0;
  }
  const stacks = Math.max(0, Math.floor(currentStreak));
  const raw = stacks * spec.passives.streakDamagePerStack;
  return Number(Math.min(spec.passives.streakDamageMaxBonus, raw).toFixed(4));
}

export function computeScholarStreakShield(
  classId: string | null | undefined,
  currentStreak: number,
  maxHp: number
): number {
  const spec = getHeroClassSpec(classId);
  if (
    spec.passives.streakShieldTrigger <= 0 ||
    spec.passives.streakShieldMaxHpPercent <= 0
  ) {
    return 0;
  }
  if (Math.floor(currentStreak) !== spec.passives.streakShieldTrigger) {
    return 0;
  }
  return Math.max(1, Math.round(Math.max(1, maxHp) * spec.passives.streakShieldMaxHpPercent));
}

export interface SetBonusStats {
  hpPercent: number;
  atkPercent: number;
  extraParryDodgeSec: number;
  critDamageBonus: number;
  freeMistakeShieldPerBattle: number;
  comboHealPercent: number;
  bonusBreakPoints: number;
}

export interface TacticalSetTierDefinition {
  piecesRequired: 2 | 4;
  labelVi: string;
  stats: Partial<SetBonusStats>;
}

export interface TacticalSetDefinition {
  id: TacticalSetId;
  nameVi: string;
  accentColor: string;
  tiers: TacticalSetTierDefinition[];
}

export const TACTICAL_SET_DEFINITIONS: Record<TacticalSetId, TacticalSetDefinition> = {
  scholar: {
    id: 'scholar',
    nameVi: 'Bộ Học Giả Thảo Nguyên',
    accentColor: '#10b981',
    tiers: [
      {
        piecesRequired: 2,
        labelVi: '(2/4) +10% Max HP & hồi 5% Max HP mỗi chuỗi 2 câu đúng',
        stats: { hpPercent: 0.1, comboHealPercent: 0.05 },
      },
      {
        piecesRequired: 4,
        labelVi: '(4/4) +12% ATK & +1 điểm Phá Khiên khi đánh trúng Điểm Yếu',
        stats: { atkPercent: 0.12, bonusBreakPoints: 1 },
      },
    ],
  },
  clockwork: {
    id: 'clockwork',
    nameVi: 'Bộ Đồng Hồ Thời Không',
    accentColor: '#38bdf8',
    tiers: [
      {
        piecesRequired: 2,
        labelVi: '(2/4) +1.5s cửa sổ Parry/Né Đòn & +8% ATK',
        stats: { extraParryDodgeSec: 1.5, atkPercent: 0.08 },
      },
      {
        piecesRequired: 4,
        labelVi: '(4/4) Miễn nhiễm 1 lần trả lời sai mỗi trận & +10% Max HP',
        stats: { freeMistakeShieldPerBattle: 1, hpPercent: 0.1 },
      },
    ],
  },
  obsidian: {
    id: 'obsidian',
    nameVi: 'Bộ Long Ngữ Hắc Diện',
    accentColor: '#f43f5e',
    tiers: [
      {
        piecesRequired: 2,
        labelVi: '(2/4) +12% ATK & +20% sát thương Chí Mạng',
        stats: { atkPercent: 0.12, critDamageBonus: 0.2 },
      },
      {
        piecesRequired: 4,
        labelVi: '(4/4) +1 điểm Phá Khiên, +15% sát thương Chí Mạng & +10% Max HP',
        stats: { bonusBreakPoints: 1, critDamageBonus: 0.15, hpPercent: 0.1 },
      },
    ],
  },
  mythic: {
    id: 'mythic',
    nameVi: 'Bộ Thần Thoại Khởi Nguyên',
    accentColor: '#fbbf24',
    tiers: [
      {
        piecesRequired: 2,
        labelVi: '(2/4) +15% Max HP, +15% ATK & +1.5s Parry/Né Đòn',
        stats: { hpPercent: 0.15, atkPercent: 0.15, extraParryDodgeSec: 1.5 },
      },
      {
        piecesRequired: 4,
        labelVi:
          '(4/4) +30% sát thương Chí Mạng, hồi 8% Max HP mỗi chuỗi 2 đúng & +1 điểm Phá Khiên',
        stats: {
          critDamageBonus: 0.3,
          comboHealPercent: 0.08,
          bonusBreakPoints: 1,
        },
      },
    ],
  },
};

const CLASSIC_ITEM_SET_FALLBACK: Record<string, TacticalSetId> = {
  weapon_wooden_quill: 'scholar',
  helm_traveler_hood: 'scholar',
  armor_linen_tunic: 'scholar',
  relic_brass_compass: 'scholar',
  weapon_silver_fountain: 'clockwork',
  helm_echo_visor: 'clockwork',
  armor_context_cloak: 'clockwork',
  relic_memory_prism: 'clockwork',
  weapon_golden_quillblade: 'obsidian',
  helm_chronos_monocle: 'obsidian',
  armor_obsidian_aegis: 'obsidian',
  relic_dragon_lexicon: 'obsidian',
  weapon_origin_blade: 'mythic',
  helm_astral_crown: 'mythic',
  armor_starlight_mail: 'mythic',
  relic_infinite_codex: 'mythic',
};

export function normalizeSetId(rawSetId?: string | null): TacticalSetId | null {
  switch (rawSetId) {
    case 'scholar':
    case 'meadow':
      return 'scholar';
    case 'clockwork':
      return 'clockwork';
    case 'obsidian':
      return 'obsidian';
    case 'mythic':
      return 'mythic';
    default:
      return null;
  }
}

export function resolveItemSetId(item?: GearItem | null): TacticalSetId | null {
  if (!item) return null;

  const direct = normalizeSetId(item.setId);
  if (direct) return direct;

  const classic = CLASSIC_ITEM_SET_FALLBACK[item.id];
  if (classic) return classic;

  if (item.id.startsWith('gacha_leg_')) {
    return 'mythic';
  }

  // Chuẩn hóa tương thích cho các món trong bộ 300 món Gacha theo chủ đề tên
  if (item.id.startsWith('gacha_')) {
    const lowerName = item.nameVi.toLowerCase();
    if (
      lowerName.includes('đồng hồ') ||
      lowerName.includes('chronos') ||
      lowerName.includes('thời không')
    ) {
      return 'clockwork';
    }
    if (
      lowerName.includes('hắc diện') ||
      lowerName.includes('nhật thực') ||
      lowerName.includes('bóng đêm') ||
      lowerName.includes('long mực')
    ) {
      return 'obsidian';
    }
    if (
      lowerName.includes('thảo nguyên') ||
      lowerName.includes('học giả') ||
      lowerName.includes('học viện')
    ) {
      return 'scholar';
    }
  }

  return null;
}

export interface ActiveSetTierBonus {
  setId: TacticalSetId;
  setNameVi: string;
  accentColor: string;
  piecesRequired: 2 | 4;
  equippedCount: number;
  labelVi: string;
  stats: Partial<SetBonusStats>;
}

export interface ActiveSetBonusResult {
  counts: Record<TacticalSetId, number>;
  activeTiers: ActiveSetTierBonus[];
  totals: SetBonusStats;
}

export function computeActiveSetBonuses(hero: HeroSaveState): ActiveSetBonusResult {
  const counts: Record<TacticalSetId, number> = {
    scholar: 0,
    clockwork: 0,
    obsidian: 0,
    mythic: 0,
  };

  const slots: Array<keyof HeroSaveState['equipped']> = [
    'weapon',
    'helm',
    'armor',
    'relic',
  ];

  const effectiveGear = getEffectiveEquippedGear(hero);
  for (const slot of slots) {
    const item = effectiveGear[slot];
    if (!item) continue;
    const setId = resolveItemSetId(item);
    if (setId) {
      counts[setId] += 1;
    }
  }

  const totals: SetBonusStats = {
    hpPercent: 0,
    atkPercent: 0,
    extraParryDodgeSec: 0,
    critDamageBonus: 0,
    freeMistakeShieldPerBattle: 0,
    comboHealPercent: 0,
    bonusBreakPoints: 0,
  };

  const activeTiers: ActiveSetTierBonus[] = [];
  const setOrder: TacticalSetId[] = ['scholar', 'clockwork', 'obsidian', 'mythic'];

  for (const setId of setOrder) {
    const count = counts[setId];
    if (count < 2) continue;
    const def = TACTICAL_SET_DEFINITIONS[setId];

    for (const tier of def.tiers) {
      if (count >= tier.piecesRequired) {
        activeTiers.push({
          setId,
          setNameVi: def.nameVi,
          accentColor: def.accentColor,
          piecesRequired: tier.piecesRequired,
          equippedCount: count,
          labelVi: tier.labelVi,
          stats: tier.stats,
        });

        totals.hpPercent = Number(
          (totals.hpPercent + (tier.stats.hpPercent ?? 0)).toFixed(4)
        );
        totals.atkPercent = Number(
          (totals.atkPercent + (tier.stats.atkPercent ?? 0)).toFixed(4)
        );
        totals.extraParryDodgeSec = Number(
          (
            totals.extraParryDodgeSec + (tier.stats.extraParryDodgeSec ?? 0)
          ).toFixed(2)
        );
        totals.critDamageBonus = Number(
          (totals.critDamageBonus + (tier.stats.critDamageBonus ?? 0)).toFixed(4)
        );
        totals.freeMistakeShieldPerBattle +=
          tier.stats.freeMistakeShieldPerBattle ?? 0;
        totals.comboHealPercent = Number(
          (totals.comboHealPercent + (tier.stats.comboHealPercent ?? 0)).toFixed(4)
        );
        totals.bonusBreakPoints += tier.stats.bonusBreakPoints ?? 0;
      }
    }
  }

  return {
    counts,
    activeTiers,
    totals,
  };
}

export interface EnemyWeaknessInfo {
  skill: BreakWeaknessSkill;
  maxShield: number;
  labelVi: string;
  shortLabelVi: string;
  icon: string;
  accentColor: string;
}

const WEAKNESS_SKILLS: BreakWeaknessSkill[] = [
  'listening',
  'reading',
  'writing',
  'speaking',
];

export const WEAKNESS_SKILL_META: Record<
  BreakWeaknessSkill,
  { labelVi: string; shortLabelVi: string; icon: string; accentColor: string }
> = {
  listening: {
    labelVi: 'Nghe hiểu',
    shortLabelVi: 'Nghe',
    icon: '🎧',
    accentColor: '#38bdf8',
  },
  reading: {
    labelVi: 'Đọc hiểu',
    shortLabelVi: 'Đọc',
    icon: '📖',
    accentColor: '#10b981',
  },
  writing: {
    labelVi: 'Viết câu',
    shortLabelVi: 'Viết',
    icon: '✍️',
    accentColor: '#f59e0b',
  },
  speaking: {
    labelVi: 'Nói / Chú ngữ',
    shortLabelVi: 'Nói',
    icon: '🎙️',
    accentColor: '#c084fc',
  },
};

function hashEncounterId(id: string): number {
  let hash = 2166136261;
  for (let i = 0; i < id.length; i += 1) {
    hash ^= id.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

export function getEnemyWeakness(
  encounter: Pick<EncounterNode, 'id' | 'kind'>
): EnemyWeaknessInfo {
  const skillIndex = hashEncounterId(encounter.id) % WEAKNESS_SKILLS.length;
  const skill = WEAKNESS_SKILLS[skillIndex];
  const maxShield =
    encounter.kind === 'boss' ? 5 : encounter.kind === 'elite' ? 4 : 3;
  const meta = WEAKNESS_SKILL_META[skill];

  return {
    skill,
    maxShield,
    labelVi: meta.labelVi,
    shortLabelVi: meta.shortLabelVi,
    icon: meta.icon,
    accentColor: meta.accentColor,
  };
}

export interface SkillBreakProgressResult {
  nextShield: number;
  triggeredBreak: boolean;
}

export function applySkillBreakProgress(
  currentShield: number,
  maxShield: number,
  usedSkill: BreakWeaknessSkill,
  weaknessSkill: BreakWeaknessSkill,
  bonusPoints = 0
): SkillBreakProgressResult {
  const safeMax = Math.max(1, Math.floor(maxShield));
  const safeCurrent = Math.max(0, Math.min(safeMax, Math.floor(currentShield)));

  if (usedSkill !== weaknessSkill || safeCurrent <= 0) {
    return {
      nextShield: safeCurrent,
      triggeredBreak: false,
    };
  }

  const damageToShield = 1 + Math.max(0, Math.floor(bonusPoints));
  const nextShield = Math.max(0, safeCurrent - damageToShield);
  return {
    nextShield,
    triggeredBreak: nextShield === 0,
  };
}
