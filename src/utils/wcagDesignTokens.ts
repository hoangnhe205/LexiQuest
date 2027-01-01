/**
 * Pure WCAG 2.x Contrast Calculator, Dual-Coded Semantic Color Tokens & AAA Overrides (Wave 42)
 * - Zero DOM dependencies so every contrast ratio and dual-coding rule is 100% unit-testable.
 * - Ensures AA (>= 4.5:1) for all semantic text tokens on Void / Surface1 / Surface2,
 *   and AAA (>= 7.0:1) for all high-contrast tokens on #0B1020.
 */

export interface RgbColor {
  r: number;
  g: number;
  b: number;
}

export const SURFACE_TOKENS = {
  void: '#0B0F19',
  surface1: '#121624',
  surface2: '#1C2236',
  highContrastBg: '#05070D',
  highContrastCard: '#0B1020',
} as const;

export type GachaRarityTokenKey =
  | 'basic'
  | 'intermediate'
  | 'advanced'
  | 'epic'
  | 'legendary';

export type GachaBorderStyle = 'single' | 'dotted' | 'bevel' | 'ornate' | 'double';

export interface GachaRarityToken {
  id: GachaRarityTokenKey;
  hex: string;
  shape: string;
  borderStyle: GachaBorderStyle;
  labelVi: string;
  labelEn: string;
}

export const GACHA_RARITY_TOKENS: Record<GachaRarityTokenKey, GachaRarityToken> = {
  basic: {
    id: 'basic',
    hex: '#94A3B8',
    shape: '•',
    borderStyle: 'single',
    labelVi: 'Sơ Cấp',
    labelEn: 'Common',
  },
  intermediate: {
    id: 'intermediate',
    hex: '#10B981',
    shape: '••',
    borderStyle: 'dotted',
    labelVi: 'Trung Cấp',
    labelEn: 'Uncommon',
  },
  advanced: {
    id: 'advanced',
    hex: '#38BDF8',
    shape: '◆',
    borderStyle: 'bevel',
    labelVi: 'Cao Cấp',
    labelEn: 'Rare',
  },
  epic: {
    id: 'epic',
    hex: '#C084FC',
    shape: '✦',
    borderStyle: 'ornate',
    labelVi: 'Sử Thi',
    labelEn: 'Epic',
  },
  legendary: {
    id: 'legendary',
    hex: '#F59E0B',
    shape: '👑',
    borderStyle: 'double',
    labelVi: 'Huyền Thoại',
    labelEn: 'Legendary',
  },
} as const;

export type SkillLockTokenKey = 'listening' | 'reading' | 'writing' | 'speaking';

export interface SkillLockToken {
  id: SkillLockTokenKey;
  hex: string;
  shapeIcon: 'wave_circle' | 'open_book_square' | 'angled_nib' | 'mic_wave';
  symbol: string;
  labelVi: string;
  labelEn: string;
}

/**
 * Okabe–Ito colorblind-safe skill lock palette adjusted for WCAG AA (>= 4.5:1) on #1C2236.
 */
export const SKILL_LOCK_TOKENS: Record<SkillLockTokenKey, SkillLockToken> = {
  listening: {
    id: 'listening',
    hex: '#56B4E9',
    shapeIcon: 'wave_circle',
    symbol: '◎',
    labelVi: 'Nghe',
    labelEn: 'Listening',
  },
  reading: {
    id: 'reading',
    hex: '#10B981',
    shapeIcon: 'open_book_square',
    symbol: '▣',
    labelVi: 'Đọc',
    labelEn: 'Reading',
  },
  writing: {
    id: 'writing',
    hex: '#E69F00',
    shapeIcon: 'angled_nib',
    symbol: '✎',
    labelVi: 'Viết',
    labelEn: 'Writing',
  },
  speaking: {
    id: 'speaking',
    hex: '#E08AC0',
    shapeIcon: 'mic_wave',
    symbol: '◉',
    labelVi: 'Nói',
    labelEn: 'Speaking',
  },
} as const;

export type FocusZoneTokenKey = 'neutral' | 'sweet' | 'overheat';

export interface FocusZoneToken {
  id: FocusZoneTokenKey;
  barHex: string;
  textHex: string;
  symbol: string;
  pattern: 'solid' | 'diagonal-stripes';
}

export const FOCUS_ZONE_TOKENS: Record<FocusZoneTokenKey, FocusZoneToken> = {
  neutral: {
    id: 'neutral',
    barHex: '#E69F00',
    textHex: '#E69F00',
    symbol: '○',
    pattern: 'solid',
  },
  sweet: {
    id: 'sweet',
    barHex: '#10B981',
    textHex: '#10B981',
    symbol: '◈',
    pattern: 'solid',
  },
  overheat: {
    id: 'overheat',
    barHex: '#D55E00',
    textHex: '#FB7185',
    symbol: '▲',
    pattern: 'diagonal-stripes',
  },
} as const;

export type ToneContourTokenKey = 'tone1' | 'tone2' | 'tone3' | 'tone4';

