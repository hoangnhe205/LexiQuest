/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */
import { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Gamepad2, Lock, Sparkles, WifiOff, X } from 'lucide-react';
import { BattleArena, type BattleCompletionPayload } from './components/BattleArena';
import { BattleTransitionOverlay } from './components/BattleTransitionOverlay';
import { CutsceneOverlay } from './components/CutsceneOverlay';
import { MobileBottomNav } from './components/MobileBottomNav';
import { PixelModalLoader } from './components/PixelModalLoader';
import { PwaUpdateBanner } from './components/PwaUpdateBanner';
import { QuickTravelDrawer } from './components/QuickTravelDrawer';
import { TitleScreen } from './components/TitleScreen';
import { TopBar } from './components/TopBar';
import { TownHubView } from './components/TownHubView';
import { AreaUnlockCeremonyModal } from './components/AreaUnlockCeremonyModal';
import { EndingChoiceModal } from './components/EndingChoiceModal';
import { TowerEventModal, type TowerEventResolution } from './components/TowerEventModal';
import type { BossRushRunSummary } from './components/BossRushModal';
import type { CapturedWebWordItem } from './components/CapturedWordsModal';
import type { ClozeSolvedPayload } from './components/ClozeDeductionModal';
import type { FluencyBlitzSummary } from './components/FluencyBlitzModal';
import type { LabyrinthRunSummary } from './components/LabyrinthModal';
import type { QuickBlitzRequest } from './components/LexiconView';
import type { RealtimeMatchRewardPayload } from './components/RealtimeRoomModal';
import type { RoleplayDuelCompletionPayload } from './components/RoleplayDuelModal';
import type { RoleplayCompletionPayload } from './components/RoleplayTavernModal';
import type { ScrollDebugCompletionPayload } from './components/ScrollDebuggerModal';
import type { ShadowingCompletionPayload } from './components/ShadowingCoachModal';
import type { StudyGuildSyncPayload } from './components/StudyGuildModal';
import type { PracticeReviewPayload } from './components/workbenches/ScholarAcademyWorkbench';
import {
  ScreenStackProvider,
  useInertRef,
  useScreenStack,
} from './context/ScreenStackContext';
import { SpatialNavProvider } from './context/SpatialNavProvider';
import {
  useBattleRewards,
  type BattleDiaryDropResult,
} from './hooks/useBattleRewards';
import { useForgeActions } from './hooks/useForgeActions';
import { useOnlineStatus } from './hooks/useOnlineStatus';
import { usePwaInstall } from './hooks/usePwaInstall';

// Wave 39: Strictly 6 React.lazy() boundaries (5 Workbenches + 1 System Quick Drawer)
const AdventureAtlasWorkbench = lazy(() =>
  import('./components/workbenches/AdventureAtlasWorkbench').then((m) => ({
    default: m.AdventureAtlasWorkbench,
  }))
);
const HeroArmoryWorkbench = lazy(() =>
  import('./components/workbenches/HeroArmoryWorkbench').then((m) => ({
    default: m.HeroArmoryWorkbench,
  }))
);
const ScholarAcademyWorkbench = lazy(() =>
  import('./components/workbenches/ScholarAcademyWorkbench').then((m) => ({
    default: m.ScholarAcademyWorkbench,
  }))
);
const GuildArenaWorkbench = lazy(() =>
  import('./components/workbenches/GuildArenaWorkbench').then((m) => ({
    default: m.GuildArenaWorkbench,
  }))
);
const ChronicleCodexWorkbench = lazy(() =>
  import('./components/workbenches/ChronicleCodexWorkbench').then((m) => ({
    default: m.ChronicleCodexWorkbench,
  }))
);
const SystemQuickDrawer = lazy(() =>
  import('./components/workbenches/SystemQuickDrawer').then((m) => ({
    default: m.SystemQuickDrawer,
  }))
);

import {
  getChapterEnterCutsceneId,
  getCutsceneById,
  getPostBossCutsceneId,
  getPreBossCutsceneId,
  type CutsceneDefinition,
} from './data/cutscenes';
import { ENCOUNTERS, INITIAL_HERO_STATE, TUTORIAL_ENCOUNTER } from './data/gameData';
import { ENDING_CHOICES, hasCompletedMainStory } from './data/loreDiaries';
import {
  normalizeGearRarity,
  type AuraPreference,
  type BlitzCompletionPayload,
  type BlitzRewardOutcome,
  type BossRushAugmentId,
  type CefrExamResult,
  type ChapterId,
  type CommunityStoryRecord,
  type CompanionId,
  type CursedWord,
  type CutsceneId,
  type EncounterNode,
  type EndingId,
  type GachaRarity,
  type GoalTrackId,
  type HeroSaveState,
  type LabyrinthNode,
  type LabyrinthRunState,
  type LegacyCompanionId,
  type StoryProgressState,
  type TacticalHeroClassId,
} from './types/game';
import { GEM_META, type GemItem, type GemType } from './types/forge';
import { ensureForgeFields, createGem } from './utils/forgeSystem';
import type { DocDungeonKeyTerm } from './utils/docDungeon';
import {
  buildBountyHuntEncounter,
  consumeClarityBuffCharge,
  crystallizeDarkSeeds,
  getFsrsMemorySummary,
  harvestDarkSeed,
  ingestExternalConcepts,
  loadFsrsMemoryStore,
  recordConceptReview,
  saveFsrsMemoryStore,
  type ConceptLanguage,
  type ConceptSource,
  type FsrsMemoryStore,
} from './utils/fsrsMemoryHub';
import {
  loadParallelEloState,
  saveParallelEloState,
  setSelectedChallengeTier,
  updateParallelElo,
  type ChallengeTierId,
  type ParallelEloState,
} from './utils/parallelElo';
import {
  loadAffixOverrideStore,
  saveAffixOverrideStore,
  type AffixOverrideStore,
} from './utils/mechanicalAffixes';
import {
  addBonusDailyLoopPoints,
  claimDailyLoopMilestone,
  loadDailyLoopState,
  recordDailyLoopActivity,
  recordFsrsReviewTick,
  saveDailyLoopState,
  type DailyLoopState,
} from './utils/dailyLoopEngine';
import {
  applyA11yPreferencesToDocument,
  loadA11yPreferences,
  saveA11yPreferences,
  type A11yPreferences,
} from './utils/a11yPreferences';
import type { BattleMistakeRecord } from './utils/postBattleCoach';
import {
  getActiveLanguagePackId,
  listAllLanguagePackManifests,
  savePackProgress,
  setActiveLanguagePackId as persistActiveLanguagePackId,
} from './utils/languagePacks';
import {
  buildLabyrinthEncounter,
  calculateLabyrinthMetaRewards,
  calculateLabyrinthRoomGold,
  computeLabyrinthModifiers,
  createLabyrinthRun,
  getEffectiveLabyrinthMaxHp,
  markLabyrinthNodeCompleted,
  rollRelicChoices,
} from './utils/labyrinthSystem';
import { normalizeDiscoveredItemIds } from './utils/gachaSystem';
import {
  buildBossRushEncounters,
  calculateBossRushRewards,
} from './utils/bossRush';
import {
  claimGoalTrackDailyReward,
  claimGoalTrackMilestone,
  countClaimableGoalTrackRewards,
  createGoalTrackState,
  normalizeGoalTrackState,
  recordGoalTrackActivity,
} from './utils/goalTrack';
import {
  buildWorldBossEncounter,
  getOrCreateCommunitySyncCode,
  getSavedPlayerName,
} from './utils/community';
import {
  getFeatureUnlockMap,
  getPendingUnlockMilestones,
  getUnlockMilestoneById,
  normalizeSeenUnlockMilestones,
  type FeatureUnlockStatus,
  type UnlockMilestoneId,
} from './utils/featureUnlocks';
import { isTypingTarget } from './utils/battleHotkeys';
import {
  claimAchievementReward,
  claimAllAchievementRewards,
  evaluateAchievements,
  getAchievementById,
  normalizeAchievementIdList,
  normalizeEquippedBadgeIds,
  toggleEquippedBadge,
  type AchievementDefinition as Achievement25Definition,
} from './utils/achievements';
import {
  countClaimableDailyQuests,
  ensureDailyState,
  getLocalDateKey,
  type DailyQuestDef,
} from './utils/dailyQuests';
import {
  buildTowerEncounter,
  rollTowerMysteryEvent,
  shouldTriggerTowerEvent,
  type TowerMysteryEvent,
} from './utils/endlessTower';
import {
  normalizeLearningTelemetry,
  recordDailyLearningActivity,
  recordLearningActivity,
  type WeaknessTargetAction,
} from './utils/learningAnalytics';
import type { ConstellationRecommendedAction } from './utils/masteryConstellation';
import {
  AVATAR_FRAME_CATALOG,
  countClaimableLexiPassItems,
  normalizeLexiPassState,
  recordLexiPassProgress,
} from './utils/lexiPass';
import {
  countScholarEstateAlerts,
  grantBattleArcaneDew,
  normalizeScholarEstateState,
} from './utils/scholarEstate';
import {
  buildCommunityStoryCutscene,
  buildCommunityStoryEncounter,
  GUILD_RAID_CHEST_REWARD,
} from './utils/guildVaultAndStories';
import { contributeGuildXp, type GuildChestTier } from './utils/social';
import {
  isMuted as isSfxMuted,
  playClick,
  playDefeat,
  playGemSocket,
  playLevelUp,
  playVictory,
  setMuted as setSfxMuted,
  subscribeSfxState,
  unlockAudioContext,
} from './utils/sfx8bit';
import { installIframeGuards } from './utils/iframeGuard';
import { bgm8bit, type Bgm8BitTheme } from './utils/bgm8bit';
import {
  loadAudioMixerSettings,
  subscribeAudioMixer,
  updateAudioMixerSettings,
} from './utils/audioMixer';
import { triggerHaptic } from './utils/haptics';
import { CEFR_EXAM_HISTORY_MAX } from './utils/cefrExam';
import { normalizeStoryProgress } from './utils/storyEngine';
import { normalizeAuraPreference } from './utils/visualAura';
import { useI18n } from './contexts/I18nContext';
import { apiUrl } from './utils/apiConfig';
import {
  isFullscreenActive,
  resolveApiUrl,
  toggleFullscreen,
} from './utils/desktopRuntime';
import { LANG_STORAGE_KEY } from './utils/i18n';
import { mergeGuestAndCloudHero } from './utils/guestSync';
import { sfx } from './utils/sound';
import { calculateNextSrs, type SrsRating } from './utils/srs';
import {
  buildShadowMimicEncounter,
  canUnlockSkill,
  computeHeroStats,
} from './utils/stats';
import { normalizeHeroClassId } from './utils/tacticalBuild';
import { computeNotificationDiscipline } from './utils/notificationDiscipline';
import {
  resolveActiveTargetLang,
  type QuickTravelEntry,
} from './utils/workbenchCatalog';

const STORAGE_KEY = 'lexiquest_save_v2';
const CUSTOM_CLEARED_KEY = 'lexiquest_custom_cleared_v1';

