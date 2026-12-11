import type { KnightAnimState } from '../types/game';
import {
  drawKnightOnFrame,
  type KnightVisualLoadout,
} from './knightPixelRenderer';
import type { MonsterArchetype, MonsterVisualProfile } from './monsterVfxCatalog';
import {
  getFramePainter,
  hexToUint32,
  type FrameBuffer,
  type PainterLike,
} from './pixelfxAdapter';
import type { HexPalette6 } from './weaponVfxCatalog';

export type MonsterAnimState =
  | 'idle'
  | 'telegraph'
  | 'attack'
  | 'cast'
  | 'hurt'
  | 'stunned'
  | 'defeat';

export const MONSTER_ANIM_STATES: readonly MonsterAnimState[] = [
  'idle',
  'telegraph',
  'attack',
  'cast',
  'hurt',
  'stunned',
  'defeat',
];

export interface MonsterPoseTransform {
  /** Dương = lùi về phải, âm = lao về trái (phía Hiệp Sĩ) */
  offsetX: number;
  offsetY: number;
  scaleX: number;
  scaleY: number;
  tiltRad: number;
  hitFlashAlpha: number;
  telegraphGlow: number;
  alpha: number;
  armRaise: number;
  jawOpen: number;
  castGlow: number;
  gearAngle: number;
  wingFlap: number;
  starAngle: number;
  showStars: boolean;
  dissolve: number;
}

function clamp01(v: number): number {
  if (!Number.isFinite(v)) return 0;
  return Math.max(0, Math.min(1, v));
}

/**
 * Hàm thuần: nội suy tư thế quái cho 7 trạng thái hoạt ảnh.
 * `progress` (0..1) dùng cho các trạng thái one-shot; `timeSec` cho chuyển động liên tục.
 */
export function getMonsterPoseTransform(
  state: MonsterAnimState,
  progress: number,
  timeSec: number,
  archetype: MonsterArchetype
): MonsterPoseTransform {
  const p = clamp01(progress);
  const t = Number.isFinite(timeSec) ? timeSec : 0;
  const breath = Math.sin(t * 2.4);
  const hover = archetype === 'wraith' ? -6 + Math.sin(t * 2.0) * 3 : 0;

  const base: MonsterPoseTransform = {
    offsetX: 0,
    offsetY: hover - Math.abs(breath) * 0.9,
    scaleX: 1 - breath * 0.02,
    scaleY: 1 + breath * 0.03,
    tiltRad: 0,
    hitFlashAlpha: 0,
    telegraphGlow: 0,
    alpha: 1,
    armRaise: 0,
    jawOpen: 0.1 + 0.1 * Math.max(0, breath),
    castGlow: 0,
    gearAngle: t * 1.4,
    wingFlap: Math.sin(t * 5),
    starAngle: 0,
    showStars: false,
    dissolve: 0,
  };

  switch (state) {
    case 'idle':
      return base;

    case 'telegraph': {
      const ease = 1 - (1 - p) * (1 - p);
      return {
        ...base,
        offsetX: 3.5 * ease,
        offsetY: hover + 1 * ease,
        scaleX: 0.93,
        scaleY: 1.07,
        tiltRad: 0.14 * ease,
        telegraphGlow: 0.45 + 0.55 * Math.abs(Math.sin(p * Math.PI * 4 + t * 3)),
        armRaise: 0.6 * ease,
        jawOpen: 0.3 * ease,
        gearAngle: t * 3.2,
        wingFlap: Math.sin(t * 9),
      };
    }

    case 'attack': {
      const lunge = Math.sin(Math.min(1, p * 1.15) * Math.PI);
      return {
        ...base,
        offsetX: -15 * lunge,
        offsetY: hover - 1.5 * lunge,
        scaleX: 1.08,
        scaleY: 0.94,
        tiltRad: -0.22 * lunge,
        armRaise: 1,
        jawOpen: 0.7 * lunge,
        gearAngle: t * 4,
        wingFlap: Math.sin(t * 10),
      };
    }

    case 'cast': {
      const pulse = Math.sin(p * Math.PI);
      return {
        ...base,
        offsetX: -2 * pulse,
        offsetY: hover - 4 * pulse,
        scaleX: 1 - 0.04 * pulse,
        scaleY: 1 + 0.1 * pulse,
        tiltRad: -0.08 * pulse,
        armRaise: 1.2 * pulse,
        jawOpen: 0.4 + 0.9 * pulse,
        castGlow: 0.4 + 0.6 * pulse,
        gearAngle: t * 5,
        wingFlap: Math.sin(t * 12),
      };
    }

    case 'hurt': {
      const recoil = 1 - p;
      const jitter = Math.sin(p * Math.PI * 6) * 1.4 * recoil;
      return {
        ...base,
        offsetX: 7 * recoil + jitter,
        offsetY: hover - 1.2 * Math.sin(p * Math.PI),
        scaleX: 0.92,
        scaleY: 1.06,
        tiltRad: 0.24 * recoil,
        hitFlashAlpha: p < 0.45 ? 0.95 * (1 - p / 0.45) : 0,
        jawOpen: 0.8 * recoil,
      };
    }

    case 'stunned': {
      return {
        ...base,
        offsetX: Math.sin(t * 5) * 1.6 + 2,
        offsetY: hover + 2.5,
        scaleX: 1.04,
        scaleY: 0.9,
        tiltRad: 0.3 + Math.sin(t * 6) * 0.1,
        jawOpen: 0.5,
        gearAngle: t * 0.4,
        wingFlap: Math.sin(t * 1.5) * 0.4,
        starAngle: t * 4.2,
        showStars: true,
      };
    }

    case 'defeat': {
      const e = p * p * (3 - 2 * p);
      return {
        ...base,
        offsetX: 5 * e,
        offsetY: hover * (1 - e) + 3 * e,
        scaleX: 1 + 0.3 * e,
        scaleY: Math.max(0.1, 1 - 0.65 * e),
        tiltRad: 0.35 * e,
        hitFlashAlpha: p < 0.2 ? 0.8 : 0,
        alpha: Math.max(0, 1 - e),
        jawOpen: 0.9,
        gearAngle: t * 0.3,
        wingFlap: 0,
        dissolve: e,
      };
    }
  }
}

