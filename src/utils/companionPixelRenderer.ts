import type { CompanionId, HeroSaveState } from '../types/game';
import { getCompanionLevel } from './companionEvolution';
import {
  drawSoftContactShadow,
  makeSelectiveOutline,
  mixUint32Color,
} from './knightPixelRenderer';
import {
  getFramePainter,
  hexToUint32,
  type FrameBuffer,
  type PainterLike,
} from './pixelfxAdapter';

export type CompanionVisualKind =
  | 'ink_dragon'
  | 'chronos_owl'
  | 'lexicon_fox'
  | 'ink_slime';

export type CompanionAnimState = 'idle' | 'cheer' | 'ultimate';

export type CompanionEvolutionStage = 1 | 2 | 3;

export const COMPANION_VISUAL_IDS: readonly CompanionVisualKind[] = [
  'ink_dragon',
  'chronos_owl',
  'lexicon_fox',
  'ink_slime',
] as const;

export interface CompanionPoseTransform {
  /** Độ dịch ngang cục bộ (dương = lao về phía trước Hiệp Sĩ / về phía Quái) */
  offsetX: number;
  /** Độ dịch dọc cục bộ (âm = bay/nhảy lên cao) */
  offsetY: number;
  scaleX: number;
  scaleY: number;
  /** Nhịp vỗ cánh [-1..1] theo sin(timeSec) */
  wingFlap: number;
  /** Nhịp vẫy đuôi [-1..1] theo sin(timeSec) */
  tailWave: number;
  /** Góc xoay bánh răng mini (rad) */
  gearAngle: number;
  /** Cường độ phát sáng quanh thân [0..1] */
  glowIntensity: number;
  /** Độ cao bật nhảy khỏi mặt đất (dùng thu nhỏ bóng tiếp đất) */
  hopHeight: number;
  /** Có bay lơ lửng trên không hay đứng tiếp đất */
  isFlying: boolean;
}

export interface DrawCompanionOptions {
  /** Tọa độ chân Hiệp Sĩ (x, groundY) trên FrameBuffer — hàm tự neo vị trí Linh Thú tương đối */
  heroX: number;
  groundY: number;
  companionId: string;
  evolutionStage?: CompanionEvolutionStage;
  state: CompanionAnimState;
  /** Tiến trình 0..1 cho trạng thái 'cheer' / 'ultimate' */
  progress: number;
  /** Thời gian liên tục tính bằng giây */
  timeSec: number;
  /** Màu ánh sáng viền nhẹ theo bối cảnh chương */
  rimColor?: string;
  /** Độ mờ tổng thể */
  alpha?: number;
}

const SELECTIVE_INDIGO = hexToUint32('#13182b');
const WHITE = hexToUint32('#ffffff');
const WARM_SILVER = hexToUint32('#f8fafc');
const GOLD_OUTLINE = hexToUint32('#3b1f14');
const GOLD_DARK = hexToUint32('#925214');
const GOLD_MID = hexToUint32('#e09e24');
const GOLD_HI = hexToUint32('#fde68a');
const GOLD_BRIGHT = hexToUint32('#fffbeb');
const RUNE_CYAN = hexToUint32('#67e8f9');
const RUNE_VIOLET = hexToUint32('#d8b4fe');
const RUBY_GEM = hexToUint32('#f43f5e');

function clamp01(v: number): number {
  if (!Number.isFinite(v)) return 0;
  return Math.max(0, Math.min(1, v));
}

/**
 * Chuẩn hóa mọi mã Linh Thú (gacha CompanionId, legacy id, hoặc tên chuẩn Đợt 19)
 * về 1 trong 4 khuôn hình pixel cốt lõi.
 */
export function normalizeCompanionVisualId(
  companionId?: string | null
): CompanionVisualKind | null {
  if (!companionId) return null;
  const raw = companionId.trim().toLowerCase();
  if (raw === 'ink_dragon' || raw === 'ink_drake') return 'ink_dragon';
  if (raw === 'chronos_owl' || raw === 'chrono_owl' || raw === 'rune_owl') {
    return 'chronos_owl';
  }
  if (raw === 'lexicon_fox' || raw === 'lexi_fox' || raw === 'echo_cat') {
    return 'lexicon_fox';
  }
  if (raw === 'ink_slime' || raw === 'azure_slime') return 'ink_slime';
  return null;
}

/** Chuẩn hóa cấp tiến hóa về 1 | 2 | 3. */
export function clampEvolutionStage(level?: number | null): CompanionEvolutionStage {
  if (typeof level !== 'number' || !Number.isFinite(level)) return 1;
  if (level >= 3) return 3;
  if (level >= 2) return 2;
  return 1;
}

