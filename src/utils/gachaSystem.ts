import { COMPANION_CATALOG, GEAR_CATALOG } from '../data/gameData';
import {
  AFFIX_META,
  GEM_META,
  type GemItem,
  type GemTier,
  type GemType,
} from '../types/forge';
import type {
  CompanionDefinition,
  CompanionId,
  GachaHistoryEntry,
  GearItem,
  GearRarity,
  HeroSaveState,
} from '../types/game';
import { createGem, ensureForgeFields } from './forgeSystem';

export const SINGLE_PULL_GOLD_COST = 120;
export const TEN_PULL_GOLD_COST = 1080;
export const SOFT_PITY_START = 40;
export const HARD_PITY_MAX = 50;
export const MAX_GACHA_HISTORY = 50;

export const BASE_LEGENDARY_RATE = 0.025;
export const SOFT_PITY_STEP = 0.075;
export const EPIC_BASE_RATE = 0.1;
export const RARE_BASE_RATE = 0.25;

export const DUPLICATE_SHARDS_REWARD: Record<'rare' | 'epic' | 'legendary', number> = {
  rare: 4,
  epic: 10,
  legendary: 25,
};

const GEM_TYPES: GemType[] = ['ruby', 'emerald', 'sapphire', 'topaz'];

const RARITY_RANK: Record<GearRarity, number> = {
  common: 0,
  rare: 1,
  epic: 2,
  legendary: 3,
};

export interface GachaPullResultItem {
  id: string;
  rarity: GearRarity;
  rewardType: 'gear' | 'companion' | 'gem' | 'scrolls' | 'shards';
  itemId?: string;
  nameVi: string;
  subtitleVi: string;
  gear?: GearItem;
  companion?: CompanionDefinition;
  gem?: GemItem;
  quantity?: number;
  isDuplicate: boolean;
  duplicateShards: number;
}

export interface GachaPullOutcome {
  ok: boolean;
  error?: string;
  nextState: HeroSaveState;
  results: GachaPullResultItem[];
  highestRarity: GearRarity;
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
 * Tỉ lệ rơi Huyền Thoại theo số lượt bảo hiểm hiện tại (pityCount):
 * - pityCount < 39 (lượt 1..39): 2.5% (0.025)
 * - pityCount >= 39 (từ lượt 40 trở đi - Soft Pity): +7.5% (0.075) mỗi lượt
 * - pityCount >= 49 (lượt 50 - Hard Pity): 100% (1)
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
  return Number(Math.min(1, BASE_LEGENDARY_RATE + softSteps * SOFT_PITY_STEP).toFixed(4));
}

function rollSingleRarity(
  pityCount: number,
  forceAtLeastRare: boolean,
  rng: () => number
): GearRarity {
  const legendaryRate = getLegendaryRate(pityCount);
  const r = clampUnit(rng());

  let rarity: GearRarity;
  if (r < legendaryRate) {
    rarity = 'legendary';
  } else if (r < legendaryRate + EPIC_BASE_RATE) {
    rarity = 'epic';
  } else if (r < legendaryRate + EPIC_BASE_RATE + RARE_BASE_RATE) {
    rarity = 'rare';
  } else {
    rarity = 'common';
  }

  if (forceAtLeastRare && rarity === 'common') {
    return 'rare';
  }
  return rarity;
}

type PoolCandidate =
  | { kind: 'gear'; item: GearItem }
  | { kind: 'companion'; item: CompanionDefinition }
  | { kind: 'gem'; tier: GemTier }
  | { kind: 'scrolls'; quantity: number }
  | { kind: 'shards'; quantity: number };

