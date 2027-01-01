import {
  CELESTIAL_BRUSH_OFFLINE_CHARS,
  CELESTIAL_BRUSH_OFFLINE_MAP,
  type CelestialBrushEffectType,
  type HanziStrokeData,
} from '../data/celestialBrushOfflineChars';
import type { StorageLike } from './desktopRuntime';

export const CELESTIAL_BRUSH_CACHE_KEY = 'lexiquest_brush_char_cache_v1';
export const CELESTIAL_BRUSH_CACHE_MAX_ENTRIES = 60;
export const MAX_INK_BOTTLES = 3;
export const INITIAL_INK_BOTTLES = 2;
export const HANZI_CDN_BASE = 'https://cdn.jsdelivr.net/npm/hanzi-writer-data@2.0';

export interface InkBottleState {
  current: number; // 0..3
  max: number; // 3
  turnChargeProgress: number; // 0..1 (recharges +1 on 2nd accurate turn)
}

export type StrokeDataLoadSource =
  | 'offline_builtin'
  | 'local_cache'
  | 'cdn_lazy'
  | 'offline_fallback';

export interface StrokeDataLoadResult {
  char: string;
  requestedChar: string;
  data: HanziStrokeData;
  source: StrokeDataLoadSource;
  fallbackUsed: boolean;
}

export interface CelestialBrushCacheEntry {
  data: HanziStrokeData;
  lastUsedAt: number;
}

export type CelestialBrushCacheStore = Record<string, CelestialBrushCacheEntry>;

export interface ScoreCelestialBrushInput {
  char?: string;
  effectType?: CelestialBrushEffectType;
  totalStrokes: number;
  mistakes: number;
  durationMs?: number;
  usedOutlineHint?: boolean;
}

export interface CelestialBrushScoreResult {
  accuracy: number; // 0..100
  perfectSeal: boolean;
  damageMultiplier: number;
  extraLockBreaks: number;
  effectType: CelestialBrushEffectType;
  grade: 'S' | 'A' | 'B' | 'C';
}

