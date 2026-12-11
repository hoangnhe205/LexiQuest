import type { HeroSaveState } from '../types/game';

export type FeatureId =
  // Mốc 0 (Mặc định)
  | 'map'
  | 'town'
  | 'inventory'
  | 'cloud_save'
  // Mốc 1 (clearedStagesCount >= 3) — Khu Công Xưởng & Đài Cổ Ngữ
  | 'forge'
  | 'gacha'
  | 'custom_dungeon'
  | 'doc_dungeon'
  | 'mastery_constellation'
  | 'scholar_estate'
  // Mốc 2 (clearedStagesCount >= 8) — Quảng Trường Học Giả
  | 'classes'
  | 'roleplay'
  | 'goal_track'
  | 'podcast'
  | 'achievements'
  | 'shadowing_coach'
  | 'scroll_debugger'
  | 'lexi_pass'
  | 'community_stories'
  // Mốc 3 (clearedStagesCount >= 36 hoặc qua Boss Ch.1 hoặc hero.level >= 8) — Thành Quách Viễn Chinh
  | 'daily_dungeon'
  | 'tower'
  | 'boss_rush'
  | 'labyrinth'
  | 'pvp'
  | 'realtime_room'
  | 'guilds'
  | 'global_raid'
  | 'cefr_exam';

export type FeatureMilestone = 0 | 1 | 2 | 3;

export type UnlockMilestoneId = 1 | 2 | 3;

export type UnlockEffectType = 'arcane_circle' | 'scroll_ember' | 'seal_shatter';

export type GuardianNpcId = 'lyra' | 'aldric' | 'valerius';

export interface UnlockMilestoneNpc {
  id: GuardianNpcId;
  nameVi: string;
  roleVi: string;
  greetingVi: string;
  guideTipVi: string;
  accentColor: string;
}

export interface UnlockMilestoneFeaturePreview {
  id: FeatureId;
  labelVi: string;
  shortDescVi: string;
}

export interface UnlockMilestoneDefinition {
  id: UnlockMilestoneId;
  areaNameVi: string;
  areaSubtitleVi: string;
  requiredLabel: string;
  requirementDetailVi: string;
  effectType: UnlockEffectType;
  accentColor: string;
  features: FeatureId[];
  featurePreviews: UnlockMilestoneFeaturePreview[];
  npc: UnlockMilestoneNpc;
}

export interface FeatureUnlockStatus {
  id: FeatureId;
  unlocked: boolean;
  milestone: FeatureMilestone;
  milestoneId: FeatureMilestone;
  requiredLabel: string;
  shortConditionVi: string;
  guideMessageVi: string;
}

export type FeatureUnlockMap = Record<FeatureId, FeatureUnlockStatus>;

interface FeatureMeta {
  milestone: FeatureMilestone;
  labelVi: string;
  shortDescVi: string;
  requiredLabel: string;
  guideMessageVi: string;
}

export const CHAPTER_1_BOSS_NODE_ID = 'meadow-stage-36';