export function normalizeHeroState(parsed?: Partial<HeroSaveState>): HeroSaveState {
  const rawInventory = Array.isArray(parsed?.inventory)
    ? parsed.inventory
    : INITIAL_HERO_STATE.inventory;
  const normalizedInventory = rawInventory.map((item) =>
    ensureForgeFields({
      ...item,
      rarity: normalizeGearRarity(item.rarity),
    })
  );

  const normalizedGachaHistory = Array.isArray(parsed?.gachaHistory)
    ? parsed.gachaHistory.slice(0, 50).map((entry) => ({
        ...entry,
        rarity: normalizeGearRarity(entry.rarity),
      }))
    : [];

  const normalizedDuplicateCounts: Partial<Record<GachaRarity, number>> = {};
  if (parsed?.gachaDuplicateCounts && typeof parsed.gachaDuplicateCounts === 'object') {
    for (const [rawKey, rawVal] of Object.entries(parsed.gachaDuplicateCounts)) {
      if (typeof rawVal === 'number' && Number.isFinite(rawVal) && rawVal > 0) {
        const key = normalizeGearRarity(rawKey);
        normalizedDuplicateCounts[key] =
          (normalizedDuplicateCounts[key] ?? 0) + Math.floor(rawVal);
      }
    }
  }

  const normalizedDiscoveredItemIds = normalizeDiscoveredItemIds(
    parsed?.discoveredItemIds,
    normalizedInventory
  );

  const normalizedClaimedAchievements = normalizeAchievementIdList(
    parsed?.claimedAchievementIds
  );
  const normalizedUnlockedAchievements = normalizeAchievementIdList([
    ...(Array.isArray(parsed?.unlockedAchievementIds)
      ? parsed.unlockedAchievementIds
      : []),
    ...normalizedClaimedAchievements,
  ]);
  const normalizedEquippedBadges = normalizeEquippedBadgeIds(
    parsed?.equippedBadgeIds,
    normalizedUnlockedAchievements
  );
  const normalizedUnlockedAvatarFrames = Array.isArray(parsed?.unlockedAvatarFrames)
    ? Array.from(
        new Set(
          parsed.unlockedAvatarFrames.filter(
            (id): id is string =>
              typeof id === 'string' && Boolean(AVATAR_FRAME_CATALOG[id])
          )
        )
      )
    : [];
  const normalizedEquippedAvatarFrame =
    typeof parsed?.equippedAvatarFrame === 'string' &&
    normalizedUnlockedAvatarFrames.includes(parsed.equippedAvatarFrame)
      ? parsed.equippedAvatarFrame
      : null;

  return {
    ...INITIAL_HERO_STATE,
    ...(parsed ?? {}),
    heroClass: normalizeHeroClassId(parsed?.heroClass),
    equipped: {
      ...INITIAL_HERO_STATE.equipped,
      ...(parsed?.equipped ?? {}),
    },
    inventory: normalizedInventory,
    gems: Array.isArray(parsed?.gems) ? parsed.gems : INITIAL_HERO_STATE.gems,
    clearedNodeIds: Array.isArray(parsed?.clearedNodeIds)
      ? parsed.clearedNodeIds.filter((id): id is string => typeof id === 'string')
      : INITIAL_HERO_STATE.clearedNodeIds,
    cursedQueue: Array.isArray(parsed?.cursedQueue)
      ? parsed.cursedQueue
      : INITIAL_HERO_STATE.cursedQueue,
    lexicon:
      parsed?.lexicon &&
      typeof parsed.lexicon === 'object' &&
      !Array.isArray(parsed.lexicon)
        ? parsed.lexicon
        : {},
    telemetry: {
      ...INITIAL_HERO_STATE.telemetry,
      ...(parsed?.telemetry ?? {}),
      listening: {
        ...INITIAL_HERO_STATE.telemetry.listening,
        ...(parsed?.telemetry?.listening ?? {}),
      },
      reading: {
        ...INITIAL_HERO_STATE.telemetry.reading,
        ...(parsed?.telemetry?.reading ?? {}),
      },
      writing: {
        ...INITIAL_HERO_STATE.telemetry.writing,
        ...(parsed?.telemetry?.writing ?? {}),
      },
      speaking: {
        correct: parsed?.telemetry?.speaking?.correct ?? 0,
        total: parsed?.telemetry?.speaking?.total ?? 0,
      },
      syntaxBreaks: parsed?.telemetry?.syntaxBreaks ?? 0,
      writingHistory: Array.isArray(parsed?.telemetry?.writingHistory)
        ? parsed.telemetry.writingHistory
        : [],
    },
    unlockedSkills: parsed?.unlockedSkills ?? {},
    towerRunAugments: Array.isArray(parsed?.towerRunAugments)
      ? parsed.towerRunAugments
      : [],
    towerCurrentFloor: parsed?.towerCurrentFloor ?? 0,
    bgmEnabled: parsed?.bgmEnabled ?? true,
    bgmVolume: parsed?.bgmVolume ?? 0.35,
    hapticsEnabled:
      typeof parsed?.hapticsEnabled === 'boolean' ? parsed.hapticsEnabled : true,
    companionId: parsed?.companionId,
    unlockedAchievementIds: normalizedUnlockedAchievements,
    claimedAchievementIds: normalizedClaimedAchievements,
    equippedBadgeIds: normalizedEquippedBadges,
    equippedTitleId: parsed?.equippedTitleId ?? null,
    guildCode: parsed?.guildCode ?? null,
    guildChestClaims: parsed?.guildChestClaims ?? {},
    blitzState: parsed?.blitzState,
    dailyDungeonState: parsed?.dailyDungeonState,
    gearLoadouts: parsed?.gearLoadouts,
    learningActivity: parsed?.learningActivity ?? {},
    seenCutscenes: Array.isArray(parsed?.seenCutscenes) ? parsed.seenCutscenes : [],
    collectedDiaryIds: Array.isArray(parsed?.collectedDiaryIds)
      ? parsed.collectedDiaryIds
      : [],
    unlockedEndings: Array.isArray(parsed?.unlockedEndings)
      ? parsed.unlockedEndings
      : [],
    activeTitle: typeof parsed?.activeTitle === 'string' ? parsed.activeTitle : null,
    unwrittenIslandsCleared:
      typeof parsed?.unwrittenIslandsCleared === 'number' &&
      Number.isFinite(parsed.unwrittenIslandsCleared)
        ? Math.max(0, Math.floor(parsed.unwrittenIslandsCleared))
        : 0,
    summonTickets:
      typeof parsed?.summonTickets === 'number' && Number.isFinite(parsed.summonTickets)
        ? Math.max(0, Math.floor(parsed.summonTickets))
        : 3,
    gachaPityCount:
      typeof parsed?.gachaPityCount === 'number' && Number.isFinite(parsed.gachaPityCount)
        ? Math.max(0, Math.floor(parsed.gachaPityCount))
        : 0,
    gachaTotalPulls:
      typeof parsed?.gachaTotalPulls === 'number' && Number.isFinite(parsed.gachaTotalPulls)
        ? Math.max(0, Math.floor(parsed.gachaTotalPulls))
        : 0,
    ownedCompanions: Array.isArray(parsed?.ownedCompanions)
      ? parsed.ownedCompanions
      : [],
    equippedCompanion: parsed?.equippedCompanion ?? null,
    companionLevels:
      parsed?.companionLevels &&
      typeof parsed.companionLevels === 'object' &&
      !Array.isArray(parsed.companionLevels)
        ? Object.fromEntries(
            Object.entries(parsed.companionLevels)
              .filter(
                ([k, v]) =>
                  typeof k === 'string' &&
                  typeof v === 'number' &&
                  Number.isFinite(v) &&
                  v >= 1
              )
              .map(([k, v]) => [k, Math.min(3, Math.max(1, Math.floor(v)))])
          )
        : {},
    clearedRoleplayScenarioIds: Array.isArray(parsed?.clearedRoleplayScenarioIds)
      ? Array.from(
          new Set(
            parsed.clearedRoleplayScenarioIds.filter(
              (id): id is string => typeof id === 'string' && id.trim().length > 0
            )
          )
        )
      : [],
    roleplaySessionsCompleted:
      typeof parsed?.roleplaySessionsCompleted === 'number' &&
      Number.isFinite(parsed.roleplaySessionsCompleted)
        ? Math.max(0, Math.floor(parsed.roleplaySessionsCompleted))
        : 0,
    gachaHistory: normalizedGachaHistory,
    discoveredItemIds: normalizedDiscoveredItemIds,
    gachaDuplicateCounts: normalizedDuplicateCounts,
    cloudSyncCode:
      typeof parsed?.cloudSyncCode === 'string' &&
      parsed.cloudSyncCode.trim().length > 0
        ? parsed.cloudSyncCode.trim().toUpperCase()
        : null,
    cloudLastSyncedAt:
      typeof parsed?.cloudLastSyncedAt === 'string'
        ? parsed.cloudLastSyncedAt
        : null,
    goalTrack: normalizeGoalTrackState(parsed?.goalTrack),
    bossRushBestClears:
      typeof parsed?.bossRushBestClears === 'number' &&
      Number.isFinite(parsed.bossRushBestClears)
        ? Math.max(0, Math.floor(parsed.bossRushBestClears))
        : 0,
    bossRushBestTurns:
      typeof parsed?.bossRushBestTurns === 'number' &&
      Number.isFinite(parsed.bossRushBestTurns) &&
      parsed.bossRushBestTurns > 0
        ? Math.floor(parsed.bossRushBestTurns)
        : null,
    bossRushLastRewardDate:
      typeof parsed?.bossRushLastRewardDate === 'string'
        ? parsed.bossRushLastRewardDate
        : null,
    pvpRating:
      typeof parsed?.pvpRating === 'number' && Number.isFinite(parsed.pvpRating)
        ? Math.max(800, Math.round(parsed.pvpRating))
        : 1000,
    pvpWins:
      typeof parsed?.pvpWins === 'number' && Number.isFinite(parsed.pvpWins)
        ? Math.max(0, Math.floor(parsed.pvpWins))
        : 0,
    likedCommunityDungeonIds: Array.isArray(parsed?.likedCommunityDungeonIds)
      ? parsed.likedCommunityDungeonIds.filter((id): id is string => typeof id === 'string')
      : [],
    raidContributedWeeks:
      parsed?.raidContributedWeeks &&
      typeof parsed.raidContributedWeeks === 'object' &&
      !Array.isArray(parsed.raidContributedWeeks)
        ? Object.fromEntries(
            Object.entries(parsed.raidContributedWeeks).filter(
              ([k, v]) =>
                typeof k === 'string' &&
                typeof v === 'number' &&
                Number.isFinite(v) &&
                v >= 0
            )
          )
        : {},
    raidClaimedWeeks: Array.isArray(parsed?.raidClaimedWeeks)
      ? parsed.raidClaimedWeeks.filter((w): w is string => typeof w === 'string')
      : [],
    activeLabyrinthRun:
      parsed?.activeLabyrinthRun &&
      typeof parsed.activeLabyrinthRun === 'object' &&
      !Array.isArray(parsed.activeLabyrinthRun) &&
      parsed.activeLabyrinthRun.floors
        ? (parsed.activeLabyrinthRun as LabyrinthRunState)
        : null,
    labyrinthClears:
      typeof parsed?.labyrinthClears === 'number' &&
      Number.isFinite(parsed.labyrinthClears)
        ? Math.max(0, Math.floor(parsed.labyrinthClears))
        : 0,
    labyrinthBestFloor:
      typeof parsed?.labyrinthBestFloor === 'number' &&
      Number.isFinite(parsed.labyrinthBestFloor)
        ? Math.max(0, Math.min(3, Math.floor(parsed.labyrinthBestFloor)))
        : 0,
    labyrinthLastRewardDate:
      typeof parsed?.labyrinthLastRewardDate === 'string'
        ? parsed.labyrinthLastRewardDate
        : null,
    guildId:
      typeof parsed?.guildId === 'string' && parsed.guildId.trim().length > 0
        ? parsed.guildId.trim()
        : null,
    guildName:
      typeof parsed?.guildName === 'string' && parsed.guildName.trim().length > 0
        ? parsed.guildName.trim()
        : null,
    guildBuffPercent:
      typeof parsed?.guildBuffPercent === 'number' &&
      Number.isFinite(parsed.guildBuffPercent)
        ? Math.max(0, Math.min(25, Math.round(parsed.guildBuffPercent)))
        : 0,
    realtimeWins:
      typeof parsed?.realtimeWins === 'number' &&
      Number.isFinite(parsed.realtimeWins)
        ? Math.max(0, Math.floor(parsed.realtimeWins))
        : 0,
    realtimeRewardDate:
      typeof parsed?.realtimeRewardDate === 'string'
        ? parsed.realtimeRewardDate
        : null,
    realtimeRewardsClaimedToday:
      typeof parsed?.realtimeRewardsClaimedToday === 'number' &&
      Number.isFinite(parsed.realtimeRewardsClaimedToday)
        ? Math.max(0, Math.min(10, Math.floor(parsed.realtimeRewardsClaimedToday)))
        : 0,
    cefrExamHistory: Array.isArray(parsed?.cefrExamHistory)
      ? parsed.cefrExamHistory
          .filter(
            (item): item is CefrExamResult =>
              Boolean(
                item &&
                  typeof item === 'object' &&
                  typeof item.certificateId === 'string' &&
                  typeof item.cefrLevel === 'string' &&
                  typeof item.overallScore === 'number' &&
                  item.skillScores &&
                  typeof item.skillScores === 'object'
              )
          )
          .slice(0, CEFR_EXAM_HISTORY_MAX)
      : [],
    preferredAuraId: normalizeAuraPreference(parsed?.preferredAuraId),
    seenUnlockMilestones: normalizeSeenUnlockMilestones(
      parsed?.seenUnlockMilestones
    ),
    fastBattleMode:
      typeof parsed?.fastBattleMode === 'boolean' ? parsed.fastBattleMode : false,
    showHotkeyHints:
      typeof parsed?.showHotkeyHints === 'boolean' ? parsed.showHotkeyHints : true,
    pronunciationStats:
      parsed?.pronunciationStats && typeof parsed.pronunciationStats === 'object'
        ? {
            sessionsCompleted:
              typeof parsed.pronunciationStats.sessionsCompleted === 'number' &&
              Number.isFinite(parsed.pronunciationStats.sessionsCompleted)
                ? Math.max(0, Math.floor(parsed.pronunciationStats.sessionsCompleted))
                : 0,
            totalScore:
              typeof parsed.pronunciationStats.totalScore === 'number' &&
              Number.isFinite(parsed.pronunciationStats.totalScore)
                ? Math.max(0, Math.round(parsed.pronunciationStats.totalScore))
                : 0,
            bestScore:
              typeof parsed.pronunciationStats.bestScore === 'number' &&
              Number.isFinite(parsed.pronunciationStats.bestScore)
                ? Math.max(0, Math.min(100, Math.round(parsed.pronunciationStats.bestScore)))
                : 0,
            lastRewardDate:
              typeof parsed.pronunciationStats.lastRewardDate === 'string'
                ? parsed.pronunciationStats.lastRewardDate
                : null,
            rewardsClaimedToday:
              typeof parsed.pronunciationStats.rewardsClaimedToday === 'number' &&
              Number.isFinite(parsed.pronunciationStats.rewardsClaimedToday)
                ? Math.max(0, Math.floor(parsed.pronunciationStats.rewardsClaimedToday))
                : 0,
          }
        : {
            sessionsCompleted: 0,
            totalScore: 0,
            bestScore: 0,
            lastRewardDate: null,
            rewardsClaimedToday: 0,
          },
    grammarDebugStats:
      parsed?.grammarDebugStats && typeof parsed.grammarDebugStats === 'object'
        ? {
            clearedScrollIds: Array.isArray(parsed.grammarDebugStats.clearedScrollIds)
              ? Array.from(
                  new Set(
                    parsed.grammarDebugStats.clearedScrollIds.filter(
                      (id): id is string => typeof id === 'string' && id.trim().length > 0
                    )
                  )
                )
              : [],
            totalFixedBugs:
              typeof parsed.grammarDebugStats.totalFixedBugs === 'number' &&
              Number.isFinite(parsed.grammarDebugStats.totalFixedBugs)
                ? Math.max(0, Math.floor(parsed.grammarDebugStats.totalFixedBugs))
                : 0,
            totalAttempts:
              typeof parsed.grammarDebugStats.totalAttempts === 'number' &&
              Number.isFinite(parsed.grammarDebugStats.totalAttempts)
                ? Math.max(0, Math.floor(parsed.grammarDebugStats.totalAttempts))
                : 0,
            categoryFixes:
              parsed.grammarDebugStats.categoryFixes &&
              typeof parsed.grammarDebugStats.categoryFixes === 'object' &&
              !Array.isArray(parsed.grammarDebugStats.categoryFixes)
                ? Object.fromEntries(
                    Object.entries(parsed.grammarDebugStats.categoryFixes)
                      .filter(
                        ([k, v]) =>
                          typeof k === 'string' &&
                          typeof v === 'number' &&
                          Number.isFinite(v) &&
                          v >= 0
                      )
                      .map(([k, v]) => [k, Math.floor(v)])
                  )
                : {},
          }
        : {
            clearedScrollIds: [],
            totalFixedBugs: 0,
            totalAttempts: 0,
            categoryFixes: {},
          },
    lexiPass: normalizeLexiPassState(parsed?.lexiPass),
    unlockedAvatarFrames: normalizedUnlockedAvatarFrames,
    equippedAvatarFrame: normalizedEquippedAvatarFrame,
    scholarEstate: normalizeScholarEstateState(parsed?.scholarEstate),
    borrowedGuildItem:
      parsed?.borrowedGuildItem &&
      typeof parsed.borrowedGuildItem === 'object' &&
      typeof parsed.borrowedGuildItem.vaultItemId === 'string' &&
      typeof parsed.borrowedGuildItem.guildId === 'string' &&
      typeof parsed.borrowedGuildItem.expiresAt === 'number' &&
      Number.isFinite(parsed.borrowedGuildItem.expiresAt) &&
      parsed.borrowedGuildItem.item &&
      typeof parsed.borrowedGuildItem.item === 'object'
        ? {
            vaultItemId: parsed.borrowedGuildItem.vaultItemId,
            guildId: parsed.borrowedGuildItem.guildId,
            expiresAt: parsed.borrowedGuildItem.expiresAt,
            item: ensureForgeFields({
              ...parsed.borrowedGuildItem.item,
              rarity: normalizeGearRarity(parsed.borrowedGuildItem.item.rarity),
            }),
          }
        : null,
    guildRaidAttackDate:
      typeof parsed?.guildRaidAttackDate === 'string'
        ? parsed.guildRaidAttackDate
        : null,
    guildRaidAttacksToday:
      typeof parsed?.guildRaidAttacksToday === 'number' &&
      Number.isFinite(parsed.guildRaidAttacksToday)
        ? Math.max(0, Math.min(10, Math.floor(parsed.guildRaidAttacksToday)))
        : 0,
    guildRaidClaimedWeeks: Array.isArray(parsed?.guildRaidClaimedWeeks)
      ? Array.from(
          new Set(
            parsed.guildRaidClaimedWeeks.filter(
              (w): w is string => typeof w === 'string' && w.trim().length > 0
            )
          )
        )
      : [],
    clearedCommunityStoryIds: Array.isArray(parsed?.clearedCommunityStoryIds)
      ? Array.from(
          new Set(
            parsed.clearedCommunityStoryIds.filter(
              (id): id is string => typeof id === 'string' && id.trim().length > 0
            )
          )
        )
      : [],
    likedCommunityStoryIds: Array.isArray(parsed?.likedCommunityStoryIds)
      ? Array.from(
          new Set(
            parsed.likedCommunityStoryIds.filter(
              (id): id is string => typeof id === 'string' && id.trim().length > 0
            )
          )
        )
      : [],
    graphicsMode:
      parsed?.graphicsMode === 'procedural' || parsed?.graphicsMode === 'spritesheet'
        ? parsed.graphicsMode
        : 'spritesheet',
    parallaxEnabled:
      typeof parsed?.parallaxEnabled === 'boolean' ? parsed.parallaxEnabled : true,
    uiLanguage:
      parsed?.uiLanguage === 'vi' || parsed?.uiLanguage === 'en'
        ? parsed.uiLanguage
        : undefined,
    studyMode:
      parsed?.studyMode === 'bilingual_vi' || parsed?.studyMode === 'academic_en'
        ? parsed.studyMode
        : parsed?.uiLanguage === 'en'
          ? 'academic_en'
          : 'bilingual_vi',
    highestStageUnlocked:
      typeof parsed?.highestStageUnlocked === 'number' &&
      Number.isFinite(parsed.highestStageUnlocked)
        ? Math.max(0, Math.floor(parsed.highestStageUnlocked))
        : undefined,
    unlockedCompanions: Array.isArray(parsed?.unlockedCompanions)
      ? Array.from(new Set(parsed.unlockedCompanions))
      : undefined,
    learnedWords: Array.isArray(parsed?.learnedWords)
      ? Array.from(
          new Set(
            parsed.learnedWords.filter(
              (w): w is string => typeof w === 'string' && w.trim().length > 0
            )
          )
        )
      : undefined,
    learningTelemetry: normalizeLearningTelemetry(parsed?.learningTelemetry, parsed),
    storyProgress: normalizeStoryProgress(parsed?.storyProgress),
  };
}

function loadHeroState(): { hero: HeroSaveState; hasSaved: boolean } {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { hero: normalizeHeroState(), hasSaved: false };
    const parsed = JSON.parse(raw) as Partial<HeroSaveState>;
    return {
      hero: normalizeHeroState(parsed),
      hasSaved: true,
    };
  } catch {
    return { hero: normalizeHeroState(), hasSaved: false };
  }
}