export interface DrawMonsterOptions {
  /** Chân quái tại (x, groundY) trên FrameBuffer */
  x: number;
  groundY: number;
  state: MonsterAnimState;
  /** Tiến trình one-shot 0..1 */
  progress: number;
  timeSec: number;
  profile: MonsterVisualProfile;
}

export const MONSTER_HEIGHTS: Record<MonsterArchetype, number> = {
  slime: 20,
  dummy_golem: 38,
  beast: 26,
  clockwork: 36,
  wraith: 36,
  undead_knight: 40,
  dragon_boss: 46,
  pvp_mirror: 44,
};

const INK = hexToUint32('#0b0d14');
const WHITE = hexToUint32('#ffffff');
const EYE_WHITE = hexToUint32('#f8fafc');
const WARN_RED = hexToUint32('#ff3b30');
const WARN_GOLD = hexToUint32('#ffd23a');
const STAR_GOLD = hexToUint32('#ffe14a');

const GHOST_ARMOR: HexPalette6 = ['#0a1020', '#1c2a4a', '#365a8e', '#5b8ed0', '#9bc4f5', '#e4f2ff'];
const GHOST_LOADOUT: KnightVisualLoadout = {
  capeColor: '#3b5b9a',
  capeShadowColor: '#17254a',
  capeHighlightColor: '#8fb8f0',
  armorPalette: GHOST_ARMOR,
  helmPalette: GHOST_ARMOR,
  isCrownHelm: false,
  weaponArchetype: 'sword',
  weaponPalette: GHOST_ARMOR,
  isWordbreaker: false,
  auraId: 'none',
};

interface Ctx {
  p: PainterLike;
  s: number;
  sx: number;
  sy: number;
  flash: boolean;
  alpha: number;
  pal: number[];
}

function mkCtx(
  p: PainterLike,
  profile: MonsterVisualProfile,
  pose: MonsterPoseTransform
): Ctx {
  return {
    p,
    s: profile.scale,
    sx: profile.scale * pose.scaleX,
    sy: profile.scale * pose.scaleY,
    flash: pose.hitFlashAlpha > 0.35,
    alpha: pose.alpha,
    pal: profile.bodyPalette.map(hexToUint32),
  };
}

function col(c: Ctx, color: number): number {
  return c.flash ? WHITE : color;
}

