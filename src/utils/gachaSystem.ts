import { COMPANION_CATALOG } from '../data/gameData';
import {
  GACHA_CATALOG_300,
  GACHA_CATALOG_300_ID_SET,
  GACHA_RARITY_META,
  type GachaCatalogItem,
} from '../data/gachaCatalog300';
import type { GemItem } from '../types/forge';
import {
  normalizeGearRarity,
  type CompanionDefinition,
  type CompanionId,
  type GachaHistoryEntry,
  type GachaRarity,
  type GearItem,
  type HeroSaveState,
} from '../types/game';
import { ensureForgeFields } from './forgeSystem';
import {
  getCompanionLevel,
  getCompanionPassiveMultiplier,
} from './companionEvolution';

export const SINGLE_PULL_GOLD_COST = 120;
export const TEN_PULL_GOLD_COST = 1080;
export const SOFT_PITY_START = 45;
export const HARD_PITY_MAX = 60;
export const MAX_GACHA_HISTORY = 50;
export const FUSION_REQUIRED_COUNT = 5;

// 5-tier drop rates (sum = 100%)
export const BASE_LEGENDARY_RATE = 0.01; // 1.0%
export const EPIC_BASE_RATE = 0.065; // 6.5%
export const ADVANCED_BASE_RATE = 0.165; // 16.5%
export const INTERMEDIATE_BASE_RATE = 0.26; // 26.0%
export const BASIC_BASE_RATE = 0.5; // 50.0%
export const SOFT_PITY_STEP = 0.06; // +6.0% mỗi lượt từ lượt 45..59, lượt 60 = 100%

export const DUPLICATE_SHARDS_REWARD: Record<GachaRarity, number> = {
  basic: 1,
  intermediate: 2,
  advanced: 4,
  epic: 10,
  legendary: 25,
};

export const FUSION_NEXT_RARITY: Partial<Record<GachaRarity, GachaRarity>> = {
  basic: 'intermediate',
  intermediate: 'advanced',
  advanced: 'epic',
};

export const FUSABLE_RARITIES: GachaRarity[] = [
  'basic',
  'intermediate',
  'advanced',
];

const RARITY_RANK: Record<GachaRarity, number> = {
  basic: 0,
  intermediate: 1,
  advanced: 2,
  epic: 3,
  legendary: 4,
};

export interface EncyclopediaMilestone {
  threshold: 30 | 80 | 150 | 250 | 300;
  titleVi: string;
  bonusAtk: number;
  bonusHp: number;
  bonusDef: number;
  extraGoldPercent?: number;
  critRateBonus?: number;
  descriptionVi: string;
}

export const ENCYCLOPEDIA_MILESTONES: EncyclopediaMilestone[] = [
  {
    threshold: 30,
    titleVi: 'Nhà Sưu Tầm Tập Sự',
    bonusAtk: 4,
    bonusHp: 20,
    bonusDef: 2,
    descriptionVi: '+4 ATK, +20 HP, +2 DEF vĩnh viễn',
  },
  {
    threshold: 80,
    titleVi: 'Thủ Thư Cổ Ngữ',
    bonusAtk: 8,
    bonusHp: 40,
    bonusDef: 5,
    extraGoldPercent: 0.05,
    descriptionVi: '+8 ATK, +40 HP, +5 DEF, +5% Vàng vĩnh viễn',
  },
  {
    threshold: 150,
    titleVi: 'Bậc Thầy Kho Tàng',
    bonusAtk: 14,
    bonusHp: 70,
    bonusDef: 8,
    critRateBonus: 0.03,
    descriptionVi: '+14 ATK, +70 HP, +8 DEF, +3% Chí Mạng vĩnh viễn',
  },
  {
    threshold: 250,
    titleVi: 'Đại Học Giả Lexiconia',
    bonusAtk: 22,
    bonusHp: 110,
    bonusDef: 12,
    extraGoldPercent: 0.1,
    critRateBonus: 0.05,
    descriptionVi: '+22 ATK, +110 HP, +12 DEF, +10% Vàng, +5% Chí Mạng vĩnh viễn',
  },
  {
    threshold: 300,
    titleVi: 'Toàn Tri Cổ Vật (300/300)',
    bonusAtk: 35,
    bonusHp: 180,
    bonusDef: 20,
    extraGoldPercent: 0.15,
    critRateBonus: 0.08,
    descriptionVi: '+35 ATK, +180 HP, +20 DEF, +15% Vàng, +8% Chí Mạng vĩnh viễn',
  },
];

