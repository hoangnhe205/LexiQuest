import type {
  HeroSaveState,
  LexiPassEventType,
  LexiPassQuestPeriod,
  LexiPassState,
  LexiPassThemeId,
  ScholarEstateState,
} from '../types/game';

export const LEXI_PASS_XP_PER_TIER = 100;
export const LEXI_PASS_MAX_TIER = 30;
export const LEXI_PASS_MAX_XP = LEXI_PASS_XP_PER_TIER * LEXI_PASS_MAX_TIER; // 3000
const UTC_PLUS_7_MS = 7 * 60 * 60 * 1000;

export interface LexiPassSeasonTheme {
  id: LexiPassThemeId;
  nameVi: string;
  subtitleVi: string;
  icon: string;
  accentColor: string;
  secondaryColor: string;
  bannerGradientClass: string;
  frameIds: {
    10: string;
    20: string;
    30: string;
  };
  titles: {
    15: string;
    30: string;
  };
}

export interface AvatarFrameDefinition {
  id: string;
  themeId: LexiPassThemeId;
  tier: 10 | 20 | 30;
  nameVi: string;
  descriptionVi: string;
  icon: string;
  borderColor: string;
  glowColor: string;
  cssClass: string;
}

export interface LexiPassTierDefinition {
  tier: number;
  requiredXp: number;
  gold: number;
  runeShards: number;
  arcaneDew: number;
  summonTickets: number;
  avatarFrameSlot?: 10 | 20 | 30;
  titleSlot?: 15 | 30;
  milestoneLabelVi?: string;
}

export interface LexiPassQuestDefinition {
  id: string;
  period: LexiPassQuestPeriod;
  eventType: LexiPassEventType;
  titleVi: string;
  descriptionVi: string;
  target: number;
  xpReward: number;
}

export const LEXI_PASS_SEASON_THEMES: readonly LexiPassSeasonTheme[] = [
  {
    id: 'frost_runes',
    nameVi: 'Mùa Cổ Tự Sương Giá',
    subtitleVi: 'Băng tinh cổ ngữ thức tỉnh giữa đỉnh núi tuyết Lexiconia',
    icon: '❄️',
    accentColor: '#38bdf8',
    secondaryColor: '#bae6fd',
    bannerGradientClass: 'from-[#0f1d33] via-[#172844] to-[#121624]',
    frameIds: {
      10: 'frame_frost_t10',
      20: 'frame_frost_t20',
      30: 'frame_frost_t30',
    },
    titles: {
      15: 'Học Giả Sương Giá',
      30: 'Chúa Tể Cổ Tự Sương Giá',
    },
  },
  {
    id: 'dawn_stars',
    nameVi: 'Mùa Tinh Tú Bình Minh',
    subtitleVi: 'Ánh sao đầu ngày soi rọi con đường chinh phục ngôn từ',
    icon: '✨',
    accentColor: '#fbbf24',
    secondaryColor: '#fef08a',
    bannerGradientClass: 'from-[#281e12] via-[#2b2417] to-[#121624]',
    frameIds: {
      10: 'frame_dawn_t10',
      20: 'frame_dawn_t20',
      30: 'frame_dawn_t30',
    },
    titles: {
      15: 'Người Gọi Bình Minh',
      30: 'Tinh Tú Thủ Hộ Lexiconia',
    },
  },
  {
    id: 'obsidian_flame',
    nameVi: 'Mùa Hắc Diện Bùng Cháy',
    subtitleVi: 'Ngọn lửa rèn chí bừng sáng giữa Thành Trì Hắc Diện Thạch',
    icon: '🔥',
    accentColor: '#f43f5e',
    secondaryColor: '#fda4af',
    bannerGradientClass: 'from-[#2b121d] via-[#311624] to-[#121624]',
    frameIds: {
      10: 'frame_obsidian_t10',
      20: 'frame_obsidian_t20',
      30: 'frame_obsidian_t30',
    },
    titles: {
      15: 'Kỵ Sĩ Hỏa Ngữ',
      30: 'Hắc Diện Bất Diệt',
    },
  },
  {
    id: 'infinite_chrono',
    nameVi: 'Mùa Thời Không Vô Tận',
    subtitleVi: 'Bánh răng thời gian xoay chuyển qua vạn trang cổ thư',
    icon: '⏳',
    accentColor: '#c084fc',
    secondaryColor: '#e9d5ff',
    bannerGradientClass: 'from-[#201333] via-[#27183d] to-[#121624]',
    frameIds: {
      10: 'frame_chrono_t10',
      20: 'frame_chrono_t20',
      30: 'frame_chrono_t30',
    },
    titles: {
      15: 'Lữ Khách Thời Không',
      30: 'Bậc Thầy Vô Tận',
    },
  },
] as const;

