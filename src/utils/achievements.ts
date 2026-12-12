import type { HeroSaveState } from '../types/game';
import { normalizeDiscoveredItemIds } from './gachaSystem';

export type AchievementCategory =
  | 'campaign'
  | 'skills'
  | 'collection'
  | 'endgame'
  | 'community';

export interface AchievementReward {
  gold?: number;
  runeShards?: number;
  summonTickets?: number;
}

export interface AchievementProgress {
  current: number;
  target: number;
}

export interface AchievementDefinition {
  id: string;
  category: AchievementCategory;
  titleVi: string;
  descriptionVi: string;
  badgeIcon: string;
  badgeColor: string;
  reward: AchievementReward;
  getProgress: (hero: HeroSaveState) => AchievementProgress;
}

export interface AchievementEvaluationEntry {
  id: string;
  current: number;
  target: number;
  unlocked: boolean;
  claimed: boolean;
}

export interface AchievementEvaluationResult {
  newlyUnlockedIds: string[];
  unlockedIds: string[];
  claimableIds: string[];
  progressById: Record<string, AchievementEvaluationEntry>;
}

export interface ClaimAchievementResult {
  claimed: boolean;
  reason?: 'not_found' | 'locked' | 'already_claimed';
  hero: HeroSaveState;
  reward: {
    gold: number;
    runeShards: number;
    summonTickets: number;
  };
}

export interface ClaimAllAchievementsResult {
  claimedIds: string[];
  hero: HeroSaveState;
  totalReward: {
    gold: number;
    runeShards: number;
    summonTickets: number;
  };
}

export interface ToggleBadgeResult {
  changed: boolean;
  equipped: boolean;
  reason?: 'not_found' | 'locked' | 'limit_reached';
  hero: HeroSaveState;
}

export const MAX_EQUIPPED_BADGES = 3;

export const ACHIEVEMENT_CATEGORIES: ReadonlyArray<{
  id: AchievementCategory;
  labelVi: string;
  accentColor: string;
}> = [
  { id: 'campaign', labelVi: 'Chiến Dịch', accentColor: '#fbbf24' },
  { id: 'skills', labelVi: 'Kỹ Năng', accentColor: '#38bdf8' },
  { id: 'collection', labelVi: 'Sưu Tầm', accentColor: '#34d399' },
  { id: 'endgame', labelVi: 'Endgame', accentColor: '#f43f5e' },
  { id: 'community', labelVi: 'Cộng Đồng', accentColor: '#a78bfa' },
];

function countUniqueDiscoveredItems(hero: HeroSaveState): number {
  const normalizedCatalogCount = normalizeDiscoveredItemIds(
    hero.discoveredItemIds,
    hero.inventory
  ).length;
  const rawUniqueCount = new Set(
    (Array.isArray(hero?.discoveredItemIds) ? hero.discoveredItemIds : []).filter(
      (id): id is string => typeof id === 'string' && id.trim().length > 0
    )
  ).size;
  return Math.max(normalizedCatalogCount, rawUniqueCount);
}

function countRaidContributedWeeks(hero: HeroSaveState): number {
  const map = hero.raidContributedWeeks ?? {};
  return Object.values(map).filter(
    (dmg) => typeof dmg === 'number' && Number.isFinite(dmg) && dmg > 0
  ).length;
}

/**
 * Danh mục đúng 25 Thành Tựu & Huy Hiệu của LexiQuest (5 nhóm × 5 mốc).
 */
