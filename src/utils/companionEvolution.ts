import type { CompanionId, HeroSaveState } from '../types/game';

export const MAX_COMPANION_LEVEL = 3;
export const BASE_COMPANION_ULTIMATE_RAGE = 100;
export const AWAKENED_COMPANION_ULTIMATE_RAGE = 80;

export type CompanionRageAction = 'normal' | 'heavy' | 'voice' | 'parry' | 'dodge';

export const COMPANION_RAGE_GAIN: Record<CompanionRageAction, number> = {
  normal: 25,
  heavy: 35,
  voice: 35,
  parry: 20,
  dodge: 20,
};

export interface CompanionEvolutionCost {
  fromLevel: 1 | 2;
  toLevel: 2 | 3;
  tierNameVi: string;
  gold: number;
  runeShards: number;
  passiveBonusPercent: number;
  reducesUltimateCostTo?: number;
}

export const COMPANION_EVOLUTION_COSTS: Record<1 | 2, CompanionEvolutionCost> = {
  1: {
    fromLevel: 1,
    toLevel: 2,
    tierNameVi: 'Tinh Anh',
    gold: 180,
    runeShards: 8,
    passiveBonusPercent: 25,
  },
  2: {
    fromLevel: 2,
    toLevel: 3,
    tierNameVi: 'Thức Tỉnh',
    gold: 420,
    runeShards: 18,
    passiveBonusPercent: 50,
    reducesUltimateCostTo: AWAKENED_COMPANION_ULTIMATE_RAGE,
  },
};

export interface CompanionEvolutionOutcome {
  ok: boolean;
  error?: string;
  nextState: HeroSaveState;
  previousLevel: number;
  newLevel: number;
  cost?: CompanionEvolutionCost;
}

export type CompanionUltimateEffectType =
  | 'ink_drake'
  | 'chrono_owl'
  | 'lexi_fox'
  | 'azure_slime';

export interface CompanionUltimateConfig {
  companionId: CompanionId;
  nameVi: string;
  descriptionVi: string;
  rageCost: number;
  effectType: CompanionUltimateEffectType;
  eliminateWrongCount?: number;
  trueDamageMaxHpPercent?: number;
  stunTurns?: number;
  healMaxHpPercent?: number;
  revealClue?: boolean;
  extraBattleGoldPercent?: number;
  shieldMaxHpPercent?: number;
  purifyCursedCount?: number;
}

/**
 * Trả về cấp hiện tại của Linh Thú (1..3 nếu đã sở hữu/trang bị, 0 nếu chưa sở hữu).
 */
export function getCompanionLevel(
  hero: HeroSaveState,
  companionId?: CompanionId | null
): number {
  if (!companionId) return 0;
  const rawLevel = hero.companionLevels?.[companionId];
  if (typeof rawLevel === 'number' && Number.isFinite(rawLevel) && rawLevel >= 1) {
    return Math.min(MAX_COMPANION_LEVEL, Math.max(1, Math.floor(rawLevel)));
  }
  const isOwned = (hero.ownedCompanions ?? []).includes(companionId);
  if (isOwned || hero.equippedCompanion === companionId) {
    return 1;
  }
  return 0;
}

export function getCompanionTierNameVi(level: number): string {
  if (level >= 3) return 'Thức Tỉnh';
  if (level === 2) return 'Tinh Anh';
  return 'Sơ Khai';
}

export function getCompanionLevelBadgeVi(level: number): string {
  if (level >= 3) return 'Lv.3 · Thức Tỉnh';
  if (level === 2) return 'Lv.2 · Tinh Anh';
  return 'Lv.1';
}

/**
 * Hệ số nhân nội tại theo cấp Linh Thú:
 * - Cấp 1: 1.0x
 * - Cấp 2 (Tinh Anh): 1.25x (+25%)
 * - Cấp 3 (Thức Tỉnh): 1.5x (+50%)
 */
export function getCompanionPassiveMultiplier(level: number): number {
  if (level >= 3) return 1.5;
  if (level === 2) return 1.25;
  return 1.0;
}

/**
 * Trả về chi phí tiến hóa từ cấp hiện tại lên cấp kế tiếp (null nếu đã đạt max cấp 3).
 */
export function getEvolutionCost(
  currentLevel: number
): CompanionEvolutionCost | null {
  if (currentLevel === 1) return COMPANION_EVOLUTION_COSTS[1];
  if (currentLevel === 2) return COMPANION_EVOLUTION_COSTS[2];
  return null;
}

/**
 * Tiến hóa Linh Thú (thuần hàm, không mutate state gốc):
 * - Kiểm tra đã sở hữu
 * - Kiểm tra chưa max cấp 3
 * - Kiểm tra đủ Vàng & Mảnh Cổ Ngữ
 * - Trừ tài nguyên và nâng cấp
 */