export const FEATURE_UNLOCK_META: Record<FeatureId, FeatureMeta> = {
  // Mốc 0 (Mặc định từ đầu)
  map: {
    milestone: 0,
    labelVi: 'Bản đồ Chiến dịch',
    shortDescVi: 'Hành trình 3 chương với 108 ải tiếng Anh.',
    requiredLabel: '',
    guideMessageVi: 'Đã mở sẵn ngay từ đầu hành trình.',
  },
  town: {
    milestone: 0,
    labelVi: 'Thị Trấn',
    shortDescVi: 'Đại sảnh hội tụ các công trình Lexiconia.',
    requiredLabel: '',
    guideMessageVi: 'Đã mở sẵn ngay từ đầu hành trình.',
  },
  inventory: {
    milestone: 0,
    labelVi: 'Sổ Từ Vựng & Hành Trang',
    shortDescVi: 'Ôn tập SRS, Flashcard Blitz & phân tích học tập.',
    requiredLabel: '',
    guideMessageVi: 'Đã mở sẵn ngay từ đầu hành trình.',
  },
  cloud_save: {
    milestone: 0,
    labelVi: 'Cloud Save',
    shortDescVi: 'Đồng bộ bản lưu đa thiết bị qua mã 6 ký tự.',
    requiredLabel: '',
    guideMessageVi: 'Đã mở sẵn ngay từ đầu hành trình.',
  },

  // Mốc 1 (>= 3 ải) — Khu Công Xưởng & Đài Cổ Ngữ
  forge: {
    milestone: 1,
    labelVi: 'Lò Rèn & Khảm Ngọc',
    shortDescVi: 'Cường hóa trang bị, rèn bản vẽ, khảm ngọc & mở bảng kỹ năng.',
    requiredLabel: 'Qua Ải 3',
    guideMessageVi:
      'Vượt 3 ải Chiến dịch để mở khóa Khu Công Xưởng & Đài Cổ Ngữ (Lò Rèn, Đài Triệu Hồi, Hầm Ngục AI).',
  },
  gacha: {
    milestone: 1,
    labelVi: 'Đài Triệu Hồi 300 Cổ Vật',
    shortDescVi: 'Triệu hồi Gacha 300 món trang bị, Linh Thú Cổ Ngữ & Bách Khoa.',
    requiredLabel: 'Qua Ải 3',
    guideMessageVi:
      'Vượt 3 ải Chiến dịch để mở khóa Khu Công Xưởng & Đài Cổ Ngữ và gặp Huyền Sư Lyra.',
  },
  custom_dungeon: {
    milestone: 1,
    labelVi: 'Hầm Ngục AI',
    shortDescVi: 'Tạo ải từ chủ đề, đoạn văn hoặc quét ảnh bài học bằng Gemini AI.',
    requiredLabel: 'Qua Ải 3',
    guideMessageVi:
      'Vượt 3 ải Chiến dịch để triệu hồi Hầm Ngục AI tại Khu Công Xưởng & Đài Cổ Ngữ.',
  },
  doc_dungeon: {
    milestone: 1,
    labelVi: 'Hầm Ngục Tài Liệu Thật',
    shortDescVi: 'Dán email, bài đọc TOEIC/IELTS hoặc tài liệu IT để dựng Boss & câu hỏi ngữ cảnh.',
    requiredLabel: 'Qua Ải 3',
    guideMessageVi:
      'Vượt 3 ải Chiến dịch để mở khóa Hầm Ngục Tài Liệu Thật tại Khu Công Xưởng & Đài Cổ Ngữ.',
  },
  mastery_constellation: {
    milestone: 1,
    labelVi: 'Bản Đồ Tinh Tú Tri Thức',
    shortDescVi: 'Soi 6 chòm sao kỹ năng tiếng Anh và mở ngay bài luyện bù lỗ hổng.',
    requiredLabel: 'Qua Ải 3',
    guideMessageVi:
      'Vượt 3 ải Chiến dịch để mở khóa Bản Đồ Tinh Tú Tri Thức tại Khu Công Xưởng & Đài Cổ Ngữ.',
  },
  scholar_estate: {
    milestone: 1,
    labelVi: 'Dinh Thự Học Giả (Vườn SRS)',
    shortDescVi: 'Gieo hạt từ vựng SRS nhận Vàng/Pass XP & cử Linh Thú dự bị đi thám hiểm.',
    requiredLabel: 'Qua Ải 3',
    guideMessageVi:
      'Vượt 3 ải Chiến dịch để mở khóa Dinh Thự Học Giả (Vườn SRS & Thám Hiểm Linh Thú) cùng Huyền Sư Lyra.',
  },

  // Mốc 2 (>= 8 ải) — Quảng Trường Học Giả
  classes: {
    milestone: 2,
    labelVi: 'Đền Chức Nghiệp',
    shortDescVi: 'Chuyển đổi miễn phí 3 Chức Nghiệp chiến thuật để tối ưu lối đánh.',
    requiredLabel: 'Qua Ải 8',
    guideMessageVi:
      'Vượt 8 ải Chiến dịch để mở khóa Quảng Trường Học Giả và nhận chỉ dẫn từ Đạo Sư Aldric.',
  },
  roleplay: {
    milestone: 2,
    labelVi: 'Quán Trọ AI',
    shortDescVi: 'Nhập vai hội thoại tiếng Anh 5 lượt cùng NPC có chấm điểm & phát âm.',
    requiredLabel: 'Qua Ải 8',
    guideMessageVi:
      'Vượt 8 ải Chiến dịch để mở khóa Quán Trọ AI tại Quảng Trường Học Giả.',
  },
  goal_track: {
    milestone: 2,
    labelVi: 'Lộ Trình 30 Ngày',
    shortDescVi: 'Theo đuổi mục tiêu TOEIC 650+, IELTS 7.0 hoặc Phỏng vấn IT trong 30 ngày.',
    requiredLabel: 'Qua Ải 8',
    guideMessageVi:
      'Vượt 8 ải Chiến dịch để mở khóa Lộ Trình 30 Ngày tại Quảng Trường Học Giả.',
  },
  podcast: {
    milestone: 2,
    labelVi: 'Nghe Rảnh Tay (Podcast)',
    shortDescVi: 'Đài Cassette tự đọc từ vựng tiếng Anh rảnh tay khi di chuyển.',
    requiredLabel: 'Qua Ải 8',
    guideMessageVi:
      'Vượt 8 ải Chiến dịch để mở khóa Đài Nghe Rảnh Tay (Podcast) tại Quảng Trường Học Giả.',
  },
  achievements: {
    milestone: 2,
    labelVi: 'Thành Tựu & Huy Hiệu',
    shortDescVi: 'Chinh phục 25 mốc vinh quang, nhận thưởng lớn và ghim 3 Huy Hiệu.',
    requiredLabel: 'Qua Ải 8',
    guideMessageVi:
      'Vượt 8 ải Chiến dịch để mở khóa bảng Thành Tựu & Huy Hiệu tại Quảng Trường Học Giả.',
  },
  shadowing_coach: {
    milestone: 2,
    labelVi: 'Phòng Shadowing AI',
    shortDescVi: 'Thu âm luyện 18 câu shadowing chuẩn giọng & soi lỗi phát âm bằng Gemini AI.',
    requiredLabel: 'Qua Ải 8',
    guideMessageVi:
      'Vượt 8 ải Chiến dịch để mở khóa Phòng Luyện Shadowing & Soi Phát Âm AI tại Quảng Trường Học Giả.',
  },
  scroll_debugger: {
    milestone: 2,
    labelVi: 'Thợ Săn Lỗi Ngữ Pháp',
    shortDescVi: 'Săn lỗi ngữ pháp trên 15 Cuộn Sớ Nguyền (Giao tiếp, TOEIC & Học thuật IT).',
    requiredLabel: 'Qua Ải 8',
    guideMessageVi:
      'Vượt 8 ải Chiến dịch để mở khóa Thợ Săn Lỗi Ngữ Pháp (Scroll Debugger) tại Quảng Trường Học Giả.',
  },
  lexi_pass: {
    milestone: 2,
    labelVi: 'Mùa Giải LexiPass (30 Bậc)',
    shortDescVi: 'Chinh phục 30 bậc phần thưởng miễn phí, nhiệm vụ Ngày/Tuần & Khung Avatar Mùa.',
    requiredLabel: 'Qua Ải 8',
    guideMessageVi:
      'Vượt 8 ải Chiến dịch để mở khóa Mùa Giải Học Tập (Seasonal LexiPass 30 Bậc) cùng Đạo Sư Aldric.',
  },
  community_stories: {
    milestone: 2,
    labelVi: 'Cốt Truyện Cộng Đồng',
    shortDescVi: 'Chơi nhiệm vụ Cutscene + Boss do cộng đồng sáng tác hoặc tự viết cốt truyện song ngữ.',
    requiredLabel: 'Qua Ải 8',
    guideMessageVi:
      'Vượt 8 ải Chiến dịch để mở khóa Cốt Truyện Cộng Đồng tại Quảng Trường Học Giả.',
  },

  // Mốc 3 (>= 36 ải hoặc qua Boss Ch.1 hoặc Level >= 8) — Thành Quách Viễn Chinh
  daily_dungeon: {
    milestone: 3,
    labelVi: 'Hầm Ngục Ngày',
    shortDescVi: 'Thử thách hạt giống biến thể mỗi ngày và Bảng Xếp Hạng Top 20.',
    requiredLabel: 'Qua Ch.1 / Lv.8',
    guideMessageVi:
      'Vượt Chương 1 (36 ải / hạ Boss Ch.1) hoặc đạt Cấp 8 để mở khóa Thành Quách Viễn Chinh.',
  },
  tower: {
    milestone: 3,
    labelVi: 'Tháp Vô Tận',
    shortDescVi: 'Leo tầng Roguelike vô hạn với Lõi Nâng Cấp và Phòng Sự Kiện.',
    requiredLabel: 'Qua Ch.1 / Lv.8',
    guideMessageVi:
      'Vượt Chương 1 (36 ải / hạ Boss Ch.1) hoặc đạt Cấp 8 để tiến vào Tháp Vô Tận.',
  },
  boss_rush: {
    milestone: 3,
    labelVi: 'Boss Rush',
    shortDescVi: 'Liên chiến 3 Đại Boss Thức Tỉnh giữ nguyên HP & chọn Bùa Chú.',
    requiredLabel: 'Qua Ch.1 / Lv.8',
    guideMessageVi:
      'Vượt Chương 1 (36 ải / hạ Boss Ch.1) hoặc đạt Cấp 8 để mở khóa Boss Rush.',
  },
  labyrinth: {
    milestone: 3,
    labelVi: 'Mê Cung Cổ Ngữ',
    shortDescVi: 'Thám hiểm bản đồ phân nhánh 3 tầng, thu thập 12 Di Vật & thanh tẩy Nguyền.',
    requiredLabel: 'Qua Ch.1 / Lv.8',
    guideMessageVi:
      'Vượt Chương 1 (36 ải / hạ Boss Ch.1) hoặc đạt Cấp 8 để mở cổng Mê Cung Cổ Ngữ.',
  },
  pvp: {
    milestone: 3,
    labelVi: 'Đấu Trường PvP',
    shortDescVi: 'Thách đấu Bóng Ma 8 hiệp tính giờ & leo bảng xếp hạng Elo.',
    requiredLabel: 'Qua Ch.1 / Lv.8',
    guideMessageVi:
      'Vượt Chương 1 (36 ải / hạ Boss Ch.1) hoặc đạt Cấp 8 để mở khóa Đấu Trường PvP.',
  },
  realtime_room: {
    milestone: 3,
    labelVi: 'Phòng Đấu Realtime',
    shortDescVi: 'Ghép mã phòng 4 ký tự đấu trực tiếp 1v1 hoặc Co-op Boss cùng bạn bè.',
    requiredLabel: 'Qua Ch.1 / Lv.8',
    guideMessageVi:
      'Vượt Chương 1 (36 ải / hạ Boss Ch.1) hoặc đạt Cấp 8 để mở Phòng Đấu Realtime.',
  },
  guilds: {
    milestone: 3,
    labelVi: 'Bang Hội Học Tập',
    shortDescVi: 'Lập Bang Hội, điểm danh giữ Chuỗi Bang và kích hoạt Buff +10–15% Vàng/EXP.',
    requiredLabel: 'Qua Ch.1 / Lv.8',
    guideMessageVi:
      'Vượt Chương 1 (36 ải / hạ Boss Ch.1) hoặc đạt Cấp 8 để gia nhập Bang Hội Học Tập.',
  },
  global_raid: {
    milestone: 3,
    labelVi: 'Global Raid (World Boss)',
    shortDescVi: 'Hợp lực toàn máy chủ công kích Boss Thế Giới hàng tuần & mở Rương Tuần.',
    requiredLabel: 'Qua Ch.1 / Lv.8',
    guideMessageVi:
      'Vượt Chương 1 (36 ải / hạ Boss Ch.1) hoặc đạt Cấp 8 để tham chiến World Boss Raid.',
  },
  cefr_exam: {
    milestone: 3,
    labelVi: 'Sát Hạch CEFR',
    shortDescVi: 'Bài thi chuẩn hóa 5 kỹ năng 10 phút và xuất Chứng Chỉ Pixel RPG PNG.',
    requiredLabel: 'Qua Ch.1 / Lv.8',
    guideMessageVi:
      'Vượt Chương 1 (36 ải / hạ Boss Ch.1) hoặc đạt Cấp 8 để bước vào Phòng Sát Hạch CEFR.',
  },
};

