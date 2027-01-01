import {
  FSRSVersion,
  Rating,
  State,
  createEmptyCard,
  fsrs,
  generatorParameters,
  type Card,
  type Grade,
} from 'ts-fsrs';
import type { Challenge, EncounterNode } from '../types/game';
import type { StorageLike } from './desktopRuntime';

export const FSRS_MEMORY_STORAGE_KEY = 'lexiquest_fsrs_memory_v1';
export const FSRS_REQUEST_RETENTION = 0.9;
export const FSRS_ENABLE_FUZZ = true;
export const MAX_DARK_SEEDS_PER_CRYSTALLIZE = 5;
export const FLUENCY_STABILITY_DAYS_THRESHOLD = 14;
export const EASY_RESPONSE_THRESHOLD_MS = 4500;

export type ConceptLanguage = 'en' | 'ja' | 'zh';

export type ConceptSource =
  | 'campaign'
  | 'maze'
  | 'extension'
  | 'classroom'
  | 'language_pack'
  | 'morpheme_forge'
  | 'cloze_deduction'
  | 'radical_fusion'
  | 'tone_blade'
  | 'celestial_brush';

export type MonsterFsrsTier = 'bounty' | 'cursed' | 'fluency' | 'stable';

export interface MemoryConceptCard {
  conceptId: string;
  word: string;
  meaningVi: string;
  meaningEn?: string;
  exampleEn?: string;
  phonetic?: string;
  language: ConceptLanguage;
  source: ConceptSource;
  card: Card;
  failedSkills: Record<string, number>;
  lastFailedSkill?: string;
  isDarkSeed?: boolean;
  updatedAt: number;
}

export interface FsrsMemoryStore {
  version: 1;
  cards: Record<string, MemoryConceptCard>;
  clarityBuffCharges: number;
  darkSeedsPurifiedTotal: number;
}

export interface ConceptInput {
  conceptId?: string;
  word: string;
  meaningVi: string;
  meaningEn?: string;
  exampleEn?: string;
  phonetic?: string;
  language?: ConceptLanguage;
  source?: ConceptSource;
}

export interface FsrsClassificationResult {
  tier: MonsterFsrsTier;
  retrievability: number; // 0..1
  stabilityDays: number;
  difficulty: number;
  xpMultiplier: number;
  shardMultiplier: number;
}

export interface FsrsMemorySummary {
  total: number;
  bountyCount: number;
  cursedCount: number;
  darkSeedCount: number;
  fluencyCount: number;
  stableCount: number;
  avgRetrievability: number; // 0..1
  clarityBuffCharges: number;
  darkSeedsPurifiedTotal: number;
  bountyConcepts: MemoryConceptCard[];
  cursedConcepts: MemoryConceptCard[];
  darkSeedConcepts: MemoryConceptCard[];
  fluencyConcepts: MemoryConceptCard[];
}

export function createLexiFsrs() {
  const params = generatorParameters({
    request_retention: FSRS_REQUEST_RETENTION,
    enable_fuzz: FSRS_ENABLE_FUZZ,
  });
  return fsrs(params);
}

const DEFAULT_FSRS_INSTANCE = createLexiFsrs();

export function getFsrsEngineVersion(): string {
  return FSRSVersion;
}

function toSafeDate(value: Date | number | string | undefined, fallback = new Date()): Date {
  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? new Date(fallback.getTime()) : new Date(value.getTime());
  }
  if (typeof value === 'number' || typeof value === 'string') {
    const parsed = new Date(value);
    if (!Number.isNaN(parsed.getTime())) {
      return parsed;
    }
  }
  return new Date(fallback.getTime());
}

/**
 * Rehydrates JSON-serialized date fields (`due`, `last_review`) back into valid Date instances
 * before passing cards into `ts-fsrs`.
 */
