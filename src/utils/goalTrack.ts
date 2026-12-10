import type {
  GoalTrackDailyProgress,
  GoalTrackId,
  GoalTrackState,
  HeroSaveState,
} from '../types/game';
import { getLocalDateKey } from './dailyQuests';

export const GOAL_TRACK_TOTAL_DAYS = 30;
export const GOAL_TRACK_MILESTONES = [7, 14, 21, 30] as const;

export const GOAL_TRACK_DAILY_TARGETS = {
  battlesWon: 2,
  writingOrVoiceCount: 1,
  reviewOrAiDungeonCount: 1,
} as const;

export const GOAL_TRACK_DAILY_REWARD_GOLD = 80;
export const GOAL_TRACK_MILESTONE_REWARD = {
  summonTickets: 1,
  runeShards: 5,
} as const;

export interface GoalTrackDefinition {
  id: GoalTrackId;
  titleVi: string;
  shortLabelVi: string;
  cefrBadge: string;
  accentColor: string;
  summaryVi: string;
  focusTipsVi: string[];
}

export const GOAL_TRACKS: Record<GoalTrackId, GoalTrackDefinition> = {
  toeic: {
    id: 'toeic',
    titleVi: 'TOEIC 650+ (Công sở & Giao dịch)',
    shortLabelVi: 'TOEIC 650+',
    cefrBadge: 'A2 – B1',
    accentColor: '#f59e0b',
    summaryVi:
      'Rèn phản xạ nghe hiểu hội thoại công sở, đọc email thương mại và cụm động từ thực chiến trong 30 ngày.',
    focusTipsVi: [
      'Ưu tiên Ch.2 Chợ Đồng Hồ Cổ & Nghe điền từ',
      'Luyện Trọng Kích Viết câu giao dịch ngắn gọn',
      'Ôn Flashcard Blitz mỗi ngày giữ tốc độ đọc hiểu',
    ],
  },
  ielts: {
    id: 'ielts',
    titleVi: 'IELTS Band 7.0 (Học thuật & Lập luận)',
    shortLabelVi: 'IELTS Band 7.0',
    cefrBadge: 'B1 – B2',
    accentColor: '#a78bfa',
    summaryVi:
      'Nâng chuẩn viết câu phức, đảo ngữ, thành ngữ học thuật và phát âm rõ ràng qua Hô Chú Ngữ hàng ngày.',
    focusTipsVi: [
      'Chinh phục Ch.3 Thành Trì Hắc Diện Thạch & Câu điều kiện',
      'Dùng từ nối (however, although, therefore) trong Trọng Kích Viết',
      'Tạo Hầm Ngục AI theo chủ đề IELTS Reading/Writing',
    ],
  },
  it_interview: {
    id: 'it_interview',
    titleVi: 'Phỏng vấn IT (Kỹ thuật & Giao tiếp)',
    shortLabelVi: 'Phỏng vấn IT',
    cefrBadge: 'B1 – B2+',
    accentColor: '#38bdf8',
    summaryVi:
      'Làm chủ vốn từ chuyên ngành phần mềm, trình bày giải pháp rõ mạch lạc bằng tiếng Anh trong 30 ngày.',
    focusTipsVi: [
      'Dùng Hầm Ngục AI tạo bộ từ System Design / Behavioral',
      'Tập Hô Chú Ngữ (Voice Chant) tăng tự tin trả lời phỏng vấn',
      'Ôn lại từ hay sai bằng Flashcard Blitz mỗi tối',
    ],
  },
};

export const GOAL_TRACK_LIST: GoalTrackDefinition[] = [
  GOAL_TRACKS.toeic,
  GOAL_TRACKS.ielts,
  GOAL_TRACKS.it_interview,
];

export interface GoalTrackActivityDelta {
  battlesWon?: number;
  writingOrVoiceCount?: number;
  reviewOrAiDungeonCount?: number;
}

export function createEmptyDailyProgress(dateKey: string): GoalTrackDailyProgress {
  return {
    date: dateKey,
    battlesWon: 0,
    writingOrVoiceCount: 0,
    reviewOrAiDungeonCount: 0,
    claimed: false,
  };
}

/**
 * Khởi tạo lộ trình 30 ngày mới hoặc đổi mục tiêu (giữ lại tiến độ ngày/mốc nếu muốn).
 */
