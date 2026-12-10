import type {
  DailyLearningActivity,
  HeroSaveState,
  LexiconEntry,
} from '../types/game';
import { getLocalDateKey } from './dailyQuests';
import { getMasteryRank } from './stats';

const MAX_STORED_ACTIVITY_DAYS = 180;

export interface ActivityDelta {
  wordsStudied: number;
  correctCount: number;
  wrongCount: number;
  sessionsCount?: number;
}

export interface HeatmapDayCell {
  dateKey: string;
  displayDateVi: string;
  wordsStudied: number;
  correctCount: number;
  wrongCount: number;
  sessionsCount: number;
  level: 0 | 1 | 2 | 3 | 4;
  isToday: boolean;
  isFuture: boolean;
}

export interface ActivityHeatmapData {
  weeks: HeatmapDayCell[][];
  monthLabels: Array<{ colIndex: number; label: string }>;
  totalStudiedInRange: number;
  activeDaysInRange: number;
}

export interface WeakWordStat {
  key: string;
  entry: LexiconEntry;
  wrongRatePct: number;
  totalAttempts: number;
}

export interface LearningOverviewStats {
  totalWords: number;
  masteredWords: number;
  currentStreak: number;
  longestStreak: number;
  totalCorrect: number;
  totalAttempts: number;
  accuracyPct: number;
}

const WEEKDAY_LABELS_VI = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'] as const;