export function hydrateFsrsCard(raw: Partial<Card> | Card | undefined, now?: Date | number): Card {
  const nowDate = toSafeDate(now);
  if (!raw || typeof raw !== 'object') {
    return createEmptyCard(nowDate);
  }
  const base = createEmptyCard(nowDate);
  const due = toSafeDate(raw.due as Date | string | number | undefined, nowDate);
  const hasLastReview = raw.last_review !== undefined && raw.last_review !== null;
  const lastReview = hasLastReview
    ? toSafeDate(raw.last_review as Date | string | number, nowDate)
    : undefined;

  return {
    due,
    stability:
      typeof raw.stability === 'number' && Number.isFinite(raw.stability) && raw.stability >= 0
        ? raw.stability
        : base.stability,
    difficulty:
      typeof raw.difficulty === 'number' && Number.isFinite(raw.difficulty) && raw.difficulty >= 0
        ? raw.difficulty
        : base.difficulty,
    elapsed_days:
      typeof raw.elapsed_days === 'number' && Number.isFinite(raw.elapsed_days) && raw.elapsed_days >= 0
        ? raw.elapsed_days
        : base.elapsed_days,
    scheduled_days:
      typeof raw.scheduled_days === 'number' && Number.isFinite(raw.scheduled_days) && raw.scheduled_days >= 0
        ? raw.scheduled_days
        : base.scheduled_days,
    learning_steps:
      typeof raw.learning_steps === 'number' && Number.isFinite(raw.learning_steps) && raw.learning_steps >= 0
        ? raw.learning_steps
        : base.learning_steps,
    reps:
      typeof raw.reps === 'number' && Number.isFinite(raw.reps) && raw.reps >= 0
        ? Math.floor(raw.reps)
        : base.reps,
    lapses:
      typeof raw.lapses === 'number' && Number.isFinite(raw.lapses) && raw.lapses >= 0
        ? Math.floor(raw.lapses)
        : base.lapses,
    state:
      raw.state === State.New ||
      raw.state === State.Learning ||
      raw.state === State.Review ||
      raw.state === State.Relearning
        ? raw.state
        : base.state,
    ...(lastReview ? { last_review: lastReview } : {}),
  };
}

export function normalizeConceptId(
  word: string,
  language: ConceptLanguage = 'en'
): string {
  const cleanWord = String(word ?? '').trim().toLowerCase().replace(/\s+/g, ' ');
  return `${language}:${cleanWord}`;
}

export function createEmptyFsrsMemoryStore(): FsrsMemoryStore {
  return {
    version: 1,
    cards: {},
    clarityBuffCharges: 0,
    darkSeedsPurifiedTotal: 0,
  };
}

function isValidConceptLanguage(value: unknown): value is ConceptLanguage {
  return value === 'en' || value === 'ja' || value === 'zh';
}

function isValidConceptSource(value: unknown): value is ConceptSource {
  return (
    value === 'campaign' ||
    value === 'maze' ||
    value === 'extension' ||
    value === 'classroom' ||
    value === 'language_pack' ||
    value === 'morpheme_forge' ||
    value === 'cloze_deduction' ||
    value === 'radical_fusion' ||
    value === 'tone_blade' ||
    value === 'celestial_brush'
  );
}

function resolveStorage(storage?: StorageLike | null): StorageLike | null {
  if (storage !== undefined) return storage;
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage;
    }
  } catch {
    return null;
  }
  return null;
}

