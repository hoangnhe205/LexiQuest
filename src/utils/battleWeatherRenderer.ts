import {
  getFramePainter,
  hexToUint32,
  type FrameBuffer,
} from './pixelfxAdapter';

export type BattleWeatherType =
  | 'meadow_fireflies'
  | 'clockwork_drizzle'
  | 'obsidian_embers'
  | 'boss_aurora_storm';

export type WeatherLayer = 'back' | 'front';

export type WeatherParticleKind =
  | 'firefly'
  | 'petal'
  | 'dust'
  | 'drizzle'
  | 'ember'
  | 'ash'
  | 'snow'
  | 'spark';

export interface BattleWeatherContext {
  chapterId?: number | string;
  isBoss?: boolean;
  mode?: string;
  floor?: number;
}

export interface WeatherParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  phase: number;
  alpha: number;
  layer: WeatherLayer;
  kind: WeatherParticleKind;
  color: string;
}

export interface DrawBattleWeatherOptions {
  weather: BattleWeatherType;
  particles: readonly WeatherParticle[];
  layer: WeatherLayer;
  timeSec: number;
  bossTelegraph?: boolean;
  reducedMotion?: boolean;
}

export const WEATHER_PARTICLE_COUNTS: Record<BattleWeatherType, number> = {
  meadow_fireflies: 34,
  clockwork_drizzle: 38,
  obsidian_embers: 40,
  boss_aurora_storm: 44,
};

/** Bộ sinh số ngẫu nhiên tất định Mulberry32 gọn nhẹ, không tạo rác hay network call. */
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function wrapCoord(value: number, max: number): number {
  if (max <= 0 || !Number.isFinite(value)) return 0;
  const mod = value % max;
  return mod < 0 ? mod + max : mod;
}

/**
 * Tự động chọn thời tiết theo chương / loại trận đấu:
 * - Boss Chương / World Boss / Đột Kích Bang / Boss Rush / Tầng sâu Mê Cung -> `boss_aurora_storm`
 * - Chương 1 (meadow) -> `meadow_fireflies`
 * - Chương 2 (clockwork) -> `clockwork_drizzle`
 * - Chương 3 (citadel) -> `obsidian_embers`
 */
export function resolveBattleWeather(
  context: BattleWeatherContext = {}
): BattleWeatherType {
  const mode = (context.mode ?? '').trim().toLowerCase();

  if (
    context.isBoss ||
    mode.includes('boss') ||
    mode.includes('raid') ||
    mode.includes('world_boss') ||
    mode.includes('guild_raid') ||
    mode.includes('labyrinth_deep') ||
    (mode.includes('labyrinth') && (context.floor ?? 0) >= 3)
  ) {
    return 'boss_aurora_storm';
  }

  const ch =
    typeof context.chapterId === 'string'
      ? context.chapterId.trim().toLowerCase()
      : context.chapterId;

  if (ch === 2 || ch === '2' || ch === 'clockwork') {
    return 'clockwork_drizzle';
  }
  if (ch === 3 || ch === '3' || ch === 'citadel' || ch === 'obsidian') {
    return 'obsidian_embers';
  }
  return 'meadow_fireflies';
}

/**
 * Khởi tạo danh sách hạt thời tiết tất định (28–48 hạt) chia đều cho 2 lớp (`back` & `front`).
 */