/** Suy luận cấp tiến hóa hiển thị từ HeroSaveState & mã linh thú. */
export function resolveCompanionEvolutionStage(
  hero?: HeroSaveState | null,
  companionId?: string | null
): CompanionEvolutionStage {
  if (!hero || !companionId) return 1;
  const raw = companionId.trim().toLowerCase();
  const mapped: CompanionId | null =
    raw === 'ink_dragon' || raw === 'ink_drake'
      ? 'ink_drake'
      : raw === 'chronos_owl' || raw === 'chrono_owl' || raw === 'rune_owl'
        ? 'chrono_owl'
        : raw === 'lexicon_fox' || raw === 'lexi_fox' || raw === 'echo_cat'
          ? 'lexi_fox'
          : raw === 'ink_slime' || raw === 'azure_slime'
            ? 'azure_slime'
            : null;
  if (!mapped) return 1;
  return clampEvolutionStage(getCompanionLevel(hero, mapped));
}

/**
 * Hàm thuần tính biến đổi tư thế cho 4 Linh Thú và 3 trạng thái:
 * - 'idle': bay lơ lửng / nhún dẻo / vẫy đuôi nhẹ nhàng.
 * - 'cheer': bật nhảy ăn mừng khi Hiệp Sĩ nổ CRIT, PARRY hoặc BREAK.
 * - 'ultimate': lao vọt lên trước Hiệp Sĩ, phát sáng đồng bộ với pixelfx Tuyệt Chiêu.
 */
export function getCompanionPoseTransform(
  state: CompanionAnimState,
  progress: number,
  timeSec: number,
  companionId: string
): CompanionPoseTransform {
  const kind = normalizeCompanionVisualId(companionId) ?? 'ink_dragon';
  const p = clamp01(progress);
  const t = Number.isFinite(timeSec) ? timeSec : 0;
  const isFlying = kind === 'ink_dragon' || kind === 'chronos_owl';
  const isSlime = kind === 'ink_slime';

  // Nhịp nền theo từng linh thú
  const idleBob = isFlying
    ? Math.sin(t * (kind === 'ink_dragon' ? 3.4 : 2.6)) * 2.4
    : isSlime
      ? -Math.abs(Math.sin(t * 3.6)) * 1.4
      : Math.sin(t * 3.0) * 0.4;

  const slimePulse = Math.sin(t * 3.6);
  const baseScaleX = isSlime ? 1 - slimePulse * 0.08 : 1;
  const baseScaleY = isSlime ? 1 + slimePulse * 0.09 : 1;

  const base: CompanionPoseTransform = {
    offsetX: isFlying ? Math.cos(t * 1.9) * 1.4 : 0,
    offsetY: idleBob,
    scaleX: baseScaleX,
    scaleY: baseScaleY,
    wingFlap: Math.sin(t * (kind === 'ink_dragon' ? 7.2 : 5.4)),
    tailWave: Math.sin(t * (kind === 'lexicon_fox' ? 4.4 : 5.6)),
    gearAngle: t * 1.8,
    glowIntensity: 0.14 + 0.08 * Math.sin(t * 3.2),
    hopHeight: isSlime ? Math.max(0, -idleBob) : 0,
    isFlying,
  };

  if (state === 'cheer') {
    // 2 nhịp bật nhảy hân hoan trong vòng đời cheer
    const bounce = Math.abs(Math.sin(p * Math.PI * 2));
    const fade = Math.sin(p * Math.PI);
    const hop = (isFlying ? 7.5 : isSlime ? 10.5 : 9.0) * bounce;
    return {
      ...base,
      offsetX: base.offsetX + 4.5 * fade,
      offsetY: -hop + (isFlying ? Math.sin(t * 6) * 1.2 : 0),
      scaleX: isSlime ? 1 - 0.16 * bounce + 0.12 * (1 - bounce) : 1 - 0.06 * bounce,
      scaleY: isSlime ? 1 + 0.18 * bounce - 0.1 * (1 - bounce) : 1 + 0.09 * bounce,
      wingFlap: Math.sin(t * 12.5 + p * 8),
      tailWave: Math.sin(t * 10.5 + p * 6),
      gearAngle: t * 4.2 + p * Math.PI * 2,
      glowIntensity: 0.42 + 0.45 * fade,
      hopHeight: hop,
    };
  }

  if (state === 'ultimate') {
    // Lao vọt lên trước Hiệp Sĩ (từ sau vai ra trước +48px), giữ tư thế phát sáng rồi quay về mượt
    let dashFactor: number;
    if (p < 0.24) {
      const k = p / 0.24;
      dashFactor = 1 - (1 - k) * (1 - k);
    } else if (p < 0.78) {
      dashFactor = 1 + Math.sin(((p - 0.24) / 0.54) * Math.PI) * 0.12;
    } else {
      const k = (p - 0.78) / 0.22;
      dashFactor = Math.max(0, 1 - k * k);
    }
    const surge = Math.sin(p * Math.PI);
    const forwardDist = isFlying ? 50 : 44;
    const lift = isFlying ? 6 * surge : 8.5 * surge;

    return {
      ...base,
      offsetX: forwardDist * dashFactor,
      offsetY: -lift + (isFlying ? Math.sin(t * 9) * 1.4 : 0),
      scaleX: 1 + 0.1 * surge,
      scaleY: 1 + 0.1 * surge,
      wingFlap: Math.sin(t * 16 + p * 12),
      tailWave: Math.sin(t * 13 + p * 9),
      gearAngle: t * 6.5 + p * Math.PI * 4,
      glowIntensity: 0.65 + 0.35 * surge,
      hopHeight: lift,
    };
  }

  return base;
}

