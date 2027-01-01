import { normalizeGearRarity } from '../types/game';
import type { StorageLike } from './desktopRuntime';
import type { ChallengeTierId } from './parallelElo';
import type { CombatStance } from './tacticalCombatEngine';

export const AFFIX_OVERRIDES_STORAGE_KEY = 'lexiquest_affix_overrides_v1';

export type MechanicalAffixId =
  | 'focus_shield'
  | 'lock_mana'
  | 'guard_riposte'
  | 'assault_execution'
  | 'flow_surge'
  | 'bounty_hunter'
  | 'fluency_crit'
  | 'purify_ward'
  | 'live_mana_amp'
  | 'elo_scholar'
  | 'morpheme_alchemist'
  | 'radical_pyromancer'
  | 'deduction_savant'
  | 'tone_resonance'
  | 'celestial_ink';

export type MechanicalAffixGroup = 'focus' | 'locks' | 'stance' | 'meta';

export interface MechanicalAffixDefinition {
  id: MechanicalAffixId;
  group: MechanicalAffixGroup;
  nameVi: string;
  nameEn: string;
  shortDescVi: string;
  shortDescEn: string;
  accentColor: string;
  icon: string;
}

export const MECHANICAL_AFFIX_IDS: readonly MechanicalAffixId[] = [
  'focus_shield',
  'lock_mana',
  'guard_riposte',
  'assault_execution',
  'flow_surge',
  'bounty_hunter',
  'fluency_crit',
  'purify_ward',
  'live_mana_amp',
  'elo_scholar',
  'morpheme_alchemist',
  'radical_pyromancer',
  'deduction_savant',
  'tone_resonance',
  'celestial_ink',
];

export const MECHANICAL_AFFIX_CATALOG: Record<
  MechanicalAffixId,
  MechanicalAffixDefinition
