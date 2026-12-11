import {
  getFramePainter,
  hexToUint32,
  type FrameBuffer,
} from './pixelfxAdapter';

export type FloatingTextKind =
  | 'damage'
  | 'hero_damage'
  | 'crit'
  | 'parry'
  | 'dodge'
  | 'break'
  | 'heal'
  | 'shield';

export interface FloatingCombatTextStyle {
  kind: FloatingTextKind;
  color: string;
  secondaryColor?: string;
  outlineColor: string;
  baseScale: number;
  popScale: number;
  ttl: number;
  gravity: number;
  initialVy: number;
}

export interface FloatingCombatTextItem {
  id: number;
  text: string;
  kind: FloatingTextKind;
  x: number;
  y: number;
  vx: number;
  vy: number;
  gravity: number;
  age: number;
  ttl: number;
  alpha: number;
  scale: number;
  baseScale: number;
  popScale: number;
  color: string;
  secondaryColor?: string;
  outlineColor: string;
}

export interface SpawnFloatingTextParams {
  text: string;
  kind: FloatingTextKind;
  x: number;
  y: number;
  id?: number;
  vx?: number;
  vy?: number;
  ttl?: number;
}

/** Sự kiện chữ nổi truyền từ BattleArena vào BattlePixelStage. */
export interface FloatingTextStageEvent {
  seq: number;
  target: 'hero' | 'enemy';
  text: string;
  kind: FloatingTextKind;
}

const OUTLINE_DARK = '#0b0f1c';

const STYLE_MAP: Record<FloatingTextKind, FloatingCombatTextStyle> = {
  damage: {
    kind: 'damage',
    color: '#fefce8',
    secondaryColor: '#fde68a',
    outlineColor: OUTLINE_DARK,
    baseScale: 1,
    popScale: 1.15,
    ttl: 0.92,
    gravity: 145,
    initialVy: -54,
  },
  hero_damage: {
    kind: 'hero_damage',
    color: '#ff4d6d',
    secondaryColor: '#f43f5e',
    outlineColor: OUTLINE_DARK,
    baseScale: 1.05,
    popScale: 1.25,
    ttl: 0.98,
    gravity: 148,
    initialVy: -56,
  },
  crit: {
    kind: 'crit',
    color: '#fde047',
    secondaryColor: '#f97316',
    outlineColor: OUTLINE_DARK,
    baseScale: 1.35,
    popScale: 1.85,
    ttl: 1.15,
    gravity: 155,
    initialVy: -72,
  },
  parry: {
    kind: 'parry',
    color: '#2dd4bf',
    secondaryColor: '#99f6e4',
    outlineColor: OUTLINE_DARK,
    baseScale: 1.15,
    popScale: 1.5,
    ttl: 1.0,
    gravity: 120,
    initialVy: -58,
  },
  dodge: {
    kind: 'dodge',
    color: '#34d399',
    secondaryColor: '#a7f3d0',
    outlineColor: OUTLINE_DARK,
    baseScale: 1.1,
    popScale: 1.4,
    ttl: 0.95,
    gravity: 115,
    initialVy: -55,
  },
  break: {
    kind: 'break',
    color: '#facc15',
    secondaryColor: '#c084fc',
    outlineColor: OUTLINE_DARK,
    baseScale: 1.35,
    popScale: 1.8,
    ttl: 1.2,
    gravity: 135,
    initialVy: -68,
  },
  heal: {
    kind: 'heal',
    color: '#4ade80',
    secondaryColor: '#bbf7d0',
    outlineColor: OUTLINE_DARK,
    baseScale: 1.05,
    popScale: 1.3,
    ttl: 1.0,
    gravity: 90,
    initialVy: -46,
  },
  shield: {
    kind: 'shield',
    color: '#38bdf8',
    secondaryColor: '#bae6fd',
    outlineColor: OUTLINE_DARK,
    baseScale: 1.05,
    popScale: 1.3,
    ttl: 1.0,
    gravity: 95,
    initialVy: -48,
  },
};