export const ACHIEVEMENTS_CATALOG: readonly AchievementDefinition[] = [
  // =========================================================================
  // 1. CHIẾN DỊCH & CỐT TRUYỆN (5 mốc)
  // =========================================================================
  {
    id: 'camp_first_victory',
    category: 'campaign',
    titleVi: 'Chiến Công Đầu Tiên',
    descriptionVi: 'Giành chiến thắng trận đấu đầu tiên tại vùng đất Lexiconia.',
    badgeIcon: '⚔',
    badgeColor: '#94a3b8',
    reward: { gold: 60, runeShards: 2 },
    getProgress: (h) => ({
      current: Math.max(0, h.telemetry?.battlesWon ?? 0),
      target: 1,
    }),
  },
  {
    id: 'camp_chapter_1',
    category: 'campaign',
    titleVi: 'Giải Phóng Thảo Nguyên',
    descriptionVi: 'Đánh bại Vua Slime Gelato (Ải 36 · Chương 1 Thảo Nguyên Thì Thầm).',
    badgeIcon: '🌿',
    badgeColor: '#10b981',
    reward: { gold: 140, runeShards: 4, summonTickets: 1 },
    getProgress: (h) => ({
      current: (h.clearedNodeIds ?? []).includes('meadow-stage-36') ? 1 : 0,
      target: 1,
    }),
  },
  {
    id: 'camp_chapter_2',
    category: 'campaign',
    titleVi: 'Phá Vỡ Dây Cót Thời Gian',
    descriptionVi: 'Đánh bại Chúa Tể Chronos (Ải 36 · Chương 2 Chợ Đồng Hồ Cổ).',
    badgeIcon: '⚙',
    badgeColor: '#f59e0b',
    reward: { gold: 200, runeShards: 6, summonTickets: 1 },
    getProgress: (h) => ({
      current: (h.clearedNodeIds ?? []).includes('clockwork-stage-36') ? 1 : 0,
      target: 1,
    }),
  },
  {
    id: 'camp_diaries_9',
    category: 'campaign',
    titleVi: 'Nhà Khảo Cổ Biên Niên Sử',
    descriptionVi: 'Thu thập đủ toàn bộ 9/9 Mảnh Nhật Ký Thất Lạc qua 3 chương.',
    badgeIcon: '📜',
    badgeColor: '#a78bfa',
    reward: { gold: 260, runeShards: 8, summonTickets: 2 },
    getProgress: (h) => ({
      current: new Set(h.collectedDiaryIds ?? []).size,
      target: 9,
    }),
  },
  {
    id: 'camp_endings_3',
    category: 'campaign',
    titleVi: 'Kẻ Viết Lại Giao Ước',
    descriptionVi: 'Mở khóa trọn bộ 3 Kết Cục của Thành Trì Hắc Diện (Ánh Sáng, Trật Tự & Ẩn).',
    badgeIcon: '👑',
    badgeColor: '#fbbf24',
    reward: { gold: 400, runeShards: 12, summonTickets: 3 },
    getProgress: (h) => ({
      current: new Set(h.unlockedEndings ?? []).size,
      target: 3,
    }),
  },

  // =========================================================================
  // 2. KỸ NĂNG NGÔN NGỮ & CHIẾN ĐẤU (5 mốc)
  // =========================================================================
  {
    id: 'skill_parry_20',
    category: 'skills',
    titleVi: 'Thần Khiên Phản Đòn',
    descriptionVi: 'Thực hiện Parry phản đòn chuẩn xác tổng cộng 20 lần.',
    badgeIcon: '🛡',
    badgeColor: '#38bdf8',
    reward: { gold: 120, runeShards: 3 },
    getProgress: (h) => ({
      current: Math.max(0, h.telemetry?.parrySuccess ?? 0),
      target: 20,
    }),
  },
  {
    id: 'skill_dodge_15',
    category: 'skills',
    titleVi: 'Ảnh Bộ Chớp Nhoáng',
    descriptionVi: 'Né tránh thành công 15 đòn Trọng Kích nguy hiểm của quái vật.',
    badgeIcon: '⚡',
    badgeColor: '#34d399',
    reward: { gold: 140, runeShards: 4 },
    getProgress: (h) => ({
      current: Math.max(0, h.telemetry?.dodgeSuccess ?? 0),
      target: 15,
    }),
  },
  {
    id: 'skill_writing_15',
    category: 'skills',
    titleVi: 'Thánh Bút Chiến Trường',
    descriptionVi: 'Hoàn thành 15 lượt Trọng Kích Viết câu tiếng Anh được AI chấm điểm.',
    badgeIcon: '✒',
    badgeColor: '#fb7185',
    reward: { gold: 160, runeShards: 5, summonTickets: 1 },
    getProgress: (h) => ({
      current: Math.max(0, h.telemetry?.writing?.total ?? 0),
      target: 15,
    }),
  },
  {
    id: 'skill_speaking_15',
    category: 'skills',
    titleVi: 'Pháp Sư Khẩu Quyết',
    descriptionVi: 'Niệm Chú Giọng Nói (Voice Chant) chuẩn xác 15 lần trong chiến đấu.',
    badgeIcon: '🎙',
    badgeColor: '#c084fc',
    reward: { gold: 180, runeShards: 5, summonTickets: 1 },
    getProgress: (h) => ({
      current: Math.max(0, h.telemetry?.speaking?.correct ?? 0),
      target: 15,
    }),
  },
  {
    id: 'skill_streak_20',
    category: 'skills',
    titleVi: 'Chuỗi Lửa Bất Diệt',
    descriptionVi: 'Đạt mạch 20 câu trả lời tiếng Anh đúng liên tiếp không sai sót.',
    badgeIcon: '🔥',
    badgeColor: '#fb923c',
    reward: { gold: 220, runeShards: 6, summonTickets: 1 },
    getProgress: (h) => ({
      current: Math.max(0, h.telemetry?.bestStreak ?? 0),
      target: 20,
    }),
  },

  // =========================================================================
  // 3. SƯU TẦM & KHO TỪ VỰNG (5 mốc)
  // =========================================================================
  {
    id: 'col_lexicon_50',
    category: 'collection',
    titleVi: 'Học Giả Sổ Từ Vựng',
    descriptionVi: 'Ghi nhận ít nhất 50 từ vựng vào Sổ Từ Vựng cá nhân.',
    badgeIcon: '📖',
    badgeColor: '#10b981',
    reward: { gold: 140, runeShards: 4 },
    getProgress: (h) => ({
      current: Object.keys(h.lexicon ?? {}).length,
      target: 50,
    }),
  },
  {
    id: 'col_items_30',
    category: 'collection',
    titleVi: 'Nhà Sưu Tầm Khởi Nguyên',
    descriptionVi: 'Khám phá 30 món cổ vật trong Bách Khoa 300 Món.',
    badgeIcon: '💎',
    badgeColor: '#38bdf8',
    reward: { gold: 150, runeShards: 4, summonTickets: 1 },
    getProgress: (h) => ({
      current: countUniqueDiscoveredItems(h),
      target: 30,
    }),
  },
  {
    id: 'col_items_100',
    category: 'collection',
    titleVi: 'Bậc Thầy Kho Báu',
    descriptionVi: 'Khám phá 100 món cổ vật trong Bách Khoa 300 Món.',
    badgeIcon: '🏺',
    badgeColor: '#c084fc',
    reward: { gold: 280, runeShards: 8, summonTickets: 2 },
    getProgress: (h) => ({
      current: countUniqueDiscoveredItems(h),
      target: 100,
    }),
  },
  {
    id: 'col_items_200',
    category: 'collection',
    titleVi: 'Truyền Thuyết Bách Khoa',
    descriptionVi: 'Khám phá 200 món cổ vật trong Bách Khoa 300 Món.',
    badgeIcon: '🌟',
    badgeColor: '#fbbf24',
    reward: { gold: 500, runeShards: 15, summonTickets: 3 },
    getProgress: (h) => ({
      current: countUniqueDiscoveredItems(h),
      target: 200,
    }),
  },
  {
    id: 'col_companions_4',
    category: 'collection',
    titleVi: 'Chúa Tể Linh Thú Cổ Ngữ',
    descriptionVi: 'Triệu hồi đủ trọn bộ 4 Linh Thú Cổ Ngữ đồng hành tại Đài Triệu Hồi.',
    badgeIcon: '🐉',
    badgeColor: '#f472b6',
    reward: { gold: 320, runeShards: 10, summonTickets: 2 },
    getProgress: (h) => ({
      current: new Set(h.ownedCompanions ?? []).size,
      target: 4,
    }),
  },

  // =========================================================================
  // 4. ENDGAME & CHINH PHỤC CỰC HẠN (5 mốc)
  // =========================================================================
  {
    id: 'end_tower_10',
    category: 'endgame',
    titleVi: 'Bá Chủ Tháp Vô Tận',
    descriptionVi: 'Chinh phục tới Tầng 10 trở lên trong Tháp Vô Tận Roguelike.',
    badgeIcon: '🏰',
    badgeColor: '#f59e0b',
    reward: { gold: 240, runeShards: 6, summonTickets: 1 },
    getProgress: (h) => ({
      current: Math.max(0, h.towerBestFloor ?? 0),
      target: 10,
    }),
  },
  {
    id: 'end_boss_rush_1',
    category: 'endgame',
    titleVi: 'Sát Thần Tử Chiến',
    descriptionVi: 'Phá đảo trọn vẹn 3 Đại Boss trong chế độ Boss Rush ít nhất 1 lần.',
    badgeIcon: '💀',
    badgeColor: '#f43f5e',
    reward: { gold: 260, runeShards: 8, summonTickets: 2 },
    getProgress: (h) => ({
      current: Math.max(0, h.bossRushBestClears ?? 0),
      target: 1,
    }),
  },
  {
    id: 'end_boss_rush_5',
    category: 'endgame',
    titleVi: 'Huyền Thoại Boss Rush',
    descriptionVi: 'Phá đảo chế độ Tử Chiến 3 Đại Boss tổng cộng 5 lần.',
    badgeIcon: '🔱',
    badgeColor: '#fb7185',
    reward: { gold: 420, runeShards: 12, summonTickets: 3 },
    getProgress: (h) => ({
      current: Math.max(0, h.bossRushBestClears ?? 0),
      target: 5,
    }),
  },
  {
    id: 'end_goal_track_7',
    category: 'endgame',
    titleVi: 'Kỷ Luật Thép 7 Ngày',
    descriptionVi: 'Hoàn thành ít nhất 7 ngày trong Lộ Trình Mục Tiêu 30 Ngày.',
    badgeIcon: '🎯',
    badgeColor: '#10b981',
    reward: { gold: 200, runeShards: 6, summonTickets: 2 },
    getProgress: (h) => ({
      current: new Set(h.goalTrack?.completedDays ?? []).size,
      target: 7,
    }),
  },
  {
    id: 'end_unwritten_5',
    category: 'endgame',
    titleVi: 'Thuyền Trưởng Biển Vô Tự',
    descriptionVi: 'Chinh phục 5 Hòn Đảo Biển Vô Tự (Hầm Ngục AI tự tạo).',
    badgeIcon: '🧭',
    badgeColor: '#22d3ee',
    reward: { gold: 220, runeShards: 6, summonTickets: 1 },
    getProgress: (h) => ({
      current: Math.max(0, h.unwrittenIslandsCleared ?? 0),
      target: 5,
    }),
  },

  // =========================================================================
  // 5. CỘNG ĐỒNG & ĐẤU TRƯỜNG (5 mốc)
  // =========================================================================
  {
    id: 'com_pvp_win_1',
    category: 'community',
    titleVi: 'Bước Chân Đấu Trường',
    descriptionVi: 'Giành chiến thắng đầu tiên tại Đấu Trường Bóng Ma (Async PvP).',
    badgeIcon: '🥇',
    badgeColor: '#38bdf8',
    reward: { gold: 120, runeShards: 3 },
    getProgress: (h) => ({
      current: Math.max(0, h.pvpWins ?? 0),
      target: 1,
    }),
  },
  {
    id: 'com_pvp_win_10',
    category: 'community',
    titleVi: 'Đấu Sĩ Bóng Ma Bất Bại',
    descriptionVi: 'Giành tổng cộng 10 trận thắng tại Đấu Trường Bóng Ma PvP.',
    badgeIcon: '🏆',
    badgeColor: '#fbbf24',
    reward: { gold: 280, runeShards: 8, summonTickets: 2 },
    getProgress: (h) => ({
      current: Math.max(0, h.pvpWins ?? 0),
      target: 10,
    }),
  },
  {
    id: 'com_pvp_rating_1200',
    category: 'community',
    titleVi: 'Cao Thủ Elo 1200',
    descriptionVi: 'Đạt mốc 1200 điểm Elo trở lên trên Bảng Xếp Hạng Đấu Trường PvP.',
    badgeIcon: '⭐',
    badgeColor: '#a78bfa',
    reward: { gold: 300, runeShards: 8, summonTickets: 2 },
    getProgress: (h) => ({
      current: Math.max(0, h.pvpRating ?? 1000),
      target: 1200,
    }),
  },
  {
    id: 'com_raid_week_1',
    category: 'community',
    titleVi: 'Dũng Sĩ World Boss Raid',
    descriptionVi: 'Góp sát thương cùng toàn server hạ gục World Boss ít nhất 1 tuần.',
    badgeIcon: '🌍',
    badgeColor: '#f43f5e',
    reward: { gold: 160, runeShards: 5, summonTickets: 1 },
    getProgress: (h) => ({
      current: countRaidContributedWeeks(h),
      target: 1,
    }),
  },
  {
    id: 'com_raid_week_4',
    category: 'community',
    titleVi: 'Cựu Binh Chiến Dịch Toàn Server',
    descriptionVi: 'Tham gia góp sát thương World Boss Raid trong 4 tuần khác nhau.',
    badgeIcon: '☄',
    badgeColor: '#fb923c',
    reward: { gold: 360, runeShards: 10, summonTickets: 3 },
    getProgress: (h) => ({
      current: countRaidContributedWeeks(h),
      target: 4,
    }),
  },
];