export function normalizeFsrsMemoryStore(raw: unknown): FsrsMemoryStore {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return createEmptyFsrsMemoryStore();
  }
  const obj = raw as Record<string, unknown>;
  const cards: Record<string, MemoryConceptCard> = {};
  const rawCards =
    obj.cards && typeof obj.cards === 'object' && !Array.isArray(obj.cards)
      ? (obj.cards as Record<string, unknown>)
      : {};

  for (const [key, entry] of Object.entries(rawCards)) {
    if (!entry || typeof entry !== 'object' || Array.isArray(entry)) continue;
    const item = entry as Record<string, unknown>;
    const word = typeof item.word === 'string' ? item.word.trim() : '';
    if (!word) continue;
    const language: ConceptLanguage = isValidConceptLanguage(item.language)
      ? item.language
      : 'en';
    const conceptId =
      typeof item.conceptId === 'string' && item.conceptId.trim()
        ? item.conceptId.trim()
        : normalizeConceptId(word, language);
    const failedSkills: Record<string, number> = {};
    if (item.failedSkills && typeof item.failedSkills === 'object' && !Array.isArray(item.failedSkills)) {
      for (const [skill, count] of Object.entries(item.failedSkills as Record<string, unknown>)) {
        if (typeof count === 'number' && Number.isFinite(count) && count > 0) {
          failedSkills[skill] = Math.floor(count);
        }
      }
    }
    cards[conceptId || key] = {
      conceptId,
      word,
      meaningVi: typeof item.meaningVi === 'string' ? item.meaningVi : word,
      meaningEn: typeof item.meaningEn === 'string' ? item.meaningEn : undefined,
      exampleEn: typeof item.exampleEn === 'string' ? item.exampleEn : undefined,
      phonetic: typeof item.phonetic === 'string' ? item.phonetic : undefined,
      language,
      source: isValidConceptSource(item.source) ? item.source : 'campaign',
      card: hydrateFsrsCard(item.card as Partial<Card>),
      failedSkills,
      lastFailedSkill:
        typeof item.lastFailedSkill === 'string' ? item.lastFailedSkill : undefined,
      isDarkSeed: Boolean(item.isDarkSeed),
      updatedAt:
        typeof item.updatedAt === 'number' && Number.isFinite(item.updatedAt)
          ? item.updatedAt
          : Date.now(),
    };
  }

  return {
    version: 1,
    cards,
    clarityBuffCharges:
      typeof obj.clarityBuffCharges === 'number' &&
      Number.isFinite(obj.clarityBuffCharges) &&
      obj.clarityBuffCharges >= 0
        ? Math.floor(obj.clarityBuffCharges)
        : 0,
    darkSeedsPurifiedTotal:
      typeof obj.darkSeedsPurifiedTotal === 'number' &&
      Number.isFinite(obj.darkSeedsPurifiedTotal) &&
      obj.darkSeedsPurifiedTotal >= 0
        ? Math.floor(obj.darkSeedsPurifiedTotal)
        : 0,
  };
}

export function loadFsrsMemoryStore(storage?: StorageLike | null): FsrsMemoryStore {
  const target = resolveStorage(storage);
  if (!target) return createEmptyFsrsMemoryStore();
  try {
    const raw = target.getItem(FSRS_MEMORY_STORAGE_KEY);
    if (!raw) return createEmptyFsrsMemoryStore();
    return normalizeFsrsMemoryStore(JSON.parse(raw));
  } catch {
    return createEmptyFsrsMemoryStore();
  }
}

export function saveFsrsMemoryStore(
  store: FsrsMemoryStore,
  storage?: StorageLike | null
): void {
  const target = resolveStorage(storage);
  if (!target || typeof target.setItem !== 'function') return;
  try {
    target.setItem(FSRS_MEMORY_STORAGE_KEY, JSON.stringify(store));
  } catch {
    // Ignore storage quota errors
  }
}

/**
 * Maps a combat/review outcome to an exact FSRS Grade:
 * - Wrong -> Again
 * - Correct with hint -> Hard
 * - Correct without hint, fast (<= 4.5s) -> Easy
 * - Correct without hint, slow (> 4.5s) -> Good
 */
export function mapOutcomeToFsrsRating(input: {
  isCorrect: boolean;
  responseMs: number;
  usedHint?: boolean;
}): Grade {
  if (!input.isCorrect) return Rating.Again;
  if (input.usedHint) return Rating.Hard;
  const safeMs = Number.isFinite(input.responseMs) ? input.responseMs : 6000;
  return safeMs <= EASY_RESPONSE_THRESHOLD_MS ? Rating.Easy : Rating.Good;
}