function loadCustomCleared(): string[] {
  try {
    const raw = localStorage.getItem(CUSTOM_CLEARED_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function AppShell() {
  const { lang, setLang, t } = useI18n();
  const isOnline = useOnlineStatus();
  const {
    state: stack,
    rootInert,
    workbenchInert,
    setRoot,
    openWorkbench,
    switchWorkbenchTab,
    closeWorkbench,
    openSubSheet,
    closeSubSheet,
  } = useScreenStack();

  const [offlineBannerDismissed, setOfflineBannerDismissed] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState<boolean>(() =>
    isFullscreenActive()
  );
  const [gamepadConnected, setGamepadConnected] = useState(false);
  const [gamepadName, setGamepadName] = useState<string | null>(null);
  const [gamepadToast, setGamepadToast] = useState<string | null>(null);
  const initial = useMemo(() => loadHeroState(), []);
  const [sfxMuted, setSfxMutedState] = useState<boolean>(() => isSfxMuted());
  const [bgmEnabledState, setBgmEnabledState] = useState<boolean>(() =>
    bgm8bit.isEnabled()
  );
  const [bgmVolumeState, setBgmVolumeState] = useState<number>(() =>
    bgm8bit.getVolume()
  );
  const [hero, setHero] = useState<HeroSaveState>(() => ({
    ...initial.hero,
    uiLanguage: initial.hero.uiLanguage ?? lang,
    studyMode:
      initial.hero.studyMode ??
      ((initial.hero.uiLanguage ?? lang) === 'en' ? 'academic_en' : 'bilingual_vi'),
    soundEnabled: !isSfxMuted(),
    bgmEnabled: bgm8bit.isEnabled(),
    bgmVolume: bgm8bit.getVolume(),
  }));

  const langInitSyncedRef = useRef(false);
  useEffect(() => {
    if (!langInitSyncedRef.current) {
      langInitSyncedRef.current = true;
      if (initial.hero.uiLanguage && initial.hero.uiLanguage !== lang) {
        setLang(initial.hero.uiLanguage);
      }
      return;
    }
    setHero((prev) =>
      prev.uiLanguage === lang ? prev : { ...prev, uiLanguage: lang }
    );
  }, [lang, setLang, initial.hero.uiLanguage]);

  const { canInstall: canInstallPwa, promptInstall: handleInstallPwa } = usePwaInstall();
  const [gemDropToast, setGemDropToast] = useState<string | null>(null);
  const [lockedFeatureToast, setLockedFeatureToast] = useState<string | null>(null);
  const [replayUnlockMilestoneId, setReplayUnlockMilestoneId] =
    useState<UnlockMilestoneId | null>(null);
  const [lastBattleGemDrop, setLastBattleGemDrop] = useState<{ labelVi: string } | null>(null);
  const [lastBattleTicketReward, setLastBattleTicketReward] = useState<{
    count: number;
    reasonVi: string;
  } | null>(null);
  const [lastBattleDiaryDrop, setLastBattleDiaryDrop] =
    useState<BattleDiaryDropResult | null>(null);
  const [endingChoiceOpen, setEndingChoiceOpen] = useState(false);
  const [hasSavedProgress, setHasSavedProgress] = useState<boolean>(
    initial.hasSaved &&
      (initial.hero.clearedNodeIds.length > 0 ||
        initial.hero.xp > 0 ||
        initial.hero.tutorialCompleted)
  );
  const [selectedChapter, setSelectedChapter] = useState<ChapterId>('meadow');
  const [activeEncounter, setActiveEncounter] = useState<EncounterNode | null>(null);
  const [towerStartHp, setTowerStartHp] = useState<number | undefined>(undefined);
  const [battleSessionKey, setBattleSessionKey] = useState(0);
  const [battleTransitionKey, setBattleTransitionKey] = useState(0);
  const prevRootRef = useRef(stack.root);
  const prevBattleSessionRef = useRef<number>(0);

  // Diamond Wipe battle transition
  useEffect(() => {
    const prevRoot = prevRootRef.current;
    const prevSession = prevBattleSessionRef.current;
    const enteringNewBattle =
      stack.root === 'battle' &&
      (prevRoot !== 'battle' || battleSessionKey !== prevSession);
    const leavingBattle = prevRoot === 'battle' && stack.root !== 'battle';

    if (enteringNewBattle || leavingBattle) {
      setBattleTransitionKey((k) => k + 1);
    }

    prevRootRef.current = stack.root;
    prevBattleSessionRef.current = battleSessionKey;
  }, [stack.root, battleSessionKey]);

  const [pendingTowerEvent, setPendingTowerEvent] = useState<{
    nextFloor: number;
    carriedHp: number;
    maxHp: number;
    event: TowerMysteryEvent;
  } | null>(null);
  const [capturedWordsList, setCapturedWordsList] = useState<
    CapturedWebWordItem[]
  >([]);
  const [capturedWordsPendingCount, setCapturedWordsPendingCount] = useState(0);
  const [capturedWordsMasteredCount, setCapturedWordsMasteredCount] = useState(0);
  const [activeLanguagePackId, setActiveLanguagePackId] = useState<string>(() =>
    getActiveLanguagePackId()
  );

  const allPackManifests = useMemo(() => listAllLanguagePackManifests(), [activeLanguagePackId]);
  const activeLanguageBadge = useMemo(() => {
    const manifest = allPackManifests.find((m) => m.id === activeLanguagePackId);
    return manifest?.badge ?? 'EN';
  }, [allPackManifests, activeLanguagePackId]);
  const activeTargetLang = useMemo(
    () => resolveActiveTargetLang(activeLanguagePackId, allPackManifests),
    [activeLanguagePackId, allPackManifests]
  );

  const [incomingClassroomCode, setIncomingClassroomCode] = useState<string | null>(null);
  const [incomingChallengeCode, setIncomingChallengeCode] = useState<string | null>(null);
  const [incomingGuildCode, setIncomingGuildCode] = useState<string | null>(null);
  const [pendingSharedDungeonCode, setPendingSharedDungeonCode] = useState<string | null>(null);

  const [achievementToastQueue, setAchievementToastQueue] = useState<
    Achievement25Definition[]
  >([]);
  const achievementsInitializedRef = useRef(false);

  const [clozeClearedIds, setClozeClearedIds] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem('lexiquest_cloze_cleared_v1');
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed.filter((x) => typeof x === 'string') : [];
    } catch {
      return [];
    }
  });
  const [fsrsStore, setFsrsStore] = useState<FsrsMemoryStore>(() =>
    loadFsrsMemoryStore()
  );
  const [parallelElo, setParallelElo] = useState<ParallelEloState>(() =>
    loadParallelEloState()
  );
  const [dailyLoopState, setDailyLoopState] = useState<DailyLoopState>(() =>
    loadDailyLoopState()
  );
  const [affixOverrides, setAffixOverrides] = useState<AffixOverrideStore>(() =>
    loadAffixOverrideStore()
  );
  const [a11yPrefs, setA11yPrefs] = useState<A11yPreferences>(() =>
    loadA11yPreferences()
  );
  const [activeBattleClarityBuff, setActiveBattleClarityBuff] = useState(false);
  const [activeCustomCutscene, setActiveCustomCutscene] = useState<{
    cutscene: CutsceneDefinition;
    onAfterClose?: () => void;
  } | null>(null);
  const [bossRushRun, setBossRushRun] = useState<{
    bossIndex: number;
    encounters: EncounterNode[];
    pickedAugmentIds: BossRushAugmentId[];
    totalTurns: number;
  } | null>(null);
  const [bossRushSummary, setBossRushSummary] =
    useState<BossRushRunSummary | null>(null);
  const [labyrinthSummary, setLabyrinthSummary] =
    useState<LabyrinthRunSummary | null>(null);
  const [activeLabyrinthBattle, setActiveLabyrinthBattle] = useState<{
    floor: 1 | 2 | 3;
    nodeId: string;
    nodeType: 'combat' | 'elite' | 'boss';
  } | null>(null);
  const [activeCutscene, setActiveCutscene] = useState<{
    id: CutsceneId;
    onAfterClose?: () => void;
  } | null>(null);
  const seenCutscenesRef = useRef<Set<CutsceneId>>(
    new Set(initial.hero.seenCutscenes ?? [])
  );
  const [quickBlitzRequest, setQuickBlitzRequest] = useState<QuickBlitzRequest | null>(null);
  const [worldBossPlayerName, setWorldBossPlayerName] = useState(() =>
    getSavedPlayerName()
  );
  const [lastWorldBossNotice, setLastWorldBossNotice] = useState<string | null>(null);
  const [lastDailyDungeonNotice, setLastDailyDungeonNotice] = useState<string | null>(null);
  const [customClearedIds, setCustomClearedIds] = useState<string[]>(() =>
    loadCustomCleared()
  );

  // Sync Escape guard for mandatory narrative overlays
  const rootInertRef = useInertRef<HTMLDivElement>(rootInert);

  const handleSelectActivePackId = useCallback((packId: string) => {
    persistActiveLanguagePackId(packId);
    setActiveLanguagePackId(packId);
  }, []);

  // Fetch Guild metadata only when online, past Landing, and linked to Cloud/Guild (avoids raw 502 on Render cold-start / guest sessions)
  useEffect(() => {
    if (!isOnline || stack.root === 'landing') return;
    const rawSyncCode = hero.cloudSyncCode ? hero.cloudSyncCode.trim().toUpperCase() : '';
    const hasCloudSyncCode = /^[A-Z0-9]{6}$/.test(rawSyncCode);
    if (!hasCloudSyncCode && !hero.guildId) return;

    const controller = new AbortController();
    const syncCode = hasCloudSyncCode
      ? rawSyncCode
      : getOrCreateCommunitySyncCode(hero.cloudSyncCode);

    fetch(resolveApiUrl(`/api/guilds/me?syncCode=${encodeURIComponent(syncCode)}`), {
      signal: controller.signal,
    })
      .then((res) => {
        const ct = res.headers.get('content-type') || '';
        return res.ok && ct.includes('application/json') ? res.json() : null;
      })
      .then((data) => {
        if (!data || data.supabaseConfigured === false) return;
        const g = data.guild;
        setHero((prev) => {
          const nextId = g?.id ?? null;
          const nextName = g?.name ?? null;
          const nextBuff = g ? Number(g.buffPercent) || 10 : 0;
          if (
            prev.guildId === nextId &&
            prev.guildName === nextName &&
            (prev.guildBuffPercent ?? 0) === nextBuff
          ) {
            return prev;
          }
          return {
            ...prev,
            guildId: nextId,
            guildName: nextName,
            guildBuffPercent: nextBuff,
          };
        });
      })
      .catch(() => {});

    return () => {
      controller.abort();
    };
  }, [hero.cloudSyncCode, hero.guildId, isOnline, stack.root]);

  // Sync Web Loot captured words count (skip while on Landing or offline to avoid cold-start noise)
  useEffect(() => {
    if (!isOnline || stack.root === 'landing') return;
    const rawCode =
      hero.cloudSyncCode ||
      (() => {
        try {
          return localStorage.getItem('lexiquest_web_catcher_code_v1');
        } catch {
          return null;
        }
      })();
    const cleanCode = rawCode ? rawCode.trim().toUpperCase() : '';
    if (!/^[A-Z0-9]{6}$/.test(cleanCode)) return;

    let cancelled = false;
    const controller = new AbortController();
    fetch(apiUrl(`/api/captured-words/${encodeURIComponent(cleanCode)}`), {
      signal: controller.signal,
    })
      .then((res) => {
        const ct = res.headers.get('content-type') || '';
        return res.ok && ct.includes('application/json') ? res.json() : null;
      })
      .then((data) => {
        if (cancelled || !data || !Array.isArray(data.words)) return;
        setCapturedWordsList(data.words as CapturedWebWordItem[]);
        setFsrsStore((prev) => {
          const res = ingestExternalConcepts(
            prev,
            (data.words as CapturedWebWordItem[]).map((w) => ({
              word: w.word,
              meaningVi: w.meaningHint || w.word,
              exampleEn: w.contextSentence || undefined,
              language: 'en',
              source: 'extension',
            })),
            'extension'
          );
          if (res.addedCount > 0) saveFsrsMemoryStore(res.nextStore);
          return res.addedCount > 0 ? res.nextStore : prev;
        });
        setCapturedWordsPendingCount(
          typeof data.pendingCount === 'number'
            ? data.pendingCount
            : data.words.length
        );
        if (typeof data.masteredCount === 'number') {
          setCapturedWordsMasteredCount(data.masteredCount);
        }
      })
      .catch(() => {});

    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [hero.cloudSyncCode, isOnline, stack.root]);

  // Preserve deep-link URL query parameters: ?classroom=XXXXXX, ?dungeon=, ?challenge=, ?guild=
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const chCode = params.get('challenge')?.trim().toUpperCase();
    const gCode = params.get('guild')?.trim().toUpperCase();
    const classroomCode = params.get('classroom')?.replace(/[\s-]+/g, '');
    const dCode = params
      .get('dungeon')
      ?.trim()
      .replace(/[\s-]+/g, '')
      .toUpperCase();

    if (classroomCode && /^[1-9]\d{5}$/.test(classroomCode)) {
      setIncomingClassroomCode(classroomCode);
      setRoot('town', false);
      openWorkbench('hall', { tab: 'classroom' });
      params.delete('classroom');
      const remainingCls = params.toString();
      window.history.replaceState(
        {},
        '',
        remainingCls
          ? `${window.location.pathname}?${remainingCls}`
          : window.location.pathname
      );
    } else if (dCode && /^[A-HJ-NP-Z2-9]{6}$/.test(dCode)) {
      setPendingSharedDungeonCode(dCode);
      setRoot('town', false);
      openWorkbench('atlas', { tab: 'campaign' });
      openSubSheet('doc_dungeon');
      params.delete('dungeon');
      const remaining = params.toString();
      window.history.replaceState(
        {},
        '',
        remaining
          ? `${window.location.pathname}?${remaining}`
          : window.location.pathname
      );
    } else if (chCode && chCode.length === 6) {
      setIncomingChallengeCode(chCode);
      setRoot('town', false);
      openWorkbench('hall', { tab: 'pvp' });
      openSubSheet('ghost_arena');
      window.history.replaceState({}, '', window.location.pathname);
    } else if (gCode && gCode.length === 6) {
      setIncomingGuildCode(gCode);
      setRoot('town', false);
      openWorkbench('hall', { tab: 'guild_raid' });
      openSubSheet('legacy_guild');
      window.history.replaceState({}, '', window.location.pathname);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const currentBgmTheme: Bgm8BitTheme =
    stack.root === 'battle' && activeEncounter
      ? activeEncounter.kind === 'boss' ||
        activeEncounter.id.startsWith('tower_floor_') ||
        activeEncounter.id.startsWith('boss_rush_') ||
        activeEncounter.id.startsWith('world_boss_')
        ? 'boss'
        : activeEncounter.chapterId
      : stack.root === 'town'
        ? 'town'
        : selectedChapter;

  useEffect(() => {
    return bgm8bit.subscribe((state) => {
      setBgmEnabledState(state.enabled);
      setBgmVolumeState(state.volume);
    });
  }, []);

  useEffect(() => {
    if (stack.root !== 'battle') {
      bgm8bit.setUrgentMode(false);
      bgm8bit.setBgmIntensity('normal');
    }
    if (stack.root === 'landing') {
      bgm8bit.stop();
      return;
    }
    bgm8bit.playTheme(currentBgmTheme);
  }, [currentBgmTheme, bgmEnabledState, bgmVolumeState, stack.root]);

  useEffect(() => {
    return () => {
      bgm8bit.setUrgentMode(false);
      bgm8bit.setBgmIntensity('normal');
      bgm8bit.stop();
    };
  }, []);

  const handleToggleHaptics = () => {
    setHero((prev) => {
      const next = !(prev.hapticsEnabled ?? true);
      if (next) triggerHaptic('tap', true);
      return { ...prev, hapticsEnabled: next };
    });
    playClick();
  };

  const handleSaveCefrResult = (result: CefrExamResult) => {
    setHero((prev) => {
      const prevHistory = prev.cefrExamHistory ?? [];
      const deduped = prevHistory.filter(
        (item) => item.certificateId !== result.certificateId
      );
      return {
        ...prev,
        cefrExamHistory: [result, ...deduped].slice(0, CEFR_EXAM_HISTORY_MAX),
      };
    });
  };

  const handleCompleteShadowingAnalysis = (payload: ShadowingCompletionPayload) => {
    setHero((prev) => {
      const prevStats = prev.pronunciationStats ?? {
        sessionsCompleted: 0,
        totalScore: 0,
        bestScore: 0,
        lastRewardDate: null,
        rewardsClaimedToday: 0,
      };
      const sameDate = prevStats.lastRewardDate === payload.dateKey;
      const prevClaimed = sameDate ? (prevStats.rewardsClaimedToday ?? 0) : 0;
      const nextClaimed = prevClaimed + (payload.rewardClaimed ? 1 : 0);

      const updated: HeroSaveState = {
        ...prev,
        gold: prev.gold + payload.goldGained,
        runeShards: prev.runeShards + payload.shardsGained,
        goalTrack: recordGoalTrackActivity(prev.goalTrack, {
          writingOrVoiceCount: 1,
        }),
        learningActivity: recordDailyLearningActivity(prev.learningActivity, {
          wordsStudied: 1,
          correctCount: payload.passed ? 1 : 0,
          wrongCount: payload.passed ? 0 : 1,
          sessionsCount: 1,
        }),
        pronunciationStats: {
          sessionsCompleted: prevStats.sessionsCompleted + 1,
          totalScore: prevStats.totalScore + payload.overallScore,
          bestScore: Math.max(prevStats.bestScore, payload.overallScore),
          lastRewardDate: payload.dateKey,
          rewardsClaimedToday: nextClaimed,
        },
      };
      return recordLexiPassProgress(updated, 'skill_practice', 1);
    });
  };

  const handleCompleteScrollDebug = (payload: ScrollDebugCompletionPayload) => {
    setHero((prev) => {
      const prevStats = prev.grammarDebugStats ?? {
        clearedScrollIds: [],
        totalFixedBugs: 0,
        totalAttempts: 0,
        categoryFixes: {},
      };
      const nextCleared = Array.from(
        new Set([...prevStats.clearedScrollIds, payload.scrollId])
      );
      const nextCategoryFixes: Record<string, number> = {
        ...prevStats.categoryFixes,
      };
      for (const [cat, count] of Object.entries(payload.categoryFixes)) {
        if (typeof count === 'number' && count > 0) {
          nextCategoryFixes[cat] = (nextCategoryFixes[cat] ?? 0) + count;
        }
      }
      const updated: HeroSaveState = {
        ...prev,
        gold: prev.gold + payload.goldGained,
        runeShards: prev.runeShards + payload.shardsGained,
        goalTrack: recordGoalTrackActivity(prev.goalTrack, {
          reviewOrAiDungeonCount: 1,
        }),
        learningActivity: recordDailyLearningActivity(prev.learningActivity, {
          wordsStudied: payload.fixedBugs,
          correctCount: payload.fixedBugs,
          wrongCount: Math.max(0, payload.totalAttempts - payload.fixedBugs),
          sessionsCount: 1,
        }),
        grammarDebugStats: {
          clearedScrollIds: nextCleared,
          totalFixedBugs: prevStats.totalFixedBugs + payload.fixedBugs,
          totalAttempts: prevStats.totalAttempts + payload.totalAttempts,
          categoryFixes: nextCategoryFixes,
        },
      };
      return recordLexiPassProgress(
        recordLexiPassProgress(updated, 'skill_practice', 1),
        'scroll_debug',
        1
      );
    });
  };

  const handleSelectPreferredAura = (pref: AuraPreference) => {
    playClick();
    setHero((prev) => ({
      ...prev,
      preferredAuraId: pref,
    }));
  };

  useEffect(() => {
    return subscribeSfxState(({ muted }) => {
      setSfxMutedState(muted);
      setHero((prev) =>
        prev.soundEnabled === !muted ? prev : { ...prev, soundEnabled: !muted }
      );
    });
  }, []);

  const handleToggleSfxMute = () => {
    const nextMuted = !sfxMuted;
    setSfxMuted(nextMuted);
    setSfxMutedState(nextMuted);
    updateAudioMixerSettings({ sfxVolume: nextMuted ? 0 : 0.8 });
    setHero((prev) => ({ ...prev, soundEnabled: !nextMuted }));
    if (!nextMuted) playClick();
  };

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(hero));
    } catch {
      // Ignore storage quota issues cleanly
    }
  }, [hero]);

  useEffect(() => {
    try {
      localStorage.setItem(CUSTOM_CLEARED_KEY, JSON.stringify(customClearedIds));
    } catch {
      // Ignore storage quota issues cleanly
    }
  }, [customClearedIds]);

  useEffect(() => {
    if (isOnline) setOfflineBannerDismissed(false);
  }, [isOnline]);

  useEffect(() => {
    return subscribeAudioMixer(() => {});
  }, []);

  const handleToggleFullscreen = useCallback(() => {
    void toggleFullscreen().then((next) => {
      setIsFullscreen(next);
    });
  }, []);

  const handleSaveRestored = useCallback(() => {
    const reloaded = loadHeroState();
    setHero(reloaded.hero);
    setHasSavedProgress(
      reloaded.hasSaved &&
        (reloaded.hero.clearedNodeIds.length > 0 ||
          reloaded.hero.xp > 0 ||
          reloaded.hero.tutorialCompleted)
    );
    setCustomClearedIds(loadCustomCleared());
    setActiveLanguagePackId(getActiveLanguagePackId());
    setFsrsStore(loadFsrsMemoryStore());
    setParallelElo(loadParallelEloState());
    setDailyLoopState(loadDailyLoopState());
    setAffixOverrides(loadAffixOverrideStore());
    const reloadedA11y = loadA11yPreferences();
    setA11yPrefs(reloadedA11y);
    applyA11yPreferencesToDocument(reloadedA11y);
    setSfxMutedState(isSfxMuted());
    setBgmEnabledState(bgm8bit.isEnabled());
    setBgmVolumeState(bgm8bit.getVolume());

    try {
      const savedLang = localStorage.getItem(LANG_STORAGE_KEY);
      if (savedLang === 'vi' || savedLang === 'en') {
        setLang(savedLang);
      }
    } catch {
      // Ignore storage access issues cleanly
    }
  }, [setLang]);

  const handleUpdateA11yPrefs = useCallback(
    (patch: Partial<A11yPreferences>) => {
      setA11yPrefs((prev) => {
        const saved = saveA11yPreferences({ ...prev, ...patch });
        applyA11yPreferencesToDocument(saved);
        return saved;
      });
    },
    []
  );

  useEffect(() => {
    applyA11yPreferencesToDocument(a11yPrefs);
    if (
      a11yPrefs.reducedMotion !== 'system' ||
      typeof window === 'undefined' ||
      typeof window.matchMedia !== 'function'
    ) {
      return;
    }
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onChange = () => applyA11yPreferencesToDocument(a11yPrefs);
    if (typeof mq.addEventListener === 'function') {
      mq.addEventListener('change', onChange);
      return () => mq.removeEventListener('change', onChange);
    }
    return undefined;
  }, [a11yPrefs]);

  // Global keyboard shortcuts: F11 (fullscreen), Ctrl+K / Cmd+K & M (Quick Travel)
  useEffect(() => {
    if (typeof document === 'undefined' || typeof window === 'undefined') {
      return;
    }
    const handleFullscreenChange = () => {
      setIsFullscreen(isFullscreenActive());
    };
    const handleGlobalKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'F11') {
        event.preventDefault();
        handleToggleFullscreen();
        return;
      }

      if (
        stack.root === 'town' &&
        !activeCutscene &&
        !activeCustomCutscene &&
        !endingChoiceOpen &&
        !pendingTowerEvent
      ) {
        const isCmdK =
          (event.ctrlKey || event.metaKey) &&
          event.key.toLowerCase() === 'k';
        if (isCmdK) {
          event.preventDefault();
          if (stack.subSheet?.id === 'quick_travel') {
            closeSubSheet();
          } else {
            openSubSheet('quick_travel', {
              returnFocusKey: 'topbar-quick-travel-btn',
            });
          }
          return;
        }

        if (
          !event.ctrlKey &&
          !event.metaKey &&
          !event.altKey &&
          event.key.toLowerCase() === 'm' &&
          !isTypingTarget(event.target)
        ) {
          event.preventDefault();
          if (stack.subSheet?.id !== 'quick_travel') {
            openSubSheet('quick_travel', {
              returnFocusKey: 'topbar-quick-travel-btn',
            });
          }
        }
      }
    };
    document.addEventListener('fullscreenchange', handleFullscreenChange);
    document.addEventListener('webkitfullscreenchange', handleFullscreenChange);
    window.addEventListener('keydown', handleGlobalKeyDown);
    return () => {
      document.removeEventListener('fullscreenchange', handleFullscreenChange);
      document.removeEventListener('webkitfullscreenchange', handleFullscreenChange);
      window.removeEventListener('keydown', handleGlobalKeyDown);
    };
  }, [
    handleToggleFullscreen,
    stack.root,
    stack.subSheet?.id,
    activeCutscene,
    activeCustomCutscene,
    endingChoiceOpen,
    pendingTowerEvent,
    openSubSheet,
    closeSubSheet,
  ]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const syncExistingPads = () => {
      if (typeof navigator !== 'undefined' && typeof navigator.getGamepads === 'function') {
        const pads = Array.from(navigator.getGamepads() ?? []).filter(
          (p): p is Gamepad => Boolean(p && p.connected)
        );
        if (pads.length > 0) {
          setGamepadConnected(true);
          setGamepadName(pads[0].id || 'Gamepad');
        }
      }
    };
    const handleConnected = (event: GamepadEvent) => {
      const name = event.gamepad?.id || 'Gamepad';
      setGamepadConnected(true);
      setGamepadName(name);
      setGamepadToast(t('gamepad.toastConnected', { name }));
    };
    const handleDisconnected = () => {
      const remaining =
        typeof navigator !== 'undefined' && typeof navigator.getGamepads === 'function'
          ? Array.from(navigator.getGamepads() ?? []).filter(
              (p): p is Gamepad => Boolean(p && p.connected)
            )
          : [];
      if (remaining.length > 0) {
        setGamepadConnected(true);
        setGamepadName(remaining[0].id || 'Gamepad');
      } else {
        setGamepadConnected(false);
        setGamepadName(null);
        setGamepadToast(t('gamepad.toastDisconnected'));
      }
    };
    syncExistingPads();
    window.addEventListener('gamepadconnected', handleConnected);
    window.addEventListener('gamepaddisconnected', handleDisconnected);
    return () => {
      window.removeEventListener('gamepadconnected', handleConnected);
      window.removeEventListener('gamepaddisconnected', handleDisconnected);
    };
  }, [t]);

  useEffect(() => {
    if (!gamepadToast) return;
    const timer = window.setTimeout(() => setGamepadToast(null), 3500);
    return () => window.clearTimeout(timer);
  }, [gamepadToast]);

  useEffect(() => {
    return installIframeGuards({
      onUnlockAudio: () => {
        unlockAudioContext();
        bgm8bit.unlockAudio();
      },
    });
  }, []);

  useEffect(() => {
    if (!gemDropToast) return;
    const timer = window.setTimeout(() => setGemDropToast(null), 4000);
    return () => window.clearTimeout(timer);
  }, [gemDropToast]);

  useEffect(() => {
    if (!lockedFeatureToast) return;
    const timer = window.setTimeout(() => setLockedFeatureToast(null), 3800);
    return () => window.clearTimeout(timer);
  }, [lockedFeatureToast]);

  const handleLockedFeatureClick = (status: FeatureUnlockStatus) => {
    playClick();
    setLockedFeatureToast(status.guideMessageVi);
  };

  const handleAcceptUnlockCeremony = (milestoneId: UnlockMilestoneId, isReplay: boolean) => {
    if (isReplay) {
      setReplayUnlockMilestoneId(null);
      return;
    }
    setHero((prev) => ({
      ...prev,
      seenUnlockMilestones: normalizeSeenUnlockMilestones([
        ...(prev.seenUnlockMilestones ?? []),
        milestoneId,
      ]),
    }));
  };

  const handleToggleFastBattleMode = () => {
    playClick();
    setHero((prev) => ({ ...prev, fastBattleMode: !prev.fastBattleMode }));
  };

  // Auto-evaluate 25 Achievements
  useEffect(() => {
    const evalResult = evaluateAchievements(hero);
    if (evalResult.newlyUnlockedIds.length === 0) {
      if (!achievementsInitializedRef.current) {
        achievementsInitializedRef.current = true;
      }
      return;
    }

    const isFirstSync = !achievementsInitializedRef.current;
    achievementsInitializedRef.current = true;

    setHero((prev) => {
      const merged = normalizeAchievementIdList([
        ...(prev.unlockedAchievementIds ?? []),
        ...evalResult.newlyUnlockedIds,
      ]);
      if (merged.length === (prev.unlockedAchievementIds ?? []).length) {
        return prev;
      }
      return { ...prev, unlockedAchievementIds: merged };
    });

    if (!isFirstSync) {
      playLevelUp();
      const newlyUnlockedDefs = evalResult.newlyUnlockedIds
        .map((id) => getAchievementById(id))
        .filter((item): item is Achievement25Definition => Boolean(item));
      if (newlyUnlockedDefs.length > 0) {
        setAchievementToastQueue((prev) => {
          const existingIds = new Set(prev.map((a) => a.id));
          const toAppend = newlyUnlockedDefs.filter((a) => !existingIds.has(a.id));
          return toAppend.length > 0 ? [...prev, ...toAppend] : prev;
        });
      }
    }
  }, [hero]);

  const activeAchievementToast = achievementToastQueue[0] ?? null;

  useEffect(() => {
    if (!activeAchievementToast) return;
    const timer = window.setTimeout(() => {
      setAchievementToastQueue((prev) => prev.slice(1));
    }, 4000);
    return () => window.clearTimeout(timer);
  }, [activeAchievementToast]);

  const handleStartTowerFloor = (floor: number, resetRun = false) => {
    playClick();
    if (resetRun) {
      setHero((prev) => ({
        ...prev,
        towerRunAugments: [],
        towerCurrentFloor: 0,
      }));
    }
    setLastBattleGemDrop(null);
    setLastBattleTicketReward(null);
    setLastBattleDiaryDrop(null);
    setTowerStartHp(undefined);
    setActiveEncounter(buildTowerEncounter(floor, ENCOUNTERS));
    setBattleSessionKey((k) => k + 1);
    setRoot('battle');
  };

  const handleAdvanceTowerFloor = (
    nextFloor: number,
    pickedAugmentId: string,
    carriedHp: number
  ) => {
    sfx.augmentPick(hero.soundEnabled);
    const clearedFloor = nextFloor - 1;
    const nextAugments = [...(hero.towerRunAugments ?? []), pickedAugmentId];

    setHero((prev) => ({
      ...prev,
      towerRunAugments: nextAugments,
      towerCurrentFloor: clearedFloor,
    }));

    if (shouldTriggerTowerEvent(clearedFloor)) {
      const nextStats = computeHeroStats(hero, nextAugments);
      setPendingTowerEvent({
        nextFloor,
        carriedHp: Math.min(nextStats.maxHp, carriedHp),
        maxHp: nextStats.maxHp,
        event: rollTowerMysteryEvent(clearedFloor, nextAugments),
      });
      setActiveEncounter(null);
      setRoot('town');
      return;
    }

    setLastBattleGemDrop(null);
    setLastBattleTicketReward(null);
    setLastBattleDiaryDrop(null);
    setTowerStartHp(carriedHp);
    setActiveEncounter(buildTowerEncounter(nextFloor, ENCOUNTERS));
    setBattleSessionKey((k) => k + 1);
    setRoot('battle');
  };

  const handleCompleteTowerEvent = (res: TowerEventResolution) => {
    playClick();
    setHero((prev) => ({
      ...prev,
      gold: Math.max(0, prev.gold + res.goldDelta),
      runeShards: Math.max(0, prev.runeShards + res.shardsDelta),
      hintScrolls: Math.max(0, prev.hintScrolls + res.scrollsDelta),
      towerRunAugments: res.gainedAugmentId
        ? [...(prev.towerRunAugments ?? []), res.gainedAugmentId]
        : prev.towerRunAugments,
    }));
    setPendingTowerEvent(null);
    setLastBattleGemDrop(null);
    setLastBattleTicketReward(null);
    setLastBattleDiaryDrop(null);
    setTowerStartHp(res.finalHp);
    setActiveEncounter(buildTowerEncounter(res.nextFloor, ENCOUNTERS));
    setBattleSessionKey((k) => k + 1);
    setRoot('battle');
  };

  const handleStartBossRush = () => {
    sfx.heavyCharge(hero.soundEnabled);
    const encounters = buildBossRushEncounters(ENCOUNTERS);
    setBossRushSummary(null);
    setBossRushRun({
      bossIndex: 0,
      encounters,
      pickedAugmentIds: [],
      totalTurns: 0,
    });
    setLastBattleGemDrop(null);
    setLastBattleTicketReward(null);
    setLastBattleDiaryDrop(null);
    setTowerStartHp(undefined);
    setActiveEncounter(encounters[0]);
    setBattleSessionKey((k) => k + 1);
    setRoot('battle');
  };

  const handleAdvanceBossRush = (
    pickedAugmentId: BossRushAugmentId,
    carriedHp: number,
    turnsUsed: number
  ) => {
    if (!bossRushRun) return;
    sfx.augmentPick(hero.soundEnabled);
    const nextIndex = bossRushRun.bossIndex + 1;
    const nextBoss = bossRushRun.encounters[nextIndex];
    if (!nextBoss) return;
    setBossRushRun({
      ...bossRushRun,
      bossIndex: nextIndex,
      pickedAugmentIds: [...bossRushRun.pickedAugmentIds, pickedAugmentId],
      totalTurns: bossRushRun.totalTurns + turnsUsed,
    });
    setLastBattleGemDrop(null);
    setLastBattleTicketReward(null);
    setLastBattleDiaryDrop(null);
    setTowerStartHp(carriedHp);
    setActiveEncounter(nextBoss);
    setBattleSessionKey((k) => k + 1);
    setRoot('battle');
  };

  const handleFinishBossRush = (
    victory: boolean,
    bossesCleared: number,
    turnsUsed: number
  ) => {
    const todayKey = getLocalDateKey();
    const totalTurns = (bossRushRun?.totalTurns ?? 0) + turnsUsed;
    const pickedAugmentIds = bossRushRun?.pickedAugmentIds ?? [];
    const rewards = calculateBossRushRewards({
      bossesDefeated: bossesCleared,
      alreadyClaimedFullToday: hero.bossRushLastRewardDate === todayKey,
    });
    const isFullClear = victory && bossesCleared >= 3;
    const isNewBestTurns =
      isFullClear &&
      (hero.bossRushBestTurns === null ||
        hero.bossRushBestTurns === undefined ||
        totalTurns < hero.bossRushBestTurns);

    if (isFullClear) playLevelUp();
    else playClick();

    setHero((prev) => ({
      ...prev,
      gold: prev.gold + rewards.gold,
      runeShards: prev.runeShards + rewards.runeShards,
      summonTickets: (prev.summonTickets ?? 0) + rewards.summonTickets,
      bossRushBestClears: isFullClear
        ? (prev.bossRushBestClears ?? 0) + 1
        : prev.bossRushBestClears ?? 0,
      bossRushBestTurns: isFullClear
        ? prev.bossRushBestTurns
          ? Math.min(prev.bossRushBestTurns, totalTurns)
          : totalTurns
        : prev.bossRushBestTurns ?? null,
      bossRushLastRewardDate: isFullClear
        ? todayKey
        : prev.bossRushLastRewardDate ?? null,
    }));

    setBossRushRun(null);
    setActiveEncounter(null);
    setTowerStartHp(undefined);
    setBossRushSummary({
      victory: isFullClear,
      bossesDefeated: bossesCleared,
      totalTurns,
      pickedAugmentIds,
      rewards,
      isNewBestTurns,
    });
    setRoot('town', false);
    openWorkbench('atlas', { tab: 'boss_rush' });
  };

  const handleStartNewLabyrinthRun = () => {
    const freshRun = createLabyrinthRun(hero);
    setLabyrinthSummary(null);
    setHero((prev) => ({
      ...prev,
      activeLabyrinthRun: freshRun,
      labyrinthBestFloor: Math.max(prev.labyrinthBestFloor ?? 0, 1),
    }));
  };

  const handleUpdateLabyrinthRun = (nextRun: LabyrinthRunState) => {
    setHero((prev) => ({
      ...prev,
      activeLabyrinthRun: nextRun,
      labyrinthBestFloor: Math.max(prev.labyrinthBestFloor ?? 0, nextRun.floor),
    }));
  };

  const handleEnterLabyrinthCombat = (
    runWithCurrentNode: LabyrinthRunState,
    node: LabyrinthNode
  ) => {
    if (node.type !== 'combat' && node.type !== 'elite' && node.type !== 'boss') {
      return;
    }
    const encounterSeed =
      runWithCurrentNode.seed +
      runWithCurrentNode.floor * 313 +
      node.row * 43 +
      node.col * 17;
    const labEncounter = buildLabyrinthEncounter(
      runWithCurrentNode.floor,
      node.type,
      encounterSeed,
      ENCOUNTERS
    );
    setHero((prev) => ({ ...prev, activeLabyrinthRun: runWithCurrentNode }));
    setBossRushRun(null);
    setLastBattleGemDrop(null);
    setLastBattleTicketReward(null);
    setLastBattleDiaryDrop(null);
    setActiveLabyrinthBattle({
      floor: runWithCurrentNode.floor,
      nodeId: node.id,
      nodeType: node.type,
    });
    setTowerStartHp(runWithCurrentNode.currentHp);
    setActiveEncounter(labEncounter);
    setBattleSessionKey((k) => k + 1);
    setRoot('battle');
  };

  const handleFinishLabyrinthBattle = (result: {
    victory: boolean;
    remainingHp: number;
    reviveUsed: boolean;
  }) => {
    const run = hero.activeLabyrinthRun;
    const battleInfo = activeLabyrinthBattle;
    setActiveLabyrinthBattle(null);
    setActiveEncounter(null);
    setTowerStartHp(undefined);

    if (!run || !battleInfo) {
      setRoot('town', false);
      openWorkbench('atlas', { tab: 'labyrinth' });
      return;
    }

    const todayKey = getLocalDateKey();
    if (!result.victory) {
      const rewards = calculateLabyrinthMetaRewards(
        run,
        false,
        todayKey,
        hero.labyrinthLastRewardDate
      );
      setHero((prev) => ({
        ...prev,
        gold: prev.gold + rewards.gold,
        runeShards: prev.runeShards + rewards.runeShards,
        labyrinthBestFloor: Math.max(prev.labyrinthBestFloor ?? 0, run.floor),
        activeLabyrinthRun: null,
      }));
      setLabyrinthSummary({
        clearedAll: false,
        rewards,
        relicsCount: run.relics.length,
        cursesCount: run.curses.length,
      });
      setRoot('town', false);
      openWorkbench('atlas', { tab: 'labyrinth' });
      return;
    }

    const mods = computeLabyrinthModifiers(run);
    const effectiveMaxHp = getEffectiveLabyrinthMaxHp(run);
    const postBattleHeal = Math.round(effectiveMaxHp * mods.postBattleHealPercent);
    const goldEarned = calculateLabyrinthRoomGold(run.floor, battleInfo.nodeType, run);

    const completedRun = markLabyrinthNodeCompleted(
      {
        ...run,
        reviveUsed: run.reviveUsed || result.reviveUsed,
        currentHp: Math.max(
          1,
          Math.min(effectiveMaxHp, result.remainingHp + postBattleHeal)
        ),
        labyrinthGold: run.labyrinthGold + goldEarned,
      },
      battleInfo.nodeId
    );

    if (battleInfo.nodeType === 'boss' && run.floor === 3) {
      const rewards = calculateLabyrinthMetaRewards(
        completedRun,
        true,
        todayKey,
        hero.labyrinthLastRewardDate
      );
      playLevelUp();
      setHero((prev) => {
        const updated: HeroSaveState = {
          ...prev,
          gold: prev.gold + rewards.gold,
          runeShards: prev.runeShards + rewards.runeShards,
          summonTickets: (prev.summonTickets ?? 0) + rewards.summonTickets,
          labyrinthClears: (prev.labyrinthClears ?? 0) + 1,
          labyrinthBestFloor: 3,
          labyrinthLastRewardDate: todayKey,
          activeLabyrinthRun: null,
        };
        return recordLexiPassProgress(
          recordLexiPassProgress(grantBattleArcaneDew(updated, 1), 'battle_win', 1),
          'labyrinth_floor',
          1
        );
      });
      setLabyrinthSummary({
        clearedAll: true,
        rewards,
        relicsCount: completedRun.relics.length,
        cursesCount: completedRun.curses.length,
      });
      setRoot('town', false);
      openWorkbench('atlas', { tab: 'labyrinth' });
      return;
    }

    if (battleInfo.nodeType === 'boss' && run.floor < 3) {
      const nextFloor = (run.floor + 1) as 2 | 3;
      const floorHeal = Math.round(effectiveMaxHp * 0.25);
      const rewardRelics = rollRelicChoices(
        completedRun,
        3,
        completedRun.seed + nextFloor * 557 + completedRun.clearedRoomsCount * 19
      ).map((r) => r.id);
      const nextFloorRun: LabyrinthRunState = {
        ...completedRun,
        floor: nextFloor,
        currentNodeId: null,
        currentNodeCompleted: true,
        currentHp: Math.min(effectiveMaxHp, completedRun.currentHp + floorHeal),
        pendingRewardRelicIds: rewardRelics,
      };
      playLevelUp();
      setHero((prev) => {
        const updated: HeroSaveState = {
          ...prev,
          activeLabyrinthRun: nextFloorRun,
          labyrinthBestFloor: Math.max(prev.labyrinthBestFloor ?? 0, nextFloor),
        };
        return recordLexiPassProgress(
          recordLexiPassProgress(grantBattleArcaneDew(updated, 1), 'battle_win', 1),
          'labyrinth_floor',
          1
        );
      });
      setRoot('town', false);
      openWorkbench('atlas', { tab: 'labyrinth' });
      return;
    }

    const rewardRelics = rollRelicChoices(
      completedRun,
      3,
      completedRun.seed + completedRun.floor * 419 + completedRun.clearedRoomsCount * 67
    ).map((r) => r.id);
    setHero((prev) => {
      const updated: HeroSaveState = {
        ...prev,
        activeLabyrinthRun: { ...completedRun, pendingRewardRelicIds: rewardRelics },
      };
      return recordLexiPassProgress(grantBattleArcaneDew(updated, 1), 'battle_win', 1);
    });
    setRoot('town', false);
    openWorkbench('atlas', { tab: 'labyrinth' });
  };

  const handleAbandonLabyrinthRun = () => {
    const run = hero.activeLabyrinthRun;
    if (!run) return;
    if (hero.cursedQueue.length > 0) {
      setFsrsStore((prev) => {
        const res = crystallizeDarkSeeds(
          prev,
          hero.cursedQueue.slice(0, 5).map((c) => ({
            word: c.word,
            meaningVi: c.meaningVi,
            language: 'en',
            source: 'maze',
          }))
        );
        if (res.crystallizedIds.length > 0) saveFsrsMemoryStore(res.nextStore);
        return res.nextStore;
      });
    }
    const todayKey = getLocalDateKey();
    const rewards = calculateLabyrinthMetaRewards(
      run,
      false,
      todayKey,
      hero.labyrinthLastRewardDate
    );
    playClick();
    setHero((prev) => ({
      ...prev,
      gold: prev.gold + rewards.gold,
      runeShards: prev.runeShards + rewards.runeShards,
      labyrinthBestFloor: Math.max(prev.labyrinthBestFloor ?? 0, run.floor),
      activeLabyrinthRun: null,
    }));
    setLabyrinthSummary({
      clearedAll: false,
      abandoned: true,
      rewards,
      relicsCount: run.relics.length,
      cursesCount: run.curses.length,
    });
  };

  const handleSelectGoalTrack = (trackId: GoalTrackId) => {
    setHero((prev) => ({
      ...prev,
      goalTrack: createGoalTrackState(trackId, getLocalDateKey(), prev.goalTrack),
    }));
  };

  const handleClaimGoalTrackDaily = () => {
    setHero((prev) => {
      if (!prev.goalTrack) return prev;
      const res = claimGoalTrackDailyReward(prev.goalTrack, getLocalDateKey());
      if (!res.claimed) return prev;
      return { ...prev, gold: prev.gold + res.goldReward, goalTrack: res.nextState };
    });
  };

  const handleClaimGoalTrackMilestone = (milestoneDay: number) => {
    setHero((prev) => {
      if (!prev.goalTrack) return prev;
      const res = claimGoalTrackMilestone(prev.goalTrack, milestoneDay);
      if (!res.claimed) return prev;
      return {
        ...prev,
        summonTickets: (prev.summonTickets ?? 0) + res.summonTicketsReward,
        runeShards: prev.runeShards + res.runeShardsReward,
        goalTrack: res.nextState,
      };
    });
  };

  const handleStartWorldBossRaid = (playerName: string) => {
    sfx.heavyCharge(hero.soundEnabled);
    setWorldBossPlayerName(playerName);
    setLastWorldBossNotice(null);
    setLastBattleGemDrop(null);
    setLastBattleTicketReward(null);
    setLastBattleDiaryDrop(null);
    setTowerStartHp(undefined);
    setActiveEncounter(buildWorldBossEncounter(ENCOUNTERS));
    setBattleSessionKey((k) => k + 1);
    setRoot('battle');
  };

  const handleArenaReward = (gold: number, xp: number) => {
    if (hero.guildCode && xp > 0) {
      contributeGuildXp(
        hero.guildCode,
        getSavedPlayerName() || `HiệpSĩ_Lv${hero.level}`,
        hero.level,
        xp
      ).catch(() => {});
    }
    setHero((prev) => {
      let nextLevel = prev.level;
      let nextXp = prev.xp + xp;
      let nextXpToNext = prev.xpToNext;
      let leveledUp = false;
      while (nextXp >= nextXpToNext) {
        nextXp -= nextXpToNext;
        nextLevel += 1;
        nextXpToNext = Math.round(nextXpToNext * 1.35);
        leveledUp = true;
      }
      if (leveledUp) playLevelUp();
      return { ...prev, level: nextLevel, xp: nextXp, xpToNext: nextXpToNext, gold: prev.gold + gold };
    });
  };

  const handleGuildChanged = (guildCode: string | null) => {
    playLevelUp();
    setHero((prev) => ({ ...prev, guildCode }));
  };

  const handleClaimGuildChest = (weekKey: string, tier: GuildChestTier) => {
    sfx.lootDrop(hero.soundEnabled);
    setHero((prev) => {
      const prevClaims = prev.guildChestClaims ?? {};
      const weekList = prevClaims[weekKey] ?? [];
      if (weekList.includes(tier.id)) return prev;
      return {
        ...prev,
        gold: prev.gold + tier.rewardGold,
        runeShards: prev.runeShards + tier.rewardShards,
        guildChestClaims: { ...prevClaims, [weekKey]: [...weekList, tier.id] },
      };
    });
  };

  const handleTavernPurchaseOrReward = (
    goldDelta: number,
    shardsDelta: number,
    scrollsDelta: number
  ) => {
    sfx.lootDrop(hero.soundEnabled);
    setHero((prev) => ({
      ...prev,
      gold: Math.max(0, prev.gold + goldDelta),
      runeShards: Math.max(0, prev.runeShards + shardsDelta),
      hintScrolls: Math.max(0, prev.hintScrolls + scrollsDelta),
    }));
  };

  const handleCompleteRoleplaySession = (payload: RoleplayCompletionPayload) => {
    setHero((prev) => {
      const prevCleared = prev.clearedRoleplayScenarioIds ?? [];
      const nextCleared =
        payload.passed && !prevCleared.includes(payload.scenarioId)
          ? [...prevCleared, payload.scenarioId]
          : prevCleared;
      const updated: HeroSaveState = {
        ...prev,
        gold: prev.gold + payload.goldGained,
        runeShards: prev.runeShards + payload.shardsGained,
        summonTickets: (prev.summonTickets ?? 0) + payload.ticketsGained,
        clearedRoleplayScenarioIds: nextCleared,
        roleplaySessionsCompleted: (prev.roleplaySessionsCompleted ?? 0) + 1,
        learningTelemetry: recordLearningActivity(prev.learningTelemetry, {
          skill: 'speaking',
          score: payload.totalScore,
          units: 5,
          incrementRoleplayCompleted: true,
        }),
      };
      return recordLexiPassProgress(updated, 'roleplay_clear', 1);
    });
    if (payload.ticketsGained > 0) {
      setGemDropToast(
        `Vượt kịch bản Quán Trọ AI lần đầu: +${payload.goldGained}V, +${payload.shardsGained} Mảnh & +${payload.ticketsGained} Cuộn Triệu Hồi!`
      );
    }
  };

  const handleCompleteRoleplayDuel = (payload: RoleplayDuelCompletionPayload) => {
    setHasSavedProgress(true);
    setDailyLoopState((prev) => {
      const res = recordDailyLoopActivity(prev, 'ai_or_extension');
      saveDailyLoopState(res.nextState);
      return res.nextState;
    });
    setHero((prev) => {
      let nextLevel = prev.level;
      let nextXp = prev.xp + payload.xpGained;
      let nextXpToNext = prev.xpToNext;
      while (nextXp >= nextXpToNext) {
        nextXp -= nextXpToNext;
        nextLevel += 1;
        nextXpToNext = Math.round(nextXpToNext * 1.35);
      }
      const prevCleared = prev.clearedRoleplayScenarioIds ?? [];
      const nextCleared =
        payload.averageScore >= 55 && !prevCleared.includes(payload.scenarioId)
          ? [...prevCleared, payload.scenarioId]
          : prevCleared;
      const updated: HeroSaveState = {
        ...prev,
        level: nextLevel,
        xp: nextXp,
        xpToNext: nextXpToNext,
        gold: prev.gold + payload.goldGained,
        clearedRoleplayScenarioIds: nextCleared,
        roleplaySessionsCompleted: (prev.roleplaySessionsCompleted ?? 0) + 1,
        telemetry: {
          ...prev.telemetry,
          speaking: {
            correct:
              (prev.telemetry.speaking?.correct ?? 0) +
              (payload.averageScore >= 60 ? payload.turnsPlayed : Math.floor(payload.turnsPlayed / 2)),
            total: (prev.telemetry.speaking?.total ?? 0) + payload.turnsPlayed,
          },
        },
        learningActivity: recordDailyLearningActivity(prev.learningActivity, {
          wordsStudied: payload.turnsPlayed,
          correctCount: payload.averageScore >= 60 ? payload.turnsPlayed : 1,
          wrongCount: payload.averageScore >= 60 ? 0 : 1,
          sessionsCount: 1,
        }),
        learningTelemetry: recordLearningActivity(prev.learningTelemetry, {
          skill: 'speaking',
          score: payload.averageScore,
          units: payload.turnsPlayed,
          incrementRoleplayCompleted: true,
        }),
      };
      return recordLexiPassProgress(updated, 'roleplay_clear', 1);
    });
  };

  const handleSelectCompanion = (companionId: LegacyCompanionId) => {
    playLevelUp();
    setHero((prev) => ({ ...prev, companionId }));
  };

  const handleEquipGachaCompanion = (companionId: CompanionId | null) => {
    setHero((prev) => ({
      ...prev,
      equippedCompanion:
        companionId && (prev.ownedCompanions ?? []).includes(companionId)
          ? companionId
          : null,
    }));
  };

  const handleClaimAchievement = (achievementId: string) => {
    setHero((prev) => {
      const result = claimAchievementReward(prev, achievementId);
      if (!result.claimed) return prev;
      playLevelUp();
      return result.hero;
    });
  };

  const handleClaimAllAchievements = () => {
    setHero((prev) => {
      const result = claimAllAchievementRewards(prev);
      if (result.claimedIds.length === 0) return prev;
      playLevelUp();
      return result.hero;
    });
  };

  const handleToggleBadge = (achievementId: string) => {
    playClick();
    setHero((prev) => {
      const result = toggleEquippedBadge(prev, achievementId);
      return result.changed ? result.hero : prev;
    });
  };

  const handleClaimDailyQuest = (quest: DailyQuestDef) => {
    setHero((prev) => {
      const daily = ensureDailyState(prev);
      if (daily.claimedIds.includes(quest.id)) return prev;
      return {
        ...prev,
        gold: prev.gold + quest.rewardGold,
        runeShards: prev.runeShards + quest.rewardShards,
        hintScrolls: prev.hintScrolls + quest.rewardScrolls,
        dailyState: { ...daily, claimedIds: [...daily.claimedIds, quest.id] },
      };
    });
  };

  const handleReviewSrsWord = (wordKey: string, rating: SrsRating) => {
    setHero((prev) => {
      const entry = prev.lexicon[wordKey];
      if (!entry) return prev;
      const daily = ensureDailyState(prev);
      const nextSrs = calculateNextSrs(entry.srs, rating);
      const isCorrect = rating !== 'again';
      return {
        ...prev,
        gold: prev.gold + (isCorrect ? 5 : 0),
        xp: prev.xp + (rating === 'good' || rating === 'easy' ? 8 : 0),
        dailyState: { ...daily, srsReviewedToday: daily.srsReviewedToday + 1 },
        learningActivity: recordDailyLearningActivity(prev.learningActivity, {
          wordsStudied: 1,
          correctCount: isCorrect ? 1 : 0,
          wrongCount: isCorrect ? 0 : 1,
          sessionsCount: 0,
        }),
        lexicon: {
          ...prev.lexicon,
          [wordKey]: {
            ...entry,
            correctCount: entry.correctCount + (isCorrect ? 1 : 0),
            wrongCount: entry.wrongCount + (isCorrect ? 0 : 1),
            srs: nextSrs,
            lastSeenAt: Date.now(),
          },
        },
      };
    });
  };

  const handleCompleteBlitz = (
    payload: BlitzCompletionPayload
  ): BlitzRewardOutcome => {
    const DAILY_LIMIT = 3;
    const todayKey = getLocalDateKey();
    const prevBlitz = hero.blitzState;
    const runsToday =
      prevBlitz && prevBlitz.dateKey === todayKey
        ? Math.max(0, prevBlitz.rewardedRunsToday)
        : 0;
    const canReceiveFullReward =
      payload.completedFullRun && payload.correctCount > 0 && runsToday < DAILY_LIMIT;
    const comboGoldBonus =
      payload.maxCombo >= 8 ? 15 : payload.maxCombo >= 5 ? 8 : 0;
    const goldGained = canReceiveFullReward
      ? Math.min(90, payload.correctCount * 4 + comboGoldBonus)
      : 0;
    const shardsGained = canReceiveFullReward
      ? payload.correctCount >= 12
        ? 3
        : payload.correctCount >= 6
          ? 2
          : payload.correctCount >= 3
            ? 1
            : 0
      : 0;

    const gemTypes: GemType[] = ['ruby', 'emerald', 'sapphire', 'topaz'];
    let droppedGem: GemItem | null = null;
    let droppedGemLabelVi: string | null = null;
    if (canReceiveFullReward && payload.maxCombo >= 8 && Math.random() < 0.35) {
      const pickedType = gemTypes[Math.floor(Math.random() * gemTypes.length)];
      droppedGem = createGem(pickedType, 1);
      droppedGemLabelVi = `${GEM_META[pickedType].name} Cấp 1`;
    }
    const nextRunsToday = canReceiveFullReward ? runsToday + 1 : runsToday;
    if (droppedGem && droppedGemLabelVi) {
      playGemSocket();
      setGemDropToast(`Thưởng Flashcard Blitz: ${droppedGemLabelVi}!`);
    } else if (payload.completedFullRun && payload.correctCount > 0) {
      playVictory();
    } else if (payload.completedFullRun) {
      playDefeat();
    }

    setHero((prev) => {
      const now = Date.now();
      const nextLexicon = { ...prev.lexicon };
      for (const res of payload.wordResults) {
        const existing = nextLexicon[res.wordKey];
        if (!existing) continue;
        nextLexicon[res.wordKey] = {
          ...existing,
          correctCount: existing.correctCount + (res.correct ? 1 : 0),
          wrongCount: existing.wrongCount + (res.correct ? 0 : 1),
          lastSeenAt: now,
        };
      }
      const currentBlitz = prev.blitzState;
      const baseRuns =
        currentBlitz && currentBlitz.dateKey === todayKey
          ? Math.max(0, currentBlitz.rewardedRunsToday)
          : 0;
      return {
        ...prev,
        gold: prev.gold + goldGained,
        runeShards: prev.runeShards + shardsGained,
        gems: droppedGem ? [...(prev.gems ?? []), droppedGem] : prev.gems ?? [],
        lexicon: nextLexicon,
        learningActivity: recordDailyLearningActivity(
          prev.learningActivity,
          {
            wordsStudied: payload.wordResults.length,
            correctCount: payload.correctCount,
            wrongCount: payload.wrongCount,
            sessionsCount: payload.wordResults.length > 0 ? 1 : 0,
          },
          todayKey
        ),
        goalTrack: recordGoalTrackActivity(
          prev.goalTrack,
          { reviewOrAiDungeonCount: payload.wordResults.length > 0 ? 1 : 0 },
          todayKey
        ),
        blitzState: {
          dateKey: todayKey,
          rewardedRunsToday: canReceiveFullReward
            ? Math.min(DAILY_LIMIT, baseRuns + 1)
            : baseRuns,
          bestCorrect: Math.max(currentBlitz?.bestCorrect ?? 0, payload.correctCount),
          bestCombo: Math.max(currentBlitz?.bestCombo ?? 0, payload.maxCombo),
        },
      };
    });

    return {
      goldGained,
      shardsGained,
      droppedGemLabelVi,
      rewardApplied: canReceiveFullReward,
      rewardedRunsToday: nextRunsToday,
      dailyLimit: DAILY_LIMIT,
    };
  };

  const handleUnlockSkill = (skillId: string) => {
    setHero((prev) => {
      if (!canUnlockSkill(prev, skillId)) return prev;
      sfx.skillUnlock(prev.soundEnabled);
      const current = prev.unlockedSkills?.[skillId] ?? 0;
      return { ...prev, unlockedSkills: { ...(prev.unlockedSkills ?? {}), [skillId]: current + 1 } };
    });
  };

  const handleResetSkills = () => {
    playClick();
    setHero((prev) => ({ ...prev, unlockedSkills: {} }));
  };

  const handleSelectClass = (classId: TacticalHeroClassId) => {
    playLevelUp();
    setHero((prev) => ({ ...prev, heroClass: normalizeHeroClassId(classId) }));
  };

  useEffect(() => {
    seenCutscenesRef.current = new Set(hero.seenCutscenes ?? []);
  }, [hero.seenCutscenes]);

  const triggerCutsceneOnce = (id: CutsceneId, onAfterClose?: () => void): boolean => {
    if (seenCutscenesRef.current.has(id)) {
      onAfterClose?.();
      return false;
    }
    seenCutscenesRef.current.add(id);
    setHero((prev) => {
      const current = prev.seenCutscenes ?? [];
      if (current.includes(id)) return prev;
      return { ...prev, seenCutscenes: [...current, id] };
    });
    setActiveCutscene({ id, onAfterClose });
    return true;
  };

  const handleCloseCutscene = () => {
    const after = activeCutscene?.onAfterClose;
    setActiveCutscene(null);
    after?.();
  };

  const handleReplayCutscene = (id: CutsceneId) => {
    playClick();
    setActiveCutscene({ id });
  };

  const handleCloseCustomCutscene = () => {
    const after = activeCustomCutscene?.onAfterClose;
    setActiveCustomCutscene(null);
    after?.();
  };

  const handlePlayCommunityStory = (story: CommunityStoryRecord) => {
    const alreadyCleared = (hero.clearedCommunityStoryIds ?? []).includes(story.id);
    const customCutscene = buildCommunityStoryCutscene(story);
    const storyEncounter = buildCommunityStoryEncounter(story, alreadyCleared);
    closeSubSheet();
    setActiveCustomCutscene({
      cutscene: customCutscene,
      onAfterClose: () => launchEncounterDirectly(storyEncounter),
    });
  };

  const launchEncounterDirectly = (encounter: EncounterNode) => {
    playClick();
    if (encounter.kind !== 'tutorial') {
      const clarityRes = consumeClarityBuffCharge(fsrsStore);
      setActiveBattleClarityBuff(clarityRes.consumed);
      if (clarityRes.consumed) {
        setFsrsStore(clarityRes.nextStore);
        saveFsrsMemoryStore(clarityRes.nextStore);
      }
    } else {
      setActiveBattleClarityBuff(false);
    }
    setBossRushRun(null);
    setLastBattleGemDrop(null);
    setLastBattleTicketReward(null);
    setLastBattleDiaryDrop(null);
    setTowerStartHp(undefined);
    setActiveEncounter(encounter);
    setBattleSessionKey((k) => k + 1);
    setRoot('battle');
  };

  const startEncounter = (encounter: EncounterNode) => {
    const preBossId = getPreBossCutsceneId(encounter.id);
    if (preBossId && !seenCutscenesRef.current.has(preBossId)) {
      playClick();
      triggerCutsceneOnce(preBossId, () => launchEncounterDirectly(encounter));
      return;
    }
    launchEncounterDirectly(encounter);
  };

  const handleQuickBattle = () => {
    if (!hero.tutorialCompleted) {
      startEncounter(TUTORIAL_ENCOUNTER);
      return;
    }
    const shadow = buildShadowMimicEncounter(hero.cursedQueue);
    if (shadow) {
      startEncounter(shadow);
      return;
    }
    const nextUnlockedUncleared = ENCOUNTERS.find((node) => {
      const unlocked =
        !node.unlockRequirementId ||
        hero.clearedNodeIds.includes(node.unlockRequirementId);
      return unlocked && !hero.clearedNodeIds.includes(node.id);
    });
    if (nextUnlockedUncleared) {
      setSelectedChapter(nextUnlockedUncleared.chapterId);
      startEncounter(nextUnlockedUncleared);
      return;
    }
    const fallback =
      ENCOUNTERS.find((n) => n.chapterId === selectedChapter) ?? ENCOUNTERS[0];
    startEncounter(fallback);
  };

  const { handleBattleComplete } = useBattleRewards({
    hero,
    setHero,
    worldBossPlayerName,
    setHasSavedProgress,
    setCustomClearedIds,
    setLastWorldBossNotice,
    setLastDailyDungeonNotice,
    setLastBattleGemDrop,
    setLastBattleTicketReward,
    setLastBattleDiaryDrop,
    setGemDropToast,
  });

  const handleBattleCompleteWithCutscene = (payload: BattleCompletionPayload) => {
    handleBattleComplete(payload);
    if (payload.encounter.kind !== 'tutorial' && payload.turnResults.length > 0) {
      const conceptLang: ConceptLanguage =
        payload.encounter.languagePackMeta?.targetLang === 'ja'
          ? 'ja'
          : payload.encounter.languagePackMeta?.targetLang === 'zh'
            ? 'zh'
            : 'en';
      const conceptSource: ConceptSource = payload.encounter.id.startsWith('labyrinth_')
        ? 'maze'
        : payload.encounter.languagePackMeta
          ? 'language_pack'
          : 'campaign';

      let nextFsrs = fsrsStore;
      let nextElo = parallelElo;
      const missedForSeeds: Array<{
        word: string;
        meaningVi: string;
        exampleEn?: string;
        language: ConceptLanguage;
        source: ConceptSource;
      }> = [];

      for (const turn of payload.turnResults) {
        const word = turn.challenge.focusWord?.trim();
        if (!word) continue;
        const responseMs = turn.responseMs ?? 5000;
        const rev = recordConceptReview(
          nextFsrs,
          {
            word,
            meaningVi: turn.challenge.focusMeaningVi || word,
            exampleEn: turn.challenge.exampleEn || undefined,
            phonetic: turn.challenge.focusPhonetic || undefined,
            language: conceptLang,
            source: conceptSource,
          },
          {
            isCorrect: turn.correct,
            responseMs,
            skillType: turn.challenge.skill,
            usedHint: Boolean(turn.usedHint),
          }
        );
        nextFsrs = rev.nextStore;
        if (!turn.correct) {
          missedForSeeds.push({
            word,
            meaningVi: turn.challenge.focusMeaningVi || word,
            exampleEn: turn.challenge.exampleEn || undefined,
            language: conceptLang,
            source: conceptSource,
          });
        }
        const levelDiff = Math.max(
          750,
          Math.min(1800, 900 + (payload.encounter.recommendedLevel || 1) * 45)
        );
        nextElo = updateParallelElo(nextElo, {
          questionDifficulty: levelDiff,
          isCorrect: turn.correct,
          responseMs,
        });
      }

      if (!payload.victory && missedForSeeds.length > 0) {
        nextFsrs = crystallizeDarkSeeds(nextFsrs, missedForSeeds).nextStore;
      }

      setFsrsStore(nextFsrs);
      saveFsrsMemoryStore(nextFsrs);
      setParallelElo(nextElo);
      saveParallelEloState(nextElo);

      setDailyLoopState((prev) => {
        let cur = recordFsrsReviewTick(prev, payload.turnResults.length).nextState;
        if (payload.victory) {
          const isEndgame =
            payload.encounter.kind === 'boss' ||
            payload.encounter.id.startsWith('labyrinth_') ||
            payload.encounter.id.startsWith('boss_rush_') ||
            payload.encounter.id.startsWith('world_boss_');
          cur = recordDailyLoopActivity(
            cur,
            isEndgame ? 'endgame_clear' : 'battle_win'
          ).nextState;
        }
        saveDailyLoopState(cur);
        return cur;
      });
    }

    if (payload.encounter.languagePackMeta) {
      const answeredItemIds: string[] = [];
      const correctItemIds: string[] = [];
      for (const turn of payload.turnResults) {
        const itemId = turn.challenge.packItemId;
        if (itemId) {
          answeredItemIds.push(itemId);
          if (turn.correct) correctItemIds.push(itemId);
        }
      }
      savePackProgress(payload.encounter.languagePackMeta.packId, {
        won: payload.victory,
        answeredItemIds,
        correctItemIds,
      });
    }

    if (payload.victory && payload.encounter.sharedDungeonCode) {
      const totalTurns = Math.max(1, payload.turnResults.length);
      const correctTurns = payload.turnResults.filter((t) => t.correct).length;
      const accuracy = Math.round((correctTurns / totalTurns) * 100);
      const score = Math.max(
        100,
        Math.round(correctTurns * 150 + accuracy * 5 + (payload.maxCombo ?? 0) * 40)
      );
      const playerName = getSavedPlayerName() || `Hero_Lv${hero.level}`;
      void fetch(
        apiUrl(
          `/api/doc-dungeon/share/${encodeURIComponent(payload.encounter.sharedDungeonCode)}/score`
        ),
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            playerName,
            score,
            accuracy,
            clearedAt: new Date().toISOString(),
          }),
        }
      ).catch(() => {});
    }

    if (payload.victory) {
      if (payload.encounter.id === 'citadel-stage-36') {
        setEndingChoiceOpen(true);
        return;
      }
      const postBossId = getPostBossCutsceneId(payload.encounter.id);
      if (postBossId) triggerCutsceneOnce(postBossId);
    }
  };

  const handleSelectEnding = (endingId: EndingId) => {
    const meta = ENDING_CHOICES[endingId];
    setEndingChoiceOpen(false);
    seenCutscenesRef.current.add(meta.cutsceneId);
    setHero((prev) => ({
      ...prev,
      unlockedEndings: (prev.unlockedEndings ?? []).includes(endingId)
        ? prev.unlockedEndings
        : [...(prev.unlockedEndings ?? []), endingId],
      activeTitle: meta.heroTitleVi,
      seenCutscenes: (prev.seenCutscenes ?? []).includes(meta.cutsceneId)
        ? prev.seenCutscenes
        : [...(prev.seenCutscenes ?? []), meta.cutsceneId],
    }));
    setActiveCutscene({ id: meta.cutsceneId });
  };

  const {
    handleEquipItem,
    handleUpgradeItem,
    handleCraftBlueprint,
    handleSaveGearLoadout,
    handleApplyGearLoadout,
    handleUpdateGearItem,
    handleUpdateGems,
    handleSpendForgeResources,
  } = useForgeActions({ hero, setHero });

  const handleResetSave = () => {
    localStorage.removeItem(STORAGE_KEY);
    seenCutscenesRef.current = new Set();
    setHero(normalizeHeroState());
    setHasSavedProgress(false);
    setSelectedChapter('meadow');
    setActiveEncounter(null);
    setLastBattleGemDrop(null);
    setLastBattleTicketReward(null);
    setLastBattleDiaryDrop(null);
    setEndingChoiceOpen(false);
    setTowerStartHp(undefined);
    setBossRushRun(null);
    setBossRushSummary(null);
    setActiveLabyrinthBattle(null);
    setLabyrinthSummary(null);
    setRoot('town');
    triggerCutsceneOnce('opening');
  };

  const handleHuntShadowMimic = () => {
    const shadow = buildShadowMimicEncounter(hero.cursedQueue);
    if (shadow) startEncounter(shadow);
  };

  const handlePatchWeaknessAction = (action: WeaknessTargetAction) => {
    playClick();
    if (action === 'roleplay') {
      openWorkbench('academy', { tab: 'ai_studio' });
      openSubSheet('roleplay_duel');
      return;
    }
    if (action === 'academic_reading') {
      openWorkbench('academy', { tab: 'ai_studio' });
      openSubSheet('doc_dungeon');
      return;
    }
    if (action === 'cursed_review') {
      if (hero.cursedQueue.length > 0) {
        handleHuntShadowMimic();
      } else {
        openWorkbench('academy', { tab: 'memory' });
      }
      return;
    }
    const wantSkill = action === 'battle_listening' ? 'listening' : 'writing';
    const matchingChallenges: EncounterNode['normalPool'] = [];
    const fallbackDefense: EncounterNode['parryPool'] = [];
    for (const enc of ENCOUNTERS) {
      for (const ch of [...enc.normalPool, ...enc.heavyPool]) {
        if (ch.skill === wantSkill) matchingChallenges.push(ch);
      }
      for (const ch of [...enc.parryPool, ...enc.dodgePool]) {
        if (ch.skill !== 'writing') fallbackDefense.push(ch);
      }
    }
    const pickedPool = matchingChallenges.slice(0, 6);
    if (pickedPool.length === 0) {
      openWorkbench('atlas', { tab: 'campaign' });
      return;
    }
    const defensePool = wantSkill === 'listening' ? pickedPool : fallbackDefense.slice(0, 4);
    startEncounter({
      id: `patch_weakness_${wantSkill}_${Date.now()}`,
      chapterId: 'clockwork',
      nameVi: wantSkill === 'listening' ? 'Luyện Phản Xạ Nghe (Vá Lỗ Hổng)' : 'Luyện Trọng Kích Viết (Vá Lỗ Hổng)',
      subtitleEn: wantSkill === 'listening' ? 'Targeted Listening Drill' : 'Targeted AI Writing Drill',
      kind: 'elite',
      sprite: wantSkill === 'listening' ? 'clock_owl' : 'ink_knight',
      cefrLevel: 'B1',
      maxHp: 120,
      atk: 14,
      recommendedLevel: Math.max(1, hero.level),
      rewardXp: 75,
      rewardGold: 60,
      rewardShards: 3,
      lootPoolIds: [],
      isRepeatable: true,
      isAiGenerated: true,
      normalPool: pickedPool,
      heavyPool: pickedPool,
      parryPool: defensePool.length > 0 ? defensePool : pickedPool,
      dodgePool: defensePool.length > 0 ? defensePool : pickedPool,
      parryTimeSec: 16,
      dodgeTimeSec: 12,
    });
  };

  const handleRecordPracticeReview = (payload: PracticeReviewPayload) => {
    const res = recordConceptReview(
      fsrsStore,
      {
        word: payload.word,
        meaningVi: payload.meaningVi,
        meaningEn: payload.meaningEn,
        exampleEn: payload.exampleEn,
        phonetic: payload.phonetic,
        language: payload.language,
        source: payload.source,
      },
      {
        isCorrect: payload.isCorrect,
        responseMs: payload.responseMs ?? 4000,
        skillType: payload.source,
        usedHint: payload.usedHint ?? false,
      }
    );
    setFsrsStore(res.nextStore);
    saveFsrsMemoryStore(res.nextStore);
    if (payload.isCorrect) {
      setDailyLoopState((prev) => {
        const tick = recordFsrsReviewTick(prev, 1);
        saveDailyLoopState(tick.nextState);
        return tick.nextState;
      });
    }
  };

  const handleClozeSolved = (payload: ClozeSolvedPayload, onLabSolved?: () => void) => {
    setHero((prev) => ({
      ...prev,
      gold: prev.gold + payload.goldEarned,
      xp: prev.xp + payload.xpEarned,
    }));
    setClozeClearedIds((prev) => {
      if (prev.includes(payload.encounter.id)) return prev;
      const next = [...prev, payload.encounter.id];
      try {
        localStorage.setItem('lexiquest_cloze_cleared_v1', JSON.stringify(next));
      } catch {
        // Ignore storage errors
      }
      return next;
    });
    let nextStore = fsrsStore;
    for (const slot of payload.encounter.slots) {
      nextStore = recordConceptReview(
        nextStore,
        {
          conceptId: slot.conceptId,
          word: slot.answer,
          meaningVi: slot.meaningVi,
          meaningEn: slot.meaningEn,
          phonetic: slot.readingHint,
          language: payload.encounter.language,
          source: 'cloze_deduction',
        },
        {
          isCorrect: true,
          responseMs: payload.firstTry ? 3800 : 7500,
          skillType: 'cloze_deduction',
          usedHint: !payload.firstTry,
        }
      ).nextStore;
    }
    setFsrsStore(nextStore);
    saveFsrsMemoryStore(nextStore);
    setDailyLoopState((prev) => {
      const ticked = recordFsrsReviewTick(prev, 3).nextState;
      const boosted =
        payload.bonusDailyPoints > 0
          ? addBonusDailyLoopPoints(ticked, payload.bonusDailyPoints).nextState
          : ticked;
      saveDailyLoopState(boosted);
      return boosted;
    });
    onLabSolved?.();
  };

  const handleSaveDocKeyTerms = (terms: DocDungeonKeyTerm[], sourceTitleVi: string): number => {
    const validTerms = terms.filter((term) => term.word.trim().length > 0);
    const now = Date.now();
    setHero((prev) => {
      const nextLexicon = { ...prev.lexicon };
      for (const term of validTerms) {
        const key = term.word.trim().toLowerCase();
        const existing = nextLexicon[key];
        nextLexicon[key] = {
          word: term.word.trim(),
          phonetic: term.ipa || existing?.phonetic || '',
          meaningVi: term.meaningVi.trim(),
          exampleEn: term.contextEn.trim(),
          chapterId: existing?.chapterId ?? 'clockwork',
          monsterSourceVi: sourceTitleVi || 'Hầm Ngục Tài Liệu',
          correctCount: existing?.correctCount ?? 0,
          wrongCount: existing?.wrongCount ?? 0,
          lastSeenAt: now,
          srs: existing?.srs,
        };
      }
      return { ...prev, lexicon: nextLexicon };
    });
    return validTerms.length;
  };

  const handleMasteryRecommendedAction = (action: ConstellationRecommendedAction) => {
    switch (action) {
      case 'flashcard':
        openWorkbench('academy', { tab: 'memory' });
        return;
      case 'podcast':
        openWorkbench('academy', { tab: 'ai_studio' });
        openSubSheet('audio_podcast');
        return;
      case 'shadowing':
        openWorkbench('academy', { tab: 'ai_studio' });
        openSubSheet('shadowing_coach');
        return;
      case 'scroll_debugger':
        openWorkbench('academy', { tab: 'skills' });
        openSubSheet('scroll_debugger');
        return;
      case 'roleplay':
        openWorkbench('academy', { tab: 'ai_studio' });
        openSubSheet('roleplay_tavern');
        return;
      case 'cefr_exam':
        openWorkbench('academy', { tab: 'analytics' });
        openSubSheet('cefr_exam');
        return;
    }
  };

  const handleQuickTravelSelect = (entry: QuickTravelEntry) => {
    openWorkbench(entry.workbenchId, { tab: entry.tab });
    if (entry.subSheetId) {
      openSubSheet(entry.subSheetId);
    }
  };

  const activeCutsceneDef = activeCutscene ? getCutsceneById(activeCutscene.id) : null;
  const fsrsSummary = useMemo(() => getFsrsMemorySummary(fsrsStore), [fsrsStore]);
  const claimableDailyCount = useMemo(() => countClaimableDailyQuests(hero), [hero]);
  const achievementEval = useMemo(() => evaluateAchievements(hero), [hero]);
  const claimableAchCount = achievementEval.claimableIds.length;
  const claimableGoalTrackCount = useMemo(() => countClaimableGoalTrackRewards(hero), [hero]);
  const lexiPassAlerts = useMemo(() => countClaimableLexiPassItems(hero).total, [hero]);
  const scholarEstateAlerts = useMemo(() => countScholarEstateAlerts(hero).total, [hero]);
  const featureUnlocks = useMemo(() => getFeatureUnlockMap(hero), [hero]);
  const pendingUnlockMilestones = useMemo(() => getPendingUnlockMilestones(hero), [hero]);

  const notifications = useMemo(
    () =>
      computeNotificationDiscipline({
        dueCount: fsrsSummary.bountyCount + hero.cursedQueue.length,
        darkSeedCount: fsrsSummary.darkSeedCount,
        srsGardenReadyCount: scholarEstateAlerts,
        dailyLoopPoints: dailyLoopState.points,
        claimableDailyQuests: claimableDailyCount,
        claimableAchievements: claimableAchCount,
        claimableGoalTrackRewards: claimableGoalTrackCount,
        lexiPassAlerts,
        hasUnfinishedMaze: Boolean(hero.activeLabyrinthRun),
        hasRoomInvite: Boolean(incomingClassroomCode),
        hasSaveOrPwaAlert: Boolean(canInstallPwa || !isOnline),
      }),
    [
      fsrsSummary.bountyCount,
      fsrsSummary.darkSeedCount,
      hero.cursedQueue.length,
      hero.activeLabyrinthRun,
      scholarEstateAlerts,
      dailyLoopState.points,
      claimableDailyCount,
      claimableAchCount,
      claimableGoalTrackCount,
      lexiPassAlerts,
      incomingClassroomCode,
      canInstallPwa,
      isOnline,
    ]
  );

  const isUnlockCeremonyReplay = replayUnlockMilestoneId !== null;
  const activeUnlockCeremonyId: UnlockMilestoneId | null =
    replayUnlockMilestoneId ??
    (stack.root === 'town' &&
    !stack.activeWorkbench &&
    !activeCutsceneDef &&
    !endingChoiceOpen &&
    !pendingTowerEvent &&
    pendingUnlockMilestones.length > 0
      ? pendingUnlockMilestones[0]
      : null);
  const activeUnlockCeremonyDef = activeUnlockCeremonyId
    ? getUnlockMilestoneById(activeUnlockCeremonyId)
    : null;

  const defaultPlayerName = getSavedPlayerName() || `HiệpSĩ_Lv${hero.level}`;
  const activeWb = stack.activeWorkbench;
  const activeSubId = stack.subSheet?.id ?? null;

  // Landing view (Layer 1)
  if (stack.root === 'landing') {
    return (
      <>
        <div className={activeCutsceneDef ? 'h-dvh overflow-hidden' : undefined}>
          <TitleScreen
            hasProgress={hasSavedProgress}
            tutorialCompleted={hero.tutorialCompleted}
            heroLevel={hero.level}
            clearedCount={new Set(hero.clearedNodeIds).size}
            totalStages={ENCOUNTERS.length}
            canInstallPwa={canInstallPwa}
            onInstallPwa={() => {
              playClick();
              void handleInstallPwa();
            }}
            onStartTutorial={() => {
              playClick();
              triggerCutsceneOnce('opening', () =>
                launchEncounterDirectly(TUTORIAL_ENCOUNTER)
              );
            }}
            onStartMap={() => {
              playClick();
              setRoot('town');
              triggerCutsceneOnce('opening');
            }}
            onResetAndStart={handleResetSave}
            onOpenClassroom={() => {
              playClick();
              setRoot('town', false);
              openWorkbench('hall', { tab: 'classroom' });
            }}
          />
        </div>
        {activeCutsceneDef && (
          <CutsceneOverlay
            key={activeCutsceneDef.id}
            cutscene={activeCutsceneDef}
            onComplete={handleCloseCutscene}
          />
        )}
      </>
    );
  }

  const isBattleRoot = stack.root === 'battle' && Boolean(activeEncounter);
  const hasActiveCutscene = Boolean(activeCutsceneDef || activeCustomCutscene);
  const lockViewport = isBattleRoot || hasActiveCutscene;

  return (
    <div
      className={
        lockViewport
          ? 'h-dvh w-full bg-[#121624] text-slate-100 flex flex-col overflow-hidden'
          : 'min-h-screen bg-[#121624] text-slate-100 flex flex-col overflow-x-clip'
      }
    >
      {/* Layer 1: Base Root Surface (becomes native `inert` when any Workbench or QuickTravel is open) */}
      <div
        ref={rootInertRef}
        data-testid="layer-root"
        data-root-inert={rootInert ? 'true' : 'false'}
        className={
          lockViewport
            ? 'flex flex-col flex-1 min-h-0 h-full overflow-hidden'
            : 'flex flex-col flex-1 min-h-screen'
        }
      >
        {!isBattleRoot && (
          <TopBar
            heroLevel={hero.level}
            gold={hero.gold}
            runeShards={hero.runeShards}
            hintScrolls={hero.hintScrolls}
            activeLanguageBadge={activeLanguageBadge}
            notifications={notifications}
            onGoTown={() => {
              setRoot('town');
            }}
            onOpenLanguageDrawer={() =>
              openWorkbench('system', { tab: 'language', returnFocusKey: 'topbar-lang-pill' })
            }
            onOpenQuickTravel={() =>
              openSubSheet('quick_travel', { returnFocusKey: 'topbar-quick-travel-btn' })
            }
            onOpenSystemDrawer={() =>
              openWorkbench('system', {
                tab: notifications.urgentDotByWorkbench.system ? 'cloud_save' : 'audio_input',
                returnFocusKey: 'topbar-system-btn',
              })
            }
          />
        )}

        {!isBattleRoot && !isOnline && !offlineBannerDismissed && (
          <div
            role="status"
            aria-live="polite"
            data-testid="offline-mode-banner"
            className="bg-amber-950/90 border-b border-amber-400/75 text-amber-100 px-3 sm:px-6 py-2"
          >
            <div className="max-w-7xl mx-auto flex items-center justify-between gap-3 text-xs">
              <div className="flex items-center gap-2 min-w-0">
                <WifiOff className="w-4 h-4 text-amber-300 shrink-0" aria-hidden="true" />
                <div className="truncate sm:whitespace-normal">
                  <strong className="font-pixel text-[11px] text-amber-300 mr-2">
                    {t('offline.bannerTitle')}
                  </strong>
                  <span className="text-amber-100/90">{t('offline.bannerDesc')}</span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setOfflineBannerDismissed(true)}
                aria-label={t('offline.dismissAria')}
                className="p-1 text-amber-300 hover:text-white cursor-pointer shrink-0"
              >
                <X className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>
          </div>
        )}

        <main
          className={
            isBattleRoot
              ? 'flex-1 min-h-0 overflow-hidden'
              : `flex-1 ${stack.root === 'town' ? 'pb-20 md:pb-3' : 'pb-6'}`
          }
        >
          {stack.root === 'town' && (
            <TownHubView
              hero={hero}
              isOnline={isOnline}
              activeLanguageBadge={activeLanguageBadge}
              parallelElo={parallelElo}
              dailyLoopState={dailyLoopState}
              notifications={notifications}
              capturedWordsCount={capturedWordsPendingCount}
              clarityBuffCharges={fsrsSummary.clarityBuffCharges}
              onClaimDailyLoopMilestone={(threshold) => {
                const res = claimDailyLoopMilestone(dailyLoopState, threshold);
                if (!res.ok || !res.reward) return;
                setDailyLoopState(res.nextState);
                saveDailyLoopState(res.nextState);
                playVictory();
                setHero((prev) => ({
                  ...prev,
                  gold: prev.gold + res.reward!.gold,
                  runeShards: prev.runeShards + res.reward!.shards,
                  summonTickets: (prev.summonTickets ?? 0) + res.reward!.summonTickets,
                }));
              }}
              onContinueCampaign={handleQuickBattle}
              onOpenMemoryHub={() =>
                openWorkbench('academy', {
                  tab: 'memory',
                  returnFocusKey: 'town-open-memory-hub',
                })
              }
              onOpenCapturedWords={() => {
                openWorkbench('academy', { tab: 'memory' });
              }}
              onOpenWorkbench={(id, opts) => openWorkbench(id, opts)}
              onHuntShadowMimic={handleHuntShadowMimic}
            />
          )}

          {stack.root === 'battle' && activeEncounter && (
            <BattleArena
              key={battleSessionKey}
              hero={hero}
              encounter={activeEncounter}
              isGamepadConnected={gamepadConnected}
              activeTowerAugments={hero.towerRunAugments ?? []}
              bossRushContext={
                bossRushRun && activeEncounter.id.startsWith('boss_rush_')
                  ? {
                      bossNumber: bossRushRun.bossIndex + 1,
                      totalBosses: bossRushRun.encounters.length,
                      activeAugmentIds: bossRushRun.pickedAugmentIds,
                    }
                  : undefined
              }
              labyrinthContext={
                activeLabyrinthBattle &&
                hero.activeLabyrinthRun &&
                activeEncounter.id.startsWith('labyrinth_')
                  ? {
                      floor: activeLabyrinthBattle.floor,
                      nodeType: activeLabyrinthBattle.nodeType,
                      modifiers: computeLabyrinthModifiers(hero.activeLabyrinthRun),
                    }
                  : undefined
              }
              initialHeroHp={towerStartHp}
              droppedGem={lastBattleGemDrop}
              summonTicketReward={lastBattleTicketReward}
              droppedDiary={lastBattleDiaryDrop}
              onComplete={handleBattleCompleteWithCutscene}
              onAdvanceTowerFloor={handleAdvanceTowerFloor}
              onAdvanceBossRush={handleAdvanceBossRush}
              onFinishBossRush={handleFinishBossRush}
              onFinishLabyrinthBattle={handleFinishLabyrinthBattle}
              onEquipItemImmediately={handleEquipItem}
              onSaveWordToLexicon={(entry) => {
                const wordKey = entry.word.toLowerCase();
                setHero((prev) => {
                  const existing = prev.lexicon[wordKey];
                  return {
                    ...prev,
                    lexicon: {
                      ...prev.lexicon,
                      [wordKey]: {
                        word: entry.word,
                        phonetic: entry.phonetic || existing?.phonetic || '',
                        meaningVi: entry.meaningVi,
                        exampleEn: entry.exampleEn,
                        chapterId: entry.chapterId,
                        monsterSourceVi: entry.monsterSourceVi,
                        correctCount: existing?.correctCount ?? 0,
                        wrongCount: existing?.wrongCount ?? 0,
                        lastSeenAt: Date.now(),
                        srs: existing?.srs,
                      },
                    },
                  };
                });
              }}
              onSpendGold={(amount) =>
                setHero((prev) => ({ ...prev, gold: Math.max(0, prev.gold - amount) }))
              }
              onConsumeHintScroll={() =>
                setHero((prev) => ({
                  ...prev,
                  hintScrolls: Math.max(0, prev.hintScrolls - 1),
                }))
              }
              onPurifyCursedWord={(cursedWordId) =>
                setHero((prev) => ({
                  ...prev,
                  cursedQueue: prev.cursedQueue.filter((c) => c.id !== cursedWordId),
                  telemetry: {
                    ...prev.telemetry,
                    purifiedCount: prev.telemetry.purifiedCount + 1,
                  },
                }))
              }
              onAddCursedWords={(mistakes: BattleMistakeRecord[]) => {
                const snapshotKeys = new Set(
                  hero.cursedQueue.map((c) => c.word.trim().toLowerCase())
                );
                const expectedAdded = mistakes.filter((m) => {
                  const w = m.focusWord.trim().toLowerCase();
                  if (!w || snapshotKeys.has(w)) return false;
                  snapshotKeys.add(w);
                  return true;
                }).length;

                const now = Date.now();
                setHero((prev) => {
                  const existingKeys = new Set(
                    prev.cursedQueue.map((c) => c.word.trim().toLowerCase())
                  );
                  const newItems: CursedWord[] = [];
                  for (let idx = 0; idx < mistakes.length; idx++) {
                    const m = mistakes[idx];
                    const word = m.focusWord.trim();
                    if (!word) continue;
                    const key = word.toLowerCase();
                    if (existingKeys.has(key)) continue;
                    existingKeys.add(key);
                    const meaningVi =
                      m.meaningVi?.trim() || m.correctAnswer.trim() || word;
                    const exampleEn =
                      m.exampleEn?.trim() || `Review "${word}" carefully in context.`;
                    newItems.push({
                      id: `cursed-coach-${key}-${now}-${idx}`,
                      word,
                      meaningVi,
                      chapterId: activeEncounter.chapterId,
                      addedAt: now,
                      challenge: {
                        id: `coach-ch-${now}-${idx}`,
                        skill: 'reading',
                        focusWord: word,
                        focusMeaningVi: meaningVi,
                        exampleEn,
                        passage: exampleEn,
                        clueSubstring: word,
                        question:
                          m.prompt ||
                          `Chọn đáp án đúng cho từ khóa "${word}" (${meaningVi}):`,
                        options: [
                          m.correctAnswer || meaningVi,
                          m.userAnswer && m.userAnswer !== m.correctAnswer
                            ? m.userAnswer
                            : 'Phương án gây nhiễu A',
                          'Phương án gây nhiễu B',
                          'Phương án gây nhiễu C',
                        ],
                        correctIndex: 0,
                        explanationVi: `Đáp án chuẩn là "${m.correctAnswer || meaningVi}".`,
                      },
                    });
                  }
                  if (newItems.length === 0) return prev;
                  return {
                    ...prev,
                    cursedQueue: [...prev.cursedQueue, ...newItems].slice(-18),
                  };
                });
                return expectedAdded;
              }}
              onUpdateBattleTelemetry={(delta) =>
                setHero((prev) => ({
                  ...prev,
                  goalTrack:
                    (delta.speakingTotal ?? 0) > 0
                      ? recordGoalTrackActivity(prev.goalTrack, {
                          writingOrVoiceCount: delta.speakingTotal ?? 0,
                        })
                      : prev.goalTrack,
                  telemetry: {
                    ...prev.telemetry,
                    speaking: {
                      correct:
                        (prev.telemetry.speaking?.correct ?? 0) +
                        (delta.speakingCorrect ?? 0),
                      total:
                        (prev.telemetry.speaking?.total ?? 0) +
                        (delta.speakingTotal ?? 0),
                    },
                    syntaxBreaks:
                      (prev.telemetry.syntaxBreaks ?? 0) + (delta.syntaxBreaks ?? 0),
                  },
                }))
              }
              onRetreat={() => {
                sfx.click(hero.soundEnabled);
                if (activeLabyrinthBattle && activeEncounter.id.startsWith('labyrinth_')) {
                  setHero((prev) => {
                    const run = prev.activeLabyrinthRun;
                    if (!run) return prev;
                    const floorMap = run.floors[run.floor];
                    const lastCompletedOnFloor = [...run.visitedNodeIds]
                      .reverse()
                      .find((id) => floorMap?.nodes.some((n) => n.id === id));
                    return {
                      ...prev,
                      activeLabyrinthRun: {
                        ...run,
                        currentNodeId: lastCompletedOnFloor ?? null,
                        currentNodeCompleted: true,
                      },
                    };
                  });
                  setActiveLabyrinthBattle(null);
                  setActiveEncounter(null);
                  setTowerStartHp(undefined);
                  setRoot('town', false);
                  openWorkbench('atlas', { tab: 'labyrinth' });
                  return;
                }
                if (activeEncounter.id.startsWith('boss_rush_')) {
                  setBossRushRun(null);
                  setActiveEncounter(null);
                  setTowerStartHp(undefined);
                  setRoot('town', false);
                  openWorkbench('atlas', { tab: 'boss_rush' });
                  return;
                }
                if (activeEncounter.id.startsWith('daily_dungeon_')) {
                  setRoot('town', false);
                  openWorkbench('atlas', { tab: 'daily_tower' });
                  return;
                }
                if (activeEncounter.id.startsWith('community_story_')) {
                  setRoot('town', false);
                  openWorkbench('chronicle', { tab: 'story' });
                  openSubSheet('community_stories');
                  return;
                }
                if (activeEncounter.id.startsWith('langpack_')) {
                  setRoot('town', false);
                  openWorkbench('system', { tab: 'language' });
                  return;
                }
                if (activeEncounter.id.startsWith('world_boss_')) {
                  setRoot('town', false);
                  openWorkbench('hall', { tab: 'guild_raid' });
                  openSubSheet('world_boss');
                  return;
                }
                setRoot('town');
              }}
              onReplay={() => startEncounter(activeEncounter)}
              fastBattleMode={Boolean(hero.fastBattleMode)}
              showHotkeyHints={hero.showHotkeyHints ?? true}
              onToggleFastBattleMode={handleToggleFastBattleMode}
              clarityBuffActive={activeBattleClarityBuff}
              activeChallengeTier={parallelElo.selectedTier}
              cursedMemoryWords={fsrsSummary.darkSeedConcepts.map((c) => c.word)}
              affixOverrides={affixOverrides}
              fsrsStore={fsrsStore}
              onRecordLanguageWeaponReview={handleRecordPracticeReview}
            />
          )}
        </main>

        {/* Thumb-zone Mobile Bottom Nav (only on Town, hidden in Battle) */}
        {stack.root === 'town' && (
          <MobileBottomNav
            activeWorkbenchId={activeWb?.id ?? null}
            notifications={notifications}
            onSelectTown={() => setRoot('town')}
            onOpenWorkbench={(id) => openWorkbench(id)}
          />
        )}
      </div>

      {/* Layer 2: Strictly 6 Lazy-Loaded Unified Workbenches */}
      <Suspense fallback={<PixelModalLoader />}>
        {activeWb?.id === 'atlas' && (
          <AdventureAtlasWorkbench
            activeTab={activeWb.tab}
            onSelectTab={(tab) => switchWorkbenchTab(tab)}
            onClose={closeWorkbench}
            isInert={workbenchInert}
            subSheetId={activeSubId === 'quick_travel' ? null : activeSubId}
            onOpenSubSheet={(id) => openSubSheet(id)}
            onCloseSubSheet={closeSubSheet}
            hero={hero}
            selectedChapter={selectedChapter}
            onSelectChapter={(ch) => {
              playClick();
              setSelectedChapter(ch);
              triggerCutsceneOnce(getChapterEnterCutsceneId(ch));
            }}
            onStartEncounter={startEncounter}
            onToggleSound={handleToggleSfxMute}
            onOpenForge={() => openWorkbench('armory', { tab: 'forge' })}
            lastDailyDungeonNotice={lastDailyDungeonNotice}
            onClearDailyDungeonNotice={() => setLastDailyDungeonNotice(null)}
            onStartTowerFloor={handleStartTowerFloor}
            bossRushSummary={bossRushSummary}
            onStartBossRush={handleStartBossRush}
            onClearBossRushSummary={() => setBossRushSummary(null)}
            labyrinthSummary={labyrinthSummary}
            onStartNewLabyrinthRun={handleStartNewLabyrinthRun}
            onUpdateLabyrinthRun={handleUpdateLabyrinthRun}
            onEnterLabyrinthCombat={handleEnterLabyrinthCombat}
            onAbandonLabyrinthRun={handleAbandonLabyrinthRun}
            onClearLabyrinthSummary={() => setLabyrinthSummary(null)}
            hasActiveLabyrinthRun={Boolean(hero.activeLabyrinthRun)}
            customClearedIds={customClearedIds}
            hasCompletedStory={hasCompletedMainStory(hero)}
            defaultAuthorName={defaultPlayerName}
            onLikeCommunityDungeon={(dungeonId) =>
              setHero((prev) =>
                (prev.likedCommunityDungeonIds ?? []).includes(dungeonId)
                  ? prev
                  : {
                      ...prev,
                      likedCommunityDungeonIds: [
                        ...(prev.likedCommunityDungeonIds ?? []),
                        dungeonId,
                      ],
                    }
              )
            }
            pendingSharedDungeonCode={pendingSharedDungeonCode}
            onClearSharedDungeonCode={() => setPendingSharedDungeonCode(null)}
            onSaveDocKeyTerms={handleSaveDocKeyTerms}
            onClaimDailyQuest={handleClaimDailyQuest}
            onStartAcademicArena={(cat) => {
              void import('./utils/academicMode').then(
                ({ buildAcademicArenaEncounter }) => {
                  startEncounter(buildAcademicArenaEncounter(cat, lang));
                }
              );
            }}
            affixOverrides={affixOverrides}
            clozeClearedIds={clozeClearedIds}
            onClozeSolved={handleClozeSolved}
            urgentTabId={
              notifications.urgentDot.targetWorkbench === 'atlas'
                ? notifications.urgentDot.targetTab
                : null
            }
          />
        )}

        {activeWb?.id === 'armory' && (
          <HeroArmoryWorkbench
            activeTab={activeWb.tab}
            tabParams={activeWb.params}
            onSelectTab={(tab) => switchWorkbenchTab(tab)}
            onClose={closeWorkbench}
            isInert={workbenchInert}
            subSheetId={activeSubId === 'quick_travel' ? null : activeSubId}
            onOpenSubSheet={(id) => openSubSheet(id)}
            onCloseSubSheet={closeSubSheet}
            hero={hero}
            onUpdateHero={setHero}
            onSelectHeroClass={handleSelectClass}
            onSelectPreferredAura={handleSelectPreferredAura}
            onChangeStudyMode={(mode) => {
              playClick();
              setHero((prev) => ({ ...prev, studyMode: mode }));
            }}
            parallelElo={parallelElo}
            onSelectChallengeTier={(tier: ChallengeTierId) => {
              const next = setSelectedChallengeTier(parallelElo, tier);
              setParallelElo(next);
              saveParallelEloState(next);
            }}
            onEquipItem={handleEquipItem}
            onUpgradeItem={handleUpgradeItem}
            onCraftBlueprint={handleCraftBlueprint}
            onUnlockSkill={handleUnlockSkill}
            onResetSkills={handleResetSkills}
            onSaveGearLoadout={handleSaveGearLoadout}
            onApplyGearLoadout={handleApplyGearLoadout}
            onUpdateGearItem={handleUpdateGearItem}
            onUpdateGems={handleUpdateGems}
            onSpendForgeResources={handleSpendForgeResources}
            affixOverrides={affixOverrides}
            onAffixOverridesChange={(nextStore) => {
              setAffixOverrides(nextStore);
              saveAffixOverrideStore(nextStore);
            }}
            onSelectCompanion={handleSelectCompanion}
            onEquipGachaCompanion={handleEquipGachaCompanion}
            onTavernPurchaseOrReward={handleTavernPurchaseOrReward}
          />
        )}

        {activeWb?.id === 'academy' && (
          <ScholarAcademyWorkbench
            activeTab={activeWb.tab}
            onSelectTab={(tab) => switchWorkbenchTab(tab)}
            onClose={closeWorkbench}
            isInert={workbenchInert}
            subSheetId={activeSubId === 'quick_travel' ? null : activeSubId}
            onOpenSubSheet={(id) => openSubSheet(id)}
            onCloseSubSheet={closeSubSheet}
            onOpenLanguagePacks={() => openWorkbench('system', { tab: 'language' })}
            activeTargetLang={activeTargetLang}
            activeLanguageBadge={activeLanguageBadge}
            hero={hero}
            onUpdateHero={setHero}
            onOpenGachaFromEstate={() => openWorkbench('armory', { tab: 'gacha' })}
            fsrsStore={fsrsStore}
            onHarvestDarkSeed={(conceptId, isCorrect) => {
              const res = harvestDarkSeed(fsrsStore, conceptId, isCorrect);
              setFsrsStore(res.nextStore);
              saveFsrsMemoryStore(res.nextStore);
              if (isCorrect) {
                setDailyLoopState((prev) => {
                  const tick = recordFsrsReviewTick(prev, 1);
                  saveDailyLoopState(tick.nextState);
                  return tick.nextState;
                });
              }
            }}
            onStartBountyHunt={() => {
              const bountyEnc = buildBountyHuntEncounter(fsrsStore, hero.level);
              startEncounter(bountyEnc);
            }}
            onRecordPracticeReview={handleRecordPracticeReview}
            onCompleteFluencyBlitz={(summary: FluencyBlitzSummary) => {
              setDailyLoopState((prev) => {
                const res = recordDailyLoopActivity(prev, 'fluency_blitz');
                saveDailyLoopState(res.nextState);
                return res.nextState;
              });
              setHero((prev) => ({
                ...prev,
                gold: prev.gold + Math.max(15, summary.correctCount * 4),
                xp: prev.xp + Math.max(20, summary.correctCount * 5),
              }));
            }}
            isGamepadConnected={gamepadConnected}
            affixOverrides={affixOverrides}
            clozeClearedIds={clozeClearedIds}
            onClozeSolved={(payload) => handleClozeSolved(payload)}
            onCompleteScrollDebug={handleCompleteScrollDebug}
            onSaveCefrResult={handleSaveCefrResult}
            onSelectRecommendedChapter={(chId) => {
              setSelectedChapter(chId);
              openWorkbench('atlas', { tab: 'campaign' });
            }}
            onCompleteRoleplayDuel={handleCompleteRoleplayDuel}
            onCompleteRoleplaySession={handleCompleteRoleplaySession}
            onCompleteShadowingAnalysis={handleCompleteShadowingAnalysis}
            onHuntShadowMimic={handleHuntShadowMimic}
            onReviewSrsWord={handleReviewSrsWord}
            onCompleteBlitz={handleCompleteBlitz}
            quickBlitzRequest={quickBlitzRequest}
            onClearQuickBlitz={() => setQuickBlitzRequest(null)}
            onQuickReviewWeakWords={(wordKeys) => {
              setQuickBlitzRequest({
                id: Date.now(),
                wordKeys,
                titleVi: `Ôn Nhanh ${wordKeys.length} Từ Hay Sai`,
              });
            }}
            capturedWordsList={capturedWordsList}
            capturedWordsPendingCount={capturedWordsPendingCount}
            capturedWordsMasteredCount={capturedWordsMasteredCount}
            onCapturedSyncCodeChanged={(nextCode) =>
              setHero((prev) =>
                prev.cloudSyncCode === nextCode ? prev : { ...prev, cloudSyncCode: nextCode }
              )
            }
            onQueueCapturedWordToSrs={(item: CapturedWebWordItem) => {
              const cleanWord = item.word.trim();
              if (!cleanWord) return false;
              const wordKey = cleanWord.toLowerCase();
              const alreadyQueued = hero.cursedQueue.some(
                (c) => c.word.trim().toLowerCase() === wordKey
              );
              const now = Date.now();
              const meaningVi = item.meaningHint.trim() || 'Từ vựng bắt từ Web';
              const contextEn =
                item.contextSentence.trim() ||
                `Review "${cleanWord}" from your web reading.`;
              setHero((prev) => {
                const existingKeys = new Set(
                  prev.cursedQueue.map((c) => c.word.trim().toLowerCase())
                );
                const nextLexicon = {
                  ...prev.lexicon,
                  [wordKey]: {
                    word: cleanWord,
                    phonetic: prev.lexicon[wordKey]?.phonetic ?? '',
                    meaningVi,
                    exampleEn: contextEn,
                    chapterId: prev.lexicon[wordKey]?.chapterId ?? 'clockwork',
                    monsterSourceVi: item.sourceTitle.trim() || 'Web Catcher Extension',
                    correctCount: prev.lexicon[wordKey]?.correctCount ?? 0,
                    wrongCount: prev.lexicon[wordKey]?.wrongCount ?? 0,
                    lastSeenAt: now,
                    srs: prev.lexicon[wordKey]?.srs,
                  },
                };
                if (existingKeys.has(wordKey)) return { ...prev, lexicon: nextLexicon };
                const cursedItem: CursedWord = {
                  id: `cursed-web-${wordKey}-${now}`,
                  word: cleanWord,
                  meaningVi,
                  chapterId: 'clockwork',
                  addedAt: now,
                  challenge: {
                    id: `web-ch-${now}`,
                    skill: 'reading',
                    focusWord: cleanWord,
                    focusMeaningVi: meaningVi,
                    exampleEn: contextEn,
                    passage: contextEn,
                    clueSubstring: cleanWord,
                    question: `Từ khóa "${cleanWord}" trong câu ngữ cảnh bắt từ web tương ứng với đáp án nào?`,
                    options: [cleanWord, 'resilient', 'ephemeral', 'pragmatic'].map(
                      (opt, idx) =>
                        idx > 0 && opt.toLowerCase() === wordKey ? 'coherent' : opt
                    ),
                    correctIndex: 0,
                    explanationVi: `Từ mục tiêu trong ngữ cảnh gốc là "${cleanWord}".`,
                  },
                };
                return {
                  ...prev,
                  lexicon: nextLexicon,
                  cursedQueue: [...prev.cursedQueue, cursedItem].slice(-18),
                };
              });
              return !alreadyQueued;
            }}
            onMasterCapturedWordReward={(item, reward) => {
              const cleanWord = item.word.trim();
              const wordKey = cleanWord.toLowerCase();
              const now = Date.now();
              setHero((prev) => {
                let nextLevel = prev.level;
                let nextXp = prev.xp + reward.xp;
                let nextXpToNext = prev.xpToNext;
                while (nextXp >= nextXpToNext) {
                  nextXp -= nextXpToNext;
                  nextLevel += 1;
                  nextXpToNext = Math.round(nextXpToNext * 1.35);
                }
                const existingLex = prev.lexicon[wordKey];
                return recordLexiPassProgress(
                  {
                    ...prev,
                    level: nextLevel,
                    xp: nextXp,
                    xpToNext: nextXpToNext,
                    gold: prev.gold + reward.gold,
                    learningActivity: recordDailyLearningActivity(prev.learningActivity, {
                      wordsStudied: 1,
                      correctCount: 1,
                      wrongCount: 0,
                      sessionsCount: 1,
                    }),
                    lexicon: {
                      ...prev.lexicon,
                      [wordKey]: {
                        word: cleanWord,
                        phonetic: existingLex?.phonetic ?? '',
                        meaningVi:
                          item.meaningHint.trim() ||
                          existingLex?.meaningVi ||
                          'Từ vựng bắt từ Web',
                        exampleEn:
                          item.contextSentence.trim() || existingLex?.exampleEn || cleanWord,
                        chapterId: existingLex?.chapterId ?? 'clockwork',
                        monsterSourceVi: item.sourceTitle.trim() || 'Web Catcher Extension',
                        correctCount: (existingLex?.correctCount ?? 0) + 1,
                        wrongCount: existingLex?.wrongCount ?? 0,
                        lastSeenAt: now,
                        srs: existingLex?.srs,
                      },
                    },
                  },
                  'skill_practice',
                  1
                );
              });
              setDailyLoopState((prev) => {
                const res = recordDailyLoopActivity(prev, 'ai_or_extension');
                saveDailyLoopState(res.nextState);
                return res.nextState;
              });
            }}
            onCapturedCountsUpdated={(pending, mastered, updatedWords) => {
              setCapturedWordsPendingCount(pending);
              setCapturedWordsMasteredCount(mastered);
              if (updatedWords) {
                setCapturedWordsList(updatedWords);
                setFsrsStore((prev) => {
                  const res = ingestExternalConcepts(
                    prev,
                    updatedWords.map((w) => ({
                      word: w.word,
                      meaningVi: w.meaningHint || w.word,
                      exampleEn: w.contextSentence || undefined,
                      language: 'en',
                      source: 'extension',
                    })),
                    'extension'
                  );
                  if (res.addedCount > 0) saveFsrsMemoryStore(res.nextStore);
                  return res.addedCount > 0 ? res.nextStore : prev;
                });
              }
            }}
            onResetSave={handleResetSave}
            onPatchWeaknessAction={handlePatchWeaknessAction}
            onMasteryRecommendedAction={handleMasteryRecommendedAction}
            customClearedIds={customClearedIds}
            hasCompletedStory={hasCompletedMainStory(hero)}
            defaultAuthorName={defaultPlayerName}
            onLikeCommunityDungeon={(dungeonId) =>
              setHero((prev) =>
                (prev.likedCommunityDungeonIds ?? []).includes(dungeonId)
                  ? prev
                  : {
                      ...prev,
                      likedCommunityDungeonIds: [
                        ...(prev.likedCommunityDungeonIds ?? []),
                        dungeonId,
                      ],
                    }
              )
            }
            onStartEncounter={startEncounter}
            pendingSharedDungeonCode={pendingSharedDungeonCode}
            onClearSharedDungeonCode={() => setPendingSharedDungeonCode(null)}
            onSaveDocKeyTerms={handleSaveDocKeyTerms}
          />
        )}

        {activeWb?.id === 'hall' && (
          <GuildArenaWorkbench
            activeTab={activeWb.tab}
            onSelectTab={(tab) => switchWorkbenchTab(tab)}
            onClose={closeWorkbench}
            isInert={workbenchInert}
            subSheetId={activeSubId === 'quick_travel' ? null : activeSubId}
            onOpenSubSheet={(id) => openSubSheet(id)}
            onCloseSubSheet={closeSubSheet}
            isOnline={isOnline}
            onJumpOfflineCampaign={() => openWorkbench('atlas', { tab: 'campaign' })}
            onJumpOfflineMemory={() => openWorkbench('academy', { tab: 'memory' })}
            hero={hero}
            defaultPlayerName={getSavedPlayerName() || ''}
            incomingClassroomCode={incomingClassroomCode}
            onClearClassroomCode={() => setIncomingClassroomCode(null)}
            incomingChallengeCode={incomingChallengeCode}
            onClearChallengeCode={() => setIncomingChallengeCode(null)}
            incomingGuildCode={incomingGuildCode}
            onClearGuildCode={() => setIncomingGuildCode(null)}
            lastWorldBossNotice={lastWorldBossNotice}
            onStartWorldBossRaid={handleStartWorldBossRaid}
            onArenaReward={handleArenaReward}
            onPvpMatchComplete={({ won, newRating, goldReward, shardsReward }) =>
              setHero((prev) => {
                const updated: HeroSaveState = {
                  ...prev,
                  pvpRating: Math.max(800, Math.round(newRating)),
                  pvpWins: (prev.pvpWins ?? 0) + (won ? 1 : 0),
                  gold: prev.gold + goldReward,
                  runeShards: prev.runeShards + shardsReward,
                };
                if (!won) return updated;
                return recordLexiPassProgress(
                  recordLexiPassProgress(updated, 'pvp_or_realtime', 1),
                  'battle_win',
                  1
                );
              })
            }
            onRealtimeMatchComplete={(payload: RealtimeMatchRewardPayload) =>
              setHero((prev) => {
                const sameDate = prev.realtimeRewardDate === payload.dateKey;
                const prevClaimed = sameDate
                  ? Math.max(0, prev.realtimeRewardsClaimedToday ?? 0)
                  : 0;
                const updated: HeroSaveState = {
                  ...prev,
                  gold: prev.gold + payload.goldReward,
                  runeShards: prev.runeShards + payload.shardsReward,
                  realtimeWins: (prev.realtimeWins ?? 0) + (payload.won ? 1 : 0),
                  realtimeRewardDate: payload.dateKey,
                  realtimeRewardsClaimedToday:
                    prevClaimed + (payload.rewardClaimed ? 1 : 0),
                };
                if (!payload.won) return updated;
                return recordLexiPassProgress(
                  recordLexiPassProgress(updated, 'pvp_or_realtime', 1),
                  'battle_win',
                  1
                );
              })
            }
            onGuildSync={(sync: StudyGuildSyncPayload) =>
              setHero((prev) => ({
                ...prev,
                guildId: sync.guildId,
                guildName: sync.guildName,
                guildBuffPercent: sync.guildBuffPercent,
              }))
            }
            onDonateGuildItem={(itemId) =>
              setHero((prev) => ({
                ...prev,
                inventory: prev.inventory.filter((g) => g.id !== itemId),
              }))
            }
            onBorrowGuildItem={(borrowed) =>
              setHero((prev) => ({ ...prev, borrowedGuildItem: borrowed }))
            }
            onReturnGuildItem={() =>
              setHero((prev) => ({ ...prev, borrowedGuildItem: null }))
            }
            onGuildRaidAttackSubmitted={(attackDate) =>
              setHero((prev) => {
                const sameDay = prev.guildRaidAttackDate === attackDate;
                const prevUsed = sameDay
                  ? Math.max(0, prev.guildRaidAttacksToday ?? 0)
                  : 0;
                return recordLexiPassProgress(
                  {
                    ...prev,
                    guildRaidAttackDate: attackDate,
                    guildRaidAttacksToday: prevUsed + 1,
                  },
                  'raid_or_daily',
                  1
                );
              })
            }
            onClaimGuildRaidChest={(weekKey) =>
              setHero((prev) => {
                const prevClaimed = prev.guildRaidClaimedWeeks ?? [];
                if (prevClaimed.includes(weekKey)) return prev;
                return {
                  ...prev,
                  gold: prev.gold + GUILD_RAID_CHEST_REWARD.gold,
                  runeShards: prev.runeShards + GUILD_RAID_CHEST_REWARD.runeShards,
                  summonTickets:
                    (prev.summonTickets ?? 0) + GUILD_RAID_CHEST_REWARD.summonTickets,
                  guildRaidClaimedWeeks: [...prevClaimed, weekKey],
                };
              })
            }
            onRaidDamageSubmitted={(weekKey, damageDealt) =>
              setHero((prev) =>
                recordLexiPassProgress(
                  {
                    ...prev,
                    raidContributedWeeks: {
                      ...(prev.raidContributedWeeks ?? {}),
                      [weekKey]: (prev.raidContributedWeeks?.[weekKey] ?? 0) + damageDealt,
                    },
                  },
                  'raid_or_daily',
                  1
                )
              )
            }
            onClaimGlobalRaidChest={(weekKey) =>
              setHero((prev) => {
                const prevClaimed = prev.raidClaimedWeeks ?? [];
                if (prevClaimed.includes(weekKey)) return prev;
                return {
                  ...prev,
                  summonTickets: (prev.summonTickets ?? 0) + 2,
                  gold: prev.gold + 250,
                  runeShards: prev.runeShards + 10,
                  raidClaimedWeeks: [...prevClaimed, weekKey],
                };
              })
            }
            onGuildChanged={handleGuildChanged}
            onClaimGuildChest={handleClaimGuildChest}
            urgentTabId={
              notifications.urgentDot.targetWorkbench === 'hall'
                ? notifications.urgentDot.targetTab
                : null
            }
          />
        )}

        {activeWb?.id === 'chronicle' && (
          <ChronicleCodexWorkbench
            activeTab={activeWb.tab}
            onSelectTab={(tab) => switchWorkbenchTab(tab)}
            onClose={closeWorkbench}
            isInert={workbenchInert}
            subSheetId={activeSubId === 'quick_travel' ? null : activeSubId}
            onOpenSubSheet={(id) => openSubSheet(id)}
            onCloseSubSheet={closeSubSheet}
            hero={hero}
            onUpdateHero={setHero}
            onUpdateStoryProgress={(nextProgress: StoryProgressState, bonusGold = 0) =>
              setHero((prev) => ({
                ...prev,
                gold: prev.gold + Math.max(0, bonusGold),
                storyProgress: nextProgress,
              }))
            }
            onPlayCommunityStory={handlePlayCommunityStory}
            onLikeCommunityStory={(storyId) =>
              setHero((prev) =>
                (prev.likedCommunityStoryIds ?? []).includes(storyId)
                  ? prev
                  : {
                      ...prev,
                      likedCommunityStoryIds: [
                        ...(prev.likedCommunityStoryIds ?? []),
                        storyId,
                      ],
                    }
              )
            }
            onReplayCutscene={handleReplayCutscene}
            onClaimAchievement={handleClaimAchievement}
            onClaimAllAchievements={handleClaimAllAchievements}
            onToggleBadge={handleToggleBadge}
            onSelectGoalTrack={handleSelectGoalTrack}
            onClaimGoalTrackDaily={handleClaimGoalTrackDaily}
            onClaimGoalTrackMilestone={handleClaimGoalTrackMilestone}
            onClaimDailyQuest={handleClaimDailyQuest}
          />
        )}

        {activeWb?.id === 'system' && (
          <SystemQuickDrawer
            activeTab={activeWb.tab}
            onSelectTab={(tab) => switchWorkbenchTab(tab)}
            onClose={closeWorkbench}
            isInert={workbenchInert}
            hero={hero}
            activeLanguagePackId={activeLanguagePackId}
            onSelectActiveLanguagePackId={handleSelectActivePackId}
            onStartPackBattle={(encounter, packId) => {
              handleSelectActivePackId(packId);
              startEncounter(encounter);
            }}
            onOpenEnglishCampaign={() => {
              handleSelectActivePackId('en-cefr');
              openWorkbench('atlas', { tab: 'campaign' });
            }}
            isGamepadConnected={gamepadConnected}
            gamepadName={gamepadName}
            isFullscreen={isFullscreen}
            onToggleFullscreen={handleToggleFullscreen}
            onSaveRestored={handleSaveRestored}
            onSyncCodeUpdated={(syncCode, updatedAt) =>
              setHero((prev) => {
                const updated: HeroSaveState = {
                  ...prev,
                  cloudSyncCode: syncCode,
                  cloudLastSyncedAt: updatedAt,
                };
                try {
                  localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
                } catch {
                  // ignore quota errors
                }
                return updated;
              })
            }
            onApplyPulledHero={(rawHeroState, syncCode, updatedAt) => {
              const merged = mergeGuestAndCloudHero(hero, {
                ...rawHeroState,
                cloudSyncCode: syncCode,
                cloudLastSyncedAt: updatedAt,
              });
              const normalized = normalizeHeroState(merged);
              try {
                localStorage.setItem(STORAGE_KEY, JSON.stringify(normalized));
              } catch {
                // ignore quota errors
              }
              setHero(normalized);
              setHasSavedProgress(
                normalized.clearedNodeIds.length > 0 ||
                  normalized.xp > 0 ||
                  normalized.tutorialCompleted
              );
              closeWorkbench();
            }}
            canInstallPwa={canInstallPwa}
            onInstallPwa={() => {
              playClick();
              void handleInstallPwa();
            }}
            onChangeGraphicsMode={(mode) => {
              playClick();
              setHero((prev) => ({ ...prev, graphicsMode: mode }));
            }}
            onToggleParallax={(enabled) => {
              playClick();
              setHero((prev) => ({ ...prev, parallaxEnabled: enabled }));
            }}
            onToggleFastBattleMode={handleToggleFastBattleMode}
            onToggleHotkeyHints={() => {
              playClick();
              setHero((prev) => ({
                ...prev,
                showHotkeyHints: !(prev.showHotkeyHints ?? true),
              }));
            }}
            onToggleHaptics={handleToggleHaptics}
            a11yPrefs={a11yPrefs}
            onUpdateA11yPrefs={handleUpdateA11yPrefs}
            urgentTabId={
              notifications.urgentDot.targetWorkbench === 'system'
                ? notifications.urgentDot.targetTab
                : null
            }
          />
        )}
      </Suspense>

      {/* Layer 3: Global Quick Travel Drawer (Ctrl+K / M) */}
      {activeSubId === 'quick_travel' && (
        <QuickTravelDrawer
          activeTargetLang={activeTargetLang}
          onSelectEntry={handleQuickTravelSelect}
          onClose={closeSubSheet}
        />
      )}

      {/* Mandatory Narrative Overlays */}
      {pendingTowerEvent && (
        <TowerEventModal
          hero={hero}
          nextFloor={pendingTowerEvent.nextFloor}
          currentHp={pendingTowerEvent.carriedHp}
          maxHp={pendingTowerEvent.maxHp}
          event={pendingTowerEvent.event}
          onCompleteEvent={handleCompleteTowerEvent}
        />
      )}

      {endingChoiceOpen && (
        <EndingChoiceModal hero={hero} onSelectEnding={handleSelectEnding} />
      )}

      {activeUnlockCeremonyDef && (
        <AreaUnlockCeremonyModal
          milestone={activeUnlockCeremonyDef}
          queuePosition={1}
          queueTotal={isUnlockCeremonyReplay ? 1 : pendingUnlockMilestones.length}
          isReplay={isUnlockCeremonyReplay}
          onAccept={() =>
            handleAcceptUnlockCeremony(
              activeUnlockCeremonyDef.id,
              isUnlockCeremonyReplay
            )
          }
        />
      )}

      {activeCutsceneDef && (
        <CutsceneOverlay
          key={activeCutsceneDef.id}
          cutscene={activeCutsceneDef}
          onComplete={handleCloseCutscene}
        />
      )}

      {activeCustomCutscene && (
        <CutsceneOverlay
          key={`custom-${activeCustomCutscene.cutscene.titleVi}`}
          cutscene={activeCustomCutscene.cutscene}
          customFrames={activeCustomCutscene.cutscene.frames}
          onComplete={handleCloseCustomCutscene}
        />
      )}

      {/* Toasts */}
      {activeAchievementToast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed top-14 right-3 sm:right-4 z-[65] pointer-events-none max-w-xs sm:max-w-sm"
        >
          <div
            className="pixel-panel bg-[#121624]/95 border-2 px-3.5 py-3 shadow-[0_8px_28px_rgba(0,0,0,0.75)] flex items-center gap-3 backdrop-blur-xs"
            style={{ borderColor: activeAchievementToast.badgeColor }}
          >
            <div
              className="w-10 h-10 bg-[#1c2236] border-2 flex items-center justify-center text-lg shrink-0"
              style={{ borderColor: activeAchievementToast.badgeColor }}
            >
              <span aria-hidden="true">{activeAchievementToast.badgeIcon}</span>
            </div>
            <div className="min-w-0">
              <div className="font-pixel text-[10px] uppercase tracking-wider text-amber-300">
                Mở Khóa Thành Tựu!
              </div>
              <div className="text-xs sm:text-sm font-bold text-white truncate">
                {activeAchievementToast.titleVi}
              </div>
            </div>
          </div>
        </div>
      )}

      {gemDropToast && (
        <div
          role="status"
          aria-live="polite"
          className={`fixed ${activeAchievementToast ? 'top-36' : 'top-14'} right-4 z-[60] pointer-events-none flex items-center gap-2 rounded-xl border-2 border-cyan-400/80 bg-[#121624]/95 px-4 py-3 text-xs sm:text-sm font-bold text-cyan-200 shadow-2xl backdrop-blur`}
        >
          <Sparkles className="w-4 h-4 text-cyan-300 shrink-0" />
          <span>{gemDropToast}</span>
        </div>
      )}

      {gamepadToast && (
        <div
          role="status"
          aria-live="polite"
          data-testid="gamepad-toast"
          className="fixed bottom-16 md:bottom-4 left-1/2 -translate-x-1/2 z-[64] pointer-events-none max-w-sm w-[calc(100%-2rem)]"
        >
          <div className="pixel-panel bg-[#121624]/95 border-2 border-emerald-400/85 px-4 py-2.5 shadow-[0_8px_28px_rgba(0,0,0,0.8)] flex items-center gap-2.5 text-xs sm:text-sm text-emerald-100">
            <Gamepad2 className="w-4 h-4 text-emerald-300 shrink-0" aria-hidden="true" />
            <span className="truncate">{gamepadToast}</span>
          </div>
        </div>
      )}

      {lockedFeatureToast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-20 md:bottom-16 left-1/2 -translate-x-1/2 z-[62] max-w-md w-[calc(100%-2rem)] pointer-events-none"
        >
          <div className="pixel-panel bg-[#121624]/95 border-2 border-amber-400/85 px-4 py-2.5 shadow-[0_8px_28px_rgba(0,0,0,0.8)] flex items-center gap-2.5 text-xs sm:text-sm text-amber-100">
            <Lock className="w-4 h-4 text-amber-300 shrink-0" aria-hidden="true" />
            <span>{lockedFeatureToast}</span>
          </div>
        </div>
      )}

      <BattleTransitionOverlay
        triggerKey={battleTransitionKey}
        fastBattleMode={Boolean(hero.fastBattleMode)}
        accentTone={activeEncounter?.kind === 'boss' ? 'gold' : 'violet'}
      />
      <PwaUpdateBanner />
    </div>
  );
}

export default function App() {
  return (
    <ScreenStackProvider initialRoot="landing">
      <SpatialNavProvider>
        <AppShell />
      </SpatialNavProvider>
    </ScreenStackProvider>
  );
}