> = {
  focus_shield: {
    id: 'focus_shield',
    group: 'focus',
    nameVi: 'Ấn Tĩnh Tâm',
    nameEn: 'Focus Ward',
    shortDescVi: 'Kéo Thanh Nhịp về vùng Xanh Ngọc tạo Khiên 8% HP tối đa.',
    shortDescEn: 'Pulling Focus Gauge into Sweet Spot grants an 8% Max HP Shield.',
    accentColor: '#34d399',
    icon: '🛡️',
  },
  lock_mana: {
    id: 'lock_mana',
    group: 'locks',
    nameVi: 'Ấn Phá Khóa',
    nameEn: 'Lock Siphon',
    shortDescVi: 'Phá Khóa Chiêu thành công rơi thêm +1 Live Mana (tối đa 3).',
    shortDescEn: 'Breaking a Skill Lock grants +1 Live Mana (max 3).',
    accentColor: '#38bdf8',
    icon: '🔓',
  },
  guard_riposte: {
    id: 'guard_riposte',
    group: 'stance',
    nameVi: 'Ấn Phản Hỏa',
    nameEn: 'Guard Riposte',
    shortDescVi: 'Parry thành công ở Thế Thủ phản thêm +20% ST + Đốt 2 lượt.',
    shortDescEn: 'Guard Parry reflects +20% counter DMG + Burn for 2 turns.',
    accentColor: '#fb923c',
    icon: '🔥',
  },
  assault_execution: {
    id: 'assault_execution',
    group: 'stance',
    nameVi: 'Ấn Hành Quyết',
    nameEn: 'Assault Execution',
    shortDescVi: 'Ở Thế Công đánh mục tiêu dưới 35% HP tăng thêm +25% ST.',
    shortDescEn: 'Assault hits on targets below 35% HP deal +25% DMG.',
    accentColor: '#f43f5e',
    icon: '⚔️',
  },
  flow_surge: {
    id: 'flow_surge',
    group: 'stance',
    nameVi: 'Ấn Tuôn Trào',
    nameEn: 'Flow Surge',
    shortDescVi: 'Khi kích hoạt Thế Dòng Chảy hồi 10% HP và +15 Nộ.',
    shortDescEn: 'Activating Flow Stance heals 10% Max HP and +15 Rage.',
    accentColor: '#a78bfa',
    icon: '✨',
  },
  bounty_hunter: {
    id: 'bounty_hunter',
    group: 'meta',
    nameVi: 'Ấn Thợ Săn Hào Quang',
    nameEn: 'Bounty Hunter',
    shortDescVi: 'Hạ Quái Hào Quang Vàng (FSRS Bounty) nhận thêm +35% Vàng & Mảnh.',
    shortDescEn: 'Defeating an FSRS Bounty monster grants +35% Gold & Shards.',
    accentColor: '#fbbf24',
    icon: '👑',
  },
  fluency_crit: {
    id: 'fluency_crit',
    group: 'focus',
    nameVi: 'Ấn Mạch Ngữ',
    nameEn: 'Fluency Crit',
    shortDescVi: 'Chuỗi đúng liên tiếp ≥ 3 tăng thêm +15% tỷ lệ Chí Mạng.',
    shortDescEn: 'Answer streak ≥ 3 grants +15% Critical Rate.',
    accentColor: '#facc15',
    icon: '⚡',
  },
  purify_ward: {
    id: 'purify_ward',
    group: 'meta',
    nameVi: 'Ấn Hộ Tịnh',
    nameEn: 'Purify Ward',
    shortDescVi: 'Thanh tẩy Bom Ký Ức / Quái Bị Nguyền tạo Khiên 12% HP tối đa.',
    shortDescEn: 'Purifying a Memory Bomb / Cursed foe grants a 12% Max HP Shield.',
    accentColor: '#22d3ee',
    icon: '💠',
  },
  live_mana_amp: {
    id: 'live_mana_amp',
    group: 'locks',
    nameVi: 'Ấn Khuếch Đại Mana',
    nameEn: 'Mana Amplifier',
    shortDescVi: 'Mỗi viên Live Mana hấp thụ cộng thêm +8% sát thương.',
    shortDescEn: 'Each consumed Live Mana adds +8% bonus damage.',
    accentColor: '#60a5fa',
    icon: '💎',
  },
  elo_scholar: {
    id: 'elo_scholar',
    group: 'meta',
    nameVi: 'Ấn Học Giả Tinh Anh',
    nameEn: 'Elo Scholar',
    shortDescVi: 'Ở Cấp Thử Thách Tập Trung / Tinh Anh nhận thêm +20% EXP.',
    shortDescEn: 'Focused / Master Challenge Tiers grant +20% bonus EXP.',
    accentColor: '#c084fc',
    icon: '🎓',
  },
  morpheme_alchemist: {
    id: 'morpheme_alchemist',
    group: 'locks',
    nameVi: 'Ấn Giả Kim Hình Vị',
    nameEn: 'Morpheme Alchemist',
    shortDescVi: 'Đúc thành công công thức Hình Vị 3 mảnh nhận +1 Live Mana & +15% hiệu lực.',
    shortDescEn: '3-part Morpheme Forge crafts grant +1 Live Mana & +15% potency.',
    accentColor: '#34d399',
    icon: '⚗️',
  },
  radical_pyromancer: {
    id: 'radical_pyromancer',
    group: 'focus',
    nameVi: 'Ấn Hỏa Bộ Thủ',
    nameEn: 'Radical Pyromancer',
    shortDescVi: 'Hợp thành Bộ Thủ 3 mảnh hoặc Tách Giáp thành công gây thêm Đốt 2 lượt.',
    shortDescEn: '3-radical fusion or armor deconstruction inflicts Burn for 2 turns.',
    accentColor: '#fb7185',
    icon: '🀄',
  },
  deduction_savant: {
    id: 'deduction_savant',
    group: 'meta',
    nameVi: 'Ấn Thám Tử Cổ Ngữ',
    nameEn: 'Deduction Savant',
    shortDescVi: 'Giải mã Cloze Khóa Bộ Ba ngay lượt thử đầu thưởng +25% Vàng & +15 điểm ngày.',
    shortDescEn: 'First-try Rule-of-Three Cloze solve grants +25% Gold & +15 Daily pts.',
    accentColor: '#fbbf24',
    icon: '🔍',
  },
  tone_resonance: {
    id: 'tone_resonance',
    group: 'locks',
    nameVi: 'Ấn Cộng Hưởng Thanh Điệu',
    nameEn: 'Tone Resonance',
    shortDescVi: 'Chính xác Kiếm Khí Thanh Điệu hoặc chuỗi 3 Cặp Tối Thiểu phá thêm 1 Khóa Chiêu và kéo Focus về vùng Xanh Ngọc.',
    shortDescEn: 'Accurate Tone-Contour Blade or 3 Minimal Pairs streak breaks +1 Skill Lock and pulls Focus into Sweet Spot.',
    accentColor: '#2dd4bf',
    icon: '🎵',
  },
  celestial_ink: {
    id: 'celestial_ink',
    group: 'focus',
    nameVi: 'Ấn Thiên Mặc',
    nameEn: 'Celestial Ink',
    shortDescVi: 'Hoàn thành ấn ký Bút Pháp hoàn mỹ (0 lỗi nét) hoàn lại 1 Bình Mực và +30% ST Chí Mạng.',
    shortDescEn: 'Perfect Celestial Brush seal (0 mistakes) refunds 1 Ink Bottle and adds +30% Crit DMG.',
    accentColor: '#f472b6',
    icon: '🖌️',
  },
};