export interface EncyclopediaBonusSummary {
  discoveredCount: number;
  totalCount: number;
  progressPercent: number;
  unlockedMilestones: EncyclopediaMilestone[];
  nextMilestone: EncyclopediaMilestone | null;
  bonusAtk: number;
  bonusHp: number;
  bonusDef: number;
  extraGoldPercent: number;
  critRateBonus: number;
}

export interface GachaPullResultItem {
  id: string;
  rarity: GachaRarity;
  rewardType: 'gear' | 'companion' | 'gem' | 'scrolls' | 'shards';
  itemId?: string;
  nameVi: string;
  subtitleVi: string;
  gear?: GearItem;
  companion?: CompanionDefinition;
  gem?: GemItem;
  quantity?: number;
  isDuplicate: boolean;
  isNewlyDiscovered: boolean;
  duplicateShards: number;
}

export interface GachaPullOutcome {
  ok: boolean;
  error?: string;
  nextState: HeroSaveState;
  results: GachaPullResultItem[];
  highestRarity: GachaRarity;
}

export interface FusionMaterialSummary {
  sourceRarity: GachaRarity;
  targetRarity: GachaRarity | null;
  duplicateCount: number;
  surplusInventoryCount: number;
  totalAvailable: number;
  canFuse: boolean;
}

export interface GachaFusionOutcome {
  ok: boolean;
  error?: string;
  nextState: HeroSaveState;
  resultItem?: GachaPullResultItem;
  consumedDuplicates: number;
  consumedInventoryIds: string[];
}

export interface EquippedCompanionPerks {
  companion: CompanionDefinition | null;
  heavyAndVoiceBonus: number;
  critBonus: number;
  extraParryDodgeSec: number;
  parryHeal: number;
  freeHintPerBattle: boolean;
  extraGoldPercent: number;
  mistakeShieldPercent: number;
  extraXpPercent: number;
}

let pullSeq = 0;

function nextPullId(prefix: string): string {
  pullSeq += 1;
  return `${prefix}_${Date.now().toString(36)}_${pullSeq.toString(36)}`;
}

function clampUnit(value: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return 0;
  if (value <= 0) return 0;
  if (value >= 1) return 0.9999999;
  return value;
}

function pickFromArray<T>(items: T[], rng: () => number): T {
  const idx = Math.floor(clampUnit(rng()) * items.length);
  return items[Math.min(items.length - 1, Math.max(0, idx))];
}

/**
 * Chuẩn hóa danh sách ID vật phẩm đã khám phá trong Bách Khoa 300 Món.
 */
export function normalizeDiscoveredItemIds(
  savedIds?: string[],
  inventory?: GearItem[]
): string[] {
  const result = new Set<string>();
  const catalogIdSet = GACHA_CATALOG_300_ID_SET;
  if (Array.isArray(savedIds)) {
    for (const id of savedIds) {
      if (typeof id === 'string' && catalogIdSet?.has(id)) {
        result.add(id);
      }
    }
  }
  if (Array.isArray(inventory)) {
    for (const item of inventory) {
      if (item && catalogIdSet?.has(item.id)) {
        result.add(item.id);
      }
    }
  }
  return Array.from(result);
}

/**
 * Tính chỉ số cộng thêm vĩnh viễn từ Bách Khoa Vật Phẩm theo các mốc 30 / 80 / 150 / 250 / 300.
 */
