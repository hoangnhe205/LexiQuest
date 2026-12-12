import type {
  DailyLearningActivity,
  HeroSaveState,
  LearningSkillKey,
  LearningTelemetry,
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

// =============================================================================
// Đợt 25: Bản Đồ Năng Lực 4 Kỹ Năng (Radar), Heatmap 12 Tuần & Vá Lỗ Hổng
// =============================================================================

export const LEARNING_TELEMETRY_MAX_DAYS = 120;

export interface RecordLearningActivityParams {
  skill: LearningSkillKey;
  score: number;
  units?: number;
  date?: Date;
  incrementRoleplayCompleted?: boolean;
}

export interface ActivityHeatmapGridCell {
  dateKey: string;
  count: number;
  level: 0 | 1 | 2 | 3 | 4;
}

export interface StudyStreaksSummary {
  currentStreak: number;
  bestStreak: number;
  activeDaysLast30: number;
}

export type WeaknessTargetAction =
  | 'roleplay'
  | 'academic_reading'
  | 'battle_writing'
  | 'battle_listening'
  | 'cursed_review';

export interface WeakestSkillAction {
  weakestSkill: LearningSkillKey;
  score: number;
  reasonKey: string;
  targetAction: WeaknessTargetAction;
}

function clampSkillScore(val: unknown, fallback = 35): number {
  const num = Number(val);
  if (!Number.isFinite(num)) return fallback;
  return Math.max(0, Math.min(100, Math.round(num)));
}

export function formatDateKey(date: Date = new Date()): string {
  const yyyy = date.getFullYear();
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const dd = String(date.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

function trimDailyActivityMap(
  raw: Record<string, number>,
  maxDays = LEARNING_TELEMETRY_MAX_DAYS
): Record<string, number> {
  const validEntries = Object.entries(raw)
    .filter(
      ([k, v]) =>
        /^\d{4}-\d{2}-\d{2}$/.test(k) &&
        typeof v === 'number' &&
        Number.isFinite(v) &&
        v > 0
    )
    .map(([k, v]) => [k, Math.floor(v)] as const)
    .sort(([a], [b]) => a.localeCompare(b));

  const trimmed =
    validEntries.length > maxDays
      ? validEntries.slice(validEntries.length - maxDays)
      : validEntries;

  return Object.fromEntries(trimmed);
}

/**
 * Khởi tạo LearningTelemetry hợp lý từ tiến độ hiện có nếu save cũ chưa có trường này.
 */
export function createDefaultLearningTelemetry(
  heroLike?: Partial<HeroSaveState>
): LearningTelemetry {
  const t = heroLike?.telemetry;
  const listenBase =
    t && t.listening && t.listening.total > 0
      ? Math.round((t.listening.correct / t.listening.total) * 100)
      : 35;
  const readBase =
    t && t.reading && t.reading.total > 0
      ? Math.round((t.reading.correct / t.reading.total) * 100)
      : 40;
  const writeBase =
    t && t.writing && t.writing.total > 0
      ? Math.round(t.writing.totalScore / t.writing.total)
      : 32;

  const pronStats = heroLike?.pronunciationStats;
  const pronAvg =
    pronStats && pronStats.sessionsCompleted > 0
      ? Math.round(pronStats.totalScore / pronStats.sessionsCompleted)
      : 0;
  const speakTelemetryBase =
    t?.speaking && t.speaking.total > 0
      ? Math.round((t.speaking.correct / t.speaking.total) * 100)
      : 0;
  const roleplayBonus = Math.min(25, (heroLike?.roleplaySessionsCompleted ?? 0) * 6);
  const speakBase = Math.max(25, pronAvg, speakTelemetryBase, 28 + roleplayBonus);

  const seededActivity: Record<string, number> = {};
  if (heroLike?.learningActivity && typeof heroLike.learningActivity === 'object') {
    for (const [k, entry] of Object.entries(heroLike.learningActivity)) {
      const units = Math.max(
        0,
        Number(entry?.wordsStudied) || Number(entry?.sessionsCount) || 0
      );
      if (units > 0 && /^\d{4}-\d{2}-\d{2}$/.test(k)) {
        seededActivity[k] = Math.floor(units);
      }
    }
  }

  return {
    skills: {
      listening: clampSkillScore(listenBase, 35),
      speaking: clampSkillScore(speakBase, 30),
      reading: clampSkillScore(readBase, 40),
      writing: clampSkillScore(writeBase, 32),
    },
    dailyActivity: trimDailyActivityMap(seededActivity),
    roleplaySessionsCompleted: Math.max(
      0,
      Math.floor(heroLike?.roleplaySessionsCompleted ?? 0)
    ),
    lastUpdatedAt: undefined,
  };
}

export function normalizeLearningTelemetry(
  raw?: Partial<LearningTelemetry> | null,
  fallbackHero?: Partial<HeroSaveState>
): LearningTelemetry {
  const defaults = createDefaultLearningTelemetry(fallbackHero);
  if (!raw || typeof raw !== 'object') {
    return defaults;
  }

  const rawSkills = raw.skills && typeof raw.skills === 'object' ? raw.skills : undefined;
  const rawDaily =
    raw.dailyActivity && typeof raw.dailyActivity === 'object' && !Array.isArray(raw.dailyActivity)
      ? raw.dailyActivity
      : defaults.dailyActivity;

  return {
    skills: {
      listening: clampSkillScore(rawSkills?.listening, defaults.skills.listening),
      speaking: clampSkillScore(rawSkills?.speaking, defaults.skills.speaking),
      reading: clampSkillScore(rawSkills?.reading, defaults.skills.reading),
      writing: clampSkillScore(rawSkills?.writing, defaults.skills.writing),
    },
    dailyActivity: trimDailyActivityMap(rawDaily as Record<string, number>),
    roleplaySessionsCompleted:
      typeof raw.roleplaySessionsCompleted === 'number' &&
      Number.isFinite(raw.roleplaySessionsCompleted)
        ? Math.max(0, Math.floor(raw.roleplaySessionsCompleted))
        : defaults.roleplaySessionsCompleted,
    lastUpdatedAt:
      typeof raw.lastUpdatedAt === 'string' && raw.lastUpdatedAt.trim().length > 0
        ? raw.lastUpdatedAt
        : defaults.lastUpdatedAt,
  };
}

/**
 * Cập nhật điểm kỹ năng theo trung bình trượt có trọng số (EMA),
 * cộng dồn hoạt động theo ngày YYYY-MM-DD và cắt gọn giữ tối đa 120 ngày gần nhất.
 */
export function recordLearningActivity(
  telemetry: LearningTelemetry | undefined,
  params: RecordLearningActivityParams
): LearningTelemetry {
  const base = normalizeLearningTelemetry(telemetry);
  const {
    skill,
    score,
    units = 1,
    date = new Date(),
    incrementRoleplayCompleted = false,
  } = params;

  const clampedScore = clampSkillScore(score, base.skills[skill]);
  const prevSkill = base.skills[skill];
  const nextSkill = Math.max(
    0,
    Math.min(100, Math.round(prevSkill * 0.72 + clampedScore * 0.28))
  );

  const safeUnits =
    typeof units === 'number' && Number.isFinite(units)
      ? Math.max(0, Math.round(units))
      : 1;
  const dateKey = formatDateKey(date);

  const nextDaily: Record<string, number> = { ...base.dailyActivity };
  if (safeUnits > 0) {
    nextDaily[dateKey] = (nextDaily[dateKey] ?? 0) + safeUnits;
  }

  return {
    skills: {
      ...base.skills,
      [skill]: nextSkill,
    },
    dailyActivity: trimDailyActivityMap(nextDaily),
    roleplaySessionsCompleted:
      base.roleplaySessionsCompleted + (incrementRoleplayCompleted ? 1 : 0),
    lastUpdatedAt: date.toISOString(),
  };
}

export function getHeatmapCountLevel(count: number): 0 | 1 | 2 | 3 | 4 {
  if (!Number.isFinite(count) || count <= 0) return 0;
  if (count <= 2) return 1;
  if (count <= 5) return 2;
  if (count <= 10) return 3;
  return 4;
}

/**
 * Sinh lưới `weeks * 7` ngày (mặc định 84 ngày = 12 tuần) kết thúc tại `endDate`.
 */
export function buildActivityHeatmapGrid(
  dailyActivity: Record<string, number> | undefined,
  weeks = 12,
  endDate: Date = new Date()
): ActivityHeatmapGridCell[] {
  const safeWeeks = Math.max(1, Math.floor(weeks));
  const totalDays = safeWeeks * 7;
  const endDay = new Date(
    endDate.getFullYear(),
    endDate.getMonth(),
    endDate.getDate()
  );
  const startDay = addDays(endDay, -(totalDays - 1));
  const source = dailyActivity ?? {};

  const cells: ActivityHeatmapGridCell[] = [];
  for (let i = 0; i < totalDays; i += 1) {
    const d = addDays(startDay, i);
    const dateKey = formatDateKey(d);
    const rawCount = Number(source[dateKey] ?? 0);
    const count =
      Number.isFinite(rawCount) && rawCount > 0 ? Math.floor(rawCount) : 0;
    cells.push({
      dateKey,
      count,
      level: getHeatmapCountLevel(count),
    });
  }
  return cells;
}

/**
 * Tính chính xác `currentStreak`, `bestStreak` và `activeDaysLast30` từ map `dailyActivity`.
 */
export function computeStudyStreaks(
  dailyActivity: Record<string, number> | undefined,
  today: Date = new Date()
): StudyStreaksSummary {
  const todayStart = new Date(
    today.getFullYear(),
    today.getMonth(),
    today.getDate()
  );
  const todayKey = formatDateKey(todayStart);
  const yesterday = addDays(todayStart, -1);
  const yesterdayKey = formatDateKey(yesterday);
  const last30StartKey = formatDateKey(addDays(todayStart, -29));

  const activeKeys = Object.entries(dailyActivity ?? {})
    .filter(
      ([k, v]) =>
        /^\d{4}-\d{2}-\d{2}$/.test(k) &&
        typeof v === 'number' &&
        Number.isFinite(v) &&
        v > 0
    )
    .map(([k]) => k)
    .sort();

  if (activeKeys.length === 0) {
    return { currentStreak: 0, bestStreak: 0, activeDaysLast30: 0 };
  }

  const activeSet = new Set(activeKeys);

  let currentStreak = 0;
  let cursor: Date | null = null;
  if (activeSet.has(todayKey)) {
    cursor = todayStart;
  } else if (activeSet.has(yesterdayKey)) {
    cursor = yesterday;
  }
  while (cursor && activeSet.has(formatDateKey(cursor))) {
    currentStreak += 1;
    cursor = addDays(cursor, -1);
  }

  let bestStreak = 0;
  let run = 0;
  let prevDate: Date | null = null;
  for (const key of activeKeys) {
    const curDate = parseDateKeyLocal(key);
    if (prevDate) {
      const expectedNext = formatDateKey(addDays(prevDate, 1));
      run = key === expectedNext ? run + 1 : 1;
    } else {
      run = 1;
    }
    if (run > bestStreak) {
      bestStreak = run;
    }
    prevDate = curDate;
  }

  const activeDaysLast30 = activeKeys.filter(
    (k) => k >= last30StartKey && k <= todayKey
  ).length;

  return { currentStreak, bestStreak, activeDaysLast30 };
}

/**
 * Xác định kỹ năng thấp điểm nhất (hoặc ưu tiên nhắc ôn nếu cursedCount >= 5)
 * và trả về hành động điều hướng 1 chạm tương ứng.
 */
export function detectWeakestSkillAndAction(
  telemetry: LearningTelemetry | undefined,
  cursedCount: number
): WeakestSkillAction {
  const normalized = normalizeLearningTelemetry(telemetry);
  const order: LearningSkillKey[] = ['speaking', 'listening', 'reading', 'writing'];

  let weakestSkill: LearningSkillKey = order[0];
  let lowestScore = normalized.skills[weakestSkill];
  for (const skill of order) {
    const score = normalized.skills[skill];
    if (score < lowestScore) {
      lowestScore = score;
      weakestSkill = skill;
    }
  }

  if (cursedCount >= 5) {
    return {
      weakestSkill,
      score: lowestScore,
      reasonKey: 'analytics.patchReason.cursed',
      targetAction: 'cursed_review',
    };
  }

  const actionBySkill: Record<LearningSkillKey, WeaknessTargetAction> = {
    speaking: 'roleplay',
    reading: 'academic_reading',
    writing: 'battle_writing',
    listening: 'battle_listening',
  };

  return {
    weakestSkill,
    score: lowestScore,
    reasonKey: `analytics.patchReason.${weakestSkill}`,
    targetAction: actionBySkill[weakestSkill],
  };
}