export interface AffixOverrideStore {
  overrides: Record<string, MechanicalAffixId>;
  rerollCounts: Record<string, number>;
}

export type CombatAffixEvent =
  | { type: 'focus_entered_sweet'; heroMaxHp: number }
  | { type: 'skill_lock_broken'; locksBrokenCount: number }
  | { type: 'guard_parry'; stance: CombatStance }
  | {
      type: 'attack_calc';
      stance: CombatStance;
      enemyHpRatio: number;
      comboStreak: number;
      consumedLiveMana: number;
    }
  | { type: 'flow_activated'; heroMaxHp: number }
  | { type: 'purify_cursed'; heroMaxHp: number }
  | {
      type: 'battle_reward';
      isBountyMonster: boolean;
      challengeTier: ChallengeTierId;
    }
  | { type: 'morpheme_craft'; partCount: number }
  | { type: 'radical_fusion'; partCount: number; isDeconstruction?: boolean }
  | { type: 'cloze_solved'; firstTry: boolean }
  | { type: 'tone_blade_hit'; matched: boolean; minimalPairStreak?: number }
  | { type: 'celestial_brush_complete'; perfectSeal: boolean };

export interface ComputedAffixBonuses {
  shieldHp: number;
  healHp: number;
  rageBonus: number;
  extraLiveMana: number;
  riposteDamageBonus: number;
  burnTurns: number;
  damageMultiplier: number;
  critRateBonus: number;
  extraGoldPct: number;
  extraShardsPct: number;
  extraXpPct: number;
  extraDailyPoints: number;
  extraLockBreaks: number;
  pullFocusToSweetSpot: boolean;
  inkBottleRefund: number;
  critDamageBonus: number;
  triggeredAffixIds: MechanicalAffixId[];
  triggeredLogs: string[];
}

function fnv1aHash(input: string): number {
  let hash = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function isValidAffixId(val: unknown): val is MechanicalAffixId {
  return (
    typeof val === 'string' &&
    (MECHANICAL_AFFIX_IDS as readonly string[]).includes(val)
  );
}

/**
 * Only Tier 3+ Gacha/Equipment items (Cao Cấp / Sử Thi / Huyền Thoại) carry Mechanical Affixes.
 */
export function isEligibleForMechanicalAffix(rarity?: string | null): boolean {
  const normalized = normalizeGearRarity(rarity);
  return normalized === 'advanced' || normalized === 'epic' || normalized === 'legendary';
}

export function createEmptyAffixOverrideStore(): AffixOverrideStore {
  return {
    overrides: {},
    rerollCounts: {},
  };
}

export function normalizeAffixOverrideStore(raw: unknown): AffixOverrideStore {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return createEmptyAffixOverrideStore();
  }
  const obj = raw as Record<string, unknown>;
  const overrides: Record<string, MechanicalAffixId> = {};
  const rerollCounts: Record<string, number> = {};

  if (obj.overrides && typeof obj.overrides === 'object' && !Array.isArray(obj.overrides)) {
    for (const [itemId, affixId] of Object.entries(obj.overrides as Record<string, unknown>)) {
      if (itemId && isValidAffixId(affixId)) {
        overrides[itemId] = affixId;
      }
    }
  }
  if (obj.rerollCounts && typeof obj.rerollCounts === 'object' && !Array.isArray(obj.rerollCounts)) {
    for (const [itemId, count] of Object.entries(obj.rerollCounts as Record<string, unknown>)) {
      if (itemId && typeof count === 'number' && Number.isFinite(count) && count >= 0) {
        rerollCounts[itemId] = Math.floor(count);
      }
    }
  }
  return { overrides, rerollCounts };
}

