import type { KnightAnimState } from '../types/game';
import type { HeroVisualLoadout } from './heroEquipmentVisuals';

export type HeroLayerAnim = 'idle' | 'attack' | 'cast' | 'defend' | 'hurt';

export interface HeroCanvasDrawOptions {
  loadout: HeroVisualLoadout;
  x: number;
  groundY: number;
  scale?: number;
  anim: HeroLayerAnim;
  timeSec: number;
  phase: number;
  alpha?: number;
  flip?: boolean;
}

export function mapKnightAnimToLayerAnim(anim: KnightAnimState): HeroLayerAnim {
  switch (anim) {
    case 'windup':
    case 'slash':
      return 'attack';
    case 'cast':
      return 'cast';
    case 'parry':
      return 'defend';
    case 'hurt':
      return 'hurt';
    case 'idle':
    default:
      return 'idle';
  }
}

function clamp01(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(1, value));
}

function parseHexRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return [148, 163, 184];
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  if (Number.isNaN(r) || Number.isNaN(g) || Number.isNaN(b)) {
    return [148, 163, 184];
  }
  return [r, g, b];
}

function shadeHex(hex: string, factor: number): string {
  const [r, g, b] = parseHexRgb(hex);
  const scale = (c: number) => {
    if (factor >= 0) {
      return Math.min(255, Math.round(c + (255 - c) * factor));
    }
    return Math.max(0, Math.round(c * (1 + factor)));
  };
  const toHex = (n: number) => n.toString(16).padStart(2, '0');
  return `#${toHex(scale(r))}${toHex(scale(g))}${toHex(scale(b))}`;
}

function pxRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  color: string
): void {
  ctx.fillStyle = color;
  ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
}

interface PoseMetrics {
  bodyDx: number;
  bodyDy: number;
  handDx: number;
  handDy: number;
  weaponAngle: number;
  cloakPull: number;
  hitFlash: boolean;
  shieldUp: boolean;
}

function computePose(anim: HeroLayerAnim, timeSec: number, phase: number): PoseMetrics {
  const p = clamp01(phase);
  switch (anim) {
    case 'attack': {
      const lunge = Math.sin(Math.min(1, p * 1.15) * Math.PI);
      const swing = p < 0.25 ? -1.4 + (p / 0.25) * 0.35 : -1.05 + ((p - 0.25) / 0.75) * 2.25;
      return {
        bodyDx: Math.round(3 + lunge * 6),
        bodyDy: p < 0.35 ? -1 : 1,
        handDx: Math.round(4 + lunge * 4),
        handDy: Math.round(-2 + p * 3),
        weaponAngle: swing,
        cloakPull: 6 + lunge * 4,
        hitFlash: false,
        shieldUp: false,
      };
    }
    case 'cast': {
      const pulse = Math.sin(p * Math.PI);
      return {
        bodyDx: -1,
        bodyDy: Math.round(-2 * pulse),
        handDx: 3,
        handDy: Math.round(-7 - pulse * 3),
        weaponAngle: -0.7 - pulse * 0.35,
        cloakPull: 4.5,
        hitFlash: false,
        shieldUp: false,
      };
    }
    case 'defend': {
      const brace = Math.sin(p * Math.PI);
      return {
        bodyDx: Math.round(-1 + brace * 2),
        bodyDy: 1,
        handDx: 4,
        handDy: -2,
        weaponAngle: -0.5,
        cloakPull: 2.5,
        hitFlash: false,
        shieldUp: true,
      };
    }
    case 'hurt': {
      const recoil = 1 - p;
      const jitter = Math.sin(p * Math.PI * 6) * 1.5 * recoil;
      return {
        bodyDx: Math.round(-4 * recoil + jitter),
        bodyDy: Math.round(-Math.sin(p * Math.PI)),
        handDx: Math.round(-3 * recoil),
        handDy: 2,
        weaponAngle: 0.55 * recoil + 0.2,
        cloakPull: 4 * recoil,
        hitFlash: p < 0.42,
        shieldUp: false,
      };
    }
    case 'idle':
    default: {
      const breath = Math.sin(timeSec * 3.2);
      return {
        bodyDx: 0,
        bodyDy: Math.round(breath * 0.9),
        handDx: 0,
        handDy: Math.round(breath * 0.7),
        weaponAngle: -0.22 + breath * 0.06,
        cloakPull: 1.4,
        hitFlash: false,
        shieldUp: false,
      };
    }
  }
}