const M1_FEATURES: FeatureId[] = [
  'forge',
  'gacha',
  'custom_dungeon',
  'doc_dungeon',
  'mastery_constellation',
  'scholar_estate',
];
const M2_FEATURES: FeatureId[] = [
  'classes',
  'roleplay',
  'goal_track',
  'podcast',
  'achievements',
  'shadowing_coach',
  'scroll_debugger',
  'lexi_pass',
  'community_stories',
];
const M3_FEATURES: FeatureId[] = [
  'daily_dungeon',
  'tower',
  'boss_rush',
  'labyrinth',
  'pvp',
  'realtime_room',
  'guilds',
  'global_raid',
  'cefr_exam',
];

function buildPreviews(ids: FeatureId[]): UnlockMilestoneFeaturePreview[] {
  return ids.map((id) => ({
    id,
    labelVi: FEATURE_UNLOCK_META[id].labelVi,
    shortDescVi: FEATURE_UNLOCK_META[id].shortDescVi,
  }));
}

export const UNLOCK_MILESTONES: readonly UnlockMilestoneDefinition[] = [
  {
    id: 1,
    areaNameVi: 'Khu Công Xưởng & Đài Cổ Ngữ',
    areaSubtitleVi: 'Mốc 1 · Khai Mở Rèn Đúc & Triệu Hồi',
    requiredLabel: 'Qua Ải 3',
    requirementDetailVi: 'Vượt tối thiểu 3 ải Chiến dịch',
    effectType: 'arcane_circle',
    accentColor: '#c084fc',
    features: M1_FEATURES,
    featurePreviews: buildPreviews(M1_FEATURES),
    npc: {
      id: 'lyra',
      nameVi: 'Huyền Sư Lyra',
      roleVi: 'Người Giữ Đài Triệu Hồi',
      greetingVi:
        'Chào lữ khách trẻ! Ba ấn cổ ngữ đầu tiên vừa thức tỉnh nhờ bước chân ngươi. Ta là Huyền Sư Lyra — từ nay Lò Rèn Khảm Ngọc, Đài Triệu Hồi 300 Cổ Vật và Hầm Ngục AI đã sẵn sàng phụng sự hành trình ngôn từ của ngươi!',
      guideTipVi:
        'Mẹo từ Lyra: Hãy dùng 3 Cuộn Triệu Hồi khởi đầu tại Đài Cổ Ngữ, sau đó ghé Lò Rèn cường hóa vũ khí hoặc tạo Hầm Ngục AI theo đúng chủ đề bạn đang học.',
      accentColor: '#c084fc',
    },
  },
  {
    id: 2,
    areaNameVi: 'Quảng Trường Học Giả',
    areaSubtitleVi: 'Mốc 2 · Đánh Thức Nghệ Thuật Giao Tiếp',
    requiredLabel: 'Qua Ải 8',
    requirementDetailVi: 'Vượt tối thiểu 8 ải Chiến dịch',
    effectType: 'scroll_ember',
    accentColor: '#f59e0b',
    features: M2_FEATURES,
    featurePreviews: buildPreviews(M2_FEATURES),
    npc: {
      id: 'aldric',
      nameVi: 'Đạo Sư Aldric',
      roleVi: 'Cựu Kiếm Sĩ & Chủ Quán Trọ',
      greetingVi:
        'Khá lắm! Ngươi đã trụ vững qua 8 trận chiến mà vẫn giữ được ngọn lửa hiếu học. Ta là Đạo Sư Aldric — Quảng Trường Học Giả nay mở rộng cửa đón ngươi vào Đền Chức Nghiệp, Quán Trọ AI, Lộ Trình 30 Ngày, Đài Podcast và Bảng Thành Tựu!',
      guideTipVi:
        'Mẹo từ Aldric: Hãy chọn Lộ Trình 30 Ngày (TOEIC/IELTS/IT) để nhận thưởng đều mỗi ngày và ghé Quán Trọ AI luyện hội thoại thực chiến 5 lượt cùng cư dân.',
      accentColor: '#f59e0b',
    },
  },
  {
    id: 3,
    areaNameVi: 'Thành Quách Viễn Chinh',
    areaSubtitleVi: 'Mốc 3 · Phá Vỡ Phong Ấn Endgame & Cộng Đồng',
    requiredLabel: 'Qua Ch.1 / Lv.8',
    requirementDetailVi: 'Vượt 36 ải, hạ Boss Chương 1 hoặc đạt Cấp 8',
    effectType: 'seal_shatter',
    accentColor: '#34d399',
    features: M3_FEATURES,
    featurePreviews: buildPreviews(M3_FEATURES),
    npc: {
      id: 'valerius',
      nameVi: 'Tổng Chỉ Huy Valerius',
      roleVi: 'Người Gác Cổng Viễn Chinh',
      greetingVi:
        'Phong ấn Thành Quách đã vỡ tan trước bản lĩnh của ngươi! Ta là Tổng Chỉ Huy Valerius — cánh cổng Mê Cung Cổ Ngữ, Boss Rush, Tháp Vô Tận, Sát Hạch CEFR và toàn bộ chiến trường Cộng Đồng / Realtime nay chính thức thuộc về ngươi!',
      guideTipVi:
        'Mẹo từ Valerius: Gia nhập Bang Hội Học Tập để kích hoạt Buff +10–15% Vàng/EXP trước khi tiến vào Mê Cung 3 tầng, Boss Rush hay thi Sát Hạch CEFR lấy chứng chỉ PNG.',
      accentColor: '#34d399',
    },
  },
] as const;

