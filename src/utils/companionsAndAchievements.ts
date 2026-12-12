import type { HeroSaveState, LegacyCompanionId } from '../types/game';

export type CompanionStage = 1 | 2 | 3;

export interface LegacyCompanionDefinition {
  id: LegacyCompanionId;
  nameVi: string;
  stageNamesVi: [string, string, string];
  roleVi: string;
  accentColor: string;
  passiveByStageVi: [string, string, string];
  activeSkillNameVi: string;
  activeSkillDescVi: string;
}

export const COMPANION_STAGE_THRESHOLDS: [number, number, number] = [0, 8, 20];

export const COMPANIONS: Record<LegacyCompanionId, LegacyCompanionDefinition> = {
  rune_owl: {
    id: 'rune_owl',
    nameVi: 'Cú Cổ Ngữ',
    stageNamesVi: ['Cú Non Cổ Ngữ', 'Cú Học Giả', 'Thần Điểu Minh Triết'],
    roleVi: 'Chuyên Đọc Hiểu · Loại 50/50',
    accentColor: '#10b981',
    passiveByStageVi: [
      '+5% sát thương Đọc hiểu',
      '+10% sát thương Đọc hiểu, +10 HP',
      '+16% sát thương Đọc hiểu, +20 HP, +1s Parry',
    ],
    activeSkillNameVi: 'Mắt Minh Triết (50/50)',
    activeSkillDescVi:
      '1 lần/trận: Loại bỏ ngay 2 đáp án sai trong câu trắc nghiệm Đọc hoặc Nghe đang hiển thị.',
  },
  echo_cat: {
    id: 'echo_cat',
    nameVi: 'Mèo Âm Thanh',
    stageNamesVi: ['Mèo Con Âm Vang', 'Mèo Linh Thính', 'Linh Miêu Thanh Âm'],
    roleVi: 'Chuyên Nghe & Phản Xạ · Hồi Máu',
    accentColor: '#38bdf8',
    passiveByStageVi: [
      'Mở khóa Nghe chậm 0.75x miễn phí & +5% sát thương Nghe',
      'Nghe chậm 0.75x miễn phí, +10% sát thương Nghe & +1s Parry',
      'Nghe chậm 0.75x miễn phí, +16% sát thương Nghe, +2s Parry & +1s Né',
    ],
    activeSkillNameVi: 'Nhịp Điệu Chữa Lành',
    activeSkillDescVi:
      '1 lần/trận: Hồi 18%/22%/28% HP tối đa (theo cấp tiến hóa), và cộng thêm +6 giây nếu đang trong pha Parry/Né đòn.',
  },
  ink_dragon: {
    id: 'ink_dragon',
    nameVi: 'Rồng Mực',
    stageNamesVi: ['Tiểu Long Mực', 'Hắc Long Bút Phép', 'Thần Long Cổ Thư'],
    roleVi: 'Chuyên Trọng Kích Viết · Buff Điểm AI',
    accentColor: '#f43f5e',
    passiveByStageVi: [
      '+6% sát thương Viết câu & +2 ATK',
      '+12% sát thương Viết câu & +5 ATK',
      '+20% sát thương Viết câu, +9 ATK & +10% sát thương Chí Mạng',
    ],
    activeSkillNameVi: 'Long Mực Khai Bút',
    activeSkillDescVi:
      '1 lần/trận: Cộng thẳng +15 điểm chấm AI (tối đa 100) và +25% sát thương cho phát Trọng Kích Viết tiếp theo.',
  },
};

export const COMPANION_LIST: LegacyCompanionDefinition[] = [
  COMPANIONS.rune_owl,
  COMPANIONS.echo_cat,
  COMPANIONS.ink_dragon,
];

export function countGoldMasteryWords(hero: HeroSaveState): number {
  const lexicon =
    hero?.lexicon && typeof hero.lexicon === 'object' ? hero.lexicon : {};
  return Object.values(lexicon).filter(
    (entry) =>
      Boolean(entry) &&
      entry.correctCount >= 3 &&
      entry.correctCount > entry.wrongCount * 2
  ).length;
}

