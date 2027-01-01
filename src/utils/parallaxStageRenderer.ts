import {
  computeParallaxLayerOffset,
  PARALLAX_LAYER_DEPTHS,
} from './parallaxCamera';

export type ParallaxThemeId =
  | 'meadow_night'
  | 'clockwork_dusk'
  | 'obsidian_citadel'
  | 'astral_raid';

export type ParallaxLayerIndex = 0 | 1 | 2 | 3;

export type ParallaxLayerImageMap = Partial<
  Record<ParallaxLayerIndex, CanvasImageSource | null | undefined>
>;

export interface ParallaxThemeContext {
  chapterId?: number | string;
  isBoss?: boolean;
  mode?: string;
  floor?: number;
}

export interface RenderParallaxBackgroundOptions {
  theme: ParallaxThemeId;
  width: number;
  height: number;
  /** Tọa độ Y mặt đất khớp chân Hiệp Sĩ, Linh Thú & Quái (mặc định Math.round(height * 0.94)) */
  groundY?: number;
  cameraX?: number;
  cameraZoom?: number;
  timeSec?: number;
  reducedMotion?: boolean;
  /** Ảnh PNG nền tùy chọn theo từng lớp 0..3 (tự động dự phòng vẽ bằng code nếu thiếu) */
  layerImages?: ParallaxLayerImageMap;
}

interface ThemePalette {
  skyBands: readonly string[];
  starColors: readonly string[];
  moonColor: string;
  moonHalo: string;
  farRidge: string;
  farRidgeAccent: string;
  midSilhouette: string;
  midHighlight: string;
  propGlow: string;
  propAccent: string;
  groundTop: string;
  groundEdge: string;
  groundFill: string;
  groundDeep: string;
  stoneLine: string;
  runeGlow: string;
}

const THEME_PALETTES: Record<ParallaxThemeId, ThemePalette> = {
  meadow_night: {
    skyBands: ['#0b1021', '#101830', '#162340', '#1c2f4d', '#223a54'],
    starColors: ['#e2e8f0', '#fef08a', '#bae6fd'],
    moonColor: '#fef9c3',
    moonHalo: 'rgba(254, 240, 138, 0.14)',
    farRidge: '#131d33',
    farRidgeAccent: '#1f314d',
    midSilhouette: '#0f1c2b',
    midHighlight: '#1e3a4c',
    propGlow: '#4ade80',
    propAccent: '#fde047',
    groundTop: '#22543d',
    groundEdge: '#15803d',
    groundFill: '#1a2438',
    groundDeep: '#101625',
    stoneLine: '#2d3b59',
    runeGlow: '#6ee7b7',
  },
  clockwork_dusk: {
    skyBands: ['#121226', '#1e1933', '#2e223d', '#462c3d', '#5c383a'],
    starColors: ['#fde68a', '#fed7aa', '#cbd5e1'],
    moonColor: '#fbbf24',
    moonHalo: 'rgba(251, 191, 36, 0.15)',
    farRidge: '#1c182c',
    farRidgeAccent: '#362742',
    midSilhouette: '#171424',
    midHighlight: '#47303c',
    propGlow: '#f59e0b',
    propAccent: '#fde68a',
    groundTop: '#594233',
    groundEdge: '#926032',
    groundFill: '#241e2e',
    groundDeep: '#14111c',
    stoneLine: '#3d3347',
    runeGlow: '#fbbf24',
  },
  obsidian_citadel: {
    skyBands: ['#0c0a17', '#160f26', '#221330', '#311536', '#401834'],
    starColors: ['#fda4af', '#d8b4fe', '#fde68a'],
    moonColor: '#fb7185',
    moonHalo: 'rgba(244, 63, 94, 0.16)',
    farRidge: '#171022',
    farRidgeAccent: '#2e1a3a',
    midSilhouette: '#120d1c',
    midHighlight: '#3b1d45',
    propGlow: '#f43f5e',
    propAccent: '#c084fc',
    groundTop: '#33243f',
    groundEdge: '#6b21a8',
    groundFill: '#1b1629',
    groundDeep: '#0f0c18',
    stoneLine: '#352a4a',
    runeGlow: '#f43f5e',
  },
  astral_raid: {
    skyBands: ['#080d1d', '#0d1633', '#13204a', '#1b285c', '#25265e'],
    starColors: ['#67e8f9', '#e0f2fe', '#d8b4fe', '#fef08a'],
    moonColor: '#a5f3fc',
    moonHalo: 'rgba(56, 189, 248, 0.16)',
    farRidge: '#101836',
    farRidgeAccent: '#23346b',
    midSilhouette: '#0d132b',
    midHighlight: '#2c3d7a',
    propGlow: '#38bdf8',
    propAccent: '#c084fc',
    groundTop: '#2a3763',
    groundEdge: '#38bdf8',
    groundFill: '#161d38',
    groundDeep: '#0c1024',
    stoneLine: '#344478',
    runeGlow: '#67e8f9',
  },
};

