import type { StorageLike } from './desktopRuntime';

export const PARALLEL_ELO_STORAGE_KEY = 'lexiquest_parallel_elo_v1';
export const INITIAL_PARALLEL_ELO = 1000;
const MIN_ELO = 400;
const MAX_ELO = 2600;

export type ChallengeTierId = 'standard' | 'focused' | 'master';

export interface ChallengeTierConfig {
  id: ChallengeTierId;
  labelVi: string;
  labelEn: string;
  descVi: string;
  descEn: string;
  rewardMultiplier: number;
  bonusPct: number;
  minRecommendedRating: number;
  difficultyOffset: number;
}

export const CHALLENGE_TIERS: Record<ChallengeTierId, ChallengeTierConfig> = {
  standard: {
    id: 'standard',
    labelVi: 'Tiêu Chuẩn',
    labelEn: 'Standard',
    descVi: 'Nhịp độ mặc định · 1.0× Vàng & EXP · không đổi chỉ số đồ',
    descEn: 'Default pace · 1.0× Gold & EXP · gear stats untouched',
    rewardMultiplier: 1.0,
    bonusPct: 0,
    minRecommendedRating: 0,
    difficultyOffset: 0,
  },
  focused: {
    id: 'focused',
    labelVi: 'Tập Trung',
    labelEn: 'Focused',
    descVi: 'Câu hỏi khó hơn theo Elo · +15% Vàng & EXP · minh bạch 100%',
    descEn: 'Harder Elo-matched prompts · +15% Gold & EXP · 100% transparent',
    rewardMultiplier: 1.15,
    bonusPct: 15,
    minRecommendedRating: 1150,
    difficultyOffset: 100,
  },
  master: {
    id: 'master',
    labelVi: 'Tinh Anh',
    labelEn: 'Master',
    descVi: 'Thử thách cao nhất theo Elo · +30% Vàng & EXP · giữ nguyên đồ',
    descEn: 'Highest Elo-matched challenge · +30% Gold & EXP · gear untouched',
    rewardMultiplier: 1.3,
    bonusPct: 30,
    minRecommendedRating: 1400,
    difficultyOffset: 220,
  },
};

export interface ParallelEloState {
  ratingEven: number;
  ratingOdd: number;
  turnCount: number;
  effectiveRating: number;
  selectedTier: ChallengeTierId;
}

function clampElo(val: number): number {
  if (!Number.isFinite(val)) return INITIAL_PARALLEL_ELO;
  return Math.max(MIN_ELO, Math.min(MAX_ELO, Math.round(val)));
}

function isValidTier(value: unknown): value is ChallengeTierId {
  return value === 'standard' || value === 'focused' || value === 'master';
}

export function createInitialParallelElo(): ParallelEloState {
  return {
    ratingEven: INITIAL_PARALLEL_ELO,
    ratingOdd: INITIAL_PARALLEL_ELO,
    turnCount: 0,
    effectiveRating: INITIAL_PARALLEL_ELO,
    selectedTier: 'standard',
  };
}

export function normalizeParallelEloState(raw: unknown): ParallelEloState {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return createInitialParallelElo();
  }
  const obj = raw as Record<string, unknown>;
  const ratingEven =
    typeof obj.ratingEven === 'number' ? clampElo(obj.ratingEven) : INITIAL_PARALLEL_ELO;
  const ratingOdd =
    typeof obj.ratingOdd === 'number' ? clampElo(obj.ratingOdd) : INITIAL_PARALLEL_ELO;
  const turnCount =
    typeof obj.turnCount === 'number' && Number.isFinite(obj.turnCount) && obj.turnCount >= 0
      ? Math.floor(obj.turnCount)
      : 0;
  const selectedTier: ChallengeTierId = isValidTier(obj.selectedTier)
    ? obj.selectedTier
    : 'standard';

  return {
    ratingEven,
    ratingOdd,
    turnCount,
    effectiveRating: Math.round((ratingEven + ratingOdd) / 2),
    selectedTier,
  };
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

export function loadParallelEloState(storage?: StorageLike | null): ParallelEloState {
  const target = resolveStorage(storage);
  if (!target) return createInitialParallelElo();
  try {
    const raw = target.getItem(PARALLEL_ELO_STORAGE_KEY);
    if (!raw) return createInitialParallelElo();
    return normalizeParallelEloState(JSON.parse(raw));
  } catch {
    return createInitialParallelElo();
  }
}

export function saveParallelEloState(
  state: ParallelEloState,
  storage?: StorageLike | null
): void {
  const target = resolveStorage(storage);
  if (!target || typeof target.setItem !== 'function') return;
  try {
    target.setItem(PARALLEL_ELO_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors
  }
}

/**
 * Parallel Elo algorithm to prevent variance inflation:
 * - Even turns (0, 2, 4, ...) update ONLY `ratingEven`
 * - Odd turns (1, 3, 5, ...) update ONLY `ratingOdd`
 * - Displays their arithmetic mean as `effectiveRating`
 * NEVER modifies or secretly nerfs player equipment stats.
 */
export function updateParallelElo(
  state: ParallelEloState,
  input: {
    questionDifficulty: number;
    isCorrect: boolean;
    responseMs: number;
  }
): ParallelEloState {
  const isEvenTurn = state.turnCount % 2 === 0;
  const activeRating = isEvenTurn ? state.ratingEven : state.ratingOdd;
  const safeDifficulty = Number.isFinite(input.questionDifficulty)
    ? input.questionDifficulty
    : INITIAL_PARALLEL_ELO;

  const expected = 1 / (1 + Math.pow(10, (safeDifficulty - activeRating) / 400));
  const actual = input.isCorrect ? 1 : 0;
  const fastCorrect =
    input.isCorrect &&
    Number.isFinite(input.responseMs) &&
    input.responseMs > 0 &&
    input.responseMs <= 3500;
  const kFactor = fastCorrect ? 28 : 24;

  const updatedRating = clampElo(activeRating + kFactor * (actual - expected));
  const nextEven = isEvenTurn ? updatedRating : state.ratingEven;
  const nextOdd = isEvenTurn ? state.ratingOdd : updatedRating;

  return {
    ...state,
    ratingEven: nextEven,
    ratingOdd: nextOdd,
    turnCount: state.turnCount + 1,
    effectiveRating: Math.round((nextEven + nextOdd) / 2),
  };
}

export function getRecommendedChallengeTier(
  effectiveRating: number
): ChallengeTierId {
  const safeRating = Number.isFinite(effectiveRating)
    ? effectiveRating
    : INITIAL_PARALLEL_ELO;
  if (safeRating >= CHALLENGE_TIERS.master.minRecommendedRating) {
    return 'master';
  }
  if (safeRating >= CHALLENGE_TIERS.focused.minRecommendedRating) {
    return 'focused';
  }
  return 'standard';
}

export function setSelectedChallengeTier(
  state: ParallelEloState,
  tier: ChallengeTierId
): ParallelEloState {
  return {
    ...state,
    selectedTier: isValidTier(tier) ? tier : 'standard',
  };
}