let autoTextSeq = 1;

export function getFloatingTextStyle(
  kind: FloatingTextKind
): FloatingCombatTextStyle {
  return STYLE_MAP[kind] ?? STYLE_MAP.damage;
}

/**
 * Tạo một phần tử chữ nổi chiến đấu với vận tốc ban đầu bật lên và trọng lực parabol.
 */
export function spawnFloatingText(
  params: SpawnFloatingTextParams
): FloatingCombatTextItem {
  const style = getFloatingTextStyle(params.kind);
  const id = params.id ?? autoTextSeq++;
  // Lệch ngang nhỏ tất định theo id để nhiều số liên tiếp không đè lên nhau
  const spreadTable = [-14, 14, -7, 8, -19, 18];
  const defaultVx = spreadTable[Math.abs(id) % spreadTable.length];

  return {
    id,
    text: params.text.trim().toUpperCase(),
    kind: params.kind,
    x: params.x,
    y: params.y,
    vx: params.vx ?? defaultVx,
    vy: params.vy ?? style.initialVy,
    gravity: style.gravity,
    age: 0,
    ttl: params.ttl ?? style.ttl,
    alpha: 1,
    scale: style.popScale,
    baseScale: style.baseScale,
    popScale: style.popScale,
    color: style.color,
    secondaryColor: style.secondaryColor,
    outlineColor: style.outlineColor,
  };
}

/**
 * Cập nhật vật lý parabol, hiệu ứng nảy scale, độ mờ cuối vòng đời
 * và tự loại bỏ mọi chữ đã hết `ttl`.
 */
export function stepFloatingTexts(
  items: readonly FloatingCombatTextItem[],
  dt: number
): FloatingCombatTextItem[] {
  const safeDt = Number.isFinite(dt) ? Math.max(0, Math.min(0.25, dt)) : 0;
  if (safeDt === 0) return items.filter((item) => item.age < item.ttl);

  const next: FloatingCombatTextItem[] = [];

  for (const item of items) {
    const age = item.age + safeDt;
    if (age >= item.ttl) continue;

    const progress = age / Math.max(0.01, item.ttl);
    // Quỹ đạo parabol chuẩn: y(t+dt) = y + vy*dt + 0.5*g*dt^2
    const nextX = item.x + item.vx * safeDt;
    const nextY = item.y + item.vy * safeDt + 0.5 * item.gravity * safeDt * safeDt;
    const nextVy = item.vy + item.gravity * safeDt;

    // Hiệu ứng nảy scale (elastic pop) trong 22% đầu vòng đời
    let scale = item.baseScale;
    if (progress < 0.22) {
      const k = progress / 0.22;
      const overshoot = Math.sin(k * Math.PI);
      scale = item.baseScale + (item.popScale - item.baseScale) * (1 - k * 0.65) + overshoot * 0.14;
    }

    // Mờ dần mượt trong 35% cuối vòng đời
    const alpha =
      progress > 0.65
        ? Math.max(0, 1 - (progress - 0.65) / 0.35)
        : 1;

    next.push({
      ...item,
      x: nextX,
      y: nextY,
      vy: nextVy,
      age,
      alpha,
      scale,
    });
  }

  return next;
}

/* =========================================================================
 * Font bitmap pixel 4x6 sắc nét nội bộ (0..9, A..Z, +, -, !, %, ., :)
 * Không phụ thuộc fillText/font web, luôn sắc nét tuyệt đối trên 400x176 và
 * chạy an toàn 100% trên jsdom.
 * ========================================================================= */