/** Chọn chủ đề nền Parallax 4 lớp theo chương / chế độ trận đấu. */
export function resolveParallaxTheme(
  context: ParallaxThemeContext = {}
): ParallaxThemeId {
  const mode = (context.mode ?? '').trim().toLowerCase();
  if (
    mode.includes('raid') ||
    mode.includes('world_boss') ||
    mode.includes('guild_raid') ||
    mode.includes('boss_rush') ||
    mode.includes('labyrinth_deep') ||
    (mode.includes('labyrinth') && (context.floor ?? 0) >= 3)
  ) {
    return 'astral_raid';
  }

  const ch =
    typeof context.chapterId === 'string'
      ? context.chapterId.trim().toLowerCase()
      : context.chapterId;

  if (ch === 2 || ch === '2' || ch === 'clockwork') {
    return 'clockwork_dusk';
  }
  if (ch === 3 || ch === '3' || ch === 'citadel' || ch === 'obsidian') {
    return 'obsidian_citadel';
  }
  if (context.isBoss && mode === 'tower') {
    return 'astral_raid';
  }
  return 'meadow_night';
}

function isImageDrawable(src: CanvasImageSource | null | undefined): src is CanvasImageSource {
  if (!src) return false;
  const img = src as HTMLImageElement;
  if (typeof img.complete === 'boolean' && !img.complete) return false;
  if (typeof img.naturalWidth === 'number' && img.naturalWidth <= 0) return false;
  return true;
}

function drawTiledLayerImage(
  ctx: CanvasRenderingContext2D,
  img: CanvasImageSource,
  offsetX: number,
  width: number,
  height: number
): void {
  const ox = Math.round(offsetX);
  ctx.drawImage(img, ox - width, 0, width, height);
  ctx.drawImage(img, ox, 0, width, height);
  ctx.drawImage(img, ox + width, 0, width, height);
}

