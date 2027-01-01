import type { StorageLike } from './desktopRuntime';

export const DAILY_LOOP_STORAGE_KEY = 'lexiquest_daily_loop_v1';
export const DAILY_LOOP_MAX_POINTS = 100;

export type DailyLoopActivityId =
  | 'battle_win'
  | 'fsrs_purify'
  | 'fluency_blitz'
  | 'endgame_clear'
  | 'ai_or_extension';

export const DAILY_LOOP_POINTS_MAP: Record<DailyLoopActivityId, number> = {
  battle_win: 25,
  fsrs_purify: 20,
  fluency_blitz: 20,
  endgame_clear: 25,
  ai_or_extension: 15,
};

export interface DailyLoopMilestoneReward {
  threshold: 30 | 65 | 100;
  gold: number;
  shards: number;
  summonTickets: number;
  labelVi: string;
  labelEn: string;
}

export const DAILY_LOOP_MILESTONES: readonly DailyLoopMilestoneReward[] = [
  {
    threshold: 30,
    gold: 120,
    shards: 3,
    summonTickets: 0,
    labelVi: 'Rương Khởi Động',
    labelEn: 'Warm-Up Chest',
  },
  {
    threshold: 65,
    gold: 220,
    shards: 6,
    summonTickets: 1,
    labelVi: 'Rương Tinh Anh',
    labelEn: 'Focus Chest',
  },
  {
    threshold: 100,
    gold: 400,
    shards: 10,
    summonTickets: 2,
    labelVi: 'Rương Hoàn Hảo',
    labelEn: 'Mastery Chest',
  },
];

export interface DailyLoopState {
  dateKey: string; // local YYYY-MM-DD
  points: number; // 0..100
  claimedMilestones: number[];
  activityCounts: Partial<Record<DailyLoopActivityId, number>>;
  fsrsReviewBuffer: number; // 0..2, grants fsrs_purify on every 3rd review
}