export interface ToneContourToken {
  id: ToneContourTokenKey;
  hex: string;
  lineDash: readonly number[];
  doubleStroke: boolean;
  symbol: string;
  mandarinLabel: string;
  japanesePattern: string;
}

export const TONE_CONTOUR_TOKENS: Record<ToneContourTokenKey, ToneContourToken> = {
  tone1: {
    id: 'tone1',
    hex: '#56B4E9',
    lineDash: [],
    doubleStroke: false,
    symbol: '─',
    mandarinLabel: 'T1',
    japanesePattern: 'heiban',
  },
  tone2: {
    id: 'tone2',
    hex: '#10B981',
    lineDash: [8, 4],
    doubleStroke: false,
    symbol: '╌',
    mandarinLabel: 'T2',
    japanesePattern: 'odaka',
  },
  tone3: {
    id: 'tone3',
    hex: '#E69F00',
    lineDash: [10, 4, 2, 4],
    doubleStroke: false,
    symbol: '╍',
    mandarinLabel: 'T3',
    japanesePattern: 'nakadaka',
  },
  tone4: {
    id: 'tone4',
    hex: '#FB7185',
    lineDash: [],
    doubleStroke: true,
    symbol: '═',
    mandarinLabel: 'T4',
    japanesePattern: 'atamadaka',
  },
} as const;

/**
 * High-contrast AAA overrides: every token achieves >= 7.0:1 contrast on #0B1020.
 */
export const HIGH_CONTRAST_AAA_TOKENS = {
  textPrimary: '#FFFFFF',
  textSecondary: '#E2E8F0',
  textMuted: '#CBD5E1',
  borderStrong: '#94A3B8',
  accentGold: '#FDE047',
  common: '#CBD5E1',
  uncommon: '#34D399',
  rare: '#7DD3FC',
  epic: '#D8B4FE',
  legendary: '#FCD34D',
  listening: '#7DD3FC',
  reading: '#34D399',
  writing: '#FBBF24',
  speaking: '#F5B7DF',
  neutral: '#FBBF24',
  sweet: '#34D399',
  overheat: '#FDA4AF',
  tone1: '#7DD3FC',
  tone2: '#34D399',
  tone3: '#FBBF24',
  tone4: '#FDA4AF',
} as const;

/**
 * Converts a #RGB or #RRGGBB hex color string (with or without leading #) into RGB 0..255.
 */
export function hexToRgb(hex: string): RgbColor {
  if (typeof hex !== 'string') {
    throw new Error(`Invalid hex color: ${String(hex)}`);
  }
  const cleaned = hex.trim().replace(/^#/, '');
  let fullHex = cleaned;
  if (/^[0-9a-fA-F]{3}$/.test(cleaned)) {
    fullHex = cleaned
      .split('')
      .map((ch) => ch + ch)
      .join('');
  }
  if (!/^[0-9a-fA-F]{6}$/.test(fullHex)) {
    throw new Error(`Invalid hex color format: "${hex}"`);
  }
  const intVal = Number.parseInt(fullHex, 16);
  return {
    r: (intVal >> 16) & 0xff,
    g: (intVal >> 8) & 0xff,
    b: intVal & 0xff,
  };
}

function linearizeSrgbChannel(channel255: number): number {
  const s = channel255 / 255;
  return s <= 0.04045 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
}

/**
 * Computes WCAG 2.x relative luminance (0..1) using sRGB linearization (threshold 0.04045).
 */
export function getRelativeLuminance(hex: string): number {
  const { r, g, b } = hexToRgb(hex);
  const rLin = linearizeSrgbChannel(r);
  const gLin = linearizeSrgbChannel(g);
  const bLin = linearizeSrgbChannel(b);
  return 0.2126 * rLin + 0.7152 * gLin + 0.0722 * bLin;
}

/**
 * Computes WCAG 2.x contrast ratio between two hex colors (1..21).
 */
export function getContrastRatio(fgHex: string, bgHex: string): number {
  const l1 = getRelativeLuminance(fgHex);
  const l2 = getRelativeLuminance(bgHex);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return (lighter + 0.05) / (darker + 0.05);
}

/**
 * Resolves the dual-coded contour token for Mandarin Tone (1..4) or Japanese Pitch Accent pattern.
 */
export function resolveToneContourToken(input: {
  toneCode?: number | null;
  pitchPattern?: string | null;
}): ToneContourToken {
  const pattern = (input.pitchPattern || '').trim().toLowerCase();
  if (pattern === 'heiban') return TONE_CONTOUR_TOKENS.tone1;
  if (pattern === 'odaka') return TONE_CONTOUR_TOKENS.tone2;
  if (pattern === 'nakadaka') return TONE_CONTOUR_TOKENS.tone3;
  if (pattern === 'atamadaka') return TONE_CONTOUR_TOKENS.tone4;

  switch (input.toneCode) {
    case 1:
      return TONE_CONTOUR_TOKENS.tone1;
    case 2:
      return TONE_CONTOUR_TOKENS.tone2;
    case 3:
      return TONE_CONTOUR_TOKENS.tone3;
    case 4:
      return TONE_CONTOUR_TOKENS.tone4;
    default:
      return TONE_CONTOUR_TOKENS.tone1;
  }
}