interface CompanionCtx {
  p: PainterLike;
  sx: number;
  sy: number;
  alpha: number;
  rim: number;
}

function px(c: CompanionCtx, x: number, y: number, color: number, aMul = 1): void {
  const a = c.alpha * aMul;
  if (a <= 0.02) return;
  const rx = Math.round(x * c.sx);
  const ry = Math.round(y * c.sy);
  if (a >= 0.98) {
    c.p.px(rx, ry, color);
  } else {
    c.p.blend(rx, ry, color, a);
  }
}

function rect(
  c: CompanionCtx,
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
  if (a >= 0.98) {
    c.p.rect(x0, y0, rw, rh, color, 1);
    return;
  }
  for (let yy = y0; yy < y0 + rh; yy += 1) {
    for (let xx = x0; xx < x0 + rw; xx += 1) {
      c.p.blend(xx, yy, color, a);
    }
  }
}

function grid(
  c: CompanionCtx,
  ox: number,
  oy: number,
  rows: readonly string[],
  map: Record<string, number>,
  aMul = 1
): void {
  for (let r = 0; r < rows.length; r += 1) {
    const row = rows[r];
    for (let colIdx = 0; colIdx < row.length; colIdx += 1) {
      const ch = row[colIdx];
      if (ch === '.' || ch === ' ') continue;
      const col = map[ch];
      if (!col) continue;
      px(c, ox + colIdx, oy + r, col, aMul);
    }
  }
}

/* =========================================================================
 * Hiệu ứng Tiến Hóa trực quan:
 * - Lv.2 (Tinh Anh): Hạt sáng / vệt lân tinh xoay quanh thân.
 * - Lv.3 (Thức Tỉnh): Thêm vương miện vàng mini + vòng hào quang cổ ngữ.
 * ========================================================================= */
function drawEvolutionBackHalo(
  p: PainterLike,
  stage: CompanionEvolutionStage,
  centerY: number,
  timeSec: number,
  accentCol: number,
  alpha: number
): void {
  if (stage < 2) return;
  const pulse = 0.72 + 0.28 * Math.sin(timeSec * 3.8);
  if (stage >= 3) {
    p.glow(0, centerY, 15, accentCol, 0.24 * pulse * alpha);
    p.glowRing(0, centerY, 10.5, 2.2, GOLD_HI, 0.28 * pulse * alpha);
    // 4 điểm cổ ngữ xoay tròn quanh vòng hào quang
    for (let i = 0; i < 4; i += 1) {
      const a = timeSec * 2.1 + (i * Math.PI) / 2;
      const rx = Math.round(Math.cos(a) * 11);
      const ry = Math.round(centerY + Math.sin(a) * 8.5);
      p.blend(rx, ry, i % 2 === 0 ? GOLD_HI : accentCol, 0.85 * alpha);
      p.light(rx, ry, GOLD_BRIGHT, 0.55 * alpha);
    }
  } else {
    p.glow(0, centerY, 11, accentCol, 0.16 * pulse * alpha);
  }
}