export function computeEncyclopediaBonuses(
  discoveredItemIds?: string[]
): EncyclopediaBonusSummary {
  const validIds = normalizeDiscoveredItemIds(discoveredItemIds);
  const discoveredCount = validIds.length;
  const totalCount = Array.isArray(GACHA_CATALOG_300)
    ? GACHA_CATALOG_300.length
    : 0;

  const unlockedMilestones = ENCYCLOPEDIA_MILESTONES.filter(
    (m) => discoveredCount >= m.threshold
  );
  const nextMilestone =
    ENCYCLOPEDIA_MILESTONES.find((m) => discoveredCount < m.threshold) ?? null;

  let bonusAtk = 0;
  let bonusHp = 0;
  let bonusDef = 0;
  let extraGoldPercent = 0;
  let critRateBonus = 0;

  for (const m of unlockedMilestones) {
    bonusAtk += m.bonusAtk;
    bonusHp += m.bonusHp;
    bonusDef += m.bonusDef;
    extraGoldPercent += m.extraGoldPercent ?? 0;
    critRateBonus += m.critRateBonus ?? 0;
  }

  return {
    discoveredCount,
    totalCount,
    progressPercent: Math.min(
      100,
      Number(((discoveredCount / Math.max(1, totalCount)) * 100).toFixed(1))
    ),
    unlockedMilestones,
    nextMilestone,
    bonusAtk,
    bonusHp,
    bonusDef,
    extraGoldPercent: Number(extraGoldPercent.toFixed(4)),
    critRateBonus: Number(critRateBonus.toFixed(4)),
  };
}

/**
 * Tỉ lệ rơi Huyền Thoại theo số lượt bảo hiểm hiện tại (pityCount):
 * - pityCount < 44 (lượt 1..44): 1.0% (0.01)
 * - pityCount 44..58 (lượt 45..59 - Soft Pity): +6.0% mỗi lượt (7% -> 91%)
 * - pityCount >= 59 (lượt 60 - Hard Pity): 100% (1) chắc chắn nổ 1 trong 2 món Huyền Thoại
 */
export function getLegendaryRate(pityCount: number): number {
  const safePity = Number.isFinite(pityCount) ? Math.floor(pityCount) : 0;
  if (safePity >= HARD_PITY_MAX - 1) {
    return 1;
  }
  if (safePity < SOFT_PITY_START - 1) {
    return BASE_LEGENDARY_RATE;
  }
  const softSteps = safePity - (SOFT_PITY_START - 2);
  return Number(
    Math.min(1, BASE_LEGENDARY_RATE + softSteps * SOFT_PITY_STEP).toFixed(4)
  );
}

export function rollSingleRarity(
  pityCount: number,
  forceAtLeastAdvanced: boolean,
  rng: () => number
): GachaRarity {
  const legendaryRate = getLegendaryRate(pityCount);
  const r = clampUnit(rng());

  let rarity: GachaRarity;
  if (r < legendaryRate) {
    rarity = 'legendary';
  } else if (r < legendaryRate + EPIC_BASE_RATE) {
    rarity = 'epic';
  } else if (r < legendaryRate + EPIC_BASE_RATE + ADVANCED_BASE_RATE) {
    rarity = 'advanced';
  } else if (
    r <
    legendaryRate + EPIC_BASE_RATE + ADVANCED_BASE_RATE + INTERMEDIATE_BASE_RATE
  ) {
    rarity = 'intermediate';
  } else {
    rarity = 'basic';
  }

  if (
    forceAtLeastAdvanced &&
    (rarity === 'basic' || rarity === 'intermediate')
  ) {
    return 'advanced';
  }
  return rarity;
}

let cachedPoolByRarity: Record<GachaRarity, GachaCatalogItem[]> | null = null;

