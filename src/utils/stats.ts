import type {
  ActiveGearSetBonus,
  Challenge,
  CursedWord,
  EncounterNode,
  GearItem,
  GearSetDefinition,
  GearSetId,
  GearSlot,
  HeroClassDefinition,
  HeroSaveState,
  LegacyHeroClassId,
  SkillNodeDefinition,
} from '../types/game';
import { getTowerAugmentEffects } from './endlessTower';
import { getCompanionPassives } from './companionsAndAchievements';
import { computeForgeBonuses } from './forgeSystem';
import { computeEncyclopediaBonuses } from './gachaSystem';
import { getEffectiveEquippedGear } from './guildVaultAndStories';
import type { ForgeStatBonuses } from '../types/forge';
import { normalizeGearRarity } from '../types/game';
export const HERO_CLASSES: Record<LegacyHeroClassId, HeroClassDefinition> = {
  reflex_blade: {
    id: 'reflex_blade',
    nameVi: 'Kiếm Sĩ Phản Xạ',
    titleEn: 'Reflex Blade',
    descriptionVi:
      '+20% sát thương Nghe & Parry, thêm +2 giây thời gian đỡ đòn (Parry), +15 HP & +2 DEF.',
    accentColor: '#38bdf8',
    bonusHp: 15,
    bonusAtk: 2,
    bonusDef: 2,
    listeningDmgBonus: 0.2,
    readingDmgBonus: 0,
    writingCritBonus: 0,
    parryTimeBonusSec: 2,
    extraGoldPercent: 0,
    extraXpPercent: 0,
  },
  wordweaver: {
    id: 'wordweaver',
    nameVi: 'Pháp Sư Ngôn Từ',
    titleEn: 'Wordweaver',
    descriptionVi:
      '+25% sát thương Viết câu & Trọng Kích (Heavy Attack), +5 ATK cơ bản.',
    accentColor: '#f43f5e',
    bonusHp: 0,
    bonusAtk: 5,
    bonusDef: 0,
    listeningDmgBonus: 0,
    readingDmgBonus: 0,
    writingCritBonus: 0.25,
    parryTimeBonusSec: 0,
    extraGoldPercent: 0,
    extraXpPercent: 0,
  },
  lore_scholar: {
    id: 'lore_scholar',
    nameVi: 'Học Giả Cổ Ngữ',
    titleEn: 'Lore Scholar',
    descriptionVi:
      '+20% sát thương Đọc hiểu, +15% Vàng & XP sau mỗi trận thắng, +10 HP.',
    accentColor: '#10b981',
    bonusHp: 10,
    bonusAtk: 1,
    bonusDef: 1,
    listeningDmgBonus: 0,
    readingDmgBonus: 0.2,
    writingCritBonus: 0,
    parryTimeBonusSec: 0,
    extraGoldPercent: 0.15,
    extraXpPercent: 0.15,
  },
};

type ClassicGearSetId = Exclude<GearSetId, 'meadow'>;