/** Hình chữ nhật theo toạ độ cục bộ (chân ở 0,0; đầu hướng về -x là phía Hiệp Sĩ). */
function R(c: Ctx, x: number, y: number, w: number, h: number, color: number): void {
  c.p.rect(
    Math.round(x * c.sx),
    Math.round(y * c.sy),
    Math.max(1, Math.round(w * c.sx)),
    Math.max(1, Math.round(h * c.sy)),
    col(c, color),
    c.alpha
  );
}

function EYE(c: Ctx, x: number, y: number, w: number, h: number, color: number): void {
  c.p.rect(
    Math.round(x * c.sx),
    Math.round(y * c.sy),
    Math.max(1, Math.round(w * c.sx)),
    Math.max(1, Math.round(h * c.sy)),
    c.flash ? WHITE : color,
    c.alpha
  );
}

function drawSlime(c: Ctx, pose: MonsterPoseTransform, profile: MonsterVisualProfile, t: number): void {
  const [dark, shadow, mid, light, hi, bright] = c.pal;
  const h = 18;
  for (let yy = 0; yy < h; yy += 1) {
    const tt = yy / h;
    const hw = Math.round(15 * Math.sqrt(Math.max(0, 1 - tt * tt * 0.95)));
    R(c, -hw - 1, -yy - 1, hw * 2 + 2, 1, dark);
    const color = tt < 0.3 ? shadow : tt < 0.65 ? mid : light;
    R(c, -hw, -yy - 1, hw * 2, 1, color);
  }
  R(c, -9, -14, 4, 2, bright);
  R(c, -10, -12, 2, 2, hi);
  const blink = t % 3.2 < 0.12;
  const eyeH = blink ? 1 : 4;
  R(c, -8, -10 + (4 - eyeH), 4, eyeH, EYE_WHITE);
  R(c, 1, -10 + (4 - eyeH), 4, eyeH, EYE_WHITE);
  if (!blink) {
    R(c, -8, -8, 2, 2, dark);
    R(c, 1, -8, 2, 2, dark);
  }
  // Miệng
  R(c, -5, -4, 6, pose.jawOpen > 0.5 ? 2 : 1, dark);
  if (profile.isBoss) {
    const gold = hexToUint32('#ffd23a');
    const goldDark = hexToUint32('#a8741a');
    R(c, -8, -21, 16, 3, goldDark);
    for (let i = 0; i < 4; i += 1) {
      R(c, -8 + i * 5, -25, 3, 5, gold);
    }
    R(c, -1, -23, 2, 2, hexToUint32('#f43f5e'));
  }
}

function drawDummyGolem(c: Ctx, pose: MonsterPoseTransform, t: number): void {
  const [dark, shadow, mid, light, hi, bright] = c.pal;
  // Cọc đỡ & chân khối
  R(c, -9, -9, 7, 9, INK);
  R(c, -8, -8, 5, 8, shadow);
  R(c, 2, -9, 7, 9, INK);
  R(c, 3, -8, 5, 8, shadow);
  // Thân khối
  R(c, -12, -27, 24, 19, INK);
  R(c, -11, -26, 22, 17, mid);
  R(c, -11, -26, 22, 4, light);
  for (let i = 0; i < 3; i += 1) R(c, -11, -22 + i * 5, 22, 1, shadow);
  R(c, -10, -24, 2, 2, hi);
  R(c, 8, -24, 2, 2, hi);
  // Cánh tay phía trước (trái) nâng lên khi tấn công
  const raise = pose.armRaise;
  R(c, -20, -24 - raise * 6, 8, 5, INK);
  R(c, -19, -23 - raise * 6, 7, 3, light);
  R(c, -22, -26 - raise * 8, 6, 8, INK);
  R(c, -21, -25 - raise * 8, 4, 6, hi);
  // Cánh tay sau
  R(c, 12, -23, 5, 12, INK);
  R(c, 13, -22, 3, 10, shadow);
  // Đầu
  R(c, -8, -38, 16, 12, INK);
  R(c, -7, -37, 14, 10, light);
  R(c, -7, -37, 14, 3, hi);
  // Mắt sáng
  const glow = 0.7 + 0.3 * Math.sin(t * 5);
  EYE(c, -5, -33, 3, 3, bright);
  EYE(c, 2, -33, 3, 3, bright);
  c.p.glow(-3.5 * c.sx, -31.5 * c.sy, 6 * c.s, bright, 0.45 * glow * c.alpha);
  c.p.glow(3.5 * c.sx, -31.5 * c.sy, 6 * c.s, bright, 0.45 * glow * c.alpha);
  R(c, -4, -28, 8, 1, dark);
  // Cọng rơm trên đầu
  R(c, -2, -41, 1, 3, bright);
  R(c, 1, -40, 1, 2, hi);
}

