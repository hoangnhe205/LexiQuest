import type {
  AuraId,
  GearItem,
  HeroClassId,
  HeroSaveState,
  KnightAnimState,
  WeaponArchetype,
} from '../types/game';
import { getEffectiveEquippedGear } from './guildVaultAndStories';
import {
  getFramePainter,
  hexToUint32,
  type FrameBuffer,
  type PainterLike,
} from './pixelfxAdapter';
import { normalizeHeroClassId } from './tacticalBuild';
import { AURA_META, resolveHeroAura } from './visualAura';
import {
  isCrownOfLexiconiaItem,
  isWordbreakerItem,
  resolveWeaponArchetype,
  resolveWeaponPalette,
  type HexPalette6,
} from './weaponVfxCatalog';

export interface KnightPoseTransform {
  bodyOffsetX: number;
  bodyOffsetY: number;
  bodyTiltRad: number;
  handOffsetX: number;
  handOffsetY: number;
  weaponAngleRad: number;
  capeFlutter: number;
  hitFlashAlpha: number;
  shieldRaise: number;
  castGlow: number;
}

export interface KnightVisualLoadout {
  capeColor: string;
  capeShadowColor: string;
  capeHighlightColor: string;
  armorPalette: HexPalette6;
  helmPalette: HexPalette6;
  isCrownHelm: boolean;
  weaponArchetype: WeaponArchetype;
  weaponPalette: HexPalette6;
  isWordbreaker: boolean;
  auraId: AuraId;
  /** Màu ánh mắt khe mũ trụ theo Chức Nghiệp / Hào Quang (tùy chọn để giữ tương thích ngược) */
  visorColor?: string;
}

export interface DrawKnightOptions {
  /** Chân Hiệp Sĩ tại tọa độ (x, groundY) trên FrameBuffer */
  x: number;
  groundY: number;
  anim: KnightAnimState;
  /** Tiến trình hoạt ảnh (0..1 cho one-shot, hoặc thời gian liên tục tính bằng giây cho idle) */
  phase: number;
  loadout: KnightVisualLoadout;
  flip?: boolean;
  scale?: number;
  /** Màu ánh sáng viền nhẹ từ bối cảnh sân đấu */
  rimColor?: string;
  /** Độ mờ tổng thể (dùng cho PvP Mirror bóng ma) */
  alpha?: number;
  /** Bỏ qua bóng chân mặc định nếu sân đấu đã tự vẽ bóng */
  skipShadow?: boolean;
}

/**
 * Tông áo choàng dịu hài hòa nền tối (giữ `#7c3aed` cho arcanist để tương thích bài test hiện có,
 * lớp vẽ sẽ tự đổ bóng hue-shifting sâu vào vùng tối).
 */
const CLASS_CAPE_COLORS: Record<
  'duelist' | 'arcanist' | 'scholar',
  { base: string; shadow: string; highlight: string; visor: string }
> = {
  duelist: {
    base: '#34589e',
    shadow: '#172042',
    highlight: '#7ea6e0',
    visor: '#7dd3fc',
  },
  arcanist: {
    base: '#7c3aed',
    shadow: '#24144a',
    highlight: '#b894f6',
    visor: '#d8b4fe',
  },
  scholar: {
    base: '#19755a',
    shadow: '#0d2b2e',
    highlight: '#6bcfa8',
    visor: '#6ee7b7',
  },
};

/** Giáp bạc-chàm chuẩn Hue-Shifting (tối ngả chàm/tím, sáng ánh bạc ấm) */
const DEFAULT_ARMOR_PALETTE: HexPalette6 = [
  '#13182b',
  '#283052',
  '#4a5b82',
  '#7c92b8',
  '#c4d4ea',
  '#f8fafc',
];

const DEFAULT_HELM_PALETTE: HexPalette6 = [
  '#13182b',
  '#2a3356',
  '#4f618a',
  '#849ac0',
  '#ccdbee',
  '#f8fafc',
];

const CROWN_GOLD_PALETTE: HexPalette6 = [
  '#2b1719',
  '#753d14',
  '#be7c1b',
  '#eab328',
  '#fde68a',
  '#fffbeb',
];

const SELECTIVE_INDIGO = hexToUint32('#13182b');
const WARM_SILVER = hexToUint32('#f8fafc');
const WARM_GOLD_GLINT = hexToUint32('#fde68a');
const WHITE_FLASH = hexToUint32('#ffffff');

const LEATHER_OUTLINE = hexToUint32('#1e1424');
const LEATHER_SHADOW = hexToUint32('#472724');
const LEATHER_MID = hexToUint32('#7a4532');
const LEATHER_HI = hexToUint32('#ab6b4c');

const BUCKLE_SHADOW = hexToUint32('#8f5416');
const BUCKLE_MID = hexToUint32('#d99b26');
const BUCKLE_HI = hexToUint32('#fde68a');

const SKIN_SHADOW = hexToUint32('#a86e56');
const SKIN_BASE = hexToUint32('#e2b18e');
const SKIN_HI = hexToUint32('#f7d8bd');

const HAIR_DARK = hexToUint32('#1f1833');
const HAIR_MID = hexToUint32('#3b2f5c');
const HAIR_HI = hexToUint32('#65548f');

const VISOR_DEEP = hexToUint32('#0f1326');
const RUBY_GEM = hexToUint32('#f43f5e');
const SAPPHIRE_GEM = hexToUint32('#38bdf8');
const EMERALD_GEM = hexToUint32('#34d399');

/** Trộn hai màu uint32 (ABGR của pixelfx) theo tỷ lệ t (0..1). */
export function mixUint32Color(a: number, b: number, t: number): number {
  const k = Math.max(0, Math.min(1, t));
  const ar = a & 255;
  const ag = (a >>> 8) & 255;
  const ab = (a >>> 16) & 255;
  const br = b & 255;
  const bg = (b >>> 8) & 255;
  const bb = (b >>> 16) & 255;
  const r = Math.round(ar + (br - ar) * k) & 255;
  const g = Math.round(ag + (bg - ag) * k) & 255;
  const bl = Math.round(ab + (bb - ab) * k) & 255;
  return (255 << 24) | (bl << 16) | (g << 8) | r;
}

/** Tạo màu viền Selective Outlining cùng tông nhưng ngả chàm tối (#13182b), không bao giờ đen tuyền #000. */
export function makeSelectiveOutline(darkColor: number): number {
  return mixUint32Color(darkColor, SELECTIVE_INDIGO, 0.55);
}

/**
 * Vẽ bóng tiếp đất 2 lớp mềm (outer penumbra + inner core) dưới chân nhân vật,
 * co giãn nhẹ theo nhịp thở / độ nâng `liftPx`.
 */
