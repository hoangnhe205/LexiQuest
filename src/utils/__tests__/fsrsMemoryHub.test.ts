import { describe, expect, it } from 'vitest';
import { Rating, State, createEmptyCard, type Card } from 'ts-fsrs';
import {
  FSRS_ENABLE_FUZZ,
  FSRS_MEMORY_STORAGE_KEY,
  FSRS_REQUEST_RETENTION,
  buildBountyHuntEncounter,
  classifyMonsterFromFsrs,
  consumeClarityBuffCharge,
  createEmptyFsrsMemoryStore,
  createLexiFsrs,
  crystallizeDarkSeeds,
  getFsrsMemorySummary,
  harvestDarkSeed,
  ingestExternalConcepts,
  loadFsrsMemoryStore,
  mapOutcomeToFsrsRating,
  normalizeConceptId,
  recordConceptReview,
  saveFsrsMemoryStore,
} from '../fsrsMemoryHub';
import {
  exportHeroSaveBundle,
  parseAndValidateHeroSaveBundle,
} from '../desktopRuntime';

function createMemoryStorage(initial: Record<string, string> = {}) {
  const map = new Map<string, string>(Object.entries(initial));
  return {
    get length() {
      return map.size;
    },
    key(index: number) {
      return Array.from(map.keys())[index] ?? null;
    },
    getItem(key: string) {
      return map.has(key) ? map.get(key)! : null;
    },
    setItem(key: string, value: string) {
      map.set(key, value);
    },
  };
}