export const AVATAR_FRAME_CATALOG: Record<string, AvatarFrameDefinition> = {
  // Mùa Cổ Tự Sương Giá
  frame_frost_t10: {
    id: 'frame_frost_t10',
    themeId: 'frost_runes',
    tier: 10,
    nameVi: 'Viền Băng Sơ Khai',
    descriptionVi: 'Khung Bậc 10 · Mùa Cổ Tự Sương Giá',
    icon: '❄️',
    borderColor: '#38bdf8',
    glowColor: 'rgba(56, 189, 248, 0.45)',
    cssClass: 'seasonal-frame seasonal-frame-frost-t10',
  },
  frame_frost_t20: {
    id: 'frame_frost_t20',
    themeId: 'frost_runes',
    tier: 20,
    nameVi: 'Viền Tinh Thể Cổ Tự',
    descriptionVi: 'Khung Bậc 20 · Mùa Cổ Tự Sương Giá',
    icon: '💎',
    borderColor: '#7dd3fc',
    glowColor: 'rgba(125, 211, 252, 0.65)',
    cssClass: 'seasonal-frame seasonal-frame-frost-t20',
  },
  frame_frost_t30: {
    id: 'frame_frost_t30',
    themeId: 'frost_runes',
    tier: 30,
    nameVi: 'Vương Miện Băng Vĩnh Cửu',
    descriptionVi: 'Khung Bậc 30 · Mùa Cổ Tự Sương Giá',
    icon: '👑',
    borderColor: '#e0f2fe',
    glowColor: 'rgba(56, 189, 248, 0.9)',
    cssClass: 'seasonal-frame seasonal-frame-frost-t30',
  },

  // Mùa Tinh Tú Bình Minh
  frame_dawn_t10: {
    id: 'frame_dawn_t10',
    themeId: 'dawn_stars',
    tier: 10,
    nameVi: 'Viền Ánh Mai Vàng',
    descriptionVi: 'Khung Bậc 10 · Mùa Tinh Tú Bình Minh',
    icon: '🌅',
    borderColor: '#f59e0b',
    glowColor: 'rgba(245, 158, 11, 0.45)',
    cssClass: 'seasonal-frame seasonal-frame-dawn-t10',
  },
  frame_dawn_t20: {
    id: 'frame_dawn_t20',
    themeId: 'dawn_stars',
    tier: 20,
    nameVi: 'Viền Chòm Sao Rạng Đông',
    descriptionVi: 'Khung Bậc 20 · Mùa Tinh Tú Bình Minh',
    icon: '✨',
    borderColor: '#fbbf24',
    glowColor: 'rgba(251, 191, 36, 0.68)',
    cssClass: 'seasonal-frame seasonal-frame-dawn-t20',
  },
  frame_dawn_t30: {
    id: 'frame_dawn_t30',
    themeId: 'dawn_stars',
    tier: 30,
    nameVi: 'Hào Quang Nhật Thực',
    descriptionVi: 'Khung Bậc 30 · Mùa Tinh Tú Bình Minh',
    icon: '🌟',
    borderColor: '#fef08a',
    glowColor: 'rgba(250, 204, 21, 0.92)',
    cssClass: 'seasonal-frame seasonal-frame-dawn-t30',
  },

  // Mùa Hắc Diện Bùng Cháy
  frame_obsidian_t10: {
    id: 'frame_obsidian_t10',
    themeId: 'obsidian_flame',
    tier: 10,
    nameVi: 'Viền Than Hồng',
    descriptionVi: 'Khung Bậc 10 · Mùa Hắc Diện Bùng Cháy',
    icon: '🔥',
    borderColor: '#f43f5e',
    glowColor: 'rgba(244, 63, 94, 0.48)',
    cssClass: 'seasonal-frame seasonal-frame-obsidian-t10',
  },
  frame_obsidian_t20: {
    id: 'frame_obsidian_t20',
    themeId: 'obsidian_flame',
    tier: 20,
    nameVi: 'Viền Dung Nham Cổ Ngữ',
    descriptionVi: 'Khung Bậc 20 · Mùa Hắc Diện Bùng Cháy',
    icon: '☄️',
    borderColor: '#fb7185',
    glowColor: 'rgba(251, 113, 133, 0.7)',
    cssClass: 'seasonal-frame seasonal-frame-obsidian-t20',
  },
  frame_obsidian_t30: {
    id: 'frame_obsidian_t30',
    themeId: 'obsidian_flame',
    tier: 30,
    nameVi: 'Hỏa Ấn Long Vương',
    descriptionVi: 'Khung Bậc 30 · Mùa Hắc Diện Bùng Cháy',
    icon: '🐉',
    borderColor: '#fda4af',
    glowColor: 'rgba(244, 63, 94, 0.95)',
    cssClass: 'seasonal-frame seasonal-frame-obsidian-t30',
  },

  // Mùa Thời Không Vô Tận
  frame_chrono_t10: {
    id: 'frame_chrono_t10',
    themeId: 'infinite_chrono',
    tier: 10,
    nameVi: 'Viền Bánh Răng Tím',
    descriptionVi: 'Khung Bậc 10 · Mùa Thời Không Vô Tận',
    icon: '⚙️',
    borderColor: '#a855f7',
    glowColor: 'rgba(168, 85, 247, 0.48)',
    cssClass: 'seasonal-frame seasonal-frame-chrono-t10',
  },
  frame_chrono_t20: {
    id: 'frame_chrono_t20',
    themeId: 'infinite_chrono',
    tier: 20,
    nameVi: 'Viền Dòng Chảy Tinh Hà',
    descriptionVi: 'Khung Bậc 20 · Mùa Thời Không Vô Tận',
    icon: '⏳',
    borderColor: '#c084fc',
    glowColor: 'rgba(192, 132, 252, 0.72)',
    cssClass: 'seasonal-frame seasonal-frame-chrono-t20',
  },
  frame_chrono_t30: {
    id: 'frame_chrono_t30',
    themeId: 'infinite_chrono',
    tier: 30,
    nameVi: 'Ấn Vô Cực Thời Không',
    descriptionVi: 'Khung Bậc 30 · Mùa Thời Không Vô Tận',
    icon: '🌌',
    borderColor: '#e9d5ff',
    glowColor: 'rgba(192, 132, 252, 0.95)',
    cssClass: 'seasonal-frame seasonal-frame-chrono-t30',
  },
};