export function drawSoftContactShadow(
  p: PainterLike,
  rx: number,
  ry: number,
  liftPx = 0,
  alpha = 1
): void {
  if (alpha <= 0.02 || rx <= 0 || ry <= 0) return;
  const lift = Math.max(0, liftPx);
  const sizeScale = Math.max(0.62, 1 - lift * 0.026);
  const aScale = Math.max(0.35, 1 - lift * 0.03) * alpha;

  const outerRx = Math.max(2.2, rx * 1.35 * sizeScale);
  const outerRy = Math.max(1.2, ry * 1.38 * sizeScale);
  const innerRx = Math.max(1.5, rx * 0.78 * sizeScale);
  const innerRy = Math.max(0.85, ry * 0.8 * sizeScale);

  const outerCol = hexToUint32('#0c1124');
  const innerCol = hexToUint32('#070a18');

  const x0 = Math.floor(-outerRx);
  const x1 = Math.ceil(outerRx);
  const y0 = Math.floor(-outerRy);
  const y1 = Math.ceil(outerRy);

  for (let yy = y0; yy <= y1; yy += 1) {
    for (let xx = x0; xx <= x1; xx += 1) {
      const od =
        (xx * xx) / (outerRx * outerRx) + (yy * yy) / (outerRy * outerRy);
      if (od > 1) continue;
      const id =
        (xx * xx) / (innerRx * innerRx) + (yy * yy) / (innerRy * innerRy);
      if (id <= 1) {
        p.blend(xx, yy + 1, innerCol, 0.52 * aScale);
      } else {
        const edge = Math.max(0, 1 - od);
        p.blend(xx, yy + 1, outerCol, (0.14 + 0.16 * edge) * aScale);
      }
    }
  }
}

/**
 * Hàm thuần nội suy tư thế, vị trí thân, góc vung tay/vũ khí, độ bay áo choàng
 * và chớp sáng trúng đòn cho đủ 6 trạng thái hoạt ảnh Hiệp Sĩ.
 */
export function getKnightPoseTransform(
  anim: KnightAnimState,
  phase: number
): KnightPoseTransform {
  const safePhase = Number.isFinite(phase) ? phase : 0;
  const p = Math.max(0, Math.min(1, safePhase));

  switch (anim) {
    case 'windup': {
      const ease = 1 - (1 - p) * (1 - p);
      return {
        bodyOffsetX: -3.5 * ease,
        bodyOffsetY: 1.5 * ease,
        bodyTiltRad: -0.18 * ease,
        handOffsetX: -6 * ease,
        handOffsetY: -6.5 * ease,
        weaponAngleRad: -1.45 * ease - 0.35,
        capeFlutter: 2.2 + ease * 2.4,
        hitFlashAlpha: 0,
        shieldRaise: 0,
        castGlow: 0.15 * ease,
      };
    }

    case 'slash': {
      const snap = p < 0.35 ? p / 0.35 : 1 - (p - 0.35) / 0.65;
      const lunge = Math.sin(Math.min(1, p * 1.4) * Math.PI);
      return {
        bodyOffsetX: 4 + lunge * 6,
        bodyOffsetY: -1.2 * snap + 1.5 * (1 - snap),
        bodyTiltRad: 0.22 * snap + 0.08,
        handOffsetX: 5 + snap * 5.5,
        handOffsetY: -2.5 + p * 4.5,
        weaponAngleRad: -1.15 + Math.min(1, p * 1.6) * 2.35,
        capeFlutter: 3.8 + snap * 3.4,
        hitFlashAlpha: 0,
        shieldRaise: 0,
        castGlow: 0.25 * snap,
      };
    }

    case 'cast': {
      const pulse = Math.sin(p * Math.PI);
      return {
        bodyOffsetX: -1.2 * pulse,
        bodyOffsetY: -2.5 * pulse,
        bodyTiltRad: -0.12 * pulse,
        handOffsetX: 2.5 + pulse * 3,
        handOffsetY: -8.5 - pulse * 3.5,
        weaponAngleRad: -0.95 - pulse * 0.45,
        capeFlutter: 3.4 + Math.sin(p * Math.PI * 3) * 1.8,
        hitFlashAlpha: 0,
        shieldRaise: 0,
        castGlow: 0.45 + pulse * 0.55,
      };
    }

    case 'parry': {
      const brace = Math.sin(Math.min(1, p * 1.5) * Math.PI);
      return {
        bodyOffsetX: -2.5 + brace * 3.5,
        bodyOffsetY: 2.2 * brace + 0.8,
        bodyTiltRad: -0.06,
        handOffsetX: 6.5,
        handOffsetY: -3.5 - brace * 2,
        weaponAngleRad: -0.55,
        capeFlutter: 2.5 + brace * 1.8,
        hitFlashAlpha: 0,
        shieldRaise: 0.6 + brace * 0.4,
        castGlow: 0.35 * brace,
      };
    }

    case 'hurt': {
      const recoil = 1 - p;
      const jitter = Math.sin(p * Math.PI * 6) * 1.5 * recoil;
      return {
        bodyOffsetX: -5.5 * recoil + jitter,
        bodyOffsetY: -1.5 * Math.sin(p * Math.PI),
        bodyTiltRad: -0.32 * recoil,
        handOffsetX: -4 * recoil,
        handOffsetY: 2 * recoil,
        weaponAngleRad: 0.72 * recoil + 0.25,
        capeFlutter: 4.2 * recoil + 1,
        hitFlashAlpha: p < 0.45 ? 0.9 * (1 - p / 0.45) : 0,
        shieldRaise: 0,
        castGlow: 0,
      };
    }

    case 'idle':
    default: {
      const breath = Math.sin(safePhase * 3.2);
      return {
        bodyOffsetX: 0,
        bodyOffsetY: breath * 0.85,
        bodyTiltRad: 0,
        handOffsetX: 0,
        handOffsetY: breath * 0.7,
        weaponAngleRad: -0.22 + breath * 0.06,
        capeFlutter: 0.8 + Math.sin(safePhase * 3.8) * 0.8,
        hitFlashAlpha: 0,
        shieldRaise: 0,
        castGlow: 0,
      };
    }
  }
}

