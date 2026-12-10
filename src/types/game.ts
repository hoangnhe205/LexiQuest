import type { SrsState } from '../utils/srs';
import type { DailyQuestState } from '../utils/dailyQuests';
import type { EquipmentAffix, GemItem } from './forge';

export type SkillType = 'listening' | 'reading' | 'writing';

export type EncounterKind = 'tutorial' | 'normal' | 'elite' | 'boss' | 'shadow_mimic';

export type AttackStance = 'normal' | 'heavy';

export type DefenseKind = 'parry' | 'dodge';

export type ChallengeTier = 'normal' | 'heavy' | 'parry' | 'dodge';

export type GearSlot = 'weapon' | 'helm' | 'armor' | 'relic';

export type GearSetId = 'scholar' | 'meadow' | 'clockwork' | 'obsidian' | 'mythic';

export type GachaRarity =
  | 'basic'
  | 'intermediate'
  | 'advanced'
  | 'epic'
  | 'legendary';

export type LegacyGearRarity = 'common' | 'rare';

export type GearRarity = GachaRarity | LegacyGearRarity;

export type Rarity = GearRarity;

export function normalizeGearRarity(rarity?: string | null): GachaRarity {
  switch (rarity) {
    case 'basic':
    case 'common':
      return 'basic';
    case 'intermediate':
      return 'intermediate';
    case 'advanced':
    case 'rare':
      return 'advanced';
    case 'epic':
      return 'epic';
    case 'legendary':
      return 'legendary';
    default:
      return 'basic';
  }
}

export type ChapterId = 'meadow' | 'clockwork' | 'citadel';

export type EndingId = 'light' | 'order' | 'secret';

export type SecretCutsceneId =
  | 'secret_meadow'
  | 'secret_clockwork'
  | 'secret_citadel';

export type EndingCutsceneId =
  | 'ending_light'
  | 'ending_order'
  | 'ending_secret';

export type CutsceneId =
  | 'opening'
  | 'enter_meadow'
  | 'pre_boss_meadow'
  | 'post_boss_meadow'
  | 'secret_meadow'
  | 'enter_clockwork'
  | 'pre_boss_clockwork'
  | 'post_boss_clockwork'
  | 'secret_clockwork'
  | 'enter_citadel'
  | 'pre_boss_citadel'
  | 'secret_citadel'
  | 'ending_light'
  | 'ending_order'
  | 'ending_secret'
  | 'ending_true';

export type TacticalHeroClassId = 'duelist' | 'arcanist' | 'scholar';

export type LegacyHeroClassId = 'reflex_blade' | 'wordweaver' | 'lore_scholar';

export type HeroClassId = TacticalHeroClassId | LegacyHeroClassId;

export type BreakWeaknessSkill = 'listening' | 'reading' | 'writing' | 'speaking';

export type LegacyCompanionId = 'rune_owl' | 'echo_cat' | 'ink_dragon';

export type CompanionId =
  | 'ink_drake'
  | 'chrono_owl'
  | 'lexi_fox'
  | 'azure_slime';

export interface CompanionPerk {
  heavyAndVoiceBonus?: number;
  critBonus?: number;
  extraParryDodgeSec?: number;
  parryHeal?: number;
  freeHintPerBattle?: boolean;
  extraGoldPercent?: number;
  mistakeShieldPercent?: number;
  extraXpPercent?: number;
}

export interface CompanionDefinition {
  id: CompanionId;
  nameVi: string;
  titleEn: string;
  rarity: 'advanced' | 'rare' | 'epic' | 'legendary';
  sprite: CompanionId;
  accentColor: string;
  perkLabelVi: string;
  perk: CompanionPerk;
}