function resolveStorage(storage?: StorageLike | null): StorageLike | null {
  if (storage !== undefined) return storage;
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage;
    }
  } catch {
    return null;
  }
  return null;
}

export function loadAffixOverrideStore(storage?: StorageLike | null): AffixOverrideStore {
  const target = resolveStorage(storage);
  if (!target) return createEmptyAffixOverrideStore();
  try {
    const raw = target.getItem(AFFIX_OVERRIDES_STORAGE_KEY);
    if (!raw) return createEmptyAffixOverrideStore();
    return normalizeAffixOverrideStore(JSON.parse(raw));
  } catch {
    return createEmptyAffixOverrideStore();
  }
}

export function saveAffixOverrideStore(
  store: AffixOverrideStore,
  storage?: StorageLike | null
): void {
  const target = resolveStorage(storage);
  if (!target || typeof target.setItem !== 'function') return;
  try {
    target.setItem(AFFIX_OVERRIDES_STORAGE_KEY, JSON.stringify(store));
  } catch {
    // Ignore storage errors
  }
}

/**
 * Deterministic affix lookup for existing 300-item catalog items (no catalog rewrite needed),
 * respecting any player-rerolled override saved in `lexiquest_affix_overrides_v1`.
 */
export function getItemAffix(
  item: { id: string; rarity?: string | null } | null | undefined,
  overrideStore?: AffixOverrideStore
): MechanicalAffixDefinition | null {
  if (!item || !isEligibleForMechanicalAffix(item.rarity)) {
    return null;
  }
  const overriddenId = overrideStore?.overrides?.[item.id];
  if (overriddenId && isValidAffixId(overriddenId)) {
    return MECHANICAL_AFFIX_CATALOG[overriddenId];
  }
  const idx = fnv1aHash(item.id) % MECHANICAL_AFFIX_IDS.length;
  return MECHANICAL_AFFIX_CATALOG[MECHANICAL_AFFIX_IDS[idx]];
}

/**
 * Progressive Hard Gold Sink formula: 150 * 1.45^rerollCount (rounded).
 */
export function calculateAffixRerollCost(rerollCount: number): number {
  const safeCount = Number.isFinite(rerollCount) && rerollCount > 0
    ? Math.floor(rerollCount)
    : 0;
  return Math.round(150 * Math.pow(1.45, safeCount));
}

export function getItemAffixRerollCount(
  itemId: string,
  overrideStore?: AffixOverrideStore
): number {
  const raw = overrideStore?.rerollCounts?.[itemId];
  return typeof raw === 'number' && Number.isFinite(raw) && raw > 0 ? Math.floor(raw) : 0;
}