export function getAvatarFrameById(
  frameId?: string | null
): AvatarFrameDefinition | null {
  if (!frameId || typeof frameId !== 'string') return null;
  return AVATAR_FRAME_CATALOG[frameId] ?? null;
}

/** Xây dựng 30 bậc phần thưởng miễn phí (100 XP/bậc, tối đa 3000 XP) */
export const LEXI_PASS_TIERS: readonly LexiPassTierDefinition[] = Array.from(
  { length: LEXI_PASS_MAX_TIER },
  (_, idx) => {
    const tier = idx + 1;
    const isTicketMilestone = tier % 5 === 0;
    const avatarFrameSlot: 10 | 20 | 30 | undefined =
      tier === 10 || tier === 20 || tier === 30 ? tier : undefined;
    const titleSlot: 15 | 30 | undefined =
      tier === 15 || tier === 30 ? tier : undefined;

    // Xen kẽ Vàng, Mảnh Cổ Ngữ, Sương Cổ Ngữ & mốc Cuộn Triệu Hồi tại 5, 10, 15, 20, 25, 30
    let gold = 0;
    let runeShards = 0;
    let arcaneDew = 0;
    const summonTickets = isTicketMilestone ? (tier === 30 ? 2 : 1) : 0;

    if (isTicketMilestone) {
      gold = 80 + tier * 4;
      runeShards = Math.max(2, Math.floor(tier / 5) + 1);
      arcaneDew = tier === 30 ? 3 : 2;
    } else if (tier % 3 === 1) {
      gold = 55 + tier * 5;
    } else if (tier % 3 === 2) {
      runeShards = 2 + Math.floor(tier / 8);
      gold = 25;
    } else {
      arcaneDew = tier >= 18 ? 3 : 2;
      gold = 30;
    }

    let milestoneLabelVi: string | undefined;
    if (tier === 10) milestoneLabelVi = 'Khung Avatar Bậc 10';
    else if (tier === 15) milestoneLabelVi = 'Danh Hiệu Mùa Bậc 15';
    else if (tier === 20) milestoneLabelVi = 'Khung Avatar Bậc 20';
    else if (tier === 30) milestoneLabelVi = 'Khung & Danh Hiệu Tối Thượng';
    else if (isTicketMilestone) milestoneLabelVi = 'Mốc Cuộn Triệu Hồi';

    return {
      tier,
      requiredXp: tier * LEXI_PASS_XP_PER_TIER,
      gold,
      runeShards,
      arcaneDew,
      summonTickets,
      avatarFrameSlot,
      titleSlot,
      milestoneLabelVi,
    };
  }
);