export function resolveKnightVisualLoadout(
  hero?: Pick<
    HeroSaveState,
    'equipped' | 'inventory' | 'borrowedGuildItem' | 'heroClass' | 'preferredAuraId'
  > | null,
  overrides?: {
    weapon?: GearItem | null;
    helm?: GearItem | null;
    armor?: GearItem | null;
    heroClass?: HeroClassId;
    auraId?: AuraId;
  }
): KnightVisualLoadout {
  const effectiveGear = hero
    ? getEffectiveEquippedGear(hero)
    : { weapon: null, helm: null, armor: null, relic: null };

  const weapon =
    overrides?.weapon !== undefined ? overrides.weapon : effectiveGear.weapon;
  const helm =
    overrides?.helm !== undefined ? overrides.helm : effectiveGear.helm;
  const armor =
    overrides?.armor !== undefined ? overrides.armor : effectiveGear.armor;

  const classId = normalizeHeroClassId(overrides?.heroClass ?? hero?.heroClass);
  const cape = CLASS_CAPE_COLORS[classId];

  const isCrownHelm = Boolean(
    helm &&
      (isCrownOfLexiconiaItem(helm) ||
        helm.id === 'helm_astral_crown' ||
        helm.nameVi.toLowerCase().includes('vương miện') ||
        helm.nameVi.toLowerCase().includes('vương quán'))
  );

  const armorPalette = armor
    ? resolveWeaponPalette(armor)
    : DEFAULT_ARMOR_PALETTE;
  const helmPalette = isCrownHelm
    ? CROWN_GOLD_PALETTE
    : helm
      ? resolveWeaponPalette(helm)
      : DEFAULT_HELM_PALETTE;
  const weaponPalette = resolveWeaponPalette(weapon);
  const weaponArchetype = resolveWeaponArchetype(weapon);
  const auraId =
    overrides?.auraId !== undefined
      ? overrides.auraId
      : hero
        ? resolveHeroAura(hero)
        : 'none';

  const visorColor =
    auraId !== 'none' ? AURA_META[auraId].accentColor : cape.visor;

  return {
    capeColor: cape.base,
    capeShadowColor: cape.shadow,
    capeHighlightColor: cape.highlight,
    armorPalette,
    helmPalette,
    isCrownHelm,
    weaponArchetype,
    weaponPalette,
    isWordbreaker: isWordbreakerItem(weapon),
    auraId,
    visorColor,
  };
}

function paintPixel(
  p: PainterLike,
  x: number,
  y: number,
  color: number,
  flashAlpha: number,
  scale = 1,
  alpha = 1
): void {
  const c = flashAlpha > 0.35 ? WHITE_FLASH : color;
  if (scale <= 1) {
    if (alpha >= 0.99) p.px(x, y, c);
    else p.blend(x, y, c, alpha);
  } else if (alpha >= 0.99) {
    p.rect(x * scale, y * scale, scale, scale, c);
  } else {
    const x0 = Math.round(x * scale);
    const y0 = Math.round(y * scale);
    const s = Math.max(1, Math.round(scale));
    for (let dy = 0; dy < s; dy += 1) {
      for (let dx = 0; dx < s; dx += 1) {
        p.blend(x0 + dx, y0 + dy, c, alpha);
      }
    }
  }
}

function paintRect(
  p: PainterLike,
  x: number,
  y: number,
  w: number,
  h: number,
  color: number,
  flashAlpha: number,
  scale = 1,
  alpha = 1
): void {
  const c = flashAlpha > 0.35 ? WHITE_FLASH : color;
  if (alpha >= 0.99) {
    p.rect(x * scale, y * scale, w * scale, h * scale, c);
    return;
  }
  const x0 = Math.round(x * scale);
  const y0 = Math.round(y * scale);
  const x1 = Math.round((x + w) * scale);
  const y1 = Math.round((y + h) * scale);
  for (let yy = y0; yy < y1; yy += 1) {
    for (let xx = x0; xx < x1; xx += 1) {
      p.blend(xx, yy, c, alpha);
    }
  }
}

/** Vẽ lưới sprite pixel nghệ thuật 16-bit theo từng dòng ký tự. */
function drawPixelGrid(
  p: PainterLike,
  ox: number,
  oy: number,
  rows: readonly string[],
  colorMap: Record<string, number>,
  flashAlpha: number,
  scale: number,
  alpha: number
): void {
  for (let r = 0; r < rows.length; r += 1) {
    const row = rows[r];
    for (let c = 0; c < row.length; c += 1) {
      const ch = row[c];
      if (ch === '.' || ch === ' ') continue;
      const color = colorMap[ch];
      if (!color) continue;
      paintPixel(p, ox + c, oy + r, color, flashAlpha, scale, alpha);
    }
  }
}

/** Lớp 0 (tùy chọn): Hào quang nhẹ quanh Hiệp Sĩ theo `resolveHeroAura`. */
function drawKnightAuraLayer(
  p: PainterLike,
  auraId: AuraId,
  phase: number,
  scale: number,
  alpha: number
): void {
  if (auraId === 'none') return;
  const meta = AURA_META[auraId];
  const primary = hexToUint32(meta.accentColor);
  const secondary = hexToUint32(meta.secondaryColor);
  const pulse = (0.55 + 0.25 * Math.sin(phase * 4.2)) * alpha;

  p.glow(0, -22 * scale, 22 * scale, primary, 0.24 * pulse);
  p.glowRing(0, -2 * scale, 13 * scale, 3.5 * scale, secondary, 0.22 * pulse);

  for (let i = 0; i < 4; i += 1) {
    const a = phase * 2.1 + (i * Math.PI) / 2;
    const rx = Math.cos(a) * 14 * scale;
    const ry =
      (-20 + Math.sin(a * 1.3) * 10 - ((phase * 7 + i * 5) % 8)) * scale;
    p.light(rx, ry, i % 2 === 0 ? secondary : primary, 0.65 * pulse);
    p.dot(rx, ry, secondary, 0.6 * alpha);
  }
}

/**
 * Lớp 1: Áo choàng động 4 đốt (rủ chéo có đuôi xẻ nhẹ, uốn sóng theo sin(timeSec),
 * tung mạnh ra sau khi slash/cast, tông dịu hài hòa nền tối).
 */
