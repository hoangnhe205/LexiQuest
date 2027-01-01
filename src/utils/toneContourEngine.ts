/**
 * Pure Tone-Contour & Japanese Pitch-Accent Engine (Wave 38)
 * - 100% pure functions, zero DOM / AudioContext dependencies (Vitest-safe).
 * - Uses relative semitone normalization against the speaker's median Hz
 *   so low male (~110 Hz) and high female (~240 Hz) voices produce identical contours.
 */

export type MandarinToneNumber = 1 | 2 | 3 | 4;

export type BladeTechniqueId =
  | 'level_thrust'
  | 'rising_break'
  | 'dipping_parry'
  | 'overhead_cleave';

export type JapanesePitchPattern =
  | 'heiban'
  | 'atamadaka'
  | 'nakadaka'
  | 'odaka';

export interface PitchSample {
  hz: number;
  clarity: number;
  timestampMs?: number;
}

export interface ExtractContourOptions {
  minClarity?: number;
  minHz?: number;
  maxHz?: number;
  targetPoints?: number;
  semitoneScale?: number; // semitones per 1 Chao unit (default 1.8)
}

export interface MandarinToneClassification {
  tone: MandarinToneNumber;
  chaoCode: '55' | '35' | '214' | '51';
  bladeTechnique: BladeTechniqueId;
  labelVi: string;
  labelEn: string;
  confidence: number; // 0..1
}

export interface MandarinSandhiResult {
  originalTones: number[];
  spokenTones: number[];
  sandhiApplied: boolean;
  changedIndices: number[];
  explanationVi: string;
  explanationEn: string;
}

export interface JapanesePitchClassification {
  pattern: JapanesePitchPattern;
  bladeTechnique: BladeTechniqueId;
  labelVi: string;
  labelEn: string;
  confidence: number; // 0..1
}

export interface ToneAttemptTarget {
  language: 'zh' | 'ja';
  expectedTone?: MandarinToneNumber;
  originalTones?: number[]; // e.g. [3, 3] for 你好
  expectedPitchPattern?: JapanesePitchPattern;
  moraCount?: number;
  targetContour?: number[];
}

export interface ToneAttemptScore {
  matched: boolean;
  accuracy: number; // 0..100
  detectedLabel: string;
  detectedToneOrPattern: MandarinToneNumber | JapanesePitchPattern | 'unknown';
  bladeTechnique: BladeTechniqueId;
  damageMultiplier: number;
  breaksExtraLock: boolean;
  grantsParryShield: boolean;
  sandhiNoteVi?: string;
  sandhiNoteEn?: string;
}

export const CHAO_MIN = 1;
export const CHAO_MAX = 5;
export const DEFAULT_CONTOUR_POINTS = 8;

export const MANDARIN_TONE_TEMPLATES: Record<MandarinToneNumber, readonly number[]> = {
  1: [4.2, 4.2, 4.2, 4.2, 4.2, 4.2, 4.2, 4.2], // 55 flat high (shape-invariant)
  2: [2.2, 2.3, 2.6, 2.9, 3.3, 3.8, 4.2, 4.5], // 35 rising
  3: [2.8, 2.2, 1.6, 1.3, 1.5, 2.1, 2.8, 3.5], // 214 dipping
  4: [4.8, 4.4, 3.9, 3.3, 2.7, 2.1, 1.6, 1.2], // 51 falling
};

export const JAPANESE_PITCH_TEMPLATES: Record<JapanesePitchPattern, readonly number[]> = {
  heiban: [2.0, 2.9, 3.6, 3.8, 3.9, 3.9, 3.9, 3.9], // L-H-H-H
  atamadaka: [4.6, 4.2, 3.1, 2.2, 1.8, 1.6, 1.5, 1.5], // H-L-L-L
  nakadaka: [2.0, 3.1, 4.2, 4.3, 3.4, 2.3, 1.8, 1.6], // L-H-H-L
  odaka: [1.9, 2.5, 3.1, 3.6, 4.1, 4.3, 3.5, 2.2], // L-H-H(-L)
};

export const MANDARIN_TONE_META: Record<
  MandarinToneNumber,
  {
    chaoCode: '55' | '35' | '214' | '51';
    bladeTechnique: BladeTechniqueId;
    labelVi: string;
    labelEn: string;
  }
