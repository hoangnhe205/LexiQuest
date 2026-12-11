import React, { useEffect, useRef, useState } from 'react';
import {
  Anvil,
  Award,
  BarChart3,
  BookMarked,
  BookOpen,
  Bug,
  CalendarClock,
  Castle,
  ChevronDown,
  Cloud,
  Compass,
  Crown,
  Download,
  FileText,
  Film,
  Flame,
  Globe2,
  GraduationCap,
  Headphones,
  LineChart,
  Lock,
  MessageSquare,
  Mic,
  Music,
  Palette,
  Skull,
  Sparkles,
  Sprout,
  Star,
  Swords,
  Ticket,
  TowerControl,
  Trophy,
  Users,
  Vibrate,
  Wifi,
} from 'lucide-react';
import type { GameView } from '../types/game';
import type {
  FeatureId,
  FeatureUnlockMap,
  FeatureUnlockStatus,
} from '../utils/featureUnlocks';

interface TopBarProps {
  activeView: GameView;
  onNavigate: (view: GameView) => void;
  onQuickBattle: () => void;
  onOpenCustomDungeon?: () => void;
  onOpenDocDungeon?: () => void;
  onOpenTower?: () => void;
  onOpenLabyrinth?: () => void;
  hasActiveLabyrinthRun?: boolean;
  onOpenBossRush?: () => void;
  onOpenPvpArena?: () => void;
  onOpenRealtimeRoom?: () => void;
  onOpenGlobalRaid?: () => void;
  onOpenStudyGuild?: () => void;
  guildBuffPercent?: number;
  pvpRating?: number;
  onOpenGachaAltar?: () => void;
  onOpenEncyclopedia?: () => void;
  discoveredItemsCount?: number;
  summonTickets?: number;
  onOpenLearningAnalytics?: () => void;
  onOpenAudioPodcast?: () => void;
  onOpenShadowingCoach?: () => void;
  onOpenScrollDebugger?: () => void;
  clearedGrammarScrollsCount?: number;
  onOpenMasteryConstellation?: () => void;
  overallMasteryScore?: number;
  onOpenCefrExam?: () => void;
  latestCefrLevel?: string | null;
  onOpenRoleplayTavern?: () => void;
  clearedRoleplayCount?: number;
  onOpenAchievements?: () => void;
  unlockedAchievementsCount?: number;
  totalAchievementsCount?: number;
  claimableAchievements?: number;
  onOpenLexiPass?: () => void;
  lexiPassTier?: number;
  lexiPassAlerts?: number;
  onOpenScholarEstate?: () => void;
  scholarEstateAlerts?: number;
  onOpenCommunityStories?: () => void;
  clearedCommunityStoriesCount?: number;
  onOpenCloudSync: () => void;
  streakCount: number;
  claimableQuests: number;
  townAlerts?: number;
  onOpenDailyQuests: () => void;
  sfxMuted?: boolean;
  onToggleSfxMute?: () => void;
  bgmEnabled?: boolean;
  onToggleBgm?: () => void;
  bgmVolume?: number;
  onChangeBgmVolume?: (volume: number) => void;
  hapticsEnabled?: boolean;
  onToggleHaptics?: () => void;
  onOpenSpriteStudio?: () => void;
  canInstallPwa?: boolean;
  onInstallPwa?: () => void;
  featureUnlocks?: FeatureUnlockMap;
  onLockedFeatureClick?: (status: FeatureUnlockStatus) => void;
}

interface ActiveViewMeta {
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}

const ACTIVE_VIEW_META: Record<GameView, ActiveViewMeta> = {
  TITLE: { label: 'Menu', icon: Compass },
  MAP: { label: 'Bản đồ', icon: Compass },
  DAILY_DUNGEON: { label: 'Daily Dungeon', icon: CalendarClock },
  TOWN: { label: 'Thị Trấn', icon: Castle },
  BATTLE: { label: 'Chiến đấu', icon: Swords },
  FORGE: { label: 'Trang bị', icon: Anvil },
  LEXICON: { label: 'Sổ từ vựng', icon: BookMarked },
  ANALYTICS: { label: 'Thống kê', icon: LineChart },
};

/** Icon loa 8-bit phong cách Pixel RPG (16x16 crisp edges) */
const PixelSpeakerIcon: React.FC<{ muted: boolean }> = ({ muted }) => (
  <svg
    viewBox="0 0 16 16"
    width="16"
    height="16"
    fill="currentColor"
    shapeRendering="crispEdges"
    aria-hidden="true"
    className="w-4 h-4 shrink-0"
  >
    {/* Speaker body */}
    <rect x="2" y="6" width="3" height="4" />
    <rect x="5" y="5" width="1" height="6" />
    <rect x="6" y="4" width="1" height="8" />
    <rect x="7" y="3" width="2" height="10" />
    {muted ? (
      <>
        <rect x="11" y="5" width="1" height="1" />
        <rect x="14" y="5" width="1" height="1" />
        <rect x="12" y="6" width="2" height="1" />
        <rect x="12" y="7" width="2" height="2" />
        <rect x="11" y="9" width="1" height="1" />
        <rect x="14" y="9" width="1" height="1" />
        <rect x="10" y="4" width="1" height="1" />
        <rect x="15" y="4" width="1" height="1" />
        <rect x="10" y="10" width="1" height="1" />
        <rect x="15" y="10" width="1" height="1" />
      </>
    ) : (
      <>
        <rect x="11" y="6" width="1" height="4" />
        <rect x="13" y="4" width="1" height="2" />
        <rect x="14" y="6" width="1" height="4" />
        <rect x="13" y="10" width="1" height="2" />
      </>
    )}
  </svg>
);