export const UNLOCK_MILESTONES_BY_ID: Record<
  UnlockMilestoneId,
  UnlockMilestoneDefinition
> = {
  1: UNLOCK_MILESTONES[0],
  2: UNLOCK_MILESTONES[1],
  3: UNLOCK_MILESTONES[2],
};

export function getUnlockMilestoneById(
  id: UnlockMilestoneId
): UnlockMilestoneDefinition {
  return UNLOCK_MILESTONES_BY_ID[id];
}

export const ALL_FEATURE_IDS = Object.keys(FEATURE_UNLOCK_META) as FeatureId[];

/** Chuẩn hóa danh sách mốc đã xem lễ mở khóa (tương thích ngược cho save cũ) */
export function normalizeSeenUnlockMilestones(
  raw?: unknown
): UnlockMilestoneId[] {
  if (!Array.isArray(raw)) return [];
  const valid = new Set<UnlockMilestoneId>();
  for (const item of raw) {
    if (item === 1 || item === 2 || item === 3) {
      valid.add(item);
    }
  }
  return Array.from(valid).sort((a, b) => a - b);
}

/** Đếm số ải chiến dịch duy nhất đã vượt (loại trừ ải hướng dẫn tutorial nếu có) */
export function getClearedStagesCount(
  hero: Pick<HeroSaveState, 'clearedNodeIds'>
): number {
  if (!Array.isArray(hero.clearedNodeIds)) return 0;
  const unique = new Set<string>();
  for (const rawId of hero.clearedNodeIds) {
    if (typeof rawId !== 'string') continue;
    const id = rawId.trim();
    if (!id || id === 'tutorial' || id.startsWith('tutorial-')) continue;
    unique.add(id);
  }
  return unique.size;
}