function drawCapeLayer(
  p: PainterLike,
  loadout: KnightVisualLoadout,
  pose: KnightPoseTransform,
  anim: KnightAnimState,
  phase: number,
  scale: number,
  alpha: number
): void {
  // Làm dịu màu áo choàng với nền chàm tối để không bị gắt neon
  const rawBase = hexToUint32(loadout.capeColor);
  const rawShadow = hexToUint32(loadout.capeShadowColor);
  const rawHi = hexToUint32(loadout.capeHighlightColor);

  const outline = makeSelectiveOutline(rawShadow);
  const deepShadow = mixUint32Color(rawShadow, SELECTIVE_INDIGO, 0.35);
  const midCloth = mixUint32Color(rawBase, rawShadow, 0.24);
  const litFold = mixUint32Color(rawBase, rawHi, 0.32);
  const rimFold = mixUint32Color(rawHi, WARM_SILVER, 0.2);

  const flash = pose.hitFlashAlpha;
  const timeSec = anim === 'idle' ? phase : phase * 3.8;
  const actionBillow =
    anim === 'slash'
      ? 5.8 + pose.capeFlutter * 0.65
      : anim === 'cast'
        ? 5.2 + pose.capeFlutter * 0.55
        : anim === 'windup'
          ? 2.8 + pose.capeFlutter * 0.45
          : anim === 'hurt'
            ? 4.5
            : 1.4;

  // 4 đốt áo choàng (5 điểm khớp nối mượt từ vai xuống gấu áo xẻ)
  const nodes: Array<{ x: number; y: number; w: number }> = [];
  for (let seg = 0; seg <= 4; seg += 1) {
    const t = seg / 4;
    const wave =
      Math.sin(timeSec * 3.4 - t * 2.7) * (0.7 + t * 2.1) +
      Math.cos(timeSec * 2.1 - t * 1.9) * (0.4 * t);
    const liftY =
      (anim === 'slash' || anim === 'cast' ? -t * t * 4.5 : 0) +
      Math.sin(timeSec * 3.4 - t * 2.2) * (0.5 * t);
    nodes.push({
      x: -4 - t * (6.2 + actionBillow) + wave,
      y: -27 + t * 22.5 + liftY,
      w: 5.5 + t * 7.2,
    });
  }

  const totalRows = 23;
  for (let row = 0; row < totalRows; row += 1) {
    const u = row / (totalRows - 1);
    const segF = u * 4;
    const idx = Math.min(3, Math.floor(segF));
    const localT = segF - idx;
    const n0 = nodes[idx];
    const n1 = nodes[idx + 1];

    const cx = n0.x + (n1.x - n0.x) * localT;
    const cy = Math.round(n0.y + (n1.y - n0.y) * localT);
    const w = Math.max(4, Math.round(n0.w + (n1.w - n0.w) * localT));
    const leftX = Math.round(cx - w * 0.55);

    // Đuôi xẻ nhẹ (notched hem) ở đốt thứ 4 (u > 0.78)
    const notchGap = u > 0.78 ? Math.max(1, Math.round((u - 0.78) * 14)) : 0;
    const notchCenter = Math.round(w * 0.45);

    for (let dx = 0; dx < w; dx += 1) {
      if (notchGap > 0 && Math.abs(dx - notchCenter) < notchGap * 0.65) {
        if (Math.abs(dx - notchCenter) < notchGap * 0.65 + 1 && u < 0.94) {
          paintPixel(p, leftX + dx, cy, outline, flash, scale, alpha);
        }
        continue;
      }

      const isEdge =
        dx === 0 ||
        dx === w - 1 ||
        row === totalRows - 1 ||
        (notchGap > 0 && Math.abs(Math.abs(dx - notchCenter) - notchGap * 0.65) < 1);

      let color: number;
      if (isEdge) {
        color = outline;
      } else if (dx <= 2) {
        // Nếp sáng đón gió dọc mép trên/trái áo choàng
        color = dx === 1 && row % 2 === 0 ? rimFold : litFold;
      } else if (dx >= w - 3 || (dx === Math.round(w * 0.58) && row > 4)) {
        // Nếp gấp đổ bóng chàm sâu
        color = deepShadow;
      } else if (dx === 3 && row > 3 && row < totalRows - 3) {
        color = litFold;
      } else {
        color = midCloth;
      }

      paintPixel(p, leftX + dx, cy, color, flash, scale, alpha);
    }
  }
}

const TORSO_ROWS: readonly string[] = [
  '..OOOO........OOOO....',
  '.O2344O.OOOO.O345RO...',
  'O123445O2343O3455WRO..',
  'O112334O12344O2345RO..',
  'O112233O12354O2234RO..',
  '.O1122O1235543O223O...',
  '..OOOO11234553O12O....',
  '....O1122334532OO.....',
  '....O1122233432O......',
  '.....O11222332O.......',
  '.....O11222232O.......',
  '.....OLtTTgGTTLO......',
  '.....OLtTuGGuTLO......',
  '.....OLttTgGttLO......',
  '....O123O1234O23O.....',
  '....O112O1233O12O.....',
  '.....OOO..OOO..OO.....',
];

const REAR_LEG_ROWS: readonly string[] = [
  '..OOOO..',
  '.O1232O.',
  '.O1232O.',
  'O11232O.',
  'O12342O.',
  'O11221O.',
  '.O1221O.',
  '.O1221O.',
  '.O1121O.',
  '.O1121O.',
  'O11222OO',
  'O123322O',
  'O112221O',
  '.OOOOOO.',
];

const FRONT_LEG_ROWS: readonly string[] = [
  '.OOOO...',
  'O2343O..',
  'O2344O..',
  '.O2345O.',
  '.O2355RO',
  '.O1234RO',
  '.O1233O.',
  '.O1234O.',
  '.O1234O.',
  '.O1233O.',
  '.O1234OO',
  '.O23454O',
  '.O12332O',
  '..OOOOOO',
];

const PARRY_SHIELD_ROWS: readonly string[] = [
  '.OOOOOO.',
  'O23455RO',
  'O24gg5RO',
  'O23GG4RO',
  'O23GG4RO',
  'O24gg4RO',
  'O12344RO',
  'O12343O.',
  'O12332O.',
  '.O1232O.',
  '.O1221O.',
  '..O12O..',
  '...OO...',
];

