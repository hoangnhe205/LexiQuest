import { GACHA_CATALOG_300_BY_ID } from '../data/gachaCatalog300';
import {
  normalizeGearRarity,
  type GearItem,
  type GearSlot,
  type HeroClassId,
  type HeroSaveState,
  type StoryProgressState,
} from '../types/game';
import { getEffectiveEquippedGear } from './guildVaultAndStories';
import { normalizeHeroClassId } from './tacticalBuild';
import {
  getWeaponSlashAndGlowColors,
  isCrownOfLexiconiaItem,
  isWordbreakerItem,
  resolveWeaponElement,
  resolveWeaponPalette,
} from './weaponVfxCatalog';

export type HeroWeaponShape =
  | 'sword'
  | 'greatsword'
  | 'katana'
  | 'staff'
  | 'axe'
  | 'dagger'
  | 'bow'
  | 'tome'
  | 'lance';

export type HeroVisualElement =
  | 'physical'
  | 'fire'
  | 'ice'
  | 'lightning'
  | 'shadow'
  | 'holy'
  | 'nature'
  | 'arcane';

export type HeroVisualRarityTier =
  | 'common'
  | 'uncommon'
  | 'rare'
  | 'epic'
  | 'legendary'
  | 'mythic';

export interface HeroVisualLoadout {
  weaponShape: HeroWeaponShape;
  element: HeroVisualElement;
  rarityTier: HeroVisualRarityTier;
  armorPrimary: string;
  armorTrim: string;
  helmCrest: string;
  cloakColor: string;
  weaponBladeColor: string;
  weaponGlowColor: string;
  slashTrailColor: string;
  auraColor: string;
  hasAura: boolean;
  auraStrength: number;
  isCrownHelm: boolean;
  weaponNameVi?: string;
  armorNameVi?: string;
}

export type HeroVisualInput = Partial<
  Pick<
    HeroSaveState,
    'equipped' | 'inventory' | 'borrowedGuildItem' | 'heroClass' | 'storyProgress'
  >
> & {
  storyProgress?: Partial<StoryProgressState>;
};

const CLASS_DEFAULT_CLOAK: Record<'duelist' | 'arcanist' | 'scholar', string> = {
  duelist: '#34589e',
  arcanist: '#7c3aed',
  scholar: '#19755a',
};

const STORY_CLOAK_THEMES: Record<string, string> = {
  dawn_gold: '#d97706',
  arcane_violet: '#7c3aed',
  shadow_crimson: '#9f1239',
};

const ELEMENT_AURA_COLORS: Record<HeroVisualElement, string> = {
  physical: '#94a3b8',
  fire: '#fb923c',
  ice: '#38bdf8',
  lightning: '#60a5fa',
  shadow: '#a855f7',
  holy: '#fbbf24',
  nature: '#34d399',
  arcane: '#818cf8',
};

const RARITY_RANK: Record<HeroVisualRarityTier, number> = {
  common: 0,
  uncommon: 1,
  rare: 2,
  epic: 3,
  legendary: 4,
  mythic: 5,
};

function normalizeText(value?: string | null): string {
  return (value ?? '').toLowerCase().trim();
}

