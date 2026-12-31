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
  Gamepad2,
  Globe2,
  GraduationCap,
  Headphones,
  LineChart,
  Lock,
  Maximize2,
  MessageSquare,
  Mic,
  Minimize2,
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
  Volume2,
  Wifi,
} from 'lucide-react';
import type { GameView } from '../types/game';
import { useI18n } from '../contexts/I18nContext';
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
  onOpenLanguagePacks?: () => void;
  activeLanguageBadge?: string;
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
  isGuestMode?: boolean;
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
  onOpenAudioControls?: () => void;
  isGamepadConnected?: boolean;
  gamepadName?: string | null;
  audioMuted?: boolean;
  isFullscreen?: boolean;
  onToggleFullscreen?: () => void;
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
  onOpenLanguagePacks,
  activeLanguageBadge = 'EN',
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
  isGuestMode = false,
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
  onOpenAudioControls,
  isGamepadConnected = false,
  gamepadName = null,
  audioMuted = false,
  isFullscreen = false,
  onToggleFullscreen,
  canInstallPwa = false,
  onInstallPwa,
  featureUnlocks,
  onLockedFeatureClick,
}) => {
  const { lang, setLang, t } = useI18n();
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
    onChangeBgmVolume || onToggleHaptics || onOpenSpriteStudio || onToggleSfxMute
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
      label: t('menu.map'),
      desc: t('menu.mapDesc'),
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
            label: t('menu.aiDungeon'),
            desc: t('menu.aiDungeonDesc'),
            icon: Sparkles,
            accentClass: 'text-emerald-300',
            onSelect: onOpenCustomDungeon,
          },
        ]
      : []),
    ...(onOpenLanguagePacks
      ? [
          {
            id: 'language_packs',
            label: t('menu.languages'),
            desc: t('menu.languagesDesc'),
            icon: Globe2,
            accentClass: 'text-emerald-300',
            badge: activeLanguageBadge,
            onSelect: onOpenLanguagePacks,
          },
        ]
      : []),
    ...(onOpenDocDungeon
      ? [
          {
            id: 'doc_dungeon',
            featureId: 'doc_dungeon' as FeatureId,
            label: t('menu.docDungeon'),
            desc: t('menu.docDungeonDesc'),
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
      label: t('menu.dailyDungeon'),
      desc: t('menu.dailyDungeonDesc'),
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
            label: t('menu.tower'),
            desc: t('menu.towerDesc'),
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
            label: t('menu.labyrinth'),
            desc: t('menu.labyrinthDesc'),
            icon: Compass,
            accentClass: 'text-emerald-300',
            badge: hasActiveLabyrinthRun
              ? t('menu.labyrinthActive')
              : t('menu.labyrinthBadge'),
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
            label: t('menu.bossRush'),
            desc: t('menu.bossRushDesc'),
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
            label: t('menu.realtimeRoom'),
            desc: t('menu.realtimeRoomDesc'),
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
            label: t('menu.pvp'),
            desc: t('menu.pvpDesc'),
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
            label: t('menu.globalRaid'),
            desc: t('menu.globalRaidDesc'),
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
            label: t('menu.podcast'),
            desc: t('menu.podcastDesc'),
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
            label: t('menu.shadowing'),
            desc: t('menu.shadowingDesc'),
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
            label: t('menu.scrollDebugger'),
            desc: t('menu.scrollDebuggerDesc'),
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
            label: t('menu.lexiPass'),
            desc: t('menu.lexiPassDesc'),
            icon: Crown,
            accentClass: 'text-amber-300',
            badge: t('menu.lexiPassBadge', { tier: lexiPassTier }),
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
      label: t('menu.town'),
      desc: t('menu.townDesc'),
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
            label: t('menu.scholarEstate'),
            desc: t('menu.scholarEstateDesc'),
            icon: Sprout,
            accentClass: 'text-emerald-300',
            badge: t('menu.scholarEstateBadge'),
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
            label: t('menu.cefrExam'),
            desc: t('menu.cefrExamDesc'),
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
            label: t('menu.studyGuild'),
            desc: t('menu.studyGuildDesc'),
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
            label: t('menu.roleplay'),
            desc: t('menu.roleplayDesc'),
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
            label: t('menu.communityStories'),
            desc: t('menu.communityStoriesDesc'),
            icon: Film,
            accentClass: 'text-violet-300',
            badge:
              clearedCommunityStoriesCount > 0
                ? `${clearedCommunityStoriesCount}`
                : 'NEW',
            onSelect: onOpenCommunityStories,
          },
        ]
      : []),
    ...(onOpenEncyclopedia || onOpenGachaAltar
      ? [
          {
            id: 'encyclopedia_300',
            featureId: 'gacha' as FeatureId,
            label: t('menu.encyclopedia'),
            desc: t('menu.encyclopediaDesc'),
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
      label: t('menu.forge'),
      desc: t('menu.forgeDesc'),
      icon: Anvil,
      accentClass: 'text-sky-300',
      active: activeView === 'FORGE',
      onSelect: () => onNavigate('FORGE'),
    },
    {
      id: 'lexicon',
      featureId: 'inventory',
      label: t('menu.lexicon'),
      desc: t('menu.lexiconDesc'),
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
            label: t('menu.mastery'),
            desc: t('menu.masteryDesc'),
            icon: Star,
            accentClass: 'text-indigo-300',
            badge: `${overallMasteryScore}`,
            onSelect: onOpenMasteryConstellation,
          },
        ]
      : []),
    {
      id: 'learning_analytics',
      featureId: 'inventory',
      label: t('menu.analytics'),
      desc: t('menu.analyticsDesc'),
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
      label: t('menu.stats'),
      desc: t('menu.statsDesc'),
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
            label: t('menu.achievements', {
              count: unlockedAchievementsCount,
              total: totalAchievementsCount,
            }),
            desc: t('menu.achievementsDesc'),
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
            label: t('topbar.spriteStudio'),
            desc: t('topbar.spriteStudioDesc'),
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
      label: t('menu.cloudSave'),
      desc: t('menu.cloudSaveDesc'),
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
      <div className="max-w-7xl mx-auto px-2 sm:px-6 h-14 sm:h-16 flex items-center justify-between gap-2">
        {/* Left: Logo + Hover/Click 2-Column RPG Menu */}
        <div className="flex items-center gap-1.5 sm:gap-3 min-w-0">
          <button
            type="button"
            onClick={() => onNavigate('MAP')}
            className="font-pixel text-[11px] sm:text-lg tracking-wide text-amber-400 hover:text-amber-300 uppercase transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-amber-400"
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
              data-testid="topbar-menu-toggle"
              aria-haspopup="menu"
              aria-expanded={menuOpen}
              aria-label={t('topbar.menuAria')}
              onClick={handleToggleClick}
              className={`pixel-btn relative inline-flex items-center gap-1.5 px-1.5 sm:px-3 py-1.5 sm:py-2 text-xs sm:text-sm font-bold whitespace-nowrap cursor-pointer transition-colors focus-visible:outline-2 focus-visible:outline-amber-400 ${
                menuOpen
                  ? 'bg-[#262e47] border-amber-400 text-amber-200'
                  : 'bg-[#1c2236] hover:bg-[#262e47] border-[#43507a] text-slate-100'
              }`}
            >
              <ActiveIcon
                className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-amber-400 shrink-0"
                aria-hidden="true"
              />
              <span className="hidden sm:inline max-w-[140px] truncate">
                {t(`view.${activeView}`)}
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
                aria-label={t('topbar.menuAria')}
                className="fixed left-2.5 right-2.5 top-14 pt-1.5 sm:absolute sm:left-0 sm:right-auto sm:top-full sm:w-[590px] z-50"
              >
                <div className="bg-[#121624] border-2 border-amber-400/80 shadow-[0_12px_32px_rgba(0,0,0,0.75)] p-2 max-h-[calc(100vh-4.5rem)] overflow-y-auto">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {/* Column 1: Phiêu Lưu & Chiến Đấu */}
                    <div className="space-y-1">
                      <div className="px-2 py-0.5 text-[10px] font-pixel tracking-wider uppercase text-amber-300 border-b border-[#343e5c]">
                        {t('topbar.section.adventure')}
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
                              data-testid={`topbar-menu-${item.id}`}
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
                        {t('topbar.section.system')}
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
                              data-testid={`topbar-menu-${item.id}`}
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
        <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
          {isGuestMode && (
            <button
              type="button"
              onClick={onOpenCloudSync}
              title={t('guest.tooltip')}
              className="pixel-btn hidden sm:inline-flex items-center gap-1 px-2 py-1.5 sm:py-2 bg-[#1c2236] hover:bg-[#27304d] border-sky-400/60 text-sky-200 text-[11px] font-bold whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-amber-400"
            >
              <Cloud className="w-3.5 h-3.5 text-sky-300 shrink-0" aria-hidden="true" />
              <span className="hidden sm:inline">{t('guest.badgeShort')}</span>
              <span className="hidden xl:inline text-[10px] text-amber-300">
                · {t('guest.syncBtn')}
              </span>
            </button>
          )}

          {onOpenLanguagePacks && (
            <button
              type="button"
              data-testid="topbar-language-packs-btn"
              onClick={onOpenLanguagePacks}
              title={t('topbar.languagesTitle')}
              aria-label={t('topbar.languagesTitle')}
              className="pixel-btn hidden md:inline-flex items-center gap-1 px-2 py-1.5 sm:py-2 bg-[#1c2236] hover:bg-[#27304d] border-emerald-400/60 text-emerald-300 text-[10px] sm:text-[11px] font-pixel font-bold whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-amber-400"
            >
              <Globe2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>{activeLanguageBadge}</span>
            </button>
          )}

          <button
            type="button"
            data-testid="topbar-lang-toggle"
            onClick={() => setLang(lang === 'vi' ? 'en' : 'vi')}
            title={t('topbar.langSwitchTitle')}
            aria-label={t('topbar.langSwitchTitle')}
            className="pixel-btn inline-flex items-center gap-0.5 px-1.5 sm:px-2 py-1.5 sm:py-2 bg-[#1c2236] hover:bg-[#27304d] border-amber-400/60 text-[10px] sm:text-[11px] font-pixel font-bold whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-amber-400"
          >
            <span className={lang === 'vi' ? 'text-amber-300' : 'text-slate-500'}>
              VI
            </span>
            <span className="text-slate-600">/</span>
            <span className={lang === 'en' ? 'text-cyan-300' : 'text-slate-500'}>
              EN
            </span>
          </button>

          {canInstallPwa && onInstallPwa && (
            <button
              type="button"
              onClick={onInstallPwa}
              title={t('topbar.installAppTitle')}
              className="pixel-btn font-pixel inline-flex items-center gap-1 px-1.5 sm:px-2.5 py-1.5 sm:py-2 bg-[#1c2236] hover:bg-[#262e47] border-amber-400/70 text-amber-300 text-[11px] font-bold whitespace-nowrap cursor-pointer focus-visible:outline-2 focus-visible:outline-amber-400"
            >
              <Download
                className="w-3.5 h-3.5 text-amber-400 shrink-0"
                aria-hidden="true"
              />
              <span className="hidden md:inline">{t('topbar.installApp')}</span>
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
                aria-label={bgmEnabled ? t('topbar.bgmTitle') : t('topbar.bgmTitleOff')}
                title={bgmEnabled ? t('topbar.bgmTitle') : t('topbar.bgmTitleOff')}
                className={`pixel-btn inline-flex items-center justify-center gap-1 px-1.5 sm:px-2 py-1.5 sm:py-2 text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-amber-400 ${
                  bgmEnabled
                    ? 'bg-[#1c2236] hover:bg-[#27304d] border-amber-400/60 text-amber-300'
                    : 'bg-[#121624] hover:bg-[#1c2236] border-[#343e5c] text-slate-500'
                }`}
              >
                <Music className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span className="hidden xl:inline font-pixel text-[10px]">
                  {bgmEnabled ? t('topbar.bgm') : t('topbar.off')}
                </span>
              </button>

              {hasQuickSettingsPopover && bgmPopoverOpen && (
                <div
                  role="dialog"
                  aria-label={t('topbar.bgmTitle')}
                  className="absolute right-0 top-full mt-1.5 z-50 w-56 max-w-[calc(100vw-1.25rem)] pixel-panel bg-[#121624]/98 border-2 border-amber-400/75 p-2.5 shadow-[0_12px_30px_rgba(0,0,0,0.85)] space-y-2.5"
                >
                  {onChangeBgmVolume && (
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between gap-2 text-[11px]">
                        <span className="font-pixel text-[10px] text-amber-300 flex items-center gap-1">
                          <Music className="w-3 h-3 shrink-0" aria-hidden="true" />
                          <span>{t('topbar.bgm')}</span>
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
                            {bgmEnabled ? t('topbar.bgmOn') : t('topbar.bgmOff')}
                          </button>
                        </div>
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={1}
                        step={0.05}
                        aria-label={t('topbar.bgmVolumeAria')}
                        value={bgmEnabled ? bgmVolume : 0}
                        onChange={(e) => onChangeBgmVolume(Number(e.target.value))}
                        className="w-full h-1.5 accent-amber-400 cursor-pointer"
                      />
                    </div>
                  )}

                  {onOpenAudioControls && (
            <button
              type="button"
              data-testid="topbar-audio-controls-btn"
              onClick={onOpenAudioControls}
              title={t('topbar.audioControlsTitle')}
              aria-label={t('topbar.audioControlsTitle')}
              className={`pixel-btn inline-flex items-center justify-center gap-1 px-1.5 sm:px-2 py-1.5 sm:py-2 text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-amber-400 ${
                audioMuted
                  ? 'bg-[#121624] hover:bg-[#1c2236] border-[#343e5c] text-slate-400'
                  : 'bg-[#1c2236] hover:bg-[#27304d] border-emerald-400/60 text-emerald-300'
              }`}
            >
              <Volume2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span className="hidden xl:inline font-pixel text-[10px]">
                {t('topbar.audioControls')}
              </span>
            </button>
          )}

          {isGamepadConnected && (
            <span
              data-testid="topbar-gamepad-indicator"
              title={t('topbar.gamepadConnectedTitle', {
                name: gamepadName || 'Gamepad',
              })}
              aria-label={t('topbar.gamepadConnectedTitle', {
                name: gamepadName || 'Gamepad',
              })}
              className="hidden sm:inline-flex items-center justify-center gap-1 px-1.5 py-1.5 bg-emerald-950/80 border border-emerald-400/70 text-emerald-300 text-[10px] font-mono-num font-bold shrink-0"
            >
              <Gamepad2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            </span>
          )}

          {onToggleSfxMute && (
                    <div className="pt-2 border-t border-[#2d3756] flex items-center justify-between gap-2 text-[11px]">
                      <span className="font-pixel text-[10px] text-sky-300 flex items-center gap-1">
                        <PixelSpeakerIcon muted={sfxMuted} />
                        <span>{t('topbar.sfx')}</span>
                      </span>
                      <button
                        type="button"
                        role="switch"
                        aria-checked={!sfxMuted}
                        aria-label={t('topbar.sfx')}
                        onClick={onToggleSfxMute}
                        className={`px-2 py-0.5 border text-[10px] font-bold cursor-pointer transition-colors ${
                          !sfxMuted
                            ? 'bg-sky-500/20 border-sky-400/70 text-sky-200 hover:bg-sky-500/30'
                            : 'bg-[#1c2236] border-[#343e5c] text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        {sfxMuted ? t('topbar.sfxOff') : t('topbar.sfxOn')}
                      </button>
                    </div>
                  )}

                  {onToggleHaptics && (
                    <div className="pt-2 border-t border-[#2d3756] flex items-center justify-between gap-2 text-[11px]">
                      <span className="font-pixel text-[10px] text-emerald-300 flex items-center gap-1">
                        <Vibrate className="w-3 h-3 shrink-0" aria-hidden="true" />
                        <span>{t('topbar.haptics')}</span>
                      </span>
                      <button
                        type="button"
                        role="switch"
                        aria-checked={hapticsEnabled}
                        aria-label={t('topbar.haptics')}
                        onClick={onToggleHaptics}
                        className={`px-2 py-0.5 border text-[10px] font-bold cursor-pointer transition-colors ${
                          hapticsEnabled
                            ? 'bg-emerald-500/20 border-emerald-400/70 text-emerald-200 hover:bg-emerald-500/30'
                            : 'bg-[#1c2236] border-[#343e5c] text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        {hapticsEnabled ? t('topbar.hapticsOn') : t('topbar.hapticsOff')}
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
                          <span className="truncate">{t('topbar.spriteStudio')}</span>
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

          {onOpenAudioControls && (
            <button
              type="button"
              data-testid="topbar-audio-controls-btn"
              onClick={onOpenAudioControls}
              title={t('topbar.audioControlsTitle')}
              aria-label={t('topbar.audioControlsTitle')}
              className={`pixel-btn inline-flex items-center justify-center gap-1 px-1.5 sm:px-2 py-1.5 sm:py-2 text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-amber-400 ${
                audioMuted
                  ? 'bg-[#121624] hover:bg-[#1c2236] border-[#343e5c] text-slate-400'
                  : 'bg-[#1c2236] hover:bg-[#27304d] border-emerald-400/60 text-emerald-300'
              }`}
            >
              <Volume2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span className="hidden xl:inline font-pixel text-[10px]">
                {t('topbar.audioControls')}
              </span>
            </button>
          )}

          {onToggleFullscreen && (
            <button
              type="button"
              data-testid="topbar-fullscreen-btn"
              onClick={onToggleFullscreen}
              aria-pressed={isFullscreen}
              title={
                isFullscreen
                  ? t('topbar.exitFullscreenTitle')
                  : t('topbar.fullscreenTitle')
              }
              aria-label={
                isFullscreen
                  ? t('topbar.exitFullscreenTitle')
                  : t('topbar.fullscreenTitle')
              }
              className={`pixel-btn hidden sm:inline-flex items-center justify-center gap-1 px-1.5 sm:px-2 py-1.5 sm:py-2 text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-amber-400 ${
                isFullscreen
                  ? 'bg-[#262e47] hover:bg-[#313b5a] border-cyan-400/75 text-cyan-200'
                  : 'bg-[#1c2236] hover:bg-[#27304d] border-[#43507a] text-slate-200'
              }`}
            >
              {isFullscreen ? (
                <Minimize2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              ) : (
                <Maximize2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              )}
              <span className="hidden xl:inline font-pixel text-[10px]">
                {isFullscreen ? t('topbar.exitFullscreen') : t('topbar.fullscreen')}
              </span>
            </button>
          )}

          {isGamepadConnected && (
            <span
              data-testid="topbar-gamepad-indicator"
              title={t('topbar.gamepadConnectedTitle', {
                name: gamepadName || 'Gamepad',
              })}
              aria-label={t('topbar.gamepadConnectedTitle', {
                name: gamepadName || 'Gamepad',
              })}
              className="hidden sm:inline-flex items-center justify-center gap-1 px-1.5 py-1.5 bg-emerald-950/80 border border-emerald-400/70 text-emerald-300 text-[10px] font-mono-num font-bold shrink-0"
            >
              <Gamepad2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            </span>
          )}

          {onToggleSfxMute && (
            <button
              type="button"
              onClick={onToggleSfxMute}
              aria-pressed={!sfxMuted}
              aria-label={sfxMuted ? 'Enable 8-bit SFX' : 'Mute 8-bit SFX'}
              title={sfxMuted ? t('topbar.sfxOff') : t('topbar.sfxOn')}
              className={`pixel-btn hidden md:inline-flex items-center justify-center gap-1 px-2 py-1.5 sm:py-2 text-xs font-bold whitespace-nowrap cursor-pointer focus-visible:outline-2 focus-visible:outline-amber-400 ${
                sfxMuted
                  ? 'bg-[#121624] hover:bg-[#1c2236] border-[#343e5c] text-slate-500'
                  : 'bg-[#1c2236] hover:bg-[#27304d] border-sky-400/60 text-sky-300'
              }`}
            >
              <PixelSpeakerIcon muted={sfxMuted} />
              <span className="hidden lg:inline font-pixel text-[10px]">
                {sfxMuted ? t('topbar.sfxOff') : t('topbar.sfxOn')}
              </span>
            </button>
          )}

          <button
            type="button"
            onClick={onOpenDailyQuests}
            title={t('topbar.dailyTitle')}
            className="pixel-btn relative inline-flex items-center gap-1 px-1.5 sm:px-2.5 py-1.5 sm:py-2 bg-[#1c2236] hover:bg-[#27304d] text-orange-300 text-xs font-bold whitespace-nowrap cursor-pointer"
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
                  : t('topbar.summonTitle')
              }
              className={`pixel-btn relative hidden sm:inline-flex items-center gap-1 sm:gap-1.5 px-2 sm:px-3 py-1.5 sm:py-2 text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-amber-400 ${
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
              <span className="hidden md:inline">{t('topbar.summon')}</span>
              <span className="font-mono-num px-1 py-0.5 text-[10px] bg-amber-500/20 border border-amber-400/60 text-amber-200 leading-none">
                {gachaLockedStatus ? gachaLockedStatus.shortConditionVi : summonTickets}
              </span>
            </button>
          )}

          <button
            type="button"
            data-testid="topbar-quick-battle"
            onClick={onQuickBattle}
            className="pixel-btn px-2 sm:px-4 py-1.5 sm:py-2 bg-amber-500 hover:bg-amber-400 text-[#121624] text-xs sm:text-sm font-bold whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-white"
          >
            {t('topbar.quickBattle')}
          </button>
        </div>
      </div>
    </header>
  );
};