export function createWeatherParticles(
  weather: BattleWeatherType,
  width = 400,
  height = 176,
  seed = 1901
): WeatherParticle[] {
  const safeW = Math.max(16, Math.round(width));
  const safeH = Math.max(16, Math.round(height));
  const count = WEATHER_PARTICLE_COUNTS[weather] ?? 34;
  const rng = mulberry32(seed + weather.length * 131);
  const particles: WeatherParticle[] = [];

  for (let i = 0; i < count; i += 1) {
    const layer: WeatherLayer = i % 3 === 0 ? 'front' : 'back';
    const x = rng() * safeW;
    const y = rng() * safeH;
    const phase = rng() * Math.PI * 2;

    if (weather === 'meadow_fireflies') {
      const isPetal = i % 4 === 0;
      const fireflyPalette = ['#bef264', '#fde047', '#d9f99d'];
      const petalPalette = ['#fbcfe8', '#fde68a', '#f9a8d4'];
      particles.push({
        x,
        y,
        vx: isPetal ? 7 + rng() * 6 : (rng() - 0.35) * 6,
        vy: isPetal ? 5 + rng() * 5 : (rng() - 0.5) * 4,
        size: isPetal ? 2 : layer === 'front' ? 2 : 1,
        phase,
        alpha: isPetal ? 0.58 : 0.72,
        layer,
        kind: isPetal ? 'petal' : 'firefly',
        color: isPetal
          ? petalPalette[i % petalPalette.length]
          : fireflyPalette[i % fireflyPalette.length],
      });
    } else if (weather === 'clockwork_drizzle') {
      const isDrizzle = i % 2 === 0;
      const dustPalette = ['#d97706', '#fbbf24', '#fde68a'];
      const rainPalette = ['#93c5fd', '#bae6fd', '#cbd5e1'];
      particles.push({
        x,
        y,
        vx: isDrizzle ? -18 - rng() * 10 : 5 + rng() * 6,
        vy: isDrizzle ? 42 + rng() * 24 : 2 + rng() * 4,
        size: isDrizzle ? (layer === 'front' ? 4 : 3) : 1,
        phase,
        alpha: isDrizzle ? (layer === 'front' ? 0.36 : 0.24) : 0.52,
        layer,
        kind: isDrizzle ? 'drizzle' : 'dust',
        color: isDrizzle
          ? rainPalette[i % rainPalette.length]
          : dustPalette[i % dustPalette.length],
      });
    } else if (weather === 'obsidian_embers') {
      const isAsh = i % 3 === 0;
      const emberPalette = ['#fb923c', '#f43f5e', '#c084fc', '#fde047'];
      const ashPalette = ['#334155', '#475569', '#1e293b'];
      particles.push({
        x,
        y,
        vx: isAsh ? -6 - rng() * 5 : (rng() - 0.5) * 7,
        vy: isAsh ? 7 + rng() * 6 : -(12 + rng() * 14),
        size: isAsh ? 1 : layer === 'front' ? 2 : 1,
        phase,
        alpha: isAsh ? 0.5 : 0.78,
        layer,
        kind: isAsh ? 'ash' : 'ember',
        color: isAsh
          ? ashPalette[i % ashPalette.length]
          : emberPalette[i % emberPalette.length],
      });
    } else {
      // boss_aurora_storm: bông tuyết / tia điện rơi chéo nhanh
      const isSpark = i % 3 === 0;
      const sparkPalette = ['#67e8f9', '#a78bfa', '#fef08a'];
      const snowPalette = ['#e0f2fe', '#c7d2fe', '#f8fafc'];
      particles.push({
        x,
        y,
        vx: isSpark ? -26 - rng() * 16 : -14 - rng() * 10,
        vy: isSpark ? 34 + rng() * 22 : 20 + rng() * 14,
        size: isSpark ? (layer === 'front' ? 3 : 2) : layer === 'front' ? 2 : 1,
        phase,
        alpha: isSpark ? 0.65 : 0.48,
        layer,
        kind: isSpark ? 'spark' : 'snow',
        color: isSpark
          ? sparkPalette[i % sparkPalette.length]
          : snowPalette[i % snowPalette.length],
      });
    }
  }

  return particles;
}

/**
 * Cập nhật vị trí toàn bộ hạt thời tiết trong 1 bước `dt` (giây),
 * luôn giữ tọa độ nằm gọn trong khung hình `[0, width) x [0, height)`.
 */
export function stepWeatherParticles(
  particles: readonly WeatherParticle[],
  dt: number,
  width = 400,
  height = 176,
  reducedMotion = false
): WeatherParticle[] {
  const safeW = Math.max(1, width);
  const safeH = Math.max(1, height);
  const safeDt = Number.isFinite(dt) ? Math.max(0, Math.min(0.25, dt)) : 0;

  if (reducedMotion || safeDt === 0) {
    return particles.map((pt) => ({
      ...pt,
      x: wrapCoord(pt.x, safeW),
      y: wrapCoord(pt.y, safeH),
    }));
  }

  return particles.map((pt) => {
    const nextPhase = pt.phase + safeDt * 2.4;
    const swayX =
      pt.kind === 'firefly' || pt.kind === 'ember' || pt.kind === 'petal'
        ? Math.sin(nextPhase) * 6 * safeDt
        : 0;
    const swayY =
      pt.kind === 'firefly' || pt.kind === 'dust'
        ? Math.cos(nextPhase * 1.2) * 3.5 * safeDt
        : 0;

    return {
      ...pt,
      x: wrapCoord(pt.x + pt.vx * safeDt + swayX, safeW),
      y: wrapCoord(pt.y + pt.vy * safeDt + swayY, safeH),
      phase: nextPhase,
    };
  });
}

/**
 * Vẽ một lớp thời tiết (`back` nền xa hoặc `front` gần camera) lên `FrameBuffer`.
 * Khi `reducedMotion` bật, tự giảm mạnh mật độ hạt và tắt chớp nền.
 */