/**
 * Lớp 1: Hào quang chân & các hạt pixel bay lên cho Epic / Legendary / Mythic.
 */
export function drawHeroAuraLayer(
  ctx: CanvasRenderingContext2D,
  options: HeroCanvasDrawOptions
): void {
  const { loadout, x, groundY, scale = 1, anim, timeSec, alpha = 1 } = options;
  if (!loadout.hasAura && anim !== 'cast') return;

  const strength = loadout.hasAura ? loadout.auraStrength : 0.75;
  const ringColor = loadout.auraColor;
  const coreColor = shadeHex(ringColor, 0.45);
  const pulse = 0.55 + 0.25 * Math.sin(timeSec * 4.1);

  ctx.save();
  ctx.imageSmoothingEnabled = false;

  // Vòng sáng pixel dưới chân
  const rx = Math.round((12 + strength * 2.5) * scale);
  const ry = Math.round((3 + strength * 0.6) * scale);
  ctx.globalAlpha = Math.min(0.8, (0.28 + strength * 0.14) * pulse * alpha);
  pxRect(ctx, x - rx, groundY - Math.floor(ry / 2), rx * 2, Math.max(1, Math.round(scale)), ringColor);
  pxRect(
    ctx,
    x - Math.round(rx * 0.72),
    groundY - ry,
    Math.round(rx * 1.44),
    Math.max(1, Math.round(scale)),
    coreColor
  );
  pxRect(
    ctx,
    x - Math.round(rx * 0.72),
    groundY + Math.max(1, Math.round(ry * 0.5)),
    Math.round(rx * 1.44),
    Math.max(1, Math.round(scale)),
    coreColor
  );

  // Vòng thứ 2 cho Mythic
  if (strength >= 2) {
    const outerRx = rx + Math.round(3 * scale);
    ctx.globalAlpha = 0.26 * pulse * alpha;
    pxRect(ctx, x - outerRx, groundY - 1, outerRx * 2, Math.max(1, Math.round(scale)), '#fffbeb');
  }

  // Hạt pixel bay lên
  const particleCount = strength >= 2 ? 12 : strength >= 1.5 ? 9 : 6;
  for (let i = 0; i < particleCount; i += 1) {
    const seed = (i * 37 + 13) % 100;
    const cycle = (timeSec * (0.7 + (i % 3) * 0.25) + seed * 0.01) % 1;
    const spreadX = Math.sin(i * 2.1 + timeSec * 1.8) * (10 + strength * 3) * scale;
    const py = groundY - Math.round((4 + cycle * (38 + strength * 4)) * scale);
    const px = x + Math.round(spreadX);
    const fade = Math.sin(cycle * Math.PI);
    const pSize = Math.max(1, Math.round((i % 3 === 0 && strength >= 1.5 ? 2 : 1) * scale));

    ctx.globalAlpha = Math.max(0.1, fade * 0.85 * alpha);
    ctx.fillStyle = i % 2 === 0 ? ringColor : coreColor;
    ctx.fillRect(Math.round(px), Math.round(py), pSize, pSize);
  }

  ctx.restore();
}

/**
 * Lớp 2: Áo choàng phấp phới theo sin đồng bộ idle & tung ngược khi lao tới tấn công.
 */