/** Lớp 0 (depth 0.08): Bầu trời chuyển sắc pixel, mặt trăng/cực quang, tinh tú nhấp nháy. */
function drawLayer0Sky(
  ctx: CanvasRenderingContext2D,
  theme: ParallaxThemeId,
  pal: ThemePalette,
  w: number,
  h: number,
  groundY: number,
  offsetX: number,
  timeSec: number,
  reducedMotion: boolean
): void {
  const skyH = Math.max(24, groundY);
  const bands = pal.skyBands;
  const bandH = Math.ceil(skyH / bands.length);

  for (let i = 0; i < bands.length; i += 1) {
    ctx.fillStyle = bands[i];
    ctx.fillRect(0, i * bandH, w, bandH + 1);
  }

  // Pixel dithering seam nhẹ giữa các dải bầu trời
  for (let i = 1; i < bands.length; i += 1) {
    const seamY = i * bandH;
    ctx.fillStyle = bands[i - 1];
    for (let x = (i % 2) * 2; x < w; x += 4) {
      ctx.fillRect(x, seamY, 2, 1);
    }
  }

  // Cực quang pixel cho Astral Raid
  if (theme === 'astral_raid') {
    const t = reducedMotion ? 0.5 : timeSec;
    const ribbonCols = ['rgba(56,189,248,0.16)', 'rgba(168,85,247,0.16)', 'rgba(45,212,191,0.14)'];
    for (let r = 0; r < 3; r += 1) {
      ctx.fillStyle = ribbonCols[r];
      for (let x = 0; x < w; x += 6) {
        const waveY = Math.round(
          16 + r * 11 + Math.sin((x + offsetX * 2) * 0.025 + t * 0.9 + r * 1.4) * 5
        );
        ctx.fillRect(x, waveY, 6, 4 + (r % 2) * 2);
      }
    }
  }

  // Tinh tú nhấp nháy tất định
  const starCount = 34;
  const t = reducedMotion ? 0.4 : timeSec;
  for (let i = 0; i < starCount; i += 1) {
    const baseX = ((i * 53 + 17) % 1000) / 1000;
    const baseY = ((i * 37 + 11) % 1000) / 1000;
    const sx = Math.round((((baseX * w + offsetX) % w) + w) % w);
    const sy = Math.round(4 + baseY * Math.max(12, skyH * 0.58));
    const twinkle = reducedMotion
      ? 0.65
      : 0.35 + 0.65 * Math.pow(0.5 + 0.5 * Math.sin(t * (1.4 + (i % 4) * 0.55) + i * 1.9), 2);
    ctx.globalAlpha = twinkle;
    ctx.fillStyle = pal.starColors[i % pal.starColors.length];
    ctx.fillRect(sx, sy, i % 7 === 0 ? 2 : 1, 1);
    if (i % 7 === 0) {
      ctx.fillRect(sx, sy - 1, 1, 3);
    }
  }
  ctx.globalAlpha = 1;

  // Mặt trăng / Đĩa đồng hồ hoàng hôn / Nhật thực Hắc Diện (vẽ pixel tròn & khuyết trong suốt, không đè ô vuông nền)
  const moonX = Math.round(w * 0.72 + offsetX);
  const moonY = Math.round(Math.min(34, skyH * 0.24));
  const moonR = theme === 'clockwork_dusk' ? 13 : 11;

  // Quầng sáng tròn đồng tâm mờ dần, hòa mượt vào bầu trời
  ctx.fillStyle = pal.moonColor;
  ctx.globalAlpha = 0.05;
  fillPixelCircle(ctx, moonX, moonY, moonR + 4);
  ctx.globalAlpha = 0.09;
  fillPixelCircle(ctx, moonX, moonY, moonR + 2);
  ctx.globalAlpha = 1;

  if (theme === 'obsidian_citadel') {
    // Nhật thực lõi đen tròn viền đỏ thẫm
    ctx.fillStyle = pal.moonColor;
    fillPixelCircle(ctx, moonX, moonY, moonR);
    ctx.fillStyle = '#120b1f';
    fillPixelCircle(ctx, moonX, moonY, moonR - 2);
  } else if (theme === 'clockwork_dusk') {
    // Đĩa đồng hồ hoàng hôn tròn + kim mờ
    ctx.fillStyle = pal.moonColor;
    fillPixelCircle(ctx, moonX, moonY, moonR);
    ctx.fillStyle = '#92400e';
    ctx.fillRect(moonX, moonY - 7, 1, 8);
    ctx.fillRect(moonX, moonY, 6, 1);
  } else if (theme === 'meadow_night') {
    // Trăng lưỡi liềm trong suốt (chỉ vẽ pixel sáng, phần khuyết để trống lộ trời & sao)
    ctx.fillStyle = pal.moonColor;
    fillPixelCrescent(ctx, moonX, moonY, moonR, 5, -2, moonR - 1);
  } else {
    // Mặt trăng tròn xanh băng cho Astral Raid
    ctx.fillStyle = pal.moonColor;
    fillPixelCircle(ctx, moonX, moonY, moonR);
  }
}

/** Vẽ hình tròn pixel sắc nét bằng scanline ngang (không tạo viền hộp vuông). */
function fillPixelCircle(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number
): void {
  const radius = Math.max(1, Math.round(r));
  for (let dy = -radius; dy <= radius; dy += 1) {
    const halfW = Math.floor(Math.sqrt(radius * radius - dy * dy));
    ctx.fillRect(cx - halfW, cy + dy, halfW * 2 + 1, 1);
  }
}

