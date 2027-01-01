import type { UiLanguage } from '../types/game';
import type { LanguagePackManifest } from '../types/languagePack';
import type { WorkbenchId } from './screenStack';

export type ActiveTargetLang = 'en' | 'ja' | 'zh';

export type SkillToolId =
  | 'fluency_blitz'
  | 'morpheme_forge'
  | 'cloze_deduction'
  | 'scroll_debugger'
  | 'cefr_exam'
  | 'radical_fusion'
  | 'tone_blade'
  | 'celestial_brush';

export interface WorkbenchTabDef {
  id: string;
  labelVi: string;
  labelEn: string;
  shortLabelVi?: string;
  shortLabelEn?: string;
  descVi: string;
  descEn: string;
  icon: string;
  keywords: readonly string[];
  tier: 'core' | 'endgame';
}

export interface WorkbenchDef {
  id: WorkbenchId;
  titleVi: string;
  titleEn: string;
  pillarTitleVi: string;
  pillarTitleEn: string;
  pillarDescVi: string;
  pillarDescEn: string;
  icon: string;
  accentColor: string;
  borderClass: string;
  tabs: readonly WorkbenchTabDef[];
}

export interface SkillToolDef {
  id: SkillToolId;
  labelVi: string;
  labelEn: string;
  descVi: string;
  descEn: string;
  badge: string;
  icon: string;
  accentClass: string;
  languages: readonly ActiveTargetLang[];
  keywords: readonly string[];
}

export interface TabUnlockHeroStats {
  level: number;
  clearedStagesCount: number;
  clearedChapter1Boss?: boolean;
}

export interface TabUnlockState {
  tabId: string;
  unlocked: boolean;
  tier: 'core' | 'endgame';
  canPreview: boolean;
  badgeVi: string | null;
  badgeEn: string | null;
}

export interface QuickTravelEntry {
  id: string;
  workbenchId: WorkbenchId;
  tab: string;
  subSheetId?: string;
  label: string;
  desc: string;
  icon: string;
  keywords: string[];
  categoryLabel: string;
}

export const MAIN_WORKBENCH_IDS: readonly WorkbenchId[] = [
  'atlas',
  'academy',
  'armory',
  'hall',
  'chronicle',
];

export const ALL_WORKBENCH_IDS: readonly WorkbenchId[] = [
  'atlas',
  'armory',
  'academy',
  'hall',
  'chronicle',
  'system',
];