function drawBeast(c: Ctx, pose: MonsterPoseTransform, t: number): void {
  const [dark, shadow, mid, light, hi, bright] = c.pal;
  const run = Math.sin(t * 8) * 2;
  // 4 chân
  R(c, -9 + run * 0.5, -9, 3, 9, INK);
  R(c, -8 + run * 0.5, -8, 1, 8, shadow);
  R(c, -2 - run * 0.5, -9, 3, 9, INK);
  R(c, 8 + run * 0.5, -9, 3, 9, INK);
  R(c, 14 - run * 0.5, -9, 3, 9, INK);
  // Thân
  R(c, -6, -20, 26, 12, INK);
  R(c, -5, -19, 24, 10, mid);
  R(c, -5, -19, 24, 3, light);
  R(c, 0, -17, 2, 4, shadow);
  R(c, 8, -17, 2, 4, shadow);
  // Đuôi vẫy
  const wag = Math.sin(t * 6) * 2;
  R(c, 19, -20 + wag, 8, 3, INK);
  R(c, 20, -19 + wag, 6, 1, light);
  // Đầu + mõm hướng trái
  R(c, -20, -23, 14, 11, INK);
  R(c, -19, -22, 12, 9, light);
  R(c, -28, -19, 9, 6, INK);
  R(c, -27, -18, 8, 4, hi);
  R(c, -29, -19, 2, 2, INK);
  // Hàm
  const open = Math.round(pose.jawOpen * 3);
  R(c, -26, -14 + open, 7, 1, dark);
  R(c, -25, -15 + open, 1, 1, bright);
  R(c, -22, -15 + open, 1, 1, bright);
  // Tai
  R(c, -17, -28, 3, 6, INK);
  R(c, -16, -27, 1, 4, shadow);
  R(c, -11, -27, 3, 5, INK);
  // Mắt vàng
  EYE(c, -18, -20, 3, 2, hexToUint32('#ffd23a'));
  EYE(c, -17, -19, 1, 1, dark);
  // Vuốt
  R(c, -9, -1, 3, 1, bright);
  R(c, -2, -1, 3, 1, bright);
}

function drawClockwork(c: Ctx, pose: MonsterPoseTransform, profile: MonsterVisualProfile): void {
  const [dark, shadow, mid, light, hi, bright] = c.pal;
  const skill = profile.skillPalette.map(hexToUint32);
  // Bánh răng lớn phía sau lưng xoay thật theo gearAngle
  const gx = 9;
  const gy = -23;
  const gr = 11;
  c.p.circle(gx * c.sx, gy * c.sy, gr * c.s, INK, c.alpha);
  c.p.circle(gx * c.sx, gy * c.sy, (gr - 1.5) * c.s, col(c, shadow), c.alpha);
  for (let k = 0; k < 8; k += 1) {
    const a = pose.gearAngle + (k * Math.PI) / 4;
    const tx = gx + Math.cos(a) * (gr + 1.5);
    const ty = gy + Math.sin(a) * (gr + 1.5);
    R(c, tx - 1.5, ty - 1.5, 3, 3, mid);
    const sx2 = gx + Math.cos(a) * (gr - 4);
    const sy2 = gy + Math.sin(a) * (gr - 4);
    R(c, sx2 - 0.5, sy2 - 0.5, 1, 1, light);
  }
  c.p.circle(gx * c.sx, gy * c.sy, 3 * c.s, INK, c.alpha);
  c.p.circle(gx * c.sx, gy * c.sy, 1.6 * c.s, col(c, hi), c.alpha);
  // Chân
  R(c, -8, -9, 6, 9, INK);
  R(c, -7, -8, 4, 8, shadow);
  R(c, 2, -9, 6, 9, INK);
  R(c, 3, -8, 4, 8, shadow);
  // Thân hộp
  R(c, -10, -25, 20, 17, INK);
  R(c, -9, -24, 18, 15, mid);
  R(c, -9, -24, 18, 3, light);
  // Mặt đồng hồ trước ngực
  c.p.circle(0, -16 * c.sy, 5 * c.s, col(c, INK), c.alpha);
  c.p.circle(0, -16 * c.sy, 4 * c.s, col(c, hexToUint32('#fff2b0')), c.alpha);
  const ha = pose.gearAngle * 0.5;
  c.p.line(0, -16 * c.sy, Math.cos(ha) * 3 * c.s, -16 * c.sy + Math.sin(ha) * 3 * c.s, col(c, INK), c.alpha);
  c.p.line(0, -16 * c.sy, Math.cos(ha * 6) * 3.5 * c.s, -16 * c.sy + Math.sin(ha * 6) * 3.5 * c.s, col(c, dark), c.alpha);
  // Tay máy phía trước
  const raise = pose.armRaise;
  R(c, -18, -22 - raise * 5, 8, 4, INK);
  R(c, -17, -21 - raise * 5, 6, 2, hi);
  R(c, -21, -24 - raise * 6, 5, 6, INK);
  R(c, -20, -23 - raise * 6, 3, 4, bright);
  // Đầu + mắt thấu kính
  R(c, -7, -35, 14, 11, INK);
  R(c, -6, -34, 12, 9, light);
  R(c, -6, -34, 12, 2, hi);
  c.p.circle(-1 * c.sx, -30 * c.sy, 3.2 * c.s, col(c, INK), c.alpha);
  c.p.circle(-1 * c.sx, -30 * c.sy, 2.2 * c.s, col(c, skill[4]), c.alpha);
  c.p.glow(-1 * c.sx, -30 * c.sy, 8 * c.s, skill[3], 0.4 * c.alpha);
  R(c, -2, -38, 2, 3, INK);
  R(c, -1, -40, 1, 2, bright);
}

