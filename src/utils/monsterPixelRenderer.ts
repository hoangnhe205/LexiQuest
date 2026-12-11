import type { KnightAnimState } from '../types/game';
import {
  drawKnightOnFrame,
  drawSoftContactShadow,
  makeSelectiveOutline,
  mixUint32Color,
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
  const breath = Math.sin(t * 2.6);
  const isSlime = archetype === 'slime';
  const hover = archetype === 'wraith' ? -7 + Math.sin(t * 2.2) * 3.2 : 0;

  const idleScaleX = isSlime ? 1 - breath * 0.065 : 1 - breath * 0.022;
  const idleScaleY = isSlime ? 1 + breath * 0.075 : 1 + breath * 0.032;

  const base: MonsterPoseTransform = {
    offsetX: 0,
    offsetY: hover - Math.abs(breath) * (isSlime ? 0.45 : 0.9),
    scaleX: idleScaleX,
    scaleY: idleScaleY,
    tiltRad: 0,
    hitFlashAlpha: 0,
    telegraphGlow: 0,
    alpha: 1,
    armRaise: 0,
    jawOpen: 0.1 + 0.1 * Math.max(0, breath),
    castGlow: 0,
    gearAngle: t * 1.5,
    wingFlap: Math.sin(t * 4.8),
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
        offsetX: 3.8 * ease,
        offsetY: hover + (isSlime ? 1.6 : 1) * ease,
        scaleX: isSlime ? 1.14 : 0.94,
        scaleY: isSlime ? 0.84 : 1.07,
        tiltRad: 0.13 * ease,
        telegraphGlow: 0.48 + 0.52 * Math.abs(Math.sin(p * Math.PI * 4 + t * 3)),
        armRaise: 0.65 * ease,
        jawOpen: 0.45 * ease + 0.15,
        castGlow: archetype === 'dragon_boss' ? 0.45 + 0.35 * ease : 0,
        gearAngle: t * 3.4,
        wingFlap: Math.sin(t * 8.5),
      };
    }

    case 'attack': {
      const lunge = Math.sin(Math.min(1, p * 1.15) * Math.PI);
      return {
        ...base,
        offsetX: -15 * lunge,
        offsetY: hover - (isSlime ? 3.5 : 1.8) * lunge,
        scaleX: isSlime ? 1.18 : 1.08,
        scaleY: isSlime ? 0.86 : 0.94,
        tiltRad: -0.22 * lunge,
        armRaise: 1,
        jawOpen: 0.75 * lunge,
        gearAngle: t * 4.2,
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
        jawOpen: 0.45 + 0.85 * pulse,
        castGlow: 0.45 + 0.55 * pulse,
        gearAngle: t * 5.2,
        wingFlap: Math.sin(t * 11.5),
      };
    }

    case 'hurt': {
      const recoil = 1 - p;
      const jitter = Math.sin(p * Math.PI * 6) * 1.4 * recoil;
      return {
        ...base,
        offsetX: 7 * recoil + jitter,
        offsetY: hover - 1.2 * Math.sin(p * Math.PI),
        scaleX: isSlime ? 0.86 : 0.92,
        scaleY: isSlime ? 1.14 : 1.06,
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
        scaleX: 1.05,
        scaleY: 0.9,
        tiltRad: 0.28 + Math.sin(t * 6) * 0.1,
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
  /** Ánh sáng viền môi trường nhẹ theo chương */
  rimColor?: string;
}

export const MONSTER_HEIGHTS: Record<MonsterArchetype, number> = {
  slime: 28,
  dummy_golem: 42,
  beast: 32,
  clockwork: 40,
  wraith: 42,
  undead_knight: 44,
  dragon_boss: 54,
  pvp_mirror: 46,
};

const SELECTIVE_INDIGO = hexToUint32('#13182b');
const WHITE = hexToUint32('#ffffff');
const WARM_SILVER = hexToUint32('#f8fafc');
const WARM_GOLD = hexToUint32('#fde68a');
const WARN_RED = hexToUint32('#ff453a');
const WARN_GOLD = hexToUint32('#ffd23a');
const STAR_GOLD = hexToUint32('#ffe14a');

const GHOST_ARMOR: HexPalette6 = [
  '#131630',
  '#242e5c',
  '#3f5a9a',
  '#6c8fd4',
  '#a8c7f7',
  '#eef6ff',
];
const GHOST_WEAPON: HexPalette6 = [
  '#191136',
  '#36236e',
  '#5c3eb0',
  '#8f6ce3',
  '#ccaef8',
  '#f5ecff',
];
const GHOST_LOADOUT: KnightVisualLoadout = {
  capeColor: '#4c3e8f',
  capeShadowColor: '#1b143d',
  capeHighlightColor: '#a294f2',
  armorPalette: GHOST_ARMOR,
  helmPalette: GHOST_ARMOR,
  isCrownHelm: false,
  weaponArchetype: 'sword',
  weaponPalette: GHOST_WEAPON,
  isWordbreaker: false,
  auraId: 'none',
  visorColor: '#a5b4fc',
};

interface Ctx {
  p: PainterLike;
  s: number;
  sx: number;
  sy: number;
  flash: boolean;
  alpha: number;
  pal: number[];
  outline: number;
  rim: number;
}

function mkCtx(
  p: PainterLike,
  profile: MonsterVisualProfile,
  pose: MonsterPoseTransform,
  rimColor?: string
): Ctx {
  const pal = profile.bodyPalette.map(hexToUint32);
  return {
    p,
    s: profile.scale,
    sx: profile.scale * pose.scaleX,
    sy: profile.scale * pose.scaleY,
    flash: pose.hitFlashAlpha > 0.35,
    alpha: pose.alpha,
    pal,
    outline: makeSelectiveOutline(pal[0]),
    rim: rimColor
      ? mixUint32Color(hexToUint32(rimColor), WARM_SILVER, 0.25)
      : mixUint32Color(pal[5], WARM_SILVER, 0.4),
  };
}

function col(c: Ctx, color: number): number {
  return c.flash ? WHITE : color;
}

function PX(c: Ctx, x: number, y: number, color: number, aMul = 1): void {
  const a = c.alpha * aMul;
  if (a <= 0.02) return;
  const rx = Math.round(x * c.sx);
  const ry = Math.round(y * c.sy);
  const w = Math.max(1, Math.round(c.sx));
  const h = Math.max(1, Math.round(c.sy));
  const cc = col(c, color);
  if (a >= 0.98) {
    if (w === 1 && h === 1) c.p.px(rx, ry, cc);
    else c.p.rect(rx, ry, w, h, cc, 1);
  } else {
    for (let dy = 0; dy < h; dy += 1) {
      for (let dx = 0; dx < w; dx += 1) {
        c.p.blend(rx + dx, ry + dy, cc, a);
      }
    }
  }
}

/** Hình chữ nhật theo toạ độ cục bộ (chân ở 0,0; đầu hướng về -x là phía Hiệp Sĩ). */
function R(
  c: Ctx,
  x: number,
  y: number,
  w: number,
  h: number,
  color: number,
  aMul = 1
): void {
  const a = c.alpha * aMul;
  if (a <= 0.02) return;
  const x0 = Math.round(x * c.sx);
  const y0 = Math.round(y * c.sy);
  const rw = Math.max(1, Math.round(w * c.sx));
  const rh = Math.max(1, Math.round(h * c.sy));
  const cc = col(c, color);
  if (a >= 0.98) {
    c.p.rect(x0, y0, rw, rh, cc, 1);
    return;
  }
  for (let yy = y0; yy < y0 + rh; yy += 1) {
    for (let xx = x0; xx < x0 + rw; xx += 1) {
      c.p.blend(xx, yy, cc, a);
    }
  }
}

function EYE(c: Ctx, x: number, y: number, w: number, h: number, color: number): void {
  R(c, x, y, w, h, color, 1);
}

/** Vẽ lưới sprite pixel 16-bit lên bối cảnh quái (tự co giãn theo sx/sy và áp selective outline). */
function GRID(
  c: Ctx,
  ox: number,
  oy: number,
  rows: readonly string[],
  map: Record<string, number>,
  aMul = 1
): void {
  for (let r = 0; r < rows.length; r += 1) {
    const row = rows[r];
    for (let q = 0; q < row.length; q += 1) {
      const ch = row[q];
      if (ch === '.' || ch === ' ') continue;
      const color = map[ch];
      if (!color) continue;
      PX(c, ox + q, oy + r, color, aMul);
    }
  }
}

/* =========================================================================
 * 1. SLIME — Dáng giọt nước bo cong mượt, bán trong suốt, phản quang góc trên trái,
 *    2–3 bong bóng nổi bên trong, mắt có chiều sâu, nhún dẻo squash & stretch.
 * ========================================================================= */
function drawSlime(
  c: Ctx,
  pose: MonsterPoseTransform,
  profile: MonsterVisualProfile,
  t: number
): void {
  const [dark, shadow, mid, light, hi, bright] = c.pal;
  // Pha màu dịu hài hòa nền tối (giảm gắt neon)
  const outline = makeSelectiveOutline(dark);
  const deepTone = mixUint32Color(shadow, SELECTIVE_INDIGO, 0.32);
  const bodyTone = mixUint32Color(mid, deepTone, 0.22);
  const coreTone = mixUint32Color(light, bodyTone, 0.18);
  const innerHi = mixUint32Color(hi, WARM_SILVER, 0.28);

  const rxMax = Math.round(16 * c.sx);
  const hPx = Math.round(25 * c.sy);
  const wobble = Math.sin(t * 4.2) * 0.9 * c.sx;

  // Vẽ giọt nước mượt theo hàm đường cong liên tục (không bậc thang thô)
  for (let py = 0; py <= hPx; py += 1) {
    const v = py / Math.max(1, hPx); // 0 ở đáy, 1 ở đỉnh
    // Đường cong giọt nước: phình êm gần đáy (v ~ 0.24), thuôn tròn mềm về đỉnh
    const profileCurve =
      Math.pow(Math.max(0, 1 - v), 0.56) * (0.76 + 0.34 * Math.sin(Math.min(1, v * 1.15) * Math.PI));
    const halfW = rxMax * Math.min(1.06, profileCurve * 1.18);
    if (halfW < 1) continue;

    const shiftX = wobble * v * (1 - v) * 2.2;
    const xStart = Math.round(-halfW + shiftX);
    const xEnd = Math.round(halfW + shiftX);
    const screenY = -py;

    for (let px = xStart; px <= xEnd; px += 1) {
      const nx = (px - shiftX) / Math.max(1, halfW); // -1..1
      const distEdge = 1 - Math.abs(nx);
      const isBorder =
        px === xStart ||
        px === xEnd ||
        py === 0 ||
        py === hPx ||
        (py === hPx - 1 && distEdge < 0.35);

      if (isBorder) {
        // Viền Selective Outlining (sáng hơn ở cạnh trên-trái đón ánh sáng môi trường)
        const edgeCol = v > 0.62 && nx < 0.15 ? mixUint32Color(outline, c.rim, 0.45) : outline;
        c.p.blend(px, screenY, col(c, edgeCol), 0.94 * c.alpha);
      } else {
        // Đổ bóng bán trong suốt dạng khối cầu: sáng ở trên-trái, đậm dần về đáy & phải
        const lightTerm = (0.55 - nx * 0.45) * 0.55 + v * 0.45;
        let fillCol: number;
        let fillAlpha: number;
        if (v < 0.16 || nx > 0.62) {
          fillCol = deepTone;
          fillAlpha = 0.88;
        } else if (lightTerm > 0.68) {
          fillCol = innerHi;
          fillAlpha = 0.78;
        } else if (lightTerm > 0.44) {
          fillCol = coreTone;
          fillAlpha = 0.82;
        } else {
          fillCol = bodyTone;
          fillAlpha = 0.85;
        }
        c.p.blend(px, screenY, col(c, fillCol), fillAlpha * c.alpha);
      }
    }
  }

  // 3 bong bóng nhỏ nổi lơ lửng bên trong thân bán trong suốt
  const bubbles = [
    { bx: 5.5, baseY: 5, speed: 1.5, phase: 0.2, r: 1.8 },
    { bx: -2.0, baseY: 3.5, speed: 1.2, phase: 2.1, r: 1.4 },
    { bx: 8.5, baseY: 8.5, speed: 1.8, phase: 4.0, r: 1.2 },
  ];
  for (const b of bubbles) {
    const cycle = (t * b.speed + b.phase) % 5;
    const by = -(b.baseY + cycle * 2.1);
    const bx = b.bx + Math.sin(t * 2.4 + b.phase) * 1.1;
    if (by < -hPx * 0.78 / Math.max(0.5, c.sy)) continue;
    R(c, bx - 0.8, by - 0.8, b.r + 0.6, b.r + 0.6, innerHi, 0.48);
    PX(c, bx - 0.5, by - 0.8, WARM_SILVER, 0.72);
  }

  // Vệt bóng phản quang trắng mượt góc trên trái (glossy specular crescent)
  R(c, -8.5, -18.5, 4.2, 2.2, WHITE, 0.88);
  R(c, -10.2, -16.2, 2.4, 3.0, bright, 0.78);
  PX(c, -5.0, -19.8, WHITE, 0.72);
  PX(c, -10.8, -12.6, bright, 0.55);

  // Đôi mắt có chiều sâu (mống mắt tối + viền sáng dưới + điểm bắt sáng trắng)
  const blink = t % 3.4 < 0.13;
  const eyePositions = [-6.8, 1.4];
  for (const ex of eyePositions) {
    if (blink) {
      R(c, ex, -10.5, 3.8, 1.2, outline, 0.95);
    } else {
      R(c, ex - 0.5, -13.2, 4.4, 5.0, outline, 0.95);
      R(c, ex + 0.2, -12.4, 3.0, 3.4, deepTone, 1);
      R(c, ex + 0.6, -10.2, 2.2, 1.2, innerHi, 0.85);
      // Chấm sáng trắng phản quang trên mắt
      PX(c, ex + 0.4, -12.2, WHITE, 1);
      PX(c, ex + 2.2, -10.0, WARM_SILVER, 0.75);
    }
  }

  // Miệng nhỏ dễ thương / há lớn khi gồng đòn
  if (pose.jawOpen > 0.45) {
    R(c, -3.5, -6.5, 5.2, 2.4, outline, 0.95);
    R(c, -2.5, -5.8, 3.2, 1.2, hexToUint32('#be3455'), 0.85);
  } else {
    R(c, -2.8, -5.8, 3.6, 1.1, outline, 0.85);
  }

  // Ánh sáng lân tinh nhẹ tỏa ra từ lõi slime
  c.p.glow(-3 * c.sx, -13 * c.sy, 11 * c.s, light, 0.16 * c.alpha);

  // Vương miện Vua Slime 3 đỉnh vàng kim nếu là Boss
  if (profile.isBoss) {
    const crownMap: Record<string, number> = {
      k: makeSelectiveOutline(hexToUint32('#3b1b12')),
      a: hexToUint32('#854814'),
      b: hexToUint32('#d4901e'),
      c: WARM_GOLD,
      d: hexToUint32('#fffbeb'),
      r: hexToUint32('#f43f5e'),
      s: hexToUint32('#38bdf8'),
    };
    const slimeCrown: readonly string[] = [
      '......kk......',
      '.kk..kcdk..kk.',
      'kcdk.kcrk.kcdk',
      'kbbckkcbkkcbbk',
      'kabsbcrbcbsbak',
      '.kaabbbbbbaak.',
      '..kkkkkkkkkk..',
    ];
    GRID(c, -7, -30, slimeCrown, crownMap);
    c.p.glow(0, -28 * c.sy, 9 * c.s, WARM_GOLD, 0.35 * c.alpha);
  }
}

/* =========================================================================
 * 2. DUMMY GOLEM — Gỗ/đá ghép khối lớn có vết nứt phát sáng cổ ngữ,
 *    vai to nặng nề, cánh tay có khớp tách biệt.
 * ========================================================================= */
const GOLEM_TORSO_ROWS: readonly string[] = [
  '....OOOOOOOOOOOOOO....',
  '..OO3445554443322ROO..',
  '.O23443332234432211RO.',
  'O1233222112233211122RO',
  'O122211GggG122211221RO',
  'O12321G5GG5G12211111O.',
  'O122111GgG1112211111O.',
  '.O122111G1111211111O..',
  '.O11211G1G11111111O...',
  '..O11111111111111O....',
  '..OO112222222211OO....',
  '...O122332222112O.....',
  '....OOOOOOOOOOOO......',
];

const GOLEM_HEAD_ROWS: readonly string[] = [
  '....OOOOOOOO....',
  '..OO3445433ROO..',
  '.O23443G33221RO.',
  'O123322G222111O.',
  'O122OO111OO111O.',
  'O12O5GO1O5GO11O.',
  'O122OO111OO111O.',
  '.O11222222111O..',
  '.O111OOOOOO11O..',
  '..OO1111111OO...',
  '....OOOOOOO.....',
];

function drawDummyGolem(
  c: Ctx,
  pose: MonsterPoseTransform,
  profile: MonsterVisualProfile,
  t: number
): void {
  const [, shadow, mid, light, hi, bright] = c.pal;
  const skill = profile.skillPalette.map(hexToUint32);
  const runeGlow = 0.65 + 0.35 * Math.sin(t * 4.5);
  const runeMid = skill[3];
  const runeBright = skill[5];

  const map: Record<string, number> = {
    O: c.outline,
    '1': mixUint32Color(shadow, SELECTIVE_INDIGO, 0.25),
    '2': mid,
    '3': light,
    '4': hi,
    '5': bright,
    R: c.rim,
    g: runeMid,
    G: runeBright,
  };

  // Chân trụ đá chắc chắn
  R(c, -10, -11, 8, 11, c.outline);
  R(c, -9, -10, 6, 9, map['2']);
  R(c, -9, -10, 4, 3, map['3']);
  R(c, -11, -3, 9, 3, c.outline);
  R(c, -10, -2, 7, 1, map['3']);

  R(c, 3, -11, 8, 11, c.outline);
  R(c, 4, -10, 6, 9, map['1']);
  R(c, 4, -10, 4, 3, map['2']);
  R(c, 2, -3, 9, 3, c.outline);
  R(c, 3, -2, 7, 1, map['2']);

  // Tay sau khớp tách rời
  R(c, 11, -29, 7, 7, c.outline);
  R(c, 12, -28, 5, 5, map['2']);
  R(c, 13, -22, 3, 2, runeMid, 0.85);
  R(c, 12, -20, 6, 9, c.outline);
  R(c, 13, -19, 4, 7, map['1']);

  // Thân khối đá/gỗ có vết nứt cổ ngữ phát sáng
  GRID(c, -11, -30, GOLEM_TORSO_ROWS, map);
  c.p.glow(-1 * c.sx, -24 * c.sy, 9 * c.s, runeMid, 0.38 * runeGlow * c.alpha);

  // Vai to nặng nề (boulder pauldrons)
  R(c, -17, -33, 9, 8, c.outline);
  R(c, -16, -32, 7, 6, map['3']);
  R(c, -16, -32, 5, 2, map['4']);
  PX(c, -16, -32, c.rim);

  R(c, 9, -32, 8, 7, c.outline);
  R(c, 10, -31, 6, 5, map['2']);
  R(c, 10, -31, 4, 2, map['3']);

  // Đầu totem đá + cổ ngữ trán + mắt sáng + cọng rơm/rêu
  GRID(c, -8, -42, GOLEM_HEAD_ROWS, map);
  c.p.glow(-4 * c.sx, -36.5 * c.sy, 5 * c.s, runeBright, 0.42 * runeGlow * c.alpha);
  c.p.glow(1 * c.sx, -36.5 * c.sy, 5 * c.s, runeBright, 0.42 * runeGlow * c.alpha);
  // Cọng rơm / mầm cổ trên đỉnh đầu
  R(c, -3, -45, 1, 3, hi);
  R(c, 1, -44, 1, 2, bright);

  // Cánh tay trước có khớp năng lượng tách biệt (nâng cao khi tấn công)
  const raise = pose.armRaise;
  const upperY = -26 - raise * 5;
  const foreY = -19 - raise * 9;
  // Khớp năng lượng phát sáng nối vai và bắp tay
  R(c, -18, upperY - 1, 3, 2, runeBright, 0.9);
  c.p.light(-17 * c.sx, upperY * c.sy, runeBright, 0.55 * c.alpha);
  // Bắp tay đá
  R(c, -22, upperY, 7, 6, c.outline);
  R(c, -21, upperY + 1, 5, 4, map['3']);
  R(c, -21, upperY + 1, 4, 1, map['4']);
  // Khớp cổ ngữ tách biệt giữa bắp tay và nắm đấm
  R(c, -21, foreY - 2, 3, 2, runeMid, 0.9);
  c.p.glow(-19.5 * c.sx, (foreY - 1) * c.sy, 5 * c.s, runeMid, 0.35 * c.alpha);
  // Nắm đấm đá khổng lồ
  R(c, -25, foreY, 9, 9, c.outline);
  R(c, -24, foreY + 1, 7, 7, map['3']);
  R(c, -24, foreY + 1, 5, 3, map['4']);
  R(c, -23, foreY + 4, 4, 1, runeBright);
  PX(c, -24, foreY + 1, c.rim);
}

/* =========================================================================
 * 3. BEAST — Thú săn mồi cúi thấp có bờm, đuôi uốn, mắt sáng sắc nét & móng vuốt.
 * ========================================================================= */
function drawBeast(c: Ctx, pose: MonsterPoseTransform, t: number): void {
  const [dark, shadow, mid, light, hi, bright] = c.pal;
  const sh1 = mixUint32Color(shadow, SELECTIVE_INDIGO, 0.25);
  const run = Math.sin(t * 7.5) * 1.8;
  const wag = Math.sin(t * 5.2) * 2.6;
  const eyeGold = hexToUint32('#fbbf24');

  // Đuôi thú uốn mềm có chỏm lông
  const tailPts: Array<[number, number, number]> = [
    [14, -18, 3],
    [18, -20 + wag * 0.35, 3],
    [22, -22 + wag * 0.7, 3],
    [25, -21 + wag, 2],
    [27, -19 + wag * 1.1, 2],
  ];
  for (let i = 0; i < tailPts.length; i += 1) {
    const [tx, ty, w] = tailPts[i];
    R(c, tx - 1, ty - 1, w + 2, w + 2, c.outline);
    R(c, tx, ty, w, w, i > 2 ? hi : mid);
    if (i === tailPts.length - 1) PX(c, tx + 1, ty, bright);
  }

  // Chân sau (phía sau, tối hơn)
  R(c, 5 - run * 0.4, -12, 5, 11, c.outline);
  R(c, 6 - run * 0.4, -11, 3, 9, sh1);
  R(c, 11 + run * 0.4, -13, 6, 12, c.outline);
  R(c, 12 + run * 0.4, -12, 4, 10, mid);
  R(c, 13 + run * 0.4, -11, 2, 4, light);
  // Móng vuốt sau
  R(c, 9 + run * 0.4, -2, 3, 2, c.outline);
  PX(c, 9 + run * 0.4, -1, bright);

  // Thân săn mồi cúi thấp cơ bắp
  R(c, -9, -22, 26, 12, c.outline);
  R(c, -8, -21, 24, 10, mid);
  R(c, -7, -21, 22, 4, light);
  R(c, -6, -21, 16, 2, hi);
  // Vằn lông & bóng bụng
  R(c, -5, -13, 19, 2, sh1);
  R(c, 0, -19, 2, 5, sh1);
  R(c, 6, -19, 2, 5, sh1);
  R(c, 11, -18, 2, 4, sh1);
  // Rim light sống lưng
  R(c, -6, -22, 14, 1, c.rim, 0.85);

  // Chân trước mạnh mẽ + móng vuốt sắc rõ ràng
  R(c, -13 + run * 0.5, -12, 6, 11, c.outline);
  R(c, -12 + run * 0.5, -11, 4, 9, light);
  R(c, -12 + run * 0.5, -11, 2, 5, hi);
  R(c, -6 - run * 0.5, -11, 5, 10, c.outline);
  R(c, -5 - run * 0.5, -10, 3, 8, sh1);
  // 3 móng vuốt cong sáng bóng trên bàn chân trước
  const pawX = -15 + run * 0.5;
  R(c, pawX - 1, -3, 6, 3, c.outline);
  PX(c, pawX - 1, -1, WARM_SILVER);
  PX(c, pawX + 1, -1, bright);
  PX(c, pawX + 3, -1, WARM_SILVER);

  // Bờm xù nhiều lớp quanh cổ & vai (layered mane tufts)
  const maneMap: Record<string, number> = {
    O: c.outline,
    '1': sh1,
    '2': mid,
    '3': light,
    '4': hi,
    R: c.rim,
  };
  const maneRows: readonly string[] = [
    '...OOO..OO..',
    '..O34ROO3RO.',
    '.O23443343O.',
    'O1234323421O',
    'O1233223321O',
    '.O12221221O.',
    '..O121121O..',
    '...OO..OO...',
  ];
  GRID(c, -13, -27, maneRows, maneMap);

  // Đầu thú săn mồi + tai nhọn + mõm há hàm có nanh
  R(c, -23, -26, 14, 11, c.outline);
  R(c, -22, -25, 12, 9, light);
  R(c, -21, -25, 9, 3, hi);
  // Tai nhọn vểnh ra sau
  R(c, -19, -32, 4, 7, c.outline);
  R(c, -18, -31, 2, 5, mid);
  PX(c, -18, -30, hi);
  R(c, -13, -31, 4, 6, c.outline);
  R(c, -12, -30, 2, 4, sh1);
  // Mõm trên
  R(c, -30, -22, 9, 5, c.outline);
  R(c, -29, -21, 8, 3, hi);
  R(c, -31, -22, 3, 2, dark); // mũi đen
  // Hàm dưới + răng nanh sắc
  const open = Math.round(pose.jawOpen * 3.5);
  R(c, -28, -17 + open, 8, 3, c.outline);
  R(c, -27, -16 + open, 6, 1, mid);
  PX(c, -27, -18 + open, WARM_SILVER);
  PX(c, -24, -18 + open, WARM_SILVER);
  PX(c, -28, -17, WARM_SILVER);

  // Đôi mắt thú săn mồi sắc nét rực vàng + con ngươi xẻ dọc
  EYE(c, -21, -23, 4, 2, eyeGold);
  EYE(c, -20, -23, 1, 2, dark);
  PX(c, -21, -23, WHITE);
  c.p.glow(-19.5 * c.sx, -22 * c.sy, 5.5 * c.s, eyeGold, 0.42 * c.alpha);
}

/* =========================================================================
 * 4. CLOCKWORK — Thân đồng thau có đinh tán, lõi năng lượng xanh giữa ngực,
 *    cụm 2 bánh răng ăn khớp xoay ngược chiều sau lưng.
 * ========================================================================= */
function drawGearWheel(
  c: Ctx,
  cx: number,
  cy: number,
  r: number,
  teeth: number,
  angle: number,
  rimCol: number,
  innerCol: number,
  hiCol: number
): void {
  // Răng bánh răng xoay thật
  for (let k = 0; k < teeth; k += 1) {
    const a = angle + (k * Math.PI * 2) / teeth;
    const tx = cx + Math.cos(a) * (r + 1.4);
    const ty = cy + Math.sin(a) * (r + 1.4);
    R(c, tx - 1.4, ty - 1.4, 2.8, 2.8, c.outline);
    R(c, tx - 0.9, ty - 0.9, 1.8, 1.8, k % 2 === 0 ? hiCol : rimCol);
  }
  c.p.circle(cx * c.sx, cy * c.sy, r * c.s, col(c, c.outline), c.alpha);
  c.p.circle(cx * c.sx, cy * c.sy, Math.max(1, (r - 1.2) * c.s), col(c, rimCol), c.alpha);
  c.p.circle(cx * c.sx, cy * c.sy, Math.max(1, (r - 3.2) * c.s), col(c, innerCol), c.alpha);
  // Nan hoa bánh răng
  for (let s = 0; s < 4; s += 1) {
    const a = angle + (s * Math.PI) / 2;
    c.p.line(
      cx * c.sx,
      cy * c.sy,
      (cx + Math.cos(a) * (r - 2.2)) * c.sx,
      (cy + Math.sin(a) * (r - 2.2)) * c.sy,
      col(c, hiCol),
      c.alpha
    );
  }
  c.p.circle(cx * c.sx, cy * c.sy, 2.3 * c.s, col(c, c.outline), c.alpha);
  c.p.circle(cx * c.sx, cy * c.sy, 1.2 * c.s, col(c, hiCol), c.alpha);
}

function drawClockwork(
  c: Ctx,
  pose: MonsterPoseTransform,
  profile: MonsterVisualProfile,
  t: number
): void {
  const [dark, shadow, mid, light, hi, bright] = c.pal;
  const skill = profile.skillPalette.map(hexToUint32);
  const coreCyan = hexToUint32('#38bdf8');
  const coreBright = hexToUint32('#e0f7ff');
  const sh1 = mixUint32Color(shadow, SELECTIVE_INDIGO, 0.2);

  // Cụm 2 bánh răng ăn khớp xoay NGƯỢC CHIỀU phía sau lưng
  drawGearWheel(c, 11, -24, 9.2, 8, pose.gearAngle, mid, sh1, hi);
  drawGearWheel(
    c,
    1.5,
    -35.5,
    6.2,
    6,
    -pose.gearAngle * 1.35 + 0.35,
    light,
    dark,
    bright
  );

  // Chân pít-tông đồng thau
  R(c, -8, -11, 6, 11, c.outline);
  R(c, -7, -10, 4, 9, mid);
  R(c, -7, -10, 2, 8, light);
  R(c, -10, -3, 8, 3, c.outline);
  R(c, -9, -2, 6, 1, hi);

  R(c, 2, -11, 6, 11, c.outline);
  R(c, 3, -10, 4, 9, sh1);
  R(c, 3, -10, 2, 7, mid);
  R(c, 1, -3, 8, 3, c.outline);
  R(c, 2, -2, 6, 1, light);

  // Thân đồng thau vát cạnh + 6 đinh tán kim loại
  R(c, -11, -28, 22, 18, c.outline);
  R(c, -10, -27, 20, 16, mid);
  R(c, -10, -27, 20, 4, light);
  R(c, -9, -27, 15, 2, hi);
  R(c, -10, -14, 20, 3, sh1);
  R(c, -9, -28, 14, 1, c.rim, 0.8);

  // Đinh tán đồng thau ở 4 góc & 2 bên hông
  const rivets: Array<[number, number]> = [
    [-8, -25],
    [7, -25],
    [-8, -19],
    [7, -19],
    [-8, -13],
    [7, -13],
  ];
  for (const [rx, ry] of rivets) {
    PX(c, rx, ry, bright);
    PX(c, rx + 1, ry + 1, dark);
  }

  // Lõi năng lượng xanh phát sáng giữa ngực + vòng bezel đồng
  const pulse = 0.72 + 0.28 * Math.sin(t * 5.4);
  c.p.circle(-0.5 * c.sx, -19 * c.sy, 5.8 * c.s, col(c, c.outline), c.alpha);
  c.p.circle(-0.5 * c.sx, -19 * c.sy, 4.7 * c.s, col(c, hi), c.alpha);
  c.p.circle(-0.5 * c.sx, -19 * c.sy, 3.6 * c.s, col(c, skill[2]), c.alpha);
  c.p.circle(-0.5 * c.sx, -19 * c.sy, 2.5 * c.s, col(c, coreCyan), c.alpha);
  c.p.circle(-1.1 * c.sx, -19.7 * c.sy, 1.3 * c.s, col(c, coreBright), c.alpha);
  c.p.glow(-0.5 * c.sx, -19 * c.sy, 11 * c.s, coreCyan, 0.48 * pulse * c.alpha);

  // Cánh tay cơ khí có khớp nối đồng & càng năng lượng
  const raise = pose.armRaise;
  R(c, -15, -26 - raise * 3, 5, 5, c.outline);
  R(c, -14, -25 - raise * 3, 3, 3, hi);
  R(c, -21, -24 - raise * 6, 7, 4, c.outline);
  R(c, -20, -23 - raise * 6, 5, 2, light);
  R(c, -24, -26 - raise * 7, 5, 7, c.outline);
  R(c, -23, -25 - raise * 7, 3, 5, hi);
  PX(c, -23, -24 - raise * 7, coreBright);
  c.p.light(-23 * c.sx, (-23 - raise * 7) * c.sy, coreCyan, 0.55 * c.alpha);

  // Đầu vòm đồng thau + thấu kính xanh + ăng-ten dây cót
  R(c, -8, -38, 16, 11, c.outline);
  R(c, -7, -39, 14, 11, c.outline);
  R(c, -7, -37, 14, 9, light);
  R(c, -6, -38, 12, 3, hi);
  PX(c, -5, -38, bright);
  // Thấu kính quang học xanh phát sáng
  c.p.circle(-2 * c.sx, -33 * c.sy, 3.6 * c.s, col(c, c.outline), c.alpha);
  c.p.circle(-2 * c.sx, -33 * c.sy, 2.6 * c.s, col(c, coreCyan), c.alpha);
  c.p.circle(-2.7 * c.sx, -33.7 * c.sy, 1.1 * c.s, col(c, coreBright), c.alpha);
  c.p.glow(-2 * c.sx, -33 * c.sy, 8 * c.s, coreCyan, 0.45 * c.alpha);
  // Ăng-ten lò xo đỉnh đầu
  R(c, 0, -42, 2, 3, c.outline);
  PX(c, 0, -43, coreBright);
  c.p.light(0, -43 * c.sy, coreCyan, 0.5 * c.alpha);
}

/* =========================================================================
 * 5. WRAITH — Áo choàng ma rách tơi bay lơ lửng, mũ trùm tối sâu lộ mắt sáng,
 *    lưỡi hái có vệt sáng tím.
 * ========================================================================= */
function drawWraith(
  c: Ctx,
  pose: MonsterPoseTransform,
  profile: MonsterVisualProfile,
  t: number
): void {
  const [dark, shadow, mid, light, hi, bright] = c.pal;
  const skill = profile.skillPalette.map(hexToUint32);
  const sh1 = mixUint32Color(shadow, SELECTIVE_INDIGO, 0.3);
  const violetGlow = skill[4];

  // Tà áo choàng rách tơi bay lơ lửng (5 dải rách xẻ mềm mại bán trong suốt)
  for (let row = 0; row < 22; row += 1) {
    const u = row / 21; // 0 gần đáy, 1 gần ngực
    const y = -2 - row;
    const sway = Math.sin(t * 3.1 - u * 2.5) * (2.8 * (1 - u) + 0.6);
    const span = Math.round(9 + u * 8);
    const startX = Math.round(-span * 0.45 + sway + (1 - u) * 3.5);
    const fade = u < 0.35 ? 0.35 + (u / 0.35) * 0.6 : 0.96;

    for (let dx = 0; dx < span; dx += 1) {
      // Khoét các khe rách tơi ở phần gấu áo dưới (u < 0.48)
      const tearWave = Math.sin(dx * 1.45 + Math.floor(t * 2) * 0.1);
      if (u < 0.45 && tearWave < -0.15 + (0.45 - u) * 1.2) continue;

      const isBorder = dx === 0 || dx === span - 1;
      const color = isBorder
        ? c.outline
        : dx <= 2
          ? light
          : dx < span * 0.55
            ? mid
            : sh1;
      PX(c, startX + dx, y, color, fade);
    }
  }

  // Đốm linh hồn nhỏ trôi sau tà áo
  for (let i = 0; i < 6; i += 1) {
    const wx = 10 + i * 2.6 + Math.sin(t * 3.6 + i * 1.3) * 1.4;
    const wy = -6 - i * 2.4 + Math.cos(t * 2.8 + i) * 1.5;
    R(c, wx, wy, 2, 1.5, i % 2 === 0 ? violetGlow : hi, 0.55);
  }

  // Vai & thân áo choàng trên
  R(c, -10, -26, 20, 9, c.outline);
  R(c, -9, -25, 18, 7, sh1);
  R(c, -8, -25, 13, 3, mid);
  R(c, -8, -25, 8, 1, c.rim, 0.75);

  // Mũ trùm nhọn sâu tối lộ đôi mắt phát sáng
  const hoodMap: Record<string, number> = {
    O: c.outline,
    '1': sh1,
    '2': mid,
    '3': light,
    '4': hi,
    R: c.rim,
    V: mixUint32Color(dark, SELECTIVE_INDIGO, 0.6),
    E: bright,
    G: WHITE,
  };
  const hoodRows: readonly string[] = [
    '......OOOO......',
    '....OO3432OO....',
    '...O3432221RO...',
    '..O232221112RO..',
    '.O232OVVVVO21RO.',
    '.O22OVVVVVVO11O.',
    'O12OVVGEVGEVO1O.',
    'O12OVVVVVVVVO1O.',
    'O112OVVVVVVO11O.',
    '.O112OOOOOO11O..',
    '..OO1122221OO...',
  ];
  GRID(c, -8, -39, hoodRows, hoodMap);
  c.p.glow(-2.5 * c.sx, -33 * c.sy, 6 * c.s, bright, 0.5 * c.alpha);
  c.p.glow(1.5 * c.sx, -33 * c.sy, 6 * c.s, bright, 0.5 * c.alpha);

  // Lưỡi hái ma với vệt sáng tím sắc lẹm
  const raise = pose.armRaise;
  const sxp = -14 - raise * 3.5;
  const syOff = -raise * 4;
  // Cán lưỡi hái dài
  R(c, sxp, -39 + syOff, 3, 39, c.outline);
  R(c, sxp + 1, -38 + syOff, 1, 37, mid);
  // Bàn tay xương nắm cán
  R(c, sxp - 1, -24 + syOff, 5, 4, c.outline);
  R(c, sxp, -23 + syOff, 3, 2, hi);
  // Lưỡi hái cong lưỡi liềm có vệt sáng tím
  R(c, sxp - 12, -43 + syOff, 14, 5, c.outline);
  R(c, sxp - 11, -42 + syOff, 12, 3, light);
  R(c, sxp - 10, -41 + syOff, 10, 1, bright);
  R(c, sxp - 15, -40 + syOff, 5, 5, c.outline);
  R(c, sxp - 14, -39 + syOff, 3, 3, hi);
  R(c, sxp - 16, -36 + syOff, 4, 4, c.outline);
  R(c, sxp - 15, -35 + syOff, 2, 2, WHITE);
  // Vệt sáng tím uốn dọc sống lưỡi hái
  c.p.glowLine(
    (sxp - 15) * c.sx,
    (-35 + syOff) * c.sy,
    (sxp - 2) * c.sx,
    (-42 + syOff) * c.sy,
    5 * c.s,
    violetGlow,
    0.58 * c.alpha
  );
  c.p.glow((sxp - 11) * c.sx, (-40 + syOff) * c.sy, 9 * c.s, skill[3], 0.36 * c.alpha);
}

/* =========================================================================
 * 6. UNDEAD KNIGHT — Giáp đen-tím chi tiết, khiên tháp hoa văn & kiếm lớn
 *    đối xứng tầm vóc Hiệp Sĩ (~44px).
 * ========================================================================= */
const UNDEAD_HELM_ROWS: readonly string[] = [
  '..OO......OO....',
  '.O43O.OO.O34O...',
  '..O23O45O32O....',
  '..O12344321RO...',
  '.O1123433221RO..',
  '.O11223322211O..',
  '.OVVVVVVVVO11O..',
  '.OVGEVVGEVO11O..',
  '.OVVVVVVVVO11O..',
  '.O1234332211O...',
  '..O12232211O....',
  '...OO1111OO.....',
];

const UNDEAD_TORSO_ROWS: readonly string[] = [
  '..OOOO......OOOO..',
  '.O345ROOOOOO234O..',
  'O2345RO1234O1234O.',
  'O1234O124532O123O.',
  '.O12O12G34G21O12O.',
  '..OO.O123321O.OO..',
  '.....O1G22G1O.....',
  '.....O123321O.....',
  '....O11222211O....',
  '....O12gGGg21O....',
  '...O123O123O12O...',
  '...O112O112O11O...',
];

const TOWER_SHIELD_ROWS: readonly string[] = [
  '.OOOOOOOO.',
  'O45544332O',
  'O43222221O',
  'O422GG221O',
  'O42G55G21O',
  'O422GG221O',
  'O322G2221O',
  'O322G2221O',
  'O32222221O',
  'O32222221O',
  'O23222221O',
  'O22322211O',
  '.O222221O.',
  '..O2221O..',
  '...OOOO...',
];

function drawUndeadKnight(
  c: Ctx,
  pose: MonsterPoseTransform,
  profile: MonsterVisualProfile,
  t: number
): void {
  const [dark, shadow, mid, light, hi, bright] = c.pal;
  const skill = profile.skillPalette.map(hexToUint32);
  // Giáp đen-tím (pha sắc tím sâu vào toàn bộ ramp giáp)
  const purpleTint = hexToUint32('#3b1e5c');
  const eyeViolet = hexToUint32('#d946ef');
  const map: Record<string, number> = {
    O: makeSelectiveOutline(mixUint32Color(dark, purpleTint, 0.35)),
    '1': mixUint32Color(shadow, purpleTint, 0.42),
    '2': mixUint32Color(mid, purpleTint, 0.32),
    '3': mixUint32Color(light, skill[3], 0.22),
    '4': mixUint32Color(hi, WARM_SILVER, 0.25),
    '5': mixUint32Color(bright, WARM_SILVER, 0.5),
    R: c.rim,
    V: hexToUint32('#0b0717'),
    E: eyeViolet,
    G: skill[4],
    g: skill[2],
  };

  // Áo choàng rách tím sẫm bay phía sau bên phải
  const flut = Math.sin(t * 3.4) * 1.4;
  for (let r = 0; r < 18; r += 1) {
    const u = r / 17;
    const cx = Math.round(7 + u * 6 + Math.sin(u * 2.4 + flut) * (1 + u * 1.5));
    const w = Math.round(5 + u * 4);
    R(c, cx, -26 + r, w, 1, r % 4 === 0 ? skill[2] : map['1'], 0.92);
  }

  // Chân giáp 3/4 đứng vững hướng trái
  R(c, -8, -13, 6, 13, map['O']);
  R(c, -7, -12, 4, 11, map['3']);
  R(c, -7, -12, 2, 6, map['4']);
  R(c, -10, -3, 8, 3, map['O']);
  R(c, -9, -2, 6, 1, map['4']);

  R(c, 2, -13, 6, 13, map['O']);
  R(c, 3, -12, 4, 11, map['2']);
  R(c, 1, -3, 8, 3, map['O']);
  R(c, 2, -2, 6, 1, map['3']);

  // Thân giáp đen-tím có cổ ngữ & cầu vai gai
  GRID(c, -9, -28, UNDEAD_TORSO_ROWS, map);

  // Chỏm lông đỏ tím tơi trên đỉnh mũ
  R(c, 0, -45, 5, 3, map['O']);
  R(c, 1, -44, 4, 2, hexToUint32('#9f1239'));
  R(c, 4, -43 + Math.round(flut * 0.4), 5, 2, hexToUint32('#be185d'));

  // Mũ trụ có sừng + đôi mắt tím rực
  GRID(c, -8, -41, UNDEAD_HELM_ROWS, map);
  c.p.glow(-5 * c.sx, -33.5 * c.sy, 5 * c.s, eyeViolet, 0.5 * c.alpha);
  c.p.glow(-1 * c.sx, -33.5 * c.sy, 5 * c.s, eyeViolet, 0.5 * c.alpha);

  // Khiên tháp lớn có hoa văn chữ thập tím phía trước (trái)
  GRID(c, -21, -27, TOWER_SHIELD_ROWS, map);
  c.p.light(-16 * c.sx, -23 * c.sy, skill[4], 0.4 * c.alpha);

  // Trọng kiếm hắc ám bên phải (giơ cao khi tấn công)
  const raise = pose.armRaise;
  const bx = 12;
  const by = -23 - raise * 9;
  // Chuôi & thanh chắn gai
  R(c, bx, by, 4, 8, map['O']);
  R(c, bx + 1, by + 1, 2, 6, map['2']);
  R(c, bx - 4, by - 2, 12, 3, map['O']);
  R(c, bx - 3, by - 1, 10, 1, map['4']);
  // Lưỡi kiếm bản rộng phát ánh tím
  R(c, bx - 1, by - 25, 6, 23, map['O']);
  R(c, bx, by - 24, 4, 22, map['2']);
  R(c, bx, by - 24, 2, 21, map['4']);
  R(c, bx + 1, by - 23, 1, 19, skill[4]);
  R(c, bx, by - 27, 4, 2, map['O']);
  PX(c, bx + 1, by - 26, map['5']);
  PX(c, bx + 1, by - 28, WHITE);
  c.p.glowLine(
    (bx + 1) * c.sx,
    (by - 4) * c.sy,
    (bx + 1) * c.sx,
    (by - 26) * c.sy,
    3.5 * c.s,
    skill[3],
    0.35 * c.alpha
  );
}

/* =========================================================================
 * 7. DRAGON BOSS (~52x56 px) — Cánh màng lớn vỗ nhiều khung mượt, vảy lưng,
 *    sừng cong, cổ uốn chữ S và lõi lửa/băng sáng rực trong hàm khi telegraph/cast.
 * ========================================================================= */
function drawDragonWing(
  c: Ctx,
  shX: number,
  shY: number,
  flap: number,
  isBack: boolean,
  memDark: number,
  memMid: number,
  boneCol: number,
  boneHi: number
): void {
  const dir = isBack ? 0.78 : 1.0;
  const lift = flap * (isBack ? 7.5 : 10.5);
  const elbowX = shX + 10 * dir;
  const elbowY = shY - 14 * dir - lift * 0.65;
  const tipX = shX + 24 * dir + flap * 3;
  const tipY = shY - 26 * dir - lift;
  const midFingerX = shX + 31 * dir;
  const midFingerY = shY - 11 * dir - lift * 0.6;
  const lowFingerX = shX + 24 * dir;
  const lowFingerY = shY + 2 * dir - lift * 0.25;
  const rootBackX = shX + 12 * dir;
  const rootBackY = shY + 5 * dir;

  // Màng cánh 2 khoang đa giác mượt
  c.p.poly(
    [
      [shX * c.sx, shY * c.sy],
      [elbowX * c.sx, elbowY * c.sy],
      [tipX * c.sx, tipY * c.sy],
      [midFingerX * c.sx, midFingerY * c.sy],
      [rootBackX * c.sx, rootBackY * c.sy],
    ],
    col(c, memMid),
    (isBack ? 0.78 : 0.92) * c.alpha
  );
  c.p.poly(
    [
      [shX * c.sx, shY * c.sy],
      [midFingerX * c.sx, midFingerY * c.sy],
      [lowFingerX * c.sx, lowFingerY * c.sy],
      [rootBackX * c.sx, rootBackY * c.sy],
    ],
    col(c, memDark),
    (isBack ? 0.72 : 0.88) * c.alpha
  );

  // Xương sống cánh & nan cánh rõ nét
  const drawBone = (x0: number, y0: number, x1: number, y1: number, colBone: number) => {
    c.p.line(x0 * c.sx, (y0 - 0.8) * c.sy, x1 * c.sx, (y1 - 0.8) * c.sy, col(c, c.outline), c.alpha);
    c.p.line(x0 * c.sx, y0 * c.sy, x1 * c.sx, y1 * c.sy, col(c, colBone), c.alpha);
  };
  drawBone(shX, shY, elbowX, elbowY, boneHi);
  drawBone(elbowX, elbowY, tipX, tipY, boneHi);
  drawBone(elbowX, elbowY, midFingerX, midFingerY, boneCol);
  drawBone(elbowX, elbowY, lowFingerX, lowFingerY, boneCol);
  // Vuốt cánh đỉnh
  PX(c, elbowX, elbowY - 2, boneHi);
}

function drawDragon(
  c: Ctx,
  pose: MonsterPoseTransform,
  profile: MonsterVisualProfile,
  t: number
): void {
  const [dark, shadow, mid, light, hi, bright] = c.pal;
  const skill = profile.skillPalette.map(hexToUint32);
  const sh1 = mixUint32Color(shadow, SELECTIVE_INDIGO, 0.25);
  const bellyLight = mixUint32Color(hi, WARM_GOLD, 0.45);
  const bellyShadow = mixUint32Color(mid, shadow, 0.35);
  const flap = pose.wingFlap;

  // Cánh sau (tối hơn nhẹ tạo chiều sâu 3D)
  drawDragonWing(c, 2, -30, flap * 0.85 - 0.15, true, dark, sh1, shadow, mid);

  // Đuôi rồng uốn lượn + gai đuôi + chóp mũi giáo
  const tailSway = Math.sin(t * 3.2) * 1.8;
  const tailSegs: Array<[number, number, number]> = [
    [13, -15, 6],
    [19, -13 + tailSway * 0.3, 5],
    [25, -10 + tailSway * 0.7, 4],
    [30, -8 + tailSway, 3],
    [34, -10 + tailSway * 1.1, 3],
  ];
  for (let i = 0; i < tailSegs.length; i += 1) {
    const [tx, ty, h] = tailSegs[i];
    R(c, tx - 1, ty - 1, 7, h + 2, c.outline);
    R(c, tx, ty, 6, h, i < 2 ? mid : sh1);
    R(c, tx, ty, 5, Math.max(1, Math.floor(h / 2)), light);
    if (i < 4) PX(c, tx + 2, ty - 2, hi); // gai sống đuôi
  }
  // Chóp đuôi hình mũi giáo
  R(c, 36, -12 + tailSway * 1.1, 4, 5, c.outline);
  R(c, 37, -11 + tailSway * 1.1, 2, 3, hi);

  // Cánh chính lớn phía trước (vỗ nhiều khung mượt)
  drawDragonWing(c, 6, -28, flap, false, sh1, mid, light, hi);

  // Chân trụ mạnh mẽ có móng vuốt rồng
  R(c, -11, -11, 8, 11, c.outline);
  R(c, -10, -10, 6, 9, mid);
  R(c, -10, -10, 3, 7, light);
  R(c, -14, -3, 10, 3, c.outline);
  PX(c, -14, -1, WARM_SILVER);
  PX(c, -11, -1, bright);
  PX(c, -8, -1, WARM_SILVER);

  R(c, 5, -11, 8, 11, c.outline);
  R(c, 6, -10, 6, 9, sh1);
  R(c, 6, -10, 3, 6, mid);
  R(c, 2, -3, 10, 3, c.outline);
  PX(c, 2, -1, bright);
  PX(c, 5, -1, bright);

  // Thân rồng cường tráng có vảy bụng xếp lớp & gai lưng
  R(c, -15, -28, 31, 18, c.outline);
  R(c, -14, -27, 29, 16, mid);
  R(c, -13, -27, 26, 5, light);
  R(c, -12, -27, 18, 2, c.rim, 0.7);
  // Vảy bụng (belly scutes) sáng ấm xếp từng đốt
  for (let b = 0; b < 5; b += 1) {
    R(c, -12 + b * 4.5, -15, 4, 4, bellyLight);
    R(c, -12 + b * 4.5, -12, 4, 1, bellyShadow);
  }
  // Hàng vảy/gai sống lưng chạy dọc thân
  for (let i = 0; i < 6; i += 1) {
    const gx = -11 + i * 5;
    R(c, gx, -31, 3, 4, c.outline);
    R(c, gx + 1, -30, 1, 3, i % 2 === 0 ? bright : hi);
  }

  // Cổ rồng uốn chữ S (S-curve neck)
  const neckSegs: Array<[number, number, number, number]> = [
    [-19, -31, 10, 8],
    [-22, -36, 9, 8],
    [-24, -41, 9, 7],
  ];
  for (let i = 0; i < neckSegs.length; i += 1) {
    const [nx, ny, nw, nh] = neckSegs[i];
    R(c, nx - 1, ny - 1, nw + 2, nh + 2, c.outline);
    R(c, nx, ny, nw, nh, mid);
    R(c, nx, ny, nw - 3, 3, light);
    // Đốt vảy cổ phía trước
    R(c, nx, ny + nh - 2, 4, 2, bellyLight);
    // Gai sau gáy
    R(c, nx + nw, ny + 1, 2, 2, hi);
  }

  // Cặp sừng cong vút ra sau (curved horns)
  const horn1: Array<[number, number]> = [
    [-20, -47],
    [-18, -50],
    [-15, -52],
    [-12, -53],
  ];
  const horn2: Array<[number, number]> = [
    [-25, -47],
    [-24, -50],
    [-21, -52],
    [-18, -54],
  ];
  for (const pts of [horn1, horn2]) {
    for (let i = 0; i < pts.length; i += 1) {
      const [hx, hy] = pts[i];
      R(c, hx - 1, hy - 1, 4, 4, c.outline);
      R(c, hx, hy, 2, 2, i >= 2 ? bright : hi);
    }
  }

  // Đầu rồng có gờ mày, mũi hếch & hàm dưới há rộng
  R(c, -35, -46, 17, 9, c.outline);
  R(c, -34, -45, 15, 7, light);
  R(c, -33, -45, 13, 3, hi);
  R(c, -32, -46, 10, 1, c.rim, 0.8);
  // Mõm trước
  R(c, -41, -43, 8, 6, c.outline);
  R(c, -40, -42, 7, 4, hi);
  PX(c, -39, -41, dark); // lỗ mũi

  // Hàm dưới mở rộng khi telegraph / cast / attack
  const open = Math.round(pose.jawOpen * 6.5);
  R(c, -39, -37 + open, 17, 4, c.outline);
  R(c, -38, -36 + open, 15, 2, sh1);
  // Răng nanh trên & dưới
  PX(c, -38, -37, WARM_SILVER);
  PX(c, -34, -37, WARM_SILVER);
  PX(c, -36, -38 + open, WARM_SILVER);
  PX(c, -31, -38 + open, WARM_SILVER);

  // Lõi lửa / băng sáng rực trong hàm khi telegraph hoặc cast!
  const mawPower = Math.max(
    pose.castGlow,
    pose.telegraphGlow * 0.9,
    open >= 3 ? 0.55 : 0
  );
  if (mawPower > 0.15) {
    const mx = -34;
    const my = -37 + open * 0.45;
    const coreR = 2.6 + mawPower * 2.2 + Math.sin(t * 14) * 0.6;
    c.p.circle(mx * c.sx, my * c.sy, coreR * c.s, col(c, skill[3]), 0.95 * c.alpha);
    c.p.circle(mx * c.sx, my * c.sy, (coreR * 0.58) * c.s, col(c, skill[5]), c.alpha);
    c.p.glow(mx * c.sx, my * c.sy, (11 + mawPower * 6) * c.s, skill[4], 0.72 * mawPower * c.alpha);
    // 3 tia tàn lửa/băng nhỏ bắn ra từ hàm
    for (let sp = 0; sp < 3; sp += 1) {
      const spX = mx - 4 - ((t * 18 + sp * 4) % 9);
      const spY = my + Math.sin(t * 10 + sp * 2.1) * 2.8;
      c.p.light(spX * c.sx, spY * c.sy, skill[5], 0.7 * mawPower * c.alpha);
    }
  }

  // Đôi mắt rồng rực cháy
  const eyeAmber = hexToUint32('#ffe14a');
  EYE(c, -30, -43, 4, 3, eyeAmber);
  EYE(c, -29, -42, 1, 2, dark);
  PX(c, -30, -43, WHITE);
  c.p.glow(-28 * c.sx, -42 * c.sy, 6.5 * c.s, hexToUint32('#ff9f1c'), 0.48 * c.alpha);
}

/* =========================================================================
 * 8. PVP MIRROR — Dùng chính bộ vẽ Hiệp Sĩ mới lật ngang (`flip: true`)
 *    phủ hiệu ứng bóng ma tím/xanh mờ ảo.
 * ========================================================================= */
function drawPvpMirror(
  frame: FrameBuffer,
  x: number,
  groundY: number,
  state: MonsterAnimState,
  progress: number,
  timeSec: number,
  profile: MonsterVisualProfile,
  pose: MonsterPoseTransform,
  rimColor?: string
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
  const phase =
    anim === 'idle' ? timeSec : state === 'stunned' ? 0.55 : clamp01(progress);

  const p = getFramePainter(frame);
  p.reset();
  p.place(x, groundY);
  const pulse = 0.75 + 0.25 * Math.sin(timeSec * 3.6);
  // Hào quang bóng ma tím/xanh phía sau
  p.glow(
    0,
    -24 * profile.scale,
    26 * profile.scale,
    hexToUint32('#6366f1'),
    0.26 * pulse * pose.alpha
  );
  p.glow(
    -2 * profile.scale,
    -20 * profile.scale,
    18 * profile.scale,
    hexToUint32('#38bdf8'),
    0.18 * pulse * pose.alpha
  );

  // Dư ảnh bóng ma mờ lệch nhẹ phía sau
  drawKnightOnFrame(frame, {
    x: x + 3 * profile.scale,
    groundY: groundY + pose.offsetY - 1,
    anim,
    phase: anim === 'idle' ? Math.max(0, phase - 0.14) : phase,
    loadout: GHOST_LOADOUT,
    flip: true,
    scale: profile.scale,
    rimColor: '#a78bfa',
    alpha: 0.28 * pose.alpha,
    skipShadow: true,
  });

  // Thân chính Hiệp Sĩ Bóng Gương lật ngang
  drawKnightOnFrame(frame, {
    x,
    groundY: groundY + pose.offsetY,
    anim,
    phase,
    loadout: GHOST_LOADOUT,
    flip: true,
    scale: profile.scale,
    rimColor: rimColor ?? '#93c5fd',
    alpha: 0.86 * pose.alpha,
    skipShadow: true,
  });

  // Các hạt linh hồn tím/xanh bay lên quanh bóng gương
  p.reset();
  p.place(x, groundY);
  for (let i = 0; i < 6; i += 1) {
    const angle = timeSec * 1.8 + i * 1.05;
    const px = Math.cos(angle) * 14 * profile.scale;
    const py = (-6 - ((timeSec * 14 + i * 7) % 36)) * profile.scale;
    const spCol = i % 2 === 0 ? hexToUint32('#c4b5fd') : hexToUint32('#7dd3fc');
    p.blend(px, py, spCol, 0.55 * pose.alpha);
    p.light(px, py, spCol, 0.45 * pose.alpha);
  }
}

function drawWarningOverlay(
  c: Ctx,
  pose: MonsterPoseTransform,
  height: number,
  t: number
): void {
  const g = pose.telegraphGlow;
  if (g <= 0) return;
  const cy = -height * 0.5 * c.sy;
  const red = WARN_RED;
  const gold = WARN_GOLD;
  c.p.glow(0, cy, height * 0.65 * c.s, red, 0.3 * g);
  c.p.glowRing(0, cy, height * 0.58 * c.s, 2.8 * c.s, gold, 0.45 * g);
  for (let i = 0; i < 8; i += 1) {
    const a = t * 2 + (i * Math.PI) / 4;
    const r0 = height * 0.52 * c.s;
    const r1 = height * (0.72 + 0.14 * Math.sin(t * 9 + i)) * c.s;
    c.p.line(
      Math.cos(a) * r0,
      cy + Math.sin(a) * r0,
      Math.cos(a) * r1,
      cy + Math.sin(a) * r1,
      i % 2 === 0 ? red : gold,
      0.8 * g
    );
  }
  // Dấu chấm than cảnh báo trên đầu
  const ey = (-height - 9) * c.sy;
  c.p.rect(-1, ey, 3, 6, gold, g);
  c.p.rect(-1, ey + 8, 3, 2, gold, g);
}

function drawStunStars(
  c: Ctx,
  pose: MonsterPoseTransform,
  height: number
): void {
  if (!pose.showStars) return;
  const cy = (-height - 5) * c.sy;
  for (let i = 0; i < 3; i += 1) {
    const a = pose.starAngle + (i * Math.PI * 2) / 3;
    const sx = Math.cos(a) * 12 * c.s;
    const sy = cy + Math.sin(a) * 3.5 * c.s;
    c.p.rect(sx - 1, sy - 2, 3, 5, STAR_GOLD, 1);
    c.p.rect(sx - 2, sy - 1, 5, 3, STAR_GOLD, 1);
    c.p.glow(sx, sy, 4 * c.s, STAR_GOLD, 0.45);
  }
}

function drawDissolveParticles(
  c: Ctx,
  pose: MonsterPoseTransform,
  height: number
): void {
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
 * Vẽ trực tiếp 8 khuôn Quái/Boss chuẩn 16-bit/32-bit (Selective Outlining + Hue-Shifting +
 * bóng tiếp đất 2 lớp mềm + rim light) lên `FrameBuffer`, an toàn trên jsdom.
 */
export function drawMonsterOnFrame(
  frame: FrameBuffer,
  options: DrawMonsterOptions
): MonsterPoseTransform {
  const { x, groundY, state, progress, timeSec, profile, rimColor } = options;
  const pose = getMonsterPoseTransform(state, progress, timeSec, profile.archetype);
  const height = MONSTER_HEIGHTS[profile.archetype] * profile.scale;
  const p = getFramePainter(frame);

  // Bóng tiếp đất 2 lớp mềm (co giãn theo nhịp thở / độ bay của từng quái)
  p.reset();
  p.place(x + pose.offsetX * 0.65, groundY);
  const shadowRx =
    (profile.archetype === 'dragon_boss'
      ? 24
      : profile.archetype === 'beast'
        ? 18
        : profile.archetype === 'slime'
          ? 16
          : 14) *
    profile.scale *
    pose.scaleX;
  const shadowRy = (profile.archetype === 'dragon_boss' ? 4.2 : 3.2) * profile.scale;
  drawSoftContactShadow(
    p,
    shadowRx,
    shadowRy,
    Math.max(0, -pose.offsetY),
    pose.alpha
  );

  if (profile.archetype === 'pvp_mirror') {
    drawPvpMirror(
      frame,
      x + pose.offsetX,
      groundY,
      state,
      progress,
      timeSec,
      profile,
      pose,
      rimColor
    );
    const p2 = getFramePainter(frame);
    p2.reset();
    p2.place(x + pose.offsetX, groundY + pose.offsetY);
    const c2 = mkCtx(p2, profile, pose, rimColor);
    drawWarningOverlay(c2, pose, height, timeSec);
    drawStunStars(c2, pose, height);
    drawDissolveParticles(c2, pose, height);
    return pose;
  }

  p.reset();
  p.place(x + pose.offsetX, groundY + pose.offsetY, false, pose.tiltRad);
  const c = mkCtx(p, profile, pose, rimColor);

  drawWarningOverlay(c, pose, height, timeSec);
  if (pose.castGlow > 0.2) {
    p.glow(
      -10 * c.sx,
      -height * 0.55 * c.sy,
      16 * c.s,
      hexToUint32(profile.skillPalette[4]),
      0.38 * pose.castGlow * pose.alpha
    );
  }

  switch (profile.archetype) {
    case 'slime':
      drawSlime(c, pose, profile, timeSec);
      break;
    case 'dummy_golem':
      drawDummyGolem(c, pose, profile, timeSec);
      break;
    case 'beast':
      drawBeast(c, pose, timeSec);
      break;
    case 'clockwork':
      drawClockwork(c, pose, profile, timeSec);
      break;
    case 'wraith':
      drawWraith(c, pose, profile, timeSec);
      break;
    case 'undead_knight':
      drawUndeadKnight(c, pose, profile, timeSec);
      break;
    case 'dragon_boss':
      drawDragon(c, pose, profile, timeSec);
      break;
    default:
      break;
  }

  drawStunStars(c, pose, height);
  drawDissolveParticles(c, pose, height);
  return pose;
}