/** Kiểm tra từng mốc (0..3) đã đủ điều kiện mở khóa theo tiến trình chơi hay chưa */
export function getUnlockedMilestoneFlags(
  hero: Pick<HeroSaveState, 'clearedNodeIds' | 'level'>
): Record<FeatureMilestone, boolean> {
  const clearedStagesCount = getClearedStagesCount(hero);
  const clearedBossCh1 =
    Array.isArray(hero.clearedNodeIds) &&
    hero.clearedNodeIds.includes(CHAPTER_1_BOSS_NODE_ID);
  const heroLevel =
    typeof hero.level === 'number' && Number.isFinite(hero.level)
      ? hero.level
      : 1;

  return {
    0: true,
    1: clearedStagesCount >= 3,
    2: clearedStagesCount >= 8,
    3: clearedStagesCount >= 36 || clearedBossCh1 || heroLevel >= 8,
  };
}

/**
 * Hàm thuần tính bản đồ trạng thái mở khóa theo tiến trình chơi (KHÔNG có nút mở khóa tự do):
 * - Mốc 0 (Mặc định): map, town, inventory, cloud_save
 * - Mốc 1 (clearedStagesCount >= 3): forge, gacha, custom_dungeon
 * - Mốc 2 (clearedStagesCount >= 8): classes, roleplay, goal_track, podcast, achievements
 * - Mốc 3 (clearedStagesCount >= 36 hoặc đã hạ Boss Ch.1 hoặc hero.level >= 8):
 *   daily_dungeon, tower, boss_rush, labyrinth, pvp, realtime_room, guilds, global_raid, cefr_exam
 */