export const DAILY_PASS_QUESTS: readonly LexiPassQuestDefinition[] = [
  {
    id: 'daily_battle_win',
    period: 'daily',
    eventType: 'battle_win',
    titleVi: 'Chiến Thắng Hằng Ngày',
    descriptionVi: 'Thắng 2 trận bất kỳ (Chiến dịch, Mê Cung, Tháp, PvP...)',
    target: 2,
    xpReward: 45,
  },
  {
    id: 'daily_garden_harvest',
    period: 'daily',
    eventType: 'garden_harvest',
    titleVi: 'Chăm Vườn Từ Vựng',
    descriptionVi: 'Thu hoạch 1 Hạt Từ Vựng chín tại Dinh Thự Học Giả',
    target: 1,
    xpReward: 40,
  },
  {
    id: 'daily_skill_practice',
    period: 'daily',
    eventType: 'skill_practice',
    titleVi: 'Rèn Luyện Chuyên Sâu',
    descriptionVi: 'Hoàn thành 1 phiên Shadowing / Sửa Lỗi Ngữ Pháp / Trọng Kích',
    target: 1,
    xpReward: 45,
  },
] as const;

export const WEEKLY_PASS_QUESTS: readonly LexiPassQuestDefinition[] = [
  {
    id: 'weekly_labyrinth_floor',
    period: 'weekly',
    eventType: 'labyrinth_floor',
    titleVi: 'Chinh Phục Mê Cung',
    descriptionVi: 'Vượt 1 tầng Mê Cung Cổ Ngữ (hạ Boss tầng)',
    target: 1,
    xpReward: 130,
  },
  {
    id: 'weekly_pvp_or_realtime',
    period: 'weekly',
    eventType: 'pvp_or_realtime',
    titleVi: 'Đấu Sĩ So Tài',
    descriptionVi: 'Thắng 2 trận PvP Bóng Ma hoặc Phòng Đấu 1v1/Co-op',
    target: 2,
    xpReward: 130,
  },
  {
    id: 'weekly_roleplay_clear',
    period: 'weekly',
    eventType: 'roleplay_clear',
    titleVi: 'Nghệ Thuật Giao Tiếp',
    descriptionVi: 'Hoàn thành 1 phiên hội thoại tại Quán Trọ AI',
    target: 1,
    xpReward: 110,
  },
  {
    id: 'weekly_scroll_debug',
    period: 'weekly',
    eventType: 'scroll_debug',
    titleVi: 'Thợ Săn Ngữ Pháp',
    descriptionVi: 'Thanh tẩy 2 Cuộn Sớ Ngữ Pháp bị nguyền',
    target: 2,
    xpReward: 120,
  },
  {
    id: 'weekly_raid_or_daily',
    period: 'weekly',
    eventType: 'raid_or_daily',
    titleVi: 'Viễn Chinh Toàn Server',
    descriptionVi: 'Tham gia Global Raid hoặc vượt Hầm Ngục Ngày (Daily Dungeon)',
    target: 1,
    xpReward: 110,
  },
] as const;

export const ALL_PASS_QUESTS: readonly LexiPassQuestDefinition[] = [
  ...DAILY_PASS_QUESTS,
  ...WEEKLY_PASS_QUESTS,
];

// ============================================================================
// UTC+7 Period Key Helpers (Independent of runner local timezone)
// ============================================================================

function toUtc7VirtualDate(now: Date): Date {
  return new Date(now.getTime() + UTC_PLUS_7_MS);
}

export function getUtc7SeasonKey(now: Date = new Date()): string {
  const d = toUtc7VirtualDate(now);
  const year = d.getUTCFullYear();
  const month = String(d.getUTCMonth() + 1).padStart(2, '0');
  return `${year}-${month}`;
}