export function createGoalTrackState(
  trackId: GoalTrackId,
  dateKey: string = getLocalDateKey(),
  existing?: GoalTrackState | null
): GoalTrackState {
  if (existing) {
    const synced = ensureGoalTrackToday(existing, dateKey);
    return {
      ...synced,
      trackId,
    };
  }
  return {
    trackId,
    startedAt: dateKey,
    completedDays: [],
    dailyProgress: createEmptyDailyProgress(dateKey),
    claimedMilestones: [],
  };
}

/**
 * Chuẩn hóa dữ liệu goalTrack từ localStorage/Cloud Save (tương thích ngược).
 */
export function normalizeGoalTrackState(
  raw: unknown,
  fallbackDate: string = getLocalDateKey()
): GoalTrackState | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Partial<GoalTrackState>;
  const validTrackIds: GoalTrackId[] = ['toeic', 'ielts', 'it_interview'];
  if (!obj.trackId || !validTrackIds.includes(obj.trackId)) {
    return null;
  }

  const startedAt =
    typeof obj.startedAt === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(obj.startedAt)
      ? obj.startedAt
      : fallbackDate;

  const completedDays = Array.isArray(obj.completedDays)
    ? Array.from(
        new Set(
          obj.completedDays.filter(
            (d): d is string =>
              typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d)
          )
        )
      ).slice(0, GOAL_TRACK_TOTAL_DAYS)
    : [];

  const claimedMilestones = Array.isArray(obj.claimedMilestones)
    ? Array.from(
        new Set(
          obj.claimedMilestones.filter(
            (m): m is number =>
              typeof m === 'number' &&
              (GOAL_TRACK_MILESTONES as readonly number[]).includes(m)
          )
        )
      )
    : [];

  const rawDaily = obj.dailyProgress;
  const dailyDate =
    rawDaily &&
    typeof rawDaily.date === 'string' &&
    /^\d{4}-\d{2}-\d{2}$/.test(rawDaily.date)
      ? rawDaily.date
      : fallbackDate;

  const dailyProgress: GoalTrackDailyProgress = {
    date: dailyDate,
    battlesWon: Math.max(0, Math.floor(Number(rawDaily?.battlesWon ?? 0) || 0)),
    writingOrVoiceCount: Math.max(
      0,
      Math.floor(Number(rawDaily?.writingOrVoiceCount ?? 0) || 0)
    ),
    reviewOrAiDungeonCount: Math.max(
      0,
      Math.floor(Number(rawDaily?.reviewOrAiDungeonCount ?? 0) || 0)
    ),
    claimed: Boolean(rawDaily?.claimed),
  };

  return {
    trackId: obj.trackId,
    startedAt,
    completedDays,
    dailyProgress,
    claimedMilestones,
  };
}

/**
 * Đảm bảo dailyProgress luôn khớp ngày hiện tại; tự động reset khi sang ngày mới.
 */
export function ensureGoalTrackToday(
  state: GoalTrackState,
  dateKey: string = getLocalDateKey()
): GoalTrackState {
  if (state.dailyProgress.date === dateKey) {
    return state;
  }
  return {
    ...state,
    dailyProgress: createEmptyDailyProgress(dateKey),
  };
}

/**
 * Cộng tiến độ cho 3 nhiệm vụ hôm nay (tự reset nếu đã sang ngày mới).
 */
export function recordGoalTrackActivity(
  state: GoalTrackState | null | undefined,
  delta: GoalTrackActivityDelta,
  dateKey: string = getLocalDateKey()
): GoalTrackState | null {
  if (!state) return null;
  const synced = ensureGoalTrackToday(state, dateKey);
  const addBattles = Math.max(0, Math.floor(delta.battlesWon ?? 0));
  const addWriteVoice = Math.max(0, Math.floor(delta.writingOrVoiceCount ?? 0));
  const addReviewAi = Math.max(0, Math.floor(delta.reviewOrAiDungeonCount ?? 0));

  if (addBattles === 0 && addWriteVoice === 0 && addReviewAi === 0) {
    return synced;
  }

  return {
    ...synced,
    dailyProgress: {
      ...synced.dailyProgress,
      battlesWon: synced.dailyProgress.battlesWon + addBattles,
      writingOrVoiceCount:
        synced.dailyProgress.writingOrVoiceCount + addWriteVoice,
      reviewOrAiDungeonCount:
        synced.dailyProgress.reviewOrAiDungeonCount + addReviewAi,
    },
  };
}

/**
 * Đếm số nhiệm vụ hôm nay đã hoàn thành (0..3).
 */