export function getCompanionStage(goldWords: number): CompanionStage {
  if (goldWords >= COMPANION_STAGE_THRESHOLDS[2]) return 3;
  if (goldWords >= COMPANION_STAGE_THRESHOLDS[1]) return 2;
  return 1;
}

export function getCompanionPassives(hero: HeroSaveState): {
  bonusHp: number;
  bonusAtk: number;
  slowAudioFree: boolean;
  readingDmgBonus: number;
  listeningDmgBonus: number;
  writingCritBonus: number;
  critDamageBonus: number;
  parryTimeBonusSec: number;
  dodgeTimeBonusSec: number;
} {
  const base = {
    bonusHp: 0,
    bonusAtk: 0,
    slowAudioFree: false,
    readingDmgBonus: 0,
    listeningDmgBonus: 0,
    writingCritBonus: 0,
    critDamageBonus: 0,
    parryTimeBonusSec: 0,
    dodgeTimeBonusSec: 0,
  };

  if (!hero.companionId) return base;
  const stage = getCompanionStage(countGoldMasteryWords(hero));

  if (hero.companionId === 'rune_owl') {
    base.readingDmgBonus = stage === 3 ? 0.16 : stage === 2 ? 0.1 : 0.05;
    base.bonusHp = stage === 3 ? 20 : stage === 2 ? 10 : 0;
    base.parryTimeBonusSec = stage === 3 ? 1 : 0;
  } else if (hero.companionId === 'echo_cat') {
    base.slowAudioFree = true;
    base.listeningDmgBonus = stage === 3 ? 0.16 : stage === 2 ? 0.1 : 0.05;
    base.parryTimeBonusSec = stage === 3 ? 2 : stage === 2 ? 1 : 0;
    base.dodgeTimeBonusSec = stage === 3 ? 1 : 0;
  } else if (hero.companionId === 'ink_dragon') {
    base.writingCritBonus = stage === 3 ? 0.2 : stage === 2 ? 0.12 : 0.06;
    base.bonusAtk = stage === 3 ? 9 : stage === 2 ? 5 : 2;
    base.critDamageBonus = stage === 3 ? 0.1 : 0;
  }

  return base;
}

// ==========================================
// THÀNH TỰU & DANH HIỆU (16 MỐC)
// ==========================================

export type AchievementCategory = 'combat' | 'vocab' | 'challenge' | 'collection';

export interface AchievementDefinition {
  id: string;
  category: AchievementCategory;
  nameVi: string;
  descriptionVi: string;
  rewardGold: number;
  rewardShards: number;
  titleVi: string;
  titleColor: string;
  getProgress: (hero: HeroSaveState) => { current: number; target: number };
}

function getLocalArenaWins(): number {
  try {
    const raw = localStorage.getItem('lexiquest_arena_stats_v1');
    if (!raw) return 0;
    const parsed = JSON.parse(raw);
    return typeof parsed.wins === 'number' ? parsed.wins : 0;
  } catch {
    return 0;
  }
}