/** Vẽ trăng lưỡi liềm pixel trong suốt tuyệt đối (phần khuyết không tô đè màu nền). */
function fillPixelCrescent(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  cutDx: number,
  cutDy: number,
  cutR: number
): void {
  const radius = Math.max(2, Math.round(r));
  const rSq = radius * radius;
  const cutRSq = cutR * cutR;
  for (let dy = -radius; dy <= radius; dy += 1) {
    let runStart: number | null = null;
    for (let dx = -radius; dx <= radius + 1; dx += 1) {
      const insideOuter = dx <= radius && dx * dx + dy * dy <= rSq;
      const inCut =
        (dx - cutDx) * (dx - cutDx) + (dy - cutDy) * (dy - cutDy) <= cutRSq;
      const lit = insideOuter && !inCut;
      if (lit && runStart === null) {
        runStart = dx;
      } else if (!lit && runStart !== null) {
        ctx.fillRect(cx + runStart, cy + dy, dx - runStart, 1);
        runStart = null;
      }
    }
  }
}

/** Lớp 1 (depth 0.25): Dãy núi, tháp đồng hồ xa hoặc bóng lâu đài Hắc Diện. */
function drawLayer1FarHorizon(
  ctx: CanvasRenderingContext2D,
  theme: ParallaxThemeId,
  pal: ThemePalette,
  w: number,
  groundY: number,
  offsetX: number
): void {
  const baseTile = w;
  const drawOnce = (originX: number) => {
    // Dãy núi / kiến trúc xa theo bước ngang 8px chuẩn pixel
    const step = 8;
    for (let lx = 0; lx < baseTile; lx += step) {
      const worldX = originX + lx;
      if (worldX + step < -16 || worldX > w + 16) continue;
      const idx = Math.floor(lx / step);

      if (theme === 'meadow_night') {
        const ridgeH = Math.round(
          26 + Math.sin(idx * 0.28) * 14 + Math.cos(idx * 0.62) * 8
        );
        const topY = groundY - ridgeH;
        ctx.fillStyle = pal.farRidge;
        ctx.fillRect(worldX, topY, step + 1, ridgeH);
        ctx.fillStyle = pal.farRidgeAccent;
        ctx.fillRect(worldX, topY, step + 1, 2);
      } else if (theme === 'clockwork_dusk') {
        const isTower = idx % 9 === 2 || idx % 9 === 6;
        const bldgH = isTower ? 54 + (idx % 3) * 8 : 24 + ((idx * 7) % 16);
        const topY = groundY - bldgH;
        ctx.fillStyle = pal.farRidge;
        ctx.fillRect(worldX, topY, step + 1, bldgH);
        ctx.fillStyle = pal.farRidgeAccent;
        ctx.fillRect(worldX, topY, step + 1, 2);
        if (isTower) {
          // Chóp nhọn tháp đồng hồ & mặt đồng hồ sáng ấm
          ctx.fillStyle = pal.farRidge;
          ctx.fillRect(worldX + 2, topY - 8, 4, 8);
          ctx.fillRect(worldX + 3, topY - 12, 2, 4);
          ctx.fillStyle = pal.propGlow;
          ctx.fillRect(worldX + 2, topY + 6, 4, 4);
        }
      } else if (theme === 'obsidian_citadel') {
        const isSpire = idx % 7 === 1 || idx % 11 === 4;
        const peakH = isSpire ? 58 + (idx % 4) * 7 : 22 + ((idx * 13) % 18);
        const topY = groundY - peakH;
        ctx.fillStyle = pal.farRidge;
        ctx.fillRect(worldX, topY, step + 1, peakH);
        if (isSpire) {
          ctx.fillRect(worldX + 2, topY - 10, 4, 10);
          ctx.fillStyle = pal.propGlow;
          ctx.fillRect(worldX + 3, topY + 8, 2, 5);
        }
        ctx.fillStyle = pal.farRidgeAccent;
        ctx.fillRect(worldX, topY, step + 1, 2);
      } else {
        // astral_raid: Đảo đá tinh tú & cổng cổ ngữ xa
        const pillar = idx % 8 === 3;
        const ridgeH = pillar ? 50 + (idx % 3) * 8 : 20 + Math.round(Math.abs(Math.sin(idx * 0.4)) * 18);
        const topY = groundY - ridgeH;
        ctx.fillStyle = pal.farRidge;
        ctx.fillRect(worldX, topY, step + 1, ridgeH);
        ctx.fillStyle = pal.farRidgeAccent;
        ctx.fillRect(worldX, topY, step + 1, 2);
        if (pillar) {
          ctx.fillStyle = pal.propGlow;
          ctx.fillRect(worldX + 3, topY + 5, 2, 10);
        }
      }
    }
  };

  const ox = Math.round(offsetX);
  drawOnce(ox - baseTile);
  drawOnce(ox);
  drawOnce(ox + baseTile);
}

