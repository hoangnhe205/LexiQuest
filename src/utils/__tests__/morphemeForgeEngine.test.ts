import { describe, expect, it } from 'vitest';
import {
  COLLOCATION_CHAINS,
  MORPHEME_GLOSS_MAP,
  MORPHEME_RECIPES,
  type MorphemeEffectType,
} from '../../data/morphemeForgeData';
import {
  dealMorphemeHand,
  evaluateCollocationStep,
  evaluateMorphemeCraft,
} from '../morphemeForgeEngine';

function makeSeededRng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

describe('Wave 37 — Morpheme Forge & Collocation Chain Engine', () => {
  it('1. defines >= 24 unique MorphemeRecipes covering all 4 RPG effect groups with bilingual metadata', () => {
    expect(MORPHEME_RECIPES.length).toBeGreaterThanOrEqual(24);
    const groups = new Set<MorphemeEffectType>();
    const tuples = new Set<string>();
    for (const r of MORPHEME_RECIPES) {
      groups.add(r.effectType);
      const tupleKey = [r.prefix, r.root, r.suffix ?? ''].join('|').toLowerCase();
      expect(tuples.has(tupleKey)).toBe(false);
      tuples.add(tupleKey);
      expect(r.word.length).toBeGreaterThan(2);
      expect(r.meaningVi.length).toBeGreaterThan(2);
      expect(r.meaningEn.length).toBeGreaterThan(2);
      expect(r.morphemeBreakdownVi.length).toBeGreaterThan(2);
      expect(r.morphemeBreakdownEn.length).toBeGreaterThan(2);
      expect(r.exampleEn.length).toBeGreaterThan(5);
      expect(r.exampleVi.length).toBeGreaterThan(5);
    }
    expect(groups).toEqual(
      new Set<MorphemeEffectType>([
        'shield',
        'dispel_break',
        'attack_burn',
        'utility_heal',
      ])
    );
  });

  it('2. defines >= 12 CollocationChains, each with 3 steps and 4 options containing the answer', () => {
    expect(COLLOCATION_CHAINS.length).toBeGreaterThanOrEqual(12);
    for (const chain of COLLOCATION_CHAINS) {
      expect(chain.steps).toHaveLength(3);
      for (const step of chain.steps) {
        expect(step.options.length).toBeGreaterThanOrEqual(4);
        expect(step.options).toContain(step.answer);
        expect(step.meaningVi.length).toBeGreaterThan(0);
        expect(step.meaningEn.length).toBeGreaterThan(0);
      }
    }
  });

  it('3. dealMorphemeHand guarantees >= 2 craftable recipes across 50 trials (no soft-lock)', () => {
    for (let seed = 1; seed <= 50; seed += 1) {
      const dealt = dealMorphemeHand(
        MORPHEME_RECIPES,
        undefined,
        6,
        makeSeededRng(seed * 997),
        MORPHEME_GLOSS_MAP
      );
      expect(dealt.hand).toHaveLength(6);
      expect(dealt.craftableRecipeIds.length).toBeGreaterThanOrEqual(2);
    }
  });

  it('4. dealMorphemeHand honors targetEffect filter while keeping >= 2 craftable recipes', () => {
    const dealt = dealMorphemeHand(
      MORPHEME_RECIPES,
      'shield',
      6,
      makeSeededRng(42),
      MORPHEME_GLOSS_MAP
    );
    expect(dealt.hand).toHaveLength(6);
    expect(dealt.craftableRecipeIds.length).toBeGreaterThanOrEqual(2);
    const hasShieldRecipe = dealt.craftableRecipeIds.some(
      (id) => MORPHEME_RECIPES.find((r) => r.id === id)?.effectType === 'shield'
    );
    expect(hasShieldRecipe).toBe(true);
  });

  it('5. evaluateMorphemeCraft matches 2-part dispel_break (dis- + arm -> Disarm)', () => {
    const res = evaluateMorphemeCraft(['dis-', 'arm'], MORPHEME_RECIPES);
    expect(res.matched).toBe(true);
    expect(res.isThreePartBonus).toBe(false);
    expect(res.recipe?.word).toBe('Disarm');
    expect(res.effectPayload?.dispelBuff).toBe(true);
    expect(res.lockBreaks).toBe(1);
    expect(res.penaltyHpRatio).toBe(0);
  });

  it('6. evaluateMorphemeCraft grants +25% potency & +1 Lock Break on 3-part shield recipe', () => {
    const res = evaluateMorphemeCraft(
      ['re-', 'struct', '-ion'],
      MORPHEME_RECIPES
    );
    expect(res.matched).toBe(true);
    expect(res.isThreePartBonus).toBe(true);
    expect(res.recipe?.word).toBe('Reconstruction');
    // power 22 * 1.25 = 27.5 -> rounded 28
    expect(res.effectPayload?.shield).toBe(Math.round(22 * 1.25));
    expect(res.lockBreaks).toBe(1);
  });

  it('7. evaluateMorphemeCraft grants 2 lockBreaks on 3-part dispel_break (Deconstruction)', () => {
    const res = evaluateMorphemeCraft(
      ['de-', 'construct', '-ion'],
      MORPHEME_RECIPES
    );
    expect(res.matched).toBe(true);
    expect(res.recipe?.word).toBe('Deconstruction');
    expect(res.lockBreaks).toBe(2);
    expect(res.effectPayload?.dispelBuff).toBe(true);
  });

  it('8. evaluateMorphemeCraft supports Predict (pre- + dict) revealing telegraph + 1 Live Mana', () => {
    const res = evaluateMorphemeCraft(['pre-', 'dict'], MORPHEME_RECIPES);
    expect(res.matched).toBe(true);
    expect(res.recipe?.word).toBe('Predict');
    expect(res.effectPayload?.revealTelegraph).toBe(true);
    expect(res.effectPayload?.liveManaGain).toBe(1);
  });

  it('9. evaluateMorphemeCraft rejects invalid combinations with focusShift and penaltyHpRatio', () => {
    const res = evaluateMorphemeCraft(['anti-', 'lock'], MORPHEME_RECIPES);
    expect(res.matched).toBe(false);
    expect(res.effectPayload).toBeNull();
    expect(res.focusShift).toBeGreaterThan(0);
    expect(res.penaltyHpRatio).toBeGreaterThan(0);
  });

  it('10. evaluateCollocationStep advances combo multiplier and resets cleanly on wrong pick', () => {
    const chain = COLLOCATION_CHAINS[0]; // make -> process -> data
    const s1 = evaluateCollocationStep(chain, 0, 'make', 0);
    expect(s1.isCorrect).toBe(true);
    expect(s1.nextCombo).toBe(1);
    expect(s1.comboMultiplier).toBe(1.25);
    expect(s1.completedChain).toBe(false);
    expect(s1.nextStepIndex).toBe(1);

    const s2 = evaluateCollocationStep(chain, 1, 'process', s1.nextCombo);
    expect(s2.isCorrect).toBe(true);
    expect(s2.comboMultiplier).toBe(1.5);
    expect(s2.completedChain).toBe(false);

    const s3 = evaluateCollocationStep(chain, 2, 'data', s2.nextCombo);
    expect(s3.isCorrect).toBe(true);
    expect(s3.comboMultiplier).toBe(1.75);
    expect(s3.completedChain).toBe(true);

    const wrong = evaluateCollocationStep(chain, 1, 'pillow', 2);
    expect(wrong.isCorrect).toBe(false);
    expect(wrong.nextCombo).toBe(0);
    expect(wrong.comboMultiplier).toBe(1.0);
  });
});