const ACHIEVEMENT_MAP = new Map<string, AchievementDefinition>(
  ACHIEVEMENTS_CATALOG.map((item) => [item.id, item])
);

export function getAchievementById(id: string): AchievementDefinition | null {
  return ACHIEVEMENT_MAP.get(id) ?? null;
}

export function normalizeAchievementIdList(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of raw) {
    if (typeof item === 'string' && item.trim() && !seen.has(item)) {
      seen.add(item);
      out.push(item);
    }
  }
  return out;
}

export function normalizeEquippedBadgeIds(
  raw: unknown,
  unlockedOrClaimedIds?: readonly string[]
): string[] {
  const list = normalizeAchievementIdList(raw).filter((id) =>
    ACHIEVEMENT_MAP.has(id)
  );
  const filtered = Array.isArray(unlockedOrClaimedIds)
    ? list.filter((id) => unlockedOrClaimedIds.includes(id))
    : list;
  return filtered.slice(0, MAX_EQUIPPED_BADGES);
}

/**
 * Quét toàn bộ 25 thành tựu dựa trên trạng thái thật của người chơi.
 * Bảo toàn các thành tựu đã mở khóa trước đó (không bao giờ mất thành tựu đã mở).
 */
export function evaluateAchievements(
  hero: HeroSaveState
): AchievementEvaluationResult {
  const prevUnlocked = new Set<string>([
    ...(hero.unlockedAchievementIds ?? []),
    ...(hero.claimedAchievementIds ?? []),
  ]);
  const claimedSet = new Set<string>(hero.claimedAchievementIds ?? []);

  const newlyUnlockedIds: string[] = [];
  const unlockedIds: string[] = [];
  const claimableIds: string[] = [];
  const progressById: Record<string, AchievementEvaluationEntry> = {};

  for (const ach of ACHIEVEMENTS_CATALOG) {
    const rawProgress = ach.getProgress(hero);
    const current = Math.max(0, Math.floor(rawProgress.current || 0));
    const target = Math.max(1, Math.floor(rawProgress.target || 1));
    const metNow = current >= target;
    const alreadyUnlocked = prevUnlocked.has(ach.id);
    const unlocked = alreadyUnlocked || metNow;
    const claimed = claimedSet.has(ach.id);

    if (metNow && !alreadyUnlocked) {
      newlyUnlockedIds.push(ach.id);
    }
    if (unlocked) {
      unlockedIds.push(ach.id);
      if (!claimed) {
        claimableIds.push(ach.id);
      }
    }

    progressById[ach.id] = {
      id: ach.id,
      current,
      target,
      unlocked,
      claimed,
    };
  }

  return {
    newlyUnlockedIds,
    unlockedIds,
    claimableIds,
    progressById,
  };
}