function getPoolByRarityMap(): Record<GachaRarity, GachaCatalogItem[]> {
  if (cachedPoolByRarity) return cachedPoolByRarity;
  const catalog = Array.isArray(GACHA_CATALOG_300) ? GACHA_CATALOG_300 : [];
  const pools: Record<GachaRarity, GachaCatalogItem[]> = {
    basic: catalog.filter((item) => item.rarity === 'basic'),
    intermediate: catalog.filter((item) => item.rarity === 'intermediate'),
    advanced: catalog.filter((item) => item.rarity === 'advanced'),
    epic: catalog.filter((item) => item.rarity === 'epic'),
    legendary: catalog.filter((item) => item.rarity === 'legendary'),
  };
  if (catalog.length > 0) {
    cachedPoolByRarity = pools;
  }
  return pools;
}

export function getGachaPoolByRarity(rarity: GachaRarity): GachaCatalogItem[] {
  return getPoolByRarityMap()[rarity] ?? [];
}

/**
 * Thực thi lượt triệu hồi x1 hoặc x10 từ kho 300 vật phẩm (thuần hàm, không mutate state đầu vào).
 */
export function executeGachaPull(
  state: HeroSaveState,
  count: 1 | 10,
  payment: 'ticket' | 'gold',
  rng: () => number = Math.random
): GachaPullOutcome {
  const currentTickets = Math.max(0, state.summonTickets ?? 0);
  const goldCost = count === 10 ? TEN_PULL_GOLD_COST : SINGLE_PULL_GOLD_COST;

  if (payment === 'ticket' && currentTickets < count) {
    return {
      ok: false,
      error: `Không đủ Cuộn Triệu Hồi! Cần ${count} cuộn (hiện có ${currentTickets}).`,
      nextState: state,
      results: [],
      highestRarity: 'basic',
    };
  }

  if (payment === 'gold' && state.gold < goldCost) {
    return {
      ok: false,
      error: `Không đủ Vàng! Cần ${goldCost} Vàng (hiện có ${state.gold}).`,
      nextState: state,
      results: [],
      highestRarity: 'basic',
    };
  }

  const nextTickets =
    payment === 'ticket' ? currentTickets - count : currentTickets;
  const nextGold = payment === 'gold' ? state.gold - goldCost : state.gold;
  let nextRuneShards = state.runeShards;
  let nextPity = Math.max(0, state.gachaPityCount ?? 0);
  const nextInventory: GearItem[] = [...state.inventory];
  const discoveredSet = new Set<string>(
    normalizeDiscoveredItemIds(state.discoveredItemIds, state.inventory)
  );
  const nextDuplicateCounts: Partial<Record<GachaRarity, number>> = {
    ...(state.gachaDuplicateCounts ?? {}),
  };
  const newHistoryEntries: GachaHistoryEntry[] = [];
  const results: GachaPullResultItem[] = [];

  let highestRarity: GachaRarity = 'basic';
  let hasAtLeastAdvancedInBatch = false;
  const nowBase = Date.now();

  for (let i = 0; i < count; i += 1) {
    const forceAtLeastAdvanced =
      count === 10 && i === 9 && !hasAtLeastAdvancedInBatch;
    const rarity = rollSingleRarity(nextPity, forceAtLeastAdvanced, rng);

    if (rarity === 'legendary') {
      nextPity = 0;
    } else {
      nextPity += 1;
    }

    if (RARITY_RANK[rarity] >= RARITY_RANK.advanced) {
      hasAtLeastAdvancedInBatch = true;
    }
    if (RARITY_RANK[rarity] > RARITY_RANK[highestRarity]) {
      highestRarity = rarity;
    }

    const pool = getGachaPoolByRarity(rarity);
    const picked = pickFromArray(pool, rng);
    const pullId = nextPullId('gacha');

    const wasDiscovered = discoveredSet.has(picked.id);
    discoveredSet.add(picked.id);
    const isNewlyDiscovered = !wasDiscovered;

    const alreadyOwned = nextInventory.some((g) => g.id === picked.id);

    let resultItem: GachaPullResultItem;
    if (alreadyOwned) {
      const shards = DUPLICATE_SHARDS_REWARD[rarity];
      nextRuneShards += shards;
      nextDuplicateCounts[rarity] = (nextDuplicateCounts[rarity] ?? 0) + 1;
      resultItem = {
        id: pullId,
        rarity,
        rewardType: 'gear',
        itemId: picked.id,
        nameVi: picked.nameVi,
        subtitleVi: `Trùng · +1 Phôi Hợp Thành & +${shards} Mảnh Cổ Ngữ`,
        gear: picked,
        isDuplicate: true,
        isNewlyDiscovered,
        duplicateShards: shards,
      };
    } else {
      const forgedGear = ensureForgeFields({ ...picked });
      nextInventory.push(forgedGear);
      resultItem = {
        id: pullId,
        rarity,
        rewardType: 'gear',
        itemId: forgedGear.id,
        nameVi: forgedGear.nameVi,
        subtitleVi: forgedGear.perkLabelVi,
        gear: forgedGear,
        isDuplicate: false,
        isNewlyDiscovered,
        duplicateShards: 0,
      };
    }

    results.push(resultItem);
    newHistoryEntries.unshift({
      id: pullId,
      timestamp: nowBase + i,
      rarity: resultItem.rarity,
      rewardType: resultItem.rewardType,
      itemId: resultItem.itemId,
      nameVi: resultItem.nameVi,
      isDuplicate: resultItem.isDuplicate,
      duplicateShards:
        resultItem.duplicateShards > 0 ? resultItem.duplicateShards : undefined,
    });
  }

  const prevHistory = state.gachaHistory ?? [];
  const nextHistory = [...newHistoryEntries, ...prevHistory].slice(
    0,
    MAX_GACHA_HISTORY
  );

  const nextState: HeroSaveState = {
    ...state,
    gold: nextGold,
    runeShards: nextRuneShards,
    inventory: nextInventory,
    summonTickets: nextTickets,
    gachaPityCount: nextPity,
    gachaTotalPulls: (state.gachaTotalPulls ?? 0) + count,
    gachaHistory: nextHistory,
    discoveredItemIds: Array.from(discoveredSet),
    gachaDuplicateCounts: nextDuplicateCounts,
  };

  return {
    ok: true,
    nextState,
    results,
    highestRarity,
  };
}