/** Lớp 2: Thân giáp Hiệp Sĩ 3/4 chiến đấu (vai bo tròn, giáp ngực gân sáng chéo, thắt lưng da khóa vàng, chân chùng gối). */
function drawArmorLayer(
  p: PainterLike,
  loadout: KnightVisualLoadout,
  pose: KnightPoseTransform,
  scale: number,
  rimCol: number,
  alpha: number
): void {
  const pal = loadout.armorPalette.map(hexToUint32);
  const [dark, shadow, mid, light, hi, bright] = pal;
  const flash = pose.hitFlashAlpha;
  const stride = Math.round(pose.bodyOffsetX * 0.22);

  // Hue-shifting: vùng tối ngả chàm, vùng sáng ánh bạc ấm
  const outline = makeSelectiveOutline(dark);
  const sh1 = mixUint32Color(shadow, SELECTIVE_INDIGO, 0.22);
  const sh2 = mid;
  const sh3 = light;
  const sh4 = mixUint32Color(hi, WARM_SILVER, 0.25);
  const sh5 = mixUint32Color(bright, WARM_SILVER, 0.55);

  const armorMap: Record<string, number> = {
    O: outline,
    '1': sh1,
    '2': sh2,
    '3': sh3,
    '4': sh4,
    '5': sh5,
    W: WARM_GOLD_GLINT,
    R: rimCol,
    L: LEATHER_OUTLINE,
    t: LEATHER_SHADOW,
    T: LEATHER_MID,
    u: LEATHER_HI,
    g: BUCKLE_SHADOW,
    G: BUCKLE_HI,
  };

  // Chân sau (trái, tối hơn nhẹ để tạo chiều sâu 3/4)
  const rearLegMap: Record<string, number> = {
    ...armorMap,
    '2': mixUint32Color(sh2, sh1, 0.35),
    '3': mixUint32Color(sh3, sh2, 0.4),
    '4': sh3,
  };
  const rearX = -8 - Math.max(0, stride);
  const frontX = 0 + Math.max(0, stride);
  drawPixelGrid(p, rearX, -14, REAR_LEG_ROWS, rearLegMap, flash, scale, alpha);
  drawPixelGrid(p, frontX, -14, FRONT_LEG_ROWS, armorMap, flash, scale, alpha);

  // Thân giáp ngực + Cầu vai bo tròn + Thắt lưng da khóa vàng
  drawPixelGrid(p, -11, -29, TORSO_ROWS, armorMap, flash, scale, alpha);

  // Găng tay trái giữ thăng bằng gần hông (khi không nâng khiên)
  if (pose.shieldRaise <= 0.2) {
    paintRect(p, -10, -21, 3, 4, outline, flash, scale, alpha);
    paintPixel(p, -9, -20, sh3, flash, scale, alpha);
    paintPixel(p, -9, -19, sh2, flash, scale, alpha);
  } else {
    // Khiên tháp nhỏ (Heater Shield) có viền sáng + khóa chữ thập vàng khi Parry
    const sx = 6;
    const sy = -25;
    drawPixelGrid(p, sx, sy, PARRY_SHIELD_ROWS, armorMap, flash, scale, alpha);
    p.glow((sx + 4) * scale, (sy + 6) * scale, 12 * scale, sh5, 0.5 * alpha);
  }

  // Ánh sáng viền nhẹ cạnh vai trước
  p.light(8 * scale, -27 * scale, rimCol, 0.35 * alpha);
}

const HELM_ROWS: readonly string[] = [
  '.....OOOOOO.....',
  '...OO23445ROO...',
  '..O123455W43RO..',
  '.O11234443324RO.',
  '.O12233433223RO.',
  'O1122333322234RO',
  'O1122233322223OO',
  'O1122OOOOOOOOOO.',
  'O122OVVGEVVGEVO.',
  'O122OVVVVVVVVVO.',
  'O1122O3443324OO.',
  '.O11223332234O..',
  '.O1122232223O...',
  '..OO112222OO....',
  '....OOOOOO......',
];

const CROWN_HEAD_ROWS: readonly string[] = [
  '......kkk.......',
  '..kk.kdedk.kk...',
  '.kcdk.kcrk.kcdk.',
  '.kbdkkcdckkkbdk.',
  '.kabcccdcccbak..',
  '.kabsbcrbcsmak..',
  '.kaabbbbbbbbak..',
  '..kkkkkkkkkkk...',
  '.OOhHHjHHjHHhO..',
  '.OhHHPQQQPPPHhO.',
  '.OhHPQQQQQPPPhO.',
  '.OhPPQOVQOVQPpO.',
  '..OhPPQGEQGEPpO.',
  '..OphPPQQQPPpO..',
  '...OpPPPPPPpO...',
  '....OppPPppO....',
  '.....OOOOOO.....',
];

/** Lớp 3: Mũ trụ vòm cong + khe mắt phát sáng + chỏm lông bay (hoặc Vương Miện 3 đỉnh đính ngọc). */
function drawHelmLayer(
  p: PainterLike,
  loadout: KnightVisualLoadout,
  pose: KnightPoseTransform,
  anim: KnightAnimState,
  phase: number,
  scale: number,
  rimCol: number,
  alpha: number
): void {
  const pal = loadout.helmPalette.map(hexToUint32);
  const [dark, shadow, mid, light, hi, bright] = pal;
  const flash = pose.hitFlashAlpha;

  const visorBase = hexToUint32(loadout.visorColor ?? loadout.capeHighlightColor);
  const visorCore = mixUint32Color(visorBase, WHITE_FLASH, 0.55);

  if (loadout.isCrownHelm) {
    const crownMap: Record<string, number> = {
      k: makeSelectiveOutline(hexToUint32('#3b1b12')),
      a: hexToUint32('#753d14'),
      b: hexToUint32('#c27f1b'),
      c: hexToUint32('#eeb82b'),
      d: hexToUint32('#fde68a'),
      e: hexToUint32('#fffbeb'),
      r: RUBY_GEM,
      s: SAPPHIRE_GEM,
      m: EMERALD_GEM,
      O: SELECTIVE_INDIGO,
      h: HAIR_DARK,
      H: HAIR_MID,
      j: HAIR_HI,
      p: SKIN_SHADOW,
      P: SKIN_BASE,
      Q: SKIN_HI,
      V: VISOR_DEEP,
      E: visorBase,
      G: visorCore,
    };

    drawPixelGrid(p, -8, -46, CROWN_HEAD_ROWS, crownMap, flash, scale, alpha);
    p.glow(0, -43 * scale, 11 * scale, WARM_GOLD_GLINT, 0.42 * alpha);
    p.light(0, -44 * scale, RUBY_GEM, 0.35 * alpha);
    return;
  }

  // Chỏm lông vũ (Plume) 3 đốt uốn mềm bay theo nhịp idle / slash
  const plumeBase = mixUint32Color(
    hexToUint32(loadout.capeColor),
    hexToUint32(loadout.capeShadowColor),
    0.15
  );
  const plumeShadow = makeSelectiveOutline(hexToUint32(loadout.capeShadowColor));
  const plumeHi = mixUint32Color(
    hexToUint32(loadout.capeHighlightColor),
    WARM_SILVER,
    0.25
  );
  const tSec = anim === 'idle' ? phase : phase * 4;
  const sway1 = Math.sin(tSec * 3.8) * 0.9;
  const sway2 = Math.sin(tSec * 3.8 - 1.1) * 1.4;
  const whip = anim === 'slash' || anim === 'cast' ? 2.2 : 0;

  const plumePts: Array<[number, number, number]> = [
    [-2, -44, 3],
    [-5, -45 + sway1 * 0.4, 3],
    [-8 - whip * 0.5, -44 + sway1, 3],
    [-11 - whip, -42 + sway2, 2],
    [-13 - whip * 1.2, -39 + sway2 * 1.1, 2],
  ];
  for (let i = 0; i < plumePts.length; i += 1) {
    const [px, py, thickness] = plumePts[i];
    const rx = Math.round(px);
    const ry = Math.round(py);
    paintPixel(p, rx, ry - 1, plumeShadow, flash, scale, alpha);
    paintPixel(p, rx - 1, ry, plumeShadow, flash, scale, alpha);
    paintPixel(p, rx, ry, i < 3 ? plumeHi : plumeBase, flash, scale, alpha);
    paintPixel(p, rx + 1, ry, plumeBase, flash, scale, alpha);
    if (thickness >= 3) {
      paintPixel(p, rx, ry + 1, plumeBase, flash, scale, alpha);
      paintPixel(p, rx + 1, ry + 1, plumeShadow, flash, scale, alpha);
    } else {
      paintPixel(p, rx, ry + 1, plumeShadow, flash, scale, alpha);
    }
  }

  // Vỏ mũ trụ vòm cong Hue-Shifted
  const outline = makeSelectiveOutline(dark);
  const helmMap: Record<string, number> = {
    O: outline,
    '1': mixUint32Color(shadow, SELECTIVE_INDIGO, 0.2),
    '2': mid,
    '3': light,
    '4': mixUint32Color(hi, WARM_SILVER, 0.25),
    '5': mixUint32Color(bright, WARM_SILVER, 0.55),
    W: WARM_GOLD_GLINT,
    R: rimCol,
    V: VISOR_DEEP,
    E: visorBase,
    G: visorCore,
  };

  drawPixelGrid(p, -8, -43, HELM_ROWS, helmMap, flash, scale, alpha);

  // Ánh sáng dịu tỏa ra từ khe mắt mũ trụ + ánh sáng viền trên chỏm mũ
  p.light(0 * scale, -35 * scale, visorBase, 0.55 * alpha);
  p.light(4 * scale, -35 * scale, visorBase, 0.55 * alpha);
  p.glow(2 * scale, -35 * scale, 5 * scale, visorBase, 0.22 * alpha);
  p.light(3 * scale, -41 * scale, rimCol, 0.35 * alpha);
}