function stableHash(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/**
 * Suy luận chính xác 1 trong 9 hình dáng vũ khí pixel từ `weaponType`, `id`, tên hoặc thuộc tính.
 */
export function inferWeaponShape(weapon?: GearItem | null): HeroWeaponShape {
  if (!weapon) return 'sword';

  const text = `${normalizeText(weapon.nameVi)} ${normalizeText(weapon.id)}`;

  // Ưu tiên các dạng đặc thù rõ ràng trước
  if (
    text.includes('sách phép') ||
    text.includes('cổ thư') ||
    text.includes('tome') ||
    text.includes('grimoire') ||
    text.includes('codex') ||
    text.includes('book')
  ) {
    return 'tome';
  }

  if (
    isWordbreakerItem(weapon) ||
    weapon.weaponType === 'greatsword' ||
    text.includes('cự kiếm') ||
    text.includes('trọng kiếm') ||
    text.includes('đại kiếm') ||
    text.includes('kiếm bản') ||
    text.includes('greatsword') ||
    text.includes('khởi nguyên')
  ) {
    return 'greatsword';
  }

  if (
    text.includes('katana') ||
    text.includes('trường đao') ||
    text.includes('kiếm nhật') ||
    text.includes('uchigatana')
  ) {
    return 'katana';
  }

  if (
    weapon.weaponType === 'dagger' ||
    text.includes('song đao') ||
    text.includes('chủy thủ') ||
    text.includes('dao găm') ||
    text.includes('dao ngòi') ||
    text.includes('đoản') ||
    text.includes('dagger') ||
    text.includes('knife')
  ) {
    return 'dagger';
  }

  if (
    weapon.weaponType === 'hammer' ||
    weapon.weaponType === 'scythe' ||
    text.includes('rìu') ||
    text.includes('axe') ||
    text.includes('búa') ||
    text.includes('chùy') ||
    text.includes('hammer') ||
    text.includes('mace') ||
    text.includes('lưỡi hái') ||
    text.includes('scythe') ||
    text.includes('halberd')
  ) {
    return 'axe';
  }

  if (
    weapon.weaponType === 'bow' ||
    text.includes('cung') ||
    text.includes('nỏ') ||
    text.includes('bow') ||
    text.includes('crossbow') ||
    text.includes('tiễn')
  ) {
    return 'bow';
  }

  if (
    weapon.weaponType === 'staff' ||
    text.includes('quyền trượng') ||
    text.includes('pháp trượng') ||
    text.includes('bút trượng') ||
    text.includes('trượng') ||
    text.includes('staff') ||
    text.includes('wand') ||
    text.includes('scepter')
  ) {
    return 'staff';
  }

  if (
    text.includes('thương') ||
    text.includes('lance') ||
    text.includes('spear') ||
    text.includes('giáo') ||
    text.includes('pike')
  ) {
    return 'lance';
  }

  if (
    weapon.weaponType === 'sword' ||
    text.includes('kiếm') ||
    text.includes('gươm') ||
    text.includes('sword') ||
    text.includes('blade')
  ) {
    return 'sword';
  }

  const shapes: HeroWeaponShape[] = [
    'sword',
    'greatsword',
    'katana',
    'staff',
    'axe',
    'dagger',
    'bow',
    'tome',
    'lance',
  ];
  return shapes[stableHash(`${weapon.id}|${weapon.nameVi}`) % shapes.length];
}

/**
 * Suy luận nguyên tố thị giác từ vũ khí (ưu tiên keyword trực tiếp rồi ánh xạ theo `weaponVfxCatalog`).
 */
export function inferHeroVisualElement(
  weapon?: GearItem | null,
  armor?: GearItem | null,
  relic?: GearItem | null
): HeroVisualElement {
  const primary = weapon ?? armor ?? relic ?? null;
  if (!primary) return 'physical';

  const combinedText = `${normalizeText(primary.id)} ${normalizeText(primary.nameVi)}`;
  if (
    combinedText.includes('fire') ||
    combinedText.includes('hỏa') ||
    combinedText.includes('lửa') ||
    combinedText.includes('phượng hoàng') ||
    combinedText.includes('nhật thực')
  ) {
    return 'fire';
  }
  if (
    combinedText.includes('ice') ||
    combinedText.includes('frost') ||
    combinedText.includes('băng') ||
    combinedText.includes('tuyết')
  ) {
    return 'ice';
  }
  if (
    combinedText.includes('lightning') ||
    combinedText.includes('thunder') ||
    combinedText.includes('lôi') ||
    combinedText.includes('sét') ||
    combinedText.includes('điện')
  ) {
    return 'lightning';
  }
  if (
    combinedText.includes('shadow') ||
    combinedText.includes('dark') ||
    combinedText.includes('bóng đêm') ||
    combinedText.includes('hắc') ||
    combinedText.includes('long mực') ||
    combinedText.includes('hồi âm tím')
  ) {
    return 'shadow';
  }
  if (
    isWordbreakerItem(primary) ||
    isCrownOfLexiconiaItem(primary) ||
    combinedText.includes('holy') ||
    combinedText.includes('dawn') ||
    combinedText.includes('thánh') ||
    combinedText.includes('hoàng kim') ||
    combinedText.includes('vương')
  ) {
    return 'holy';
  }
  if (
    combinedText.includes('nature') ||
    combinedText.includes('meadow') ||
    combinedText.includes('forest') ||
    combinedText.includes('thảo nguyên') ||
    combinedText.includes('lục bảo') ||
    combinedText.includes('rừng') ||
    combinedText.includes('gỗ sồi') ||
    combinedText.includes('phong linh')
  ) {
    return 'nature';
  }
  if (
    combinedText.includes('arcane') ||
    combinedText.includes('chrono') ||
    combinedText.includes('tinh vân') ||
    combinedText.includes('thời không') ||
    combinedText.includes('cổ ngữ') ||
    combinedText.includes('pha lê') ||
    combinedText.includes('đồng hồ')
  ) {
    return 'arcane';
  }

  const vfxEl = resolveWeaponElement(primary);
  switch (vfxEl) {
    case 'fire':
      return 'fire';
    case 'ice':
      return 'ice';
    case 'lightning':
      return 'lightning';
    case 'shadow':
    case 'obsidian':
      return 'shadow';
    case 'holy':
    case 'mythic':
      return 'holy';
    case 'meadow':
      return 'nature';
    case 'clockwork':
      return 'arcane';
    case 'steel':
    default:
      return 'physical';
  }
}

function mapRawRarityToTier(item: GearItem): HeroVisualRarityTier {
  const raw = String(item.rarity ?? '').toLowerCase().trim();
  const idLower = normalizeText(item.id);
  const nameLower = normalizeText(item.nameVi);
  if (raw === 'mythic' || idLower.includes('mythic') || nameLower.includes('mythic')) {
    return 'mythic';
  }
  const normalized = normalizeGearRarity(raw);
  switch (normalized) {
    case 'legendary':
      return 'legendary';
    case 'epic':
      return 'epic';
    case 'advanced':
      return 'rare';
    case 'intermediate':
      return 'uncommon';
    case 'basic':
    default:
      return 'common';
  }
}

export function resolveHighestRarityTier(
  items: Array<GearItem | null | undefined>
): HeroVisualRarityTier {
  const validItems = items.filter((it): it is GearItem => Boolean(it));
  if (validItems.length === 0) return 'common';

  let best: HeroVisualRarityTier = 'common';
  let mythicLegendaryCount = 0;

  for (const item of validItems) {
    const tier = mapRawRarityToTier(item);
    if (RARITY_RANK[tier] > RARITY_RANK[best]) {
      best = tier;
    }
    if (
      (tier === 'legendary' || tier === 'mythic') &&
      (item.setId === 'mythic' ||
        isWordbreakerItem(item) ||
        isCrownOfLexiconiaItem(item))
    ) {
      mythicLegendaryCount += 1;
    }
  }

  // Khi mang đồng thời 2 bảo vật Mythic/Legendary (Wordbreaker + Crown), nâng cấp hào quang lên Mythic
  if (best === 'legendary' && mythicLegendaryCount >= 2) {
    return 'mythic';
  }
  return best;
}

function resolveSlotItemWithCatalogFallback(
  hero: HeroVisualInput | null | undefined,
  effective: Record<GearSlot, GearItem | null>,
  slot: GearSlot
): GearItem | null {
  if (effective[slot]) return effective[slot];
  const equippedId = hero?.equipped?.[slot];
  if (!equippedId) return null;
  const catalogMatch = GACHA_CATALOG_300_BY_ID[equippedId];
  return catalogMatch && catalogMatch.slot === slot ? catalogMatch : null;
}

/**
 * Hàm thuần giải mã ngoại trang 4 lớp của Hiệp Sĩ từ 300 vật phẩm Gacha & trang bị đang đeo.
 * Luôn trả về loadout hợp lệ (fallback an toàn khi chưa trang bị gì).
 */
export function resolveHeroVisualLoadout(
  hero?: HeroVisualInput | null
): HeroVisualLoadout {
  const effectiveGear = hero
    ? getEffectiveEquippedGear({
        equipped: hero.equipped ?? {
          weapon: null,
          helm: null,
          armor: null,
          relic: null,
        },
        inventory: hero.inventory ?? [],
        borrowedGuildItem: hero.borrowedGuildItem ?? null,
      })
    : { weapon: null, helm: null, armor: null, relic: null };

  const weapon = resolveSlotItemWithCatalogFallback(hero, effectiveGear, 'weapon');
  const helm = resolveSlotItemWithCatalogFallback(hero, effectiveGear, 'helm');
  const armor = resolveSlotItemWithCatalogFallback(hero, effectiveGear, 'armor');
  const relic = resolveSlotItemWithCatalogFallback(hero, effectiveGear, 'relic');

  const weaponShape = inferWeaponShape(weapon);
  const element = inferHeroVisualElement(weapon, armor, relic);
  const rarityTier = resolveHighestRarityTier([weapon, helm, armor, relic]);

  const weaponPalette = resolveWeaponPalette(weapon);
  const { slashTrailColor, weaponGlowColor } = getWeaponSlashAndGlowColors(weapon);
  const weaponBladeColor = weaponPalette[3];

  const armorPalette = armor ? resolveWeaponPalette(armor) : null;
  const helmPalette = helm ? resolveWeaponPalette(helm) : null;
  const relicPalette = relic ? resolveWeaponPalette(relic) : null;

  const isCrownHelm = Boolean(
    helm &&
      (isCrownOfLexiconiaItem(helm) ||
        helm.id === 'helm_astral_crown' ||
        normalizeText(helm.nameVi).includes('vương miện') ||
        normalizeText(helm.nameVi).includes('vương quán'))
  );

  const armorPrimary = armorPalette ? armorPalette[2] : '#4a5b82';
  const armorTrim = armorPalette ? armorPalette[4] : '#cbd5e1';

  const classId = normalizeHeroClassId(hero?.heroClass as HeroClassId | undefined);
  const storyCloakKey = hero?.storyProgress?.flags?.story_cloak_theme;
  const storyCloakColor =
    typeof storyCloakKey === 'string' ? STORY_CLOAK_THEMES[storyCloakKey] : undefined;

  const cloakColor =
    storyCloakColor ??
    (relicPalette ? relicPalette[2] : undefined) ??
    CLASS_DEFAULT_CLOAK[classId];

  const helmCrest = isCrownHelm
    ? '#fbbf24'
    : helmPalette
      ? helmPalette[4]
      : cloakColor;

  const hasAura =
    rarityTier === 'epic' || rarityTier === 'legendary' || rarityTier === 'mythic';
  const auraStrength =
    rarityTier === 'mythic'
      ? 2
      : rarityTier === 'legendary'
        ? 1.5
        : rarityTier === 'epic'
          ? 1
          : 0;

  const auraColor =
    rarityTier === 'mythic'
      ? '#fde047'
      : rarityTier === 'legendary'
        ? '#f59e0b'
        : ELEMENT_AURA_COLORS[element];

  return {
    weaponShape,
    element,
    rarityTier,
    armorPrimary,
    armorTrim,
    helmCrest,
    cloakColor,
    weaponBladeColor,
    weaponGlowColor,
    slashTrailColor,
    auraColor,
    hasAura,
    auraStrength,
    isCrownHelm,
    weaponNameVi: weapon?.nameVi,
    armorNameVi: armor?.nameVi,
  };
}