export interface GachaHistoryEntry {
  id: string;
  timestamp: number;
  rarity: GearRarity;
  rewardType: 'gear' | 'companion' | 'gem' | 'scrolls' | 'shards';
  itemId?: string;
  nameVi: string;
  isDuplicate: boolean;
  duplicateShards?: number;
  quantity?: number;
}
export interface HeroClassDefinition {
  id: LegacyHeroClassId;
  nameVi: string;
  titleEn: string;
  descriptionVi: string;
  accentColor: string;
  bonusHp: number;
  bonusAtk: number;
  bonusDef: number;
  listeningDmgBonus: number;
  readingDmgBonus: number;
  writingCritBonus: number;
  parryTimeBonusSec: number;
  extraGoldPercent: number;
  extraXpPercent: number;
}

export interface GearSetBonusTier {
  piecesRequired: 2 | 4;
  labelVi: string;
  bonusHp?: number;
  bonusAtk?: number;
  bonusDef?: number;
  listeningDmgBonus?: number;
  readingDmgBonus?: number;
  writingCritBonus?: number;
  speakingDmgBonus?: number;
  critDamageBonus?: number;
  parryTimeBonusSec?: number;
  dodgeTimeBonusSec?: number;
  mistakeShieldPercent?: number;
  comboHeal?: number;
  extraGoldPercent?: number;
  extraXpPercent?: number;
  purifyGoldBonus?: number;
}

export interface GearSetDefinition {
  id: GearSetId;
  nameVi: string;
  accentColor: string;
  bonuses: GearSetBonusTier[];
}

export interface ActiveGearSetBonus {
  set: GearSetDefinition;
  equippedCount: number;
  unlockedTiers: GearSetBonusTier[];
}

export interface SkillNodeDefinition {
  id: string;
  branch: LegacyHeroClassId;
  tier: 1 | 2 | 3;
  nameVi: string;
  descriptionVi: string;
  maxRank: number;
  requiresId?: string;
  effectsPerRank: {
    bonusHp?: number;
    bonusAtk?: number;
    bonusDef?: number;
    listeningDmgBonus?: number;
    readingDmgBonus?: number;
    writingCritBonus?: number;
    speakingDmgBonus?: number;
    critDamageBonus?: number;
    parryTimeBonusSec?: number;
    dodgeTimeBonusSec?: number;
    mistakeShieldPercent?: number;
    comboHeal?: number;
    extraGoldPercent?: number;
    extraXpPercent?: number;
  };
}

export interface TowerAugmentDefinition {
  id: string;
  nameVi: string;
  rarity: Rarity;
  tagVi: string;
  descriptionVi: string;
  effects: {
    bonusHp?: number;
    bonusAtkPercent?: number;
    firstListenDmgBonus?: number;
    connectorHealPercent?: number;
    parryCounterBonus?: number;
    parryTimeBonusSec?: number;
    dodgeTimeBonusSec?: number;
    comboDmgPerStack?: number;
    mistakeShieldDelta?: number; // âm = nhận thêm sát thương (glass cannon)
    writingAutoCritThreshold?: number;
    writingCritBonus?: number;
    extraGoldPercent?: number;
    floorClearHeal?: number;
    speakingDmgBonus?: number;
  };
}

export type SpriteType =
  | 'training_dummy'
  | 'slime'
  | 'goblin'
  | 'wolf'
  | 'guardian'
  | 'slime_king'
  | 'clock_owl'
  | 'golem'
  | 'clock_spider'
  | 'warden'
  | 'chronos'
  | 'wraith'
  | 'ink_knight'
  | 'shadow_sentinel'
  | 'librarian'
  | 'obsidian_dragon'
  | 'shadow_mimic';

export type GameView =
  | 'TITLE'
  | 'MAP'
  | 'TOWN'
  | 'DAILY_DUNGEON'
  | 'BATTLE'
  | 'FORGE'
  | 'LEXICON'
  | 'ANALYTICS';

export interface GearPerk {
  slowAudioFree?: boolean;
  highlightReadingClue?: boolean;
  writingCritBonus?: number; // e.g., 0.25 = +25% writing damage
  mistakeShieldPercent?: number; // e.g., 0.35 = -35% damage taken on wrong answer
  comboHeal?: number; // heal HP every 2 correct answers in a row
  extraGoldPercent?: number; // bonus gold %
}