function buildOrMergeConcept(
  existing: MemoryConceptCard | undefined,
  input: ConceptInput,
  nowDate: Date
): MemoryConceptCard {
  const language: ConceptLanguage = input.language ?? existing?.language ?? 'en';
  const word = input.word.trim();
  const conceptId = input.conceptId?.trim() || existing?.conceptId || normalizeConceptId(word, language);

  return {
    conceptId,
    word: word || existing?.word || conceptId,
    meaningVi: input.meaningVi?.trim() || existing?.meaningVi || word,
    meaningEn: input.meaningEn?.trim() || existing?.meaningEn,
    exampleEn: input.exampleEn?.trim() || existing?.exampleEn,
    phonetic: input.phonetic?.trim() || existing?.phonetic,
    language,
    source: existing?.source ?? input.source ?? 'campaign',
    card: existing ? hydrateFsrsCard(existing.card, nowDate) : createEmptyCard(nowDate),
    failedSkills: existing ? { ...existing.failedSkills } : {},
    lastFailedSkill: existing?.lastFailedSkill,
    isDarkSeed: existing?.isDarkSeed ?? false,
    updatedAt: nowDate.getTime(),
  };
}

/**
 * Idea-Level FSRS-6 review scheduling:
 * Tracks one concept card per word idea across all 4 skills and logs which skill failed.
 */
export function recordConceptReview(
  store: FsrsMemoryStore,
  conceptInput: ConceptInput,
  outcome: {
    isCorrect: boolean;
    responseMs: number;
    skillType: string;
    usedHint?: boolean;
    now?: Date | number;
  },
  scheduler = DEFAULT_FSRS_INSTANCE
): {
  nextStore: FsrsMemoryStore;
  updatedCard: MemoryConceptCard;
  rating: Grade;
} {
  const nowDate = toSafeDate(outcome.now);
  const cleanWord = conceptInput.word.trim();
  const language: ConceptLanguage = conceptInput.language ?? 'en';
  const conceptId =
    conceptInput.conceptId?.trim() || normalizeConceptId(cleanWord, language);

  const existing = store.cards[conceptId];
  const baseConcept = buildOrMergeConcept(existing, { ...conceptInput, conceptId }, nowDate);
  const rating = mapOutcomeToFsrsRating({
    isCorrect: outcome.isCorrect,
    responseMs: outcome.responseMs,
    usedHint: outcome.usedHint,
  });

  const scheduled = scheduler.next(baseConcept.card, nowDate, rating);
  const failedSkills = { ...baseConcept.failedSkills };
  let lastFailedSkill = baseConcept.lastFailedSkill;
  if (!outcome.isCorrect) {
    const skillKey = (outcome.skillType || 'reading').trim().toLowerCase();
    failedSkills[skillKey] = (failedSkills[skillKey] ?? 0) + 1;
    lastFailedSkill = skillKey;
  }

  const updatedCard: MemoryConceptCard = {
    ...baseConcept,
    card: scheduled.card,
    failedSkills,
    lastFailedSkill,
    updatedAt: nowDate.getTime(),
  };

  return {
    nextStore: {
      ...store,
      cards: {
        ...store.cards,
        [conceptId]: updatedCard,
      },
    },
    updatedCard,
    rating,
  };
}

function getNumericRetrievability(
  card: Card,
  nowDate: Date,
  scheduler = DEFAULT_FSRS_INSTANCE
): number {
  if (card.reps === 0 && card.stability === 0) {
    return 0.85;
  }
  const raw = scheduler.get_retrievability(card, nowDate, false);
  if (typeof raw !== 'number' || !Number.isFinite(raw)) {
    return 0;
  }
  return Math.max(0, Math.min(1, Number(raw.toFixed(4))));
}

