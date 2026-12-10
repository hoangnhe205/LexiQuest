import type { GachaRarity, GearItem, GearPerk, GearSlot } from '../types/game';

export interface GachaRarityMeta {
  id: GachaRarity;
  labelVi: string;
  color: string;
  targetCount: number;
  statRanges: {
    atk: [number, number];
    hp: [number, number];
    def: [number, number];
  };
}

export const GACHA_RARITY_ORDER: GachaRarity[] = [
  'legendary',
  'epic',
  'advanced',
  'intermediate',
  'basic',
];

export const GACHA_RARITY_META: Record<GachaRarity, GachaRarityMeta> = {
  basic: {
    id: 'basic',
    labelVi: 'Sơ Cấp',
    color: '#94a3b8',
    targetCount: 158,
    statRanges: { atk: [4, 10], hp: [10, 24], def: [2, 5] },
  },
  intermediate: {
    id: 'intermediate',
    labelVi: 'Trung Cấp',
    color: '#10b981',
    targetCount: 70,
    statRanges: { atk: [11, 18], hp: [25, 42], def: [6, 10] },
  },
  advanced: {
    id: 'advanced',
    labelVi: 'Cao Cấp',
    color: '#38bdf8',
    targetCount: 50,
    statRanges: { atk: [19, 28], hp: [45, 68], def: [11, 16] },
  },
  epic: {
    id: 'epic',
    labelVi: 'Sử Thi',
    color: '#a855f7',
    targetCount: 20,
    statRanges: { atk: [30, 42], hp: [72, 105], def: [18, 25] },
  },
  legendary: {
    id: 'legendary',
    labelVi: 'Huyền Thoại',
    color: '#f59e0b',
    targetCount: 2,
    statRanges: { atk: [55, 68], hp: [130, 160], def: [30, 38] },
  },
};

export interface GachaCatalogItem extends GearItem {
  rarity: GachaRarity;
  catalogIndex: number;
}

function lerpInt(min: number, max: number, ratio: number): number {
  const clamped = Math.max(0, Math.min(1, ratio));
  return Math.round(min + (max - min) * clamped);
}

function buildTierStats(
  rarity: 'basic' | 'intermediate' | 'advanced',
  slot: GearSlot,
  idx: number,
  totalInSlot: number
): { baseAtk: number; baseHp: number; baseDef: number } {
  const { atk, hp, def } = GACHA_RARITY_META[rarity].statRanges;
  const progress = totalInSlot > 1 ? idx / (totalInSlot - 1) : 0.5;
  const wave = ((idx * 7) % 5) / 4; // 0 .. 1 deterministic variation

  // Slot emphasis while strictly clamping inside each tier's [min, max]
  const atkRatio =
    slot === 'weapon'
      ? 0.45 + progress * 0.55
      : slot === 'relic'
        ? 0.25 + progress * 0.55
        : 0.1 + wave * 0.55;
  const hpRatio =
    slot === 'armor'
      ? 0.45 + progress * 0.55
      : slot === 'helm'
        ? 0.3 + progress * 0.55
        : 0.1 + wave * 0.5;
  const defRatio =
    slot === 'armor'
      ? 0.45 + progress * 0.55
      : slot === 'helm'
        ? 0.3 + progress * 0.5
        : 0.1 + ((idx * 3) % 5) / 8;

  return {
    baseAtk: lerpInt(atk[0], atk[1], atkRatio),
    baseHp: lerpInt(hp[0], hp[1], hpRatio),
    baseDef: lerpInt(def[0], def[1], defRatio),
  };
}