export interface GearItem {
  id: string;
  nameVi: string;
  slot: GearSlot;
  rarity: Rarity;
  setId?: GearSetId;
  upgradeLevel: number;
  baseAtk: number;
  baseHp: number;
  baseDef: number;
  perkLabelVi: string;
  perk: GearPerk;
  craftCostGold?: number;
  craftCostShards?: number;
  affixes?: EquipmentAffix[];
  maxSockets?: number;
  sockets?: (GemItem | null)[];
}

interface BaseChallenge {
  id: string;
  skill: SkillType;
  tier?: ChallengeTier;
  phaseLabel?: string;
  focusWord: string;
  focusPhonetic?: string;
  focusMeaningVi: string;
  exampleEn: string;
}

export interface ReadingChallenge extends BaseChallenge {
  skill: 'reading';
  passage: string;
  clueSubstring: string;
  question: string;
  options: string[];
  correctIndex: number;
  explanationVi: string;
}

export interface ListeningChallenge extends BaseChallenge {
  skill: 'listening';
  audioText: string;
  voiceName?: 'Kore' | 'Puck' | 'Charon' | 'Fenrir' | 'Zephyr';
  question: string;
  options: string[];
  correctIndex: number;
  explanationVi: string;
}

export interface WritingChallenge extends BaseChallenge {
  skill: 'writing';
  promptVi: string;
  targetKeywords: string[];
  sampleAnswer: string;
}

export type Challenge = ReadingChallenge | ListeningChallenge | WritingChallenge;

export interface TutorialStepGuide {
  stepNumber: number;
  mode: 'player_normal' | 'player_heavy' | 'enemy_parry' | 'enemy_dodge';
  titleVi: string;
  instructionVi: string;
  tipVi: string;
}

export interface DailyDungeonModifierInfo {
  id: string;
  nameVi: string;
  shortTagVi: string;
  descriptionVi: string;
  accentColor: string;
  enemyHpMult: number;
  enemyAtkMult: number;
  parryTimeDeltaSec: number;
  dodgeTimeDeltaSec: number;
  scoreBonusPct: number;
}

export interface DailyDungeonSaveState {
  lastRewardedDate: string; // YYYY-MM-DD (UTC+7)
  bestScoreDate?: string;
  bestScore?: number;
  bestClearTimeMs?: number;
}

export type CustomDungeonMode = 'topic' | 'text';

export type CustomDungeonDifficulty = 'easy' | 'medium' | 'hard';

export interface CustomDungeonWord {
  word: string;
  ipa: string;
  meaningVi: string;
  options: [string, string, string, string];
  correctIndex: number;
  exampleEn: string;
  exampleVi: string;
}

export interface CustomDungeonDeck {
  id: string;
  mode: CustomDungeonMode;
  difficulty: CustomDungeonDifficulty;
  dungeonTitle: string;
  bossName: string;
  words: CustomDungeonWord[];
  createdAt: number;
}

export interface EncounterNode {
  id: string;
  chapterId: ChapterId;
  stageNumber?: number;
  nameVi: string;
  subtitleEn: string;
  kind: EncounterKind;
  sprite: SpriteType;
  cefrLevel: string;
  maxHp: number;
  atk: number;
  recommendedLevel: number;
  rewardXp: number;
  rewardGold: number;
  rewardShards: number;
  lootPoolIds: string[];
  isRepeatable: boolean;
  unlockRequirementId?: string;
  /** Standard attack pool (Normal Attack) */
  normalPool: Challenge[];
  /** Harder attack pool (Heavy Attack: higher DMG + Crit chance) */
  heavyPool: Challenge[];
  /** Timed Parry defense pool (Enemy Normal Attack -> Parry window) */
  parryPool: Challenge[];
  /** Hardest Dodge defense pool (Enemy Heavy Attack -> shorter Dodge window) */
  dodgePool: Challenge[];
  /** Time limits in seconds for defensive reactions */
  parryTimeSec?: number;
  dodgeTimeSec?: number;
  isAiGenerated?: boolean;
  tutorialSteps?: TutorialStepGuide[];
  dailyRunDate?: string;
  dailyModifier?: DailyDungeonModifierInfo;
  customDeckWords?: CustomDungeonWord[];
  customDeckDifficulty?: CustomDungeonDifficulty;
}

