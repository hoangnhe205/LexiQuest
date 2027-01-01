/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */
import { Suspense, lazy, useCallback, useEffect, useRef, useState } from 'react';
import { Gamepad2, Lock, Sparkles, WifiOff, X } from 'lucide-react';
import { BattleArena, type BattleCompletionPayload } from './components/BattleArena';
import { BattleTransitionOverlay } from './components/BattleTransitionOverlay';
import { CutsceneOverlay } from './components/CutsceneOverlay';
import { PixelModalLoader } from './components/PixelModalLoader';
import { PwaUpdateBanner } from './components/PwaUpdateBanner';
import { TitleScreen } from './components/TitleScreen';
import { TopBar } from './components/TopBar';
import { WorldMapView } from './components/WorldMapView';
import type { BossRushRunSummary } from './components/BossRushModal';
import type { GachaAltarTab } from './components/GachaAltarModal';
import type { LabyrinthRunSummary } from './components/LabyrinthModal';
import type { QuickBlitzRequest } from './components/LexiconView';
import type { RealtimeMatchRewardPayload } from './components/RealtimeRoomModal';
import type { RoleplayCompletionPayload } from './components/RoleplayTavernModal';
import type { RoleplayDuelCompletionPayload } from './components/RoleplayDuelModal';
import type { ScrollDebugCompletionPayload } from './components/ScrollDebuggerModal';
import type { ShadowingCompletionPayload } from './components/ShadowingCoachModal';
import type { StudyGuildSyncPayload } from './components/StudyGuildModal';
import type { TowerEventResolution } from './components/TowerEventModal';
import { createGem, ensureForgeFields } from './utils/forgeSystem';
import { GEM_META, type GemItem, type GemType } from './types/forge';
import {
  useBattleRewards,
  type BattleDiaryDropResult,
} from './hooks/useBattleRewards';
import { useForgeActions } from './hooks/useForgeActions';
import { useOnlineStatus } from './hooks/useOnlineStatus';
import { usePwaInstall } from './hooks/usePwaInstall';