function drawEvolutionFrontOrnaments(
  c: CompanionCtx,
  stage: CompanionEvolutionStage,
  crownTopY: number,
  centerY: number,
  timeSec: number,
  accentCol: number
): void {
  if (stage < 2) return;

  // Lv.2+: Vệt sáng / hạt tinh anh xoay quanh thân
  const orbCount = stage >= 3 ? 4 : 3;
  for (let i = 0; i < orbCount; i += 1) {
    const a = timeSec * 2.9 + (i * Math.PI * 2) / orbCount;
    const ox = Math.cos(a) * 10.5;
    const oy = centerY + Math.sin(a * 1.4) * 5.2;
    const sparkle = 0.55 + 0.45 * Math.sin(timeSec * 6.2 + i * 1.7);
    c.p.blend(Math.round(ox), Math.round(oy), i % 2 === 0 ? accentCol : GOLD_HI, sparkle * 0.88 * c.alpha);
    c.p.light(Math.round(ox), Math.round(oy), WARM_SILVER, sparkle * 0.5 * c.alpha);
  }

  // Lv.3: Vương miện cổ ngữ mini trên đỉnh đầu
  if (stage >= 3) {
    const crownRows: readonly string[] = [
      '.k.k.k.',
      'kgkgkgk',
      'kGRGRGk',
      '.kkkkk.',
    ];
    const crownMap: Record<string, number> = {
      k: makeSelectiveOutline(GOLD_OUTLINE),
      g: GOLD_MID,
      G: GOLD_HI,
      R: RUBY_GEM,
    };
    grid(c, -3, crownTopY, crownRows, crownMap);
    c.p.light(0, crownTopY + 1, GOLD_BRIGHT, 0.45 * c.alpha);
  }
}

/* =========================================================================
 * 1. TIỂU LONG MỰC (ink_dragon / ink_drake)
 *    Bay phía sau trên vai Hiệp Sĩ, cánh vỗ theo sin(timeSec), đuôi lửa mực tím-đỏ.
 * ========================================================================= */
const DRAGON_BODY_ROWS: readonly string[] = [
  '.....OO..OO....',
  '....OhO..OhO...',
  '...OO23OO23O...',
  '..O12344434RO..',
  '.O1234454EWE4O.',
  '.O12344444444O.',
  '..O123344333O..',
  '...O122bbb2O...',
  '..O122bBBb22O..',
  '..O122bBBb23O..',
  '...O122bb22O...',
  '....O12222O....',
  '.....OO..OO....',
];

function drawInkDragon(
  c: CompanionCtx,
  pose: CompanionPoseTransform,
  t: number
): void {
  const outline = makeSelectiveOutline(hexToUint32('#1a0e2e'));
  const deep = mixUint32Color(hexToUint32('#311859'), SELECTIVE_INDIGO, 0.25);
  const mid = hexToUint32('#5b21b6');
  const light = hexToUint32('#8b5cf6');
  const hi = hexToUint32('#c4b5fd');
  const horn = hexToUint32('#fde68a');
  const bellyDark = hexToUint32('#7e22ce');
  const bellyHi = hexToUint32('#f0abfc');
  const flameDeep = hexToUint32('#be123c');
  const flameMid = hexToUint32('#f43f5e');
  const flameHi = hexToUint32('#fb923c');
  const flameCore = hexToUint32('#fef08a');

  const flapY = Math.round(pose.wingFlap * 3.8);
  const tailSway = pose.tailWave * 2.6;

  // Cánh sau (vỗ ngược pha nhẹ để tạo chiều sâu)
  const backWingRows: readonly string[] = [
    '..OOO...',
    '.O123O..',
    'O12321O.',
    '.O121O..',
    '..OOO...',
  ];
  const wingMap: Record<string, number> = {
    O: outline,
    '1': deep,
    '2': mid,
    '3': light,
    '4': hi,
    R: c.rim,
  };
  grid(c, -2, -16 - Math.round(flapY * 0.75), backWingRows, wingMap, 0.92);

  // Đuôi rồng uốn lượn + ngọn lửa mực tím-đỏ ở chóp đuôi
  const tailNodes: ReadonlyArray<[number, number]> = [
    [-4, -2],
    [-7, -1 + tailSway * 0.3],
    [-10, -2 + tailSway * 0.65],
    [-13, -4 + tailSway],
  ];
  for (let i = 0; i < tailNodes.length; i += 1) {
    const [tx, ty] = tailNodes[i];
    rect(c, tx - 1, ty - 1, 3, 3, outline);
    px(c, tx, ty, i % 2 === 0 ? mid : light);
  }
  const [tipX, tipY] = tailNodes[tailNodes.length - 1];
  const flicker = Math.sin(t * 14) * 1.1;
  // Đốm lửa mực tím -> đỏ -> cam -> vàng
  px(c, tipX - 2, tipY - 1, outline);
  rect(c, tipX - 3, tipY - 3 + flicker * 0.4, 3, 3, flameDeep);
  rect(c, tipX - 2, tipY - 2 + flicker * 0.3, 2, 2, flameMid);
  px(c, tipX - 2, tipY - 3 + flicker * 0.6, flameHi);
  px(c, tipX - 1, tipY - 2, flameCore);
  c.p.glow(tipX - 2, tipY - 2, 6.5, flameMid, (0.42 + pose.glowIntensity * 0.25) * c.alpha);

  // Thân & đầu Tiểu Long Mực (nhìn sang phải về phía Quái)
  const bodyMap: Record<string, number> = {
    O: outline,
    '1': deep,
    '2': mid,
    '3': light,
    '4': hi,
    '5': WARM_SILVER,
    h: horn,
    b: bellyDark,
    B: bellyHi,
    E: hexToUint32('#fbbf24'),
    W: WHITE,
    R: c.rim,
  };
  grid(c, -6, -14, DRAGON_BODY_ROWS, bodyMap);

  // Cánh trước dang rộng vỗ nhịp nhàng theo sin(timeSec)
  const frontWingRows: readonly string[] = [
    '.OOOOO..',
    'O2344RO.',
    'O12343O.',
    '.O1221O.',
    '..O11O..',
    '...OO...',
  ];
  grid(c, -11, -15 + flapY, frontWingRows, wingMap);

  // Ánh mắt & hơi lửa nhẹ ở miệng khi glow cao
  c.p.light(4, -10, hexToUint32('#fde047'), 0.45 * c.alpha);
  if (pose.glowIntensity > 0.45) {
    c.p.glow(8, -9, 6, flameHi, pose.glowIntensity * 0.45 * c.alpha);
  }
}