const GLYPHS: Record<string, readonly string[]> = {
  '0': ['.11.', '1..1', '1.11', '11.1', '1..1', '.11.'],
  '1': ['..1.', '.11.', '..1.', '..1.', '..1.', '.111'],
  '2': ['.11.', '1..1', '...1', '..1.', '.1..', '1111'],
  '3': ['111.', '...1', '.11.', '...1', '...1', '111.'],
  '4': ['1..1', '1..1', '1111', '...1', '...1', '...1'],
  '5': ['1111', '1...', '111.', '...1', '...1', '111.'],
  '6': ['.11.', '1...', '111.', '1..1', '1..1', '.11.'],
  '7': ['1111', '...1', '..1.', '.1..', '.1..', '.1..'],
  '8': ['.11.', '1..1', '.11.', '1..1', '1..1', '.11.'],
  '9': ['.11.', '1..1', '.111', '...1', '..1.', '.1..'],
  A: ['.11.', '1..1', '1..1', '1111', '1..1', '1..1'],
  B: ['111.', '1..1', '111.', '1..1', '1..1', '111.'],
  C: ['.111', '1...', '1...', '1...', '1...', '.111'],
  D: ['111.', '1..1', '1..1', '1..1', '1..1', '111.'],
  E: ['1111', '1...', '111.', '1...', '1...', '1111'],
  F: ['1111', '1...', '111.', '1...', '1...', '1...'],
  G: ['.111', '1...', '1.11', '1..1', '1..1', '.111'],
  H: ['1..1', '1..1', '1111', '1..1', '1..1', '1..1'],
  I: ['111', '.1.', '.1.', '.1.', '.1.', '111'],
  J: ['..11', '...1', '...1', '...1', '1..1', '.11.'],
  K: ['1..1', '1.1.', '11..', '1.1.', '1..1', '1..1'],
  L: ['1...', '1...', '1...', '1...', '1...', '1111'],
  M: ['1...1', '11.11', '1.1.1', '1...1', '1...1', '1...1'],
  N: ['1..1', '11.1', '1.11', '1..1', '1..1', '1..1'],
  O: ['.11.', '1..1', '1..1', '1..1', '1..1', '.11.'],
  P: ['111.', '1..1', '1..1', '111.', '1...', '1...'],
  Q: ['.11.', '1..1', '1..1', '1.11', '1..1', '.111'],
  R: ['111.', '1..1', '1..1', '111.', '1.1.', '1..1'],
  S: ['.111', '1...', '.11.', '...1', '...1', '111.'],
  T: ['11111', '..1..', '..1..', '..1..', '..1..', '..1..'],
  U: ['1..1', '1..1', '1..1', '1..1', '1..1', '.11.'],
  V: ['1..1', '1..1', '1..1', '1..1', '.11.', '.11.'],
  W: ['1...1', '1...1', '1...1', '1.1.1', '11.11', '1...1'],
  X: ['1..1', '1..1', '.11.', '.11.', '1..1', '1..1'],
  Y: ['1...1', '1...1', '.1.1.', '..1..', '..1..', '..1..'],
  Z: ['1111', '...1', '..1.', '.1..', '1...', '1111'],
  '+': ['....', '..1.', '.111', '..1.', '....', '....'],
  '-': ['....', '....', '1111', '....', '....', '....'],
  '!': ['1', '1', '1', '1', '.', '1'],
  '%': ['1..1', '...1', '..1.', '.1..', '1...', '1..1'],
  '.': ['.', '.', '.', '.', '.', '1'],
  ':': ['.', '1', '.', '.', '1', '.'],
  ' ': ['..', '..', '..', '..', '..', '..'],
};

function stripDiacriticsToAscii(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/Đ/g, 'D')
    .replace(/đ/g, 'D')
    .toUpperCase();
}

function measureBitmapText(text: string, cellSize: number): { w: number; h: number } {
  const clean = stripDiacriticsToAscii(text);
  let totalCols = 0;
  for (let i = 0; i < clean.length; i += 1) {
    const glyph = GLYPHS[clean[i]] ?? GLYPHS[' '];
    totalCols += (glyph[0]?.length ?? 2) + (i < clean.length - 1 ? 1 : 0);
  }
  return {
    w: totalCols * cellSize,
    h: 6 * cellSize,
  };
}

