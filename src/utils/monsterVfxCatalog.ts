import { isRegisteredPixelFxId, type PixelFxId } from './pixelfxRegistry';
import type { HexPalette6 } from './weaponVfxCatalog';

export type MonsterArchetype =
  | 'slime'
  | 'dummy_golem'
  | 'beast'
  | 'clockwork'
  | 'wraith'
  | 'undead_knight'
  | 'dragon_boss'
  | 'pvp_mirror';

export const MONSTER_ARCHETYPES: readonly MonsterArchetype[] = [
  'slime',
  'dummy_golem',
  'beast',
  'clockwork',
  'wraith',
  'undead_knight',
  'dragon_boss',
  'pvp_mirror',
];

export type MonsterAttackKind = 'normal' | 'heavy' | 'boss_skill';

export interface MonsterEnemyInput {
  id?: string;
  name?: string;
  chapterId?: number | string;
  isBoss?: boolean;
  isElite?: boolean;
  /** Gợi ý bổ sung (SpriteType của encounter, ví dụ 'clock_owl') */
  sprite?: string;
  /** Gợi ý bổ sung (EncounterKind, ví dụ 'shadow_mimic') */
  kind?: string;
}

export interface MonsterVisualProfile {
  archetype: MonsterArchetype;
  scale: number;
  isBoss: boolean;
  isElite: boolean;
  bodyPalette: HexPalette6;
  skillPalette: HexPalette6;
}

export interface MonsterAttackVfx {
  anim: 'attack' | 'cast';
  backFxId?: PixelFxId;
  frontFxId: PixelFxId;
  impactFxId: PixelFxId;
  palette: string[];
  flip: true;
  hitStopSec: number;
  shakeAmp: number;
  isProjectile?: boolean;
}

const BODY_PALETTES: Record<MonsterArchetype, HexPalette6> = {
  slime: ['#0c2a3a', '#14607a', '#1f9bb5', '#4fd0d8', '#9cf0ea', '#e6fffb'],
  dummy_golem: ['#2a1d10', '#5b3d1f', '#8a5f32', '#b98a4e', '#dfb877', '#f6e2b0'],
  beast: ['#1d1710', '#3d3224', '#5e4d38', '#857052', '#b49c76', '#e0cfa8'],
  clockwork: ['#2a1a05', '#5e3b0b', '#a0661a', '#d89a2c', '#f6cf62', '#fff2b0'],
  wraith: ['#0d0a1f', '#241a4a', '#463380', '#7a5cc2', '#b69bf0', '#ece0ff'],
  undead_knight: ['#10141c', '#273041', '#46556e', '#6f819e', '#a4b4cc', '#e2ecfa'],
  dragon_boss: ['#1c0707', '#4a0f12', '#8a1c1f', '#c83a2c', '#f27a44', '#ffd9a0'],
  pvp_mirror: ['#0a1020', '#1c2a4a', '#365a8e', '#5b8ed0', '#9bc4f5', '#e4f2ff'],
};

const SKILL_PALETTES: Record<MonsterArchetype, HexPalette6> = {
  slime: ['#06222e', '#0d5a78', '#18a2cc', '#4fd8f2', '#a5f0ff', '#f0ffff'],
  dummy_golem: ['#2e1405', '#7a3a0c', '#c06a14', '#f09a28', '#ffd060', '#fff4c0'],
  beast: ['#1a2a0c', '#3a5e16', '#68a022', '#9ee03a', '#d0ff80', '#f4ffd8'],
  clockwork: ['#10205a', '#2540a8', '#3d7af0', '#7ab4ff', '#c0e0ff', '#fffbd0'],
  wraith: ['#12062a', '#38106a', '#6a1fb0', '#a84ef0', '#d89cff', '#f8e8ff'],
  undead_knight: ['#1a0a24', '#431a5e', '#7a2ea0', '#b05ad0', '#e0a0f0', '#fbe8ff'],
  dragon_boss: ['#2a0505', '#7a1208', '#d02a0a', '#ff6a1a', '#ffc040', '#fff2b8'],
  pvp_mirror: ['#0a1a2e', '#14407a', '#2a7ad0', '#58b8ff', '#a8e0ff', '#f0faff'],
};