/* =========================================================================
 * 2. CÚ CHRONOS (chronos_owl / chrono_owl)
 *    Bay lơ lửng, mắt vàng sáng, vòng bánh răng đồng mini xoay sau lưng.
 * ========================================================================= */
const OWL_BODY_ROWS: readonly string[] = [
  '..OO.....OO..',
  '.O34O...O43O.',
  '.O234OOO432O.',
  'O1234444432RO',
  'O12OeeOeeO2RO',
  'O12OeGOeGO2RO',
  'O122OOgOO22RO',
  '.O123bBb321O.',
  '.O12bBBBb21O.',
  '..O12bBb21O..',
  '...O12221O...',
  '....Og.gO....',
];

function drawMiniBronzeGear(
  c: CompanionCtx,
  cx: number,
  cy: number,
  radius: number,
  angle: number
): void {
  const outline = makeSelectiveOutline(hexToUint32('#2e1a0b'));
  const bronzeDark = hexToUint32('#92400e');
  const bronzeMid = hexToUint32('#d97706');
  const bronzeHi = hexToUint32('#fcd34d');
  const teeth = 8;

  for (let i = 0; i < teeth; i += 1) {
    const a = angle + (i * Math.PI * 2) / teeth;
    const tx = cx + Math.cos(a) * (radius + 1.1);
    const ty = cy + Math.sin(a) * (radius + 1.1);
    rect(c, tx - 0.8, ty - 0.8, 2, 2, outline, 0.9);
    px(c, tx, ty, i % 2 === 0 ? bronzeHi : bronzeMid, 0.95);
  }
  c.p.circle(cx, cy, radius, outline, 0.9 * c.alpha);
  c.p.circle(cx, cy, Math.max(1.2, radius - 1.1), bronzeMid, 0.92 * c.alpha);
  c.p.circle(cx, cy, Math.max(1, radius - 2.6), bronzeDark, 0.9 * c.alpha);
  // Nan hoa xoay
  for (let s = 0; s < 4; s += 1) {
    const a = angle + (s * Math.PI) / 2;
    c.p.line(
      cx,
      cy,
      cx + Math.cos(a) * (radius - 1.6),
      cy + Math.sin(a) * (radius - 1.6),
      bronzeHi,
      0.85 * c.alpha
    );
  }
  c.p.circle(cx, cy, 1.3, bronzeHi, c.alpha);
}