export function getUtc7DateKey(now: Date = new Date()): string {
  const d = toUtc7VirtualDate(now);
  const year = d.getUTCFullYear();
  const month = String(d.getUTCMonth() + 1).padStart(2, '0');
  const day = String(d.getUTCDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/** ISO-8601 week key `YYYY-Www` computed in UTC+7 */
export function getUtc7WeekKey(now: Date = new Date()): string {
  const d = toUtc7VirtualDate(now);
  const utcDay = new Date(
    Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate())
  );
  // ISO weekday: Monday = 1 .. Sunday = 7
  const dayNum = utcDay.getUTCDay() || 7;
  // Move to nearest Thursday
  utcDay.setUTCDate(utcDay.getUTCDate() + 4 - dayNum);
  const isoYear = utcDay.getUTCFullYear();
  const yearStart = new Date(Date.UTC(isoYear, 0, 1));
  const weekNo = Math.ceil(
    ((utcDay.getTime() - yearStart.getTime()) / 86400000 + 1) / 7
  );
  return `${isoYear}-W${String(weekNo).padStart(2, '0')}`;
}

export function getSeasonThemeForKey(seasonKey: string): LexiPassSeasonTheme {
  const match = /^(\d{4})-(\d{2})$/.exec(seasonKey.trim());
  if (!match) return LEXI_PASS_SEASON_THEMES[0];
  const year = Number(match[1]);
  const month = Number(match[2]);
  const index = Math.abs(year * 12 + (month - 1)) % LEXI_PASS_SEASON_THEMES.length;
  return LEXI_PASS_SEASON_THEMES[index] ?? LEXI_PASS_SEASON_THEMES[0];
}

export function getSeasonCountdownVi(now: Date = new Date()): string {
  const virtualNow = toUtc7VirtualDate(now);
  const nextMonthStartUtcMs =
    Date.UTC(virtualNow.getUTCFullYear(), virtualNow.getUTCMonth() + 1, 1) -
    UTC_PLUS_7_MS;
  const diffMs = Math.max(0, nextMonthStartUtcMs - now.getTime());
  const totalHours = Math.floor(diffMs / (60 * 60 * 1000));
  const days = Math.floor(totalHours / 24);
  const hours = totalHours % 24;
  if (days > 0) {
    return `Còn ${days} ngày ${hours} giờ`;
  }
  const minutes = Math.floor((diffMs % (60 * 60 * 1000)) / (60 * 1000));
  return `Còn ${hours} giờ ${minutes} phút`;
}

export function getLexiPassTier(xp: number): number {
  if (!Number.isFinite(xp) || xp <= 0) return 0;
  return Math.min(
    LEXI_PASS_MAX_TIER,
    Math.floor(Math.min(LEXI_PASS_MAX_XP, Math.floor(xp)) / LEXI_PASS_XP_PER_TIER)
  );
}

export function resolveTierCosmetics(
  tierDef: LexiPassTierDefinition,
  seasonKey: string
): {
  avatarFrame: AvatarFrameDefinition | null;
  seasonalTitle: string | null;
} {
  const theme = getSeasonThemeForKey(seasonKey);
  const frameId = tierDef.avatarFrameSlot
    ? theme.frameIds[tierDef.avatarFrameSlot]
    : null;
  const avatarFrame = frameId ? getAvatarFrameById(frameId) : null;
  const seasonalTitle = tierDef.titleSlot ? theme.titles[tierDef.titleSlot] : null;
  return { avatarFrame, seasonalTitle };
}

// ============================================================================
// State Initialization, Normalization & Period Synchronization
// ============================================================================

export function createInitialLexiPassState(
  now: Date = new Date()
): LexiPassState {
  return {
    seasonKey: getUtc7SeasonKey(now),
    xp: 0,
    claimedTiers: [],
    dailyDateKey: getUtc7DateKey(now),
    dailyProgress: {},
    dailyClaimedIds: [],
    weeklyKey: getUtc7WeekKey(now),
    weeklyProgress: {},
    weeklyClaimedIds: [],
    unlockedSeasonalTitles: [],
  };
}

function sanitizeNumberRecord(raw: unknown): Record<string, number> {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const result: Record<string, number> = {};
  for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
    if (typeof k === 'string' && typeof v === 'number' && Number.isFinite(v) && v >= 0) {
      result[k] = Math.floor(v);
    }
  }
  return result;
}

function sanitizeStringArray(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  return Array.from(
    new Set(
      raw.filter((item): item is string => typeof item === 'string' && item.trim().length > 0)
    )
  );
}

export function normalizeLexiPassState(
  raw?: unknown,
  now: Date = new Date()
): LexiPassState {
  const fallback = createInitialLexiPassState(now);
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return fallback;
  }
  const obj = raw as Partial<LexiPassState>;
  const normalized: LexiPassState = {
    seasonKey:
      typeof obj.seasonKey === 'string' && /^\d{4}-\d{2}$/.test(obj.seasonKey)
        ? obj.seasonKey
        : fallback.seasonKey,
    xp:
      typeof obj.xp === 'number' && Number.isFinite(obj.xp)
        ? Math.max(0, Math.min(LEXI_PASS_MAX_XP, Math.floor(obj.xp)))
        : 0,
    claimedTiers: Array.isArray(obj.claimedTiers)
      ? Array.from(
          new Set(
            obj.claimedTiers
              .filter(
                (t): t is number =>
                  typeof t === 'number' &&
                  Number.isInteger(t) &&
                  t >= 1 &&
                  t <= LEXI_PASS_MAX_TIER
              )
          )
        ).sort((a, b) => a - b)
      : [],
    dailyDateKey:
      typeof obj.dailyDateKey === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(obj.dailyDateKey)
        ? obj.dailyDateKey
        : fallback.dailyDateKey,
    dailyProgress: sanitizeNumberRecord(obj.dailyProgress),
    dailyClaimedIds: sanitizeStringArray(obj.dailyClaimedIds),
    weeklyKey:
      typeof obj.weeklyKey === 'string' && /^\d{4}-W\d{2}$/.test(obj.weeklyKey)
        ? obj.weeklyKey
        : fallback.weeklyKey,
    weeklyProgress: sanitizeNumberRecord(obj.weeklyProgress),
    weeklyClaimedIds: sanitizeStringArray(obj.weeklyClaimedIds),
    unlockedSeasonalTitles: sanitizeStringArray(obj.unlockedSeasonalTitles),
  };

  return syncLexiPassPeriod(normalized, now);
}