export const WORKBENCH_CATALOG: Readonly<Record<WorkbenchId, WorkbenchDef>> = {
  atlas: {
    id: 'atlas',
    titleVi: 'Bản Đồ Viễn Chinh',
    titleEn: 'Adventure Atlas',
    pillarTitleVi: 'Cổng Viễn Chinh',
    pillarTitleEn: 'Adventure Gate',
    pillarDescVi: 'Chiến dịch 108 ải, Tháp, Boss Rush & Mê Cung.',
    pillarDescEn: '108-stage campaign, Tower, Boss Rush & Labyrinth.',
    icon: '⚔️',
    accentColor: '#fb7185',
    borderClass: 'border-rose-400/70 hover:border-rose-300',
    tabs: [
      {
        id: 'campaign',
        labelVi: 'Chiến Dịch 108 Ải',
        labelEn: '108-Stage Campaign',
        shortLabelVi: 'Chiến Dịch',
        shortLabelEn: 'Campaign',
        descVi: 'Bản đồ 3 chương Meadow, Clockwork, Citadel & Hầm Ngục AI.',
        descEn: '3-chapter campaign map & AI/Doc Dungeons.',
        icon: '🗺️',
        keywords: ['map', 'ban do', 'chien dich', '108', 'campaign', 'stage', 'meadow', 'clockwork', 'citadel'],
        tier: 'core',
      },
      {
        id: 'daily_tower',
        labelVi: 'Daily & Tháp',
        labelEn: 'Daily & Tower',
        shortLabelVi: 'Daily/Tháp',
        shortLabelEn: 'Daily/Tower',
        descVi: 'Hầm Ngục biến thể hàng ngày & Tháp Vô Tận leo tầng.',
        descEn: 'Daily Dungeon modifiers & Endless Tower climb.',
        icon: '🗼',
        keywords: ['daily', 'tower', 'thap', 'vo tan', 'ham nguc ngay', 'endless', 'dungeon'],
        tier: 'core',
      },
      {
        id: 'boss_rush',
        labelVi: 'Boss Rush',
        labelEn: 'Boss Rush',
        shortLabelVi: 'Boss Rush',
        shortLabelEn: 'Boss Rush',
        descVi: 'Liên chiến 3 Đại Boss thức tỉnh theo tốc độ lượt.',
        descEn: 'Chain-fight 3 Awakened Bosses for speed rewards.',
        icon: '💀',
        keywords: ['boss', 'rush', 'dai boss', 'endgame', 'lien chien'],
        tier: 'endgame',
      },
      {
        id: 'labyrinth',
        labelVi: 'Mê Cung Cổ Ngữ',
        labelEn: 'Runic Labyrinth',
        shortLabelVi: 'Mê Cung',
        shortLabelEn: 'Labyrinth',
        descVi: 'Roguelike 3 tầng phân nhánh, Di Vật & Nguyền Rủa.',
        descEn: '3-floor branching roguelike with Relics & Curses.',
        icon: '🧭',
        keywords: ['labyrinth', 'maze', 'me cung', 'roguelike', 'di vat', 'relic'],
        tier: 'endgame',
      },
    ],
  },

  armory: {
    id: 'armory',
    titleVi: 'Hiệp Sĩ & Kho Đồ',
    titleEn: 'Hero & Armory',
    pillarTitleVi: 'Xưởng Rèn & Cổ Ngữ',
    pillarTitleEn: 'Forge & Altar',
    pillarDescVi: 'Hiệp sĩ, Gacha 300 món, Lò Rèn & Linh Thú.',
    pillarDescEn: 'Hero build, 300-item Gacha, Forge & Companions.',
    icon: '🛡️',
    accentColor: '#f59e0b',
    borderClass: 'border-amber-400/70 hover:border-amber-300',
    tabs: [
      {
        id: 'hero',
        labelVi: 'Hiệp Sĩ & Build',
        labelEn: 'Hero & Build',
        shortLabelVi: 'Hiệp Sĩ',
        shortLabelEn: 'Hero',
        descVi: 'Chức nghiệp, Hào quang, Elo song song & Quán Trọ vật phẩm.',
        descEn: 'Class, Aura, Parallel Elo & Tavern shop.',
        icon: '🧑‍🎤',
        keywords: ['hero', 'hiep si', 'class', 'chuc nghiep', 'aura', 'hao quang', 'elo', 'tavern', 'build'],
        tier: 'core',
      },
      {
        id: 'gacha',
        labelVi: 'Đài Gacha & Bách Khoa',
        labelEn: 'Gacha & Codex',
        shortLabelVi: 'Gacha',
        shortLabelEn: 'Gacha',
        descVi: 'Triệu hồi 300 Cổ Vật, Hợp thành 5→1 & Bách khoa.',
        descEn: 'Summon 300 relics, fuse duplicates & inspect codex.',
        icon: '✨',
        keywords: ['gacha', 'trieu hoi', 'summon', 'bach khoa', 'encyclopedia', '300', 'co vat'],
        tier: 'core',
      },
      {
        id: 'forge',
        labelVi: 'Lò Rèn & Ấn',
        labelEn: 'Forge & Affixes',
        shortLabelVi: 'Lò Rèn',
        shortLabelEn: 'Forge',
        descVi: 'Trang bị, cường hóa, khảm ngọc, Ấn Cơ Học & Cây kỹ năng.',
        descEn: 'Gear, upgrades, gem sockets, mechanical affixes & skills.',
        icon: '🔨',
        keywords: ['forge', 'lo ren', 'trang bi', 'ngoc', 'gem', 'affix', 'an co hoc', 'skill tree', 'loadout'],
        tier: 'core',
      },
      {
        id: 'companions',
        labelVi: 'Linh Thú',
        labelEn: 'Companions',
        shortLabelVi: 'Linh Thú',
        shortLabelEn: 'Pets',
        descVi: 'Đồng hành tiến hóa theo từ vựng vàng & Pet Gacha.',
        descEn: 'Evolving study pets & Gacha companion slots.',
        icon: '🐾',
        keywords: ['companion', 'pet', 'linh thu', 'dong hanh', 'thu cung'],
        tier: 'core',
      },
    ],
  },

  academy: {
    id: 'academy',
    titleVi: 'Học Viện Học Giả',
    titleEn: 'Scholar Academy',
    pillarTitleVi: 'Tháp Học Viện',
    pillarTitleEn: 'Scholar Tower',
    pillarDescVi: 'Ôn FSRS-6, Phòng Kỹ Năng, AI Studio & CEFR.',
    pillarDescEn: 'FSRS-6 review, Skill Lab, AI Studio & Analytics.',
    icon: '📚',
    accentColor: '#22d3ee',
    borderClass: 'border-cyan-400/70 hover:border-cyan-300',
    tabs: [
      {
        id: 'memory',
        labelVi: 'FSRS-6 & Vườn SRS',
        labelEn: 'FSRS-6 & Garden',
        shortLabelVi: 'FSRS-6',
        shortLabelEn: 'Memory',
        descVi: 'Trạm Ký Ức FSRS-6, Hạt Hắc Ám, Vườn SRS, Sổ từ & Web Loot.',
        descEn: 'FSRS-6 hub, Dark Seeds, SRS Garden, Lexicon & Web Loot.',
        icon: '🧠',
        keywords: ['fsrs', 'memory', 'ky uc', 'srs', 'garden', 'vuon', 'lexicon', 'so tu vung', 'web loot', 'hat giong'],
        tier: 'core',
      },
      {
        id: 'skills',
        labelVi: 'Phòng Kỹ Năng',
        labelEn: 'Skill Lab',
        shortLabelVi: 'Kỹ Năng',
        shortLabelEn: 'Skills',
        descVi: 'Công cụ rèn phản xạ được lọc theo ngôn ngữ đích (EN / JA / ZH).',
        descEn: 'Targeted drills filtered by active language pack.',
        icon: '⚡',
        keywords: ['skills', 'ky nang', 'drill', 'luyen tap', 'blitz', 'morpheme', 'cloze', 'tone', 'brush', 'radical', 'cefr'],
        tier: 'core',
      },
      {
        id: 'ai_studio',
        labelVi: 'AI Studio & Podcast',
        labelEn: 'AI Studio & Podcast',
        shortLabelVi: 'AI Studio',
        shortLabelEn: 'AI Studio',
        descVi: 'Đấu khẩu Roleplay AI, Shadowing Mic, Podcast FM & Hầm Ngục Tài Liệu.',
        descEn: 'AI Roleplay Duel, Shadowing Coach, Podcast & Doc Dungeon.',
        icon: '🎙️',
        keywords: ['ai', 'roleplay', 'dau khau', 'tavern', 'podcast', 'fm', 'shadowing', 'mic', 'doc dungeon', 'tai lieu'],
        tier: 'core',
      },
      {
        id: 'analytics',
        labelVi: 'Năng Lực & CEFR',
        labelEn: 'Analytics & CEFR',
        shortLabelVi: 'Năng Lực',
        shortLabelEn: 'Analytics',
        descVi: 'Biểu đồ Radar, Heatmap 12 tuần, Tinh Tú Tri Thức & Lịch sử.',
        descEn: 'Skill Radar, 12-week Heatmap, Constellation & weakness coach.',
        icon: '📊',
        keywords: ['analytics', 'thong ke', 'radar', 'heatmap', 'nang luc', 'constellation', 'tinh tu', 'cefr'],
        tier: 'core',
      },
    ],
  },

  hall: {
    id: 'hall',
    titleVi: 'Sảnh Cộng Đồng',
    titleEn: 'Guild & Arena Hall',
    pillarTitleVi: 'Sảnh Cộng Đồng',
    pillarTitleEn: 'Community Hall',
    pillarDescVi: 'Đấu trường Lớp Học, 1v1 Realtime, PvP & Bang Hội.',
    pillarDescEn: 'Classroom Live, 1v1 Realtime, PvP & Study Guilds.',
    icon: '🏟️',
    accentColor: '#818cf8',
    borderClass: 'border-indigo-400/70 hover:border-indigo-300',
    tabs: [
      {
        id: 'classroom',
        labelVi: 'Đấu Trường Lớp Học',
        labelEn: 'Classroom Arena',
        shortLabelVi: 'Lớp Học',
        shortLabelEn: 'Classroom',
        descVi: 'Tổ chức & tham gia phòng học trực tiếp bằng mã 6 số.',
        descEn: 'Host or join live classroom sessions with a 6-digit PIN.',
        icon: '🎓',
        keywords: ['classroom', 'lop hoc', 'pin', 'quiz', 'live', 'host', 'student', 'giao vien'],
        tier: 'core',
      },
      {
        id: 'realtime',
        labelVi: '1v1 / Co-op Realtime',
        labelEn: '1v1 / Co-op Live',
        shortLabelVi: 'Realtime',
        shortLabelEn: 'Realtime',
        descVi: 'Ghép mã phòng 4 ký tự đấu tốc độ 1v1 hoặc Co-op Boss.',
        descEn: '4-char room code for live 1v1 duels or Co-op Boss.',
        icon: '📡',
        keywords: ['realtime', '1v1', 'coop', 'co-op', 'phong dau', 'live'],
        tier: 'core',
      },
      {
        id: 'pvp',
        labelVi: 'Async PvP',
        labelEn: 'Async PvP',
        shortLabelVi: 'PvP',
        shortLabelEn: 'PvP',
        descVi: 'Đấu Bóng Ma 8 hiệp leo hạng Elo & Thách đấu bạn bè.',
        descEn: '8-round Ghost duels, Elo ladder & challenge links.',
        icon: '🏆',
        keywords: ['pvp', 'arena', 'dau truong', 'bong ma', 'ghost', 'challenge', 'elo'],
        tier: 'core',
      },
      {
        id: 'guild_raid',
        labelVi: 'Bang Hội & Raid',
        labelEn: 'Guild & Raid',
        shortLabelVi: 'Bang/Raid',
        shortLabelEn: 'Guild/Raid',
        descVi: 'Bang hội học tập (+15% buff), Kho đồ & World Boss Raid.',
        descEn: 'Study Guilds (+15% buff), Vault & Global World Boss Raid.',
        icon: '👥',
        keywords: ['guild', 'bang hoi', 'raid', 'world boss', 'kho bang', 'boss tuan'],
        tier: 'core',
      },
    ],
  },

  chronicle: {
    id: 'chronicle',
    titleVi: 'Đài Biên Niên Sử',
    titleEn: 'Chronicle & Codex',
    pillarTitleVi: 'Đài Biên Niên Sử',
    pillarTitleEn: 'Chronicle Spire',
    pillarDescVi: 'Visual Novel, 9 Nhật Ký, 3 Kết Cục & Thành Tựu.',
    pillarDescEn: 'Visual Novel, 9 Diaries, 3 Endings & Achievements.',
    icon: '📜',
    accentColor: '#c084fc',
    borderClass: 'border-violet-400/70 hover:border-violet-300',
    tabs: [
      {
        id: 'story',
        labelVi: 'Visual Novel & Cutscene',
        labelEn: 'Visual Novel & Stories',
        shortLabelVi: 'Cốt Truyện',
        shortLabelEn: 'Story',
        descVi: 'Biên Niên Sử tương tác NPC & Cốt truyện cộng đồng.',
        descEn: 'Branching NPC Visual Novel & Community Stories.',
        icon: '🎬',
        keywords: ['story', 'visual novel', 'vn', 'cutscene', 'bien nien su', 'cot truyen', 'npc', 'community story'],
        tier: 'core',
      },
      {
        id: 'library',
        labelVi: '9 Nhật Ký & 3 Kết Cục',
        labelEn: 'Diaries & Endings',
        shortLabelVi: 'Thư Viện',
        shortLabelEn: 'Library',
        descVi: 'Xem lại Cutscene, 9 trang nhật ký bí mật & 3 kết cục.',
        descEn: 'Replay cutscenes, 9 secret diaries & 3 story endings.',
        icon: '📖',
        keywords: ['library', 'thu vien', 'diary', 'nhat ky', 'ending', 'ket cuc', 'memory library'],
        tier: 'core',
      },
      {
        id: 'progress',
        labelVi: 'Thành Tựu & LexiPass',
        labelEn: 'Achievements & Pass',
        shortLabelVi: 'Tiến Độ',
        shortLabelEn: 'Progress',
        descVi: '25 Thành Tựu, Mùa giải LexiPass 30 bậc, Lộ trình 30 ngày & Nhiệm vụ ngày.',
        descEn: '25 Achievements, 30-tier LexiPass, 30-day track & Daily Quests.',
        icon: '👑',
        keywords: ['achievement', 'thanh tuu', 'lexipass', 'pass', 'mua giai', 'goal', 'lo trinh', 'daily quest', 'nhiem vu'],
        tier: 'core',
      },
    ],
  },

  system: {
    id: 'system',
    titleVi: 'Cài Đặt Hệ Thống',
    titleEn: 'System Quick Drawer',
    pillarTitleVi: 'Hệ Thống',
    pillarTitleEn: 'System',
    pillarDescVi: 'Ngôn ngữ, Âm thanh, Cloud Save & Trợ năng.',
    pillarDescEn: 'Language, Audio, Cloud Save & Accessibility.',
    icon: '⚙️',
    accentColor: '#94a3b8',
    borderClass: 'border-slate-500/70 hover:border-slate-300',
    tabs: [
      {
        id: 'language',
        labelVi: 'Gói Ngôn Ngữ & VI/EN',
        labelEn: 'Language & Packs',
        shortLabelVi: 'Ngôn Ngữ',
        shortLabelEn: 'Language',
        descVi: 'Chuyển gói học EN / JA / ZH, JSON tự tạo & giao diện VI/EN.',
        descEn: 'Switch EN / JA / ZH learning packs, custom JSON & UI VI/EN.',
        icon: '🌐',
        keywords: ['language', 'ngon ngu', 'pack', 'goi', 'english', 'japanese', 'chinese', 'en', 'ja', 'zh', 'vi'],
        tier: 'core',
      },
      {
        id: 'audio_input',
        labelVi: 'Âm Thanh & Tay Cầm',
        labelEn: 'Audio & Gamepad',
        shortLabelVi: 'Âm Thanh',
        shortLabelEn: 'Audio',
        descVi: 'Trộn âm BGM/SFX/Voice, tay cầm Gamepad & sao lưu Save JSON.',
        descEn: 'BGM/SFX/Voice mixer, Gamepad status & local JSON backup.',
        icon: '🎧',
        keywords: ['audio', 'sound', 'am thanh', 'bgm', 'sfx', 'voice', 'gamepad', 'tay cam', 'backup', 'json'],
        tier: 'core',
      },
      {
        id: 'cloud_save',
        labelVi: 'Cloud Save & Backup',
        labelEn: 'Cloud Save & PWA',
        shortLabelVi: 'Cloud Save',
        shortLabelEn: 'Cloud Save',
        descVi: 'Đồng bộ đám mây bằng mã 6 ký tự & cài đặt PWA offline.',
        descEn: '6-char cloud sync code & offline PWA installation.',
        icon: '☁️',
        keywords: ['cloud', 'save', 'dong bo', 'sync', 'pwa', 'install', 'cai app', 'backup'],
        tier: 'core',
      },
      {
        id: 'visual_a11y',
        labelVi: 'Đồ Họa & Trợ Năng',
        labelEn: 'Visual & A11y',
        shortLabelVi: 'Đồ Họa',
        shortLabelEn: 'Visual',
        descVi: 'Spritesheet, Parallax, Đánh nhanh, gợi ý phím & rung phản hồi.',
        descEn: 'Spritesheet, Parallax, Fast Battle, hotkey hints & haptics.',
        icon: '🎨',
        keywords: ['visual', 'do hoa', 'sprite', 'parallax', 'fast battle', 'haptics', 'rung', 'hotkey', 'fullscreen'],
        tier: 'core',
      },
    ],
  },
};