const AchievementsModal = lazy(() =>
  import('./components/AchievementsModal').then((m) => ({ default: m.AchievementsModal }))
);
const AnalyticsView = lazy(() =>
  import('./components/AnalyticsView').then((m) => ({ default: m.AnalyticsView }))
);
const AreaUnlockCeremonyModal = lazy(() =>
  import('./components/AreaUnlockCeremonyModal').then((m) => ({
    default: m.AreaUnlockCeremonyModal,
  }))
);
const AudioPodcastModal = lazy(() =>
  import('./components/AudioPodcastModal').then((m) => ({ default: m.AudioPodcastModal }))
);
const BossRushModal = lazy(() =>
  import('./components/BossRushModal').then((m) => ({ default: m.BossRushModal }))
);
const CampForgeView = lazy(() =>
  import('./components/CampForgeView').then((m) => ({ default: m.CampForgeView }))
);
const CefrExamModal = lazy(() =>
  import('./components/CefrExamModal').then((m) => ({ default: m.CefrExamModal }))
);
const CapturedWordsModal = lazy(() =>
  import('./components/CapturedWordsModal').then((m) => ({
    default: m.CapturedWordsModal,
  }))
);
const ClassSelectModal = lazy(() =>
  import('./components/ClassSelectModal').then((m) => ({ default: m.ClassSelectModal }))
);
const ClassroomArenaModal = lazy(() =>
  import('./components/ClassroomArenaModal').then((m) => ({
    default: m.ClassroomArenaModal,
  }))
);
const CloudSaveModal = lazy(() =>
  import('./components/CloudSaveModal').then((m) => ({ default: m.CloudSaveModal }))
);
const CompanionModal = lazy(() =>
  import('./components/CompanionModal').then((m) => ({ default: m.CompanionModal }))
);
const CommunityStoryModal = lazy(() =>
  import('./components/CommunityStoryModal').then((m) => ({
    default: m.CommunityStoryModal,
  }))
);
const CustomDungeonModal = lazy(() =>
  import('./components/CustomDungeonModal').then((m) => ({ default: m.CustomDungeonModal }))
);
const DocDungeonModal = lazy(() =>
  import('./components/DocDungeonModal').then((m) => ({ default: m.DocDungeonModal }))
);
const DailyDungeonView = lazy(() =>
  import('./components/DailyDungeonView').then((m) => ({ default: m.DailyDungeonView }))
);
const DailyQuestsModal = lazy(() =>
  import('./components/DailyQuestsModal').then((m) => ({ default: m.DailyQuestsModal }))
);
const EndingChoiceModal = lazy(() =>
  import('./components/EndingChoiceModal').then((m) => ({ default: m.EndingChoiceModal }))
);
const EndlessTowerModal = lazy(() =>
  import('./components/EndlessTowerModal').then((m) => ({ default: m.EndlessTowerModal }))
);
const GachaAltarModal = lazy(() =>
  import('./components/GachaAltarModal').then((m) => ({ default: m.GachaAltarModal }))
);
const GhostArenaModal = lazy(() =>
  import('./components/GhostArenaModal').then((m) => ({ default: m.GhostArenaModal }))
);
const GlobalRaidModal = lazy(() =>
  import('./components/GlobalRaidModal').then((m) => ({ default: m.GlobalRaidModal }))
);
const GoalTrackModal = lazy(() =>
  import('./components/GoalTrackModal').then((m) => ({ default: m.GoalTrackModal }))
);
const GuildModal = lazy(() =>
  import('./components/GuildModal').then((m) => ({ default: m.GuildModal }))
);
const LabyrinthModal = lazy(() =>
  import('./components/LabyrinthModal').then((m) => ({ default: m.LabyrinthModal }))
);
const LanguagePackModal = lazy(() =>
  import('./components/LanguagePackModal').then((m) => ({
    default: m.LanguagePackModal,
  }))
);
const LearningAnalyticsModal = lazy(() =>
  import('./components/LearningAnalyticsModal').then((m) => ({
    default: m.LearningAnalyticsModal,
  }))
);
const LexiconView = lazy(() =>
  import('./components/LexiconView').then((m) => ({ default: m.LexiconView }))
);
const LexiPassModal = lazy(() =>
  import('./components/LexiPassModal').then((m) => ({ default: m.LexiPassModal }))
);
const MemoryLibraryModal = lazy(() =>
  import('./components/MemoryLibraryModal').then((m) => ({ default: m.MemoryLibraryModal }))
);
const MemoryHubModal = lazy(() =>
  import('./components/MemoryHubModal').then((m) => ({ default: m.MemoryHubModal }))
);
const FluencyBlitzModal = lazy(() =>
  import('./components/FluencyBlitzModal').then((m) => ({ default: m.FluencyBlitzModal }))
);
const ClozeDeductionModal = lazy(() =>
  import('./components/ClozeDeductionModal').then((m) => ({
    default: m.ClozeDeductionModal,
  }))
);
const LanguageWeaponLabModal = lazy(() =>
  import('./components/LanguageWeaponLabModal').then((m) => ({
    default: m.LanguageWeaponLabModal,
  }))
);
const ToneBladeModal = lazy(() =>
  import('./components/ToneBladeModal').then((m) => ({
    default: m.ToneBladeModal,
  }))
);
const CelestialBrushModal = lazy(() =>
  import('./components/CelestialBrushModal').then((m) => ({
    default: m.CelestialBrushModal,
  }))
);
const MasteryConstellationModal = lazy(() =>
  import('./components/MasteryConstellationModal').then((m) => ({
    default: m.MasteryConstellationModal,
  }))
);
const PvpArenaModal = lazy(() =>
  import('./components/PvpArenaModal').then((m) => ({ default: m.PvpArenaModal }))
);
const RealtimeRoomModal = lazy(() =>
  import('./components/RealtimeRoomModal').then((m) => ({ default: m.RealtimeRoomModal }))
);
const RoleplayTavernModal = lazy(() =>
  import('./components/RoleplayTavernModal').then((m) => ({
    default: m.RoleplayTavernModal,
  }))
);
const RoleplayDuelModal = lazy(() =>
  import('./components/RoleplayDuelModal').then((m) => ({
    default: m.RoleplayDuelModal,
  }))
);
const ScholarEstateModal = lazy(() =>
  import('./components/ScholarEstateModal').then((m) => ({
    default: m.ScholarEstateModal,
  }))
);
const ScrollDebuggerModal = lazy(() =>
  import('./components/ScrollDebuggerModal').then((m) => ({
    default: m.ScrollDebuggerModal,
  }))
);
const ShadowingCoachModal = lazy(() =>
  import('./components/ShadowingCoachModal').then((m) => ({
    default: m.ShadowingCoachModal,
  }))
);
const SpriteStudioModal = lazy(() =>
  import('./components/SpriteStudioModal').then((m) => ({
    default: m.SpriteStudioModal,
  }))
);
const StoryVNModal = lazy(() =>
  import('./components/StoryVNModal').then((m) => ({
    default: m.StoryVNModal,
  }))
);
const StudyGuildModal = lazy(() =>
  import('./components/StudyGuildModal').then((m) => ({ default: m.StudyGuildModal }))
);
const TavernModal = lazy(() =>
  import('./components/TavernModal').then((m) => ({ default: m.TavernModal }))
);
const TowerEventModal = lazy(() =>
  import('./components/TowerEventModal').then((m) => ({ default: m.TowerEventModal }))
);
const TownHubView = lazy(() =>
  import('./components/TownHubView').then((m) => ({ default: m.TownHubView }))
);
const WorldBossModal = lazy(() =>
  import('./components/WorldBossModal').then((m) => ({ default: m.WorldBossModal }))
);
const AudioControlsModal = lazy(() =>
  import('./components/AudioControlsModal').then((m) => ({
    default: m.AudioControlsModal,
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
  type GameView,
  type GoalTrackId,
  type HeroSaveState,
  type LabyrinthNode,
  type LabyrinthRunState,
  type LegacyCompanionId,
  type StoryProgressState,
  type TacticalHeroClassId,
} from './types/game';
import type { DocDungeonKeyTerm } from './utils/docDungeon';
import type { CapturedWebWordItem } from './components/CapturedWordsModal';
import type { FluencyBlitzSummary } from './components/FluencyBlitzModal';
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
import type { BattleMistakeRecord } from './utils/postBattleCoach';
import {
  getActiveLanguagePackId,
  listAllLanguagePackManifests,
  savePackProgress,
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
  ACHIEVEMENTS_CATALOG,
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
import {
  computeMasteryConstellation,
  type ConstellationRecommendedAction,
} from './utils/masteryConstellation';
import {
  AVATAR_FRAME_CATALOG,
  countClaimableLexiPassItems,
  getLexiPassTier,
  normalizeLexiPassState,
  recordLexiPassProgress,
  syncLexiPassPeriod,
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
} from './utils/sfx8bit';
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
  getAvailableSkillPoints,
} from './utils/stats';
import {
  getHeroClassSpec,
  normalizeHeroClassId,
} from './utils/tacticalBuild';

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

export default function App() {
  const { lang, setLang, t } = useI18n();
  const isOnline = useOnlineStatus();
  const [offlineBannerDismissed, setOfflineBannerDismissed] = useState(false);
  const [audioControlsOpen, setAudioControlsOpen] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState<boolean>(() =>
    isFullscreenActive()
  );
  const [audioMuted, setAudioMuted] = useState<boolean>(
    () => loadAudioMixerSettings().muted
  );
  const [gamepadConnected, setGamepadConnected] = useState(false);
  const [gamepadName, setGamepadName] = useState<string | null>(null);
  const [gamepadToast, setGamepadToast] = useState<string | null>(null);
  const initial = loadHeroState();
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
  const [view, setView] = useState<GameView>('TITLE');
  const [selectedChapter, setSelectedChapter] = useState<ChapterId>('meadow');
  const [activeEncounter, setActiveEncounter] = useState<EncounterNode | null>(null);
  const [towerStartHp, setTowerStartHp] = useState<number | undefined>(undefined);
  const [battleSessionKey, setBattleSessionKey] = useState(0);
  const [battleTransitionKey, setBattleTransitionKey] = useState(0);
  const prevViewForTransitionRef = useRef<GameView>('TITLE');
  const prevBattleSessionRef = useRef<number>(0);

  // Kích hoạt chuyển cảnh Diamond Wipe khi vào trận mới (từ Bản đồ/Thị trấn/Mê cung/Tháp) hoặc rời trận
  useEffect(() => {
    const prevView = prevViewForTransitionRef.current;
    const prevSession = prevBattleSessionRef.current;
    const enteringNewBattle =
      view === 'BATTLE' &&
      (prevView !== 'BATTLE' || battleSessionKey !== prevSession);
    const leavingBattle = prevView === 'BATTLE' && view !== 'BATTLE';

    if (enteringNewBattle || leavingBattle) {
      setBattleTransitionKey((k) => k + 1);
    }

    prevViewForTransitionRef.current = view;
    prevBattleSessionRef.current = battleSessionKey;
  }, [view, battleSessionKey]);
  const [showClassModal, setShowClassModal] = useState(false);
  const [cloudModalOpen, setCloudModalOpen] = useState(false);
  const [spriteStudioOpen, setSpriteStudioOpen] = useState(false);
  const [dailyModalOpen, setDailyModalOpen] = useState(false);
  const [towerModalOpen, setTowerModalOpen] = useState(false);
  const [pendingTowerEvent, setPendingTowerEvent] = useState<{
    nextFloor: number;
    carriedHp: number;
    maxHp: number;
    event: TowerMysteryEvent;
  } | null>(null);
  const [customDungeonModalOpen, setCustomDungeonModalOpen] = useState(false);
  const [docDungeonModalOpen, setDocDungeonModalOpen] = useState(false);
  const [capturedWordsModalOpen, setCapturedWordsModalOpen] = useState(false);
  const [capturedWordsList, setCapturedWordsList] = useState<
    CapturedWebWordItem[]
  >([]);
  const [capturedWordsPendingCount, setCapturedWordsPendingCount] = useState(0);
  const [capturedWordsMasteredCount, setCapturedWordsMasteredCount] = useState(0);
  const [tavernModalOpen, setTavernModalOpen] = useState(false);
  const [roleplayTavernModalOpen, setRoleplayTavernModalOpen] = useState(false);
  const [roleplayDuelModalOpen, setRoleplayDuelModalOpen] = useState(false);
  const [storyVNModalOpen, setStoryVNModalOpen] = useState(false);
  const [worldBossModalOpen, setWorldBossModalOpen] = useState(false);
  const [globalRaidModalOpen, setGlobalRaidModalOpen] = useState(false);
  const [ghostArenaModalOpen, setGhostArenaModalOpen] = useState(false);
  const [pvpArenaModalOpen, setPvpArenaModalOpen] = useState(false);
  const [realtimeRoomModalOpen, setRealtimeRoomModalOpen] = useState(false);
  const [classroomModalOpen, setClassroomModalOpen] = useState(false);
  const [languagePackModalOpen, setLanguagePackModalOpen] = useState(false);
  const [activeLanguagePackId, setActiveLanguagePackId] = useState<string>(() =>
    getActiveLanguagePackId()
  );
  const activeLanguageBadge = (() => {
    const manifest = listAllLanguagePackManifests().find(
      (m) => m.id === activeLanguagePackId
    );
    return manifest?.badge ?? 'EN';
  })();
  const [incomingClassroomCode, setIncomingClassroomCode] = useState<
    string | null
  >(null);
  const [studyGuildModalOpen, setStudyGuildModalOpen] = useState(false);
  const [companionModalOpen, setCompanionModalOpen] = useState(false);
  const [achievementsModalOpen, setAchievementsModalOpen] = useState(false);
  const [audioPodcastModalOpen, setAudioPodcastModalOpen] = useState(false);
  const [shadowingCoachOpen, setShadowingCoachOpen] = useState(false);
  const [scrollDebuggerOpen, setScrollDebuggerOpen] = useState(false);
  const [masteryConstellationOpen, setMasteryConstellationOpen] = useState(false);
  const [lexiPassModalOpen, setLexiPassModalOpen] = useState(false);
  const [scholarEstateModalOpen, setScholarEstateModalOpen] = useState(false);
  const [cefrExamModalOpen, setCefrExamModalOpen] = useState(false);
  const [achievementToastQueue, setAchievementToastQueue] = useState<
    Achievement25Definition[]
  >([]);
  const achievementsInitializedRef = useRef(false);
  const [guildModalOpen, setGuildModalOpen] = useState(false);
  const [learningAnalyticsOpen, setLearningAnalyticsOpen] = useState(false);
  const [memoryLibraryOpen, setMemoryLibraryOpen] = useState(false);
  const [memoryHubOpen, setMemoryHubOpen] = useState(false);
  const [fluencyBlitzOpen, setFluencyBlitzOpen] = useState(false);
  const [clozeDeductionOpen, setClozeDeductionOpen] = useState(false);
  const [languageWeaponLabOpen, setLanguageWeaponLabOpen] = useState(false);
  const [toneBladeOpen, setToneBladeOpen] = useState(false);
  const [celestialBrushOpen, setCelestialBrushOpen] = useState(false);
  const [labyrinthClozeContext, setLabyrinthClozeContext] = useState<{
    encounterId: string;
    onSolved: () => void;
  } | null>(null);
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
  const [activeBattleClarityBuff, setActiveBattleClarityBuff] = useState(false);
  const [communityStoryModalOpen, setCommunityStoryModalOpen] = useState(false);
  const [activeCustomCutscene, setActiveCustomCutscene] = useState<{
    cutscene: CutsceneDefinition;
    onAfterClose?: () => void;
  } | null>(null);
  const [gachaModalOpen, setGachaModalOpen] = useState(false);
  const [gachaModalTab, setGachaModalTab] = useState<GachaAltarTab>('summon');
  const [goalTrackModalOpen, setGoalTrackModalOpen] = useState(false);
  const [bossRushModalOpen, setBossRushModalOpen] = useState(false);
  const [bossRushRun, setBossRushRun] = useState<{
    bossIndex: number;
    encounters: EncounterNode[];
    pickedAugmentIds: BossRushAugmentId[];
    totalTurns: number;
  } | null>(null);
  const [bossRushSummary, setBossRushSummary] =
    useState<BossRushRunSummary | null>(null);
  const [labyrinthModalOpen, setLabyrinthModalOpen] = useState(false);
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
  const [quickBlitzRequest, setQuickBlitzRequest] = useState<QuickBlitzRequest | null>(
    null
  );
  const [incomingChallengeCode, setIncomingChallengeCode] = useState<string | null>(
    null
  );
  const [incomingGuildCode, setIncomingGuildCode] = useState<string | null>(null);
  const [pendingSharedDungeonCode, setPendingSharedDungeonCode] = useState<
    string | null
  >(null);
  const [worldBossPlayerName, setWorldBossPlayerName] = useState(() =>
    getSavedPlayerName()
  );
  const [lastWorldBossNotice, setLastWorldBossNotice] = useState<string | null>(
    null
  );
  const [lastDailyDungeonNotice, setLastDailyDungeonNotice] = useState<
    string | null
  >(null);
  const [customClearedIds, setCustomClearedIds] = useState<string[]>(() =>
    loadCustomCleared()
  );

  // Tự động đọc link chia sẻ ?challenge=XXXXXX hoặc ?guild=XXXXXX
  useEffect(() => {
    const syncCode = getOrCreateCommunitySyncCode(hero.cloudSyncCode);
    fetch(resolveApiUrl(`/api/guilds/me?syncCode=${encodeURIComponent(syncCode)}`))
      .then((res) => (res.ok ? res.json() : null))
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
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hero.cloudSyncCode]);

  // Đồng bộ số lượng Từ Bắt Trên Web (Web Loot) đang chờ diệt cho chấm thông báo ở Thị Trấn
  useEffect(() => {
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
    fetch(apiUrl(`/api/captured-words/${encodeURIComponent(cleanCode)}`))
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
    };
  }, [hero.cloudSyncCode, view]);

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
      setView((prev) => (prev === 'TITLE' ? 'TOWN' : prev));
      setClassroomModalOpen(true);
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
      setView((prev) => (prev === 'TITLE' ? 'MAP' : prev));
      setDocDungeonModalOpen(true);
      params.delete('dungeon');
      const remaining = params.toString();
      const cleanUrl = remaining
        ? `${window.location.pathname}?${remaining}`
        : window.location.pathname;
      window.history.replaceState({}, '', cleanUrl);
    } else if (chCode && chCode.length === 6) {
      setIncomingChallengeCode(chCode);
      setView('TOWN');
      setGhostArenaModalOpen(true);
      window.history.replaceState({}, '', window.location.pathname);
    } else if (gCode && gCode.length === 6) {
      setIncomingGuildCode(gCode);
      setView('TOWN');
      setGuildModalOpen(true);
      window.history.replaceState({}, '', window.location.pathname);
    }
  }, []);

  const currentBgmTheme: Bgm8BitTheme =
    view === 'BATTLE' && activeEncounter
      ? activeEncounter.kind === 'boss' ||
        activeEncounter.id.startsWith('tower_floor_') ||
        activeEncounter.id.startsWith('boss_rush_') ||
        activeEncounter.id.startsWith('world_boss_')
        ? 'boss'
        : activeEncounter.chapterId
      : view === 'TOWN' || view === 'FORGE' || view === 'LEXICON' || view === 'ANALYTICS'
        ? 'town'
        : selectedChapter;

  const isBgmEnabled = bgmEnabledState;
  const currentBgmVolume = bgmVolumeState;

  useEffect(() => {
    return bgm8bit.subscribe((state) => {
      setBgmEnabledState(state.enabled);
      setBgmVolumeState(state.volume);
    });
  }, []);

  useEffect(() => {
    if (view !== 'BATTLE') {
      bgm8bit.setUrgentMode(false);
      bgm8bit.setBgmIntensity('normal');
    }
    if (view === 'TITLE') {
      bgm8bit.stop();
      return;
    }
    bgm8bit.playTheme(currentBgmTheme);
  }, [currentBgmTheme, isBgmEnabled, currentBgmVolume, view]);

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
      if (next) {
        triggerHaptic('tap', true);
      }
      return { ...prev, hapticsEnabled: next };
    });
    playClick();
  };

  const handleToggleBgm = () => {
    const nextEnabled = bgm8bit.toggleEnabled();
    setBgmEnabledState(nextEnabled);
    setHero((prev) => ({ ...prev, bgmEnabled: nextEnabled }));
    if (nextEnabled && view !== 'TITLE') {
      bgm8bit.playTheme(currentBgmTheme);
    }
    playClick();
  };

  const handleChangeBgmVolume = (val: number) => {
    const clamped = bgm8bit.setVolume(val);
    const shouldEnable = clamped > 0;
    bgm8bit.setEnabled(shouldEnable);
    setBgmVolumeState(clamped);
    setBgmEnabledState(shouldEnable);
    updateAudioMixerSettings({ bgmVolume: clamped, muted: false });
    setHero((prev) => ({
      ...prev,
      bgmEnabled: shouldEnable,
      bgmVolume: clamped,
    }));
    if (shouldEnable && view !== 'TITLE') {
      bgm8bit.unlockAudio();
      bgm8bit.playTheme(currentBgmTheme);
    }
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
    if (!nextMuted) {
      playClick();
    }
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
    if (isOnline) {
      setOfflineBannerDismissed(false);
    }
  }, [isOnline]);

  useEffect(() => {
    return subscribeAudioMixer((next) => {
      setAudioMuted(next.muted);
    });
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

    const mixer = loadAudioMixerSettings();
    setAudioMuted(mixer.muted);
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
      }
    };
    document.addEventListener('fullscreenchange', handleFullscreenChange);
    document.addEventListener('webkitfullscreenchange', handleFullscreenChange);
    window.addEventListener('keydown', handleGlobalKeyDown);
    return () => {
      document.removeEventListener('fullscreenchange', handleFullscreenChange);
      document.removeEventListener(
        'webkitfullscreenchange',
        handleFullscreenChange
      );
      window.removeEventListener('keydown', handleGlobalKeyDown);
    };
  }, [handleToggleFullscreen]);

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
    setHero((prev) => ({
      ...prev,
      fastBattleMode: !prev.fastBattleMode,
    }));
  };

  // Phím Escape đóng các modal thông thường (trừ cutscene/chọn kết cục/lễ mở khóa bắt buộc)
  useEffect(() => {
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (isTypingTarget(e.target)) return;
      if (activeCutscene || activeCustomCutscene || endingChoiceOpen || pendingTowerEvent) return;

      if (replayUnlockMilestoneId !== null) {
        setReplayUnlockMilestoneId(null);
      } else if (communityStoryModalOpen) {
        setCommunityStoryModalOpen(false);
      } else if (lexiPassModalOpen) {
        setLexiPassModalOpen(false);
      } else if (scholarEstateModalOpen) {
        setScholarEstateModalOpen(false);
      } else if (gachaModalOpen) {
        setGachaModalOpen(false);
      } else if (memoryLibraryOpen) {
        setMemoryLibraryOpen(false);
      } else if (learningAnalyticsOpen) {
        setLearningAnalyticsOpen(false);
      } else if (cefrExamModalOpen) {
        setCefrExamModalOpen(false);
      } else if (audioPodcastModalOpen) {
        setAudioPodcastModalOpen(false);
      } else if (achievementsModalOpen) {
        setAchievementsModalOpen(false);
      } else if (companionModalOpen) {
        setCompanionModalOpen(false);
      } else if (guildModalOpen) {
        setGuildModalOpen(false);
      } else if (ghostArenaModalOpen) {
        setGhostArenaModalOpen(false);
      } else if (studyGuildModalOpen) {
        setStudyGuildModalOpen(false);
      } else if (classroomModalOpen) {
        setClassroomModalOpen(false);
      } else if (languagePackModalOpen) {
        setLanguagePackModalOpen(false);
      } else if (realtimeRoomModalOpen) {
        setRealtimeRoomModalOpen(false);
      } else if (pvpArenaModalOpen) {
        setPvpArenaModalOpen(false);
      } else if (globalRaidModalOpen) {
        setGlobalRaidModalOpen(false);
      } else if (worldBossModalOpen) {
        setWorldBossModalOpen(false);
      } else if (fluencyBlitzOpen) {
        setFluencyBlitzOpen(false);
      } else if (memoryHubOpen) {
        setMemoryHubOpen(false);
      } else if (roleplayDuelModalOpen) {
        setRoleplayDuelModalOpen(false);
      } else if (storyVNModalOpen) {
        setStoryVNModalOpen(false);
      } else if (roleplayTavernModalOpen) {
        setRoleplayTavernModalOpen(false);
      } else if (tavernModalOpen) {
        setTavernModalOpen(false);
      } else if (docDungeonModalOpen) {
        setDocDungeonModalOpen(false);
      } else if (capturedWordsModalOpen) {
        setCapturedWordsModalOpen(false);
      } else if (customDungeonModalOpen) {
        setCustomDungeonModalOpen(false);
      } else if (towerModalOpen) {
        setTowerModalOpen(false);
      } else if (dailyModalOpen) {
        setDailyModalOpen(false);
      } else if (labyrinthModalOpen) {
        setLabyrinthModalOpen(false);
        setLabyrinthSummary(null);
      } else if (bossRushModalOpen) {
        setBossRushModalOpen(false);
        setBossRushSummary(null);
      } else if (goalTrackModalOpen) {
        setGoalTrackModalOpen(false);
      } else if (cloudModalOpen) {
        setCloudModalOpen(false);
      } else if (showClassModal && hero.heroClass) {
        setShowClassModal(false);
      }
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [
    activeCutscene,
    activeCustomCutscene,
    endingChoiceOpen,
    pendingTowerEvent,
    replayUnlockMilestoneId,
    communityStoryModalOpen,
    lexiPassModalOpen,
    scholarEstateModalOpen,
    gachaModalOpen,
    memoryLibraryOpen,
    learningAnalyticsOpen,
    cefrExamModalOpen,
    audioPodcastModalOpen,
    achievementsModalOpen,
    companionModalOpen,
    guildModalOpen,
    ghostArenaModalOpen,
    studyGuildModalOpen,
    realtimeRoomModalOpen,
    classroomModalOpen,
    languagePackModalOpen,
    pvpArenaModalOpen,
    globalRaidModalOpen,
    worldBossModalOpen,
    roleplayDuelModalOpen,
    memoryHubOpen,
    fluencyBlitzOpen,
    storyVNModalOpen,
    roleplayTavernModalOpen,
    tavernModalOpen,
    docDungeonModalOpen,
    capturedWordsModalOpen,
    customDungeonModalOpen,
    towerModalOpen,
    dailyModalOpen,
    labyrinthModalOpen,
    bossRushModalOpen,
    goalTrackModalOpen,
    cloudModalOpen,
    showClassModal,
    hero.heroClass,
  ]);

  // Tự động quét 25 Thành Tựu khi trạng thái người chơi thay đổi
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
      return {
        ...prev,
        unlockedAchievementIds: merged,
      };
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
    const towerNode = buildTowerEncounter(floor, ENCOUNTERS);
    setActiveEncounter(towerNode);
    setBattleSessionKey((k) => k + 1);
    setTowerModalOpen(false);
    setView('BATTLE');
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
      setView('TOWN');
      return;
    }

    setLastBattleGemDrop(null);
    setLastBattleTicketReward(null);
    setLastBattleDiaryDrop(null);
    setTowerStartHp(carriedHp);
    const towerNode = buildTowerEncounter(nextFloor, ENCOUNTERS);
    setActiveEncounter(towerNode);
    setBattleSessionKey((k) => k + 1);
    setView('BATTLE');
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
    const towerNode = buildTowerEncounter(res.nextFloor, ENCOUNTERS);
    setActiveEncounter(towerNode);
    setBattleSessionKey((k) => k + 1);
    setView('BATTLE');
  };

  const handleStartBossRush = () => {
    sfx.heavyCharge(hero.soundEnabled);
    const encounters = buildBossRushEncounters(ENCOUNTERS);
    setBossRushSummary(null);
    setBossRushModalOpen(false);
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
    setView('BATTLE');
  };

  const handleAdvanceBossRush = (
    pickedAugmentId: BossRushAugmentId,
    carriedHp: number,
    turnsUsed: number
  ) => {
    if (!bossRushRun) return;
    sfx.augmentPick(hero.soundEnabled);
    const nextIndex = bossRushRun.bossIndex + 1;
    const nextAugments = [...bossRushRun.pickedAugmentIds, pickedAugmentId];
    const nextTurns = bossRushRun.totalTurns + turnsUsed;
    const nextBoss = bossRushRun.encounters[nextIndex];
    if (!nextBoss) return;

    setBossRushRun({
      ...bossRushRun,
      bossIndex: nextIndex,
      pickedAugmentIds: nextAugments,
      totalTurns: nextTurns,
    });
    setLastBattleGemDrop(null);
    setLastBattleTicketReward(null);
    setLastBattleDiaryDrop(null);
    setTowerStartHp(carriedHp);
    setActiveEncounter(nextBoss);
    setBattleSessionKey((k) => k + 1);
    setView('BATTLE');
  };

  const handleFinishBossRush = (
    victory: boolean,
    bossesCleared: number,
    turnsUsed: number
  ) => {
    const todayKey = getLocalDateKey();
    const totalTurns = (bossRushRun?.totalTurns ?? 0) + turnsUsed;
    const pickedAugmentIds = bossRushRun?.pickedAugmentIds ?? [];
    const alreadyClaimedFullToday = hero.bossRushLastRewardDate === todayKey;
    const rewards = calculateBossRushRewards({
      bossesDefeated: bossesCleared,
      alreadyClaimedFullToday,
    });
    const isFullClear = victory && bossesCleared >= 3;
    const prevBestTurns = hero.bossRushBestTurns ?? null;
    const isNewBestTurns =
      isFullClear && (prevBestTurns === null || totalTurns < prevBestTurns);

    if (isFullClear) {
      playLevelUp();
    } else {
      playClick();
    }

    setHero((prev) => {
      const nextBestClears = isFullClear
        ? (prev.bossRushBestClears ?? 0) + 1
        : prev.bossRushBestClears ?? 0;
      const nextBestTurns = isFullClear
        ? prev.bossRushBestTurns
          ? Math.min(prev.bossRushBestTurns, totalTurns)
          : totalTurns
        : prev.bossRushBestTurns ?? null;

      return {
        ...prev,
        gold: prev.gold + rewards.gold,
        runeShards: prev.runeShards + rewards.runeShards,
        summonTickets: (prev.summonTickets ?? 0) + rewards.summonTickets,
        bossRushBestClears: nextBestClears,
        bossRushBestTurns: nextBestTurns,
        bossRushLastRewardDate: isFullClear
          ? todayKey
          : prev.bossRushLastRewardDate ?? null,
      };
    });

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
    setView('TOWN');
    setBossRushModalOpen(true);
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
    setHero((prev) => ({
      ...prev,
      activeLabyrinthRun: runWithCurrentNode,
    }));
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
    setLabyrinthModalOpen(false);
    setView('BATTLE');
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
      setView('TOWN');
      setLabyrinthModalOpen(true);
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
      setView('TOWN');
      setLabyrinthModalOpen(true);
      return;
    }

    const mods = computeLabyrinthModifiers(run);
    const effectiveMaxHp = getEffectiveLabyrinthMaxHp(run);
    const postBattleHeal = Math.round(
      effectiveMaxHp * mods.postBattleHealPercent
    );
    const goldEarned = calculateLabyrinthRoomGold(
      run.floor,
      battleInfo.nodeType,
      run
    );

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

    // Phá đảo Boss Tầng 3 -> Tổng kết & Thưởng Meta lớn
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
      setView('TOWN');
      setLabyrinthModalOpen(true);
      return;
    }

    // Hạ Boss Tầng 1 hoặc 2 -> Lên tầng kế, hồi thêm 25% HP & mở chọn 3 Di Vật thưởng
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
      setView('TOWN');
      setLabyrinthModalOpen(true);
      return;
    }

    // Thắng Combat / Elite -> Mở 3 thẻ Di Vật thưởng
    const rewardRelics = rollRelicChoices(
      completedRun,
      3,
      completedRun.seed +
        completedRun.floor * 419 +
        completedRun.clearedRoomsCount * 67
    ).map((r) => r.id);

    setHero((prev) => {
      const updated: HeroSaveState = {
        ...prev,
        activeLabyrinthRun: {
          ...completedRun,
          pendingRewardRelicIds: rewardRelics,
        },
      };
      return recordLexiPassProgress(
        grantBattleArcaneDew(updated, 1),
        'battle_win',
        1
      );
    });
    setView('TOWN');
    setLabyrinthModalOpen(true);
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
        if (res.crystallizedIds.length > 0) {
          saveFsrsMemoryStore(res.nextStore);
        }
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
      return {
        ...prev,
        gold: prev.gold + res.goldReward,
        goalTrack: res.nextState,
      };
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
    const bossNode = buildWorldBossEncounter(ENCOUNTERS);
    setActiveEncounter(bossNode);
    setBattleSessionKey((k) => k + 1);
    setWorldBossModalOpen(false);
    setView('BATTLE');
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
      if (leveledUp) {
        playLevelUp();
      }
      return {
        ...prev,
        level: nextLevel,
        xp: nextXp,
        xpToNext: nextXpToNext,
        gold: prev.gold + gold,
      };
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
        guildChestClaims: {
          ...prevClaims,
          [weekKey]: [...weekList, tier.id],
        },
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
        dailyState: {
          ...daily,
          claimedIds: [...daily.claimedIds, quest.id],
        },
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
      const rewardGold = isCorrect ? 5 : 0;
      const rewardXp = rating === 'good' || rating === 'easy' ? 8 : 0;
      return {
        ...prev,
        gold: prev.gold + rewardGold,
        xp: prev.xp + rewardXp,
        dailyState: {
          ...daily,
          srsReviewedToday: daily.srsReviewedToday + 1,
        },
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
      payload.completedFullRun &&
      payload.correctCount > 0 &&
      runsToday < DAILY_LIMIT;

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

      const nextLearningActivity = recordDailyLearningActivity(
        prev.learningActivity,
        {
          wordsStudied: payload.wordResults.length,
          correctCount: payload.correctCount,
          wrongCount: payload.wrongCount,
          sessionsCount: payload.wordResults.length > 0 ? 1 : 0,
        },
        todayKey
      );

      return {
        ...prev,
        gold: prev.gold + goldGained,
        runeShards: prev.runeShards + shardsGained,
        gems: droppedGem
          ? [...(prev.gems ?? []), droppedGem]
          : prev.gems ?? [],
        lexicon: nextLexicon,
        learningActivity: nextLearningActivity,
        goalTrack: recordGoalTrackActivity(
          prev.goalTrack,
          {
            reviewOrAiDungeonCount: payload.wordResults.length > 0 ? 1 : 0,
          },
          todayKey
        ),
        blitzState: {
          dateKey: todayKey,
          rewardedRunsToday: canReceiveFullReward
            ? Math.min(DAILY_LIMIT, baseRuns + 1)
            : baseRuns,
          bestCorrect: Math.max(
            currentBlitz?.bestCorrect ?? 0,
            payload.correctCount
          ),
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
      return {
        ...prev,
        unlockedSkills: {
          ...(prev.unlockedSkills ?? {}),
          [skillId]: current + 1,
        },
      };
    });
  };

  const handleResetSkills = () => {
    playClick();
    setHero((prev) => ({
      ...prev,
      unlockedSkills: {},
    }));
  };

  const handleSelectClass = (classId: TacticalHeroClassId) => {
    playLevelUp();
    setHero((prev) => ({ ...prev, heroClass: normalizeHeroClassId(classId) }));
    setShowClassModal(false);
  };

  useEffect(() => {
    seenCutscenesRef.current = new Set(hero.seenCutscenes ?? []);
  }, [hero.seenCutscenes]);

  const triggerCutsceneOnce = (
    id: CutsceneId,
    onAfterClose?: () => void
  ): boolean => {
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
    const alreadyCleared = (hero.clearedCommunityStoryIds ?? []).includes(
      story.id
    );
    const customCutscene = buildCommunityStoryCutscene(story);
    const storyEncounter = buildCommunityStoryEncounter(story, alreadyCleared);
    setCommunityStoryModalOpen(false);
    setActiveCustomCutscene({
      cutscene: customCutscene,
      onAfterClose: () => launchEncounterDirectly(storyEncounter),
    });
  };

  // Tự động phát cảnh mở đầu chương trên World Map khi mới vào hoặc vừa mở khóa chương mới
  useEffect(() => {
    if (view !== 'MAP' || activeCutscene) return;

    if (!seenCutscenesRef.current.has('opening')) {
      triggerCutsceneOnce('opening');
      return;
    }

    if (
      hero.clearedNodeIds.includes('clockwork-stage-36') &&
      !seenCutscenesRef.current.has('enter_citadel')
    ) {
      setSelectedChapter('citadel');
      triggerCutsceneOnce('enter_citadel');
      return;
    }

    if (
      hero.clearedNodeIds.includes('meadow-stage-36') &&
      !seenCutscenesRef.current.has('enter_clockwork')
    ) {
      setSelectedChapter('clockwork');
      triggerCutsceneOnce('enter_clockwork');
      return;
    }

    const enterId = getChapterEnterCutsceneId(selectedChapter);
    if (!seenCutscenesRef.current.has(enterId)) {
      triggerCutsceneOnce(enterId);
    }
  }, [view, selectedChapter, activeCutscene, hero.clearedNodeIds]);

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
    setView('BATTLE');
  };

  const startEncounter = (encounter: EncounterNode) => {
    const preBossId = getPreBossCutsceneId(encounter.id);
    if (preBossId && !seenCutscenesRef.current.has(preBossId)) {
      playClick();
      triggerCutsceneOnce(preBossId, () => {
        launchEncounterDirectly(encounter);
      });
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
      const cleared = hero.clearedNodeIds.includes(node.id);
      return unlocked && !cleared;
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
    // Wave 36: Feed turn outcomes into FSRS-6 Memory Hub, Parallel Elo & Unified Daily Loop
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
        const seedRes = crystallizeDarkSeeds(nextFsrs, missedForSeeds);
        nextFsrs = seedRes.nextStore;
      }

      setFsrsStore(nextFsrs);
      saveFsrsMemoryStore(nextFsrs);
      setParallelElo(nextElo);
      saveParallelEloState(nextElo);

      setDailyLoopState((prev) => {
        let cur = prev;
        const tickRes = recordFsrsReviewTick(cur, payload.turnResults.length);
        cur = tickRes.nextState;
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
      if (postBossId) {
        triggerCutsceneOnce(postBossId);
      }
    }
  };

  const handleSelectEnding = (endingId: EndingId) => {
    const meta = ENDING_CHOICES[endingId];
    setEndingChoiceOpen(false);
    seenCutscenesRef.current.add(meta.cutsceneId);
    setHero((prev) => {
      const prevEndings = prev.unlockedEndings ?? [];
      const nextEndings = prevEndings.includes(endingId)
        ? prevEndings
        : [...prevEndings, endingId];
      const prevSeen = prev.seenCutscenes ?? [];
      const nextSeen = prevSeen.includes(meta.cutsceneId)
        ? prevSeen
        : [...prevSeen, meta.cutsceneId];
      return {
        ...prev,
        unlockedEndings: nextEndings,
        activeTitle: meta.heroTitleVi,
        seenCutscenes: nextSeen,
      };
    });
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
    setView('MAP');
    triggerCutsceneOnce('opening');
  };

  const handleHuntShadowMimic = () => {
    const shadow = buildShadowMimicEncounter(hero.cursedQueue);
    if (shadow) {
      startEncounter(shadow);
    }
  };

  const handlePatchWeaknessAction = (action: WeaknessTargetAction) => {
    playClick();
    if (action === 'roleplay') {
      setRoleplayDuelModalOpen(true);
      return;
    }
    if (action === 'academic_reading') {
      setDocDungeonModalOpen(true);
      return;
    }
    if (action === 'cursed_review') {
      if (hero.cursedQueue.length > 0) {
        handleHuntShadowMimic();
      } else {
        setView('LEXICON');
      }
      return;
    }

    const wantSkill = action === 'battle_listening' ? 'listening' : 'writing';
    const matchingChallenges: EncounterNode['normalPool'] = [];
    const fallbackDefense: EncounterNode['parryPool'] = [];
    for (const enc of ENCOUNTERS) {
      for (const ch of [...enc.normalPool, ...enc.heavyPool]) {
        if (ch.skill === wantSkill) {
          matchingChallenges.push(ch);
        }
      }
      for (const ch of [...enc.parryPool, ...enc.dodgePool]) {
        if (ch.skill !== 'writing') {
          fallbackDefense.push(ch);
        }
      }
    }

    const pickedPool = matchingChallenges.slice(0, 6);
    if (pickedPool.length === 0) {
      setView('MAP');
      return;
    }

    const defensePool =
      wantSkill === 'listening'
        ? pickedPool
        : fallbackDefense.slice(0, 4);

    const targetedEncounter: EncounterNode = {
      id: `patch_weakness_${wantSkill}_${Date.now()}`,
      chapterId: 'clockwork',
      nameVi:
        wantSkill === 'listening'
          ? 'Luyện Phản Xạ Nghe (Vá Lỗ Hổng)'
          : 'Luyện Trọng Kích Viết (Vá Lỗ Hổng)',
      subtitleEn:
        wantSkill === 'listening'
          ? 'Targeted Listening Drill'
          : 'Targeted AI Writing Drill',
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
    };
    startEncounter(targetedEncounter);
  };

  const activeCutsceneDef = activeCutscene
    ? getCutsceneById(activeCutscene.id)
    : null;

  if (view === 'TITLE') {
    return (
      <>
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
            setView('MAP');
            triggerCutsceneOnce('opening');
          }}
          onResetAndStart={handleResetSave}
          onOpenClassroom={() => {
            playClick();
            setClassroomModalOpen(true);
          }}
        />
        {classroomModalOpen && (
          <Suspense fallback={<PixelModalLoader />}>
            <ClassroomArenaModal
              initialRoomCode={incomingClassroomCode}
              defaultPlayerName={getSavedPlayerName() || ''}
              defaultKnightClass={normalizeHeroClassId(hero.heroClass)}
              defaultSyncCode={hero.cloudSyncCode ?? null}
              onClose={() => {
                setClassroomModalOpen(false);
                setIncomingClassroomCode(null);
              }}
            />
          </Suspense>
        )}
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

  const availableSkillPts = getAvailableSkillPoints(hero);
  const claimableDailyCount = countClaimableDailyQuests(hero);
  const achievementEval = evaluateAchievements(hero);
  const unlockedAchCount = achievementEval.unlockedIds.length;
  const claimableAchCount = achievementEval.claimableIds.length;
  const claimableGoalTrackCount = countClaimableGoalTrackRewards(hero);
  const lexiPassSynced = syncLexiPassPeriod(hero.lexiPass);
  const lexiPassTier = getLexiPassTier(lexiPassSynced.xp);
  const lexiPassAlerts = countClaimableLexiPassItems(hero).total;
  const scholarEstateAlerts = countScholarEstateAlerts(hero).total;
  const featureUnlocks = getFeatureUnlockMap(hero);
  const masterySnapshot = computeMasteryConstellation(hero);
  const clearedGrammarScrollsCount = new Set(
    hero.grammarDebugStats?.clearedScrollIds ?? []
  ).size;

  const handleMasteryRecommendedAction = (
    action: ConstellationRecommendedAction
  ) => {
    switch (action) {
      case 'flashcard':
        setView('LEXICON');
        return;
      case 'podcast':
        if (!featureUnlocks.podcast.unlocked) {
          handleLockedFeatureClick(featureUnlocks.podcast);
          return;
        }
        setAudioPodcastModalOpen(true);
        return;
      case 'shadowing':
        if (!featureUnlocks.shadowing_coach.unlocked) {
          handleLockedFeatureClick(featureUnlocks.shadowing_coach);
          return;
        }
        setShadowingCoachOpen(true);
        return;
      case 'scroll_debugger':
        if (!featureUnlocks.scroll_debugger.unlocked) {
          handleLockedFeatureClick(featureUnlocks.scroll_debugger);
          return;
        }
        setScrollDebuggerOpen(true);
        return;
      case 'roleplay':
        if (!featureUnlocks.roleplay.unlocked) {
          handleLockedFeatureClick(featureUnlocks.roleplay);
          return;
        }
        setRoleplayTavernModalOpen(true);
        return;
      case 'cefr_exam':
        if (!featureUnlocks.cefr_exam.unlocked) {
          handleLockedFeatureClick(featureUnlocks.cefr_exam);
          return;
        }
        setCefrExamModalOpen(true);
        return;
    }
  };
  const pendingUnlockMilestones = getPendingUnlockMilestones(hero);
  const isUnlockCeremonyReplay = replayUnlockMilestoneId !== null;
  const activeUnlockCeremonyId: UnlockMilestoneId | null =
    replayUnlockMilestoneId ??
    ((view === 'MAP' || view === 'TOWN') &&
    !activeCutsceneDef &&
    !endingChoiceOpen &&
    !pendingTowerEvent &&
    pendingUnlockMilestones.length > 0
      ? pendingUnlockMilestones[0]
      : null);
  const activeUnlockCeremonyDef = activeUnlockCeremonyId
    ? getUnlockMilestoneById(activeUnlockCeremonyId)
    : null;

  return (
    <div className="min-h-screen bg-[#121624] text-slate-100 flex flex-col">
      <TopBar
        activeView={view}
        onNavigate={(next) => {
          playClick();
          setView(next);
        }}
        onQuickBattle={handleQuickBattle}
        onOpenCustomDungeon={() => {
          playClick();
          setCustomDungeonModalOpen(true);
        }}
        onOpenDocDungeon={() => {
          playClick();
          setDocDungeonModalOpen(true);
        }}
        onOpenTower={() => {
          playClick();
          setTowerModalOpen(true);
        }}
        onOpenLabyrinth={() => {
          playClick();
          setLabyrinthSummary(null);
          setLabyrinthModalOpen(true);
        }}
        hasActiveLabyrinthRun={Boolean(hero.activeLabyrinthRun)}
        onOpenBossRush={() => {
          playClick();
          setBossRushSummary(null);
          setBossRushModalOpen(true);
        }}
        onOpenPvpArena={() => {
          playClick();
          setPvpArenaModalOpen(true);
        }}
        onOpenRealtimeRoom={() => {
          playClick();
          setRealtimeRoomModalOpen(true);
        }}
        onOpenGlobalRaid={() => {
          playClick();
          setGlobalRaidModalOpen(true);
        }}
        onOpenStudyGuild={() => {
          playClick();
          setStudyGuildModalOpen(true);
        }}
        guildBuffPercent={hero.guildBuffPercent ?? 0}
        pvpRating={hero.pvpRating ?? 1000}
        onOpenGachaAltar={() => {
          playClick();
          setGachaModalTab('summon');
          setGachaModalOpen(true);
        }}
        onOpenEncyclopedia={() => {
          playClick();
          setGachaModalTab('encyclopedia');
          setGachaModalOpen(true);
        }}
        discoveredItemsCount={
          normalizeDiscoveredItemIds(hero.discoveredItemIds, hero.inventory).length
        }
        summonTickets={hero.summonTickets ?? 0}
        onOpenLearningAnalytics={() => {
          playClick();
          setLearningAnalyticsOpen(true);
        }}
        onOpenAudioPodcast={() => {
          playClick();
          setAudioPodcastModalOpen(true);
        }}
        onOpenShadowingCoach={() => {
          playClick();
          setShadowingCoachOpen(true);
        }}
        onOpenScrollDebugger={() => {
          playClick();
          setScrollDebuggerOpen(true);
        }}
        clearedGrammarScrollsCount={clearedGrammarScrollsCount}
        onOpenMasteryConstellation={() => {
          playClick();
          setMasteryConstellationOpen(true);
        }}
        overallMasteryScore={masterySnapshot.overallMastery}
        onOpenCefrExam={() => {
          playClick();
          setCefrExamModalOpen(true);
        }}
        onOpenLanguagePacks={() => {
          playClick();
          setLanguagePackModalOpen(true);
        }}
        activeLanguageBadge={activeLanguageBadge}
        latestCefrLevel={hero.cefrExamHistory?.[0]?.cefrLevel ?? null}
        onOpenRoleplayTavern={() => {
          playClick();
          setRoleplayTavernModalOpen(true);
        }}
        clearedRoleplayCount={
          new Set(hero.clearedRoleplayScenarioIds ?? []).size
        }
        onOpenAchievements={() => {
          playClick();
          setAchievementsModalOpen(true);
        }}
        unlockedAchievementsCount={unlockedAchCount}
        totalAchievementsCount={ACHIEVEMENTS_CATALOG.length}
        claimableAchievements={claimableAchCount}
        onOpenLexiPass={() => {
          playClick();
          setLexiPassModalOpen(true);
        }}
        lexiPassTier={lexiPassTier}
        lexiPassAlerts={lexiPassAlerts}
        onOpenScholarEstate={() => {
          playClick();
          setScholarEstateModalOpen(true);
        }}
        scholarEstateAlerts={scholarEstateAlerts}
        onOpenCommunityStories={() => {
          playClick();
          setCommunityStoryModalOpen(true);
        }}
        clearedCommunityStoriesCount={
          new Set(hero.clearedCommunityStoryIds ?? []).size
        }
        onOpenCloudSync={() => {
          playClick();
          setCloudModalOpen(true);
        }}
        isGuestMode={!hero.cloudSyncCode}
        streakCount={hero.telemetry.currentStreak}
        claimableQuests={claimableDailyCount}
        townAlerts={
          claimableAchCount +
          claimableGoalTrackCount +
          lexiPassAlerts +
          scholarEstateAlerts
        }
        onOpenDailyQuests={() => {
          playClick();
          setDailyModalOpen(true);
        }}
        sfxMuted={sfxMuted}
        onToggleSfxMute={handleToggleSfxMute}
        bgmEnabled={isBgmEnabled}
        onToggleBgm={handleToggleBgm}
        bgmVolume={currentBgmVolume}
        onChangeBgmVolume={handleChangeBgmVolume}
        hapticsEnabled={hero.hapticsEnabled ?? true}
        onToggleHaptics={handleToggleHaptics}
        onOpenSpriteStudio={() => {
          playClick();
          setSpriteStudioOpen(true);
        }}
        onOpenAudioControls={() => {
          playClick();
          setAudioControlsOpen(true);
        }}
        isGamepadConnected={gamepadConnected}
        gamepadName={gamepadName}
        audioMuted={audioMuted}
        isFullscreen={isFullscreen}
        onToggleFullscreen={handleToggleFullscreen}
        canInstallPwa={canInstallPwa}
        onInstallPwa={() => {
          playClick();
          void handleInstallPwa();
        }}
        featureUnlocks={featureUnlocks}
        onLockedFeatureClick={handleLockedFeatureClick}
      />

      {!isOnline && !offlineBannerDismissed && (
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

      <main className="flex-1 pb-16">
        {view === 'MAP' && (
          <WorldMapView
            hero={hero}
            selectedChapter={selectedChapter}
            onSelectChapter={(ch) => {
              playClick();
              setSelectedChapter(ch);
              triggerCutsceneOnce(getChapterEnterCutsceneId(ch));
            }}
            onStartEncounter={startEncounter}
            onToggleSound={handleToggleSfxMute}
            onNavigateForge={() => {
              if (!featureUnlocks.forge.unlocked) {
                handleLockedFeatureClick(featureUnlocks.forge);
                return;
              }
              playClick();
              setView('FORGE');
            }}
            onOpenDailyDungeon={() => {
              if (!featureUnlocks.daily_dungeon.unlocked) {
                handleLockedFeatureClick(featureUnlocks.daily_dungeon);
                return;
              }
              playClick();
              setView('DAILY_DUNGEON');
            }}
            onOpenCustomDungeon={() => {
              if (!featureUnlocks.custom_dungeon.unlocked) {
                handleLockedFeatureClick(featureUnlocks.custom_dungeon);
                return;
              }
              playClick();
              setCustomDungeonModalOpen(true);
            }}
          />
        )}

        {view === 'DAILY_DUNGEON' && (
          <Suspense fallback={<PixelModalLoader overlay={false} label="Đang mở Hầm Ngục Ngày..." />}>
            <DailyDungeonView
              hero={hero}
              lastNotice={lastDailyDungeonNotice}
              onClearNotice={() => setLastDailyDungeonNotice(null)}
              onStartDailyDungeon={(encounter) => {
                setLastDailyDungeonNotice(null);
                startEncounter(encounter);
              }}
            />
          </Suspense>
        )}

        {view === 'TOWN' && (
          <Suspense fallback={<PixelModalLoader overlay={false} label="Đang vào Thị Trấn..." />}>
            <TownHubView
              hero={hero}
              isOnline={isOnline}
              claimableQuests={claimableDailyCount}
              claimableAchievements={claimableAchCount}
              claimableGoalTrackRewards={claimableGoalTrackCount}
              lexiPassAlerts={lexiPassAlerts}
              scholarEstateAlerts={scholarEstateAlerts}
              onOpenLexiPass={() => {
                playClick();
                setLexiPassModalOpen(true);
              }}
              onOpenScholarEstate={() => {
                playClick();
                setScholarEstateModalOpen(true);
              }}
              onOpenWorldBoss={() => {
                sfx.click(hero.soundEnabled);
                setGlobalRaidModalOpen(true);
              }}
              onOpenGhostArena={() => {
                sfx.click(hero.soundEnabled);
                setPvpArenaModalOpen(true);
              }}
              onOpenTower={() => {
                sfx.click(hero.soundEnabled);
                setTowerModalOpen(true);
              }}
              onOpenCustomDungeon={() => {
                sfx.click(hero.soundEnabled);
                setCustomDungeonModalOpen(true);
              }}
              onOpenDocDungeon={() => {
                playClick();
                setDocDungeonModalOpen(true);
              }}
              onOpenCapturedWords={() => {
                playClick();
                setCapturedWordsModalOpen(true);
              }}
              capturedWordsCount={capturedWordsPendingCount}
              capturedWordsMasteredCount={capturedWordsMasteredCount}
              onOpenTavern={() => {
                sfx.click(hero.soundEnabled);
                setTavernModalOpen(true);
              }}
              onOpenRoleplayTavern={() => {
                playClick();
                setRoleplayTavernModalOpen(true);
              }}
              onOpenRoleplayDuel={() => {
                playClick();
                setRoleplayDuelModalOpen(true);
              }}
              onOpenStoryChronicles={() => {
                playClick();
                setStoryVNModalOpen(true);
              }}
              onOpenDailyQuests={() => {
                sfx.click(hero.soundEnabled);
                setDailyModalOpen(true);
              }}
              onOpenCloudSync={() => {
                sfx.click(hero.soundEnabled);
                setCloudModalOpen(true);
              }}
              onOpenCompanion={() => {
                sfx.click(hero.soundEnabled);
                setCompanionModalOpen(true);
              }}
              onOpenAchievements={() => {
                sfx.click(hero.soundEnabled);
                setAchievementsModalOpen(true);
              }}
              onOpenAudioPodcast={() => {
                playClick();
                setAudioPodcastModalOpen(true);
              }}
              onOpenShadowingCoach={() => {
                playClick();
                setShadowingCoachOpen(true);
              }}
              onOpenScrollDebugger={() => {
                playClick();
                setScrollDebuggerOpen(true);
              }}
              onOpenMasteryConstellation={() => {
                playClick();
                setMasteryConstellationOpen(true);
              }}
              onOpenGuild={() => {
                sfx.click(hero.soundEnabled);
                setStudyGuildModalOpen(true);
              }}
              onOpenRealtimeRoom={() => {
                playClick();
                setRealtimeRoomModalOpen(true);
              }}
              onOpenClassroom={() => {
                playClick();
                setClassroomModalOpen(true);
              }}
              onOpenLanguagePacks={() => {
                playClick();
                setLanguagePackModalOpen(true);
              }}
              activeLanguageBadge={activeLanguageBadge}
              onOpenDailyDungeon={() => {
                sfx.click(hero.soundEnabled);
                setView('DAILY_DUNGEON');
              }}
              onOpenMemoryLibrary={() => {
                playClick();
                setMemoryLibraryOpen(true);
              }}
              onOpenCommunityStories={() => {
                playClick();
                setCommunityStoryModalOpen(true);
              }}
              onOpenGachaAltar={() => {
                playClick();
                setGachaModalTab('summon');
                setGachaModalOpen(true);
              }}
              onOpenGoalTrack={() => {
                playClick();
                setGoalTrackModalOpen(true);
              }}
              onOpenBossRush={() => {
                playClick();
                setBossRushSummary(null);
                setBossRushModalOpen(true);
              }}
              onOpenLabyrinth={() => {
                playClick();
                setLabyrinthSummary(null);
                setLabyrinthModalOpen(true);
              }}
              onOpenCefrExam={() => {
                playClick();
                setCefrExamModalOpen(true);
              }}
              onStartAcademicArena={(cat) => {
                playClick();
                void import('./utils/academicMode').then(
                  ({ buildAcademicArenaEncounter }) => {
                    startEncounter(buildAcademicArenaEncounter(cat, lang));
                  }
                );
              }}
              onChangeStudyMode={(mode) => {
                playClick();
                setHero((prev) => ({ ...prev, studyMode: mode }));
              }}
              onSelectPreferredAura={handleSelectPreferredAura}
              onSelectHeroClass={handleSelectClass}
              onLockedFeatureClick={handleLockedFeatureClick}
              onReplayUnlockCeremony={(milestoneId) => {
                playClick();
                setReplayUnlockMilestoneId(milestoneId);
              }}
              onContinueCampaign={() => {
                playClick();
                if (!hero.tutorialCompleted) {
                  startEncounter(TUTORIAL_ENCOUNTER);
                  return;
                }
                const nextNode = ENCOUNTERS.find((node) => {
                  const unlocked =
                    !node.unlockRequirementId ||
                    hero.clearedNodeIds.includes(node.unlockRequirementId);
                  return unlocked && !hero.clearedNodeIds.includes(node.id);
                });
                if (nextNode) {
                  setSelectedChapter(nextNode.chapterId);
                  startEncounter(nextNode);
                  return;
                }
                setView('MAP');
              }}
              onHuntShadowMimic={() => {
                playClick();
                handleHuntShadowMimic();
              }}
              dailyLoopState={dailyLoopState}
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
                  summonTickets:
                    (prev.summonTickets ?? 0) + res.reward!.summonTickets,
                }));
              }}
              parallelElo={parallelElo}
              onSelectChallengeTier={(tier: ChallengeTierId) => {
                playClick();
                const next = setSelectedChallengeTier(parallelElo, tier);
                setParallelElo(next);
                saveParallelEloState(next);
              }}
              fsrsSummary={getFsrsMemorySummary(fsrsStore)}
              onOpenMemoryHub={() => {
                playClick();
                setMemoryHubOpen(true);
              }}
              onOpenFluencyBlitz={() => {
                playClick();
                setFluencyBlitzOpen(true);
              }}
              clozeClearedCount={clozeClearedIds.length}
              onOpenClozeDeduction={() => {
                playClick();
                setLabyrinthClozeContext(null);
                setClozeDeductionOpen(true);
              }}
              onOpenLanguageWeaponLab={() => {
                playClick();
                setLanguageWeaponLabOpen(true);
              }}
              onOpenToneBlade={() => {
                playClick();
                setToneBladeOpen(true);
              }}
              onOpenCelestialBrush={() => {
                playClick();
                setCelestialBrushOpen(true);
              }}
            />
          </Suspense>
        )}

        {view === 'BATTLE' && activeEncounter && (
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
              setHero((prev) => ({
                ...prev,
                gold: Math.max(0, prev.gold - amount),
              }))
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
                    m.exampleEn?.trim() ||
                    `Review "${word}" carefully in context.`;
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
                    (prev.telemetry.syntaxBreaks ?? 0) +
                    (delta.syntaxBreaks ?? 0),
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
                setView('TOWN');
                setLabyrinthModalOpen(true);
                return;
              }
              if (activeEncounter.id.startsWith('boss_rush_')) {
                setBossRushRun(null);
                setActiveEncounter(null);
                setTowerStartHp(undefined);
                setView('TOWN');
                setBossRushModalOpen(true);
                return;
              }
              if (activeEncounter.id.startsWith('daily_dungeon_')) {
                setView('DAILY_DUNGEON');
                return;
              }
              if (activeEncounter.id.startsWith('community_story_')) {
                setView('TOWN');
                setCommunityStoryModalOpen(true);
                return;
              }
              if (activeEncounter.id.startsWith('langpack_')) {
                setView('TOWN');
                setLanguagePackModalOpen(true);
                return;
              }
              if (activeEncounter.id.startsWith('world_boss_')) {
                setWorldBossModalOpen(true);
              }
              setView('MAP');
            }}
            onReplay={() => startEncounter(activeEncounter)}
            fastBattleMode={Boolean(hero.fastBattleMode)}
            showHotkeyHints={hero.showHotkeyHints ?? true}
            onToggleFastBattleMode={handleToggleFastBattleMode}
            clarityBuffActive={activeBattleClarityBuff}
            activeChallengeTier={parallelElo.selectedTier}
            cursedMemoryWords={getFsrsMemorySummary(fsrsStore).darkSeedConcepts.map(
              (c) => c.word
            )}
            affixOverrides={affixOverrides}
            fsrsStore={fsrsStore}
            onRecordLanguageWeaponReview={(payload) => {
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
            }}
          />
        )}

        {view === 'FORGE' && (
          <Suspense fallback={<PixelModalLoader overlay={false} label="Đang mở Lò Rèn & Trang Bị..." />}>
            <CampForgeView
              hero={hero}
              onEquip={handleEquipItem}
              onUpgrade={handleUpgradeItem}
              onCraft={handleCraftBlueprint}
              onUnlockSkill={handleUnlockSkill}
              onResetSkills={handleResetSkills}
              onSaveLoadout={handleSaveGearLoadout}
              onApplyLoadout={handleApplyGearLoadout}
              onUpdateGearItem={handleUpdateGearItem}
              onUpdateGems={handleUpdateGems}
              onSpendForgeResources={handleSpendForgeResources}
              affixOverrides={affixOverrides}
              onAffixOverridesChange={(nextStore) => {
                setAffixOverrides(nextStore);
                saveAffixOverrideStore(nextStore);
              }}
            />
          </Suspense>
        )}

        {view === 'LEXICON' && (
          <Suspense fallback={<PixelModalLoader overlay={false} label="Đang mở Sổ Từ Vựng..." />}>
            <LexiconView
              hero={hero}
              onHuntShadowMimic={handleHuntShadowMimic}
              onReviewSrsWord={handleReviewSrsWord}
              onCompleteBlitz={handleCompleteBlitz}
              quickBlitzRequest={quickBlitzRequest}
              onClearQuickBlitz={() => setQuickBlitzRequest(null)}
            />
          </Suspense>
        )}

        {view === 'ANALYTICS' && (
          <Suspense fallback={<PixelModalLoader overlay={false} label="Đang mở Thống Kê..." />}>
            <AnalyticsView
              hero={hero}
              onHuntShadowMimic={handleHuntShadowMimic}
              onResetSave={handleResetSave}
              onPatchWeaknessAction={handlePatchWeaknessAction}
            />
          </Suspense>
        )}
      </main>

      {/* Floating Achievement Unlocked Pixel Toast (Top-Right, Non-blocking) */}
      {activeAchievementToast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed top-18 right-3 sm:right-4 z-[65] pointer-events-none max-w-xs sm:max-w-sm"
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
              <div className="text-[11px] text-slate-300 truncate">
                Mở bảng Thành Tựu để nhận thưởng &amp; ghim Huy Hiệu
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Floating Gem Drop Toast */}
      {gemDropToast && (
        <div
          role="status"
          aria-live="polite"
          className={`fixed ${activeAchievementToast ? 'top-38' : 'top-20'} right-4 z-[60] pointer-events-none flex items-center gap-2 rounded-xl border-2 border-cyan-400/80 bg-[#121624]/95 px-4 py-3 text-xs sm:text-sm font-bold text-cyan-200 shadow-2xl backdrop-blur`}
        >
          <Sparkles className="w-4 h-4 text-cyan-300 shrink-0" />
          <span>{gemDropToast}</span>
        </div>
      )}

      {/* Floating Gamepad Connected / Disconnected Toast */}
      {gamepadToast && (
        <div
          role="status"
          aria-live="polite"
          data-testid="gamepad-toast"
          className="fixed bottom-4 left-1/2 -translate-x-1/2 z-[64] pointer-events-none max-w-sm w-[calc(100%-2rem)]"
        >
          <div className="pixel-panel bg-[#121624]/95 border-2 border-emerald-400/85 px-4 py-2.5 shadow-[0_8px_28px_rgba(0,0,0,0.8)] flex items-center gap-2.5 text-xs sm:text-sm text-emerald-100">
            <Gamepad2 className="w-4 h-4 text-emerald-300 shrink-0" aria-hidden="true" />
            <span className="truncate">{gamepadToast}</span>
          </div>
        </div>
      )}

      {/* Floating Progressive Unlock Guidance Toast */}
      {lockedFeatureToast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-16 left-1/2 -translate-x-1/2 z-[62] max-w-md w-[calc(100%-2rem)] pointer-events-none"
        >
          <div className="pixel-panel bg-[#121624]/95 border-2 border-amber-400/85 px-4 py-2.5 shadow-[0_8px_28px_rgba(0,0,0,0.8)] flex items-center gap-2.5 text-xs sm:text-sm text-amber-100">
            <Lock className="w-4 h-4 text-amber-300 shrink-0" aria-hidden="true" />
            <span>{lockedFeatureToast}</span>
          </div>
        </div>
      )}

      {/* Floating Class & Skill Points Shortcut (Bottom-Right) */}
      {view === 'MAP' && hero.heroClass && (
        <div className="fixed bottom-4 right-4 z-40 flex items-center gap-2">
          {availableSkillPts > 0 && (
            <button
              type="button"
              onClick={() => {
                if (!featureUnlocks.forge.unlocked) {
                  handleLockedFeatureClick(featureUnlocks.forge);
                  return;
                }
                sfx.click(hero.soundEnabled);
                setView('FORGE');
              }}
              className="rounded-full border border-emerald-400 bg-emerald-950/90 px-3 py-2 text-xs font-bold text-emerald-300 shadow-lg hover:bg-emerald-900 cursor-pointer"
            >
              +{availableSkillPts} Điểm Kỹ Năng
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              if (!featureUnlocks.classes.unlocked) {
                handleLockedFeatureClick(featureUnlocks.classes);
                return;
              }
              sfx.click(hero.soundEnabled);
              setShowClassModal(true);
            }}
            className="flex items-center gap-2 rounded-full border border-slate-600 bg-[#181d2f]/95 px-4 py-2 text-sm font-semibold text-white shadow-lg backdrop-blur hover:border-amber-400 cursor-pointer"
          >
            <span>Chức nghiệp:</span>
            {(() => {
              const cls = getHeroClassSpec(hero.heroClass);
              return (
                <span style={{ color: cls.accentColor }}>
                  {cls.icon} {cls.nameVi}
                </span>
              );
            })()}
          </button>
        </div>
      )}

      <Suspense fallback={<PixelModalLoader />}>
        {view === 'MAP' && !activeCutsceneDef && (!hero.heroClass || showClassModal) && (
          <ClassSelectModal
            currentClass={hero.heroClass}
            onSelect={handleSelectClass}
            onClose={hero.heroClass ? () => setShowClassModal(false) : undefined}
          />
        )}

        {cloudModalOpen && (
          <CloudSaveModal
            hero={hero}
            onSyncCodeUpdated={(syncCode, updatedAt) => {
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
              });
            }}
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
              setCloudModalOpen(false);
            }}
            onClose={() => setCloudModalOpen(false)}
          />
        )}

        {goalTrackModalOpen && (
          <GoalTrackModal
            hero={hero}
            onSelectTrack={handleSelectGoalTrack}
            onClaimDailyReward={handleClaimGoalTrackDaily}
            onClaimMilestone={handleClaimGoalTrackMilestone}
            onClose={() => setGoalTrackModalOpen(false)}
          />
        )}

        {bossRushModalOpen && (
          <BossRushModal
            hero={hero}
            summary={bossRushSummary}
            onStartRun={handleStartBossRush}
            onClearSummary={() => setBossRushSummary(null)}
            onClose={() => {
              setBossRushModalOpen(false);
              setBossRushSummary(null);
            }}
          />
        )}

        {labyrinthModalOpen && (
          <LabyrinthModal
            hero={hero}
            summary={labyrinthSummary}
            onStartNewRun={handleStartNewLabyrinthRun}
            onUpdateRun={handleUpdateLabyrinthRun}
            onEnterCombatNode={handleEnterLabyrinthCombat}
            onAbandonRun={handleAbandonLabyrinthRun}
            onClearSummary={() => setLabyrinthSummary(null)}
            onOpenLabyrinthCloze={(seed, onSolvedCallback) => {
              const ids = [
                'cloze-en-01',
                'cloze-en-02',
                'cloze-en-03',
                'cloze-en-04',
                'cloze-en-05',
                'cloze-en-06',
                'cloze-en-07',
                'cloze-en-08',
              ];
              const pickedId = ids[Math.abs(Math.floor(seed)) % ids.length];
              setLabyrinthClozeContext({
                encounterId: pickedId,
                onSolved: onSolvedCallback,
              });
              setClozeDeductionOpen(true);
            }}
            onClose={() => {
              setLabyrinthModalOpen(false);
              setLabyrinthSummary(null);
            }}
          />
        )}

        {dailyModalOpen && (
          <DailyQuestsModal
            hero={hero}
            onClaimQuest={handleClaimDailyQuest}
            onClose={() => setDailyModalOpen(false)}
          />
        )}

        {towerModalOpen && (
          <EndlessTowerModal
            hero={hero}
            onStartFloor={handleStartTowerFloor}
            onClose={() => setTowerModalOpen(false)}
          />
        )}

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

        {docDungeonModalOpen && (
          <DocDungeonModal
            initialShareCode={pendingSharedDungeonCode}
            defaultAuthorName={getSavedPlayerName() || `Hero_Lv${hero.level}`}
            onStartEncounter={startEncounter}
            onSaveKeyTermsToLexicon={(
              terms: DocDungeonKeyTerm[],
              sourceTitleVi: string
            ) => {
              const validTerms = terms.filter((t) => t.word.trim().length > 0);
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
                return {
                  ...prev,
                  lexicon: nextLexicon,
                };
              });
              return validTerms.length;
            }}
            onClose={() => {
              setDocDungeonModalOpen(false);
              setPendingSharedDungeonCode(null);
            }}
          />
        )}

        {capturedWordsModalOpen && (
          <CapturedWordsModal
            hero={hero}
            initialWords={capturedWordsList}
            initialMasteredCount={capturedWordsMasteredCount}
            onSyncCodeChanged={(nextCode) => {
              setHero((prev) =>
                prev.cloudSyncCode === nextCode
                  ? prev
                  : { ...prev, cloudSyncCode: nextCode }
              );
            }}
            onQueueWordToSrs={(item: CapturedWebWordItem) => {
              const cleanWord = item.word.trim();
              if (!cleanWord) return false;
              const wordKey = cleanWord.toLowerCase();
              const alreadyQueued = hero.cursedQueue.some(
                (c) => c.word.trim().toLowerCase() === wordKey
              );
              const now = Date.now();
              const meaningVi =
                item.meaningHint.trim() || 'Từ vựng bắt từ Web';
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
                    monsterSourceVi:
                      item.sourceTitle.trim() || 'Web Catcher Extension',
                    correctCount: prev.lexicon[wordKey]?.correctCount ?? 0,
                    wrongCount: prev.lexicon[wordKey]?.wrongCount ?? 0,
                    lastSeenAt: now,
                    srs: prev.lexicon[wordKey]?.srs,
                  },
                };

                if (existingKeys.has(wordKey)) {
                  return { ...prev, lexicon: nextLexicon };
                }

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
                    options: [
                      cleanWord,
                      'resilient',
                      'ephemeral',
                      'pragmatic',
                    ].map((opt, idx) =>
                      idx > 0 && opt.toLowerCase() === wordKey
                        ? 'coherent'
                        : opt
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
            onMasterWordReward={(item, reward) => {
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
                const updated: HeroSaveState = {
                  ...prev,
                  level: nextLevel,
                  xp: nextXp,
                  xpToNext: nextXpToNext,
                  gold: prev.gold + reward.gold,
                  learningActivity: recordDailyLearningActivity(
                    prev.learningActivity,
                    {
                      wordsStudied: 1,
                      correctCount: 1,
                      wrongCount: 0,
                      sessionsCount: 1,
                    }
                  ),
                  lexicon: {
                    ...prev.lexicon,
                    [wordKey]: {
                      word: cleanWord,
                      phonetic: existingLex?.phonetic ?? '',
                      meaningVi:
                        item.meaningHint.trim() ||
                        existingLex?.meaningVi ||
                        'Từ vựng bắt từ Web (Đã thuần hóa)',
                      exampleEn:
                        item.contextSentence.trim() ||
                        existingLex?.exampleEn ||
                        cleanWord,
                      chapterId: existingLex?.chapterId ?? 'clockwork',
                      monsterSourceVi:
                        item.sourceTitle.trim() ||
                        existingLex?.monsterSourceVi ||
                        'Web Catcher Extension',
                      correctCount: (existingLex?.correctCount ?? 0) + 1,
                      wrongCount: existingLex?.wrongCount ?? 0,
                      lastSeenAt: now,
                      srs: existingLex?.srs,
                    },
                  },
                };
                return recordLexiPassProgress(updated, 'skill_practice', 1);
              });
              setDailyLoopState((prev) => {
                const res = recordDailyLoopActivity(prev, 'ai_or_extension');
                saveDailyLoopState(res.nextState);
                return res.nextState;
              });
            }}
            onCountsUpdated={(pending, mastered, updatedWords) => {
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
            onClose={() => setCapturedWordsModalOpen(false)}
          />
        )}

        {customDungeonModalOpen && (
          <CustomDungeonModal
            clearedStageIds={customClearedIds}
            hasCompletedStory={hasCompletedMainStory(hero)}
            unwrittenIslandsCleared={hero.unwrittenIslandsCleared ?? 0}
            defaultAuthorName={getSavedPlayerName() || `HiệpSĩ_Lv${hero.level}`}
            likedCommunityDungeonIds={hero.likedCommunityDungeonIds ?? []}
            onLikeCommunityDungeon={(dungeonId) => {
              setHero((prev) => {
                const prevLiked = prev.likedCommunityDungeonIds ?? [];
                if (prevLiked.includes(dungeonId)) return prev;
                return {
                  ...prev,
                  likedCommunityDungeonIds: [...prevLiked, dungeonId],
                };
              });
            }}
            onStartEncounter={startEncounter}
            onClose={() => setCustomDungeonModalOpen(false)}
          />
        )}

        {tavernModalOpen && (
          <TavernModal
            hero={hero}
            onPurchaseOrReward={handleTavernPurchaseOrReward}
            onClose={() => setTavernModalOpen(false)}
          />
        )}

        {roleplayTavernModalOpen && (
          <RoleplayTavernModal
            hero={hero}
            onCompleteSession={handleCompleteRoleplaySession}
            onClose={() => setRoleplayTavernModalOpen(false)}
          />
        )}

        {roleplayDuelModalOpen && (
          <RoleplayDuelModal
            hero={hero}
            onCompleteDuel={handleCompleteRoleplayDuel}
            onClose={() => setRoleplayDuelModalOpen(false)}
          />
        )}

        {storyVNModalOpen && (
          <StoryVNModal
            hero={hero}
            onUpdateStoryProgress={(nextProgress: StoryProgressState, bonusGold = 0) => {
              setHero((prev) => ({
                ...prev,
                gold: prev.gold + Math.max(0, bonusGold),
                storyProgress: nextProgress,
              }));
            }}
            onClose={() => setStoryVNModalOpen(false)}
          />
        )}

        {worldBossModalOpen && (
          <WorldBossModal
            hero={hero}
            lastRaidNotice={lastWorldBossNotice}
            onStartWorldBossRaid={handleStartWorldBossRaid}
            onClose={() => setWorldBossModalOpen(false)}
          />
        )}

        {globalRaidModalOpen && (
          <GlobalRaidModal
            hero={hero}
            onRaidDamageSubmitted={(weekKey, damageDealt) => {
              setHero((prev) => {
                const prevMap = prev.raidContributedWeeks ?? {};
                const updated: HeroSaveState = {
                  ...prev,
                  raidContributedWeeks: {
                    ...prevMap,
                    [weekKey]: (prevMap[weekKey] ?? 0) + damageDealt,
                  },
                };
                return recordLexiPassProgress(updated, 'raid_or_daily', 1);
              });
            }}
            onClaimWeeklyChest={(weekKey) => {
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
              });
            }}
            onClose={() => setGlobalRaidModalOpen(false)}
          />
        )}

        {pvpArenaModalOpen && (
          <PvpArenaModal
            hero={hero}
            onMatchComplete={({ won, newRating, goldReward, shardsReward }) => {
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
              });
            }}
            onClose={() => setPvpArenaModalOpen(false)}
          />
        )}

        {classroomModalOpen && (
          <ClassroomArenaModal
            initialRoomCode={incomingClassroomCode}
            defaultPlayerName={getSavedPlayerName() || ''}
            defaultKnightClass={normalizeHeroClassId(hero.heroClass)}
            defaultSyncCode={hero.cloudSyncCode ?? null}
            onClose={() => {
              setClassroomModalOpen(false);
              setIncomingClassroomCode(null);
            }}
          />
        )}

        {languagePackModalOpen && (
          <LanguagePackModal
            activePackId={activeLanguagePackId}
            onSelectActivePackId={setActiveLanguagePackId}
            onStartPackBattle={(encounter, packId) => {
              setActiveLanguagePackId(packId);
              setLanguagePackModalOpen(false);
              startEncounter(encounter);
            }}
            onOpenEnglishCampaign={() => {
              setLanguagePackModalOpen(false);
              setView('MAP');
            }}
            onClose={() => setLanguagePackModalOpen(false)}
          />
        )}

        {realtimeRoomModalOpen && (
          <RealtimeRoomModal
            hero={hero}
            onMatchComplete={(payload: RealtimeMatchRewardPayload) => {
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
              });
            }}
            onClose={() => setRealtimeRoomModalOpen(false)}
          />
        )}

        {studyGuildModalOpen && (
          <StudyGuildModal
            hero={hero}
            onGuildSync={(sync: StudyGuildSyncPayload) => {
              setHero((prev) => ({
                ...prev,
                guildId: sync.guildId,
                guildName: sync.guildName,
                guildBuffPercent: sync.guildBuffPercent,
              }));
            }}
            onDonateGuildItem={(itemId) => {
              setHero((prev) => ({
                ...prev,
                inventory: prev.inventory.filter((g) => g.id !== itemId),
              }));
            }}
            onBorrowGuildItem={(borrowed) => {
              setHero((prev) => ({
                ...prev,
                borrowedGuildItem: borrowed,
              }));
            }}
            onReturnGuildItem={() => {
              setHero((prev) => ({
                ...prev,
                borrowedGuildItem: null,
              }));
            }}
            onGuildRaidAttackSubmitted={(attackDate) => {
              setHero((prev) => {
                const sameDay = prev.guildRaidAttackDate === attackDate;
                const prevUsed = sameDay
                  ? Math.max(0, prev.guildRaidAttacksToday ?? 0)
                  : 0;
                const updated: HeroSaveState = {
                  ...prev,
                  guildRaidAttackDate: attackDate,
                  guildRaidAttacksToday: prevUsed + 1,
                };
                return recordLexiPassProgress(updated, 'raid_or_daily', 1);
              });
            }}
            onClaimGuildRaidChest={(weekKey) => {
              setHero((prev) => {
                const prevClaimed = prev.guildRaidClaimedWeeks ?? [];
                if (prevClaimed.includes(weekKey)) return prev;
                return {
                  ...prev,
                  gold: prev.gold + GUILD_RAID_CHEST_REWARD.gold,
                  runeShards: prev.runeShards + GUILD_RAID_CHEST_REWARD.runeShards,
                  summonTickets:
                    (prev.summonTickets ?? 0) +
                    GUILD_RAID_CHEST_REWARD.summonTickets,
                  guildRaidClaimedWeeks: [...prevClaimed, weekKey],
                };
              });
            }}
            onClose={() => setStudyGuildModalOpen(false)}
          />
        )}

        {ghostArenaModalOpen && (
          <GhostArenaModal
            hero={hero}
            initialChallengeCode={incomingChallengeCode}
            onClearInitialChallenge={() => setIncomingChallengeCode(null)}
            onArenaReward={handleArenaReward}
            onClose={() => setGhostArenaModalOpen(false)}
          />
        )}

        {guildModalOpen && (
          <GuildModal
            hero={hero}
            initialJoinCode={incomingGuildCode}
            onGuildChanged={handleGuildChanged}
            onClaimGuildChest={handleClaimGuildChest}
            onClearInitialCode={() => setIncomingGuildCode(null)}
            onClose={() => setGuildModalOpen(false)}
          />
        )}

        {companionModalOpen && (
          <CompanionModal
            hero={hero}
            onSelectCompanion={handleSelectCompanion}
            onClose={() => setCompanionModalOpen(false)}
          />
        )}

        {achievementsModalOpen && (
          <AchievementsModal
            hero={hero}
            onClaimAchievement={handleClaimAchievement}
            onClaimAllAchievements={handleClaimAllAchievements}
            onToggleBadge={handleToggleBadge}
            onClose={() => setAchievementsModalOpen(false)}
          />
        )}

        {audioPodcastModalOpen && (
          <AudioPodcastModal
            hero={hero}
            onClose={() => setAudioPodcastModalOpen(false)}
          />
        )}

        {shadowingCoachOpen && (
          <ShadowingCoachModal
            hero={hero}
            onCompleteAnalysis={handleCompleteShadowingAnalysis}
            onClose={() => setShadowingCoachOpen(false)}
          />
        )}

        {scrollDebuggerOpen && (
          <ScrollDebuggerModal
            hero={hero}
            onCompleteScroll={handleCompleteScrollDebug}
            onClose={() => setScrollDebuggerOpen(false)}
          />
        )}

        {masteryConstellationOpen && (
          <MasteryConstellationModal
            hero={hero}
            onTriggerRecommendedAction={handleMasteryRecommendedAction}
            onClose={() => setMasteryConstellationOpen(false)}
          />
        )}

        {lexiPassModalOpen && (
          <LexiPassModal
            hero={hero}
            onUpdateHero={(nextHero) => setHero(nextHero)}
            onClose={() => setLexiPassModalOpen(false)}
          />
        )}

        {scholarEstateModalOpen && (
          <ScholarEstateModal
            hero={hero}
            onUpdateHero={(nextHero) => setHero(nextHero)}
            onOpenGachaAltar={() => {
              setGachaModalTab('summon');
              setGachaModalOpen(true);
            }}
            onClose={() => setScholarEstateModalOpen(false)}
          />
        )}

        {cefrExamModalOpen && (
          <CefrExamModal
            hero={hero}
            onSaveResult={handleSaveCefrResult}
            onSelectRecommendedChapter={(chId) => {
              setSelectedChapter(chId);
              setView('MAP');
            }}
            onClose={() => setCefrExamModalOpen(false)}
          />
        )}

        {learningAnalyticsOpen && (
          <LearningAnalyticsModal
            hero={hero}
            onQuickReviewWeakWords={(wordKeys) => {
              setLearningAnalyticsOpen(false);
              setQuickBlitzRequest({
                id: Date.now(),
                wordKeys,
                titleVi: `Ôn Nhanh ${wordKeys.length} Từ Hay Sai`,
              });
              setView('LEXICON');
            }}
            onClose={() => setLearningAnalyticsOpen(false)}
          />
        )}

        {memoryLibraryOpen && (
          <MemoryLibraryModal
            seenCutscenes={hero.seenCutscenes ?? []}
            collectedDiaryIds={hero.collectedDiaryIds ?? []}
            unlockedEndings={hero.unlockedEndings ?? []}
            clearedCommunityStoriesCount={
              new Set(hero.clearedCommunityStoryIds ?? []).size
            }
            onWatchCutscene={handleReplayCutscene}
            onOpenCommunityStories={() => {
              if (!featureUnlocks.community_stories.unlocked) {
                handleLockedFeatureClick(featureUnlocks.community_stories);
                return;
              }
              setMemoryLibraryOpen(false);
              setCommunityStoryModalOpen(true);
            }}
            onClose={() => setMemoryLibraryOpen(false)}
          />
        )}

        {communityStoryModalOpen && (
          <CommunityStoryModal
            hero={hero}
            onPlayStory={handlePlayCommunityStory}
            onLikeStory={(storyId) => {
              setHero((prev) => {
                const prevLiked = prev.likedCommunityStoryIds ?? [];
                if (prevLiked.includes(storyId)) return prev;
                return {
                  ...prev,
                  likedCommunityStoryIds: [...prevLiked, storyId],
                };
              });
            }}
            onClose={() => setCommunityStoryModalOpen(false)}
          />
        )}

        {endingChoiceOpen && (
          <EndingChoiceModal
            hero={hero}
            onSelectEnding={handleSelectEnding}
          />
        )}

        {gachaModalOpen && (
          <GachaAltarModal
            hero={hero}
            initialTab={gachaModalTab}
            onApplyGachaState={(nextState) => setHero(nextState)}
            onEquipCompanion={handleEquipGachaCompanion}
            affixOverrides={affixOverrides}
            onClose={() => setGachaModalOpen(false)}
          />
        )}

        {memoryHubOpen && (
          <MemoryHubModal
            store={fsrsStore}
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
              setMemoryHubOpen(false);
              const bountyEnc = buildBountyHuntEncounter(fsrsStore, hero.level);
              startEncounter(bountyEnc);
            }}
            onOpenFluencyBlitz={() => {
              setMemoryHubOpen(false);
              setFluencyBlitzOpen(true);
            }}
            onClose={() => setMemoryHubOpen(false)}
          />
        )}

        {fluencyBlitzOpen && (
          <FluencyBlitzModal
            fluencyConcepts={getFsrsMemorySummary(fsrsStore).fluencyConcepts}
            isGamepadConnected={gamepadConnected}
            onCompleteSession={(summary: FluencyBlitzSummary) => {
              setDailyLoopState((prev) => {
                const res = recordDailyLoopActivity(prev, 'fluency_blitz');
                saveDailyLoopState(res.nextState);
                return res.nextState;
              });
              const bonusGold = Math.max(15, summary.correctCount * 4);
              const bonusXp = Math.max(20, summary.correctCount * 5);
              setHero((prev) => ({
                ...prev,
                gold: prev.gold + bonusGold,
                xp: prev.xp + bonusXp,
              }));
            }}
            onClose={() => setFluencyBlitzOpen(false)}
          />
        )}

        {clozeDeductionOpen && (
          <ClozeDeductionModal
            equippedItems={Object.values(computeHeroStats(hero).equippedItems)}
            affixOverrides={affixOverrides}
            clearedIds={clozeClearedIds}
            initialEncounterId={labyrinthClozeContext?.encounterId}
            singleEncounterMode={Boolean(labyrinthClozeContext)}
            isLabyrinthEvent={Boolean(labyrinthClozeContext)}
            onSolved={(payload) => {
              setHero((prev) => ({
                ...prev,
                gold: prev.gold + payload.goldEarned,
                xp: prev.xp + payload.xpEarned,
              }));
              setClozeClearedIds((prev) => {
                if (prev.includes(payload.encounter.id)) return prev;
                const next = [...prev, payload.encounter.id];
                try {
                  localStorage.setItem(
                    'lexiquest_cloze_cleared_v1',
                    JSON.stringify(next)
                  );
                } catch {
                  // Ignore storage errors
                }
                return next;
              });
              let nextStore = fsrsStore;
              for (const slot of payload.encounter.slots) {
                const res = recordConceptReview(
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
                );
                nextStore = res.nextStore;
              }
              setFsrsStore(nextStore);
              saveFsrsMemoryStore(nextStore);
              setDailyLoopState((prev) => {
                const ticked = recordFsrsReviewTick(prev, 3).nextState;
                const boosted =
                  payload.bonusDailyPoints > 0
                    ? addBonusDailyLoopPoints(ticked, payload.bonusDailyPoints)
                        .nextState
                    : ticked;
                saveDailyLoopState(boosted);
                return boosted;
              });
              if (labyrinthClozeContext) {
                labyrinthClozeContext.onSolved();
              }
            }}
            onClose={() => {
              setClozeDeductionOpen(false);
              setLabyrinthClozeContext(null);
            }}
          />
        )}

        {languageWeaponLabOpen && (
          <LanguageWeaponLabModal
            onRecordPracticeReview={(payload) => {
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
            }}
            onClose={() => setLanguageWeaponLabOpen(false)}
          />
        )}

        {toneBladeOpen && (
          <ToneBladeModal
            defaultLanguage="all"
            defaultTab="minimal"
            onRecordReview={(payload) => {
              const res = recordConceptReview(
                fsrsStore,
                {
                  word: payload.word,
                  meaningVi: payload.meaningVi,
                  meaningEn: payload.meaningEn,
                  phonetic: payload.phonetic,
                  language: payload.language,
                  source: payload.source,
                },
                {
                  isCorrect: payload.isCorrect,
                  responseMs: payload.responseMs ?? 3800,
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
            }}
            onClose={() => setToneBladeOpen(false)}
          />
        )}

        {celestialBrushOpen && (
          <CelestialBrushModal
            language="ja"
            onRecordReview={(payload) => {
              const res = recordConceptReview(
                fsrsStore,
                {
                  word: payload.word,
                  meaningVi: payload.meaningVi,
                  meaningEn: payload.meaningEn,
                  phonetic: payload.phonetic,
                  language: payload.language,
                  source: payload.source,
                },
                {
                  isCorrect: payload.isCorrect,
                  responseMs: payload.responseMs ?? 4500,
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
            }}
            onSwitchToFallback={() => {
              setCelestialBrushOpen(false);
              setToneBladeOpen(true);
            }}
            onClose={() => setCelestialBrushOpen(false)}
          />
        )}

        {spriteStudioOpen && (
          <SpriteStudioModal
            graphicsMode={hero.graphicsMode ?? 'spritesheet'}
            parallaxEnabled={hero.parallaxEnabled ?? true}
            onChangeGraphicsMode={(mode) => {
              playClick();
              setHero((prev) => ({ ...prev, graphicsMode: mode }));
            }}
            onToggleParallax={(enabled) => {
              playClick();
              setHero((prev) => ({ ...prev, parallaxEnabled: enabled }));
            }}
            onClose={() => setSpriteStudioOpen(false)}
          />
        )}

        {audioControlsOpen && (
          <AudioControlsModal
            isGamepadConnected={gamepadConnected}
            gamepadName={gamepadName}
            isFullscreen={isFullscreen}
            onToggleFullscreen={handleToggleFullscreen}
            onSaveRestored={handleSaveRestored}
            onClose={() => setAudioControlsOpen(false)}
          />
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
      </Suspense>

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

      <BattleTransitionOverlay
        triggerKey={battleTransitionKey}
        fastBattleMode={Boolean(hero.fastBattleMode)}
        accentTone={activeEncounter?.kind === 'boss' ? 'gold' : 'violet'}
      />
      <PwaUpdateBanner />
    </div>
  );
}