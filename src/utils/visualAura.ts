import {
  normalizeGearRarity,
  type AuraId,
  type AuraPreference,
  type GearSlot,
  type HeroSaveState,
} from '../types/game';
import { resolveItemSetId, type TacticalSetId } from './tacticalBuild';
import { getEffectiveEquippedGear } from './guildVaultAndStories';

export interface AuraMeta {
  id: AuraId;
  nameVi: string;
  shortLabelVi: string;
  descriptionVi: string;
  unlockHintVi: string;
  accentColor: string;
  secondaryColor: string;
  icon: string;
}

export const AURA_PRIORITY_ORDER: readonly Exclude<AuraId, 'none'>[] = [
  'mythic_gold',
  'obsidian_storm',
  'clockwork_chrono',
  'meadow_bloom',
];

export const VALID_AURA_IDS: readonly AuraId[] = [
  'none',
  'meadow_bloom',
  'clockwork_chrono',
  'obsidian_storm',
  'mythic_gold',
];

export const AURA_META: Record<AuraId, AuraMeta> = {
  none: {
    id: 'none',
    nameVi: 'Không Hào Quang',
    shortLabelVi: 'Tắt',
    descriptionVi: 'Khung nhân vật tiêu chuẩn không hiệu ứng hào quang.',
    unlockHintVi: 'Mặc đủ Set 4/4 hoặc 1 món Huyền Thoại để kích hoạt Hào Quang.',
    accentColor: '#64748b',
    secondaryColor: '#334155',
    icon: '○',
  },
  meadow_bloom: {
    id: 'meadow_bloom',
    nameVi: 'Hào Quang Thảo Nguyên',
    shortLabelVi: 'Thảo Nguyên',
    descriptionVi: 'Đốm sáng xanh ngọc bích tỏa nhẹ quanh Hiệp Sĩ.',
    unlockHintVi: 'Kích hoạt khi mặc đủ 4/4 Bộ Học Giả / Thảo Nguyên.',
    accentColor: '#10b981',
    secondaryColor: '#6ee7b7',
    icon: '🌿',
  },
  clockwork_chrono: {
    id: 'clockwork_chrono',
    nameVi: 'Hào Quang Thời Không',
    shortLabelVi: 'Thời Không',
    descriptionVi: 'Vòng ánh sáng xanh băng xoay quanh trục đồng hồ.',
    unlockHintVi: 'Kích hoạt khi mặc đủ 4/4 Bộ Đồng Hồ Thời Không.',
    accentColor: '#38bdf8',
    secondaryColor: '#bae6fd',
    icon: '⏳',
  },
  obsidian_storm: {
    id: 'obsidian_storm',
    nameVi: 'Hào Quang Hắc Diện',
    shortLabelVi: 'Hắc Diện',
    descriptionVi: 'Tia sét tím huyền bí bùng phát dọc khung nhân vật.',
    unlockHintVi: 'Kích hoạt khi mặc đủ 4/4 Bộ Long Ngữ Hắc Diện.',
    accentColor: '#a855f7',
    secondaryColor: '#e879f9',
    icon: '⚡',
  },
  mythic_gold: {
    id: 'mythic_gold',
    nameVi: 'Hào Quang Thánh Ngữ',
    shortLabelVi: 'Thánh Ngữ',
    descriptionVi: 'Vầng sáng vàng kim rực rỡ kèm hạt lửa thánh bay lên.',
    unlockHintVi: 'Kích hoạt khi mặc bất kỳ món Huyền Thoại (Legendary) hoặc đủ 4/4 Set Thần Thoại.',
    accentColor: '#fbbf24',
    secondaryColor: '#fef08a',
    icon: '👑',
  },
};

export function normalizeAuraId(raw?: unknown): AuraId {
  if (typeof raw === 'string' && VALID_AURA_IDS.includes(raw as AuraId)) {
    return raw as AuraId;
  }
  return 'none';
}

export function normalizeAuraPreference(raw?: unknown): AuraPreference {
  if (raw === 'auto' || raw === 'off') return raw;
  if (typeof raw === 'string' && VALID_AURA_IDS.includes(raw as AuraId)) {
    return raw as AuraId;
  }
  return 'auto';
}

/**
 * Xác định toàn bộ Hào Quang đang đủ điều kiện kích hoạt từ trang bị hiện mặc,
 * trả về theo đúng thứ tự ưu tiên từ cao xuống thấp.
 */
export function resolveUnlockedAuras(
  hero: Pick<HeroSaveState, 'equipped' | 'inventory' | 'borrowedGuildItem'>
): Exclude<AuraId, 'none'>[] {
  const slots: GearSlot[] = ['weapon', 'helm', 'armor', 'relic'];
  const setCounts: Record<TacticalSetId, number> = {
    scholar: 0,
    clockwork: 0,
    obsidian: 0,
    mythic: 0,
  };

  let hasLegendaryEquipped = false;
  const effectiveGear = getEffectiveEquippedGear(hero);

  for (const slot of slots) {
    const item = effectiveGear[slot];
    if (!item) continue;

    if (normalizeGearRarity(item.rarity) === 'legendary') {
      hasLegendaryEquipped = true;
    }

    const setId = resolveItemSetId(item);
    if (setId) {
      setCounts[setId] += 1;
    }
  }

  const unlocked: Exclude<AuraId, 'none'>[] = [];

  // 1. Hào Quang Thánh Ngữ (vàng kim + hạt lửa bay)
  if (hasLegendaryEquipped || setCounts.mythic >= 4) {
    unlocked.push('mythic_gold');
  }

  // 2. Hào Quang Hắc Diện (sét tím)
  if (setCounts.obsidian >= 4) {
    unlocked.push('obsidian_storm');
  }

  // 3. Hào Quang Thời Không (vòng xanh băng xoay)
  if (setCounts.clockwork >= 4) {
    unlocked.push('clockwork_chrono');
  }

  // 4. Hào Quang Thảo Nguyên (đốm xanh ngọc — hỗ trợ cả 'meadow' và 'scholar')
  if (setCounts.scholar >= 4) {
    unlocked.push('meadow_bloom');
  }

  return unlocked;
}

/**
 * Hàm thuần xác định Hào Quang ngoại trang đang hiển thị của Hiệp Sĩ theo thứ tự ưu tiên:
 * mythic_gold > obsidian_storm > clockwork_chrono > meadow_bloom > none.
 * Tôn trọng tùy chọn hero.preferredAuraId ('auto' | 'off' | AuraId).
 */
export function resolveHeroAura(
  hero: Pick<
    HeroSaveState,
    'equipped' | 'inventory' | 'preferredAuraId' | 'borrowedGuildItem'
  >
): AuraId {
  const pref = normalizeAuraPreference(hero.preferredAuraId);
  if (pref === 'off' || pref === 'none') {
    return 'none';
  }

  const unlocked = resolveUnlockedAuras(hero);
  if (unlocked.length === 0) {
    return 'none';
  }

  if (pref !== 'auto' && unlocked.includes(pref)) {
    return pref;
  }

  return unlocked[0];
}