export interface ChapterDefinition {
  id: ChapterId;
  order: number;
  nameVi: string;
  nameEn: string;
  cefrLevel: string;
  themeVi: string;
  themeEn: string;
  backdropUrl: string;
  accentColor: string;
}

export interface LexiconEntry {
  word: string;
  phonetic: string;
  meaningVi: string;
  exampleEn: string;
  chapterId: ChapterId;
  monsterSourceVi: string;
  correctCount: number;
  wrongCount: number;
  lastSeenAt: number;
  srs?: SrsState;
}

export interface CursedWord {
  id: string;
  word: string;
  meaningVi: string;
  chapterId: ChapterId;
  challenge: Challenge;
  addedAt: number;
}

export interface WritingLogEntry {
  id: string;
  monsterNameVi: string;
  sentence: string;
  correctedSentence: string;
  score: number;
  verdict: 'CRITICAL' | 'HIT' | 'GRAZE' | 'MISS';
  feedbackVi: string;
  timestamp: number;
}

export interface SkillTelemetry {
  listening: { correct: number; total: number };
  reading: { correct: number; total: number };
  writing: { correct: number; total: number; totalScore: number };
  speaking?: { correct: number; total: number };
  syntaxBreaks?: number;
  parrySuccess: number;
  parryTotal: number;
  dodgeSuccess: number;
  dodgeTotal: number;
  heavyHits: number;
  bestStreak: number;
  currentStreak: number;
  purifiedCount: number;
  battlesWon: number;
  writingHistory: WritingLogEntry[];
}

export interface BlitzDailyState {
  dateKey: string; // YYYY-MM-DD
  rewardedRunsToday: number;
  bestCorrect?: number;
  bestCombo?: number;
}

export interface BlitzWordResult {
  wordKey: string;
  correct: boolean;
}

export interface BlitzCompletionPayload {
  correctCount: number;
  wrongCount: number;
  maxCombo: number;
  wordResults: BlitzWordResult[];
  completedFullRun: boolean;
}

export interface BlitzRewardOutcome {
  goldGained: number;
  shardsGained: number;
  droppedGemLabelVi: string | null;
  rewardApplied: boolean;
  rewardedRunsToday: number;
  dailyLimit: number;
}

export type GoalTrackId = 'toeic' | 'ielts' | 'it_interview';

export interface GoalTrackDailyProgress {
  date: string; // YYYY-MM-DD
  battlesWon: number;
  writingOrVoiceCount: number;
  reviewOrAiDungeonCount: number;
  claimed: boolean;
}

export interface GoalTrackState {
  trackId: GoalTrackId;
  startedAt: string; // YYYY-MM-DD
  completedDays: string[]; // tối đa 30 ngày
  dailyProgress: GoalTrackDailyProgress;
  claimedMilestones: number[]; // các mốc 7, 14, 21, 30
}

export type BossRushAugmentId =
  | 'rune_spring'
  | 'grammar_blade'
  | 'chrono_lens'
  | 'obsidian_shield'
  | 'knowledge_leech'
  | 'crit_burst';

export interface BossRushAugmentDefinition {
  id: BossRushAugmentId;
  nameVi: string;
  tagVi: string;
  descriptionVi: string;
  accentColor: string;
  effects: {
    instantHealPercent?: number;
    heavyAndVoiceDmgBonus?: number;
    extraParryDodgeSec?: number;
    damageReductionPercent?: number;
    healOnCorrectAnswer?: number;
    critRateBonus?: number;
  };
}

export interface DailyLearningActivity {
  wordsStudied: number;
  correctCount: number;
  wrongCount: number;
  sessionsCount: number;
}

