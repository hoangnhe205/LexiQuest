import {
  AFFIX_META,
  AffixStatKey,
  EquipmentAffix,
  ForgeStatBonuses,
  ForgeableEquipment,
  GEM_META,
  GemItem,
  GemTier,
  GemType,
  RarityTier,
} from '../types/forge';

const STAT_KEYS = Object.keys(AFFIX_META) as AffixStatKey[];

const TIER_MULTIPLIER: Record<RarityTier, number> = {
  common: 0.45,
  basic: 0.45,
  intermediate: 0.58,
  rare: 0.7,
  advanced: 0.72,
  epic: 0.9,
  legendary: 1.15,
};

let uidCounter = 0;

function createUid(prefix: string): string {
  uidCounter += 1;
  return `${prefix}_${Date.now().toString(36)}_${uidCounter.toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
}

function rollRarityTier(): RarityTier {
  const r = Math.random();
  if (r < 0.08) return 'legendary'; // 8%
  if (r < 0.28) return 'epic';      // 20%
  if (r < 0.62) return 'rare';      // 34%
  return 'common';                  // 38%
}

export function createRandomAffix(excludeStats: AffixStatKey[] = []): EquipmentAffix {
  const candidates = STAT_KEYS.filter((k) => !excludeStats.includes(k));
  const pool = candidates.length > 0 ? candidates : STAT_KEYS;
  const stat = pool[Math.floor(Math.random() * pool.length)];
  const tier = rollRarityTier();
  const meta = AFFIX_META[stat];

  const ratio = TIER_MULTIPLIER[tier];
  const raw = meta.baseMin + (meta.baseMax - meta.baseMin) * ratio * (0.85 + Math.random() * 0.25);
  const value = meta.isFloat ? Number(raw.toFixed(1)) : Math.max(1, Math.round(raw));

  return {
    id: createUid('affix'),
    stat,
    value,
    tier,
    locked: false,
  };
}

/**
 * Tương thích ngược: Khởi tạo sẵn 3 dòng phụ và 2 ổ khảm cho trang bị từ bản save cũ
 */
export function ensureForgeFields<T extends ForgeableEquipment>(item: T): T {
  const defaultMaxSockets =
    item.rarity === 'legendary' || item.rarity === 'epic' ? 3 : 2;
  const maxSockets = Math.max(
    item.maxSockets ?? 0,
    defaultMaxSockets,
    item.sockets?.length ?? 0
  );
  const sockets: (GemItem | null)[] = Array.from({ length: maxSockets }, (_, idx) => {
    return item.sockets?.[idx] ?? null;
  });

  let affixes = item.affixes;
  if (!affixes || affixes.length === 0) {
    const used: AffixStatKey[] = [];
    affixes = Array.from({ length: 3 }, () => {
      const next = createRandomAffix(used);
      used.push(next.stat);
      return next;
    });
  }

  return {
    ...item,
    maxSockets,
    sockets,
    affixes,
  };
}

/**
 * Tính chi phí Tẩy Dòng (tăng theo số dòng đang khóa)
 */
export function getReforgeCost(affixes: EquipmentAffix[]): { gold: number; shards: number } {
  const lockedCount = affixes.filter((a) => a.locked).length;
  return {
    gold: 120 + lockedCount * 150,
    shards: 1 + lockedCount * 2,
  };
}

/**
 * Sinh bộ dòng mới nhưng giữ nguyên các dòng đã khóa
 */
export function rollReforgedAffixes(currentAffixes: EquipmentAffix[]): EquipmentAffix[] {
  const lockedStats = currentAffixes.filter((a) => a.locked).map((a) => a.stat);
  const usedStats: AffixStatKey[] = [...lockedStats];

  return currentAffixes.map((affix) => {
    if (affix.locked) return { ...affix };
    const rolled = createRandomAffix(usedStats);
    usedStats.push(rolled.stat);
    return rolled;
  });
}

/**
 * Tạo ngọc thưởng sau trận đấu / Tháp Vô Tận
 */
export function createGem(type: GemType, tier: GemTier = 1): GemItem {
  return {
    id: createUid('gem'),
    type,
    tier,
  };
}

export function getFuseCost(currentTier: GemTier): number {
  return currentTier * 150;
}

export function getUnsocketCost(tier: GemTier): number {
  return tier * 60;
}

/**
 * Ghép 3 viên ngọc cùng loại & cùng cấp thành 1 viên cấp cao hơn (tối đa cấp 5)
 */
export function fuseThreeGems(
  inventory: GemItem[],
  type: GemType,
  tier: GemTier
): { ok: boolean; nextInventory: GemItem[]; createdGem?: GemItem; error?: string } {
  if (tier >= 5) {
    return { ok: false, nextInventory: inventory, error: 'Ngọc đã đạt cấp tối đa (Cấp 5).' };
  }

  const matchingIds = inventory
    .filter((g) => g.type === type && g.tier === tier)
    .slice(0, 3)
    .map((g) => g.id);

  if (matchingIds.length < 3) {
    return { ok: false, nextInventory: inventory, error: 'Cần đủ 3 viên ngọc cùng loại và cùng cấp.' };
  }

  const removeSet = new Set(matchingIds);
  const createdGem = createGem(type, (tier + 1) as GemTier);
  const nextInventory = [...inventory.filter((g) => !removeSet.has(g.id)), createdGem];

  return { ok: true, nextInventory, createdGem };
}

/**
 * Cộng dồn toàn bộ chỉ số từ Dòng Phụ + Ngọc Khảm trên các trang bị đang mặc
 */
export function computeForgeBonuses(equippedItems: ForgeableEquipment[]): ForgeStatBonuses {
  const totals: ForgeStatBonuses = {
    atk: 0,
    maxHp: 0,
    def: 0,
    critRate: 0,
    critDmg: 0,
    parryTime: 0,
    goldBonus: 0,
    xpBonus: 0,
  };

  for (const rawItem of equippedItems) {
    if (!rawItem) continue;

    if (rawItem.affixes) {
      for (const affix of rawItem.affixes) {
        if (!affix || !(affix.stat in totals) || typeof affix.value !== 'number') continue;
        totals[affix.stat] += affix.value;
      }
    }

    if (rawItem.sockets) {
      for (const gem of rawItem.sockets) {
        if (!gem) continue;
        const meta = GEM_META[gem.type];
        if (!meta) continue;
        const tierVal = meta.tierValues[gem.tier];
        if (typeof tierVal === 'number') {
          totals[meta.stat] += tierVal;
        }
      }
    }
  }

  totals.parryTime = Number(totals.parryTime.toFixed(1));
  return totals;
}
const GEM_TYPES: GemType[] = ['ruby', 'emerald', 'sapphire', 'topaz'];

/**
 * Quay tỷ lệ rơi Ngọc sau mỗi trận thắng (Boss, Tinh Anh, Quái thường hoặc Tháp Vô Tận)
 */
export function rollBattleGemDrop(options: {
  encounterKind?: string;
  towerFloor?: number | null;
}): { gem: GemItem; labelVi: string } | null {
  const { encounterKind = 'normal', towerFloor = null } = options;

  if (encounterKind === 'tutorial') return null;

  let dropChance = 0.15;
  let tier: GemTier = 1;

  if (towerFloor && towerFloor > 0) {
    const isMilestoneFloor =
      towerFloor % 3 === 0 || towerFloor % 5 === 0 || encounterKind === 'boss';
    dropChance = isMilestoneFloor ? 1 : 0.35;

    const rollTier = Math.random();
    if (towerFloor >= 20 && rollTier < 0.15) {
      tier = 3;
    } else if (towerFloor >= 10 && rollTier < 0.4) {
      tier = 2;
    }
  } else if (encounterKind === 'boss') {
    dropChance = 1;
    tier = Math.random() < 0.2 ? 2 : 1;
  } else if (encounterKind === 'elite' || encounterKind === 'shadow_mimic') {
    dropChance = 0.45;
    tier = 1;
  }

  if (Math.random() >= dropChance) return null;

  const type = GEM_TYPES[Math.floor(Math.random() * GEM_TYPES.length)];
  const gem = createGem(type, tier);
  const meta = GEM_META[type];

  return {
    gem,
    labelVi: `${meta.name} Cấp ${tier}`,
  };
}