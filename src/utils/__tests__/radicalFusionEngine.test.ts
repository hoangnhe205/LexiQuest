import { describe, expect, it } from 'vitest';
import {
  RADICAL_RECIPES,
  type RadicalEffectType,
} from '../../data/radicalFusionData';
import {
  buildRadicalMultisetKey,
  createDeconstructionTarget,
  dealRadicalHand,
  evaluateRadicalDeconstruction,
  evaluateRadicalFusion,
} from '../radicalFusionEngine';

function makeSeededRng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

describe('Wave 37 — Radical Fusion & Deconstruction Engine (JA/ZH)', () => {
  it('1. defines >= 24 unique-multiset RadicalRecipes covering all 7 effect types', () => {
    expect(RADICAL_RECIPES.length).toBeGreaterThanOrEqual(24);
    const seenKeys = new Set<string>();
    const effects = new Set<RadicalEffectType>();

    for (const r of RADICAL_RECIPES) {
      const key = buildRadicalMultisetKey(r.radicals);
      expect(seenKeys.has(key)).toBe(false);
      seenKeys.add(key);
      effects.add(r.effectType);
      expect(r.jaReading.length).toBeGreaterThan(0);
      expect(r.zhPinyin.length).toBeGreaterThan(0);
      expect(r.meaningVi.length).toBeGreaterThan(0);
      expect(r.meaningEn.length).toBeGreaterThan(0);
    }

    expect(effects).toEqual(
      new Set<RadicalEffectType>([
        'blind',
        'shield',
        'heal',
        'burn',
        'break_armor',
        'cleanse',
        'buff_crit',
      ])
    );
  });

  it('2. dealRadicalHand guarantees >= 2 craftable recipes across 50 trials (no dead hands)', () => {
    for (let seed = 1; seed <= 50; seed += 1) {
      const dealt = dealRadicalHand(
        RADICAL_RECIPES,
        undefined,
        6,
        makeSeededRng(seed * 733)
      );
      expect(dealt.hand).toHaveLength(6);
      expect(dealt.craftableRecipeIds.length).toBeGreaterThanOrEqual(2);
    }
  });

  it('3. dealRadicalHand respects preferredLevel filter', () => {
    const dealt = dealRadicalHand(
      RADICAL_RECIPES,
      'N5',
      6,
      makeSeededRng(101)
    );
    expect(dealt.hand).toHaveLength(6);
    expect(dealt.craftableRecipeIds.length).toBeGreaterThanOrEqual(2);
    const hasN5 = dealt.craftableRecipeIds.some(
      (id) => RADICAL_RECIPES.find((r) => r.id === id)?.jaLevel === 'N5'
    );
    expect(hasN5).toBe(true);
  });

  it('4. evaluateRadicalFusion is order-independent (日 + 月 === 月 + 日 === 明)', () => {
    const a = evaluateRadicalFusion(['日', '月'], RADICAL_RECIPES);
    const b = evaluateRadicalFusion(['月', '日'], RADICAL_RECIPES);
    expect(a.matched).toBe(true);
    expect(b.matched).toBe(true);
    expect(a.recipe?.resultChar).toBe('明');
    expect(b.recipe?.resultChar).toBe('明');
    expect(a.effectPayload?.blindTurns).toBe(1);
    expect(a.turnLost).toBe(false);
  });

  it('5. evaluateRadicalFusion accurately distinguishes duplicate counts (木+木=林 vs 木+木+木=森)', () => {
    const lin = evaluateRadicalFusion(['木', '木'], RADICAL_RECIPES);
    const sen = evaluateRadicalFusion(['木', '木', '木'], RADICAL_RECIPES);
    expect(lin.matched).toBe(true);
    expect(lin.recipe?.resultChar).toBe('林');
    expect(lin.isThreePartBonus).toBe(false);

    expect(sen.matched).toBe(true);
    expect(sen.recipe?.resultChar).toBe('森');
    expect(sen.isThreePartBonus).toBe(true);
  });

  it('6. 3-radical fusion grants +30% effective power and triggers Radical Pyromancer affix hook', () => {
    const yan3 = evaluateRadicalFusion(['火', '火', '火'], RADICAL_RECIPES);
    expect(yan3.matched).toBe(true);
    expect(yan3.recipe?.resultChar).toBe('焱');
    expect(yan3.isThreePartBonus).toBe(true);
    expect(yan3.triggersRadicalAffix).toBe(true);
    expect(yan3.effectivePower).toBe(Math.round(24 * 1.3));
  });

  it('7. invalid radical combination returns matched: false and turnLost: true', () => {
    const res = evaluateRadicalFusion(['魚', '雨'], RADICAL_RECIPES);
    expect(res.matched).toBe(false);
    expect(res.turnLost).toBe(true);
    expect(res.effectPayload).toBeNull();
  });

  it('8. createDeconstructionTarget always includes all constituent radicals in its 6-card pool', () => {
    const target = createDeconstructionTarget(
      RADICAL_RECIPES,
      'HSK1',
      makeSeededRng(77)
    );
    expect(target.poolRadicals).toHaveLength(6);
    const poolCounts = new Map<string, number>();
    for (const r of target.poolRadicals) {
      poolCounts.set(r, (poolCounts.get(r) ?? 0) + 1);
    }
    for (const needed of target.recipe.radicals) {
      const count = poolCounts.get(needed) ?? 0;
      expect(count).toBeGreaterThan(0);
      poolCounts.set(needed, count - 1);
    }
  });

  it('9. evaluateRadicalDeconstruction succeeds order-independently and breaks armor', () => {
    const ming = RADICAL_RECIPES.find((r) => r.resultChar === '明')!;
    const res = evaluateRadicalDeconstruction(ming, ['月', '日']);
    expect(res.matched).toBe(true);
    expect(res.armorBroken).toBe(true);
    expect(res.damageBonusPct).toBe(0.35);
    expect(res.triggersRadicalAffix).toBe(true);
  });

  it('10. evaluateRadicalDeconstruction rejects wrong count or wrong radical', () => {
    const sen = RADICAL_RECIPES.find((r) => r.resultChar === '森')!;
    const shortRes = evaluateRadicalDeconstruction(sen, ['木', '木']);
    expect(shortRes.matched).toBe(false);
    expect(shortRes.armorBroken).toBe(false);

    const wrongRes = evaluateRadicalDeconstruction(sen, ['木', '木', '火']);
    expect(wrongRes.matched).toBe(false);
    expect(wrongRes.armorBroken).toBe(false);
  });
});