const BOSS_TINT_OVERRIDES: Partial<Record<MonsterArchetype, HexPalette6>> = {
  slime: ['#2a1204', '#7a3a0c', '#c88a1a', '#f6c83a', '#ffe88a', '#fffbe0'],
};

/** Bỏ dấu tiếng Việt + hạ chữ thường để khớp từ khóa ổn định. */
function normalizeText(input: string): string {
  return input
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'd')
    .toLowerCase()
    .replace(/[_\-./]+/g, ' ');
}

function hasWord(text: string, words: readonly string[]): boolean {
  return words.some((w) => new RegExp(`(^|\\s)${w}`).test(text));
}

function detectArchetype(enemy: MonsterEnemyInput, boss: boolean): MonsterArchetype {
  const text = normalizeText(
    [enemy.id, enemy.name, enemy.sprite, enemy.kind].filter(Boolean).join(' ')
  );

  if (hasWord(text, ['pvp', 'mirror', 'shadow mimic', 'bong guong', 'guong'])) {
    return 'pvp_mirror';
  }
  if (hasWord(text, ['malakor', 'leviathan', 'rong', 'dragon', 'drake', 'obsidian dragon'])) {
    return 'dragon_boss';
  }
  if (hasWord(text, ['dong ho', 'chronos', 'clock', 'gear', 'banh rang', 'chrono'])) {
    return 'clockwork';
  }
  if (hasWord(text, ['bu nhin', 'dummy', 'golem'])) return 'dummy_golem';
  if (hasWord(text, ['slime', 'gelato'])) return 'slime';
  if (hasWord(text, ['bong ma', 'so nguyen', 'wraith', 'ghost', 'phantom', 'shadow sentinel'])) {
    return 'wraith';
  }
  if (
    hasWord(text, [
      've binh',
      'ky si',
      'knight',
      'guardian',
      'warden',
      'sentinel',
      'librarian',
    ])
  ) {
    return 'undead_knight';
  }
  if (hasWord(text, ['soi', 'yeu tinh', 'wolf', 'goblin', 'spider', 'nhen'])) return 'beast';

  // Dự phòng theo bậc & chương
  if (boss) return 'dragon_boss';
  switch (enemy.chapterId) {
    case 1:
    case 'meadow':
      return 'slime';
    case 2:
    case 'clockwork':
      return 'clockwork';
    case 3:
    case 'citadel':
      return 'undead_knight';
    default:
      return 'beast';
  }
}

/**
 * Hàm thuần: nhận diện khuôn tạo hình, tỉ lệ & bảng màu 6 mã hex cho quái/Boss
 * theo tên, chương và bậc quái.
 */
export function resolveMonsterVisualProfile(
  enemy: MonsterEnemyInput
): MonsterVisualProfile {
  const kind = enemy.kind ?? '';
  const isBoss = Boolean(enemy.isBoss) || kind === 'boss';
  const isElite = !isBoss && (Boolean(enemy.isElite) || kind === 'elite');
  const archetype = detectArchetype(enemy, isBoss);
  const scale = isBoss ? 1.35 : isElite ? 1.15 : 1.0;
  const bodyPalette =
    (isBoss && BOSS_TINT_OVERRIDES[archetype]) || BODY_PALETTES[archetype];
  return {
    archetype,
    scale,
    isBoss,
    isElite,
    bodyPalette: [...bodyPalette] as HexPalette6,
    skillPalette: [...SKILL_PALETTES[archetype]] as HexPalette6,
  };
}

interface NormalHeavySpec {
  anim: 'attack' | 'cast';
  front: PixelFxId;
  impact: PixelFxId;
  projectile?: boolean;
}