/**
 * Tự động xoay vòng mùa khi đổi tháng (`YYYY-MM` UTC+7), reset nhiệm vụ ngày (`YYYY-MM-DD`),
 * và reset nhiệm vụ tuần (`YYYY-Www`). Luôn giữ nguyên danh hiệu mùa đã mở khóa
 * (và `hero.unlockedAvatarFrames` nằm độc lập trên HeroSaveState cũng được giữ nguyên).
 */
export function syncLexiPassPeriod(
  state?: LexiPassState,
  now: Date = new Date()
): LexiPassState {
  const base = state ?? createInitialLexiPassState(now);
  const currentSeasonKey = getUtc7SeasonKey(now);
  const currentDailyKey = getUtc7DateKey(now);
  const currentWeeklyKey = getUtc7WeekKey(now);

  const seasonChanged = base.seasonKey !== currentSeasonKey;
  const dailyChanged = base.dailyDateKey !== currentDailyKey;
  const weeklyChanged = base.weeklyKey !== currentWeeklyKey;

  if (!seasonChanged && !dailyChanged && !weeklyChanged) {
    return base;
  }

  return {
    seasonKey: currentSeasonKey,
    xp: seasonChanged ? 0 : Math.max(0, Math.min(LEXI_PASS_MAX_XP, base.xp)),
    claimedTiers: seasonChanged ? [] : [...base.claimedTiers],
    dailyDateKey: currentDailyKey,
    dailyProgress: dailyChanged ? {} : { ...base.dailyProgress },
    dailyClaimedIds: dailyChanged ? [] : [...base.dailyClaimedIds],
    weeklyKey: currentWeeklyKey,
    weeklyProgress: weeklyChanged ? {} : { ...base.weeklyProgress },
    weeklyClaimedIds: weeklyChanged ? [] : [...base.weeklyClaimedIds],
    unlockedSeasonalTitles: [...(base.unlockedSeasonalTitles ?? [])],
  };
}

// ============================================================================
// Progress Recording & Reward Claiming (Pure Functions)
// ============================================================================

export function recordLexiPassProgress(
  hero: HeroSaveState,
  eventType: LexiPassEventType,
  amount = 1,
  now: Date = new Date()
): HeroSaveState {
  const safeAmount = Math.max(0, Math.floor(Number.isFinite(amount) ? amount : 0));
  if (safeAmount <= 0) return hero;

  const synced = syncLexiPassPeriod(hero.lexiPass, now);
  let dailyChanged = false;
  let weeklyChanged = false;
  const nextDailyProgress = { ...synced.dailyProgress };
  const nextWeeklyProgress = { ...synced.weeklyProgress };

  for (const quest of DAILY_PASS_QUESTS) {
    if (quest.eventType !== eventType) continue;
    const prevVal = nextDailyProgress[quest.id] ?? 0;
    const nextVal = Math.min(quest.target, prevVal + safeAmount);
    if (nextVal !== prevVal) {
      nextDailyProgress[quest.id] = nextVal;
      dailyChanged = true;
    }
  }

  for (const quest of WEEKLY_PASS_QUESTS) {
    if (quest.eventType !== eventType) continue;
    const prevVal = nextWeeklyProgress[quest.id] ?? 0;
    const nextVal = Math.min(quest.target, prevVal + safeAmount);
    if (nextVal !== prevVal) {
      nextWeeklyProgress[quest.id] = nextVal;
      weeklyChanged = true;
    }
  }

  if (!dailyChanged && !weeklyChanged && synced === hero.lexiPass) {
    return hero;
  }

  return {
    ...hero,
    lexiPass: {
      ...synced,
      dailyProgress: nextDailyProgress,
      weeklyProgress: nextWeeklyProgress,
    },
  };
}

/**
 * Cộng trực tiếp Pass XP cho Mùa Giải LexiPass (giới hạn tại LEXI_PASS_MAX_XP).
 */
export function grantLexiPassXp(
  hero: HeroSaveState,
  xpAmount: number,
  now: Date = new Date()
): HeroSaveState {
  const safeXp = Math.max(0, Math.floor(Number.isFinite(xpAmount) ? xpAmount : 0));
  if (safeXp <= 0) return hero;

  const synced = syncLexiPassPeriod(hero.lexiPass, now);
  const nextXp = Math.min(LEXI_PASS_MAX_XP, synced.xp + safeXp);
  if (nextXp === synced.xp && synced === hero.lexiPass) {
    return hero;
  }

  return {
    ...hero,
    lexiPass: {
      ...synced,
      xp: nextXp,
    },
  };
}