function drawWraith(c: Ctx, pose: MonsterPoseTransform, t: number): void {
  const [dark, shadow, mid, light, hi, bright] = c.pal;
  // Đuôi khói tà áo
  for (let yy = 0; yy < 26; yy += 1) {
    const sway = Math.sin(t * 3 + yy * 0.35) * (1 + yy * 0.12);
    const w = Math.max(2, Math.round(14 - yy * 0.38));
    const y = -yy - 4;
    R(c, -w / 2 + sway + yy * 0.18, y, w, 1, yy % 5 === 0 ? mid : shadow);
  }
  for (let i = 0; i < 7; i += 1) {
    const tx = 8 + i * 3 + Math.sin(t * 4 + i) * 1.2;
    const ty = -2 - i * 1.2 + Math.cos(t * 3 + i * 2) * 1.5;
    R(c, tx, ty, 2, 1, i % 2 ? mid : light);
  }
  // Thân áo choàng
  R(c, -9, -20, 18, 14, INK);
  R(c, -8, -19, 16, 12, shadow);
  R(c, -8, -19, 16, 3, mid);
  // Mũ trùm
  R(c, -8, -35, 16, 14, INK);
  R(c, -7, -34, 14, 12, mid);
  R(c, -6, -36, 12, 2, INK);
  R(c, -5, -35, 10, 1, light);
  R(c, -5, -31, 10, 8, dark);
  EYE(c, -4, -29, 3, 2, bright);
  EYE(c, 1, -29, 3, 2, bright);
  c.p.glow(-2.5 * c.sx, -28 * c.sy, 6 * c.s, bright, 0.5 * c.alpha);
  c.p.glow(2.5 * c.sx, -28 * c.sy, 6 * c.s, bright, 0.5 * c.alpha);
  // Lưỡi hái phía trước
  const raise = pose.armRaise;
  const sxp = -14 - raise * 3;
  R(c, sxp, -38, 2, 38, INK);
  R(c, sxp, -37, 1, 36, shadow);
  R(c, sxp - 10, -42, 12, 3, INK);
  R(c, sxp - 9, -41, 10, 1, hi);
  R(c, sxp - 12, -39, 4, 4, INK);
  R(c, sxp - 11, -38, 2, 2, bright);
  c.p.glow((sxp - 5) * c.sx, -40 * c.sy, 7 * c.s, light, 0.3 * c.alpha);
  // Bàn tay xương
  R(c, -13, -23 - raise * 3, 4, 3, light);
}