export function drawHeroCloakLayer(
  ctx: CanvasRenderingContext2D,
  options: HeroCanvasDrawOptions
): void {
  const { loadout, x, groundY, scale = 1, anim, timeSec, phase, alpha = 1, flip = false } =
    options;
  const pose = computePose(anim, timeSec, phase);
  const cx = x + (flip ? -pose.bodyDx : pose.bodyDx) * scale;
  const cy = groundY + pose.bodyDy * scale;

  const base = pose.hitFlash ? '#ffffff' : loadout.cloakColor;
  const dark = pose.hitFlash ? '#ffffff' : shadeHex(loadout.cloakColor, -0.42);
  const hi = pose.hitFlash ? '#ffffff' : shadeHex(loadout.cloakColor, 0.28);
  const outline = '#13182b';
  const dir = flip ? -1 : 1;

  ctx.save();
  ctx.imageSmoothingEnabled = false;
  ctx.globalAlpha = alpha;

  const rows = 20;
  for (let r = 0; r < rows; r += 1) {
    const t = r / (rows - 1);
    const wave =
      Math.sin(timeSec * 3.8 - t * 2.8) * (0.8 + t * 2.1) +
      Math.cos(timeSec * 2.2 - t * 1.7) * (0.35 * t);
    const backShift = (-3.5 - t * (5.2 + pose.cloakPull) + wave) * dir;
    const liftY = anim === 'attack' || anim === 'cast' ? -t * t * 3.5 : 0;
    const width = Math.max(4, Math.round(5 + t * 6.5));

    const rowY = cy + (-26 + r * 1.15 + liftY) * scale;
    const startX = cx + (backShift - width * 0.5) * scale;

    for (let dx = 0; dx < width; dx += 1) {
      // Đuôi xẻ nhẹ ở 4 dòng cuối
      if (t > 0.8 && Math.abs(dx - Math.floor(width / 2)) <= (t > 0.9 ? 1 : 0)) {
        continue;
      }
      const isEdge = dx === 0 || dx === width - 1 || r === rows - 1;
      const color = isEdge
        ? outline
        : dx <= 1
          ? hi
          : dx >= width - 2
            ? dark
            : base;
      pxRect(ctx, startX + dx * scale, rowY, scale, scale + 0.4, color);
    }
  }

  ctx.restore();
}

/**
 * Lớp 3: Thân giáp, cầu vai, huy hiệu ngực, khiên (khi defend) & mũ trụ / Vương Miện.
 */
