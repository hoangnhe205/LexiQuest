import type { SrsState } from '../utils/srs';
import type { DailyQuestState } from '../utils/dailyQuests';
import type { EquipmentAffix, GemItem } from './forge';
import type { LanguagePackEncounterMeta } from './languagePack';

export type UiLanguage = 'vi' | 'en';

export type StudyMode = 'bilingual_vi' | 'academic_en';

export type SkillType = 'listening' | 'reading' | 'writing';

export type EncounterKind = 'tutorial' | 'normal' | 'elite' | 'boss' | 'shadow_mimic';

export type AttackStance = 'normal' | 'heavy';

export type DefenseKind = 'parry' | 'dodge';

export type ChallengeTier = 'normal' | 'heavy' | 'parry' | 'dodge';

export type GearSlot = 'weapon' | 'helm' | 'armor' | 'relic';

export type WeaponArchetype =
  | 'sword'
  | 'greatsword'
  | 'dagger'
  | 'hammer'
  | 'scythe'
  | 'bow'
  | 'staff';

export type VfxElement =
  | 'steel'
  | 'meadow'
  | 'clockwork'
  | 'obsidian'
  | 'fire'
  | 'ice'
  | 'lightning'
  | 'holy'
  | 'shadow'
  | 'mythic';

export type KnightAnimState =
  | 'idle'
  | 'windup'
  | 'slash'
  | 'cast'
  | 'parry'
  | 'hurt';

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
  weaponType?: WeaponArchetype;
  vfxElement?: VfxElement;
}