export const SKILL_TOOLS_CATALOG: readonly SkillToolDef[] = [
  {
    id: 'fluency_blitz',
    labelVi: 'Fluency Blitz',
    labelEn: 'Fluency Blitz',
    descVi: 'Luyện phản xạ tốc độ các từ đã thuần thục (S ≥ 14 ngày).',
    descEn: 'High-speed recall drill for high-stability words (S ≥ 14d).',
    badge: 'ALL LANG',
    icon: '⚡',
    accentClass: 'border-emerald-400/75 hover:border-emerald-300 text-emerald-300',
    languages: ['en', 'ja', 'zh'],
    keywords: ['fluency', 'blitz', 'phan xa', 'toc do', 'fsrs'],
  },
  {
    id: 'morpheme_forge',
    labelVi: 'Giả Kim Hình Vị',
    labelEn: 'Morpheme Forge',
    descVi: 'Ghép tiền tố, gốc từ & hậu tố tiếng Anh tạo Collocation mạnh.',
    descEn: 'Fuse English prefixes, roots, and suffixes into collocations.',
    badge: 'EN',
    icon: '⚗️',
    accentClass: 'border-amber-400/75 hover:border-amber-300 text-amber-300',
    languages: ['en'],
    keywords: ['morpheme', 'gia kim', 'hinh vi', 'root', 'prefix', 'suffix', 'collocation'],
  },
  {
    id: 'cloze_deduction',
    labelVi: 'Giải Mã Cloze',
    labelEn: 'Cloze Deduction',
    descVi: 'Suy luận điền khuyết ngữ cảnh để mở phong ấn tri thức.',
    descEn: 'Deduce missing words from context to break arcane seals.',
    badge: 'ALL LANG',
    icon: '🧩',
    accentClass: 'border-violet-400/75 hover:border-violet-300 text-violet-300',
    languages: ['en', 'ja', 'zh'],
    keywords: ['cloze', 'giai ma', 'dien khuyet', 'context', 'ngu canh'],
  },
  {
    id: 'scroll_debugger',
    labelVi: 'Scroll Debugger',
    labelEn: 'Scroll Debugger',
    descVi: 'Thanh tẩy 15 Cuộn Sớ Nguyền bằng cách bắt lỗi ngữ pháp tiếng Anh.',
    descEn: 'Purify 15 cursed scrolls by debugging English grammar errors.',
    badge: 'EN',
    icon: '🐛',
    accentClass: 'border-emerald-400/75 hover:border-emerald-300 text-emerald-300',
    languages: ['en'],
    keywords: ['scroll', 'debugger', 'ngu phap', 'grammar', 'sua loi', 'cuon so'],
  },
  {
    id: 'cefr_exam',
    labelVi: 'CEFR Exam',
    labelEn: 'CEFR Exam',
    descVi: 'Sát hạch 5 kỹ năng tiếng Anh & xuất Chứng Chỉ PNG.',
    descEn: 'Take the 5-skill English proficiency exam and export PNG certificate.',
    badge: 'CEFR',
    icon: '🎓',
    accentClass: 'border-sky-400/75 hover:border-sky-300 text-sky-300',
    languages: ['en'],
    keywords: ['cefr', 'exam', 'sat hach', 'chung chi', 'certificate', 'thi'],
  },
  {
    id: 'radical_fusion',
    labelVi: 'Hợp Thành Bộ Thủ',
    labelEn: 'Radical Fusion',
    descVi: 'Ghép & phân rã bộ thủ Kanji/Hanzi mở khóa bí thuật cổ ngữ.',
    descEn: 'Fuse and deconstruct Kanji/Hanzi radicals for runic strikes.',
    badge: 'JA / ZH',
    icon: '🀄',
    accentClass: 'border-rose-400/75 hover:border-rose-300 text-rose-300',
    languages: ['ja', 'zh'],
    keywords: ['radical', 'bo thu', 'kanji', 'hanzi', 'hop thanh', 'phan ra'],
  },
  {
    id: 'tone_blade',
    labelVi: 'Kiếm Khí Thanh Điệu',
    labelEn: 'Tone Blade',
    descVi: 'Chém đường cao độ Mic (pitchy) & luyện tai 25 cặp tối thiểu.',
    descEn: 'Slash pitch contours with Mic or train on 25 minimal pairs.',
    badge: 'JA / ZH',
    icon: '🎵',
    accentClass: 'border-cyan-400/75 hover:border-cyan-300 text-cyan-300',
    languages: ['ja', 'zh'],
    keywords: ['tone', 'thanh dieu', 'pitch', 'kiem khi', 'cap toi thieu', 'minimal pair'],
  },
  {
    id: 'celestial_brush',
    labelVi: 'Bút Pháp Thiên Giới',
    labelEn: 'Celestial Brush',
    descVi: 'Luyện thứ tự nét Kanji/Hanzi kiểu Sumi-e (20 chữ offline + CDN).',
    descEn: 'Trace Kanji/Hanzi stroke order Sumi-e style (20 offline + CDN).',
    badge: 'JA / ZH',
    icon: '🖌️',
    accentClass: 'border-amber-400/75 hover:border-amber-300 text-amber-300',
    languages: ['ja', 'zh'],
    keywords: ['brush', 'but phap', 'sumi-e', 'stroke', 'viet chu', 'kanji', 'hanzi'],
  },
];