> = {
  1: {
    chaoCode: '55',
    bladeTechnique: 'level_thrust',
    labelVi: 'Thanh 1 (55) · Kiếm Xuyên Ngang',
    labelEn: 'Tone 1 (55) · Level Thrust',
  },
  2: {
    chaoCode: '35',
    bladeTechnique: 'rising_break',
    labelVi: 'Thanh 2 (35) · Hất Kiếm Phá Giáp',
    labelEn: 'Tone 2 (35) · Rising Break',
  },
  3: {
    chaoCode: '214',
    bladeTechnique: 'dipping_parry',
    labelVi: 'Thanh 3 (214) · Uốn Kiếm Đỡ Đòn',
    labelEn: 'Tone 3 (214) · Dipping Parry',
  },
  4: {
    chaoCode: '51',
    bladeTechnique: 'overhead_cleave',
    labelVi: 'Thanh 4 (51) · Bổ Dọc Trảm Sát',
    labelEn: 'Tone 4 (51) · Overhead Cleave',
  },
};

export const JAPANESE_PITCH_META: Record<
  JapanesePitchPattern,
  {
    bladeTechnique: BladeTechniqueId;
    labelVi: string;
    labelEn: string;
  }
> = {
  heiban: {
    bladeTechnique: 'level_thrust',
    labelVi: 'Heiban (平板) · Đâm Phẳng',
    labelEn: 'Heiban (Flat) · Level Thrust',
  },
  atamadaka: {
    bladeTechnique: 'overhead_cleave',
    labelVi: 'Atamadaka (頭高) · Bổ Đầu Cao',
    labelEn: 'Atamadaka (Head-High) · Overhead Cleave',
  },
  nakadaka: {
    bladeTechnique: 'dipping_parry',
    labelVi: 'Nakadaka (中高) · Vồng Giữa Đỡ Đòn',
    labelEn: 'Nakadaka (Mid-High) · Dipping Parry',
  },
  odaka: {
    bladeTechnique: 'rising_break',
    labelVi: 'Odaka (尾高) · Hất Đuôi Phá Khóa',
    labelEn: 'Odaka (Tail-High) · Rising Break',
  },
};

function clamp(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.max(min, Math.min(max, value));
}

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

function computeMedian(values: readonly number[]): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  if (sorted.length % 2 === 1) {
    return sorted[mid];
  }
  return (sorted[mid - 1] + sorted[mid]) / 2;
}

function smoothSeries(values: readonly number[]): number[] {
  if (values.length <= 2) return [...values];
  const out = new Array<number>(values.length);
  out[0] = values[0] * 0.75 + values[1] * 0.25;
  for (let i = 1; i < values.length - 1; i += 1) {
    out[i] = values[i - 1] * 0.25 + values[i] * 0.5 + values[i + 1] * 0.25;
  }
  out[values.length - 1] =
    values[values.length - 2] * 0.25 + values[values.length - 1] * 0.75;
  return out;
}

function resampleLinear(values: readonly number[], targetLen: number): number[] {
  if (values.length === 0 || targetLen <= 0) return [];
  if (values.length === 1) return Array.from({ length: targetLen }, () => values[0]);
  if (targetLen === 1) return [values[0]];

  const out: number[] = [];
  const lastIdx = values.length - 1;
  for (let i = 0; i < targetLen; i += 1) {
    const pos = (i / (targetLen - 1)) * lastIdx;
    const lo = Math.floor(pos);
    const hi = Math.min(lastIdx, lo + 1);
    const frac = pos - lo;
    out.push(values[lo] * (1 - frac) + values[hi] * frac);
  }
  return out;
}

function normalizeContourToChao(raw: readonly number[]): number[] {
  if (raw.length === 0) return [];
  const resampled =
    raw.length === DEFAULT_CONTOUR_POINTS
      ? [...raw]
      : resampleLinear(raw, DEFAULT_CONTOUR_POINTS);
  return resampled.map((v) => clamp(v, CHAO_MIN, CHAO_MAX));
}

function centerContour(contour: readonly number[]): number[] {
  const mean =
    contour.length > 0
      ? contour.reduce((acc, v) => acc + v, 0) / contour.length
      : 0;
  return contour.map((v) => v - mean);
}

function computeCenteredMae(a: readonly number[], b: readonly number[]): number {
  const ca = centerContour(a);
  const cb = centerContour(b);
  const len = Math.min(ca.length, cb.length);
  if (len === 0) return 4;
  let sum = 0;
  for (let i = 0; i < len; i += 1) {
    sum += Math.abs(ca[i] - cb[i]);
  }
  return sum / len;
}