function drawDragon(c: Ctx, pose: MonsterPoseTransform, profile: MonsterVisualProfile): void {
  const [dark, shadow, mid, light, hi, bright] = c.pal;
  const skill = profile.skillPalette.map(hexToUint32);
  const flap = pose.wingFlap;
  // Cánh vỗ động phía sau lưng
  const shX = 6;
  const shY = -26;
  const tipX = 14 + flap * 3;
  const tipY = -54 - flap * 8;
  const outX = 32;
  const outY = -34 - flap * 6;
  const botX = 22;
  const botY = -20 - flap * 2;
  for (let i = 0; i <= 14; i += 1) {
    const tt = i / 14;
    const ex = tipX + (outX - tipX) * tt;
    const ey = tipY + (outY - tipY) * tt;
    c.p.line(shX * c.sx, shY * c.sy, ex * c.sx, ey * c.sy, col(c, tt < 0.5 ? shadow : mid), 0.85 * c.alpha);
  }
  for (let i = 0; i <= 8; i += 1) {
    const tt = i / 8;
    const ex = outX + (botX - outX) * tt;
    const ey = outY + (botY - outY) * tt;
    c.p.line(shX * c.sx, shY * c.sy, ex * c.sx, ey * c.sy, col(c, dark), 0.85 * c.alpha);
  }
  c.p.line(shX * c.sx, shY * c.sy, tipX * c.sx, tipY * c.sy, col(c, hi), c.alpha);
  c.p.line(tipX * c.sx, tipY * c.sy, outX * c.sx, outY * c.sy, col(c, light), c.alpha);
  // Đuôi
  R(c, 14, -14, 12, 5, INK);
  R(c, 15, -13, 10, 3, shadow);
  R(c, 26, -10, 8, 3, INK);
  R(c, 27, -9, 6, 1, mid);
  R(c, 33, -9, 3, 3, hi);
  // Chân
  R(c, -10, -9, 6, 9, INK);
  R(c, -9, -8, 4, 8, shadow);
  R(c, 4, -9, 6, 9, INK);
  R(c, 5, -8, 4, 8, shadow);
  R(c, -12, -1, 3, 1, bright);
  // Thân
  R(c, -15, -25, 32, 17, INK);
  R(c, -14, -24, 30, 15, mid);
  R(c, -14, -24, 30, 4, light);
  R(c, -12, -14, 20, 4, hi); // bụng sáng
  for (let i = 0; i < 5; i += 1) R(c, -8 + i * 6, -27, 3, 3, hi); // gai lưng
  // Cổ + đầu hướng trái
  R(c, -22, -34, 10, 14, INK);
  R(c, -21, -33, 8, 12, mid);
  R(c, -33, -38, 18, 8, INK);
  R(c, -32, -37, 16, 6, light);
  R(c, -38, -36, 7, 5, INK);
  R(c, -37, -35, 6, 3, hi);
  // Hàm dưới há khi cast / attack
  const open = Math.round(pose.jawOpen * 6);
  R(c, -36, -31 + open, 17, 3, INK);
  R(c, -35, -30 + open, 15, 1, shadow);
  R(c, -34, -31 + open, 1, 2, bright);
  R(c, -29, -31 + open, 1, 2, bright);
  if (open >= 3) {
    c.p.glow(-34 * c.sx, (-30 + open * 0.5) * c.sy, 8 * c.s, skill[4], 0.6 * Math.max(pose.castGlow, 0.4) * c.alpha);
  }
  // Sừng
  R(c, -28, -45, 3, 8, INK);
  R(c, -27, -44, 1, 6, bright);
  R(c, -20, -45, 3, 8, INK);
  R(c, -19, -44, 1, 6, bright);
  // Mắt
  EYE(c, -27, -35, 4, 3, hexToUint32('#ffe14a'));
  EYE(c, -26, -34, 1, 2, dark);
  c.p.glow(-25 * c.sx, -34 * c.sy, 6 * c.s, hexToUint32('#ffb020'), 0.4 * c.alpha);
}

