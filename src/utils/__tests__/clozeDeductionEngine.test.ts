import { describe, expect, it } from 'vitest';
import { createEmptyCard } from 'ts-fsrs';
import { CLOZE_ENCOUNTERS } from '../../data/clozeEncounters';
import {
  evaluateRuleOfThree,
  resolveScaffoldingVisibility,
} from '../clozeDeductionEngine';
import {
  createEmptyFsrsMemoryStore,
  type FsrsMemoryStore,
} from '../fsrsMemoryHub';

function makeStoreWithStability(conceptId: string, stability: number): FsrsMemoryStore {
  const store = createEmptyFsrsMemoryStore();
  const card = createEmptyCard(new Date('2027-01-01T00:00:00.000Z'));
  card.stability = stability;
  store.cards[conceptId] = {
    conceptId,
    word: conceptId.split(':')[1] ?? conceptId,
    meaningVi: 'nghĩa',
    language: 'en',
    source: 'campaign',
    card,
    failedSkills: {},
    updatedAt: Date.now(),
  };
  return store;
}

describe('Wave 37 — Rule-of-Three Cloze Deduction & Adaptive Scaffolding Fade', () => {
  it('1. defines >= 12 ClozeEncounters (>= 8 EN, >= 4 JA/ZH) with 3 slots and valid wordBank', () => {
    expect(CLOZE_ENCOUNTERS.length).toBeGreaterThanOrEqual(12);
    const enCount = CLOZE_ENCOUNTERS.filter((e) => e.language === 'en').length;
    const cjkCount = CLOZE_ENCOUNTERS.filter(
      (e) => e.language === 'ja' || e.language === 'zh'
    ).length;
    expect(enCount).toBeGreaterThanOrEqual(8);
    expect(cjkCount).toBeGreaterThanOrEqual(4);

    for (const enc of CLOZE_ENCOUNTERS) {
      expect(enc.slots).toHaveLength(3);
      expect(enc.wordBank.length).toBeGreaterThanOrEqual(5);
      expect(enc.wordBank.length).toBeLessThanOrEqual(6);
      const bankWords = enc.wordBank.map((w) => w.word.toLowerCase());
      for (const slot of enc.slots) {
        expect(bankWords).toContain(slot.answer.toLowerCase());
      }
      expect(enc.resolvedTextVi.length).toBeGreaterThan(10);
      expect(enc.resolvedTextEn.length).toBeGreaterThan(10);
    }
  });

  it('2. returns incomplete when fewer than 3 slots are assigned', () => {
    const enc = CLOZE_ENCOUNTERS[0];
    const r = evaluateRuleOfThree(enc, ['lantern', 'anchor', null]);
    expect(r.status).toBe('incomplete');
    expect(r.locked).toBe(false);
    expect(r.filledCount).toBe(2);
    expect(r.borderTone).toBe('neutral');
  });

  it('3. returns solved and locks ONLY when all 3 slots match', () => {
    const enc = CLOZE_ENCOUNTERS[0];
    const r = evaluateRuleOfThree(enc, ['lantern', 'anchor', 'mind']);
    expect(r.status).toBe('solved');
    expect(r.locked).toBe(true);
    expect(r.borderTone).toBe('emerald');
    expect(r.maxErrorsHint).toBe(0);
  });

  it('4. returns almost with amber border for 1/3 correct without leaking slot correctness', () => {
    const enc = CLOZE_ENCOUNTERS[0];
    const r = evaluateRuleOfThree(enc, ['lantern', 'carpet', 'saddle']);
    expect(r.status).toBe('almost');
    expect(r.locked).toBe(false);
    expect(r.borderTone).toBe('amber');
    expect(r.maxErrorsHint).toBe(2);
    expect(r.messageVi).toContain('Còn tối đa 2 lỗi sai');
    expect('correctCount' in r).toBe(false);
    expect('slotResults' in r).toBe(false);
  });

  it('5. returns identical almost status for 2/3 correct without leaking which slot failed', () => {
    const enc = CLOZE_ENCOUNTERS[0];
    const r = evaluateRuleOfThree(enc, ['lantern', 'anchor', 'saddle']);
    expect(r.status).toBe('almost');
    expect(r.locked).toBe(false);
    expect(r.borderTone).toBe('amber');
    expect(r.maxErrorsHint).toBe(2);
    expect('correctCount' in r).toBe(false);
  });

  it('6. returns wrong with rose border when 0/3 slots match', () => {
    const enc = CLOZE_ENCOUNTERS[0];
    const r = evaluateRuleOfThree(enc, ['carpet', 'feather', 'saddle']);
    expect(r.status).toBe('wrong');
    expect(r.locked).toBe(false);
    expect(r.borderTone).toBe('rose');
    expect(r.maxErrorsHint).toBe(3);
  });

  it('7. evaluates case-insensitively and trims whitespace', () => {
    const enc = CLOZE_ENCOUNTERS[0];
    const r = evaluateRuleOfThree(enc, ['  Lantern ', 'ANCHOR', 'Mind']);
    expect(r.status).toBe('solved');
    expect(r.locked).toBe(true);
  });

  it('8. resolveScaffoldingVisibility returns full for missing concepts and S < 3', () => {
    const empty = createEmptyFsrsMemoryStore();
    expect(resolveScaffoldingVisibility('en:lantern', empty).visibility).toBe('full');
    expect(resolveScaffoldingVisibility('en:lantern', empty).canPeek).toBe(false);

    const low = makeStoreWithStability('en:lantern', 2.5);
    expect(resolveScaffoldingVisibility('en:lantern', low).visibility).toBe('full');
    expect(resolveScaffoldingVisibility('en:lantern', low).usedHint).toBe(false);
  });

  it('9. resolveScaffoldingVisibility returns dimmed when 3 <= S < 14', () => {
    const mid = makeStoreWithStability('en:anchor', 7.2);
    const res = resolveScaffoldingVisibility('en:anchor', mid, false);
    expect(res.visibility).toBe('dimmed');
    expect(res.canPeek).toBe(true);
    expect(res.usedHint).toBe(false);
    expect(res.stabilityDays).toBe(7.2);
  });

  it('10. resolveScaffoldingVisibility returns hidden when S >= 14', () => {
    const high = makeStoreWithStability('ja:駅', 18.4);
    const res = resolveScaffoldingVisibility('ja:駅', high, false);
    expect(res.visibility).toBe('hidden');
    expect(res.canPeek).toBe(true);
    expect(res.usedHint).toBe(false);
  });

  it('11. resolveScaffoldingVisibility forces full and sets usedHint when isPeeking is true', () => {
    const high = makeStoreWithStability('ja:駅', 20);
    const res = resolveScaffoldingVisibility('ja:駅', high, true);
    expect(res.visibility).toBe('full');
    expect(res.usedHint).toBe(true);
    expect(res.canPeek).toBe(false);
  });
});