function getSurplusInventoryForRarity(
  state: HeroSaveState,
  sourceRarity: GachaRarity
): GearItem[] {
  const equippedIds = new Set(
    Object.values(state.equipped ?? {}).filter((id): id is string => Boolean(id))
  );
  const safeInventory = Array.isArray(state.inventory) ? state.inventory : [];
  return safeInventory
    .filter(
      (item) =>
        item &&
        normalizeGearRarity(item.rarity) === sourceRarity &&
        !equippedIds.has(item.id)
    )
    .sort((a, b) => {
      if (a.upgradeLevel !== b.upgradeLevel) {
        return a.upgradeLevel - b.upgradeLevel;
      }
      const powerA = a.baseAtk + a.baseHp + a.baseDef;
      const powerB = b.baseAtk + b.baseHp + b.baseDef;
      return powerA - powerB;
    });
}

/**
 * Thống kê số lượng món trùng/dư đủ điều kiện Hợp Thành 5→1 theo bậc.
 */
export function getFusionMaterialSummary(
  state: HeroSaveState,
  sourceRarity: GachaRarity
): FusionMaterialSummary {
  const targetRarity = FUSION_NEXT_RARITY[sourceRarity] ?? null;
  const duplicateCount = Math.max(
    0,
    Math.floor(state.gachaDuplicateCounts?.[sourceRarity] ?? 0)
  );
  const surplusInventoryCount = getSurplusInventoryForRarity(
    state,
    sourceRarity
  ).length;
  const totalAvailable = duplicateCount + surplusInventoryCount;

  return {
    sourceRarity,
    targetRarity,
    duplicateCount,
    surplusInventoryCount,
    totalAvailable,
    canFuse: Boolean(targetRarity) && totalAvailable >= FUSION_REQUIRED_COUNT,
  };
}