/** Lớp 2 (depth 0.55): Hàng cây cổ thụ, bia đá cổ ngữ phát sáng nhẹ, đèn lồng hoặc bánh răng lớn. */
function drawLayer2Midground(
  ctx: CanvasRenderingContext2D,
  theme: ParallaxThemeId,
  pal: ThemePalette,
  w: number,
  groundY: number,
  offsetX: number,
  timeSec: number,
  reducedMotion: boolean
): void {
  const tileW = Math.max(200, w);
  const pulse = reducedMotion ? 0.72 : 0.55 + 0.45 * Math.sin(timeSec * 2.4);

  const drawProps = (originX: number) => {
    const slots = 5;
    const spacing = Math.floor(tileW / slots);
    for (let i = 0; i < slots; i += 1) {
      const px = Math.round(originX + i * spacing + spacing * 0.35);
      if (px < -36 || px > w + 36) continue;

      if (theme === 'meadow_night') {
        if (i % 2 === 0) {
          // Cây cổ thụ pixel
          ctx.fillStyle = pal.midSilhouette;
          ctx.fillRect(px - 3, groundY - 34, 6, 34);
          ctx.fillRect(px - 15, groundY - 46, 30, 16);
          ctx.fillRect(px - 11, groundY - 54, 22, 10);
          ctx.fillStyle = pal.midHighlight;
          ctx.fillRect(px - 13, groundY - 46, 26, 3);
          ctx.fillRect(px - 9, groundY - 54, 18, 2);
        } else {
          // Bia đá cổ ngữ phát sáng nhẹ + đèn lồng
          ctx.fillStyle = pal.midSilhouette;
          ctx.fillRect(px - 6, groundY - 26, 12, 26);
          ctx.fillRect(px - 4, groundY - 30, 8, 4);
          ctx.fillStyle = pal.midHighlight;
          ctx.fillRect(px - 5, groundY - 26, 2, 26);
          ctx.globalAlpha = pulse;
          ctx.fillStyle = pal.propGlow;
          ctx.fillRect(px - 1, groundY - 22, 2, 10);
          ctx.fillRect(px - 3, groundY - 18, 6, 2);
          ctx.globalAlpha = 1;
        }
      } else if (theme === 'clockwork_dusk') {
        if (i % 2 === 0) {
          // Bánh răng lớn (xoay chậm theo timeSec)
          const gearY = groundY - 22;
          const r = 13;
          ctx.fillStyle = pal.midSilhouette;
          ctx.fillRect(px - r, gearY - r + 3, r * 2, r * 2 - 6);
          ctx.fillRect(px - r + 3, gearY - r, r * 2 - 6, r * 2);
          ctx.fillStyle = pal.midHighlight;
          ctx.fillRect(px - r + 4, gearY - r + 4, r * 2 - 8, 2);
          // Răng cưa quanh bánh răng
          const rot = reducedMotion ? 0 : timeSec * 0.45 + i;
          ctx.fillStyle = pal.midHighlight;
          for (let tooth = 0; tooth < 8; tooth += 1) {
            const ang = rot + (tooth * Math.PI) / 4;
            const tx = Math.round(px + Math.cos(ang) * (r + 1));
            const ty = Math.round(gearY + Math.sin(ang) * (r + 1));
            ctx.fillRect(tx - 1, ty - 1, 3, 3);
          }
          // Lõi bánh răng
          ctx.fillStyle = pal.skyBands[3];
          ctx.fillRect(px - 4, gearY - 4, 8, 8);
        } else {
          // Cột đèn lồng đồng thau
          ctx.fillStyle = pal.midSilhouette;
          ctx.fillRect(px - 1, groundY - 38, 3, 38);
          ctx.fillRect(px - 4, groundY - 40, 9, 2);
          ctx.globalAlpha = pulse;
          ctx.fillStyle = pal.propGlow;
          ctx.fillRect(px - 2, groundY - 36, 5, 5);
          ctx.fillStyle = pal.propAccent;
          ctx.fillRect(px - 1, groundY - 35, 3, 3);
          ctx.globalAlpha = 1;
        }
      } else if (theme === 'obsidian_citadel') {
        // Trụ đá Hắc Diện & Đài lửa cổ ngữ
        ctx.fillStyle = pal.midSilhouette;
        ctx.fillRect(px - 5, groundY - 38, 10, 38);
        ctx.fillRect(px - 7, groundY - 40, 14, 3);
        ctx.fillStyle = pal.midHighlight;
        ctx.fillRect(px - 5, groundY - 38, 2, 38);
        ctx.globalAlpha = pulse;
        ctx.fillStyle = i % 2 === 0 ? pal.propGlow : pal.propAccent;
        ctx.fillRect(px - 2, groundY - 44, 4, 4);
        ctx.fillRect(px - 1, groundY - 47, 2, 3);
        ctx.fillRect(px - 1, groundY - 26, 2, 12);
        ctx.globalAlpha = 1;
      } else {
        // astral_raid: Tinh thể trôi & bia cổ ngữ ánh sao
        const floatY = reducedMotion ? 0 : Math.round(Math.sin(timeSec * 1.8 + i * 1.3) * 3);
        ctx.fillStyle = pal.midSilhouette;
        ctx.fillRect(px - 4, groundY - 32 + floatY, 8, 18);
        ctx.fillRect(px - 2, groundY - 36 + floatY, 4, 4);
        ctx.fillRect(px - 2, groundY - 14 + floatY, 4, 4);
        ctx.globalAlpha = pulse;
        ctx.fillStyle = i % 2 === 0 ? pal.propGlow : pal.propAccent;
        ctx.fillRect(px - 1, groundY - 30 + floatY, 2, 14);
        ctx.globalAlpha = 1;
      }
    }
  };

  const ox = Math.round(offsetX);
  drawProps(ox - tileW);
  drawProps(ox);
  drawProps(ox + tileW);
}