/**
 * Lớp 4: 7 Chủng loại vũ khí chi tiết (đốc kiếm, cán bọc da, lưỡi có vệt phản sáng kim loại
 * và ánh nguyên tố) cầm chắc ở thế chiến đấu ngang ngực/vai.
 */
function drawWeaponLayer(
  p: PainterLike,
  loadout: KnightVisualLoadout,
  pose: KnightPoseTransform,
  originX: number,
  originY: number,
  flip: boolean,
  scale: number,
  alpha: number
): void {
  const pal = loadout.weaponPalette.map(hexToUint32);
  const [dark, shadow, mid, light, hi, bright] = pal;
  const outline = makeSelectiveOutline(dark);
  const steelHi = mixUint32Color(hi, WARM_SILVER, 0.35);
  const steelBright = mixUint32Color(bright, WARM_SILVER, 0.6);
  const flash = pose.hitFlashAlpha;

  // Cầm chắc ở tư thế chiến đấu ngang ngực/vai phải
  const handX = 7 + pose.handOffsetX;
  const handY = -20 + pose.handOffsetY;

  const wx = originX + (flip ? -handX * scale : handX * scale);
  const wy = originY + handY * scale;
  p.place(wx, wy, flip, flip ? -pose.weaponAngleRad : pose.weaponAngleRad);

  switch (loadout.weaponArchetype) {
    case 'sword': {
      // Cán bọc da + núm đốc vàng
      paintRect(p, -1, 1, 3, 5, outline, flash, scale, alpha);
      paintPixel(p, 0, 2, LEATHER_MID, flash, scale, alpha);
      paintPixel(p, 0, 3, LEATHER_HI, flash, scale, alpha);
      paintPixel(p, 0, 4, LEATHER_SHADOW, flash, scale, alpha);
      paintRect(p, -1, 6, 3, 2, outline, flash, scale, alpha);
      paintPixel(p, 0, 6, BUCKLE_HI, flash, scale, alpha);
      // Đốc chắn kiếm cong có nạm vàng
      paintRect(p, -5, -1, 11, 3, outline, flash, scale, alpha);
      paintRect(p, -4, 0, 9, 1, BUCKLE_MID, flash, scale, alpha);
      paintPixel(p, -4, -1, BUCKLE_HI, flash, scale, alpha);
      paintPixel(p, 4, -1, BUCKLE_HI, flash, scale, alpha);
      paintPixel(p, 0, 0, WARM_GOLD_GLINT, flash, scale, alpha);
      // Lưỡi kiếm thon nhọn có rãnh sống (fuller) & vệt phản sáng
      paintRect(p, -2, -20, 5, 19, outline, flash, scale, alpha);
      paintRect(p, -1, -19, 3, 18, mid, flash, scale, alpha);
      paintRect(p, -1, -19, 1, 17, shadow, flash, scale, alpha);
      paintRect(p, 0, -19, 1, 17, steelHi, flash, scale, alpha);
      paintRect(p, 1, -18, 1, 16, steelBright, flash, scale, alpha);
      // Mũi kiếm vót nhọn
      paintRect(p, -1, -22, 3, 2, outline, flash, scale, alpha);
      paintPixel(p, 0, -21, steelBright, flash, scale, alpha);
      paintPixel(p, 0, -23, steelBright, flash, scale, alpha);
      // Vệt sáng chéo kim loại
      paintPixel(p, 0, -14, WHITE_FLASH, flash, scale, alpha);
      paintPixel(p, 1, -13, WARM_GOLD_GLINT, flash, scale, alpha);
      p.light(0, -16 * scale, hi, 0.35 * alpha);
      break;
    }

    case 'greatsword': {
      // Chuôi 2 tay bọc da + quả cầu đốc
      paintRect(p, -1, 1, 3, 7, outline, flash, scale, alpha);
      paintPixel(p, 0, 2, LEATHER_HI, flash, scale, alpha);
      paintPixel(p, 0, 4, LEATHER_MID, flash, scale, alpha);
      paintPixel(p, 0, 6, LEATHER_HI, flash, scale, alpha);
      paintRect(p, -2, 8, 5, 3, outline, flash, scale, alpha);
      paintRect(p, -1, 9, 3, 1, BUCKLE_HI, flash, scale, alpha);
      // Thanh chắn cánh rộng cổ điển
      paintRect(p, -7, -2, 15, 4, outline, flash, scale, alpha);
      paintRect(p, -6, -1, 13, 2, BUCKLE_MID, flash, scale, alpha);
      paintRect(p, -5, -1, 11, 1, BUCKLE_HI, flash, scale, alpha);
      paintPixel(p, 0, 0, hi, flash, scale, alpha);
      // Lưỡi trọng kiếm bản rộng vát cạnh + rãnh cổ ngữ
      paintRect(p, -4, -27, 9, 25, outline, flash, scale, alpha);
      paintRect(p, -3, -26, 7, 24, shadow, flash, scale, alpha);
      paintRect(p, -2, -26, 5, 23, mid, flash, scale, alpha);
      paintRect(p, 0, -25, 3, 22, steelHi, flash, scale, alpha);
      paintRect(p, 2, -25, 1, 22, steelBright, flash, scale, alpha);
      // Rãnh cổ ngữ phát sáng dọc giữa lưỡi
      paintRect(p, -1, -22, 1, 16, loadout.isWordbreaker ? WARM_GOLD_GLINT : light, flash, scale, alpha);
      // Mũi kiếm vát hình thoi
      paintRect(p, -3, -29, 7, 2, outline, flash, scale, alpha);
      paintRect(p, -2, -29, 5, 2, steelHi, flash, scale, alpha);
      paintRect(p, -1, -31, 3, 2, outline, flash, scale, alpha);
      paintPixel(p, 0, -30, steelBright, flash, scale, alpha);
      paintPixel(p, 0, -32, WHITE_FLASH, flash, scale, alpha);
      if (loadout.isWordbreaker) {
        p.glow(0, -16 * scale, 12 * scale, WARM_GOLD_GLINT, 0.52 * alpha);
        p.glowLine(0, -4 * scale, 0, -28 * scale, 4 * scale, hi, 0.38 * alpha);
      } else {
        p.glowLine(1 * scale, -6 * scale, 1 * scale, -26 * scale, 3 * scale, hi, 0.22 * alpha);
      }
      break;
    }

    case 'dagger': {
      // Dao chính lưỡi cong sắc bén
      paintRect(p, -1, 1, 3, 4, outline, flash, scale, alpha);
      paintPixel(p, 0, 2, LEATHER_HI, flash, scale, alpha);
      paintPixel(p, 0, 3, LEATHER_MID, flash, scale, alpha);
      paintRect(p, -3, -1, 7, 2, outline, flash, scale, alpha);
      paintRect(p, -2, 0, 5, 1, BUCKLE_HI, flash, scale, alpha);
      // Lưỡi cong nhẹ
      paintRect(p, -1, -11, 4, 10, outline, flash, scale, alpha);
      paintRect(p, 0, -10, 2, 9, light, flash, scale, alpha);
      paintRect(p, 1, -10, 1, 8, steelBright, flash, scale, alpha);
      paintRect(p, 0, -14, 3, 3, outline, flash, scale, alpha);
      paintPixel(p, 1, -13, steelBright, flash, scale, alpha);
      paintPixel(p, 2, -15, WHITE_FLASH, flash, scale, alpha);
      // Dao phụ cầm ngược (song đao)
      paintRect(p, -7, -6, 3, 11, outline, flash, scale, alpha);
      paintRect(p, -6, -5, 1, 9, steelHi, flash, scale, alpha);
      paintPixel(p, -5, -5, steelBright, flash, scale, alpha);
      paintPixel(p, -6, -7, WHITE_FLASH, flash, scale, alpha);
      paintRect(p, -8, 2, 5, 2, BUCKLE_MID, flash, scale, alpha);
      p.light(1 * scale, -12 * scale, hi, 0.4 * alpha);
      break;
    }

    case 'hammer': {
      // Cán gỗ/thép dài bọc đai da
      paintRect(p, -2, -17, 4, 24, outline, flash, scale, alpha);
      paintRect(p, -1, -16, 2, 22, LEATHER_MID, flash, scale, alpha);
      paintRect(p, 0, -16, 1, 22, LEATHER_HI, flash, scale, alpha);
      paintRect(p, -1, -4, 2, 2, BUCKLE_MID, flash, scale, alpha);
      paintRect(p, -1, 5, 2, 2, BUCKLE_HI, flash, scale, alpha);
      // Đầu chiến chùy bát giác vát cạnh + gai sau + dải cổ ngữ
      paintRect(p, -7, -26, 15, 10, outline, flash, scale, alpha);
      paintRect(p, -6, -27, 13, 12, outline, flash, scale, alpha);
      paintRect(p, -6, -25, 13, 8, shadow, flash, scale, alpha);
      paintRect(p, -5, -26, 11, 10, mid, flash, scale, alpha);
      paintRect(p, -4, -25, 9, 4, light, flash, scale, alpha);
      paintRect(p, -3, -25, 7, 2, steelHi, flash, scale, alpha);
      // Mặt đập thép sáng bóng bên phải
      paintRect(p, 4, -25, 3, 8, steelHi, flash, scale, alpha);
      paintRect(p, 5, -24, 2, 6, steelBright, flash, scale, alpha);
      // Cổ ngữ nguyên tố giữa đầu búa
      paintRect(p, -1, -23, 3, 4, hi, flash, scale, alpha);
      paintPixel(p, 0, -22, WHITE_FLASH, flash, scale, alpha);
      p.glow(0, -21 * scale, 8 * scale, hi, 0.35 * alpha);
      break;
    }

    case 'scythe': {
      // Cán trường đao dài mảnh uốn nhẹ + vòng cổ đồng
      paintRect(p, -2, -25, 4, 33, outline, flash, scale, alpha);
      paintRect(p, -1, -24, 2, 31, LEATHER_SHADOW, flash, scale, alpha);
      paintRect(p, 0, -24, 1, 30, mid, flash, scale, alpha);
      paintRect(p, -2, -24, 4, 3, BUCKLE_MID, flash, scale, alpha);
      paintPixel(p, 0, -23, BUCKLE_HI, flash, scale, alpha);
      // Lưỡi hái cong hình lưỡi liềm sắc bén
      paintRect(p, -3, -29, 14, 5, outline, flash, scale, alpha);
      paintRect(p, -2, -28, 12, 3, shadow, flash, scale, alpha);
      paintRect(p, -1, -27, 10, 2, steelHi, flash, scale, alpha);
      paintRect(p, 1, -26, 8, 1, steelBright, flash, scale, alpha);

      paintRect(p, 7, -26, 7, 4, outline, flash, scale, alpha);
      paintRect(p, 8, -25, 5, 2, steelHi, flash, scale, alpha);
      paintRect(p, 10, -23, 5, 5, outline, flash, scale, alpha);
      paintRect(p, 11, -22, 3, 4, light, flash, scale, alpha);
      paintRect(p, 11, -21, 1, 4, steelBright, flash, scale, alpha);
      paintRect(p, 11, -18, 3, 4, outline, flash, scale, alpha);
      paintPixel(p, 12, -17, steelBright, flash, scale, alpha);
      paintPixel(p, 12, -15, WHITE_FLASH, flash, scale, alpha);
      p.glowLine(2 * scale, -26 * scale, 12 * scale, -18 * scale, 4 * scale, hi, 0.32 * alpha);
      break;
    }

    case 'bow': {
      // Cánh cung uốn cong 2 chiều (recurve composite bow)
      const bowPts: Array<[number, number]> = [
        [-4, -17],
        [-2, -15],
        [0, -12],
        [1, -8],
        [2, -4],
        [2, 0],
        [2, 4],
        [1, 8],
        [0, 12],
        [-2, 15],
        [-4, 17],
      ];
      for (let i = 0; i < bowPts.length; i += 1) {
        const [bx, by] = bowPts[i];
        paintRect(p, bx - 1, by - 1, 4, 3, outline, flash, scale, alpha);
      }
      for (let i = 0; i < bowPts.length; i += 1) {
        const [bx, by] = bowPts[i];
        const isTip = i === 0 || i === bowPts.length - 1;
        const isGrip = i >= 4 && i <= 6;
        paintRect(
          p,
          bx,
          by,
          2,
          2,
          isTip ? BUCKLE_HI : isGrip ? LEATHER_HI : light,
          flash,
          scale,
          alpha
        );
        paintPixel(p, bx + 1, by, isTip ? WHITE_FLASH : steelHi, flash, scale, alpha);
      }
      // Dây cung căng
      p.line(-3 * scale, -16 * scale, -3 * scale, 16 * scale, steelHi, 0.85 * alpha);
      // Mũi tên có lông đuôi & đầu mũi năng lượng
      paintRect(p, -4, -1, 15, 2, outline, flash, scale, alpha);
      paintRect(p, -3, 0, 13, 1, LEATHER_HI, flash, scale, alpha);
      paintPixel(p, -4, -2, hi, flash, scale, alpha);
      paintPixel(p, -4, 1, hi, flash, scale, alpha);
      paintRect(p, 9, -2, 4, 4, outline, flash, scale, alpha);
      paintRect(p, 10, -1, 2, 2, steelBright, flash, scale, alpha);
      paintPixel(p, 12, 0, WHITE_FLASH, flash, scale, alpha);
      p.glow(11 * scale, 0, 6 * scale, hi, 0.4 * alpha);
      break;
    }

    case 'staff': {
      // Thân pháp trượng cổ ngữ bọc da & khoen vàng
      paintRect(p, -2, -21, 4, 30, outline, flash, scale, alpha);
      paintRect(p, -1, -20, 2, 28, LEATHER_SHADOW, flash, scale, alpha);
      paintRect(p, 0, -20, 1, 27, mid, flash, scale, alpha);
      paintRect(p, -2, -6, 4, 3, BUCKLE_MID, flash, scale, alpha);
      paintRect(p, -1, 7, 2, 2, BUCKLE_HI, flash, scale, alpha);
      // Đài nguyệt giữ ngọc (crescent gold cradle)
      paintRect(p, -5, -24, 10, 4, outline, flash, scale, alpha);
      paintRect(p, -4, -23, 8, 2, BUCKLE_MID, flash, scale, alpha);
      paintRect(p, -5, -29, 3, 6, outline, flash, scale, alpha);
      paintRect(p, -4, -28, 1, 5, BUCKLE_HI, flash, scale, alpha);
      paintRect(p, 3, -29, 3, 6, outline, flash, scale, alpha);
      paintRect(p, 4, -28, 1, 5, BUCKLE_HI, flash, scale, alpha);
      // Ngọc cầu nguyên tố đa diện lơ lửng phát sáng
      p.circle(0, -28 * scale, 3.6 * scale, outline, alpha);
      p.circle(0, -28 * scale, 2.8 * scale, light, alpha);
      p.circle(-0.6 * scale, -28.8 * scale, 1.7 * scale, steelHi, alpha);
      paintPixel(p, -1, -29, WHITE_FLASH, flash, scale, alpha);
      p.glow(0, -28 * scale, 11 * scale, hi, 0.62 * alpha);
      break;
    }
  }

  // Găng tay giáp bọc ngoài chuôi cầm vũ khí (lớp trên cùng)
  paintRect(p, -2, -2, 5, 5, outline, flash, scale, alpha);
  paintRect(p, -1, -1, 3, 3, mid, flash, scale, alpha);
  paintPixel(p, 0, -1, steelBright, flash, scale, alpha);
  paintPixel(p, 1, 0, light, flash, scale, alpha);

  if (pose.castGlow > 0.25) {
    p.glow(0, -14 * scale, 14 * scale, bright, pose.castGlow * 0.45 * alpha);
  }
}

