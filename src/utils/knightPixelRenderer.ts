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
}

const CLASS_CAPE_COLORS: Record<
  'duelist' | 'arcanist' | 'scholar',
  { base: string; shadow: string; highlight: string }
> = {
  duelist: { base: '#2563eb', shadow: '#172554', highlight: '#60a5fa' },
  arcanist: { base: '#7c3aed', shadow: '#2e1065', highlight: '#c084fc' },
  scholar: { base: '#059669', shadow: '#064e3b', highlight: '#34d399' },
};

const DEFAULT_ARMOR_PALETTE: HexPalette6 = [
  '#151924',
  '#2c3549',
  '#4c5b78',
  '#798ba8',
  '#b4c3d9',
  '#eef4ff',
];

const DEFAULT_HELM_PALETTE: HexPalette6 = [
  '#141824',
  '#2d374c',
  '#4f607d',
  '#8294b2',
  '#bdcbdf',
  '#f2f7ff',
];

const CROWN_GOLD_PALETTE: HexPalette6 = [
  '#2a1604',
  '#6b3c0a',
  '#b87414',
  '#f0b422',
  '#ffe270',
  '#fffbe0',
];

const INK_COLOR = hexToUint32('#0b0d14');
const SKIN_BASE = hexToUint32('#e8b896');
const SKIN_SHADOW = hexToUint32('#b57d5c');
const WHITE_FLASH = hexToUint32('#ffffff');
const RUBY_GEM = hexToUint32('#f43f5e');
const SAPPHIRE_GEM = hexToUint32('#38bdf8');
const EMERALD_GEM = hexToUint32('#34d399');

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
        capeFlutter: 3.5 + snap * 3,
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
        capeFlutter: 3 + Math.sin(p * Math.PI * 3) * 1.5,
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
        capeFlutter: 0.8 + Math.sin(safePhase * 4.4) * 0.8,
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
  };
}