function drawUndeadKnight(c: Ctx, pose: MonsterPoseTransform): void {
  const [dark, shadow, mid, light, hi, bright] = c.pal;
  // Chân giáp
  R(c, -8, -12, 6, 12, INK);
  R(c, -7, -11, 4, 10, mid);
  R(c, 2, -12, 6, 12, INK);
  R(c, 3, -11, 4, 10, shadow);
  R(c, -9, -2, 8, 2, INK);
  R(c, 2, -2, 8, 2, INK);
  // Thân giáp + xương sườn
  R(c, -11, -28, 22, 17, INK);
  R(c, -10, -27, 20, 15, mid);
  R(c, -10, -27, 20, 3, light);
  for (let i = 0; i < 3; i += 1) R(c, -7, -22 + i * 3, 14, 1, bright);
  R(c, -13, -29, 6, 5, INK);
  R(c, -12, -28, 4, 3, hi);
  R(c, 8, -29, 5, 5, INK);
  // Mũ trụ + mắt tím
  R(c, -7, -39, 14, 12, INK);
  R(c, -6, -38, 12, 10, light);
  R(c, -6, -38, 12, 2, hi);
  R(c, -5, -33, 10, 3, dark);
  const eyeCol = hexToUint32(
    '#c070ff'
  );
  EYE(c, -4, -32, 3, 1, eyeCol);
  EYE(c, 1, -32, 3, 1, eyeCol);
  c.p.glow(-2.5 * c.sx, -31.5 * c.sy, 5 * c.s, eyeCol, 0.5 * c.alpha);
  c.p.glow(2.5 * c.sx, -31.5 * c.sy, 5 * c.s, eyeCol, 0.5 * c.alpha);
  R(c, -1, -44, 2, 5, hexToUint32('#8a1c3a'));
  // Khiên (trái, phía Hiệp Sĩ)
  R(c, -20, -27, 9, 15, INK);
  R(c, -19, -26, 7, 13, shadow);
  R(c, -19, -26, 7, 3, mid);
  R(c, -17, -21, 3, 4, bright);
  // Kiếm: nâng lên khi tấn công
  const raise = pose.armRaise;
  const bx = 13;
  R(c, bx, -26 - raise * 8, 3, 7, INK);
  R(c, bx - 2, -24 - raise * 8, 7, 2, hi);
  R(c, bx, -44 - raise * 8, 3, 18, INK);
  R(c, bx + 1, -43 - raise * 8, 1, 16, bright);
}

function drawPvpMirror(
  frame: FrameBuffer,
  x: number,
  groundY: number,
  state: MonsterAnimState,
  progress: number,
  timeSec: number,
  profile: MonsterVisualProfile,
  pose: MonsterPoseTransform
): void {
  const map: Record<MonsterAnimState, KnightAnimState> = {
    idle: 'idle',
    telegraph: 'windup',
    attack: 'slash',
    cast: 'cast',
    hurt: 'hurt',
    stunned: 'hurt',
    defeat: 'hurt',
  };
  const anim = map[state];
  const phase = anim === 'idle' ? timeSec : state === 'stunned' ? 0.55 : clamp01(progress);
  const p = getFramePainter(frame);
  p.reset();
  p.place(x, groundY);
  p.glow(0, -22 * profile.scale, 24 * profile.scale, hexToUint32('#5b8ed0'), 0.28 * pose.alpha);
  drawKnightOnFrame(frame, {
    x: x + pose.offsetX * 0.0,
    groundY: groundY + pose.offsetY,
    anim,
    phase,
    loadout: GHOST_LOADOUT,
    flip: true,
    scale: profile.scale,
  });
}

function drawWarningOverlay(c: Ctx, pose: MonsterPoseTransform, height: number, t: number): void {
  const g = pose.telegraphGlow;
  if (g <= 0) return;
  const cy = -height * 0.5 * c.sy;
  const red = WARN_RED;
  const gold = WARN_GOLD;
  c.p.glow(0, cy, (height * 0.7) * c.s, red, 0.35 * g);
  c.p.glowRing(0, cy, height * 0.62 * c.s, 3 * c.s, gold, 0.5 * g);
  for (let i = 0; i < 8; i += 1) {
    const a = t * 2 + (i * Math.PI) / 4;
    const r0 = height * 0.55 * c.s;
    const r1 = height * (0.75 + 0.15 * Math.sin(t * 9 + i)) * c.s;
    c.p.line(
      Math.cos(a) * r0,
      cy + Math.sin(a) * r0,
      Math.cos(a) * r1,
      cy + Math.sin(a) * r1,
      i % 2 === 0 ? red : gold,
      0.85 * g
    );
  }
  // Dấu chấm than cảnh báo trên đầu
  const ey = (-height - 9) * c.sy;
  c.p.rect(-1, ey, 3, 6, gold, g);
  c.p.rect(-1, ey + 8, 3, 2, gold, g);
}