export function evolveCompanion(
  hero: HeroSaveState,
  companionId: CompanionId
): CompanionEvolutionOutcome {
  const owned = hero.ownedCompanions ?? [];
  if (!owned.includes(companionId)) {
    return {
      ok: false,
      error: 'Bạn chưa sở hữu Linh Thú này để tiến hóa.',
      nextState: hero,
      previousLevel: 0,
      newLevel: 0,
    };
  }

  const currentLevel = Math.max(1, getCompanionLevel(hero, companionId));
  const cost = getEvolutionCost(currentLevel);
  if (!cost) {
    return {
      ok: false,
      error: 'Linh Thú này đã đạt cấp tối đa (Cấp 3 · Thức Tỉnh).',
      nextState: hero,
      previousLevel: currentLevel,
      newLevel: currentLevel,
    };
  }

  if (hero.gold < cost.gold || hero.runeShards < cost.runeShards) {
    const missingParts: string[] = [];
    if (hero.gold < cost.gold) {
      missingParts.push(`thiếu ${cost.gold - hero.gold} Vàng`);
    }
    if (hero.runeShards < cost.runeShards) {
      missingParts.push(`thiếu ${cost.runeShards - hero.runeShards} Mảnh Cổ Ngữ`);
    }
    return {
      ok: false,
      error: `Không đủ tài nguyên tiến hóa lên ${cost.tierNameVi} (${missingParts.join(', ')}).`,
      nextState: hero,
      previousLevel: currentLevel,
      newLevel: currentLevel,
      cost,
    };
  }

  const nextState: HeroSaveState = {
    ...hero,
    gold: hero.gold - cost.gold,
    runeShards: hero.runeShards - cost.runeShards,
    companionLevels: {
      ...(hero.companionLevels ?? {}),
      [companionId]: cost.toLevel,
    },
  };

  return {
    ok: true,
    nextState,
    previousLevel: currentLevel,
    newLevel: cost.toLevel,
    cost,
  };
}

/**
 * Cấu hình Chiêu Cuối đặc trưng cho từng Linh Thú theo cấp độ.
 * Ở cấp 3 (Thức Tỉnh), mốc Nộ kích hoạt giảm từ 100 xuống 80.
 */
export function getCompanionUltimateConfig(
  companionId: CompanionId,
  level: number
): CompanionUltimateConfig {
  const safeLevel = Math.max(1, Math.min(MAX_COMPANION_LEVEL, Math.floor(level || 1)));
  const rageCost =
    safeLevel >= MAX_COMPANION_LEVEL
      ? AWAKENED_COMPANION_ULTIMATE_RAGE
      : BASE_COMPANION_ULTIMATE_RAGE;

  switch (companionId) {
    case 'ink_drake':
      return {
        companionId,
        nameVi: 'Long Hỏa Tẩy Mực',
        descriptionVi:
          'Xóa 2 đáp án sai (khi đang trắc nghiệm) và gây 18% HP tối đa kẻ địch thành sát thương chuẩn.',
        rageCost,
        effectType: 'ink_drake',
        eliminateWrongCount: 2,
        trueDamageMaxHpPercent: 0.18,
      };
    case 'chrono_owl':
      return {
        companionId,
        nameVi: 'Ngưng Đọng Thời Không',
        descriptionVi:
          'Làm choáng kẻ địch 1 lượt (bỏ qua pha tấn công kế) và hồi 22% HP tối đa cho Hiệp sĩ.',
        rageCost,
        effectType: 'chrono_owl',
        stunTurns: 1,
        healMaxHpPercent: 0.22,
      };
    case 'lexi_fox':
      return {
        companionId,
        nameVi: 'Hồ Hỏa Chiếu Ngữ',
        descriptionVi:
          'Soi sáng manh mối Đọc/gợi ý câu hiện tại và tăng +30% Vàng nhận được trong trận này.',
        rageCost,
        effectType: 'lexi_fox',
        revealClue: true,
        extraBattleGoldPercent: 0.3,
      };
    case 'azure_slime':
      return {
        companionId,
        nameVi: 'Thủy Khiên Thanh Tẩy',
        descriptionVi:
          'Tạo Khiên 30% HP tối đa cho Hiệp sĩ và thanh tẩy ngay 1 từ bị nguyền trong hàng chờ.',
        rageCost,
        effectType: 'azure_slime',
        shieldMaxHpPercent: 0.3,
        purifyCursedCount: 1,
      };
  }
}

/**
 * Cộng điểm Nộ Linh Thú theo hành động chiến đấu và chặn trần ở maxRage (100 ở Lv.1-2, 80 ở Lv.3).
 */
export function gainCompanionRage(
  currentRage: number,
  maxRage: number,
  action: CompanionRageAction
): number {
  const safeMax = Math.max(1, Number.isFinite(maxRage) ? Math.floor(maxRage) : BASE_COMPANION_ULTIMATE_RAGE);
  const safeCurrent = Math.max(
    0,
    Math.min(safeMax, Number.isFinite(currentRage) ? Math.floor(currentRage) : 0)
  );
  const gain = COMPANION_RAGE_GAIN[action] ?? 0;
  return Math.min(safeMax, safeCurrent + gain);
}