export function rerollItemAffix(
  store: AffixOverrideStore,
  item: { id: string; rarity?: string | null },
  rng: () => number = Math.random
): {
  ok: boolean;
  error?: string;
  nextStore: AffixOverrideStore;
  previousAffix: MechanicalAffixDefinition | null;
  nextAffix: MechanicalAffixDefinition | null;
  costGold: number;
} {
  if (!isEligibleForMechanicalAffix(item.rarity)) {
    return {
      ok: false,
      error: 'Chỉ trang bị Bậc 3 trở lên (Cao Cấp / Sử Thi / Huyền Thoại) mới có Ấn Cơ Chế.',
      nextStore: store,
      previousAffix: null,
      nextAffix: null,
      costGold: 0,
    };
  }

  const prevCount = getItemAffixRerollCount(item.id, store);
  const costGold = calculateAffixRerollCost(prevCount);
  const previousAffix = getItemAffix(item, store);
  const candidates = MECHANICAL_AFFIX_IDS.filter((id) => id !== previousAffix?.id);
  const safeRng = Math.max(0, Math.min(0.999999, rng()));
  const nextId = candidates[Math.floor(safeRng * candidates.length)] ?? candidates[0];
  const nextAffix = MECHANICAL_AFFIX_CATALOG[nextId];

  const nextStore: AffixOverrideStore = {
    overrides: {
      ...store.overrides,
      [item.id]: nextId,
    },
    rerollCounts: {
      ...store.rerollCounts,
      [item.id]: prevCount + 1,
    },
  };

  return {
    ok: true,
    nextStore,
    previousAffix,
    nextAffix,
    costGold,
  };
}

/**
 * Computes active Mechanical Affix effects for a given combat event.
 * Unique affixes are deduplicated across equipped slots so identical affixes stack once for balance.
 */