function buildTierPerk(
  rarity: 'basic' | 'intermediate' | 'advanced',
  slot: GearSlot,
  idx: number
): { perk: GearPerk; perkLabelVi: string } {
  if (rarity === 'basic') {
    const mode = idx % 4;
    if (slot === 'weapon' || mode === 0) {
      return {
        perk: { writingCritBonus: 0.06 },
        perkLabelVi: '+6% sát thương Trọng Kích & Viết câu',
      };
    }
    if (slot === 'helm' || mode === 1) {
      return {
        perk: { slowAudioFree: true },
        perkLabelVi: 'Hỗ trợ Nghe Chậm 0.75x miễn phí',
      };
    }
    if (slot === 'armor' || mode === 2) {
      return {
        perk: { mistakeShieldPercent: 0.08 },
        perkLabelVi: 'Giảm 8% sát thương nhận khi trả lời sai',
      };
    }
    return {
      perk: { extraGoldPercent: 0.08 },
      perkLabelVi: '+8% Vàng nhận được sau mỗi trận thắng',
    };
  }

  if (rarity === 'intermediate') {
    if (slot === 'weapon') {
      const bonus = idx % 2 === 0 ? 0.14 : 0.16;
      return {
        perk: { writingCritBonus: bonus },
        perkLabelVi: `+${Math.round(bonus * 100)}% sát thương Trọng Kích & Viết câu`,
      };
    }
    if (slot === 'helm') {
      return idx % 2 === 0
        ? {
            perk: { slowAudioFree: true, comboHeal: 6 },
            perkLabelVi: 'Nghe Chậm 0.75x miễn phí & hồi 6 HP mỗi chuỗi 2 đúng',
          }
        : {
            perk: { highlightReadingClue: true, comboHeal: 5 },
            perkLabelVi: 'Soi Manh Mối Đọc & hồi 5 HP mỗi chuỗi 2 đúng',
          };
    }
    if (slot === 'armor') {
      const shield = idx % 2 === 0 ? 0.16 : 0.18;
      return {
        perk: { mistakeShieldPercent: shield },
        perkLabelVi: `Giảm ${Math.round(shield * 100)}% sát thương nhận khi Parry/Né trượt`,
      };
    }
    return idx % 2 === 0
      ? {
          perk: { extraGoldPercent: 0.14, comboHeal: 5 },
          perkLabelVi: '+14% Vàng & hồi 5 HP mỗi chuỗi 2 câu đúng',
        }
      : {
          perk: { extraGoldPercent: 0.16 },
          perkLabelVi: '+16% Vàng nhận được khi chinh phạt ải',
        };
  }

  // Advanced tier (Cao Cấp)
  if (slot === 'weapon') {
    const bonus = idx % 2 === 0 ? 0.24 : 0.28;
    return {
      perk: { writingCritBonus: bonus, extraGoldPercent: 0.1 },
      perkLabelVi: `+${Math.round(bonus * 100)}% sát thương Chí Mạng Viết & +10% Vàng`,
    };
  }
  if (slot === 'helm') {
    return idx % 2 === 0
      ? {
          perk: { slowAudioFree: true, comboHeal: 10 },
          perkLabelVi: 'Nghe Chậm 0.75x miễn phí & hồi 10 HP mỗi chuỗi 2 đúng',
        }
      : {
          perk: { slowAudioFree: true, highlightReadingClue: true },
          perkLabelVi: 'Nghe Chậm 0.75x & Soi Manh Mối Đọc Hiểu miễn phí',
        };
  }
  if (slot === 'armor') {
    const shield = idx % 2 === 0 ? 0.28 : 0.32;
    return {
      perk: { highlightReadingClue: true, mistakeShieldPercent: shield },
      perkLabelVi: `Soi Manh Mối Đọc & giảm ${Math.round(shield * 100)}% sát thương khi sai`,
    };
  }
  return idx % 2 === 0
    ? {
        perk: { comboHeal: 12, extraGoldPercent: 0.2 },
        perkLabelVi: 'Hồi 12 HP mỗi chuỗi 2 đúng & +20% Vàng chiến lợi phẩm',
      }
    : {
        perk: { writingCritBonus: 0.18, extraGoldPercent: 0.18 },
        perkLabelVi: '+18% sát thương Trọng Kích & +18% Vàng',
      };
}

const BASIC_BASES: Record<GearSlot, string[]> = {
  weapon: ['Kiếm Bút', 'Dao Ngòi', 'Trượng Mực', 'Gươm Gỗ', 'Thương Chữ'],
  helm: ['Mũ Trùm', 'Kính Đọc', 'Khăn Học Giả', 'Nón Tuần Tra', 'Vòng Trán'],
  armor: ['Áo Vải', 'Áo Choàng', 'Giáp Da', 'Thư Bào', 'Áo Hộ Thân'],
  relic: ['La Bàn', 'Bùa Giấy', 'Ấn Đồng', 'Mặt Dây', 'Sổ Tay'],
};