/**
 * Filters noisy pitch frames, converts Hz to speaker-invariant semitones relative to
 * the speaker's own median pitch (`12 * log2(hz / medianHz)`), smooths jitter, and
 * normalizes to an 8-point Chao contour (1..5).
 */
export function extractNormalizedPitchContour(
  samples: readonly PitchSample[],
  options: ExtractContourOptions = {}
): number[] {
  const minClarity = options.minClarity ?? 0.8;
  const minHz = options.minHz ?? 75;
  const maxHz = options.maxHz ?? 500;
  const targetPoints = options.targetPoints ?? DEFAULT_CONTOUR_POINTS;
  const semitoneScale = options.semitoneScale ?? 1.8;

  const validHz: number[] = [];
  for (const s of samples) {
    if (
      s &&
      Number.isFinite(s.hz) &&
      Number.isFinite(s.clarity) &&
      s.clarity >= minClarity &&
      s.hz >= minHz &&
      s.hz <= maxHz
    ) {
      validHz.push(s.hz);
    }
  }

  if (validHz.length < 3) {
    return [];
  }

  const medianHz = computeMedian(validHz);
  if (!Number.isFinite(medianHz) || medianHz <= 0) {
    return [];
  }

  const semitones = validHz.map((hz) => 12 * Math.log2(hz / medianHz));
  const smoothed = smoothSeries(semitones);
  const resampled = resampleLinear(smoothed, targetPoints);

  return resampled.map((semi) =>
    round2(clamp(3 + semi / Math.max(0.5, semitoneScale), CHAO_MIN, CHAO_MAX))
  );
}

/**
 * Classifies an 8-point Chao pitch contour into one of the 4 Mandarin tones
 * and maps it to its corresponding Tone-Blade combat technique.
 */
export function classifyMandarinTone(
  rawContour: readonly number[]
): MandarinToneClassification {
  const c = normalizeContourToChao(rawContour);
  if (c.length < 3) {
    return {
      tone: 1,
      ...MANDARIN_TONE_META[1],
      confidence: 0.2,
    };
  }

  const startAvg = (c[0] + c[1]) / 2;
  const endAvg = (c[c.length - 2] + c[c.length - 1]) / 2;
  const interior = c.slice(1, c.length - 1);
  const midMin = Math.min(...interior);
  const maxVal = Math.max(...c);
  const minVal = Math.min(...c);
  const range = maxVal - minVal;
  const netSlope = endAvg - startAvg;
  const dipDepth = Math.min(startAvg - midMin, endAvg - midMin);

  let tone: MandarinToneNumber;
  let confidence: number;

  if (dipDepth >= 0.45) {
    tone = 3;
    confidence = clamp(0.62 + dipDepth * 0.2, 0.62, 0.98);
  } else if (range <= 0.85 && Math.abs(netSlope) <= 0.6) {
    tone = 1;
    confidence = clamp(0.95 - range * 0.3, 0.65, 0.98);
  } else if (netSlope >= 0.6) {
    tone = 2;
    confidence = clamp(0.62 + netSlope * 0.16, 0.62, 0.98);
  } else if (netSlope <= -0.6) {
    tone = 4;
    confidence = clamp(0.62 + Math.abs(netSlope) * 0.16, 0.62, 0.98);
  } else {
    // Deterministic closest-template fallback (shape-centered so 55 == 33)
    let bestTone: MandarinToneNumber = 1;
    let bestMae = Infinity;
    for (const candidate of [1, 2, 3, 4] as MandarinToneNumber[]) {
      const mae = computeCenteredMae(c, MANDARIN_TONE_TEMPLATES[candidate]);
      if (mae < bestMae) {
        bestMae = mae;
        bestTone = candidate;
      }
    }
    tone = bestTone;
    confidence = clamp(0.75 - bestMae * 0.25, 0.4, 0.78);
  }

  return {
    tone,
    ...MANDARIN_TONE_META[tone],
    confidence: round2(confidence),
  };
}

/**
 * Applies Mandarin Tone 3 sandhi:
 * Any 3rd tone immediately followed by another 3rd tone is spoken as a 2nd tone
 * (e.g., 你好 [3, 3] -> [2, 3], [3, 3, 3] -> [2, 2, 3]).
 */