function clamp(val: number, min: number, max: number): number {
  if (!Number.isFinite(val)) return min;
  return Math.max(min, Math.min(max, val));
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

/* =========================================================================
 * 1. Ink Bottle Management
 * ========================================================================= */

export function createInitialInkBottleState(
  initial = INITIAL_INK_BOTTLES,
  max = MAX_INK_BOTTLES
): InkBottleState {
  const safeMax = Math.max(1, Math.floor(max));
  return {
    current: Math.round(clamp(initial, 0, safeMax)),
    max: safeMax,
    turnChargeProgress: 0,
  };
}

export function consumeInkBottle(
  state: InkBottleState,
  amount = 1
): {
  ok: boolean;
  nextState: InkBottleState;
} {
  const safeAmount = Math.max(1, Math.floor(amount));
  if (state.current < safeAmount) {
    return { ok: false, nextState: state };
  }
  return {
    ok: true,
    nextState: {
      ...state,
      current: Math.max(0, state.current - safeAmount),
    },
  };
}

export function refundInkBottle(
  state: InkBottleState,
  amount = 1
): InkBottleState {
  const safeAmount = Math.max(0, Math.floor(amount));
  return {
    ...state,
    current: Math.min(state.max, state.current + safeAmount),
  };
}

/**
 * Recharges Ink Bottles during battle:
 * - If player lands inside the Focus Sweet Spot (`inSweetSpot: true`), grants +1 bottle immediately.
 * - Otherwise accumulates progress: every 2 accurate turns restores +1 bottle (capped at `max = 3`).
 */
export function chargeInkOnAccurateTurn(
  state: InkBottleState,
  options: { inSweetSpot?: boolean } = {}
): {
  nextState: InkBottleState;
  gainedBottle: boolean;
} {
  if (state.current >= state.max) {
    return {
      nextState: {
        ...state,
        current: state.max,
        turnChargeProgress: 0,
      },
      gainedBottle: false,
    };
  }

  if (options.inSweetSpot) {
    return {
      nextState: {
        ...state,
        current: Math.min(state.max, state.current + 1),
        turnChargeProgress: 0,
      },
      gainedBottle: true,
    };
  }

  const nextProgress = state.turnChargeProgress + 1;
  if (nextProgress >= 2) {
    return {
      nextState: {
        ...state,
        current: Math.min(state.max, state.current + 1),
        turnChargeProgress: 0,
      },
      gainedBottle: true,
    };
  }

  return {
    nextState: {
      ...state,
      turnChargeProgress: nextProgress,
    },
    gainedBottle: false,
  };
}

/* =========================================================================
 * 2. Stroke Data Validation & LRU Cache
 * ========================================================================= */

export function isValidHanziStrokeData(raw: unknown): raw is HanziStrokeData {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return false;
  const obj = raw as Record<string, unknown>;
  if (!Array.isArray(obj.strokes) || !Array.isArray(obj.medians)) return false;
  if (obj.strokes.length === 0 || obj.strokes.length !== obj.medians.length) {
    return false;
  }
  for (let i = 0; i < obj.strokes.length; i += 1) {
    if (typeof obj.strokes[i] !== 'string' || !obj.strokes[i].trim()) {
      return false;
    }
    const median = obj.medians[i];
    if (!Array.isArray(median) || median.length === 0) {
      return false;
    }
  }
  return true;
}

export function loadBrushCacheStore(
  storage?: StorageLike | null
): CelestialBrushCacheStore {
  const target = resolveStorage(storage);
  if (!target) return {};
  try {
    const raw = target.getItem(CELESTIAL_BRUSH_CACHE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
    const cleaned: CelestialBrushCacheStore = {};
    for (const [ch, entry] of Object.entries(parsed as Record<string, unknown>)) {
      if (!ch || !entry || typeof entry !== 'object') continue;
      const item = entry as Record<string, unknown>;
      if (isValidHanziStrokeData(item.data)) {
        cleaned[ch] = {
          data: {
            strokes: item.data.strokes,
            medians: item.data.medians,
          },
          lastUsedAt:
            typeof item.lastUsedAt === 'number' && Number.isFinite(item.lastUsedAt)
              ? item.lastUsedAt
              : 0,
        };
      }
    }
    return cleaned;
  } catch {
    return {};
  }
}

export function saveBrushCacheStore(
  store: CelestialBrushCacheStore,
  storage?: StorageLike | null,
  maxEntries = CELESTIAL_BRUSH_CACHE_MAX_ENTRIES
): CelestialBrushCacheStore {
  const entries = Object.entries(store).sort(
    (a, b) => b[1].lastUsedAt - a[1].lastUsedAt
  );
  const prunedEntries = entries.slice(0, Math.max(1, maxEntries));
  const pruned: CelestialBrushCacheStore = Object.fromEntries(prunedEntries);

  const target = resolveStorage(storage);
  if (target && typeof target.setItem === 'function') {
    try {
      target.setItem(CELESTIAL_BRUSH_CACHE_KEY, JSON.stringify(pruned));
    } catch {
      // Ignore storage quota errors
    }
  }
  return pruned;
}

function pickFallbackOfflineChar(requestedChar: string): typeof CELESTIAL_BRUSH_OFFLINE_CHARS[number] {
  const code = requestedChar.codePointAt(0) ?? 0;
  return CELESTIAL_BRUSH_OFFLINE_CHARS[
    Math.abs(code) % CELESTIAL_BRUSH_OFFLINE_CHARS.length
  ];
}

export interface LoadStrokeDataOptions {
  storage?: StorageLike | null;
  fetchFn?: typeof fetch;
  now?: number;
  maxCacheEntries?: number;
  skipNetwork?: boolean;
}

/**
 * Hybrid Lazy Loader for single-character stroke data:
 * 1) Offline built-in 20-char pack (0 ms, 100% offline)
 * 2) LRU localStorage cache (`lexiquest_brush_char_cache_v1`, max 60 chars)
 * 3) Single-char CDN JSON fetch (`hanzi-writer-data@2.0/<char>.json`) -> validated -> cached
 * 4) Safe fallback to built-in offline character so UI never freezes
 */
export async function loadCharacterStrokeData(
  char: string,
  options: LoadStrokeDataOptions = {}
): Promise<StrokeDataLoadResult> {
  const requestedChar = String(char ?? '').trim().slice(0, 2) || '一';
  const primaryChar = Array.from(requestedChar)[0] ?? '一';
  const now = options.now ?? Date.now();
  const maxCache = options.maxCacheEntries ?? CELESTIAL_BRUSH_CACHE_MAX_ENTRIES;

  // 1. Offline built-in dictionary (0 ms)
  const builtIn = CELESTIAL_BRUSH_OFFLINE_MAP[primaryChar];
  if (builtIn) {
    return {
      char: builtIn.char,
      requestedChar: primaryChar,
      data: builtIn.strokeData,
      source: 'offline_builtin',
      fallbackUsed: false,
    };
  }

  // 2. LRU localStorage cache
  const cache = loadBrushCacheStore(options.storage);
  const cached = cache[primaryChar];
  if (cached && isValidHanziStrokeData(cached.data)) {
    cache[primaryChar] = { ...cached, lastUsedAt: now };
    saveBrushCacheStore(cache, options.storage, maxCache);
    return {
      char: primaryChar,
      requestedChar: primaryChar,
      data: cached.data,
      source: 'local_cache',
      fallbackUsed: false,
    };
  }

  // 3. Lazy single-char CDN fetch
  const fetcher =
    options.fetchFn ?? (typeof fetch === 'function' ? fetch : undefined);
  if (!options.skipNetwork && fetcher) {
    try {
      const url = `${HANZI_CDN_BASE}/${encodeURIComponent(primaryChar)}.json`;
      const response = await fetcher(url);
      if (response && response.ok) {
        const json = await response.json();
        if (isValidHanziStrokeData(json)) {
          const cleanData: HanziStrokeData = {
            strokes: json.strokes,
            medians: json.medians,
          };
          cache[primaryChar] = { data: cleanData, lastUsedAt: now };
          saveBrushCacheStore(cache, options.storage, maxCache);
          return {
            char: primaryChar,
            requestedChar: primaryChar,
            data: cleanData,
            source: 'cdn_lazy',
            fallbackUsed: false,
          };
        }
      }
    } catch {
      // Offline or fetch error -> fall through safely
    }
  }

  // 4. Safe offline fallback
  const fallback = pickFallbackOfflineChar(primaryChar);
  return {
    char: fallback.char,
    requestedChar: primaryChar,
    data: fallback.strokeData,
    source: 'offline_fallback',
    fallbackUsed: true,
  };
}

/* =========================================================================
 * 3. Scoring
 * ========================================================================= */

/**
 * Computes Celestial Brush seal accuracy, perfection flag, damage multiplier,
 * bonus lock breaks, and resolved elemental effect.
 */
export function scoreCelestialBrushResult(
  input: ScoreCelestialBrushInput
): CelestialBrushScoreResult {
  const totalStrokes = Math.max(1, Math.floor(input.totalStrokes || 1));
  const mistakes = Math.max(0, Math.floor(input.mistakes || 0));
  const usedOutlineHint = Boolean(input.usedOutlineHint);
  const resolvedEffect: CelestialBrushEffectType =
    input.effectType ??
    (input.char ? CELESTIAL_BRUSH_OFFLINE_MAP[input.char]?.effectType : undefined) ??
    'cleave';

  const penaltyPerMistake = 14;
  const hintPenalty = usedOutlineHint ? 8 : 0;
  const rawAcc = 100 - (mistakes * penaltyPerMistake) / Math.max(1, totalStrokes * 0.5) - hintPenalty;
  const accuracy = Math.round(clamp(rawAcc, 20, 100));

  const perfectSeal = mistakes === 0 && !usedOutlineHint && input.totalStrokes > 0;
  const grade: 'S' | 'A' | 'B' | 'C' = perfectSeal
    ? 'S'
    : accuracy >= 82
      ? 'A'
      : accuracy >= 62
        ? 'B'
        : 'C';

  const damageMultiplier = perfectSeal
    ? 1.55
    : grade === 'A'
      ? 1.35
      : grade === 'B'
        ? 1.15
        : 0.95;

  const extraLockBreaks =
    resolvedEffect === 'break_lock'
      ? perfectSeal
        ? 2
        : 1
      : perfectSeal
        ? 1
        : 0;

  return {
    accuracy,
    perfectSeal,
    damageMultiplier,
    extraLockBreaks,
    effectType: resolvedEffect,
    grade,
  };
}