export const GEAR_ITEM_SET_MAP: Record<string, ClassicGearSetId> = {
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

export const GEAR_SETS: Record<ClassicGearSetId, GearSetDefinition> = {
  scholar: {
    id: 'scholar',
    nameVi: 'Bộ Lữ Hành Học Giả',
    accentColor: '#10b981',
    bonuses: [
      {
        piecesRequired: 2,
        labelVi: '(2 món) +18 HP, +15% Vàng & +20% Vàng khi thanh tẩy Quái Bóng Tối',
        bonusHp: 18,
        extraGoldPercent: 0.15,
        purifyGoldBonus: 0.2,
      },
      {
        piecesRequired: 4,
        labelVi: '(4 món) +6 ATK, +15% XP & hồi 10 HP mỗi chuỗi 2 câu đúng',
        bonusAtk: 6,
        extraXpPercent: 0.15,
        comboHeal: 10,
      },
    ],
  },
  clockwork: {
    id: 'clockwork',
    nameVi: 'Bộ Thời Không Mực Bạc',
    accentColor: '#38bdf8',
    bonuses: [
      {
        piecesRequired: 2,
        labelVi: '(2 món) +8 ATK, thêm +2 giây cửa sổ Parry & +1 giây Né đòn',
        bonusAtk: 8,
        parryTimeBonusSec: 2,
        dodgeTimeBonusSec: 1,
      },
      {
        piecesRequired: 4,
        labelVi: '(4 món) +20% sát thương Nghe & Đọc, giảm 15% sát thương khi sai',
        listeningDmgBonus: 0.2,
        readingDmgBonus: 0.2,
        mistakeShieldPercent: 0.15,
      },
    ],
  },
  obsidian: {
    id: 'obsidian',
    nameVi: 'Bộ Long Ngữ Hắc Diện',
    accentColor: '#f43f5e',
    bonuses: [
      {
        piecesRequired: 2,
        labelVi: '(2 món) +14 ATK, +45 HP & +20% sát thương Trọng Kích Viết',
        bonusAtk: 14,
        bonusHp: 45,
        writingCritBonus: 0.2,
      },
      {
        piecesRequired: 4,
        labelVi: '(4 món) +25% sát thương Chí Mạng & Tuyệt Kỹ Nói, hồi 16 HP mỗi chuỗi 2 đúng',
        critDamageBonus: 0.25,
        speakingDmgBonus: 0.25,
        comboHeal: 16,
      },
    ],
  },
  mythic: {
    id: 'mythic',
    nameVi: 'Bộ Thần Thoại Khởi Nguyên',
    accentColor: '#fbbf24',
    bonuses: [
      {
        piecesRequired: 2,
        labelVi: '(2 món) +22 ATK, +70 HP, +2s cửa sổ Parry & +1.5s Né đòn',
        bonusAtk: 22,
        bonusHp: 70,
        parryTimeBonusSec: 2,
        dodgeTimeBonusSec: 1.5,
      },
      {
        piecesRequired: 4,
        labelVi: '(4 món) +35% sát thương Chí Mạng & Tuyệt Kỹ Nói, +25% Vàng & EXP',
        critDamageBonus: 0.35,
        speakingDmgBonus: 0.35,
        extraGoldPercent: 0.25,
        extraXpPercent: 0.25,
      },
    ],
  },
};

export const SKILL_TREE: SkillNodeDefinition[] = [
  // Nhánh Kiếm Sĩ Phản Xạ (Nghe · Parry · Dodge)
  {
    id: 'rb_1_swift_ear',
    branch: 'reflex_blade',
    tier: 1,
    nameVi: 'Thính Giác Sắc Bén',
    descriptionVi: '+12% sát thương Nghe & +1 giây cửa sổ Parry mỗi bậc.',
    maxRank: 2,
    effectsPerRank: { listeningDmgBonus: 0.12, parryTimeBonusSec: 1 },
  },
  {
    id: 'rb_2_phantom_step',
    branch: 'reflex_blade',
    tier: 2,
    nameVi: 'Bước Chân Ảo Ảnh',
    descriptionVi: '+1.5 giây cửa sổ Né đòn (Dodge), +12 HP & +2 DEF mỗi bậc.',
    maxRank: 2,
    requiresId: 'rb_1_swift_ear',
    effectsPerRank: { dodgeTimeBonusSec: 1.5, bonusHp: 12, bonusDef: 2 },
  },
  {
    id: 'rb_3_sonic_blade',
    branch: 'reflex_blade',
    tier: 3,
    nameVi: 'Kiếm Khí Thanh Âm',
    descriptionVi: '+25% sát thương Tuyệt Kỹ Nói & +18% sát thương Nghe.',
    maxRank: 1,
    requiresId: 'rb_2_phantom_step',
    effectsPerRank: { speakingDmgBonus: 0.25, listeningDmgBonus: 0.18 },
  },

  // Nhánh Pháp Sư Ngôn Từ (Viết · Trọng Kích · Chí Mạng)
  {
    id: 'ww_1_sharp_ink',
    branch: 'wordweaver',
    tier: 1,
    nameVi: 'Mực Phép Sắc Sảo',
    descriptionVi: '+4 ATK & +10% sát thương Trọng Kích Viết mỗi bậc.',
    maxRank: 2,
    effectsPerRank: { bonusAtk: 4, writingCritBonus: 0.1 },
  },
  {
    id: 'ww_2_syntax_burst',
    branch: 'wordweaver',
    tier: 2,
    nameVi: 'Bùng Nổ Cú Pháp',
    descriptionVi: '+15% sát thương Chí Mạng toàn diện mỗi bậc.',
    maxRank: 2,
    requiresId: 'ww_1_sharp_ink',
    effectsPerRank: { critDamageBonus: 0.15 },
  },
  {
    id: 'ww_3_grand_grimoire',
    branch: 'wordweaver',
    tier: 3,
    nameVi: 'Đại Cổ Thư Hủy Diệt',
    descriptionVi: '+10 ATK, +25% sát thương Viết câu & +15% sát thương Tuyệt Kỹ Nói.',
    maxRank: 1,
    requiresId: 'ww_2_syntax_burst',
    effectsPerRank: { bonusAtk: 10, writingCritBonus: 0.25, speakingDmgBonus: 0.15 },
  },

  // Nhánh Học Giả Cổ Ngữ (Đọc · Sinh tồn · Tài nguyên)
  {
    id: 'ls_1_keen_eye',
    branch: 'lore_scholar',
    tier: 1,
    nameVi: 'Con Mắt Giải Mã',
    descriptionVi: '+12% sát thương Đọc hiểu & +10% Vàng mỗi bậc.',
    maxRank: 2,
    effectsPerRank: { readingDmgBonus: 0.12, extraGoldPercent: 0.1 },
  },
  {
    id: 'ls_2_mind_ward',
    branch: 'lore_scholar',
    tier: 2,
    nameVi: 'Khiên Tri Thức',
    descriptionVi: 'Giảm 8% sát thương khi sai & hồi thêm +6 HP mỗi chuỗi 2 đúng (mỗi bậc).',
    maxRank: 2,
    requiresId: 'ls_1_keen_eye',
    effectsPerRank: { mistakeShieldPercent: 0.08, comboHeal: 6 },
  },
  {
    id: 'ls_3_sage_mastery',
    branch: 'lore_scholar',
    tier: 3,
    nameVi: 'Cảnh Giới Hiền Triết',
    descriptionVi: '+25% XP, +20% sát thương Đọc hiểu & +30 HP tối đa.',
    maxRank: 1,
    requiresId: 'ls_2_mind_ward',
    effectsPerRank: { extraXpPercent: 0.25, readingDmgBonus: 0.2, bonusHp: 30 },
  },
];

export function getTotalSkillPoints(hero: HeroSaveState): number {
  // Cấp 1 đã có sẵn 1 điểm để trải nghiệm ngay, mỗi cấp tiếp theo +1 điểm
  return Math.max(1, hero.level);
}

export function getSpentSkillPoints(hero: HeroSaveState): number {
  const unlocked = hero.unlockedSkills ?? {};
  return Object.values(unlocked).reduce((sum, rank) => sum + Math.max(0, rank), 0);
}

export function getAvailableSkillPoints(hero: HeroSaveState): number {
  return Math.max(0, getTotalSkillPoints(hero) - getSpentSkillPoints(hero));
}

export function canUnlockSkill(hero: HeroSaveState, skillId: string): boolean {
  const node = SKILL_TREE.find((s) => s.id === skillId);
  if (!node) return false;
  if (getAvailableSkillPoints(hero) <= 0) return false;

  const unlocked = hero.unlockedSkills ?? {};
  const currentRank = unlocked[skillId] ?? 0;
  if (currentRank >= node.maxRank) return false;

  if (node.requiresId) {
    const reqRank = unlocked[node.requiresId] ?? 0;
    if (reqRank < 1) return false;
  }
  return true;
}

export interface ComputedHeroStats {
  maxHp: number;
  atk: number;
  def: number;
  heroClass: HeroClassDefinition | null;
  activeSets: ActiveGearSetBonus[];
  forgeBonuses: ForgeStatBonuses;
  perks: {
    slowAudioFree: boolean;
    highlightReadingClue: boolean;
    writingCritBonus: number;
    critRateBonus: number;
    mistakeShieldPercent: number;
    comboHeal: number;
    extraGoldPercent: number;
    listeningDmgBonus: number;
    readingDmgBonus: number;
    speakingDmgBonus: number;
    critDamageBonus: number;
    parryTimeBonusSec: number;
    dodgeTimeBonusSec: number;
    extraXpPercent: number;
    purifyGoldBonus: number;
  };
  equippedItems: Record<GearSlot, GearItem | null>;
}

export function getGearStats(item: GearItem): { atk: number; hp: number; def: number } {
  const mult = 1 + item.upgradeLevel * 0.22;
  return {
    atk: Math.round(item.baseAtk * mult),
    hp: Math.round(item.baseHp * mult),
    def: Math.round(item.baseDef * mult),
  };
}

export function getUpgradeCost(item: GearItem): { gold: number; shards: number } {
  const normalized = normalizeGearRarity(item.rarity);
  const tierFactor =
    normalized === 'legendary'
      ? 2.1
      : normalized === 'epic'
        ? 1.6
        : normalized === 'advanced'
          ? 1.25
          : normalized === 'intermediate'
            ? 1.12
            : 1;
  const nextLv = item.upgradeLevel + 1;
  return {
    gold: Math.round(35 * nextLv * tierFactor),
    shards: Math.max(1, Math.round(nextLv * tierFactor)),
  };
}

export function computeHeroStats(
  hero: HeroSaveState,
  activeTowerAugmentIds: string[] = []
): ComputedHeroStats {
  const slots: GearSlot[] = ['weapon', 'helm', 'armor', 'relic'];
  const equippedItems: Record<GearSlot, GearItem | null> = {
    weapon: null,
    helm: null,
    armor: null,
    relic: null,
  };

  const heroClass =
    hero.heroClass && hero.heroClass in HERO_CLASSES
      ? HERO_CLASSES[hero.heroClass as LegacyHeroClassId]
      : null;

  let bonusAtk = heroClass?.bonusAtk ?? 0;
  let bonusHp = heroClass?.bonusHp ?? 0;
  let bonusDef = heroClass?.bonusDef ?? 0;

  const perks = {
    slowAudioFree: false,
    highlightReadingClue: false,
    writingCritBonus: heroClass?.writingCritBonus ?? 0,
    critRateBonus: 0,
    mistakeShieldPercent: 0,
    comboHeal: 0,
    extraGoldPercent: heroClass?.extraGoldPercent ?? 0,
    listeningDmgBonus: heroClass?.listeningDmgBonus ?? 0,
    readingDmgBonus: heroClass?.readingDmgBonus ?? 0,
    speakingDmgBonus: 0,
    critDamageBonus: 0,
    parryTimeBonusSec: heroClass?.parryTimeBonusSec ?? 0,
    dodgeTimeBonusSec: 0,
    extraXpPercent: heroClass?.extraXpPercent ?? 0,
    purifyGoldBonus: 0,
  };

  const setCounts: Record<ClassicGearSetId, number> = {
    scholar: 0,
    clockwork: 0,
    obsidian: 0,
    mythic: 0,
  };

  // 1. Trang bị đang mặc (kèm trang bị mượn từ Kho Đồ Bang nếu còn hạn)
  const effectiveGear = getEffectiveEquippedGear(hero);
  for (const slot of slots) {
    const found = effectiveGear[slot];
    equippedItems[slot] = found;
    if (!found) continue;

    const rawSetId = found.setId ?? GEAR_ITEM_SET_MAP[found.id];
    const resolvedSetId: ClassicGearSetId | undefined =
      rawSetId === 'meadow' ? 'scholar' : rawSetId;
    if (resolvedSetId) {
      setCounts[resolvedSetId] += 1;
    }

    const scaled = getGearStats(found);
    bonusAtk += scaled.atk;
    bonusHp += scaled.hp;
    bonusDef += scaled.def;

    if (found.perk.slowAudioFree) perks.slowAudioFree = true;
    if (found.perk.highlightReadingClue) perks.highlightReadingClue = true;
    if (found.perk.writingCritBonus) {
      perks.writingCritBonus += found.perk.writingCritBonus + found.upgradeLevel * 0.04;
    }
    if (found.perk.mistakeShieldPercent) {
      perks.mistakeShieldPercent +=
        found.perk.mistakeShieldPercent + found.upgradeLevel * 0.03;
    }
    if (found.perk.comboHeal) {
      perks.comboHeal += found.perk.comboHeal + found.upgradeLevel * 2;
    }
    if (found.perk.extraGoldPercent) {
      perks.extraGoldPercent += found.perk.extraGoldPercent + found.upgradeLevel * 0.05;
    }
  }
  // 1.5. Dòng Phụ & Ngọc Khảm (Lò Rèn Đợt 10)
  const equippedList = Object.values(equippedItems).filter(
    (item): item is GearItem => item !== null
  );
  const forgeBonus = computeForgeBonuses(equippedList);
  bonusAtk += forgeBonus.atk;
  bonusHp += forgeBonus.maxHp;
  bonusDef += forgeBonus.def;
  perks.critRateBonus += forgeBonus.critRate / 100;
  perks.critDamageBonus += forgeBonus.critDmg / 100;
  perks.parryTimeBonusSec += forgeBonus.parryTime;
  perks.dodgeTimeBonusSec += forgeBonus.parryTime * 0.5;
  perks.extraGoldPercent += forgeBonus.goldBonus / 100;
  perks.extraXpPercent += forgeBonus.xpBonus / 100;
  // 2. Hiệu ứng Bộ Trang Bị (Set Bonus 2/4 món)
  const activeSets: ActiveGearSetBonus[] = [];
  (Object.keys(GEAR_SETS) as ClassicGearSetId[]).forEach((setId) => {
    const count = setCounts[setId];
    if (count <= 0) return;
    const def = GEAR_SETS[setId];
    const unlockedTiers = def.bonuses.filter((b) => count >= b.piecesRequired);
    activeSets.push({ set: def, equippedCount: count, unlockedTiers });

    for (const tier of unlockedTiers) {
      if (tier.bonusHp) bonusHp += tier.bonusHp;
      if (tier.bonusAtk) bonusAtk += tier.bonusAtk;
      if (tier.bonusDef) bonusDef += tier.bonusDef;
      if (tier.listeningDmgBonus) perks.listeningDmgBonus += tier.listeningDmgBonus;
      if (tier.readingDmgBonus) perks.readingDmgBonus += tier.readingDmgBonus;
      if (tier.writingCritBonus) perks.writingCritBonus += tier.writingCritBonus;
      if (tier.speakingDmgBonus) perks.speakingDmgBonus += tier.speakingDmgBonus;
      if (tier.critDamageBonus) perks.critDamageBonus += tier.critDamageBonus;
      if (tier.parryTimeBonusSec) perks.parryTimeBonusSec += tier.parryTimeBonusSec;
      if (tier.dodgeTimeBonusSec) perks.dodgeTimeBonusSec += tier.dodgeTimeBonusSec;
      if (tier.mistakeShieldPercent) perks.mistakeShieldPercent += tier.mistakeShieldPercent;
      if (tier.comboHeal) perks.comboHeal += tier.comboHeal;
      if (tier.extraGoldPercent) perks.extraGoldPercent += tier.extraGoldPercent;
      if (tier.extraXpPercent) perks.extraXpPercent += tier.extraXpPercent;
      if (tier.purifyGoldBonus) perks.purifyGoldBonus += tier.purifyGoldBonus;
    }
  });

  // 3. Cây Kỹ Năng (Skill Tree)
  const unlockedSkills = hero.unlockedSkills ?? {};
  for (const node of SKILL_TREE) {
    const rank = unlockedSkills[node.id] ?? 0;
    if (rank <= 0) continue;
    const e = node.effectsPerRank;
    if (e.bonusHp) bonusHp += e.bonusHp * rank;
    if (e.bonusAtk) bonusAtk += e.bonusAtk * rank;
    if (e.bonusDef) bonusDef += e.bonusDef * rank;
    if (e.listeningDmgBonus) perks.listeningDmgBonus += e.listeningDmgBonus * rank;
    if (e.readingDmgBonus) perks.readingDmgBonus += e.readingDmgBonus * rank;
    if (e.writingCritBonus) perks.writingCritBonus += e.writingCritBonus * rank;
    if (e.speakingDmgBonus) perks.speakingDmgBonus += e.speakingDmgBonus * rank;
    if (e.critDamageBonus) perks.critDamageBonus += e.critDamageBonus * rank;
    if (e.parryTimeBonusSec) perks.parryTimeBonusSec += e.parryTimeBonusSec * rank;
    if (e.dodgeTimeBonusSec) perks.dodgeTimeBonusSec += e.dodgeTimeBonusSec * rank;
    if (e.mistakeShieldPercent) perks.mistakeShieldPercent += e.mistakeShieldPercent * rank;
    if (e.comboHeal) perks.comboHeal += e.comboHeal * rank;
    if (e.extraGoldPercent) perks.extraGoldPercent += e.extraGoldPercent * rank;
    if (e.extraXpPercent) perks.extraXpPercent += e.extraXpPercent * rank;
  }
  // 3.5. Nội tại Linh Thú Đồng Hành (theo cấp tiến hóa 1-3)
  const petPassives = getCompanionPassives(hero);
  bonusHp += petPassives.bonusHp;
  bonusAtk += petPassives.bonusAtk;
  if (petPassives.slowAudioFree) perks.slowAudioFree = true;
  perks.readingDmgBonus += petPassives.readingDmgBonus;
  perks.listeningDmgBonus += petPassives.listeningDmgBonus;
  perks.writingCritBonus += petPassives.writingCritBonus;
  perks.critDamageBonus += petPassives.critDamageBonus;
  perks.parryTimeBonusSec += petPassives.parryTimeBonusSec;
  perks.dodgeTimeBonusSec += petPassives.dodgeTimeBonusSec;
  // 3.75. Thưởng vĩnh viễn từ Bách Khoa Vật Phẩm (30 / 80 / 150 / 250 / 300 món)
  const encyclopediaBonuses = computeEncyclopediaBonuses(hero.discoveredItemIds);
  bonusAtk += encyclopediaBonuses.bonusAtk;
  bonusHp += encyclopediaBonuses.bonusHp;
  bonusDef += encyclopediaBonuses.bonusDef;
  perks.extraGoldPercent += encyclopediaBonuses.extraGoldPercent;
  perks.critRateBonus += encyclopediaBonuses.critRateBonus;

  // 4. Lõi Nâng Cấp Tháp Vô Tận (nếu đang leo Tháp)
  const aug = getTowerAugmentEffects(activeTowerAugmentIds);
  bonusHp += aug.bonusHp;
  perks.writingCritBonus += aug.writingCritBonus;
  perks.parryTimeBonusSec += aug.parryTimeBonusSec;
  perks.dodgeTimeBonusSec += aug.dodgeTimeBonusSec;
  perks.extraGoldPercent += aug.extraGoldPercent;
  perks.speakingDmgBonus += aug.speakingDmgBonus;
  perks.mistakeShieldPercent = Math.max(
    -0.25,
    Math.min(0.75, perks.mistakeShieldPercent + aug.mistakeShieldDelta)
  );

  perks.parryTimeBonusSec = Number(perks.parryTimeBonusSec.toFixed(1));
  perks.dodgeTimeBonusSec = Number(perks.dodgeTimeBonusSec.toFixed(1));

  const rawAtk = hero.baseAtk + (hero.level - 1) * 4 + bonusAtk;
  const finalAtk = Math.round(rawAtk * (1 + aug.bonusAtkPercent));

  return {
    maxHp: hero.baseMaxHp + (hero.level - 1) * 14 + bonusHp,
    atk: finalAtk,
    def: hero.baseDef + (hero.level - 1) * 2 + bonusDef,
    heroClass,
    activeSets,
    forgeBonuses: forgeBonus,
    perks,
    equippedItems,
  };
}

/**
 * Tính chênh lệch chỉ số thực tế (ATK / HP / DEF) nếu thay `candidate` vào ô trang bị tương ứng.
 * Đã bao gồm chỉ số cường hóa, Dòng Phụ, Ngọc đang khảm và hiệu ứng Set Bonus.
 */
export function computeEquipStatDelta(
  hero: HeroSaveState,
  candidate: GearItem,
  currentStats?: ComputedHeroStats
): { atk: number; hp: number; def: number } {
  const base = currentStats ?? computeHeroStats(hero);
  if (hero.equipped[candidate.slot] === candidate.id) {
    return { atk: 0, hp: 0, def: 0 };
  }

  const hasInInventory = hero.inventory.some((item) => item.id === candidate.id);
  const simulatedHero: HeroSaveState = {
    ...hero,
    inventory: hasInInventory ? hero.inventory : [...hero.inventory, candidate],
    equipped: {
      ...hero.equipped,
      [candidate.slot]: candidate.id,
    },
  };
  const next = computeHeroStats(simulatedHero);

  return {
    atk: next.atk - base.atk,
    hp: next.maxHp - base.maxHp,
    def: next.def - base.def,
  };
}

export function getTotalQuestionCount(node: EncounterNode): number {
  return (
    node.normalPool.length +
    node.heavyPool.length +
    node.parryPool.length +
    node.dodgePool.length
  );
}

export function buildShadowMimicEncounter(cursedQueue: CursedWord[]): EncounterNode | null {
  if (cursedQueue.length === 0) return null;
  const selected = cursedQueue.slice(0, 4);
  const primaryChapter = selected[0].chapterId;

  const nonWriting = selected
    .filter((c) => c.challenge.skill !== 'writing')
    .map((c) => c.challenge);
  const allChallenges: Challenge[] = selected.map((c, idx) => ({
    ...c.challenge,
    phaseLabel: `Thanh tẩy Mảnh Nguyền ${idx + 1}/${selected.length}: "${c.word}"`,
  }));

  const fallbackDefense: Challenge = {
    id: `shadow-def-fallback`,
    skill: 'reading',
    passage: `The Shadow Mimic echoes the cursed word "${selected[0].word}". Recall its Vietnamese meaning to break the curse!`,
    clueSubstring: selected[0].word,
    question: `Nghĩa chính xác của từ "${selected[0].word}" là gì?`,
    options: [
      selected[0].meaningVi,
      'Từ bỏ giữa chừng',
      'Khóa chặt cánh cổng',
      'Đi vòng qua ngọn núi',
    ],
    correctIndex: 0,
    explanationVi: `"${selected[0].word}" có nghĩa là "${selected[0].meaningVi}".`,
    focusWord: selected[0].word,
    focusMeaningVi: selected[0].meaningVi,
    exampleEn: selected[0].challenge.exampleEn,
  };

  const defensePool = nonWriting.length > 0 ? nonWriting : [fallbackDefense];

  return {
    id: `shadow-mimic-${selected.map((c) => c.id).join('_')}`,
    chapterId: primaryChapter,
    nameVi: 'Quái Bóng Tối SRS',
    subtitleEn: 'Shadow Mimic of Forgotten Words',
    kind: 'shadow_mimic',
    sprite: 'shadow_mimic',
    cefrLevel: 'Ôn tập SRS',
    maxHp: 90 + selected.length * 25,
    atk: 16,
    recommendedLevel: 1,
    rewardXp: 55 + selected.length * 18,
    rewardGold: 45 + selected.length * 15,
    rewardShards: 3 + selected.length,
    lootPoolIds: ['relic_memory_prism', 'helm_echo_visor', 'armor_context_cloak'],
    isRepeatable: false,
    normalPool: allChallenges,
    heavyPool: allChallenges,
    parryPool: defensePool,
    dodgePool: defensePool,
    parryTimeSec: 15,
    dodgeTimeSec: 10,
  };
}

export function getMasteryRank(correct: number, wrong: number): 'gold' | 'silver' | 'bronze' {
  if (correct >= 3 && correct > wrong * 2) return 'gold';
  if (correct >= 2) return 'silver';
  return 'bronze';
}