function drawChronosOwl(
  c: CompanionCtx,
  pose: CompanionPoseTransform
): void {
  const outline = makeSelectiveOutline(hexToUint32('#151d36'));
  const featherDeep = mixUint32Color(hexToUint32('#1e3a5f'), SELECTIVE_INDIGO, 0.25);
  const featherMid = hexToUint32('#2b6cb0');
  const featherLight = hexToUint32('#63b3ed');
  const featherHi = hexToUint32('#bee3f8');
  const bellyDark = hexToUint32('#94a3b8');
  const bellyHi = hexToUint32('#f1f5f9');
  const eyeAmber = hexToUint32('#f59e0b');
  const eyeGlow = hexToUint32('#fef08a');
  const beakGold = hexToUint32('#eab308');

  // Vòng bánh răng đồng mini xoay sau lưng (2 bánh ăn khớp ngược chiều)
  drawMiniBronzeGear(c, -5, -9, 5.2, pose.gearAngle);
  drawMiniBronzeGear(c, 5, -13, 3.2, -pose.gearAngle * 1.45);
  c.p.glow(-5, -9, 8, hexToUint32('#fbbf24'), (0.2 + pose.glowIntensity * 0.25) * c.alpha);

  // Cánh nhỏ vỗ êm ở 2 bên thân
  const flap = Math.round(pose.wingFlap * 2.6);
  const leftWing: readonly string[] = [
    '.OOO.',
    'O234O',
    'O123O',
    '.O1O.',
  ];
  const wingMap: Record<string, number> = {
    O: outline,
    '1': featherDeep,
    '2': featherMid,
    '3': featherLight,
    '4': featherHi,
  };
  grid(c, -10, -8 + flap, leftWing, wingMap);
  grid(c, 5, -8 - Math.round(flap * 0.6), leftWing, wingMap);

  // Thân & đầu Cú Chronos
  const bodyMap: Record<string, number> = {
    O: outline,
    '1': featherDeep,
    '2': featherMid,
    '3': featherLight,
    '4': featherHi,
    b: bellyDark,
    B: bellyHi,
    e: eyeAmber,
    G: eyeGlow,
    g: beakGold,
    R: c.rim,
  };
  grid(c, -6, -14, OWL_BODY_ROWS, bodyMap);

  // Đôi mắt vàng phát sáng sắc nét
  c.p.light(-2, -9, eyeGlow, 0.65 * c.alpha);
  c.p.light(2, -9, eyeGlow, 0.65 * c.alpha);
  c.p.glow(0, -9, 6.5, eyeAmber, (0.25 + pose.glowIntensity * 0.3) * c.alpha);
}

/* =========================================================================
 * 3. HỒ LY TỪ ĐIỂN (lexicon_fox / lexi_fox)
 *    Đứng trên mặt đất ngay sau chân Hiệp Sĩ (có bóng đổ tiếp đất), 3 đuôi vẫy mềm.
 * ========================================================================= */
const FOX_BODY_ROWS: readonly string[] = [
  '.....OO...OO...',
  '....O3wO.O3wO..',
  '....O23OOO32O..',
  '...O12344432RO.',
  '...O1234E4E34O.',
  '...O1233www34RO',
  '....O122www22O.',
  '..OO1222www2O..',
  '.O1223322ww2O..',
  '.O1223322222O..',
  '..O12222221O...',
  '..O12O..O12O...',
  '..O1wO..O1wO...',
  '...OO....OO....',
];

function drawLexiconFox(
  c: CompanionCtx,
  pose: CompanionPoseTransform,
  t: number
): void {
  const outline = makeSelectiveOutline(hexToUint32('#2e1312'));
  const furDeep = mixUint32Color(hexToUint32('#9a3412'), SELECTIVE_INDIGO, 0.22);
  const furMid = hexToUint32('#ea580c');
  const furLight = hexToUint32('#fb923c');
  const furHi = hexToUint32('#fed7aa');
  const cream = hexToUint32('#fff7ed');
  const eyeCol = hexToUint32('#0ea5e9');
  const tipGlow = hexToUint32('#fef08a');

  // 3 đuôi hồ ly vẫy mềm với pha lệch nhau + đầu đuôi kem phát sáng
  const tails = [
    { baseY: -5, lift: -5.5, phase: 0, len: 4, col: furLight },
    { baseY: -4, lift: -2.0, phase: 1.35, len: 4, col: furMid },
    { baseY: -3, lift: 1.2, phase: 2.7, len: 3, col: furDeep },
  ];
  for (const tail of tails) {
    const wave = Math.sin(t * 4.5 + tail.phase) * 2.2 + pose.tailWave * 1.1;
    let lastX = -4;
    let lastY = tail.baseY;
    for (let seg = 1; seg <= tail.len; seg += 1) {
      const u = seg / tail.len;
      const tx = -4 - seg * 2.3;
      const ty = tail.baseY + tail.lift * u + wave * u;
      rect(c, tx - 1, ty - 1, 3, 3, outline);
      rect(c, tx, ty, 2, 2, seg === tail.len ? cream : tail.col);
      lastX = tx;
      lastY = ty;
    }
    px(c, lastX, lastY, tipGlow);
    if (pose.glowIntensity > 0.35) {
      c.p.light(lastX, lastY, tipGlow, pose.glowIntensity * 0.5 * c.alpha);
    }
  }

  // Thân & đầu Hồ Ly đứng trên mặt đất (chân tại y = 0)
  const foxMap: Record<string, number> = {
    O: outline,
    '1': furDeep,
    '2': furMid,
    '3': furLight,
    '4': furHi,
    w: cream,
    E: eyeCol,
    R: c.rim,
  };
  grid(c, -6, -14, FOX_BODY_ROWS, foxMap);

  // Vòng cổ bùa cổ ngữ xanh ngọc
  rect(c, -1, -7, 4, 1, hexToUint32('#38bdf8'));
  px(c, 1, -7, WHITE);
  c.p.light(1, -7, RUNE_CYAN, (0.35 + pose.glowIntensity * 0.35) * c.alpha);
}