function buildPoolForRarity(rarity: GearRarity): PoolCandidate[] {
  if (rarity === 'legendary') {
    const gears = GEAR_CATALOG.filter((g) => g.rarity === 'legendary').map(
      (item): PoolCandidate => ({ kind: 'gear', item })
    );
    const companions = COMPANION_CATALOG.filter((c) => c.rarity === 'legendary').map(
      (item): PoolCandidate => ({ kind: 'companion', item })
    );
    return [...gears, ...companions];
  }

  if (rarity === 'epic') {
    const gears = GEAR_CATALOG.filter((g) => g.rarity === 'epic').map(
      (item): PoolCandidate => ({ kind: 'gear', item })
    );
    const companions = COMPANION_CATALOG.filter((c) => c.rarity === 'epic').map(
      (item): PoolCandidate => ({ kind: 'companion', item })
    );
    return [...gears, ...companions, { kind: 'gem', tier: 3 }];
  }

  if (rarity === 'rare') {
    const gears = GEAR_CATALOG.filter((g) => g.rarity === 'rare').map(
      (item): PoolCandidate => ({ kind: 'gear', item })
    );
    const companions = COMPANION_CATALOG.filter((c) => c.rarity === 'rare').map(
      (item): PoolCandidate => ({ kind: 'companion', item })
    );
    return [...gears, ...companions, { kind: 'gem', tier: 2 }];
  }

  return [
    { kind: 'gem', tier: 1 },
    { kind: 'scrolls', quantity: 2 },
    { kind: 'shards', quantity: 3 },
  ];
}