const BASIC_MATERIALS = [
  'Gỗ Sồi',
  'Thảo Nguyên',
  'Bụi Phấn',
  'Mực Xanh',
  'Sắt Non',
  'Đá Cuội',
  'Giấy Dó',
  'Đồng Đỏ',
];

const INTERMEDIATE_BASES: Record<GearSlot, string[]> = {
  weapon: ['Trường Kiếm', 'Chiến Thương', 'Bút Trượng'],
  helm: ['Thị Kính', 'Mũ Chiến Sĩ', 'Mặt Nạ Cổ'],
  armor: ['Chiến Giáp', 'Áo Choàng Bạc', 'Lân Giáp'],
  relic: ['Lăng Kính', 'Đồng Hồ Cát', 'Cổ Ấn'],
};

const INTERMEDIATE_MATERIALS = [
  'Lục Bảo',
  'Rừng Rậm',
  'Hổ Phách',
  'Thép Xanh',
  'Phong Linh',
  'Ngọc Bích',
];

const ADVANCED_BASES: Record<GearSlot, string[]> = {
  weapon: ['Thánh Thương', 'Trường Đao', 'Kiếm Cổ Ngữ'],
  helm: ['Vương Quán', 'Kính Thời Không', 'Mũ Hiệp Sĩ'],
  armor: ['Khải Giáp', 'Thánh Bào', 'Giáp Tinh Thể'],
  relic: ['Tinh Cầu', 'Cổ Thư Bạc', 'Huy Hiệu Lam'],
};

const ADVANCED_MATERIALS = [
  'Lam Ngọc',
  'Băng Hà',
  'Tinh Vân',
  'Thiên Thanh',
  'Đồng Hồ Cổ',
];

function generateTierItems(
  rarity: 'basic' | 'intermediate' | 'advanced',
  slotQuotas: Record<GearSlot, number>,
  bases: Record<GearSlot, string[]>,
  materials: string[],
  prefixCode: string
): GearItem[] {
  const slots: GearSlot[] = ['weapon', 'helm', 'armor', 'relic'];
  const items: GearItem[] = [];

  for (const slot of slots) {
    const quota = slotQuotas[slot];
    const slotBases = bases[slot];
    let created = 0;

    for (let m = 0; m < materials.length && created < quota; m += 1) {
      for (let b = 0; b < slotBases.length && created < quota; b += 1) {
        const stats = buildTierStats(rarity, slot, created, quota);
        const { perk, perkLabelVi } = buildTierPerk(rarity, slot, created);
        const serial = String(created + 1).padStart(2, '0');
        items.push({
          id: `gacha_${prefixCode}_${slot}_${serial}`,
          nameVi: `${slotBases[b]} ${materials[m]}`,
          slot,
          rarity,
          upgradeLevel: 0,
          baseAtk: stats.baseAtk,
          baseHp: stats.baseHp,
          baseDef: stats.baseDef,
          perkLabelVi,
          perk,
        });
        created += 1;
      }
    }
  }

  return items;
}

// 158 Basic items: 40 weapon + 40 helm + 39 armor + 39 relic = 158
const BASIC_ITEMS: GearItem[] = generateTierItems(
  'basic',
  { weapon: 40, helm: 40, armor: 39, relic: 39 },
  BASIC_BASES,
  BASIC_MATERIALS,
  'basic'
);

// 70 Intermediate items: 17 weapon + 17 helm + 18 armor + 18 relic = 70
const INTERMEDIATE_ITEMS: GearItem[] = generateTierItems(
  'intermediate',
  { weapon: 17, helm: 17, armor: 18, relic: 18 },
  INTERMEDIATE_BASES,
  INTERMEDIATE_MATERIALS,
  'inter'
);

// 50 Advanced items: 12 weapon + 12 helm + 13 armor + 13 relic = 50
const ADVANCED_ITEMS: GearItem[] = generateTierItems(
  'advanced',
  { weapon: 12, helm: 12, armor: 13, relic: 13 },
  ADVANCED_BASES,
  ADVANCED_MATERIALS,
  'adv'
);