/* =========================================================================
 * 4. SLIME MỰC XANH (ink_slime / azure_slime)
 *    Đứng trên mặt đất sau Hiệp Sĩ, nhún dẻo đường cong giọt nước mượt,
 *    vệt phản quang glossy và 2–3 bong bóng nổi bên trong.
 * ========================================================================= */
function drawInkSlime(
  c: CompanionCtx,
  pose: CompanionPoseTransform,
  t: number
): void {
  const outline = makeSelectiveOutline(hexToUint32('#0c2340'));
  const deep = mixUint32Color(hexToUint32('#0369a1'), SELECTIVE_INDIGO, 0.28);
  const body = hexToUint32('#0284c7');
  const core = hexToUint32('#38bdf8');
  const innerHi = mixUint32Color(hexToUint32('#7dd3fc'), WARM_SILVER, 0.28);
  const bright = hexToUint32('#e0f2fe');

  const rxMax = Math.max(5, Math.round(7.6 * c.sx));
  const hPx = Math.max(7, Math.round(12.2 * c.sy));
  const wobble = Math.sin(t * 4.6) * 0.65;

  for (let py = 0; py <= hPx; py += 1) {
    const v = py / Math.max(1, hPx);
    const curve =
      Math.pow(Math.max(0, 1 - v), 0.54) *
      (0.76 + 0.34 * Math.sin(Math.min(1, v * 1.15) * Math.PI));
    const halfW = rxMax * Math.min(1.06, curve * 1.16);
    if (halfW < 1) continue;

    const shiftX = wobble * v * (1 - v) * 2.0;
    const xStart = Math.round(-halfW + shiftX);
    const xEnd = Math.round(halfW + shiftX);
    const screenY = -py;

    for (let pxCol = xStart; pxCol <= xEnd; pxCol += 1) {
      const nx = (pxCol - shiftX) / Math.max(1, halfW);
      const isBorder =
        pxCol === xStart || pxCol === xEnd || py === 0 || py === hPx;
      if (isBorder) {
        const edgeCol =
          v > 0.6 && nx < 0.15 ? mixUint32Color(outline, c.rim, 0.45) : outline;
        c.p.blend(pxCol, screenY, edgeCol, 0.94 * c.alpha);
      } else {
        const lightTerm = (0.55 - nx * 0.45) * 0.55 + v * 0.45;
        const fill =
          v < 0.18 || nx > 0.62
            ? deep
            : lightTerm > 0.68
              ? innerHi
              : lightTerm > 0.42
                ? core
                : body;
        c.p.blend(pxCol, screenY, fill, 0.86 * c.alpha);
      }
    }
  }

  // Bong bóng lơ lửng bên trong thân bán trong suốt
  const bubbles = [
    { bx: -2.4, baseY: 2.2, speed: 1.5, phase: 0.3 },
    { bx: 2.6, baseY: 3.4, speed: 1.25, phase: 2.1 },
    { bx: 0.4, baseY: 5.0, speed: 1.7, phase: 4.0 },
  ];
  for (const b of bubbles) {
    const cycle = (t * b.speed + b.phase) % 3.2;
    const by = -(b.baseY + cycle * 1.4);
    const bx = b.bx + Math.sin(t * 2.5 + b.phase) * 0.7;
    if (by < -hPx + 2) continue;
    c.p.blend(Math.round(bx), Math.round(by), innerHi, 0.62 * c.alpha);
    c.p.blend(Math.round(bx), Math.round(by - 1), WARM_SILVER, 0.72 * c.alpha);
  }

  // Vệt phản quang trắng bóng góc trên trái (specular crescent)
  rect(c, -4.4, -9.2, 2.5, 1.4, WHITE, 0.92);
  px(c, -5.2, -7.8, bright, 0.85);
  px(c, -2.2, -9.8, WHITE, 0.75);

  // Đôi mắt dễ thương có ánh sáng trắng (nhìn sang phải về phía Quái)
  const blink = t % 3.6 < 0.12;
  if (blink) {
    rect(c, -1.5, -5.2, 2, 1, outline, 0.95);
    rect(c, 2.2, -5.2, 2, 1, outline, 0.95);
  } else {
    rect(c, -1.6, -6.5, 2.2, 2.6, outline, 0.95);
    px(c, -1.2, -6.2, WHITE, 1);
    rect(c, 2.2, -6.5, 2.2, 2.6, outline, 0.95);
    px(c, 2.6, -6.2, WHITE, 1);
  }

  c.p.glow(0, -6, 8, core, (0.2 + pose.glowIntensity * 0.35) * c.alpha);
}