export const ACHIEVEMENTS: AchievementDefinition[] = [
  {
    id: 'ach_first_blood',
    category: 'combat',
    nameVi: 'Khởi Đầu Hành Trình',
    descriptionVi: 'Giành chiến thắng trận đấu đầu tiên.',
    rewardGold: 40,
    rewardShards: 1,
    titleVi: 'Tân Binh Cổ Ngữ',
    titleColor: '#94a3b8',
    getProgress: (h) => ({ current: h.telemetry.battlesWon, target: 1 }),
  },
  {
    id: 'ach_battle_10',
    category: 'combat',
    nameVi: 'Chiến Binh Dày Dạn',
    descriptionVi: 'Giành chiến thắng tổng cộng 10 trận đấu.',
    rewardGold: 100,
    rewardShards: 3,
    titleVi: 'Chiến Binh Lexi',
    titleColor: '#38bdf8',
    getProgress: (h) => ({ current: h.telemetry.battlesWon, target: 10 }),
  },
  {
    id: 'ach_battle_30',
    category: 'combat',
    nameVi: 'Bất Khả Chiến Bại',
    descriptionVi: 'Giành chiến thắng tổng cộng 30 trận đấu.',
    rewardGold: 240,
    rewardShards: 6,
    titleVi: 'Chinh Phục Giả',
    titleColor: '#f59e0b',
    getProgress: (h) => ({ current: h.telemetry.battlesWon, target: 30 }),
  },
  {
    id: 'ach_streak_10',
    category: 'combat',
    nameVi: 'Mạch Đúng Thần Tốc',
    descriptionVi: 'Đạt chuỗi 10 câu trả lời đúng liên tiếp.',
    rewardGold: 100,
    rewardShards: 3,
    titleVi: 'Chuỗi Lửa',
    titleColor: '#fb923c',
    getProgress: (h) => ({ current: h.telemetry.bestStreak, target: 10 }),
  },
  {
    id: 'ach_streak_25',
    category: 'combat',
    nameVi: 'Độc Cô Cầu Bại',
    descriptionVi: 'Đạt chuỗi 25 câu trả lời đúng liên tiếp.',
    rewardGold: 240,
    rewardShards: 6,
    titleVi: 'Bất Bại Liên Hoàn',
    titleColor: '#f43f5e',
    getProgress: (h) => ({ current: h.telemetry.bestStreak, target: 25 }),
  },
  {
    id: 'ach_parry_15',
    category: 'combat',
    nameVi: 'Bậc Thầy Phản Đòn',
    descriptionVi: 'Thực hiện Parry thành công 15 lần.',
    rewardGold: 120,
    rewardShards: 3,
    titleVi: 'Thần Khiên Parry',
    titleColor: '#38bdf8',
    getProgress: (h) => ({ current: h.telemetry.parrySuccess, target: 15 }),
  },
  {
    id: 'ach_dodge_10',
    category: 'combat',
    nameVi: 'Thân Pháp Ảo Ảnh',
    descriptionVi: 'Né thành công 10 đòn Trọng Kích của kẻ địch.',
    rewardGold: 140,
    rewardShards: 4,
    titleVi: 'Ảnh Bộ',
    titleColor: '#34d399',
    getProgress: (h) => ({ current: h.telemetry.dodgeSuccess, target: 10 }),
  },
  {
    id: 'ach_write_10',
    category: 'vocab',
    nameVi: 'Bút Lực Khai Phong',
    descriptionVi: 'Tung thành công 10 câu Trọng Kích Viết được AI chấm.',
    rewardGold: 120,
    rewardShards: 3,
    titleVi: 'Nhà Văn Chiến Trường',
    titleColor: '#fb7185',
    getProgress: (h) => ({ current: h.telemetry.writing.total, target: 10 }),
  },
  {
    id: 'ach_write_crit',
    category: 'vocab',
    nameVi: 'Tuyệt Tác Ngôn Từ',
    descriptionVi: 'Đạt ít nhất 1 câu Viết mức CRITICAL (85+ điểm AI).',
    rewardGold: 100,
    rewardShards: 3,
    titleVi: 'Thánh Bút',
    titleColor: '#fbbf24',
    getProgress: (h) => ({
      current: (Array.isArray(h?.telemetry?.writingHistory)
        ? h.telemetry.writingHistory
        : []
      ).filter((w) => w && w.verdict === 'CRITICAL').length,
      target: 1,
    }),
  },
  {
    id: 'ach_lexicon_25',
    category: 'vocab',
    nameVi: 'Kho Tàng Từ Vựng',
    descriptionVi: 'Ghi nhận ít nhất 25 từ vựng vào Sổ từ vựng.',
    rewardGold: 100,
    rewardShards: 3,
    titleVi: 'Học Giả Trẻ',
    titleColor: '#10b981',
    getProgress: (h) => ({
      current: Object.keys(
        h?.lexicon && typeof h.lexicon === 'object' ? h.lexicon : {}
      ).length,
      target: 25,
    }),
  },
  {
    id: 'ach_gold_words_10',
    category: 'vocab',
    nameVi: 'Bậc Thầy Ghi Nhớ',
    descriptionVi: 'Đạt hạng Vàng cho 10 từ vựng trong Sổ từ vựng.',
    rewardGold: 180,
    rewardShards: 5,
    titleVi: 'Hiền Triết Từ Điển',
    titleColor: '#fbbf24',
    getProgress: (h) => ({ current: countGoldMasteryWords(h), target: 10 }),
  },
  {
    id: 'ach_purify_5',
    category: 'vocab',
    nameVi: 'Người Thanh Tẩy SRS',
    descriptionVi: 'Thanh tẩy thành công 5 Mảnh Nguyền Quái Bóng Tối.',
    rewardGold: 100,
    rewardShards: 3,
    titleVi: 'Thợ Săn Bóng Tối',
    titleColor: '#c084fc',
    getProgress: (h) => ({ current: h.telemetry.purifiedCount, target: 5 }),
  },
  {
    id: 'ach_tower_5',
    category: 'challenge',
    nameVi: 'Chinh Phục Tầng Boss',
    descriptionVi: 'Vượt qua Tầng 5 Tháp Vô Tận.',
    rewardGold: 150,
    rewardShards: 4,
    titleVi: 'Người Leo Tháp',
    titleColor: '#f59e0b',
    getProgress: (h) => ({ current: h.towerBestFloor ?? 0, target: 5 }),
  },
  {
    id: 'ach_tower_10',
    category: 'challenge',
    nameVi: 'Chúa Tể Đỉnh Tháp',
    descriptionVi: 'Vượt qua Tầng 10 Tháp Vô Tận.',
    rewardGold: 300,
    rewardShards: 8,
    titleVi: 'Bá Chủ Tháp Vô Tận',
    titleColor: '#f43f5e',
    getProgress: (h) => ({ current: h.towerBestFloor ?? 0, target: 10 }),
  },
  {
    id: 'ach_arena_3',
    category: 'challenge',
    nameVi: 'Dũng Sĩ Đấu Trường',
    descriptionVi: 'Thắng 3 trận tốc độ tại Đấu Trường Bóng Ma (PvP).',
    rewardGold: 150,
    rewardShards: 4,
    titleVi: 'Đấu Sĩ PvP',
    titleColor: '#38bdf8',
    getProgress: () => ({ current: getLocalArenaWins(), target: 3 }),
  },
  {
    id: 'ach_gear_8',
    category: 'collection',
    nameVi: 'Nhà Sưu Tầm Sử Thi',
    descriptionVi: 'Sở hữu ít nhất 8 món trang bị trong hành trang.',
    rewardGold: 160,
    rewardShards: 5,
    titleVi: 'Đại Tướng Rèn Đồ',
    titleColor: '#fbbf24',
    getProgress: (h) => ({
      current: Array.isArray(h?.inventory) ? h.inventory.length : 0,
      target: 8,
    }),
  },
];

export function countClaimableAchievements(hero: HeroSaveState): number {
  const claimed = hero.claimedAchievementIds ?? [];
  return ACHIEVEMENTS.filter((ach) => {
    if (claimed.includes(ach.id)) return false;
    const { current, target } = ach.getProgress(hero);
    return current >= target;
  }).length;
}

export function getEquippedTitle(hero: HeroSaveState): AchievementDefinition | null {
  if (!hero.equippedTitleId) return null;
  const claimed = hero.claimedAchievementIds ?? [];
  if (!claimed.includes(hero.equippedTitleId)) return null;
  return ACHIEVEMENTS.find((a) => a.id === hero.equippedTitleId) ?? null;
}

export function decoratePlayerName(rawName: string, hero: HeroSaveState): string {
  const clean = rawName.trim().slice(0, 24);
  if (!clean) return clean;
  const title = getEquippedTitle(hero);
  if (!title || clean.startsWith('[')) return clean;
  return `[${title.titleVi}] ${clean}`.slice(0, 48);
}