/**
 * Monster Spawn Director powered by FSRS-6 Retrievability R(t, S), Stability, and Difficulty:
 * - 'cursed': R < 0.75 or difficulty >= 7.5 (priority purification / Memory Bomb)
 * - 'bounty': 0.75 <= R <= 0.90 (Sweet-Spot Golden Aura: 1.5x EXP & Rune Shards)
 * - 'fluency': stability >= 14 days (eligible for Fluency Blitz)
 * - 'stable': everything else (R > 0.90 and stability < 14)
 */
export function classifyMonsterFromFsrs(
  cardOrConcept: Card | MemoryConceptCard,
  now?: Date | number,
  scheduler = DEFAULT_FSRS_INSTANCE
): FsrsClassificationResult {
  const nowDate = toSafeDate(now);
  const rawCard =
    cardOrConcept && 'card' in cardOrConcept ? cardOrConcept.card : cardOrConcept;
  const card = hydrateFsrsCard(rawCard, nowDate);
  const retrievability = getNumericRetrievability(card, nowDate, scheduler);
  const stabilityDays = Number((card.stability || 0).toFixed(2));
  const difficulty = Number((card.difficulty || 0).toFixed(2));

  if (retrievability < 0.75 || difficulty >= 7.5) {
    return {
      tier: 'cursed',
      retrievability,
      stabilityDays,
      difficulty,
      xpMultiplier: 1.0,
      shardMultiplier: 1.0,
    };
  }

  if (retrievability >= 0.75 && retrievability <= 0.9) {
    return {
      tier: 'bounty',
      retrievability,
      stabilityDays,
      difficulty,
      xpMultiplier: 1.5,
      shardMultiplier: 1.5,
    };
  }

  if (stabilityDays >= FLUENCY_STABILITY_DAYS_THRESHOLD) {
    return {
      tier: 'fluency',
      retrievability,
      stabilityDays,
      difficulty,
      xpMultiplier: 1.0,
      shardMultiplier: 1.0,
    };
  }

  return {
    tier: 'stable',
    retrievability,
    stabilityDays,
    difficulty,
    xpMultiplier: 1.0,
    shardMultiplier: 1.0,
  };
}

/**
 * Converts up to 5 missed words from a defeat or abandoned Labyrinth run into Dark Seeds.
 */
export function crystallizeDarkSeeds(
  store: FsrsMemoryStore,
  missedConcepts: ConceptInput[],
  now?: Date | number
): {
  nextStore: FsrsMemoryStore;
  crystallizedIds: string[];
} {
  const nowDate = toSafeDate(now);
  const nextCards = { ...store.cards };
  const crystallizedIds: string[] = [];
  const seen = new Set<string>();

  for (const input of missedConcepts) {
    if (crystallizedIds.length >= MAX_DARK_SEEDS_PER_CRYSTALLIZE) break;
    const cleanWord = String(input?.word ?? '').trim();
    if (!cleanWord) continue;
    const language: ConceptLanguage = input.language ?? 'en';
    const conceptId = input.conceptId?.trim() || normalizeConceptId(cleanWord, language);
    if (seen.has(conceptId)) continue;
    seen.add(conceptId);

    const existing = nextCards[conceptId];
    const merged = buildOrMergeConcept(existing, { ...input, conceptId }, nowDate);
    nextCards[conceptId] = {
      ...merged,
      isDarkSeed: true,
      updatedAt: nowDate.getTime(),
    };
    crystallizedIds.push(conceptId);
  }

  return {
    nextStore: {
      ...store,
      cards: nextCards,
    },
    crystallizedIds,
  };
}

/**
 * Purifies a Dark Seed. On success: clears `isDarkSeed`, schedules FSRS review,
 * and grants +1 Clarity Buff charge (+1 Live Mana at the start of the next battle).
 */