/**
 * Vẽ Linh Thú đã trang bị trực tiếp lên `FrameBuffer` của `BattlePixelStage`
 * theo đúng chuẩn đồ họa Đợt 18 (`Selective Outlining` + `Hue-Shifting`).
 * An toàn tuyệt đối trên jsdom (chỉ ghi trực tiếp vào FrameBuffer thuần).
 */
export function drawCompanionOnFrame(
  frame: FrameBuffer | null | undefined,
  options: DrawCompanionOptions
): void {
  if (!frame || !frame.color || frame.w <= 0 || frame.h <= 0) return;

  const kind = normalizeCompanionVisualId(options.companionId);
  if (!kind) return;

  const alpha = options.alpha ?? 1;
  if (alpha <= 0.02) return;

  const stage = clampEvolutionStage(options.evolutionStage ?? 1);
  const pose = getCompanionPoseTransform(
    options.state,
    options.progress,
    options.timeSec,
    kind
  );

  // Neo vị trí tương đối theo Hiệp Sĩ:
  // - Linh thú bay: phía sau trên vai Hiệp Sĩ
  // - Linh thú mặt đất: đứng ngay sau chân Hiệp Sĩ
  const anchorX =
    kind === 'ink_dragon'
      ? options.heroX - 24
      : kind === 'chronos_owl'
        ? options.heroX - 25
        : kind === 'lexicon_fox'
          ? options.heroX - 25
          : options.heroX - 24;

  const anchorY =
    kind === 'ink_dragon'
      ? options.groundY - 30
      : kind === 'chronos_owl'
        ? options.groundY - 32
        : options.groundY;

  const drawX = Math.round(anchorX + pose.offsetX);
  const drawY = Math.round(anchorY + pose.offsetY);

  const p = getFramePainter(frame);
  p.reset();

  // 1. Bóng đổ tiếp đất cho Linh Thú đứng đất (và bóng nhẹ mờ cho linh thú bay)
  p.place(drawX, options.groundY, false, 0);
  if (!pose.isFlying) {
    drawSoftContactShadow(
      p,
      kind === 'lexicon_fox' ? 8.5 : 7.8,
      2.3,
      pose.hopHeight,
      alpha
    );
  } else {
    drawSoftContactShadow(p, 5.5, 1.6, 18 + Math.max(0, -pose.offsetY), alpha * 0.45);
  }

  // 2. Đặt gốc vẽ tại thân Linh Thú
  p.place(drawX, drawY, false, 0);

  const accentCol =
    kind === 'ink_dragon'
      ? RUNE_VIOLET
      : kind === 'chronos_owl'
        ? GOLD_HI
        : kind === 'lexicon_fox'
          ? hexToUint32('#fb923c')
          : RUNE_CYAN;

  const centerY = kind === 'ink_slime' ? -6 : -8;
  const crownTopY = kind === 'ink_slime' ? -15 : -18;

  // Vòng hào quang tiến hóa Lv.2/Lv.3 và ánh sáng khi Ultimate
  drawEvolutionBackHalo(p, stage, centerY, options.timeSec, accentCol, alpha);
  if (pose.glowIntensity > 0.35) {
    p.glow(0, centerY, 13, accentCol, pose.glowIntensity * 0.38 * alpha);
  }

  const c: CompanionCtx = {
    p,
    sx: pose.scaleX,
    sy: pose.scaleY,
    alpha,
    rim: options.rimColor
      ? mixUint32Color(hexToUint32(options.rimColor), WARM_SILVER, 0.25)
      : WARM_SILVER,
  };

  // 3. Vẽ chi tiết từng Linh Thú
  switch (kind) {
    case 'ink_dragon':
      drawInkDragon(c, pose, options.timeSec);
      break;
    case 'chronos_owl':
      drawChronosOwl(c, pose);
      break;
    case 'lexicon_fox':
      drawLexiconFox(c, pose, options.timeSec);
      break;
    case 'ink_slime':
      drawInkSlime(c, pose, options.timeSec);
      break;
  }

  // 4. Hạt tinh anh Lv.2 + Vương miện cổ ngữ Lv.3
  drawEvolutionFrontOrnaments(c, stage, crownTopY, centerY, options.timeSec, accentCol);
}