export function resolveActiveTargetLang(
  packId?: string | null,
  manifests: readonly LanguagePackManifest[] = []
): ActiveTargetLang {
  const clean = String(packId ?? '').trim().toLowerCase();
  if (!clean || clean === 'en-cefr' || clean === 'en') return 'en';
  if (clean === 'ja-jlpt' || clean === 'ja' || clean.startsWith('ja-')) return 'ja';
  if (clean === 'zh-hsk' || clean === 'zh' || clean.startsWith('zh-')) return 'zh';

  const matched = manifests.find((m) => m.id.toLowerCase() === clean);
  if (matched?.targetLang === 'ja') return 'ja';
  if (matched?.targetLang === 'zh') return 'zh';
  return 'en';
}

export function getWorkbenchDef(id: WorkbenchId): WorkbenchDef {
  return WORKBENCH_CATALOG[id];
}

export function getDefaultWorkbenchTab(id: WorkbenchId): string {
  return WORKBENCH_CATALOG[id].tabs[0]?.id ?? '';
}

/**
 * Contextual target-language filtering for Skill Lab tools:
 * - 'en': Fluency Blitz, Morpheme Forge, Cloze Deduction, Scroll Debugger, CEFR Exam
 * - 'ja' | 'zh': Fluency Blitz, Radical Fusion, Tone Blade, Celestial Brush, Cloze Deduction
 */