/**
 * Nhận thưởng của 1 thành tựu (Vàng / Mảnh Cổ Ngữ / Cuộn Triệu Hồi), chặn nhận trùng 2 lần.
 */
export function claimAchievementReward(
  hero: HeroSaveState,
  achievementId: string
): ClaimAchievementResult {
  const zeroReward = { gold: 0, runeShards: 0, summonTickets: 0 };
  const ach = ACHIEVEMENT_MAP.get(achievementId);
  if (!ach) {
    return { claimed: false, reason: 'not_found', hero, reward: zeroReward };
  }

  const prevClaimed = hero.claimedAchievementIds ?? [];
  if (prevClaimed.includes(achievementId)) {
    return { claimed: false, reason: 'already_claimed', hero, reward: zeroReward };
  }

  const prevUnlocked = hero.unlockedAchievementIds ?? [];
  const { current, target } = ach.getProgress(hero);
  const isUnlocked = prevUnlocked.includes(achievementId) || current >= target;

  if (!isUnlocked) {
    return { claimed: false, reason: 'locked', hero, reward: zeroReward };
  }

  const rewardGold = Math.max(0, Math.floor(ach.reward.gold ?? 0));
  const rewardShards = Math.max(0, Math.floor(ach.reward.runeShards ?? 0));
  const rewardTickets = Math.max(0, Math.floor(ach.reward.summonTickets ?? 0));

  const nextUnlocked = prevUnlocked.includes(achievementId)
    ? prevUnlocked
    : [...prevUnlocked, achievementId];

  const nextHero: HeroSaveState = {
    ...hero,
    gold: hero.gold + rewardGold,
    runeShards: hero.runeShards + rewardShards,
    summonTickets: (hero.summonTickets ?? 0) + rewardTickets,
    unlockedAchievementIds: nextUnlocked,
    claimedAchievementIds: [...prevClaimed, achievementId],
  };

  return {
    claimed: true,
    hero: nextHero,
    reward: {
      gold: rewardGold,
      runeShards: rewardShards,
      summonTickets: rewardTickets,
    },
  };
}