// 20 Handcrafted Epic items (5 per slot, ATK 30-42, HP 72-105, DEF 18-25, combat passives)
const EPIC_ITEMS: GearItem[] = [
  // 5 Epic Weapons
  {
    id: 'gacha_epic_weapon_01',
    nameVi: 'Hắc Kiếm Lôi Ngữ',
    slot: 'weapon',
    rarity: 'epic',
    setId: 'obsidian',
    upgradeLevel: 0,
    baseAtk: 42,
    baseHp: 76,
    baseDef: 18,
    perkLabelVi: '+42% sát thương Trọng Kích Viết & hồi 14 HP mỗi chuỗi 2 đúng',
    perk: { writingCritBonus: 0.42, comboHeal: 14 },
  },
  {
    id: 'gacha_epic_weapon_02',
    nameVi: 'Thương Nhật Thực Cổ Tự',
    slot: 'weapon',
    rarity: 'epic',
    setId: 'obsidian',
    upgradeLevel: 0,
    baseAtk: 40,
    baseHp: 82,
    baseDef: 19,
    perkLabelVi: '+40% sát thương Chí Mạng Viết & +22% Vàng chiến thắng',
    perk: { writingCritBonus: 0.4, extraGoldPercent: 0.22 },
  },
  {
    id: 'gacha_epic_weapon_03',
    nameVi: 'Song Đao Hồi Âm Tím',
    slot: 'weapon',
    rarity: 'epic',
    upgradeLevel: 0,
    baseAtk: 39,
    baseHp: 78,
    baseDef: 20,
    perkLabelVi: '+38% sát thương Trọng Kích & Nghe Chậm 0.75x miễn phí',
    perk: { writingCritBonus: 0.38, slowAudioFree: true },
  },
  {
    id: 'gacha_epic_weapon_04',
    nameVi: 'Quyền Trượng Long Mực',
    slot: 'weapon',
    rarity: 'epic',
    upgradeLevel: 0,
    baseAtk: 41,
    baseHp: 85,
    baseDef: 19,
    perkLabelVi: '+44% sát thương Viết câu & Soi Manh Mối Đọc miễn phí',
    perk: { writingCritBonus: 0.44, highlightReadingClue: true },
  },
  {
    id: 'gacha_epic_weapon_05',
    nameVi: 'Cự Kiếm Phá Giáp Cú Pháp',
    slot: 'weapon',
    rarity: 'epic',
    upgradeLevel: 0,
    baseAtk: 38,
    baseHp: 88,
    baseDef: 21,
    perkLabelVi: '+36% sát thương Viết & giảm 25% sát thương nhận khi sai',
    perk: { writingCritBonus: 0.36, mistakeShieldPercent: 0.25 },
  },

  // 5 Epic Helms
  {
    id: 'gacha_epic_helm_01',
    nameVi: 'Thị Kính Tinh Tú Chronos',
    slot: 'helm',
    rarity: 'epic',
    setId: 'obsidian',
    upgradeLevel: 0,
    baseAtk: 33,
    baseHp: 94,
    baseDef: 22,
    perkLabelVi: 'Nghe Chậm 0.75x miễn phí, Soi Manh Mối & hồi 14 HP mỗi chuỗi 2 đúng',
    perk: { slowAudioFree: true, highlightReadingClue: true, comboHeal: 14 },
  },
  {
    id: 'gacha_epic_helm_02',
    nameVi: 'Mũ Giáp Kỵ Sĩ Bóng Đêm',
    slot: 'helm',
    rarity: 'epic',
    upgradeLevel: 0,
    baseAtk: 32,
    baseHp: 96,
    baseDef: 23,
    perkLabelVi: 'Nghe Chậm 0.75x miễn phí & giảm 35% sát thương khi Parry/Né trượt',
    perk: { slowAudioFree: true, mistakeShieldPercent: 0.35 },
  },
  {
    id: 'gacha_epic_helm_03',
    nameVi: 'Vòng Nguyệt Quế Tử Tinh',
    slot: 'helm',
    rarity: 'epic',
    upgradeLevel: 0,
    baseAtk: 35,
    baseHp: 88,
    baseDef: 20,
    perkLabelVi: 'Hồi 18 HP mỗi chuỗi 2 câu đúng & +20% Vàng',
    perk: { comboHeal: 18, extraGoldPercent: 0.2 },
  },
  {
    id: 'gacha_epic_helm_04',
    nameVi: 'Mặt Nạ Nhà Tiên Tri Ngôn Từ',
    slot: 'helm',
    rarity: 'epic',
    upgradeLevel: 0,
    baseAtk: 34,
    baseHp: 90,
    baseDef: 21,
    perkLabelVi: 'Soi Manh Mối Đọc miễn phí & +32% sát thương Trọng Kích',
    perk: { highlightReadingClue: true, writingCritBonus: 0.32 },
  },
  {
    id: 'gacha_epic_helm_05',
    nameVi: 'Mũ Trùm Thủ Thư Hắc Diện',
    slot: 'helm',
    rarity: 'epic',
    upgradeLevel: 0,
    baseAtk: 31,
    baseHp: 98,
    baseDef: 22,
    perkLabelVi: 'Nghe Chậm 0.75x miễn phí, hồi 16 HP mỗi chuỗi 2 đúng',
    perk: { slowAudioFree: true, comboHeal: 16 },
  },

  // 5 Epic Armors
  {
    id: 'gacha_epic_armor_01',
    nameVi: 'Thánh Giáp Hắc Diện Long',
    slot: 'armor',
    rarity: 'epic',
    setId: 'obsidian',
    upgradeLevel: 0,
    baseAtk: 31,
    baseHp: 105,
    baseDef: 25,
    perkLabelVi: 'Soi Manh Mối Đọc & giảm 45% sát thương khi trả lời sai',
    perk: { highlightReadingClue: true, mistakeShieldPercent: 0.45 },
  },
  {
    id: 'gacha_epic_armor_02',
    nameVi: 'Áo Choàng Tinh Vân Cổ Ngữ',
    slot: 'armor',
    rarity: 'epic',
    upgradeLevel: 0,
    baseAtk: 32,
    baseHp: 102,
    baseDef: 24,
    perkLabelVi: 'Giảm 40% sát thương khi sai & hồi 16 HP mỗi chuỗi 2 đúng',
    perk: { mistakeShieldPercent: 0.4, comboHeal: 16 },
  },
  {
    id: 'gacha_epic_armor_03',
    nameVi: 'Khải Giáp Phượng Hoàng Mực',
    slot: 'armor',
    rarity: 'epic',
    upgradeLevel: 0,
    baseAtk: 34,
    baseHp: 100,
    baseDef: 23,
    perkLabelVi: 'Hồi 20 HP mỗi chuỗi 2 đúng & +25% sát thương Viết',
    perk: { comboHeal: 20, writingCritBonus: 0.25 },
  },
  {
    id: 'gacha_epic_armor_04',
    nameVi: 'Chiến Bào Tháp Đồng Hồ',
    slot: 'armor',
    rarity: 'epic',
    upgradeLevel: 0,
    baseAtk: 30,
    baseHp: 104,
    baseDef: 25,
    perkLabelVi: 'Nghe Chậm 0.75x miễn phí & giảm 42% sát thương khi sai',
    perk: { slowAudioFree: true, mistakeShieldPercent: 0.42 },
  },
  {
    id: 'gacha_epic_armor_05',
    nameVi: 'Giáp Khiên Thành Trì Vĩnh Cửu',
    slot: 'armor',
    rarity: 'epic',
    upgradeLevel: 0,
    baseAtk: 31,
    baseHp: 103,
    baseDef: 24,
    perkLabelVi: 'Giảm 44% sát thương khi sai & +20% Vàng thưởng',
    perk: { mistakeShieldPercent: 0.44, extraGoldPercent: 0.2 },
  },

  // 5 Epic Relics
  {
    id: 'gacha_epic_relic_01',
    nameVi: 'Cổ Thư Long Ngữ Tối Thượng',
    slot: 'relic',
    rarity: 'epic',
    setId: 'obsidian',
    upgradeLevel: 0,
    baseAtk: 36,
    baseHp: 86,
    baseDef: 20,
    perkLabelVi: 'Hồi 18 HP mỗi chuỗi 2 đúng & +32% sát thương Trọng Kích',
    perk: { comboHeal: 18, writingCritBonus: 0.32 },
  },
  {
    id: 'gacha_epic_relic_02',
    nameVi: 'Trái Tim Đồng Hồ Chronos',
    slot: 'relic',
    rarity: 'epic',
    upgradeLevel: 0,
    baseAtk: 35,
    baseHp: 90,
    baseDef: 21,
    perkLabelVi: 'Nghe Chậm 0.75x miễn phí & hồi 20 HP mỗi chuỗi 2 đúng',
    perk: { slowAudioFree: true, comboHeal: 20 },
  },
  {
    id: 'gacha_epic_relic_03',
    nameVi: 'Ấn Ký Hoàng Kim Học Viện',
    slot: 'relic',
    rarity: 'epic',
    upgradeLevel: 0,
    baseAtk: 34,
    baseHp: 84,
    baseDef: 19,
    perkLabelVi: '+30% Vàng chiến lợi phẩm & +28% sát thương Viết',
    perk: { extraGoldPercent: 0.3, writingCritBonus: 0.28 },
  },
  {
    id: 'gacha_epic_relic_04',
    nameVi: 'Quả Cầu Pha Lê Ngữ Nghĩa',
    slot: 'relic',
    rarity: 'epic',
    upgradeLevel: 0,
    baseAtk: 33,
    baseHp: 88,
    baseDef: 22,
    perkLabelVi: 'Soi Manh Mối Đọc miễn phí & giảm 34% sát thương khi sai',
    perk: { highlightReadingClue: true, mistakeShieldPercent: 0.34 },
  },
  {
    id: 'gacha_epic_relic_05',
    nameVi: 'Đèn Lồng Linh Hồn Từ Vựng',
    slot: 'relic',
    rarity: 'epic',
    upgradeLevel: 0,
    baseAtk: 37,
    baseHp: 82,
    baseDef: 19,
    perkLabelVi: 'Hồi 18 HP mỗi chuỗi 2 đúng, +24% Vàng & +24% sát thương Viết',
    perk: { comboHeal: 18, extraGoldPercent: 0.24, writingCritBonus: 0.24 },
  },
];

