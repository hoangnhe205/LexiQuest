import { describe, expect, it } from 'vitest';
import { CELESTIAL_BRUSH_OFFLINE_MAP } from '../../data/celestialBrushOfflineChars';
import { scoreToneContourAttempt } from '../toneContourEngine';
import {
  buildGuidedReplyBlueprints,
  buildMobileHandoffUrl,
  buildSentenceBuilderPrompt,
  buildSyncQrMatrix,
  composeGuidedReply,
  evaluateSentenceBuilder,
  evaluateStrokeRhythmStep,
  extractStrokeDirectionSequence,
  mapRightStickToMandarinTone,
} from '../gamepadFallbacks';

describe('Wave 41 — gamepadFallbacks (5 Controller Fallback Engines)', () => {
  it('1. buildSentenceBuilderPrompt produces 3–4 syntax slots with 3 choices each', () => {
    const prompt = buildSentenceBuilderPrompt({
      promptVi: 'Viết câu dùng từ resilient',
      sampleAnswer: 'The resilient knight protects the ancient gate with courage',
      targetKeywords: ['resilient', 'courage'],
      focusWord: 'resilient',
    });
    expect(prompt.chunks.length).toBeGreaterThanOrEqual(3);
    expect(prompt.chunks.length).toBeLessThanOrEqual(4);
    for (const chunk of prompt.chunks) {
      expect(chunk.options.length).toBe(3);
      expect(chunk.correctIndex).toBeGreaterThanOrEqual(0);
      expect(chunk.correctIndex).toBeLessThan(3);
    }
  });

  it('2. evaluateSentenceBuilder scores 100% when all correct slot indices are chosen', () => {
    const prompt = buildSentenceBuilderPrompt({
      sampleAnswer: 'The scholar studied ancient grammar yesterday',
      targetKeywords: ['grammar'],
    });
    const perfectChoices = prompt.chunks.map((c) => c.correctIndex);
    const res = evaluateSentenceBuilder(prompt.chunks, perfectChoices);
    expect(res.isCorrect).toBe(true);
    expect(res.score).toBe(100);
    expect(res.wrongSlotIndices).toEqual([]);
    expect(res.assembledSentence.endsWith('.')).toBe(true);
  });

  it('3. evaluateSentenceBuilder detects wrong slots and returns grammar feedback', () => {
    const prompt = buildSentenceBuilderPrompt({
      sampleAnswer: 'We resolved the issue quickly',
      targetKeywords: ['resolved'],
    });
    const wrongChoices = prompt.chunks.map((c, idx) =>
      idx === 1 ? (c.correctIndex + 1) % 3 : c.correctIndex
    );
    const res = evaluateSentenceBuilder(prompt.chunks, wrongChoices);
    expect(res.isCorrect).toBe(false);
    expect(res.wrongSlotIndices).toEqual([1]);
    expect(res.score).toBeLessThan(100);
    expect(res.feedbackVi.length).toBeGreaterThan(5);
  });

  it('4. buildGuidedReplyBlueprints returns 3 attitudes (negotiate / polite / counter)', () => {
    const bps = buildGuidedReplyBlueprints({
      titleEn: 'Goblin Market Negotiation',
      targetKeywords: ['discount', 'bundle', 'fair'],
    });
    expect(bps.map((b) => b.id)).toEqual(['negotiate', 'polite', 'counter']);
    for (const bp of bps) {
      expect(bp.keywords.length).toBe(3);
      const composed = composeGuidedReply(bp, 0);
      expect(composed).toContain('discount');
      expect(composed.length).toBeGreaterThan(20);
    }
  });

  it('5. extractStrokeDirectionSequence maps 一 accurately to [right]', () => {
    const seq = extractStrokeDirectionSequence(
      CELESTIAL_BRUSH_OFFLINE_MAP['一'].strokeData.medians
    );
    expect(seq).toEqual(['right']);
  });

  it('6. extractStrokeDirectionSequence maps 十 accurately to [right, down]', () => {
    const seq = extractStrokeDirectionSequence(
      CELESTIAL_BRUSH_OFFLINE_MAP['十'].strokeData.medians
    );
    expect(seq).toEqual(['right', 'down']);
  });

  it('7. extractStrokeDirectionSequence maps 人 accurately to [down_left, down_right]', () => {
    const seq = extractStrokeDirectionSequence(
      CELESTIAL_BRUSH_OFFLINE_MAP['人'].strokeData.medians
    );
    expect(seq).toEqual(['down_left', 'down_right']);
  });

  it('8. extractStrokeDirectionSequence maps 木 accurately to [right, down, down_left, down_right]', () => {
    const seq = extractStrokeDirectionSequence(
      CELESTIAL_BRUSH_OFFLINE_MAP['木'].strokeData.medians
    );
    expect(seq).toEqual(['right', 'down', 'down_left', 'down_right']);
  });

  it('9. extractStrokeDirectionSequence maps 明 to 8 strokes containing hooks and horizontal/vertical strokes', () => {
    const seq = extractStrokeDirectionSequence(
      CELESTIAL_BRUSH_OFFLINE_MAP['明'].strokeData.medians
    );
    expect(seq.length).toBe(8);
    expect(seq[0]).toBe('down');
    expect(seq[1]).toBe('hook');
    expect(seq[2]).toBe('right');
    expect(seq[5]).toBe('hook');
  });

  it('10. evaluateStrokeRhythmStep matches correct directions and flags mismatches', () => {
    const ok = evaluateStrokeRhythmStep('right', 'right');
    expect(ok.matched).toBe(true);
    const bad = evaluateStrokeRhythmStep('down', 'right');
    expect(bad.matched).toBe(false);
    expect(bad.feedbackEn).toContain('Vertical');
  });

  it('11. mapRightStickToMandarinTone detects all 4 Mandarin tones and scores via toneContourEngine', () => {
    const t1 = mapRightStickToMandarinTone([
      { x: 0.4, y: 0 },
      { x: 0.85, y: 0 },
    ]);
    expect(t1.tone).toBe(1);
    expect(t1.gestureSymbol).toBe('→');
    expect(scoreToneContourAttempt({ language: 'zh', expectedTone: 1 }, t1.contour).matched).toBe(true);

    const t2 = mapRightStickToMandarinTone([
      { x: 0.25, y: 0.25 },
      { x: 0.7, y: -0.7 },
    ]);
    expect(t2.tone).toBe(2);
    expect(t2.gestureSymbol).toBe('↗');
    expect(scoreToneContourAttempt({ language: 'zh', expectedTone: 2 }, t2.contour).matched).toBe(true);

    const t3 = mapRightStickToMandarinTone([
      { x: 0.2, y: 0 },
      { x: 0.5, y: 0.8 },
      { x: 0.8, y: -0.6 },
    ]);
    expect(t3.tone).toBe(3);
    expect(t3.gestureSymbol).toBe('↘↗');
    expect(scoreToneContourAttempt({ language: 'zh', expectedTone: 3 }, t3.contour).matched).toBe(true);

    const t4 = mapRightStickToMandarinTone([
      { x: 0.25, y: -0.75 },
      { x: 0.85, y: 0.7 },
    ]);
    expect(t4.tone).toBe(4);
    expect(t4.gestureSymbol).toBe('↘');
    expect(scoreToneContourAttempt({ language: 'zh', expectedTone: 4 }, t4.contour).matched).toBe(true);
  });

  it('12. buildMobileHandoffUrl and buildSyncQrMatrix produce clean URL & deterministic 21x21 QR matrix', () => {
    const url = buildMobileHandoffUrl('https://lexiquest-1.onrender.com/', ' k7m9p2 ');
    expect(url).toBe('https://lexiquest-1.onrender.com/?handoff=doc-dungeon&sync=K7M9P2');

    const matrix = buildSyncQrMatrix(url, 21);
    expect(matrix.length).toBe(21);
    expect(matrix[0].length).toBe(21);
    // Top-left finder corner must be filled
    expect(matrix[0][0]).toBe(true);
    expect(matrix[2][2]).toBe(true);
  });
});