/**
 * Nhận một lượt toàn bộ phần thưởng của các thành tựu đã mở khóa nhưng chưa nhận.
 */
export function claimAllAchievementRewards(
  hero: HeroSaveState
): ClaimAllAchievementsResult {
  const evaluation = evaluateAchievements(hero);
  let workingHero = hero;
  const claimedIds: string[] = [];
  let totalGold = 0;
  let totalShards = 0;
  let totalTickets = 0;

  for (const id of evaluation.claimableIds) {
    const res = claimAchievementReward(workingHero, id);
    if (res.claimed) {
      workingHero = res.hero;
      claimedIds.push(id);
      totalGold += res.reward.gold;
      totalShards += res.reward.runeShards;
      totalTickets += res.reward.summonTickets;
    }
  }

  return {
    claimedIds,
    hero: workingHero,
    totalReward: {
      gold: totalGold,
      runeShards: totalShards,
      summonTickets: totalTickets,
    },
  };
}

/**
 * Ghim hoặc tháo Huy Hiệu thành tựu.
 * Chỉ cho phép gắn thành tựu đã mở khóa và tối đa 3 huy hiệu cùng lúc.
 */
export function toggleEquippedBadge(
  hero: HeroSaveState,
  achievementId: string
): ToggleBadgeResult {
  const ach = ACHIEVEMENT_MAP.get(achievementId);
  if (!ach) {
    return { changed: false, equipped: false, reason: 'not_found', hero };
  }

  const currentEquipped = normalizeAchievementIdList(hero.equippedBadgeIds).filter(
    (id) => ACHIEVEMENT_MAP.has(id)
  );

  // Nếu đang ghim thì cho phép tháo ra ngay
  if (currentEquipped.includes(achievementId)) {
    return {
      changed: true,
      equipped: false,
      hero: {
        ...hero,
        equippedBadgeIds: currentEquipped.filter((id) => id !== achievementId),
      },
    };
  }

  const unlockedSet = new Set<string>([
    ...(hero.unlockedAchievementIds ?? []),
    ...(hero.claimedAchievementIds ?? []),
  ]);
  const isUnlocked = unlockedSet.has(achievementId);
  if (!isUnlocked) {
    return { changed: false, equipped: false, reason: 'locked', hero };
  }

  if (currentEquipped.length >= MAX_EQUIPPED_BADGES) {
    return { changed: false, equipped: false, reason: 'limit_reached', hero };
  }

  return {
    changed: true,
    equipped: true,
    hero: {
      ...hero,
      equippedBadgeIds: [...currentEquipped, achievementId],
    },
  };
}

/**
 * Lấy danh sách tối đa 3 đối tượng Huy Hiệu hợp lệ từ mảng badge IDs (dùng cho UI Town / PvP / BXH).
 */
export function resolveBadgesFromIds(
  badgeIds: readonly string[] | undefined | null
): AchievementDefinition[] {
  if (!Array.isArray(badgeIds)) return [];
  const out: AchievementDefinition[] = [];
  const seen = new Set<string>();
  for (const id of badgeIds) {
    if (typeof id !== 'string' || seen.has(id)) continue;
    const def = ACHIEVEMENT_MAP.get(id);
    if (def) {
      seen.add(id);
      out.push(def);
      if (out.length >= MAX_EQUIPPED_BADGES) break;
    }
  }
  return out;
}

export function getEquippedBadges(hero: HeroSaveState): AchievementDefinition[] {
  return resolveBadgesFromIds(hero.equippedBadgeIds);
}

export function countClaimableAchievements25(hero: HeroSaveState): number {
  return evaluateAchievements(hero).claimableIds.length;
}
