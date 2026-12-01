export interface SrsState {
  intervalDays: number;
  easeFactor: number;
  repetitions: number;
  nextReviewAt: number; // timestamp (ms)
  lastReviewedAt?: number;
}

export type SrsRating = 'again' | 'hard' | 'good' | 'easy';

const DAY_MS = 24 * 60 * 60 * 1000;

export function createInitialSrs(now = Date.now()): SrsState {
  return {
    intervalDays: 0,
    easeFactor: 2.5,
    repetitions: 0,
    nextReviewAt: now,
  };
}

export function calculateNextSrs(
  prev: SrsState | undefined,
  rating: SrsRating,
  now = Date.now()
): SrsState {
  const current = prev ?? createInitialSrs(now);
  let { intervalDays, easeFactor, repetitions } = current;

  if (rating === 'again') {
    repetitions = 0;
    intervalDays = 0;
    easeFactor = Math.max(1.3, easeFactor - 0.2);
    return {
      intervalDays,
      easeFactor: Number(easeFactor.toFixed(2)),
      repetitions,
      lastReviewedAt: now,
      nextReviewAt: now + 10 * 60 * 1000, // 10 phút sau ôn lại
    };
  }

  repetitions += 1;
  if (repetitions === 1) {
    intervalDays = rating === 'hard' ? 1 : rating === 'good' ? 1 : 3;
  } else if (repetitions === 2) {
    intervalDays = rating === 'hard' ? 2 : rating === 'good' ? 4 : 6;
  } else {
    const mult = rating === 'hard' ? 1.2 : rating === 'easy' ? 1.3 : 1.0;
    intervalDays = Math.max(1, Math.round(intervalDays * easeFactor * mult));
  }

  const efDelta = rating === 'hard' ? -0.15 : rating === 'easy' ? 0.15 : 0;
  easeFactor = Math.max(1.3, Math.min(3.0, easeFactor + efDelta));

  return {
    intervalDays,
    easeFactor: Number(easeFactor.toFixed(2)),
    repetitions,
    lastReviewedAt: now,
    nextReviewAt: now + intervalDays * DAY_MS,
  };
}

export function isDueForReview(srs: SrsState | undefined, now = Date.now()): boolean {
  if (!srs) return true;
  return srs.nextReviewAt <= now;
}

export function formatNextReviewVi(srs: SrsState | undefined, now = Date.now()): string {
  if (!srs || srs.nextReviewAt <= now) return 'Cần ôn ngay';
  const diffHours = Math.ceil((srs.nextReviewAt - now) / (60 * 60 * 1000));
  if (diffHours < 24) return `Sau ${diffHours} giờ`;
  const diffDays = Math.ceil(diffHours / 24);
  return `Sau ${diffDays} ngày`;
}