const NORMAL_SPECS: Record<MonsterArchetype, NormalHeavySpec> = {
  slime: { anim: 'attack', front: 'moves/dash-strike', impact: 'impacts/hit-flash' },
  dummy_golem: { anim: 'attack', front: 'moves/ground-pound', impact: 'impacts/hit-flash' },
  beast: { anim: 'attack', front: 'melee/claw-swipe', impact: 'impacts/hit-flash' },
  clockwork: {
    anim: 'cast',
    front: 'arcane/arcane-orb',
    impact: 'impacts/hit-flash',
    projectile: true,
  },
  wraith: { anim: 'attack', front: 'melee/scythe-reap', impact: 'impacts/hit-flash' },
  undead_knight: { anim: 'attack', front: 'melee/sword-slash', impact: 'impacts/hit-flash' },
  dragon_boss: {
    anim: 'cast',
    front: 'fire/fireball-throw',
    impact: 'impacts/hit-flash',
    projectile: true,
  },
  pvp_mirror: { anim: 'attack', front: 'melee/double-slash', impact: 'impacts/hit-flash' },
};

const HEAVY_SPECS: Record<MonsterArchetype, NormalHeavySpec> = {
  slime: { anim: 'attack', front: 'moves/earth-stomp', impact: 'impacts/critical-hit' },
  dummy_golem: { anim: 'attack', front: 'melee/hammer-smash', impact: 'impacts/critical-hit' },
  beast: { anim: 'attack', front: 'melee/heavy-cleave', impact: 'impacts/critical-hit' },
  clockwork: {
    anim: 'cast',
    front: 'arcane/arcane-missiles',
    impact: 'impacts/critical-hit',
    projectile: true,
  },
  wraith: {
    anim: 'cast',
    front: 'shadow/dark-explosion',
    impact: 'impacts/critical-hit',
  },
  undead_knight: { anim: 'attack', front: 'melee/heavy-cleave', impact: 'impacts/critical-hit' },
  dragon_boss: { anim: 'cast', front: 'fire/fire-breath', impact: 'impacts/critical-hit' },
  pvp_mirror: { anim: 'cast', front: 'arcane/arcane-beam', impact: 'impacts/critical-hit' },
};

const BOSS_SKILL_FRONT: Record<MonsterArchetype, PixelFxId> = {
  slime: 'ice/blizzard-vortex',
  dummy_golem: 'fire/fire-tornado',
  beast: 'fire/fire-tornado',
  clockwork: 'lightning/chain-lightning',
  wraith: 'shadow/dark-explosion',
  undead_knight: 'shadow/dark-explosion',
  dragon_boss: 'fire/fire-tornado',
  pvp_mirror: 'lightning/chain-lightning',
};

/**
 * Hàm thuần: chọn hiệu ứng `pixelfx` (chỉ dùng các ID đã đăng ký) cho đòn đánh của quái.
 * Luôn `flip: true` để bay từ phải sang trái hướng về Hiệp Sĩ.
 */
export function resolveMonsterAttackVfx(
  profile: MonsterVisualProfile,
  attackKind: MonsterAttackKind
): MonsterAttackVfx {
  const palette = [...profile.skillPalette];
  const arch = profile.archetype;

  if (attackKind === 'boss_skill') {
    return {
      anim: 'cast',
      backFxId: 'arcane/magic-circle-cast',
      frontFxId: BOSS_SKILL_FRONT[arch],
      impactFxId: 'impacts/critical-hit',
      palette,
      flip: true,
      hitStopSec: 0.16,
      shakeAmp: 5,
    };
  }

  const spec = attackKind === 'heavy' ? HEAVY_SPECS[arch] : NORMAL_SPECS[arch];
  const heavy = attackKind === 'heavy';
  const vfx: MonsterAttackVfx = {
    anim: spec.anim,
    frontFxId: spec.front,
    impactFxId: spec.impact,
    palette,
    flip: true,
    hitStopSec: heavy ? 0.11 : 0.06,
    shakeAmp: heavy ? 3.5 : 1.8,
  };
  if (spec.projectile) vfx.isProjectile = true;
  return vfx;
}

/** Kiểm tra mọi ID hiệu ứng trong spec đều nằm trong registry. */
export function isMonsterVfxRegistered(vfx: MonsterAttackVfx): boolean {
  return [vfx.backFxId, vfx.frontFxId, vfx.impactFxId].every(
    (id) => id === undefined || isRegisteredPixelFxId(id)
  );
}
