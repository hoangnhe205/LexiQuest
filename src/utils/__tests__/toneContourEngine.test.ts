import { describe, expect, it } from 'vitest';
import {
  MINIMAL_PAIRS_DATA,
  getMinimalPairsByLanguage,
} from '../../data/minimalPairsData';
import {
  applyMandarinTone3Sandhi,
  classifyJapanesePitchAccent,
  classifyMandarinTone,
  extractNormalizedPitchContour,
  scoreToneContourAttempt,
  type PitchSample,
} from '../toneContourEngine';

function buildLinearSamples(
  startHz: number,
  endHz: number,
  count = 12,
  clarity = 0.92
): PitchSample[] {
  return Array.from({ length: count }, (_, i) => {
    const t = i / (count - 1);
    return {
      hz: startHz + (endHz - startHz) * t,
      clarity,
      timestampMs: i * 40,
    };
  });
}

describe('Wave 38 — Tone-Contour & Pitch-Accent Engine', () => {
  it('1. filters out noisy samples (clarity < 0.80) and out-of-range frequencies (< 75 Hz or > 500 Hz)', () => {
    const noisy: PitchSample[] = [
      { hz: 40, clarity: 0.95 }, // too low
      { hz: 700, clarity: 0.95 }, // too high
      { hz: 200, clarity: 0.55 }, // low clarity
      { hz: 220, clarity: 0.79 }, // just under 0.80
      { hz: 180, clarity: 0.9 },
      { hz: 200, clarity: 0.92 },
    ];
    // Only 2 valid samples -> insufficient to build contour
    expect(extractNormalizedPitchContour(noisy)).toEqual([]);

    const validEnough: PitchSample[] = [
      ...noisy,
      { hz: 220, clarity: 0.93 },
      { hz: 240, clarity: 0.91 },
    ];
    const contour = extractNormalizedPitchContour(validEnough);
    expect(contour).toHaveLength(8);
    expect(contour.every((v) => v >= 1 && v <= 5)).toBe(true);
    // Rising trend preserved after filtering outliers
    expect(contour[7]).toBeGreaterThan(contour[0]);
  });

  it('2. semitone normalization is speaker-invariant between male (~110 Hz) and female (~240 Hz) voices', () => {
    const ratioStart = 0.88;
    const ratioEnd = 1.18;
    const maleRising = extractNormalizedPitchContour(
      buildLinearSamples(110 * ratioStart, 110 * ratioEnd, 16)
    );
    const femaleRising = extractNormalizedPitchContour(
      buildLinearSamples(240 * ratioStart, 240 * ratioEnd, 16)
    );

    expect(maleRising).toHaveLength(8);
    expect(femaleRising).toHaveLength(8);
    for (let i = 0; i < 8; i += 1) {
      expect(Math.abs(maleRising[i] - femaleRising[i])).toBeLessThanOrEqual(0.05);
    }
  });

  it('3. classifies Mandarin Tone 1 (55 flat) as level_thrust for both high and median-centered contours', () => {
    const highFlat = classifyMandarinTone([5, 5, 5, 5, 5, 5, 5, 5]);
    const midFlat = classifyMandarinTone([3, 3.05, 2.95, 3, 3.02, 2.98, 3, 3]);
    expect(highFlat.tone).toBe(1);
    expect(highFlat.chaoCode).toBe('55');
    expect(highFlat.bladeTechnique).toBe('level_thrust');
    expect(midFlat.tone).toBe(1);
    expect(midFlat.bladeTechnique).toBe('level_thrust');
  });

  it('4. classifies Mandarin Tone 2 (35 rising) as rising_break', () => {
    const res = classifyMandarinTone([2.0, 2.3, 2.7, 3.1, 3.5, 3.9, 4.3, 4.7]);
    expect(res.tone).toBe(2);
    expect(res.chaoCode).toBe('35');
    expect(res.bladeTechnique).toBe('rising_break');
  });

  it('5. classifies Mandarin Tone 3 (214 dipping) as dipping_parry', () => {
    const res = classifyMandarinTone([2.8, 2.1, 1.5, 1.2, 1.4, 2.0, 2.9, 3.6]);
    expect(res.tone).toBe(3);
    expect(res.chaoCode).toBe('214');
    expect(res.bladeTechnique).toBe('dipping_parry');
  });

  it('6. classifies Mandarin Tone 4 (51 falling) as overhead_cleave', () => {
    const res = classifyMandarinTone([4.8, 4.4, 3.8, 3.2, 2.6, 2.1, 1.6, 1.2]);
    expect(res.tone).toBe(4);
    expect(res.chaoCode).toBe('51');
    expect(res.bladeTechnique).toBe('overhead_cleave');
  });

  it('7. applies Mandarin Tone 3 sandhi correctly ([3,3] -> [2,3], [3,3,3] -> [2,2,3])', () => {
    const nihao = applyMandarinTone3Sandhi([3, 3]);
    expect(nihao.sandhiApplied).toBe(true);
    expect(nihao.spokenTones).toEqual([2, 3]);
    expect(nihao.changedIndices).toEqual([0]);
    expect(nihao.explanationVi).toContain('你好');

    const triple = applyMandarinTone3Sandhi([3, 3, 3]);
    expect(triple.sandhiApplied).toBe(true);
    expect(triple.spokenTones).toEqual([2, 2, 3]);

    const nonSandhi = applyMandarinTone3Sandhi([3, 4]);
    expect(nonSandhi.sandhiApplied).toBe(false);
    expect(nonSandhi.spokenTones).toEqual([3, 4]);
  });

  it('8. classifies Japanese heiban (flat-high) pitch accent', () => {
    const res = classifyJapanesePitchAccent([2.0, 2.9, 3.7, 3.9, 3.9, 3.9, 3.9, 3.9], 2);
    expect(res.pattern).toBe('heiban');
    expect(res.bladeTechnique).toBe('level_thrust');
  });

  it('9. classifies Japanese atamadaka (head-high drop) pitch accent', () => {
    const res = classifyJapanesePitchAccent([4.7, 4.2, 3.1, 2.2, 1.8, 1.6, 1.5, 1.5], 2);
    expect(res.pattern).toBe('atamadaka');
    expect(res.bladeTechnique).toBe('overhead_cleave');
  });

  it('10. classifies Japanese nakadaka (mid-peak) pitch accent for 3+ morae', () => {
    const res = classifyJapanesePitchAccent([2.0, 3.1, 4.4, 4.5, 3.2, 2.2, 1.7, 1.5], 3);
    expect(res.pattern).toBe('nakadaka');
    expect(res.bladeTechnique).toBe('dipping_parry');
  });

  it('11. classifies Japanese odaka (tail-high drop) pitch accent', () => {
    const res = classifyJapanesePitchAccent([1.9, 2.4, 3.0, 3.6, 4.2, 4.4, 3.4, 2.0], 2);
    expect(res.pattern).toBe('odaka');
    expect(res.bladeTechnique).toBe('rising_break');
  });

  it('12. scoreToneContourAttempt is forgiving for consumer mics and honours Tone 3 sandhi', () => {
    // Slightly noisy Tone 2 contour
    const risingNoisy = [2.4, 2.5, 2.8, 3.0, 3.2, 3.6, 3.9, 4.1];
    const risingScore = scoreToneContourAttempt(
      { language: 'zh', expectedTone: 2 },
      risingNoisy
    );
    expect(risingScore.matched).toBe(true);
    expect(risingScore.breaksExtraLock).toBe(true);
    expect(risingScore.accuracy).toBeGreaterThanOrEqual(75);

    // 你好 [3, 3] spoken as [2, 3] rising contour
    const sandhiScore = scoreToneContourAttempt(
      { language: 'zh', originalTones: [3, 3] },
      [2.2, 2.5, 2.9, 3.3, 3.7, 4.1, 4.3, 4.5]
    );
    expect(sandhiScore.matched).toBe(true);
    expect(sandhiScore.sandhiNoteVi).toBeDefined();

    // Dipping Tone 3 grants Parry Shield
    const dipScore = scoreToneContourAttempt(
      { language: 'zh', expectedTone: 3 },
      [2.8, 2.2, 1.6, 1.3, 1.5, 2.1, 2.9, 3.5]
    );
    expect(dipScore.matched).toBe(true);
    expect(dipScore.grantsParryShield).toBe(true);
  });

  it('13. minimalPairsData.ts contains >= 24 high-quality pairs (12+ zh, 12+ ja) with valid 8-point contours', () => {
    expect(MINIMAL_PAIRS_DATA.length).toBeGreaterThanOrEqual(24);
    const zh = getMinimalPairsByLanguage('zh');
    const ja = getMinimalPairsByLanguage('ja');
    expect(zh.length).toBeGreaterThanOrEqual(12);
    expect(ja.length).toBeGreaterThanOrEqual(12);

    const seenIds = new Set<string>();
    for (const pair of MINIMAL_PAIRS_DATA) {
      expect(seenIds.has(pair.id)).toBe(false);
      seenIds.add(pair.id);
      expect(pair.options).toHaveLength(2);
      for (const opt of pair.options) {
        expect(opt.native.trim().length).toBeGreaterThan(0);
        expect(opt.reading.trim().length).toBeGreaterThan(0);
        expect(opt.meaningVi.trim().length).toBeGreaterThan(0);
        expect(opt.meaningEn.trim().length).toBeGreaterThan(0);
        expect(opt.audioText.trim().length).toBeGreaterThan(0);
        expect(opt.contourPreview).toHaveLength(8);
        expect(opt.contourPreview.every((v) => v >= 1 && v <= 5)).toBe(true);
      }
    }

    // Must include 你好 Tone 3 sandhi example
    expect(zh.some((p) => p.options.some((o) => o.native === '你好'))).toBe(true);
  });
});
