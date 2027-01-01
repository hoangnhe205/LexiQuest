import React, { Suspense, lazy, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  BookmarkPlus,
  BookOpen,
  Check,
  CheckCircle2,
  Clock,
  Coins,
  Eye,
  Flame,
  GraduationCap,
  Headphones,
  Keyboard,
  Loader2,
  MessageSquare,
  Mic,
  MicOff,
  PenTool,
  RotateCcw,
  ShieldAlert,
  Shuffle,
  Sparkles,
  Swords,
  Ticket,
  Volume2,
  VolumeX,
  Wind,
  X,
  XCircle,
  Zap,
} from 'lucide-react';
import { CHAPTERS, GEAR_CATALOG } from '../data/gameData';
import { apiUrl } from '../utils/apiConfig';
import type { LoreDiaryEntry } from '../data/loreDiaries';
import type {
  AttackStance,
  BossRushAugmentDefinition,
  BossRushAugmentId,
  BreakWeaknessSkill,
  Challenge,
  CutsceneId,
  DefenseKind,
  EncounterNode,
  GearItem,
  HeroSaveState,
  LabyrinthModifiers,
  TowerAugmentDefinition,
  WritingEvalResult,
} from '../types/game';
import {
  aggregateBossRushAugments,
  BOSS_RUSH_AUGMENTS,
  computeBossRushNextHp,
  rollBossRushAugmentChoices,
} from '../utils/bossRush';
import {
  getBossIntroDialogue,
  lookupWordInBattle,
  type BossDialogueChoice,
  type WordLookupResult,
} from '../utils/bossEncounters';
import {
  buildDictationData,
  buildScrambleData,
  evaluatePronunciationWords,
  speakSingleWord,
  type DictationChallengeData,
  type PronunciationEval,
  type ScrambleChallengeData,
} from '../utils/combatModes';
import {
  COMPANIONS,
  countGoldMasteryWords,
  getCompanionStage,
  getEquippedTitle,
} from '../utils/companionsAndAchievements';
import {
  getTowerAugmentEffects,
  hasEnglishConnector,
  rollTowerAugmentChoices,
  TOWER_AUGMENTS,
} from '../utils/endlessTower';
import {
  isMuted as isSfxMuted,
  playClick,
  playCrit,
  playDamage,
  playDefeat,
  playHit,
  playLevelUp,
  playParry,
  playVictory,
  subscribeSfxState,
  toggleMuted as toggleSfxMuted,
} from '../utils/sfx8bit';
import {
  gainCompanionRage,
  getCompanionLevel,
  getCompanionLevelBadgeVi,
  getCompanionUltimateConfig,
  type CompanionRageAction,
} from '../utils/companionEvolution';
import { bgm8bit, resolveBossEnrageState } from '../utils/bgm8bit';
import { triggerHaptic } from '../utils/haptics';
import { bgm, sfx } from '../utils/sound';
import { AURA_META, resolveHeroAura } from '../utils/visualAura';
import { computeHeroStats } from '../utils/stats';
import {
  applySkillBreakProgress,
  computeActiveSetBonuses,
  computeScholarStreakDamageBonus,
  computeScholarStreakShield,
  getEnemyWeakness,
  getHeroClassSpec,
  getVoiceChantCooldown,
} from '../utils/tacticalBuild';
import {
  advanceFocusGauge,
  applyInkBlurToWord,
  createBossSkillLocks,
  createInitialFocusGauge,
  cycleCombatStance,
  gainLiveMana,
  getBossPhase2Archetype,
  getStanceModifiers,
  MAX_LIVE_MANA,
  pickPoisonedOptionIndex,
  recordTimeEaterAction,
  resolveEnemyAttack,
  resolveMemoryLeechPurify,
  resolveRegisterWardenHit,
  resolveSkillLockHit,
  tickBossSkillLockCountdown,
  tickInkCorruptorTurn,
  tickMemoryLeechFuse,
  triggerBossPhase2,
  type BossPhase2Rule,
  type CombatStance,
  type FocusGaugeState,
  type SkillLockState,
  type TacticalSkill,
} from '../utils/tacticalCombatEngine';
import { getEquippedCompanionPerks } from '../utils/gachaSystem';
import {
  computeActiveAffixBonuses,
  getItemAffix,
  type AffixOverrideStore,
} from '../utils/mechanicalAffixes';
import {
  computeBattleViewportPreset,
  previewFocusOverdriveTarget,
} from '../utils/battleViewportLayout';
import { useVisualViewportKeyboard } from '../hooks/useVisualViewportKeyboard';
import { BattleLeftWing } from './battle/BattleLeftWing';
import {
  BattleRightWing,
  type BattleStatusBadgeItem,
} from './battle/BattleRightWing';
import { RubyText } from './ui/RubyText';
import { SpatialArenaOverlays } from './battle/SpatialArenaOverlays';
import { BottomSheet } from './ui/BottomSheet';
import { SmartTooltip } from './ui/SmartTooltip';
import { FOCUS_ZONE_TOKENS } from '../utils/wcagDesignTokens';
import {
  resolveScaffoldingVisibility,
} from '../utils/clozeDeductionEngine';
import {
  normalizeConceptId,
  type ConceptLanguage,
  type ConceptSource,
  type FsrsMemoryStore,
} from '../utils/fsrsMemoryHub';
import type {
  CollocationChain,
  MorphemeCard,
  MorphemeRecipe,
} from '../data/morphemeForgeData';
import type { RadicalRecipe } from '../data/radicalFusionData';
import {
  dealMorphemeHand,
  evaluateCollocationStep,
  evaluateMorphemeCraft,
} from '../utils/morphemeForgeEngine';
import {
  createDeconstructionTarget,
  dealRadicalHand,
  evaluateRadicalDeconstruction,
  evaluateRadicalFusion,
  type RadicalDeconstructionTarget,
} from '../utils/radicalFusionEngine';
import {
  chargeInkOnAccurateTurn,
  consumeInkBottle,
  createInitialInkBottleState,
  refundInkBottle,
  type InkBottleState,
} from '../utils/celestialBrushEngine';
import type { ToneBladeCompletePayload } from './ToneBladeModal';
import type { CelestialBrushCompletePayload } from './CelestialBrushModal';

const LazyToneBladeModal = lazy(() =>
  import('./ToneBladeModal').then((m) => ({ default: m.ToneBladeModal }))
);
const LazyCelestialBrushModal = lazy(() =>
  import('./CelestialBrushModal').then((m) => ({ default: m.CelestialBrushModal }))
);
import {
  CHALLENGE_TIERS,
  type ChallengeTierId,
} from '../utils/parallelElo';
import {
  calculateDailyDungeonScore,
  formatClearTimeMs,
} from '../utils/dailyDungeonClient';
import { CompanionSprite } from './CompanionSprite';
import {
  GachaCompanionSprite,
  GearPixelIcon,
  PixelImage,
} from './PixelSprites';
import {
  SyntaxWeaverMiniGame,
  type SyntaxWeaverResult,
} from './SyntaxWeaverMiniGame';
import { PostBattleReviewCard } from './PostBattleReviewCard';
import type { BattleMistakeRecord } from '../utils/postBattleCoach';
import {
  buildLocalMistakeExplanation,
  type ExplainTargetLanguage,
  type MistakeExplainInput,
  type MistakeExplainResult,
} from '../utils/mistakeExplainerFallback';
import type { SpeechLocale } from '../types/languagePack';
import { speakWithBrowserTts } from '../utils/speechTts';
import { useVoiceRecognition } from '../hooks/useVoiceRecognition';
import { useBattleHotkeys } from '../hooks/useBattleHotkeys';
import { getBattleTransitionDelay } from '../utils/battleHotkeys';
import {
  getEffectiveVoiceVolume,
  subscribeAudioMixer,
} from '../utils/audioMixer';
import {
  GAMEPAD_FACE_BADGES,
  startGamepadPolling,
  type GamepadAction,
} from '../utils/gamepadController';
import { useOptionalInputModality } from '../context/SpatialNavProvider';
import {
  buildSentenceBuilderPrompt,
  evaluateSentenceBuilder,
} from '../utils/gamepadFallbacks';
import {
  buildSyntaxPuzzle,
  pickSyntaxSourceForEncounter,
  pickVoiceChantPhraseForEncounter,
  scoreSpokenPhrase,
  VOICE_CHANT_MULTIPLIERS,
  type SyntaxPuzzle,
  type VoiceScoreResult,
} from '../utils/voiceAndSyntax';
import { getEffectiveEquippedGear } from '../utils/guildVaultAndStories';
import type { CombatVfxAction } from '../utils/weaponVfxCatalog';
import { resolveBattleWeather } from '../utils/battleWeatherRenderer';
import { clampEvolutionStage } from '../utils/companionPixelRenderer';
import type {
  FloatingTextKind,
  FloatingTextStageEvent,
} from '../utils/floatingCombatText';
import type { CombatStageEvent, StageAction } from './BattlePixelStage';
import { useI18n } from '../contexts/I18nContext';
import { getQuestionDisplayHint } from '../utils/academicMode';

const BattlePixelStage = lazy(() => import('./BattlePixelStage'));

export interface BattleTurnRecord {
  challenge: Challenge;
  correct: boolean;
  actionType: 'normal_attack' | 'heavy_attack' | 'parry' | 'dodge';
  writingEval?: WritingEvalResult;
  writtenSentence?: string;
  responseMs?: number;
  usedHint?: boolean;
}

export interface BattleCompletionPayload {
  victory: boolean;
  encounter: EncounterNode;
  xpGained: number;
  goldGained: number;
  shardsGained: number;
  droppedItem: GearItem | null;
  purifiedWordIds: string[];
  turnResults: BattleTurnRecord[];
  clearTimeMs?: number;
  maxCombo?: number;
  dailyDungeonScore?: number;
  speakingDelta?: { correct: number; total: number };
  syntaxBreaksDelta?: number;
}

export interface BattleTelemetryDelta {
  speakingCorrect?: number;
  speakingTotal?: number;
  syntaxBreaks?: number;
}

interface BattleArenaProps {
  hero: HeroSaveState;
  encounter: EncounterNode;
  activeTowerAugments?: string[];
  bossRushContext?: {
    bossNumber: number;
    totalBosses: number;
    activeAugmentIds: BossRushAugmentId[];
  };
  labyrinthContext?: {
    floor: 1 | 2 | 3;
    nodeType: 'combat' | 'elite' | 'boss';
    modifiers: LabyrinthModifiers;
  };
  initialHeroHp?: number;
  droppedGem?: { labelVi: string } | null;
  summonTicketReward?: { count: number; reasonVi: string } | null;
  droppedDiary?: {
    diary: LoreDiaryEntry;
    unlockedSecretCutsceneId: CutsceneId | null;
  } | null;
  onComplete: (payload: BattleCompletionPayload) => void;
  onAdvanceTowerFloor?: (
    nextFloor: number,
    pickedAugmentId: string,
    carriedHp: number
  ) => void;
  onAdvanceBossRush?: (
    pickedAugmentId: BossRushAugmentId,
    carriedHp: number,
    turnsUsed: number
  ) => void;
  onFinishBossRush?: (
    victory: boolean,
    bossesCleared: number,
    turnsUsed: number
  ) => void;
  onFinishLabyrinthBattle?: (result: {
    victory: boolean;
    remainingHp: number;
    reviveUsed: boolean;
  }) => void;
  onEquipItemImmediately: (item: GearItem) => void;
  onSaveWordToLexicon?: (entry: {
    word: string;
    phonetic: string;
    meaningVi: string;
    exampleEn: string;
    chapterId: EncounterNode['chapterId'];
    monsterSourceVi: string;
  }) => void;
  onSpendGold?: (amount: number) => void;
  onConsumeHintScroll?: () => void;
  onPurifyCursedWord?: (cursedWordId: string) => void;
  onAddCursedWords?: (mistakes: BattleMistakeRecord[]) => number;
  onUpdateBattleTelemetry?: (delta: BattleTelemetryDelta) => void;
  onRetreat: () => void;
  onReplay: () => void;
  fastBattleMode?: boolean;
  showHotkeyHints?: boolean;
  onToggleFastBattleMode?: () => void;
  isGamepadConnected?: boolean;
  clarityBuffActive?: boolean;
  activeChallengeTier?: ChallengeTierId;
  cursedMemoryWords?: string[];
  affixOverrides?: AffixOverrideStore;
  fsrsStore?: FsrsMemoryStore;
  onRecordLanguageWeaponReview?: (payload: {
    word: string;
    meaningVi: string;
    meaningEn?: string;
    exampleEn?: string;
    phonetic?: string;
    language: ConceptLanguage;
    source: ConceptSource;
    isCorrect: boolean;
    usedHint?: boolean;
    responseMs?: number;
  }) => void;
}

interface FloatingBanner {
  id: number;
  side: 'hero' | 'enemy';
  text: string;
  tone: 'crit' | 'hit' | 'heal' | 'damage' | 'parry' | 'dodge';
}

type CombatPhase =
  | 'PLAYER_SELECT'
  | 'PLAYER_CHALLENGE'
  | 'ENEMY_DEFENSE'
  | 'SPEAKING_ULTIMATE'
  | 'VOICE_CHANT'
  | 'SYNTAX_WEAVER'
  | 'LANGUAGE_WEAPON'
  | 'TURN_FEEDBACK';

type ChallengeInputMode = 'standard' | 'scramble' | 'dictation';

const clientTtsCache = new Map<string, string>();

export const BattleArena: React.FC<BattleArenaProps> = ({
  hero,
  encounter,
  activeTowerAugments = [],
  bossRushContext,
  labyrinthContext,
  initialHeroHp,
  droppedGem = null,
  summonTicketReward = null,
  droppedDiary = null,
  onComplete,
  onAdvanceTowerFloor,
  onAdvanceBossRush,
  onFinishBossRush,
  onFinishLabyrinthBattle,
  onEquipItemImmediately,
  onSaveWordToLexicon,
  onSpendGold,
  onConsumeHintScroll,
  onPurifyCursedWord,
  onAddCursedWords,
  onUpdateBattleTelemetry,
  onRetreat,
  onReplay,
  fastBattleMode,
  showHotkeyHints,
  onToggleFastBattleMode,
  isGamepadConnected: isGamepadConnectedProp = false,
  clarityBuffActive = false,
  activeChallengeTier = 'standard',
  cursedMemoryWords,
  affixOverrides,
  fsrsStore,
  onRecordLanguageWeaponReview,
}) => {
  const { lang, t } = useI18n();
  const inputCtx = useOptionalInputModality();
  const activeStudyMode =
    hero.studyMode ?? (lang === 'en' ? 'academic_en' : 'bilingual_vi');
  const isFastBattle = fastBattleMode ?? Boolean(hero.fastBattleMode);
  const hotkeyHintsEnabled = showHotkeyHints ?? (hero.showHotkeyHints ?? true);
  const hapticsEnabled = hero.hapticsEnabled ?? true;
  const delayMs = (baseMs: number) =>
    getBattleTransitionDelay(baseMs, isFastBattle);

  const renderHotkeyBadge = (
    label: string,
    toneClass = 'bg-[#121624] border-slate-500/80 text-slate-200'
  ) =>
    hotkeyHintsEnabled ? (
      <kbd
        aria-hidden="true"
        className={`hidden md:inline-flex items-center justify-center px-1.5 py-0.5 text-[10px] font-mono-num font-bold leading-none border shrink-0 ${toneClass}`}
      >
        [{label}]
      </kbd>
    ) : null;

  const [gamepadConnectedLocal, setGamepadConnectedLocal] = useState(
    isGamepadConnectedProp
  );
  const gamepadConnected = isGamepadConnectedProp || gamepadConnectedLocal || Boolean(inputCtx?.isGamepadConnected);
  const [sentenceBuilderMode, setSentenceBuilderMode] = useState<boolean>(
    () => inputCtx?.modality === 'gamepad'
  );
  const [builderChoices, setBuilderChoices] = useState<number[]>([]);

  useEffect(() => {
    if (inputCtx?.modality === 'gamepad') {
      setSentenceBuilderMode(true);
    }
  }, [inputCtx?.modality]);

  const mapBadgeGlyph = (label: string): string => {
    if (!inputCtx || inputCtx.modality !== 'gamepad') return label;
    switch (label) {
      case 'A':
        return inputCtx.getGlyph('OPT_1');
      case 'B':
        return inputCtx.getGlyph('OPT_2');
      case 'X':
        return inputCtx.getGlyph('OPT_3');
      case 'Y':
        return inputCtx.getGlyph('OPT_4');
      case 'LB':
        return inputCtx.getGlyph('TAB_PREV');
      case 'RB':
        return inputCtx.getGlyph('TAB_NEXT');
      default:
        return label;
    }
  };

  const renderGamepadBadge = (
    label: string,
    toneClass = 'bg-emerald-950/85 border-emerald-400/80 text-emerald-200'
  ) =>
    gamepadConnected ? (
      <span
        aria-hidden="true"
        data-testid={`gamepad-badge-${label}`}
        className={`inline-flex items-center justify-center px-1.5 py-0.5 text-[10px] font-mono-num font-bold leading-none border shrink-0 ${toneClass}`}
      >
        [{mapBadgeGlyph(label)}]
      </span>
    ) : null;
  const isTower = encounter.id.startsWith('tower_floor_');
  const isBossRush = Boolean(bossRushContext);
  const isLabyrinth = Boolean(labyrinthContext);
  const labMods = labyrinthContext?.modifiers ?? null;
  const isDailyDungeon = encounter.id.startsWith('daily_dungeon_');
  const languagePackMeta = encounter.languagePackMeta;
  const isLanguagePackBattle = Boolean(languagePackMeta);
  const battleSpeechLocale: SpeechLocale =
    languagePackMeta?.speechLocale ?? 'en-US';
  const battleTargetLanguage: ExplainTargetLanguage =
    languagePackMeta?.targetLang === 'ja'
      ? 'ja'
      : languagePackMeta?.targetLang === 'zh'
        ? 'zh'
        : 'en';
  const cjkFontStyle: React.CSSProperties | undefined = isLanguagePackBattle
    ? {
        fontFamily:
          "'Noto Sans JP', 'Hiragino Sans', 'Yu Gothic', 'Meiryo', 'Noto Sans SC', 'PingFang SC', 'Microsoft YaHei', system-ui, sans-serif",
      }
    : undefined;
  const dailyAlreadyRewarded =
    isDailyDungeon &&
    Boolean(
      encounter.dailyRunDate &&
        hero.dailyDungeonState?.lastRewardedDate === encounter.dailyRunDate
    );
  const towerAugIds = isTower ? activeTowerAugments : [];
  const bossRushAugIds = bossRushContext?.activeAugmentIds ?? [];
  const bossRushEffects = useMemo(
    () => aggregateBossRushAugments(bossRushAugIds),
    [bossRushAugIds]
  );
  const ownedBossRushAugments = useMemo(
    () =>
      bossRushAugIds
        .map((id) => BOSS_RUSH_AUGMENTS.find((a) => a.id === id))
        .filter((a): a is BossRushAugmentDefinition => Boolean(a)),
    [bossRushAugIds]
  );
  const bossRushDamageMult = 1 - bossRushEffects.damageReductionPercent;
  const incomingDamageMult = Math.max(
    0.25,
    bossRushDamageMult * (1 - (labMods?.damageReductionPercent ?? 0))
  );

  const stats = useMemo(
    () => computeHeroStats(hero, towerAugIds),
    [hero, towerAugIds]
  );
  const heroClassSpec = useMemo(
    () => getHeroClassSpec(hero.heroClass),
    [hero.heroClass]
  );
  const heroAura = useMemo(() => resolveHeroAura(hero), [hero]);
  const setBonusSummary = useMemo(
    () => computeActiveSetBonuses(hero),
    [hero]
  );
  const enemyWeakness = useMemo(
    () => getEnemyWeakness(encounter),
    [encounter]
  );
  const effectiveMaxHp = Math.max(
    1,
    Math.round(stats.maxHp * (1 + setBonusSummary.totals.hpPercent)) +
      (labMods?.maxHpBonus ?? 0)
  );
  const effectiveAtk = Math.max(
    1,
    Math.round(
      stats.atk *
        Math.max(
          0.5,
          1 + setBonusSummary.totals.atkPercent + (labMods?.atkPercent ?? 0)
        )
    )
  );
  const voiceChantBaseCooldown = getVoiceChantCooldown(heroClassSpec.id, 2);
  const tacticalParryDodgeBonusSec =
    heroClassSpec.passives.extraParryDodgeSec +
    setBonusSummary.totals.extraParryDodgeSec;
  const companionPerks = useMemo(
    () => getEquippedCompanionPerks(hero),
    [hero]
  );
  const activeGachaCompanion = companionPerks.companion;
  const gachaCompanionLevel = activeGachaCompanion
    ? Math.max(1, getCompanionLevel(hero, activeGachaCompanion.id))
    : 0;
  const companionUltimate = useMemo(
    () =>
      activeGachaCompanion
        ? getCompanionUltimateConfig(activeGachaCompanion.id, gachaCompanionLevel)
        : null,
    [activeGachaCompanion, gachaCompanionLevel]
  );
  const [companionRage, setCompanionRage] = useState(() =>
    companionUltimate && labMods?.companionRageStart
      ? Math.min(companionUltimate.rageCost, labMods.companionRageStart)
      : 0
  );
  const labReviveConsumedRef = useRef(false);
  const [labReviveConsumed, setLabReviveConsumed] = useState(false);
  const [companionGoldBonusPct, setCompanionGoldBonusPct] = useState(0);
  const [enemyStunnedByCompanion, setEnemyStunnedByCompanion] = useState(false);
  const companionPurifiedIdsRef = useRef<string[]>([]);

  const addCompanionRage = (action: CompanionRageAction) => {
    if (!companionUltimate) return;
    setCompanionRage((prev) =>
      gainCompanionRage(prev, companionUltimate.rageCost, action)
    );
  };
  const effectiveMistakeShield = Math.max(
    -0.25,
    Math.min(0.85, stats.perks.mistakeShieldPercent + companionPerks.mistakeShieldPercent)
  );
  const towerAug = useMemo(
    () => getTowerAugmentEffects(towerAugIds),
    [towerAugIds]
  );
  const ownedAugments = useMemo(
    () =>
      towerAugIds
        .map((id) => TOWER_AUGMENTS.find((a) => a.id === id))
        .filter((a): a is TowerAugmentDefinition => Boolean(a)),
    [towerAugIds]
  );

  const chapter = useMemo(
    () => CHAPTERS.find((c) => c.id === encounter.chapterId) ?? CHAPTERS[0],
    [encounter.chapterId]
  );

  const isTutorial = encounter.kind === 'tutorial';
  const isBoss = encounter.kind === 'boss';
  const isSlimeBoss = encounter.sprite === 'slime_king';
  const isChronosBoss = encounter.sprite === 'chronos';
  const isDragonBoss = encounter.sprite === 'obsidian_dragon';

  // Boss Intro Dialogue & Phase 2 Enrage (<50% HP)
  const bossIntro = useMemo(() => getBossIntroDialogue(encounter), [encounter]);
  const [bossIntroDone, setBossIntroDone] = useState<boolean>(() => !bossIntro);
  const [bossEnraged, setBossEnraged] = useState(false);
  const [showBossEnrageBanner, setShowBossEnrageBanner] = useState(false);
  const bossPhase2AudioTriggeredRef = useRef(false);
  const bossEnrageBannerTimerRef = useRef<number | null>(null);

  // Wave 35: Tactical Combat Engine (Focus Overdrive, Skill Locks & Live Mana, 3 Stances, Boss Phase 2)
  const [noMicMode, setNoMicMode] = useState(false);
  const encounterSkillPool = useMemo<TacticalSkill[]>(() => {
    const present = new Set<TacticalSkill>();
    for (const c of [...encounter.normalPool, ...encounter.heavyPool]) {
      present.add(c.skill);
    }
    if (!isTutorial && !noMicMode && !isLanguagePackBattle) {
      present.add('speaking');
    }
    const list = Array.from(present);
    return list.length > 0 ? list : ['reading', 'listening'];
  }, [encounter.normalPool, encounter.heavyPool, isTutorial, noMicMode, isLanguagePackBattle]);

  const [focusGauge, setFocusGauge] = useState<FocusGaugeState>(() =>
    createInitialFocusGauge({
      noMicMode: false,
      skillPool: encounterSkillPool,
    })
  );
  const [combatStance, setCombatStance] = useState<CombatStance>('guard');
  const [stanceSwitchedThisTurn, setStanceSwitchedThisTurn] = useState(false);
  const [flowStanceUnlocked, setFlowStanceUnlocked] = useState(false);
  const [liveMana, setLiveMana] = useState<number>(() =>
    isTutorial ? 0 : gainLiveMana(1, clarityBuffActive ? 1 : 0)
  );
  const [liveManaArmed, setLiveManaArmed] = useState(false);
  const [affixLogs, setAffixLogs] = useState<string[]>(() =>
    !isTutorial && clarityBuffActive
      ? ['✨ Bùa Khai Thông: +1 Live Mana đầu trận!']
      : []
  );
  const [enemyBurnTurns, setEnemyBurnTurns] = useState(0);
  const [enemyBlindTurns, setEnemyBlindTurns] = useState(0);
  const [telegraphRevealedTurns, setTelegraphRevealedTurns] = useState(0);
  const [inkBottles, setInkBottles] = useState<InkBottleState>(() =>
    createInitialInkBottleState()
  );
  const [toneBladeOpen, setToneBladeOpen] = useState(false);
  const [celestialBrushOpen, setCelestialBrushOpen] = useState(false);
  const [weaponCooldown, setWeaponCooldown] = useState(0);
  const [weaponLoading, setWeaponLoading] = useState(false);
  const [weaponModeTab, setWeaponModeTab] = useState<
    'morpheme' | 'collocation' | 'fusion' | 'deconstruct'
  >(() => (battleTargetLanguage === 'en' ? 'morpheme' : 'fusion'));
  const [morphemeData, setMorphemeData] = useState<{
    recipes: readonly MorphemeRecipe[];
    chains: readonly CollocationChain[];
    glossMap: Record<string, { vi: string; en: string }>;
  } | null>(null);
  const [radicalData, setRadicalData] = useState<{
    recipes: readonly RadicalRecipe[];
    meta: Record<string, { nameVi: string; nameEn: string }>;
  } | null>(null);
  const [weaponMorphHand, setWeaponMorphHand] = useState<MorphemeCard[]>([]);
  const [weaponMorphSelected, setWeaponMorphSelected] = useState<string[]>([]);
  const [weaponChainIdx, setWeaponChainIdx] = useState(0);
  const [weaponChainStep, setWeaponChainStep] = useState(0);
  const [weaponChainCombo, setWeaponChainCombo] = useState(0);
  const [weaponRadHand, setWeaponRadHand] = useState<string[]>([]);
  const [weaponRadSelected, setWeaponRadSelected] = useState<number[]>([]);
  const [weaponDeconTarget, setWeaponDeconTarget] =
    useState<RadicalDeconstructionTarget | null>(null);
  const [weaponDeconSelected, setWeaponDeconSelected] = useState<number[]>([]);
  const [weaponFocusIdx, setWeaponFocusIdx] = useState(0);
  const [isScaffoldingPeeking, setIsScaffoldingPeeking] = useState(false);
  const challengeStartMsRef = useRef<number>(Date.now());
  const equippedGearList = useMemo(
    () => Object.values(stats.equippedItems),
    [stats.equippedItems]
  );
  const pushAffixLogs = (logs: string[]) => {
    if (!logs.length) return;
    setAffixLogs((prev) => [...logs, ...prev].slice(0, 3));
  };
  const applyFocusAdvanceWithAffix = (
    usedSkill: TacticalSkill,
    isCorrect: boolean,
    tookDamage: boolean
  ) => {
    const nextFg = advanceFocusGauge(focusGauge, {
      usedSkill,
      isCorrect,
      tookDamage,
      noMicMode,
      skillPool: encounterSkillPool,
    });
    setFocusGauge(nextFg);
    if (isCorrect) {
      setInkBottles((prev) =>
        chargeInkOnAccurateTurn(prev, { inSweetSpot: nextFg.zone === 'sweet' }).nextState
      );
    }
    if (focusGauge.zone !== 'sweet' && nextFg.zone === 'sweet') {
      const affixRes = computeActiveAffixBonuses(
        equippedGearList,
        { type: 'focus_entered_sweet', heroMaxHp: effectiveMaxHp },
        affixOverrides
      );
      if (affixRes.shieldHp > 0) {
        setHeroShield((prev) => prev + affixRes.shieldHp);
        emitFloatingText('hero', `+${affixRes.shieldHp} SHIELD`, 'shield');
        pushAffixLogs(affixRes.triggeredLogs);
      }
    }
  };
  const hasSkillLocks =
    !isTutorial &&
    (isBoss || encounter.kind === 'elite' || isBossRush || isLanguagePackBattle);
  const skillLockCycleRef = useRef(0);
  const [skillLocks, setSkillLocks] = useState<SkillLockState | null>(() =>
    hasSkillLocks
      ? createBossSkillLocks(
          encounter.recommendedLevel || encounter.stageNumber || 1,
          1,
          encounterSkillPool,
          0
        )
      : null
  );
  const [bossPhase2Rule, setBossPhase2Rule] = useState<BossPhase2Rule | null>(null);

  const timeEaterAtkMult =
    bossPhase2Rule?.active && bossPhase2Rule.archetype === 'time_eater'
      ? Number((1 + bossPhase2Rule.atkBuffStacks * 0.1).toFixed(2))
      : 1.0;
  const effectiveEnemyAtk = Math.round(
    (bossEnraged ? encounter.atk * 1.2 : encounter.atk) * timeEaterAtkMult
  );
  const currentStanceMods = useMemo(
    () => getStanceModifiers(combatStance),
    [combatStance]
  );
  const isInkCorruptorActive = Boolean(
    bossPhase2Rule?.active &&
      bossPhase2Rule.archetype === 'ink_corruptor' &&
      bossPhase2Rule.inkBlurTurns > 0
  );
  const isInkReadingHidden = Boolean(
    bossPhase2Rule?.active &&
      bossPhase2Rule.archetype === 'ink_corruptor' &&
      bossPhase2Rule.hideReadingHintTurns > 0
  );

  const parryLimit = Math.max(
    6,
    Number(
      (
        (encounter.parryTimeSec ?? 15) +
        stats.perks.parryTimeBonusSec +
        tacticalParryDodgeBonusSec +
        companionPerks.extraParryDodgeSec +
        bossRushEffects.extraParryDodgeSec +
        (labMods?.extraParryDodgeSec ?? 0) -
        (isChronosBoss ? 2 : 0) -
        (bossEnraged ? 1 : 0)
      ).toFixed(1)
    )
  );
  const dodgeLimit = Math.max(
    5,
    Number(
      (
        (encounter.dodgeTimeSec ?? 10) +
        stats.perks.dodgeTimeBonusSec +
        tacticalParryDodgeBonusSec +
        companionPerks.extraParryDodgeSec +
        bossRushEffects.extraParryDodgeSec +
        (labMods?.extraParryDodgeSec ?? 0) -
        (isChronosBoss ? 2 : 0) -
        (bossEnraged ? 1 : 0)
      ).toFixed(1)
    )
  );

  // Boss mechanics & Tactical Build state (Shield, Mistake Immunity, Skill Break)
  const [slimeMudTaps, setSlimeMudTaps] = useState(isSlimeBoss ? 2 : 0);
  const [dragonShield, setDragonShield] = useState(isDragonBoss ? 2 : 0);
  const [heroShield, setHeroShield] = useState(() =>
    labMods && labMods.startShieldPercent > 0
      ? Math.max(1, Math.round(effectiveMaxHp * labMods.startShieldPercent))
      : 0
  );
  const [freeMistakeShieldsLeft, setFreeMistakeShieldsLeft] = useState<number>(
    () => setBonusSummary.totals.freeMistakeShieldPerBattle
  );
  const [enemyBreakShield, setEnemyBreakShield] = useState<number>(
    () => enemyWeakness.maxShield
  );
  const [isEnemyBroken, setIsEnemyBroken] = useState<boolean>(false);

  // Companion & Title state
  const goldWordCount = useMemo(() => countGoldMasteryWords(hero), [hero]);
  const companionStage = getCompanionStage(goldWordCount);
  const activeCompanion = hero.companionId ? COMPANIONS[hero.companionId] : null;
  const equippedTitle = useMemo(() => getEquippedTitle(hero), [hero]);
  const [petSkillUsed, setPetSkillUsed] = useState(false);
  const [freeCompanionHintUsed, setFreeCompanionHintUsed] = useState(false);
  const [turnHintUsed, setTurnHintUsed] = useState(false);
  const [eliminatedOptions, setEliminatedOptions] = useState<number[]>([]);
  const [dragonBuffActive, setDragonBuffActive] = useState(false);

  // Click-to-Translate In-Battle Dictionary state
  const [freeLookupsLeft, setFreeLookupsLeft] = useState(2);
  const [lookupLoading, setLookupLoading] = useState(false);
  const [lookupResult, setLookupResult] = useState<WordLookupResult | null>(null);
  const [lookupError, setLookupError] = useState<string | null>(null);
  const [savedLookupWords, setSavedLookupWords] = useState<string[]>([]);

  // Speaking Ultimate (Web Speech API + Word-by-word pronunciation breakdown)
  const [ultimateCharge, setUltimateCharge] = useState(0);
  const [ultimateSentence, setUltimateSentence] = useState('');
  const [isListeningMic, setIsListeningMic] = useState(false);
  const [spokenTranscript, setSpokenTranscript] = useState('');
  const [pronunciationEval, setPronunciationEval] =
    useState<PronunciationEval | null>(null);
  const [micError, setMicError] = useState<string | null>(null);
  const recognitionRef = useRef<any>(null);

  // Voice Chant (Hô Chú Ngữ - hồi chiêu 2 lượt)
  const voiceRec = useVoiceRecognition(battleSpeechLocale);
  const [showReadingHint, setShowReadingHint] = useState<boolean>(
    () => languagePackMeta?.showReadingHintDefault ?? true
  );
  const [voiceChantCooldown, setVoiceChantCooldown] = useState(0);
  const [voiceChantCursor, setVoiceChantCursor] = useState(0);
  const [voiceChantTarget, setVoiceChantTarget] = useState<{
    sentence: string;
    hintVi: string;
    focusWord: string;
  } | null>(null);
  const [voiceChantMode, setVoiceChantMode] = useState<'mic' | 'type'>('mic');
  const [voiceChantTyped, setVoiceChantTyped] = useState('');
  const [voiceChantTtsLoading, setVoiceChantTtsLoading] = useState(false);
  const [voiceChantTtsPlaying, setVoiceChantTtsPlaying] = useState(false);
  const prevVoiceListeningRef = useRef(false);
  const voiceChantResolvedRef = useRef(false);

  // Syntax Weaver (Ghép Cổ Ngữ - 1 lần/trận cho Elite/Boss khi HP <= 50%)
  const isSyntaxArmorEligible =
    encounter.kind === 'elite' || encounter.kind === 'boss';
  const syntaxWeaverTriggeredRef = useRef(false);
  const [activeSyntaxPuzzle, setActiveSyntaxPuzzle] =
    useState<SyntaxPuzzle | null>(null);
  const syntaxReturnPhaseRef = useRef<'ENEMY' | 'PLAYER'>('ENEMY');

  // Fallback telemetry refs khi parent không truyền onUpdateBattleTelemetry
  const speakingDeltaRef = useRef({ correct: 0, total: 0 });
  const syntaxBreaksDeltaRef = useRef(0);

  const rawStartingHp =
    initialHeroHp !== undefined
      ? Math.max(1, Math.min(effectiveMaxHp, initialHeroHp))
      : effectiveMaxHp;
  const startingHp =
    labMods && labMods.startHpLoss > 0
      ? Math.max(1, rawStartingHp - labMods.startHpLoss)
      : rawStartingHp;

  const [heroHp, setHeroHp] = useState(startingHp);
  const [enemyHp, setEnemyHp] = useState(encounter.maxHp);
  const [comboStreak, setComboStreak] = useState(0);
  const maxComboRef = useRef(0);
  const battleStartMsRef = useRef<number>(Date.now());
  const [dodgeCritBuff, setDodgeCritBuff] = useState(false);

  // Screen shake & Juice
  const [screenShake, setScreenShake] = useState<'crit' | 'heavy' | null>(null);
  const [finalRemainingHp, setFinalRemainingHp] = useState(startingHp);

  // Tower Post-Victory Augment Picker
  const [augmentChoices, setAugmentChoices] = useState<TowerAugmentDefinition[]>([]);
  const [selectedAugmentId, setSelectedAugmentId] = useState<string | null>(null);

  // Boss Rush Post-Victory Augment Picker (sau Boss 1 & Boss 2)
  const [bossRushAugmentChoices, setBossRushAugmentChoices] = useState<
    BossRushAugmentDefinition[]
  >([]);
  const [selectedBossRushAugId, setSelectedBossRushAugId] =
    useState<BossRushAugmentId | null>(null);

  // Tutorial step index (0..3)
  const [tutorialStepIdx, setTutorialStepIdx] = useState(0);

  // Combat phase & pool cursors
  const [phase, setPhase] = useState<CombatPhase>('PLAYER_SELECT');
  const [activeStance, setActiveStance] = useState<AttackStance>('normal');
  const [nextEnemyIntent, setNextEnemyIntent] = useState<DefenseKind>('parry');
  const [activeDefense, setActiveDefense] = useState<DefenseKind>('parry');
  const [activeChallenge, setActiveChallenge] = useState<Challenge | null>(null);
  const [nextPhaseAfterFeedback, setNextPhaseAfterFeedback] = useState<
    'ENEMY' | 'PLAYER'
  >('ENEMY');

  // Challenge variant mode (Standard MC vs Scramble vs Dictation)
  const [challengeMode, setChallengeMode] =
    useState<ChallengeInputMode>('standard');
  const [scrambleData, setScrambleData] =
    useState<ScrambleChallengeData | null>(null);
  const [scrambleSelectedIds, setScrambleSelectedIds] = useState<string[]>([]);
  const [dictationData, setDictationData] =
    useState<DictationChallengeData | null>(null);
  const [dictationInput, setDictationInput] = useState('');

  const [poolCursor, setPoolCursor] = useState({
    normal: 0,
    heavy: 0,
    parry: 0,
    dodge: 0,
  });
  const [roundNumber, setRoundNumber] = useState(1);

  // Countdown timer state (for Parry & Dodge)
  const [timeLeftMs, setTimeLeftMs] = useState<number>(parryLimit * 1000);
  const [timerMaxMs, setTimerMaxMs] = useState<number>(parryLimit * 1000);
  const lastTickSecRef = useRef<number>(-1);

  // Animations & Floating Numbers
  const [, setHeroAnim] = useState<'idle' | 'lunge' | 'shake' | 'dodge'>(
    'idle'
  );
  const [enemyAnim, setEnemyAnim] = useState<'idle' | 'lunge' | 'shake'>('idle');
  const [banners, setBanners] = useState<FloatingBanner[]>([]);
  const floatingTextSeqRef = useRef(0);
  const [floatingTextEvents, setFloatingTextEvents] = useState<
    FloatingTextStageEvent[]
  >([]);
  const combatStageSeqRef = useRef(0);
  const [combatStageEvent, setCombatStageEvent] =
    useState<CombatStageEvent | null>(null);
  const effectiveGear = useMemo(() => getEffectiveEquippedGear(hero), [hero]);

  const battleWeatherMode = encounter.id.startsWith('world_boss_')
    ? 'world_boss'
    : encounter.id.startsWith('guild_raid_')
      ? 'guild_raid'
      : isBossRush
        ? 'boss_rush'
        : isLabyrinth
          ? labyrinthContext && labyrinthContext.floor >= 3
            ? 'labyrinth_deep'
            : 'labyrinth'
          : isTower
            ? 'tower'
            : 'story';

  const stageWeatherType = useMemo(
    () =>
      resolveBattleWeather({
        chapterId: encounter.chapterId,
        isBoss: encounter.kind === 'boss',
        mode: battleWeatherMode,
        floor: labyrinthContext?.floor,
      }),
    [encounter.chapterId, encounter.kind, battleWeatherMode, labyrinthContext?.floor]
  );

  const stageCompanionId =
    activeGachaCompanion?.id ?? hero.equippedCompanion ?? hero.companionId ?? null;
  const stageCompanionEvolution = activeGachaCompanion
    ? clampEvolutionStage(gachaCompanionLevel)
    : clampEvolutionStage(companionStage);

  const emitFloatingText = (
    target: 'hero' | 'enemy',
    text: string,
    kind: FloatingTextKind
  ) => {
    floatingTextSeqRef.current += 1;
    const seq = floatingTextSeqRef.current;
    setFloatingTextEvents((prev) => [
      ...prev.slice(-11),
      { seq, target, text, kind },
    ]);
  };

  const emitStageVfx = (
    action: StageAction,
    companionOverride?: string | null
  ) => {
    combatStageSeqRef.current += 1;
    setCombatStageEvent({
      seq: combatStageSeqRef.current,
      action,
      weapon: effectiveGear.weapon,
      helm: effectiveGear.helm,
      heroClass: hero.heroClass,
      companionId:
        companionOverride !== undefined
          ? companionOverride
          : activeGachaCompanion?.id ?? hero.companionId ?? null,
    });
  };

  // Active challenge input states
  const [selectedOption, setSelectedOption] = useState<number | null>(null);
  const [clueRevealed, setClueRevealed] = useState(false);
  const [writtenText, setWrittenText] = useState('');
  const [evaluatingWriting, setEvaluatingWriting] = useState(false);
  const [writingError, setWritingError] = useState<string | null>(null);

  // Listening TTS state
  const [audioLoading, setAudioLoading] = useState(false);
  const [audioError, setAudioError] = useState<string | null>(null);
  const [isPlayingAudio, setIsPlayingAudio] = useState(false);
  const [slowMode, setSlowMode] = useState(false);
  const [audioPlayedOnce, setAudioPlayedOnce] = useState(false);
  const [audioPlayCount, setAudioPlayCount] = useState(0);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  // Turn resolution feedback
  const [turnFeedback, setTurnFeedback] = useState<{
    correct: boolean;
    headline: string;
    detailVi: string;
    correctedSentence?: string;
    bonusNote?: string;
    transcript?: string;
    pronunciation?: PronunciationEval;
    voiceScore?: VoiceScoreResult;
  } | null>(null);

  const [turnResults, setTurnResults] = useState<BattleTurnRecord[]>([]);
  const [battleMistakes, setBattleMistakes] = useState<BattleMistakeRecord[]>([]);
  const [lastWrongExplainInput, setLastWrongExplainInput] =
    useState<MistakeExplainInput | null>(null);
  const [mistakeExplainLoading, setMistakeExplainLoading] = useState(false);
  const [mistakeExplainResult, setMistakeExplainResult] =
    useState<MistakeExplainResult | null>(null);
  const [mistakeExplainOpen, setMistakeExplainOpen] = useState(false);
  const [outcome, setOutcome] = useState<BattleCompletionPayload | null>(null);
  const [equippedDropped, setEquippedDropped] = useState(false);

  useEffect(() => {
    setBattleMistakes([]);
  }, [encounter.id]);

  const activeTutorialGuide =
    isTutorial && encounter.tutorialSteps
      ? encounter.tutorialSteps[
          Math.min(tutorialStepIdx, encounter.tutorialSteps.length - 1)
        ]
      : null;

  useEffect(() => {
    return () => {
      bgm.duck(false);
      bgm8bit.setUrgentMode(false);
      bgm8bit.setBgmIntensity('normal');
      if (bossEnrageBannerTimerRef.current !== null) {
        window.clearTimeout(bossEnrageBannerTimerRef.current);
        bossEnrageBannerTimerRef.current = null;
      }
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current = null;
      }
      if (recognitionRef.current) {
        try {
          recognitionRef.current.stop();
        } catch {
          // ignore
        }
      }
    };
  }, []);

  const bossEnrageState = useMemo(
    () =>
      resolveBossEnrageState({
        isBoss,
        currentHp: enemyHp,
        maxHp: encounter.maxHp,
      }),
    [isBoss, enemyHp, encounter.maxHp]
  );

  // Nhạc nền 8-bit chế độ căng thẳng & Boss Phase 2 Enrage (<= 30% HP -> 1.25x tempo + lớp bass/nhịp dồn)
  useEffect(() => {
    if (outcome) {
      bgm8bit.setUrgentMode(false);
      bgm8bit.setBgmIntensity('normal');
      setShowBossEnrageBanner(false);
      return;
    }
    const heroLow = heroHp > 0 && heroHp / Math.max(1, effectiveMaxHp) < 0.3;
    bgm8bit.setUrgentMode(heroLow || bossEnrageState.isEnraged);
    bgm8bit.setBgmIntensity(bossEnrageState.isEnraged ? 'enrage' : 'normal');

    if (bossEnrageState.isEnraged && !bossPhase2AudioTriggeredRef.current) {
      bossPhase2AudioTriggeredRef.current = true;
      setShowBossEnrageBanner(true);
      triggerHaptic('boss_enrage', hapticsEnabled);
      triggerScreenShake('heavy');
      pushBanner('enemy', '🔥 BOSS CUỒNG NỘ — PHASE 2!', 'crit');
      if (bossEnrageBannerTimerRef.current !== null) {
        window.clearTimeout(bossEnrageBannerTimerRef.current);
      }
      bossEnrageBannerTimerRef.current = window.setTimeout(() => {
        setShowBossEnrageBanner(false);
        bossEnrageBannerTimerRef.current = null;
      }, 3400);
    }
  }, [
    outcome,
    heroHp,
    effectiveMaxHp,
    bossEnrageState.isEnraged,
    hapticsEnabled,
  ]);

  const triggerScreenShake = (kind: 'crit' | 'heavy') => {
    setScreenShake(kind);
    window.setTimeout(() => setScreenShake(null), delayMs(420));
  };

  const pushBanner = (
    side: 'hero' | 'enemy',
    text: string,
    tone: FloatingBanner['tone']
  ) => {
    const id = Date.now() + Math.random();
    setBanners((prev) => [...prev.slice(-3), { id, side, text, tone }]);
    setTimeout(() => {
      setBanners((prev) => prev.filter((b) => b.id !== id));
    }, delayMs(1050));

    // Đồng bộ trực tiếp sang chữ nổi pixel trên Canvas của BattlePixelStage
    const upper = text.toUpperCase();
    const negMatch = text.match(/-(\d+)/);
    const posMatch = text.match(/\+(\d+)/);

    if (
      upper.includes('BREAK') ||
      upper.includes('PHÁ VỠ') ||
      upper.includes('VỠ GIÁP')
    ) {
      emitFloatingText('enemy', 'BREAK!', 'break');
      if (negMatch) {
        emitFloatingText('enemy', `-${negMatch[1]}`, 'crit');
      }
      return;
    }

    if (upper.includes('PARRY') || upper.includes('MIỄN NHIỄM SAI')) {
      emitFloatingText('hero', 'PARRY!', 'parry');
      if (side === 'enemy' && negMatch) {
        emitFloatingText(
          'enemy',
          tone === 'crit' ? `CRIT! -${negMatch[1]}` : `-${negMatch[1]}`,
          tone === 'crit' ? 'crit' : 'damage'
        );
      }
      return;
    }

    if (upper.includes('NÉ ĐÒN') || upper.includes('DODGE')) {
      emitFloatingText('hero', 'DODGE!', 'dodge');
      return;
    }

    if (upper.includes('KHIÊN') || upper.includes('LÁ CHẮN')) {
      if (upper.includes('CHẶN')) {
        if (negMatch && Number(negMatch[1]) > 0) {
          emitFloatingText('hero', `-${negMatch[1]}`, 'hero_damage');
        }
        emitFloatingText('hero', '+SHIELD', 'shield');
      } else {
        emitFloatingText(
          side,
          posMatch ? `+${posMatch[1]} SHIELD` : '+SHIELD',
          'shield'
        );
      }
      return;
    }

    if (tone === 'heal') {
      emitFloatingText(side, posMatch ? `+${posMatch[1]} HP` : '+HP', 'heal');
      return;
    }

    if (side === 'enemy' && negMatch) {
      if (tone === 'crit') {
        emitFloatingText('enemy', `CRIT! -${negMatch[1]}`, 'crit');
      } else {
        emitFloatingText('enemy', `-${negMatch[1]}`, 'damage');
      }
      return;
    }

    if (side === 'hero' && negMatch) {
      emitFloatingText('hero', `-${negMatch[1]}`, 'hero_damage');
    }
  };

  const triggerAnim = (who: 'hero' | 'enemy', kind: 'lunge' | 'shake' | 'dodge') => {
    if (who === 'hero') {
      setHeroAnim(kind);
      setTimeout(() => setHeroAnim('idle'), delayMs(380));
    } else if (kind !== 'dodge') {
      setEnemyAnim(kind);
      setTimeout(() => setEnemyAnim('idle'), delayMs(380));
    }
  };

  // Xử lý sát thương nhận vào: ưu tiên Miễn nhiễm 1 lần sai (Bộ Đồng Hồ 4/4) -> Lá chắn Học Giả -> HP
  const applyHeroIncomingDamage = (
    rawDmg: number,
    minHpFloor: number,
    currentHp: number
  ): {
    nextHeroHp: number;
    hpLost: number;
    negatedBySet: boolean;
    absorbedByShield: number;
    noteVi: string;
  } => {
    if (freeMistakeShieldsLeft > 0) {
      setFreeMistakeShieldsLeft((n) => Math.max(0, n - 1));
      playParry();
      triggerHaptic('parry', hapticsEnabled);
      pushBanner('hero', '⏳ BỘ ĐỒNG HỒ: MIỄN NHIỄM SAI! (0 DMG)', 'parry');
      return {
        nextHeroHp: currentHp,
        hpLost: 0,
        negatedBySet: true,
        absorbedByShield: 0,
        noteVi:
          '⏳ Kích hoạt Bộ Đồng Hồ (4/4): Miễn nhiễm 1 lần trả lời sai mỗi trận — không mất HP và giữ nguyên chuỗi!',
      };
    }

    if (heroShield > 0) {
      const absorbed = Math.min(heroShield, rawDmg);
      const remaining = Math.max(0, rawDmg - absorbed);
      setHeroShield((s) => Math.max(0, s - absorbed));
      let nextHeroHp = Math.max(minHpFloor, currentHp - remaining);
      let reviveNote = '';
      if (
        nextHeroHp <= 0 &&
        labMods &&
        labMods.reviveOncePercent > 0 &&
        !labReviveConsumedRef.current
      ) {
        labReviveConsumedRef.current = true;
        setLabReviveConsumed(true);
        nextHeroHp = Math.max(
          1,
          Math.round(effectiveMaxHp * labMods.reviveOncePercent)
        );
        playLevelUp();
        emitStageVfx('heal');
        pushBanner('hero', `🕊️ HỒI SINH CỔ NGỮ! (+${nextHeroHp} HP)`, 'heal');
        reviveNote = ` · 🕊️ Hồi Sinh Cổ Ngữ kích hoạt (+${nextHeroHp} HP)!`;
      }
      return {
        nextHeroHp,
        hpLost: remaining,
        negatedBySet: false,
        absorbedByShield: absorbed,
        noteVi: `🛡️ Lá chắn hấp thụ ${absorbed} sát thương!${reviveNote}`,
      };
    }

    let nextHeroHp = Math.max(minHpFloor, currentHp - rawDmg);
    let reviveNote = '';
    if (
      nextHeroHp <= 0 &&
      labMods &&
      labMods.reviveOncePercent > 0 &&
      !labReviveConsumedRef.current
    ) {
      labReviveConsumedRef.current = true;
      setLabReviveConsumed(true);
      nextHeroHp = Math.max(
        1,
        Math.round(effectiveMaxHp * labMods.reviveOncePercent)
      );
      playLevelUp();
      pushBanner('hero', `🕊️ HỒI SINH CỔ NGỮ! (+${nextHeroHp} HP)`, 'heal');
      reviveNote = `🕊️ Hồi Sinh Cổ Ngữ cứu mạng: hồi sinh với ${nextHeroHp} HP!`;
    }
    return {
      nextHeroHp,
      hpLost: rawDmg,
      negatedBySet: false,
      absorbedByShield: 0,
      noteVi: reviveNote,
    };
  };

  const maybeGrantScholarShield = (streakReached: number): string => {
    const shieldAmt = computeScholarStreakShield(
      heroClassSpec.id,
      streakReached,
      effectiveMaxHp
    );
    if (shieldAmt <= 0) return '';
    setHeroShield((prev) => prev + shieldAmt);
    pushBanner('hero', `🛡️ +${shieldAmt} LÁ CHẮN HỌC GIẢ!`, 'dodge');
    return ` · 🛡️ +${shieldAmt} Lá chắn Học Giả (Chuỗi 3)`;
  };

  const computeComboHealAmount = (): number => {
    const setHeal =
      setBonusSummary.totals.comboHealPercent > 0
        ? Math.max(1, Math.round(effectiveMaxHp * setBonusSummary.totals.comboHealPercent))
        : 0;
    return stats.perks.comboHeal + setHeal;
  };

  const evaluateSkillBreakHit = (
    usedSkill: BreakWeaknessSkill
  ): {
    breakDmgMult: number;
    triggeredBreakNow: boolean;
    consumedBreakTurn: boolean;
    note: string;
  } => {
    if (isEnemyBroken) {
      setIsEnemyBroken(false);
      setEnemyBreakShield(enemyWeakness.maxShield);
      return {
        breakDmgMult: 1.5,
        triggeredBreakNow: false,
        consumedBreakTurn: true,
        note: ' · ⚡ 1.5x PHÁ VỠ (BREAK!)',
      };
    }

    const progress = applySkillBreakProgress(
      enemyBreakShield,
      enemyWeakness.maxShield,
      usedSkill,
      enemyWeakness.skill,
      setBonusSummary.totals.bonusBreakPoints + (labMods?.bonusBreakPoints ?? 0)
    );
    setEnemyBreakShield(progress.nextShield);

    if (progress.triggeredBreak) {
      setIsEnemyBroken(true);
      playCrit();
      triggerHaptic('break', hapticsEnabled);
      emitStageVfx('skill_break');
      triggerScreenShake('crit');
      pushBanner('enemy', '⚡ PHÁ VỠ (BREAK!) · CHOÁNG 1 LƯỢT!', 'crit');
      return {
        breakDmgMult: 1.0,
        triggeredBreakNow: true,
        consumedBreakTurn: false,
        note: ' · ⚡ PHÁ VỠ (BREAK!) · CHOÁNG 1 LƯỢT (1.5x DMG lượt kế)!',
      };
    }

    if (progress.nextShield < enemyBreakShield) {
      return {
        breakDmgMult: 1.0,
        triggeredBreakNow: false,
        consumedBreakTurn: false,
        note: ` · ${enemyWeakness.icon} Khắc hệ (${progress.nextShield}/${enemyWeakness.maxShield})`,
      };
    }

    return {
      breakDmgMult: 1.0,
      triggeredBreakNow: false,
      consumedBreakTurn: false,
      note: '',
    };
  };

  const recoverEnemyBreakOnMiss = () => {
    if (isEnemyBroken) {
      setIsEnemyBroken(false);
      setEnemyBreakShield(enemyWeakness.maxShield);
    }
  };

  // Kích hoạt Phase 2 Cuồng Nộ khi Boss tụt xuống dưới 50% HP
  const checkBossEnrageThreshold = (nextHp: number) => {
    if (
      isBoss &&
      !bossEnraged &&
      nextHp > 0 &&
      nextHp <= Math.ceil(encounter.maxHp * 0.5)
    ) {
      setBossEnraged(true);
      triggerScreenShake('heavy');
      playDamage();
      pushBanner('enemy', 'CUỒNG NỘ PHASE 2! (+20% ATK · -1s ĐỠ ĐÒN)', 'crit');

      if (!isTutorial) {
        const archetype = getBossPhase2Archetype(
          `${encounter.sprite}_${encounter.id}`
        );
        const recentWords = [
          ...(cursedMemoryWords ?? []),
          ...battleMistakes.map((m) => m.focusWord),
        ].filter((w) => Boolean(w && w.trim().length > 0));
        const fallbackWord =
          encounter.normalPool[0]?.focusWord ||
          encounter.heavyPool[0]?.focusWord ||
          'lexicon';
        const triggered = triggerBossPhase2(archetype, recentWords, fallbackWord);
        setBossPhase2Rule(triggered);
        if (hasSkillLocks) {
          skillLockCycleRef.current += 1;
          setSkillLocks(
            createBossSkillLocks(
              encounter.recommendedLevel || encounter.stageNumber || 1,
              2,
              encounterSkillPool,
              skillLockCycleRef.current
            )
          );
        }
        emitFloatingText('enemy', 'PHASE 2!', 'break');
      }
    }
  };

  // Wave 35 tactical helpers (Stance, Live Mana, Time Eater action beat)
  const recordTimeEaterBeatIfActive = (): boolean => {
    if (!bossPhase2Rule?.active || bossPhase2Rule.archetype !== 'time_eater') {
      return false;
    }
    const res = recordTimeEaterAction(bossPhase2Rule);
    setBossPhase2Rule(res.nextRule);
    if (res.turnCutTriggered) {
      emitFloatingText('enemy', 'TURN CUT!', 'break');
      pushBanner(
        'enemy',
        `⏳ ĐẾM NHỊP 4/4! +10% ATK BOSS (Tầng ${res.nextRule.atkBuffStacks}/3)`,
        'crit'
      );
      if (hasSkillLocks) {
        skillLockCycleRef.current += 1;
        setSkillLocks(
          createBossSkillLocks(
            encounter.recommendedLevel || encounter.stageNumber || 1,
            bossEnraged ? 2 : 1,
            encounterSkillPool,
            skillLockCycleRef.current
          )
        );
      }
      return true;
    }
    return false;
  };

  const handleToggleNoMicMode = () => {
    playClick();
    setNoMicMode((prev) => {
      const next = !prev;
      const poolWithoutSpeak = encounterSkillPool.filter((s) =>
        next ? s !== 'speaking' : true
      );
      setFocusGauge((fg) =>
        fg.highlightedSkill === 'speaking' && next
          ? createInitialFocusGauge({
              noMicMode: next,
              skillPool: poolWithoutSpeak.length > 0 ? poolWithoutSpeak : ['reading', 'listening', 'writing'],
            })
          : fg
      );
      return next;
    });
  };

  const handleSelectCombatStance = (targetStance: CombatStance) => {
    if (outcome || !bossIntroDone || isTutorial) return;
    if (stanceSwitchedThisTurn || targetStance === combatStance) return;
    if (targetStance === 'flow' && !flowStanceUnlocked) return;
    playClick();
    setCombatStance(targetStance);
    setStanceSwitchedThisTurn(true);
    emitFloatingText(
      'hero',
      targetStance === 'guard'
        ? 'GUARD'
        : targetStance === 'assault'
          ? 'ASSAULT'
          : 'FLOW!',
      targetStance === 'flow' ? 'crit' : 'shield'
    );
    if (targetStance === 'flow') {
      const flowAffix = computeActiveAffixBonuses(
        equippedGearList,
        { type: 'flow_activated', heroMaxHp: effectiveMaxHp },
        affixOverrides
      );
      if (flowAffix.healHp > 0) {
        setHeroHp((hp) => Math.min(effectiveMaxHp, hp + flowAffix.healHp));
      }
      if (flowAffix.rageBonus > 0) {
        setUltimateCharge((u) => Math.min(100, u + flowAffix.rageBonus));
      }
      if (flowAffix.triggeredLogs.length > 0) {
        pushAffixLogs(flowAffix.triggeredLogs);
        pushBanner('hero', flowAffix.triggeredLogs[0], 'heal');
      }
    }
    const cut = recordTimeEaterBeatIfActive();
    if (cut && phase === 'PLAYER_SELECT') {
      startEnemyDefensePhase(nextEnemyIntent);
    }
  };

  const handleCycleCombatStance = () => {
    if (outcome || !bossIntroDone || isTutorial || stanceSwitchedThisTurn) return;
    const next = cycleCombatStance(combatStance, flowStanceUnlocked);
    handleSelectCombatStance(next);
  };

  const handleToggleLiveMana = () => {
    if (outcome || !bossIntroDone || isTutorial || liveMana <= 0) return;
    playClick();
    setLiveManaArmed((prev) => {
      const next = !prev;
      if (next) {
        emitFloatingText('hero', `+${liveMana} MANA`, 'shield');
        recordTimeEaterBeatIfActive();
      }
      return next;
    });
  };

  const consumeArmedLiveMana = (): number => {
    if (!liveManaArmed || liveMana <= 0) return 0;
    const consumed = liveMana;
    setLiveMana(0);
    setLiveManaArmed(false);
    return consumed;
  };

  // Kích hoạt Ghép Cổ Ngữ (Syntax Weaver) 1 lần duy nhất mỗi trận cho Elite/Boss khi HP <= 50%
  const maybeTriggerSyntaxWeaver = (
    nextEnemyHp: number,
    normalNextPhase: 'ENEMY' | 'PLAYER'
  ): boolean => {
    if (
      !isSyntaxArmorEligible ||
      syntaxWeaverTriggeredRef.current ||
      nextEnemyHp <= 0 ||
      nextEnemyHp > Math.ceil(encounter.maxHp * 0.5)
    ) {
      return false;
    }

    syntaxWeaverTriggeredRef.current = true;
    syntaxReturnPhaseRef.current = normalNextPhase;

    const source = pickSyntaxSourceForEncounter(encounter);
    const puzzle = buildSyntaxPuzzle(source.sentence, source.hintVi);
    setActiveSyntaxPuzzle(puzzle);
    setActiveChallenge(null);
    setTurnFeedback(null);
    triggerScreenShake('heavy');
    playParry();
    pushBanner('enemy', 'KẺ ĐỊCH DỰNG GIÁP CỔ NGỮ!', 'crit');
    setPhase('SYNTAX_WEAVER');
    return true;
  };

  // Xử lý kết quả Mini-game Ghép Cổ Ngữ
  const handleSyntaxWeaverResolve = (result: SyntaxWeaverResult) => {
    if (outcome || phase !== 'SYNTAX_WEAVER') return;

    if (result.success) {
      const bonusPct = encounter.kind === 'boss' ? 0.18 : 0.22;
      const bonusDmg = Math.max(15, Math.round(encounter.maxHp * bonusPct));
      const nextEnemyHp = Math.max(0, enemyHp - bonusDmg);
      setEnemyHp(nextEnemyHp);

      if (isDragonBoss && dragonShield > 0) {
        setDragonShield((s) => Math.max(0, s - 1));
      }

      if (onUpdateBattleTelemetry) {
        onUpdateBattleTelemetry({ syntaxBreaks: 1 });
      } else {
        syntaxBreaksDeltaRef.current += 1;
      }

      triggerAnim('hero', 'lunge');
      triggerAnim('enemy', 'shake');
      emitStageVfx('skill_break');
      triggerScreenShake('crit');
      triggerHaptic('break', hapticsEnabled);
      pushBanner('enemy', `-${bonusDmg} VỠ GIÁP · CHOÁNG 1 LƯỢT!`, 'crit');

      setTurnFeedback({
        correct: true,
        headline: `PHÁ GIÁP CỔ NGỮ THÀNH CÔNG! (-${bonusDmg} HP · CHOÁNG 1 LƯỢT)`,
        detailVi: `Bạn đã giải mã hoàn hảo cổ ngữ (${Math.round(
          bonusPct * 100
        )}% Max HP)! ${encounter.nameVi} bị choáng và mất lượt phản công kế tiếp.`,
        correctedSentence: activeSyntaxPuzzle?.originalSentence,
      });
      setNextPhaseAfterFeedback('PLAYER');
      setPhase('TURN_FEEDBACK');

      if (nextEnemyHp <= 0) {
        setTimeout(() => finalizeBattle(true, turnResults, heroHp), delayMs(900));
      }
      return;
    }

    const counterDmg = Math.max(
      6,
      Math.round(
        effectiveEnemyAtk *
          0.55 *
          (1 - effectiveMistakeShield) *
          incomingDamageMult
      )
    );
    const dmgRes = applyHeroIncomingDamage(counterDmg, 0, heroHp);
    const nextHeroHp = dmgRes.nextHeroHp;
    setHeroHp(nextHeroHp);
    if (!dmgRes.negatedBySet) {
      triggerAnim('enemy', 'lunge');
      triggerAnim('hero', 'shake');
      emitStageVfx('enemy_attack');
      pushBanner(
        'hero',
        dmgRes.absorbedByShield > 0
          ? dmgRes.hpLost > 0
            ? `-${dmgRes.hpLost} HP (Khiên chặn ${dmgRes.absorbedByShield})`
            : `🛡️ KHIÊN CHẶN ${dmgRes.absorbedByShield} DMG!`
          : `-${dmgRes.hpLost} HP (GIÁP PHẢN ĐÒN)`,
        dmgRes.hpLost > 0 ? 'damage' : 'dodge'
      );
    }

    setTurnFeedback({
      correct: false,
      headline: dmgRes.negatedBySet
        ? 'BỘ ĐỒNG HỒ (4/4): MIỄN NHIỄM SAI! (0 HP)'
        : result.timedOut
          ? `HẾT GIỜ PHÁ GIÁP CỔ NGỮ! (-${dmgRes.hpLost} HP)`
          : `GHÉP CỔ NGỮ CHƯA ĐÚNG! (-${dmgRes.hpLost} HP)`,
      detailVi: dmgRes.negatedBySet
        ? dmgRes.noteVi
        : `${encounter.nameVi} tung đòn phản công nhẹ từ Giáp Cổ Ngữ (${dmgRes.hpLost} sát thương) rồi tiếp tục giao chiến.`,
      bonusNote: dmgRes.noteVi || undefined,
      correctedSentence: activeSyntaxPuzzle?.originalSentence,
    });
    setNextPhaseAfterFeedback(syntaxReturnPhaseRef.current);
    setPhase('TURN_FEEDBACK');

    if (nextHeroHp <= 0) {
      setTimeout(() => finalizeBattle(false, turnResults, nextHeroHp), delayMs(900));
    }
  };

  // Mở pha Hô Chú Ngữ (Voice Chant - hồi chiêu 2 lượt, không dùng trong Tutorial)
  const handleStartVoiceChant = () => {
    if (
      phase !== 'PLAYER_SELECT' ||
      outcome ||
      !bossIntroDone ||
      isTutorial ||
      voiceChantCooldown > 0
    ) {
      return;
    }
    playClick();
    resetChallengeInputs();
    voiceRec.stopListening();
    voiceRec.resetTranscript();
    voiceChantResolvedRef.current = false;

    const target = pickVoiceChantPhraseForEncounter(encounter, voiceChantCursor);
    setVoiceChantCursor((c) => c + 1);
    setVoiceChantTarget(target);
    setVoiceChantMode('mic');
    setVoiceChantTyped('');
    setActiveChallenge(null);
    setPhase('VOICE_CHANT');
  };

  // Phát âm mẫu TTS cho câu Hô Chú Ngữ
  const handlePlayVoiceChantSample = async () => {
    if (!voiceChantTarget || voiceChantTtsLoading) return;
    const text = voiceChantTarget.sentence;

    const speakBrowserFallback = () => {
      const started = speakWithBrowserTts(text, {
        locale: battleSpeechLocale,
        rate: 0.92,
        onStart: () => {
          setVoiceChantTtsPlaying(true);
          bgm.duck(true);
        },
        onEnd: () => {
          setVoiceChantTtsPlaying(false);
          bgm.duck(false);
        },
        onError: () => {
          setVoiceChantTtsPlaying(false);
          bgm.duck(false);
        },
      });
      if (!started) {
        bgm.duck(false);
      }
    };

    const cacheKey = `Kore::${battleSpeechLocale}::${text}`;
    try {
      let base64 = clientTtsCache.get(cacheKey);
      if (!base64) {
        setVoiceChantTtsLoading(true);
        const res = await fetch(apiUrl('/api/audio/tts'), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            text,
            voiceName: 'Kore',
            lang: battleSpeechLocale,
          }),
        });
        const data = await res.json();
        if (!res.ok || !data.audioBase64) {
          throw new Error('fallback');
        }
        base64 = data.audioBase64 as string;
        clientTtsCache.set(cacheKey, base64);
      }

      if (audioRef.current) {
        audioRef.current.pause();
      }
      const voiceVolume = getEffectiveVoiceVolume();
      if (voiceVolume <= 0) {
        setVoiceChantTtsPlaying(false);
        bgm.duck(false);
        return;
      }
      const audio = new Audio(`data:audio/wav;base64,${base64}`);
      audio.volume = voiceVolume;
      audioRef.current = audio;
      audio.onplay = () => {
        setVoiceChantTtsPlaying(true);
        bgm.duck(true);
      };
      audio.onended = () => {
        setVoiceChantTtsPlaying(false);
        bgm.duck(false);
      };
      audio.onerror = () => speakBrowserFallback();
      await audio.play();
    } catch {
      speakBrowserFallback();
    } finally {
      setVoiceChantTtsLoading(false);
    }
  };

  // Chấm điểm Hô Chú Ngữ (từ giọng nói hoặc Gõ Nhanh) và tung hiệu ứng chiến đấu
  const resolveVoiceChant = (rawSpoken: string) => {
    if (
      phase !== 'VOICE_CHANT' ||
      !voiceChantTarget ||
      outcome ||
      voiceChantResolvedRef.current
    ) {
      return;
    }

    const trimmed = rawSpoken.trim();
    if (!trimmed) return;

    voiceChantResolvedRef.current = true;
    voiceRec.stopListening();
    bgm.duck(false);

    const score = scoreSpokenPhrase(voiceChantTarget.sentence, trimmed);
    const isHit = score.tier !== 'miss';
    const pct = Math.round(score.accuracy * 100);

    if (onUpdateBattleTelemetry) {
      onUpdateBattleTelemetry({
        speakingCorrect: isHit ? 1 : 0,
        speakingTotal: 1,
      });
    } else {
      speakingDeltaRef.current = {
        correct: speakingDeltaRef.current.correct + (isHit ? 1 : 0),
        total: speakingDeltaRef.current.total + 1,
      };
    }

    // Hồi chiêu Voice Chant (Pháp Sư Cổ Ngữ giảm 1 lượt, tối thiểu 1)
    setVoiceChantCooldown(voiceChantBaseCooldown);

    let nextEnemyHp = enemyHp;
    let nextHeroHp = heroHp;
    const nextStreak = isHit ? comboStreak + 1 : 0;

    if (isHit) {
      const tierMult = VOICE_CHANT_MULTIPLIERS[score.tier];
      const scholarStreakMult =
        1 + computeScholarStreakDamageBonus(heroClassSpec.id, nextStreak);
      const speakingMult =
        1 +
        stats.perks.speakingDmgBonus +
        heroClassSpec.passives.heavyWritingAndVoiceBonus +
        companionPerks.heavyAndVoiceBonus +
        bossRushEffects.heavyAndVoiceDmgBonus +
        (labMods?.heavyAndVoiceDmgBonus ?? 0);
      const breakRes = evaluateSkillBreakHit('speaking');
      const consumedMana = !isTutorial ? consumeArmedLiveMana() : 0;
      const focusSnapshot = focusGauge;
      const stanceSnapshot = currentStanceMods;
      let lockDmgMult = 1 + 0.15 * consumedMana;
      let wardenDmgMult = 1.0;
      let lockBrokeAll = false;
      let matchedSkillLock = false;

      if (!isTutorial) {
        applyFocusAdvanceWithAffix('speaking', true, false);
        let manaGain = 1 + stanceSnapshot.extraLiveMana;

        if (skillLocks && skillLocks.locksRemaining > 0) {
          const lockRes = resolveSkillLockHit(skillLocks, {
            hitSkill: 'speaking',
            consumedLiveMana: consumedMana,
          });
          setSkillLocks(lockRes.nextState);
          lockDmgMult = lockRes.liveManaBonusMultiplier;
          matchedSkillLock = lockRes.matchedLock;
          if (lockRes.locksBrokenCount > 0) {
            const lockAffix = computeActiveAffixBonuses(
              equippedGearList,
              { type: 'skill_lock_broken', locksBrokenCount: lockRes.locksBrokenCount },
              affixOverrides
            );
            if (lockAffix.extraLiveMana > 0) {
              manaGain += lockAffix.extraLiveMana;
              pushAffixLogs(lockAffix.triggeredLogs);
            }
          }
          if (lockRes.brokenAll) {
            lockBrokeAll = true;
            setFlowStanceUnlocked(true);
            emitFloatingText('enemy', 'BREAK!', 'break');
            pushBanner('enemy', '⚡ NGẮT CHIÊU! MỞ THẾ DÒNG CHẢY!', 'crit');
          }
        }
        setLiveMana((prev) => gainLiveMana(prev, manaGain));

        if (bossPhase2Rule?.active && bossPhase2Rule.archetype === 'register_warden') {
          const wardenRes = resolveRegisterWardenHit(bossPhase2Rule, {
            matchedSkillLock,
            isNuanceOrGrammar: true,
          });
          setBossPhase2Rule(wardenRes.nextRule);
          wardenDmgMult = wardenRes.damageMultiplier;
          if (wardenRes.barrierBrokenNow) {
            emitFloatingText('enemy', 'BARRIER BREAK!', 'break');
            pushBanner('enemy', '⚖️ VỠ GIÁP SẮC THÁI!', 'crit');
          }
        }
      }

      let dmg = Math.max(
        12,
        Math.round(
          effectiveAtk *
            tierMult *
            speakingMult *
            scholarStreakMult *
            breakRes.breakDmgMult *
            (isTutorial ? 1 : focusSnapshot.damageMultiplier * stanceSnapshot.damageOut * lockDmgMult * wardenDmgMult)
        )
      );
      let shieldNote = breakRes.note;

      if (isDragonBoss && dragonShield > 0) {
        if (score.tier === 'crit') {
          setDragonShield((s) => Math.max(0, s - 1));
          shieldNote += ' · PHÁ 1 KHIÊN!';
        } else {
          dmg = Math.max(6, Math.round(dmg * 0.5));
          shieldNote += ' (Khiên giảm 50%)';
        }
      }

      nextEnemyHp = Math.max(0, enemyHp - dmg);
      if (!isTutorial && bossPhase2Rule?.active && bossPhase2Rule.archetype === 'memory_leech') {
        const purifyRes = resolveMemoryLeechPurify(bossPhase2Rule, true, encounter.maxHp);
        if (purifyRes.purified) {
          setBossPhase2Rule(purifyRes.nextRule);
          nextEnemyHp = Math.max(0, nextEnemyHp - purifyRes.reflectDamage);
          emitFloatingText('enemy', `PURIFY! -${purifyRes.reflectDamage}`, 'crit');
          shieldNote += ` · ✨ PHẢN ST -${purifyRes.reflectDamage}`;
        }
      }
      setEnemyHp(nextEnemyHp);
      checkBossEnrageThreshold(nextEnemyHp);

      triggerAnim('hero', 'lunge');
      triggerAnim('enemy', 'shake');
      emitStageVfx('voice_chant');
      if (score.tier === 'crit' || breakRes.consumedBreakTurn) {
        triggerScreenShake('crit');
        playCrit();
        triggerHaptic('crit', hapticsEnabled);
        pushBanner(
          'enemy',
          `-${dmg} CHÍ MẠNG CỘNG HƯỞNG! (1.65x)${shieldNote}`,
          'crit'
        );
      } else {
        playHit();
        triggerHaptic('hit', hapticsEnabled);
        pushBanner('enemy', `-${dmg} CỘNG HƯỞNG! (1.35x)${shieldNote}`, 'hit');
      }

      const comboHealAmt = computeComboHealAmount();
      if (comboHealAmt > 0 && nextStreak % 2 === 0) {
        const healed = Math.min(effectiveMaxHp - nextHeroHp, comboHealAmt);
        if (healed > 0) {
          nextHeroHp += healed;
          setHeroHp(nextHeroHp);
          pushBanner('hero', `+${healed} HP Hồi phục`, 'heal');
        }
      }

      const voiceCorrectHealAmt =
        bossRushEffects.healOnCorrectAnswer + (labMods?.healOnCorrect ?? 0);
      if (voiceCorrectHealAmt > 0) {
        const leech = Math.min(effectiveMaxHp - nextHeroHp, voiceCorrectHealAmt);
        if (leech > 0) {
          nextHeroHp += leech;
          setHeroHp(nextHeroHp);
          pushBanner('hero', `+${leech} HP Hấp Huyết`, 'heal');
        }
      }

      const scholarShieldNote = maybeGrantScholarShield(nextStreak);

      maxComboRef.current = Math.max(maxComboRef.current, nextStreak);
      setComboStreak(nextStreak);
      setUltimateCharge((prev) =>
        Math.min(100, prev + Math.round(34 * (isTutorial ? 1 : focusSnapshot.rageMultiplier)))
      );
      addCompanionRage('voice');
      if (nextStreak >= 2) {
        sfx.comboUp(hero.soundEnabled, nextStreak);
      }

      const timeCutNow = !isTutorial ? recordTimeEaterBeatIfActive() : false;
      const nextPhaseAfterChant: 'ENEMY' | 'PLAYER' = timeCutNow
        ? 'ENEMY'
        : breakRes.triggeredBreakNow || lockBrokeAll
          ? 'PLAYER'
          : 'ENEMY';

      if (
        nextEnemyHp > 0 &&
        maybeTriggerSyntaxWeaver(nextEnemyHp, nextPhaseAfterChant)
      ) {
        return;
      }

      setTurnFeedback({
        correct: true,
        headline:
          score.tier === 'crit'
            ? `CHÍ MẠNG CỘNG HƯỞNG! (1.65x DMG · Chính xác ${pct}%)${shieldNote}${scholarShieldNote}`
            : `CỘNG HƯỞNG THÀNH CÔNG! (1.35x DMG · Chính xác ${pct}%)${shieldNote}${scholarShieldNote}`,
        detailVi: `Bạn đã hô: "${trimmed}" — Gây ${dmg} sát thương phép âm thanh lên ${encounter.nameVi}!`,
        correctedSentence:
          score.missingWords.length > 0 ? voiceChantTarget.sentence : undefined,
        voiceScore: score,
      });
      setNextPhaseAfterFeedback(nextPhaseAfterChant);
      setPhase('TURN_FEEDBACK');

      if (nextEnemyHp <= 0) {
        setTimeout(() => finalizeBattle(true, turnResults, nextHeroHp), delayMs(900));
      }
      return;
    }

    recoverEnemyBreakOnMiss();
    const chipDmg = Math.max(
      5,
      Math.round(
        effectiveEnemyAtk *
          0.45 *
          (1 - effectiveMistakeShield) *
          incomingDamageMult
      )
    );
    const dmgRes = applyHeroIncomingDamage(chipDmg, 0, heroHp);
    nextHeroHp = dmgRes.nextHeroHp;
    setHeroHp(nextHeroHp);
    if (!dmgRes.negatedBySet) {
      setComboStreak(0);
      triggerAnim('hero', 'shake');
      emitStageVfx('enemy_attack');
      if (dmgRes.hpLost > 0) {
        playDamage();
        triggerHaptic('hurt', hapticsEnabled);
      } else {
        playParry();
        triggerHaptic('parry', hapticsEnabled);
      }
      pushBanner(
        'hero',
        dmgRes.absorbedByShield > 0
          ? dmgRes.hpLost > 0
            ? `-${dmgRes.hpLost} HP (Khiên chặn ${dmgRes.absorbedByShield})`
            : `🛡️ KHIÊN CHẶN ${dmgRes.absorbedByShield} DMG!`
          : `-${dmgRes.hpLost} HP (Hô chú ngữ trượt)`,
        dmgRes.hpLost > 0 ? 'damage' : 'dodge'
      );
    }

    setTurnFeedback({
      correct: false,
      headline: dmgRes.negatedBySet
        ? `BỘ ĐỒNG HỒ (4/4): MIỄN NHIỄM SAI! (Chính xác ${pct}%)`
        : `CHÚ NGỮ ĐỨT QUÃNG! (Chính xác ${pct}% · Cần ≥ 75%)`,
      detailVi: dmgRes.negatedBySet
        ? `Hệ thống nhận được: "${trimmed}". ${dmgRes.noteVi}`
        : `Hệ thống nhận được: "${trimmed}". Đòn phép phản ngược gây ${dmgRes.hpLost} sát thương cho bạn.`,
      bonusNote: dmgRes.noteVi || undefined,
      correctedSentence: voiceChantTarget.sentence,
      voiceScore: score,
    });
    setNextPhaseAfterFeedback('ENEMY');
    setPhase('TURN_FEEDBACK');

    if (nextHeroHp <= 0) {
      setTimeout(() => finalizeBattle(false, turnResults, nextHeroHp), delayMs(900));
    }
  };

  const handleToggleVoiceChantMic = () => {
    if (phase !== 'VOICE_CHANT' || !voiceChantTarget || outcome) return;
    if (voiceRec.isListening) {
      voiceRec.stopListening();
      bgm.duck(false);
      return;
    }
    if (audioRef.current) {
      audioRef.current.pause();
      setVoiceChantTtsPlaying(false);
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    playClick();
    bgm.duck(true);
    voiceRec.startListening();
  };

  const handleSubmitVoiceChantTyped = (e: React.FormEvent) => {
    e.preventDefault();
    if (!voiceChantTyped.trim()) return;
    resolveVoiceChant(voiceChantTyped);
  };

  // Tự động chấm điểm Hô Chú Ngữ ngay khi micro dừng thu và đã có lời đọc
  useEffect(() => {
    const wasListening = prevVoiceListeningRef.current;
    prevVoiceListeningRef.current = voiceRec.isListening;

    if (
      wasListening &&
      !voiceRec.isListening &&
      phase === 'VOICE_CHANT' &&
      !voiceChantResolvedRef.current
    ) {
      bgm.duck(false);
      if (voiceRec.transcript.trim().length > 0) {
        resolveVoiceChant(voiceRec.transcript);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [voiceRec.isListening, voiceRec.transcript, phase]);

  // Xử lý lựa chọn đối đáp đầu trận với Boss
  const handleBossIntroChoice = (choice: BossDialogueChoice) => {
    if (bossIntroDone) return;
    setBossIntroDone(true);

    if (choice.effectType === 'pierce') {
      const openingDmg = Math.max(15, Math.round(encounter.maxHp * 0.12));
      const nextHp = Math.max(1, enemyHp - openingDmg);
      setEnemyHp(nextHp);
      if (isDragonBoss && dragonShield > 0) {
        setDragonShield((s) => Math.max(0, s - 1));
      }
      triggerAnim('hero', 'lunge');
      triggerAnim('enemy', 'shake');
      emitStageVfx('heavy');
      triggerScreenShake('crit');
      playCrit();
      triggerHaptic('crit', hapticsEnabled);
      pushBanner(
        'enemy',
        `-${openingDmg} ĐÒN PHỦ ĐẦU${isDragonBoss ? ' & VỠ 1 KHIÊN!' : '!'}`,
        'crit'
      );
      checkBossEnrageThreshold(nextHp);
    } else {
      const bonusHp = 22;
      setHeroHp((prev) => Math.min(effectiveMaxHp + bonusHp, prev + bonusHp));
      setUltimateCharge((prev) => Math.min(100, prev + 35));
      emitStageVfx('heal');
      sfx.purify(hero.soundEnabled);
      pushBanner('hero', `+${bonusHp} HP & +35% NỘ KHỞI ĐẦU!`, 'heal');
    }
  };

  // Chạm vào từ bất kỳ trong đoạn văn Đọc hiểu để tra nghĩa & lưu Sổ từ
  const handleLookupWordClick = async (rawWord: string, passage: string) => {
    const clean = rawWord.replace(/[^a-zA-Z'-]/g, '').trim();
    if (clean.length < 2 || lookupLoading) return;

    const alreadyChecked =
      lookupResult?.word.toLowerCase() === clean.toLowerCase();
    if (alreadyChecked) return;

    if (freeLookupsLeft <= 0) {
      if (hero.gold < 5) {
        setLookupError('Đã hết 2 lượt tra từ miễn phí trận này (cần 5 Vàng/lượt).');
        return;
      }
      onSpendGold?.(5);
    } else {
      setFreeLookupsLeft((n) => Math.max(0, n - 1));
    }

    playClick();
    setLookupLoading(true);
    setLookupError(null);
    try {
      const info = await lookupWordInBattle(clean, passage);
      setLookupResult(info);
    } catch (err: unknown) {
      setLookupError(err instanceof Error ? err.message : 'Không tra được từ này.');
    } finally {
      setLookupLoading(false);
    }
  };

  const handleSaveLookedUpWord = () => {
    if (!lookupResult || !onSaveWordToLexicon) return;
    const key = lookupResult.word.toLowerCase();
    if (savedLookupWords.includes(key)) return;

    sfx.lootDrop(hero.soundEnabled);
    onSaveWordToLexicon({
      word: lookupResult.word,
      phonetic: lookupResult.phonetic,
      meaningVi: lookupResult.meaningVi,
      exampleEn: lookupResult.exampleEn,
      chapterId: encounter.chapterId,
      monsterSourceVi: encounter.nameVi,
    });
    setSavedLookupWords((prev) => [...prev, key]);
  };

  const resetChallengeInputs = () => {
    bgm.duck(false);
    if (audioRef.current) {
      audioRef.current.pause();
      setIsPlayingAudio(false);
    }
    setSelectedOption(null);
    setClueRevealed(false);
    setWrittenText('');
    setWritingError(null);
    setAudioError(null);
    setAudioPlayedOnce(false);
    setAudioPlayCount(0);
    setTurnFeedback(null);
    setSlimeMudTaps(isSlimeBoss ? 2 : 0);
    setChallengeMode('standard');
    setScrambleData(null);
    setScrambleSelectedIds([]);
    setDictationData(null);
    setDictationInput('');
    setPronunciationEval(null);
    setEliminatedOptions([]);
    setTurnHintUsed(false);
    setIsScaffoldingPeeking(false);
    setLookupResult(null);
    setLookupError(null);
    setLastWrongExplainInput(null);
    setMistakeExplainLoading(false);
    setMistakeExplainResult(null);
    setMistakeExplainOpen(false);
  };

  const finalizeBattle = (
    victory: boolean,
    finalTurnResults: BattleTurnRecord[],
    remainingHp: number
  ) => {
    bgm.duck(false);
    setFinalRemainingHp(remainingHp);

    const guildBuffRatio =
      hero.guildBuffPercent && hero.guildBuffPercent > 0
        ? hero.guildBuffPercent / 100
        : 0;
    const fsrsBountyMult = encounter.fsrsMonsterTier === 'bounty' ? 1.5 : 1.0;
    const eloTierMult =
      CHALLENGE_TIERS[activeChallengeTier]?.rewardMultiplier ?? 1.0;
    const rewardAffixes = computeActiveAffixBonuses(
      equippedGearList,
      {
        type: 'battle_reward',
        isBountyMonster: encounter.fsrsMonsterTier === 'bounty',
        challengeTier: activeChallengeTier,
      },
      affixOverrides
    );
    if (victory && rewardAffixes.triggeredLogs.length > 0) {
      pushAffixLogs(rewardAffixes.triggeredLogs);
    }

    const goldMult =
      (1 +
        stats.perks.extraGoldPercent +
        companionPerks.extraGoldPercent +
        companionGoldBonusPct +
        guildBuffRatio +
        rewardAffixes.extraGoldPct +
        (encounter.kind === 'shadow_mimic' ? stats.perks.purifyGoldBonus : 0)) *
      eloTierMult;
    const xpMult =
      (1 +
        stats.perks.extraXpPercent +
        guildBuffRatio +
        rewardAffixes.extraXpPct +
        (victory ? companionPerks.extraXpPercent : 0)) *
      fsrsBountyMult *
      eloTierMult;
    const baseXp = victory
      ? encounter.rewardXp
      : Math.round(encounter.rewardXp * 0.45);
    const xpGained = Math.round(baseXp * xpMult);
    const goldGained =
      victory &&
      !isBossRush &&
      !isLabyrinth &&
      !(isDailyDungeon && dailyAlreadyRewarded)
        ? Math.round(encounter.rewardGold * goldMult)
        : 0;
    const shardsGained =
      victory &&
      !isBossRush &&
      !isLabyrinth &&
      !(isDailyDungeon && dailyAlreadyRewarded)
        ? Math.round(
            encounter.rewardShards *
              fsrsBountyMult *
              (1 + rewardAffixes.extraShardsPct)
          )
        : 0;
    const clearTimeMs = Math.max(0, Date.now() - battleStartMsRef.current);
    const maxCombo = maxComboRef.current;
    const dailyDungeonScore =
      isDailyDungeon && victory
        ? calculateDailyDungeonScore({
            turnResults: finalTurnResults,
            maxCombo,
            clearTimeMs,
            modifier: encounter.dailyModifier,
          })
        : undefined;

    let droppedItem: GearItem | null = null;
    if (
      victory &&
      encounter.lootPoolIds.length > 0 &&
      !isTower &&
      !isBossRush &&
      !isLabyrinth
    ) {
      const dropChance =
        encounter.kind === 'boss' || encounter.kind === 'elite' || isTutorial
          ? 1
          : encounter.kind === 'shadow_mimic'
            ? 0.8
            : 0.6;
      if (Math.random() <= dropChance) {
        const unowned = encounter.lootPoolIds.filter(
          (id) => !hero.inventory.some((owned) => owned.id === id)
        );
        const pool = unowned.length > 0 ? unowned : encounter.lootPoolIds;
        const pickedId = pool[Math.floor(Math.random() * pool.length)];
        const template = GEAR_CATALOG.find((g) => g.id === pickedId);
        if (template) {
          droppedItem = { ...template };
        }
      }
    }

    const basePurifiedWordIds =
      victory && encounter.kind === 'shadow_mimic'
        ? hero.cursedQueue.slice(0, encounter.normalPool.length).map((c) => c.id)
        : [];
    const purifiedWordIds = onPurifyCursedWord
      ? basePurifiedWordIds
      : Array.from(
          new Set([...basePurifiedWordIds, ...companionPurifiedIdsRef.current])
        );

    if (victory) {
      if (isTower) {
        setAugmentChoices(rollTowerAugmentChoices(towerAugIds, 3));
        setSelectedAugmentId(null);
      }
      if (
        isBossRush &&
        bossRushContext &&
        bossRushContext.bossNumber < bossRushContext.totalBosses
      ) {
        setBossRushAugmentChoices(rollBossRushAugmentChoices(bossRushAugIds, 3));
        setSelectedBossRushAugId(null);
      }
      playVictory();
    } else {
      playDefeat();
    }

    const payload: BattleCompletionPayload = {
      victory,
      encounter,
      xpGained,
      goldGained,
      shardsGained,
      droppedItem,
      purifiedWordIds,
      turnResults: finalTurnResults,
      clearTimeMs,
      maxCombo,
      dailyDungeonScore,
      speakingDelta: onUpdateBattleTelemetry
        ? undefined
        : { ...speakingDeltaRef.current },
      syntaxBreaksDelta: onUpdateBattleTelemetry
        ? undefined
        : syntaxBreaksDeltaRef.current,
    };

    setOutcome(payload);
    onComplete(payload);
  };

  // Start Player Attack (Normal or Heavy) — xen kẽ Xếp từ & Nghe điền từ ở các lượt lẻ
  const handleSelectAttackStance = (stance: AttackStance) => {
    if (phase !== 'PLAYER_SELECT' || outcome || !bossIntroDone) return;
    resetChallengeInputs();
    setActiveStance(stance);

    let picked: Challenge;
    let cursorNum: number;

    if (stance === 'heavy') {
      sfx.heavyCharge(hero.soundEnabled);
      const list = encounter.heavyPool;
      cursorNum = poolCursor.heavy;
      picked = list[cursorNum % list.length];
      setPoolCursor((c) => ({ ...c, heavy: c.heavy + 1 }));
    } else {
      playClick();
      const list = encounter.normalPool;
      cursorNum = poolCursor.normal;
      picked = list[cursorNum % list.length];
      setPoolCursor((c) => ({ ...c, normal: c.normal + 1 }));
    }

    if (!isTutorial && !isLanguagePackBattle && cursorNum % 2 === 1) {
      if (picked.skill === 'reading') {
        const scramble = buildScrambleData(picked);
        if (scramble) {
          setChallengeMode('scramble');
          setScrambleData(scramble);
        }
      } else if (picked.skill === 'listening') {
        const dictation = buildDictationData(picked);
        if (dictation) {
          setChallengeMode('dictation');
          setDictationData(dictation);
        }
      }
    }

    challengeStartMsRef.current = Date.now();
    setActiveChallenge(picked);
    setPhase('PLAYER_CHALLENGE');
  };

  const canUseCompanionSkill = Boolean(
    activeCompanion &&
      !petSkillUsed &&
      !outcome &&
      bossIntroDone &&
      ((activeCompanion.id === 'rune_owl' &&
        (phase === 'PLAYER_CHALLENGE' || phase === 'ENEMY_DEFENSE') &&
        challengeMode === 'standard' &&
        activeChallenge &&
        activeChallenge.skill !== 'writing' &&
        eliminatedOptions.length === 0) ||
        (activeCompanion.id === 'echo_cat' &&
          (phase === 'PLAYER_SELECT' ||
            phase === 'PLAYER_CHALLENGE' ||
            phase === 'ENEMY_DEFENSE')) ||
        (activeCompanion.id === 'ink_dragon' &&
          !dragonBuffActive &&
          (phase === 'PLAYER_SELECT' ||
            (phase === 'PLAYER_CHALLENGE' &&
              activeChallenge?.skill === 'writing'))))
  );

  const handleUseCompanionSkill = () => {
    if (!activeCompanion || !canUseCompanionSkill) return;

    if (
      activeCompanion.id === 'rune_owl' &&
      activeChallenge &&
      activeChallenge.skill !== 'writing'
    ) {
      const wrongIndices = activeChallenge.options
        .map((_, idx) => idx)
        .filter((idx) => idx !== activeChallenge.correctIndex);
      for (let i = wrongIndices.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [wrongIndices[i], wrongIndices[j]] = [wrongIndices[j], wrongIndices[i]];
      }
      setEliminatedOptions(wrongIndices.slice(0, 2));
      setPetSkillUsed(true);
      sfx.purify(hero.soundEnabled);
      pushBanner('hero', 'CÚ CỔ NGỮ: LOẠI 2 ĐÁP ÁN SAI!', 'dodge');
      return;
    }

    if (activeCompanion.id === 'echo_cat') {
      const healPct =
        companionStage === 3 ? 0.28 : companionStage === 2 ? 0.22 : 0.18;
      const healAmount = Math.max(12, Math.round(effectiveMaxHp * healPct));
      setHeroHp((prev) => Math.min(effectiveMaxHp, prev + healAmount));
      if (phase === 'ENEMY_DEFENSE') {
        setTimeLeftMs((prev) => {
          const next = prev + 6000;
          setTimerMaxMs((maxPrev) => Math.max(maxPrev, next));
          return next;
        });
        pushBanner('hero', `+${healAmount} HP & +6s ĐỠ ĐÒN!`, 'heal');
      } else {
        pushBanner('hero', `MÈO ÂM THANH: +${healAmount} HP!`, 'heal');
      }
      setPetSkillUsed(true);
      sfx.purify(hero.soundEnabled);
      return;
    }

    if (activeCompanion.id === 'ink_dragon') {
      setDragonBuffActive(true);
      setPetSkillUsed(true);
      sfx.heavyCharge(hero.soundEnabled);
      pushBanner('hero', 'RỒNG MỰC: +15 ĐIỂM AI & +25% VIẾT!', 'crit');
    }
  };

  const canActivateCompanionUltimate = Boolean(
    activeGachaCompanion &&
      companionUltimate &&
      companionRage >= companionUltimate.rageCost &&
      !outcome &&
      bossIntroDone
  );

  const handleActivateCompanionUltimate = () => {
    if (
      !activeGachaCompanion ||
      !companionUltimate ||
      !canActivateCompanionUltimate
    ) {
      return;
    }

    setCompanionRage(0);
    playLevelUp();
    emitStageVfx('ultimate', activeGachaCompanion?.id ?? null);

    if (companionUltimate.effectType === 'ink_drake') {
      const trueDmg = Math.max(
        12,
        Math.round(
          encounter.maxHp * (companionUltimate.trueDamageMaxHpPercent ?? 0.18)
        )
      );
      const rawNextHp = Math.max(0, enemyHp - trueDmg);
      const nextEnemyHp =
        isTutorial && tutorialStepIdx < 3 ? Math.max(15, rawNextHp) : rawNextHp;
      setEnemyHp(nextEnemyHp);
      checkBossEnrageThreshold(nextEnemyHp);

      if (
        (phase === 'PLAYER_CHALLENGE' || phase === 'ENEMY_DEFENSE') &&
        challengeMode === 'standard' &&
        activeChallenge &&
        activeChallenge.skill !== 'writing'
      ) {
        const wrongIndices = activeChallenge.options
          .map((_, idx) => idx)
          .filter(
            (idx) =>
              idx !== activeChallenge.correctIndex &&
              !eliminatedOptions.includes(idx)
          );
        const toRemove = wrongIndices.slice(
          0,
          companionUltimate.eliminateWrongCount ?? 2
        );
        if (toRemove.length > 0) {
          setEliminatedOptions((prev) =>
            Array.from(new Set([...prev, ...toRemove]))
          );
        }
      }

      playCrit();
      triggerHaptic('crit', hapticsEnabled);
      triggerAnim('hero', 'lunge');
      triggerAnim('enemy', 'shake');
      triggerScreenShake('crit');
      pushBanner(
        'enemy',
        `-${trueDmg} ${companionUltimate.nameVi.toUpperCase()}!`,
        'crit'
      );

      if (nextEnemyHp <= 0) {
        setTimeout(() => finalizeBattle(true, turnResults, heroHp), delayMs(900));
      }
      return;
    }

    if (companionUltimate.effectType === 'chrono_owl') {
      const healAmt = Math.max(
        12,
        Math.round(effectiveMaxHp * (companionUltimate.healMaxHpPercent ?? 0.22))
      );
      setHeroHp((prev) => Math.min(effectiveMaxHp, prev + healAmt));
      playParry();

      if (phase === 'ENEMY_DEFENSE') {
        pushBanner(
          'hero',
          `🦉 +${healAmt} HP · CHOÁNG ĐỊCH 1 LƯỢT!`,
          'heal'
        );
        pushBanner('enemy', '🦉 BỊ CHOÁNG · MẤT LƯỢT!', 'parry');
        setRoundNumber((r) => r + 1);
        setVoiceChantCooldown((cd) => Math.max(0, cd - 1));
        resetChallengeInputs();
        setActiveChallenge(null);
        setPhase('PLAYER_SELECT');
      } else {
        setEnemyStunnedByCompanion(true);
        pushBanner(
          'hero',
          `🦉 +${healAmt} HP · CHOÁNG ĐỊCH 1 LƯỢT!`,
          'heal'
        );
      }
      return;
    }

    if (companionUltimate.effectType === 'lexi_fox') {
      const goldBonus = companionUltimate.extraBattleGoldPercent ?? 0.3;
      setCompanionGoldBonusPct((prev) =>
        Number((prev + goldBonus).toFixed(2))
      );
      setClueRevealed(true);
      if (
        (phase === 'PLAYER_CHALLENGE' || phase === 'ENEMY_DEFENSE') &&
        challengeMode === 'standard' &&
        activeChallenge &&
        activeChallenge.skill !== 'writing'
      ) {
        const wrongIdx = activeChallenge.options.findIndex(
          (_, idx) =>
            idx !== activeChallenge.correctIndex &&
            !eliminatedOptions.includes(idx)
        );
        if (wrongIdx >= 0) {
          setEliminatedOptions((prev) =>
            Array.from(new Set([...prev, wrongIdx]))
          );
        }
      }
      pushBanner('hero', '🦊 SOI MANH MỐI & +30% VÀNG TRẬN!', 'dodge');
      return;
    }

    if (companionUltimate.effectType === 'azure_slime') {
      const shieldAmt = Math.max(
        15,
        Math.round(effectiveMaxHp * (companionUltimate.shieldMaxHpPercent ?? 0.3))
      );
      setHeroShield((prev) => prev + shieldAmt);
      playParry();

      const targetCursed = hero.cursedQueue.find(
        (w) => !companionPurifiedIdsRef.current.includes(w.id)
      );
      if (targetCursed) {
        companionPurifiedIdsRef.current.push(targetCursed.id);
        onPurifyCursedWord?.(targetCursed.id);
        pushBanner(
          'hero',
          `💧 +${shieldAmt} KHIÊN & THANH TẨY "${targetCursed.word}"!`,
          'heal'
        );
      } else {
        pushBanner('hero', `💧 +${shieldAmt} KHIÊN THỦY CỔ NGỮ!`, 'heal');
      }
    }
  };

  const hasFreeFoxHint =
    companionPerks.freeHintPerBattle && !freeCompanionHintUsed;
  const canUseBattleHint =
    Boolean(activeChallenge) &&
    (phase === 'PLAYER_CHALLENGE' || phase === 'ENEMY_DEFENSE') &&
    !outcome &&
    !turnHintUsed &&
    (hasFreeFoxHint || hero.hintScrolls > 0);

  const handleUseBattleHint = () => {
    if (!canUseBattleHint || !activeChallenge) return;
    playClick();
    if (hasFreeFoxHint) {
      setFreeCompanionHintUsed(true);
      pushBanner('hero', 'HỒ LY: GỢI Ý MIỄN PHÍ!', 'heal');
    } else {
      onConsumeHintScroll?.();
    }
    setTurnHintUsed(true);

    if (
      challengeMode === 'standard' &&
      (activeChallenge.skill === 'reading' || activeChallenge.skill === 'listening')
    ) {
      const wrongIndices = activeChallenge.options
        .map((_, idx) => idx)
        .filter((idx) => idx !== activeChallenge.correctIndex && !eliminatedOptions.includes(idx));
      const toHide = wrongIndices.slice(0, 2);
      if (toHide.length > 0) {
        setEliminatedOptions((prev) => Array.from(new Set([...prev, ...toHide])));
      }
      if (activeChallenge.skill === 'reading') {
        setClueRevealed(true);
      }
    }
  };

  const handleStartSpeakingUltimate = () => {
    if (phase !== 'PLAYER_SELECT' || ultimateCharge < 100 || outcome || !bossIntroDone)
      return;
    sfx.heavyCharge(hero.soundEnabled);
    resetChallengeInputs();
    const allPool = [...encounter.normalPool, ...encounter.heavyPool];
    const picked = allPool[Math.floor(Math.random() * allPool.length)];
    const sentence =
      picked?.exampleEn && picked.exampleEn.trim().length > 5
        ? picked.exampleEn
        : 'Knowledge is power and I will defeat this monster.';
    setUltimateSentence(sentence);
    setSpokenTranscript('');
    setPronunciationEval(null);
    setMicError(null);
    setPhase('SPEAKING_ULTIMATE');
  };

  const handleToggleMic = () => {
    if (isListeningMic && recognitionRef.current) {
      recognitionRef.current.stop();
      setIsListeningMic(false);
      bgm.duck(false);
      return;
    }

    const SpeechRec =
      (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRec) {
      setMicError(
        'Trình duyệt không hỗ trợ nhận diện giọng nói. Hãy dùng Chrome, Edge hoặc Cốc Cốc.'
      );
      return;
    }

    setMicError(null);
    setSpokenTranscript('');
    const recognition = new SpeechRec();
    recognition.lang = battleSpeechLocale;
    recognition.interimResults = true;
    recognition.maxAlternatives = 1;
    recognitionRef.current = recognition;

    let finalTranscript = '';

    recognition.onstart = () => {
      setIsListeningMic(true);
      bgm.duck(true);
    };
    recognition.onresult = (event: any) => {
      let interim = '';
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const text = event.results[i][0].transcript;
        if (event.results[i].isFinal) {
          finalTranscript += text + ' ';
        } else {
          interim += text;
        }
      }
      setSpokenTranscript((finalTranscript + interim).trim());
    };
    recognition.onerror = (event: any) => {
      setIsListeningMic(false);
      bgm.duck(false);
      setMicError(
        `Lỗi Mic (${event.error}). Hãy cấp quyền Microphone cho trình duyệt.`
      );
    };
    recognition.onend = () => {
      setIsListeningMic(false);
      bgm.duck(false);
      const spoken = finalTranscript.trim();
      if (!spoken) return;

      const evalResult = evaluatePronunciationWords(ultimateSentence, spoken);
      setPronunciationEval(evalResult);
      const success = evalResult.matchRatio >= 0.55;

      if (success) {
        setUltimateCharge(0);
        const perfectBonus = evalResult.matchRatio >= 0.9 ? 1.15 : 1.0;
        const scholarStreakMult =
          1 + computeScholarStreakDamageBonus(heroClassSpec.id, comboStreak + 1);
        const breakRes = evaluateSkillBreakHit('speaking');
        const consumedMana = !isTutorial ? consumeArmedLiveMana() : 0;
        const focusSnap = focusGauge;
        const stanceSnap = currentStanceMods;
        let lockDmgMult = 1 + 0.15 * consumedMana;
        let lockBrokeAll = false;
        if (!isTutorial) {
          setFocusGauge((prev) =>
            advanceFocusGauge(prev, {
              usedSkill: 'speaking',
              isCorrect: true,
              tookDamage: false,
              noMicMode,
              skillPool: encounterSkillPool,
            })
          );
          setLiveMana((prev) => gainLiveMana(prev, 1 + stanceSnap.extraLiveMana));
          if (skillLocks && skillLocks.locksRemaining > 0) {
            const lockRes = resolveSkillLockHit(skillLocks, {
              hitSkill: 'speaking',
              consumedLiveMana: consumedMana,
            });
            setSkillLocks(lockRes.nextState);
            lockDmgMult = lockRes.liveManaBonusMultiplier;
            if (lockRes.brokenAll) {
              lockBrokeAll = true;
              setFlowStanceUnlocked(true);
              emitFloatingText('enemy', 'BREAK!', 'break');
            }
          }
        }
        const ultDmg = Math.max(
          25,
          Math.round(
            effectiveAtk *
              2.6 *
              (1 +
                stats.perks.speakingDmgBonus +
                heroClassSpec.passives.heavyWritingAndVoiceBonus) *
              perfectBonus *
              scholarStreakMult *
              breakRes.breakDmgMult *
              (isTutorial ? 1 : focusSnap.damageMultiplier * stanceSnap.damageOut * lockDmgMult)
          )
        );
        if (isDragonBoss && dragonShield > 0) {
          setDragonShield(0);
        }
        let adjustedUltHp = Math.max(0, enemyHp - ultDmg);
        if (!isTutorial && bossPhase2Rule?.active && bossPhase2Rule.archetype === 'memory_leech') {
          const purifyRes = resolveMemoryLeechPurify(bossPhase2Rule, true, encounter.maxHp);
          if (purifyRes.purified) {
            setBossPhase2Rule(purifyRes.nextRule);
            adjustedUltHp = Math.max(0, adjustedUltHp - purifyRes.reflectDamage);
            emitFloatingText('enemy', `PURIFY! -${purifyRes.reflectDamage}`, 'crit');
          }
        }
        const nextEnemyHp = adjustedUltHp;
        setEnemyHp(nextEnemyHp);
        checkBossEnrageThreshold(nextEnemyHp);
        triggerAnim('hero', 'lunge');
        triggerAnim('enemy', 'shake');
        emitStageVfx('ultimate', activeGachaCompanion?.id ?? null);
        triggerScreenShake('crit');
        pushBanner('enemy', `-${ultDmg} TUYỆT KỸ NGÔN TỪ!${breakRes.note}`, 'crit');
        playCrit();
        triggerHaptic('crit', hapticsEnabled);

        const nextPhaseAfterUlt: 'ENEMY' | 'PLAYER' =
          breakRes.triggeredBreakNow || lockBrokeAll ? 'PLAYER' : 'ENEMY';

        if (
          nextEnemyHp > 0 &&
          maybeTriggerSyntaxWeaver(nextEnemyHp, nextPhaseAfterUlt)
        ) {
          return;
        }

        setTurnFeedback({
          correct: true,
          headline: `TUYỆT KỸ NÓI THÀNH CÔNG! (Chuẩn ${evalResult.matchedCount}/${evalResult.totalCount} từ · ${Math.round(
            evalResult.matchRatio * 100
          )}%)${breakRes.note}`,
          detailVi: `Bạn đọc: "${spoken}" — Gây ${ultDmg} sát thương Chí Mạng! Bấm vào từng từ bên dưới để nghe lại phát âm chuẩn.`,
          pronunciation: evalResult,
        });
        setNextPhaseAfterFeedback(nextPhaseAfterUlt);
        setPhase('TURN_FEEDBACK');

        if (nextEnemyHp <= 0) {
          setTimeout(() => finalizeBattle(true, turnResults, heroHp), 900);
        }
      } else {
        setMicError(
          `Mới chuẩn ${evalResult.matchedCount}/${evalResult.totalCount} từ (${Math.round(
            evalResult.matchRatio * 100
          )}%). Bấm vào các từ màu đỏ bên trên để nghe phát âm chuẩn rồi đọc lại!`
        );
        setUltimateCharge(100);
      }
    };

    recognition.start();
  };

  // Start Enemy Defense turn (Parry or Dodge with countdown timer)
  const startEnemyDefensePhase = (kind: DefenseKind) => {
    resetChallengeInputs();
    setActiveDefense(kind);

    if (kind === 'dodge') {
      sfx.heavyCharge(hero.soundEnabled);
      const list = encounter.dodgePool;
      const picked = list[poolCursor.dodge % list.length];
      setPoolCursor((c) => ({ ...c, dodge: c.dodge + 1 }));
      setActiveChallenge(picked);
      setTimerMaxMs(dodgeLimit * 1000);
      setTimeLeftMs(dodgeLimit * 1000);
      lastTickSecRef.current = dodgeLimit;
    } else {
      sfx.click(hero.soundEnabled);
      const list = encounter.parryPool;
      const picked = list[poolCursor.parry % list.length];
      setPoolCursor((c) => ({ ...c, parry: c.parry + 1 }));
      setActiveChallenge(picked);
      setTimerMaxMs(parryLimit * 1000);
      setTimeLeftMs(parryLimit * 1000);
      lastTickSecRef.current = parryLimit;
    }

    challengeStartMsRef.current = Date.now();
    setPhase('ENEMY_DEFENSE');
  };

  // Apply Player Attack Resolution
  const resolvePlayerAttack = (params: {
    correct: boolean;
    baseMultiplier: number;
    headline: string;
    detailVi: string;
    correctedSentence?: string;
    bonusNote?: string;
    writingEval?: WritingEvalResult;
    writtenSentence?: string;
    transcript?: string;
    forceCrit?: boolean;
    connectorHealTriggered?: boolean;
  }) => {
    if (!activeChallenge) return;

    const isHeavy = activeStance === 'heavy';
    const consumedMana = !isTutorial && params.correct ? consumeArmedLiveMana() : 0;
    const focusSnapshot = focusGauge;
    const stanceSnapshot = currentStanceMods;
    let lockDmgMult = 1 + 0.15 * consumedMana;
    let wardenDmgMult = 1.0;
    let lockBrokeAll = false;
    let matchedSkillLock = false;

    const attackAffixBonus =
      params.correct && !isTutorial
        ? computeActiveAffixBonuses(
            equippedGearList,
            {
              type: 'attack_calc',
              stance: combatStance,
              enemyHpRatio: enemyHp / Math.max(1, encounter.maxHp),
              comboStreak: comboStreak + 1,
              consumedLiveMana: consumedMana,
            },
            affixOverrides
          )
        : null;

    const baseCritChance =
      (isHeavy ? 0.45 : 0.15) +
      (dodgeCritBuff ? 0.15 : 0) +
      stats.perks.writingCritBonus * 0.35 +
      stats.perks.critRateBonus +
      companionPerks.critBonus +
      bossRushEffects.critRateBonus +
      (labMods?.critRateBonus ?? 0) +
      (attackAffixBonus?.critRateBonus ?? 0);
    const rolledCrit =
      params.correct &&
      (params.forceCrit || Math.random() < Math.min(0.95, baseCritChance));

    let nextEnemyHp = enemyHp;
    let nextHeroHp = heroHp;
    let nextStreak = params.correct ? comboStreak + 1 : 0;
    let extraHeadlineNotes = '';
    let tacticalBonusNote = params.bonusNote;
    let nextPhaseAfterAttack: 'ENEMY' | 'PLAYER' = 'ENEMY';
    let liveManaGainAmount = 1 + stanceSnapshot.extraLiveMana;

    if (attackAffixBonus && attackAffixBonus.triggeredLogs.length > 0) {
      pushAffixLogs(attackAffixBonus.triggeredLogs);
      extraHeadlineNotes += ` · ${attackAffixBonus.triggeredLogs.join(' · ')}`;
    }

    if (!isTutorial) {
      applyFocusAdvanceWithAffix(
        activeChallenge.skill,
        params.correct,
        !params.correct && params.baseMultiplier <= 0
      );
    }

    if (params.baseMultiplier > 0) {
      const arcanistHeavyWritingBonus =
        isHeavy && activeChallenge.skill === 'writing'
          ? heroClassSpec.passives.heavyWritingAndVoiceBonus
          : 0;
      const stanceMult = isHeavy
        ? 1.75 *
          (1 +
            arcanistHeavyWritingBonus +
            companionPerks.heavyAndVoiceBonus +
            bossRushEffects.heavyAndVoiceDmgBonus +
            (labMods?.heavyAndVoiceDmgBonus ?? 0))
        : 1.0;
      const critMult = rolledCrit
        ? 1.45 +
          stats.perks.critDamageBonus +
          setBonusSummary.totals.critDamageBonus +
          (labMods?.critDamageBonus ?? 0)
        : 1.0;
      const skillClassMult =
        activeChallenge.skill === 'reading'
          ? 1 + stats.perks.readingDmgBonus
          : activeChallenge.skill === 'listening'
            ? 1 + stats.perks.listeningDmgBonus
            : 1;

      const firstListenTriggered =
        activeChallenge.skill === 'listening' &&
        audioPlayCount <= 1 &&
        towerAug.firstListenDmgBonus > 0;
      const firstListenMult = firstListenTriggered
        ? 1 + towerAug.firstListenDmgBonus
        : 1;

      const comboMult =
        towerAug.comboDmgPerStack > 0
          ? 1 + Math.min(5, comboStreak) * towerAug.comboDmgPerStack
          : 1;

      const scholarStreakMult =
        1 + computeScholarStreakDamageBonus(heroClassSpec.id, nextStreak);

      const breakRes = params.correct
        ? evaluateSkillBreakHit(activeChallenge.skill)
        : {
            breakDmgMult: isEnemyBroken ? 1.5 : 1.0,
            triggeredBreakNow: false,
            consumedBreakTurn: false,
            note: '',
          };
      if (!params.correct && isEnemyBroken) {
        recoverEnemyBreakOnMiss();
      }
      if (params.correct && !isTutorial) {
        if (skillLocks && skillLocks.locksRemaining > 0) {
          const lockRes = resolveSkillLockHit(skillLocks, {
            hitSkill: activeChallenge.skill,
            consumedLiveMana: consumedMana,
          });
          setSkillLocks(lockRes.nextState);
          lockDmgMult = lockRes.liveManaBonusMultiplier;
          matchedSkillLock = lockRes.matchedLock;
          if (lockRes.locksBrokenCount > 0) {
            const lockAffix = computeActiveAffixBonuses(
              equippedGearList,
              { type: 'skill_lock_broken', locksBrokenCount: lockRes.locksBrokenCount },
              affixOverrides
            );
            if (lockAffix.extraLiveMana > 0) {
              liveManaGainAmount += lockAffix.extraLiveMana;
              pushAffixLogs(lockAffix.triggeredLogs);
              extraHeadlineNotes += ` · ${lockAffix.triggeredLogs[0]}`;
            }
          }
          if (consumedMana > 0) {
            extraHeadlineNotes += ` · ✨ Live Mana +${Math.round(consumedMana * 15)}%`;
          }
          if (lockRes.locksBrokenCount > 0 && !lockRes.brokenAll) {
            extraHeadlineNotes += ` · 🔓 Phá ${lockRes.locksBrokenCount} khóa`;
          }
          if (lockRes.brokenAll) {
            lockBrokeAll = true;
            setFlowStanceUnlocked(true);
            nextPhaseAfterAttack = 'PLAYER';
            emitFloatingText('enemy', 'BREAK!', 'break');
            pushBanner('enemy', '⚡ NGẮT CHIÊU! MỞ THẾ DÒNG CHẢY!', 'crit');
            extraHeadlineNotes += ' · ⚡ NGẮT CHIÊU & MỞ THẾ DÒNG CHẢY!';
          }
        }

        if (bossPhase2Rule?.active && bossPhase2Rule.archetype === 'register_warden') {
          const isNuanceOrGrammar =
            isHeavy ||
            challengeMode === 'scramble' ||
            activeChallenge.skill === 'writing' ||
            activeChallenge.packSkillType === 'grammar';
          const wardenRes = resolveRegisterWardenHit(bossPhase2Rule, {
            matchedSkillLock,
            isNuanceOrGrammar,
          });
          setBossPhase2Rule(wardenRes.nextRule);
          wardenDmgMult = wardenRes.damageMultiplier;
          if (wardenRes.barrierBrokenNow) {
            emitFloatingText('enemy', 'BARRIER BREAK!', 'break');
            pushBanner('enemy', '⚖️ VỠ GIÁP SẮC THÁI!', 'crit');
            extraHeadlineNotes += ' · ⚖️ VỠ GIÁP SẮC THÁI!';
          } else if (wardenDmgMult < 1) {
            extraHeadlineNotes += ' · ⚖️ Giáp Sắc Thái -50%';
          }
        }
      }

      if (breakRes.triggeredBreakNow) {
        nextPhaseAfterAttack = 'PLAYER';
      }

      const tacticalOutMult = isTutorial
        ? 1.0
        : focusSnapshot.damageMultiplier *
          stanceSnapshot.damageOut *
          lockDmgMult *
          wardenDmgMult *
          (attackAffixBonus?.damageMultiplier ?? 1.0);

      let dmg = Math.max(
        10,
        Math.round(
          effectiveAtk *
            stanceMult *
            params.baseMultiplier *
            critMult *
            skillClassMult *
            firstListenMult *
            comboMult *
            scholarStreakMult *
            breakRes.breakDmgMult *
            tacticalOutMult
        )
      );

      let shieldNote = breakRes.note;
      if (isDragonBoss && dragonShield > 0) {
        if (isHeavy) {
          setDragonShield((s) => Math.max(0, s - 1));
          shieldNote += ' · PHÁ 1 KHIÊN!';
        } else {
          dmg = Math.max(5, Math.round(dmg * 0.5));
          shieldNote += ' (Khiên giảm 50%)';
        }
      }

      if (firstListenTriggered) {
        extraHeadlineNotes += ' · Thính Giác Tuyệt Đối (+50%)';
      }
      if (shieldNote) {
        extraHeadlineNotes += shieldNote;
      }

      const rawNextHp = Math.max(0, enemyHp - dmg);
      let adjustedNextHp = rawNextHp;
      if (
        !isTutorial &&
        params.correct &&
        bossPhase2Rule?.active &&
        bossPhase2Rule.archetype === 'memory_leech'
      ) {
        const purifyRes = resolveMemoryLeechPurify(
          bossPhase2Rule,
          true,
          encounter.maxHp
        );
        if (purifyRes.purified) {
          setBossPhase2Rule(purifyRes.nextRule);
          adjustedNextHp = Math.max(0, adjustedNextHp - purifyRes.reflectDamage);
          emitFloatingText('enemy', `PURIFY! -${purifyRes.reflectDamage}`, 'crit');
          pushBanner(
            'enemy',
            `✨ THANH TẨY BOM! PHẢN -${purifyRes.reflectDamage} DMG!`,
            'crit'
          );
          extraHeadlineNotes += ` · ✨ Thanh tẩy Bom (-${purifyRes.reflectDamage})`;
          const purifyAffix = computeActiveAffixBonuses(
            equippedGearList,
            { type: 'purify_cursed', heroMaxHp: effectiveMaxHp },
            affixOverrides
          );
          if (purifyAffix.shieldHp > 0) {
            setHeroShield((prev) => prev + purifyAffix.shieldHp);
            pushAffixLogs(purifyAffix.triggeredLogs);
            extraHeadlineNotes += ` · ${purifyAffix.triggeredLogs[0]}`;
          }
        }
      }
      nextEnemyHp =
        isTutorial && tutorialStepIdx < 3 ? Math.max(15, adjustedNextHp) : adjustedNextHp;
      setEnemyHp(nextEnemyHp);
      checkBossEnrageThreshold(nextEnemyHp);

      triggerAnim('hero', 'lunge');
      triggerAnim('enemy', 'shake');
      emitStageVfx(isHeavy ? 'heavy' : 'normal');
      if (rolledCrit || isHeavy || breakRes.consumedBreakTurn) {
        triggerScreenShake('crit');
      }
      pushBanner(
        'enemy',
        rolledCrit
          ? `-${dmg} ${isHeavy ? 'TRỌNG KÍCH CHÍ MẠNG!' : 'CHÍ MẠNG!'}${shieldNote}`
          : `-${dmg} ${isHeavy ? 'TRỌNG KÍCH' : 'ĐÁNH THƯỜNG'}${shieldNote}`,
        rolledCrit || breakRes.consumedBreakTurn ? 'crit' : 'hit'
      );

      if (rolledCrit || isHeavy || breakRes.consumedBreakTurn) {
        playCrit();
        triggerHaptic('crit', hapticsEnabled);
      } else {
        playHit();
        triggerHaptic('hit', hapticsEnabled);
      }
    } else {
      recoverEnemyBreakOnMiss();
      const poisonedHit = Boolean(
        !isTutorial &&
          isInkCorruptorActive &&
          activeChallenge.skill !== 'writing' &&
          selectedOption !== null &&
          selectedOption ===
            pickPoisonedOptionIndex(
              activeChallenge.correctIndex,
              activeChallenge.options.length,
              roundNumber
            )
      );
      const chipDmg = Math.max(
        5,
        Math.round(
          effectiveEnemyAtk *
            0.45 *
            (1 - effectiveMistakeShield) *
            bossRushDamageMult *
            (isTutorial ? 1 : currentStanceMods.damageIn * focusGauge.damageTakenMultiplier) *
            (poisonedHit ? 1.2 : 1.0)
        )
      );
      if (poisonedHit) {
        extraHeadlineNotes += ' · 🖋️ Đáp án nhiễm mực (+20% ST)!';
        emitFloatingText('hero', 'POISON!', 'hero_damage');
      }
      const dmgRes = applyHeroIncomingDamage(
        chipDmg,
        isTutorial ? 20 : 0,
        heroHp
      );
      nextHeroHp = dmgRes.nextHeroHp;
      setHeroHp(nextHeroHp);

      if (dmgRes.negatedBySet) {
        nextStreak = comboStreak;
        extraHeadlineNotes += ' · ⏳ MIỄN NHIỄM SAI (Bộ Đồng Hồ 4/4)!';
        tacticalBonusNote = tacticalBonusNote
          ? `${tacticalBonusNote} · ${dmgRes.noteVi}`
          : dmgRes.noteVi;
      } else {
        triggerAnim('hero', 'shake');
        emitStageVfx('enemy_attack');
        if (dmgRes.hpLost > 0) {
          playDamage();
          triggerHaptic('hurt', hapticsEnabled);
        } else {
          playParry();
          triggerHaptic('parry', hapticsEnabled);
        }
        pushBanner(
          'hero',
          dmgRes.absorbedByShield > 0
            ? dmgRes.hpLost > 0
              ? `-${dmgRes.hpLost} HP (Khiên chặn ${dmgRes.absorbedByShield})`
              : `🛡️ KHIÊN CHẶN ${dmgRes.absorbedByShield} DMG!`
            : `-${dmgRes.hpLost} HP (Hụt đòn)`,
          dmgRes.hpLost > 0 ? 'damage' : 'dodge'
        );
        if (dmgRes.noteVi) {
          tacticalBonusNote = tacticalBonusNote
            ? `${tacticalBonusNote} · ${dmgRes.noteVi}`
            : dmgRes.noteVi;
        }
      }
    }

    const comboHealAmt = computeComboHealAmount();
    if (params.correct && comboHealAmt > 0 && nextStreak % 2 === 0) {
      const healed = Math.min(effectiveMaxHp - nextHeroHp, comboHealAmt);
      if (healed > 0) {
        nextHeroHp += healed;
        setHeroHp(nextHeroHp);
        pushBanner('hero', `+${healed} HP Hồi phục`, 'heal');
      }
    }

    const attackCorrectHealAmt =
      bossRushEffects.healOnCorrectAnswer + (labMods?.healOnCorrect ?? 0);
    if (params.correct && attackCorrectHealAmt > 0) {
      const leech = Math.min(effectiveMaxHp - nextHeroHp, attackCorrectHealAmt);
      if (leech > 0) {
        nextHeroHp += leech;
        setHeroHp(nextHeroHp);
        pushBanner('hero', `+${leech} HP Hấp Huyết`, 'heal');
      }
    }

    if (params.connectorHealTriggered && params.baseMultiplier > 0) {
      const vampHeal = Math.min(
        effectiveMaxHp - nextHeroHp,
        Math.max(8, Math.round(effectiveMaxHp * towerAug.connectorHealPercent))
      );
      if (vampHeal > 0) {
        nextHeroHp += vampHeal;
        setHeroHp(nextHeroHp);
        pushBanner('hero', `+${vampHeal} HP Huyết Mạch Liên Từ!`, 'heal');
        extraHeadlineNotes += ` · Hồi +${vampHeal} HP (Liên từ)`;
      }
    }

    if (params.correct) {
      extraHeadlineNotes += maybeGrantScholarShield(nextStreak);
    }

    setDodgeCritBuff(false);
    maxComboRef.current = Math.max(maxComboRef.current, nextStreak);
    setComboStreak(nextStreak);
    if (params.correct) {
      setUltimateCharge((prev) =>
        Math.min(
          100,
          prev + Math.round(34 * (isTutorial ? 1 : focusSnapshot.rageMultiplier))
        )
      );
      addCompanionRage(isHeavy ? 'heavy' : 'normal');
      if (nextStreak >= 2) {
        sfx.comboUp(hero.soundEnabled, nextStreak);
      }
    }

    if (!isTutorial && nextEnemyHp > 0 && nextHeroHp > 0) {
      const cutTriggered = recordTimeEaterBeatIfActive();
      if (cutTriggered) {
        nextPhaseAfterAttack = 'ENEMY';
        extraHeadlineNotes += ' · ⏳ Đếm Nhịp 4/4 (Cắt lượt)!';
      } else if (lockBrokeAll) {
        nextPhaseAfterAttack = 'PLAYER';
      }
    }

    if (!isTutorial && params.correct) {
      setLiveMana((prev) => gainLiveMana(prev, liveManaGainAmount));
    }

    const updatedHistory: BattleTurnRecord[] = [
      ...turnResults,
      {
        challenge: activeChallenge,
        correct: params.correct,
        actionType: isHeavy ? 'heavy_attack' : 'normal_attack',
        writingEval: params.writingEval,
        writtenSentence: params.writtenSentence,
        responseMs: Math.max(200, Date.now() - challengeStartMsRef.current),
        usedHint: turnHintUsed,
      },
    ];
    setTurnResults(updatedHistory);

    if (
      nextEnemyHp > 0 &&
      nextHeroHp > 0 &&
      maybeTriggerSyntaxWeaver(nextEnemyHp, nextPhaseAfterAttack)
    ) {
      return;
    }

    setTurnFeedback({
      correct: params.correct,
      headline: `${
        rolledCrit ? `${params.headline} · CHÍ MẠNG!` : params.headline
      }${extraHeadlineNotes}`,
      detailVi: params.detailVi,
      correctedSentence: params.correctedSentence,
      bonusNote: tacticalBonusNote,
      transcript: params.transcript,
    });
    setNextPhaseAfterFeedback(nextPhaseAfterAttack);
    setPhase('TURN_FEEDBACK');

    if (nextEnemyHp <= 0) {
      setTimeout(() => finalizeBattle(true, updatedHistory, nextHeroHp), delayMs(900));
    } else if (nextHeroHp <= 0) {
      setTimeout(() => finalizeBattle(false, updatedHistory, nextHeroHp), delayMs(900));
    }
  };

  // Submit Sentence Scramble (Xếp từ thành câu)
  const handleSubmitScramble = () => {
    if (
      phase !== 'PLAYER_CHALLENGE' ||
      challengeMode !== 'scramble' ||
      !scrambleData ||
      outcome
    ) {
      return;
    }

    const chosenWords = scrambleSelectedIds
      .map((id) => scrambleData.scrambledTokens.find((t) => t.id === id)?.word ?? '')
      .filter(Boolean);

    const isCorrect =
      chosenWords.length === scrambleData.expectedWords.length &&
      chosenWords.every(
        (w, i) => w.toLowerCase() === scrambleData.expectedWords[i].toLowerCase()
      );

    if (!isCorrect && activeChallenge) {
      const chosenJoined =
        chosenWords.join(' ') || (lang === 'en' ? '(Empty)' : '(Trống)');
      setLastWrongExplainInput({
        questionPrompt: `Xếp từ thành câu: ${scrambleData.originalSentence}`,
        chosenAnswer: chosenJoined,
        correctAnswer: scrambleData.originalSentence,
        skillType: 'grammar',
        contextSentence: scrambleData.originalSentence,
      });
      setBattleMistakes((prev) => [
        ...prev,
        {
          prompt: `Xếp từ thành câu: ${scrambleData.originalSentence}`,
          focusWord: activeChallenge.focusWord,
          userAnswer: chosenJoined,
          correctAnswer: scrambleData.originalSentence,
          skillType: 'reading',
          meaningVi: activeChallenge.focusMeaningVi,
          exampleEn: activeChallenge.exampleEn,
        },
      ]);
    }

    resolvePlayerAttack({
      correct: isCorrect,
      baseMultiplier: isCorrect ? 1.15 : 0,
      headline: isCorrect
        ? 'Xếp từ thành câu chuẩn xác! (+15% Sát thương)'
        : 'Thứ tự từ chưa chính xác',
      detailVi: scrambleData.explanationVi,
      correctedSentence: scrambleData.originalSentence,
    });
  };

  // Submit Listening Dictation (Nghe điền từ còn thiếu)
  const handleSubmitDictation = (e: React.FormEvent) => {
    e.preventDefault();
    if (
      phase !== 'PLAYER_CHALLENGE' ||
      challengeMode !== 'dictation' ||
      !dictationData ||
      outcome
    ) {
      return;
    }

    const typed = dictationInput.trim().replace(/[^a-zA-Z0-9'-]/g, '');
    if (!typed) return;

    const isCorrect =
      typed.toLowerCase() === dictationData.missingWord.toLowerCase();

    if (!isCorrect && activeChallenge) {
      setLastWrongExplainInput({
        questionPrompt: `Nghe điền từ còn thiếu: "${dictationData.audioText}"`,
        chosenAnswer: typed,
        correctAnswer: dictationData.missingWord,
        skillType: 'listening',
        contextSentence: dictationData.audioText,
      });
      setBattleMistakes((prev) => [
        ...prev,
        {
          prompt: `Nghe điền từ còn thiếu: "${dictationData.audioText}"`,
          focusWord: activeChallenge.focusWord,
          userAnswer: typed,
          correctAnswer: dictationData.missingWord,
          skillType: 'listening',
          meaningVi: activeChallenge.focusMeaningVi,
          exampleEn: activeChallenge.exampleEn,
        },
      ]);
    }

    resolvePlayerAttack({
      correct: isCorrect,
      baseMultiplier: isCorrect ? 1.2 : 0,
      headline: isCorrect
        ? `Nghe điền từ "${dictationData.missingWord}" chính xác! (+20% Sát thương)`
        : `Sai từ còn thiếu · Đáp án đúng: "${dictationData.missingWord}"`,
      detailVi: dictationData.explanationVi,
      transcript: dictationData.audioText,
    });
  };

  // Apply Enemy Defense Resolution (Parry or Dodge, including Timeout!)
  const resolveDefenseTurn = (
    success: boolean,
    timedOut: boolean,
    explanationVi: string,
    rightAnswerText?: string,
    transcript?: string
  ) => {
    if (!activeChallenge || phase !== 'ENEMY_DEFENSE' || outcome) return;

    const isDodge = activeDefense === 'dodge';
    const activeTelegraph =
      !isTutorial && skillLocks ? skillLocks.telegraphType : 'normal';
    const isUnparryableNow = activeTelegraph === 'unparryable';
    const focusSnap = focusGauge;
    const stanceSnap = currentStanceMods;
    let nextEnemyHp = enemyHp;
    let nextHeroHp = heroHp;
    let nextStreak = success ? comboStreak + 1 : 0;
    let defenseExtraNote = '';
    let defenseBonusNote: string | undefined;

    if (!isTutorial) {
      applyFocusAdvanceWithAffix(
        activeChallenge.skill,
        success,
        !success || isUnparryableNow
      );
      if (success) {
        setLiveMana((prev) => gainLiveMana(prev, 1 + stanceSnap.extraLiveMana));
      }
    }

    if (success && isUnparryableNow) {
      const baseIncoming = Math.max(
        8,
        Math.round(
          Math.max(8, (isDodge ? effectiveEnemyAtk * 1.45 : effectiveEnemyAtk) - Math.floor(stats.def * 0.45)) *
            (1 - effectiveMistakeShield) *
            incomingDamageMult
        )
      );
      const attackRes = resolveEnemyAttack({
        baseDamage: baseIncoming,
        telegraphType: 'unparryable',
        parrySuccess: true,
        attemptedParry: true,
        stance: combatStance,
        activeShield: heroShield,
        locksRemaining: skillLocks?.locksRemaining ?? 0,
        totalLocks: skillLocks?.totalLocks ?? 0,
        focusDamageTakenMultiplier: focusSnap.damageTakenMultiplier,
      });
      if (attackRes.shieldAbsorbed > 0) {
        setHeroShield(attackRes.remainingShield);
      }
      const nextHpAfter = Math.max(0, heroHp - attackRes.finalHpDamage);
      nextHeroHp = nextHpAfter;
      setHeroHp(nextHeroHp);
      triggerAnim('enemy', 'lunge');
      triggerAnim('hero', 'shake');
      emitFloatingText('hero', 'UNPARRYABLE!', 'hero_damage');
      pushBanner(
        'hero',
        attackRes.finalHpDamage > 0
          ? `-${attackRes.finalHpDamage} HP (Không thể Parry · Đã giảm ${Math.round(attackRes.locksBrokenRatio * 100)}%)`
          : '🛡️ KHIÊN CHẶN ĐÒN KHÔNG THỂ PARRY!',
        attackRes.finalHpDamage > 0 ? 'damage' : 'dodge'
      );
      defenseExtraNote += ` · ⚠️ Không thể Parry (giảm theo khóa đã phá)`;
    } else if (success) {
      if (isDodge) {
        setDodgeCritBuff(true);
        triggerAnim('hero', 'dodge');
        triggerAnim('enemy', 'lunge');
        emitStageVfx('enemy_dodged');
        pushBanner('hero', 'NÉ ĐÒN HOÀN HẢO! (+15% CHÍ MẠNG)', 'dodge');
        playParry();
        triggerHaptic('parry', hapticsEnabled);

        if (isTutorial && tutorialStepIdx >= 3) {
          nextEnemyHp = 0;
          setEnemyHp(0);
        }
      } else {
        if (!isTutorial && stanceSnap.parryShieldBonus) {
          const parryRes = resolveEnemyAttack({
            baseDamage: effectiveEnemyAtk,
            telegraphType: 'normal',
            parrySuccess: true,
            stance: combatStance,
            activeShield: heroShield,
            locksRemaining: skillLocks?.locksRemaining ?? 0,
            totalLocks: skillLocks?.totalLocks ?? 0,
            focusDamageTakenMultiplier: focusSnap.damageTakenMultiplier,
          });
          if (parryRes.grantedParryShield > 0) {
            setHeroShield((prev) => prev + parryRes.grantedParryShield);
            emitFloatingText('hero', `+${parryRes.grantedParryShield} SHIELD`, 'shield');
            defenseExtraNote += ` · 🛡️ +${parryRes.grantedParryShield} Khiên Thế Thủ`;
          }
        }
        const scholarStreakMult =
          1 + computeScholarStreakDamageBonus(heroClassSpec.id, nextStreak);
        const breakRes = evaluateSkillBreakHit(activeChallenge.skill);
        const guardRiposteAffix = !isTutorial
          ? computeActiveAffixBonuses(
              equippedGearList,
              { type: 'guard_parry', stance: combatStance },
              affixOverrides
            )
          : null;
        if (guardRiposteAffix && guardRiposteAffix.burnTurns > 0) {
          setEnemyBurnTurns((prev) => Math.max(prev, guardRiposteAffix.burnTurns));
          pushAffixLogs(guardRiposteAffix.triggeredLogs);
          defenseExtraNote += ` · ${guardRiposteAffix.triggeredLogs[0]}`;
        }
        const counterDmg = Math.max(
          12,
          Math.round(
            effectiveAtk *
              0.8 *
              (1 + stats.perks.listeningDmgBonus) *
              (1 +
                towerAug.parryCounterBonus +
                heroClassSpec.passives.parryCounterBonus +
                (guardRiposteAffix?.riposteDamageBonus ?? 0)) *
              scholarStreakMult *
              breakRes.breakDmgMult
          )
        );
        const rawNext = Math.max(0, enemyHp - counterDmg);
        nextEnemyHp =
          isTutorial && tutorialStepIdx < 3 ? Math.max(15, rawNext) : rawNext;
        setEnemyHp(nextEnemyHp);
        checkBossEnrageThreshold(nextEnemyHp);
        triggerAnim('hero', 'lunge');
        triggerAnim('enemy', 'shake');
        emitStageVfx('enemy_parried');
        pushBanner(
          'enemy',
          `-${counterDmg} PARRY PHẢN CÔNG!${breakRes.note}`,
          breakRes.triggeredBreakNow || breakRes.consumedBreakTurn
            ? 'crit'
            : 'parry'
        );
        if (!breakRes.triggeredBreakNow) {
          playParry();
          triggerHaptic('parry', hapticsEnabled);
        }
        defenseExtraNote += breakRes.note;
        if (companionPerks.parryHeal > 0) {
          const healed = Math.min(
            effectiveMaxHp - nextHeroHp,
            companionPerks.parryHeal
          );
          if (healed > 0) {
            nextHeroHp += healed;
            setHeroHp(nextHeroHp);
            pushBanner(
              'hero',
              `+${healed} HP (${activeGachaCompanion?.nameVi ?? 'Parry'})`,
              'heal'
            );
          }
        }
      }

      const comboHealAmt = computeComboHealAmount();
      if (comboHealAmt > 0 && nextStreak % 2 === 0) {
        const healed = Math.min(effectiveMaxHp - nextHeroHp, comboHealAmt);
        if (healed > 0) {
          nextHeroHp += healed;
          setHeroHp(nextHeroHp);
          pushBanner('hero', `+${healed} HP Hồi phục`, 'heal');
        }
      }

      const defCorrectHealAmt =
        bossRushEffects.healOnCorrectAnswer + (labMods?.healOnCorrect ?? 0);
      if (defCorrectHealAmt > 0) {
        const leech = Math.min(effectiveMaxHp - nextHeroHp, defCorrectHealAmt);
        if (leech > 0) {
          nextHeroHp += leech;
          setHeroHp(nextHeroHp);
          pushBanner('hero', `+${leech} HP Hấp Huyết`, 'heal');
        }
      }

      defenseExtraNote += maybeGrantScholarShield(nextStreak);
    } else if (enemyBlindTurns > 0) {
      setEnemyBlindTurns((b) => Math.max(0, b - 1));
      playParry();
      emitFloatingText('enemy', 'BLIND MISS!', 'parry');
      pushBanner('hero', '✨ Địch bị Mù — Đòn đánh trượt (0 DMG)!', 'dodge');
      defenseExtraNote += ' · ✨ Địch bị Mù nên đánh trượt (0 DMG)';
      nextHeroHp = heroHp;
    } else {
      const rawEnemyAtk = isDodge ? effectiveEnemyAtk * 1.65 : effectiveEnemyAtk;
      const baseMitigated = Math.max(
        6,
        Math.round(
          Math.max(8, rawEnemyAtk - Math.floor(stats.def * 0.45)) *
            (1 - effectiveMistakeShield) *
            incomingDamageMult
        )
      );
      const tacticMitigated = !isTutorial
        ? resolveEnemyAttack({
            baseDamage: baseMitigated,
            telegraphType: activeTelegraph,
            parrySuccess: false,
            attemptedParry: true,
            stance: combatStance,
            activeShield: 0,
            locksRemaining: skillLocks?.locksRemaining ?? 0,
            totalLocks: skillLocks?.totalLocks ?? 0,
            focusDamageTakenMultiplier: focusSnap.damageTakenMultiplier,
          })
        : null;
      const mitigated = tacticMitigated
        ? Math.max(6, tacticMitigated.mitigatedDamageBeforeShield)
        : baseMitigated;
      if (tacticMitigated?.exposed) {
        emitFloatingText('hero', 'EXPOSED!', 'hero_damage');
        defenseExtraNote += ' · Sơ hở (+15% ST)';
      }
      const dmgRes = applyHeroIncomingDamage(
        mitigated,
        isTutorial ? 15 : 0,
        heroHp
      );
      nextHeroHp = dmgRes.nextHeroHp;
      setHeroHp(nextHeroHp);

      if (dmgRes.negatedBySet) {
        nextStreak = comboStreak;
        defenseExtraNote += ' · ⏳ MIỄN NHIỄM SAI (Bộ Đồng Hồ 4/4)!';
        defenseBonusNote = dmgRes.noteVi;
      } else {
        triggerAnim('enemy', 'lunge');
        triggerAnim('hero', 'shake');
        emitStageVfx(
          isDodge
            ? isBoss
              ? 'enemy_boss_skill'
              : 'enemy_heavy'
            : 'enemy_attack'
        );
        if (isDodge && dmgRes.hpLost > 0) {
          triggerScreenShake('heavy');
        }
        if (dmgRes.hpLost > 0) {
          playDamage();
          triggerHaptic('hurt', hapticsEnabled);
        } else {
          playParry();
          triggerHaptic('parry', hapticsEnabled);
        }
        pushBanner(
          'hero',
          dmgRes.absorbedByShield > 0
            ? dmgRes.hpLost > 0
              ? `-${dmgRes.hpLost} HP (Khiên chặn ${dmgRes.absorbedByShield})`
              : `🛡️ KHIÊN CHẶN ${dmgRes.absorbedByShield} DMG!`
            : `-${dmgRes.hpLost} HP ${
                timedOut ? '(HẾT GIỜ!)' : isDodge ? '(TRỌNG KÍCH!)' : ''
              }`,
          dmgRes.hpLost > 0 ? 'damage' : 'dodge'
        );
        if (dmgRes.noteVi) {
          defenseBonusNote = dmgRes.noteVi;
        }
      }

      if (isTutorial && tutorialStepIdx >= 3) {
        nextEnemyHp = 0;
        setEnemyHp(0);
      }
    }

    maxComboRef.current = Math.max(maxComboRef.current, nextStreak);
    setComboStreak(nextStreak);
    if (success) {
      setUltimateCharge((prev) => Math.min(100, prev + 34));
      addCompanionRage(isDodge ? 'dodge' : 'parry');
      if (nextStreak >= 2) {
        sfx.comboUp(hero.soundEnabled, nextStreak);
      }
    }

    const updatedHistory: BattleTurnRecord[] = [
      ...turnResults,
      {
        challenge: activeChallenge,
        correct: success,
        actionType: isDodge ? 'dodge' : 'parry',
        responseMs: Math.max(200, Date.now() - challengeStartMsRef.current),
        usedHint: turnHintUsed,
      },
    ];
    setTurnResults(updatedHistory);

    if (
      nextEnemyHp > 0 &&
      nextHeroHp > 0 &&
      maybeTriggerSyntaxWeaver(nextEnemyHp, 'PLAYER')
    ) {
      return;
    }

    const headline = `${
      success
        ? isDodge
          ? 'NÉ TRỌNG KÍCH HOÀN HẢO! (+15% Chí Mạng lượt kế tiếp)'
          : 'PARRY THÀNH CÔNG! Chặn 100% sát thương & phản công!'
        : timedOut
          ? `HẾT GIỜ ${isDodge ? 'NÉ ĐÒN' : 'PARRY'}! · Đáp án đúng: "${rightAnswerText ?? ''}"`
          : `${
              isDodge ? 'Né Trọng Kích thất bại' : 'Parry hụt'
            } · Đáp án đúng: "${rightAnswerText ?? ''}"`
    }${defenseExtraNote}`;

    setTurnFeedback({
      correct: success,
      headline,
      detailVi: explanationVi,
      bonusNote: defenseBonusNote,
      transcript,
    });
    setNextPhaseAfterFeedback('PLAYER');
    setPhase('TURN_FEEDBACK');

    if (nextEnemyHp <= 0) {
      setTimeout(() => finalizeBattle(true, updatedHistory, nextHeroHp), delayMs(950));
    } else if (nextHeroHp <= 0) {
      setTimeout(() => finalizeBattle(false, updatedHistory, nextHeroHp), delayMs(950));
    }
  };

  // Live Countdown Timer for Parry & Dodge
  useEffect(() => {
    if (phase !== 'ENEMY_DEFENSE' || outcome || !activeChallenge) return;
    if (audioLoading) return;

    const interval = window.setInterval(() => {
      setTimeLeftMs((prev) => {
        const next = Math.max(0, prev - 100);
        const secCeil = Math.ceil(next / 1000);
        if (secCeil <= 3 && secCeil > 0 && secCeil !== lastTickSecRef.current) {
          lastTickSecRef.current = secCeil;
          sfx.timerTick(hero.soundEnabled, secCeil <= 2);
        }
        return next;
      });
    }, 100);

    return () => window.clearInterval(interval);
  }, [phase, outcome, activeChallenge, audioLoading, hero.soundEnabled]);

  useEffect(() => {
    if (phase !== 'ENEMY_DEFENSE' || timeLeftMs > 0 || !activeChallenge || outcome)
      return;
    if (activeChallenge.skill === 'writing') return;

    const rightAnswer = activeChallenge.options[activeChallenge.correctIndex];
    setLastWrongExplainInput({
      questionPrompt: activeChallenge.question,
      chosenAnswer: lang === 'en' ? '(Timed out)' : '(Hết giờ)',
      correctAnswer: rightAnswer,
      skillType: activeChallenge.skill === 'listening' ? 'listening' : 'reading',
      contextSentence:
        activeChallenge.skill === 'reading'
          ? activeChallenge.passage
          : activeChallenge.audioText,
    });
    setBattleMistakes((prev) => [
      ...prev,
      {
        prompt: activeChallenge.question,
        focusWord: activeChallenge.focusWord,
        userAnswer: '(Hết giờ)',
        correctAnswer: rightAnswer,
        skillType: activeDefense === 'dodge' ? 'dodge' : 'parry',
        meaningVi: activeChallenge.focusMeaningVi,
        exampleEn: activeChallenge.exampleEn,
      },
    ]);
    resolveDefenseTurn(
      false,
      true,
      activeChallenge.explanationVi,
      rightAnswer,
      activeChallenge.skill === 'listening' ? activeChallenge.audioText : undefined
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [timeLeftMs, phase]);

  // Handle Multiple Choice selection (Reading & Listening)
  const handleSelectChoice = (idx: number) => {
    if (
      (phase !== 'PLAYER_CHALLENGE' && phase !== 'ENEMY_DEFENSE') ||
      !activeChallenge ||
      activeChallenge.skill === 'writing' ||
      outcome
    ) {
      return;
    }

    setSelectedOption(idx);
    const isCorrect = idx === activeChallenge.correctIndex;
    const rightAnswer = activeChallenge.options[activeChallenge.correctIndex];
    const transcript =
      activeChallenge.skill === 'listening' ? activeChallenge.audioText : undefined;

    if (!isCorrect) {
      const chosenOpt = activeChallenge.options[idx] ?? '(?)';
      setLastWrongExplainInput({
        questionPrompt: activeChallenge.question,
        chosenAnswer: chosenOpt,
        correctAnswer: rightAnswer,
        skillType: activeChallenge.skill === 'listening' ? 'listening' : 'reading',
        contextSentence:
          activeChallenge.skill === 'reading'
            ? activeChallenge.passage
            : activeChallenge.audioText,
      });
      setBattleMistakes((prev) => [
        ...prev,
        {
          prompt: activeChallenge.question,
          focusWord: activeChallenge.focusWord,
          userAnswer: activeChallenge.options[idx] ?? '',
          correctAnswer: rightAnswer,
          skillType:
            phase === 'ENEMY_DEFENSE'
              ? activeDefense === 'dodge'
                ? 'dodge'
                : 'parry'
              : activeChallenge.skill,
          meaningVi: activeChallenge.focusMeaningVi,
          exampleEn: activeChallenge.exampleEn,
        },
      ]);
    }

    if (phase === 'ENEMY_DEFENSE') {
      resolveDefenseTurn(
        isCorrect,
        false,
        activeChallenge.explanationVi,
        rightAnswer,
        transcript
      );
    } else {
      resolvePlayerAttack({
        correct: isCorrect,
        baseMultiplier: isCorrect ? 1.0 : 0,
        headline: isCorrect
          ? activeStance === 'heavy'
            ? 'Trọng Kích trúng đích!'
            : 'Đòn Đánh Thường chuẩn xác!'
          : `Đòn đánh bị trượt · Đáp án đúng: "${rightAnswer}"`,
        detailVi: activeChallenge.explanationVi,
        transcript,
      });
    }
  };

  // Play multi-language audio (EN / JA / ZH)
  const handlePlayPackAudio = async (rawText: string, useSlow = false) => {
    const text = String(rawText || '').trim();
    if (!text) return;
    setAudioError(null);
    setSlowMode(useSlow);
    setAudioPlayCount((c) => c + 1);

    const locale = activeChallenge?.speechLocale ?? battleSpeechLocale;
    const speedRate = useSlow
      ? isChronosBoss
        ? 0.95
        : 0.75
      : isChronosBoss
        ? 1.25
        : 1.0;

    const speakWithBrowser = () => {
      const started = speakWithBrowserTts(text, {
        locale,
        rate: speedRate,
        onStart: () => {
          setIsPlayingAudio(true);
          setAudioPlayedOnce(true);
          bgm.duck(true);
        },
        onEnd: () => {
          setIsPlayingAudio(false);
          bgm.duck(false);
        },
        onError: () => {
          setIsPlayingAudio(false);
          bgm.duck(false);
        },
      });
      if (!started) {
        setAudioError('Trình duyệt không hỗ trợ đọc âm thanh.');
        bgm.duck(false);
      }
    };

    const voiceName =
      activeChallenge && activeChallenge.skill === 'listening'
        ? activeChallenge.voiceName || 'Kore'
        : 'Kore';
    const cacheKey = `${voiceName}::${locale}::${text}`;

    try {
      let base64 = clientTtsCache.get(cacheKey);
      if (!base64) {
        setAudioLoading(true);
        const res = await fetch(apiUrl('/api/audio/tts'), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            text,
            voiceName,
            lang: locale,
          }),
        });
        const data = await res.json();
        if (!res.ok || !data.audioBase64) {
          throw new Error('fallback');
        }
        base64 = data.audioBase64 as string;
        clientTtsCache.set(cacheKey, base64);
      }

      if (audioRef.current) {
        audioRef.current.pause();
      }
      const voiceVolume = getEffectiveVoiceVolume();
      if (voiceVolume <= 0) {
        setIsPlayingAudio(false);
        setAudioPlayedOnce(true);
        bgm.duck(false);
        return;
      }
      const audio = new Audio(`data:audio/wav;base64,${base64}`);
      audio.playbackRate = speedRate;
      audio.volume = voiceVolume;
      audioRef.current = audio;

      audio.onplay = () => {
        setIsPlayingAudio(true);
        setAudioPlayedOnce(true);
        bgm.duck(true);
      };
      audio.onended = () => {
        setIsPlayingAudio(false);
        bgm.duck(false);
      };
      audio.onerror = () => speakWithBrowser();

      await audio.play();
    } catch {
      speakWithBrowser();
    } finally {
      setAudioLoading(false);
    }
  };

  // Play Audio for Listening Challenges
  const handlePlayListeningAudio = async (useSlow: boolean) => {
    if (!activeChallenge || activeChallenge.skill !== 'listening') return;
    await handlePlayPackAudio(activeChallenge.audioText, useSlow);
  };

  // Submit AI Writing Heavy Spell
  const handleSubmitWriting = async (e: React.FormEvent) => {
    e.preventDefault();
    if (
      phase !== 'PLAYER_CHALLENGE' ||
      !activeChallenge ||
      activeChallenge.skill !== 'writing' ||
      evaluatingWriting ||
      outcome
    ) {
      return;
    }

    const trimmed = writtenText.trim();
    if (trimmed.length < 3) {
      setWritingError('Hãy nhập một câu tiếng Anh hoàn chỉnh trước khi tung chiêu.');
      return;
    }

    setEvaluatingWriting(true);
    setWritingError(null);

    try {
      const res = await fetch(apiUrl('/api/combat/evaluate-writing'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sentence: trimmed,
          promptContext: activeChallenge.promptVi,
          targetKeywords: activeChallenge.targetKeywords,
          cefrLevel: encounter.cefrLevel,
          monsterName: encounter.nameVi,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Không thể chấm câu qua Gemini AI.');
      }

      const rawEval = data as WritingEvalResult;
      const dragonBoosted = dragonBuffActive;
      const boostedScore = dragonBoosted
        ? Math.min(100, rawEval.score + 15)
        : rawEval.score;
      const evalRes: WritingEvalResult = {
        ...rawEval,
        score: boostedScore,
        verdict:
          boostedScore >= towerAug.writingAutoCritThreshold
            ? 'CRITICAL'
            : boostedScore >= 65
              ? 'HIT'
              : boostedScore >= 40
                ? 'GRAZE'
                : 'MISS',
        bonusNote: dragonBoosted
          ? `${rawEval.bonusNote ? `${rawEval.bonusNote} · ` : ''}Rồng Mực (+15 điểm AI & +25% DMG)`
          : rawEval.bonusNote,
      };
      if (dragonBoosted) {
        setDragonBuffActive(false);
      }
      const gearWriteMult =
        1 + stats.perks.writingCritBonus + (dragonBoosted ? 0.25 : 0);
      const connectorHealTriggered =
        towerAug.connectorHealPercent > 0 && hasEnglishConnector(trimmed);
      const isCritVerdict =
        evalRes.verdict === 'CRITICAL' ||
        evalRes.score >= towerAug.writingAutoCritThreshold;

      if (isCritVerdict) {
        resolvePlayerAttack({
          correct: true,
          baseMultiplier: 1.25 * gearWriteMult,
          forceCrit: true,
          connectorHealTriggered,
          headline: `Tuyệt kỹ Viết hoàn hảo! · Điểm AI: ${evalRes.score}/100`,
          detailVi: evalRes.feedbackVi,
          correctedSentence: evalRes.correctedSentence,
          bonusNote: evalRes.bonusNote,
          writingEval: evalRes,
          writtenSentence: trimmed,
        });
      } else if (evalRes.verdict === 'HIT') {
        resolvePlayerAttack({
          correct: true,
          baseMultiplier: 1.0 * gearWriteMult,
          connectorHealTriggered,
          headline: `Viết câu chuẩn xác! · Điểm AI: ${evalRes.score}/100`,
          detailVi: evalRes.feedbackVi,
          correctedSentence: evalRes.correctedSentence,
          bonusNote: evalRes.bonusNote,
          writingEval: evalRes,
          writtenSentence: trimmed,
        });
      } else if (evalRes.verdict === 'GRAZE') {
        const expectedSentence =
          evalRes.correctedSentence || activeChallenge.sampleAnswer;
        setLastWrongExplainInput({
          questionPrompt: activeChallenge.promptVi,
          chosenAnswer: trimmed,
          correctAnswer: expectedSentence,
          skillType: 'writing',
          contextSentence: activeChallenge.exampleEn,
        });
        setBattleMistakes((prev) => [
          ...prev,
          {
            prompt: activeChallenge.promptVi,
            focusWord: activeChallenge.focusWord,
            userAnswer: trimmed,
            correctAnswer: expectedSentence,
            skillType: 'writing',
            meaningVi: activeChallenge.focusMeaningVi,
            exampleEn: activeChallenge.exampleEn,
          },
        ]);
        resolvePlayerAttack({
          correct: false,
          baseMultiplier: 0.45 * gearWriteMult,
          connectorHealTriggered,
          headline: `Sát thương sượt · Điểm AI: ${evalRes.score}/100`,
          detailVi: evalRes.feedbackVi,
          correctedSentence: evalRes.correctedSentence,
          bonusNote: evalRes.grammarIssues.join(' · '),
          writingEval: evalRes,
          writtenSentence: trimmed,
        });
      } else {
        const expectedSentence =
          evalRes.correctedSentence || activeChallenge.sampleAnswer;
        setLastWrongExplainInput({
          questionPrompt: activeChallenge.promptVi,
          chosenAnswer: trimmed,
          correctAnswer: expectedSentence,
          skillType: 'writing',
          contextSentence: activeChallenge.exampleEn,
        });
        setBattleMistakes((prev) => [
          ...prev,
          {
            prompt: activeChallenge.promptVi,
            focusWord: activeChallenge.focusWord,
            userAnswer: trimmed,
            correctAnswer: expectedSentence,
            skillType: 'writing',
            meaningVi: activeChallenge.focusMeaningVi,
            exampleEn: activeChallenge.exampleEn,
          },
        ]);
        resolvePlayerAttack({
          correct: false,
          baseMultiplier: 0,
          headline: `Phép thuật hụt đích · Điểm AI: ${evalRes.score}/100`,
          detailVi: evalRes.feedbackVi,
          correctedSentence: evalRes.correctedSentence,
          bonusNote: evalRes.grammarIssues.join(' · '),
          writingEval: evalRes,
          writtenSentence: trimmed,
        });
      }
    } catch (err: unknown) {
      setWritingError(
        err instanceof Error ? err.message : 'Lỗi kết nối khi chấm câu Viết.'
      );
    } finally {
      setEvaluatingWriting(false);
    }
  };

  // Gọi AI Giải Thích Tại Sao? theo yêu cầu người chơi (không tự gọi, có dự phòng client cho bản tĩnh/itch.io)
  const resolveEffectiveExplainInput = (): MistakeExplainInput | null => {
    if (lastWrongExplainInput) return lastWrongExplainInput;
    if (!activeChallenge) return null;
    if (activeChallenge.skill === 'writing') {
      return {
        questionPrompt: activeChallenge.promptVi,
        chosenAnswer:
          writtenText.trim() || (lang === 'en' ? '(Incomplete)' : '(Chưa hoàn chỉnh)'),
        correctAnswer:
          turnFeedback?.correctedSentence || activeChallenge.sampleAnswer,
        skillType: 'writing',
        contextSentence: activeChallenge.exampleEn,
      };
    }
    const chosenText =
      selectedOption !== null && activeChallenge.options[selectedOption]
        ? activeChallenge.options[selectedOption]
        : lang === 'en'
          ? '(No answer)'
          : '(Chưa chọn)';
    return {
      questionPrompt: activeChallenge.question,
      chosenAnswer: chosenText,
      correctAnswer:
        activeChallenge.options[activeChallenge.correctIndex] ||
        activeChallenge.focusWord,
      skillType: activeChallenge.skill === 'listening' ? 'listening' : 'reading',
      contextSentence:
        activeChallenge.skill === 'reading'
          ? activeChallenge.passage
          : activeChallenge.audioText,
    };
  };

  const handleExplainWhyMistake = async () => {
    if (mistakeExplainLoading) return;
    playClick();

    if (mistakeExplainResult) {
      setMistakeExplainOpen((prev) => !prev);
      return;
    }

    const baseInput = resolveEffectiveExplainInput();
    if (!baseInput) return;

    const payload: MistakeExplainInput = {
      questionPrompt: baseInput.questionPrompt.trim().slice(0, 600),
      chosenAnswer: baseInput.chosenAnswer.trim().slice(0, 300),
      correctAnswer: baseInput.correctAnswer.trim().slice(0, 300),
      skillType: baseInput.skillType,
      contextSentence: baseInput.contextSentence?.trim().slice(0, 500),
      uiLanguage: lang,
      targetLanguage: battleTargetLanguage,
    };

    setMistakeExplainLoading(true);
    setMistakeExplainOpen(true);

    try {
      const res = await fetch(apiUrl('/api/battle/explain-mistake'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const contentType = res.headers.get('content-type') || '';
      if (!res.ok || !contentType.includes('application/json')) {
        throw new Error('offline_or_static_host');
      }
      const data = (await res.json()) as Partial<MistakeExplainResult>;
      if (
        typeof data?.whyWrong === 'string' &&
        data.whyWrong.trim().length > 0 &&
        typeof data?.grammarRule === 'string' &&
        typeof data?.contrastTip === 'string'
      ) {
        setMistakeExplainResult({
          whyWrong: data.whyWrong,
          grammarRule: data.grammarRule,
          contrastTip: data.contrastTip,
          examples: Array.isArray(data.examples) ? data.examples : [],
          source: data.source === 'gemini' ? 'gemini' : 'fallback',
        });
      } else {
        setMistakeExplainResult(buildLocalMistakeExplanation(payload));
      }
    } catch {
      // Bản tĩnh (itch.io) hoặc mất kết nối backend -> phân tích dự phòng mượt ngay phía client
      setMistakeExplainResult(buildLocalMistakeExplanation(payload));
    } finally {
      setMistakeExplainLoading(false);
    }
  };

  // Continue from Feedback to Enemy Defense or Back to Player Action Selection
  const handleContinueAfterFeedback = () => {
    if (outcome) return;
    playClick();

    if (isTutorial) {
      const nextStep = tutorialStepIdx + 1;
      setTutorialStepIdx(nextStep);
      if (nextStep === 1) {
        startEnemyDefensePhase('parry');
        return;
      }
      if (nextStep === 2) {
        setNextEnemyIntent('dodge');
        resetChallengeInputs();
        setActiveChallenge(null);
        setPhase('PLAYER_SELECT');
        return;
      }
      if (nextStep === 3) {
        startEnemyDefensePhase('dodge');
        return;
      }
    }

    if (nextPhaseAfterFeedback === 'ENEMY') {
      if (enemyStunnedByCompanion) {
        setEnemyStunnedByCompanion(false);
        playParry();
        pushBanner('enemy', '🦉 CHOÁNG 1 LƯỢT · BỎ QUA ĐÒN ĐỊCH!', 'parry');
        const nextRound = roundNumber + 1;
        setRoundNumber(nextRound);
        setVoiceChantCooldown((cd) => Math.max(0, cd - 1));
        resetChallengeInputs();
        setActiveChallenge(null);
        setPhase('PLAYER_SELECT');
        return;
      }
      startEnemyDefensePhase(nextEnemyIntent);
    } else {
      const nextRound = roundNumber + 1;
      setRoundNumber(nextRound);
      setStanceSwitchedThisTurn(false);
      setVoiceChantCooldown((cd) => Math.max(0, cd - 1));
      setWeaponCooldown((cd) => Math.max(0, cd - 1));
      setTelegraphRevealedTurns((t) => Math.max(0, t - 1));

      if (!isTutorial && enemyBurnTurns > 0 && enemyHp > 0) {
        const burnDmg = Math.max(6, Math.round(effectiveAtk * 0.2));
        const burnedHp = Math.max(0, enemyHp - burnDmg);
        setEnemyHp(burnedHp);
        setEnemyBurnTurns((t) => Math.max(0, t - 1));
        emitFloatingText('enemy', `BURN -${burnDmg}`, 'crit');
        pushBanner('enemy', `🔥 ĐỐT CHÁY: -${burnDmg} HP`, 'hit');
        if (burnedHp <= 0) {
          setTimeout(() => finalizeBattle(true, turnResults, heroHp), delayMs(600));
          return;
        }
      }

      if (!isTutorial && skillLocks) {
        const tickRes = tickBossSkillLockCountdown(skillLocks);
        if (tickRes.shouldCastNow || (skillLocks.locksRemaining === 0 && tickRes.nextState.stunnedTurns === 0)) {
          skillLockCycleRef.current += 1;
          setSkillLocks(
            createBossSkillLocks(
              encounter.recommendedLevel || encounter.stageNumber || 1,
              bossEnraged ? 2 : 1,
              encounterSkillPool,
              skillLockCycleRef.current
            )
          );
        } else {
          setSkillLocks(tickRes.nextState);
        }
      }

      if (!isTutorial && bossPhase2Rule?.active) {
        if (bossPhase2Rule.archetype === 'ink_corruptor') {
          setBossPhase2Rule(tickInkCorruptorTurn(bossPhase2Rule));
        } else if (bossPhase2Rule.archetype === 'memory_leech') {
          const fuseRes = tickMemoryLeechFuse(bossPhase2Rule, effectiveMaxHp);
          setBossPhase2Rule(fuseRes.nextRule);
          if (fuseRes.exploded) {
            const dmgRes = applyHeroIncomingDamage(fuseRes.explosionDamage, 0, heroHp);
            setHeroHp(dmgRes.nextHeroHp);
            emitFloatingText('hero', `BOMB! -${dmgRes.hpLost}`, 'hero_damage');
            pushBanner('hero', `💥 BOM KÝ ỨC NỔ! -${dmgRes.hpLost} HP`, 'damage');
            playDamage();
            if (dmgRes.nextHeroHp <= 0) {
              setTimeout(() => finalizeBattle(false, turnResults, 0), delayMs(600));
              return;
            }
          }
        }
      }

      if (isDragonBoss && nextRound % 3 === 0) {
        setDragonShield((s) => Math.min(2, s + 1));
        pushBanner('enemy', '+1 KHIÊN HẮC DIỆN!', 'parry');
      }
      const heavyChance =
        encounter.kind === 'boss' ? 0.52 : encounter.kind === 'elite' ? 0.45 : 0.35;
      const willHeavy = nextRound % 2 === 0 ? true : Math.random() < heavyChance;
      setNextEnemyIntent(willHeavy ? 'dodge' : 'parry');
      resetChallengeInputs();
      setActiveChallenge(null);
      setPhase('PLAYER_SELECT');
    }
  };

  // Render đoạn văn Đọc hiểu cho phép chạm vào từng từ tiếng Anh để tra nghĩa
  const renderInteractivePassage = (passage: string, clue: string) => {
    const clueLower = clueRevealed && clue ? clue.toLowerCase() : '';
    const tokens = passage.split(/(\s+)/);

    return tokens.map((part, idx) => {
      if (/^\s+$/.test(part)) return part;
      const cleanWord = part.replace(/[^a-zA-Z'-]/g, '');
      const isClue =
        clueLower.length > 0 &&
        cleanWord.length > 0 &&
        clueLower.includes(cleanWord.toLowerCase());
      const isSelectedLookup =
        lookupResult &&
        cleanWord.length > 0 &&
        lookupResult.word.toLowerCase() === cleanWord.toLowerCase();

      if (cleanWord.length < 2) {
        return <span key={idx}>{part}</span>;
      }

      const isInkBlurredWord =
        isInkCorruptorActive &&
        activeChallenge?.focusWord &&
        cleanWord.toLowerCase() === activeChallenge.focusWord.toLowerCase();

      return (
        <span
          key={idx}
          onClick={() => handleLookupWordClick(cleanWord, passage)}
          title={`Bấm để tra nghĩa từ "${cleanWord}"`}
          className={`cursor-pointer rounded px-0.5 transition-colors hover:bg-amber-400/25 hover:text-amber-200 ${
            isSelectedLookup
              ? 'bg-sky-500/35 text-sky-200 border-b border-sky-400'
              : isClue
                ? 'bg-amber-400/30 text-amber-200 border-b border-amber-400'
                : isInkBlurredWord
                  ? 'bg-violet-950/75 text-violet-200 border-b border-violet-400'
                  : ''
          }`}
        >
          {isInkBlurredWord ? applyInkBlurToWord(part) : part}
        </span>
      );
    });
  };

  const heroHpPct = Math.max(0, Math.min(100, (heroHp / effectiveMaxHp) * 100));
  const heroShieldPct = Math.max(
    0,
    Math.min(100, (heroShield / effectiveMaxHp) * 100)
  );
  const liveScholarBonusPct = Math.round(
    computeScholarStreakDamageBonus(heroClassSpec.id, comboStreak) * 100
  );
  const enemyHpPct = Math.max(0, Math.min(100, (enemyHp / encounter.maxHp) * 100));
  const timerPct =
    timerMaxMs > 0 ? Math.max(0, Math.min(100, (timeLeftMs / timerMaxMs) * 100)) : 0;

  const isDefense = phase === 'ENEMY_DEFENSE';
  const normalLockedByTutorial =
    isTutorial && activeTutorialGuide?.mode === 'player_normal'
      ? false
      : isTutorial && activeTutorialGuide?.mode === 'player_heavy';
  const heavyLockedByTutorial =
    isTutorial && activeTutorialGuide?.mode === 'player_normal';

  const hasMultipleChoiceActive = Boolean(
    (phase === 'PLAYER_CHALLENGE' || phase === 'ENEMY_DEFENSE') &&
      challengeMode === 'standard' &&
      activeChallenge &&
      activeChallenge.skill !== 'writing'
  );

  // Intrinsic Language Weapon Handlers (Wave 37)
  const isCjkWeaponMode =
    battleTargetLanguage === 'ja' || battleTargetLanguage === 'zh';

  const handleOpenLanguageWeapon = async () => {
    if (
      phase !== 'PLAYER_SELECT' ||
      outcome ||
      !bossIntroDone ||
      isTutorial ||
      weaponCooldown > 0
    ) {
      return;
    }
    playClick();
    setWeaponLoading(true);
    setWeaponFocusIdx(0);
    setPhase('LANGUAGE_WEAPON');
    try {
      if (isCjkWeaponMode) {
        const mod = radicalData
          ? null
          : await import('../data/radicalFusionData');
        const loaded = radicalData ?? {
          recipes: mod!.RADICAL_RECIPES,
          meta: mod!.RADICAL_META,
        };
        if (!radicalData) setRadicalData(loaded);
        const preferred = languagePackMeta?.levelTag;
        const dealt = dealRadicalHand(loaded.recipes, preferred, 6, Math.random);
        setWeaponRadHand(dealt.hand);
        setWeaponRadSelected([]);
        setWeaponDeconTarget(
          createDeconstructionTarget(loaded.recipes, preferred, Math.random)
        );
        setWeaponDeconSelected([]);
        setWeaponModeTab('fusion');
      } else {
        const mod = morphemeData
          ? null
          : await import('../data/morphemeForgeData');
        const loaded = morphemeData ?? {
          recipes: mod!.MORPHEME_RECIPES,
          chains: mod!.COLLOCATION_CHAINS,
          glossMap: mod!.MORPHEME_GLOSS_MAP,
        };
        if (!morphemeData) setMorphemeData(loaded);
        const dealt = dealMorphemeHand(
          loaded.recipes,
          undefined,
          6,
          Math.random,
          loaded.glossMap
        );
        setWeaponMorphHand(dealt.hand);
        setWeaponMorphSelected([]);
        setWeaponChainStep(0);
        setWeaponChainCombo(0);
        setWeaponModeTab('morpheme');
      }
    } finally {
      setWeaponLoading(false);
    }
  };

  const handleCraftMorphemeInBattle = () => {
    if (!morphemeData || weaponMorphSelected.length < 2) return;
    const chosen = weaponMorphSelected
      .map((id) => weaponMorphHand.find((c) => c.id === id))
      .filter((c): c is MorphemeCard => Boolean(c));
    const res = evaluateMorphemeCraft(chosen, morphemeData.recipes);
    setWeaponCooldown(1);

    let nextEnemyHp = enemyHp;
    let nextHeroHp = heroHp;
    const logs: string[] = [];

    if (res.matched && res.recipe && res.effectPayload) {
      const affixBonus = computeActiveAffixBonuses(
        equippedGearList,
        { type: 'morpheme_craft', partCount: res.isThreePartBonus ? 3 : 2 },
        affixOverrides
      );
      const effMult = affixBonus.damageMultiplier;
      if (affixBonus.triggeredLogs.length > 0) {
        logs.push(...affixBonus.triggeredLogs);
        pushAffixLogs(affixBonus.triggeredLogs);
      }

      if (res.effectPayload.damage > 0) {
        const scaledDmg = Math.max(
          8,
          Math.round(res.effectPayload.damage * (effectiveAtk / 24) * effMult)
        );
        nextEnemyHp = Math.max(0, enemyHp - scaledDmg);
        setEnemyHp(nextEnemyHp);
        logs.push(`-${scaledDmg} HP`);
        emitFloatingText('enemy', `-${scaledDmg}`, res.isThreePartBonus ? 'crit' : 'damage');
      }
      if (res.effectPayload.shield > 0) {
        const sh = Math.round(res.effectPayload.shield * effMult);
        setHeroShield((s) => s + sh);
        logs.push(`+Khiên ${sh}`);
        emitFloatingText('hero', `+${sh} SHIELD`, 'shield');
      }
      if (res.effectPayload.heal > 0) {
        const hl = Math.round(res.effectPayload.heal * effMult);
        nextHeroHp = Math.min(effectiveMaxHp, heroHp + hl);
        setHeroHp(nextHeroHp);
        logs.push(`+${hl} HP`);
        emitFloatingText('hero', `+${hl} HP`, 'heal');
      }
      if (res.effectPayload.burnTurns > 0) {
        setEnemyBurnTurns((t) => Math.max(t, res.effectPayload!.burnTurns));
        logs.push(`🔥 Đốt ${res.effectPayload.burnTurns}l`);
      }
      if (res.effectPayload.revealTelegraph) {
        setTelegraphRevealedTurns(2);
        logs.push('👁 Lộ telegraph 2l');
      }
      const manaGain = res.effectPayload.liveManaGain + affixBonus.extraLiveMana;
      if (manaGain > 0) {
        setLiveMana((m) => gainLiveMana(m, manaGain));
        logs.push(`+${manaGain} Live Mana`);
      }
      if (res.lockBreaks > 0 && skillLocks && skillLocks.locksRemaining > 0) {
        let cur = skillLocks;
        let brokenAny = false;
        for (let i = 0; i < res.lockBreaks; i += 1) {
          const unbroken = cur.locks.find((l) => !l.broken);
          if (!unbroken) break;
          const r = resolveSkillLockHit(cur, { hitSkill: unbroken.skill, consumedLiveMana: 0 });
          cur = r.nextState;
          if (r.brokenAll) {
            brokenAny = true;
            setFlowStanceUnlocked(true);
          }
        }
        setSkillLocks(cur);
        logs.push(`🔓 Phá ${res.lockBreaks} Khóa`);
        if (brokenAny) pushBanner('enemy', '⚡ NGẮT CHIÊU! MỞ THẾ DÒNG CHẢY!', 'crit');
      }
      setFocusGauge((fg) => ({
        ...fg,
        value: Math.max(0, Math.min(100, fg.value + res.focusShift)),
      }));
      if (res.isThreePartBonus) playCrit();
      else playHit();
      onRecordLanguageWeaponReview?.({
        word: res.recipe.word,
        meaningVi: res.recipe.meaningVi,
        meaningEn: res.recipe.meaningEn,
        exampleEn: res.recipe.exampleEn,
        language: 'en',
        source: 'morpheme_forge',
        isCorrect: true,
        responseMs: 3800,
      });
    } else {
      const selfDmg = Math.max(2, Math.round(effectiveMaxHp * res.penaltyHpRatio));
      nextHeroHp = Math.max(1, heroHp - selfDmg);
      setHeroHp(nextHeroHp);
      playDamage();
      logs.push(`-${selfDmg} HP`);
    }

    setTurnFeedback({
      correct: res.matched,
      headline: lang === 'en' ? res.reasonEn : res.reasonVi,
      detailVi: res.recipe
        ? `${res.recipe.morphemeBreakdownVi} · ${res.recipe.meaningVi}`
        : res.reasonVi,
      bonusNote: logs.join(' · ') || undefined,
    });
    setNextPhaseAfterFeedback(res.matched ? 'ENEMY' : 'PLAYER');
    setPhase('TURN_FEEDBACK');
    if (nextEnemyHp <= 0) {
      setTimeout(() => finalizeBattle(true, turnResults, nextHeroHp), delayMs(800));
    }
  };

  const handleCollocationPickInBattle = (option: string) => {
    if (!morphemeData) return;
    const chain = morphemeData.chains[weaponChainIdx % morphemeData.chains.length];
    const res = evaluateCollocationStep(chain, weaponChainStep, option, weaponChainCombo);
    if (!res.isCorrect) {
      playDamage();
      setWeaponChainCombo(0);
      setWeaponCooldown(1);
      setTurnFeedback({
        correct: false,
        headline: lang === 'en' ? 'Collocation broken!' : 'Gãy Chuỗi Cụm Từ!',
        detailVi: `"${option}" không khớp với cụm từ "${chain.steps[weaponChainStep].promptPrefix}".`,
      });
      setNextPhaseAfterFeedback('ENEMY');
      setPhase('TURN_FEEDBACK');
      return;
    }
    playHit();
    setWeaponChainCombo(res.nextCombo);
    if (res.completedChain) {
      const dmg = Math.max(14, Math.round(effectiveAtk * res.comboMultiplier * 0.9));
      const nextEnemyHp = Math.max(0, enemyHp - dmg);
      setEnemyHp(nextEnemyHp);
      setWeaponCooldown(1);
      setWeaponChainIdx((i) => (i + 1) % morphemeData.chains.length);
      playCrit();
      onRecordLanguageWeaponReview?.({
        word: chain.titleEn,
        meaningVi: chain.titleVi,
        meaningEn: chain.titleEn,
        language: 'en',
        source: 'morpheme_forge',
        isCorrect: true,
        responseMs: 3600,
      });
      setTurnFeedback({
        correct: true,
        headline: `🔗 Hoàn tất Chuỗi Cụm Từ (${res.comboMultiplier.toFixed(2)}×)! (-${dmg} HP)`,
        detailVi: `${chain.titleVi}`,
      });
      setNextPhaseAfterFeedback('ENEMY');
      setPhase('TURN_FEEDBACK');
      if (nextEnemyHp <= 0) {
        setTimeout(() => finalizeBattle(true, turnResults, heroHp), delayMs(800));
      }
    } else {
      setWeaponChainStep(res.nextStepIndex);
    }
  };

  const handleFuseRadicalsInBattle = () => {
    if (!radicalData || weaponRadSelected.length < 2) return;
    const chosen = weaponRadSelected.map((i) => weaponRadHand[i]).filter(Boolean);
    const res = evaluateRadicalFusion(chosen, radicalData.recipes);
    setWeaponCooldown(1);

    let nextEnemyHp = enemyHp;
    let nextHeroHp = heroHp;
    const logs: string[] = [];

    if (res.matched && res.recipe && res.effectPayload) {
      const affixBonus = computeActiveAffixBonuses(
        equippedGearList,
        { type: 'radical_fusion', partCount: res.recipe.radicals.length },
        affixOverrides
      );
      if (affixBonus.triggeredLogs.length > 0) {
        logs.push(...affixBonus.triggeredLogs);
        pushAffixLogs(affixBonus.triggeredLogs);
      }

      if (res.effectPayload.damage > 0) {
        const dmg = Math.max(
          10,
          Math.round(res.effectPayload.damage * (effectiveAtk / 22))
        );
        nextEnemyHp = Math.max(0, enemyHp - dmg);
        setEnemyHp(nextEnemyHp);
        logs.push(`-${dmg} HP`);
        emitFloatingText('enemy', `-${dmg}`, res.isThreePartBonus ? 'crit' : 'damage');
      }
      if (res.effectPayload.shieldPct > 0) {
        const sh = Math.max(6, Math.round(effectiveMaxHp * res.effectPayload.shieldPct));
        setHeroShield((s) => s + sh);
        logs.push(`+Khiên ${sh}`);
        emitFloatingText('hero', `+${sh} SHIELD`, 'shield');
      }
      if (res.effectPayload.healPct > 0) {
        const hl = Math.max(6, Math.round(effectiveMaxHp * res.effectPayload.healPct));
        nextHeroHp = Math.min(effectiveMaxHp, heroHp + hl);
        setHeroHp(nextHeroHp);
        logs.push(`+${hl} HP`);
        emitFloatingText('hero', `+${hl} HP`, 'heal');
      }
      const totalBurn = Math.max(res.effectPayload.burnTurns, affixBonus.burnTurns);
      if (totalBurn > 0) {
        setEnemyBurnTurns((t) => Math.max(t, totalBurn));
        logs.push(`🔥 Đốt ${totalBurn}l`);
      }
      if (res.effectPayload.blindTurns > 0) {
        setEnemyBlindTurns((b) => Math.max(b, res.effectPayload!.blindTurns));
        logs.push('👁 Mù địch 1l');
      }
      if (res.effectPayload.revealTelegraph) {
        setTelegraphRevealedTurns(2);
        logs.push('👁 Lộ telegraph');
      }
      if (res.effectPayload.lockBreaks > 0 && skillLocks && skillLocks.locksRemaining > 0) {
        let cur = skillLocks;
        for (let i = 0; i < res.effectPayload.lockBreaks; i += 1) {
          const unbroken = cur.locks.find((l) => !l.broken);
          if (!unbroken) break;
          const r = resolveSkillLockHit(cur, { hitSkill: unbroken.skill, consumedLiveMana: 0 });
          cur = r.nextState;
          if (r.brokenAll) setFlowStanceUnlocked(true);
        }
        setSkillLocks(cur);
        logs.push(`🔓 Phá ${res.effectPayload.lockBreaks} Khóa`);
      }
      if (res.isThreePartBonus) playCrit();
      else playHit();
      onRecordLanguageWeaponReview?.({
        word: res.recipe.resultChar,
        meaningVi: res.recipe.meaningVi,
        meaningEn: res.recipe.meaningEn,
        phonetic: `${res.recipe.jaReading} · ${res.recipe.zhPinyin}`,
        language: battleTargetLanguage === 'zh' ? 'zh' : 'ja',
        source: 'radical_fusion',
        isCorrect: true,
        responseMs: 3900,
      });
    } else {
      playDamage();
    }

    setTurnFeedback({
      correct: res.matched,
      headline: lang === 'en' ? res.reasonEn : res.reasonVi,
      detailVi: res.recipe
        ? `${res.recipe.resultChar} (${res.recipe.jaReading} · ${res.recipe.zhPinyin}) — ${res.recipe.storyVi}`
        : res.reasonVi,
      bonusNote: logs.join(' · ') || undefined,
    });
    setNextPhaseAfterFeedback('ENEMY');
    setPhase('TURN_FEEDBACK');
    if (nextEnemyHp <= 0) {
      setTimeout(() => finalizeBattle(true, turnResults, nextHeroHp), delayMs(800));
    }
  };

  const handleDeconstructInBattle = () => {
    if (!weaponDeconTarget) return;
    const chosen = weaponDeconSelected
      .map((i) => weaponDeconTarget.poolRadicals[i])
      .filter(Boolean);
    const res = evaluateRadicalDeconstruction(weaponDeconTarget.recipe, chosen);
    setWeaponCooldown(1);

    let nextEnemyHp = enemyHp;
    const logs: string[] = [];
    if (res.matched) {
      const affixBonus = computeActiveAffixBonuses(
        equippedGearList,
        {
          type: 'radical_fusion',
          partCount: weaponDeconTarget.recipe.radicals.length,
          isDeconstruction: true,
        },
        affixOverrides
      );
      if (affixBonus.burnTurns > 0) {
        setEnemyBurnTurns((t) => Math.max(t, affixBonus.burnTurns));
        logs.push(...affixBonus.triggeredLogs);
        pushAffixLogs(affixBonus.triggeredLogs);
      }
      const dmg = Math.max(14, Math.round(effectiveAtk * (1 + res.damageBonusPct)));
      nextEnemyHp = Math.max(0, enemyHp - dmg);
      setEnemyHp(nextEnemyHp);
      playCrit();
      emitFloatingText('enemy', `BREAK -${dmg}`, 'crit');
      logs.push(`-${dmg} HP`);
      onRecordLanguageWeaponReview?.({
        word: weaponDeconTarget.recipe.resultChar,
        meaningVi: weaponDeconTarget.recipe.meaningVi,
        meaningEn: weaponDeconTarget.recipe.meaningEn,
        phonetic: `${weaponDeconTarget.recipe.jaReading} · ${weaponDeconTarget.recipe.zhPinyin}`,
        language: battleTargetLanguage === 'zh' ? 'zh' : 'ja',
        source: 'radical_fusion',
        isCorrect: true,
        responseMs: 3900,
      });
    } else {
      playDamage();
    }

    setTurnFeedback({
      correct: res.matched,
      headline: lang === 'en' ? res.reasonEn : res.reasonVi,
      detailVi: `${weaponDeconTarget.recipe.resultChar} = ${weaponDeconTarget.recipe.radicals.join(' + ')}`,
      bonusNote: logs.join(' · ') || undefined,
    });
    setNextPhaseAfterFeedback(res.matched ? 'PLAYER' : 'ENEMY');
    setPhase('TURN_FEEDBACK');
    if (nextEnemyHp <= 0) {
      setTimeout(() => finalizeBattle(true, turnResults, heroHp), delayMs(800));
    }
  };

  // Phím tắt bàn phím PC (Đợt 12: 1–4, Space, Q/W/E/R/H/C/V/B + Enter/Space chuyển lượt)
  useBattleHotkeys({
    disabled:
      Boolean(outcome) ||
      !bossIntroDone ||
      phase === 'SYNTAX_WEAVER' ||
      phase === 'SPEAKING_ULTIMATE' ||
      toneBladeOpen ||
      celestialBrushOpen,
    hasMultipleChoice: hasMultipleChoiceActive,
    canUltimate: canActivateCompanionUltimate,
    canContinueFeedback: phase === 'TURN_FEEDBACK' && !outcome && bossIntroDone,
    onContinueFeedback: handleContinueAfterFeedback,
    onAction: (action) => {
      switch (action.type) {
        case 'SELECT_CHOICE': {
          if (
            !hasMultipleChoiceActive ||
            !activeChallenge ||
            activeChallenge.skill === 'writing'
          ) {
            return false;
          }
          if (
            action.index < activeChallenge.options.length &&
            !eliminatedOptions.includes(action.index)
          ) {
            handleSelectChoice(action.index);
            return true;
          }
          return false;
        }
        case 'REPLAY_TTS': {
          if (phase === 'VOICE_CHANT' && voiceChantTarget && !voiceChantTtsLoading) {
            void handlePlayVoiceChantSample();
            return true;
          }
          if (
            (phase === 'PLAYER_CHALLENGE' || phase === 'ENEMY_DEFENSE') &&
            activeChallenge
          ) {
            if (activeChallenge.skill === 'listening' && !audioLoading) {
              handlePlayListeningAudio(false);
              return true;
            }
            if (activeChallenge.skill === 'reading') {
              speakSingleWord(activeChallenge.focusWord);
              return true;
            }
          }
          return false;
        }
        case 'NORMAL_ATTACK': {
          if (phase === 'PLAYER_SELECT' && !normalLockedByTutorial) {
            handleSelectAttackStance('normal');
            return true;
          }
          return false;
        }
        case 'HEAVY_ATTACK': {
          if (phase === 'PLAYER_SELECT' && !heavyLockedByTutorial) {
            handleSelectAttackStance('heavy');
            return true;
          }
          return false;
        }
        case 'VOICE_CHANT': {
          if (
            phase === 'PLAYER_SELECT' &&
            !isTutorial &&
            voiceChantCooldown === 0
          ) {
            handleStartVoiceChant();
            return true;
          }
          return false;
        }
        case 'COMPANION_ULTIMATE': {
          if (canActivateCompanionUltimate) {
            handleActivateCompanionUltimate();
            return true;
          }
          return false;
        }
        case 'USE_HINT': {
          if (phase === 'PLAYER_CHALLENGE' || phase === 'ENEMY_DEFENSE') {
            if (
              activeChallenge &&
              !isScaffoldingPeeking &&
              resolveScaffoldingVisibility(
                normalizeConceptId(
                  activeChallenge.focusWord || activeChallenge.nativeText || '',
                  battleTargetLanguage === 'ja'
                    ? 'ja'
                    : battleTargetLanguage === 'zh'
                      ? 'zh'
                      : 'en'
                ),
                fsrsStore,
                false
              ).canPeek
            ) {
              setIsScaffoldingPeeking(true);
              setTurnHintUsed(true);
              return true;
            }
            if (canUseBattleHint) {
              handleUseBattleHint();
              return true;
            }
          }
          return false;
        }
        case 'LANGUAGE_WEAPON': {
          if (phase === 'PLAYER_SELECT' && !isTutorial && weaponCooldown === 0) {
            void handleOpenLanguageWeapon();
            return true;
          }
          return false;
        }
        case 'TONE_BLADE': {
          if (phase === 'PLAYER_SELECT' && !isTutorial && isCjkWeaponMode) {
            playClick();
            setToneBladeOpen(true);
            return true;
          }
          return false;
        }
        case 'CELESTIAL_BRUSH': {
          if (
            phase === 'PLAYER_SELECT' &&
            !isTutorial &&
            isCjkWeaponMode &&
            inkBottles.current > 0
          ) {
            playClick();
            setCelestialBrushOpen(true);
            return true;
          }
          return false;
        }
        case 'TOGGLE_LIVE_MANA': {
          if (!isTutorial && liveMana > 0) {
            handleToggleLiveMana();
            return true;
          }
          return false;
        }
        case 'CYCLE_STANCE': {
          if (!isTutorial && !stanceSwitchedThisTurn) {
            handleCycleCombatStance();
            return true;
          }
          return false;
        }
        default:
          return false;
      }
    },
  });

  // Đồng bộ live âm lượng giọng đọc (Voice channel) khi người chơi kéo thanh trượt
  useEffect(() => {
    return subscribeAudioMixer(() => {
      if (audioRef.current) {
        audioRef.current.volume = getEffectiveVoiceVolume();
      }
    });
  }, []);

  // Hỗ trợ tay cầm Gamepad API (Xbox / PlayStation) — 0% CPU khi chưa kết nối
  const gamepadHandlerRef = useRef<(action: GamepadAction) => void>(() => {});
  gamepadHandlerRef.current = (action: GamepadAction) => {
    const disabled =
      Boolean(outcome) ||
      !bossIntroDone ||
      phase === 'SYNTAX_WEAVER' ||
      phase === 'SPEAKING_ULTIMATE' ||
      toneBladeOpen ||
      celestialBrushOpen;
    if (disabled) return;

    if (phase === 'TURN_FEEDBACK') {
      if (action === 'OPTION_1' || action === 'CONFIRM') {
        handleContinueAfterFeedback();
      }
      return;
    }

    if (action === 'TOGGLE_READING') {
      if (activeChallenge) {
        playClick();
        setIsScaffoldingPeeking(true);
        setTurnHintUsed(true);
        if (activeChallenge.readingHint) {
          setShowReadingHint((v) => !v);
        }
      }
      return;
    }

    if (phase === 'LANGUAGE_WEAPON') {
      if (action === 'CANCEL') {
        playClick();
        setPhase('PLAYER_SELECT');
        return;
      }
      if (action === 'NAV_LEFT' || action === 'NAV_UP') {
        setWeaponFocusIdx((i) => Math.max(0, i - 1));
        return;
      }
      if (action === 'NAV_RIGHT' || action === 'NAV_DOWN') {
        setWeaponFocusIdx((i) => Math.min(5, i + 1));
        return;
      }
      if (action === 'OPTION_1') {
        if (weaponModeTab === 'morpheme' && weaponMorphHand[weaponFocusIdx]) {
          const id = weaponMorphHand[weaponFocusIdx].id;
          setWeaponMorphSelected((prev) =>
            prev.includes(id) ? prev.filter((x) => x !== id) : prev.length < 3 ? [...prev, id] : prev
          );
        } else if (weaponModeTab === 'fusion' && weaponRadHand[weaponFocusIdx]) {
          setWeaponRadSelected((prev) =>
            prev.includes(weaponFocusIdx)
              ? prev.filter((x) => x !== weaponFocusIdx)
              : prev.length < 3
                ? [...prev, weaponFocusIdx]
                : prev
          );
        } else if (weaponModeTab === 'deconstruct' && weaponDeconTarget?.poolRadicals[weaponFocusIdx]) {
          setWeaponDeconSelected((prev) =>
            prev.includes(weaponFocusIdx)
              ? prev.filter((x) => x !== weaponFocusIdx)
              : prev.length < 3
                ? [...prev, weaponFocusIdx]
                : prev
          );
        }
        return;
      }
      if (action === 'OPTION_3') {
        if (weaponModeTab === 'morpheme') handleCraftMorphemeInBattle();
        else if (weaponModeTab === 'fusion') handleFuseRadicalsInBattle();
        else if (weaponModeTab === 'deconstruct') handleDeconstructInBattle();
        return;
      }
      return;
    }

    if (action === 'AUDIO_REPLAY') {
      if (phase === 'VOICE_CHANT' && voiceChantTarget && !voiceChantTtsLoading) {
        void handlePlayVoiceChantSample();
        return;
      }
      if (
        (phase === 'PLAYER_CHALLENGE' || phase === 'ENEMY_DEFENSE') &&
        activeChallenge
      ) {
        if (activeChallenge.skill === 'listening' && !audioLoading) {
          void handlePlayListeningAudio(false);
          return;
        }
        if (activeChallenge.skill === 'reading') {
          if (isLanguagePackBattle) {
            void handlePlayPackAudio(
              activeChallenge.audioText ||
                activeChallenge.nativeText ||
                activeChallenge.passage,
              false
            );
          } else {
            speakSingleWord(activeChallenge.focusWord);
          }
        }
      }
      return;
    }

    if (action === 'CANCEL' && phase === 'VOICE_CHANT') {
      voiceRec.stopListening();
      bgm.duck(false);
      playClick();
      setPhase('PLAYER_SELECT');
      return;
    }

    if (action === 'CONSUME_LIVE_MANA') {
      handleToggleLiveMana();
      return;
    }

    if (action === 'CYCLE_STANCE') {
      handleCycleCombatStance();
      return;
    }

    if (phase === 'PLAYER_SELECT') {
      if (action === 'OPTION_1' && !normalLockedByTutorial) {
        handleSelectAttackStance('normal');
      } else if (action === 'OPTION_2' && !heavyLockedByTutorial) {
        handleSelectAttackStance('heavy');
      } else if (action === 'OPTION_3' && !isTutorial && voiceChantCooldown === 0) {
        handleStartVoiceChant();
      } else if (action === 'OPTION_4') {
        if (canActivateCompanionUltimate) {
          handleActivateCompanionUltimate();
        } else if (!isTutorial && ultimateCharge >= 100) {
          handleStartSpeakingUltimate();
        }
      }
      return;
    }

    if (hasMultipleChoiceActive && activeChallenge && activeChallenge.skill !== 'writing') {
      const optionMap: Partial<Record<GamepadAction, number>> = {
        OPTION_1: 0,
        OPTION_2: 1,
        OPTION_3: 2,
        OPTION_4: 3,
      };
      const idx = optionMap[action];
      if (
        idx !== undefined &&
        idx < activeChallenge.options.length &&
        !eliminatedOptions.includes(idx)
      ) {
        handleSelectChoice(idx);
      }
    }
  };

  useEffect(() => {
    return startGamepadPolling({
      swapConfirmCancel: () => Boolean(inputCtx?.swapNintendoConfirmCancel),
      onAction: (action) => gamepadHandlerRef.current(action),
      onConnectionChange: (info) => {
        setGamepadConnectedLocal(info.connected);
      },
    });
  }, [inputCtx?.swapNintendoConfirmCancel]);

  const nextTowerFloor = (encounter.stageNumber ?? 1) + 1;

  // Wave 40: Spatial Battle HUD, Contextual Phase Overlay & Mobile VisualViewport Keyboard
  const vvState = useVisualViewportKeyboard();
  const [hoveredSkill, setHoveredSkill] = useState<TacticalSkill | null>(null);
  const [statusSheetOpen, setStatusSheetOpen] = useState(false);
  const [sfxMutedLocal, setSfxMutedLocal] = useState<boolean>(() => isSfxMuted());

  useEffect(() => {
    return subscribeSfxState((s) => setSfxMutedLocal(s.muted));
  }, []);

  const hasLongPrompt = useMemo(() => {
    if (
      phase !== 'PLAYER_CHALLENGE' &&
      phase !== 'ENEMY_DEFENSE' &&
      phase !== 'VOICE_CHANT'
    ) {
      return false;
    }
    if (isLanguagePackBattle) return true;
    const textLen =
      activeChallenge?.skill === 'reading'
        ? activeChallenge.passage.length + activeChallenge.question.length
        : activeChallenge?.skill === 'listening'
          ? activeChallenge.question.length
          : activeChallenge?.skill === 'writing'
            ? activeChallenge.promptVi.length
            : 0;
    return textLen > 95;
  }, [phase, isLanguagePackBattle, activeChallenge]);

  const viewportPreset = useMemo(
    () =>
      computeBattleViewportPreset({
        width: vvState.viewportWidth,
        height: vvState.viewportHeight,
        hasLongPrompt,
        isKeyboardOpen: vvState.isKeyboardOpen,
      }),
    [vvState.viewportWidth, vvState.viewportHeight, hasLongPrompt, vvState.isKeyboardOpen]
  );

  const focusPreview = useMemo(
    () =>
      previewFocusOverdriveTarget(
        focusGauge,
        hoveredSkill,
        noMicMode,
        encounterSkillPool
      ),
    [focusGauge, hoveredSkill, noMicMode, encounterSkillPool]
  );

  const isDeepLanguagePhase = Boolean(
    !outcome &&
      (celestialBrushOpen ||
        toneBladeOpen ||
        phase === 'LANGUAGE_WEAPON' ||
        phase === 'VOICE_CHANT' ||
        phase === 'SPEAKING_ULTIMATE' ||
        phase === 'SYNTAX_WEAVER' ||
        (phase === 'PLAYER_CHALLENGE' && activeChallenge?.skill === 'writing'))
  );

  const enemyIntentType: 'parry' | 'dodge' = isDefense ? activeDefense : nextEnemyIntent;
  const expectedEnemyDamage =
    enemyIntentType === 'dodge'
      ? Math.round(effectiveEnemyAtk * 1.65)
      : effectiveEnemyAtk;
  const enemyDefenseSec = enemyIntentType === 'dodge' ? dodgeLimit : parryLimit;

  const compressedStatusItems = useMemo<BattleStatusBadgeItem[]>(() => {
    const items: BattleStatusBadgeItem[] = [];
    if (enemyBurnTurns > 0) {
      items.push({
        id: 'enemy-burn',
        icon: '🔥',
        label: lang === 'en' ? 'Burn' : 'Đốt',
        description:
          lang === 'en'
            ? `Enemy takes burn damage each turn (${enemyBurnTurns}t left).`
            : `Địch chịu sát thương lửa mỗi lượt (còn ${enemyBurnTurns} lượt).`,
        turns: enemyBurnTurns,
        toneClass: 'bg-orange-950/90 border-orange-400 text-orange-200',
      });
    }
    if (enemyBlindTurns > 0) {
      items.push({
        id: 'enemy-blind',
        icon: '👁',
        label: lang === 'en' ? 'Blind' : 'Mù',
        description:
          lang === 'en'
            ? `Enemy accuracy reduced (${enemyBlindTurns}t left).`
            : `Giảm độ chính xác của địch (còn ${enemyBlindTurns} lượt).`,
        turns: enemyBlindTurns,
        toneClass: 'bg-cyan-950/90 border-cyan-400 text-cyan-200',
      });
    }
    if (telegraphRevealedTurns > 0) {
      items.push({
        id: 'telegraph-reveal',
        icon: '🔮',
        label: 'Telegraph',
        description:
          enemyIntentType === 'dodge'
            ? `Trọng kích (~${expectedEnemyDamage} ST)`
            : `Đánh thường (~${expectedEnemyDamage} ST)`,
        turns: telegraphRevealedTurns,
        toneClass: 'bg-amber-950/90 border-amber-300 text-amber-200',
      });
    }
    if (dodgeCritBuff) {
      items.push({
        id: 'dodge-crit',
        icon: '💨',
        label: lang === 'en' ? 'Dodge Crit' : 'Né Chí Mạng',
        description:
          lang === 'en'
            ? '+15% Critical rate on next strike.'
            : '+15% tỷ lệ Chí Mạng ở đòn đánh kế tiếp.',
        toneClass: 'bg-emerald-950/85 border-emerald-400 text-emerald-200',
      });
    }
    if (heroShield > 0) {
      items.push({
        id: 'hero-shield',
        icon: '🛡️',
        label: lang === 'en' ? `Shield +${heroShield}` : `Khiên +${heroShield}`,
        description:
          lang === 'en'
            ? `Absorbs up to ${heroShield} incoming damage.`
            : `Hấp thụ tối đa ${heroShield} sát thương nhận vào.`,
        toneClass: 'bg-sky-950/85 border-sky-400 text-sky-200',
      });
    }
    if (encounter.fsrsMonsterTier === 'bounty') {
      items.push({
        id: 'bounty',
        icon: '👑',
        label: t('battle.bountyBadge'),
        description:
          lang === 'en'
            ? 'FSRS Golden Aura foe grants 1.5x EXP & Shards.'
            : 'Quái Hào Quang FSRS thưởng 1.5× EXP & Mảnh Cổ Ngữ.',
        toneClass: 'bg-amber-950/90 border-amber-400 text-amber-200',
      });
    }
    if (activeChallengeTier !== 'standard') {
      items.push({
        id: 'elo-tier',
        icon: '🎯',
        label: t(`elo.tier.${activeChallengeTier}`),
        description:
          lang === 'en'
            ? 'Active Parallel Elo challenge tier modifier.'
            : 'Cấp thử thách Parallel Elo đang bật.',
        toneClass: 'bg-violet-950/85 border-violet-400 text-violet-200',
      });
    }
    if (isSlimeBoss && slimeMudTaps > 0) {
      items.push({
        id: 'slime-mud',
        icon: '🟢',
        label: lang === 'en' ? 'Slime Mud' : 'Bùn Độc Che Chữ',
        description:
          lang === 'en'
            ? 'Tap to wipe slime mud off reading text.'
            : 'Chạm vào chữ để lau lớp bùn che khuất.',
        toneClass: 'bg-lime-950/85 border-lime-400 text-lime-200',
      });
    }
    if (isChronosBoss) {
      items.push({
        id: 'chronos-haste',
        icon: '⏳',
        label: 'Chronos 1.25×',
        description:
          lang === 'en'
            ? 'Audio speed 1.25x & -2s defense window.'
            : 'Tua nhanh Audio 1.25x & -2s Đỡ đòn.',
        toneClass: 'bg-amber-950/85 border-amber-400 text-amber-200',
      });
    }
    if (isDragonBoss && dragonShield > 0) {
      items.push({
        id: 'dragon-shield',
        icon: '🪨',
        label: `${lang === 'en' ? 'Obsidian Shield' : 'Khiên Hắc Diện'} ${dragonShield}/2`,
        description:
          lang === 'en'
            ? 'Reduces normal attack damage by 50%.'
            : 'Giảm 50% sát thương Đánh Thường cho tới khi vỡ.',
        toneClass: 'bg-rose-950/85 border-rose-400 text-rose-200',
      });
    }
    if (freeMistakeShieldsLeft > 0) {
      items.push({
        id: 'mistake-shield',
        icon: '⏳',
        label: `${lang === 'en' ? 'Mistake Shield' : 'Miễn Sai'} ${freeMistakeShieldsLeft}`,
        description:
          lang === 'en'
            ? 'Blocks penalty on wrong answers.'
            : 'Miễn sát thương phạt khi trả lời sai.',
        toneClass: 'bg-sky-950/85 border-sky-400 text-sky-200',
      });
    }
    if (enemyStunnedByCompanion) {
      items.push({
        id: 'comp-stun',
        icon: '🦉',
        label: lang === 'en' ? 'Companion Stun' : 'Địch Choáng',
        description:
          lang === 'en'
            ? 'Enemy skips next turn.'
            : 'Kẻ địch bị choáng ở lượt kế tiếp.',
        toneClass: 'bg-sky-950/85 border-sky-300 text-sky-100',
      });
    }
    if (companionGoldBonusPct > 0) {
      items.push({
        id: 'comp-gold',
        icon: '🪙',
        label: `+${Math.round(companionGoldBonusPct * 100)}% Gold`,
        description:
          lang === 'en'
            ? 'Bonus Gold earned from this battle.'
            : 'Thưởng thêm Vàng khi kết thúc trận.',
        toneClass: 'bg-amber-950/85 border-amber-400 text-amber-200',
      });
    }
    // Equipped Mechanical Affixes
    const seenAffix = new Set<string>();
    for (const gear of equippedGearList) {
      const affix = getItemAffix(gear, affixOverrides);
      if (!affix || seenAffix.has(affix.id)) continue;
      seenAffix.add(affix.id);
      items.push({
        id: `affix-${affix.id}`,
        icon: affix.icon,
        label: lang === 'en' ? affix.nameEn : affix.nameVi,
        description: lang === 'en' ? affix.shortDescEn : affix.shortDescVi,
        toneClass: 'bg-[#1a2238] border-amber-400/60 text-amber-100',
      });
    }
    return items;
  }, [
    enemyBurnTurns,
    enemyBlindTurns,
    telegraphRevealedTurns,
    enemyIntentType,
    expectedEnemyDamage,
    dodgeCritBuff,
    heroShield,
    encounter.fsrsMonsterTier,
    activeChallengeTier,
    isSlimeBoss,
    slimeMudTaps,
    isChronosBoss,
    isDragonBoss,
    dragonShield,
    freeMistakeShieldsLeft,
    enemyStunnedByCompanion,
    companionGoldBonusPct,
    equippedGearList,
    affixOverrides,
    lang,
    t,
  ]);

  const modeBadgeInfo = useMemo(() => {
    if (isDailyDungeon && encounter.dailyModifier) {
      return {
        label: `Daily · ${encounter.dailyRunDate ?? ''}`,
        detail: `${encounter.dailyModifier.nameVi}: ${encounter.dailyModifier.shortTagVi}${dailyAlreadyRewarded ? ' (Đã nhận thưởng hôm nay)' : ''}`,
        color: encounter.dailyModifier.accentColor,
      };
    }
    if (isLabyrinth && labyrinthContext && labMods) {
      return {
        label: `Mê Cung T${labyrinthContext.floor}/3`,
        detail: `Giữ nguyên HP sau trận${labMods.atkPercent ? ` · ATK ${labMods.atkPercent > 0 ? '+' : ''}${Math.round(labMods.atkPercent * 100)}%` : ''}${labMods.damageReductionPercent ? ` · Giảm DMG ${Math.round(labMods.damageReductionPercent * 100)}%` : ''}`,
        color: '#34d399',
      };
    }
    if (isBossRush && bossRushContext) {
      return {
        label: `Boss Rush ${bossRushContext.bossNumber}/${bossRushContext.totalBosses}`,
        detail: `Tử Chiến Thức Tỉnh · Bùa Chú: ${ownedBossRushAugments.map((a) => a.nameVi).join(', ') || 'Chưa có'}`,
        color: '#fb7185',
      };
    }
    if (isTower && ownedAugments.length > 0) {
      return {
        label: `Tháp (${ownedAugments.length} Lõi)`,
        detail: ownedAugments.map((a) => `${a.nameVi}: ${a.descriptionVi}`).join(' · '),
        color: '#fbbf24',
      };
    }
    return null;
  }, [
    isDailyDungeon,
    encounter.dailyModifier,
    encounter.dailyRunDate,
    dailyAlreadyRewarded,
    isLabyrinth,
    labyrinthContext,
    labMods,
    isBossRush,
    bossRushContext,
    ownedBossRushAugments,
    isTower,
    ownedAugments,
  ]);

  const companionStageLabel = activeGachaCompanion
    ? `${activeGachaCompanion.nameVi} · Lv.${gachaCompanionLevel}`
    : activeCompanion
      ? `${activeCompanion.stageNamesVi[companionStage - 1]} · Lv.${companionStage}`
      : null;

  const renderExplainPanelBody = () => {
    if (!mistakeExplainResult) return null;
    return (
      <div
        data-testid="battle-explain-panel"
        className="space-y-2 text-xs"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#283250] pb-1.5">
          <span className="font-pixel text-[11px] text-amber-300">
            {t('battle.explain.title')}
          </span>
          <span
            className={`px-2 py-0.5 text-[10px] font-mono-num font-bold border ${
              mistakeExplainResult.source === 'gemini'
                ? 'bg-emerald-950/75 border-emerald-400/70 text-emerald-300'
                : 'bg-sky-950/75 border-sky-400/70 text-sky-300'
            }`}
          >
            {mistakeExplainResult.source === 'gemini'
              ? t('battle.explain.badgeGemini')
              : t('battle.explain.badgeFallback')}
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
          <div className="p-2 bg-[#151c30] border border-rose-400/45 space-y-0.5">
            <div className="text-[10px] font-bold uppercase tracking-wide text-rose-300">
              ✗ {t('battle.explain.whyWrong')}
            </div>
            <p className="text-slate-200 leading-relaxed text-[11px]">
              {mistakeExplainResult.whyWrong}
            </p>
          </div>
          <div className="p-2 bg-[#151c30] border border-sky-400/45 space-y-0.5">
            <div className="text-[10px] font-bold uppercase tracking-wide text-sky-300">
              📜 {t('battle.explain.grammarRule')}
            </div>
            <p className="text-slate-200 leading-relaxed text-[11px]">
              {mistakeExplainResult.grammarRule}
            </p>
          </div>
          <div className="p-2 bg-[#151c30] border border-amber-400/45 space-y-0.5">
            <div className="text-[10px] font-bold uppercase tracking-wide text-amber-300">
              ⚡ {t('battle.explain.contrastTip')}
            </div>
            <p className="text-slate-200 leading-relaxed text-[11px]">
              {mistakeExplainResult.contrastTip}
            </p>
          </div>
        </div>

        {mistakeExplainResult.examples.length > 0 && (
          <div className="p-2 bg-[#141a2b] border border-emerald-400/40 space-y-1">
            <div className="text-[10px] font-bold uppercase tracking-wide text-emerald-300">
              💡 {t('battle.explain.examples')}
            </div>
            <ul className="space-y-1">
              {mistakeExplainResult.examples.map((ex, idx) => (
                <li
                  key={`${ex.en}_${idx}`}
                  className="text-[11px] leading-relaxed flex flex-col sm:flex-row sm:items-baseline gap-0.5 sm:gap-2"
                >
                  <span className="font-semibold text-white">• {ex.en}</span>
                  <span className="text-slate-400 italic">— {ex.vi}</span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    );
  };

  const displayEnemyName =
    lang === 'en' && isTutorial ? t('battle.tutorial.dummyName') : encounter.nameVi;
  const displayCefrTag =
    lang === 'en' && isTutorial ? t('battle.tutorial.levelTag') : encounter.cefrLevel;
  const localizedHeroClassName =
    lang === 'en' ? heroClassSpec.titleEn : heroClassSpec.nameVi;
  const localizedHeroClassDesc = t(`battle.hud.classDesc.${heroClassSpec.id}`);
  const localizedWeaknessLabel = t(`battle.hud.weaknessSkill.${enemyWeakness.skill}`);
  const localizedIntentSummary =
    nextEnemyIntent === 'dodge'
      ? t('battle.intentHeavy', { sec: dodgeLimit })
      : t('battle.intentNormal', { sec: parryLimit });
  const tutorialStepNum = activeTutorialGuide?.stepNumber;
  const tutorialTotalSteps = encounter.tutorialSteps?.length ?? 4;
  const localizedTutorialTitle = activeTutorialGuide
    ? lang === 'en'
      ? t(`battle.tutorial.step${activeTutorialGuide.stepNumber}Title`)
      : activeTutorialGuide.titleVi
    : '';
  const localizedTutorialDesc = activeTutorialGuide
    ? lang === 'en'
      ? t(`battle.tutorial.step${activeTutorialGuide.stepNumber}Desc`)
      : activeTutorialGuide.instructionVi
    : '';
  const localizedTutorialTip = activeTutorialGuide
    ? lang === 'en'
      ? t(`battle.tutorial.step${activeTutorialGuide.stepNumber}Tip`)
      : activeTutorialGuide.tipVi
    : '';
  const currentStanceLabel =
    combatStance === 'guard'
      ? t('battle.tactical.stanceGuard')
      : combatStance === 'assault'
        ? t('battle.tactical.stanceAssault')
        : t('battle.tactical.stanceFlow');

  return (
    <div
      data-testid="battle-arena-root"
      data-viewport-preset={viewportPreset.id}
      className={`h-dvh w-full overflow-hidden flex flex-col items-center bg-[#121624] ${
        screenShake === 'crit'
          ? 'animate-screen-shake-crit'
          : screenShake === 'heavy'
            ? 'animate-screen-shake-heavy'
            : ''
      }`}
    >
      <div
        className="w-full h-full flex flex-col overflow-hidden"
        style={{ maxWidth: viewportPreset.maxContainerWidth }}
      >
        {/* === TIER 1: HEADER BAR (48px Desktop / 40px itch.io & Mobile) === */}
        <header
          data-testid="battle-header-bar"
          style={{ height: viewportPreset.headerHeight }}
          className="shrink-0 w-full flex items-center justify-between gap-2 px-2 sm:px-3 bg-[#121624] border-b-2 border-[#343e5c] overflow-hidden"
        >
          <button
            type="button"
            onClick={onRetreat}
            aria-label={t('battle.hud.retreatLabel')}
            className="inline-flex items-center gap-1 px-2 min-h-[34px] text-xs font-semibold text-slate-300 hover:text-white hover:bg-[#1c2236] border border-transparent hover:border-[#343e5c] cursor-pointer shrink-0 whitespace-nowrap"
          >
            <ArrowLeft className="w-3.5 h-3.5 shrink-0" />
            <span className="hidden sm:inline">{t('battle.hud.retreatLabel')}</span>
          </button>

          <div className="flex items-center justify-center gap-2 min-w-0 flex-1 text-[11px] sm:text-xs font-mono-num text-slate-200 overflow-hidden">
            {bossEnraged && (
              <span className="hidden sm:inline-flex items-center gap-1 px-1.5 py-0.5 bg-rose-950 border border-rose-400 text-rose-300 font-bold text-[10px] shrink-0">
                <Flame className="w-3 h-3 text-rose-400" />
                P2
              </span>
            )}
            {comboStreak >= 2 && (
              <span
                key={comboStreak}
                className="animate-combo-pop inline-flex items-center gap-0.5 px-1.5 py-0.5 bg-amber-500/20 border border-amber-400 text-amber-300 font-bold text-[10px] shrink-0"
              >
                <Flame className="w-3 h-3 text-amber-400" />x{comboStreak}
              </span>
            )}
            <span className="truncate font-semibold">
              {displayEnemyName} · {displayCefrTag} · {t('battle.hud.roundShort', { num: roundNumber })}
            </span>
            {modeBadgeInfo && (
              <SmartTooltip content={modeBadgeInfo.detail} placement="bottom">
                <span
                  className="hidden md:inline-flex px-1.5 py-0.5 bg-[#181e30] border text-[10px] font-bold cursor-help shrink-0"
                  style={{ color: modeBadgeInfo.color, borderColor: modeBadgeInfo.color }}
                >
                  {modeBadgeInfo.label}
                </span>
              </SmartTooltip>
            )}
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => {
                toggleSfxMuted();
              }}
              aria-label={sfxMutedLocal ? t('battle.hud.audioUnmute') : t('battle.hud.audioMute')}
              title={sfxMutedLocal ? t('battle.hud.audioUnmute') : t('battle.hud.audioMute')}
              className={`inline-flex items-center justify-center w-8 h-8 border text-xs cursor-pointer ${
                sfxMutedLocal
                  ? 'bg-rose-950/70 border-rose-400/70 text-rose-200'
                  : 'bg-[#1c2236] hover:bg-[#262e47] border-[#343e5c] text-slate-200'
              }`}
            >
              {sfxMutedLocal ? (
                <VolumeX className="w-3.5 h-3.5" />
              ) : (
                <Volume2 className="w-3.5 h-3.5" />
              )}
            </button>

            {onToggleFastBattleMode && (
              <button
                type="button"
                role="switch"
                aria-checked={isFastBattle}
                aria-label={isFastBattle ? t('battle.hud.fastModeOn') : t('battle.hud.fastModeOff')}
                title={t('battle.hud.fastModeTitle')}
                onClick={onToggleFastBattleMode}
                className={`pixel-btn inline-flex items-center gap-1 px-2 h-8 text-[10px] font-bold whitespace-nowrap cursor-pointer ${
                  isFastBattle
                    ? 'bg-amber-500/25 border-amber-400 text-amber-200'
                    : 'bg-[#1c2236] hover:bg-[#262e47] border-[#343e5c] text-slate-300'
                }`}
              >
                <span>⚡</span>
                <span className="hidden sm:inline font-pixel text-[9px]">
                  {isFastBattle ? t('battle.hud.fastModeOn') : t('battle.hud.fastModeOff')}
                </span>
              </button>
            )}
          </div>
        </header>

        {/* === TIER 2: SPATIAL STAGE (360px Desktop / 264px itch-B / 184px itch-A / 196px or 48px Mobile) === */}
        {viewportPreset.isCompactStage ? (
          /* Mobile Virtual Keyboard Compact Mini-Strip (48px) */
          <section
            data-testid="battle-stage-mini-strip"
            style={{ height: viewportPreset.stageHeight }}
            className="shrink-0 w-full px-3 flex items-center justify-between gap-2 bg-[#161c2e] border-b border-[#343e5c] text-[11px] font-mono-num"
          >
            <div className="flex items-center gap-1.5 min-w-0">
              <span className="text-emerald-300 font-bold shrink-0">
                HP {heroHp}/{effectiveMaxHp}
              </span>
              {heroShield > 0 && (
                <span className="text-cyan-300 font-bold shrink-0">+{heroShield}🛡️</span>
              )}
            </div>
            <div className="flex items-center gap-1.5 min-w-0">
              <span className="text-rose-300 font-bold truncate">
                {encounter.nameVi}: {enemyHp}/{encounter.maxHp}
              </span>
            </div>
          </section>
        ) : !viewportPreset.isMobile ? (
          /* Desktop & itch.io 3-Column Spatial Stage (Left Wing · Pixel Stage · Right Wing) */
          <section
            data-testid="battle-stage-tier"
            style={{ height: viewportPreset.stageHeight }}
            className="shrink-0 w-full flex items-center justify-between gap-2 px-2 py-1 overflow-hidden border-b border-[#343e5c] bg-[#0e1220]"
          >
            <BattleLeftWing
              width={viewportPreset.wingWidth}
              dimmed={isDeepLanguagePhase}
              isTutorial={isTutorial}
              heroLevel={hero.level}
              heroHp={heroHp}
              heroMaxHp={effectiveMaxHp}
              heroShield={heroShield}
              heroAtk={effectiveAtk}
              heroDef={stats.def}
              heroClassIcon={heroClassSpec.icon}
              heroClassName={localizedHeroClassName}
              heroClassColor={heroClassSpec.accentColor}
              heroClassDesc={localizedHeroClassDesc}
              ultimateCharge={ultimateCharge}
              comboStreak={comboStreak}
              freeMistakeShieldsLeft={freeMistakeShieldsLeft}
              freeMistakeShieldMax={setBonusSummary.totals.freeMistakeShieldPerBattle}
              dodgeCritBuff={dodgeCritBuff}
              focusGauge={focusGauge}
              focusPreview={focusPreview}
              noMicMode={noMicMode}
              onToggleNoMicMode={handleToggleNoMicMode}
              combatStance={combatStance}
              stanceSwitchedThisTurn={stanceSwitchedThisTurn}
              flowStanceUnlocked={flowStanceUnlocked}
              onSelectStance={handleSelectCombatStance}
              liveMana={liveMana}
              liveManaArmed={liveManaArmed}
              onToggleLiveMana={handleToggleLiveMana}
              hotkeyHintsEnabled={hotkeyHintsEnabled}
              gamepadConnected={gamepadConnected}
              tutorialStepNumber={tutorialStepNum}
              tutorialTotalSteps={tutorialTotalSteps}
              tutorialTip={localizedTutorialTip}
            />

            {/* Center Crisp Integer-Scaled Pixel Canvas + Spatial Overlays */}
            <div
              style={{
                width: viewportPreset.canvasCssWidth,
                height: viewportPreset.canvasCssHeight,
              }}
              className={`relative shrink-0 overflow-hidden border-2 bg-[#121624] ${
                bossEnrageState.isEnraged && !outcome
                  ? 'boss-enrage-arena-pulse'
                  : bossEnraged
                    ? 'border-rose-500 shadow-[0_0_20px_rgba(244,63,94,0.3)]'
                    : 'border-[#343e5c]'
              }`}
            >
              {!(hero.parallaxEnabled ?? true) && (
                <>
                  <PixelImage
                    src={chapter.backdropUrl}
                    alt={chapter.nameVi}
                    className="absolute inset-0 w-full h-full object-cover"
                    fallbackLabel={chapter.nameEn}
                  />
                  <div className="absolute inset-0 bg-gradient-to-b from-[#121624]/75 via-[#121624]/40 to-[#121624]/90" />
                </>
              )}

              <Suspense fallback={null}>
                <BattlePixelStage
                  hero={hero}
                  combatEvent={combatStageEvent}
                  fastBattleMode={isFastBattle}
                  enemyNameVi={encounter.nameVi}
                  enemyEnraged={bossEnraged}
                  enemyBroken={isEnemyBroken}
                  enemy={{
                    id: encounter.id,
                    name: encounter.nameVi,
                    chapterId: encounter.chapterId,
                    isBoss: encounter.kind === 'boss',
                    isElite: encounter.kind === 'elite',
                    sprite: encounter.sprite,
                    kind: encounter.kind,
                  }}
                  equippedCompanion={stageCompanionId}
                  companionEvolutionStage={stageCompanionEvolution}
                  weatherType={stageWeatherType}
                  battleMode={battleWeatherMode}
                  floatingTextEvents={floatingTextEvents}
                  monsterTelegraph={phase === 'ENEMY_DEFENSE' && !outcome}
                  monsterStunned={enemyStunnedByCompanion || isEnemyBroken}
                  monsterDefeated={enemyHp <= 0}
                  viewportCrop={viewportPreset.canvasCrop}
                  integerScale={viewportPreset.scale}
                  className="z-10"
                />
              </Suspense>

              <SpatialArenaOverlays
                isTutorial={isTutorial}
                combatStance={combatStance}
                liveMana={liveMana}
                liveManaArmed={liveManaArmed}
                skillLocks={skillLocks}
                bossPhase2Rule={bossPhase2Rule}
                isInkReadingHidden={isInkReadingHidden}
                showBossEnrageBanner={showBossEnrageBanner && !outcome}
                enemyIntentType={enemyIntentType}
                expectedEnemyDamage={expectedEnemyDamage}
                enemyDefenseSec={enemyDefenseSec}
                banners={banners}
                companionName={companionStageLabel}
                companionColor={activeGachaCompanion?.accentColor ?? '#fcd34d'}
                companionReady={canActivateCompanionUltimate}
                showPhaseMiniBar={isDeepLanguagePhase}
                heroHp={heroHp}
                heroMaxHp={effectiveMaxHp}
                enemyHp={enemyHp}
                enemyMaxHp={encounter.maxHp}
              />
            </div>

            <BattleRightWing
              width={viewportPreset.wingWidth}
              dimmed={isDeepLanguagePhase}
              enemyNameVi={displayEnemyName}
              enemyHp={enemyHp}
              enemyMaxHp={encounter.maxHp}
              bossEnraged={bossEnraged}
              weaknessIcon={enemyWeakness.icon}
              weaknessLabel={localizedWeaknessLabel}
              weaknessColor={enemyWeakness.accentColor}
              breakShield={enemyBreakShield}
              breakMaxShield={enemyWeakness.maxShield}
              isEnemyBroken={isEnemyBroken}
              gachaCompanion={
                activeGachaCompanion
                  ? {
                      id: activeGachaCompanion.id,
                      nameVi:
                        lang === 'en'
                          ? activeGachaCompanion.titleEn
                          : activeGachaCompanion.nameVi,
                      accentColor: activeGachaCompanion.accentColor,
                      perkLabelVi: activeGachaCompanion.perkLabelVi,
                      level: gachaCompanionLevel,
                    }
                  : null
              }
              companionRage={companionRage}
              companionRageCost={companionUltimate?.rageCost ?? 100}
              companionUltName={companionUltimate?.nameVi}
              companionUltDesc={companionUltimate?.descriptionVi}
              canActivateCompanionUlt={canActivateCompanionUltimate}
              onActivateCompanionUlt={handleActivateCompanionUltimate}
              legacyCompanion={
                !activeGachaCompanion && activeCompanion
                  ? {
                      id: activeCompanion.id,
                      name:
                        lang === 'en'
                          ? t(`town.legacyCompanion.${activeCompanion.id}`)
                          : activeCompanion.stageNamesVi[companionStage - 1],
                      skillName: activeCompanion.activeSkillNameVi,
                      accentColor: activeCompanion.accentColor,
                      stage: companionStage,
                      used: petSkillUsed,
                      canUse: canUseCompanionSkill,
                    }
                  : null
              }
              onUseLegacyCompanion={handleUseCompanionSkill}
              statusItems={compressedStatusItems}
              affixLogs={isTutorial ? [] : affixLogs}
              hotkeyHintsEnabled={hotkeyHintsEnabled}
              enemyIntentType={enemyIntentType}
              enemyIntentSummary={localizedIntentSummary}
              expectedEnemyDamage={expectedEnemyDamage}
            />
          </section>
        ) : (
          /* Mobile Portrait Stage (canvasCssWidth <= 352px, zero horizontal overflow) */
          <section
            data-testid="battle-stage-tier"
            className="shrink-0 w-full flex flex-col items-center bg-[#0e1220] border-b border-[#343e5c] overflow-hidden"
          >
            {/* Compact Mobile HP & Companion / Status Strip */}
            <div className="w-full px-3 py-1 flex items-center justify-between gap-2 text-[10px] font-mono-num bg-[#121624] border-b border-[#262f4b]">
              <div className="flex items-center gap-1.5 min-w-0">
                <span className="text-emerald-300 font-bold whitespace-nowrap">
                  HP {heroHp}/{effectiveMaxHp}
                </span>
                {heroShield > 0 && (
                  <span className="text-cyan-300 font-bold">+{heroShield}🛡️</span>
                )}
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                {activeGachaCompanion && companionUltimate && (
                  <button
                    type="button"
                    disabled={!canActivateCompanionUltimate}
                    onClick={handleActivateCompanionUltimate}
                    className={`px-1.5 py-0.5 border text-[9px] font-bold ${
                      canActivateCompanionUltimate
                        ? 'bg-amber-400 border-yellow-100 text-[#121624] animate-pulse'
                        : 'bg-[#1c2236] border-[#343e5c] text-sky-300'
                    }`}
                  >
                    R {Math.round((companionRage / companionUltimate.rageCost) * 100)}%
                  </button>
                )}
                {compressedStatusItems.length > 0 && (
                  <button
                    type="button"
                    data-testid="mobile-status-sheet-btn"
                    onClick={() => setStatusSheetOpen(true)}
                    className="px-1.5 py-0.5 border border-amber-400/70 bg-amber-950/70 text-amber-200 text-[9px] font-bold cursor-pointer"
                  >
                    +{compressedStatusItems.length}
                  </button>
                )}
                <span className="text-rose-300 font-bold whitespace-nowrap">
                  {enemyHp}/{encounter.maxHp}
                </span>
              </div>
            </div>

            {!isDeepLanguagePhase && (
              <div
                style={{
                  width: viewportPreset.canvasCssWidth,
                  height: viewportPreset.canvasCssHeight,
                }}
                className={`relative my-1 overflow-hidden border-2 bg-[#121624] ${
                  bossEnrageState.isEnraged && !outcome
                    ? 'boss-enrage-arena-pulse'
                    : bossEnraged
                      ? 'border-rose-500'
                      : 'border-[#343e5c]'
                }`}
              >
                <Suspense fallback={null}>
                  <BattlePixelStage
                    hero={hero}
                    combatEvent={combatStageEvent}
                    fastBattleMode={isFastBattle}
                    enemyNameVi={encounter.nameVi}
                    enemyEnraged={bossEnraged}
                    enemyBroken={isEnemyBroken}
                    enemy={{
                      id: encounter.id,
                      name: encounter.nameVi,
                      chapterId: encounter.chapterId,
                      isBoss: encounter.kind === 'boss',
                      isElite: encounter.kind === 'elite',
                      sprite: encounter.sprite,
                      kind: encounter.kind,
                    }}
                    equippedCompanion={stageCompanionId}
                    companionEvolutionStage={stageCompanionEvolution}
                    weatherType={stageWeatherType}
                    battleMode={battleWeatherMode}
                    floatingTextEvents={floatingTextEvents}
                    monsterTelegraph={phase === 'ENEMY_DEFENSE' && !outcome}
                    monsterStunned={enemyStunnedByCompanion || isEnemyBroken}
                    monsterDefeated={enemyHp <= 0}
                    viewportCrop={viewportPreset.canvasCrop}
                    integerScale={viewportPreset.scale}
                    className="z-10"
                  />
                </Suspense>

                <SpatialArenaOverlays
                  compact
                  isTutorial={isTutorial}
                  combatStance={combatStance}
                  liveMana={liveMana}
                  liveManaArmed={liveManaArmed}
                  skillLocks={skillLocks}
                  bossPhase2Rule={bossPhase2Rule}
                  isInkReadingHidden={isInkReadingHidden}
                  showBossEnrageBanner={showBossEnrageBanner && !outcome}
                  enemyIntentType={enemyIntentType}
                  expectedEnemyDamage={expectedEnemyDamage}
                  enemyDefenseSec={enemyDefenseSec}
                  banners={banners}
                />
              </div>
            )}
          </section>
        )}

        {/* === TIER 3: COMMAND & CHALLENGE TRAY (312px Desktop / 236px itch-B / 316px itch-A / flexible Mobile) === */}
        <section
          data-testid="battle-command-tray"
          className={`flex-1 min-h-0 flex flex-col overflow-y-auto overflow-x-hidden bg-[#161c2e] ${
            viewportPreset.isMobile
              ? 'px-4 py-2 space-y-2 safe-bottom-pad'
              : 'px-3 py-2 space-y-2'
          }`}
        >
          {/* Mobile Mini Tactical Bar (Focus · Live Mana · Stance) */}
          {viewportPreset.isMobile && bossIntroDone && !isTutorial && !outcome && (
            <div className="flex items-center justify-between gap-1.5 px-2 py-1 bg-[#121624] border border-[#343e5c] text-[10px] shrink-0">
              <span className="font-mono-num text-amber-200 truncate">
                F:{focusGauge.value} ★{t(`battle.tactical.skillShort.${focusGauge.highlightedSkill}`)}
              </span>
              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  disabled={liveMana <= 0}
                  onClick={handleToggleLiveMana}
                  className={`px-1.5 py-1 border font-bold text-[10px] ${
                    liveManaArmed
                      ? 'bg-cyan-400 border-white text-[#121624]'
                      : 'bg-[#1c2236] border-sky-400/60 text-sky-200 disabled:opacity-40'
                  }`}
                >
                  💎{liveMana}
                </button>
                <button
                  type="button"
                  onClick={() => handleSelectCombatStance(cycleCombatStance(combatStance, flowStanceUnlocked))}
                  disabled={stanceSwitchedThisTurn}
                  className="px-1.5 py-1 border border-[#414d70] bg-[#1c2236] text-slate-100 font-bold text-[10px] disabled:opacity-50"
                >
                  {combatStance === 'guard' ? '🛡️' : combatStance === 'assault' ? '⚔️' : '✨'}
                </button>
              </div>
            </div>
          )}

          {/* Interactive Tutorial Step Banner (compact) */}
          {isTutorial && activeTutorialGuide && !outcome && (
            <div className="bg-[#1c2236] border border-amber-400/80 px-3 py-1.5 text-xs shrink-0">
              <span className="font-bold text-amber-300 mr-2">
                {localizedTutorialTitle}:
              </span>
              <span className="text-white">{localizedTutorialDesc}</span>
            </div>
          )}

          {/* BOSS INTRO ROLEPLAY DIALOGUE */}
          {!bossIntroDone && bossIntro && !outcome && (
            <div className="p-3 bg-[#121624] border-2 border-amber-400/70 space-y-2.5">
              <div className="flex items-start justify-between gap-2">
                <div className="space-y-1 min-w-0">
                  <div className="flex items-center gap-1.5 text-[11px] font-pixel text-amber-400">
                    <MessageSquare className="w-3.5 h-3.5 shrink-0" />
                    <span>
                      {bossIntro.speakerTitleVi} {t('battle.hud.bossChallengeLabel')}
                    </span>
                  </div>
                  <p className="text-sm sm:text-base font-bold text-white leading-snug">
                    &ldquo;{bossIntro.quoteEn}&rdquo;
                  </p>
                  <p className="text-[11px] text-slate-300 italic">{bossIntro.quoteVi}</p>
                </div>
                <button
                  type="button"
                  onClick={() => speakSingleWord(bossIntro.quoteEn)}
                  className="pixel-btn px-2.5 py-1.5 bg-[#262e47] hover:bg-[#323d5e] border-[#4b5b87] text-sky-300 text-xs font-bold inline-flex items-center gap-1 shrink-0 cursor-pointer"
                >
                  <Volume2 className="w-3.5 h-3.5" />
                  <span>{t('battle.hud.listenBtn')}</span>
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {bossIntro.choices.map((ch, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => handleBossIntroChoice(ch)}
                    className={`p-2.5 min-h-[44px] text-left border-2 space-y-0.5 cursor-pointer ${
                      ch.effectType === 'pierce'
                        ? 'bg-rose-950/35 border-rose-500/60 hover:border-rose-400'
                        : 'bg-sky-950/35 border-sky-500/60 hover:border-sky-400'
                    }`}
                  >
                    <div className="text-[11px] font-bold text-amber-300">
                      {ch.subVi} · {ch.effectSummaryVi}
                    </div>
                    <div className="text-xs font-semibold text-white">{ch.labelEn}</div>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* === PHASE A: PLAYER ATTACK CHOICE === */}
          {bossIntroDone && phase === 'PLAYER_SELECT' && !outcome && (
            <div className="flex-1 flex flex-col justify-between md:justify-start gap-2">
              <div className="hidden md:flex items-center justify-between gap-2 border-b border-[#343e5c] pb-1.5 text-xs">
                <div className="font-semibold text-white flex items-center gap-2">
                  <span>{t('battle.selectAttack')}</span>
                  {!isTutorial && (
                    <span className="text-[10px] font-mono-num text-amber-300">
                      · {t('battle.hud.ultChargeShort', { pct: ultimateCharge })}
                    </span>
                  )}
                </div>
                <div className="text-[11px] text-slate-400">
                  {t('battle.enemyIntent')}{' '}
                  <strong
                    className={
                      nextEnemyIntent === 'dodge' ? 'text-rose-400' : 'text-sky-400'
                    }
                  >
                    {localizedIntentSummary}
                  </strong>
                </div>
              </div>

              {/* Mobile Mid-Screen Battle Summary Card (fills empty mid space on 375x812 cleanly) */}
              <div
                data-testid="battle-mobile-summary-card"
                className="md:hidden my-auto bg-[#121624] border border-[#343e5c] p-3 space-y-2.5 min-w-0"
              >
                <div className="flex items-center justify-between gap-2 pb-1.5 border-b border-[#262f4b]">
                  <span className="font-pixel text-[11px] text-amber-300 truncate">
                    {t('battle.hud.mobileSummaryTitle')}
                  </span>
                  <span className="text-[10px] font-mono-num text-slate-300 shrink-0">
                    ATK {effectiveAtk} · DEF {stats.def}
                  </span>
                </div>

                {/* Enemy Weakness + Next Intent */}
                <div className="grid grid-cols-2 gap-2 text-[10px] min-w-0">
                  <div className="p-2 bg-[#161c2e] border border-[#2c3654] space-y-0.5 min-w-0">
                    <div className="text-[9px] text-slate-400 uppercase tracking-wide truncate">
                      {t('battle.hud.weaknessLabel')}
                    </div>
                    <div
                      className="font-bold flex items-center gap-1 min-w-0"
                      style={{ color: enemyWeakness.accentColor }}
                    >
                      <span aria-hidden="true">{enemyWeakness.icon}</span>
                      <span className="truncate">{localizedWeaknessLabel}</span>
                      <span className="font-mono-num text-[9px] text-slate-300 shrink-0">
                        {isEnemyBroken
                          ? t('battle.hud.breakShort')
                          : `${enemyBreakShield}/${enemyWeakness.maxShield}`}
                      </span>
                    </div>
                  </div>

                  <div
                    className={`p-2 border space-y-0.5 min-w-0 ${
                      nextEnemyIntent === 'dodge'
                        ? 'bg-rose-950/35 border-rose-400/55'
                        : 'bg-sky-950/30 border-sky-400/45'
                    }`}
                  >
                    <div className="text-[9px] text-slate-300 uppercase tracking-wide truncate">
                      {t('battle.hud.intentLabel')}
                    </div>
                    <div
                      className={`font-bold truncate ${
                        nextEnemyIntent === 'dodge' ? 'text-rose-300' : 'text-sky-300'
                      }`}
                    >
                      {nextEnemyIntent === 'dodge' ? '💥 ' : '⚔️ '}
                      {localizedIntentSummary}
                    </div>
                  </div>
                </div>

                {/* Stance + Compact Focus Bar (or Tutorial Guidance) */}
                {!isTutorial ? (
                  <div className="p-2 bg-[#161c2e] border border-[#2c3654] space-y-1.5">
                    <div className="flex items-center justify-between gap-2 text-[10px] font-mono-num">
                      <span className="font-bold text-slate-100 truncate">
                        {combatStance === 'guard'
                          ? '🛡️ '
                          : combatStance === 'assault'
                            ? '⚔️ '
                            : '✨ '}
                        {t('battle.hud.stanceLabel')}: {currentStanceLabel}
                      </span>
                      <span
                        className="font-bold shrink-0"
                        style={{ color: FOCUS_ZONE_TOKENS[focusGauge.zone].textHex }}
                      >
                        {focusGauge.value}/100 · {focusGauge.damageMultiplier.toFixed(2)}×
                      </span>
                    </div>
                    <div className="relative h-2.5 bg-[#0e1220] border border-[#343e5c] overflow-hidden flex">
                      <div
                        className="h-full w-[35%] opacity-80"
                        style={{ backgroundColor: FOCUS_ZONE_TOKENS.neutral.barHex }}
                      />
                      <div
                        className="h-full w-[40%] opacity-85"
                        style={{ backgroundColor: FOCUS_ZONE_TOKENS.sweet.barHex }}
                      />
                      <div className="h-full w-[25%] lq-pattern-overheat" />
                      <div
                        aria-hidden="true"
                        className="absolute inset-y-0 w-1 bg-white"
                        style={{
                          left: `calc(${Math.max(0, Math.min(98, focusGauge.value))}% - 2px)`,
                        }}
                      />
                    </div>
                    <div className="flex items-center justify-between text-[9px] text-slate-400">
                      <span className="truncate">{localizedHeroClassName}</span>
                      <span className="text-sky-300 font-bold shrink-0">
                        ★{t(`battle.tactical.skillShort.${focusGauge.highlightedSkill}`)}
                      </span>
                    </div>
                  </div>
                ) : (
                  <div className="p-2.5 bg-[#161c2e] border border-amber-400/50 space-y-1.5">
                    <div className="flex items-center justify-between gap-2 text-[10px]">
                      <span className="font-pixel text-emerald-300 truncate">
                        {activeTutorialGuide?.mode === 'player_heavy'
                          ? t('battle.heavyStrike')
                          : t('battle.normalStrike')}
                      </span>
                      <span className="px-1.5 py-0.5 bg-amber-500/20 border border-amber-400/60 text-amber-200 font-mono-num text-[9px] font-bold shrink-0">
                        {t('battle.hud.tutorialStepProgress', {
                          step: tutorialStepNum ?? 1,
                          total: tutorialTotalSteps,
                        })}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-200 leading-snug">
                      {activeTutorialGuide?.mode === 'player_heavy'
                        ? t('battle.heavyStrikeDesc')
                        : t('battle.normalStrikeDesc')}
                    </p>
                    {localizedTutorialTip && (
                      <p className="text-[10px] text-amber-200/90 leading-snug pt-1 border-t border-[#2c3654]">
                        💡 {localizedTutorialTip}
                      </p>
                    )}
                  </div>
                )}
              </div>

              {/* Mobile One-Handed Thumb-Zone 2-Column Skill Grid (< md) — anchored to bottom 40% */}
              <div className="grid grid-cols-2 gap-2 md:hidden mt-auto">
                <button
                  type="button"
                  data-testid="battle-normal-attack-mobile"
                  disabled={normalLockedByTutorial}
                  onClick={() => handleSelectAttackStance('normal')}
                  className={`battle-touch-btn min-h-[52px] text-left p-2.5 border-2 transition-colors flex flex-col justify-between gap-0.5 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                    !normalLockedByTutorial &&
                    isTutorial &&
                    activeTutorialGuide?.mode === 'player_normal'
                      ? 'bg-emerald-950/40 border-emerald-400'
                      : 'bg-[#121624] border-[#343e5c] active:border-emerald-400'
                  }`}
                >
                  <span className="flex items-center gap-1 font-pixel text-[11px] text-emerald-400 leading-tight">
                    <Swords className="w-3.5 h-3.5 shrink-0" />
                    <span>{t('battle.normalStrikeShort')}</span>
                    {renderGamepadBadge('A')}
                  </span>
                  <span className="text-[10px] font-mono-num text-slate-300">
                    1.0× · 15%{t('battle.hud.critShortCompact')}
                  </span>
                </button>

                <button
                  type="button"
                  disabled={heavyLockedByTutorial}
                  onClick={() => handleSelectAttackStance('heavy')}
                  className={`battle-touch-btn min-h-[52px] text-left p-2.5 border-2 transition-colors flex flex-col justify-between gap-0.5 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                    !heavyLockedByTutorial &&
                    isTutorial &&
                    activeTutorialGuide?.mode === 'player_heavy'
                      ? 'bg-rose-950/45 border-amber-400'
                      : 'bg-[#121624] border-[#343e5c] active:border-amber-400'
                  }`}
                >
                  <span className="flex items-center gap-1 font-pixel text-[11px] text-amber-400 leading-tight">
                    <Flame className="w-3.5 h-3.5 shrink-0" />
                    <span>{t('battle.heavyStrikeShort')}</span>
                    {renderGamepadBadge('B')}
                  </span>
                  <span className="text-[10px] font-mono-num text-rose-300">
                    {(
                      1.75 *
                      (1 +
                        companionPerks.heavyAndVoiceBonus +
                        bossRushEffects.heavyAndVoiceDmgBonus)
                    ).toFixed(2)}
                    × · {t('battle.hud.critShort')}
                  </span>
                </button>

                {!isTutorial && (
                  <button
                    type="button"
                    disabled={voiceChantCooldown > 0}
                    onClick={handleStartVoiceChant}
                    className={`battle-touch-btn min-h-[52px] text-left p-2.5 border-2 transition-colors flex flex-col justify-between gap-0.5 ${
                      voiceChantCooldown > 0
                        ? 'bg-[#121624]/70 border-[#2c3654] opacity-55 cursor-not-allowed'
                        : 'bg-[#121624] border-cyan-500/70 active:border-cyan-300 cursor-pointer'
                    }`}
                  >
                    <span className="flex items-center gap-1 font-pixel text-[11px] text-cyan-300 leading-tight">
                      <Mic className="w-3.5 h-3.5 shrink-0" />
                      <span>{t('battle.voiceChantShort')}</span>
                      {renderGamepadBadge('X')}
                    </span>
                    <span
                      className={`text-[10px] font-mono-num ${
                        voiceChantCooldown > 0 ? 'text-amber-300' : 'text-cyan-200'
                      }`}
                    >
                      {voiceChantCooldown > 0
                        ? t('battle.cooldownShort', { count: voiceChantCooldown })
                        : '1.35–1.65×'}
                    </span>
                  </button>
                )}

                {!isTutorial && (
                  <button
                    type="button"
                    disabled={ultimateCharge < 100}
                    onClick={handleStartSpeakingUltimate}
                    className={`battle-touch-btn min-h-[52px] text-left p-2.5 border-2 transition-colors flex flex-col justify-between gap-0.5 ${
                      ultimateCharge >= 100
                        ? 'bg-gradient-to-br from-amber-950/80 via-rose-950/80 to-purple-950/80 border-amber-400 cursor-pointer'
                        : 'bg-[#121624]/70 border-[#2c3654] opacity-60 cursor-not-allowed'
                    }`}
                  >
                    <span className="flex items-center gap-1 font-pixel text-[11px] text-amber-300 leading-tight">
                      <Sparkles className="w-3.5 h-3.5 shrink-0" />
                      <span>{t('battle.ultimate')}</span>
                      {renderGamepadBadge('Y')}
                    </span>
                    <span className="text-[10px] font-mono-num text-amber-200">
                      {ultimateCharge >= 100
                        ? t('battle.ultimateReady')
                        : `${ultimateCharge}%`}
                    </span>
                  </button>
                )}

                {!isTutorial && (
                  <button
                    type="button"
                    data-testid="battle-language-weapon-btn-mobile"
                    disabled={weaponCooldown > 0}
                    onClick={() => void handleOpenLanguageWeapon()}
                    className={`battle-touch-btn col-span-2 min-h-[44px] text-left px-3 py-2 border-2 transition-colors flex items-center justify-between gap-2 ${
                      weaponCooldown > 0
                        ? 'bg-[#121624]/70 border-[#2c3654] opacity-55 cursor-not-allowed'
                        : 'bg-gradient-to-r from-[#14202c] to-[#1e1930] border-emerald-400/75 text-emerald-200 cursor-pointer'
                    }`}
                  >
                    <span className="font-pixel text-[11px] truncate">
                      {isCjkWeaponMode
                        ? t('battle.languageWeapon.radicalShort')
                        : t('battle.languageWeapon.morphemeShort')}
                    </span>
                    <span className="text-[10px] font-mono-num shrink-0">
                      {weaponCooldown > 0
                        ? t('battle.languageWeapon.cooldown', { count: weaponCooldown })
                        : '[C]'}
                    </span>
                  </button>
                )}

                {!isTutorial && isCjkWeaponMode && (
                  <>
                    <button
                      type="button"
                      data-testid="battle-tone-blade-btn-mobile"
                      onClick={() => {
                        playClick();
                        setToneBladeOpen(true);
                      }}
                      className="battle-touch-btn min-h-[44px] px-2.5 border-2 border-teal-400/80 bg-[#102226] text-teal-200 font-pixel text-[10px] flex items-center justify-between gap-1 cursor-pointer"
                    >
                      <span>{t('battle.toneBladeShort')}</span>
                      <span className="font-mono-num text-[9px]">[V]</span>
                    </button>
                    <button
                      type="button"
                      data-testid="battle-celestial-brush-btn-mobile"
                      disabled={inkBottles.current <= 0}
                      onClick={() => {
                        playClick();
                        setCelestialBrushOpen(true);
                      }}
                      className="battle-touch-btn min-h-[44px] px-2.5 border-2 border-amber-400/80 bg-[#1f1916] text-amber-200 font-pixel text-[10px] flex items-center justify-between gap-1 cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
                    >
                      <span>{t('battle.celestialBrushShort')}</span>
                      <span className="font-mono-num text-[9px]">🖋️{inkBottles.current}/{inkBottles.max}</span>
                    </button>
                  </>
                )}
              </div>

              {/* Desktop & itch.io Compact Skill Grid (md+) */}
              <div
                className={`hidden md:grid ${
                  isTutorial ? 'md:grid-cols-2' : 'md:grid-cols-3'
                } gap-2.5`}
              >
                <button
                  type="button"
                  data-testid="battle-normal-attack"
                  disabled={normalLockedByTutorial}
                  onMouseEnter={() => setHoveredSkill(focusGauge.highlightedSkill === 'listening' ? 'listening' : 'reading')}
                  onMouseLeave={() => setHoveredSkill(null)}
                  onFocus={() => setHoveredSkill(focusGauge.highlightedSkill === 'listening' ? 'listening' : 'reading')}
                  onBlur={() => setHoveredSkill(null)}
                  onClick={() => handleSelectAttackStance('normal')}
                  className={`battle-touch-btn text-left p-3 border-2 transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                    !normalLockedByTutorial &&
                    isTutorial &&
                    activeTutorialGuide?.mode === 'player_normal'
                      ? 'bg-emerald-950/40 border-emerald-400'
                      : 'bg-[#121624] border-[#343e5c] hover:border-emerald-400'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1.5 mb-1">
                    <span className="flex items-center gap-1.5 font-pixel text-xs text-emerald-400">
                      <Swords className="w-3.5 h-3.5 shrink-0" />
                      {t('battle.normalStrike')}
                      {renderHotkeyBadge('Q', 'bg-[#181e30] border-emerald-400/70 text-emerald-300')}
                      {renderGamepadBadge('A')}
                    </span>
                    <span className="text-[11px] font-mono-num text-slate-300 shrink-0">
                      1.0× · 15%{t('battle.hud.critShortCompact')}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-300 line-clamp-2 leading-snug">
                    {t('battle.normalStrikeDesc')}
                  </p>
                </button>

                <button
                  type="button"
                  disabled={heavyLockedByTutorial}
                  onMouseEnter={() => setHoveredSkill('writing')}
                  onMouseLeave={() => setHoveredSkill(null)}
                  onFocus={() => setHoveredSkill('writing')}
                  onBlur={() => setHoveredSkill(null)}
                  onClick={() => handleSelectAttackStance('heavy')}
                  className={`battle-touch-btn text-left p-3 border-2 transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                    !heavyLockedByTutorial &&
                    isTutorial &&
                    activeTutorialGuide?.mode === 'player_heavy'
                      ? 'bg-rose-950/45 border-amber-400'
                      : 'bg-[#121624] border-[#343e5c] hover:border-amber-400'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1.5 mb-1">
                    <span className="flex items-center gap-1.5 font-pixel text-xs text-amber-400">
                      <Flame className="w-3.5 h-3.5 shrink-0" />
                      {t('battle.heavyStrike')}
                      {renderHotkeyBadge('W', 'bg-[#181e30] border-amber-400/70 text-amber-300')}
                      {renderGamepadBadge('B')}
                    </span>
                    <span className="text-[11px] font-mono-num text-rose-300 shrink-0">
                      {(
                        1.75 *
                        (1 +
                          companionPerks.heavyAndVoiceBonus +
                          bossRushEffects.heavyAndVoiceDmgBonus)
                      ).toFixed(2)}
                      × · {t('battle.hud.critShort')}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-300 line-clamp-2 leading-snug">
                    {t('battle.heavyStrikeDesc')}
                  </p>
                </button>

                {!isTutorial && (
                  <button
                    type="button"
                    disabled={voiceChantCooldown > 0}
                    onMouseEnter={() => setHoveredSkill('speaking')}
                    onMouseLeave={() => setHoveredSkill(null)}
                    onFocus={() => setHoveredSkill('speaking')}
                    onBlur={() => setHoveredSkill(null)}
                    onClick={handleStartVoiceChant}
                    className={`battle-touch-btn text-left p-3 border-2 transition-colors ${
                      voiceChantCooldown > 0
                        ? 'bg-[#121624]/70 border-[#2c3654] opacity-55 cursor-not-allowed'
                        : 'bg-[#121624] border-cyan-500/70 hover:border-cyan-300 hover:bg-cyan-950/25 cursor-pointer'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1.5 mb-1">
                      <span className="flex items-center gap-1.5 font-pixel text-xs text-cyan-300">
                        <Mic className="w-3.5 h-3.5 shrink-0" />
                        {t('battle.voiceChant')}
                        {renderHotkeyBadge('E', 'bg-[#181e30] border-cyan-400/70 text-cyan-200')}
                        {renderGamepadBadge('X')}
                      </span>
                      <span
                        className={`text-[10px] font-mono-num font-semibold shrink-0 ${
                          voiceChantCooldown > 0 ? 'text-amber-300' : 'text-cyan-200'
                        }`}
                      >
                        {voiceChantCooldown > 0
                          ? t('battle.cooldownTurns', { count: voiceChantCooldown })
                          : `CD ${voiceChantBaseCooldown}`}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-300 line-clamp-2 leading-snug">
                      {t('battle.voiceChantDesc')}
                    </p>
                  </button>
                )}
              </div>

              {/* Desktop Secondary Actions Row: Ultimate · Language Weapon · CJK Tools */}
              {!isTutorial && (
                <div className="hidden md:flex items-center gap-2">
                  <button
                    type="button"
                    disabled={ultimateCharge < 100}
                    onMouseEnter={() => setHoveredSkill('speaking')}
                    onMouseLeave={() => setHoveredSkill(null)}
                    onClick={handleStartSpeakingUltimate}
                    className={`battle-touch-btn flex-1 min-w-0 px-3 py-2 border-2 flex items-center justify-between gap-2 text-left transition-all ${
                      ultimateCharge >= 100
                        ? 'bg-gradient-to-r from-amber-950/80 via-rose-950/80 to-purple-950/80 border-amber-400 hover:border-amber-300 cursor-pointer shadow-[0_0_16px_rgba(251,191,36,0.25)]'
                        : 'bg-[#121624]/70 border-[#2c3654] opacity-65 cursor-not-allowed'
                    }`}
                  >
                    <span className="flex items-center gap-1.5 font-pixel text-xs text-amber-300 truncate">
                      <Mic className="w-3.5 h-3.5 shrink-0" />
                      <span>{t('battle.hud.speakingUlt')}</span>
                    </span>
                    <span className="font-mono-num text-[11px] font-bold text-amber-200 shrink-0">
                      {ultimateCharge}%/100%
                    </span>
                  </button>

                  <button
                    type="button"
                    data-testid="battle-language-weapon-btn"
                    disabled={weaponCooldown > 0}
                    onMouseEnter={() => setHoveredSkill('reading')}
                    onMouseLeave={() => setHoveredSkill(null)}
                    onClick={() => void handleOpenLanguageWeapon()}
                    className={`battle-touch-btn flex-1 min-w-0 px-3 py-2 border-2 flex items-center justify-between gap-2 text-left transition-colors ${
                      weaponCooldown > 0
                        ? 'bg-[#121624]/70 border-[#2c3654] opacity-55 cursor-not-allowed'
                        : isCjkWeaponMode
                          ? 'bg-[#241621] border-rose-400/80 hover:border-rose-300 cursor-pointer'
                          : 'bg-[#132422] border-emerald-400/80 hover:border-emerald-300 cursor-pointer'
                    }`}
                  >
                    <span className="font-pixel text-xs text-emerald-300 flex items-center gap-1.5 truncate">
                      <span className="truncate">
                        {isCjkWeaponMode
                          ? `🀄 ${t('battle.languageWeapon.radicalShort')}`
                          : `⚗️ ${t('battle.languageWeapon.morphemeShort')}`}
                      </span>
                      {renderHotkeyBadge('C', 'bg-[#181e30] border-emerald-400/70 text-emerald-200')}
                    </span>
                    <span className="text-[10px] font-mono-num font-bold text-amber-300 shrink-0">
                      {weaponCooldown > 0
                        ? t('battle.languageWeapon.cooldown', { count: weaponCooldown })
                        : t('battle.hud.readyTag')}
                    </span>
                  </button>

                  {isCjkWeaponMode && (
                    <>
                      <button
                        type="button"
                        data-testid="battle-tone-blade-btn"
                        onClick={() => {
                          playClick();
                          setToneBladeOpen(true);
                        }}
                        className="battle-touch-btn px-3 py-2 border-2 border-teal-400/80 hover:border-teal-300 bg-[#102226] text-teal-200 font-pixel text-xs flex items-center gap-1.5 cursor-pointer shrink-0"
                      >
                        <span>{t('battle.toneBladeShort')}</span>
                        {renderHotkeyBadge('V', 'bg-[#181e30] border-teal-400/70 text-teal-200')}
                      </button>
                      <button
                        type="button"
                        data-testid="battle-celestial-brush-btn"
                        disabled={inkBottles.current <= 0}
                        onClick={() => {
                          playClick();
                          setCelestialBrushOpen(true);
                        }}
                        className="battle-touch-btn px-3 py-2 border-2 border-amber-400/80 hover:border-amber-300 bg-[#1f1916] text-amber-200 font-pixel text-xs flex items-center gap-1.5 cursor-pointer shrink-0 disabled:opacity-45 disabled:cursor-not-allowed"
                      >
                        <span>{t('battle.celestialBrushShort')}</span>
                        <span className="font-mono-num text-[10px]">
                          {inkBottles.current}/{inkBottles.max}
                        </span>
                        {renderHotkeyBadge('B', 'bg-[#181e30] border-amber-400/70 text-amber-200')}
                      </button>
                    </>
                  )}
                </div>
              )}
            </div>
          )}

        {/* === PHASE LANGUAGE WEAPON (Wave 37: Morpheme Forge / Collocation / Radical Fusion) === */}
        {bossIntroDone && phase === 'LANGUAGE_WEAPON' && !outcome && (
          <div
            data-testid="battle-language-weapon-panel"
            className="pixel-panel bg-[#121624] border-2 border-emerald-400/80 p-4 sm:p-5 space-y-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#343e5c] pb-2.5">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-pixel text-xs sm:text-sm text-emerald-300">
                  {isCjkWeaponMode
                    ? `🀄 ${t('battle.languageWeapon.radicalTitle')}`
                    : `⚗️ ${t('battle.languageWeapon.morphemeTitle')}`}
                </span>
                {!isCjkWeaponMode ? (
                  <>
                    <button
                      type="button"
                      onClick={() => setWeaponModeTab('morpheme')}
                      className={`px-2 py-1 text-[11px] font-bold border cursor-pointer ${weaponModeTab === 'morpheme' ? 'bg-emerald-500 text-[#121624] border-emerald-200' : 'bg-[#181e30] text-slate-300 border-[#343e5c]'}`}
                    >
                      ⚗️ Morpheme
                    </button>
                    <button
                      type="button"
                      onClick={() => setWeaponModeTab('collocation')}
                      className={`px-2 py-1 text-[11px] font-bold border cursor-pointer ${weaponModeTab === 'collocation' ? 'bg-amber-500 text-[#121624] border-amber-200' : 'bg-[#181e30] text-slate-300 border-[#343e5c]'}`}
                    >
                      🔗 Collocation
                    </button>
                  </>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={() => setWeaponModeTab('fusion')}
                      className={`px-2 py-1 text-[11px] font-bold border cursor-pointer ${weaponModeTab === 'fusion' ? 'bg-rose-500 text-white border-rose-200' : 'bg-[#181e30] text-slate-300 border-[#343e5c]'}`}
                    >
                      🀄 Fusion
                    </button>
                    <button
                      type="button"
                      onClick={() => setWeaponModeTab('deconstruct')}
                      className={`px-2 py-1 text-[11px] font-bold border cursor-pointer ${weaponModeTab === 'deconstruct' ? 'bg-amber-500 text-[#121624] border-amber-200' : 'bg-[#181e30] text-slate-300 border-[#343e5c]'}`}
                    >
                      💥 Deconstruct
                    </button>
                  </>
                )}
              </div>
              <button
                type="button"
                onClick={() => setPhase('PLAYER_SELECT')}
                className="text-xs text-slate-400 hover:text-white underline cursor-pointer"
              >
                {lang === 'en' ? 'Back' : 'Quay lại'}
              </button>
            </div>

            {weaponLoading ? (
              <div className="py-8 flex items-center justify-center gap-2 text-sm text-cyan-300">
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>{lang === 'en' ? 'Loading forge...' : 'Đang nạp lò rèn...'}</span>
              </div>
            ) : !isCjkWeaponMode && weaponModeTab === 'morpheme' ? (
              <div className="space-y-3">
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {weaponMorphHand.map((card, idx) => {
                    const sel = weaponMorphSelected.includes(card.id);
                    const focused = gamepadConnected && weaponFocusIdx === idx;
                    return (
                      <button
                        key={card.id}
                        type="button"
                        onClick={() =>
                          setWeaponMorphSelected((prev) =>
                            prev.includes(card.id)
                              ? prev.filter((x) => x !== card.id)
                              : prev.length < 3
                                ? [...prev, card.id]
                                : prev
                          )
                        }
                        className={`p-2.5 text-left border-2 cursor-pointer space-y-0.5 ${
                          sel
                            ? 'bg-emerald-950/75 border-emerald-300 text-white'
                            : focused
                              ? 'bg-[#25304d] border-amber-300 text-white'
                              : 'bg-[#181e30] border-[#343e5c] text-slate-200 hover:border-emerald-400/70'
                        }`}
                      >
                        <div className="text-[10px] uppercase text-sky-300 font-mono-num">
                          {card.kind}
                        </div>
                        <div className="text-sm sm:text-base font-bold">{card.text}</div>
                        <div className="text-[10px] text-slate-300">
                          {lang === 'en' ? card.glossEn : card.glossVi}
                        </div>
                      </button>
                    );
                  })}
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => setWeaponMorphSelected([])}
                    className="pixel-btn px-3 py-1.5 bg-[#1c2236] border-[#43507a] text-xs text-slate-200 font-bold cursor-pointer"
                  >
                    {t('weaponLab.clearSelection')}
                  </button>
                  <button
                    type="button"
                    disabled={weaponMorphSelected.length < 2}
                    onClick={handleCraftMorphemeInBattle}
                    className="pixel-btn px-5 py-2 bg-emerald-500 hover:bg-emerald-400 text-[#121624] text-xs sm:text-sm font-bold cursor-pointer disabled:opacity-45"
                  >
                    {t('weaponLab.craftBtn')} ({weaponMorphSelected.length}/3)
                  </button>
                </div>
              </div>
            ) : !isCjkWeaponMode && weaponModeTab === 'collocation' && morphemeData ? (
              (() => {
                const chain = morphemeData.chains[weaponChainIdx % morphemeData.chains.length];
                const step = chain.steps[weaponChainStep];
                return (
                  <div className="space-y-3">
                    <div className="text-center p-3 bg-[#181e30] border border-amber-400/60">
                      <div className="text-[11px] font-mono-num text-amber-300">
                        {lang === 'en' ? chain.titleEn : chain.titleVi} · Step {weaponChainStep + 1}/3 · Combo {(1 + weaponChainCombo * 0.25).toFixed(2)}×
                      </div>
                      <div className="text-lg font-bold text-white mt-1">
                        {step.promptPrefix} {step.promptSuffix ?? ''}
                      </div>
                      <div className="text-xs text-slate-300 mt-0.5">
                        {lang === 'en' ? step.meaningEn : step.meaningVi}
                      </div>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      {step.options.map((opt) => (
                        <button
                          key={opt}
                          type="button"
                          onClick={() => handleCollocationPickInBattle(opt)}
                          className="pixel-btn py-2.5 px-3 bg-[#1c2236] hover:bg-[#2a3658] border-[#4b5b87] text-white text-sm font-bold cursor-pointer"
                        >
                          {opt}
                        </button>
                      ))}
                    </div>
                  </div>
                );
              })()
            ) : isCjkWeaponMode && weaponModeTab === 'fusion' && radicalData ? (
              <div className="space-y-3">
                <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
                  {weaponRadHand.map((rad, idx) => {
                    const sel = weaponRadSelected.includes(idx);
                    const focused = gamepadConnected && weaponFocusIdx === idx;
                    const meta = radicalData.meta[rad];
                    return (
                      <button
                        key={`${rad}-${idx}`}
                        type="button"
                        onClick={() =>
                          setWeaponRadSelected((prev) =>
                            prev.includes(idx)
                              ? prev.filter((x) => x !== idx)
                              : prev.length < 3
                                ? [...prev, idx]
                                : prev
                          )
                        }
                        className={`p-2.5 border-2 text-center cursor-pointer ${
                          sel
                            ? 'bg-rose-950/75 border-rose-300 text-white'
                            : focused
                              ? 'bg-[#25304d] border-amber-300 text-white'
                              : 'bg-[#181e30] border-[#343e5c] text-amber-200'
                        }`}
                        style={cjkFontStyle}
                      >
                        <div className="text-2xl font-bold">{rad}</div>
                        <div className="text-[10px] text-slate-300 truncate">
                          {lang === 'en' ? meta?.nameEn ?? rad : meta?.nameVi ?? rad}
                        </div>
                      </button>
                    );
                  })}
                </div>
                <div className="flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => setWeaponRadSelected([])}
                    className="pixel-btn px-3 py-1.5 bg-[#1c2236] border-[#43507a] text-xs text-slate-200 font-bold cursor-pointer"
                  >
                    {t('weaponLab.clearSelection')}
                  </button>
                  <button
                    type="button"
                    disabled={weaponRadSelected.length < 2}
                    onClick={handleFuseRadicalsInBattle}
                    className="pixel-btn px-5 py-2 bg-rose-500 hover:bg-rose-400 text-white text-xs sm:text-sm font-bold cursor-pointer disabled:opacity-45"
                  >
                    {t('weaponLab.fuseBtn')} ({weaponRadSelected.length}/3)
                  </button>
                </div>
              </div>
            ) : isCjkWeaponMode && weaponModeTab === 'deconstruct' && radicalData && weaponDeconTarget ? (
              <div className="space-y-3">
                <div className="p-3 bg-[#181e30] border border-amber-400/70 text-center">
                  <div className="text-4xl font-bold text-white" style={cjkFontStyle}>
                    {weaponDeconTarget.recipe.resultChar}
                  </div>
                  <div className="text-xs text-amber-200">
                    {lang === 'en'
                      ? weaponDeconTarget.recipe.meaningEn
                      : weaponDeconTarget.recipe.meaningVi}
                  </div>
                </div>
                <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
                  {weaponDeconTarget.poolRadicals.map((rad, idx) => {
                    const sel = weaponDeconSelected.includes(idx);
                    return (
                      <button
                        key={`${rad}-${idx}`}
                        type="button"
                        onClick={() =>
                          setWeaponDeconSelected((prev) =>
                            prev.includes(idx)
                              ? prev.filter((x) => x !== idx)
                              : prev.length < 3
                                ? [...prev, idx]
                                : prev
                          )
                        }
                        className={`p-2.5 border-2 text-center cursor-pointer ${
                          sel
                            ? 'bg-amber-950/75 border-amber-300 text-white'
                            : 'bg-[#181e30] border-[#343e5c] text-sky-200'
                        }`}
                        style={cjkFontStyle}
                      >
                        <div className="text-2xl font-bold">{rad}</div>
                      </button>
                    );
                  })}
                </div>
                <div className="flex justify-end">
                  <button
                    type="button"
                    disabled={weaponDeconSelected.length === 0}
                    onClick={handleDeconstructInBattle}
                    className="pixel-btn px-5 py-2 bg-amber-500 hover:bg-amber-400 text-[#121624] text-xs sm:text-sm font-bold cursor-pointer disabled:opacity-45"
                  >
                    {t('weaponLab.deconstructBtn')}
                  </button>
                </div>
              </div>
            ) : null}
          </div>
        )}

        {/* === PHASE VOICE CHANT: LUYỆN NÓI CHIẾN ĐẤU === */}
        {bossIntroDone && phase === 'VOICE_CHANT' && voiceChantTarget && !outcome && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-cyan-500/40 pb-3">
              <div className="flex items-center gap-2 font-pixel text-sm text-cyan-300">
                <Mic className="w-4 h-4 shrink-0" />
                <span>HÔ CHÚ NGỮ (VOICE CHANT) · CỘNG HƯỞNG 1.35x–1.65x</span>
              </div>
              <button
                type="button"
                onClick={() => {
                  voiceRec.stopListening();
                  bgm.duck(false);
                  playClick();
                  setPhase('PLAYER_SELECT');
                }}
                className="text-xs text-slate-400 hover:text-white underline cursor-pointer"
              >
                Quay lại chọn chiêu
              </button>
            </div>

            {/* Target English Sentence Card */}
            <div className="bg-[#121624] border-2 border-cyan-400/60 p-4 sm:p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="text-cyan-300 font-semibold uppercase tracking-wider">
                  Câu chú ngữ tiếng Anh cần đọc chuẩn:
                </span>
                <button
                  type="button"
                  disabled={voiceChantTtsLoading}
                  onClick={handlePlayVoiceChantSample}
                  className="pixel-btn inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#262e47] hover:bg-[#323d5e] border-[#4b5b87] text-sky-200 text-xs font-bold cursor-pointer disabled:opacity-55"
                >
                  {voiceChantTtsLoading ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Volume2 className="w-3.5 h-3.5" />
                  )}
                  <span>
                    {voiceChantTtsPlaying ? 'Đang đọc mẫu...' : 'Nghe mẫu TTS'}
                  </span>
                </button>
              </div>

              <p className="text-lg sm:text-xl font-bold text-white leading-relaxed text-center py-1">
                &ldquo;{voiceChantTarget.sentence}&rdquo;
              </p>

              <p className="text-xs sm:text-sm text-slate-300 text-center">
                {voiceChantTarget.hintVi}
              </p>

              <div className="flex flex-wrap items-center justify-center gap-3 text-[11px] font-mono-num text-slate-400 pt-1">
                <span className="text-amber-300">≥ 90%: Chí Mạng (1.65x)</span>
                <span>·</span>
                <span className="text-emerald-300">≥ 75%: Cộng Hưởng (1.35x)</span>
                <span>·</span>
                <span className="text-rose-300">&lt; 75%: Trượt</span>
              </div>
            </div>

            {voiceChantMode === 'mic' ? (
              <div className="space-y-3">
                {/* Live Waveform & Transcript Box */}
                <div className="p-4 bg-[#121624] border border-[#343e5c] space-y-3 text-center">
                  {voiceRec.isListening ? (
                    <div className="flex items-center justify-center gap-1.5 h-8" aria-label="Sóng âm đang thu">
                      {[0, 1, 2, 3, 4].map((bar) => (
                        <span
                          key={bar}
                          className="w-1.5 bg-cyan-400 animate-pulse"
                          style={{
                            height: `${14 + ((bar * 7) % 16)}px`,
                            animationDelay: `${bar * 120}ms`,
                          }}
                        />
                      ))}
                      <span className="ml-2 text-xs font-semibold text-cyan-300">
                        Đang lắng nghe giọng nói...
                      </span>
                    </div>
                  ) : (
                    <div className="text-xs text-slate-400">
                      {voiceRec.isSupported
                        ? 'Nhấn nút micro bên dưới và đọc to, rõ ràng câu tiếng Anh ở trên.'
                        : 'Trình duyệt hiện tại chưa hỗ trợ Web Speech API. Bạn có thể chuyển sang Gõ Nhanh ngay bên dưới.'}
                    </div>
                  )}

                  {voiceRec.transcript && (
                    <div className="p-2.5 bg-[#1c2236] border border-cyan-500/40 text-sm text-cyan-200">
                      <span className="text-slate-400 text-xs block mb-0.5">
                        Lời đọc thời gian thực:
                      </span>
                      <span className="font-semibold italic">
                        &ldquo;{voiceRec.transcript}&rdquo;
                      </span>
                    </div>
                  )}
                </div>

                {voiceRec.error && (
                  <div className="p-3 bg-rose-950/60 border border-rose-500/60 text-rose-200 text-xs sm:text-sm flex items-center gap-2">
                    <AlertTriangle className="w-4 h-4 shrink-0" />
                    <span>{voiceRec.error}</span>
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
                  <button
                    type="button"
                    onClick={handleToggleVoiceChantMic}
                    className={`pixel-btn inline-flex items-center gap-2 px-6 py-3 text-sm font-bold cursor-pointer ${
                      voiceRec.isListening
                        ? 'bg-rose-500 hover:bg-rose-400 text-white animate-pulse'
                        : 'bg-cyan-400 hover:bg-cyan-300 text-[#121624]'
                    }`}
                  >
                    {voiceRec.isListening ? (
                      <>
                        <MicOff className="w-4 h-4" />
                        <span>Dừng &amp; Chấm Chú Ngữ</span>
                      </>
                    ) : (
                      <>
                        <Mic className="w-4 h-4" />
                        <span>Nhấn Để Đọc</span>
                      </>
                    )}
                  </button>

                  {!voiceRec.isListening && voiceRec.transcript.trim().length > 0 && (
                    <button
                      type="button"
                      onClick={() => resolveVoiceChant(voiceRec.transcript)}
                      className="pixel-btn inline-flex items-center gap-1.5 px-4 py-3 bg-amber-500 hover:bg-amber-400 text-[#121624] text-sm font-bold cursor-pointer"
                    >
                      <Zap className="w-4 h-4" />
                      <span>Chấm Lời Đọc Này</span>
                    </button>
                  )}
                </div>
              </div>
            ) : (
              /* Quick Type Fallback Mode */
              <form onSubmit={handleSubmitVoiceChantTyped} className="space-y-3">
                <div className="space-y-1.5">
                  <label
                    htmlFor="voice-chant-quick-type"
                    className="text-xs text-cyan-300 font-semibold block"
                  >
                    Chế độ Gõ Nhanh (dành cho nơi ồn hoặc thiết bị không có Micro):
                  </label>
                  <div className="flex flex-col sm:flex-row gap-2.5">
                    <input
                      id="voice-chant-quick-type"
                      type="text"
                      autoFocus
                      value={voiceChantTyped}
                      onChange={(e) => setVoiceChantTyped(e.target.value)}
                      placeholder="Gõ lại chính xác câu tiếng Anh ở trên..."
                      className="flex-1 bg-[#121624] border-2 border-[#414d70] focus:border-cyan-400 focus:outline-none px-4 py-2.5 text-sm sm:text-base text-white placeholder:text-slate-500"
                    />
                    <button
                      type="submit"
                      disabled={voiceChantTyped.trim().length < 2}
                      className="pixel-btn inline-flex items-center justify-center gap-2 px-5 py-2.5 bg-cyan-400 hover:bg-cyan-300 text-[#121624] text-sm font-bold cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
                    >
                      <Zap className="w-4 h-4" />
                      <span>Tung Chú Ngữ</span>
                    </button>
                  </div>
                </div>
              </form>
            )}

            {/* Toggle Mic <-> Quick Type */}
            <div className="flex justify-center pt-1 border-t border-[#2c3654]">
              <button
                type="button"
                onClick={() => {
                  voiceRec.stopListening();
                  bgm.duck(false);
                  playClick();
                  setVoiceChantMode((m) => (m === 'mic' ? 'type' : 'mic'));
                }}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-300 hover:text-amber-200 underline cursor-pointer pt-2"
              >
                {voiceChantMode === 'mic' ? (
                  <>
                    <Keyboard className="w-3.5 h-3.5" />
                    <span>Không có Mic? Chuyển sang Gõ Nhanh</span>
                  </>
                ) : (
                  <>
                    <Mic className="w-3.5 h-3.5" />
                    <span>Quay lại chế độ Micro (Nhấn Để Đọc)</span>
                  </>
                )}
              </button>
            </div>
          </div>
        )}

        {/* === PHASE SYNTAX WEAVER: GHÉP CỔ NGỮ PHÁ GIÁP (ELITE / BOSS <= 50% HP) === */}
        {bossIntroDone &&
          phase === 'SYNTAX_WEAVER' &&
          activeSyntaxPuzzle &&
          !outcome && (
            <div className="space-y-3">
              <div className="px-4 py-2.5 bg-amber-950/60 border-2 border-amber-400 text-amber-200 text-xs sm:text-sm font-bold flex items-center justify-center gap-2 text-center animate-pulse">
                <ShieldAlert className="w-4 h-4 text-amber-300 shrink-0" />
                <span>Kẻ địch dựng Giáp Cổ Ngữ! Hãy ghép đúng câu để phá giáp!</span>
              </div>
              <SyntaxWeaverMiniGame
                puzzle={activeSyntaxPuzzle}
                enemyNameVi={encounter.nameVi}
                enemyKind={encounter.kind === 'boss' ? 'boss' : 'elite'}
                durationSec={12}
                onResolve={handleSyntaxWeaverResolve}
              />
            </div>
          )}

        {/* === PHASE ULTIMATE: SPEAKING CHALLENGE === */}
        {bossIntroDone && phase === 'SPEAKING_ULTIMATE' && !outcome && (
          <div className="space-y-4">
            <div className="flex items-center justify-between border-b border-amber-500/40 pb-3">
              <div className="flex items-center gap-2 font-pixel text-sm text-amber-300">
                <Mic className="w-4 h-4" />
                <span>TUYỆT KỸ NGÔN TỪ · CHẤM PHÁT ÂM TỪNG TỪ</span>
              </div>
              <button
                type="button"
                onClick={() => {
                  if (recognitionRef.current) recognitionRef.current.stop();
                  setIsListeningMic(false);
                  bgm.duck(false);
                  setPhase('PLAYER_SELECT');
                }}
                className="text-xs text-slate-400 hover:text-white underline cursor-pointer"
              >
                Quay lại
              </button>
            </div>

            <div className="bg-[#121624] border-2 border-amber-400/60 p-5 text-center space-y-3">
              <div className="text-xs text-amber-400 uppercase tracking-wider">
                {pronunciationEval
                  ? 'Kết quả từng từ (Bấm vào từ màu đỏ để nghe phát âm chậm 0.78x):'
                  : 'Đọc to và rõ câu sau bằng tiếng Anh (bấm vào từ bất kỳ để nghe mẫu):'}
              </div>

              {pronunciationEval ? (
                <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                  {pronunciationEval.words.map((w, idx) => (
                    <button
                      key={`${w.raw}_${idx}`}
                      type="button"
                      onClick={() => speakSingleWord(w.raw)}
                      title="Bấm để nghe phát âm từ này"
                      className={`inline-flex items-center gap-1 px-2.5 py-1.5 border text-sm sm:text-base font-bold cursor-pointer transition-transform hover:-translate-y-0.5 ${
                        w.matched
                          ? 'bg-emerald-950/70 border-emerald-400 text-emerald-200'
                          : 'bg-rose-950/75 border-rose-400 text-rose-200'
                      }`}
                    >
                      <Volume2 className="w-3.5 h-3.5 opacity-80" />
                      <span>{w.raw}</span>
                    </button>
                  ))}
                </div>
              ) : (
                <div className="flex flex-wrap items-center justify-center gap-1.5">
                  {ultimateSentence.split(/\s+/).map((word, idx) => (
                    <button
                      key={`${word}_${idx}`}
                      type="button"
                      onClick={() => speakSingleWord(word)}
                      title="Bấm để nghe phát âm từ này"
                      className="px-2 py-1 text-lg sm:text-xl font-bold text-white hover:text-amber-300 hover:bg-[#1c2236] rounded cursor-pointer transition-colors"
                    >
                      {word}
                    </button>
                  ))}
                </div>
              )}

              {spokenTranscript && (
                <p className="text-sm text-sky-300">
                  Mic nghe được:{' '}
                  <span className="italic">&ldquo;{spokenTranscript}&rdquo;</span>
                </p>
              )}
            </div>

            {micError && (
              <div className="p-3 bg-rose-950/60 border border-rose-500/60 text-rose-200 text-xs sm:text-sm flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>{micError}</span>
              </div>
            )}

            <div className="flex justify-center pt-1">
              <button
                type="button"
                onClick={handleToggleMic}
                className={`pixel-btn inline-flex items-center gap-2.5 px-6 py-3 text-sm font-bold cursor-pointer ${
                  isListeningMic
                    ? 'bg-rose-500 hover:bg-rose-400 text-white animate-pulse'
                    : 'bg-amber-500 hover:bg-amber-400 text-[#121624]'
                }`}
              >
                {isListeningMic ? (
                  <>
                    <MicOff className="w-4 h-4" />
                    <span>Đang nghe... (Bấm để dừng & chấm)</span>
                  </>
                ) : (
                  <>
                    <Mic className="w-4 h-4" />
                    <span>
                      {pronunciationEval ? 'Đọc lại Tuyệt Kỹ' : 'Bật Mic & Đọc Tuyệt Kỹ'}
                    </span>
                  </>
                )}
              </button>
            </div>
          </div>
        )}

        {/* === PHASE B & C: ACTIVE CHALLENGE === */}
        {bossIntroDone &&
          (phase === 'PLAYER_CHALLENGE' ||
            phase === 'ENEMY_DEFENSE' ||
            phase === 'TURN_FEEDBACK') &&
          activeChallenge && (
            <div data-testid="battle-challenge-box" className="flex-1 flex flex-col gap-2">
              {/* Timed Countdown Bar for Parry & Dodge */}
              {phase === 'ENEMY_DEFENSE' && (
                <div
                  className={`p-3.5 border-2 space-y-2 ${
                    activeDefense === 'dodge'
                      ? 'bg-rose-950/50 border-rose-500'
                      : 'bg-sky-950/45 border-sky-400'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs sm:text-sm">
                    <span
                      className={`flex items-center gap-2 font-bold ${
                        activeDefense === 'dodge' ? 'text-rose-300' : 'text-sky-300'
                      }`}
                    >
                      {activeDefense === 'dodge' ? (
                        <>
                          <Wind className="w-4 h-4 shrink-0" />
                          <span>
                            KẺ ĐỊCH TUNG TRỌNG KÍCH · KHÔNG THỂ PARRY · BUỘC PHẢI NÉ!
                          </span>
                        </>
                      ) : (
                        <>
                          <ShieldAlert className="w-4 h-4 shrink-0" />
                          <span>
                            KẺ ĐỊCH ĐÁNH THƯỜNG · TRẢ LỜI NHANH ĐỂ PARRY & PHẢN CÔNG!
                          </span>
                        </>
                      )}
                    </span>

                    <span
                      className={`flex items-center gap-1.5 font-mono-num font-bold text-sm sm:text-base ${
                        timeLeftMs <= 3000 ? 'text-rose-300' : 'text-white'
                      }`}
                    >
                      <Clock className="w-4 h-4" />
                      {audioLoading
                        ? 'Đang tải âm thanh...'
                        : `${(timeLeftMs / 1000).toFixed(1)}s`}
                    </span>
                  </div>

                  <div className="h-2.5 bg-[#121624] border border-[#343e5c] overflow-hidden">
                    <div
                      className={`h-full transition-transform duration-100 origin-left ${
                        activeDefense === 'dodge'
                          ? 'bg-rose-500'
                          : timeLeftMs <= 4000
                            ? 'bg-amber-400'
                            : 'bg-sky-400'
                      }`}
                      style={{ transform: `scaleX(${timerPct / 100})` }}
                    />
                  </div>
                </div>
              )}

              {/* Challenge Header Metadata */}
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#343e5c] pb-1.5 text-xs">
                <div className="flex items-center gap-2 font-semibold text-white">
                  {challengeMode === 'scramble' ? (
                    <>
                      <Shuffle className="w-4 h-4 text-emerald-400" />
                      <span className="text-emerald-400">
                        Xếp Từ Thành Câu (+15% DMG)
                      </span>
                    </>
                  ) : challengeMode === 'dictation' ? (
                    <>
                      <Headphones className="w-4 h-4 text-sky-400" />
                      <span className="text-sky-400">
                        Nghe Điền Từ Còn Thiếu (+20% DMG)
                      </span>
                    </>
                  ) : activeChallenge.skill === 'reading' ? (
                    <>
                      <BookOpen className="w-4 h-4 text-emerald-400" />
                      <span className="text-emerald-400">Đọc Hiểu</span>
                    </>
                  ) : activeChallenge.skill === 'listening' ? (
                    <>
                      <Headphones className="w-4 h-4 text-sky-400" />
                      <span className="text-sky-400">{t('battle.skillListening')}</span>
                    </>
                  ) : (
                    <>
                      <PenTool className="w-4 h-4 text-rose-400" />
                      <span className="text-rose-400">{t('battle.skillWriting')}</span>
                    </>
                  )}
                  <span className="text-slate-500">·</span>
                  <span className="text-slate-300">
                    {phase === 'ENEMY_DEFENSE'
                      ? activeDefense === 'dodge'
                        ? t('battle.defenseDodge')
                        : t('battle.defenseParry')
                      : activeStance === 'heavy'
                        ? t('battle.condHeavy')
                        : t('battle.condNormal')}
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-2.5 text-xs text-slate-400">
                  <span>
                    {t('battle.focusWord')}{' '}
                    <span className="text-amber-300 font-semibold">
                      {isInkCorruptorActive
                        ? applyInkBlurToWord(activeChallenge.focusWord)
                        : activeChallenge.focusWord}
                    </span>
                  </span>

                  {(phase === 'PLAYER_CHALLENGE' || phase === 'ENEMY_DEFENSE') && (
                    <button
                      type="button"
                      disabled={!canUseBattleHint}
                      onClick={handleUseBattleHint}
                      className={`pixel-btn inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-bold cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${
                        hasFreeFoxHint
                          ? 'bg-purple-600 hover:bg-purple-500 border-purple-300/70 text-white'
                          : 'bg-[#262e47] hover:bg-[#323d5e] border-amber-400/60 text-amber-200'
                      }`}
                    >
                      <Sparkles className="w-3 h-3 shrink-0" />
                      <span>
                        {turnHintUsed
                          ? t('battle.hintUsed')
                          : hasFreeFoxHint
                            ? t('battle.hintFreeFox')
                            : t('battle.useHint', { count: hero.hintScrolls })}
                      </span>
                      {!turnHintUsed &&
                        renderHotkeyBadge('H', 'bg-[#121624] border-amber-400/70 text-amber-200')}
                    </button>
                  )}
                </div>
              </div>

              {turnHintUsed && (
                <div className="p-3 bg-purple-950/45 border border-purple-400/60 text-xs text-purple-100 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <strong className="text-amber-300">{t('battle.hintTitle')}</strong>{' '}
                    {t('battle.hintMeaningLabel', { word: activeChallenge.focusWord })}{' '}
                    <strong className="text-emerald-300">
                      &ldquo;
                      {getQuestionDisplayHint(activeChallenge, activeStudyMode, lang)}
                      &rdquo;
                    </strong>
                    {activeChallenge.skill === 'writing' && (
                      <span>
                        {' '}
                        · Từ bắt buộc:{' '}
                        <strong className="text-sky-300">
                          {activeChallenge.targetKeywords.join(', ')}
                        </strong>
                      </span>
                    )}
                    {challengeMode === 'dictation' && dictationData && (
                      <span>
                        {' '}
                        · Chữ cái đầu:{' '}
                        <strong className="text-sky-300">
                          {dictationData.missingWord.slice(0, 2)}...
                        </strong>
                      </span>
                    )}
                  </div>
                </div>
              )}

              {/* SENTENCE SCRAMBLE UI */}
              {challengeMode === 'scramble' && scrambleData && (
                <div className="space-y-4">
                  <div className="bg-[#121624] border border-[#343e5c] p-4 space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span className="text-emerald-400 font-semibold">
                        Bấm ghép các mảnh từ theo đúng thứ tự thành câu tiếng Anh hoàn chỉnh:
                      </span>
                      <span className="text-slate-400">
                        Gợi ý từ khóa:{' '}
                        <strong className="text-amber-300">
                          {scrambleData.focusWord}
                        </strong>{' '}
                        ({scrambleData.meaningVi})
                      </span>
                    </div>

                    <div className="min-h-[58px] p-3 bg-[#181e30] border-2 border-dashed border-[#414d70] flex flex-wrap items-center gap-2">
                      {scrambleSelectedIds.length === 0 ? (
                        <span className="text-xs text-slate-500">
                          Chọn từng từ ở bên dưới để ghép câu tại đây...
                        </span>
                      ) : (
                        scrambleSelectedIds.map((tokId) => {
                          const tok = scrambleData.scrambledTokens.find(
                            (t) => t.id === tokId
                          );
                          if (!tok) return null;
                          return (
                            <button
                              key={tokId}
                              type="button"
                              disabled={phase === 'TURN_FEEDBACK'}
                              onClick={() => {
                                playClick();
                                setScrambleSelectedIds((prev) =>
                                  prev.filter((id) => id !== tokId)
                                );
                              }}
                              className="px-3 py-1.5 bg-emerald-950/70 border border-emerald-400 text-emerald-100 text-sm font-semibold cursor-pointer hover:bg-rose-950/60 hover:border-rose-400 disabled:cursor-default"
                            >
                              {tok.word}
                            </button>
                          );
                        })
                      )}
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    {scrambleData.scrambledTokens.map((tok) => {
                      const used = scrambleSelectedIds.includes(tok.id);
                      return (
                        <button
                          key={tok.id}
                          type="button"
                          disabled={used || phase === 'TURN_FEEDBACK'}
                          onClick={() => {
                            playClick();
                            setScrambleSelectedIds((prev) => [...prev, tok.id]);
                          }}
                          className={`px-3.5 py-2 border-2 text-sm font-semibold transition-all cursor-pointer ${
                            used
                              ? 'bg-[#121624] border-[#232b44] text-slate-600 cursor-default'
                              : 'bg-[#262e47] hover:bg-[#323d5e] border-[#4b5b87] text-white'
                          }`}
                        >
                          {tok.word}
                        </button>
                      );
                    })}
                  </div>

                  {phase !== 'TURN_FEEDBACK' && (
                    <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                      <button
                        type="button"
                        disabled={scrambleSelectedIds.length === 0}
                        onClick={() => setScrambleSelectedIds([])}
                        className="inline-flex items-center gap-1.5 text-xs text-slate-400 hover:text-white cursor-pointer disabled:opacity-40"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        <span>Xếp lại từ đầu</span>
                      </button>

                      <button
                        type="button"
                        disabled={
                          scrambleSelectedIds.length !==
                          scrambleData.expectedWords.length
                        }
                        onClick={handleSubmitScramble}
                        className="pixel-btn inline-flex items-center gap-2 px-5 py-2.5 bg-emerald-500 hover:bg-emerald-400 text-[#121624] text-sm font-bold cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
                      >
                        <Zap className="w-4 h-4" />
                        <span>Tung đòn Xếp Câu (+15% DMG)</span>
                      </button>
                    </div>
                  )}
                </div>
              )}

              {/* LISTENING DICTATION UI */}
              {challengeMode === 'dictation' &&
                dictationData &&
                activeChallenge.skill === 'listening' && (
                  <form onSubmit={handleSubmitDictation} className="space-y-4">
                    <div className="bg-[#121624] border border-[#343e5c] p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                      <div className="space-y-1">
                        <div className="text-xs text-sky-400 font-semibold">
                          Nghe câu tiếng Anh & điền chính xác 1 từ còn thiếu
                          {towerAug.firstListenDmgBonus > 0 &&
                            audioPlayCount <= 1 && (
                              <span className="ml-2 text-amber-300">
                                · Nghe 1 lần (+50% DMG sẵn sàng)
                              </span>
                            )}
                        </div>
                        <p className="text-base sm:text-lg font-semibold text-white leading-relaxed">
                          &ldquo;{dictationData.maskedSentence}&rdquo;
                        </p>
                        <p className="text-xs font-mono-num text-amber-300">
                          Gợi ý: {dictationData.hintPattern}
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        <button
                          type="button"
                          disabled={audioLoading}
                          onClick={() => handlePlayListeningAudio(false)}
                          className="pixel-btn inline-flex items-center gap-2 px-4 py-2.5 bg-sky-500 hover:bg-sky-400 text-[#121624] text-sm font-bold cursor-pointer disabled:opacity-60"
                        >
                          {audioLoading && !slowMode ? (
                            <Loader2 className="w-4 h-4 animate-spin" />
                          ) : (
                            <Volume2 className="w-4 h-4" />
                          )}
                          <span>
                            {isPlayingAudio && !slowMode
                              ? 'Đang phát...'
                              : 'Nghe 1.0x'}
                          </span>
                          {renderHotkeyBadge('Space', 'bg-[#121624] border-sky-200 text-sky-200')}
                          {renderGamepadBadge('LB', 'bg-[#121624] border-sky-200 text-sky-200')}
                        </button>

                        {stats.perks.slowAudioFree && (
                          <button
                            type="button"
                            disabled={audioLoading}
                            onClick={() => handlePlayListeningAudio(true)}
                            className="pixel-btn inline-flex items-center gap-1.5 px-3 py-2.5 bg-[#262e47] hover:bg-[#323d5e] border-[#4b5b87] text-sky-200 text-xs font-semibold cursor-pointer disabled:opacity-60"
                          >
                            <Headphones className="w-4 h-4" />
                            <span>0.75x</span>
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
                      <input
                        type="text"
                        autoFocus
                        disabled={phase === 'TURN_FEEDBACK'}
                        value={dictationInput}
                        onChange={(e) => setDictationInput(e.target.value)}
                        placeholder="Gõ đúng 1 từ tiếng Anh còn thiếu..."
                        className="flex-1 bg-[#121624] border-2 border-[#414d70] focus:border-sky-400 focus:outline-none px-4 py-2.5 text-base font-mono-num text-white placeholder:text-slate-500 disabled:opacity-65"
                      />
                      {phase !== 'TURN_FEEDBACK' && (
                        <button
                          type="submit"
                          disabled={dictationInput.trim().length < 2}
                          className="pixel-btn inline-flex items-center justify-center gap-2 px-5 py-2.5 bg-sky-500 hover:bg-sky-400 text-[#121624] text-sm font-bold cursor-pointer disabled:opacity-45"
                        >
                          <Zap className="w-4 h-4" />
                          <span>Xác nhận (+20% DMG)</span>
                        </button>
                      )}
                    </div>
                  </form>
                )}

              {/* STANDARD READING UI (với Chạm Tra Từ Trực Tiếp & Hỗ trợ Gói Ngôn Ngữ CJK) */}
              {challengeMode === 'standard' &&
                activeChallenge.skill === 'reading' && (
                  <div className="flex-1 flex flex-col gap-2">
                    {isLanguagePackBattle && languagePackMeta ? (
                      <div className="bg-[#121624] border-2 border-cyan-400/60 p-4 sm:p-5 space-y-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-2 text-xs">
                            <span className="px-2 py-0.5 font-mono-num font-bold bg-cyan-950/80 border border-cyan-400/70 text-cyan-200">
                              {languagePackMeta.badge} · {activeChallenge.levelTag || languagePackMeta.levelTag}
                            </span>
                            <span className="text-slate-300">
                              {t('battle.pack.readingContext', {
                                badge: languagePackMeta.badge,
                                level: activeChallenge.levelTag || languagePackMeta.levelTag,
                              })}
                            </span>
                          </div>
                          <div className="flex flex-wrap items-center gap-2">
                            {activeChallenge.readingHint && (
                              <button
                                type="button"
                                data-testid="battle-reading-hint-toggle"
                                onClick={() => {
                                  playClick();
                                  setShowReadingHint((v) => !v);
                                }}
                                className={`pixel-btn px-2.5 py-1 text-[11px] font-bold cursor-pointer ${
                                  showReadingHint
                                    ? 'bg-emerald-500/25 border-emerald-400 text-emerald-200'
                                    : 'bg-[#1c2236] border-[#343e5c] text-slate-300 hover:text-white'
                                }`}
                              >
                                {showReadingHint
                                  ? t('battle.pack.readingToggleOn')
                                  : t('battle.pack.readingToggleOff')}{' '}
                                {renderGamepadBadge('RB', 'bg-[#121624] border-emerald-400/70 text-emerald-200')}
                              </button>
                            )}
                            <button
                              type="button"
                              disabled={audioLoading}
                              data-testid="battle-pack-audio-btn"
                              onClick={() =>
                                void handlePlayPackAudio(
                                  activeChallenge.audioText ||
                                    activeChallenge.nativeText ||
                                    activeChallenge.passage,
                                  false
                                )
                              }
                              className="pixel-btn inline-flex items-center gap-1.5 px-2.5 py-1 bg-sky-500 hover:bg-sky-400 text-[#121624] text-[11px] font-bold cursor-pointer disabled:opacity-60"
                            >
                              {audioLoading ? (
                                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                              ) : (
                                <Volume2 className="w-3.5 h-3.5" />
                              )}
                              <span>{t('battle.pack.listenBtn')}</span>
                              {renderGamepadBadge('LB', 'bg-[#121624] border-sky-200 text-sky-200')}
                            </button>
                          </div>
                        </div>

                        <div
                          className="text-xl sm:text-2xl font-bold text-white leading-relaxed tracking-wide"
                          style={cjkFontStyle}
                        >
                          {(() => {
                            const scaffold = resolveScaffoldingVisibility(
                              normalizeConceptId(
                                activeChallenge.nativeText || activeChallenge.focusWord || '',
                                battleTargetLanguage === 'ja' ? 'ja' : battleTargetLanguage === 'zh' ? 'zh' : 'en'
                              ),
                              fsrsStore,
                              isScaffoldingPeeking
                            );
                            const basePrompt = isInkCorruptorActive
                              ? applyInkBlurToWord(
                                  activeChallenge.nativeText || activeChallenge.passage
                                )
                              : activeChallenge.nativeText || activeChallenge.passage;
                            const showRubyNow =
                              showReadingHint &&
                              !isInkReadingHidden &&
                              scaffold.visibility !== 'hidden';
                            return (
                              <RubyText
                                baseText={basePrompt}
                                reading={activeChallenge.readingHint}
                                showReading={showRubyNow}
                                dimmed={scaffold.visibility === 'dimmed'}
                                lang={battleTargetLanguage === 'ja' ? 'ja' : battleTargetLanguage === 'zh' ? 'zh' : undefined}
                              />
                            );
                          })()}
                        </div>

                        {(() => {
                          const scaffold = resolveScaffoldingVisibility(
                            normalizeConceptId(
                              activeChallenge.nativeText || activeChallenge.focusWord || '',
                              battleTargetLanguage === 'ja' ? 'ja' : battleTargetLanguage === 'zh' ? 'zh' : 'en'
                            ),
                            fsrsStore,
                            isScaffoldingPeeking
                          );
                          if (!activeChallenge.readingHint || isInkReadingHidden) return null;
                          if (!showReadingHint || scaffold.visibility === 'hidden') {
                            return scaffold.canPeek ? (
                              <button
                                type="button"
                                data-testid="battle-scaffolding-peek-btn"
                                onClick={() => {
                                  playClick();
                                  setIsScaffoldingPeeking(true);
                                  setShowReadingHint(true);
                                  setTurnHintUsed(true);
                                }}
                                className="inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-bold bg-[#181e30] border border-amber-400/60 text-amber-200 cursor-pointer"
                              >
                                <Eye className="w-3 h-3" />
                                <span>
                                  [H / RB] {t('battle.scaffolding.peekBtn')} ({t('battle.scaffolding.hiddenBadge', { days: scaffold.stabilityDays })})
                                </span>
                              </button>
                            ) : null;
                          }
                          return (
                            <div
                              className={`text-xs sm:text-sm text-amber-300 font-medium bg-[#181e30] border border-amber-400/40 px-3 py-2 flex flex-wrap items-center justify-between gap-2 transition-opacity ${
                                scaffold.visibility === 'dimmed' ? 'opacity-45 hover:opacity-80' : ''
                              }`}
                              style={cjkFontStyle}
                            >
                              <span>{activeChallenge.readingHint}</span>
                              {scaffold.visibility === 'dimmed' && scaffold.canPeek && (
                                <button
                                  type="button"
                                  data-testid="battle-scaffolding-peek-btn"
                                  onClick={() => {
                                    playClick();
                                    setIsScaffoldingPeeking(true);
                                    setTurnHintUsed(true);
                                  }}
                                  className="px-2 py-0.5 text-[10px] font-bold bg-[#121624] border border-amber-400/70 text-amber-200 cursor-pointer"
                                >
                                  [H / RB] {t('battle.scaffolding.dimmedBadge', { days: scaffold.stabilityDays })}
                                </button>
                              )}
                            </div>
                          );
                        })()}
                      </div>
                    ) : (
                    <div className="lq-panel-9slice p-2 sm:p-2.5 space-y-1.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-xs text-slate-400">
                          Ngữ cảnh tiếng Anh ·{' '}
                          <span className="text-sky-300">
                            Bấm vào từ bất kỳ để tra nghĩa (
                            {freeLookupsLeft > 0
                              ? `Còn ${freeLookupsLeft} lượt miễn phí`
                              : '5 Vàng/lượt'}
                            )
                          </span>
                        </span>
                        {stats.perks.highlightReadingClue &&
                          phase !== 'TURN_FEEDBACK' && (
                            <button
                              type="button"
                              disabled={clueRevealed}
                              onClick={() => setClueRevealed(true)}
                              className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-300 hover:text-amber-200 disabled:opacity-50 cursor-pointer"
                            >
                              <Eye className="w-3.5 h-3.5" />
                              <span>
                                {clueRevealed
                                  ? 'Đã soi manh mối'
                                  : 'Soi manh mối (Giáp)'}
                              </span>
                            </button>
                          )}
                      </div>

                      <div className="relative">
                        <p
                          className={`text-slate-100 text-base leading-relaxed transition-all duration-200 ${
                            isSlimeBoss &&
                            slimeMudTaps > 0 &&
                            phase !== 'TURN_FEEDBACK'
                              ? 'blur-[5px] select-none opacity-65'
                              : ''
                          }`}
                        >
                          {renderInteractivePassage(
                            activeChallenge.passage,
                            activeChallenge.clueSubstring
                          )}
                        </p>
                        {isSlimeBoss &&
                          slimeMudTaps > 0 &&
                          phase !== 'TURN_FEEDBACK' && (
                            <div className="absolute inset-0 flex items-center justify-center">
                              <button
                                type="button"
                                onClick={() => {
                                  playClick();
                                  setSlimeMudTaps((t) => Math.max(0, t - 1));
                                }}
                                className="pixel-btn px-4 py-2 bg-lime-500 hover:bg-lime-400 text-[#121624] text-xs sm:text-sm font-bold shadow-lg cursor-pointer"
                              >
                                Bùn Slime che chữ! Bấm để lau ({slimeMudTaps} lần)
                              </button>
                            </div>
                          )}
                      </div>

                      {/* Click-to-Translate Mini Dictionary Popover */}
                      {(lookupLoading || lookupResult || lookupError) && (
                        <div className="mt-2 p-3 bg-[#181e30] border border-sky-400/60 flex flex-wrap items-center justify-between gap-3 text-xs">
                          {lookupLoading ? (
                            <div className="flex items-center gap-2 text-sky-300">
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                              <span>Đang tra từ điển...</span>
                            </div>
                          ) : lookupError ? (
                            <span className="text-rose-300">{lookupError}</span>
                          ) : (
                            lookupResult && (
                              <>
                                <div className="space-y-0.5 min-w-0">
                                  <div className="flex flex-wrap items-center gap-2">
                                    <span className="font-bold text-sm text-amber-300">
                                      {lookupResult.word}
                                    </span>
                                    {lookupResult.phonetic && (
                                      <span className="font-mono-num text-slate-400">
                                        {lookupResult.phonetic}
                                      </span>
                                    )}
                                    <span className="px-1.5 py-0.5 bg-[#121624] border border-[#343e5c] text-sky-300 text-[11px]">
                                      {lookupResult.partOfSpeech}
                                    </span>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        speakSingleWord(lookupResult.word)
                                      }
                                      title="Nghe phát âm"
                                      className="text-sky-300 hover:text-white cursor-pointer"
                                    >
                                      <Volume2 className="w-3.5 h-3.5 inline" />
                                    </button>
                                  </div>
                                  <div className="text-slate-100 font-medium">
                                    Nghĩa: {lookupResult.meaningVi}
                                  </div>
                                </div>

                                <div className="flex items-center gap-2 shrink-0">
                                  {onSaveWordToLexicon && (
                                    <button
                                      type="button"
                                      disabled={savedLookupWords.includes(
                                        lookupResult.word.toLowerCase()
                                      )}
                                      onClick={handleSaveLookedUpWord}
                                      className="pixel-btn inline-flex items-center gap-1 px-2.5 py-1.5 bg-emerald-500 hover:bg-emerald-400 text-[#121624] text-[11px] font-bold cursor-pointer disabled:opacity-55"
                                    >
                                      {savedLookupWords.includes(
                                        lookupResult.word.toLowerCase()
                                      ) ? (
                                        <>
                                          <Check className="w-3 h-3" />
                                          <span>Đã lưu SRS</span>
                                        </>
                                      ) : (
                                        <>
                                          <BookmarkPlus className="w-3 h-3" />
                                          <span>Lưu vào Sổ từ</span>
                                        </>
                                      )}
                                    </button>
                                  )}
                                  <button
                                    type="button"
                                    onClick={() => setLookupResult(null)}
                                    aria-label="Đóng tra từ"
                                    className="text-slate-400 hover:text-white cursor-pointer"
                                  >
                                    <X className="w-4 h-4" />
                                  </button>
                                </div>
                              </>
                            )
                          )}
                        </div>
                      )}
                    </div>
                    )}

                    <div
                      className="text-sm sm:text-base font-semibold text-white"
                      style={cjkFontStyle}
                    >
                      {activeChallenge.question}
                    </div>

                    <div className="grid grid-cols-2 gap-2 mt-auto md:mt-0">
                      {activeChallenge.options.map((opt, idx) => {
                        const isSelected = selectedOption === idx;
                        const isRight = idx === activeChallenge.correctIndex;
                        const isEliminated = eliminatedOptions.includes(idx);
                        const isPoisoned =
                          isInkCorruptorActive &&
                          idx ===
                            pickPoisonedOptionIndex(
                              activeChallenge.correctIndex,
                              activeChallenge.options.length,
                              roundNumber
                            );
                        let style = isPoisoned
                          ? 'bg-violet-950/65 hover:bg-violet-900/75 border-violet-500/80 text-violet-100'
                          : 'bg-[#262e47] hover:bg-[#323d5e] border-[#414d70] text-slate-100';
                        if (phase === 'TURN_FEEDBACK') {
                          if (isRight) {
                            style =
                              'bg-emerald-950/70 border-emerald-400 text-emerald-100';
                          } else if (isSelected && !isRight) {
                            style = 'bg-rose-950/70 border-rose-400 text-rose-100';
                          } else {
                            style = 'bg-[#1c2236] border-[#2c3654] text-slate-500';
                          }
                        }
                        if (isEliminated && phase !== 'TURN_FEEDBACK') {
                          style =
                            'bg-[#121624] border-[#232b44] text-slate-600 line-through opacity-45';
                        }
                        return (
                          <button
                            key={opt}
                            type="button"
                            data-testid={`battle-option-${idx}`}
                            data-poisoned={isPoisoned ? 'true' : undefined}
                            disabled={phase === 'TURN_FEEDBACK' || isEliminated}
                            onMouseEnter={() => setHoveredSkill('reading')}
                            onMouseLeave={() => setHoveredSkill(null)}
                            onFocus={() => setHoveredSkill('reading')}
                            onBlur={() => setHoveredSkill(null)}
                            onClick={() => handleSelectChoice(idx)}
                            style={cjkFontStyle}
                            className={`battle-touch-btn min-h-[44px] text-left px-2.5 py-2 sm:p-2.5 border-2 text-xs sm:text-sm font-medium transition-colors cursor-pointer disabled:cursor-default flex items-start justify-between gap-1.5 ${style}`}
                          >
                            <span className="min-w-0 break-words">
                              <span className="font-mono-num text-amber-400 mr-1 sm:mr-1.5">
                                {String.fromCharCode(65 + idx)}.
                              </span>
                              {opt}
                            </span>
                            <span className="flex items-center gap-1 shrink-0 mt-0.5">
                              {renderGamepadBadge(GAMEPAD_FACE_BADGES[idx] ?? String(idx + 1))}
                              {renderHotkeyBadge(String(idx + 1), 'bg-[#121624] border-amber-400/50 text-amber-300')}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

              {/* STANDARD LISTENING UI */}
              {challengeMode === 'standard' &&
                activeChallenge.skill === 'listening' && (
                  <div className="flex-1 flex flex-col gap-2">
                    <div className="bg-[#121624] border border-[#343e5c] p-2.5 sm:p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                      <div className="space-y-1.5">
                        <div className="text-xs text-sky-400 font-semibold flex flex-wrap items-center gap-2">
                          <span>
                            {isLanguagePackBattle
                              ? t('battle.pack.listeningContext', {
                                  locale: battleSpeechLocale,
                                })
                              : 'Âm thanh tiếng Anh (Gemini TTS)'}
                          </span>
                          {isLanguagePackBattle && activeChallenge.readingHint && (
                            <button
                              type="button"
                              onClick={() => {
                                playClick();
                                setShowReadingHint((v) => !v);
                              }}
                              className={`px-2 py-0.5 text-[10px] font-bold border cursor-pointer ${
                                showReadingHint
                                  ? 'bg-emerald-500/25 border-emerald-400 text-emerald-200'
                                  : 'bg-[#1c2236] border-[#343e5c] text-slate-300'
                              }`}
                            >
                              {showReadingHint
                                ? t('battle.pack.readingToggleOn')
                                : t('battle.pack.readingToggleOff')}
                            </button>
                          )}
                          {towerAug.firstListenDmgBonus > 0 &&
                            audioPlayCount <= 1 && (
                              <span className="ml-2 text-amber-300">
                                · Nghe 1 lần (+50% DMG đang sẵn sàng)
                              </span>
                            )}
                        </div>
                        <p className="text-sm text-slate-300">
                          {audioPlayedOnce
                            ? 'Chọn đáp án chính xác nhất dựa trên câu vừa nghe.'
                            : 'Nhấn Phát âm thanh để nghe (đồng hồ tạm dừng khi tải âm thanh).'}
                        </p>
                        {isLanguagePackBattle &&
                          showReadingHint &&
                          !isInkReadingHidden &&
                          (activeChallenge.nativeText || activeChallenge.readingHint) && (
                            <div
                              className="mt-1 px-3 py-1.5 bg-[#181e30] border border-amber-400/40 text-xs text-amber-200 space-y-0.5"
                              style={cjkFontStyle}
                            >
                              {activeChallenge.nativeText ? (
                                <div className="font-semibold text-white">
                                  <RubyText
                                    baseText={activeChallenge.nativeText}
                                    reading={activeChallenge.readingHint}
                                    showReading={showReadingHint && !isInkReadingHidden}
                                    lang={battleTargetLanguage === 'ja' ? 'ja' : battleTargetLanguage === 'zh' ? 'zh' : undefined}
                                  />
                                </div>
                              ) : (
                                activeChallenge.readingHint && (
                                  <div>{activeChallenge.readingHint}</div>
                                )
                              )}
                            </div>
                          )}
                      </div>

                      <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                        <button
                          type="button"
                          disabled={audioLoading}
                          onClick={() => handlePlayListeningAudio(false)}
                          className="pixel-btn inline-flex items-center gap-2 px-4 py-2.5 bg-sky-500 hover:bg-sky-400 text-[#121624] text-sm font-bold cursor-pointer disabled:opacity-60"
                        >
                          {audioLoading && !slowMode ? (
                            <Loader2 className="w-4 h-4 animate-spin" />
                          ) : (
                            <Volume2 className="w-4 h-4" />
                          )}
                          <span>
                            {isPlayingAudio && !slowMode
                              ? 'Đang phát...'
                              : 'Phát âm thanh 1.0x'}
                          </span>
                          {renderHotkeyBadge('Space', 'bg-[#121624] border-sky-200 text-sky-200')}
                          {renderGamepadBadge('LB', 'bg-[#121624] border-sky-200 text-sky-200')}
                        </button>

                        {stats.perks.slowAudioFree && (
                          <button
                            type="button"
                            disabled={audioLoading}
                            onClick={() => handlePlayListeningAudio(true)}
                            className="pixel-btn inline-flex items-center gap-2 px-3.5 py-2.5 bg-[#262e47] hover:bg-[#323d5e] border-[#4b5b87] text-sky-200 text-xs sm:text-sm font-semibold cursor-pointer disabled:opacity-60"
                          >
                            {audioLoading && slowMode ? (
                              <Loader2 className="w-4 h-4 animate-spin" />
                            ) : (
                              <Headphones className="w-4 h-4" />
                            )}
                            <span>Nghe chậm 0.75x</span>
                          </button>
                        )}
                      </div>
                    </div>

                    {audioError && (
                      <div className="p-3 bg-rose-950/60 border border-rose-500/60 text-rose-200 text-xs sm:text-sm flex items-center justify-between gap-3">
                        <span className="flex items-center gap-2">
                          <AlertTriangle className="w-4 h-4 shrink-0" />
                          {audioError}
                        </span>
                        <button
                          type="button"
                          onClick={() => handlePlayListeningAudio(slowMode)}
                          className="underline font-bold whitespace-nowrap cursor-pointer"
                        >
                          Thử lại
                        </button>
                      </div>
                    )}

                    <div
                      className="text-sm sm:text-base font-semibold text-white"
                      style={cjkFontStyle}
                    >
                      {activeChallenge.question}
                    </div>

                    <div className="grid grid-cols-2 gap-2 mt-auto md:mt-0">
                      {activeChallenge.options.map((opt, idx) => {
                        const isSelected = selectedOption === idx;
                        const isRight = idx === activeChallenge.correctIndex;
                        const isEliminated = eliminatedOptions.includes(idx);
                        const isPoisoned =
                          isInkCorruptorActive &&
                          idx ===
                            pickPoisonedOptionIndex(
                              activeChallenge.correctIndex,
                              activeChallenge.options.length,
                              roundNumber
                            );
                        let style = isPoisoned
                          ? 'bg-violet-950/65 hover:bg-violet-900/75 border-violet-500/80 text-violet-100'
                          : 'bg-[#262e47] hover:bg-[#323d5e] border-[#414d70] text-slate-100';
                        if (phase === 'TURN_FEEDBACK') {
                          if (isRight) {
                            style =
                              'bg-emerald-950/70 border-emerald-400 text-emerald-100';
                          } else if (isSelected && !isRight) {
                            style = 'bg-rose-950/70 border-rose-400 text-rose-100';
                          } else {
                            style = 'bg-[#1c2236] border-[#2c3654] text-slate-500';
                          }
                        }
                        if (isEliminated && phase !== 'TURN_FEEDBACK') {
                          style =
                            'bg-[#121624] border-[#232b44] text-slate-600 line-through opacity-45';
                        }
                        return (
                          <button
                            key={opt}
                            type="button"
                            data-testid={`battle-option-${idx}`}
                            data-poisoned={isPoisoned ? 'true' : undefined}
                            disabled={phase === 'TURN_FEEDBACK' || isEliminated}
                            onMouseEnter={() => setHoveredSkill('listening')}
                            onMouseLeave={() => setHoveredSkill(null)}
                            onFocus={() => setHoveredSkill('listening')}
                            onBlur={() => setHoveredSkill(null)}
                            onClick={() => handleSelectChoice(idx)}
                            style={cjkFontStyle}
                            className={`battle-touch-btn min-h-[44px] text-left px-2.5 py-2 sm:p-2.5 border-2 text-xs sm:text-sm font-medium transition-colors cursor-pointer disabled:cursor-default flex items-start justify-between gap-1.5 ${style}`}
                          >
                            <span className="min-w-0 break-words">
                              <span className="font-mono-num text-sky-400 mr-1 sm:mr-1.5">
                                {String.fromCharCode(65 + idx)}.
                              </span>
                              {opt}
                            </span>
                            <span className="flex items-center gap-1 shrink-0 mt-0.5">
                              {renderGamepadBadge(GAMEPAD_FACE_BADGES[idx] ?? String(idx + 1))}
                              {renderHotkeyBadge(String(idx + 1), 'bg-[#121624] border-sky-400/50 text-sky-300')}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

              {/* WRITING UI */}
              {activeChallenge.skill === 'writing' && (() => {
                const sbPrompt = buildSentenceBuilderPrompt({
                  promptVi: activeChallenge.promptVi,
                  sampleAnswer: activeChallenge.sampleAnswer,
                  targetKeywords: activeChallenge.targetKeywords,
                  focusWord: activeChallenge.focusWord,
                });
                const effectiveChoices = sbPrompt.chunks.map(
                  (_, i) => builderChoices[i] ?? 0
                );
                const sbPreview = evaluateSentenceBuilder(
                  sbPrompt.chunks,
                  effectiveChoices
                );
                const handleSubmitSentenceBuilder = () => {
                  if (phase !== 'PLAYER_CHALLENGE' || outcome) return;
                  const ev = evaluateSentenceBuilder(sbPrompt.chunks, effectiveChoices);
                  const evalRes: WritingEvalResult = {
                    verdict: ev.isCorrect
                      ? 'CRITICAL'
                      : ev.score >= 65
                        ? 'HIT'
                        : ev.score >= 40
                          ? 'GRAZE'
                          : 'MISS',
                    score: ev.score,
                    correctedSentence: sbPrompt.expectedSentence,
                    grammarIssues: ev.isCorrect
                      ? []
                      : [lang === 'en' ? ev.feedbackEn : ev.feedbackVi],
                    feedbackVi: ev.feedbackVi,
                    usedKeywords: activeChallenge.targetKeywords.filter((kw) =>
                      ev.assembledSentence.toLowerCase().includes(kw.toLowerCase())
                    ),
                    bonusNote:
                      lang === 'en' ? sbPrompt.grammarTipEn : sbPrompt.grammarTipVi,
                  };
                  setWrittenText(ev.assembledSentence);
                  resolvePlayerAttack({
                    correct: ev.score >= 65,
                    baseMultiplier: ev.isCorrect
                      ? 1.25 * (1 + stats.perks.writingCritBonus)
                      : ev.score >= 65
                        ? 1.0 * (1 + stats.perks.writingCritBonus)
                        : ev.score >= 40
                          ? 0.45
                          : 0,
                    forceCrit: ev.isCorrect,
                    headline: ev.isCorrect
                      ? `Sentence Builder Hoàn Hảo! · ${ev.score}/100`
                      : `Sentence Builder · ${ev.score}/100`,
                    detailVi: ev.feedbackVi,
                    correctedSentence: sbPrompt.expectedSentence,
                    bonusNote: sbPrompt.grammarTipVi,
                    writingEval: evalRes,
                    writtenSentence: ev.assembledSentence,
                  });
                };

                return (
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[11px] font-bold text-amber-300">
                      {sentenceBuilderMode
                        ? t('fallback.sentenceBuilderTitle')
                        : t('battle.skillWriting')}
                    </span>
                    <button
                      type="button"
                      data-testid="battle-writing-builder-toggle"
                      onClick={() => {
                        playClick();
                        setSentenceBuilderMode((v) => !v);
                      }}
                      className={`px-2.5 py-1 text-[11px] font-bold border cursor-pointer ${
                        sentenceBuilderMode
                          ? 'bg-emerald-500/20 border-emerald-400 text-emerald-200'
                          : 'bg-[#121624] border-[#414d70] text-slate-300 hover:border-emerald-400'
                      }`}
                    >
                      {sentenceBuilderMode
                        ? t('fallback.switchToTyping')
                        : t('fallback.sentenceBuilderToggleBtn')}
                    </button>
                  </div>

                  {sentenceBuilderMode ? (
                    <div
                      data-testid="battle-sentence-builder-panel"
                      className="space-y-2.5 bg-[#121624] border-2 border-emerald-400/70 p-3"
                    >
                      <div className="text-xs sm:text-sm font-semibold text-white">
                        {activeChallenge.promptVi}
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {sbPrompt.chunks.map((chunk, sIdx) => (
                          <div
                            key={chunk.id}
                            className="p-2 bg-[#181e30] border border-[#2f3b5c] space-y-1.5"
                          >
                            <div className="text-[10px] font-bold text-emerald-300 uppercase">
                              {sIdx + 1}. {lang === 'en' ? chunk.roleLabelEn : chunk.roleLabelVi}
                            </div>
                            <div className="flex flex-col gap-1">
                              {chunk.options.map((optText, oIdx) => {
                                const active = effectiveChoices[sIdx] === oIdx;
                                return (
                                  <button
                                    key={oIdx}
                                    type="button"
                                    data-testid={`sb-slot-${sIdx}-opt-${oIdx}`}
                                    disabled={phase === 'TURN_FEEDBACK'}
                                    onClick={() => {
                                      playClick();
                                      setBuilderChoices((prev) => {
                                        const next = [...prev];
                                        next[sIdx] = oIdx;
                                        return next;
                                      });
                                    }}
                                    className={`text-left px-2.5 py-1.5 text-xs border cursor-pointer ${
                                      active
                                        ? 'bg-amber-500/25 border-amber-400 text-amber-100 font-bold'
                                        : 'bg-[#121624] border-[#343e5c] text-slate-300 hover:border-amber-400/60'
                                    }`}
                                  >
                                    {optText}
                                  </button>
                                );
                              })}
                            </div>
                          </div>
                        ))}
                      </div>
                      <div className="p-2 bg-[#0d121f] border border-[#2c3654] text-xs text-sky-200 italic">
                        {sbPreview.assembledSentence}
                      </div>
                      {phase !== 'TURN_FEEDBACK' && (
                        <div className="flex justify-end">
                          <button
                            type="button"
                            data-testid="sb-submit-btn"
                            onClick={handleSubmitSentenceBuilder}
                            className="pixel-btn inline-flex items-center gap-2 px-4 py-2 bg-rose-500 hover:bg-rose-400 text-white text-xs sm:text-sm font-bold cursor-pointer"
                          >
                            <Zap className="w-4 h-4" />
                            <span>{t('fallback.sentenceBuilderSubmitBtn')}</span>
                          </button>
                        </div>
                      )}
                    </div>
                  ) : (
                <form onSubmit={handleSubmitWriting} className="space-y-4">
                  <div className="bg-[#121624] border border-[#343e5c] p-4 space-y-2.5">
                    <div className="text-sm sm:text-base font-semibold text-white">
                      {activeChallenge.promptVi}
                    </div>
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs">
                      <span className="text-slate-400">Từ khóa thưởng Chí Mạng:</span>
                      {activeChallenge.targetKeywords.map((kw) => {
                        const matched = writtenText
                          .toLowerCase()
                          .includes(kw.toLowerCase());
                        return (
                          <span
                            key={kw}
                            className={`font-mono-num font-semibold ${
                              matched ? 'text-emerald-400' : 'text-amber-300'
                            }`}
                          >
                            {matched ? '✓ ' : ''}
                            {kw}
                          </span>
                        );
                      })}
                      {towerAug.connectorHealPercent > 0 && (
                        <span className="text-rose-300 font-semibold">
                          · Dùng liên từ (because/although/however...) để hồi 15% HP
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="space-y-2">
                    <label htmlFor="spell-writing-input" className="sr-only">
                      Nhập câu tiếng Anh của bạn
                    </label>
                    <textarea
                      id="spell-writing-input"
                      rows={2}
                      disabled={evaluatingWriting || phase === 'TURN_FEEDBACK'}
                      value={writtenText}
                      onChange={(e) => setWrittenText(e.target.value)}
                      placeholder="Gõ câu tiếng Anh của bạn tại đây để tung Trọng Kích..."
                      className="w-full bg-[#121624] border-2 border-[#414d70] focus:border-amber-400 focus:outline-none p-3.5 text-base text-white placeholder:text-slate-500 disabled:opacity-65"
                    />

                    {writingError && (
                      <div className="text-xs sm:text-sm text-rose-300 flex items-center gap-2">
                        <AlertTriangle className="w-4 h-4 shrink-0" />
                        <span>{writingError}</span>
                      </div>
                    )}

                    {phase !== 'TURN_FEEDBACK' && (
                      <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                        <span className="text-xs text-slate-400">
                          Cộng sát thương Viết: +
                          {Math.round(stats.perks.writingCritBonus * 100)}%
                        </span>
                        <button
                          type="submit"
                          disabled={evaluatingWriting || writtenText.trim().length < 3}
                          className="pixel-btn inline-flex items-center gap-2 px-5 py-2.5 bg-rose-500 hover:bg-rose-400 text-white text-sm font-bold cursor-pointer disabled:opacity-50"
                        >
                          {evaluatingWriting ? (
                            <>
                              <Loader2 className="w-4 h-4 animate-spin" />
                              <span>AI đang chấm Trọng Kích...</span>
                            </>
                          ) : (
                            <>
                              <Zap className="w-4 h-4" />
                              <span>Tung Trọng Kích (AI chấm)</span>
                            </>
                          )}
                        </button>
                      </div>
                    )}
                  </div>
                </form>
                  )}
                </div>
                );
              })()}

              {/* TURN FEEDBACK PANEL */}
              {phase === 'TURN_FEEDBACK' && turnFeedback && !outcome && (
                <div
                  className={`p-4 border-2 space-y-2.5 ${
                    turnFeedback.correct
                      ? 'bg-emerald-950/40 border-emerald-500/60'
                      : 'bg-rose-950/40 border-rose-500/60'
                  }`}
                >
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                    <div className="space-y-1.5">
                      <div
                        className={`flex items-center gap-2 font-semibold text-sm ${
                          turnFeedback.correct ? 'text-emerald-300' : 'text-rose-300'
                        }`}
                      >
                        {turnFeedback.correct ? (
                          <CheckCircle2 className="w-4 h-4 shrink-0" />
                        ) : (
                          <XCircle className="w-4 h-4 shrink-0" />
                        )}
                        <span>{turnFeedback.headline}</span>
                      </div>
                      <p className="text-sm text-slate-200">
                        {turnFeedback.detailVi}
                      </p>

                      {turnFeedback.pronunciation && (
                        <div className="flex flex-wrap gap-1.5 pt-1">
                          {turnFeedback.pronunciation.words.map((w, idx) => (
                            <button
                              key={`${w.raw}_${idx}`}
                              type="button"
                              onClick={() => speakSingleWord(w.raw)}
                              title="Bấm nghe phát âm chuẩn từ này"
                              className={`inline-flex items-center gap-1 px-2 py-1 border text-xs font-bold cursor-pointer ${
                                w.matched
                                  ? 'bg-emerald-950/70 border-emerald-400/70 text-emerald-200'
                                  : 'bg-rose-950/75 border-rose-400 text-rose-200'
                              }`}
                            >
                              <Volume2 className="w-3 h-3" />
                              <span>{w.raw}</span>
                            </button>
                          ))}
                        </div>
                      )}

                      {turnFeedback.transcript && (
                        <p className="text-xs text-sky-200">
                          <span className="text-slate-400">Bản ghi âm thanh: </span>
                          &ldquo;{turnFeedback.transcript}&rdquo;
                        </p>
                      )}
                      {turnFeedback.correctedSentence && (
                        <p className="text-xs sm:text-sm text-amber-200">
                          <span className="text-slate-400">Câu chuẩn: </span>
                          {turnFeedback.correctedSentence}
                        </p>
                      )}
                      {turnFeedback.bonusNote && (
                        <p className="text-xs text-slate-300">
                          {turnFeedback.bonusNote}
                        </p>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      {!turnFeedback.correct && (
                        <button
                          type="button"
                          data-testid="battle-explain-why-btn"
                          disabled={mistakeExplainLoading}
                          onClick={() => void handleExplainWhyMistake()}
                          className="pixel-btn inline-flex items-center gap-1.5 px-3.5 py-2.5 bg-[#182036] hover:bg-[#222d4a] border-sky-400/75 text-sky-200 text-xs sm:text-sm font-bold whitespace-nowrap cursor-pointer disabled:opacity-60"
                        >
                          {mistakeExplainLoading ? (
                            <>
                              <Loader2 className="w-3.5 h-3.5 animate-spin text-sky-300" />
                              <span>{t('battle.explain.loading')}</span>
                            </>
                          ) : (
                            <span>
                              {mistakeExplainResult && mistakeExplainOpen
                                ? t('battle.explain.hide')
                                : t('battle.explain.btn')}
                            </span>
                          )}
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={handleContinueAfterFeedback}
                        className="pixel-btn px-5 py-2.5 bg-amber-500 hover:bg-amber-400 text-[#121624] text-sm font-bold whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        {nextPhaseAfterFeedback === 'ENEMY'
                          ? nextEnemyIntent === 'dodge'
                            ? t('battle.hud.continueDodge')
                            : t('battle.hud.continueCounter')
                          : t('battle.hud.continuePlayerTurn')}
                      </button>
                    </div>
                  </div>

                  {!turnFeedback.correct &&
                    mistakeExplainOpen &&
                    mistakeExplainResult &&
                    !viewportPreset.isMobile && (
                      <div className="mt-2 p-3 bg-[#0e1322] border-2 border-amber-400/75">
                        {renderExplainPanelBody()}
                      </div>
                    )}
                </div>
              )}
            </div>
          )}

        {/* Special Skills Feedback (Voice Chant / Speaking Ultimate / Syntax Weaver) when activeChallenge is null */}
        {phase === 'TURN_FEEDBACK' && !activeChallenge && turnFeedback && !outcome && (
          <div
            className={`p-4 border-2 space-y-3 ${
              turnFeedback.correct
                ? 'bg-emerald-950/40 border-emerald-500/60'
                : 'bg-rose-950/40 border-rose-500/60'
            }`}
          >
            <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
              <div className="space-y-2">
                <div
                  className={`flex items-center gap-2 font-semibold text-sm ${
                    turnFeedback.correct ? 'text-emerald-300' : 'text-rose-300'
                  }`}
                >
                  {turnFeedback.correct ? (
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                  ) : (
                    <XCircle className="w-4 h-4 shrink-0" />
                  )}
                  <span>{turnFeedback.headline}</span>
                </div>
                <p className="text-sm text-slate-200">{turnFeedback.detailVi}</p>

                {turnFeedback.correctedSentence && (
                  <p className="text-xs sm:text-sm text-amber-200">
                    <span className="text-slate-400">Câu chuẩn: </span>
                    {turnFeedback.correctedSentence}
                  </p>
                )}

                {turnFeedback.voiceScore && (
                  <div className="flex flex-wrap items-center gap-1.5 pt-1 text-xs">
                    {turnFeedback.voiceScore.matchedWords.map((w, idx) => (
                      <span
                        key={`m_${w}_${idx}`}
                        className="px-2 py-0.5 bg-emerald-950/70 border border-emerald-400/70 text-emerald-200 font-semibold"
                      >
                        ✓ {w}
                      </span>
                    ))}
                    {turnFeedback.voiceScore.missingWords.map((w, idx) => (
                      <button
                        key={`x_${w}_${idx}`}
                        type="button"
                        onClick={() => speakSingleWord(w)}
                        title="Bấm nghe phát âm chuẩn từ bị thiếu"
                        className="inline-flex items-center gap-1 px-2 py-0.5 bg-rose-950/75 border border-rose-400 text-rose-200 font-semibold cursor-pointer"
                      >
                        <Volume2 className="w-3 h-3" />
                        <span>{w}</span>
                      </button>
                    ))}
                  </div>
                )}

                {turnFeedback.pronunciation && (
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {turnFeedback.pronunciation.words.map((w, idx) => (
                      <button
                        key={`${w.raw}_${idx}`}
                        type="button"
                        onClick={() => speakSingleWord(w.raw)}
                        title="Bấm nghe phát âm chuẩn từ này"
                        className={`inline-flex items-center gap-1 px-2 py-1 border text-xs font-bold cursor-pointer ${
                          w.matched
                            ? 'bg-emerald-950/70 border-emerald-400/70 text-emerald-200'
                            : 'bg-rose-950/75 border-rose-400 text-rose-200'
                        }`}
                      >
                        <Volume2 className="w-3 h-3" />
                        <span>{w.raw}</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <button
                type="button"
                onClick={handleContinueAfterFeedback}
                className="pixel-btn px-5 py-2.5 bg-amber-500 hover:bg-amber-400 text-[#121624] text-sm font-bold whitespace-nowrap shrink-0 cursor-pointer"
              >
                {nextPhaseAfterFeedback === 'ENEMY'
                  ? nextEnemyIntent === 'dodge'
                    ? t('battle.hud.continueDodge')
                    : t('battle.hud.continueCounter')
                  : t('battle.hud.continuePlayerTurn')}
              </button>
            </div>
          </div>
        )}

        {hotkeyHintsEnabled && (
          <div className="hidden md:flex items-center justify-between pt-1.5 mt-auto border-t border-[#2c3654] text-[10px] font-mono-num text-slate-500 shrink-0">
            <span>
              {t('battle.hud.hotkeysLeft', {
                extra: !isTutorial ? t('battle.hud.hotkeysExtra') : '',
              })}
            </span>
            <span>{t('battle.hud.hotkeysRight')}</span>
          </div>
        )}
        </section>
      </div>

      {/* Mobile Bottom Sheet: Status Effects & Mechanical Affixes */}
      <BottomSheet
        open={statusSheetOpen}
        onClose={() => setStatusSheetOpen(false)}
        sheetId="battle_status_sheet"
        testId="battle-status-bottom-sheet"
        title={t('battle.hud.effectsSheetTitle')}
      >
        {compressedStatusItems.length === 0 ? (
          <p className="text-slate-400">{t('battle.hud.noEffects')}</p>
        ) : (
          <ul className="space-y-2">
            {compressedStatusItems.map((item) => (
              <li
                key={item.id}
                className={`p-2.5 border space-y-0.5 ${item.toneClass}`}
              >
                <div className="font-bold flex items-center justify-between gap-2">
                  <span>
                    {item.icon} {item.label}
                  </span>
                  {item.turns !== undefined && (
                    <span className="font-mono-num text-[11px]">{item.turns}l</span>
                  )}
                </div>
                <p className="text-[11px] text-slate-200/90">{item.description}</p>
              </li>
            ))}
          </ul>
        )}
      </BottomSheet>

      {/* Mobile Bottom Sheet: AI Explain Why */}
      <BottomSheet
        open={Boolean(
          viewportPreset.isMobile &&
            !turnFeedback?.correct &&
            mistakeExplainOpen &&
            mistakeExplainResult
        )}
        onClose={() => setMistakeExplainOpen(false)}
        sheetId="battle_explain_sheet"
        testId="battle-explain-bottom-sheet"
        title={t('battle.explain.title')}
      >
        {renderExplainPanelBody()}
      </BottomSheet>

      {/* Victory / Defeat Loot & Tower Augment Picker Modal */}
      {outcome && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="battle-outcome-title"
          className="fixed inset-0 z-50 bg-[#090c14]/85 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div className="pixel-panel-elevated max-w-2xl w-full max-h-[92vh] overflow-y-auto p-6 space-y-5">
            <div className="space-y-1 text-center">
              <div
                className={`text-xs font-mono-num ${
                  outcome.victory ? 'text-amber-400' : 'text-rose-400'
                }`}
              >
                {isTutorial
                  ? 'HOÀN THÀNH MÀN HƯỚNG DẪN'
                  : outcome.victory
                    ? isBossRush && bossRushContext
                      ? bossRushContext.bossNumber >= bossRushContext.totalBosses
                        ? 'HẠ SẠCH 3/3 BOSS THỨC TỈNH!'
                        : `ĐÃ HẠ BOSS ${bossRushContext.bossNumber}/${bossRushContext.totalBosses} TỬ CHIẾN`
                      : isDailyDungeon
                        ? `CHINH PHỤC HẦM NGỤC NGÀY · ${encounter.dailyRunDate ?? ''}`
                        : isTower
                          ? `VƯỢT QUA TẦNG ${encounter.stageNumber ?? 1} THÁP VÔ TẬN`
                          : t('battle.victoryBanner')
                    : isBossRush && bossRushContext
                      ? `TỬ CHIẾN KẾT THÚC TẠI BOSS ${bossRushContext.bossNumber}/${bossRushContext.totalBosses}`
                      : isDailyDungeon
                        ? 'HẦM NGỤC NGÀY THẤT BẠI'
                        : isTower
                          ? 'LƯỢT LEO THÁP KẾT THÚC'
                          : t('battle.defeatBanner')}
              </div>
              <h2
                id="battle-outcome-title"
                className="font-pixel text-xl sm:text-2xl text-white"
              >
                {isTutorial
                  ? 'Bạn đã nắm vững 4 cơ chế chiến đấu!'
                  : outcome.victory
                    ? t('battle.victoryTitle', { name: outcome.encounter.nameVi })
                    : t('battle.defeatTitle')}
              </h2>
              <p className="text-sm text-slate-300">
                {isTutorial
                  ? 'Đánh Thường · Trọng Kích · Parry (15s) · Né Đòn (10s) đã sẵn sàng cho hành trình 108 ải.'
                  : outcome.victory
                    ? isBossRush && bossRushContext
                      ? bossRushContext.bossNumber >= bossRushContext.totalBosses
                        ? 'Bạn đã khuất phục toàn bộ 3 Boss Thức Tỉnh! Mở màn hình Vinh Danh để nhận kho báu lớn.'
                        : `HP còn lại: ${finalRemainingHp}/${effectiveMaxHp} (không tự hồi đầy). Hãy chọn 1 trong 3 Bùa Chú Thức Tỉnh cho trận Boss kế tiếp!`
                      : isTower
                        ? 'Chọn 1 trong 3 Lõi Nâng Cấp bên dưới để mang lên tầng tiếp theo (hồi sẵn 25% HP tối đa).'
                        : t('battle.victoryDesc')
                    : isBossRush
                      ? 'Trận Tử Chiến đã khép lại. Bấm bên dưới để nhận phần thưởng an ủi theo số Boss đã hạ!'
                      : isTower
                        ? 'Toàn bộ Lõi Nâng Cấp của lượt này đã được reset. Kỷ lục tầng cao nhất vẫn được giữ nguyên!'
                        : t('battle.defeatDesc')}
              </p>
            </div>

            <div className="grid grid-cols-3 gap-3 text-center bg-[#121624] border border-[#343e5c] p-3.5 font-mono-num">
              <div>
                <div className="text-xs text-slate-400 font-sans">{t('battle.expLabel')}</div>
                <div className="text-base font-bold text-emerald-400">
                  +{outcome.xpGained} EXP
                </div>
              </div>
              <div>
                <div className="text-xs text-slate-400 font-sans">{t('battle.goldLabel')}</div>
                <div className="text-base font-bold text-amber-400 flex items-center justify-center gap-1">
                  <Coins className="w-4 h-4" />+{outcome.goldGained}
                </div>
              </div>
              <div>
                <div className="text-xs text-slate-400 font-sans">{t('battle.shardsLabel')}</div>
                <div className="text-base font-bold text-sky-400 flex items-center justify-center gap-1">
                  <Sparkles className="w-4 h-4" />+{outcome.shardsGained}
                </div>
              </div>
            </div>

            {(hero.guildBuffPercent ?? 0) > 0 && (
              <div className="px-3.5 py-2 bg-indigo-950/60 border border-indigo-400/70 text-indigo-200 text-xs sm:text-sm flex flex-wrap items-center justify-between gap-2">
                <span className="font-bold text-indigo-300 flex items-center gap-1.5">
                  <Sparkles className="w-4 h-4 text-amber-300 shrink-0" />
                  Buff Bang Hội +{hero.guildBuffPercent}%
                </span>
                <span className="text-[11px] sm:text-xs text-slate-300">
                  {hero.guildName ? `[${hero.guildName}] · ` : ''}Đã tự động cộng thêm +{hero.guildBuffPercent}% Vàng &amp; EXP
                  {outcome.victory && hero.guildId ? ' (+10 điểm cống hiến Bang)' : ''}
                </span>
              </div>
            )}

            {/* Custom Deck AI Lexicon Saved Banner */}
            {outcome.victory &&
              encounter.customDeckWords &&
              encounter.customDeckWords.length > 0 && (
                <div className="p-3 bg-emerald-950/50 border border-emerald-400/60 text-emerald-200 text-xs sm:text-sm flex items-center gap-2.5">
                  <BookOpen className="w-4 h-4 text-emerald-300 shrink-0" />
                  <span>
                    Đã thêm{' '}
                    <strong className="font-mono-num text-emerald-300">
                      {encounter.customDeckWords.length}
                    </strong>{' '}
                    từ vựng Hầm Ngục AI vào <strong>Sổ Từ Vựng</strong> của bạn!
                  </span>
                </div>
              )}

            {/* Daily Dungeon Score Summary */}
            {isDailyDungeon && outcome.victory && outcome.dailyDungeonScore !== undefined && (
              <div className="p-4 bg-[#121624] border-2 border-amber-400/70 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-pixel text-xs sm:text-sm text-amber-300">
                    THÀNH TÍCH HẦM NGỤC NGÀY
                  </span>
                  <span className="text-[11px] text-slate-400 font-mono-num">
                    {dailyAlreadyRewarded
                      ? 'Đã nhận thưởng ngày · Đang cập nhật BXH'
                      : 'Thưởng ngày lần đầu + Ghi danh BXH'}
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-3 text-center font-mono-num pt-1">
                  <div className="p-2 bg-[#1c2236] border border-[#343e5c]">
                    <div className="text-[11px] text-slate-400 font-sans">Điểm số</div>
                    <div className="text-base sm:text-lg font-bold text-amber-400">
                      {outcome.dailyDungeonScore.toLocaleString('vi-VN')}
                    </div>
                  </div>
                  <div className="p-2 bg-[#1c2236] border border-[#343e5c]">
                    <div className="text-[11px] text-slate-400 font-sans">Max Combo</div>
                    <div className="text-base sm:text-lg font-bold text-sky-300">
                      x{outcome.maxCombo ?? 0}
                    </div>
                  </div>
                  <div className="p-2 bg-[#1c2236] border border-[#343e5c]">
                    <div className="text-[11px] text-slate-400 font-sans">Thời gian</div>
                    <div className="text-base sm:text-lg font-bold text-emerald-300">
                      {formatClearTimeMs(outcome.clearTimeMs ?? 0)}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Boss Rush Augment Picker (sau Boss 1 & Boss 2) */}
            {outcome.victory &&
              isBossRush &&
              bossRushContext &&
              bossRushAugmentChoices.length > 0 && (
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs sm:text-sm font-semibold text-rose-300">
                    <span className="inline-flex items-center gap-2">
                      <Flame className="w-4 h-4" />
                      <span>
                        Chọn 1 Bùa Chú Thức Tỉnh cho Boss {bossRushContext.bossNumber + 1}/
                        {bossRushContext.totalBosses}:
                      </span>
                    </span>
                    <span className="font-mono-num text-xs text-slate-300">
                      HP hiện tại: {finalRemainingHp}/{effectiveMaxHp}
                    </span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    {bossRushAugmentChoices.map((aug) => {
                      const isPicked = selectedBossRushAugId === aug.id;
                      return (
                        <button
                          key={aug.id}
                          type="button"
                          onClick={() => {
                            sfx.augmentPick(hero.soundEnabled);
                            setSelectedBossRushAugId(aug.id);
                          }}
                          className={`text-left p-3.5 bg-[#121624] border-2 space-y-2 transition-all cursor-pointer ${
                            isPicked
                              ? 'border-amber-400 bg-amber-950/35 shadow-[0_0_16px_rgba(251,191,36,0.22)]'
                              : 'border-[#343e5c] hover:border-slate-400'
                          }`}
                        >
                          <div className="text-[11px] font-semibold" style={{ color: aug.accentColor }}>
                            {aug.tagVi}
                          </div>
                          <div className="font-pixel text-xs text-white leading-snug">
                            {aug.nameVi}
                          </div>
                          <p className="text-xs text-slate-300 leading-relaxed">
                            {aug.descriptionVi}
                          </p>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

            {/* Roguelike Augment Picker (Tower Victory only) */}
            {outcome.victory && isTower && augmentChoices.length > 0 && (
              <div className="space-y-3">
                <div className="flex items-center gap-2 text-xs sm:text-sm font-semibold text-amber-300">
                  <Sparkles className="w-4 h-4" />
                  <span>Chọn 1 Lõi Nâng Cấp cho Tầng {nextTowerFloor}:</span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {augmentChoices.map((aug) => {
                    const isPicked = selectedAugmentId === aug.id;
                    const rarityColor =
                      aug.rarity === 'epic'
                        ? 'text-rose-300'
                        : aug.rarity === 'rare'
                          ? 'text-sky-300'
                          : 'text-slate-300';
                    return (
                      <button
                        key={aug.id}
                        type="button"
                        onClick={() => {
                          sfx.augmentPick(hero.soundEnabled);
                          setSelectedAugmentId(aug.id);
                        }}
                        className={`text-left p-3.5 bg-[#121624] border-2 space-y-2 transition-all cursor-pointer ${
                          isPicked
                            ? 'border-amber-400 bg-amber-950/35 shadow-[0_0_16px_rgba(251,191,36,0.2)]'
                            : 'border-[#343e5c] hover:border-slate-400'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-1 text-[11px]">
                          <span className={`font-semibold ${rarityColor}`}>
                            {aug.tagVi}
                          </span>
                          <span className="uppercase font-mono-num text-[10px] text-slate-500">
                            {aug.rarity}
                          </span>
                        </div>
                        <div className="font-semibold text-sm text-white">
                          {aug.nameVi}
                        </div>
                        <p className="text-xs text-slate-300 leading-relaxed">
                          {aug.descriptionVi}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {outcome.purifiedWordIds.length > 0 && (
              <div className="p-3 bg-emerald-950/50 border border-emerald-500/50 text-xs sm:text-sm text-emerald-200">
                Đã thanh tẩy thành công {outcome.purifiedWordIds.length} Mảnh Nguyền SRS!
              </div>
            )}

            {outcome.droppedItem && (
              <div className="p-4 bg-[#121624] border-2 border-amber-500/60 flex items-center justify-between gap-4">
                <div className="flex items-center gap-3.5 min-w-0">
                  <GearPixelIcon
                    slot={outcome.droppedItem.slot}
                    rarity={outcome.droppedItem.rarity}
                    size={40}
                  />
                  <div className="min-w-0">
                    <div className="text-xs text-amber-400 font-semibold">
                      Nhặt được trang bị ·{' '}
                      {outcome.droppedItem.rarity === 'legendary'
                        ? 'Huyền Thoại'
                        : outcome.droppedItem.rarity === 'epic'
                          ? 'Sử Thi'
                          : outcome.droppedItem.rarity === 'advanced' ||
                              outcome.droppedItem.rarity === 'rare'
                            ? 'Cao Cấp'
                            : outcome.droppedItem.rarity === 'intermediate'
                              ? 'Trung Cấp'
                              : 'Sơ Cấp'}
                    </div>
                    <div className="font-semibold text-white truncate">
                      {outcome.droppedItem.nameVi}
                    </div>
                    <div className="text-xs text-slate-300">
                      {outcome.droppedItem.perkLabelVi}
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  disabled={equippedDropped}
                  onClick={() => {
                    onEquipItemImmediately(outcome.droppedItem!);
                    setEquippedDropped(true);
                  }}
                  className="pixel-btn px-3 py-2 bg-amber-500 hover:bg-amber-400 text-[#121624] text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
                >
                  {equippedDropped ? 'Đã trang bị' : 'Trang bị ngay'}
                </button>
              </div>
            )}

            {outcome.victory && droppedGem && (
              <div className="p-3.5 bg-cyan-950/50 border-2 border-cyan-400/60 flex items-center justify-between gap-3 text-xs sm:text-sm text-cyan-200">
                <div className="flex items-center gap-2 font-semibold">
                  <Sparkles className="w-4 h-4 text-cyan-300 shrink-0" />
                  <span>Nhặt được Ngọc Khảm: {droppedGem.labelVi}</span>
                </div>
                <span className="text-[11px] text-cyan-300/80 font-mono-num shrink-0">
                  Đã cất vào Lò Rèn
                </span>
              </div>
            )}

            {outcome.victory && summonTicketReward && (
              <div className="p-3.5 bg-amber-950/55 border-2 border-amber-400 flex items-center justify-between gap-3 text-xs sm:text-sm text-amber-200 shadow-[0_0_16px_rgba(251,191,36,0.22)]">
                <div className="flex items-center gap-2 font-semibold">
                  <Ticket className="w-4 h-4 text-amber-300 shrink-0" />
                  <span>
                    Thưởng +{summonTicketReward.count} Cuộn Triệu Hồi ({summonTicketReward.reasonVi})!
                  </span>
                </div>
                <span className="text-[11px] text-amber-300 font-mono-num shrink-0">
                  Dùng tại Đài Gacha
                </span>
              </div>
            )}

            {outcome.victory && droppedDiary && (
              <div className="p-3.5 bg-violet-950/60 border-2 border-violet-400 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-xs sm:text-sm text-violet-100 shadow-[0_0_18px_rgba(167,139,250,0.25)]">
                <div className="flex items-start gap-2.5 min-w-0">
                  <BookOpen className="w-4 h-4 text-violet-300 shrink-0 mt-0.5" />
                  <div className="space-y-0.5 min-w-0">
                    <div className="font-bold text-violet-200">
                      Nhặt được Mảnh Nhật Ký Thất Lạc: &ldquo;{droppedDiary.diary.titleVi}&rdquo;
                    </div>
                    <div className="text-[11px] text-violet-300/90">
                      {droppedDiary.diary.authorVi} · Đọc song ngữ tại Thư Viện Ký Ức
                    </div>
                  </div>
                </div>
                {droppedDiary.unlockedSecretCutsceneId ? (
                  <span className="px-2 py-1 bg-amber-500/20 border border-amber-400 text-amber-300 font-pixel text-[10px] font-bold whitespace-nowrap shrink-0">
                    ★ Mở khóa Ký Ức Ẩn!
                  </span>
                ) : (
                  <span className="text-[11px] text-violet-300 font-mono-num whitespace-nowrap shrink-0">
                    Mảnh #{droppedDiary.diary.order}/3
                  </span>
                )}
              </div>
            )}

            {outcome.victory && encounter.id.startsWith('doc_dungeon_') && (
              <div className="p-3 bg-amber-950/55 border border-amber-400/70 text-amber-200 text-xs sm:text-sm flex items-center justify-between gap-2">
                <span className="font-bold">
                  📜 Thưởng Chinh Phục Tài Liệu Thật!
                </span>
                <span className="font-mono-num font-bold text-emerald-300">
                  +35 LexiPass XP
                </span>
              </div>
            )}

            {outcome.victory && encounter.sharedDungeonCode && (
              <div className="p-3 bg-cyan-950/55 border border-cyan-400/70 text-cyan-200 text-xs sm:text-sm font-semibold">
                🏆 {t('battle.sharedScoreSaved', { code: encounter.sharedDungeonCode })}
              </div>
            )}

            {battleMistakes.length > 0 && (
              <PostBattleReviewCard
                mistakes={battleMistakes}
                stageName={encounter.nameVi}
                outcome={outcome.victory ? 'victory' : 'defeat'}
                onAddMistakesToCursedQueue={onAddCursedWords}
              />
            )}

            <div className="flex flex-wrap items-center justify-end gap-3 pt-2">
              {isLabyrinth && onFinishLabyrinthBattle ? (
                <button
                  type="button"
                  onClick={() =>
                    onFinishLabyrinthBattle({
                      victory: outcome.victory,
                      remainingHp: outcome.victory ? finalRemainingHp : 0,
                      reviveUsed: labReviveConsumedRef.current,
                    })
                  }
                  className="pixel-btn inline-flex items-center gap-2 px-5 py-2.5 bg-emerald-500 hover:bg-emerald-400 text-[#121624] text-sm font-bold cursor-pointer"
                >
                  <Swords className="w-4 h-4" />
                  <span>
                    {outcome.victory
                      ? `Quay Lại Mê Cung & Nhận Di Vật (HP ${finalRemainingHp}/${effectiveMaxHp}) →`
                      : 'Xem Tổng Kết Mê Cung →'}
                  </span>
                </button>
              ) : isBossRush &&
              bossRushContext &&
              outcome.victory &&
              bossRushContext.bossNumber < bossRushContext.totalBosses &&
              onAdvanceBossRush ? (
                <button
                  type="button"
                  disabled={!selectedBossRushAugId}
                  onClick={() => {
                    if (!selectedBossRushAugId) return;
                    const carriedHp = computeBossRushNextHp(
                      finalRemainingHp,
                      effectiveMaxHp,
                      selectedBossRushAugId
                    );
                    onAdvanceBossRush(
                      selectedBossRushAugId,
                      carriedHp,
                      Math.max(1, outcome.turnResults.length)
                    );
                  }}
                  className="pixel-btn inline-flex items-center gap-2 px-5 py-2.5 bg-gradient-to-r from-rose-600 to-amber-500 hover:from-rose-500 hover:to-amber-400 text-white text-sm font-bold cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
                >
                  <Swords className="w-4 h-4" />
                  <span>
                    Nhận Bùa Chú &amp; Đối Đầu Boss {bossRushContext.bossNumber + 1}/
                    {bossRushContext.totalBosses}
                  </span>
                </button>
              ) : isBossRush && bossRushContext && onFinishBossRush ? (
                <button
                  type="button"
                  onClick={() =>
                    onFinishBossRush(
                      outcome.victory,
                      outcome.victory
                        ? bossRushContext.totalBosses
                        : Math.max(0, bossRushContext.bossNumber - 1),
                      Math.max(1, outcome.turnResults.length)
                    )
                  }
                  className="pixel-btn inline-flex items-center gap-2 px-5 py-2.5 bg-amber-500 hover:bg-amber-400 text-[#121624] text-sm font-bold cursor-pointer"
                >
                  <Flame className="w-4 h-4" />
                  <span>
                    {outcome.victory
                      ? 'Xem Vinh Danh & Nhận Thưởng'
                      : 'Xem Tổng Kết & Thưởng An Ủi'}
                  </span>
                </button>
              ) : outcome.victory && isTower && onAdvanceTowerFloor ? (
                <>
                  <button
                    type="button"
                    onClick={onRetreat}
                    className="pixel-btn px-4 py-2.5 bg-[#262e47] hover:bg-[#323d5e] border-[#4b5b87] text-slate-200 text-sm font-semibold cursor-pointer"
                  >
                    Tạm nghỉ về bản đồ
                  </button>
                  <button
                    type="button"
                    disabled={!selectedAugmentId}
                    onClick={() => {
                      if (!selectedAugmentId) return;
                      const picked = augmentChoices.find(
                        (a) => a.id === selectedAugmentId
                      );
                      const nextMaxHp =
                        effectiveMaxHp + (picked?.effects.bonusHp ?? 0);
                      const healAmount =
                        Math.round(nextMaxHp * 0.25) +
                        towerAug.floorClearHeal +
                        (picked?.effects.floorClearHeal ?? 0);
                      const carriedHp = Math.min(
                        nextMaxHp,
                        finalRemainingHp + healAmount
                      );
                      onAdvanceTowerFloor(nextTowerFloor, selectedAugmentId, carriedHp);
                    }}
                    className="pixel-btn inline-flex items-center gap-2 px-5 py-2.5 bg-amber-500 hover:bg-amber-400 text-[#121624] text-sm font-bold cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
                  >
                    <Swords className="w-4 h-4" />
                    <span>Nhận Lõi & Lên Tầng {nextTowerFloor}</span>
                  </button>
                </>
              ) : (
                <>
                  {encounter.isRepeatable && !isTower && (
                    <button
                      type="button"
                      onClick={onReplay}
                      className="pixel-btn inline-flex items-center gap-1.5 px-4 py-2.5 bg-[#262e47] hover:bg-[#323d5e] border-[#4b5b87] text-white text-sm font-semibold cursor-pointer"
                    >
                      <RotateCcw className="w-4 h-4" />
                      <span>
                        {isTutorial
                          ? 'Luyện lại Hướng dẫn'
                          : isDailyDungeon
                            ? 'Chơi lại phá kỷ lục'
                            : t('battle.replayBtn')}
                      </span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={onRetreat}
                    className="pixel-btn px-5 py-2.5 bg-amber-500 hover:bg-amber-400 text-[#121624] text-sm font-bold cursor-pointer"
                  >
                    {isDailyDungeon ? 'Về Hầm Ngục & BXH' : t('battle.returnMapBtn')}
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      )}

      <Suspense fallback={null}>
        {toneBladeOpen && (
          <LazyToneBladeModal
            inBattle
            defaultLanguage={battleTargetLanguage === 'zh' ? 'zh' : 'ja'}
            defaultTab="minimal"
            onRecordReview={(payload) => {
              onRecordLanguageWeaponReview?.(payload);
            }}
            onComplete={(payload: ToneBladeCompletePayload) => {
              setToneBladeOpen(false);
              const { score } = payload;
              const logs: string[] = [];
              const affixBonus = computeActiveAffixBonuses(
                equippedGearList,
                {
                  type: 'tone_blade_hit',
                  matched: score.matched,
                  minimalPairStreak: payload.minimalPairStreak,
                },
                affixOverrides
              );
              if (affixBonus.triggeredLogs.length > 0) {
                logs.push(...affixBonus.triggeredLogs);
                pushAffixLogs(affixBonus.triggeredLogs);
              }
              if (affixBonus.pullFocusToSweetSpot) {
                setFocusGauge((fg) => ({ ...fg, value: 52, zone: 'sweet', damageMultiplier: 1.25, damageTakenMultiplier: 0.9, rageMultiplier: 1.25 }));
              }
              const totalDmg = score.matched
                ? Math.max(10, Math.round(effectiveAtk * score.damageMultiplier))
                : 0;
              let nextEnemyHp = enemyHp;
              if (totalDmg > 0) {
                nextEnemyHp = Math.max(0, enemyHp - totalDmg);
                setEnemyHp(nextEnemyHp);
                emitFloatingText('enemy', `-${totalDmg}`, score.damageMultiplier >= 1.35 ? 'crit' : 'damage');
                logs.push(`-${totalDmg} HP`);
              }
              if (score.grantsParryShield) {
                const shieldGain = Math.max(8, Math.round(effectiveMaxHp * 0.1));
                setHeroShield((s) => s + shieldGain);
                emitFloatingText('hero', `+${shieldGain} SHIELD`, 'shield');
                logs.push(`+Khiên ${shieldGain}`);
              }
              const totalLockBreaks =
                (score.breaksExtraLock ? 1 : 0) + affixBonus.extraLockBreaks;
              if (totalLockBreaks > 0 && skillLocks && skillLocks.locksRemaining > 0) {
                let cur = skillLocks;
                for (let i = 0; i < totalLockBreaks; i += 1) {
                  const unbroken = cur.locks.find((l) => !l.broken);
                  if (!unbroken) break;
                  const r = resolveSkillLockHit(cur, { hitSkill: unbroken.skill, consumedLiveMana: 0 });
                  cur = r.nextState;
                  if (r.brokenAll) {
                    setFlowStanceUnlocked(true);
                    pushBanner('enemy', '⚡ NGẮT CHIÊU! MỞ THẾ DÒNG CHẢY!', 'crit');
                  }
                }
                setSkillLocks(cur);
                logs.push(`🔓 Phá ${totalLockBreaks} Khóa`);
              }
              setTurnFeedback({
                correct: score.matched,
                headline: `${score.matched ? '🎵 Kiếm Khí Trúng Đích!' : '💨 Lệch Thanh Điệu'} (${score.accuracy}%)`,
                detailVi: `${payload.option.native} (${payload.option.reading}) — ${payload.option.meaningVi}`,
                bonusNote: logs.join(' · ') || undefined,
              });
              setNextPhaseAfterFeedback(score.matched ? 'ENEMY' : 'PLAYER');
              setPhase('TURN_FEEDBACK');
              if (nextEnemyHp <= 0) {
                setTimeout(() => finalizeBattle(true, turnResults, heroHp), delayMs(800));
              }
            }}
            onClose={() => setToneBladeOpen(false)}
          />
        )}

        {celestialBrushOpen && (
          <LazyCelestialBrushModal
            inBattle
            language={battleTargetLanguage === 'zh' ? 'zh' : 'ja'}
            inkCurrent={inkBottles.current}
            inkMax={inkBottles.max}
            onSwitchToFallback={() => {
              setCelestialBrushOpen(false);
              setToneBladeOpen(true);
            }}
            onRecordReview={(payload) => {
              onRecordLanguageWeaponReview?.(payload);
            }}
            onComplete={(payload: CelestialBrushCompletePayload) => {
              setCelestialBrushOpen(false);
              const { score } = payload;
              const logs: string[] = [];
              const consumed = consumeInkBottle(inkBottles, 1);
              let nextInk = consumed.nextState;
              const affixBonus = computeActiveAffixBonuses(
                equippedGearList,
                { type: 'celestial_brush_complete', perfectSeal: score.perfectSeal },
                affixOverrides
              );
              if (affixBonus.inkBottleRefund > 0) {
                nextInk = refundInkBottle(nextInk, affixBonus.inkBottleRefund);
              }
              setInkBottles(nextInk);
              if (affixBonus.triggeredLogs.length > 0) {
                logs.push(...affixBonus.triggeredLogs);
                pushAffixLogs(affixBonus.triggeredLogs);
              }

              let nextEnemyHp = enemyHp;
              const mult = score.damageMultiplier * affixBonus.damageMultiplier;
              const dmg = Math.max(12, Math.round(effectiveAtk * mult));
              nextEnemyHp = Math.max(0, enemyHp - dmg);
              setEnemyHp(nextEnemyHp);
              emitFloatingText('enemy', `-${dmg}`, score.perfectSeal ? 'crit' : 'damage');
              logs.push(`-${dmg} HP`);

              if (score.effectType === 'shield') {
                const sh = Math.max(12, Math.round(effectiveMaxHp * 0.14));
                setHeroShield((s) => s + sh);
                emitFloatingText('hero', `+${sh} SHIELD`, 'shield');
                logs.push(`+Khiên ${sh}`);
              } else if (score.effectType === 'heal') {
                const hl = Math.max(12, Math.round(effectiveMaxHp * 0.15));
                setHeroHp((h) => Math.min(effectiveMaxHp, h + hl));
                emitFloatingText('hero', `+${hl} HP`, 'heal');
                logs.push(`+${hl} HP`);
              } else if (score.effectType === 'burn') {
                setEnemyBurnTurns((t) => Math.max(t, 2));
                logs.push('🔥 Đốt 2l');
              } else if (score.effectType === 'blind') {
                setEnemyBlindTurns((b) => Math.max(b, 2));
                logs.push('🌫️ Mù 2l');
              }

              if (score.extraLockBreaks > 0 && skillLocks && skillLocks.locksRemaining > 0) {
                let cur = skillLocks;
                for (let i = 0; i < score.extraLockBreaks; i += 1) {
                  const unbroken = cur.locks.find((l) => !l.broken);
                  if (!unbroken) break;
                  const r = resolveSkillLockHit(cur, { hitSkill: unbroken.skill, consumedLiveMana: 0 });
                  cur = r.nextState;
                  if (r.brokenAll) {
                    setFlowStanceUnlocked(true);
                    pushBanner('enemy', '⚡ NGẮT CHIÊU! MỞ THẾ DÒNG CHẢY!', 'crit');
                  }
                }
                setSkillLocks(cur);
                logs.push(`🔓 Phá ${score.extraLockBreaks} Khóa`);
              }

              setTurnFeedback({
                correct: true,
                headline: score.perfectSeal
                  ? `🖌️ Ấn Ký Hoàn Mỹ 「${payload.char}」 (${score.grade})!`
                  : `🖌️ Khai Ấn 「${payload.char}」 (${score.accuracy}%)`,
                detailVi: payload.entry?.meaningVi ?? payload.char,
                bonusNote: logs.join(' · '),
              });
              setNextPhaseAfterFeedback('ENEMY');
              setPhase('TURN_FEEDBACK');
              if (nextEnemyHp <= 0) {
                setTimeout(() => finalizeBattle(true, turnResults, heroHp), delayMs(800));
              }
            }}
            onClose={() => setCelestialBrushOpen(false)}
          />
        )}
      </Suspense>
    </div>
  );
};