export function applyMandarinTone3Sandhi(tones: readonly number[]): MandarinSandhiResult {
  const originalTones = tones.map((t) => (Number.isFinite(t) ? Math.round(t) : 1));
  const spokenTones = [...originalTones];
  const changedIndices: number[] = [];

  for (let i = 0; i < spokenTones.length - 1; i += 1) {
    if (originalTones[i] === 3 && originalTones[i + 1] === 3) {
      spokenTones[i] = 2;
      changedIndices.push(i);
    }
  }

  const sandhiApplied = changedIndices.length > 0;
  return {
    originalTones,
    spokenTones,
    sandhiApplied,
    changedIndices,
    explanationVi: sandhiApplied
      ? `Biến điệu Thanh 3: chuỗi [${originalTones.join(',')}] được đọc thành [${spokenTones.join(',')}] (ví dụ 你好 nǐhǎo → níhǎo).`
      : 'Không có biến điệu Thanh 3 liên tiếp.',
    explanationEn: sandhiApplied
      ? `Tone 3 Sandhi: [${originalTones.join(',')}] is spoken as [${spokenTones.join(',')}] (e.g., 你好 nǐhǎo → níhǎo).`
      : 'No consecutive Tone 3 sandhi applied.',
  };
}

/**
 * Classifies an 8-point contour into one of the 4 Japanese pitch-accent patterns:
 * - heiban (平板): low start, rises and stays flat/high through end
 * - atamadaka (頭高): starts high, drops sharply to end
 * - nakadaka (中高): peaks in the middle and drops before the final segment
 * - odaka (尾高): rises late toward the end and drops off on the tail/particle
 */
export function classifyJapanesePitchAccent(
  rawContour: readonly number[],
  moraCount = 2
): JapanesePitchClassification {
  const c = normalizeContourToChao(rawContour);
  if (c.length < 3) {
    return {
      pattern: 'heiban',
      ...JAPANESE_PITCH_META.heiban,
      confidence: 0.2,
    };
  }

  const maxVal = Math.max(...c);
  const minVal = Math.min(...c);
  const peakIdx = c.indexOf(maxVal);
  const startVal = (c[0] + c[1]) / 2;
  const endVal = (c[c.length - 2] + c[c.length - 1]) / 2;
  const lastVal = c[c.length - 1];
  const dropFromPeakToEnd = maxVal - lastVal;
  const riseFromStartToPeak = maxVal - startVal;

  let pattern: JapanesePitchPattern;
  let confidence: number;

  if (peakIdx <= 1 && dropFromPeakToEnd >= 0.7 && c[0] - endVal >= 0.55) {
    pattern = 'atamadaka';
    confidence = clamp(0.68 + dropFromPeakToEnd * 0.12, 0.65, 0.97);
  } else if (
    moraCount >= 3 &&
    peakIdx >= 2 &&
    peakIdx <= 4 &&
    riseFromStartToPeak >= 0.65 &&
    dropFromPeakToEnd >= 0.85
  ) {
    pattern = 'nakadaka';
    confidence = clamp(0.65 + (dropFromPeakToEnd + riseFromStartToPeak) * 0.08, 0.62, 0.97);
  } else if (
    peakIdx >= 4 &&
    peakIdx <= 6 &&
    riseFromStartToPeak >= 0.65 &&
    dropFromPeakToEnd >= 0.65
  ) {
    pattern = 'odaka';
    confidence = clamp(0.64 + dropFromPeakToEnd * 0.12, 0.6, 0.96);
  } else if (endVal >= startVal - 0.15 && dropFromPeakToEnd <= 0.6 && maxVal - minVal >= 0.25) {
    pattern = 'heiban';
    confidence = clamp(0.68 + (endVal - startVal) * 0.1, 0.62, 0.96);
  } else if (
    peakIdx >= 2 &&
    peakIdx <= 4 &&
    riseFromStartToPeak >= 0.6 &&
    dropFromPeakToEnd >= 0.9
  ) {
    pattern = 'nakadaka';
    confidence = 0.72;
  } else {
    let bestPattern: JapanesePitchPattern = 'heiban';
    let bestMae = Infinity;
    for (const candidate of ['heiban', 'atamadaka', 'nakadaka', 'odaka'] as JapanesePitchPattern[]) {
      const mae = computeCenteredMae(c, JAPANESE_PITCH_TEMPLATES[candidate]);
      if (mae < bestMae) {
        bestMae = mae;
        bestPattern = candidate;
      }
    }
    pattern = bestPattern;
    confidence = clamp(0.76 - bestMae * 0.22, 0.4, 0.78);
  }

  return {
    pattern,
    ...JAPANESE_PITCH_META[pattern],
    confidence: round2(confidence),
  };
}