export function drawBattleWeatherLayer(
  frame: FrameBuffer | null | undefined,
  options: DrawBattleWeatherOptions
): void {
  if (!frame || !frame.color || frame.w <= 0 || frame.h <= 0) return;

  const {
    weather,
    particles,
    layer,
    timeSec,
    bossTelegraph = false,
    reducedMotion = false,
  } = options;

  const p = getFramePainter(frame);
  p.reset();
  p.place(0, 0);

  // Lớp cực quang mờ viền trên + chớp nền dịu khi Boss gồng chiêu telegraph
  if (weather === 'boss_aurora_storm' && layer === 'back') {
    const auroraCols = [
      hexToUint32('#38bdf8'),
      hexToUint32('#a855f7'),
      hexToUint32('#2dd4bf'),
    ];
    const bandCount = reducedMotion ? 2 : 5;
    const t = reducedMotion ? 0.4 : timeSec;

    for (let b = 0; b < bandCount; b += 1) {
      const col = auroraCols[b % auroraCols.length];
      const baseX = ((b + 0.5) / bandCount) * frame.w;
      const sway = Math.sin(t * 0.9 + b * 1.4) * 18;
      const ribbonY = 12 + (b % 2) * 7 + Math.cos(t * 1.1 + b) * 3;
      const pulse = 0.08 + 0.06 * Math.sin(t * 1.7 + b * 2.1);
      p.glow(baseX + sway, ribbonY, 26, col, pulse);
      for (let seg = -2; seg <= 2; seg += 1) {
        const sx = Math.round(baseX + sway + seg * 12);
        const sy = Math.round(ribbonY + Math.sin(t * 1.5 + seg * 0.9 + b) * 3);
        p.blend(sx, sy, col, pulse * 2.4);
      }
    }

    // Chớp nền dịu khi Boss đang telegraph (tắt khi reducedMotion)
    if (bossTelegraph && !reducedMotion) {
      const flashWave = Math.pow(Math.max(0, Math.sin(timeSec * 8.5)), 4);
      if (flashWave > 0.15) {
        const flashCol = hexToUint32('#c084fc');
        const flashAlpha = flashWave * 0.14;
        // Dải sáng dịu trên tầng trời của sân đấu (không gây chói mắt)
        p.rect(0, 0, frame.w, Math.round(frame.h * 0.42), flashCol, flashAlpha);
        // Tia chớp pixel nhỏ phía trên quái
        const boltX = Math.round(frame.w * 0.72 + Math.sin(timeSec * 3.1) * 18);
        const boltCol = hexToUint32('#e0f2fe');
        p.line(boltX, 4, boltX - 5, 18, boltCol, flashWave * 0.55);
        p.line(boltX - 5, 18, boltX + 2, 30, boltCol, flashWave * 0.45);
      }
    }
  }

  // Khi reducedMotion bật, giảm mạnh số hạt hiển thị (~1/4 hạt tĩnh dịu mắt)
  const stride = reducedMotion ? 4 : 1;

  for (let i = 0; i < particles.length; i += stride) {
    const pt = particles[i];
    if (pt.layer !== layer) continue;

    const rx = Math.round(pt.x);
    const ry = Math.round(pt.y);
    const col = hexToUint32(pt.color);

    if (pt.kind === 'firefly') {
      const blink = reducedMotion
        ? 0.55
        : 0.25 + 0.75 * Math.pow(0.5 + 0.5 * Math.sin(timeSec * 2.6 + pt.phase), 2);
      const a = pt.alpha * blink;
      p.blend(rx, ry, col, a);
      p.light(rx, ry, col, a * 0.6);
      if (layer === 'front') {
        p.glow(rx, ry, 2.8, col, a * 0.2);
      }
    } else if (pt.kind === 'petal') {
      p.blend(rx, ry, col, pt.alpha);
      p.blend(rx + 1, ry + (Math.sin(pt.phase) > 0 ? 1 : 0), col, pt.alpha * 0.72);
    } else if (pt.kind === 'drizzle') {
      const len = pt.size;
      p.line(rx, ry, rx - Math.round(len * 0.45), ry + len, col, pt.alpha);
    } else if (pt.kind === 'dust') {
      const shimmer = reducedMotion
        ? 0.5
        : 0.4 + 0.6 * (0.5 + 0.5 * Math.sin(timeSec * 2.2 + pt.phase));
      p.blend(rx, ry, col, pt.alpha * shimmer);
      if (layer === 'front') {
        p.light(rx, ry, col, pt.alpha * shimmer * 0.45);
      }
    } else if (pt.kind === 'ember') {
      const flicker = reducedMotion
        ? 0.65
        : 0.5 + 0.5 * Math.sin(timeSec * 5.2 + pt.phase);
      const a = pt.alpha * flicker;
      p.blend(rx, ry, col, a);
      p.light(rx, ry, col, a * 0.55);
      if (pt.size > 1) {
        p.blend(rx, ry + 1, col, a * 0.45);
        p.glow(rx, ry, 2.6, col, a * 0.18);
      }
    } else if (pt.kind === 'ash') {
      p.blend(rx, ry, col, pt.alpha);
      if (layer === 'front') {
        p.blend(rx + 1, ry, col, pt.alpha * 0.55);
      }
    } else if (pt.kind === 'spark') {
      const len = pt.size;
      p.line(rx, ry, rx - len, ry + len, col, pt.alpha);
      p.light(rx, ry, col, pt.alpha * 0.5);
    } else {
      // snow
      p.blend(rx, ry, col, pt.alpha);
      if (pt.size > 1) {
        p.blend(rx + 1, ry, col, pt.alpha * 0.65);
      }
    }
  }
}