export function getVisibleSkillTools(activeLang: ActiveTargetLang): SkillToolDef[] {
  const order: readonly SkillToolId[] =
    activeLang === 'en'
      ? [
          'fluency_blitz',
          'morpheme_forge',
          'cloze_deduction',
          'scroll_debugger',
          'cefr_exam',
        ]
      : [
          'fluency_blitz',
          'radical_fusion',
          'tone_blade',
          'celestial_brush',
          'cloze_deduction',
        ];
  const byId = new Map(SKILL_TOOLS_CATALOG.map((tool) => [tool.id, tool]));
  return order
    .map((id) => byId.get(id))
    .filter((tool): tool is SkillToolDef => Boolean(tool));
}

/**
 * Two-tier progressive disclosure:
 * - Core tabs (campaign, learning, hub) are always unlocked from Level 1.
 * - Endgame tabs (boss_rush, labyrinth) show a gentle milestone badge when below Lv.8 / Ch.1 clear,
 *   but ALWAYS allow preview/demo clicks (`canPreview: true`) so users & E2E are never hard-blocked.
 */
export function getTabUnlockState(
  tabId: string,
  heroStats: TabUnlockHeroStats
): TabUnlockState {
  const isEndgame = tabId === 'boss_rush' || tabId === 'labyrinth';
  if (!isEndgame) {
    return {
      tabId,
      unlocked: true,
      tier: 'core',
      canPreview: true,
      badgeVi: null,
      badgeEn: null,
    };
  }

  const unlocked = Boolean(
    heroStats.clearedChapter1Boss ||
      heroStats.clearedStagesCount >= 36 ||
      heroStats.level >= 8
  );

  return {
    tabId,
    unlocked,
    tier: 'endgame',
    canPreview: true,
    badgeVi: unlocked ? null : 'Gợi ý Lv.8+',
    badgeEn: unlocked ? null : 'Rec. Lv.8+',
  };
}