export interface ClaimPassQuestResult {
  ok: boolean;
  error?: string;
  xpGained: number;
  nextState: HeroSaveState;
}

export function claimPassQuest(
  hero: HeroSaveState,
  questId: string,
  now: Date = new Date()
): ClaimPassQuestResult {
  const quest = ALL_PASS_QUESTS.find((q) => q.id === questId);
  if (!quest) {
    return { ok: false, error: 'Không tìm thấy nhiệm vụ mùa giải.', xpGained: 0, nextState: hero };
  }

  const synced = syncLexiPassPeriod(hero.lexiPass, now);
  const isDaily = quest.period === 'daily';
  const claimedList = isDaily ? synced.dailyClaimedIds : synced.weeklyClaimedIds;
  const progressMap = isDaily ? synced.dailyProgress : synced.weeklyProgress;

  if (claimedList.includes(quest.id)) {
    return { ok: false, error: 'Nhiệm vụ này đã được nhận thưởng.', xpGained: 0, nextState: hero };
  }

  const progress = progressMap[quest.id] ?? 0;
  if (progress < quest.target) {
    return {
      ok: false,
      error: `Chưa hoàn thành nhiệm vụ (${progress}/${quest.target}).`,
      xpGained: 0,
      nextState: hero,
    };
  }

  const nextXp = Math.min(LEXI_PASS_MAX_XP, synced.xp + quest.xpReward);
  const nextPass: LexiPassState = {
    ...synced,
    xp: nextXp,
    dailyClaimedIds: isDaily
      ? [...synced.dailyClaimedIds, quest.id]
      : synced.dailyClaimedIds,
    weeklyClaimedIds: !isDaily
      ? [...synced.weeklyClaimedIds, quest.id]
      : synced.weeklyClaimedIds,
  };

  return {
    ok: true,
    xpGained: quest.xpReward,
    nextState: {
      ...hero,
      lexiPass: nextPass,
    },
  };
}

function ensureEstateWithAddedDew(
  estate: ScholarEstateState | undefined,
  dewToAdd: number
): ScholarEstateState | undefined {
  if (dewToAdd <= 0) return estate;
  const base: ScholarEstateState = estate ?? {
    unlockedPlots: 4,
    arcaneDew: 2,
    plots: {},
    totalHarvests: 0,
    activeDispatches: {},
    totalDispatchesClaimed: 0,
  };
  return {
    ...base,
    arcaneDew: Math.max(0, base.arcaneDew) + dewToAdd,
  };
}

export interface ClaimPassTierResult {
  ok: boolean;
  error?: string;
  tier?: number;
  goldGained: number;
  shardsGained: number;
  dewGained: number;
  ticketsGained: number;
  unlockedFrameId?: string | null;
  unlockedTitle?: string | null;
  nextState: HeroSaveState;
}

export function claimPassTierReward(
  hero: HeroSaveState,
  tier: number,
  now: Date = new Date()
): ClaimPassTierResult {
  const tierDef = LEXI_PASS_TIERS.find((t) => t.tier === tier);
  if (!tierDef) {
    return {
      ok: false,
      error: 'Bậc thưởng không hợp lệ.',
      goldGained: 0,
      shardsGained: 0,
      dewGained: 0,
      ticketsGained: 0,
      nextState: hero,
    };
  }

  const synced = syncLexiPassPeriod(hero.lexiPass, now);
  const currentTier = getLexiPassTier(synced.xp);

  if (currentTier < tier) {
    return {
      ok: false,
      error: `Cần đạt Bậc ${tier} (${tierDef.requiredXp} XP) để nhận phần thưởng này.`,
      goldGained: 0,
      shardsGained: 0,
      dewGained: 0,
      ticketsGained: 0,
      nextState: hero,
    };
  }

  if (synced.claimedTiers.includes(tier)) {
    return {
      ok: false,
      error: `Phần thưởng Bậc ${tier} đã được nhận rồi.`,
      goldGained: 0,
      shardsGained: 0,
      dewGained: 0,
      ticketsGained: 0,
      nextState: hero,
    };
  }

  const { avatarFrame, seasonalTitle } = resolveTierCosmetics(
    tierDef,
    synced.seasonKey
  );

  const prevFrames = hero.unlockedAvatarFrames ?? [];
  const nextFrames =
    avatarFrame && !prevFrames.includes(avatarFrame.id)
      ? [...prevFrames, avatarFrame.id]
      : prevFrames;

  const prevTitles = synced.unlockedSeasonalTitles ?? [];
  const nextTitles =
    seasonalTitle && !prevTitles.includes(seasonalTitle)
      ? [...prevTitles, seasonalTitle]
      : prevTitles;

  const nextState: HeroSaveState = {
    ...hero,
    gold: hero.gold + tierDef.gold,
    runeShards: hero.runeShards + tierDef.runeShards,
    summonTickets: (hero.summonTickets ?? 0) + tierDef.summonTickets,
    unlockedAvatarFrames: nextFrames,
    scholarEstate: ensureEstateWithAddedDew(hero.scholarEstate, tierDef.arcaneDew),
    lexiPass: {
      ...synced,
      claimedTiers: [...synced.claimedTiers, tier].sort((a, b) => a - b),
      unlockedSeasonalTitles: nextTitles,
    },
  };

  return {
    ok: true,
    tier,
    goldGained: tierDef.gold,
    shardsGained: tierDef.runeShards,
    dewGained: tierDef.arcaneDew,
    ticketsGained: tierDef.summonTickets,
    unlockedFrameId: avatarFrame?.id ?? null,
    unlockedTitle: seasonalTitle,
    nextState,
  };
}