/**
 * Hợp Thành 5→1: đổi 5 món trùng/dư cùng bậc thành 1 món bậc kế tiếp (tối đa lên Epic).
 * Không bao giờ tiêu thụ trang bị đang mặc và luôn bảo toàn tiến độ Bách Khoa đã mở khóa.
 */
export function executeGachaFusion(
  state: HeroSaveState,
  sourceRarity: GachaRarity,
  rng: () => number = Math.random
): GachaFusionOutcome {
  const targetRarity = FUSION_NEXT_RARITY[sourceRarity];
  if (!targetRarity) {
    return {
      ok: false,
      error: 'Hợp Thành 5→1 chỉ hỗ trợ nâng bậc tối đa lên Sử Thi (Epic).',
      nextState: state,
      consumedDuplicates: 0,
      consumedInventoryIds: [],
    };
  }

  const duplicateCount = Math.max(
    0,
    Math.floor(state.gachaDuplicateCounts?.[sourceRarity] ?? 0)
  );
  const surplusItems = getSurplusInventoryForRarity(state, sourceRarity);
  const totalAvailable = duplicateCount + surplusItems.length;

  if (totalAvailable < FUSION_REQUIRED_COUNT) {
    const label = GACHA_RARITY_META[sourceRarity].labelVi;
    return {
      ok: false,
      error: `Cần đủ ${FUSION_REQUIRED_COUNT} món trùng/dư bậc ${label} để Hợp Thành (hiện có ${totalAvailable}/${FUSION_REQUIRED_COUNT}).`,
      nextState: state,
      consumedDuplicates: 0,
      consumedInventoryIds: [],
    };
  }

  const consumedDuplicates = Math.min(duplicateCount, FUSION_REQUIRED_COUNT);
  const neededFromInventory = FUSION_REQUIRED_COUNT - consumedDuplicates;
  const consumedInventoryIds = surplusItems
    .slice(0, neededFromInventory)
    .map((item) => item.id);
  const removeSet = new Set(consumedInventoryIds);

  const safeInventory = Array.isArray(state.inventory) ? state.inventory : [];
  const nextInventory = safeInventory.filter(
    (item) => item && !removeSet.has(item.id)
  );
  const nextDuplicateCounts: Partial<Record<GachaRarity, number>> = {
    ...(state.gachaDuplicateCounts ?? {}),
    [sourceRarity]: duplicateCount - consumedDuplicates,
  };

  const discoveredSet = new Set<string>(
    normalizeDiscoveredItemIds(state.discoveredItemIds, safeInventory)
  );

  // Ưu tiên món bậc kế tiếp chưa có trong Bách Khoa để phần thưởng Hợp Thành hấp dẫn hơn
  const rawTargetPool = getGachaPoolByRarity(targetRarity);
  const targetPool = Array.isArray(rawTargetPool) ? rawTargetPool : [];
  const undiscoveredTargetPool = targetPool.filter(
    (item) => !discoveredSet.has(item.id)
  );
  const candidatePool =
    undiscoveredTargetPool.length > 0 ? undiscoveredTargetPool : targetPool;
  const craftedTemplate = pickFromArray(candidatePool, rng);

  const wasDiscovered = discoveredSet.has(craftedTemplate.id);
  discoveredSet.add(craftedTemplate.id);
  const isNewlyDiscovered = !wasDiscovered;

  let nextRuneShards = state.runeShards;
  const alreadyOwned = nextInventory.some((g) => g.id === craftedTemplate.id);
  const pullId = nextPullId('fusion');

  let resultItem: GachaPullResultItem;
  if (alreadyOwned) {
    const shards = DUPLICATE_SHARDS_REWARD[targetRarity];
    nextRuneShards += shards;
    nextDuplicateCounts[targetRarity] =
      (nextDuplicateCounts[targetRarity] ?? 0) + 1;
    resultItem = {
      id: pullId,
      rarity: targetRarity,
      rewardType: 'gear',
      itemId: craftedTemplate.id,
      nameVi: craftedTemplate.nameVi,
      subtitleVi: `Hợp Thành 5→1 (Trùng) · +1 Phôi & +${shards} Mảnh Cổ Ngữ`,
      gear: craftedTemplate,
      isDuplicate: true,
      isNewlyDiscovered,
      duplicateShards: shards,
    };
  } else {
    const forgedGear = ensureForgeFields({ ...craftedTemplate });
    nextInventory.push(forgedGear);
    resultItem = {
      id: pullId,
      rarity: targetRarity,
      rewardType: 'gear',
      itemId: forgedGear.id,
      nameVi: forgedGear.nameVi,
      subtitleVi: `Hợp Thành 5→1 · ${forgedGear.perkLabelVi}`,
      gear: forgedGear,
      isDuplicate: false,
      isNewlyDiscovered,
      duplicateShards: 0,
    };
  }

  const historyEntry: GachaHistoryEntry = {
    id: pullId,
    timestamp: Date.now(),
    rarity: targetRarity,
    rewardType: 'gear',
    itemId: craftedTemplate.id,
    nameVi: `[Hợp Thành] ${craftedTemplate.nameVi}`,
    isDuplicate: resultItem.isDuplicate,
    duplicateShards:
      resultItem.duplicateShards > 0 ? resultItem.duplicateShards : undefined,
  };

  const nextState: HeroSaveState = {
    ...state,
    runeShards: nextRuneShards,
    inventory: nextInventory,
    discoveredItemIds: Array.from(discoveredSet),
    gachaDuplicateCounts: nextDuplicateCounts,
    gachaHistory: [historyEntry, ...(state.gachaHistory ?? [])].slice(
      0,
      MAX_GACHA_HISTORY
    ),
  };

  return {
    ok: true,
    nextState,
    resultItem,
    consumedDuplicates,
    consumedInventoryIds,
  };
}