function parseDateKeyLocal(dateKey: string): Date {
  const [y, m, d] = dateKey.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

function addDays(date: Date, deltaDays: number): Date {
  const next = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  next.setDate(next.getDate() + deltaDays);
  return next;
}

function formatDisplayDateVi(date: Date): string {
  const weekday = WEEKDAY_LABELS_VI[date.getDay()];
  const dd = String(date.getDate()).padStart(2, '0');
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const yyyy = date.getFullYear();
  return `${weekday}, ${dd}/${mm}/${yyyy}`;
}

export function getActivityIntensityLevel(wordsStudied: number): 0 | 1 | 2 | 3 | 4 {
  if (wordsStudied <= 0) return 0;
  if (wordsStudied <= 4) return 1;
  if (wordsStudied <= 11) return 2;
  if (wordsStudied <= 24) return 3;
  return 4;
}

/**
 * Cộng dồn số lượt học và số câu đúng/sai vào nhật ký theo ngày (YYYY-MM-DD).
 */
export function recordDailyLearningActivity(
  prevActivity: Record<string, DailyLearningActivity> | undefined,
  delta: ActivityDelta,
  dateKey: string = getLocalDateKey()
): Record<string, DailyLearningActivity> {
  const safeWords = Math.max(0, Math.round(delta.wordsStudied));
  const safeCorrect = Math.max(0, Math.round(delta.correctCount));
  const safeWrong = Math.max(0, Math.round(delta.wrongCount));
  const safeSessions = Math.max(0, Math.round(delta.sessionsCount ?? 0));

  if (safeWords === 0 && safeCorrect === 0 && safeWrong === 0 && safeSessions === 0) {
    return prevActivity ? { ...prevActivity } : {};
  }

  const next: Record<string, DailyLearningActivity> = {
    ...(prevActivity ?? {}),
  };

  const current = next[dateKey] ?? {
    wordsStudied: 0,
    correctCount: 0,
    wrongCount: 0,
    sessionsCount: 0,
  };

  next[dateKey] = {
    wordsStudied: current.wordsStudied + safeWords,
    correctCount: current.correctCount + safeCorrect,
    wrongCount: current.wrongCount + safeWrong,
    sessionsCount: current.sessionsCount + safeSessions,
  };

  // Giữ tối đa 180 ngày gần nhất để localStorage gọn nhẹ
  const keys = Object.keys(next).sort();
  if (keys.length > MAX_STORED_ACTIVITY_DAYS) {
    const excess = keys.length - MAX_STORED_ACTIVITY_DAYS;
    for (let i = 0; i < excess; i += 1) {
      delete next[keys[i]];
    }
  }

  return next;
}

/**
 * Tổng hợp bản đồ hoạt động theo ngày, tự động bổ sung dữ liệu nền từ `hero.lexicon`
 * cho những người chơi đã có tiến độ trước khi bật tính năng Analytics.
 */
export function getEffectiveLearningActivity(
  hero: HeroSaveState
): Record<string, DailyLearningActivity> {
  const result: Record<string, DailyLearningActivity> = {};
  const recorded = hero.learningActivity ?? {};

  for (const [dateKey, entry] of Object.entries(recorded)) {
    if (!entry) continue;
    result[dateKey] = {
      wordsStudied: Math.max(0, Number(entry.wordsStudied) || 0),
      correctCount: Math.max(0, Number(entry.correctCount) || 0),
      wrongCount: Math.max(0, Number(entry.wrongCount) || 0),
      sessionsCount: Math.max(0, Number(entry.sessionsCount) || 0),
    };
  }

  // Bổ sung fallback nhẹ từ mốc lastSeenAt của lexicon cho những ngày chưa có bản ghi
  const inferredByDay: Record<string, DailyLearningActivity> = {};
  for (const entry of Object.values(hero.lexicon)) {
    if (!entry?.lastSeenAt || !Number.isFinite(entry.lastSeenAt)) continue;
    const key = getLocalDateKey(new Date(entry.lastSeenAt));
    if (result[key]) continue;

    const prev = inferredByDay[key] ?? {
      wordsStudied: 0,
      correctCount: 0,
      wrongCount: 0,
      sessionsCount: 1,
    };
    const attempts = Math.max(1, entry.correctCount + entry.wrongCount);
    inferredByDay[key] = {
      wordsStudied: prev.wordsStudied + attempts,
      correctCount: prev.correctCount + entry.correctCount,
      wrongCount: prev.wrongCount + entry.wrongCount,
      sessionsCount: prev.sessionsCount,
    };
  }

  for (const [key, value] of Object.entries(inferredByDay)) {
    result[key] = value;
  }

  return result;
}

/**
 * Tính chuỗi ngày học liên tiếp (Current Streak & Longest Streak).
 */
export function computeStudyStreak(
  activityMap: Record<string, DailyLearningActivity>,
  today: Date = new Date()
): { currentStreak: number; longestStreak: number } {
  const activeKeys = Object.entries(activityMap)
    .filter(([, record]) => (record?.wordsStudied ?? 0) > 0)
    .map(([key]) => key)
    .sort();

  if (activeKeys.length === 0) {
    return { currentStreak: 0, longestStreak: 0 };
  }

  const activeSet = new Set(activeKeys);
  const todayStart = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  const todayKey = getLocalDateKey(todayStart);
  const yesterdayDate = addDays(todayStart, -1);
  const yesterdayKey = getLocalDateKey(yesterdayDate);

  let currentStreak = 0;
  let cursor: Date | null = null;
  if (activeSet.has(todayKey)) {
    cursor = todayStart;
  } else if (activeSet.has(yesterdayKey)) {
    cursor = yesterdayDate;
  }

  while (cursor && activeSet.has(getLocalDateKey(cursor))) {
    currentStreak += 1;
    cursor = addDays(cursor, -1);
  }

  let longestStreak = 0;
  let run = 0;
  let prevDate: Date | null = null;
  for (const key of activeKeys) {
    const currentDate = parseDateKeyLocal(key);
    if (prevDate) {
      const expectedNext = getLocalDateKey(addDays(prevDate, 1));
      run = key === expectedNext ? run + 1 : 1;
    } else {
      run = 1;
    }
    if (run > longestStreak) {
      longestStreak = run;
    }
    prevDate = currentDate;
  }

  return { currentStreak, longestStreak };
}

/**
 * Tính các chỉ số tổng quan cho 3 thẻ KPI chính trong Learning Analytics Modal.
 */
export function computeLearningOverview(
  hero: HeroSaveState,
  today: Date = new Date()
): LearningOverviewStats {
  const lexiconValues = Object.values(hero.lexicon);
  const totalWords = lexiconValues.length;
  const masteredWords = lexiconValues.filter(
    (entry) => getMasteryRank(entry.correctCount, entry.wrongCount) === 'gold'
  ).length;

  let totalCorrect = 0;
  let totalWrong = 0;
  for (const entry of lexiconValues) {
    totalCorrect += Math.max(0, entry.correctCount || 0);
    totalWrong += Math.max(0, entry.wrongCount || 0);
  }

  let totalAttempts = totalCorrect + totalWrong;
  if (totalAttempts === 0) {
    const { telemetry } = hero;
    totalCorrect =
      telemetry.listening.correct +
      telemetry.reading.correct +
      telemetry.writing.correct;
    totalAttempts =
      telemetry.listening.total +
      telemetry.reading.total +
      telemetry.writing.total;
  }

  const accuracyPct =
    totalAttempts > 0 ? Math.round((totalCorrect / totalAttempts) * 100) : 0;

  const activityMap = getEffectiveLearningActivity(hero);
  const { currentStreak, longestStreak } = computeStudyStreak(activityMap, today);

  return {
    totalWords,
    masteredWords,
    currentStreak,
    longestStreak,
    totalCorrect,
    totalAttempts,
    accuracyPct,
  };
}

/**
 * Xây dựng lưới Biểu Đồ Nhiệt 12 tuần gần nhất (kiểu GitHub contribution graph, T2 -> CN).
 */
export function buildActivityHeatmap(
  activityMap: Record<string, DailyLearningActivity>,
  weekCount = 12,
  today: Date = new Date()
): ActivityHeatmapData {
  const todayStart = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  const todayKey = getLocalDateKey(todayStart);

  // Thứ 2 = 0 ... Chủ nhật = 6
  const todayMonIndex = (todayStart.getDay() + 6) % 7;
  const currentWeekMonday = addDays(todayStart, -todayMonIndex);
  const startMonday = addDays(currentWeekMonday, -(weekCount - 1) * 7);

  const weeks: HeatmapDayCell[][] = [];
  const monthLabels: Array<{ colIndex: number; label: string }> = [];
  let lastMonthLabeled = -1;
  let totalStudiedInRange = 0;
  let activeDaysInRange = 0;

  for (let w = 0; w < weekCount; w += 1) {
    const col: HeatmapDayCell[] = [];
    const colStartDate = addDays(startMonday, w * 7);
    const colMonth = colStartDate.getMonth();

    if (colMonth !== lastMonthLabeled) {
      monthLabels.push({ colIndex: w, label: `Th${colMonth + 1}` });
      lastMonthLabeled = colMonth;
    }

    for (let d = 0; d < 7; d += 1) {
      const cellDate = addDays(startMonday, w * 7 + d);
      const dateKey = getLocalDateKey(cellDate);
      const isFuture = cellDate.getTime() > todayStart.getTime();
      const record = !isFuture ? activityMap[dateKey] : undefined;
      const wordsStudied = record?.wordsStudied ?? 0;

      if (!isFuture && wordsStudied > 0) {
        totalStudiedInRange += wordsStudied;
        activeDaysInRange += 1;
      }

      col.push({
        dateKey,
        displayDateVi: formatDisplayDateVi(cellDate),
        wordsStudied,
        correctCount: record?.correctCount ?? 0,
        wrongCount: record?.wrongCount ?? 0,
        sessionsCount: record?.sessionsCount ?? 0,
        level: isFuture ? 0 : getActivityIntensityLevel(wordsStudied),
        isToday: dateKey === todayKey,
        isFuture,
      });
    }

    weeks.push(col);
  }

  return {
    weeks,
    monthLabels,
    totalStudiedInRange,
    activeDaysInRange,
  };
}

/**
 * Lấy Top N từ có tỷ lệ trả lời sai cao nhất trong `hero.lexicon`.
 */
export function getTopWeakWords(
  lexicon: Record<string, LexiconEntry>,
  limit = 5
): WeakWordStat[] {
  return Object.entries(lexicon)
    .filter(([, entry]) => entry && entry.wrongCount > 0)
    .map(([key, entry]) => {
      const totalAttempts = Math.max(1, entry.correctCount + entry.wrongCount);
      const wrongRate = entry.wrongCount / totalAttempts;
      return {
        key,
        entry,
        wrongRate,
        wrongRatePct: Math.round(wrongRate * 100),
        totalAttempts,
      };
    })
    .sort((a, b) => {
      if (b.wrongRate !== a.wrongRate) return b.wrongRate - a.wrongRate;
      if (b.entry.wrongCount !== a.entry.wrongCount) {
        return b.entry.wrongCount - a.entry.wrongCount;
      }
      return b.entry.lastSeenAt - a.entry.lastSeenAt;
    })
    .slice(0, limit)
    .map(({ key, entry, wrongRatePct, totalAttempts }) => ({
      key,
      entry,
      wrongRatePct,
      totalAttempts,
    }));
}
