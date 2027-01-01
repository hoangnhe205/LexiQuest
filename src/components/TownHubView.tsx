import React, { Suspense, lazy, useState } from 'react';
import {
  Award,
  BookOpen,
  Bug,
  Calendar,
  Camera,
  Check,
  Cloud,
  Coins,
  Compass,
  Crown,
  Droplets,
  FileText,
  Film,
  Flame,
  Globe,
  GraduationCap,
  Hammer,
  Headphones,
  Layers,
  Lock,
  MessageSquare,
  Mic,
  ScrollText,
  Shield,
  Skull,
  Sparkles,
  Sprout,
  Star,
  Swords,
  Target,
  Ticket,
  Trophy,
  Users,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react';
import type {
  AuraPreference,
  HeroSaveState,
  StudyMode,
  TacticalHeroClassId,
} from '../types/game';
import type { AcademicCategoryFilter } from '../data/globalAcademicDeck';
import { useI18n } from '../contexts/I18nContext';
import {
  AURA_META,
  normalizeAuraPreference,
  resolveHeroAura,
  resolveUnlockedAuras,
} from '../utils/visualAura';
import { HeroAuraFrame } from './HeroAuraFrame';
import {
  computeActiveSetBonuses,
  getHeroClassSpec,
  HERO_CLASSES as TACTICAL_HERO_CLASSES,
  HERO_CLASS_ORDER,
} from '../utils/tacticalBuild';
import { GOAL_TRACKS, getGoalTrackDailySummary } from '../utils/goalTrack';
import { CUTSCENE_ORDER } from '../data/cutscenes';
import {
  ENDING_CHOICES,
  getStoryProgressStage,
  getTownNpcDialogue,
  getUnlockedSecretCutscenes,
  hasBlacksmithVoiceDiscount,
  LORE_DIARIES,
  TOWN_NPC_DIALOGUES,
  type TownNpcId,
} from '../data/loreDiaries';
import { getArenaRank, getCurrentWeekInfo } from '../utils/community';
import {
  COMPANIONS,
  countGoldMasteryWords,
  getCompanionStage,
  getEquippedTitle,
} from '../utils/companionsAndAchievements';
import {
  ACHIEVEMENTS_CATALOG,
  evaluateAchievements,
  getEquippedBadges,
} from '../utils/achievements';
import { CompanionSprite } from './CompanionSprite';
import { GuardianNpcPortrait } from './GuardianNpcPortrait';
import {
  getFeatureUnlockMap,
  getUnlockedMilestoneFlags,
  getUnlockMilestoneById,
  type FeatureId,
  type FeatureUnlockStatus,
  type UnlockMilestoneId,
} from '../utils/featureUnlocks';
import { computeMasteryConstellation } from '../utils/masteryConstellation';
import { GRAMMAR_SCROLLS } from '../data/grammarScrolls';
import {
  LEXI_PASS_MAX_TIER,
  getAvatarFrameById,
  getLexiPassTier,
  getSeasonThemeForKey,
  syncLexiPassPeriod,
} from '../utils/lexiPass';
import { normalizeScholarEstateState } from '../utils/scholarEstate';
import {
  hasNewStoryChapterAvailable,
  normalizeStoryProgress,
} from '../utils/storyEngine';
import { getNextRecommendedAction } from '../utils/onboardingFocus';
import {
  DAILY_LOOP_MILESTONES,
  type DailyLoopState,
} from '../utils/dailyLoopEngine';
import {
  CHALLENGE_TIERS,
  getRecommendedChallengeTier,
  type ChallengeTierId,
  type ParallelEloState,
} from '../utils/parallelElo';
import type { FsrsMemorySummary } from '../utils/fsrsMemoryHub';

const HeroEquipmentPreviewCanvas = lazy(() =>
  import('./HeroEquipmentPreviewCanvas')
);

interface TownHubViewProps {
  hero: HeroSaveState;
  claimableQuests: number;
  claimableAchievements: number;
  claimableGoalTrackRewards?: number;
  lexiPassAlerts?: number;
  scholarEstateAlerts?: number;
  onOpenLexiPass?: () => void;
  onOpenScholarEstate?: () => void;
  onOpenWorldBoss: () => void;
  onOpenGhostArena: () => void;
  onOpenTower: () => void;
  onOpenCustomDungeon: () => void;
  onOpenDocDungeon?: () => void;
  onOpenCapturedWords?: () => void;
  capturedWordsCount?: number;
  capturedWordsMasteredCount?: number;
  onOpenTavern: () => void;
  onOpenRoleplayTavern?: () => void;
  onOpenRoleplayDuel?: () => void;
  onOpenStoryChronicles?: () => void;
  onOpenDailyQuests: () => void;
  onOpenCloudSync: () => void;
  onOpenCompanion: () => void;
  onOpenAchievements: () => void;
  onOpenAudioPodcast?: () => void;
  onOpenShadowingCoach?: () => void;
  onOpenScrollDebugger?: () => void;
  onOpenMasteryConstellation?: () => void;
  onOpenGuild: () => void;
  onOpenRealtimeRoom?: () => void;
  onOpenClassroom?: () => void;
  onOpenLanguagePacks?: () => void;
  activeLanguageBadge?: string;
  onOpenDailyDungeon: () => void;
  onOpenMemoryLibrary: () => void;
  onOpenCommunityStories?: () => void;
  onOpenGachaAltar: () => void;
  onOpenGoalTrack: () => void;
  onOpenBossRush: () => void;
  onOpenLabyrinth?: () => void;
  onOpenCefrExam?: () => void;
  onStartAcademicArena?: (category: AcademicCategoryFilter) => void;
  onChangeStudyMode?: (mode: StudyMode) => void;
  onSelectPreferredAura?: (pref: AuraPreference) => void;
  onSelectHeroClass: (classId: TacticalHeroClassId) => void;
  onLockedFeatureClick?: (status: FeatureUnlockStatus) => void;
  onReplayUnlockCeremony?: (milestoneId: UnlockMilestoneId) => void;
  onContinueCampaign?: () => void;
  onHuntShadowMimic?: () => void;
  isOnline?: boolean;
  dailyLoopState?: DailyLoopState;
  onClaimDailyLoopMilestone?: (threshold: 30 | 65 | 100) => void;
  parallelElo?: ParallelEloState;
  onSelectChallengeTier?: (tier: ChallengeTierId) => void;
  fsrsSummary?: FsrsMemorySummary;
  onOpenMemoryHub?: () => void;
  onOpenFluencyBlitz?: () => void;
  onOpenClozeDeduction?: () => void;
  onOpenLanguageWeaponLab?: () => void;
  onOpenToneBlade?: () => void;
  onOpenCelestialBrush?: () => void;
  clozeClearedCount?: number;
}

function getLocalArenaRating(): number {
  try {
    const raw = localStorage.getItem('lexiquest_arena_stats_v1');
    if (!raw) return 1000;
    const parsed = JSON.parse(raw);
    return typeof parsed.rating === 'number' ? parsed.rating : 1000;
  } catch {
    return 1000;
  }
}

export const TownHubView: React.FC<TownHubViewProps> = ({
  hero,
  claimableQuests,
  claimableAchievements,
  claimableGoalTrackRewards = 0,
  lexiPassAlerts = 0,
  scholarEstateAlerts = 0,
  onOpenLexiPass,
  onOpenScholarEstate,
  onOpenWorldBoss,
  onOpenGhostArena,
  onOpenTower,
  onOpenCustomDungeon,
  onOpenDocDungeon,
  onOpenCapturedWords,
  capturedWordsCount = 0,
  capturedWordsMasteredCount = 0,
  onOpenTavern,
  onOpenRoleplayTavern,
  onOpenRoleplayDuel,
  onOpenStoryChronicles,
  onOpenDailyQuests,
  onOpenCloudSync,
  onOpenCompanion,
  onOpenAchievements,
  onOpenAudioPodcast,
  onOpenShadowingCoach,
  onOpenScrollDebugger,
  onOpenMasteryConstellation,
  onOpenGuild,
  onOpenRealtimeRoom,
  onOpenClassroom,
  onOpenLanguagePacks,
  activeLanguageBadge = 'EN',
  onOpenDailyDungeon,
  onOpenMemoryLibrary,
  onOpenCommunityStories,
  onOpenGachaAltar,
  onOpenGoalTrack,
  onOpenBossRush,
  onOpenLabyrinth,
  onOpenCefrExam,
  onStartAcademicArena,
  onChangeStudyMode,
  onSelectPreferredAura,
  onSelectHeroClass,
  onLockedFeatureClick,
  onReplayUnlockCeremony,
  onContinueCampaign,
  onHuntShadowMimic,
  isOnline = true,
  dailyLoopState,
  onClaimDailyLoopMilestone,
  parallelElo,
  onSelectChallengeTier,
  fsrsSummary,
  onOpenMemoryHub,
  onOpenFluencyBlitz,
  onOpenClozeDeduction,
  onOpenLanguageWeaponLab,
  onOpenToneBlade,
  onOpenCelestialBrush,
  clozeClearedCount = 0,
}) => {
  const { lang, t } = useI18n();
  const [classTempleOpen, setClassTempleOpen] = useState(false);
  const [dismissedNextStep, setDismissedNextStep] = useState(false);
  const [offlineNotice, setOfflineNotice] = useState<string | null>(null);
  const [selectedAcademicCat, setSelectedAcademicCat] =
    useState<AcademicCategoryFilter>('all');
  const activeStudyMode: StudyMode =
    hero.studyMode ?? (lang === 'en' ? 'academic_en' : 'bilingual_vi');
  const featureUnlocks = getFeatureUnlockMap(hero);
  const milestoneFlags = getUnlockedMilestoneFlags(hero);
  const getLocked = (id: FeatureId): FeatureUnlockStatus | null => {
    const st = featureUnlocks[id];
    return st && !st.unlocked ? st : null;
  };
  const guardAction = (id: FeatureId, action?: () => void) => () => {
    const locked = getLocked(id);
    if (locked) {
      onLockedFeatureClick?.(locked);
      return;
    }
    action?.();
  };
  const guardOnlineAction = (action?: () => void) => () => {
    if (!isOnline) {
      setOfflineNotice(t('offline.requiresInternetNotice'));
      return;
    }
    setOfflineNotice(null);
    action?.();
  };
  const renderOfflineBadge = () =>
    !isOnline ? (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-mono-num font-bold bg-amber-950/80 border border-amber-400/70 text-amber-200 shrink-0">
        <WifiOff className="w-3 h-3" aria-hidden="true" />
        <span>{t('offline.badge')}</span>
      </span>
    ) : null;
  const renderLockBadge = (locked: FeatureUnlockStatus | null) =>
    locked ? (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-mono-num font-bold bg-[#121624] border border-amber-400/60 text-amber-300 shrink-0">
        <Lock className="w-3 h-3" aria-hidden="true" />
        <span>{locked.requiredLabel}</span>
      </span>
    ) : null;

  const renderDistrictGuardianStrip = (milestoneId: UnlockMilestoneId) => {
    const milestone = getUnlockMilestoneById(milestoneId);
    const unlocked = milestoneFlags[milestoneId];
    if (!unlocked) {
      return (
        <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 bg-[#151a2b] border border-[#2c3654]">
          <div className="flex items-center gap-2 min-w-0">
            <Lock className="w-3.5 h-3.5 text-amber-300 shrink-0" aria-hidden="true" />
            <span className="font-pixel text-xs text-slate-300 truncate">
              {milestone.areaNameVi}
            </span>
          </div>
          <span className="px-2 py-0.5 text-[10px] font-mono-num font-bold bg-[#121624] border border-amber-400/60 text-amber-300 shrink-0">
            🔒 {milestone.requiredLabel}
          </span>
        </div>
      );
    }

    return (
      <div
        className="pixel-panel px-3.5 py-2.5 bg-[#161c2e] border flex flex-col sm:flex-row sm:items-center justify-between gap-3"
        style={{ borderColor: `${milestone.accentColor}80` }}
      >
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={() => onReplayUnlockCeremony?.(milestoneId)}
            title={`Nghe lại hướng dẫn từ ${milestone.npc.nameVi} & xem lại hiệu ứng mở khu vực`}
            className="p-0.5 bg-[#121624] border-2 shrink-0 cursor-pointer hover:brightness-110 transition-all"
            style={{ borderColor: milestone.npc.accentColor }}
          >
            <GuardianNpcPortrait npcId={milestone.npc.id} size={40} />
          </button>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-pixel text-xs text-white">
                {milestone.areaNameVi}
              </span>
              <span
                className="px-2 py-0.5 text-[10px] font-bold bg-[#121624] border"
                style={{
                  color: milestone.npc.accentColor,
                  borderColor: `${milestone.npc.accentColor}99`,
                }}
              >
                {milestone.npc.nameVi} · {milestone.npc.roleVi}
              </span>
            </div>
            <p className="text-[11px] text-slate-300 truncate mt-0.5">
              {milestone.npc.guideTipVi}
            </p>
          </div>
        </div>

        {onReplayUnlockCeremony && (
          <button
            type="button"
            onClick={() => onReplayUnlockCeremony(milestoneId)}
            className="pixel-btn px-3 py-1.5 bg-[#1c2236] hover:bg-[#262e47] border-[#43507a] text-amber-200 text-[11px] font-bold whitespace-nowrap shrink-0 cursor-pointer self-start sm:self-center"
          >
            ✨ Nghe {milestone.npc.nameVi.split(' ').slice(-1)[0]} &amp; Xem Hiệu Ứng
          </button>
        )}
      </div>
    );
  };

  const classesLocked = getLocked('classes');
  const cefrLocked = getLocked('cefr_exam');
  const gachaLocked = getLocked('gacha');
  const dailyDungeonLocked = getLocked('daily_dungeon');
  const bossRushLocked = getLocked('boss_rush');
  const goalTrackLocked = getLocked('goal_track');
  const labyrinthLocked = getLocked('labyrinth');
  const roleplayLocked = getLocked('roleplay');
  const realtimeLocked = getLocked('realtime_room');
  const guildsLocked = getLocked('guilds');
  const pvpLocked = getLocked('pvp');
  const achievementsLocked = getLocked('achievements');
  const customDungeonLocked = getLocked('custom_dungeon');
  const docDungeonLocked = getLocked('doc_dungeon');
  const towerLocked = getLocked('tower');
  const globalRaidLocked = getLocked('global_raid');
  const podcastLocked = getLocked('podcast');
  const shadowingLocked = getLocked('shadowing_coach');
  const scrollDebuggerLocked = getLocked('scroll_debugger');
  const masteryConstellationLocked = getLocked('mastery_constellation');
  const scholarEstateLocked = getLocked('scholar_estate');
  const lexiPassLocked = getLocked('lexi_pass');
  const communityStoriesLocked = getLocked('community_stories');
  const clearedCommunityStoriesCount = new Set(
    hero.clearedCommunityStoryIds ?? []
  ).size;
  const syncedLexiPass = syncLexiPassPeriod(hero.lexiPass);
  const lexiPassTheme = getSeasonThemeForKey(syncedLexiPass.seasonKey);
  const lexiPassTier = getLexiPassTier(syncedLexiPass.xp);
  const scholarEstate = normalizeScholarEstateState(hero.scholarEstate);
  const equippedAvatarFrameMeta = getAvatarFrameById(hero.equippedAvatarFrame);
  const masterySummary = computeMasteryConstellation(hero);
  const clearedGrammarScrollsCount = new Set(
    hero.grammarDebugStats?.clearedScrollIds ?? []
  ).size;
  const pronSessions = hero.pronunciationStats?.sessionsCompleted ?? 0;
  const pronBest = hero.pronunciationStats?.bestScore ?? 0;
  const activeHeroClass = getHeroClassSpec(hero.heroClass);
  const activeHeroAura = resolveHeroAura(hero);
  const unlockedAuras = resolveUnlockedAuras(hero);
  const auraPreference = normalizeAuraPreference(hero.preferredAuraId);
  const latestCefr = hero.cefrExamHistory?.[0] ?? null;
  const activeSetSummary = computeActiveSetBonuses(hero);
  const { bossTemplate, resetCountdownVi } = getCurrentWeekInfo();
  const arenaRating = hero.pvpRating ?? getLocalArenaRating();
  const arenaRank = getArenaRank(arenaRating);
  const bestFloor = hero.towerBestFloor ?? 0;
  const activeRunFloor = hero.towerCurrentFloor ?? 0;
  const activeAugCount = hero.towerRunAugments?.length ?? 0;

  const goldWords = countGoldMasteryWords(hero);
  const petStage = getCompanionStage(goldWords);
  const activePet = hero.companionId ? COMPANIONS[hero.companionId] : null;
  const equippedTitle = getEquippedTitle(hero);
  const achievementEval = evaluateAchievements(hero);
  const unlockedAchCount = achievementEval.unlockedIds.length;
  const equippedBadges = getEquippedBadges(hero);
  const collectedDiaryCount = new Set(hero.collectedDiaryIds ?? []).size;
  const unlockedSecretCutscenes = getUnlockedSecretCutscenes(
    hero.collectedDiaryIds ?? []
  );
  const unlockedEndingCutscenes = (hero.unlockedEndings ?? []).map(
    (id) => ENDING_CHOICES[id].cutsceneId
  );
  const allUnlockedCutscenes = new Set([
    ...(hero.seenCutscenes ?? []),
    ...unlockedSecretCutscenes,
    ...unlockedEndingCutscenes,
  ]);
  const unlockedCutsceneCount = CUTSCENE_ORDER.filter((id) =>
    allUnlockedCutscenes.has(id)
  ).length;
  const summonTickets = hero.summonTickets ?? 0;
  const gachaPityCount = hero.gachaPityCount ?? 0;
  const ownedGachaCompanions = hero.ownedCompanions?.length ?? 0;
  const clearedRoleplayCount = new Set(hero.clearedRoleplayScenarioIds ?? []).size;
  const activeLabRun = hero.activeLabyrinthRun ?? null;
  const labyrinthClears = hero.labyrinthClears ?? 0;
  const labyrinthBestFloor = hero.labyrinthBestFloor ?? 0;
  const activeGoalTrackDef = hero.goalTrack
    ? GOAL_TRACKS[hero.goalTrack.trackId]
    : null;
  const goalTrackSummary = hero.goalTrack
    ? getGoalTrackDailySummary(hero.goalTrack)
    : null;
  const bossRushBestClears = hero.bossRushBestClears ?? 0;
  const bossRushBestTurns = hero.bossRushBestTurns ?? null;
  const clearedChapter1 = hero.clearedNodeIds.includes('meadow-stage-36');
  const [activeNpcId, setActiveNpcId] = useState<TownNpcId>('blacksmith');
  const storyStage = getStoryProgressStage(hero);
  const blacksmithDiscountActive = hasBlacksmithVoiceDiscount(hero);
  const activeNpcDef = TOWN_NPC_DIALOGUES[activeNpcId];
  const activeNpcDialogue = getTownNpcDialogue(activeNpcId, hero);
  const storyProgress = normalizeStoryProgress(hero.storyProgress);
  const hasNewStoryChapter = hasNewStoryChapterAvailable(storyProgress);
  const recommendedAction = getNextRecommendedAction(hero);

  const handleRunRecommendedAction = () => {
    if (recommendedAction.id === 'purify_cursed') {
      onHuntShadowMimic?.();
      return;
    }
    if (recommendedAction.id === 'open_gacha') {
      guardAction('gacha', onOpenGachaAltar)();
      return;
    }
    onContinueCampaign?.();
  };

  return (
    <div className="max-w-7xl mx-auto px-3 sm:px-6 py-5 sm:py-6 space-y-6 overflow-x-clip">
      {/* Header & Hero Resource Strip */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div className="space-y-1 min-w-0">
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="font-pixel text-lg sm:text-2xl text-amber-400">
              {t('town.title')}
            </h1>
            {hero.activeTitle && (
              <span className="font-pixel text-xs px-2.5 py-0.5 bg-emerald-950/75 border border-emerald-400 text-emerald-300">
                ★ {hero.activeTitle}
              </span>
            )}
            {storyProgress.equippedTitle && (
              <span className="font-pixel text-xs px-2.5 py-0.5 bg-amber-950/75 border border-amber-400 text-amber-200">
                ✦ {storyProgress.equippedTitle}
              </span>
            )}
            {equippedTitle && (
              <span
                className="font-pixel text-xs px-2.5 py-0.5 bg-[#181e30] border"
                style={{
                  color: equippedTitle.titleColor,
                  borderColor: equippedTitle.titleColor,
                }}
              >
                [{equippedTitle.titleVi}]
              </span>
            )}
          </div>
          <p className="text-sm text-slate-400">
            {t('town.subtitle')}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs sm:text-sm font-mono-num bg-[#181e30] border border-[#343e5c] px-3 sm:px-4 py-2 sm:py-2.5">
          <span className="flex items-center gap-1.5 text-amber-400 font-bold">
            <Coins className="w-4 h-4 shrink-0" />
            {t('town.gold', { count: hero.gold })}
          </span>
          <span className="hidden sm:inline text-slate-600">|</span>
          <span className="flex items-center gap-1.5 text-sky-400 font-bold">
            <Sparkles className="w-4 h-4 shrink-0" />
            {t('town.shards', { count: hero.runeShards })}
          </span>
          <span className="hidden sm:inline text-slate-600">|</span>
          <span className="flex items-center gap-1.5 text-emerald-300 font-bold">
            <ScrollText className="w-4 h-4 shrink-0" />
            {t('town.scrolls', { count: hero.hintScrolls })}
          </span>
          <span className="hidden sm:inline text-slate-600">|</span>
          <span className="flex items-center gap-1.5 text-yellow-300 font-bold">
            <Ticket className="w-4 h-4 shrink-0" />
            {t('town.summons', { count: summonTickets })}
          </span>
          <span className="hidden sm:inline text-slate-600">|</span>
          <span className="flex items-center gap-1.5 text-cyan-300 font-bold">
            <Droplets className="w-4 h-4 shrink-0" />
            {t('town.dew', { count: scholarEstate.arcaneDew })}
          </span>
        </div>
      </div>

      {/* First-3-Minute Onboarding Focus Strip */}
      {recommendedAction.showInTownBanner && !dismissedNextStep && (
        <section
          aria-label={t('town.nextStepLabel')}
          className={`pixel-panel px-3.5 sm:px-4 py-3 border flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${recommendedAction.accentClass}`}
        >
          <div className="flex items-start gap-3 min-w-0">
            <div className="w-9 h-9 bg-[#121624] border border-amber-400/60 flex items-center justify-center text-lg shrink-0">
              <span aria-hidden="true">{recommendedAction.icon}</span>
            </div>
            <div className="min-w-0 space-y-0.5">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-pixel text-[11px] text-amber-300">
                  {t('town.nextStepLabel')}
                </span>
                <span className="px-1.5 py-0.5 text-[10px] font-mono-num font-bold bg-[#121624] border border-[#343e5c] text-sky-300">
                  {lang === 'en' ? recommendedAction.badgeEn : recommendedAction.badgeVi}
                </span>
              </div>
              <p className="text-xs sm:text-sm font-bold text-white">
                {lang === 'en' ? recommendedAction.titleEn : recommendedAction.titleVi}
              </p>
              <p className="text-[11px] sm:text-xs text-slate-300 leading-relaxed">
                {lang === 'en'
                  ? recommendedAction.descriptionEn
                  : recommendedAction.descriptionVi}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
            <button
              type="button"
              onClick={handleRunRecommendedAction}
              className="pixel-btn px-3.5 py-2 bg-amber-500 hover:bg-amber-400 text-[#121624] text-xs font-bold whitespace-nowrap cursor-pointer"
            >
              {lang === 'en' ? recommendedAction.ctaEn : recommendedAction.ctaVi}
            </button>
            <button
              type="button"
              onClick={() => setDismissedNextStep(true)}
              title={t('town.nextStepDismissAria')}
              aria-label={t('town.nextStepDismissAria')}
              className="p-1.5 bg-[#121624] hover:bg-[#1c2236] border border-[#343e5c] text-slate-400 hover:text-white cursor-pointer"
            >
              <X className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>
        </section>
      )}

      {/* Wave 36: Unified Daily Progress Bar (15-20 min) + Parallel Elo + Clarity Buff + 4 Groups Nav */}
      {(dailyLoopState || parallelElo || onOpenMemoryHub || onOpenFluencyBlitz) && (
        <section className="space-y-3">
          {/* Row 1: Daily Progress Bar (0..100) & 3 Chests */}
          {dailyLoopState && (
            <div
              data-testid="town-daily-loop-bar"
              className="pixel-panel p-3.5 sm:p-4 bg-gradient-to-r from-[#141a2c] via-[#1b2238] to-[#141a2c] border-2 border-amber-400/75 space-y-2.5"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-pixel text-xs sm:text-sm text-amber-300">
                    {t('dailyLoop.title')}
                  </span>
                  <span className="text-[11px] font-mono-num text-slate-300">
                    {t('dailyLoop.subtitle', { points: dailyLoopState.points })}
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  {DAILY_LOOP_MILESTONES.map((m) => {
                    const claimed = dailyLoopState.claimedMilestones.includes(m.threshold);
                    const canClaim = !claimed && dailyLoopState.points >= m.threshold;
                    return (
                      <button
                        key={m.threshold}
                        type="button"
                        data-testid={`daily-loop-chest-${m.threshold}`}
                        disabled={!canClaim}
                        onClick={() => onClaimDailyLoopMilestone?.(m.threshold)}
                        title={`${lang === 'en' ? m.labelEn : m.labelVi}: +${m.gold}V, +${m.shards} Mảnh${m.summonTickets > 0 ? `, +${m.summonTickets} Vé` : ''}`}
                        className={`px-2.5 py-1 border text-[10px] sm:text-[11px] font-mono-num font-bold transition-colors ${
                          claimed
                            ? 'bg-emerald-950/70 border-emerald-400/70 text-emerald-300 cursor-default'
                            : canClaim
                              ? 'bg-amber-500 border-amber-200 text-[#121624] animate-pulse cursor-pointer hover:bg-amber-400'
                              : 'bg-[#121624] border-[#343e5c] text-slate-400 cursor-not-allowed'
                        }`}
                      >
                        🎁 {m.threshold}đ ·{' '}
                        {claimed
                          ? t('dailyLoop.chestClaimed')
                          : canClaim
                            ? t('dailyLoop.chestClaim')
                            : t('dailyLoop.chestLocked', { threshold: m.threshold })}
                      </button>
                    );
                  })}
                </div>
              </div>
              <div className="h-3 bg-[#121624] border border-[#343e5c] overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-sky-400 via-emerald-400 to-amber-400 transition-all duration-300"
                  style={{ width: `${Math.min(100, Math.max(0, dailyLoopState.points))}%` }}
                />
              </div>
            </div>
          )}

          {/* Row 2: Parallel Elo + Transparent Challenge Tier + Clarity Buff + Quick Fight */}
          <div
            data-testid="town-elo-strip"
            className="pixel-panel p-3 sm:p-4 bg-[#151a2b] border border-[#343e5c] flex flex-col lg:flex-row lg:items-center justify-between gap-3"
          >
            <div className="flex flex-wrap items-center gap-2">
              {parallelElo && (
                <>
                  <span className="px-2.5 py-1 text-xs font-mono-num font-bold bg-[#121624] border border-violet-400/70 text-violet-200">
                    {t('elo.label')}: {parallelElo.effectiveRating}
                  </span>
                  <span className="text-[10px] text-slate-400">
                    ({t('elo.recommended', {
                      tier: t(`elo.tier.${getRecommendedChallengeTier(parallelElo.effectiveRating)}`),
                    })} · {t('elo.transparentNote')})
                  </span>
                  <div className="flex flex-wrap items-center gap-1">
                    {(['standard', 'focused', 'master'] as ChallengeTierId[]).map((tierId) => {
                      const active = parallelElo.selectedTier === tierId;
                      return (
                        <button
                          key={tierId}
                          type="button"
                          onClick={() => onSelectChallengeTier?.(tierId)}
                          title={lang === 'en' ? CHALLENGE_TIERS[tierId].descEn : CHALLENGE_TIERS[tierId].descVi}
                          className={`px-2 py-1 text-[10px] font-bold border cursor-pointer ${
                            active
                              ? 'bg-violet-500 border-violet-200 text-white'
                              : 'bg-[#121624] border-[#343e5c] text-slate-300 hover:border-violet-400/70'
                          }`}
                        >
                          {t(`elo.tier.${tierId}`)}
                        </button>
                      );
                    })}
                  </div>
                </>
              )}
              {fsrsSummary && (
                <span
                  data-testid="town-clarity-buff-badge"
                  title={t('town.clarityBuffHint')}
                  className="px-2.5 py-1 text-[11px] font-mono-num font-bold bg-amber-950/70 border border-amber-400/75 text-amber-200"
                >
                  ✨ {t('town.clarityBuff', { count: fsrsSummary.clarityBuffCharges })}
                </span>
              )}
            </div>

            {onContinueCampaign && (
              <button
                type="button"
                data-testid="town-quick-fight-btn"
                onClick={onContinueCampaign}
                className="pixel-btn px-4 py-2 bg-amber-500 hover:bg-amber-400 text-[#121624] text-xs sm:text-sm font-bold whitespace-nowrap cursor-pointer shrink-0"
              >
                {t('town.quickFightBtn')}
              </button>
            )}
          </div>

          {/* Row 3: 4 Purposeful Group Jump Pills + Featured FSRS-6 & Fluency Blitz Cards */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-2 text-xs">
            <a
              href="#town-group-combat"
              className="px-3 py-2 bg-[#1a1524] border border-rose-400/50 hover:border-rose-300 text-rose-200 font-bold text-center truncate"
            >
              {t('town.group.combat')}
            </a>
            <a
              href="#town-group-skills"
              className="px-3 py-2 bg-[#12202a] border border-cyan-400/50 hover:border-cyan-300 text-cyan-200 font-bold text-center truncate"
            >
              {t('town.group.skills')}
            </a>
            <a
              href="#town-group-hero"
              className="px-3 py-2 bg-[#1e1a28] border border-amber-400/50 hover:border-amber-300 text-amber-200 font-bold text-center truncate"
            >
              {t('town.group.hero')}
            </a>
            <a
              href="#town-group-community"
              className="px-3 py-2 bg-[#141d2e] border border-sky-400/50 hover:border-sky-300 text-sky-200 font-bold text-center truncate"
            >
              {t('town.group.community')}
            </a>
          </div>

          {(onOpenMemoryHub || onOpenFluencyBlitz) && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {onOpenMemoryHub && (
                <button
                  type="button"
                  data-testid="town-open-memory-hub"
                  onClick={onOpenMemoryHub}
                  className="pixel-panel p-4 text-left flex flex-col justify-between gap-2.5 border-2 border-cyan-400/75 hover:border-cyan-300 bg-gradient-to-br from-[#101e2b] via-[#152436] to-[#121624] cursor-pointer"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h2 className="font-pixel text-xs sm:text-sm text-cyan-300">
                      {t('town.memoryHub.title')}
                    </h2>
                    {fsrsSummary && (
                      <span className="px-2 py-0.5 text-[10px] font-mono-num font-bold bg-[#121624] border border-amber-400/70 text-amber-200">
                        {fsrsSummary.bountyCount} Bounty · {fsrsSummary.darkSeedCount}🌱
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-slate-300 leading-relaxed">
                    {t('town.memoryHub.desc')}
                  </p>
                  <div className="text-xs font-mono-num font-bold text-cyan-300">
                    {t('town.memoryHub.cta')}
                  </div>
                </button>
              )}

              {onOpenFluencyBlitz && (
                <button
                  type="button"
                  data-testid="town-open-fluency-blitz"
                  onClick={onOpenFluencyBlitz}
                  className="pixel-panel p-4 text-left flex flex-col justify-between gap-2.5 border-2 border-emerald-400/75 hover:border-emerald-300 bg-gradient-to-br from-[#11241d] via-[#152c24] to-[#121624] cursor-pointer"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h2 className="font-pixel text-xs sm:text-sm text-emerald-300">
                      {t('town.fluencyBlitz.title')}
                    </h2>
                    {fsrsSummary && (
                      <span className="px-2 py-0.5 text-[10px] font-mono-num font-bold bg-[#121624] border border-emerald-400/70 text-emerald-200">
                        {fsrsSummary.fluencyCount} S≥14d
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-slate-300 leading-relaxed">
                    {t('town.fluencyBlitz.desc')}
                  </p>
                  <div className="text-xs font-mono-num font-bold text-emerald-300">
                    {t('town.fluencyBlitz.cta')}
                  </div>
                </button>
              )}
            </div>
          )}
        </section>
      )}

      {/* Mốc 2: Quảng Trường Học Giả — NPC Thủ Hộ Đạo Sư Aldric */}
      {!isOnline && offlineNotice && (
        <div
          role="alert"
          data-testid="town-offline-notice"
          className="pixel-panel px-4 py-2.5 bg-amber-950/75 border border-amber-400/80 text-amber-100 text-xs sm:text-sm flex items-center justify-between gap-3"
        >
          <span className="flex items-center gap-2">
            <WifiOff className="w-4 h-4 text-amber-300 shrink-0" aria-hidden="true" />
            <span>{offlineNotice}</span>
          </span>
          <button
            type="button"
            onClick={() => setOfflineNotice(null)}
            aria-label={t('offline.dismissAria')}
            className="text-amber-300 hover:text-white cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      )}

      {renderDistrictGuardianStrip(2)}

      {/* Đền Chức Nghiệp (Class Specialization) & Active Set Bonuses */}
      <div id="town-group-hero" className="scroll-mt-20 flex flex-wrap items-center justify-between gap-2 border-b-2 border-amber-400/40 pb-1.5">
        <span className="font-pixel text-xs sm:text-sm text-amber-300">{t('town.group.hero')}</span>
        <span className="text-[11px] text-slate-400">{t('town.group.heroDesc')}</span>
      </div>
      <section
        data-testid="town-hero-equipment-preview"
        className="pixel-panel p-4 sm:p-5 border-sky-400/75 bg-gradient-to-r from-[#121624] via-[#1c2236] to-[#121624] flex flex-col lg:flex-row lg:items-center justify-between gap-4"
      >
        <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4 min-w-0">
          <HeroAuraFrame aura={activeHeroAura} compact>
            <div
              className={`bg-[#121624] flex items-center justify-center overflow-hidden shrink-0 ${
                equippedAvatarFrameMeta
                  ? equippedAvatarFrameMeta.cssClass
                  : 'border-2'
              }`}
              style={
                equippedAvatarFrameMeta
                  ? undefined
                  : { borderColor: activeHeroClass.accentColor }
              }
              title={
                equippedAvatarFrameMeta
                  ? `${equippedAvatarFrameMeta.nameVi} — ${equippedAvatarFrameMeta.descriptionVi}`
                  : activeHeroClass.nameVi
              }
            >
              <Suspense
                fallback={
                  <div className="w-[120px] h-[120px] flex items-center justify-center text-3xl">
                    {activeHeroClass.icon}
                  </div>
                }
              >
                <HeroEquipmentPreviewCanvas hero={hero} size={120} />
              </Suspense>
            </div>
          </HeroAuraFrame>
          <div className="space-y-1.5 min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="font-pixel text-xs sm:text-sm text-white">
                {t('town.classTemple')}
              </h2>
              <span
                className="px-2 py-0.5 text-[11px] font-bold bg-[#121624] border"
                style={{
                  color: activeHeroClass.accentColor,
                  borderColor: activeHeroClass.accentColor,
                }}
              >
                {activeHeroClass.icon} {activeHeroClass.nameVi}
              </span>
              {equippedAvatarFrameMeta && (
                <span
                  className="px-2 py-0.5 text-[10px] font-bold bg-[#121624] border"
                  style={{
                    color: equippedAvatarFrameMeta.borderColor,
                    borderColor: equippedAvatarFrameMeta.borderColor,
                  }}
                >
                  {equippedAvatarFrameMeta.icon} {equippedAvatarFrameMeta.nameVi}
                </span>
              )}
              <span className="px-2 py-0.5 text-[10px] font-mono-num bg-emerald-950/70 border border-emerald-400/60 text-emerald-300">
                Đổi miễn phí
              </span>
            </div>
            <p className="text-xs text-slate-300 leading-relaxed">
              {activeHeroClass.shortDescVi}
            </p>
            {/* Pinned Badges Showcase (up to 3) */}
            <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
              <span className="text-[11px] text-amber-300 font-semibold">
                Huy hiệu:
              </span>
              {equippedBadges.length > 0 ? (
                equippedBadges.map((badge) => (
                  <button
                    key={badge.id}
                    type="button"
                    onClick={guardAction('achievements', onOpenAchievements)}
                    title={badge.descriptionVi}
                    className="inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-bold bg-[#121624] border hover:opacity-85 cursor-pointer"
                    style={{
                      color: badge.badgeColor,
                      borderColor: badge.badgeColor,
                    }}
                  >
                    <span aria-hidden="true">{badge.badgeIcon}</span>
                    <span>{badge.titleVi}</span>
                  </button>
                ))
              ) : (
                <button
                  type="button"
                  onClick={guardAction('achievements', onOpenAchievements)}
                  className="text-[11px] text-slate-400 hover:text-amber-300 underline cursor-pointer"
                >
                  Chưa ghim (mở Thành Tựu để chọn tối đa 3 huy hiệu)
                </button>
              )}
            </div>
            {activeSetSummary.activeTiers.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                <span className="inline-flex items-center gap-1 text-[11px] text-amber-300 font-semibold">
                  <Layers className="w-3 h-3" aria-hidden="true" />
                  Set đang kích hoạt:
                </span>
                {activeSetSummary.activeTiers.map((tier) => (
                  <span
                    key={`${tier.setId}-${tier.piecesRequired}`}
                    className="px-2 py-0.5 text-[10px] font-mono-num font-bold bg-[#121624] border"
                    style={{
                      color: tier.accentColor,
                      borderColor: tier.accentColor,
                    }}
                  >
                    {tier.setNameVi} ({tier.piecesRequired}/4)
                  </span>
                ))}
              </div>
            )}
            {/* Tùy chọn Hào Quang Ngoại Trang */}
            {onSelectPreferredAura && (
              <div className="flex flex-wrap items-center gap-1.5 pt-1">
                <span className="inline-flex items-center gap-1 text-[11px] text-purple-300 font-semibold">
                  <Sparkles className="w-3 h-3" aria-hidden="true" />
                  Hào quang:
                </span>
                {unlockedAuras.length > 0 ? (
                  <>
                    <button
                      type="button"
                      onClick={() => onSelectPreferredAura('auto')}
                      className={`px-2 py-0.5 text-[10px] font-bold border cursor-pointer ${
                        auraPreference === 'auto'
                          ? 'bg-amber-500/25 border-amber-400 text-amber-200'
                          : 'bg-[#121624] border-[#343e5c] text-slate-400 hover:text-white'
                      }`}
                    >
                      Tự động ({AURA_META[unlockedAuras[0]].shortLabelVi})
                    </button>
                    {unlockedAuras.map((auraId) => {
                      const meta = AURA_META[auraId];
                      const selected = auraPreference === auraId;
                      return (
                        <button
                          key={auraId}
                          type="button"
                          title={meta.descriptionVi}
                          onClick={() => onSelectPreferredAura(auraId)}
                          className={`px-2 py-0.5 text-[10px] font-bold border cursor-pointer ${
                            selected
                              ? 'bg-[#262e47] text-white'
                              : 'bg-[#121624] text-slate-300 hover:text-white'
                          }`}
                          style={{
                            borderColor: selected ? meta.accentColor : '#343e5c',
                            color: selected ? meta.accentColor : undefined,
                          }}
                        >
                          {meta.icon} {meta.shortLabelVi}
                        </button>
                      );
                    })}
                    <button
                      type="button"
                      onClick={() => onSelectPreferredAura('off')}
                      className={`px-2 py-0.5 text-[10px] font-bold border cursor-pointer ${
                        auraPreference === 'off'
                          ? 'bg-rose-950/70 border-rose-400 text-rose-200'
                          : 'bg-[#121624] border-[#343e5c] text-slate-400 hover:text-white'
                      }`}
                    >
                      Tắt
                    </button>
                  </>
                ) : (
                  <span className="text-[11px] text-slate-400">
                    Mặc đủ Set 4/4 hoặc 1 món Huyền Thoại để mở khóa Hào Quang ngoại trang
                  </span>
                )}
              </div>
            )}
          </div>
        </div>

        <button
          type="button"
          onClick={guardAction('classes', () => setClassTempleOpen(true))}
          className={`pixel-btn px-4 py-2.5 text-xs sm:text-sm font-bold whitespace-nowrap shrink-0 cursor-pointer inline-flex items-center justify-center gap-2 ${
            classesLocked
              ? 'bg-[#181e30] border-[#43507a] text-slate-300 hover:border-amber-400/60'
              : 'bg-sky-500 hover:bg-sky-400 text-[#121624]'
          }`}
        >
          {classesLocked ? (
            <>
              <Lock className="w-4 h-4 text-amber-300" aria-hidden="true" />
              <span>{classesLocked.shortConditionVi}</span>
            </>
          ) : (
            <>
              <Shield className="w-4 h-4" aria-hidden="true" />
              <span>{t('town.openClassTemple')}</span>
            </>
          )}
        </button>
      </section>

      {/* Mốc 2 EdTech Chuyên Sâu: Phòng Luyện Shadowing AI & Thợ Săn Lỗi Ngữ Pháp */}
      <div id="town-group-skills" className="scroll-mt-20 flex flex-wrap items-center justify-between gap-2 border-b-2 border-cyan-400/40 pb-1.5">
        <span className="font-pixel text-xs sm:text-sm text-cyan-300">{t('town.group.skills')}</span>
        <span className="text-[11px] text-slate-400">{t('town.group.skillsDesc')}</span>
      </div>
      {(onOpenClozeDeduction || onOpenLanguageWeaponLab) && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {onOpenClozeDeduction && (
            <button
              type="button"
              data-testid="town-open-cloze-deduction"
              onClick={onOpenClozeDeduction}
              className="pixel-panel p-5 text-left flex flex-col justify-between gap-3 border-2 border-amber-400/80 bg-gradient-to-r from-[#221c14] via-[#2b2218] to-[#161a2b] hover:border-amber-300 cursor-pointer"
            >
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="font-pixel text-sm sm:text-base text-amber-300">
                    🔍 {t('town.clozeDeduction.title')}
                  </h2>
                  <span className="px-2 py-0.5 text-[10px] font-mono-num font-bold bg-[#121624] border border-amber-400/60 text-amber-200">
                    {clozeClearedCount}/12
                  </span>
                </div>
                <p className="text-xs text-slate-300 leading-relaxed">
                  {t('town.clozeDeduction.desc')}
                </p>
              </div>
              <div className="text-xs font-mono-num font-bold text-amber-300 border-t border-[#3b3324] pt-2.5">
                {t('town.clozeDeduction.cta')}
              </div>
            </button>
          )}
          {onOpenLanguageWeaponLab && (
            <button
              type="button"
              data-testid="town-open-language-weapon-lab"
              onClick={onOpenLanguageWeaponLab}
              className="pixel-panel p-5 text-left flex flex-col justify-between gap-3 border-2 border-emerald-400/80 bg-gradient-to-r from-[#132422] via-[#172830] to-[#161a2b] hover:border-emerald-300 cursor-pointer"
            >
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="font-pixel text-sm sm:text-base text-emerald-300">
                    ⚗️ {t('town.weaponLab.title')}
                  </h2>
                  <span className="px-2 py-0.5 text-[10px] font-mono-num font-bold bg-[#121624] border border-emerald-400/60 text-emerald-200">
                    24 EN · 12 🔗 · 24 🀄
                  </span>
                </div>
                <p className="text-xs text-slate-300 leading-relaxed">
                  {t('town.weaponLab.desc')}
                </p>
              </div>
              <div className="text-xs font-mono-num font-bold text-emerald-300 border-t border-[#26423d] pt-2.5">
                {t('town.weaponLab.cta')}
              </div>
            </button>
          )}
        </div>
      )}
      {(onOpenToneBlade || onOpenCelestialBrush) && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {onOpenToneBlade && (
            <button
              type="button"
              data-testid="town-open-tone-blade"
              onClick={onOpenToneBlade}
              className="pixel-panel p-5 text-left flex flex-col justify-between gap-3 border-2 border-teal-400/80 bg-gradient-to-r from-[#102226] via-[#132933] to-[#121a2b] hover:border-teal-300 cursor-pointer"
            >
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="font-pixel text-sm sm:text-base text-teal-300">
                    🎵 {t('town.toneBlade.title')}
                  </h2>
                  <span className="px-2 py-0.5 text-[10px] font-mono-num font-bold bg-[#121624] border border-teal-400/60 text-teal-200">
                    pitchy · 25 Pairs
                  </span>
                </div>
                <p className="text-xs text-slate-300 leading-relaxed">
                  {t('town.toneBlade.desc')}
                </p>
              </div>
              <div className="text-xs font-mono-num font-bold text-teal-300 border-t border-[#224148] pt-2.5">
                {t('town.toneBlade.cta')}
              </div>
            </button>
          )}
          {onOpenCelestialBrush && (
            <button
              type="button"
              data-testid="town-open-celestial-brush"
              onClick={onOpenCelestialBrush}
              className="pixel-panel p-5 text-left flex flex-col justify-between gap-3 border-2 border-amber-400/80 bg-gradient-to-r from-[#1d1917] via-[#261f19] to-[#15151f] hover:border-amber-300 cursor-pointer"
            >
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="font-pixel text-sm sm:text-base text-amber-300">
                    🖌️ {t('town.celestialBrush.title')}
                  </h2>
                  <span className="px-2 py-0.5 text-[10px] font-mono-num font-bold bg-[#121624] border border-amber-400/60 text-amber-200">
                    20 Offline · $Q
                  </span>
                </div>
                <p className="text-xs text-slate-300 leading-relaxed">
                  {t('town.celestialBrush.desc')}
                </p>
              </div>
              <div className="text-xs font-mono-num font-bold text-amber-300 border-t border-[#3b3022] pt-2.5">
                {t('town.celestialBrush.cta')}
              </div>
            </button>
          )}
        </div>
      )}
      {(onOpenShadowingCoach || onOpenScrollDebugger) && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {onOpenShadowingCoach && (
            <button
              type="button"
              onClick={guardAction('shadowing_coach', onOpenShadowingCoach)}
              className={`pixel-panel p-5 text-left flex flex-col justify-between gap-4 transition-colors cursor-pointer group ${
                shadowingLocked
                  ? 'border-[#343e5c] bg-[#151a2b] opacity-80 hover:border-amber-400/50'
                  : 'border-sky-400/80 bg-gradient-to-r from-[#141c2f] via-[#17243a] to-[#141c2f] hover:border-sky-300 shadow-[0_0_20px_rgba(56,189,248,0.14)]'
              }`}
            >
              <div className="flex items-start gap-4">
                <div className="w-12 h-12 bg-sky-950/80 border-2 border-sky-400 flex items-center justify-center text-sky-300 shrink-0">
                  {shadowingLocked ? (
                    <Lock className="w-5 h-5 text-slate-300" aria-hidden="true" />
                  ) : (
                    <Mic className="w-6 h-6" aria-hidden="true" />
                  )}
                </div>
                <div className="space-y-1.5 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="font-pixel text-sm sm:text-base text-sky-300 group-hover:text-sky-200 transition-colors">
                      Phòng Shadowing &amp; Soi Phát Âm AI
                    </h2>
                    {renderLockBadge(shadowingLocked)}
                    <span className="px-2 py-0.5 text-[11px] font-mono-num font-bold bg-[#121624] border border-sky-400/60 text-sky-200">
                      18 câu · 0.8x / 1.0x
                    </span>
                  </div>
                  <p className="text-xs text-slate-300 leading-relaxed">
                    Nghe giọng mẫu, thu âm và gửi Gemini AI chấm điểm Chính xác · Trôi chảy · Ngữ điệu, bắt lỗi từng âm cuối &amp; trọng âm! Đạt ≥75đ thưởng +40V &amp; +2 Mảnh.
                  </p>
                </div>
              </div>
              <div className="flex items-center justify-between gap-2 text-xs font-mono-num border-t border-[#2c3654] pt-3">
                <span className="text-slate-300">
                  {pronSessions > 0
                    ? `Đã luyện ${pronSessions} lượt · Cao nhất ${pronBest}/100`
                    : 'Chưa có lượt soi phát âm nào'}
                </span>
                <span className={shadowingLocked ? 'text-amber-300 font-bold' : 'text-sky-300 font-bold'}>
                  {shadowingLocked ? `🔒 ${shadowingLocked.shortConditionVi}` : 'Vào Phòng Thu AI →'}
                </span>
              </div>
            </button>
          )}

          {onOpenScrollDebugger && (
            <button
              type="button"
              onClick={guardAction('scroll_debugger', onOpenScrollDebugger)}
              className={`pixel-panel p-5 text-left flex flex-col justify-between gap-4 transition-colors cursor-pointer group ${
                scrollDebuggerLocked
                  ? 'border-[#343e5c] bg-[#151a2b] opacity-80 hover:border-amber-400/50'
                  : 'border-emerald-400/80 bg-gradient-to-r from-[#142029] via-[#18292f] to-[#142029] hover:border-emerald-300 shadow-[0_0_20px_rgba(16,185,129,0.14)]'
              }`}
            >
              <div className="flex items-start gap-4">
                <div className="w-12 h-12 bg-emerald-950/80 border-2 border-emerald-400 flex items-center justify-center text-emerald-300 shrink-0">
                  {scrollDebuggerLocked ? (
                    <Lock className="w-5 h-5 text-slate-300" aria-hidden="true" />
                  ) : (
                    <Bug className="w-6 h-6" aria-hidden="true" />
                  )}
                </div>
                <div className="space-y-1.5 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="font-pixel text-sm sm:text-base text-emerald-300 group-hover:text-emerald-200 transition-colors">
                      Thợ Săn Lỗi Ngữ Pháp (Scroll Debugger)
                    </h2>
                    {renderLockBadge(scrollDebuggerLocked)}
                    <span className="px-2 py-0.5 text-[11px] font-mono-num font-bold bg-[#121624] border border-emerald-400/60 text-emerald-200">
                      {clearedGrammarScrollsCount}/{GRAMMAR_SCROLLS.length} Cuộn Sớ
                    </span>
                  </div>
                  <p className="text-xs text-slate-300 leading-relaxed">
                    Bấm thẳng vào đoạn văn bị nguyền để săn lỗi thì, hòa hợp, giới từ, từ loại (Giao tiếp, TOEIC &amp; Học thuật IT). Thanh tẩy thưởng +65V, +2 Mảnh (+30V lần đầu)!
                  </p>
                </div>
              </div>
              <div className="flex items-center justify-between gap-2 text-xs font-mono-num border-t border-[#2c3654] pt-3">
                <span className="text-slate-300">
                  Đã sửa {hero.grammarDebugStats?.totalFixedBugs ?? 0} lỗi ngữ pháp
                </span>
                <span className={scrollDebuggerLocked ? 'text-amber-300 font-bold' : 'text-emerald-300 font-bold'}>
                  {scrollDebuggerLocked ? `🔒 ${scrollDebuggerLocked.shortConditionVi}` : 'Săn Lỗi Ngữ Pháp →'}
                </span>
              </div>
            </button>
          )}
        </div>
      )}

      {/* Mốc 2: Mùa Giải Học Tập — Seasonal LexiPass 30 Bậc */}
      {onOpenLexiPass && (
        <button
          type="button"
          onClick={guardAction('lexi_pass', onOpenLexiPass)}
          className={`pixel-panel relative w-full p-5 text-left flex flex-col sm:flex-row sm:items-center justify-between gap-4 transition-colors cursor-pointer group ${
            lexiPassLocked
              ? 'border-[#343e5c] bg-[#151a2b] opacity-80 hover:border-amber-400/50'
              : `border-amber-400/85 bg-gradient-to-r ${lexiPassTheme.bannerGradientClass} hover:border-amber-300 shadow-[0_0_24px_rgba(251,191,36,0.16)]`
          }`}
        >
          {!lexiPassLocked && lexiPassAlerts > 0 && (
            <span className="absolute -top-2.5 -right-2.5 px-2.5 py-0.5 rounded-full bg-rose-500 text-white text-xs font-bold shadow-lg animate-bounce">
              +{lexiPassAlerts} thưởng!
            </span>
          )}
          <div className="flex items-start sm:items-center gap-4">
            <div
              className="w-12 h-12 bg-[#121624] border-2 flex items-center justify-center text-2xl shrink-0"
              style={{ borderColor: lexiPassLocked ? '#43507a' : lexiPassTheme.accentColor }}
            >
              {lexiPassLocked ? (
                <Lock className="w-5 h-5 text-slate-300" aria-hidden="true" />
              ) : (
                <span aria-hidden="true">{lexiPassTheme.icon}</span>
              )}
            </div>
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="font-pixel text-sm sm:text-base text-amber-300 group-hover:text-yellow-200 transition-colors">
                  Mùa Giải LexiPass · {lexiPassTheme.nameVi}
                </h2>
                {renderLockBadge(lexiPassLocked)}
                <span className="px-2 py-0.5 text-[11px] font-mono-num font-bold bg-[#121624] border border-amber-400/60 text-amber-200">
                  Bậc {lexiPassTier}/{LEXI_PASS_MAX_TIER} · {syncedLexiPass.xp} XP
                </span>
                <span className="px-2 py-0.5 text-[10px] font-bold bg-emerald-950/70 border border-emerald-400/60 text-emerald-300">
                  30 Bậc Miễn Phí
                </span>
              </div>
              <p className="text-xs sm:text-sm text-slate-300">
                Hoàn thành nhiệm vụ Ngày &amp; Tuần để mở 30 bậc thưởng Vàng, Mảnh, Sương Cổ Ngữ, Cuộn Triệu Hồi, 3 Khung Avatar Mùa &amp; 2 Danh Hiệu Mùa!
              </p>
            </div>
          </div>
          <span
            className={`pixel-btn px-4 py-2.5 text-xs sm:text-sm font-bold whitespace-nowrap shrink-0 text-center ${
              lexiPassLocked
                ? 'bg-[#1c2236] border-[#43507a] text-amber-300'
                : 'bg-amber-500 group-hover:bg-amber-400 text-[#121624]'
            }`}
          >
            {lexiPassLocked
              ? `🔒 ${lexiPassLocked.shortConditionVi}`
              : lexiPassAlerts > 0
                ? 'Nhận Thưởng Mùa Giải →'
                : 'Mở Mùa Giải LexiPass →'}
          </span>
        </button>
      )}

      {/* Mốc 2: Cốt Truyện Cộng Đồng (Community Story Builder) */}
      {onOpenCommunityStories && (
        <button
          type="button"
          onClick={guardAction('community_stories', onOpenCommunityStories)}
          className={`pixel-panel w-full p-5 text-left flex flex-col sm:flex-row sm:items-center justify-between gap-4 transition-colors cursor-pointer group ${
            communityStoriesLocked
              ? 'border-[#343e5c] bg-[#151a2b] opacity-80 hover:border-amber-400/50'
              : 'border-violet-400/85 bg-gradient-to-r from-[#181930] via-[#241c3c] to-[#181930] hover:border-violet-300 shadow-[0_0_22px_rgba(167,139,250,0.16)]'
          }`}
        >
          <div className="flex items-start sm:items-center gap-4">
            <div className="w-12 h-12 bg-violet-950/80 border-2 border-violet-400 flex items-center justify-center text-violet-300 shrink-0">
              {communityStoriesLocked ? (
                <Lock className="w-5 h-5 text-slate-300" aria-hidden="true" />
              ) : (
                <Film className="w-6 h-6" aria-hidden="true" />
              )}
            </div>
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="font-pixel text-sm sm:text-base text-violet-300 group-hover:text-violet-200 transition-colors">
                  Cốt Truyện Cộng Đồng (Story Builder)
                </h2>
                {renderLockBadge(communityStoriesLocked)}
                <span className="px-2 py-0.5 text-[11px] font-mono-num font-bold bg-[#121624] border border-violet-400/60 text-violet-200">
                  Đã vượt: {clearedCommunityStoriesCount} truyện
                </span>
                <span className="px-2 py-0.5 text-[10px] font-bold bg-amber-500/20 border border-amber-400/60 text-amber-200">
                  +80V &amp; +3 Mảnh lần đầu
                </span>
              </div>
              <p className="text-xs sm:text-sm text-slate-300">
                Thưởng thức Cutscene song ngữ Anh/Việt + đánh Boss do cộng đồng sáng tác, hoặc tự biên tập 2–5 khung thoại &amp; 5–8 câu hỏi từ Sổ Từ Vựng để xuất bản!
              </p>
            </div>
          </div>
          <span
            className={`pixel-btn px-4 py-2.5 text-xs sm:text-sm font-bold whitespace-nowrap shrink-0 text-center ${
              communityStoriesLocked
                ? 'bg-[#1c2236] border-[#43507a] text-amber-300'
                : 'bg-violet-500 group-hover:bg-violet-400 text-white'
            }`}
          >
            {communityStoriesLocked
              ? `🔒 ${communityStoriesLocked.shortConditionVi}`
              : 'Mở Cốt Truyện Cộng Đồng →'}
          </span>
        </button>
      )}

      {/* Mốc 3: Thành Quách Viễn Chinh — NPC Thủ Hộ Tổng Chỉ Huy Valerius */}
      {renderDistrictGuardianStrip(3)}
      <div id="town-group-combat" className="scroll-mt-20 flex flex-wrap items-center justify-between gap-2 border-b-2 border-rose-400/40 pb-1.5">
        <span className="font-pixel text-xs sm:text-sm text-rose-300">{t('town.group.combat')}</span>
        <span className="text-[11px] text-slate-400">{t('town.group.combatDesc')}</span>
      </div>

      {/* Featured Banner: Sát Hạch Thăng Hạng CEFR & Chứng Chỉ PNG */}
      {onOpenCefrExam && (
        <button
          type="button"
          onClick={guardAction('cefr_exam', onOpenCefrExam)}
          className={`pixel-panel w-full p-5 text-left flex flex-col sm:flex-row sm:items-center justify-between gap-4 transition-colors cursor-pointer group ${
            cefrLocked
              ? 'border-[#343e5c] bg-[#151a2b] opacity-80 hover:border-amber-400/50'
              : 'border-amber-400/85 bg-gradient-to-r from-[#141a2e] via-[#251f33] to-[#1a2236] hover:border-amber-300 shadow-[0_0_22px_rgba(251,191,36,0.16)]'
          }`}
        >
          <div className="flex items-start sm:items-center gap-4">
            <div className="w-12 h-12 bg-amber-950/80 border-2 border-amber-400 flex items-center justify-center text-amber-300 shrink-0">
              {cefrLocked ? (
                <Lock className="w-5 h-5 text-slate-300" aria-hidden="true" />
              ) : (
                <GraduationCap className="w-6 h-6" aria-hidden="true" />
              )}
            </div>
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="font-pixel text-sm sm:text-base text-amber-300 group-hover:text-yellow-200 transition-colors">
                  Sát Hạch Thăng Hạng CEFR &amp; Chứng Chỉ PNG
                </h2>
                {renderLockBadge(cefrLocked)}
                {latestCefr ? (
                  <span className="px-2.5 py-0.5 text-[11px] font-pixel font-bold bg-amber-500 text-[#121624] border border-yellow-200">
                    HẠNG {latestCefr.cefrLevel} · {latestCefr.overallScore}/100
                  </span>
                ) : (
                  <span className="px-2 py-0.5 text-[11px] font-mono-num font-bold bg-[#121624] border border-amber-400/60 text-amber-200">
                    15 câu · 10 phút · 5 kỹ năng
                  </span>
                )}
              </div>
              <p className="text-xs sm:text-sm text-slate-300">
                Kiểm tra chuẩn hóa Đọc, Ngữ pháp, Nghe (TTS), Nói (Mic/Gõ) và Viết (AI) không dùng vật phẩm. Xuất ngay Thẻ Chứng Chỉ Pixel RPG (1200×675 PNG)!
              </p>
            </div>
          </div>
          <span className={`pixel-btn px-4 py-2.5 text-xs sm:text-sm font-bold whitespace-nowrap shrink-0 text-center ${
            cefrLocked
              ? 'bg-[#1c2236] border-[#43507a] text-amber-300'
              : 'bg-amber-500 group-hover:bg-amber-400 text-[#121624]'
          }`}>
            {cefrLocked
              ? `🔒 ${cefrLocked.shortConditionVi}`
              : latestCefr
                ? 'Xem Chứng Chỉ / Thi Lại →'
                : 'Vào Phòng Sát Hạch →'}
          </span>
        </button>
      )}

      {/* Đấu Trường Học Thuật Toàn Cầu (Global Academic Arena: SAT/GRE, IELTS, Tech/CS) */}
      {onStartAcademicArena && (
        <section className="pixel-panel p-5 border-2 border-cyan-400/80 bg-gradient-to-r from-[#111b2e] via-[#17243d] to-[#12192c] shadow-[0_0_24px_rgba(34,211,238,0.16)] space-y-4">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="flex items-start gap-4">
              <div className="w-12 h-12 bg-cyan-950/80 border-2 border-cyan-400 flex items-center justify-center text-cyan-300 shrink-0">
                <GraduationCap className="w-6 h-6" aria-hidden="true" />
              </div>
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="font-pixel text-sm sm:text-base text-cyan-300">
                    {t('academic.title')}
                  </h2>
                  <span className="px-2 py-0.5 text-[10px] font-mono-num font-bold bg-[#121624] border border-cyan-400/60 text-cyan-200">
                    {t('academic.badge')}
                  </span>
                  <span className="px-2 py-0.5 text-[10px] font-mono-num font-bold bg-[#121624] border border-emerald-400/60 text-emerald-300">
                    {t('academic.bossRewardBadge')}
                  </span>
                </div>
                <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                  {t('academic.subtitle')}
                </p>
              </div>
            </div>

            {onChangeStudyMode && (
              <div className="flex flex-wrap items-center gap-2 shrink-0 bg-[#121624] border border-[#343e5c] px-3 py-2">
                <span className="text-[11px] font-semibold text-slate-300">
                  {t('academic.modeLabel')}
                </span>
                <button
                  type="button"
                  onClick={() => onChangeStudyMode('bilingual_vi')}
                  className={`px-2.5 py-1 text-[11px] font-bold border cursor-pointer transition-colors ${
                    activeStudyMode === 'bilingual_vi'
                      ? 'bg-amber-500/25 border-amber-400 text-amber-200'
                      : 'bg-[#1c2236] border-[#343e5c] text-slate-400 hover:text-white'
                  }`}
                >
                  {t('academic.modeBilingual')}
                </button>
                <button
                  type="button"
                  onClick={() => onChangeStudyMode('academic_en')}
                  className={`px-2.5 py-1 text-[11px] font-bold border cursor-pointer transition-colors ${
                    activeStudyMode === 'academic_en'
                      ? 'bg-cyan-500/25 border-cyan-400 text-cyan-200'
                      : 'bg-[#1c2236] border-[#343e5c] text-slate-400 hover:text-white'
                  }`}
                >
                  {t('academic.modeAcademicEn')}
                </button>
              </div>
            )}
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2 border-t border-[#2c3654]">
            <div className="flex flex-wrap gap-2">
              {(
                [
                  { id: 'all', labelKey: 'academic.catAll' },
                  { id: 'sat_gre', labelKey: 'academic.catSatGre' },
                  { id: 'ielts_academic', labelKey: 'academic.catIelts' },
                  { id: 'tech_cs', labelKey: 'academic.catTech' },
                ] as const
              ).map((cat) => {
                const active = selectedAcademicCat === cat.id;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setSelectedAcademicCat(cat.id)}
                    className={`pixel-btn px-3 py-1.5 text-xs font-bold cursor-pointer transition-colors ${
                      active
                        ? 'bg-cyan-500/25 border-cyan-400 text-cyan-200'
                        : 'bg-[#121624] border-[#343e5c] text-slate-300 hover:border-cyan-400/60'
                    }`}
                  >
                    {t(cat.labelKey)}
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={() => onStartAcademicArena(selectedAcademicCat)}
              className="pixel-btn px-4 py-2.5 bg-cyan-500 hover:bg-cyan-400 text-[#121624] text-xs sm:text-sm font-bold whitespace-nowrap shrink-0 cursor-pointer"
            >
              {t('academic.startCta')}
            </button>
          </div>
        </section>
      )}

      {/* Đợt 26: Biên Niên Sử Visual Novel (Story Chronicles) */}
      {onOpenStoryChronicles && (
        <button
          type="button"
          data-testid="town-open-story-chronicles"
          onClick={onOpenStoryChronicles}
          className="pixel-panel w-full p-5 text-left flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-2 border-purple-400/85 bg-gradient-to-r from-[#1a152e] via-[#221a3b] to-[#172133] hover:border-purple-300 shadow-[0_0_24px_rgba(168,85,247,0.16)] transition-colors cursor-pointer group"
        >
          <div className="flex items-start sm:items-center gap-4">
            <div className="relative w-12 h-12 bg-purple-950/80 border-2 border-purple-400 flex items-center justify-center text-purple-300 shrink-0">
              <ScrollText className="w-6 h-6" aria-hidden="true" />
              {hasNewStoryChapter && (
                <span
                  aria-label="Chương mới"
                  className="absolute -top-1.5 -right-1.5 w-3.5 h-3.5 rounded-full bg-amber-400 border-2 border-[#121624] animate-pulse"
                />
              )}
            </div>
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="font-pixel text-sm sm:text-base text-purple-200 group-hover:text-amber-200 transition-colors">
                  {t('town.storyChroniclesTitle')}
                </h2>
                <span className="px-2 py-0.5 text-[10px] font-mono-num font-bold bg-[#121624] border border-purple-400/60 text-purple-200">
                  {t('town.storyChroniclesProgress', {
                    chapters: storyProgress.completedChapters.length,
                    endings: storyProgress.unlockedEndings.length,
                  })}
                </span>
                {hasNewStoryChapter && (
                  <span className="px-2 py-0.5 text-[10px] font-bold bg-amber-500 text-[#121624]">
                    {t('town.storyChroniclesNew')}
                  </span>
                )}
              </div>
              <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                {t('town.storyChroniclesDesc')}
              </p>
            </div>
          </div>
          <span className="pixel-btn px-4 py-2.5 bg-purple-500 group-hover:bg-purple-400 text-[#121624] text-xs sm:text-sm font-bold whitespace-nowrap shrink-0 text-center">
            {t('town.storyChroniclesCta')}
          </span>
        </button>
      )}

      {/* Đợt 25: Đấu Khẩu Nhập Vai AI 3–4 Lượt (Voice Roleplay Duel) */}
      {onOpenRoleplayDuel && (
        <button
          type="button"
          data-testid="town-open-roleplay-duel"
          onClick={onOpenRoleplayDuel}
          className="pixel-panel w-full p-5 text-left flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-2 border-amber-400/85 bg-gradient-to-r from-[#1d182b] via-[#261e34] to-[#172130] hover:border-amber-300 shadow-[0_0_24px_rgba(251,191,36,0.16)] transition-colors cursor-pointer group"
        >
          <div className="flex items-start sm:items-center gap-4">
            <div className="w-12 h-12 bg-amber-950/80 border-2 border-amber-400 flex items-center justify-center text-amber-300 shrink-0">
              <Mic className="w-6 h-6" aria-hidden="true" />
            </div>
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="font-pixel text-sm sm:text-base text-amber-300 group-hover:text-yellow-200 transition-colors">
                  {t('town.roleplayDuelTitle')}
                </h2>
                <span className="px-2 py-0.5 text-[10px] font-mono-num font-bold bg-[#121624] border border-amber-400/60 text-amber-200">
                  {t('town.roleplayDuelBadge')}
                </span>
              </div>
              <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                {t('town.roleplayDuelDesc')}
              </p>
            </div>
          </div>
          <span className="pixel-btn px-4 py-2.5 bg-amber-500 group-hover:bg-amber-400 text-[#121624] text-xs sm:text-sm font-bold whitespace-nowrap shrink-0 text-center">
            {t('town.roleplayDuelCta')}
          </span>
        </button>
      )}

      {/* Mốc 1: Khu Công Xưởng & Đài Cổ Ngữ — NPC Thủ Hộ Huyền Sư Lyra */}
      {renderDistrictGuardianStrip(1)}

      {/* Đợt 30: Kho Từ Bắt Trên Web (Chrome Extension Companion — Web Loot) */}
      {onOpenCapturedWords && (
        <button
          type="button"
          data-testid="town-open-captured-words"
          onClick={onOpenCapturedWords}
          className="pixel-panel relative w-full p-5 text-left flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-2 border-amber-400/85 bg-gradient-to-r from-[#0f172a] via-[#1b243b] to-[#172033] hover:border-amber-300 shadow-[0_0_24px_rgba(245,158,11,0.16)] transition-colors cursor-pointer group"
        >
          {capturedWordsCount > 0 && (
            <span
              data-testid="town-captured-words-badge"
              className="absolute -top-2.5 -right-2.5 px-2.5 py-0.5 rounded-full bg-rose-500 text-white text-xs font-mono-num font-bold shadow-lg animate-bounce"
            >
              {capturedWordsCount}
            </span>
          )}
          <div className="flex items-start sm:items-center gap-4">
            <div className="relative w-12 h-12 bg-amber-950/80 border-2 border-amber-400 flex items-center justify-center text-amber-300 shrink-0">
              <Globe className="w-6 h-6" aria-hidden="true" />
              {capturedWordsCount > 0 && (
                <span
                  aria-hidden="true"
                  className="absolute -top-1.5 -right-1.5 w-3.5 h-3.5 rounded-full bg-rose-500 border-2 border-[#121624] animate-pulse"
                />
              )}
            </div>
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="font-pixel text-sm sm:text-base text-amber-300 group-hover:text-yellow-200 transition-colors">
                  {t('town.webLootTitle')}
                </h2>
                <span className="px-2 py-0.5 text-[10px] font-mono-num font-bold bg-[#121624] border border-amber-400/60 text-amber-200">
                  {t('town.webLootBadge')}
                </span>
                {capturedWordsCount > 0 && (
                  <span className="px-2 py-0.5 text-[11px] font-mono-num font-bold bg-rose-500/20 border border-rose-400/70 text-rose-200">
                    {t('town.webLootPendingBadge', { count: capturedWordsCount })}
                  </span>
                )}
                {capturedWordsMasteredCount > 0 && (
                  <span className="px-2 py-0.5 text-[11px] font-mono-num font-bold bg-[#121624] border border-emerald-400/60 text-emerald-300">
                    {t('town.webLootMasteredBadge', {
                      count: capturedWordsMasteredCount,
                    })}
                  </span>
                )}
              </div>
              <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                {t('town.webLootDesc')}
              </p>
            </div>
          </div>
          <span className="pixel-btn px-4 py-2.5 bg-amber-500 group-hover:bg-amber-400 text-[#121624] text-xs sm:text-sm font-bold whitespace-nowrap shrink-0 text-center">
            {t('town.webLootCta')}
          </span>
        </button>
      )}

      {/* Featured Banner (Mốc 1): Hầm Ngục Tài Liệu Thật — Real-Document Dungeon */}
      {onOpenDocDungeon && (
        <button
          type="button"
          aria-disabled={!isOnline}
          title={!isOnline ? t('offline.requiresInternetShort') : undefined}
          onClick={guardOnlineAction(guardAction('doc_dungeon', onOpenDocDungeon))}
          className={`pixel-panel w-full p-5 text-left flex flex-col sm:flex-row sm:items-center justify-between gap-4 transition-colors group ${
            !isOnline
              ? 'border-amber-500/40 bg-[#151a2b] opacity-70 cursor-not-allowed'
              : docDungeonLocked
                ? 'border-[#343e5c] bg-[#151a2b] opacity-80 hover:border-amber-400/50 cursor-pointer'
                : 'border-amber-400/85 bg-gradient-to-r from-[#1d192e] via-[#262038] to-[#172133] hover:border-amber-300 shadow-[0_0_24px_rgba(251,191,36,0.16)] cursor-pointer'
          }`}
        >
          <div className="flex items-start sm:items-center gap-4">
            <div className="w-12 h-12 bg-amber-950/80 border-2 border-amber-400 flex items-center justify-center text-amber-300 shrink-0">
              {docDungeonLocked ? (
                <Lock className="w-5 h-5 text-slate-300" aria-hidden="true" />
              ) : (
                <FileText className="w-6 h-6" aria-hidden="true" />
              )}
            </div>
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="font-pixel text-sm sm:text-base text-amber-300 group-hover:text-yellow-200 transition-colors">
                  {t('town.docDungeonTitle')}
                </h2>
                {renderOfflineBadge()}
                {renderLockBadge(docDungeonLocked)}
                <span className="px-2 py-0.5 text-[11px] font-mono-num font-bold bg-[#121624] border border-emerald-400/60 text-emerald-300">
                  +85V · +3 Mảnh · +35 Pass XP
                </span>
              </div>
              <p className="text-xs sm:text-sm text-slate-300">
                {!isOnline ? t('offline.requiresInternetShort') : t('town.docDungeonDesc')}
              </p>
            </div>
          </div>
          <span
            className={`pixel-btn px-4 py-2.5 text-xs sm:text-sm font-bold whitespace-nowrap shrink-0 text-center ${
              docDungeonLocked
                ? 'bg-[#1c2236] border-[#43507a] text-amber-300'
                : 'bg-amber-500 group-hover:bg-amber-400 text-[#121624]'
            }`}
          >
            {docDungeonLocked
              ? `🔒 ${docDungeonLocked.shortConditionVi}`
              : t('town.docDungeonCta')}
          </span>
        </button>
      )}

      {/* Featured Banner (Mốc 1): Bản Đồ Tinh Tú Tri Thức — Mastery Constellation */}
      {onOpenMasteryConstellation && (
        <button
          type="button"
          onClick={guardAction('mastery_constellation', onOpenMasteryConstellation)}
          className={`pixel-panel w-full p-5 text-left flex flex-col sm:flex-row sm:items-center justify-between gap-4 transition-colors cursor-pointer group ${
            masteryConstellationLocked
              ? 'border-[#343e5c] bg-[#151a2b] opacity-80 hover:border-amber-400/50'
              : 'border-indigo-400/85 bg-gradient-to-r from-[#13182e] via-[#1d1c3c] to-[#121a30] hover:border-indigo-300 shadow-[0_0_24px_rgba(129,140,248,0.18)]'
          }`}
        >
          <div className="flex items-start sm:items-center gap-4">
            <div className="w-12 h-12 bg-indigo-950/80 border-2 border-indigo-400 flex items-center justify-center text-indigo-300 shrink-0">
              {masteryConstellationLocked ? (
                <Lock className="w-5 h-5 text-slate-300" aria-hidden="true" />
              ) : (
                <Star className="w-6 h-6" aria-hidden="true" />
              )}
            </div>
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="font-pixel text-sm sm:text-base text-indigo-300 group-hover:text-indigo-200 transition-colors">
                  Bản Đồ Tinh Tú Tri Thức (Mastery Constellation)
                </h2>
                {renderLockBadge(masteryConstellationLocked)}
                <span className="px-2 py-0.5 text-[11px] font-mono-num font-bold bg-[#121624] border border-indigo-400/60 text-indigo-200">
                  Tinh Thông: {masterySummary.overallMastery}/100
                </span>
                <span className="px-2 py-0.5 text-[11px] font-bold bg-rose-950/70 border border-rose-400/60 text-rose-200">
                  Cần bù: {masterySummary.weakestCluster.shortLabelVi} ({masterySummary.weakestCluster.score}đ)
                </span>
              </div>
              <p className="text-xs sm:text-sm text-slate-300">
                Quan sát 6 Chòm Sao Tri Thức (Từ vựng, Nghe, Phát âm, Viết, Ngữ pháp, Thực chiến), phát hiện lỗ hổng yếu nhất và nhảy thẳng vào bài luyện tương ứng!
              </p>
            </div>
          </div>
          <span
            className={`pixel-btn px-4 py-2.5 text-xs sm:text-sm font-bold whitespace-nowrap shrink-0 text-center ${
              masteryConstellationLocked
                ? 'bg-[#1c2236] border-[#43507a] text-amber-300'
                : 'bg-indigo-500 group-hover:bg-indigo-400 text-white'
            }`}
          >
            {masteryConstellationLocked
              ? `🔒 ${masteryConstellationLocked.shortConditionVi}`
              : 'Ngắm Bản Đồ Tinh Tú →'}
          </span>
        </button>
      )}

      {/* Featured Banner (Mốc 1): Dinh Thự Học Giả — Vườn SRS & Thám Hiểm Linh Thú */}
      {onOpenScholarEstate && (
        <button
          type="button"
          onClick={guardAction('scholar_estate', onOpenScholarEstate)}
          className={`pixel-panel relative w-full p-5 text-left flex flex-col sm:flex-row sm:items-center justify-between gap-4 transition-colors cursor-pointer group ${
            scholarEstateLocked
              ? 'border-[#343e5c] bg-[#151a2b] opacity-80 hover:border-amber-400/50'
              : 'border-emerald-400/85 bg-gradient-to-r from-[#122026] via-[#172b28] to-[#121b28] hover:border-emerald-300 shadow-[0_0_24px_rgba(16,185,129,0.18)]'
          }`}
        >
          {!scholarEstateLocked && scholarEstateAlerts > 0 && (
            <span className="absolute -top-2.5 -right-2.5 px-2.5 py-0.5 rounded-full bg-rose-500 text-white text-xs font-bold shadow-lg animate-bounce">
              {scholarEstateAlerts} sẵn sàng!
            </span>
          )}
          <div className="flex items-start sm:items-center gap-4">
            <div className="w-12 h-12 bg-emerald-950/80 border-2 border-emerald-400 flex items-center justify-center text-emerald-300 shrink-0">
              {scholarEstateLocked ? (
                <Lock className="w-5 h-5 text-slate-300" aria-hidden="true" />
              ) : (
                <Sprout className="w-6 h-6" aria-hidden="true" />
              )}
            </div>
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="font-pixel text-sm sm:text-base text-emerald-300 group-hover:text-emerald-200 transition-colors">
                  Dinh Thự Học Giả (Vườn SRS &amp; Thám Hiểm Linh Thú)
                </h2>
                {renderLockBadge(scholarEstateLocked)}
                <span className="px-2 py-0.5 text-[11px] font-mono-num font-bold bg-[#121624] border border-emerald-400/60 text-emerald-200">
                  {scholarEstate.unlockedPlots}/6 Ô Đất · {scholarEstate.arcaneDew} Sương
                </span>
                <span className="px-2 py-0.5 text-[10px] font-bold bg-rose-950/70 border border-rose-400/60 text-rose-200">
                  Từ Bị Nguyền x1.5
                </span>
              </div>
              <p className="text-xs sm:text-sm text-slate-300">
                Gieo hạt từ vựng SRS (15p/60p), tưới Sương Cổ Ngữ thu hoạch Vàng, Mảnh &amp; Pass XP; cử Linh Thú dự bị đi thám hiểm 3 tuyến nhận thưởng thụ động!
              </p>
            </div>
          </div>
          <span
            className={`pixel-btn px-4 py-2.5 text-xs sm:text-sm font-bold whitespace-nowrap shrink-0 text-center ${
              scholarEstateLocked
                ? 'bg-[#1c2236] border-[#43507a] text-amber-300'
                : 'bg-emerald-500 group-hover:bg-emerald-400 text-[#121624]'
            }`}
          >
            {scholarEstateLocked
              ? `🔒 ${scholarEstateLocked.shortConditionVi}`
              : scholarEstateAlerts > 0
                ? 'Thu Hoạch Ngay →'
                : 'Vào Dinh Thự →'}
          </span>
        </button>
      )}

      {/* Featured Banner: Đài Triệu Hồi (Gacha) & Linh Thú Cổ Ngữ */}
      <button
        type="button"
        onClick={guardAction('gacha', onOpenGachaAltar)}
        className={`pixel-panel relative w-full p-5 text-left flex flex-col sm:flex-row sm:items-center justify-between gap-4 transition-colors cursor-pointer group ${
          gachaLocked
            ? 'border-[#343e5c] bg-[#151a2b] opacity-80 hover:border-amber-400/50'
            : 'border-amber-400 bg-gradient-to-r from-[#1c2236] via-[#221c38] to-[#2a2018] hover:border-yellow-300 shadow-[0_0_24px_rgba(251,191,36,0.16)]'
        }`}
      >
        <div className="flex items-start sm:items-center gap-4">
          <div className="w-12 h-12 bg-amber-950/80 border-2 border-amber-400 flex items-center justify-center text-amber-300 shrink-0">
            {gachaLocked ? (
              <Lock className="w-5 h-5 text-slate-300" aria-hidden="true" />
            ) : (
              <Ticket className="w-6 h-6" aria-hidden="true" />
            )}
          </div>
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="font-pixel text-sm sm:text-base text-amber-300 group-hover:text-yellow-200 transition-colors">
                Đài Triệu Hồi (Gacha) &amp; Linh Thú Cổ Ngữ
              </h2>
              {renderLockBadge(gachaLocked)}
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 text-[11px] font-mono-num font-bold bg-amber-500 text-[#121624] border border-yellow-200">
                <Ticket className="w-3 h-3" />
                {summonTickets} Cuộn Triệu Hồi
              </span>
              <span className="px-2 py-0.5 text-[11px] font-mono-num font-bold bg-[#121624] border border-purple-400/60 text-purple-300">
                Pity {gachaPityCount}/50 · {ownedGachaCompanions}/4 Linh Thú
              </span>
            </div>
            <p className="text-xs sm:text-sm text-slate-300">
              Triệu hồi Bộ Trang Bị Huyền Thoại Khởi Nguyên &amp; 4 Linh Thú Cổ Ngữ mang nội tại chiến đấu mạnh mẽ. Chắc chắn nổ Huyền Thoại ở lượt 50!
            </p>
          </div>
        </div>
        <span className={`pixel-btn px-4 py-2.5 text-xs sm:text-sm font-bold whitespace-nowrap shrink-0 text-center ${
          gachaLocked
            ? 'bg-[#1c2236] border-[#43507a] text-amber-300'
            : 'bg-gradient-to-r from-amber-500 to-yellow-400 group-hover:from-amber-400 group-hover:to-yellow-300 text-[#121624]'
        }`}>
          {gachaLocked ? `🔒 ${gachaLocked.shortConditionVi}` : 'Mở Đài Triệu Hồi →'}
        </span>
      </button>

      {/* Featured Banner: Daily Dungeon & Leaderboard */}
      <button
        type="button"
        onClick={guardAction('daily_dungeon', onOpenDailyDungeon)}
        className={`pixel-panel w-full p-5 text-left flex flex-col sm:flex-row sm:items-center justify-between gap-4 transition-colors cursor-pointer group ${
          dailyDungeonLocked
            ? 'border-[#343e5c] bg-[#151a2b] opacity-80 hover:border-amber-400/50'
            : 'border-amber-400/70 hover:border-amber-300'
        }`}
      >
        <div className="flex items-start sm:items-center gap-4">
          <div className="w-12 h-12 bg-amber-950/70 border-2 border-amber-400/70 flex items-center justify-center text-amber-300 shrink-0">
            {dailyDungeonLocked ? (
              <Lock className="w-5 h-5 text-slate-300" aria-hidden="true" />
            ) : (
              <Calendar className="w-6 h-6" aria-hidden="true" />
            )}
          </div>
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="font-pixel text-sm sm:text-base text-amber-300 group-hover:text-amber-200 transition-colors">
                Hầm Ngục Ngày &amp; Bảng Xếp Hạng Top 20
              </h2>
              {renderLockBadge(dailyDungeonLocked)}
              <span className="px-2 py-0.5 text-[11px] font-mono-num font-bold bg-amber-500/20 border border-amber-400/60 text-amber-300">
                Reset 00:00 UTC+7
              </span>
            </div>
            <p className="text-xs sm:text-sm text-slate-300">
              Thử thách hạt giống chung toàn server với hiệu ứng môi trường mỗi ngày, nhận thưởng Vàng + Mảnh Cổ Ngữ và Soi đồ Top 20 Hầm Ngục &amp; Tháp Tuần.
            </p>
          </div>
        </div>
        <span className={`pixel-btn px-4 py-2.5 text-xs sm:text-sm font-bold whitespace-nowrap shrink-0 text-center ${
          dailyDungeonLocked
            ? 'bg-[#1c2236] border-[#43507a] text-amber-300'
            : 'bg-amber-500 group-hover:bg-amber-400 text-[#121624]'
        }`}>
          {dailyDungeonLocked
            ? `🔒 ${dailyDungeonLocked.shortConditionVi}`
            : 'Vào Hầm Ngục & BXH →'}
        </span>
      </button>

      {/* Endgame Spotlight Row: Boss Rush (Tử Chiến Thức Tỉnh) & Lộ Trình 30 Ngày */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Boss Rush (Tử Chiến Thức Tỉnh) */}
        <button
          type="button"
          onClick={guardAction('boss_rush', onOpenBossRush)}
          className={`pixel-panel p-5 text-left flex flex-col justify-between gap-4 transition-colors cursor-pointer group ${
            bossRushLocked
              ? 'border-[#343e5c] bg-[#151a2b] opacity-80 hover:border-amber-400/50'
              : 'border-rose-500/80 bg-gradient-to-r from-[#1c2236] via-[#261829] to-[#1c2236] hover:border-rose-400 shadow-[0_0_20px_rgba(244,63,94,0.16)]'
          }`}
        >
          <div className="flex items-start gap-4">
            <div className="w-12 h-12 bg-rose-950/80 border-2 border-rose-400 flex items-center justify-center text-rose-300 shrink-0">
              {bossRushLocked ? (
                <Lock className="w-5 h-5 text-slate-300" aria-hidden="true" />
              ) : (
                <Swords className="w-6 h-6" aria-hidden="true" />
              )}
            </div>
            <div className="space-y-1.5 min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="font-pixel text-sm sm:text-base text-rose-300 group-hover:text-rose-200 transition-colors">
                  Boss Rush (Tử Chiến)
                </h2>
                {renderLockBadge(bossRushLocked)}
                <span className="px-2 py-0.5 text-[11px] font-mono-num font-bold bg-[#121624] border border-rose-400/60 text-rose-200">
                  3 Boss Thức Tỉnh
                </span>
                {!clearedChapter1 && !bossRushLocked && (
                  <span className="px-2 py-0.5 text-[10px] font-bold bg-amber-950/70 border border-amber-400/60 text-amber-300">
                    Độ khó cao
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-300 leading-relaxed">
                Liên chiến 3 Boss cuối chương (+30% HP, +20% ATK), giữ nguyên HP giữa trận &amp; chọn Bùa Chú chiến thuật. Thưởng tới +300 Vàng, +12 Mảnh, +2 Cuộn Triệu Hồi!
              </p>
            </div>
          </div>

          <div className="flex items-center justify-between gap-2 text-xs font-mono-num border-t border-[#2c3654] pt-3">
            <span className="text-slate-300">
              Phá đảo: <strong className="text-amber-300">{bossRushBestClears}</strong>
              {bossRushBestTurns ? ` · Kỷ lục ${bossRushBestTurns} lượt` : ''}
            </span>
            <span className={bossRushLocked ? 'text-amber-300 font-bold' : 'text-rose-300 font-bold'}>
              {bossRushLocked ? `🔒 ${bossRushLocked.shortConditionVi}` : 'Vào Tử Chiến →'}
            </span>
          </div>
        </button>

        {/* Lộ Trình Mục Tiêu 30 Ngày (Goal Track) */}
        <button
          type="button"
          onClick={guardAction('goal_track', onOpenGoalTrack)}
          className={`pixel-panel relative p-5 text-left flex flex-col justify-between gap-4 transition-colors cursor-pointer group ${
            goalTrackLocked
              ? 'border-[#343e5c] bg-[#151a2b] opacity-80 hover:border-amber-400/50'
              : 'border-emerald-400/80 bg-gradient-to-r from-[#1c2236] via-[#15282c] to-[#1c2236] hover:border-emerald-300 shadow-[0_0_20px_rgba(16,185,129,0.14)]'
          }`}
        >
          {!goalTrackLocked && claimableGoalTrackRewards > 0 && (
            <span className="absolute -top-2.5 -right-2.5 px-2.5 py-0.5 rounded-full bg-rose-500 text-white text-xs font-bold shadow-lg animate-bounce">
              +{claimableGoalTrackRewards} thưởng!
            </span>
          )}

          <div className="flex items-start gap-4">
            <div className="w-12 h-12 bg-emerald-950/80 border-2 border-emerald-400 flex items-center justify-center text-emerald-300 shrink-0">
              {goalTrackLocked ? (
                <Lock className="w-5 h-5 text-slate-300" aria-hidden="true" />
              ) : (
                <Target className="w-6 h-6" aria-hidden="true" />
              )}
            </div>
            <div className="space-y-1.5 min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="font-pixel text-sm sm:text-base text-emerald-300 group-hover:text-emerald-200 transition-colors">
                  Lộ Trình Mục Tiêu 30 Ngày
                </h2>
                {renderLockBadge(goalTrackLocked)}
                <span className="px-2 py-0.5 text-[11px] font-mono-num font-bold bg-[#121624] border border-emerald-400/60 text-emerald-200">
                  {activeGoalTrackDef && goalTrackSummary
                    ? `${activeGoalTrackDef.shortLabelVi} · ${goalTrackSummary.synced.completedDays.length}/30`
                    : 'TOEIC · IELTS · IT'}
                </span>
              </div>
              <p className="text-xs text-slate-300 leading-relaxed">
                {activeGoalTrackDef && goalTrackSummary
                  ? `Hôm nay hoàn thành ${goalTrackSummary.tasksCompleted}/3 nhiệm vụ. Đủ 3/3 nhận +80 Vàng, chạm mốc 7/14/21/30 nhận Cuộn Triệu Hồi & Mảnh Cổ Ngữ!`
                  : 'Chọn mục tiêu TOEIC 650+, IELTS 7.0 hoặc Phỏng vấn IT để theo dõi tiến độ 30 ngày và nhận rương mốc tuần.'}
              </p>
            </div>
          </div>

          <div className="flex items-center justify-between gap-2 text-xs font-mono-num border-t border-[#2c3654] pt-3">
            <span className="text-slate-300">
              {goalTrackSummary
                ? `Hôm nay: ${goalTrackSummary.tasksCompleted}/3 nhiệm vụ`
                : 'Chưa chọn mục tiêu'}
            </span>
            <span className={goalTrackLocked ? 'text-amber-300 font-bold' : 'text-emerald-300 font-bold'}>
              {goalTrackLocked
                ? `🔒 ${goalTrackLocked.shortConditionVi}`
                : claimableGoalTrackRewards > 0
                  ? 'Nhận thưởng lộ trình →'
                  : 'Mở Lộ Trình 30 Ngày →'}
            </span>
          </div>
        </button>
      </div>

      {/* Featured Banner: Mê Cung Cổ Ngữ (Roguelike phân nhánh 3 tầng) */}
      {onOpenLabyrinth && (
        <button
          type="button"
          onClick={guardAction('labyrinth', onOpenLabyrinth)}
          className={`pixel-panel w-full p-5 text-left flex flex-col sm:flex-row sm:items-center justify-between gap-4 transition-colors cursor-pointer group ${
            labyrinthLocked
              ? 'border-[#343e5c] bg-[#151a2b] opacity-80 hover:border-amber-400/50'
              : 'border-emerald-400/85 bg-gradient-to-r from-[#1c2236] via-[#132a2c] to-[#1c2236] hover:border-emerald-300 shadow-[0_0_22px_rgba(16,185,129,0.16)]'
          }`}
        >
          <div className="flex items-start sm:items-center gap-4">
            <div className="w-12 h-12 bg-emerald-950/80 border-2 border-emerald-400 flex items-center justify-center text-emerald-300 shrink-0">
              {labyrinthLocked ? (
                <Lock className="w-5 h-5 text-slate-300" aria-hidden="true" />
              ) : (
                <Compass className="w-6 h-6" aria-hidden="true" />
              )}
            </div>
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="font-pixel text-sm sm:text-base text-emerald-300 group-hover:text-emerald-200 transition-colors">
                  Mê Cung Cổ Ngữ
                </h2>
                {renderLockBadge(labyrinthLocked)}
                {activeLabRun ? (
                  <span className="px-2 py-0.5 text-[11px] font-pixel font-bold bg-amber-500 text-[#121624] border border-yellow-200 animate-pulse">
                    ĐANG CHƠI DỞ · TẦNG {activeLabRun.floor}/3
                  </span>
                ) : (
                  <span className="px-2 py-0.5 text-[11px] font-mono-num font-bold bg-[#121624] border border-emerald-400/60 text-emerald-200">
                    Phá đảo: {labyrinthClears} · Cao nhất T.{labyrinthBestFloor}/3
                  </span>
                )}
                <span className="px-2 py-0.5 text-[11px] font-bold bg-emerald-500/20 border border-emerald-400/60 text-emerald-200">
                  Roguelike 3 Tầng · 12 Di Vật
                </span>
              </div>
              <p className="text-xs sm:text-sm text-slate-300">
                Chọn đường trên bản đồ phân nhánh kiểu Slay the Spire: Quái, Tinh Anh, Sự Kiện tiếng Anh, Lửa Trại, Thương Nhân &amp; Boss 3 tầng. Thưởng tới +250V, +12 Mảnh &amp; +2 Cuộn Triệu Hồi!
              </p>
            </div>
          </div>
          <span className={`pixel-btn px-4 py-2.5 text-xs sm:text-sm font-bold whitespace-nowrap shrink-0 text-center ${
            labyrinthLocked
              ? 'bg-[#1c2236] border-[#43507a] text-amber-300'
              : 'bg-emerald-500 group-hover:bg-emerald-400 text-[#121624]'
          }`}>
            {labyrinthLocked
              ? `🔒 ${labyrinthLocked.shortConditionVi}`
              : activeLabRun
                ? 'Tiếp Tục Mê Cung →'
                : 'Vào Mê Cung Cổ Ngữ →'}
          </span>
        </button>
      )}

      {/* Featured Banner: Quán Trọ Nhập Vai AI (3 kịch bản 5 lượt) */}
      {onOpenRoleplayTavern && (
        <button
          type="button"
          onClick={guardAction('roleplay', onOpenRoleplayTavern)}
          className={`pixel-panel w-full p-5 text-left flex flex-col sm:flex-row sm:items-center justify-between gap-4 transition-colors cursor-pointer group ${
            roleplayLocked
              ? 'border-[#343e5c] bg-[#151a2b] opacity-80 hover:border-amber-400/50'
              : 'border-amber-400/80 bg-gradient-to-r from-[#1c2236] via-[#261d2e] to-[#1c2236] hover:border-amber-300 shadow-[0_0_20px_rgba(245,158,11,0.14)]'
          }`}
        >
          <div className="flex items-start sm:items-center gap-4">
            <div className="w-12 h-12 bg-amber-950/75 border-2 border-amber-400 flex items-center justify-center text-amber-300 shrink-0">
              {roleplayLocked ? (
                <Lock className="w-5 h-5 text-slate-300" aria-hidden="true" />
              ) : (
                <MessageSquare className="w-6 h-6" aria-hidden="true" />
              )}
            </div>
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="font-pixel text-sm sm:text-base text-amber-300 group-hover:text-yellow-200 transition-colors">
                  Quán Trọ AI
                </h2>
                {renderLockBadge(roleplayLocked)}
                <span className="px-2 py-0.5 text-[11px] font-mono-num font-bold bg-[#121624] border border-emerald-400/60 text-emerald-300">
                  {clearedRoleplayCount}/3 Kịch Bản
                </span>
                <span className="px-2 py-0.5 text-[11px] font-bold bg-amber-500/20 border border-amber-400/60 text-amber-200">
                  A2–B2 · Mic &amp; TTS
                </span>
              </div>
              <p className="text-xs sm:text-sm text-slate-300">
                Nhập vai 5 lượt với Thương Nhân Chợ Đồng Hồ, Hội Đồng Hiệp Sĩ IT &amp; Vệ Binh Cổng Hắc Diện. Đạt ≥65/100 điểm nhận +100 Vàng, +4 Mảnh &amp; +1 Cuộn Triệu Hồi lần đầu!
              </p>
            </div>
          </div>
          <span className={`pixel-btn px-4 py-2.5 text-xs sm:text-sm font-bold whitespace-nowrap shrink-0 text-center ${
            roleplayLocked
              ? 'bg-[#1c2236] border-[#43507a] text-amber-300'
              : 'bg-amber-500 group-hover:bg-amber-400 text-[#121624]'
          }`}>
            {roleplayLocked ? `🔒 ${roleplayLocked.shortConditionVi}` : 'Mở Quán Trọ AI →'}
          </span>
        </button>
      )}

      {/* Featured Banner: Phòng Đấu Thời Gian Thực (1v1 & Co-op Boss) */}
      {onOpenRealtimeRoom && (
        <button
          type="button"
          aria-disabled={!isOnline}
          title={!isOnline ? t('offline.requiresInternetShort') : undefined}
          onClick={guardOnlineAction(guardAction('realtime_room', onOpenRealtimeRoom))}
          className={`pixel-panel w-full p-5 text-left flex flex-col sm:flex-row sm:items-center justify-between gap-4 transition-colors group ${
            !isOnline
              ? 'border-amber-500/40 bg-[#151a2b] opacity-70 cursor-not-allowed'
              : realtimeLocked
                ? 'border-[#343e5c] bg-[#151a2b] opacity-80 hover:border-amber-400/50 cursor-pointer'
                : 'border-cyan-400/85 bg-gradient-to-r from-[#121d30] via-[#1c2236] to-[#122634] hover:border-cyan-300 shadow-[0_0_24px_rgba(34,211,238,0.16)] cursor-pointer'
          }`}
        >
          <div className="flex items-start sm:items-center gap-4">
            <div className="w-12 h-12 bg-cyan-950/80 border-2 border-cyan-400 flex items-center justify-center text-cyan-300 shrink-0">
              {realtimeLocked ? (
                <Lock className="w-5 h-5 text-slate-300" aria-hidden="true" />
              ) : (
                <Wifi className="w-6 h-6" aria-hidden="true" />
              )}
            </div>
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="font-pixel text-sm sm:text-base text-cyan-300 group-hover:text-cyan-200 transition-colors">
                  Phòng Đấu Bạn Bè 1v1 &amp; Co-op Boss
                </h2>
                {renderOfflineBadge()}
                {renderLockBadge(realtimeLocked)}
                <span className="px-2 py-0.5 text-[11px] font-pixel font-bold bg-cyan-500 text-[#121624] border border-cyan-200">
                  REALTIME
                </span>
                <span className="px-2 py-0.5 text-[11px] font-mono-num font-bold bg-[#121624] border border-amber-400/60 text-amber-300">
                  Thắng: {hero.realtimeWins ?? 0} · +100V &amp; +3 Mảnh
                </span>
              </div>
              <p className="text-xs sm:text-sm text-slate-300">
                Tạo mã phòng 4 ký tự đấu trực tiếp 1v1 (đua tốc độ ra đòn) hoặc hợp sức hạ Boss Siêu Khó kích hoạt <strong>Đòn Hợp Kích 1.6x</strong>!
              </p>
            </div>
          </div>
          <span className={`pixel-btn px-4 py-2.5 text-xs sm:text-sm font-bold whitespace-nowrap shrink-0 text-center ${
            realtimeLocked
              ? 'bg-[#1c2236] border-[#43507a] text-amber-300'
              : 'bg-cyan-500 group-hover:bg-cyan-400 text-[#121624]'
          }`}>
            {realtimeLocked
              ? `🔒 ${realtimeLocked.shortConditionVi}`
              : 'Mở Phòng Đấu Realtime →'}
          </span>
        </button>
      )}

      {/* Đợt 32: Engine Đa Ngôn Ngữ (Language Packs) */}
      {onOpenLanguagePacks && (
        <button
          type="button"
          data-testid="town-open-language-packs"
          onClick={onOpenLanguagePacks}
          className="pixel-panel w-full p-5 text-left flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-2 border-emerald-400/85 bg-gradient-to-r from-[#102026] via-[#142a30] to-[#12192c] hover:border-emerald-300 shadow-[0_0_24px_rgba(16,185,129,0.16)] transition-colors cursor-pointer group"
        >
          <div className="flex items-start sm:items-center gap-4">
            <div className="w-12 h-12 bg-emerald-950/80 border-2 border-emerald-400 flex items-center justify-center text-emerald-300 shrink-0">
              <Globe className="w-6 h-6" aria-hidden="true" />
            </div>
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="font-pixel text-sm sm:text-base text-emerald-300">
                  {t('town.langPacksTitle')}
                </h2>
                <span className="px-2 py-0.5 text-[10px] font-mono-num font-bold bg-[#121624] border border-emerald-400/60 text-emerald-200">
                  {t('town.langPacksBadge')}
                </span>
                <span
                  data-testid="town-active-language-badge"
                  className="px-2 py-0.5 text-[10px] font-mono-num font-bold bg-amber-500/20 border border-amber-400/70 text-amber-200"
                >
                  {t('town.langPacksActive', { badge: activeLanguageBadge })}
                </span>
              </div>
              <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                {t('town.langPacksDesc')}
              </p>
            </div>
          </div>
          <span className="pixel-btn px-4 py-2.5 bg-emerald-500 group-hover:bg-emerald-400 text-[#121624] text-xs sm:text-sm font-bold whitespace-nowrap shrink-0 text-center">
            {t('town.langPacksCta')}
          </span>
        </button>
      )}

      {/* Đợt 31: Đấu Trường Lớp Học (Classroom Arena) */}
      {onOpenClassroom && (
        <div id="town-group-community" className="scroll-mt-20 flex flex-wrap items-center justify-between gap-2 border-b-2 border-sky-400/40 pb-1.5">
          <span className="font-pixel text-xs sm:text-sm text-sky-300">{t('town.group.community')}</span>
          <span className="text-[11px] text-slate-400">{t('town.group.communityDesc')}</span>
        </div>
      )}
      {onOpenClassroom && (
        <button
          type="button"
          data-testid="town-open-classroom"
          aria-disabled={!isOnline}
          title={!isOnline ? t('offline.requiresInternetShort') : undefined}
          onClick={guardOnlineAction(onOpenClassroom)}
          className={`pixel-panel w-full p-5 text-left flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-2 transition-colors group ${
            !isOnline
              ? 'border-amber-500/40 bg-[#151a2b] opacity-70 cursor-not-allowed'
              : 'border-cyan-400/85 bg-gradient-to-r from-[#111b2e] via-[#17243d] to-[#12192c] hover:border-cyan-300 shadow-[0_0_24px_rgba(34,211,238,0.16)] cursor-pointer'
          }`}
        >
          <div className="flex items-start sm:items-center gap-4">
            <div className="w-12 h-12 bg-cyan-950/80 border-2 border-cyan-400 flex items-center justify-center text-cyan-300 shrink-0">
              <GraduationCap className="w-6 h-6" aria-hidden="true" />
            </div>
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="font-pixel text-sm sm:text-base text-cyan-300">
                  {t('town.classroomTitle')}
                </h2>
                {renderOfflineBadge()}
                <span className="px-2 py-0.5 text-[10px] font-mono-num font-bold bg-[#121624] border border-cyan-400/60 text-cyan-200">
                  {t('town.classroomBadge')}
                </span>
              </div>
              <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                {!isOnline ? t('offline.requiresInternetShort') : t('town.classroomDesc')}
              </p>
            </div>
          </div>
          <span className="pixel-btn px-4 py-2.5 bg-cyan-500 group-hover:bg-cyan-400 text-[#121624] text-xs sm:text-sm font-bold whitespace-nowrap shrink-0 text-center">
            {t('town.classroomCta')}
          </span>
        </button>
      )}

      {/* Main Activity Grid (3x3 cân đối) */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {/* 1. Bang Hội Học Tập (Study Guilds) */}
        <button
          type="button"
          onClick={guardAction('guilds', onOpenGuild)}
          className={`pixel-panel p-5 text-left flex flex-col justify-between gap-4 transition-colors cursor-pointer group ${
            guildsLocked
              ? 'border-[#343e5c] bg-[#151a2b] opacity-80 hover:border-amber-400/50'
              : 'border-indigo-400/70 hover:border-indigo-300'
          }`}
        >
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="w-11 h-11 bg-indigo-950/70 border border-indigo-400/60 flex items-center justify-center text-indigo-300">
                {guildsLocked ? <Lock className="w-5 h-5 text-slate-300" /> : <Users className="w-6 h-6" />}
              </div>
              {guildsLocked ? (
                renderLockBadge(guildsLocked)
              ) : (
                <span className="px-2 py-0.5 text-[11px] font-mono-num font-bold bg-[#121624] border border-indigo-400/60 text-indigo-300">
                  {(hero.guildBuffPercent ?? 0) > 0
                    ? `Buff +${hero.guildBuffPercent}% Vàng/EXP`
                    : 'Buff +10–15% Vàng/EXP'}
                </span>
              )}
            </div>

            <div className="space-y-1">
              <h2 className="font-pixel text-sm sm:text-base text-white group-hover:text-indigo-300 transition-colors">
                Bang Hội Học Tập
              </h2>
              <p className="text-xs text-slate-300 leading-relaxed">
                {hero.guildName
                  ? `Đang thuộc Bang "${hero.guildName}" (Buff +${hero.guildBuffPercent ?? 10}% Vàng & EXP). Điểm danh mỗi ngày giữ Chuỗi Bang và nâng mốc 500 điểm tuần!`
                  : 'Lập Bang Hội với 6 huy hiệu pixel hoặc nhập mã mời 6 ký tự để điểm danh giữ chuỗi và nhận Buff +10% đến +15% Vàng & EXP!'}
              </p>
            </div>
          </div>

          <div className={`text-xs font-mono-num font-semibold border-t border-[#2c3654] pt-3 ${guildsLocked ? 'text-amber-300' : 'text-indigo-300'}`}>
            {guildsLocked
              ? `🔒 ${guildsLocked.shortConditionVi}`
              : hero.guildName
                ? 'Mở Đại Sảnh Bang Hội →'
                : 'Tìm Bang hoặc Lập Bang Mới →'}
          </div>
        </button>

        {/* 2. Đấu Trường Bóng Ma PvP & Kèo Link */}
        <button
          type="button"
          aria-disabled={!isOnline}
          title={!isOnline ? t('offline.requiresInternetShort') : undefined}
          onClick={guardOnlineAction(guardAction('pvp', onOpenGhostArena))}
          className={`pixel-panel p-5 text-left flex flex-col justify-between gap-4 transition-colors group ${
            !isOnline
              ? 'border-amber-500/40 bg-[#151a2b] opacity-70 cursor-not-allowed'
              : pvpLocked
                ? 'border-[#343e5c] bg-[#151a2b] opacity-80 hover:border-amber-400/50 cursor-pointer'
                : 'border-sky-500/60 hover:border-sky-400 cursor-pointer'
          }`}
        >
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="w-11 h-11 bg-sky-950/70 border border-sky-400/60 flex items-center justify-center text-sky-300">
                {pvpLocked ? <Lock className="w-5 h-5 text-slate-300" /> : <Award className="w-6 h-6" />}
              </div>
              {!isOnline ? (
                renderOfflineBadge()
              ) : pvpLocked ? (
                renderLockBadge(pvpLocked)
              ) : (
                <span
                  className="px-2 py-0.5 text-[11px] font-mono-num font-bold bg-[#121624] border"
                  style={{ color: arenaRank.color, borderColor: arenaRank.color }}
                >
                  {arenaRank.labelVi} · {arenaRating}
                </span>
              )}
            </div>

            <div className="space-y-1">
              <h2 className="font-pixel text-sm sm:text-base text-white group-hover:text-sky-300 transition-colors">
                Đấu Trường PvP (Bóng Ma)
              </h2>
              <p className="text-xs text-slate-300 leading-relaxed">
                Thách đấu Bóng Ma 8 hiệp trực diện (12s/câu), leo hạng Top 15 Elo và nhận +90 Vàng, +2 Mảnh Cổ Ngữ mỗi trận thắng!
              </p>
            </div>
          </div>

          <div className={`text-xs font-mono-num font-semibold border-t border-[#2c3654] pt-3 ${pvpLocked ? 'text-amber-300' : 'text-sky-300'}`}>
            {pvpLocked
              ? `🔒 ${pvpLocked.shortConditionVi}`
              : `Vào Đấu Trường Bóng Ma · ${hero.pvpWins ?? 0} trận thắng →`}
          </div>
        </button>

        {/* 3. Linh Thú Đồng Hành */}
        <button
          type="button"
          onClick={onOpenCompanion}
          className="pixel-panel p-5 text-left flex flex-col justify-between gap-4 border-teal-400/60 hover:border-teal-300 transition-colors cursor-pointer group"
        >
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="w-11 h-11 bg-teal-950/70 border border-teal-400/60 flex items-center justify-center">
                {activePet ? (
                  <CompanionSprite
                    companionId={activePet.id}
                    stage={petStage}
                    size={36}
                  />
                ) : (
                  <Sparkles className="w-6 h-6 text-teal-300" />
                )}
              </div>
              <span className="px-2 py-0.5 text-[11px] font-mono-num font-bold bg-[#121624] border border-teal-400/50 text-teal-300">
                Cấp {petStage}/3 · {goldWords} từ Vàng
              </span>
            </div>

            <div className="space-y-1">
              <h2 className="font-pixel text-sm sm:text-base text-white group-hover:text-teal-300 transition-colors">
                Linh Thú Đồng Hành
              </h2>
              <p className="text-xs text-slate-300 leading-relaxed">
                {activePet
                  ? `Đang xuất trận: ${activePet.stageNamesVi[petStage - 1]} (${activePet.activeSkillNameVi}).`
                  : 'Chọn 1 trong 3 Linh Thú để ra trận cùng kỹ năng kích hoạt 1 lần/trận!'}
              </p>
            </div>
          </div>

          <div className="text-xs font-mono-num text-teal-300 font-semibold border-t border-[#2c3654] pt-3">
            {activePet ? 'Đổi Linh Thú & xem tiến hóa →' : 'Chọn Linh Thú miễn phí →'}
          </div>
        </button>

        {/* 4. Thành Tựu & Danh Hiệu */}
        <button
          type="button"
          onClick={guardAction('achievements', onOpenAchievements)}
          className={`pixel-panel p-5 text-left flex flex-col justify-between gap-4 transition-colors cursor-pointer group relative ${
            achievementsLocked
              ? 'border-[#343e5c] bg-[#151a2b] opacity-80 hover:border-amber-400/50'
              : 'border-yellow-500/60 hover:border-yellow-400'
          }`}
        >
          {!achievementsLocked && claimableAchievements > 0 && (
            <span className="absolute -top-2.5 -right-2.5 px-2.5 py-0.5 rounded-full bg-rose-500 text-white text-xs font-bold shadow-lg animate-bounce">
              +{claimableAchievements} mốc mới!
            </span>
          )}

          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="w-11 h-11 bg-yellow-950/70 border border-yellow-400/60 flex items-center justify-center text-yellow-300">
                {achievementsLocked ? <Lock className="w-5 h-5 text-slate-300" /> : <Crown className="w-6 h-6" />}
              </div>
              {achievementsLocked ? (
                renderLockBadge(achievementsLocked)
              ) : (
                <span className="px-2 py-0.5 text-[11px] font-mono-num font-bold bg-[#121624] border border-yellow-400/50 text-yellow-300">
                  {unlockedAchCount}/{ACHIEVEMENTS_CATALOG.length} mốc
                </span>
              )}
            </div>

            <div className="space-y-1">
              <h2 className="font-pixel text-sm sm:text-base text-white group-hover:text-yellow-300 transition-colors">
                Thành Tựu &amp; Huy Hiệu
              </h2>
              <p className="text-xs text-slate-300 leading-relaxed">
                Hoàn thành 25 mốc nhận Vàng, Mảnh Cổ Ngữ, Cuộn Triệu Hồi và ghim tối đa 3 Huy Hiệu nổi bật trên PvP &amp; BXH.
              </p>
            </div>
          </div>

          <div className={`text-xs font-mono-num font-semibold border-t border-[#2c3654] pt-3 ${achievementsLocked ? 'text-amber-300' : 'text-yellow-300'}`}>
            {achievementsLocked
              ? `🔒 ${achievementsLocked.shortConditionVi}`
              : claimableAchievements > 0
                ? `Nhận ngay ${claimableAchievements} thành tựu →`
                : 'Xem 25 thành tựu & ghim huy hiệu →'}
          </div>
        </button>

        {/* 5. Hầm Ngục Tự Tạo AI & Quét Ảnh */}
        <button
          type="button"
          onClick={guardAction('custom_dungeon', onOpenCustomDungeon)}
          className={`pixel-panel p-5 text-left flex flex-col justify-between gap-4 transition-colors cursor-pointer group ${
            customDungeonLocked
              ? 'border-[#343e5c] bg-[#151a2b] opacity-80 hover:border-amber-400/50'
              : 'border-emerald-500/60 hover:border-emerald-400'
          }`}
        >
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="w-11 h-11 bg-emerald-950/70 border border-emerald-400/60 flex items-center justify-center text-emerald-300">
                {customDungeonLocked ? <Lock className="w-5 h-5 text-slate-300" /> : <Compass className="w-6 h-6" />}
              </div>
              {customDungeonLocked ? (
                renderLockBadge(customDungeonLocked)
              ) : (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-bold bg-emerald-500/20 border border-emerald-400/60 text-emerald-300">
                  <Camera className="w-3 h-3" />
                  Quét Ảnh AI
                </span>
              )}
            </div>

            <div className="space-y-1">
              <h2 className="font-pixel text-sm sm:text-base text-white group-hover:text-emerald-300 transition-colors">
                Hầm Ngục AI
              </h2>
              <p className="text-xs text-slate-300 leading-relaxed">
                Nhập chủ đề hoặc dán đoạn văn tiếng Anh để Gemini AI tạo bộ từ vựng + Boss riêng và lưu tối đa 10 bộ để luyện lại.
              </p>
            </div>
          </div>

          <div className={`text-xs font-mono-num font-semibold border-t border-[#2c3654] pt-3 ${customDungeonLocked ? 'text-amber-300' : 'text-emerald-400'}`}>
            {customDungeonLocked
              ? `🔒 ${customDungeonLocked.shortConditionVi}`
              : 'Triệu hồi Hầm Ngục AI ngay →'}
          </div>
        </button>

        {/* 6. Tháp Vô Tận Roguelike */}
        <button
          type="button"
          onClick={guardAction('tower', onOpenTower)}
          className={`pixel-panel p-5 text-left flex flex-col justify-between gap-4 transition-colors cursor-pointer group ${
            towerLocked
              ? 'border-[#343e5c] bg-[#151a2b] opacity-80 hover:border-amber-400/50'
              : 'border-amber-500/60 hover:border-amber-400'
          }`}
        >
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="w-11 h-11 bg-amber-950/70 border border-amber-400/60 flex items-center justify-center text-amber-300">
                {towerLocked ? <Lock className="w-5 h-5 text-slate-300" /> : <Trophy className="w-6 h-6" />}
              </div>
              {towerLocked ? (
                renderLockBadge(towerLocked)
              ) : (
                <span className="px-2 py-0.5 text-[11px] font-mono-num font-bold bg-[#121624] border border-amber-400/50 text-amber-300">
                  Kỷ lục: Tầng {bestFloor}
                </span>
              )}
            </div>

            <div className="space-y-1">
              <h2 className="font-pixel text-sm sm:text-base text-white group-hover:text-amber-300 transition-colors">
                Tháp Vô Tận
              </h2>
              <p className="text-xs text-slate-300 leading-relaxed">
                Leo tầng Roguelike chọn Lõi Nâng Cấp, mở Phòng Sự Kiện Bí Ẩn và ghi danh Top 15.
              </p>
            </div>
          </div>

          <div className="text-xs font-mono-num text-amber-300 font-semibold border-t border-[#2c3654] pt-3">
            {towerLocked
              ? `🔒 ${towerLocked.shortConditionVi}`
              : activeRunFloor > 0
                ? `Tiếp tục Tầng ${activeRunFloor} (${activeAugCount} Lõi) →`
                : 'Bắt đầu lượt leo từ Tầng 1 →'}
          </div>
        </button>

        {/* 7. Boss Thế Giới Hàng Tuần */}
        <button
          type="button"
          onClick={guardAction('global_raid', onOpenWorldBoss)}
          className={`pixel-panel p-5 text-left flex flex-col justify-between gap-4 transition-colors cursor-pointer group ${
            globalRaidLocked
              ? 'border-[#343e5c] bg-[#151a2b] opacity-80 hover:border-amber-400/50'
              : 'border-rose-500/60 hover:border-rose-400'
          }`}
        >
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="w-11 h-11 bg-rose-950/70 border border-rose-400/60 flex items-center justify-center text-rose-300">
                {globalRaidLocked ? <Lock className="w-5 h-5 text-slate-300" /> : <Skull className="w-6 h-6" />}
              </div>
              {globalRaidLocked ? (
                renderLockBadge(globalRaidLocked)
              ) : (
                <span className="px-2 py-0.5 text-[11px] font-mono-num font-bold bg-rose-500/20 border border-rose-400/50 text-rose-300">
                  250.000 HP
                </span>
              )}
            </div>

            <div className="space-y-1">
              <h2 className="font-pixel text-sm sm:text-base text-white group-hover:text-rose-300 transition-colors">
                World Boss Raid
              </h2>
              <p className="text-xs text-slate-300 leading-relaxed">
                Đột kích 10 hiệp cùng toàn server hạ gục{' '}
                <strong className="text-rose-300">{bossTemplate.name}</strong>, đua Top 10 sát thương &amp; mở Rương Chiến Công!
              </p>
            </div>
          </div>

          <div className={`text-xs font-mono-num font-semibold border-t border-[#2c3654] pt-3 ${globalRaidLocked ? 'text-amber-300' : 'text-rose-300'}`}>
            {globalRaidLocked ? `🔒 ${globalRaidLocked.shortConditionVi}` : `${resetCountdownVi} →`}
          </div>
        </button>

        {/* 8. Quán Rượu Giao Tiếp AI */}
        <button
          type="button"
          onClick={guardAction('roleplay', onOpenTavern)}
          className={`pixel-panel p-5 text-left flex flex-col justify-between gap-4 transition-colors cursor-pointer group ${
            roleplayLocked
              ? 'border-[#343e5c] bg-[#151a2b] opacity-80 hover:border-amber-400/50'
              : 'border-pink-500/50 hover:border-pink-400'
          }`}
        >
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="w-11 h-11 bg-pink-950/60 border border-pink-400/60 flex items-center justify-center text-pink-300">
                {roleplayLocked ? <Lock className="w-5 h-5 text-slate-300" /> : <MessageSquare className="w-6 h-6" />}
              </div>
              {roleplayLocked ? (
                renderLockBadge(roleplayLocked)
              ) : (
                <span className="px-2 py-0.5 text-[11px] font-bold bg-[#121624] border border-pink-400/50 text-pink-300">
                  Voice & Chat
                </span>
              )}
            </div>

            <div className="space-y-1">
              <h2 className="font-pixel text-sm sm:text-base text-white group-hover:text-pink-300 transition-colors">
                Quán Rượu AI
              </h2>
              <p className="text-xs text-slate-300 leading-relaxed">
                Mặc cả tiếng Anh với Thương Nhân giảm tới 50%, hoặc trò chuyện cùng Thợ Rèn nhận thưởng ẩn.
              </p>
            </div>
          </div>

          <div className={`text-xs font-mono-num font-semibold border-t border-[#2c3654] pt-3 ${roleplayLocked ? 'text-amber-300' : 'text-pink-300'}`}>
            {roleplayLocked
              ? `🔒 ${roleplayLocked.shortConditionVi}`
              : 'Ghé Quán Rượu trò chuyện →'}
          </div>
        </button>

        {/* 9. Nhiệm Vụ Ngày & Chuỗi Lửa */}
        <button
          type="button"
          onClick={onOpenDailyQuests}
          className="pixel-panel p-5 text-left flex flex-col justify-between gap-4 border-orange-500/60 hover:border-orange-400 transition-colors cursor-pointer group relative"
        >
          {claimableQuests > 0 && (
            <span className="absolute -top-2.5 -right-2.5 px-2.5 py-0.5 rounded-full bg-rose-500 text-white text-xs font-bold shadow-lg animate-bounce">
              {claimableQuests} thưởng!
            </span>
          )}

          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="w-11 h-11 bg-orange-950/70 border border-orange-400/60 flex items-center justify-center text-orange-300">
                <Flame className="w-6 h-6" />
              </div>
              <span className="px-2 py-0.5 text-[11px] font-mono-num font-bold bg-[#121624] border border-orange-400/50 text-orange-300">
                Chuỗi: {hero.telemetry.currentStreak}
              </span>
            </div>

            <div className="space-y-1">
              <h2 className="font-pixel text-sm sm:text-base text-white group-hover:text-orange-300 transition-colors">
                Nhiệm Vụ Ngày
              </h2>
              <p className="text-xs text-slate-300 leading-relaxed">
                Hoàn thành mục tiêu ôn SRS và chiến đấu mỗi ngày nhận Vàng, Mảnh Cổ Ngữ và Cuộn Gợi Ý.
              </p>
            </div>
          </div>

          <div className="text-xs font-mono-num text-orange-300 font-semibold border-t border-[#2c3654] pt-3">
            {claimableQuests > 0
              ? `Nhận ngay ${claimableQuests} phần thưởng →`
              : 'Xem bảng nhiệm vụ hôm nay →'}
          </div>
        </button>
      </div>

      {/* Town NPC Dialogue Corner */}
      <section className="pixel-panel p-4 sm:p-5 border-amber-400/50 bg-[#151a2b] space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#2c3654] pb-3">
          <div className="space-y-0.5">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="font-pixel text-xs sm:text-sm text-amber-300">
                Trò Chuyện NPC Thị Trấn
              </h2>
              <span className="px-2 py-0.5 text-[10px] font-mono-num bg-[#121624] border border-[#343e5c] text-slate-300">
                Tiến trình cốt truyện: Giai đoạn {storyStage}/3
              </span>
              {blacksmithDiscountActive && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-bold bg-emerald-950/80 border border-emerald-400/70 text-emerald-300">
                  <Hammer className="w-3 h-3" aria-hidden="true" />
                  -15% Vàng Lò Rèn
                </span>
              )}
            </div>
            <p className="text-xs text-slate-400">
              Lời thoại của cư dân Lexiconia thay đổi theo số chương bạn đã giải phóng.
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setActiveNpcId('blacksmith')}
              className={`pixel-btn px-3 py-1.5 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer ${
                activeNpcId === 'blacksmith'
                  ? 'bg-amber-500 text-[#121624] border-amber-300'
                  : 'bg-[#1c2236] border-[#343e5c] text-slate-300 hover:text-white'
              }`}
            >
              <Hammer className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Ông Thợ Rèn</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveNpcId('archivist')}
              className={`pixel-btn px-3 py-1.5 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer ${
                activeNpcId === 'archivist'
                  ? 'bg-violet-500 text-white border-violet-300'
                  : 'bg-[#1c2236] border-[#343e5c] text-slate-300 hover:text-white'
              }`}
            >
              <BookOpen className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Thủ Thư Lưu Đày</span>
            </button>
          </div>
        </div>

        <div className="p-4 bg-[#121624] border-2 border-[#343e5c] flex flex-col sm:flex-row sm:items-start justify-between gap-4">
          <div className="space-y-2 min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className="font-pixel text-xs sm:text-sm"
                style={{ color: activeNpcDef.accentColor }}
              >
                {activeNpcDef.nameVi}
              </span>
              <span className="text-[11px] text-slate-400">
                · {activeNpcDef.roleVi}
              </span>
              <span className="px-2 py-0.5 text-[10px] font-mono-num bg-[#1c2236] border border-[#343e5c] text-slate-300">
                {activeNpcDialogue.stageLabelVi}
              </span>
            </div>

            <p className="text-xs sm:text-sm text-slate-100 leading-relaxed italic">
              &ldquo;{activeNpcDialogue.lineVi}&rdquo;
            </p>

            <div className="flex flex-wrap items-center gap-2 pt-1 text-[11px]">
              <span
                className={
                  activeNpcId === 'blacksmith' && blacksmithDiscountActive
                    ? 'text-emerald-300 font-semibold'
                    : 'text-slate-400'
                }
              >
                {activeNpcDialogue.hintVi}
              </span>
            </div>
          </div>

          {activeNpcId === 'archivist' && (
            <button
              type="button"
              onClick={onOpenMemoryLibrary}
              className="pixel-btn px-3.5 py-2 bg-violet-600 hover:bg-violet-500 border-violet-400/60 text-white text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer self-start"
            >
              Đọc Nhật Ký ({collectedDiaryCount}/{LORE_DIARIES.length}) →
            </button>
          )}
        </div>
      </section>

      {/* Bottom Utility Bars: Audio Podcast, Memory Library & Cloud Sync */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {onOpenAudioPodcast && (
          <section className={`pixel-panel p-4 sm:p-5 flex flex-col justify-between gap-4 ${
            podcastLocked
              ? 'border-[#343e5c] bg-[#151a2b] opacity-80'
              : 'border-cyan-400/60 bg-gradient-to-br from-[#121624] via-[#152434] to-[#121624]'
          }`}>
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 bg-cyan-950/70 border border-cyan-400/60 flex items-center justify-center text-cyan-300 shrink-0">
                {podcastLocked ? (
                  <Lock className="w-4 h-4 text-slate-300" aria-hidden="true" />
                ) : (
                  <Headphones className="w-5 h-5" aria-hidden="true" />
                )}
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-semibold text-sm text-white">
                    Nghe Rảnh Tay (Podcast)
                  </span>
                  {podcastLocked ? (
                    renderLockBadge(podcastLocked)
                  ) : (
                    <span className="px-2 py-0.5 text-[10px] font-pixel bg-[#121624] border border-cyan-400/60 text-cyan-300">
                      LEXI-FM
                    </span>
                  )}
                </div>
                <div className="text-xs text-slate-400 mt-0.5">
                  Đài Cassette Pixel tự đọc từ vựng, dừng tự nhớ nghĩa &amp; hỗ trợ màn hình khóa điện thoại.
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={guardAction('podcast', onOpenAudioPodcast)}
              className={`pixel-btn w-full px-4 py-2.5 text-xs sm:text-sm font-bold whitespace-nowrap cursor-pointer ${
                podcastLocked
                  ? 'bg-[#1c2236] border-[#43507a] text-amber-300'
                  : 'bg-cyan-500 hover:bg-cyan-400 border-cyan-200 text-[#121624]'
              }`}
            >
              {podcastLocked
                ? `🔒 ${podcastLocked.shortConditionVi}`
                : 'Mở Đài Nghe Rảnh Tay →'}
            </button>
          </section>
        )}

        <section className="pixel-panel p-4 sm:p-5 flex flex-col justify-between gap-4 border-violet-500/50">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-violet-950/70 border border-violet-400/60 flex items-center justify-center text-violet-300 shrink-0">
              <Film className="w-5 h-5" aria-hidden="true" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-semibold text-sm text-white">
                  Thư Viện Ký Ức (Cốt Truyện Điện Ảnh)
                </span>
                <span className="px-2 py-0.5 text-[11px] font-mono-num font-bold bg-[#121624] border border-violet-400/50 text-violet-300">
                  {unlockedCutsceneCount}/{CUTSCENE_ORDER.length} cảnh
                </span>
              </div>
              <div className="text-xs text-slate-400">
                Xem lại các cảnh phim Pixel RPG &ldquo;Bản Giao Ước Câm Lặng&rdquo; bạn đã mở khóa.
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={onOpenMemoryLibrary}
            className="pixel-btn px-4 py-2.5 bg-violet-600 hover:bg-violet-500 border-violet-400/60 text-white text-xs sm:text-sm font-bold whitespace-nowrap shrink-0 cursor-pointer"
          >
            Thư Viện Ký Ức
          </button>
        </section>

        <section className="pixel-panel p-4 sm:p-5 flex flex-col justify-between gap-4 border-sky-500/40">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-sky-950/70 border border-sky-400/50 flex items-center justify-center text-sky-300 shrink-0">
              <Cloud className="w-5 h-5" />
            </div>
            <div>
              <div className="font-semibold text-sm text-white flex flex-wrap items-center gap-2">
                <span>Cloud Save Đa Thiết Bị (Supabase)</span>
                {renderOfflineBadge()}
                {hero.cloudSyncCode && (
                  <span className="px-2 py-0.5 text-[11px] font-mono-num font-bold bg-[#121624] border border-sky-400/60 text-amber-300">
                    Mã: {hero.cloudSyncCode}
                  </span>
                )}
              </div>
              <div className="text-xs text-slate-400">
                {!isOnline
                  ? t('offline.requiresInternetShort')
                  : 'Đẩy bản lưu lên đám mây nhận mã 6 ký tự và tải về trên mọi thiết bị khác.'}
              </div>
            </div>
          </div>

          <button
            type="button"
            aria-disabled={!isOnline}
            title={!isOnline ? t('offline.requiresInternetShort') : undefined}
            onClick={guardOnlineAction(onOpenCloudSync)}
            className={`pixel-btn px-4 py-2.5 text-xs sm:text-sm font-bold whitespace-nowrap shrink-0 ${
              !isOnline
                ? 'bg-[#181e30] border-amber-500/40 text-slate-400 cursor-not-allowed'
                : 'bg-[#262e47] hover:bg-[#323d5e] border-[#4b5b87] text-sky-300 cursor-pointer'
            }`}
          >
            Cloud Save
          </button>
        </section>
      </div>
      {/* Modal Đền Chức Nghiệp */}
      {classTempleOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-3 sm:p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-label="Đền Chức Nghiệp LexiQuest"
        >
          <div className="pixel-panel w-full max-w-4xl bg-[#121624] border-2 border-sky-400/80 p-4 sm:p-6 space-y-5 max-h-[90vh] overflow-y-auto">
            <div className="flex items-start justify-between gap-3 border-b-2 border-[#343e5c] pb-3">
              <div className="space-y-1">
                <div className="font-pixel text-sm sm:text-base text-amber-400">
                  ĐỀN CHỨC NGHIỆP (CLASS SPECIALIZATION)
                </div>
                <p className="text-xs sm:text-sm text-slate-300">
                  Chuyển đổi miễn phí giữa 3 Chức Nghiệp để tối ưu chiến thuật Parry, Trọng Kích Viết/Voice Chant hoặc Chuỗi Combo sinh tồn.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setClassTempleOpen(false)}
                className="pixel-btn px-2.5 py-1.5 bg-[#1c2236] hover:bg-[#262e47] border-[#343e5c] text-slate-200 text-xs font-bold inline-flex items-center gap-1 cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" aria-hidden="true" />
                <span>Đóng</span>
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {HERO_CLASS_ORDER.map((classId) => {
                const spec = TACTICAL_HERO_CLASSES[classId];
                const isSelected = activeHeroClass.id === classId;
                return (
                  <div
                    key={classId}
                    className={`p-4 bg-[#1c2236] border-2 flex flex-col justify-between gap-4 transition-colors ${
                      isSelected
                        ? 'border-amber-400 shadow-[0_0_18px_rgba(251,191,36,0.18)]'
                        : 'border-[#343e5c] hover:border-slate-400'
                    }`}
                  >
                    <div className="space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <div
                          className="w-11 h-11 bg-[#121624] border-2 flex items-center justify-center text-2xl"
                          style={{ borderColor: spec.accentColor }}
                        >
                          <span aria-hidden="true">{spec.icon}</span>
                        </div>
                        {isSelected ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-bold bg-emerald-950/80 border border-emerald-400 text-emerald-300">
                            <Check className="w-3 h-3" aria-hidden="true" />
                            Đang chọn
                          </span>
                        ) : (
                          <span className="px-2 py-0.5 text-[10px] font-mono-num bg-[#121624] border border-[#343e5c] text-slate-400">
                            Miễn phí
                          </span>
                        )}
                      </div>

                      <div>
                        <h3
                          className="font-pixel text-xs sm:text-sm"
                          style={{ color: spec.accentColor }}
                        >
                          {spec.nameVi}
                        </h3>
                        <p className="text-[11px] text-slate-400 font-mono-num">
                          {spec.titleEn}
                        </p>
                      </div>

                      <ul className="space-y-1.5 text-xs text-slate-200 leading-relaxed">
                        {spec.passiveBulletsVi.map((bullet, idx) => (
                          <li key={idx} className="flex items-start gap-1.5">
                            <span
                              className="font-bold shrink-0"
                              style={{ color: spec.accentColor }}
                            >
                              ▸
                            </span>
                            <span>{bullet}</span>
                          </li>
                        ))}
                      </ul>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        onSelectHeroClass(classId);
                        setClassTempleOpen(false);
                      }}
                      className={`pixel-btn w-full py-2.5 text-xs font-bold cursor-pointer ${
                        isSelected
                          ? 'bg-emerald-950/75 border-emerald-400 text-emerald-300'
                          : 'bg-amber-500 hover:bg-amber-400 text-[#121624]'
                      }`}
                    >
                      {isSelected ? 'Đang kích hoạt' : `Chuyển sang ${spec.nameVi}`}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};