export function drawHeroArmorAndHelmLayer(
  ctx: CanvasRenderingContext2D,
  options: HeroCanvasDrawOptions
): void {
  const { loadout, x, groundY, scale = 1, anim, timeSec, phase, alpha = 1, flip = false } =
    options;
  const pose = computePose(anim, timeSec, phase);
  const cx = x + (flip ? -pose.bodyDx : pose.bodyDx) * scale;
  const cy = groundY + pose.bodyDy * scale;

  const outline = '#13182b';
  const primary = pose.hitFlash ? '#ffffff' : loadout.armorPrimary;
  const shadow = pose.hitFlash ? '#ffffff' : shadeHex(loadout.armorPrimary, -0.36);
  const hi = pose.hitFlash ? '#ffffff' : shadeHex(loadout.armorPrimary, 0.3);
  const trim = pose.hitFlash ? '#ffffff' : loadout.armorTrim;
  const crest = pose.hitFlash ? '#ffffff' : loadout.helmCrest;
  const visor = loadout.hasAura ? loadout.auraColor : '#7dd3fc';

  ctx.save();
  ctx.imageSmoothingEnabled = false;
  ctx.globalAlpha = alpha;
  if (flip) {
    ctx.translate(cx, cy);
    ctx.scale(-1, 1);
    ctx.translate(-cx, -cy);
  }

  const p = (ox: number, oy: number, w: number, h: number, c: string) =>
    pxRect(ctx, cx + ox * scale, cy + oy * scale, w * scale, h * scale, c);

  const stride = anim === 'attack' ? 2 : 0;

  // Chân sau & chân trước
  p(-6 - stride, -12, 4, 11, outline);
  p(-5 - stride, -11, 2, 9, shadow);
  p(-6 - stride, -3, 5, 3, outline);
  p(-5 - stride, -2, 3, 1, trim);

  p(1 + stride, -12, 5, 11, outline);
  p(2 + stride, -11, 3, 9, primary);
  p(3 + stride, -10, 1, 7, hi);
  p(1 + stride, -3, 6, 3, outline);
  p(2 + stride, -2, 4, 1, trim);

  // Thân giáp ngực & đai lưng
  p(-7, -26, 14, 15, outline);
  p(-6, -25, 12, 13, primary);
  p(-6, -25, 3, 12, shadow);
  p(2, -25, 4, 10, hi);
  // Viền cổ & huy hiệu ngực
  p(-4, -25, 8, 2, trim);
  p(-1, -22, 3, 3, trim);
  p(0, -21, 1, 1, loadout.weaponGlowColor);
  // Thắt lưng da + khóa vàng
  p(-6, -15, 12, 3, '#3b201c');
  p(-1, -15, 3, 3, '#f59e0b');
  p(0, -14, 1, 1, '#fef08a');

  // Cầu vai (Pauldrons)
  p(-10, -28, 6, 6, outline);
  p(-9, -27, 4, 4, primary);
  p(-9, -27, 4, 1, trim);

  p(4, -28, 7, 6, outline);
  p(5, -27, 5, 4, hi);
  p(5, -27, 5, 1, trim);

  // Tay trái / Khiên phòng thủ
  if (pose.shieldUp) {
    p(5, -24, 7, 12, outline);
    p(6, -23, 5, 10, primary);
    p(6, -23, 5, 2, trim);
    p(8, -20, 2, 5, trim);
    p(8, -19, 1, 2, visor);
  } else {
    p(-9, -21, 3, 5, outline);
    p(-8, -20, 2, 3, shadow);
  }

  // Mũ trụ hoặc Vương Miện Toàn Tri
  if (loadout.isCrownHelm) {
    // Tóc & khuôn mặt hiệp sĩ đội vương miện
    p(-6, -39, 12, 12, outline);
    p(-5, -38, 10, 10, '#e2b18e');
    p(-5, -38, 10, 3, '#3b2f5c');
    p(-2, -34, 2, 2, '#0f1326');
    p(2, -34, 2, 2, '#0f1326');
    p(-1, -34, 1, 1, visor);
    p(3, -34, 1, 1, visor);
    // Vương miện 3 đỉnh vàng nạm ngọc
    p(-7, -42, 14, 4, outline);
    p(-6, -41, 12, 2, '#fbbf24');
    p(-5, -44, 2, 3, '#fde047');
    p(-1, -45, 2, 4, '#fef08a');
    p(3, -44, 2, 3, '#fde047');
    p(-1, -41, 2, 1, '#f43f5e');
  } else {
    // Chỏm lông mũ (Plume / Crest)
    const plumeSway = Math.round(Math.sin(timeSec * 3.8) * 1.1);
    p(-3, -43, 6, 3, outline);
    p(-2, -42, 4, 2, crest);
    p(-7, -42 + plumeSway, 5, 3, outline);
    p(-6, -41 + plumeSway, 4, 2, crest);
    p(-10, -39 + plumeSway, 4, 3, outline);
    p(-9, -38 + plumeSway, 3, 2, shadeHex(crest, -0.25));

    // Vỏ mũ trụ
    p(-6, -40, 13, 13, outline);
    p(-5, -39, 11, 11, primary);
    p(-5, -39, 3, 10, shadow);
    p(1, -39, 4, 9, hi);
    p(-1, -39, 2, 10, trim);
    // Khe mắt phát sáng
    p(-2, -35, 8, 3, '#0f1326');
    p(0, -34, 2, 1, visor);
    p(4, -34, 2, 1, visor);
  }

  ctx.restore();
}

