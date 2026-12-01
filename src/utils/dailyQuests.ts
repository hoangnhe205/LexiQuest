import type { HeroSaveState } from '../types/game';

export interface DailyQuestState {
  dateKey: string; // YYYY-MM-DD
  streak: number;
  lastActiveDate: string;
  baselineBattlesWon: number;
  srsReviewedToday: number;
  claimedIds: string[];
}

export interface DailyQuestDef {
  id: 'checkin' | 'review_srs' | 'win_battles';
  titleVi: string;
  descVi: string;
  target: number;
  rewardGold: number;
  rewardShards: number;
  rewardScrolls: number;
}

export const DAILY_QUESTS: DailyQuestDef[] = [
  {
    id: 'checkin',
    titleVi: 'Điểm danh Hiệp sĩ',
    descVi: 'Đăng nhập vào LexiQuest hôm nay để giữ chuỗi lửa.',
    target: 1,
    rewardGold: 30,
    rewardShards: 0,
    rewardScrolls: 1,
  },
  {
    id: 'review_srs',
    titleVi: 'Rèn trí nhớ SRS',
    descVi: 'Ôn tập 5 thẻ Flashcard trong Sổ từ vựng.',
    target: 5,
    rewardGold: 50,
    rewardShards: 2,
    rewardScrolls: 0,
  },
  {
    id: 'win_battles',
    titleVi: 'Chinh chiến hằng ngày',
    descVi: 'Giành chiến thắng 2 trận bất kỳ trên bản đồ.',
    target: 2,
    rewardGold: 80,
    rewardShards: 3,
    rewardScrolls: 0,
  },
];

export function getLocalDateKey(date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function getYesterdayKey(): string {
  const d = new Date();
  d.setDate(d.getDate() - 1);
  return getLocalDateKey(d);
}

export function ensureDailyState(hero: HeroSaveState): DailyQuestState {
  const today = getLocalDateKey();
  const prev = hero.dailyState;

  if (prev && prev.dateKey === today) {
    return prev;
  }

  const yesterday = getYesterdayKey();
  const nextStreak = prev?.lastActiveDate === yesterday ? prev.streak + 1 : 1;

  return {
    dateKey: today,
    streak: nextStreak,
    lastActiveDate: today,
    baselineBattlesWon: hero.telemetry.battlesWon,
    srsReviewedToday: 0,
    claimedIds: [],
  };
}

export function getQuestProgress(hero: HeroSaveState, questId: DailyQuestDef['id']): number {
  const daily = ensureDailyState(hero);
  if (questId === 'checkin') return 1;
  if (questId === 'review_srs') return daily.srsReviewedToday;
  if (questId === 'win_battles') {
    return Math.max(0, hero.telemetry.battlesWon - daily.baselineBattlesWon);
  }
  return 0;
}

export function countClaimableDailyQuests(hero: HeroSaveState): number {
  const daily = ensureDailyState(hero);
  return DAILY_QUESTS.filter(
    (q) => !daily.claimedIds.includes(q.id) && getQuestProgress(hero, q.id) >= q.target
  ).length;
}