export function harvestDarkSeed(
  store: FsrsMemoryStore,
  conceptId: string,
  isCorrect: boolean,
  options?: {
    responseMs?: number;
    skillType?: string;
    usedHint?: boolean;
    now?: Date | number;
  }
): {
  nextStore: FsrsMemoryStore;
  harvested: boolean;
  clarityBuffGranted: boolean;
} {
  const existing = store.cards[conceptId];
  if (!existing) {
    return {
      nextStore: store,
      harvested: false,
      clarityBuffGranted: false,
    };
  }

  const reviewed = recordConceptReview(
    store,
    {
      conceptId: existing.conceptId,
      word: existing.word,
      meaningVi: existing.meaningVi,
      meaningEn: existing.meaningEn,
      exampleEn: existing.exampleEn,
      phonetic: existing.phonetic,
      language: existing.language,
      source: existing.source,
    },
    {
      isCorrect,
      responseMs: options?.responseMs ?? 4000,
      skillType: options?.skillType ?? existing.lastFailedSkill ?? 'reading',
      usedHint: options?.usedHint ?? false,
      now: options?.now,
    }
  );

  if (!isCorrect) {
    return {
      nextStore: {
        ...reviewed.nextStore,
        cards: {
          ...reviewed.nextStore.cards,
          [conceptId]: {
            ...reviewed.updatedCard,
            isDarkSeed: true,
          },
        },
      },
      harvested: false,
      clarityBuffGranted: false,
    };
  }

  const wasDarkSeed = Boolean(existing.isDarkSeed);
  return {
    nextStore: {
      ...reviewed.nextStore,
      cards: {
        ...reviewed.nextStore.cards,
        [conceptId]: {
          ...reviewed.updatedCard,
          isDarkSeed: false,
        },
      },
      clarityBuffCharges: store.clarityBuffCharges + (wasDarkSeed ? 1 : 0),
      darkSeedsPurifiedTotal: store.darkSeedsPurifiedTotal + (wasDarkSeed ? 1 : 0),
    },
    harvested: wasDarkSeed,
    clarityBuffGranted: wasDarkSeed,
  };
}

export function consumeClarityBuffCharge(store: FsrsMemoryStore): {
  nextStore: FsrsMemoryStore;
  consumed: boolean;
} {
  if (store.clarityBuffCharges <= 0) {
    return { nextStore: store, consumed: false };
  }
  return {
    nextStore: {
      ...store,
      clarityBuffCharges: Math.max(0, store.clarityBuffCharges - 1),
    },
    consumed: true,
  };
}

/**
 * Deduplicates and merges external words (e.g. Chrome Extension captures, campaign, maze)
 * into the unified FSRS memory hub without wiping existing scheduling state.
 */
export function ingestExternalConcepts(
  store: FsrsMemoryStore,
  items: ConceptInput[],
  source: ConceptSource,
  now?: Date | number
): {
  nextStore: FsrsMemoryStore;
  addedCount: number;
  skippedCount: number;
} {
  const nowDate = toSafeDate(now);
  const nextCards = { ...store.cards };
  let addedCount = 0;
  let skippedCount = 0;

  for (const input of items) {
    const cleanWord = String(input?.word ?? '').trim();
    if (!cleanWord) {
      skippedCount += 1;
      continue;
    }
    const language: ConceptLanguage = input.language ?? 'en';
    const conceptId = input.conceptId?.trim() || normalizeConceptId(cleanWord, language);
    const existing = nextCards[conceptId];
    if (existing) {
      nextCards[conceptId] = {
        ...existing,
        meaningVi: existing.meaningVi || input.meaningVi?.trim() || cleanWord,
        meaningEn: existing.meaningEn || input.meaningEn?.trim(),
        exampleEn: existing.exampleEn || input.exampleEn?.trim(),
        phonetic: existing.phonetic || input.phonetic?.trim(),
      };
      skippedCount += 1;
      continue;
    }

    nextCards[conceptId] = {
      conceptId,
      word: cleanWord,
      meaningVi: input.meaningVi?.trim() || cleanWord,
      meaningEn: input.meaningEn?.trim(),
      exampleEn: input.exampleEn?.trim(),
      phonetic: input.phonetic?.trim(),
      language,
      source: input.source ?? source,
      card: createEmptyCard(nowDate),
      failedSkills: {},
      isDarkSeed: false,
      updatedAt: nowDate.getTime(),
    };
    addedCount += 1;
  }

  return {
    nextStore: {
      ...store,
      cards: nextCards,
    },
    addedCount,
    skippedCount,
  };
}