/**
 * Lớp 4: Vẽ 9 hình dáng vũ khí pixel sắc nét quay đúng góc theo khung animation.
 */
export function drawHeroWeaponLayer(
  ctx: CanvasRenderingContext2D,
  options: HeroCanvasDrawOptions
): void {
  const { loadout, x, groundY, scale = 1, anim, timeSec, phase, alpha = 1, flip = false } =
    options;
  const pose = computePose(anim, timeSec, phase);

  const cx = x + (flip ? -pose.bodyDx : pose.bodyDx) * scale;
  const cy = groundY + pose.bodyDy * scale;
  const handOffsetX = 6 + pose.handDx;
  const handOffsetY = -19 + pose.handDy;

  const pivotX = cx + (flip ? -handOffsetX : handOffsetX) * scale;
  const pivotY = cy + handOffsetY * scale;

  const outline = '#13182b';
  const blade = pose.hitFlash ? '#ffffff' : loadout.weaponBladeColor;
  const bladeDark = pose.hitFlash ? '#ffffff' : shadeHex(loadout.weaponBladeColor, -0.35);
  const bladeHi = pose.hitFlash ? '#ffffff' : shadeHex(loadout.weaponBladeColor, 0.45);
  const glow = pose.hitFlash ? '#ffffff' : loadout.weaponGlowColor;
  const hilt = '#d99b26';
  const grip = '#7a4532';

  ctx.save();
  ctx.imageSmoothingEnabled = false;
  ctx.globalAlpha = alpha;
  ctx.translate(Math.round(pivotX), Math.round(pivotY));
  if (flip) {
    ctx.scale(-1, 1);
  }
  ctx.rotate(pose.weaponAngle);

  const p = (ox: number, oy: number, w: number, h: number, c: string) =>
    pxRect(ctx, ox * scale, oy * scale, w * scale, h * scale, c);

  switch (loadout.weaponShape) {
    case 'greatsword': {
      p(-1, 1, 3, 6, outline);
      p(0, 2, 1, 4, grip);
      p(-6, -2, 13, 3, outline);
      p(-5, -1, 11, 1, hilt);
      p(-3, -26, 7, 24, outline);
      p(-2, -25, 5, 22, bladeDark);
      p(-1, -25, 4, 22, blade);
      p(1, -24, 2, 20, bladeHi);
      p(0, -21, 1, 15, glow);
      p(-2, -29, 5, 3, outline);
      p(-1, -28, 3, 2, bladeHi);
      p(0, -30, 1, 2, '#ffffff');
      break;
    }
    case 'katana': {
      p(-1, 1, 2, 6, outline);
      p(0, 2, 1, 4, grip);
      p(-3, -1, 7, 2, outline);
      p(-2, 0, 5, 1, hilt);
      // Lưỡi cong nhẹ sắc mảnh
      p(-1, -13, 3, 12, outline);
      p(0, -12, 1, 11, blade);
      p(0, -22, 3, 10, outline);
      p(1, -21, 1, 9, bladeHi);
      p(1, -25, 2, 4, outline);
      p(2, -24, 1, 3, '#ffffff');
      p(1, -18, 1, 8, glow);
      break;
    }
    case 'staff': {
      p(-1, -19, 3, 27, outline);
      p(0, -18, 1, 25, grip);
      p(-1, -6, 3, 2, hilt);
      p(-4, -22, 9, 3, outline);
      p(-3, -21, 7, 1, hilt);
      p(-4, -27, 2, 5, outline);
      p(3, -27, 2, 5, outline);
      p(-3, -26, 1, 4, hilt);
      p(3, -26, 1, 4, hilt);
      // Ngọc phát sáng đỉnh trượng
      p(-2, -28, 5, 5, outline);
      p(-1, -27, 3, 3, blade);
      p(0, -26, 2, 2, glow);
      p(0, -27, 1, 1, '#ffffff');
      break;
    }
    case 'axe': {
      p(-1, -18, 3, 25, outline);
      p(0, -17, 1, 23, grip);
      // Lưỡi rìu bản rộng đôi
      p(-6, -21, 13, 9, outline);
      p(-5, -20, 11, 7, bladeDark);
      p(-4, -19, 9, 5, blade);
      p(2, -20, 4, 7, bladeHi);
      p(4, -19, 2, 5, glow);
      p(-6, -19, 2, 5, bladeHi);
      break;
    }
    case 'dagger': {
      // Dao chính
      p(-1, 1, 2, 4, outline);
      p(0, 2, 1, 2, grip);
      p(-3, -1, 6, 2, outline);
      p(-2, 0, 4, 1, hilt);
      p(-1, -12, 3, 11, outline);
      p(0, -11, 2, 9, blade);
      p(1, -11, 1, 8, bladeHi);
      p(0, -14, 2, 2, glow);
      // Song dao tay phụ
      p(-6, -5, 3, 9, outline);
      p(-5, -4, 1, 7, bladeHi);
      p(-7, 2, 4, 2, hilt);
      break;
    }
    case 'bow': {
      // Thân cung cong & dây cung
      p(-2, -14, 3, 5, outline);
      p(0, -10, 3, 6, outline);
      p(1, -4, 3, 8, outline);
      p(0, 4, 3, 6, outline);
      p(-2, 9, 3, 5, outline);
      p(-1, -13, 1, 4, blade);
      p(1, -9, 1, 5, bladeHi);
      p(2, -3, 1, 6, grip);
      p(1, 4, 1, 5, bladeHi);
      p(-1, 9, 1, 4, blade);
      // Dây cung & mũi tên năng lượng
      p(-2, -12, 1, 23, '#cbd5e1');
      p(-3, -1, 13, 2, outline);
      p(-2, 0, 10, 1, grip);
      p(7, -2, 4, 4, outline);
      p(8, -1, 3, 2, glow);
      p(10, 0, 2, 1, '#ffffff');
      break;
    }
    case 'tome': {
      // Sách phép mở cánh lơ lửng phía trước tay
      const hover = Math.round(Math.sin(timeSec * 4.2) * 1.5);
      p(1, -14 + hover, 11, 10, outline);
      p(2, -13 + hover, 4, 8, '#fef3c7');
      p(7, -13 + hover, 4, 8, '#fde68a');
      p(6, -13 + hover, 1, 8, bladeDark);
      p(3, -11 + hover, 2, 1, glow);
      p(8, -10 + hover, 2, 1, glow);
      // Hạt cổ ngữ bay trên trang sách
      p(4, -17 + hover, 2, 2, glow);
      p(8, -19 + hover, 2, 2, bladeHi);
      break;
    }
    case 'lance': {
      // Cán thương dài + chắn tay hình nón + mũi giáo sắc
      p(-1, -21, 3, 30, outline);
      p(0, -20, 1, 28, grip);
      p(-3, -6, 7, 3, outline);
      p(-2, -5, 5, 1, hilt);
      p(-2, -28, 5, 8, outline);
      p(-1, -27, 3, 6, blade);
      p(0, -31, 2, 5, bladeHi);
      p(0, -33, 1, 3, glow);
      break;
    }
    case 'sword':
    default: {
      p(-1, 1, 3, 5, outline);
      p(0, 2, 1, 3, grip);
      p(-4, -1, 9, 2, outline);
      p(-3, 0, 7, 1, hilt);
      p(-2, -19, 5, 18, outline);
      p(-1, -18, 3, 17, blade);
      p(0, -18, 2, 16, bladeHi);
      p(-1, -21, 3, 2, outline);
      p(0, -22, 1, 2, glow);
      break;
    }
  }

  // Găng tay bọc chuôi
  p(-2, -2, 4, 4, outline);
  p(-1, -1, 2, 2, bladeHi);

  ctx.restore();
}