export function computeActiveAffixBonuses(
  equippedItems: Array<{ id: string; rarity?: string | null } | null | undefined>,
  combatEvent: CombatAffixEvent,
  overrideStore?: AffixOverrideStore
): ComputedAffixBonuses {
  const activeSet = new Set<MechanicalAffixId>();
  for (const item of equippedItems) {
    const affix = getItemAffix(item, overrideStore);
    if (affix) {
      activeSet.add(affix.id);
    }
  }

  const result: ComputedAffixBonuses = {
    shieldHp: 0,
    healHp: 0,
    rageBonus: 0,
    extraLiveMana: 0,
    riposteDamageBonus: 0,
    burnTurns: 0,
    damageMultiplier: 1.0,
    critRateBonus: 0,
    extraGoldPct: 0,
    extraShardsPct: 0,
    extraXpPct: 0,
    extraDailyPoints: 0,
    extraLockBreaks: 0,
    pullFocusToSweetSpot: false,
    inkBottleRefund: 0,
    critDamageBonus: 0,
    triggeredAffixIds: [],
    triggeredLogs: [],
  };

  const trigger = (id: MechanicalAffixId, log: string) => {
    result.triggeredAffixIds.push(id);
    result.triggeredLogs.push(log);
  };

  switch (combatEvent.type) {
    case 'focus_entered_sweet': {
      if (activeSet.has('focus_shield')) {
        const shield = Math.max(1, Math.round(Math.max(1, combatEvent.heroMaxHp) * 0.08));
        result.shieldHp += shield;
        trigger('focus_shield', `✨ Ấn Tĩnh Tâm: +Khiên 8% HP (+${shield})`);
      }
      break;
    }
    case 'skill_lock_broken': {
      if (activeSet.has('lock_mana') && combatEvent.locksBrokenCount > 0) {
        result.extraLiveMana += 1;
        trigger('lock_mana', '✨ Ấn Phá Khóa: +1 Live Mana');
      }
      break;
    }
    case 'guard_parry': {
      if (activeSet.has('guard_riposte') && combatEvent.stance === 'guard') {
        result.riposteDamageBonus += 0.2;
        result.burnTurns = Math.max(result.burnTurns, 2);
        trigger('guard_riposte', '✨ Ấn Phản Hỏa: +20% phản đòn & Đốt 2 lượt');
      }
      break;
    }
    case 'attack_calc': {
      if (
        activeSet.has('assault_execution') &&
        combatEvent.stance === 'assault' &&
        combatEvent.enemyHpRatio < 0.35
      ) {
        result.damageMultiplier = Number((result.damageMultiplier + 0.25).toFixed(4));
        trigger('assault_execution', '✨ Ấn Hành Quyết: +25% ST kết liễu');
      }
      if (activeSet.has('fluency_crit') && combatEvent.comboStreak >= 3) {
        result.critRateBonus += 0.15;
        trigger('fluency_crit', '✨ Ấn Mạch Ngữ: +15% Chí Mạng');
      }
      if (activeSet.has('live_mana_amp') && combatEvent.consumedLiveMana > 0) {
        const amp = Number((0.08 * combatEvent.consumedLiveMana).toFixed(4));
        result.damageMultiplier = Number((result.damageMultiplier + amp).toFixed(4));
        trigger(
          'live_mana_amp',
          `✨ Ấn Khuếch Đại Mana: +${Math.round(amp * 100)}% ST`
        );
      }
      break;
    }
    case 'flow_activated': {
      if (activeSet.has('flow_surge')) {
        const heal = Math.max(1, Math.round(Math.max(1, combatEvent.heroMaxHp) * 0.1));
        result.healHp += heal;
        result.rageBonus += 15;
        trigger('flow_surge', `✨ Ấn Tuôn Trào: +${heal} HP & +15 Nộ`);
      }
      break;
    }
    case 'purify_cursed': {
      if (activeSet.has('purify_ward')) {
        const shield = Math.max(1, Math.round(Math.max(1, combatEvent.heroMaxHp) * 0.12));
        result.shieldHp += shield;
        trigger('purify_ward', `✨ Ấn Hộ Tịnh: +Khiên 12% HP (+${shield})`);
      }
      break;
    }
    case 'battle_reward': {
      if (activeSet.has('bounty_hunter') && combatEvent.isBountyMonster) {
        result.extraGoldPct += 0.35;
        result.extraShardsPct += 0.35;
        trigger('bounty_hunter', '✨ Ấn Thợ Săn Hào Quang: +35% Vàng & Mảnh');
      }
      if (
        activeSet.has('elo_scholar') &&
        (combatEvent.challengeTier === 'focused' ||
          combatEvent.challengeTier === 'master')
      ) {
        result.extraXpPct += 0.2;
        trigger('elo_scholar', '✨ Ấn Học Giả Tinh Anh: +20% EXP');
      }
      break;
    }
    case 'morpheme_craft': {
      if (activeSet.has('morpheme_alchemist') && combatEvent.partCount >= 3) {
        result.extraLiveMana += 1;
        result.damageMultiplier = Number((result.damageMultiplier + 0.15).toFixed(4));
        trigger(
          'morpheme_alchemist',
          '⚗️ Ấn Giả Kim Hình Vị: +1 Live Mana & +15% hiệu lực'
        );
      }
      break;
    }
    case 'radical_fusion': {
      if (
        activeSet.has('radical_pyromancer') &&
        (combatEvent.partCount >= 3 || Boolean(combatEvent.isDeconstruction))
      ) {
        result.burnTurns = Math.max(result.burnTurns, 2);
        trigger(
          'radical_pyromancer',
          '🀄 Ấn Hỏa Bộ Thủ: Gây thêm Đốt 2 lượt'
        );
      }
      break;
    }
    case 'cloze_solved': {
      if (activeSet.has('deduction_savant') && combatEvent.firstTry) {
        result.extraGoldPct += 0.25;
        result.extraDailyPoints += 15;
        trigger(
          'deduction_savant',
          '🔍 Ấn Thám Tử Cổ Ngữ: +25% Vàng & +15 điểm ngày'
        );
      }
      break;
    }
    case 'tone_blade_hit': {
      if (
        activeSet.has('tone_resonance') &&
        (combatEvent.matched || (combatEvent.minimalPairStreak ?? 0) >= 3)
      ) {
        result.extraLockBreaks += 1;
        result.pullFocusToSweetSpot = true;
        trigger(
          'tone_resonance',
          '🎵 Ấn Cộng Hưởng Thanh Điệu: +1 Phá Khóa & Focus Xanh Ngọc'
        );
      }
      break;
    }
    case 'celestial_brush_complete': {
      if (activeSet.has('celestial_ink') && combatEvent.perfectSeal) {
        result.inkBottleRefund += 1;
        result.critDamageBonus += 0.3;
        result.damageMultiplier = Number((result.damageMultiplier + 0.3).toFixed(4));
        trigger(
          'celestial_ink',
          '🖌️ Ấn Thiên Mặc: Hoàn +1 Bình Mực & +30% ST Chí Mạng'
        );
      }
      break;
    }
  }

  return result;
}