export function getFsrsMemorySummary(
  store: FsrsMemoryStore,
  now?: Date | number
): FsrsMemorySummary {
  const nowDate = toSafeDate(now);
  const allCards = Object.values(store.cards);
  const bountyConcepts: MemoryConceptCard[] = [];
  const cursedConcepts: MemoryConceptCard[] = [];
  const darkSeedConcepts: MemoryConceptCard[] = [];
  const fluencyConcepts: MemoryConceptCard[] = [];
  let stableCount = 0;
  let sumR = 0;

  for (const concept of allCards) {
    const info = classifyMonsterFromFsrs(concept, nowDate);
    sumR += info.retrievability;
    if (concept.isDarkSeed) {
      darkSeedConcepts.push(concept);
    }
    if (info.tier === 'bounty') {
      bountyConcepts.push(concept);
    } else if (info.tier === 'cursed') {
      cursedConcepts.push(concept);
    } else if (info.tier === 'fluency') {
      fluencyConcepts.push(concept);
    } else {
      stableCount += 1;
    }
  }

  return {
    total: allCards.length,
    bountyCount: bountyConcepts.length,
    cursedCount: cursedConcepts.length,
    darkSeedCount: darkSeedConcepts.length,
    fluencyCount: fluencyConcepts.length,
    stableCount,
    avgRetrievability:
      allCards.length > 0 ? Number((sumR / allCards.length).toFixed(3)) : 0,
    clarityBuffCharges: store.clarityBuffCharges,
    darkSeedsPurifiedTotal: store.darkSeedsPurifiedTotal,
    bountyConcepts,
    cursedConcepts,
    darkSeedConcepts,
    fluencyConcepts,
  };
}

const FALLBACK_BOUNTY_WORDS: Array<{
  word: string;
  meaningVi: string;
  exampleEn: string;
}> = [
  {
    word: 'resilient',
    meaningVi: 'bền bỉ, kiên cường',
    exampleEn: 'A resilient hero learns from every defeat.',
  },
  {
    word: 'pragmatic',
    meaningVi: 'thực tế, thiết thực',
    exampleEn: 'We need a pragmatic plan to cross the citadel.',
  },
  {
    word: 'eloquent',
    meaningVi: 'hùng biện, lưu loát',
    exampleEn: 'Her eloquent words silenced the shadow warden.',
  },
  {
    word: 'meticulous',
    meaningVi: 'tỉ mỉ, cẩn trọng',
    exampleEn: 'Meticulous notes help you recall difficult idioms.',
  },
  {
    word: 'catalyst',
    meaningVi: 'chất xúc tác',
    exampleEn: 'Daily practice is the catalyst for real fluency.',
  },
  {
    word: 'versatile',
    meaningVi: 'linh hoạt, đa năng',
    exampleEn: 'A versatile knight adapts across all four skills.',
  },
];