export function getDailyLoopDateKey(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function createDailyLoopState(
  dateKey: string = getDailyLoopDateKey()
): DailyLoopState {
  return {
    dateKey,
    points: 0,
    claimedMilestones: [],
    activityCounts: {},
    fsrsReviewBuffer: 0,
  };
}

export function normalizeDailyLoopState(
  raw: unknown,
  todayKey: string = getDailyLoopDateKey()
): DailyLoopState {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return createDailyLoopState(todayKey);
  }
  const obj = raw as Record<string, unknown>;
  if (obj.dateKey !== todayKey) {
    return createDailyLoopState(todayKey);
  }

  const points =
    typeof obj.points === 'number' && Number.isFinite(obj.points)
      ? Math.max(0, Math.min(DAILY_LOOP_MAX_POINTS, Math.round(obj.points)))
      : 0;
  const claimedSet = new Set<number>();
  if (Array.isArray(obj.claimedMilestones)) {
    for (const m of obj.claimedMilestones) {
      if (m === 30 || m === 65 || m === 100) claimedSet.add(m);
    }
  }
  const activityCounts: Partial<Record<DailyLoopActivityId, number>> = {};
  if (obj.activityCounts && typeof obj.activityCounts === 'object' && !Array.isArray(obj.activityCounts)) {
    for (const [key, count] of Object.entries(obj.activityCounts as Record<string, unknown>)) {
      if (
        key in DAILY_LOOP_POINTS_MAP &&
        typeof count === 'number' &&
        Number.isFinite(count) &&
        count >= 0
      ) {
        activityCounts[key as DailyLoopActivityId] = Math.floor(count);
      }
    }
  }
  const fsrsReviewBuffer =
    typeof obj.fsrsReviewBuffer === 'number' &&
    Number.isFinite(obj.fsrsReviewBuffer) &&
    obj.fsrsReviewBuffer >= 0
      ? Math.floor(obj.fsrsReviewBuffer) % 3
      : 0;

  return {
    dateKey: todayKey,
    points,
    claimedMilestones: Array.from(claimedSet).sort((a, b) => a - b),
    activityCounts,
    fsrsReviewBuffer,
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

export function loadDailyLoopState(
  storage?: StorageLike | null,
  todayKey: string = getDailyLoopDateKey()
): DailyLoopState {
  const target = resolveStorage(storage);
  if (!target) return createDailyLoopState(todayKey);
  try {
    const raw = target.getItem(DAILY_LOOP_STORAGE_KEY);
    if (!raw) return createDailyLoopState(todayKey);
    return normalizeDailyLoopState(JSON.parse(raw), todayKey);
  } catch {
    return createDailyLoopState(todayKey);
  }
}

export function saveDailyLoopState(
  state: DailyLoopState,
  storage?: StorageLike | null
): void {
  const target = resolveStorage(storage);
  if (!target || typeof target.setItem !== 'function') return;
  try {
    target.setItem(DAILY_LOOP_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage errors
  }
}

/**
 * Adds activity points toward the unified 0..100 Daily Progress Bar (15–20 minute loop).
 */
export function recordDailyLoopActivity(
  state: DailyLoopState,
  activity: DailyLoopActivityId,
  todayKey: string = getDailyLoopDateKey()
): {
  nextState: DailyLoopState;
  pointsAdded: number;
  reachedMilestones: number[];
} {
  const base = normalizeDailyLoopState(state, todayKey);
  const rawDelta = DAILY_LOOP_POINTS_MAP[activity] ?? 0;
  const nextPoints = Math.min(DAILY_LOOP_MAX_POINTS, base.points + rawDelta);
  const pointsAdded = nextPoints - base.points;

  const reachedMilestones = DAILY_LOOP_MILESTONES.filter(
    (m) => base.points < m.threshold && nextPoints >= m.threshold
  ).map((m) => m.threshold);

  return {
    nextState: {
      ...base,
      points: nextPoints,
      activityCounts: {
        ...base.activityCounts,
        [activity]: (base.activityCounts[activity] ?? 0) + 1,
      },
    },
    pointsAdded,
    reachedMilestones,
  };
}

/**
 * Adds arbitrary bonus points (e.g. from Deduction Savant affix) clamped strictly to [0, 100].
 */
export function addBonusDailyLoopPoints(
  state: DailyLoopState,
  bonusPoints: number,
  todayKey: string = getDailyLoopDateKey()
): {
  nextState: DailyLoopState;
  pointsAdded: number;
  reachedMilestones: number[];
} {
  const base = normalizeDailyLoopState(state, todayKey);
  const safeBonus =
    typeof bonusPoints === 'number' && Number.isFinite(bonusPoints) && bonusPoints > 0
      ? Math.round(bonusPoints)
      : 0;
  const nextPoints = Math.min(DAILY_LOOP_MAX_POINTS, base.points + safeBonus);
  const pointsAdded = nextPoints - base.points;

  const reachedMilestones = DAILY_LOOP_MILESTONES.filter(
    (m) => base.points < m.threshold && nextPoints >= m.threshold
  ).map((m) => m.threshold);

  return {
    nextState: {
      ...base,
      points: nextPoints,
    },
    pointsAdded,
    reachedMilestones,
  };
}

/**
 * Accumulates individual FSRS reviews/purifications and awards `fsrs_purify` (+20) every 3 cards.
 */
export function recordFsrsReviewTick(
  state: DailyLoopState,
  count = 1,
  todayKey: string = getDailyLoopDateKey()
): {
  nextState: DailyLoopState;
  awardedCount: number;
  pointsAdded: number;
} {
  let current = normalizeDailyLoopState(state, todayKey);
  const totalBuffer = current.fsrsReviewBuffer + Math.max(0, Math.floor(count));
  const awardedCount = Math.floor(totalBuffer / 3);
  const remainder = totalBuffer % 3;
  let pointsAdded = 0;

  current = {
    ...current,
    fsrsReviewBuffer: remainder,
  };

  for (let i = 0; i < awardedCount; i += 1) {
    const res = recordDailyLoopActivity(current, 'fsrs_purify', todayKey);
    current = res.nextState;
    pointsAdded += res.pointsAdded;
  }

  return {
    nextState: current,
    awardedCount,
    pointsAdded,
  };
}

/**
 * Claims a Daily Loop milestone chest (30 / 65 / 100). Prevents double-claiming on the same date.
 */
export function claimDailyLoopMilestone(
  state: DailyLoopState,
  threshold: 30 | 65 | 100,
  todayKey: string = getDailyLoopDateKey()
): {
  ok: boolean;
  error?: string;
  nextState: DailyLoopState;
  reward?: DailyLoopMilestoneReward;
} {
  const base = normalizeDailyLoopState(state, todayKey);
  const milestone = DAILY_LOOP_MILESTONES.find((m) => m.threshold === threshold);
  if (!milestone) {
    return { ok: false, error: 'Mốc thưởng không hợp lệ.', nextState: base };
  }
  if (base.claimedMilestones.includes(threshold)) {
    return {
      ok: false,
      error: 'Bạn đã nhận rương thưởng này hôm nay rồi.',
      nextState: base,
    };
  }
  if (base.points < threshold) {
    return {
      ok: false,
      error: `Cần đạt ${threshold} điểm tiến độ hôm nay (hiện có ${base.points}/100).`,
      nextState: base,
    };
  }

  return {
    ok: true,
    nextState: {
      ...base,
      claimedMilestones: [...base.claimedMilestones, threshold].sort((a, b) => a - b),
    },
    reward: milestone,
  };
}