/** Lớp 3 (depth 1.0): Mặt nền đường đá/cỏ tiếp đất khớp đúng tọa độ `groundY`. */
function drawLayer3Ground(
  ctx: CanvasRenderingContext2D,
  theme: ParallaxThemeId,
  pal: ThemePalette,
  w: number,
  h: number,
  groundY: number,
  offsetX: number
): void {
  const floorTop = Math.max(8, groundY - 5);
  const floorH = Math.max(8, h - floorTop);

  // Nền đất/đá chính
  ctx.fillStyle = pal.groundFill;
  ctx.fillRect(0, floorTop, w, floorH);

  // Tầng sâu mép dưới cùng
  if (groundY + 5 < h) {
    ctx.fillStyle = pal.groundDeep;
    ctx.fillRect(0, groundY + 5, w, h - (groundY + 5));
  }

  // Viền mặt đất khớp đúng vị trí tiếp chân của Hiệp Sĩ, Linh Thú & Quái
  ctx.fillStyle = pal.groundTop;
  ctx.fillRect(0, floorTop, w, 4);
  ctx.fillStyle = pal.groundEdge;
  ctx.fillRect(0, floorTop, w, 1);

  // Các phiến đá / cụm cỏ cuộn đúng tốc độ depth = 1.0
  const tileStep = 24;
  const wrappedShift = ((Math.round(offsetX) % tileStep) + tileStep) % tileStep;

  for (let x = wrappedShift - tileStep; x < w + tileStep; x += tileStep) {
    // Mạch đá đường chiến đấu
    ctx.fillStyle = pal.stoneLine;
    ctx.fillRect(x, floorTop + 4, 1, Math.min(10, floorH));
    ctx.fillRect(x + 2, floorTop + 7, tileStep - 4, 1);

    if (theme === 'meadow_night') {
      // Cụm cỏ pixel dọc đường đá
      ctx.fillStyle = pal.groundEdge;
      ctx.fillRect(x + 3, floorTop - 2, 2, 2);
      ctx.fillRect(x + 7, floorTop - 1, 2, 1);
      ctx.fillRect(x + 15, floorTop - 2, 1, 2);
    } else if (theme === 'clockwork_dusk') {
      // Đinh tán đồng trên đường gạch
      ctx.fillStyle = pal.runeGlow;
      ctx.fillRect(x + 11, floorTop + 5, 2, 1);
    } else {
      // Kẽ cổ ngữ phát sáng mảnh trên nền đá Citadel / Astral
      ctx.fillStyle = pal.runeGlow;
      ctx.globalAlpha = 0.45;
      ctx.fillRect(x + 6, floorTop + 5, 6, 1);
      ctx.globalAlpha = 1;
    }
  }
}