interface DropdownMenuItem {
  id: string;
  featureId?: FeatureId;
  label: string;
  desc: string;
  icon: React.ComponentType<{ className?: string }>;
  accentClass: string;
  active?: boolean;
  badge?: string;
  alertDot?: boolean;
  onSelect: () => void;
}

export const TopBar: React.FC<TopBarProps> = ({
  activeView,
  onNavigate,
  onQuickBattle,
  onOpenCustomDungeon,
  onOpenDocDungeon,
  onOpenTower,
  onOpenLabyrinth,
  hasActiveLabyrinthRun = false,
  onOpenBossRush,
  onOpenPvpArena,
  onOpenRealtimeRoom,
  onOpenGlobalRaid,
  onOpenStudyGuild,
  guildBuffPercent = 0,
  pvpRating = 1000,
  onOpenGachaAltar,
  onOpenEncyclopedia,
  discoveredItemsCount = 0,
  summonTickets = 0,
  onOpenLearningAnalytics,
  onOpenAudioPodcast,
  onOpenShadowingCoach,
  onOpenScrollDebugger,
  clearedGrammarScrollsCount = 0,
  onOpenMasteryConstellation,
  overallMasteryScore = 0,
  onOpenCefrExam,
  latestCefrLevel = null,
  onOpenRoleplayTavern,
  clearedRoleplayCount = 0,
  onOpenAchievements,
  unlockedAchievementsCount = 0,
  totalAchievementsCount = 25,
  claimableAchievements = 0,
  onOpenLexiPass,
  lexiPassTier = 0,
  lexiPassAlerts = 0,
  onOpenScholarEstate,
  scholarEstateAlerts = 0,
  onOpenCommunityStories,
  clearedCommunityStoriesCount = 0,
  onOpenCloudSync,
  streakCount,
  claimableQuests,
  townAlerts = 0,
  onOpenDailyQuests,
  sfxMuted = false,
  onToggleSfxMute,
  bgmEnabled = true,
  onToggleBgm,
  bgmVolume = 0.35,
  onChangeBgmVolume,
  hapticsEnabled = true,
  onToggleHaptics,
  onOpenSpriteStudio,
  canInstallPwa = false,
  onInstallPwa,
  featureUnlocks,
  onLockedFeatureClick,
}) => {
  const [menuOpen, setMenuOpen] = useState(false);
  const menuContainerRef = useRef<HTMLDivElement | null>(null);
  const closeTimerRef = useRef<number | null>(null);
  const lastHoverOpenTsRef = useRef<number>(0);

  const [bgmPopoverOpen, setBgmPopoverOpen] = useState(false);
  const bgmContainerRef = useRef<HTMLDivElement | null>(null);
  const bgmCloseTimerRef = useRef<number | null>(null);
  const lastBgmHoverOpenTsRef = useRef<number>(0);

  const clearCloseTimer = () => {
    if (closeTimerRef.current !== null) {
      window.clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
  };

  const clearBgmCloseTimer = () => {
    if (bgmCloseTimerRef.current !== null) {
      window.clearTimeout(bgmCloseTimerRef.current);
      bgmCloseTimerRef.current = null;
    }
  };

  useEffect(() => {
    return () => {
      clearCloseTimer();
      clearBgmCloseTimer();
    };
  }, []);

  useEffect(() => {
    if (!bgmPopoverOpen) return;
    const handleOutsidePointer = (e: PointerEvent) => {
      if (
        bgmContainerRef.current &&
        !bgmContainerRef.current.contains(e.target as Node)
      ) {
        setBgmPopoverOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setBgmPopoverOpen(false);
      }
    };
    window.addEventListener('pointerdown', handleOutsidePointer);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('pointerdown', handleOutsidePointer);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [bgmPopoverOpen]);

  const hasQuickSettingsPopover = Boolean(
    onChangeBgmVolume || onToggleHaptics || onOpenSpriteStudio
  );

  const handleBgmMouseEnter = () => {
    if (!hasQuickSettingsPopover) return;
    clearBgmCloseTimer();
    if (!bgmPopoverOpen) {
      lastBgmHoverOpenTsRef.current = Date.now();
      setBgmPopoverOpen(true);
    }
  };

  const handleBgmMouseLeave = () => {
    if (!hasQuickSettingsPopover) return;
    clearBgmCloseTimer();
    bgmCloseTimerRef.current = window.setTimeout(() => {
      setBgmPopoverOpen(false);
      bgmCloseTimerRef.current = null;
    }, 180);
  };

  const handleBgmButtonClick = () => {
    if (!hasQuickSettingsPopover) {
      onToggleBgm?.();
      return;
    }
    clearBgmCloseTimer();
    // Nếu trên PC vừa di chuột mở pop-over rồi bấm trực tiếp vào nút BGM thì bật/tắt nhanh
    if (bgmPopoverOpen && Date.now() - lastBgmHoverOpenTsRef.current < 300) {
      onToggleBgm?.();
      return;
    }
    setBgmPopoverOpen((prev) => !prev);
  };

  useEffect(() => {
    if (!menuOpen) return;
    const handleOutsidePointer = (e: PointerEvent) => {
      if (
        menuContainerRef.current &&
        !menuContainerRef.current.contains(e.target as Node)
      ) {
        setMenuOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMenuOpen(false);
      }
    };
    window.addEventListener('pointerdown', handleOutsidePointer);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('pointerdown', handleOutsidePointer);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [menuOpen]);

  const handleMouseEnter = () => {
    clearCloseTimer();
    if (!menuOpen) {
      lastHoverOpenTsRef.current = Date.now();
      setMenuOpen(true);
    }
  };

  const handleMouseLeave = () => {
    clearCloseTimer();
    closeTimerRef.current = window.setTimeout(() => {
      setMenuOpen(false);
      closeTimerRef.current = null;
    }, 160);
  };

  const handleToggleClick = () => {
    clearCloseTimer();
    // Tránh đóng nhầm khi PC vừa hover mở menu rồi bấm chuột ngay lập tức
    if (menuOpen && Date.now() - lastHoverOpenTsRef.current < 250) {
      return;
    }
    setMenuOpen((prev) => !prev);
  };

  const runAndClose = (action: () => void) => {
    clearCloseTimer();
    setMenuOpen(false);
    action();
  };

  const activeMeta = ACTIVE_VIEW_META[activeView] ?? ACTIVE_VIEW_META.MAP;
  const ActiveIcon = activeMeta.icon;
  const hasTownAlert =
    claimableQuests > 0 ||
    townAlerts > 0 ||
    claimableAchievements > 0 ||
    lexiPassAlerts > 0 ||
    scholarEstateAlerts > 0;

  const adventureItems: DropdownMenuItem[] = [
    {
      id: 'map',
      featureId: 'map',
      label: 'Bản đồ',
      desc: 'Chiến dịch 3 chương (108 ải)',
      icon: Compass,
      accentClass: 'text-amber-300',
      active: activeView === 'MAP',
      onSelect: () => onNavigate('MAP'),
    },
    ...(onOpenCustomDungeon
      ? [
          {
            id: 'ai_dungeon',
            featureId: 'custom_dungeon' as FeatureId,
            label: 'Hầm Ngục AI',
            desc: 'Triệu hồi ải tự tạo bằng Gemini',
            icon: Sparkles,
            accentClass: 'text-emerald-300',
            onSelect: onOpenCustomDungeon,
          },
        ]
      : []),
    ...(onOpenDocDungeon
      ? [
          {
            id: 'doc_dungeon',
            featureId: 'doc_dungeon' as FeatureId,
            label: 'Hầm Ngục Tài Liệu',
            desc: 'Dán bài báo/IT/TOEIC dựng Boss AI',
            icon: FileText,
            accentClass: 'text-amber-300',
            badge: 'DOC AI',
            onSelect: onOpenDocDungeon,
          },
        ]
      : []),
    {
      id: 'daily_dungeon',
      featureId: 'daily_dungeon',
      label: 'Daily Dungeon',
      desc: 'Hầm ngục biến thể mỗi ngày',
      icon: CalendarClock,
      accentClass: 'text-cyan-300',
      active: activeView === 'DAILY_DUNGEON',
      onSelect: () => onNavigate('DAILY_DUNGEON'),
    },
    ...(onOpenTower
      ? [
          {
            id: 'endless_tower',
            featureId: 'tower' as FeatureId,
            label: 'Tháp Vô Tận',
            desc: 'Leo tầng vô hạn & Lõi nâng cấp',
            icon: TowerControl,
            accentClass: 'text-violet-300',
            onSelect: onOpenTower,
          },
        ]
      : []),
    ...(onOpenLabyrinth
      ? [
          {
            id: 'labyrinth',
            featureId: 'labyrinth' as FeatureId,
            label: 'Mê Cung Cổ Ngữ',
            desc: 'Roguelike phân nhánh 3 tầng & Di Vật',
            icon: Compass,
            accentClass: 'text-emerald-300',
            badge: hasActiveLabyrinthRun ? 'ĐANG CHƠI DỞ' : '3 TẦNG',
            alertDot: hasActiveLabyrinthRun,
            onSelect: onOpenLabyrinth,
          },
        ]
      : []),
    ...(onOpenBossRush
      ? [
          {
            id: 'boss_rush',
            featureId: 'boss_rush' as FeatureId,
            label: 'Boss Rush',
            desc: 'Liên chiến 3 Đại Boss tốc độ',
            icon: Skull,
            accentClass: 'text-rose-300',
            onSelect: onOpenBossRush,
          },
        ]
      : []),
    ...(onOpenRealtimeRoom
      ? [
          {
            id: 'realtime_room',
            featureId: 'realtime_room' as FeatureId,
            label: 'Phòng Đấu 1v1 / Co-op',
            desc: 'Ghép mã 4 ký tự · 1v1 & Co-op Boss',
            icon: Wifi,
            accentClass: 'text-cyan-300',
            badge: 'LIVE',
            onSelect: onOpenRealtimeRoom,
          },
        ]
      : []),
    ...(onOpenPvpArena
      ? [
          {
            id: 'pvp_arena',
            featureId: 'pvp' as FeatureId,
            label: 'Đấu Trường PvP',
            desc: 'Đấu Bóng Ma 8 hiệp & Top 15 Elo',
            icon: Award,
            accentClass: 'text-sky-300',
            badge: `${pvpRating}`,
            onSelect: onOpenPvpArena,
          },
        ]
      : []),
    ...(onOpenGlobalRaid
      ? [
          {
            id: 'global_raid',
            featureId: 'global_raid' as FeatureId,
            label: 'World Boss Raid',
            desc: 'Hợp sức toàn server & Rương Tuần',
            icon: Globe2,
            accentClass: 'text-rose-400',
            onSelect: onOpenGlobalRaid,
          },
        ]
      : []),
    ...(onOpenAudioPodcast
      ? [
          {
            id: 'audio_podcast',
            featureId: 'podcast' as FeatureId,
            label: 'Nghe Rảnh Tay (Podcast)',
            desc: 'Máy Cassette ôn từ vựng khi di chuyển',
            icon: Headphones,
            accentClass: 'text-cyan-300',
            badge: 'FM',
            onSelect: onOpenAudioPodcast,
          },
        ]
      : []),
    ...(onOpenShadowingCoach
      ? [
          {
            id: 'shadowing_coach',
            featureId: 'shadowing_coach' as FeatureId,
            label: 'Phòng Shadowing AI',
            desc: 'Thu âm & soi phát âm tiếng Anh bằng AI',
            icon: Mic,
            accentClass: 'text-sky-300',
            badge: 'AI MIC',
            onSelect: onOpenShadowingCoach,
          },
        ]
      : []),
    ...(onOpenScrollDebugger
      ? [
          {
            id: 'scroll_debugger',
            featureId: 'scroll_debugger' as FeatureId,
            label: 'Thợ Săn Lỗi Ngữ Pháp',
            desc: 'Thanh tẩy 15 Cuộn Sớ Nguyền ngữ pháp',
            icon: Bug,
            accentClass: 'text-emerald-300',
            badge: `${clearedGrammarScrollsCount}/15`,
            onSelect: onOpenScrollDebugger,
          },
        ]
      : []),
    ...(onOpenLexiPass
      ? [
          {
            id: 'lexi_pass',
            featureId: 'lexi_pass' as FeatureId,
            label: 'Mùa Giải LexiPass',
            desc: '30 bậc thưởng miễn phí & Khung Avatar Mùa',
            icon: Crown,
            accentClass: 'text-amber-300',
            badge: `Bậc ${lexiPassTier}/30`,
            alertDot: lexiPassAlerts > 0,
            onSelect: onOpenLexiPass,
          },
        ]
      : []),
  ];

  const systemItems: DropdownMenuItem[] = [
    {
      id: 'town',
      featureId: 'town',
      label: 'Thị Trấn',
      desc: 'Quảng trường, Bang hội & Linh thú',
      icon: Castle,
      accentClass: 'text-orange-300',
      active: activeView === 'TOWN',
      alertDot: hasTownAlert,
      onSelect: () => onNavigate('TOWN'),
    },
    ...(onOpenScholarEstate
      ? [
          {
            id: 'scholar_estate',
            featureId: 'scholar_estate' as FeatureId,
            label: 'Dinh Thự (Vườn SRS)',
            desc: 'Gieo hạt từ vựng & Thám hiểm Linh thú',
            icon: Sprout,
            accentClass: 'text-emerald-300',
            badge: 'VƯỜN SRS',
            alertDot: scholarEstateAlerts > 0,
            onSelect: onOpenScholarEstate,
          },
        ]
      : []),
    ...(onOpenCefrExam
      ? [
          {
            id: 'cefr_exam',
            featureId: 'cefr_exam' as FeatureId,
            label: 'Sát Hạch CEFR',
            desc: 'Thi 5 kỹ năng (10p) & Xuất Chứng Chỉ PNG',
            icon: GraduationCap,
            accentClass: 'text-amber-300',
            badge: latestCefrLevel ?? 'CEFR',
            onSelect: onOpenCefrExam,
          },
        ]
      : []),
    ...(onOpenStudyGuild
      ? [
          {
            id: 'study_guild',
            featureId: 'guilds' as FeatureId,
            label: 'Bang Hội Học Tập',
            desc: 'Chuỗi Bang, Điểm Danh & Buff +10–15%',
            icon: Users,
            accentClass: 'text-indigo-300',
            badge: guildBuffPercent > 0 ? `+${guildBuffPercent}%` : 'GUILD',
            onSelect: onOpenStudyGuild,
          },
        ]
      : []),
    ...(onOpenRoleplayTavern
      ? [
          {
            id: 'roleplay_tavern',
            featureId: 'roleplay' as FeatureId,
            label: 'Quán Trọ AI',
            desc: 'Nhập vai 3 kịch bản 5 lượt cùng NPC',
            icon: MessageSquare,
            accentClass: 'text-amber-300',
            badge: `${clearedRoleplayCount}/3`,
            onSelect: onOpenRoleplayTavern,
          },
        ]
      : []),
    ...(onOpenCommunityStories
      ? [
          {
            id: 'community_stories',
            featureId: 'community_stories' as FeatureId,
            label: 'Cốt Truyện Cộng Đồng',
            desc: 'Chơi & sáng tác Cutscene song ngữ + Boss',
            icon: Film,
            accentClass: 'text-violet-300',
            badge:
              clearedCommunityStoriesCount > 0
                ? `${clearedCommunityStoriesCount} vượt`
                : 'MỚI',
            onSelect: onOpenCommunityStories,
          },
        ]
      : []),
    ...(onOpenEncyclopedia || onOpenGachaAltar
      ? [
          {
            id: 'encyclopedia_300',
            featureId: 'gacha' as FeatureId,
            label: 'Bách Khoa 300 Món',
            desc: 'Bộ sưu tập Gacha & Hợp Thành 5→1',
            icon: BookOpen,
            accentClass: 'text-amber-300',
            badge: `${discoveredItemsCount}/300`,
            onSelect: onOpenEncyclopedia ?? onOpenGachaAltar!,
          },
        ]
      : []),
    {
      id: 'forge',
      featureId: 'forge',
      label: 'Trang bị & Lò Rèn',
      desc: 'Cường hóa, Khảm ngọc & Kỹ năng',
      icon: Anvil,
      accentClass: 'text-sky-300',
      active: activeView === 'FORGE',
      onSelect: () => onNavigate('FORGE'),
    },
    {
      id: 'lexicon',
      featureId: 'inventory',
      label: 'Sổ Từ Vựng',
      desc: 'Ôn tập SRS & Flashcard Blitz',
      icon: BookMarked,
      accentClass: 'text-emerald-300',
      active: activeView === 'LEXICON',
      onSelect: () => onNavigate('LEXICON'),
    },
    ...(onOpenMasteryConstellation
      ? [
          {
            id: 'mastery_constellation',
            featureId: 'mastery_constellation' as FeatureId,
            label: 'Bản Đồ Tinh Tú Tri Thức',
            desc: '6 chòm sao kỹ năng & đề xuất bù lỗ hổng',
            icon: Star,
            accentClass: 'text-indigo-300',
            badge: `${overallMasteryScore}đ`,
            onSelect: onOpenMasteryConstellation,
          },
        ]
      : []),
    {
      id: 'learning_analytics',
      featureId: 'inventory',
      label: 'Phân Tích',
      desc: 'Heatmap học tập & Từ hay sai',
      icon: BarChart3,
      accentClass: 'text-cyan-300',
      onSelect: () => {
        if (onOpenLearningAnalytics) {
          onOpenLearningAnalytics();
        } else {
          onNavigate('ANALYTICS');
        }
      },
    },
    {
      id: 'analytics_view',
      featureId: 'inventory',
      label: 'Thống Kê',
      desc: 'Hồ sơ kỹ năng & Lịch sử viết',
      icon: LineChart,
      accentClass: 'text-indigo-300',
      active: activeView === 'ANALYTICS',
      onSelect: () => onNavigate('ANALYTICS'),
    },
    ...(onOpenAchievements
      ? [
          {
            id: 'achievements_25',
            featureId: 'achievements' as FeatureId,
            label: `Thành Tựu (${unlockedAchievementsCount}/${totalAchievementsCount})`,
            desc: '25 mốc vinh quang & Ghim 3 Huy Hiệu',
            icon: Trophy,
            accentClass: 'text-amber-300',
            badge: `${unlockedAchievementsCount}/${totalAchievementsCount}`,
            alertDot: claimableAchievements > 0,
            onSelect: onOpenAchievements,
          },
        ]
      : []),
    ...(onOpenSpriteStudio
      ? [
          {
            id: 'sprite_studio',
            label: '🎨 Đồ Họa & Spritesheet',
            desc: 'Nền Parallax 4 lớp & Xưởng thử PNG',
            icon: Palette,
            accentClass: 'text-amber-300',
            badge: 'PNG',
            onSelect: onOpenSpriteStudio,
          },
        ]
      : []),
    {
      id: 'cloud_save',
      featureId: 'cloud_save',
      label: 'Cloud Save',
      desc: 'Đồng bộ file lưu đa thiết bị',
      icon: Cloud,
      accentClass: 'text-sky-400',
      onSelect: onOpenCloudSync,
    },
  ];

  const getLockStatus = (featureId?: FeatureId): FeatureUnlockStatus | null => {
    if (!featureId || !featureUnlocks) return null;
    const st = featureUnlocks[featureId];
    return st && !st.unlocked ? st : null;
  };

  const gachaLockedStatus = getLockStatus('gacha');

  return (
    <header className="sticky top-0 z-40 bg-[#121624]/95 backdrop-blur border-b-2 border-[#343e5c]">
      <div className="max-w-7xl mx-auto px-2.5 sm:px-6 h-14 sm:h-16 flex items-center justify-between gap-2">
        {/* Left: Logo + Hover/Click 2-Column RPG Menu */}
        <div className="flex items-center gap-2 sm:gap-3 min-w-0">
          <button
            type="button"
            onClick={() => onNavigate('MAP')}
            className="font-pixel text-xs sm:text-lg tracking-wide text-amber-400 hover:text-amber-300 uppercase transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-amber-400"
          >
            LEXIQUEST
          </button>

          <div
            ref={menuContainerRef}
            className="relative"
            onMouseEnter={handleMouseEnter}
            onMouseLeave={handleMouseLeave}
          >
            <button
              type="button"
              aria-haspopup="menu"
              aria-expanded={menuOpen}
              onClick={handleToggleClick}
              className={`pixel-btn relative inline-flex items-center gap-1.5 px-2 sm:px-3 py-1.5 sm:py-2 text-xs sm:text-sm font-bold whitespace-nowrap cursor-pointer transition-colors focus-visible:outline-2 focus-visible:outline-amber-400 ${
                menuOpen
                  ? 'bg-[#262e47] border-amber-400 text-amber-200'
                  : 'bg-[#1c2236] hover:bg-[#262e47] border-[#43507a] text-slate-100'
              }`}
            >
              <ActiveIcon
                className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-amber-400 shrink-0"
                aria-hidden="true"
              />
              <span className="max-w-[92px] sm:max-w-[140px] truncate">
                {activeMeta.label}
              </span>
              <ChevronDown
                className={`w-3.5 h-3.5 text-slate-300 shrink-0 transition-transform duration-150 ${
                  menuOpen ? 'rotate-180 text-amber-300' : ''
                }`}
                aria-hidden="true"
              />
              {hasTownAlert && (
                <span
                  aria-hidden="true"
                  className="absolute -top-1 -right-1 w-2.5 h-2.5 rounded-full bg-rose-500 border border-[#121624]"
                />
              )}
            </button>

            {/* Hover-Safe Bridge Wrapper (pt-2 eliminates hover gap) */}
            {menuOpen && (
              <div
                role="menu"
                aria-label="Menu điều hướng LexiQuest"
                className="fixed left-2.5 right-2.5 top-14 pt-1.5 sm:absolute sm:left-0 sm:right-auto sm:top-full sm:w-[590px] z-50"
              >
                <div className="bg-[#121624] border-2 border-amber-400/80 shadow-[0_12px_32px_rgba(0,0,0,0.75)] p-2 overflow-visible">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {/* Column 1: Phiêu Lưu & Chiến Đấu */}
                    <div className="space-y-1">
                      <div className="px-2 py-0.5 text-[10px] font-pixel tracking-wider uppercase text-amber-300 border-b border-[#343e5c]">
                        Phiêu Lưu &amp; Chiến Đấu
                      </div>
                      <div className="space-y-0.5">
                        {adventureItems.map((item) => {
                          const Icon = item.icon;
                          const lockStatus = getLockStatus(item.featureId);
                          const locked = Boolean(lockStatus);
                          return (
                            <button
                              key={item.id}
                              type="button"
                              role="menuitem"
                              title={locked ? lockStatus?.guideMessageVi : undefined}
                              onClick={() =>
                                runAndClose(() => {
                                  if (locked && lockStatus) {
                                    onLockedFeatureClick?.(lockStatus);
                                  } else {
                                    item.onSelect();
                                  }
                                })
                              }
                              className={`w-full text-left px-2 py-1 border flex items-center gap-2 transition-colors cursor-pointer ${
                                locked
                                  ? 'bg-[#151a2b] border-[#252e47] text-slate-400 hover:border-amber-500/40 opacity-80'
                                  : item.active
                                    ? 'bg-[#262e47] border-amber-400/80 text-white'
                                    : 'bg-[#1c2236] hover:bg-[#262e47] border-[#2e3856] hover:border-amber-400/60 text-slate-200'
                              }`}
                            >
                              <div className="w-6 h-6 bg-[#121624] border border-[#343e5c] flex items-center justify-center shrink-0">
                                {locked ? (
                                  <Lock className="w-3 h-3 text-slate-400" aria-hidden="true" />
                                ) : (
                                  <Icon className={`w-3.5 h-3.5 ${item.accentClass}`} />
                                )}
                              </div>
                              <div className="min-w-0 flex-1 leading-tight">
                                <div className="flex items-center justify-between gap-1.5">
                                  <span className="text-[11px] font-bold truncate">
                                    {item.label}
                                  </span>
                                  {locked && lockStatus ? (
                                    <span className="px-1.5 py-0.5 text-[9px] font-mono-num font-bold bg-[#121624] border border-slate-600 text-amber-300/90 shrink-0 leading-none">
                                      {lockStatus.shortConditionVi}
                                    </span>
                                  ) : (
                                    <>
                                      {item.badge && (
                                        <span className="px-1.5 py-0.5 text-[9px] font-mono-num font-bold bg-[#121624] border border-sky-400/60 text-sky-300 shrink-0 leading-none">
                                          {item.badge}
                                        </span>
                                      )}
                                      {item.alertDot && (
                                        <span className="w-2 h-2 rounded-full bg-rose-500 shrink-0" />
                                      )}
                                    </>
                                  )}
                                </div>
                                <div className="text-[10px] text-slate-400 truncate">
                                  {item.desc}
                                </div>
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Column 2: Kho Tàng & Hệ Thống */}
                    <div className="space-y-1">
                      <div className="px-2 py-0.5 text-[10px] font-pixel tracking-wider uppercase text-sky-300 border-b border-[#343e5c]">
                        Kho Tàng &amp; Hệ Thống
                      </div>
                      <div className="space-y-0.5">
                        {systemItems.map((item) => {
                          const Icon = item.icon;
                          const lockStatus = getLockStatus(item.featureId);
                          const locked = Boolean(lockStatus);
                          return (
                            <button
                              key={item.id}
                              type="button"
                              role="menuitem"
                              title={locked ? lockStatus?.guideMessageVi : undefined}
                              onClick={() =>
                                runAndClose(() => {
                                  if (locked && lockStatus) {
                                    onLockedFeatureClick?.(lockStatus);
                                  } else {
                                    item.onSelect();
                                  }
                                })
                              }
                              className={`w-full text-left px-2 py-1 border flex items-center gap-2 transition-colors cursor-pointer ${
                                locked
                                  ? 'bg-[#151a2b] border-[#252e47] text-slate-400 hover:border-amber-500/40 opacity-80'
                                  : item.active
                                    ? 'bg-[#262e47] border-amber-400/80 text-white'
                                    : 'bg-[#1c2236] hover:bg-[#262e47] border-[#2e3856] hover:border-sky-400/60 text-slate-200'
                              }`}
                            >
                              <div className="w-6 h-6 bg-[#121624] border border-[#343e5c] flex items-center justify-center shrink-0">
                                {locked ? (
                                  <Lock className="w-3 h-3 text-slate-400" aria-hidden="true" />
                                ) : (
                                  <Icon className={`w-3.5 h-3.5 ${item.accentClass}`} />
                                )}
                              </div>
                              <div className="min-w-0 flex-1 leading-tight">
                                <div className="flex items-center justify-between gap-1.5">
                                  <span className="text-[11px] font-bold truncate">
                                    {item.label}
                                  </span>
                                  {locked && lockStatus ? (
                                    <span className="px-1.5 py-0.5 text-[9px] font-mono-num font-bold bg-[#121624] border border-slate-600 text-amber-300/90 shrink-0 leading-none">
                                      {lockStatus.shortConditionVi}
                                    </span>
                                  ) : (
                                    <>
                                      {item.badge && (
                                        <span className="px-1.5 py-0.5 text-[9px] font-mono-num font-bold bg-[#121624] border border-amber-400/60 text-amber-300 shrink-0 leading-none">
                                          {item.badge}
                                        </span>
                                      )}
                                      {item.alertDot && (
                                        <span className="w-2 h-2 rounded-full bg-rose-500 shrink-0" />
                                      )}
                                    </>
                                  )}
                                </div>
                                <div className="text-[10px] text-slate-400 truncate">
                                  {item.desc}
                                </div>
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Right: Compact Single-Row Action Bar (No Scrollbar) */}
        <div className="flex items-center gap-1 sm:gap-2 shrink-0">
          {canInstallPwa && onInstallPwa && (
            <button
              type="button"
              onClick={onInstallPwa}
              title="Cài ứng dụng LexiQuest PWA lên thiết bị"
              className="pixel-btn font-pixel inline-flex items-center gap-1 px-2 sm:px-2.5 py-1.5 sm:py-2 bg-[#1c2236] hover:bg-[#262e47] border-amber-400/70 text-amber-300 text-[11px] font-bold whitespace-nowrap cursor-pointer focus-visible:outline-2 focus-visible:outline-amber-400"
            >
              <Download
                className="w-3.5 h-3.5 text-amber-400 shrink-0"
                aria-hidden="true"
              />
              <span className="hidden md:inline">Cài App</span>
            </button>
          )}

          {onToggleBgm && (
            <div
              ref={bgmContainerRef}
              className="relative shrink-0"
              onMouseEnter={handleBgmMouseEnter}
              onMouseLeave={handleBgmMouseLeave}
            >
              <button
                type="button"
                onClick={handleBgmButtonClick}
                aria-pressed={bgmEnabled}
                aria-expanded={hasQuickSettingsPopover ? bgmPopoverOpen : undefined}
                aria-haspopup={hasQuickSettingsPopover ? 'dialog' : undefined}
                aria-label={bgmEnabled ? 'Cài đặt nhanh nhạc nền và rung' : 'Bật nhạc nền 8-bit và cài đặt rung'}
                title={
                  bgmEnabled
                    ? 'Nhạc nền 8-bit & Rung (Di chuột/bấm để chỉnh nhanh)'
                    : 'Bật nhạc nền 8-bit & Cài đặt Rung'
                }
                className={`pixel-btn inline-flex items-center justify-center gap-1 px-2 py-1.5 sm:py-2 text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-amber-400 ${
                  bgmEnabled
                    ? 'bg-[#1c2236] hover:bg-[#27304d] border-amber-400/60 text-amber-300'
                    : 'bg-[#121624] hover:bg-[#1c2236] border-[#343e5c] text-slate-500'
                }`}
              >
                <Music className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span className="hidden xl:inline font-pixel text-[10px]">
                  {bgmEnabled ? 'BGM' : 'TẮT'}
                </span>
              </button>

              {hasQuickSettingsPopover && bgmPopoverOpen && (
                <div
                  role="dialog"
                  aria-label="Cài đặt nhanh âm thanh và rung"
                  className="absolute right-0 top-full mt-1.5 z-50 w-56 pixel-panel bg-[#121624]/98 border-2 border-amber-400/75 p-2.5 shadow-[0_12px_30px_rgba(0,0,0,0.85)] space-y-2.5"
                >
                  {onChangeBgmVolume && (
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between gap-2 text-[11px]">
                        <span className="font-pixel text-[10px] text-amber-300 flex items-center gap-1">
                          <Music className="w-3 h-3 shrink-0" aria-hidden="true" />
                          <span>BGM</span>
                        </span>
                        <div className="flex items-center gap-1.5">
                          <span className="font-mono-num text-slate-300">
                            {bgmEnabled ? `${Math.round(bgmVolume * 100)}%` : '0%'}
                          </span>
                          <button
                            type="button"
                            onClick={onToggleBgm}
                            className={`px-1.5 py-0.5 border text-[10px] font-bold cursor-pointer ${
                              bgmEnabled
                                ? 'bg-amber-500/20 border-amber-400/70 text-amber-200 hover:bg-amber-500/30'
                                : 'bg-[#1c2236] border-[#343e5c] text-slate-400 hover:text-slate-200'
                            }`}
                          >
                            {bgmEnabled ? 'Đang bật' : 'Đang tắt'}
                          </button>
                        </div>
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={1}
                        step={0.05}
                        aria-label="Âm lượng nhạc nền"
                        value={bgmEnabled ? bgmVolume : 0}
                        onChange={(e) => onChangeBgmVolume(Number(e.target.value))}
                        className="w-full h-1.5 accent-amber-400 cursor-pointer"
                      />
                    </div>
                  )}

                  {onToggleHaptics && (
                    <div className="pt-2 border-t border-[#2d3756] flex items-center justify-between gap-2 text-[11px]">
                      <span className="font-pixel text-[10px] text-emerald-300 flex items-center gap-1">
                        <Vibrate className="w-3 h-3 shrink-0" aria-hidden="true" />
                        <span>Rung</span>
                      </span>
                      <button
                        type="button"
                        role="switch"
                        aria-checked={hapticsEnabled}
                        aria-label="Bật hoặc tắt rung phản hồi Haptics"
                        onClick={onToggleHaptics}
                        className={`px-2 py-0.5 border text-[10px] font-bold cursor-pointer transition-colors ${
                          hapticsEnabled
                            ? 'bg-emerald-500/20 border-emerald-400/70 text-emerald-200 hover:bg-emerald-500/30'
                            : 'bg-[#1c2236] border-[#343e5c] text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        {hapticsEnabled ? 'Bật (Haptics)' : 'Tắt'}
                      </button>
                    </div>
                  )}

                  {onOpenSpriteStudio && (
                    <div className="pt-2 border-t border-[#2d3756]">
                      <button
                        type="button"
                        onClick={() => {
                          setBgmPopoverOpen(false);
                          onOpenSpriteStudio();
                        }}
                        className="w-full flex items-center justify-between gap-2 px-2 py-1.5 bg-[#1c2236] hover:bg-[#262e47] border border-amber-400/60 text-amber-200 text-[11px] font-bold cursor-pointer transition-colors"
                      >
                        <span className="flex items-center gap-1.5 truncate">
                          <Palette className="w-3.5 h-3.5 text-amber-300 shrink-0" aria-hidden="true" />
                          <span className="truncate">🎨 Đồ Họa &amp; Spritesheet</span>
                        </span>
                        <span className="text-[9px] font-mono-num text-sky-300 shrink-0">
                          PNG
                        </span>
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {onToggleSfxMute && (
            <button
              type="button"
              onClick={onToggleSfxMute}
              aria-pressed={!sfxMuted}
              aria-label={sfxMuted ? 'Bật âm thanh 8-bit' : 'Tắt âm thanh 8-bit'}
              title={
                sfxMuted ? 'Bật âm thanh 8-bit (SFX)' : 'Tắt âm thanh 8-bit (SFX)'
              }
              className={`pixel-btn inline-flex items-center justify-center gap-1 px-2 py-1.5 sm:py-2 text-xs font-bold whitespace-nowrap cursor-pointer focus-visible:outline-2 focus-visible:outline-amber-400 ${
                sfxMuted
                  ? 'bg-[#121624] hover:bg-[#1c2236] border-[#343e5c] text-slate-500'
                  : 'bg-[#1c2236] hover:bg-[#27304d] border-sky-400/60 text-sky-300'
              }`}
            >
              <PixelSpeakerIcon muted={sfxMuted} />
              <span className="hidden lg:inline font-pixel text-[10px]">
                {sfxMuted ? 'TẮT' : '8-BIT'}
              </span>
            </button>
          )}

          <button
            type="button"
            onClick={onOpenDailyQuests}
            title="Nhiệm vụ ngày & Chuỗi lửa"
            className="pixel-btn relative inline-flex items-center gap-1 px-2 sm:px-2.5 py-1.5 sm:py-2 bg-[#1c2236] hover:bg-[#27304d] text-orange-300 text-xs font-bold whitespace-nowrap cursor-pointer"
          >
            <Flame className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-orange-400 shrink-0" />
            <span className="font-mono-num">{streakCount}</span>
            {claimableQuests > 0 && (
              <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-rose-500 text-white text-[10px] flex items-center justify-center font-bold">
                {claimableQuests}
              </span>
            )}
          </button>

          {onOpenGachaAltar && (
            <button
              type="button"
              onClick={() => {
                if (gachaLockedStatus) {
                  onLockedFeatureClick?.(gachaLockedStatus);
                } else {
                  onOpenGachaAltar();
                }
              }}
              title={
                gachaLockedStatus
                  ? gachaLockedStatus.guideMessageVi
                  : 'Mở Đài Triệu Hồi 300 Cổ Vật (Gacha)'
              }
              className={`pixel-btn relative inline-flex items-center gap-1 sm:gap-1.5 px-2 sm:px-3 py-1.5 sm:py-2 text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-amber-400 ${
                gachaLockedStatus
                  ? 'bg-[#151a2b] border-[#343e5c] text-slate-400 hover:border-amber-400/50'
                  : 'bg-[#1c2236] hover:bg-[#27304d] border-amber-400/75 text-amber-300'
              }`}
            >
              {gachaLockedStatus ? (
                <Lock
                  className="w-3.5 h-3.5 text-slate-400 shrink-0"
                  aria-hidden="true"
                />
              ) : (
                <Ticket
                  className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-amber-400 shrink-0"
                  aria-hidden="true"
                />
              )}
              <span className="hidden md:inline">Triệu Hồi</span>
              <span className="font-mono-num px-1 py-0.5 text-[10px] bg-amber-500/20 border border-amber-400/60 text-amber-200 leading-none">
                {gachaLockedStatus ? gachaLockedStatus.shortConditionVi : summonTickets}
              </span>
            </button>
          )}

          <button
            type="button"
            onClick={onQuickBattle}
            className="pixel-btn px-2.5 sm:px-4 py-1.5 sm:py-2 bg-amber-500 hover:bg-amber-400 text-[#121624] text-xs sm:text-sm font-bold whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-white"
          >
            Vào trận
          </button>
        </div>
      </div>
    </header>
  );
};