/**
 * Vệt chém lưỡi liềm pixel khớp `slashTrailColor` & `weaponGlowColor` khi tấn công / tung chiêu.
 */
export function drawWeaponSlashArc(
  ctx: CanvasRenderingContext2D,
  options: HeroCanvasDrawOptions
): void {
  const { loadout, x, groundY, scale = 1, anim, phase, alpha = 1, flip = false } = options;
  if (anim !== 'attack' && anim !== 'cast') return;

  const p = clamp01(phase);
  if (anim === 'attack' && (p < 0.18 || p > 0.92)) return;

  const arcAlpha =
    anim === 'attack'
      ? Math.sin(((p - 0.18) / 0.74) * Math.PI) * 0.92 * alpha
      : Math.sin(p * Math.PI) * 0.75 * alpha;

  if (arcAlpha <= 0.04) return;

  ctx.save();
  ctx.imageSmoothingEnabled = false;
  ctx.globalAlpha = arcAlpha;

  const dir = flip ? -1 : 1;
  const arcX = x + 15 * dir * scale;
  const arcY = groundY - 22 * scale;

  if (anim === 'cast') {
    // Vòng xoáy cổ ngữ khi cast phép / bắn cung / đọc sách
    for (let i = 0; i < 8; i += 1) {
      const a = (i / 8) * Math.PI * 2 + p * 4;
      const rx = arcX + Math.round(Math.cos(a) * 10 * scale);
      const ry = arcY + Math.round(Math.sin(a) * 10 * scale);
      pxRect(ctx, rx, ry, 2 * scale, 2 * scale, i % 2 === 0 ? loadout.slashTrailColor : loadout.weaponGlowColor);
    }
    ctx.restore();
    return;
  }

  const sweepStart = -1.25;
  const sweepEnd = 0.95;
  const steps = 11;
  for (let i = 0; i <= steps; i += 1) {
    const t = i / steps;
    const ang = sweepStart + (sweepEnd - sweepStart) * t;
    const radius = (15 + Math.sin(t * Math.PI) * 3) * scale;
    const px = arcX + Math.cos(ang) * radius * dir;
    const py = arcY + Math.sin(ang) * radius;
    const thickness = Math.sin(t * Math.PI) > 0.45 ? 3 : 2;
    pxRect(
      ctx,
      px,
      py,
      thickness * scale,
      thickness * scale,
      loadout.slashTrailColor
    );
    if (i > 1 && i < steps - 1) {
      pxRect(
        ctx,
        px - dir * scale,
        py,
        Math.max(1, scale),
        Math.max(1, scale),
        loadout.weaponGlowColor
      );
    }
  }

  ctx.restore();
}