/**
 * Scores a player's observed pitch contour against a Mandarin tone or Japanese pitch-accent target.
 * Intentionally forgiving for consumer laptop/mobile microphones so play feels responsive and fair.
 */
export function scoreToneContourAttempt(
  target: ToneAttemptTarget,
  observedContour: readonly number[]
): ToneAttemptScore {
  const c = normalizeContourToChao(observedContour);
  if (c.length < 3) {
    return {
      matched: false,
      accuracy: 0,
      detectedLabel:
        target.language === 'zh'
          ? 'Chưa bắt được cao độ rõ'
          : 'No clear pitch detected',
      detectedToneOrPattern: 'unknown',
      bladeTechnique: 'level_thrust',
      damageMultiplier: 1,
      breaksExtraLock: false,
      grantsParryShield: false,
    };
  }

  if (target.language === 'zh') {
    const sandhi =
      target.originalTones && target.originalTones.length >= 2
        ? applyMandarinTone3Sandhi(target.originalTones)
        : null;
    const effectiveTargetTone: MandarinToneNumber =
      target.expectedTone ??
      ((sandhi?.spokenTones[0] as MandarinToneNumber) || 1);

    const detected = classifyMandarinTone(c);
    const refTemplate =
      target.targetContour && target.targetContour.length >= 3
        ? normalizeContourToChao(target.targetContour)
        : MANDARIN_TONE_TEMPLATES[effectiveTargetTone];

    const mae = computeCenteredMae(c, refTemplate);
    // Forgiving similarity curve: mae <= 0.45 scores ~85-100, mae <= 0.95 scores >= 60
    const shapeAccuracy = Math.round(clamp(100 - mae * 42, 0, 100));
    const exactMatch = detected.tone === effectiveTargetTone;
    const sandhiAltMatch = Boolean(
      sandhi?.sandhiApplied &&
        (detected.tone === 2 || detected.tone === 3) &&
        target.originalTones?.[0] === 3
    );
    const accuracy = exactMatch
      ? Math.max(shapeAccuracy, 78)
      : sandhiAltMatch
        ? Math.max(shapeAccuracy, 72)
        : shapeAccuracy;
    const matched = exactMatch || sandhiAltMatch || accuracy >= 66;

    const technique = matched
      ? MANDARIN_TONE_META[effectiveTargetTone].bladeTechnique
      : detected.bladeTechnique;

    const damageMultiplier = matched
      ? technique === 'overhead_cleave'
        ? 1.5
        : technique === 'rising_break'
          ? 1.35
          : 1.25
      : 0.95;

    return {
      matched,
      accuracy,
      detectedLabel: detected.labelVi,
      detectedToneOrPattern: detected.tone,
      bladeTechnique: technique,
      damageMultiplier,
      breaksExtraLock: matched && technique === 'rising_break',
      grantsParryShield: matched && technique === 'dipping_parry',
      ...(sandhi?.sandhiApplied
        ? {
            sandhiNoteVi: sandhi.explanationVi,
            sandhiNoteEn: sandhi.explanationEn,
          }
        : {}),
    };
  }

  // Japanese pitch accent scoring
  const expectedPattern: JapanesePitchPattern =
    target.expectedPitchPattern ?? 'heiban';
  const detected = classifyJapanesePitchAccent(c, target.moraCount ?? 2);
  const refTemplate =
    target.targetContour && target.targetContour.length >= 3
      ? normalizeContourToChao(target.targetContour)
      : JAPANESE_PITCH_TEMPLATES[expectedPattern];

  const mae = computeCenteredMae(c, refTemplate);
  const shapeAccuracy = Math.round(clamp(100 - mae * 40, 0, 100));
  const exactMatch = detected.pattern === expectedPattern;
  const accuracy = exactMatch ? Math.max(shapeAccuracy, 78) : shapeAccuracy;
  const matched = exactMatch || accuracy >= 64;
  const technique = matched
    ? JAPANESE_PITCH_META[expectedPattern].bladeTechnique
    : detected.bladeTechnique;

  const damageMultiplier = matched
    ? technique === 'overhead_cleave'
      ? 1.45
      : technique === 'rising_break'
        ? 1.35
        : 1.25
    : 0.95;

  return {
    matched,
    accuracy,
    detectedLabel: detected.labelVi,
    detectedToneOrPattern: detected.pattern,
    bladeTechnique: technique,
    damageMultiplier,
    breaksExtraLock: matched && technique === 'rising_break',
    grantsParryShield: matched && technique === 'dipping_parry',
  };
}