/**
 * Thực thi lượt triệu hồi x1 hoặc x10 (thuần hàm, không mutate state đầu vào).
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
      highestRarity: 'common',
    };
  }

  if (payment === 'gold' && state.gold < goldCost) {
    return {
      ok: false,
      error: `Không đủ Vàng! Cần ${goldCost} Vàng (hiện có ${state.gold}).`,
      nextState: state,
      results: [],
      highestRarity: 'common',
    };
  }

  let nextTickets = payment === 'ticket' ? currentTickets - count : currentTickets;
  let nextGold = payment === 'gold' ? state.gold - goldCost : state.gold;
  let nextRuneShards = state.runeShards;
  let nextHintScrolls = state.hintScrolls;
  let nextPity = Math.max(0, state.gachaPityCount ?? 0);
  const nextInventory: GearItem[] = [...state.inventory];
  const nextGems: GemItem[] = [...(state.gems ?? [])];
  const nextOwnedCompanions: CompanionId[] = [...(state.ownedCompanions ?? [])];
  const newHistoryEntries: GachaHistoryEntry[] = [];
  const results: GachaPullResultItem[] = [];

  let highestRarity: GearRarity = 'common';
  let hasAtLeastRareInBatch = false;
  const nowBase = Date.now();

  for (let i = 0; i < count; i += 1) {
    const forceAtLeastRare = count === 10 && i === 9 && !hasAtLeastRareInBatch;
    const rarity = rollSingleRarity(nextPity, forceAtLeastRare, rng);

    if (rarity === 'legendary') {
      nextPity = 0;
    } else {
      nextPity += 1;
    }

    if (rarity !== 'common') {
      hasAtLeastRareInBatch = true;
    }
    if (RARITY_RANK[rarity] > RARITY_RANK[highestRarity]) {
      highestRarity = rarity;
    }

    const pool = buildPoolForRarity(rarity);
    const picked = pickFromArray(pool, rng);
    const pullId = nextPullId('gacha');

    let resultItem: GachaPullResultItem;

    if (picked.kind === 'gear') {
      const alreadyOwned = nextInventory.some((g) => g.id === picked.item.id);
      const dupRarity: 'rare' | 'epic' | 'legendary' =
        picked.item.rarity === 'legendary'
          ? 'legendary'
          : picked.item.rarity === 'epic'
            ? 'epic'
            : 'rare';

      if (alreadyOwned) {
        const shards = DUPLICATE_SHARDS_REWARD[dupRarity];
        nextRuneShards += shards;
        resultItem = {
          id: pullId,
          rarity,
          rewardType: 'gear',
          itemId: picked.item.id,
          nameVi: picked.item.nameVi,
          subtitleVi: `Trang bị · Tách trùng +${shards} Mảnh Cổ Ngữ`,
          gear: picked.item,
          isDuplicate: true,
          duplicateShards: shards,
        };
      } else {
        const forgedGear = ensureForgeFields({ ...picked.item });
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
          duplicateShards: 0,
        };
      }
    } else if (picked.kind === 'companion') {
      const alreadyOwned = nextOwnedCompanions.includes(picked.item.id);
      if (alreadyOwned) {
        const shards = DUPLICATE_SHARDS_REWARD[picked.item.rarity];
        nextRuneShards += shards;
        resultItem = {
          id: pullId,
          rarity,
          rewardType: 'companion',
          itemId: picked.item.id,
          nameVi: picked.item.nameVi,
          subtitleVi: `Linh Thú · Tách trùng +${shards} Mảnh Cổ Ngữ`,
          companion: picked.item,
          isDuplicate: true,
          duplicateShards: shards,
        };
      } else {
        nextOwnedCompanions.push(picked.item.id);
        resultItem = {
          id: pullId,
          rarity,
          rewardType: 'companion',
          itemId: picked.item.id,
          nameVi: picked.item.nameVi,
          subtitleVi: picked.item.perkLabelVi,
          companion: picked.item,
          isDuplicate: false,
          duplicateShards: 0,
        };
      }
    } else if (picked.kind === 'gem') {
      const gemType = pickFromArray(GEM_TYPES, rng);
      const gem = createGem(gemType, picked.tier);
      nextGems.push(gem);
      const meta = GEM_META[gemType];
      const affixMeta = AFFIX_META[meta.stat];
      const gemVal = meta.tierValues[picked.tier];
      resultItem = {
        id: pullId,
        rarity,
        rewardType: 'gem',
        itemId: gem.id,
        nameVi: `${meta.name} Cấp ${picked.tier}`,
        subtitleVi: `Ngọc Khảm · +${gemVal}${affixMeta.suffix} ${affixMeta.label}`,
        gem,
        isDuplicate: false,
        duplicateShards: 0,
      };
    } else if (picked.kind === 'scrolls') {
      nextHintScrolls += picked.quantity;
      resultItem = {
        id: pullId,
        rarity,
        rewardType: 'scrolls',
        nameVi: `+${picked.quantity} Cuộn Gợi Ý`,
        subtitleVi: 'Vật phẩm hỗ trợ trong chiến đấu',
        quantity: picked.quantity,
        isDuplicate: false,
        duplicateShards: 0,
      };
    } else {
      nextRuneShards += picked.quantity;
      resultItem = {
        id: pullId,
        rarity,
        rewardType: 'shards',
        nameVi: `+${picked.quantity} Mảnh Cổ Ngữ`,
        subtitleVi: 'Nguyên liệu cường hóa & tẩy dòng Lò Rèn',
        quantity: picked.quantity,
        isDuplicate: false,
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
      duplicateShards: resultItem.duplicateShards > 0 ? resultItem.duplicateShards : undefined,
      quantity: resultItem.quantity,
    });
  }

  const prevHistory = state.gachaHistory ?? [];
  const nextHistory = [...newHistoryEntries, ...prevHistory].slice(0, MAX_GACHA_HISTORY);

  const nextState: HeroSaveState = {
    ...state,
    gold: nextGold,
    runeShards: nextRuneShards,
    hintScrolls: nextHintScrolls,
    inventory: nextInventory,
    gems: nextGems,
    summonTickets: nextTickets,
    gachaPityCount: nextPity,
    gachaTotalPulls: (state.gachaTotalPulls ?? 0) + count,
    ownedCompanions: nextOwnedCompanions,
    gachaHistory: nextHistory,
  };

  return {
    ok: true,
    nextState,
    results,
    highestRarity,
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
  return {
    companion,
    heavyAndVoiceBonus: p.heavyAndVoiceBonus ?? 0,
    critBonus: p.critBonus ?? 0,
    extraParryDodgeSec: p.extraParryDodgeSec ?? 0,
    parryHeal: p.parryHeal ?? 0,
    freeHintPerBattle: Boolean(p.freeHintPerBattle),
    extraGoldPercent: p.extraGoldPercent ?? 0,
    mistakeShieldPercent: p.mistakeShieldPercent ?? 0,
    extraXpPercent: p.extraXpPercent ?? 0,
  };
}