export interface HeroSaveState {
  heroClass?: HeroClassId;
  level: number;
  xp: number;
  xpToNext: number;
  baseMaxHp: number;
  baseAtk: number;
  baseDef: number;
  gold: number;
  runeShards: number;
  hintScrolls: number;
  tutorialCompleted: boolean;
  equipped: Record<GearSlot, string | null>;
  inventory: GearItem[];
  clearedNodeIds: string[];
  lexicon: Record<string, LexiconEntry>;
  cursedQueue: CursedWord[];
  telemetry: SkillTelemetry;
  soundEnabled: boolean;
  bgmEnabled?: boolean;
  bgmVolume?: number;
  unlockedSkills?: Record<string, number>;
  dailyState?: DailyQuestState;
  towerBestFloor?: number;
  towerRunAugments?: string[];
  towerCurrentFloor?: number;
  companionId?: LegacyCompanionId;
  summonTickets?: number;
  gachaPityCount?: number;
  gachaTotalPulls?: number;
  ownedCompanions?: CompanionId[];
  equippedCompanion?: CompanionId | null;
  companionLevels?: Record<string, number>;
  clearedRoleplayScenarioIds?: string[];
  roleplaySessionsCompleted?: number;
  gachaHistory?: GachaHistoryEntry[];
  discoveredItemIds?: string[];
  gachaDuplicateCounts?: Partial<Record<GachaRarity, number>>;
  unlockedAchievementIds?: string[];
  claimedAchievementIds?: string[];
  equippedBadgeIds?: string[];
  equippedTitleId?: string | null;
  guildCode?: string | null;
  guildChestClaims?: Record<string, string[]>;
  gems: GemItem[];
  blitzState?: BlitzDailyState;
  dailyDungeonState?: DailyDungeonSaveState;
  gearLoadouts?: Record<string, { nameVi: string; equipped: HeroSaveState['equipped'] }>;
  learningActivity?: Record<string, DailyLearningActivity>;
  seenCutscenes?: CutsceneId[];
  collectedDiaryIds?: string[];
  unlockedEndings?: EndingId[];
  activeTitle?: string | null;
  unwrittenIslandsCleared?: number;
  cloudSyncCode?: string | null;
  cloudLastSyncedAt?: string | null;
  goalTrack?: GoalTrackState | null;
  bossRushBestClears?: number;
  bossRushBestTurns?: number | null;
  bossRushLastRewardDate?: string | null;
  pvpRating?: number;
  pvpWins?: number;
  likedCommunityDungeonIds?: string[];
  raidContributedWeeks?: Record<string, number>;
  raidClaimedWeeks?: string[];
}

export interface PvpGhostSnapshot {
  setSummary?: string;
  activeSets?: string[];
  companionId?: string | null;
  companionNameVi?: string | null;
  atk?: number;
  maxHp?: number;
  def?: number;
  weaponNameVi?: string | null;
  equippedBadgeIds?: string[];
}

export interface PvpGhostProfile {
  syncCode: string;
  playerName: string;
  heroClass: TacticalHeroClassId;
  level: number;
  combatPower: number;
  rating: number;
  wins: number;
  losses: number;
  snapshot: PvpGhostSnapshot;
  updatedAt: string;
  isNpc?: boolean;
}

export interface CommunityDungeonRecord {
  id: string;
  authorName: string;
  dungeonTitle: string;
  bossName: string;
  difficulty: CustomDungeonDifficulty;
  words: CustomDungeonWord[];
  likesCount: number;
  playsCount: number;
  createdAt: string;
}

export interface GlobalRaidContributor {
  syncCode: string;
  playerName: string;
  totalDamage: number;
  attacksCount: number;
  updatedAt: string;
}

export interface GlobalRaidBossInfo {
  weekKey: string;
  bossName: string;
  bossSubtitle: string;
  bossSprite: SpriteType;
  maxHp: number;
  currentHp: number;
  participantsCount: number;
  topContributors: GlobalRaidContributor[];
  updatedAt: string;
}

export interface WritingEvalResult {
  score: number;
  verdict: 'CRITICAL' | 'HIT' | 'GRAZE' | 'MISS';
  usedKeywords: string[];
  grammarIssues: string[];
  feedbackVi: string;
  correctedSentence: string;
  bonusNote: string;
}