export function getFeatureUnlockMap(
  hero: Pick<HeroSaveState, 'clearedNodeIds' | 'level'>
): FeatureUnlockMap {
  const unlockedByMilestone = getUnlockedMilestoneFlags(hero);

  const result = {} as FeatureUnlockMap;
  for (const id of ALL_FEATURE_IDS) {
    const meta = FEATURE_UNLOCK_META[id];
    result[id] = {
      id,
      unlocked: unlockedByMilestone[meta.milestone],
      milestone: meta.milestone,
      milestoneId: meta.milestone,
      requiredLabel: meta.requiredLabel,
      shortConditionVi: meta.requiredLabel,
      guideMessageVi: meta.guideMessageVi,
    };
  }
  return result;
}

/**
 * Trả về danh sách các mốc (1, 2, 3) đã đủ điều kiện mở khóa
 * nhưng chưa có trong `hero.seenUnlockMilestones`, sắp xếp tăng dần `1 -> 2 -> 3`.
 */
export function getPendingUnlockMilestones(
  hero: Pick<HeroSaveState, 'clearedNodeIds' | 'level' | 'seenUnlockMilestones'>
): UnlockMilestoneId[] {
  const unlockedByMilestone = getUnlockedMilestoneFlags(hero);
  const seen = new Set(normalizeSeenUnlockMilestones(hero.seenUnlockMilestones));
  const pending: UnlockMilestoneId[] = [];
  const ordered: UnlockMilestoneId[] = [1, 2, 3];

  for (const milestoneId of ordered) {
    if (unlockedByMilestone[milestoneId] && !seen.has(milestoneId)) {
      pending.push(milestoneId);
    }
  }
  return pending;
}

export function isFeatureUnlocked(
  hero: Pick<HeroSaveState, 'clearedNodeIds' | 'level'>,
  featureId: FeatureId
): boolean {
  return getFeatureUnlockMap(hero)[featureId].unlocked;
}