/**
 * Vẽ toàn bộ chữ nổi chiến đấu lên lớp trên cùng của `FrameBuffer` bằng font pixel
 * sắc nét có viền tối 1px. An toàn 100% trên jsdom.
 */
export function drawFloatingCombatTexts(
  frame: FrameBuffer | null | undefined,
  items: readonly FloatingCombatTextItem[]
): void {
  if (!frame || !frame.color || frame.w <= 0 || frame.h <= 0 || items.length === 0) {
    return;
  }

  const p = getFramePainter(frame);
  p.reset();
  p.place(0, 0);

  for (const item of items) {
    if (item.alpha <= 0.02 || !item.text) continue;

    const clean = stripDiacriticsToAscii(item.text);
    const cellSize = item.scale >= 1.32 ? 2 : 1;
    const { w: textW, h: textH } = measureBitmapText(clean, cellSize);

    // Giữ chữ nổi nằm gọn trong màn hình 400x176
    const startX = Math.max(
      4,
      Math.min(frame.w - textW - 4, Math.round(item.x - textW / 2))
    );
    const startY = Math.max(
      4,
      Math.min(frame.h - textH - 4, Math.round(item.y - textH / 2))
    );

    const primaryCol = hexToUint32(item.color);
    const secondaryCol = hexToUint32(item.secondaryColor ?? item.color);
    const outlineCol = hexToUint32(item.outlineColor);
    const alpha = Math.max(0, Math.min(1, item.alpha));

    // Bước 1: Vẽ viền tối 1px (8 hướng) trước để chữ nổi bật tuyệt đối trên nền VFX sáng
    let cursorX = startX;
    for (let i = 0; i < clean.length; i += 1) {
      const glyph = GLYPHS[clean[i]] ?? GLYPHS[' '];
      const cols = glyph[0]?.length ?? 2;
      for (let r = 0; r < glyph.length; r += 1) {
        const row = glyph[r];
        for (let c = 0; c < cols; c += 1) {
          if (row[c] !== '1') continue;
          const bx = cursorX + c * cellSize;
          const by = startY + r * cellSize;
          for (let oy = -1; oy <= cellSize; oy += 1) {
            for (let ox = -1; ox <= cellSize; ox += 1) {
              if (ox >= 0 && ox < cellSize && oy >= 0 && oy < cellSize) continue;
              p.blend(bx + ox, by + oy, outlineCol, alpha * 0.94);
            }
          }
        }
      }
      cursorX += (cols + 1) * cellSize;
    }

    // Bước 2: Vẽ thân chữ pixel sắc nét (gradient 2 tông trên/dưới cho CRIT & BREAK)
    cursorX = startX;
    for (let i = 0; i < clean.length; i += 1) {
      const glyph = GLYPHS[clean[i]] ?? GLYPHS[' '];
      const cols = glyph[0]?.length ?? 2;
      for (let r = 0; r < glyph.length; r += 1) {
        const row = glyph[r];
        const rowCol = r >= 3 ? secondaryCol : primaryCol;
        for (let c = 0; c < cols; c += 1) {
          if (row[c] !== '1') continue;
          const bx = cursorX + c * cellSize;
          const by = startY + r * cellSize;
          for (let dy = 0; dy < cellSize; dy += 1) {
            for (let dx = 0; dx < cellSize; dx += 1) {
              p.blend(bx + dx, by + dy, rowCol, alpha);
            }
          }
        }
      }
      cursorX += (cols + 1) * cellSize;
    }

    // Ánh sáng nhẹ cho CRIT / BREAK để tăng cảm giác "đã tay"
    if (item.kind === 'crit' || item.kind === 'break') {
      p.glow(
        startX + textW / 2,
        startY + textH / 2,
        Math.max(10, textW * 0.35),
        primaryCol,
        0.16 * alpha
      );
    }
  }
}