/**
 * Vẽ trọn vẹn Hiệp Sĩ Pixel 16-bit/32-bit (~34x46 px ở scale=1) với Selective Outlining,
 * Hue-Shifting, bóng tiếp đất 2 lớp, áo choàng 4 đốt và 7 chủng loại vũ khí chi tiết.
 */
export function drawKnightOnFrame(
  frame: FrameBuffer,
  options: DrawKnightOptions
): KnightPoseTransform {
  const {
    x,
    groundY,
    anim,
    phase,
    loadout,
    flip = false,
    scale = 1,
    rimColor,
    alpha = 1,
    skipShadow = false,
  } = options;
  const pose = getKnightPoseTransform(anim, phase);
  const p = getFramePainter(frame);

  const originX = x + (flip ? -pose.bodyOffsetX * scale : pose.bodyOffsetX * scale);
  const originY = groundY + pose.bodyOffsetY * scale;

  // Bóng tiếp đất 2 lớp mềm (cố định trên mặt đất, co giãn theo độ nhún/nhảy)
  if (!skipShadow) {
    p.reset();
    p.place(originX, groundY, flip, 0);
    drawSoftContactShadow(
      p,
      11.5 * scale,
      3.1 * scale,
      Math.max(0, -pose.bodyOffsetY),
      alpha
    );
  }

  const rimCol = rimColor
    ? mixUint32Color(hexToUint32(rimColor), WARM_SILVER, 0.3)
    : WARM_SILVER;

  p.reset();
  p.place(originX, originY, flip, flip ? -pose.bodyTiltRad : pose.bodyTiltRad);

  // Lớp 0: Hào quang nhẹ theo bộ đồ / Huyền Thoại
  drawKnightAuraLayer(p, loadout.auraId, phase, scale, alpha);

  // Lớp 1: Áo choàng động 4 đốt theo Chức Nghiệp
  drawCapeLayer(p, loadout, pose, anim, phase, scale, alpha);

  // Lớp 2: Thân giáp 3/4 theo trang bị Giáp hiệu lực
  drawArmorLayer(p, loadout, pose, scale, rimCol, alpha);

  // Lớp 3: Mũ trụ vòm cong / Vương Miện 3 đỉnh Toàn Tri
  drawHelmLayer(p, loadout, pose, anim, phase, scale, rimCol, alpha);

  // Lớp 4: 7 Chủng loại vũ khí chi tiết trên tay
  drawWeaponLayer(p, loadout, pose, originX, originY, flip, scale, alpha);

  return pose;
}