function drawStunStars(c: Ctx, pose: MonsterPoseTransform, height: number): void {
  if (!pose.showStars) return;
  const cy = (-height - 5) * c.sy;
  for (let i = 0; i < 3; i += 1) {
    const a = pose.starAngle + (i * Math.PI * 2) / 3;
    const sx = Math.cos(a) * 11 * c.s;
    const sy = cy + Math.sin(a) * 3.5 * c.s;
    c.p.rect(sx - 1, sy - 2, 3, 5, STAR_GOLD, 1);
    c.p.rect(sx - 2, sy - 1, 5, 3, STAR_GOLD, 1);
    c.p.glow(sx, sy, 4 * c.s, STAR_GOLD, 0.45);
  }
}

function drawDissolveParticles(c: Ctx, pose: MonsterPoseTransform, height: number): void {
  if (pose.dissolve <= 0) return;
  const mid = c.pal[2];
  const light = c.pal[4];
  const d = pose.dissolve;
  for (let i = 0; i < 34; i += 1) {
    const px = ((i * 37) % 29) - 14;
    const baseY = -((i * 53) % Math.max(4, Math.round(height * 0.8)));
    const rise = d * (10 + (i % 5) * 5);
    const drift = ((i % 7) - 3) * d * 2.2;
    c.p.dot(
      (px + drift) * c.s,
      (baseY - rise) * c.s,
      i % 2 ? mid : light,
      Math.max(0, 1 - d * 0.9)
    );
  }
}

/**
 * Vẽ trực tiếp quái/Boss lên `FrameBuffer` (giữa lớp `back` và `front` của pixelfx),
 * cùng mặt đất và bóng đổ với Hiệp Sĩ. An toàn trên jsdom (chỉ ghi vào mảng typed).
 */
export function drawMonsterOnFrame(
  frame: FrameBuffer,
  options: DrawMonsterOptions
): MonsterPoseTransform {
  const { x, groundY, state, progress, timeSec, profile } = options;
  const pose = getMonsterPoseTransform(state, progress, timeSec, profile.archetype);
  const height = MONSTER_HEIGHTS[profile.archetype] * profile.scale;
  const p = getFramePainter(frame);

  // Bóng đổ mặt đất (không nghiêng, mờ dần khi tan rã)
  p.reset();
  p.place(x + pose.offsetX * 0.6, groundY);
  const shadowW = (profile.archetype === 'dragon_boss' ? 26 : 14) * profile.scale;
  p.ellipse(0, 1, shadowW, 3 * profile.scale, hexToUint32('#090b12'), 0.65 * pose.alpha);

  if (profile.archetype === 'pvp_mirror') {
    drawPvpMirror(frame, x + pose.offsetX, groundY, state, progress, timeSec, profile, pose);
    const p2 = getFramePainter(frame);
    p2.reset();
    p2.place(x + pose.offsetX, groundY + pose.offsetY);
    const c2 = mkCtx(p2, profile, pose);
    drawWarningOverlay(c2, pose, height, timeSec);
    drawStunStars(c2, pose, height);
    drawDissolveParticles(c2, pose, height);
    return pose;
  }

  p.reset();
  p.place(x + pose.offsetX, groundY + pose.offsetY, false, pose.tiltRad);
  const c = mkCtx(p, profile, pose);

  drawWarningOverlay(c, pose, height, timeSec);
  if (pose.castGlow > 0.2) {
    p.glow(-10 * c.sx, -height * 0.55 * c.sy, 16 * c.s, hexToUint32(profile.skillPalette[4]), 0.4 * pose.castGlow * pose.alpha);
  }

  switch (profile.archetype) {
    case 'slime':
      drawSlime(c, pose, profile, timeSec);
      break;
    case 'dummy_golem':
      drawDummyGolem(c, pose, timeSec);
      break;
    case 'beast':
      drawBeast(c, pose, timeSec);
      break;
    case 'clockwork':
      drawClockwork(c, pose, profile);
      break;
    case 'wraith':
      drawWraith(c, pose, timeSec);
      break;
    case 'undead_knight':
      drawUndeadKnight(c, pose);
      break;
    case 'dragon_boss':
      drawDragon(c, pose, profile);
      break;
    default:
      break;
  }

  drawStunStars(c, pose, height);
  drawDissolveParticles(c, pose, height);
  return pose;
}