export function getCompanionDefinition(
  companionId?: CompanionId | null
): CompanionDefinition | null {
  if (!companionId) return null;
  return COMPANION_CATALOG.find((c) => c.id === companionId) ?? null;
}

/**
 * Helper tổng hợp toàn bộ nội tại từ Linh Thú Cổ Ngữ đang xuất trận.
 */
export function getEquippedCompanionPerks(
  hero: HeroSaveState
): EquippedCompanionPerks {
  const companion = getCompanionDefinition(hero.equippedCompanion);
  if (!companion) {
    return {
      companion: null,
      heavyAndVoiceBonus: 0,
      critBonus: 0,
      extraParryDodgeSec: 0,
      parryHeal: 0,
      freeHintPerBattle: false,
      extraGoldPercent: 0,
      mistakeShieldPercent: 0,
      extraXpPercent: 0,
    };
  }

  const p = companion.perk;
  const level = Math.max(1, getCompanionLevel(hero, companion.id));
  const mult = getCompanionPassiveMultiplier(level);
  const scaleFloat = (val?: number, digits = 4) =>
    val ? Number((val * mult).toFixed(digits)) : 0;

  return {
    companion,
    heavyAndVoiceBonus: scaleFloat(p.heavyAndVoiceBonus, 4),
    critBonus: scaleFloat(p.critBonus, 4),
    extraParryDodgeSec: scaleFloat(p.extraParryDodgeSec, 2),
    parryHeal: p.parryHeal ? Math.round(p.parryHeal * mult) : 0,
    freeHintPerBattle: Boolean(p.freeHintPerBattle),
    extraGoldPercent: scaleFloat(p.extraGoldPercent, 4),
    mistakeShieldPercent: scaleFloat(p.mistakeShieldPercent, 4),
    extraXpPercent: scaleFloat(p.extraXpPercent, 4),
  };
}