/**
 * Vẽ nền Parallax 4 lớp (depth 0.08 / 0.25 / 0.55 / 1.0) lên Canvas 2D.
 * Ưu tiên ảnh PNG từng lớp nếu đã nạp sẵn trong `layerImages`, tự động dự phòng bằng đồ họa code sắc nét.
 * Chạy an toàn không throw lỗi trên `jsdom` hoặc môi trường không có Canvas 2D đầy đủ.
 */
export function renderParallaxBackground(
  ctx: CanvasRenderingContext2D | null | undefined,
  options: RenderParallaxBackgroundOptions
): boolean {
  if (
    !ctx ||
    typeof ctx.fillRect !== 'function' ||
    typeof ctx.save !== 'function' ||
    typeof ctx.restore !== 'function'
  ) {
    return false;
  }

  const w = Math.max(16, Math.round(options.width));
  const h = Math.max(16, Math.round(options.height));
  const groundY =
    typeof options.groundY === 'number' && Number.isFinite(options.groundY)
      ? Math.round(options.groundY)
      : Math.round(h * 0.94);
  const cameraX = options.cameraX ?? 0;
  const cameraZoom =
    typeof options.cameraZoom === 'number' && Number.isFinite(options.cameraZoom)
      ? Math.max(1, Math.min(1.25, options.cameraZoom))
      : 1;
  const timeSec = Number.isFinite(options.timeSec) ? (options.timeSec ?? 0) : 0;
  const reducedMotion = Boolean(options.reducedMotion);
  const pal = THEME_PALETTES[options.theme] ?? THEME_PALETTES.meadow_night;
  const images = options.layerImages;

  const off0 = computeParallaxLayerOffset(cameraX, PARALLAX_LAYER_DEPTHS[0], w);
  const off1 = computeParallaxLayerOffset(cameraX, PARALLAX_LAYER_DEPTHS[1], w);
  const off2 = computeParallaxLayerOffset(cameraX, PARALLAX_LAYER_DEPTHS[2], w);
  const off3 = computeParallaxLayerOffset(cameraX, PARALLAX_LAYER_DEPTHS[3], w);

  try {
    ctx.save();
    ctx.imageSmoothingEnabled = false;

    if (!reducedMotion && cameraZoom > 1.0005 && typeof ctx.translate === 'function' && typeof ctx.scale === 'function') {
      const cx = w * 0.5;
      const cy = groundY * 0.72;
      ctx.translate(cx, cy);
      ctx.scale(cameraZoom, cameraZoom);
      ctx.translate(-cx, -cy);
    }

    // Lớp 0: Bầu trời (0.08)
    if (isImageDrawable(images?.[0]) && typeof ctx.drawImage === 'function') {
      drawTiledLayerImage(ctx, images[0], off0, w, h);
    } else {
      drawLayer0Sky(ctx, options.theme, pal, w, h, groundY, off0, timeSec, reducedMotion);
    }

    // Lớp 1: Đường chân trời xa (0.25)
    if (isImageDrawable(images?.[1]) && typeof ctx.drawImage === 'function') {
      drawTiledLayerImage(ctx, images[1], off1, w, h);
    } else {
      drawLayer1FarHorizon(ctx, options.theme, pal, w, groundY, off1);
    }

    // Lớp 2: Trung cảnh (0.55)
    if (isImageDrawable(images?.[2]) && typeof ctx.drawImage === 'function') {
      drawTiledLayerImage(ctx, images[2], off2, w, h);
    } else {
      drawLayer2Midground(ctx, options.theme, pal, w, groundY, off2, timeSec, reducedMotion);
    }

    // Lớp 3: Mặt đất tiếp chân (1.0)
    if (isImageDrawable(images?.[3]) && typeof ctx.drawImage === 'function') {
      drawTiledLayerImage(ctx, images[3], off3, w, h);
    } else {
      drawLayer3Ground(ctx, options.theme, pal, w, h, groundY, off3);
    }

    ctx.restore();
    return true;
  } catch {
    try {
      ctx.restore();
    } catch {
      // ignore
    }
    return false;
  }
}