function paintPixel(
  p: PainterLike,
  x: number,
  y: number,
  color: number,
  flashAlpha: number,
  scale = 1
): void {
  const c = flashAlpha > 0.35 ? WHITE_FLASH : color;
  if (scale <= 1) {
    p.px(x, y, c);
  } else {
    p.rect(x * scale, y * scale, scale, scale, c);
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
  scale = 1
): void {
  const c = flashAlpha > 0.35 ? WHITE_FLASH : color;
  p.rect(x * scale, y * scale, w * scale, h * scale, c);
}

/** Lớp 0 (tùy chọn): Hào quang nhẹ quanh Hiệp Sĩ theo `resolveHeroAura`. */
function drawKnightAuraLayer(
  p: PainterLike,
  auraId: AuraId,
  phase: number,
  scale: number
): void {
  if (auraId === 'none') return;
  const meta = AURA_META[auraId];
  const primary = hexToUint32(meta.accentColor);
  const secondary = hexToUint32(meta.secondaryColor);
  const pulse = 0.55 + 0.25 * Math.sin(phase * 4.2);

  p.glow(0, -20 * scale, 22 * scale, primary, 0.28 * pulse);
  p.glowRing(0, -2 * scale, 13 * scale, 4 * scale, secondary, 0.25 * pulse);

  // 4 hạt sáng nhỏ xoay nhẹ quanh Hiệp Sĩ
  for (let i = 0; i < 4; i += 1) {
    const a = phase * 2.2 + (i * Math.PI) / 2;
    const rx = Math.cos(a) * 14 * scale;
    const ry = (-18 + Math.sin(a * 1.3) * 10 - ((phase * 8 + i * 5) % 8)) * scale;
    p.light(rx, ry, i % 2 === 0 ? secondary : primary, 0.75 * pulse);
    p.dot(rx, ry, secondary, 0.65);
  }
}

/** Lớp 1: Áo choàng bay theo Chức Nghiệp (`capeColor`). */
function drawCapeLayer(
  p: PainterLike,
  loadout: KnightVisualLoadout,
  pose: KnightPoseTransform,
  scale: number
): void {
  const base = hexToUint32(loadout.capeColor);
  const shadow = hexToUint32(loadout.capeShadowColor);
  const hi = hexToUint32(loadout.capeHighlightColor);
  const flash = pose.hitFlashAlpha;
  const flut = pose.capeFlutter;

  // Vẽ 14 dải dọc tạo dáng áo choàng tung bay ra sau vai trái
  for (let row = 0; row < 20; row += 1) {
    const t = row / 19;
    const sway = Math.sin(t * 2.6 + flut) * (1.2 + t * 2.2) + t * (2 + flut * 0.45);
    const leftX = Math.round(-7 - sway - t * 3);
    const width = Math.round(7 + t * 5);
    const y = -26 + row;

    paintPixel(p, leftX - 1, y, INK_COLOR, flash, scale);
    paintRect(p, leftX, y, Math.max(2, width - 2), 1, shadow, flash, scale);
    paintRect(
      p,
      leftX + 1,
      y,
      Math.max(2, width - 3),
      1,
      row % 4 === 0 ? hi : base,
      flash,
      scale
    );
    paintPixel(p, leftX + width - 1, y, INK_COLOR, flash, scale);
  }
}

/** Lớp 2: Thân giáp Hiệp Sĩ (bốt, giáp chân, giáp ngực, cầu vai, cánh tay) theo `armorPalette`. */
function drawArmorLayer(
  p: PainterLike,
  loadout: KnightVisualLoadout,
  pose: KnightPoseTransform,
  scale: number
): void {
  const pal = loadout.armorPalette.map(hexToUint32);
  const [dark, shadow, mid, light, hi, bright] = pal;
  const flash = pose.hitFlashAlpha;
  const stride = Math.round(pose.bodyOffsetX * 0.25);

  // Bóng chân mặt đất
  p.ellipse(0, 1 * scale, 11 * scale, 3 * scale, hexToUint32('#090b12'), 0.65);

  // Chân sau (trái) & Chân trước (phải)
  const legLx = -5 - Math.max(0, stride);
  const legRx = 2 + Math.max(0, stride);
  // Giày / Bốt
  paintRect(p, legLx - 1, -4, 5, 4, INK_COLOR, flash, scale);
  paintRect(p, legLx, -3, 3, 2, shadow, flash, scale);
  paintRect(p, legLx + 1, -3, 2, 1, light, flash, scale);

  paintRect(p, legRx - 1, -4, 6, 4, INK_COLOR, flash, scale);
  paintRect(p, legRx, -3, 4, 2, mid, flash, scale);
  paintRect(p, legRx + 2, -3, 2, 1, hi, flash, scale);

  // Ống giáp chân (Greaves)
  paintRect(p, legLx, -11, 4, 8, dark, flash, scale);
  paintRect(p, legLx + 1, -10, 2, 6, mid, flash, scale);
  paintRect(p, legRx, -11, 4, 8, dark, flash, scale);
  paintRect(p, legRx + 1, -10, 2, 6, light, flash, scale);
  paintPixel(p, legRx + 2, -9, bright, flash, scale);

  // Váy giáp / Thắt lưng
  paintRect(p, -7, -14, 14, 4, INK_COLOR, flash, scale);
  paintRect(p, -6, -13, 12, 2, shadow, flash, scale);
  paintRect(p, -2, -13, 4, 2, hi, flash, scale);
  paintPixel(p, 0, -13, bright, flash, scale);

  // Giáp ngực (Cuirass ~14x13 px)
  paintRect(p, -7, -27, 14, 13, INK_COLOR, flash, scale);
  paintRect(p, -6, -26, 12, 11, shadow, flash, scale);
  paintRect(p, -5, -25, 10, 9, mid, flash, scale);
  paintRect(p, -3, -25, 7, 7, light, flash, scale);
  paintRect(p, -1, -24, 4, 4, hi, flash, scale);
  paintRect(p, 0, -23, 2, 2, bright, flash, scale);
  // Biểu tượng chữ thập cổ ngữ trên ngực
  paintRect(p, 0, -22, 1, 5, dark, flash, scale);
  paintRect(p, -2, -20, 5, 1, dark, flash, scale);

  // Cầu vai (Pauldrons)
  paintRect(p, -10, -27, 5, 6, INK_COLOR, flash, scale);
  paintRect(p, -9, -26, 3, 4, mid, flash, scale);
  paintRect(p, -9, -26, 2, 2, hi, flash, scale);

  paintRect(p, 5, -27, 5, 6, INK_COLOR, flash, scale);
  paintRect(p, 6, -26, 3, 4, light, flash, scale);
  paintRect(p, 7, -26, 2, 2, bright, flash, scale);

  // Khiên phản xạ khi Parry
  if (pose.shieldRaise > 0.2) {
    const sx = 8;
    const sy = -24;
    paintRect(p, sx, sy, 6, 13, INK_COLOR, flash, scale);
    paintRect(p, sx + 1, sy + 1, 4, 11, hi, flash, scale);
    paintRect(p, sx + 2, sy + 2, 2, 9, bright, flash, scale);
    p.glow((sx + 3) * scale, (sy + 6) * scale, 12 * scale, bright, 0.55);
  }
}

/** Lớp 3: Mũ trụ / Vương Miện Toàn Tri theo `helmPalette`. */
function drawHelmLayer(
  p: PainterLike,
  loadout: KnightVisualLoadout,
  pose: KnightPoseTransform,
  scale: number
): void {
  const pal = loadout.helmPalette.map(hexToUint32);
  const [dark, shadow, mid, light, hi, bright] = pal;
  const flash = pose.hitFlashAlpha;

  if (loadout.isCrownHelm) {
    // Đầu Hiệp Sĩ lộ mặt + Vương Miện Toàn Tri vàng kim rực rỡ
    paintRect(p, -6, -37, 12, 10, INK_COLOR, flash, scale);
    paintRect(p, -5, -36, 10, 8, SKIN_SHADOW, flash, scale);
    paintRect(p, -4, -36, 8, 7, SKIN_BASE, flash, scale);
    // Mắt sáng quyết tâm
    paintRect(p, 1, -33, 2, 2, INK_COLOR, flash, scale);
    paintPixel(p, 2, -33, bright, flash, scale);
    paintRect(p, -3, -33, 2, 2, INK_COLOR, flash, scale);

    // Đế vương miện
    paintRect(p, -7, -40, 14, 4, INK_COLOR, flash, scale);
    paintRect(p, -6, -39, 12, 2, light, flash, scale);
    paintRect(p, -5, -39, 10, 1, hi, flash, scale);

    // 5 gai vương miện
    paintRect(p, -6, -43, 2, 4, mid, flash, scale);
    paintRect(p, -3, -44, 2, 5, hi, flash, scale);
    paintRect(p, -1, -46, 3, 7, bright, flash, scale);
    paintRect(p, 3, -44, 2, 5, hi, flash, scale);
    paintRect(p, 5, -43, 2, 4, mid, flash, scale);

    // Ngọc quý trên vương miện
    paintPixel(p, 0, -41, RUBY_GEM, flash, scale);
    paintPixel(p, -4, -39, SAPPHIRE_GEM, flash, scale);
    paintPixel(p, 4, -39, EMERALD_GEM, flash, scale);

    // Ánh sáng thần thánh nhẹ từ Vương Miện
    p.glow(0, -42 * scale, 11 * scale, hi, 0.45);
    return;
  }

  // Mũ trụ Hiệp Sĩ kinh điển (~14x13 px) + chỏm lông vũ
  // Chỏm lông vũ (Plume)
  paintRect(p, -5, -43, 6, 4, INK_COLOR, flash, scale);
  paintRect(p, -4, -42, 4, 2, hexToUint32(loadout.capeColor), flash, scale);
  paintRect(p, -3, -42, 2, 1, hexToUint32(loadout.capeHighlightColor), flash, scale);

  // Vỏ mũ trụ
  paintRect(p, -7, -39, 14, 12, INK_COLOR, flash, scale);
  paintRect(p, -6, -38, 12, 10, shadow, flash, scale);
  paintRect(p, -5, -38, 10, 9, mid, flash, scale);
  paintRect(p, -3, -38, 7, 7, light, flash, scale);
  paintRect(p, -1, -37, 4, 3, hi, flash, scale);
  paintPixel(p, 1, -37, bright, flash, scale);

  // Khe kính mũ trụ (Visor slit) + ánh mắt
  paintRect(p, -2, -34, 8, 3, INK_COLOR, flash, scale);
  paintRect(p, 1, -33, 2, 1, bright, flash, scale);
  paintRect(p, 4, -33, 1, 1, hi, flash, scale);
  // Nẹp bảo vệ cằm
  paintRect(p, -4, -30, 8, 2, dark, flash, scale);
}

/** Lớp 4: 7 hình dáng Vũ Khí pixel tách biệt rõ ràng, xoay theo góc tay `weaponAngleRad`. */
function drawWeaponLayer(
  p: PainterLike,
  loadout: KnightVisualLoadout,
  pose: KnightPoseTransform,
  originX: number,
  originY: number,
  flip: boolean,
  scale: number
): void {
  const pal = loadout.weaponPalette.map(hexToUint32);
  const [dark, shadow, mid, light, hi, bright] = pal;
  const flash = pose.hitFlashAlpha;

  const handX = 8 + pose.handOffsetX;
  const handY = -19 + pose.handOffsetY;

  // Đặt lại tọa độ painter ngay tại bàn tay vũ khí và xoay theo góc vung
  const wx = originX + (flip ? -handX * scale : handX * scale);
  const wy = originY + handY * scale;
  p.place(wx, wy, flip, flip ? -pose.weaponAngleRad : pose.weaponAngleRad);

  // Găng tay nắm vũ khí
  paintRect(p, -2, -2, 4, 4, dark, flash, scale);
  paintRect(p, -1, -1, 2, 2, light, flash, scale);

  switch (loadout.weaponArchetype) {
    case 'sword': {
      // Đốc & chuôi kiếm
      paintRect(p, -1, 2, 2, 4, shadow, flash, scale);
      paintRect(p, -4, -1, 8, 2, light, flash, scale);
      paintPixel(p, 0, 5, hi, flash, scale);
      // Lưỡi kiếm sắc nét
      paintRect(p, -2, -19, 4, 18, INK_COLOR, flash, scale);
      paintRect(p, -1, -18, 2, 17, light, flash, scale);
      paintRect(p, 0, -18, 1, 16, bright, flash, scale);
      paintPixel(p, 0, -20, bright, flash, scale);
      break;
    }

    case 'greatsword': {
      // Chuôi hai tay & thanh chắn cánh lớn
      paintRect(p, -1, 2, 2, 6, shadow, flash, scale);
      paintRect(p, -6, -2, 12, 3, hi, flash, scale);
      paintPixel(p, 0, 8, bright, flash, scale);
      // Lưỡi trọng kiếm bản rộng
      paintRect(p, -4, -26, 8, 24, INK_COLOR, flash, scale);
      paintRect(p, -3, -25, 6, 23, mid, flash, scale);
      paintRect(p, -2, -25, 4, 22, light, flash, scale);
      paintRect(p, -1, -24, 2, 21, hi, flash, scale);
      paintRect(p, 0, -25, 1, 21, bright, flash, scale);
      paintRect(p, -2, -28, 4, 2, hi, flash, scale);
      paintRect(p, -1, -30, 2, 2, bright, flash, scale);
      if (loadout.isWordbreaker) {
        p.glow(0, -15 * scale, 11 * scale, hi, 0.55);
      }
      break;
    }

    case 'dagger': {
      // Cặp song đao nhanh nhẹn
      paintRect(p, -1, 1, 2, 3, shadow, flash, scale);
      paintRect(p, -3, -1, 6, 2, mid, flash, scale);
      paintRect(p, -1, -12, 3, 11, INK_COLOR, flash, scale);
      paintRect(p, 0, -11, 2, 10, hi, flash, scale);
      paintPixel(p, 1, -13, bright, flash, scale);
      // Lưỡi dao phụ hướng ngược
      paintRect(p, -6, -5, 2, 9, light, flash, scale);
      paintPixel(p, -6, -6, bright, flash, scale);
      break;
    }

    case 'hammer': {
      // Cán dài chắc chắn
      paintRect(p, -1, -16, 2, 22, shadow, flash, scale);
      paintPixel(p, 0, 5, light, flash, scale);
      // Đầu chiến chùy khổng lồ
      paintRect(p, -7, -25, 14, 10, INK_COLOR, flash, scale);
      paintRect(p, -6, -24, 12, 8, mid, flash, scale);
      paintRect(p, -5, -24, 10, 5, light, flash, scale);
      paintRect(p, -4, -23, 8, 2, hi, flash, scale);
      paintRect(p, 4, -23, 2, 6, bright, flash, scale);
      break;
    }

    case 'scythe': {
      // Cán dài hơi cong
      paintRect(p, -1, -24, 2, 31, shadow, flash, scale);
      paintRect(p, 0, -22, 1, 27, mid, flash, scale);
      // Lưỡi hái cong lưỡi liềm
      paintRect(p, -2, -27, 13, 4, INK_COLOR, flash, scale);
      paintRect(p, -1, -26, 11, 2, hi, flash, scale);
      paintRect(p, 7, -24, 6, 3, light, flash, scale);
      paintRect(p, 10, -21, 4, 4, hi, flash, scale);
      paintRect(p, 11, -17, 2, 4, bright, flash, scale);
      p.glow(9 * scale, -22 * scale, 7 * scale, hi, 0.3);
      break;
    }

    case 'bow': {
      // Cánh cung uốn cong
      paintRect(p, 0, -14, 3, 28, INK_COLOR, flash, scale);
      paintRect(p, 1, -13, 2, 26, mid, flash, scale);
      paintRect(p, -2, -16, 4, 3, light, flash, scale);
      paintRect(p, -2, 13, 4, 3, light, flash, scale);
      // Dây cung
      p.line(-2 * scale, -14 * scale, -2 * scale, 14 * scale, hi, 0.9);
      // Mũi tên sẵn sàng
      paintRect(p, -3, -1, 13, 2, bright, flash, scale);
      paintRect(p, 9, -2, 3, 4, hi, flash, scale);
      p.glow(10 * scale, 0, 6 * scale, bright, 0.35);
      break;
    }

    case 'staff': {
      // Thân pháp trượng cổ ngữ
      paintRect(p, -1, -20, 2, 28, shadow, flash, scale);
      paintRect(p, 0, -19, 1, 25, mid, flash, scale);
      // Chấu giữ ngọc
      paintRect(p, -4, -24, 8, 4, light, flash, scale);
      paintRect(p, -4, -28, 2, 4, hi, flash, scale);
      paintRect(p, 2, -28, 2, 4, hi, flash, scale);
      // Quả cầu phép lơ lửng phát sáng
      p.circle(0, -27 * scale, 3.2 * scale, hi, 1);
      p.circle(0, -27 * scale, 1.5 * scale, bright, 1);
      p.glow(0, -27 * scale, 10 * scale, hi, 0.65);
      break;
    }
  }

  if (pose.castGlow > 0.25) {
    p.glow(0, -12 * scale, 14 * scale, bright, pose.castGlow * 0.45);
  }
}

/**
 * Vẽ trọn vẹn Hiệp Sĩ Pixel 4 lớp (~36x44 px ở scale=1) trực tiếp lên `FrameBuffer`
 * của `pixelfx`, nằm giữa bước `fx.draw(frame, 'back')` và `fx.draw(frame, 'front')`.
 */
export function drawKnightOnFrame(
  frame: FrameBuffer,
  options: DrawKnightOptions
): KnightPoseTransform {
  const { x, groundY, anim, phase, loadout, flip = false, scale = 1 } = options;
  const pose = getKnightPoseTransform(anim, phase);
  const p = getFramePainter(frame);

  const originX = x + (flip ? -pose.bodyOffsetX * scale : pose.bodyOffsetX * scale);
  const originY = groundY + pose.bodyOffsetY * scale;

  p.reset();
  p.place(originX, originY, flip, flip ? -pose.bodyTiltRad : pose.bodyTiltRad);

  // Lớp 0: Hào quang nhẹ theo bộ đồ / Huyền Thoại
  drawKnightAuraLayer(p, loadout.auraId, phase, scale);

  // Lớp 1: Áo choàng theo Chức Nghiệp
  drawCapeLayer(p, loadout, pose, scale);

  // Lớp 2: Thân giáp theo trang bị Giáp hiệu lực
  drawArmorLayer(p, loadout, pose, scale);

  // Lớp 3: Mũ trụ / Vương Miện Toàn Tri theo trang bị Mũ hiệu lực
  drawHelmLayer(p, loadout, pose, scale);

  // Lớp 4: Vũ khí trên tay theo 7 chủng loại + bảng màu vũ khí
  drawWeaponLayer(p, loadout, pose, originX, originY, flip, scale);

  return pose;
}