function makeBountyChallenge(
  target: { word: string; meaningVi: string; exampleEn?: string },
  distractors: string[],
  idx: number
): Challenge {
  const options = [target.meaningVi];
  for (const d of distractors) {
    if (options.length >= 4) break;
    if (d && d !== target.meaningVi && !options.includes(d)) {
      options.push(d);
    }
  }
  const fallbackMeanings = ['bền bỉ, kiên cường', 'nhanh nhẹn, linh hoạt', 'bí ẩn, cổ xưa', 'rõ ràng, mạch lạc'];
  for (const fm of fallbackMeanings) {
    if (options.length >= 4) break;
    if (!options.includes(fm)) options.push(fm);
  }
  const shift = idx % 4;
  const rotated = options.map((_, i) => options[(i + shift) % options.length]);
  const correctIndex = rotated.indexOf(target.meaningVi);

  return {
    id: `bounty_q_${idx}_${target.word.toLowerCase().replace(/[^a-z0-9]/g, '')}`,
    skill: 'reading',
    focusWord: target.word,
    focusMeaningVi: target.meaningVi,
    exampleEn: target.exampleEn || `Master the word "${target.word}" to claim the Golden Bounty!`,
    passage: `Golden Aura Target: "${target.word}" — ${
      target.exampleEn || `The scholar recalled "${target.word}" right before forgetting it.`
    }`,
    clueSubstring: target.word,
    question: `Nghĩa phù hợp nhất của "${target.word}" là gì?`,
    options: rotated,
    correctIndex: correctIndex >= 0 ? correctIndex : 0,
    explanationVi: `"${target.word}" có nghĩa là "${target.meaningVi}".`,
  };
}

/**
 * Builds an immediately playable Golden Bounty Hunt Encounter from FSRS Sweet-Spot words (1.5x EXP & Shards).
 */
export function buildBountyHuntEncounter(
  store: FsrsMemoryStore,
  heroLevel: number,
  now?: Date | number
): EncounterNode {
  const summary = getFsrsMemorySummary(store, now);
  const candidates =
    summary.bountyConcepts.length >= 3
      ? summary.bountyConcepts
      : summary.bountyConcepts.concat(
          Object.values(store.cards).filter(
            (c) => !summary.bountyConcepts.some((b) => b.conceptId === c.conceptId)
          )
        );

  const selectedWords = candidates.slice(0, 6).map((c) => ({
    word: c.word,
    meaningVi: c.meaningVi,
    exampleEn: c.exampleEn,
  }));

  for (const fb of FALLBACK_BOUNTY_WORDS) {
    if (selectedWords.length >= 6) break;
    if (!selectedWords.some((w) => w.word.toLowerCase() === fb.word.toLowerCase())) {
      selectedWords.push(fb);
    }
  }

  const allMeanings = selectedWords.map((w) => w.meaningVi);
  const challenges = selectedWords.map((item, idx) =>
    makeBountyChallenge(
      item,
      allMeanings.filter((m) => m !== item.meaningVi),
      idx
    )
  );

  const safeLevel = Math.max(1, Math.floor(heroLevel || 1));

  return {
    id: `fsrs_bounty_hunt_${Date.now()}`,
    chapterId: 'clockwork',
    nameVi: 'Quái Hào Quang Vàng (FSRS Bounty)',
    subtitleEn: 'Sweet-Spot Memory Hunt · 1.5x EXP & Shards',
    kind: 'elite',
    sprite: 'shadow_sentinel',
    cefrLevel: safeLevel >= 12 ? 'B2' : safeLevel >= 6 ? 'B1' : 'A2',
    maxHp: Math.round(95 + safeLevel * 12),
    atk: Math.round(11 + safeLevel * 1.4),
    recommendedLevel: safeLevel,
    rewardXp: Math.round(80 + safeLevel * 8),
    rewardGold: Math.round(65 + safeLevel * 6),
    rewardShards: 4,
    lootPoolIds: [],
    isRepeatable: true,
    isAiGenerated: true,
    normalPool: challenges,
    heavyPool: challenges,
    parryPool: challenges.slice(0, 4),
    dodgePool: challenges.slice(0, 4),
    parryTimeSec: 15,
    dodgeTimeSec: 12,
    fsrsMonsterTier: 'bounty',
  };
}