describe('Wave 36 — FSRS-6 Memory Hub', () => {
  it('1. configures ts-fsrs with request_retention = 0.90 and enable_fuzz = true', () => {
    expect(FSRS_REQUEST_RETENTION).toBe(0.9);
    expect(FSRS_ENABLE_FUZZ).toBe(true);
    const scheduler = createLexiFsrs();
    expect(scheduler.parameters.request_retention).toBe(0.9);
    expect(scheduler.parameters.enable_fuzz).toBe(true);
  });

  it('2. maps combat outcomes to exact Rating.Again / Hard / Good / Easy', () => {
    expect(
      mapOutcomeToFsrsRating({ isCorrect: false, responseMs: 1200, usedHint: false })
    ).toBe(Rating.Again);
    expect(
      mapOutcomeToFsrsRating({ isCorrect: true, responseMs: 1500, usedHint: true })
    ).toBe(Rating.Hard);
    expect(
      mapOutcomeToFsrsRating({ isCorrect: true, responseMs: 6500, usedHint: false })
    ).toBe(Rating.Good);
    expect(
      mapOutcomeToFsrsRating({ isCorrect: true, responseMs: 2800, usedHint: false })
    ).toBe(Rating.Easy);
  });

  it('3. recordConceptReview updates DSR fields via ts-fsrs scheduler', () => {
    const t0 = new Date('2027-01-01T00:00:00.000Z');
    const store = createEmptyFsrsMemoryStore();
    const res = recordConceptReview(
      store,
      {
        word: 'Resilient',
        meaningVi: 'bền bỉ',
        language: 'en',
        source: 'campaign',
      },
      {
        isCorrect: true,
        responseMs: 2500,
        skillType: 'reading',
        usedHint: false,
        now: t0,
      }
    );

    expect(res.rating).toBe(Rating.Easy);
    expect(res.updatedCard.conceptId).toBe('en:resilient');
    expect(res.updatedCard.card.reps).toBe(1);
    expect(res.updatedCard.card.stability).toBeGreaterThan(0);
    expect(res.updatedCard.card.difficulty).toBeGreaterThan(0);
    expect(res.updatedCard.card.due instanceof Date).toBe(true);
    expect(res.updatedCard.card.due.getTime()).toBeGreaterThan(t0.getTime());
  });

  it('4. tracks failed skills at idea-level across all 4 skills without splitting cards', () => {
    const t0 = new Date('2027-01-01T00:00:00.000Z');
    let store = createEmptyFsrsMemoryStore();

    store = recordConceptReview(
      store,
      { word: 'catalyst', meaningVi: 'chất xúc tác' },
      { isCorrect: false, responseMs: 5000, skillType: 'listening', now: t0 }
    ).nextStore;
    store = recordConceptReview(
      store,
      { word: 'catalyst', meaningVi: 'chất xúc tác' },
      { isCorrect: false, responseMs: 6000, skillType: 'writing', now: new Date(t0.getTime() + 60_000) }
    ).nextStore;
    store = recordConceptReview(
      store,
      { word: 'catalyst', meaningVi: 'chất xúc tác' },
      { isCorrect: false, responseMs: 4000, skillType: 'listening', now: new Date(t0.getTime() + 120_000) }
    ).nextStore;

    const card = store.cards[normalizeConceptId('catalyst', 'en')];
    expect(Object.keys(store.cards)).toHaveLength(1);
    expect(card.failedSkills).toEqual({ listening: 2, writing: 1 });
    expect(card.lastFailedSkill).toBe('listening');
  });

  it('5. classifies bounty monster (0.75 <= R <= 0.90) with 1.5x EXP & Shards', () => {
    const last = new Date('2027-01-01T00:00:00.000Z');
    // At t = stability (10 days), R(10, 10) is right at ~0.90 (inside 0.75..0.90 sweet spot)
    const now = new Date(last.getTime() + 12 * 86_400_000);
    const card: Card = {
      ...createEmptyCard(last),
      state: State.Review,
      reps: 3,
      stability: 10,
      difficulty: 5.0,
      last_review: last,
      due: now,
    };

    const info = classifyMonsterFromFsrs(card, now);
    expect(info.retrievability).toBeGreaterThanOrEqual(0.75);
    expect(info.retrievability).toBeLessThanOrEqual(0.9);
    expect(info.tier).toBe('bounty');
    expect(info.xpMultiplier).toBe(1.5);
    expect(info.shardMultiplier).toBe(1.5);
  });

  it('6. classifies cursed monster when retrievability R < 0.75', () => {
    const last = new Date('2027-01-01T00:00:00.000Z');
    const now = new Date(last.getTime() + 60 * 86_400_000);
    const card: Card = {
      ...createEmptyCard(last),
      state: State.Review,
      reps: 2,
      stability: 3,
      difficulty: 5.0,
      last_review: last,
      due: last,
    };

    const info = classifyMonsterFromFsrs(card, now);
    expect(info.retrievability).toBeLessThan(0.75);
    expect(info.tier).toBe('cursed');
  });

  it('7. classifies cursed monster when difficulty >= 7.5 even if R is high', () => {
    const now = new Date('2027-01-01T00:00:00.000Z');
    const card: Card = {
      ...createEmptyCard(now),
      state: State.Review,
      reps: 4,
      stability: 20,
      difficulty: 8.2,
      last_review: now,
      due: new Date(now.getTime() + 20 * 86_400_000),
    };

    const info = classifyMonsterFromFsrs(card, now);
    expect(info.retrievability).toBeGreaterThan(0.9);
    expect(info.tier).toBe('cursed');
  });

  it('8. classifies fluency monster when stability >= 14 days and R > 0.90', () => {
    const now = new Date('2027-01-01T00:00:00.000Z');
    const card: Card = {
      ...createEmptyCard(now),
      state: State.Review,
      reps: 5,
      stability: 18,
      difficulty: 4.5,
      last_review: now,
      due: new Date(now.getTime() + 18 * 86_400_000),
    };

    const info = classifyMonsterFromFsrs(card, now);
    expect(info.tier).toBe('fluency');
  });

  it('9. classifies stable monster when R > 0.90 and stability < 14 days', () => {
    const now = new Date('2027-01-01T00:00:00.000Z');
    const card: Card = {
      ...createEmptyCard(now),
      state: State.Review,
      reps: 2,
      stability: 5,
      difficulty: 4.5,
      last_review: now,
      due: new Date(now.getTime() + 5 * 86_400_000),
    };

    const info = classifyMonsterFromFsrs(card, now);
    expect(info.tier).toBe('stable');
  });

  it('10. crystallizeDarkSeeds caps at max 5 missed concepts per defeat/abandon', () => {
    const missed = ['w1', 'w2', 'w3', 'w4', 'w5', 'w6', 'w7'].map((w) => ({
      word: w,
      meaningVi: `nghĩa ${w}`,
      source: 'maze' as const,
    }));
    const res = crystallizeDarkSeeds(createEmptyFsrsMemoryStore(), missed);
    expect(res.crystallizedIds).toHaveLength(5);
    const summary = getFsrsMemorySummary(res.nextStore);
    expect(summary.darkSeedCount).toBe(5);
  });

  it('11. harvestDarkSeed clears flag, updates FSRS, and grants Clarity Buff charge', () => {
    const seedRes = crystallizeDarkSeeds(createEmptyFsrsMemoryStore(), [
      { word: 'mitigate', meaningVi: 'giảm thiểu' },
    ]);
    const id = seedRes.crystallizedIds[0];

    // Wrong answer keeps Dark Seed & grants 0 charges
    const failHarvest = harvestDarkSeed(seedRes.nextStore, id, false);
    expect(failHarvest.harvested).toBe(false);
    expect(failHarvest.clarityBuffGranted).toBe(false);
    expect(failHarvest.nextStore.cards[id].isDarkSeed).toBe(true);
    expect(failHarvest.nextStore.clarityBuffCharges).toBe(0);

    // Correct answer purifies Dark Seed & grants +1 Clarity Buff charge
    const okHarvest = harvestDarkSeed(failHarvest.nextStore, id, true);
    expect(okHarvest.harvested).toBe(true);
    expect(okHarvest.clarityBuffGranted).toBe(true);
    expect(okHarvest.nextStore.cards[id].isDarkSeed).toBe(false);
    expect(okHarvest.nextStore.clarityBuffCharges).toBe(1);
    expect(okHarvest.nextStore.darkSeedsPurifiedTotal).toBe(1);

    const consumed = consumeClarityBuffCharge(okHarvest.nextStore);
    expect(consumed.consumed).toBe(true);
    expect(consumed.nextStore.clarityBuffCharges).toBe(0);

    const emptyConsume = consumeClarityBuffCharge(consumed.nextStore);
    expect(emptyConsume.consumed).toBe(false);
  });

  it('12. ingestExternalConcepts deduplicates across sources without overwriting FSRS progress', () => {
    const t0 = new Date('2027-01-01T00:00:00.000Z');
    const reviewed = recordConceptReview(
      createEmptyFsrsMemoryStore(),
      { word: 'pragmatic', meaningVi: 'thực tế', source: 'campaign' },
      { isCorrect: true, responseMs: 2000, skillType: 'reading', now: t0 }
    );
    const originalReps = reviewed.updatedCard.card.reps;

    const merged = ingestExternalConcepts(
      reviewed.nextStore,
      [
        { word: 'PRAGMATIC', meaningVi: 'overwrite attempt', source: 'extension' },
        { word: 'ephemeral', meaningVi: 'nhất thời', source: 'extension' },
        { word: '図書館', meaningVi: 'thư viện', language: 'ja', source: 'language_pack' },
      ],
      'extension',
      t0
    );

    expect(merged.addedCount).toBe(2);
    expect(merged.skippedCount).toBe(1);
    expect(merged.nextStore.cards['en:pragmatic'].card.reps).toBe(originalReps);
    expect(merged.nextStore.cards['en:pragmatic'].meaningVi).toBe('thực tế');
    expect(merged.nextStore.cards['ja:図書館'].language).toBe('ja');
  });

  it('13. rehydrates JSON-serialized Date fields safely on load and builds Bounty Hunt encounter', () => {
    const storage = createMemoryStorage();
    const t0 = new Date('2027-01-01T00:00:00.000Z');
    const initial = recordConceptReview(
      createEmptyFsrsMemoryStore(),
      { word: 'eloquent', meaningVi: 'hùng biện' },
      { isCorrect: true, responseMs: 5000, skillType: 'reading', now: t0 }
    ).nextStore;
    saveFsrsMemoryStore(initial, storage);

    const reloaded = loadFsrsMemoryStore(storage);
    expect(reloaded.cards['en:eloquent'].card.due instanceof Date).toBe(true);
    const info = classifyMonsterFromFsrs(reloaded.cards['en:eloquent'], t0);
    expect(info.retrievability).toBeGreaterThanOrEqual(0);

    const enc = buildBountyHuntEncounter(reloaded, 5, t0);
    expect(enc.fsrsMonsterTier).toBe('bounty');
    expect(enc.normalPool.length).toBeGreaterThanOrEqual(4);
  });

  it('14. integrates lexiquest_fsrs_memory_v1 into HeroSaveBundle export and validation', () => {
    const storage = createMemoryStorage({
      lexiquest_save_v2: JSON.stringify({ level: 4 }),
      [FSRS_MEMORY_STORAGE_KEY]: JSON.stringify(createEmptyFsrsMemoryStore()),
    });

    const bundle = exportHeroSaveBundle(storage);
    expect(FSRS_MEMORY_STORAGE_KEY in bundle.payload).toBe(true);

    const valid = parseAndValidateHeroSaveBundle(JSON.stringify(bundle));
    expect(valid.ok).toBe(true);

    const bad = parseAndValidateHeroSaveBundle(
      JSON.stringify({
        format: 'lexiquest-save',
        schemaVersion: 1,
        payload: { [FSRS_MEMORY_STORAGE_KEY]: '{bad-json' },
      })
    );
    expect(bad.ok).toBe(false);
  });
});