export interface ClaimAllPassRewardsResult {
  ok: boolean;
  claimedTiers: number[];
  totalGold: number;
  totalShards: number;
  totalDew: number;
  totalTickets: number;
  unlockedFrames: string[];
  unlockedTitles: string[];
  nextState: HeroSaveState;
}

export function claimAllPassRewards(
  hero: HeroSaveState,
  now: Date = new Date()
): ClaimAllPassRewardsResult {
  const synced = syncLexiPassPeriod(hero.lexiPass, now);
  const currentTier = getLexiPassTier(synced.xp);

  let workingHero: HeroSaveState =
    synced === hero.lexiPass ? hero : { ...hero, lexiPass: synced };

  const claimedTiers: number[] = [];
  let totalGold = 0;
  let totalShards = 0;
  let totalDew = 0;
  let totalTickets = 0;
  const unlockedFrames: string[] = [];
  const unlockedTitles: string[] = [];

  for (let t = 1; t <= currentTier; t += 1) {
    if (workingHero.lexiPass?.claimedTiers.includes(t)) continue;
    const res = claimPassTierReward(workingHero, t, now);
    if (!res.ok) continue;
    workingHero = res.nextState;
    claimedTiers.push(t);
    totalGold += res.goldGained;
    totalShards += res.shardsGained;
    totalDew += res.dewGained;
    totalTickets += res.ticketsGained;
    if (res.unlockedFrameId) unlockedFrames.push(res.unlockedFrameId);
    if (res.unlockedTitle) unlockedTitles.push(res.unlockedTitle);
  }

  return {
    ok: claimedTiers.length > 0,
    claimedTiers,
    totalGold,
    totalShards,
    totalDew,
    totalTickets,
    unlockedFrames,
    unlockedTitles,
    nextState: workingHero,
  };
}

export function equipAvatarFrame(
  hero: HeroSaveState,
  frameId: string | null
): HeroSaveState {
  if (frameId === null) {
    return { ...hero, equippedAvatarFrame: null };
  }
  const owned = hero.unlockedAvatarFrames ?? [];
  if (!owned.includes(frameId) || !AVATAR_FRAME_CATALOG[frameId]) {
    return hero;
  }
  return { ...hero, equippedAvatarFrame: frameId };
}

export function equipSeasonalTitle(
  hero: HeroSaveState,
  title: string | null
): HeroSaveState {
  if (title === null) {
    return { ...hero, activeTitle: null };
  }
  const unlocked = hero.lexiPass?.unlockedSeasonalTitles ?? [];
  if (!unlocked.includes(title)) return hero;
  return { ...hero, activeTitle: title };
}

export function countClaimableLexiPassItems(
  hero: HeroSaveState,
  now: Date = new Date()
): {
  claimableQuests: number;
  claimableTiers: number;
  total: number;
} {
  const synced = syncLexiPassPeriod(hero.lexiPass, now);
  const currentTier = getLexiPassTier(synced.xp);

  let claimableTiers = 0;
  for (let t = 1; t <= currentTier; t += 1) {
    if (!synced.claimedTiers.includes(t)) {
      claimableTiers += 1;
    }
  }

  let claimableQuests = 0;
  for (const q of DAILY_PASS_QUESTS) {
    if (
      !synced.dailyClaimedIds.includes(q.id) &&
      (synced.dailyProgress[q.id] ?? 0) >= q.target
    ) {
      claimableQuests += 1;
    }
  }
  for (const q of WEEKLY_PASS_QUESTS) {
    if (
      !synced.weeklyClaimedIds.includes(q.id) &&
      (synced.weeklyProgress[q.id] ?? 0) >= q.target
    ) {
      claimableQuests += 1;
    }
  }

  return {
    claimableQuests,
    claimableTiers,
    total: claimableQuests + claimableTiers,
  };
}