// 2 Unique Legendary Items (ATK 55-68, HP 130-160, DEF 30-38, strongest passives in game)
export const LEGENDARY_GACHA_ITEMS: GearItem[] = [
  {
    id: 'gacha_leg_wordbreaker',
    nameVi: 'Thánh Kiếm Phá Ngữ — Wordbreaker',
    slot: 'weapon',
    rarity: 'legendary',
    setId: 'mythic',
    upgradeLevel: 0,
    baseAtk: 68,
    baseHp: 135,
    baseDef: 30,
    perkLabelVi:
      '+75% sát thương Chí Mạng Viết & Trọng Kích, hồi 28 HP mỗi chuỗi 2 đúng, +35% Vàng',
    perk: {
      writingCritBonus: 0.75,
      comboHeal: 28,
      extraGoldPercent: 0.35,
    },
  },
  {
    id: 'gacha_leg_crown_of_lexiconia',
    nameVi: 'Vương Miện Toàn Tri — Crown of Lexiconia',
    slot: 'helm',
    rarity: 'legendary',
    setId: 'mythic',
    upgradeLevel: 0,
    baseAtk: 56,
    baseHp: 160,
    baseDef: 38,
    perkLabelVi:
      'Nghe Chậm 0.75x & Soi Manh Mối miễn phí, giảm 60% sát thương khi sai, hồi 32 HP mỗi chuỗi 2 đúng, +30% Vàng',
    perk: {
      slowAudioFree: true,
      highlightReadingClue: true,
      mistakeShieldPercent: 0.6,
      comboHeal: 32,
      extraGoldPercent: 0.3,
    },
  },
];

const RAW_300: GearItem[] = [
  ...LEGENDARY_GACHA_ITEMS,
  ...EPIC_ITEMS,
  ...ADVANCED_ITEMS,
  ...INTERMEDIATE_ITEMS,
  ...BASIC_ITEMS,
];

export const GACHA_CATALOG_300: GachaCatalogItem[] = RAW_300.map((item, idx) => ({
  ...item,
  rarity: item.rarity as GachaRarity,
  catalogIndex: idx + 1,
}));

export const GACHA_CATALOG_300_BY_ID: Record<string, GachaCatalogItem> =
  Object.fromEntries(GACHA_CATALOG_300.map((item) => [item.id, item]));

export const GACHA_CATALOG_300_ID_SET: ReadonlySet<string> = new Set(
  GACHA_CATALOG_300.map((item) => item.id)
);
