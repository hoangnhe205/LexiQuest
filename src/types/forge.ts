export type AffixStatKey =
  | 'atk'
  | 'maxHp'
  | 'def'
  | 'critRate'
  | 'critDmg'
  | 'parryTime'
  | 'goldBonus'
  | 'xpBonus';

export type RarityTier =
  | 'common'
  | 'rare'
  | 'basic'
  | 'intermediate'
  | 'advanced'
  | 'epic'
  | 'legendary';

export interface EquipmentAffix {
  id: string;
  stat: AffixStatKey;
  value: number;
  tier: RarityTier;
  locked: boolean;
}

export type GemType = 'ruby' | 'emerald' | 'sapphire' | 'topaz';
export type GemTier = 1 | 2 | 3 | 4 | 5;

export interface GemItem {
  id: string;
  type: GemType;
  tier: GemTier;
}

export interface ForgeableEquipment {
  id: string;
  name?: string;
  nameVi?: string;
  slot: string;
  rarity?: RarityTier;
  affixes?: EquipmentAffix[];
  maxSockets?: number;
  sockets?: (GemItem | null)[];
}

export interface ForgeStatBonuses {
  atk: number;
  maxHp: number;
  def: number;
  critRate: number;   // % (vd: 8 = +8%)
  critDmg: number;    // % (vd: 20 = +20%)
  parryTime: number;  // giây cộng thêm cho bộ đếm Parry/Né (vd: 1.5s)
  goldBonus: number;  // %
  xpBonus: number;    // %
}

export const AFFIX_META: Record<
  AffixStatKey,
  { label: string; suffix: string; baseMin: number; baseMax: number; isFloat?: boolean }
> = {
  atk: { label: 'Tấn Công', suffix: '', baseMin: 4, baseMax: 18 },
  maxHp: { label: 'Máu Tối Đa', suffix: '', baseMin: 25, baseMax: 110 },
  def: { label: 'Giáp', suffix: '', baseMin: 3, baseMax: 14 },
  critRate: { label: 'Tỉ Lệ Chí Mạng', suffix: '%', baseMin: 2, baseMax: 9 },
  critDmg: { label: 'Sát Thương Chí Mạng', suffix: '%', baseMin: 6, baseMax: 24 },
  parryTime: { label: 'Thời Gian Đỡ Đòn', suffix: 's', baseMin: 0.3, baseMax: 1.5, isFloat: true },
  goldBonus: { label: 'Thưởng Vàng', suffix: '%', baseMin: 4, baseMax: 15 },
  xpBonus: { label: 'Thưởng Kinh Nghiệm', suffix: '%', baseMin: 4, baseMax: 15 },
};

export const GEM_META: Record<
  GemType,
  {
    name: string;
    colorClass: string;
    stat: AffixStatKey;
    tierValues: Record<GemTier, number>;
  }
> = {
  ruby: {
    name: 'Hồng Ngọc',
    colorClass: 'text-rose-400 border-rose-500/50 bg-rose-500/10',
    stat: 'atk',
    tierValues: { 1: 6, 2: 14, 3: 26, 4: 44, 5: 70 },
  },
  emerald: {
    name: 'Lục Bảo',
    colorClass: 'text-emerald-400 border-emerald-500/50 bg-emerald-500/10',
    stat: 'maxHp',
    tierValues: { 1: 40, 2: 95, 3: 180, 4: 310, 5: 500 },
  },
  sapphire: {
    name: 'Lam Ngọc',
    colorClass: 'text-sky-400 border-sky-500/50 bg-sky-500/10',
    stat: 'parryTime',
    tierValues: { 1: 0.4, 2: 0.8, 3: 1.3, 4: 2.0, 5: 3.0 },
  },
  topaz: {
    name: 'Hoàng Ngọc',
    colorClass: 'text-amber-400 border-amber-500/50 bg-amber-500/10',
    stat: 'critRate',
    tierValues: { 1: 3, 2: 6, 3: 10, 4: 15, 5: 22 },
  },
};