/**
 * Vẽ trọn vẹn Hiệp Sĩ 4 lớp sắc nét theo thứ tự chuẩn:
 * 1. Aura -> 2. Cloak -> 3. Armor & Helm -> 4. Weapon & Slash Arc.
 */
export function drawHeroLayeredSprite(
  ctx: CanvasRenderingContext2D,
  options: HeroCanvasDrawOptions
): void {
  drawHeroAuraLayer(ctx, options);
  drawHeroCloakLayer(ctx, options);
  drawHeroArmorAndHelmLayer(ctx, options);
  drawHeroWeaponLayer(ctx, options);
  drawWeaponSlashArc(ctx, options);
}

/**
 * Lớp phủ dành riêng cho người chơi đang bật Spritesheet PNG tùy chỉnh:
 * - 'back': vẽ lớp Hào Quang (Aura) sau sprite PNG
 * - 'front': vẽ Vệt Chém nguyên tố (Slash Arc) trước sprite PNG để không đè xấu nhân vật
 */
export function drawHeroSpritesheetOverlays(
  ctx: CanvasRenderingContext2D,
  options: HeroCanvasDrawOptions,
  pass: 'back' | 'front'
): void {
  if (pass === 'back') {
    drawHeroAuraLayer(ctx, options);
  } else {
    drawWeaponSlashArc(ctx, options);
  }
}