export function stripVietnameseDiacritics(input: string): string {
  return String(input ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[đĐ]/g, (m) => (m === 'đ' ? 'd' : 'D'))
    .toLowerCase()
    .trim();
}

export function searchQuickTravelEntries(
  query: string,
  activeLang: ActiveTargetLang,
  uiLang: UiLanguage = 'vi'
): QuickTravelEntry[] {
  const entries: QuickTravelEntry[] = [];

  for (const wbId of ALL_WORKBENCH_IDS) {
    const wb = WORKBENCH_CATALOG[wbId];
    const categoryLabel = uiLang === 'en' ? wb.titleEn : wb.titleVi;
    for (const tab of wb.tabs) {
      entries.push({
        id: `${wb.id}:${tab.id}`,
        workbenchId: wb.id,
        tab: tab.id,
        label: uiLang === 'en' ? tab.labelEn : tab.labelVi,
        desc: uiLang === 'en' ? tab.descEn : tab.descVi,
        icon: tab.icon,
        keywords: [...tab.keywords, wb.id, wb.titleVi, wb.titleEn],
        categoryLabel,
      });
    }
  }

  const academyDef = WORKBENCH_CATALOG.academy;
  const academyLabel = uiLang === 'en' ? academyDef.titleEn : academyDef.titleVi;
  for (const tool of getVisibleSkillTools(activeLang)) {
    entries.push({
      id: `academy:skills:${tool.id}`,
      workbenchId: 'academy',
      tab: 'skills',
      subSheetId: tool.id,
      label: uiLang === 'en' ? tool.labelEn : tool.labelVi,
      desc: uiLang === 'en' ? tool.descEn : tool.descVi,
      icon: tool.icon,
      keywords: [...tool.keywords, tool.labelVi, tool.labelEn],
      categoryLabel: academyLabel,
    });
  }

  const needle = stripVietnameseDiacritics(query);
  if (!needle) {
    return entries;
  }

  return entries.filter((entry) => {
    const haystack = stripVietnameseDiacritics(
      [entry.label, entry.desc, entry.categoryLabel, ...entry.keywords].join(' ')
    );
    return haystack.includes(needle);
  });
}
