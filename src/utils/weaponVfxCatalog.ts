import {
  normalizeGearRarity,
  type GachaRarity,
  type GearItem,
  type HeroClassId,
  type KnightAnimState,
  type VfxElement,
  type WeaponArchetype,
} from '../types/game';
import { normalizeHeroClassId } from './tacticalBuild';
import type { PixelFxId } from './pixelfxRegistry';

export const WEAPON_ARCHETYPES: readonly WeaponArchetype[] = [
  'sword',
  'greatsword',
  'dagger',
  'hammer',
  'scythe',
  'bow',
  'staff',
] as const;

export const WEAPON_ARCHETYPE_LABEL_VI: Record<WeaponArchetype, string> = {
  sword: 'Kiếm',
  greatsword: 'Trọng Kiếm',
  dagger: 'Song Đao',
  hammer: 'Chiến Chùy',
  scythe: 'Lưỡi Hái',
  bow: 'Cung Tiễn',
  staff: 'Pháp Trượng',
};

export const VFX_ELEMENT_LABEL_VI: Record<VfxElement, string> = {
  steel: 'Thép',
  meadow: 'Thảo Nguyên',
  clockwork: 'Thời Không',
  obsidian: 'Hắc Diện',
  fire: 'Hỏa',
  ice: 'Băng',
  lightning: 'Lôi',
  holy: 'Thánh Quang',
  shadow: 'Bóng Tối',
  mythic: 'Thánh Ngữ',
};

export type CombatVfxAction =
  | 'normal'
  | 'heavy'
  | 'voice_chant'
  | 'parry'
  | 'ultimate'
  | 'skill_break'
  | 'enemy_attack'
  | 'heal';

export interface CombatVfxSpec {
  heroAnim: KnightAnimState;
  backFxId?: PixelFxId;
  frontFxId: PixelFxId;
  impactFxId?: PixelFxId;
  palette: string[];
  hitStopSec: number;
  shakeAmp: number;
  projectile?: boolean;
}

export interface ResolveCombatVfxParams {
  action: CombatVfxAction;
  weapon?: GearItem | null;
  helm?: GearItem | null;
  heroClass?: HeroClassId;
  companionId?: string | null;
}

export type HexPalette6 = [string, string, string, string, string, string];

export const WORDBREAKER_PALETTE: HexPalette6 = [
  '#2a1704',
  '#6b3c0a',
  '#b87414',
  '#f2b622',
  '#ffe57a',
  '#fffce8',
];

export const CROWN_OF_LEXICONIA_PALETTE: HexPalette6 = [
  '#1b0c36',
  '#451b7a',
  '#7b38c8',
  '#c170f5',
  '#f5c852',
  '#fff7d6',
];

const ELEMENT_PALETTES: Record<VfxElement, HexPalette6> = {
  steel: ['#161b26', '#2e384b', '#52607a', '#8192ad', '#bcc8dc', '#f0f5ff'],
  meadow: ['#0b2116', '#16452b', '#227446', '#35b068', '#7be39c', '#dcffe6'],
  clockwork: ['#121d33', '#1f3963', '#2e629c', '#459ad4', '#86d2fa', '#e0f6ff'],
  obsidian: ['#140b24', '#2c154a', '#52227d', '#8638ba', '#c074f0', '#f1d6ff'],
  fire: ['#260a0d', '#5c1418', '#a3261b', '#e3551c', '#ffa333', '#fff0b8'],
  ice: ['#0a1833', '#153466', '#225ba3', '#3b95de', '#87d4ff', '#e8f9ff'],
  lightning: ['#101336', '#232c7a', '#3b58c7', '#5ea1ff', '#a8deff', '#f2fbff'],
  holy: ['#2a1a07', '#66400e', '#ab7218', '#e8b32c', '#ffe478', '#fffce6'],
  shadow: ['#0c0617', '#1e0e38', '#3c1b69', '#672fa3', '#9e5cd9', '#dec4ff'],
  mythic: ['#2b1805', '#6e3f0b', '#bd7916', '#f5bc24', '#ffe780', '#fffdf0'],
};