export function getGoalTrackDailySummary(
  state: GoalTrackState,
  dateKey: string = getLocalDateKey()
): {
  synced: GoalTrackState;
  tasksCompleted: number;
  allCompleted: boolean;
  canClaimToday: boolean;
} {
  const synced = ensureGoalTrackToday(state, dateKey);
  const dp = synced.dailyProgress;
  let tasksCompleted = 0;
  if (dp.battlesWon >= GOAL_TRACK_DAILY_TARGETS.battlesWon) tasksCompleted += 1;
  if (dp.writingOrVoiceCount >= GOAL_TRACK_DAILY_TARGETS.writingOrVoiceCount) {
    tasksCompleted += 1;
  }
  if (
    dp.reviewOrAiDungeonCount >= GOAL_TRACK_DAILY_TARGETS.reviewOrAiDungeonCount
  ) {
    tasksCompleted += 1;
  }
  const allCompleted = tasksCompleted === 3;
  const canClaimToday = allCompleted && !dp.claimed;
  return { synced, tasksCompleted, allCompleted, canClaimToday };
}

/**
 * Nhận thưởng hoàn thành hôm nay (+80 Vàng) và đánh dấu hoàn thành ngày (tối đa 30 ngày).
 */
export function claimGoalTrackDailyReward(
  state: GoalTrackState,
  dateKey: string = getLocalDateKey()
): {
  claimed: boolean;
  goldReward: number;
  nextState: GoalTrackState;
} {
  const { synced, canClaimToday } = getGoalTrackDailySummary(state, dateKey);
  if (!canClaimToday) {
    return { claimed: false, goldReward: 0, nextState: synced };
  }

  const nextCompletedDays = synced.completedDays.includes(dateKey)
    ? synced.completedDays
    : synced.completedDays.length < GOAL_TRACK_TOTAL_DAYS
      ? [...synced.completedDays, dateKey]
      : synced.completedDays;

  return {
    claimed: true,
    goldReward: GOAL_TRACK_DAILY_REWARD_GOLD,
    nextState: {
      ...synced,
      completedDays: nextCompletedDays,
      dailyProgress: {
        ...synced.dailyProgress,
        claimed: true,
      },
    },
  };
}

/**
 * Kiểm tra các mốc tuần 7 / 14 / 21 / 30 đã mở khóa nhưng chưa nhận.
 */
export function getClaimableGoalMilestones(state: GoalTrackState): number[] {
  const days = state.completedDays.length;
  return GOAL_TRACK_MILESTONES.filter(
    (m) => days >= m && !state.claimedMilestones.includes(m)
  );
}

/**
 * Nhận thưởng mốc tuần (+1 Cuộn Triệu Hồi & +5 Mảnh Cổ Ngữ) tại ngày 7 / 14 / 21 / 30.
 */
export function claimGoalTrackMilestone(
  state: GoalTrackState,
  milestoneDay: number
): {
  claimed: boolean;
  summonTicketsReward: number;
  runeShardsReward: number;
  nextState: GoalTrackState;
} {
  const isValidMilestone = (
    GOAL_TRACK_MILESTONES as readonly number[]
  ).includes(milestoneDay);
  if (
    !isValidMilestone ||
    state.completedDays.length < milestoneDay ||
    state.claimedMilestones.includes(milestoneDay)
  ) {
    return {
      claimed: false,
      summonTicketsReward: 0,
      runeShardsReward: 0,
      nextState: state,
    };
  }

  return {
    claimed: true,
    summonTicketsReward: GOAL_TRACK_MILESTONE_REWARD.summonTickets,
    runeShardsReward: GOAL_TRACK_MILESTONE_REWARD.runeShards,
    nextState: {
      ...state,
      claimedMilestones: [...state.claimedMilestones, milestoneDay].sort(
        (a, b) => a - b
      ),
    },
  };
}

/**
 * Đếm tổng số phần thưởng Goal Track đang sẵn sàng nhận (hôm nay + mốc tuần).
 */
export function countClaimableGoalTrackRewards(
  hero: HeroSaveState,
  dateKey: string = getLocalDateKey()
): number {
  if (!hero.goalTrack) return 0;
  const { synced, canClaimToday } = getGoalTrackDailySummary(
    hero.goalTrack,
    dateKey
  );
  return (canClaimToday ? 1 : 0) + getClaimableGoalMilestones(synced).length;
}