interface BaseChallenge {
  id: string;
  skill: SkillType;
  tier?: ChallengeTier;
  phaseLabel?: string;
  focusWord: string;
  focusPhonetic?: string;
  focusMeaningVi: string;
  focusDefinitionEn?: string;
  exampleEn: string;
  nativeText?: string;
  readingHint?: string;
  audioText?: string;
  speechLocale?: 'en-US' | 'ja-JP' | 'zh-CN';
  packItemId?: string;
  levelTag?: string;
  packSkillType?: 'vocab' | 'grammar' | 'reading' | 'listening';
  exampleReading?: string;
  exampleTranslation?: string;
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

export type CustomDungeonMode = 'topic' | 'text' | 'image' | 'csv';

export type CustomDungeonDifficulty = 'easy' | 'medium' | 'hard';

export interface CustomDungeonWord {
  word: string;
  ipa: string;
  phonetic?: string;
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
  sharedDungeonCode?: string;
  languagePackMeta?: LanguagePackEncounterMeta;
  fsrsMonsterTier?: 'bounty' | 'cursed' | 'fluency' | 'stable';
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

export type LabyrinthNodeType =
  | 'combat'
  | 'elite'
  | 'event'
  | 'campfire'
  | 'merchant'
  | 'boss';

export interface LabyrinthNode {
  id: string;
  floor: 1 | 2 | 3;
  row: number;
  col: number;
  type: LabyrinthNodeType;
  nextNodeIds: string[];
  completed: boolean;
}

export interface LabyrinthFloorMap {
  floor: 1 | 2 | 3;
  nodes: LabyrinthNode[];
}

export interface LabyrinthRelicEffect {
  atkPercent?: number;
  maxHpBonus?: number;
  startShieldPercent?: number;
  extraParryDodgeSec?: number;
  critRateBonus?: number;
  critDamageBonus?: number;
  heavyAndVoiceDmgBonus?: number;
  healOnCorrect?: number;
  postBattleHealPercent?: number;
  damageReductionPercent?: number;
  labyrinthGoldBonusPercent?: number;
  reviveOncePercent?: number;
  bonusBreakPoints?: number;
  companionRageStart?: number;
}

export interface LabyrinthRelic {
  id: string;
  nameVi: string;
  rarity: 'common' | 'rare';
  icon: string;
  descriptionVi: string;
  upgradedDescriptionVi: string;
  effect: LabyrinthRelicEffect;
  upgradedEffect: LabyrinthRelicEffect;
}

export interface OwnedLabyrinthRelic {
  id: string;
  upgraded: boolean;
}

export interface LabyrinthCurseEffect {
  startHpLoss?: number;
  extraDamageTakenPercent?: number;
  parryDodgeTimeDeltaSec?: number;
  atkPercentDelta?: number;
  healEfficiencyDelta?: number;
}

export interface LabyrinthCurse {
  id: string;
  nameVi: string;
  icon: string;
  descriptionVi: string;
  effect: LabyrinthCurseEffect;
}

export interface LabyrinthEventChoice {
  id: string;
  labelEn: string;
  labelVi: string;
  hpDeltaPercent?: number;
  hpDeltaFlat?: number;
  goldDelta?: number;
  grantRandomRelic?: boolean;
  addRandomCurse?: boolean;
  purifyRandomCurse?: boolean;
  outcomeVi: string;
}

export interface LabyrinthEvent {
  id: string;
  titleVi: string;
  titleEn: string;
  storyEn: string;
  hintVi: string;
  choices: LabyrinthEventChoice[];
}

export interface LabyrinthMerchantOffer {
  id: string;
  kind: 'relic' | 'potion' | 'purify';
  nameVi: string;
  descriptionVi: string;
  price: number;
  relicId?: string;
  purchased: boolean;
}

export interface LabyrinthModifiers {
  atkPercent: number;
  maxHpBonus: number;
  startShieldPercent: number;
  startHpLoss: number;
  extraParryDodgeSec: number;
  critRateBonus: number;
  critDamageBonus: number;
  heavyAndVoiceDmgBonus: number;
  healOnCorrect: number;
  postBattleHealPercent: number;
  damageReductionPercent: number;
  labyrinthGoldBonusPercent: number;
  reviveOncePercent: number;
  bonusBreakPoints: number;
  companionRageStart: number;
  healEfficiencyMult: number;
}

export interface LabyrinthRunState {
  runId: string;
  seed: number;
  floor: 1 | 2 | 3;
  floors: Record<1 | 2 | 3, LabyrinthFloorMap>;
  currentNodeId: string | null;
  currentNodeCompleted: boolean;
  visitedNodeIds: string[];
  clearedRoomsCount: number;
  currentHp: number;
  maxHp: number;
  labyrinthGold: number;
  relics: OwnedLabyrinthRelic[];
  curses: string[];
  reviveUsed: boolean;
  pendingRewardRelicIds: string[] | null;
  activeEventId: string | null;
  merchantOffers: LabyrinthMerchantOffer[] | null;
  seenEventIds: string[];
}

export type CefrSkillId = 'reading' | 'grammar' | 'listening' | 'speaking' | 'writing';

export type CefrLevelGrade = 'A1' | 'A2' | 'B1' | 'B2' | 'B2+';

export interface CefrExamResult {
  overallScore: number;
  skillScores: Record<CefrSkillId, number>;
  cefrLevel: CefrLevelGrade;
  strongestSkill: CefrSkillId;
  weakestSkill: CefrSkillId;
  recommendedChapterId: ChapterId;
  certificateId: string;
  issuedAt: string;
  heroName?: string;
  durationSec?: number;
}

export type AuraId =
  | 'none'
  | 'meadow_bloom'
  | 'clockwork_chrono'
  | 'obsidian_storm'
  | 'mythic_gold';

export type AuraPreference = AuraId | 'auto' | 'off';

// Đợt 14: Vòng Lặp Giữ Chân (Seasonal LexiPass & Dinh Thự Học Giả)
export type LexiPassThemeId =
  | 'frost_runes'
  | 'dawn_stars'
  | 'obsidian_flame'
  | 'infinite_chrono';

export type LexiPassQuestPeriod = 'daily' | 'weekly';

export type LexiPassEventType =
  | 'battle_win'
  | 'garden_harvest'
  | 'skill_practice'
  | 'labyrinth_floor'
  | 'pvp_or_realtime'
  | 'roleplay_clear'
  | 'scroll_debug'
  | 'raid_or_daily';

export interface LexiPassState {
  seasonKey: string; // YYYY-MM (UTC+7)
  xp: number; // 0..3000 (30 tiers * 100 XP)
  claimedTiers: number[]; // 1..30
  dailyDateKey: string; // YYYY-MM-DD (UTC+7)
  dailyProgress: Record<string, number>;
  dailyClaimedIds: string[];
  weeklyKey: string; // YYYY-Www (UTC+7)
  weeklyProgress: Record<string, number>;
  weeklyClaimedIds: string[];
  unlockedSeasonalTitles?: string[];
}

export type GardenSeedMode = 'quick' | 'deep';
export type GardenPlotStage = 'seed' | 'sprout' | 'bloom';

export interface GardenPlotSeed {
  plotIndex: number; // 0..5
  word: string;
  meaningVi: string;
  phonetic?: string;
  exampleEn?: string;
  mode: GardenSeedMode;
  plantedAt: number;
  readyAt: number;
  isCursedSource: boolean;
  cursedWordId?: string;
}

export type DispatchRouteId = 'ink_woods' | 'clockwork_vault' | 'obsidian_ruins';

export interface ActiveCompanionDispatch {
  companionId: CompanionId;
  routeId: DispatchRouteId;
  startedAt: number;
  endsAt: number;
}

export interface ScholarEstateState {
  unlockedPlots: number; // mặc định 4, tối đa 6
  arcaneDew: number; // Sương Cổ Ngữ
  plots: Record<number, GardenPlotSeed | null>;
  totalHarvests: number;
  activeDispatches: Record<string, ActiveCompanionDispatch>;
  totalDispatchesClaimed: number;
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
  hapticsEnabled?: boolean;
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
  activeLabyrinthRun?: LabyrinthRunState | null;
  labyrinthClears?: number;
  labyrinthBestFloor?: number;
  labyrinthLastRewardDate?: string | null;
  // Đợt 10: Bang Hội Học Tập (Study Guilds) & Phòng Đấu Thời Gian Thực (1v1 / Co-op)
  guildId?: string | null;
  guildName?: string | null;
  guildBuffPercent?: number;
  realtimeWins?: number;
  realtimeRewardDate?: string | null;
  realtimeRewardsClaimedToday?: number;
  // Đợt 11: Sát Hạch CEFR & Hào Quang Ngoại Trang
  cefrExamHistory?: CefrExamResult[];
  preferredAuraId?: AuraPreference;
  // Đợt 12: Tân Trang & Tối Ưu Hệ Thống (Progressive Onboarding có NPC & Lễ Mở Khóa, Đánh Nhanh, Gợi ý Phím Tắt)
  seenUnlockMilestones?: Array<1 | 2 | 3>;
  fastBattleMode?: boolean;
  showHotkeyHints?: boolean;
  // Đợt 13: EdTech Chuyên Sâu (Shadowing AI & Scroll Debugger)
  pronunciationStats?: {
    sessionsCompleted: number;
    totalScore: number;
    bestScore: number;
    lastRewardDate?: string | null;
    rewardsClaimedToday?: number;
  };
  grammarDebugStats?: {
    clearedScrollIds: string[];
    totalFixedBugs: number;
    totalAttempts: number;
    categoryFixes: Record<string, number>;
  };
  // Đợt 14: Vòng Lặp Giữ Chân (Seasonal LexiPass & Dinh Thự Học Giả)
  lexiPass?: LexiPassState;
  unlockedAvatarFrames?: string[];
  equippedAvatarFrame?: string | null;
  scholarEstate?: ScholarEstateState;
  // Đợt 15: Chặng cuối Cộng Đồng & Sáng Tạo (Kho Đồ Bang, Đột Kích Bang & Cốt Truyện Cộng Đồng)
  borrowedGuildItem?: BorrowedGuildItemState | null;
  guildRaidAttackDate?: string | null;
  guildRaidAttacksToday?: number;
  guildRaidClaimedWeeks?: string[];
  clearedCommunityStoryIds?: string[];
  likedCommunityStoryIds?: string[];
  // Đợt 21: Hệ Thống Nạp Spritesheet PNG Thật & Nền Parallax 4 Lớp
  graphicsMode?: 'procedural' | 'spritesheet';
  parallaxEnabled?: boolean;
  // Đợt 24: Quốc Tế Hóa Giao Diện, Chế Độ Học Thuật & Guest Sync
  uiLanguage?: UiLanguage;
  studyMode?: StudyMode;
  highestStageUnlocked?: number;
  unlockedCompanions?: CompanionId[];
  learnedWords?: string[];
  // Đợt 25: AI Đấu Khẩu Nhập Vai & Bản Đồ Năng Lực Học Tập
  learningTelemetry?: LearningTelemetry;
  // Đợt 26: Hệ Thống Cốt Truyện Tương Tác NPC Rẽ Nhánh Kiểu Visual Novel
  storyProgress?: StoryProgressState;
}

export type StoryNpcId = 'aldric' | 'lyra' | 'vex';

export type StoryExpression =
  | 'neutral'
  | 'happy'
  | 'angry'
  | 'shocked'
  | 'mysterious';

export type StoryChoiceTone =
  | 'diplomacy'
  | 'scholarly'
  | 'bold'
  | 'idiom_check';

export type StoryEndingId =
  | 'sovereign_of_dawn'
  | 'keeper_of_lexicon'
  | 'shadow_diplomat';

export interface StoryAffinityState {
  aldric: number;
  lyra: number;
  vex: number;
}

export interface StoryProgressState {
  completedChapters: string[];
  flags: Record<string, boolean | string>;
  affinity: StoryAffinityState;
  unlockedEndings: string[];
  equippedTitle?: string;
}

export type LearningSkillKey = 'listening' | 'speaking' | 'reading' | 'writing';

export interface LearningTelemetry {
  skills: {
    listening: number;
    speaking: number;
    reading: number;
    writing: number;
  };
  dailyActivity: Record<string, number>;
  roleplaySessionsCompleted: number;
  lastUpdatedAt?: string;
}

export interface BorrowedGuildItemState {
  vaultItemId: string;
  guildId: string;
  item: GearItem;
  expiresAt: number;
}

export type CommunityStoryCefrLevel = 'A1-A2' | 'A2-B1' | 'B1-B2';

export interface CommunityStoryFrame {
  speaker: string;
  speakerRole?: 'narrator' | 'hero' | 'boss';
  textEn: string;
  textVi: string;
}

export interface CommunityStoryQuestion {
  word: string;
  meaningVi: string;
  options: [string, string, string, string];
  correctIndex: number;
  exampleEn?: string;
}

export interface CommunityStoryDraft {
  titleVi: string;
  cefrLevel: CommunityStoryCefrLevel;
  bossName: string;
  frames: CommunityStoryFrame[];
  questions: CommunityStoryQuestion[];
}

export interface CommunityStoryRecord extends CommunityStoryDraft {
  id: string;
  authorCode: string;
  authorName: string;
  likesCount: number;
  playsCount: number;
  createdAt: string;
}

export interface GuildVaultItemInfo {
  id: string;
  guildId: string;
  donorCode: string;
  donorName: string;
  rarity: 'basic' | 'intermediate' | 'advanced' | 'epic';
  item: GearItem;
  borrowerCode: string | null;
  borrowerName: string | null;
  borrowedUntil: string | null;
  borrowedUntilMs: number | null;
  createdAt: string;
}

export interface GuildRaidContributorInfo {
  syncCode: string;
  playerName: string;
  totalDamage: number;
  attacksCount: number;
  updatedAt: string;
}

export interface GuildRaidBossInfo {
  guildId: string;
  weekKey: string;
  bossName: string;
  bossSubtitle: string;
  bossSprite: SpriteType;
  maxHp: number;
  currentHp: number;
  contributors: GuildRaidContributorInfo[];
  updatedAt: string;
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
  auraId?: AuraId;
  avatarFrameId?: string | null;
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