const RARITY_BASE_PALETTES: Record<GachaRarity, HexPalette6> = {
  basic: ELEMENT_PALETTES.steel,
  intermediate: ELEMENT_PALETTES.meadow,
  advanced: ELEMENT_PALETTES.clockwork,
  epic: ELEMENT_PALETTES.obsidian,
  legendary: ELEMENT_PALETTES.mythic,
};

function stableHash(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function normalizeText(value?: string | null): string {
  return (value ?? '').toLowerCase().trim();
}

export function isWordbreakerItem(item?: GearItem | null): boolean {
  if (!item) return false;
  const id = normalizeText(item.id);
  const name = normalizeText(item.nameVi);
  return (
    id === 'gacha_leg_wordbreaker' ||
    id.includes('wordbreaker') ||
    name.includes('wordbreaker') ||
    name.includes('thánh kiếm phá ngữ')
  );
}

export function isCrownOfLexiconiaItem(item?: GearItem | null): boolean {
  if (!item) return false;
  const id = normalizeText(item.id);
  const name = normalizeText(item.nameVi);
  return (
    id === 'gacha_leg_crown_of_lexiconia' ||
    id.includes('crown_of_lexiconia') ||
    name.includes('crown of lexiconia') ||
    name.includes('vương miện toàn tri')
  );
}

/**
 * Suy luận tất định 100% một trong 7 chủng loại vũ khí từ tên / id / chỉ số
 * cho mọi vũ khí trong `gachaCatalog300.ts` và vũ khí khởi đầu.
 */
export function resolveWeaponArchetype(item?: GearItem | null): WeaponArchetype {
  if (!item) return 'sword';
  if (item.weaponType && WEAPON_ARCHETYPES.includes(item.weaponType)) {
    return item.weaponType;
  }

  const text = `${normalizeText(item.nameVi)} ${normalizeText(item.id)}`;
  const hashKey = `${item.id}|${item.nameVi}|${item.baseAtk}|${item.baseDef}`;
  const hash = stableHash(hashKey);

  // 1. Ưu tiên tuyệt đối các từ khóa chủng loại rõ ràng
  if (isWordbreakerItem(item)) return 'greatsword';
  if (
    text.includes('kiếm bản') ||
    text.includes('cự kiếm') ||
    text.includes('đại kiếm') ||
    text.includes('trọng kiếm') ||
    text.includes('greatsword') ||
    text.includes('khởi nguyên')
  ) {
    return 'greatsword';
  }
  if (
    text.includes('búa') ||
    text.includes('chùy') ||
    text.includes('hammer') ||
    text.includes('mace')
  ) {
    return 'hammer';
  }
  if (
    text.includes('lưỡi hái') ||
    text.includes('liềm') ||
    text.includes('scythe') ||
    text.includes('trường đao')
  ) {
    return 'scythe';
  }
  if (
    text.includes('cung') ||
    text.includes('nỏ') ||
    text.includes('crossbow') ||
    text.includes('bow') ||
    text.includes('tiễn')
  ) {
    return 'bow';
  }
  if (
    text.includes('song đao') ||
    text.includes('dao') ||
    text.includes('chủy thủ') ||
    text.includes('đoản') ||
    text.includes('dagger')
  ) {
    return 'dagger';
  }
  if (
    text.includes('quyền trượng') ||
    text.includes('pháp trượng') ||
    text.includes('bút trượng') ||
    text.includes('trượng') ||
    text.includes('sách phép') ||
    text.includes('cổ thư') ||
    text.includes('staff') ||
    text.includes('wand')
  ) {
    return 'staff';
  }

  // 2. Nhóm vũ khí cán dài / gươm trong kho 300 món phân bổ tất định
  // sang các chủng loại cận chiến nặng & tầm xa (hammer / scythe / bow / greatsword)
  if (text.includes('thương') || text.includes('spear') || text.includes('lance')) {
    if (
      text.includes('đá cuội') ||
      text.includes('sắt non') ||
      text.includes('đồng đỏ') ||
      text.includes('hổ phách') ||
      text.includes('đồng hồ')
    ) {
      return 'hammer';
    }
    if (
      text.includes('nhật thực') ||
      text.includes('băng hà') ||
      text.includes('tinh vân') ||
      text.includes('mực xanh') ||
      text.includes('thép xanh')
    ) {
      return 'scythe';
    }
    if (
      text.includes('phong linh') ||
      text.includes('thảo nguyên') ||
      text.includes('gỗ sồi') ||
      text.includes('thiên thanh') ||
      text.includes('lục bảo') ||
      text.includes('lam ngọc')
    ) {
      return 'bow';
    }
    const polearmPool: WeaponArchetype[] = ['hammer', 'scythe', 'bow'];
    return polearmPool[hash % polearmPool.length];
  }

  if (text.includes('gươm')) {
    if (text.includes('đá cuội') || text.includes('sắt non') || text.includes('đồng đỏ')) {
      return 'greatsword';
    }
    if (text.includes('bụi phấn') || text.includes('giấy dó')) {
      return 'hammer';
    }
    return 'sword';
  }

  if (text.includes('kiếm') || text.includes('blade') || text.includes('sword')) {
    if (text.includes('cổ ngữ') && hash % 3 === 0) {
      return 'greatsword';
    }
    return 'sword';
  }

  // 3. Hash dự phòng phân bổ đều cả 7 loại
  return WEAPON_ARCHETYPES[hash % WEAPON_ARCHETYPES.length];
}

export function resolveWeaponElement(item?: GearItem | null): VfxElement {
  if (!item) return 'steel';
  if (item.vfxElement) return item.vfxElement;
  if (isWordbreakerItem(item) || isCrownOfLexiconiaItem(item)) return 'mythic';

  const rarity = normalizeGearRarity(item.rarity);
  const text = `${normalizeText(item.nameVi)} ${normalizeText(item.id)}`;

  if (rarity === 'legendary' || item.setId === 'mythic') return 'mythic';

  if (
    text.includes('lôi') ||
    text.includes('sét') ||
    text.includes('điện') ||
    text.includes('tinh tú')
  ) {
    return 'lightning';
  }
  if (
    text.includes('hỏa') ||
    text.includes('lửa') ||
    text.includes('phượng hoàng') ||
    text.includes('nhật thực') ||
    text.includes('đồng đỏ') ||
    text.includes('hổ phách')
  ) {
    return 'fire';
  }
  if (
    text.includes('băng') ||
    text.includes('tuyết') ||
    text.includes('lam ngọc') ||
    text.includes('thiên thanh')
  ) {
    return 'ice';
  }
  if (
    text.includes('thánh') ||
    text.includes('hoàng kim') ||
    text.includes('bút lông vàng') ||
    text.includes('vương')
  ) {
    return 'holy';
  }
  if (
    text.includes('bóng đêm') ||
    text.includes('hồi âm tím') ||
    text.includes('long mực') ||
    text.includes('linh hồn')
  ) {
    return 'shadow';
  }
  if (
    item.setId === 'obsidian' ||
    text.includes('hắc diện') ||
    text.includes('hắc kiếm') ||
    text.includes('phá giáp')
  ) {
    return 'obsidian';
  }
  if (
    item.setId === 'clockwork' ||
    text.includes('đồng hồ') ||
    text.includes('chronos') ||
    text.includes('thời không') ||
    text.includes('tinh vân')
  ) {
    return 'clockwork';
  }
  if (
    item.setId === 'meadow' ||
    text.includes('thảo nguyên') ||
    text.includes('lục bảo') ||
    text.includes('rừng') ||
    text.includes('ngọc bích') ||
    text.includes('phong linh') ||
    text.includes('gỗ sồi')
  ) {
    return 'meadow';
  }

  switch (rarity) {
    case 'basic':
      return 'steel';
    case 'intermediate':
      return 'meadow';
    case 'advanced':
      return 'clockwork';
    case 'epic':
      return 'obsidian';
    default:
      return 'steel';
  }
}

/**
 * Trả về dải 6 mã hex tối → sáng theo 5 bậc hiếm và nguyên tố.
 * Có bảng màu riêng cho 2 bảo vật Huyền Thoại (`Wordbreaker` & `Crown of Lexiconia`).
 */
export function resolveWeaponPalette(item?: GearItem | null): HexPalette6 {
  if (!item) return [...ELEMENT_PALETTES.steel] as HexPalette6;

  if (isWordbreakerItem(item)) {
    return [...WORDBREAKER_PALETTE] as HexPalette6;
  }
  if (isCrownOfLexiconiaItem(item)) {
    return [...CROWN_OF_LEXICONIA_PALETTE] as HexPalette6;
  }

  const rarity = normalizeGearRarity(item.rarity);
  const element = resolveWeaponElement(item);

  if (rarity === 'basic') {
    return [...RARITY_BASE_PALETTES.basic] as HexPalette6;
  }

  if (rarity === 'legendary') {
    if (item.slot === 'helm' || item.slot === 'relic') {
      return [...CROWN_OF_LEXICONIA_PALETTE] as HexPalette6;
    }
    return [...WORDBREAKER_PALETTE] as HexPalette6;
  }

  if (rarity === 'intermediate') {
    if (element === 'fire') {
      return ['#24140a', '#4d2b12', '#824c1d', '#bd7a2c', '#e6b15c', '#fff0c7'];
    }
    if (element === 'clockwork' || element === 'ice') {
      return ['#0f2029', '#1c3e4d', '#2d687d', '#479bb0', '#87d4e0', '#dcfaff'];
    }
    return [...ELEMENT_PALETTES.meadow] as HexPalette6;
  }

  if (rarity === 'advanced') {
    if (element === 'ice') return [...ELEMENT_PALETTES.ice] as HexPalette6;
    if (element === 'holy') return [...ELEMENT_PALETTES.holy] as HexPalette6;
    return [...ELEMENT_PALETTES.clockwork] as HexPalette6;
  }

  // Epic: nguyên tố đậm
  return [...(ELEMENT_PALETTES[element] ?? ELEMENT_PALETTES.obsidian)] as HexPalette6;
}

export function getWeaponTypeElementLabelVi(item?: GearItem | null): string {
  const archetype = resolveWeaponArchetype(item);
  const element = resolveWeaponElement(item);
  return `${WEAPON_ARCHETYPE_LABEL_VI[archetype]} · ${VFX_ELEMENT_LABEL_VI[element]}`;
}

export function applyFastBattleTiming(
  dt: number,
  hitStopSec: number,
  fastBattleMode: boolean
): { dt: number; hitStopSec: number } {
  if (!fastBattleMode) {
    return { dt, hitStopSec };
  }
  return {
    dt: dt * 1.6,
    hitStopSec: hitStopSec * 0.5,
  };
}

function getWeaponNormalFx(archetype: WeaponArchetype): {
  frontFxId: PixelFxId;
  impactFxId: PixelFxId;
  heroAnim: KnightAnimState;
  projectile?: boolean;
} {
  switch (archetype) {
    case 'sword':
      return {
        heroAnim: 'slash',
        frontFxId: 'melee/sword-slash',
        impactFxId: 'impacts/hit-flash',
      };
    case 'greatsword':
      return {
        heroAnim: 'slash',
        frontFxId: 'melee/heavy-cleave',
        impactFxId: 'impacts/hit-flash',
      };
    case 'dagger':
      return {
        heroAnim: 'slash',
        frontFxId: 'melee/claw-swipe',
        impactFxId: 'impacts/hit-flash',
      };
    case 'hammer':
      return {
        heroAnim: 'slash',
        frontFxId: 'melee/hammer-smash',
        impactFxId: 'impacts/hit-flash',
      };
    case 'scythe':
      return {
        heroAnim: 'slash',
        frontFxId: 'melee/scythe-reap',
        impactFxId: 'impacts/hit-flash',
      };
    case 'bow':
      return {
        heroAnim: 'cast',
        frontFxId: 'projectiles/arrow',
        impactFxId: 'impacts/hit-flash',
        projectile: true,
      };
    case 'staff':
      return {
        heroAnim: 'cast',
        frontFxId: 'arcane/arcane-orb',
        impactFxId: 'impacts/hit-flash',
        projectile: true,
      };
  }
}

function getWeaponHeavyFx(archetype: WeaponArchetype): {
  backFxId?: PixelFxId;
  frontFxId: PixelFxId;
  impactFxId: PixelFxId;
  heroAnim: KnightAnimState;
  projectile?: boolean;
} {
  switch (archetype) {
    case 'sword':
      return {
        heroAnim: 'slash',
        frontFxId: 'melee/double-slash',
        impactFxId: 'impacts/critical-hit',
      };
    case 'greatsword':
      return {
        heroAnim: 'slash',
        backFxId: 'arcane/magic-circle-cast',
        frontFxId: 'moves/dash-strike',
        impactFxId: 'impacts/critical-hit',
      };
    case 'dagger':
      return {
        heroAnim: 'slash',
        frontFxId: 'melee/dagger-flurry',
        impactFxId: 'impacts/critical-hit',
      };
    case 'hammer':
      return {
        heroAnim: 'slash',
        frontFxId: 'moves/ground-pound',
        impactFxId: 'impacts/critical-hit',
      };
    case 'scythe':
      return {
        heroAnim: 'slash',
        backFxId: 'arcane/magic-circle-cast',
        frontFxId: 'shadow/dark-explosion',
        impactFxId: 'impacts/critical-hit',
      };
    case 'bow':
      return {
        heroAnim: 'cast',
        frontFxId: 'moves/arrow-shot',
        impactFxId: 'impacts/critical-hit',
        projectile: true,
      };
    case 'staff':
      return {
        heroAnim: 'cast',
        backFxId: 'arcane/magic-circle-cast',
        frontFxId: 'arcane/arcane-beam',
        impactFxId: 'impacts/critical-hit',
        projectile: true,
      };
  }
}

/**
 * Ánh xạ hành động chiến đấu + vũ khí + mũ + chức nghiệp + linh thú sang `CombatVfxSpec`.
 * Mọi `backFxId`, `frontFxId`, `impactFxId` đều nằm trong 32 hiệu ứng đã đăng ký.
 */
export function resolveCombatVfxSpec(
  params: ResolveCombatVfxParams
): CombatVfxSpec {
  const { action, weapon, helm, heroClass, companionId } = params;
  const archetype = resolveWeaponArchetype(weapon);
  const palette = resolveWeaponPalette(weapon);
  const hasWordbreaker = isWordbreakerItem(weapon);
  const hasCrown =
    isCrownOfLexiconiaItem(helm) || isCrownOfLexiconiaItem(weapon);
  const normalizedClass = normalizeHeroClassId(heroClass);

  // 1. Hồi máu
  if (action === 'heal') {
    if (hasCrown) {
      return {
        heroAnim: 'cast',
        backFxId: 'holy/halo',
        frontFxId: 'arcane/arcane-missiles',
        impactFxId: 'holy/healing-ring',
        palette: [...CROWN_OF_LEXICONIA_PALETTE],
        hitStopSec: 0,
        shakeAmp: 0,
      };
    }
    return {
      heroAnim: 'cast',
      backFxId: 'holy/halo',
      frontFxId: 'holy/healing-ring',
      impactFxId: 'holy/blessing',
      palette: [...ELEMENT_PALETTES.meadow],
      hitStopSec: 0,
      shakeAmp: 0,
    };
  }

  // 2. Parry / Đỡ đòn
  if (action === 'parry') {
    return {
      heroAnim: 'parry',
      backFxId: 'holy/divine-shield',
      frontFxId: 'impacts/hit-flash',
      impactFxId: 'impacts/critical-hit',
      palette: hasCrown
        ? [...CROWN_OF_LEXICONIA_PALETTE]
        : [...ELEMENT_PALETTES.holy],
      hitStopSec: 0.08,
      shakeAmp: 2.2,
    };
  }

  // 3. Quái tấn công Hiệp Sĩ
  if (action === 'enemy_attack') {
    return {
      heroAnim: 'hurt',
      frontFxId: 'melee/claw-swipe',
      impactFxId: 'impacts/hit-flash',
      palette: [...ELEMENT_PALETTES.fire],
      hitStopSec: 0.06,
      shakeAmp: 3,
    };
  }

  // 4. Phá Giáp (Skill Break / Syntax Weaver)
  if (action === 'skill_break') {
    if (hasWordbreaker) {
      return {
        heroAnim: 'slash',
        backFxId: 'arcane/magic-circle-cast',
        frontFxId: 'melee/heavy-cleave',
        impactFxId: 'holy/holy-smite',
        palette: [...WORDBREAKER_PALETTE],
        hitStopSec: 0.14,
        shakeAmp: 4.5,
      };
    }
    return {
      heroAnim: 'slash',
      backFxId: 'arcane/magic-circle-cast',
      frontFxId: 'moves/ground-pound',
      impactFxId: 'impacts/critical-hit',
      palette,
      hitStopSec: 0.12,
      shakeAmp: 3.8,
    };
  }

  // 5. Hô Chú Ngữ (Voice Chant) — riêng cho 3 Chức Nghiệp & Vương Miện Toàn Tri
  if (action === 'voice_chant') {
    if (hasCrown) {
      return {
        heroAnim: 'cast',
        backFxId: 'holy/halo',
        frontFxId: 'arcane/arcane-missiles',
        impactFxId: 'holy/healing-ring',
        palette: [...CROWN_OF_LEXICONIA_PALETTE],
        hitStopSec: 0.11,
        shakeAmp: 3.2,
        projectile: true,
      };
    }
    if (normalizedClass === 'duelist') {
      return {
        heroAnim: 'cast',
        backFxId: 'arcane/magic-circle-cast',
        frontFxId: 'lightning/chain-lightning',
        impactFxId: 'impacts/critical-hit',
        palette: [...ELEMENT_PALETTES.lightning],
        hitStopSec: 0.1,
        shakeAmp: 3,
        projectile: true,
      };
    }
    if (normalizedClass === 'arcanist') {
      return {
        heroAnim: 'cast',
        backFxId: 'arcane/magic-circle-cast',
        frontFxId: 'arcane/arcane-missiles',
        impactFxId: 'shadow/dark-explosion',
        palette: [...ELEMENT_PALETTES.obsidian],
        hitStopSec: 0.11,
        shakeAmp: 3.4,
        projectile: true,
      };
    }
    // scholar
    return {
      heroAnim: 'cast',
      backFxId: 'holy/blessing',
      frontFxId: 'holy/holy-smite',
      impactFxId: 'holy/healing-ring',
      palette: [...ELEMENT_PALETTES.holy],
      hitStopSec: 0.1,
      shakeAmp: 2.8,
    };
  }

  // 6. Tuyệt Chiêu Linh Thú (Ultimate) — riêng cho 4 Linh Thú
  if (action === 'ultimate') {
    const cid = normalizeText(companionId);
    if (cid === 'ink_drake' || cid === 'ink_dragon') {
      return {
        heroAnim: 'cast',
        backFxId: 'fire/fire-tornado',
        frontFxId: 'fire/fire-breath',
        impactFxId: 'shadow/dark-explosion',
        palette: [...ELEMENT_PALETTES.fire],
        hitStopSec: 0.14,
        shakeAmp: 4.2,
        projectile: true,
      };
    }
    if (cid === 'chrono_owl' || cid === 'chronos_owl' || cid === 'rune_owl') {
      return {
        heroAnim: 'cast',
        backFxId: 'arcane/magic-circle-cast',
        frontFxId: 'ice/blizzard-vortex',
        impactFxId: 'ice/frost-nova',
        palette: [...ELEMENT_PALETTES.ice],
        hitStopSec: 0.12,
        shakeAmp: 3.6,
      };
    }
    if (cid === 'lexi_fox' || cid === 'lexicon_fox' || cid === 'echo_cat') {
      return {
        heroAnim: 'cast',
        backFxId: 'holy/blessing',
        frontFxId: 'lightning/chain-lightning',
        impactFxId: 'impacts/critical-hit',
        palette: [...ELEMENT_PALETTES.lightning],
        hitStopSec: 0.12,
        shakeAmp: 3.8,
        projectile: true,
      };
    }
    if (cid === 'azure_slime' || cid === 'ink_slime') {
      return {
        heroAnim: 'cast',
        backFxId: 'holy/healing-ring',
        frontFxId: 'moves/earth-stomp',
        impactFxId: 'ice/frost-nova',
        palette: [...ELEMENT_PALETTES.clockwork],
        hitStopSec: 0.11,
        shakeAmp: 3.4,
      };
    }
    return {
      heroAnim: 'cast',
      backFxId: 'arcane/magic-circle-cast',
      frontFxId: 'fire/fireball-throw',
      impactFxId: 'impacts/critical-hit',
      palette: hasWordbreaker ? [...WORDBREAKER_PALETTE] : palette,
      hitStopSec: 0.13,
      shakeAmp: 4,
      projectile: true,
    };
  }

  // 7. Combo đặc biệt đa tầng cho 2 món Huyền Thoại trên đòn Thường / Trọng Kích
  if (hasWordbreaker) {
    return {
      heroAnim: 'slash',
      backFxId: 'arcane/magic-circle-cast',
      frontFxId: 'melee/heavy-cleave',
      impactFxId: 'holy/holy-smite',
      palette: [...WORDBREAKER_PALETTE],
      hitStopSec: action === 'heavy' ? 0.14 : 0.08,
      shakeAmp: action === 'heavy' ? 4.5 : 2.6,
    };
  }

  // Nếu đang preview trực tiếp Vương Miện Toàn Tri như 1 món đồ
  if (isCrownOfLexiconiaItem(weapon)) {
    return {
      heroAnim: 'cast',
      backFxId: 'holy/halo',
      frontFxId: 'arcane/arcane-missiles',
      impactFxId: 'holy/healing-ring',
      palette: [...CROWN_OF_LEXICONIA_PALETTE],
      hitStopSec: action === 'heavy' ? 0.12 : 0.07,
      shakeAmp: action === 'heavy' ? 3.4 : 1.8,
      projectile: true,
    };
  }

  // 8. Đòn Đánh Thường / Trọng Kích theo 7 Chủng Loại Vũ Khí
  if (action === 'heavy') {
    const heavy = getWeaponHeavyFx(archetype);
    return {
      heroAnim: heavy.heroAnim,
      backFxId: heavy.backFxId ?? (hasCrown ? 'holy/halo' : undefined),
      frontFxId: heavy.frontFxId,
      impactFxId: heavy.impactFxId,
      palette,
      hitStopSec: 0.11,
      shakeAmp: 3.2,
      projectile: heavy.projectile,
    };
  }

  const normal = getWeaponNormalFx(archetype);
  return {
    heroAnim: normal.heroAnim,
    backFxId: hasCrown ? 'holy/halo' : undefined,
    frontFxId: normal.frontFxId,
    impactFxId: normal.impactFxId,
    palette,
    hitStopSec: 0.06,
    shakeAmp: 1.6,
    projectile: normal.projectile,
  };
}

/**
 * Trả về cặp màu vệt chém (`slashTrailColor`) và ánh sáng vũ khí (`weaponGlowColor`)
 * đồng bộ 100% với bảng màu `resolveWeaponPalette` của `weaponVfxCatalog.ts`.
 */
export function getWeaponSlashAndGlowColors(item?: GearItem | null): {
  slashTrailColor: string;
  weaponGlowColor: string;
} {
  const palette = resolveWeaponPalette(item);
  return {
    slashTrailColor: palette[4],
    weaponGlowColor: palette[4],
  };
}
