/**
 * Pure Tactical Combat Engine (Wave 35)
 * - Zero external dependencies, zero DOM usage.
 * - Deterministic helper functions for Focus Overdrive, Skill Locks & Live Mana,
 *   3 Stances & Parry balance, and Boss Phase 2 rule-changers.
 */

export type TacticalSkill = 'reading' | 'listening' | 'writing' | 'speaking';

export const ALL_TACTICAL_SKILLS: readonly TacticalSkill[] = [
  'reading',
  'listening',
  'writing',
  'speaking',
];

export const NO_MIC_TACTICAL_SKILLS: readonly TacticalSkill[] = [
  'reading',
  'listening',
  'writing',
];

export const MAX_LIVE_MANA = 3;

export type FocusZone = 'neutral' | 'sweet' | 'overheat';

export type TelegraphType = 'normal' | 'unparryable';

export type CombatStance = 'guard' | 'assault' | 'flow';

export type BossPhase2Archetype =
  | 'time_eater'
  | 'ink_corruptor'
  | 'memory_leech'
  | 'register_warden';

export interface FocusZoneModifiers {
  damageMultiplier: number;
  damageTakenMultiplier: number;
  rageMultiplier: number;
}

export interface FocusGaugeState {
  value: number; // 0..100
  zone: FocusZone;
  highlightedSkill: TacticalSkill;
  damageMultiplier: number;
  damageTakenMultiplier: number;
  rageMultiplier: number;
}

export interface SkillLockItem {
  id: string;
  skill: TacticalSkill;
  broken: boolean;
}

export interface SkillLockState {
  locks: SkillLockItem[];
  totalLocks: number;
  locksRemaining: number;
  turnsUntilCast: number; // 2..3 on creation
  telegraphType: TelegraphType;
  stunnedTurns: number;
}

export interface SkillLockHitResult {
  nextState: SkillLockState;
  matchedLock: boolean;
  locksBrokenCount: number;
  liveManaBonusMultiplier: number;
  brokenAll: boolean;
  unlockedFlowStance: boolean;
}

export interface StanceModifiers {
  stance: CombatStance;
  damageOut: number;
  damageIn: number;
  parryShieldBonus: boolean;
  extraLiveMana: number;
}

export interface ResolveEnemyAttackInput {
  baseDamage: number;
  telegraphType: TelegraphType;
  parrySuccess: boolean;
  attemptedParry?: boolean;
  stance: CombatStance;
  activeShield: number;
  locksRemaining: number;
  totalLocks: number;
  focusDamageTakenMultiplier?: number;
}

export interface ResolveEnemyAttackResult {
  parryEffective: boolean;
  exposed: boolean;
  finalHpDamage: number;
  mitigatedDamageBeforeShield: number;
  shieldAbsorbed: number;
  remainingShield: number;
  grantedParryShield: number;
  locksBrokenRatio: number;
}

export interface CursedBombState {
  word: string;
  fuseTurns: number;
  maxFuseTurns: number;
  purified: boolean;
  exploded: boolean;
}

export interface BossPhase2Rule {
  archetype: BossPhase2Archetype;
  active: boolean;
  // time_eater
  actionCounter: number;
  maxActionsBeforeCut: number;
  atkBuffStacks: number;
  // ink_corruptor
  inkBlurTurns: number;
  hideReadingHintTurns: number;
  poisonedOptionIndex: number | null;
  // memory_leech
  cursedBomb: CursedBombState | null;
  // register_warden
  nuanceBarrier: boolean;
}

const ARCHETYPE_ORDER: readonly BossPhase2Archetype[] = [
  'ink_corruptor',
  'time_eater',
  'memory_leech',
  'register_warden',
];

function clamp(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.max(min, Math.min(max, value));
}

function fnv1aHash(input: string): number {
  let hash = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function sanitizeSkillPool(
  skillPool?: readonly TacticalSkill[],
  noMicMode = false
): TacticalSkill[] {
  const source =
    skillPool && skillPool.length > 0 ? skillPool : ALL_TACTICAL_SKILLS;
  const deduped: TacticalSkill[] = [];
  for (const s of source) {
    if (noMicMode && s === 'speaking') continue;
    if (!deduped.includes(s)) deduped.push(s);
  }
  if (deduped.length > 0) return deduped;
  return noMicMode ? [...NO_MIC_TACTICAL_SKILLS] : [...ALL_TACTICAL_SKILLS];
}

/* =========================================================================
 * 1. Focus Overdrive
 * ========================================================================= */

export function resolveFocusZone(value: number): FocusZone {
  const clamped = clamp(value, 0, 100);
  if (clamped >= 75) return 'overheat';
  if (clamped >= 35) return 'sweet';
  return 'neutral';
}

export function getFocusZoneModifiers(zone: FocusZone): FocusZoneModifiers {
  switch (zone) {
    case 'sweet':
      return {
        damageMultiplier: 1.25,
        damageTakenMultiplier: 0.9,
        rageMultiplier: 1.25,
      };
    case 'overheat':
      return {
        damageMultiplier: 1.4,
        damageTakenMultiplier: 1.25,
        rageMultiplier: 1.5,
      };
    case 'neutral':
    default:
      return {
        damageMultiplier: 1.0,
        damageTakenMultiplier: 1.0,
        rageMultiplier: 1.0,
      };
  }
}

export function pickNextHighlightedSkill(
  current: TacticalSkill,
  noMicMode = false,
  skillPool?: readonly TacticalSkill[]
): TacticalSkill {
  const pool = sanitizeSkillPool(skillPool, noMicMode);
  const idx = pool.indexOf(current);
  if (idx === -1) return pool[0];
  return pool[(idx + 1) % pool.length];
}

export function createInitialFocusGauge(options?: {
  noMicMode?: boolean;
  initialSkill?: TacticalSkill;
  skillPool?: readonly TacticalSkill[];
}): FocusGaugeState {
  const noMicMode = Boolean(options?.noMicMode);
  const pool = sanitizeSkillPool(options?.skillPool, noMicMode);
  const candidate = options?.initialSkill;
  const highlightedSkill =
    candidate && pool.includes(candidate) ? candidate : pool[0];
  const value = 25;
  const zone = resolveFocusZone(value);
  const mods = getFocusZoneModifiers(zone);

  return {
    value,
    zone,
    highlightedSkill,
    ...mods,
  };
}

export function advanceFocusGauge(
  state: FocusGaugeState,
  input: {
    usedSkill?: TacticalSkill;
    isCorrect?: boolean;
    tookDamage?: boolean;
    noMicMode?: boolean;
    skillPool?: readonly TacticalSkill[];
  }
): FocusGaugeState {
  const noMicMode = Boolean(input.noMicMode);
  const pool = sanitizeSkillPool(input.skillPool, noMicMode);
  let value = clamp(state.value, 0, 100);
  let highlightedSkill = pool.includes(state.highlightedSkill)
    ? state.highlightedSkill
    : pickNextHighlightedSkill(state.highlightedSkill, noMicMode, pool);

  if (input.usedSkill) {
    if (input.isCorrect && input.usedSkill === highlightedSkill) {
      value -= 22;
      highlightedSkill = pickNextHighlightedSkill(
        highlightedSkill,
        noMicMode,
        pool
      );
    } else {
      value += 15;
    }
  }

  if (input.tookDamage) {
    value += 10;
  }

  value = Math.round(clamp(value, 0, 100));
  const zone = resolveFocusZone(value);
  const mods = getFocusZoneModifiers(zone);

  return {
    value,
    zone,
    highlightedSkill,
    ...mods,
  };
}

/* =========================================================================
 * 2. Skill Locks & Live Mana
 * ========================================================================= */

export function gainLiveMana(current: number, amount: number): number {
  if (!Number.isFinite(current) || !Number.isFinite(amount)) {
    return 0;
  }
  return Math.round(clamp(Math.floor(current + amount), 0, MAX_LIVE_MANA));
}

export function createBossSkillLocks(
  bossLevel: number,
  phase: 1 | 2 = 1,
  skillPool?: readonly TacticalSkill[],
  cycleSeed = 0
): SkillLockState {
  const safeLevel = Math.max(1, Math.floor(Number.isFinite(bossLevel) ? bossLevel : 1));
  const safePhase: 1 | 2 = phase >= 2 ? 2 : 1;
  const safeSeed = Math.max(0, Math.floor(Number.isFinite(cycleSeed) ? cycleSeed : 0));
  const pool = sanitizeSkillPool(skillPool, false);

  const lockCount = clamp(
    2 + (safeLevel >= 8 ? 1 : 0) + (safePhase >= 2 ? 1 : 0),
    2,
    4
  );
  const turnsUntilCast = safePhase >= 2 || safeLevel >= 10 ? 2 : 3;
  const telegraphType: TelegraphType =
    safePhase >= 2 || (safeLevel >= 5 && safeSeed % 2 === 1)
      ? 'unparryable'
      : 'normal';

  const locks: SkillLockItem[] = [];
  for (let i = 0; i < lockCount; i += 1) {
    const skill = pool[(safeSeed + safeLevel + safePhase + i) % pool.length];
    locks.push({
      id: `lock-${safePhase}-${safeSeed}-${i}`,
      skill,
      broken: false,
    });
  }

  return {
    locks,
    totalLocks: locks.length,
    locksRemaining: locks.length,
    turnsUntilCast,
    telegraphType,
    stunnedTurns: 0,
  };
}

export function resolveSkillLockHit(
  lockState: SkillLockState,
  input: {
    hitSkill: TacticalSkill;
    consumedLiveMana?: number;
  }
): SkillLockHitResult {
  const consumed = Math.round(
    clamp(Math.floor(input.consumedLiveMana ?? 0), 0, MAX_LIVE_MANA)
  );
  const liveManaBonusMultiplier = Number((1 + 0.15 * consumed).toFixed(4));
  const nextLocks = lockState.locks.map((l) => ({ ...l }));

  // Prefer the first unbroken lock if it matches; otherwise match any remaining unbroken lock
  let matchIdx = -1;
  const firstUnbrokenIdx = nextLocks.findIndex((l) => !l.broken);
  if (firstUnbrokenIdx >= 0 && nextLocks[firstUnbrokenIdx].skill === input.hitSkill) {
    matchIdx = firstUnbrokenIdx;
  } else {
    matchIdx = nextLocks.findIndex(
      (l) => !l.broken && l.skill === input.hitSkill
    );
  }

  let locksBrokenCount = 0;
  let matchedLock = false;

  if (matchIdx >= 0) {
    nextLocks[matchIdx].broken = true;
    locksBrokenCount = 1;
    matchedLock = true;

    // Consuming Live Mana breaks 1 additional lock in the same turn (strictly max 2/turn)
    if (consumed >= 1) {
      const bonusIdx = nextLocks.findIndex((l) => !l.broken);
      if (bonusIdx >= 0) {
        nextLocks[bonusIdx].broken = true;
        locksBrokenCount += 1;
      }
    }
  }

  const locksRemaining = nextLocks.filter((l) => !l.broken).length;
  const brokenAll = lockState.locksRemaining > 0 && locksRemaining === 0;
  const stunnedTurns = brokenAll
    ? Math.max(1, lockState.stunnedTurns + 1)
    : lockState.stunnedTurns;

  return {
    nextState: {
      ...lockState,
      locks: nextLocks,
      locksRemaining,
      stunnedTurns,
    },
    matchedLock,
    locksBrokenCount,
    liveManaBonusMultiplier,
    brokenAll,
    unlockedFlowStance: brokenAll,
  };
}

export function tickBossSkillLockCountdown(lockState: SkillLockState): {
  nextState: SkillLockState;
  shouldCastNow: boolean;
} {
  if (lockState.stunnedTurns > 0) {
    return {
      nextState: {
        ...lockState,
        stunnedTurns: Math.max(0, lockState.stunnedTurns - 1),
      },
      shouldCastNow: false,
    };
  }

  const nextTurns = Math.max(0, lockState.turnsUntilCast - 1);
  return {
    nextState: {
      ...lockState,
      turnsUntilCast: nextTurns,
    },
    shouldCastNow: nextTurns <= 0,
  };
}

/* =========================================================================
 * 3. Stances & Parry Balance
 * ========================================================================= */

export function getStanceModifiers(stance: CombatStance): StanceModifiers {
  switch (stance) {
    case 'assault':
      return {
        stance: 'assault',
        damageOut: 1.25,
        damageIn: 1.2,
        parryShieldBonus: false,
        extraLiveMana: 0,
      };
    case 'flow':
      return {
        stance: 'flow',
        damageOut: 1.35,
        damageIn: 1.0,
        parryShieldBonus: false,
        extraLiveMana: 1,
      };
    case 'guard':
    default:
      return {
        stance: 'guard',
        damageOut: 0.85,
        damageIn: 0.7,
        parryShieldBonus: true,
        extraLiveMana: 0,
      };
  }
}

export function cycleCombatStance(
  current: CombatStance,
  flowUnlocked: boolean
): CombatStance {
  if (current === 'guard') return 'assault';
  if (current === 'assault') return flowUnlocked ? 'flow' : 'guard';
  return 'guard';
}

export function resolveEnemyAttack(
  input: ResolveEnemyAttackInput
): ResolveEnemyAttackResult {
  const safeBase = Math.max(0, Number.isFinite(input.baseDamage) ? input.baseDamage : 0);
  const safeTotalLocks = Math.max(0, Math.floor(input.totalLocks));
  const safeRemaining = Math.round(clamp(input.locksRemaining, 0, safeTotalLocks));
  const brokenCount = Math.max(0, safeTotalLocks - safeRemaining);
  const locksBrokenRatio =
    safeTotalLocks > 0 ? Number((brokenCount / safeTotalLocks).toFixed(4)) : 0;

  const stanceMod = getStanceModifiers(input.stance);
  const focusIn =
    typeof input.focusDamageTakenMultiplier === 'number' &&
    Number.isFinite(input.focusDamageTakenMultiplier)
      ? Math.max(0, input.focusDamageTakenMultiplier)
      : 1.0;
  const safeShield = Math.max(0, Math.floor(input.activeShield));

  if (input.telegraphType === 'unparryable') {
    const lockFactor = Math.max(0, 1 - brokenCount * 0.25);
    const mitigatedDamageBeforeShield = Math.round(
      safeBase * lockFactor * stanceMod.damageIn * focusIn
    );
    const shieldAbsorbed = Math.min(safeShield, mitigatedDamageBeforeShield);
    const finalHpDamage = Math.max(0, mitigatedDamageBeforeShield - shieldAbsorbed);

    return {
      parryEffective: false,
      exposed: false,
      finalHpDamage,
      mitigatedDamageBeforeShield,
      shieldAbsorbed,
      remainingShield: Math.max(0, safeShield - shieldAbsorbed),
      grantedParryShield: 0,
      locksBrokenRatio,
    };
  }

  if (input.parrySuccess) {
    const grantedParryShield = stanceMod.parryShieldBonus
      ? Math.max(5, Math.round(safeBase * 0.35))
      : 0;
    return {
      parryEffective: true,
      exposed: false,
      finalHpDamage: 0,
      mitigatedDamageBeforeShield: 0,
      shieldAbsorbed: 0,
      remainingShield: safeShield,
      grantedParryShield,
      locksBrokenRatio,
    };
  }

  const exposed = input.attemptedParry ?? true;
  const exposedMult = exposed ? 1.15 : 1.0;
  const mitigatedDamageBeforeShield = Math.round(
    safeBase * stanceMod.damageIn * focusIn * exposedMult
  );
  const shieldAbsorbed = Math.min(safeShield, mitigatedDamageBeforeShield);
  const finalHpDamage = Math.max(0, mitigatedDamageBeforeShield - shieldAbsorbed);

  return {
    parryEffective: false,
    exposed,
    finalHpDamage,
    mitigatedDamageBeforeShield,
    shieldAbsorbed,
    remainingShield: Math.max(0, safeShield - shieldAbsorbed),
    grantedParryShield: 0,
    locksBrokenRatio,
  };
}

/* =========================================================================
 * 4. Boss Phase 2 Rule-Changers
 * ========================================================================= */

export function getBossPhase2Archetype(
  bossIdOrIndex: string | number
): BossPhase2Archetype {
  if (typeof bossIdOrIndex === 'number' && Number.isFinite(bossIdOrIndex)) {
    const idx = Math.abs(Math.floor(bossIdOrIndex)) % ARCHETYPE_ORDER.length;
    return ARCHETYPE_ORDER[idx];
  }

  const key = String(bossIdOrIndex ?? '').trim().toLowerCase();
  if (
    key.includes('slime') ||
    key.includes('meadow') ||
    key.includes('boss_rush_1')
  ) {
    return 'ink_corruptor';
  }
  if (
    key.includes('chronos') ||
    key.includes('clockwork') ||
    key.includes('boss_rush_2')
  ) {
    return 'time_eater';
  }
  if (
    key.includes('dragon') ||
    key.includes('obsidian') ||
    key.includes('citadel') ||
    key.includes('boss_rush_3')
  ) {
    return 'memory_leech';
  }
  if (
    key.includes('warden') ||
    key.includes('librarian') ||
    key.includes('academic') ||
    key.includes('ja-') ||
    key.includes('zh-')
  ) {
    return 'register_warden';
  }

  return ARCHETYPE_ORDER[fnv1aHash(key) % ARCHETYPE_ORDER.length];
}

export function triggerBossPhase2(
  archetype: BossPhase2Archetype,
  recentMistakeWords?: readonly string[],
  fallbackWord = 'lexicon'
): BossPhase2Rule {
  const cleanMistake =
    recentMistakeWords?.find(
      (w) => typeof w === 'string' && w.trim().length > 0
    )?.trim() ?? '';
  const bombWord = cleanMistake || fallbackWord.trim() || 'lexicon';

  return {
    archetype,
    active: true,
    actionCounter: 0,
    maxActionsBeforeCut: 4,
    atkBuffStacks: 0,
    inkBlurTurns: archetype === 'ink_corruptor' ? 2 : 0,
    hideReadingHintTurns: archetype === 'ink_corruptor' ? 2 : 0,
    poisonedOptionIndex: null,
    cursedBomb:
      archetype === 'memory_leech'
        ? {
            word: bombWord,
            fuseTurns: 2,
            maxFuseTurns: 2,
            purified: false,
            exploded: false,
          }
        : null,
    nuanceBarrier: archetype === 'register_warden',
  };
}

export function recordTimeEaterAction(rule: BossPhase2Rule): {
  nextRule: BossPhase2Rule;
  turnCutTriggered: boolean;
  bossAtkMultiplier: number;
} {
  if (!rule.active || rule.archetype !== 'time_eater') {
    return {
      nextRule: rule,
      turnCutTriggered: false,
      bossAtkMultiplier: Number((1 + rule.atkBuffStacks * 0.1).toFixed(2)),
    };
  }

  const nextCounter = rule.actionCounter + 1;
  if (nextCounter >= rule.maxActionsBeforeCut) {
    const nextStacks = Math.min(3, rule.atkBuffStacks + 1);
    return {
      nextRule: {
        ...rule,
        actionCounter: 0,
        atkBuffStacks: nextStacks,
      },
      turnCutTriggered: true,
      bossAtkMultiplier: Number((1 + nextStacks * 0.1).toFixed(2)),
    };
  }

  return {
    nextRule: {
      ...rule,
      actionCounter: nextCounter,
    },
    turnCutTriggered: false,
    bossAtkMultiplier: Number((1 + rule.atkBuffStacks * 0.1).toFixed(2)),
  };
}

/**
 * Masks 1-2 middle characters with '■' while always keeping first and last characters intact.
 * Uses Array.from so Unicode / CJK characters are never split or corrupted.
 */
export function applyInkBlurToWord(word: string): string {
  const chars = Array.from(String(word ?? ''));
  const len = chars.length;
  if (len <= 2) return chars.join('');

  if (len === 3 || len === 4) {
    chars[1] = '■';
    return chars.join('');
  }

  const mid = Math.floor(len / 2);
  chars[mid - 1] = '■';
  chars[mid] = '■';
  return chars.join('');
}

export function pickPoisonedOptionIndex(
  correctIndex: number,
  optionCount: number,
  seed = 0
): number | null {
  if (!Number.isFinite(optionCount) || optionCount <= 1) return null;
  const wrongIndices: number[] = [];
  for (let i = 0; i < optionCount; i += 1) {
    if (i !== correctIndex) wrongIndices.push(i);
  }
  if (wrongIndices.length === 0) return null;
  return wrongIndices[Math.abs(Math.floor(seed)) % wrongIndices.length];
}

export function tickInkCorruptorTurn(rule: BossPhase2Rule): BossPhase2Rule {
  if (!rule.active || rule.archetype !== 'ink_corruptor') return rule;
  return {
    ...rule,
    inkBlurTurns: Math.max(0, rule.inkBlurTurns - 1),
    hideReadingHintTurns: Math.max(0, rule.hideReadingHintTurns - 1),
    poisonedOptionIndex: rule.inkBlurTurns - 1 > 0 ? rule.poisonedOptionIndex : null,
  };
}

export function resolveMemoryLeechPurify(
  rule: BossPhase2Rule,
  isCorrect: boolean,
  bossMaxHp: number
): {
  nextRule: BossPhase2Rule;
  purified: boolean;
  reflectDamage: number;
} {
  if (
    !rule.active ||
    rule.archetype !== 'memory_leech' ||
    !rule.cursedBomb ||
    rule.cursedBomb.purified ||
    rule.cursedBomb.exploded ||
    !isCorrect
  ) {
    return { nextRule: rule, purified: false, reflectDamage: 0 };
  }

  const reflectDamage = Math.max(
    18,
    Math.round(Math.max(0, Number.isFinite(bossMaxHp) ? bossMaxHp : 0) * 0.14)
  );

  return {
    nextRule: {
      ...rule,
      cursedBomb: {
        ...rule.cursedBomb,
        purified: true,
        fuseTurns: 0,
      },
    },
    purified: true,
    reflectDamage,
  };
}

export function tickMemoryLeechFuse(
  rule: BossPhase2Rule,
  heroMaxHp: number
): {
  nextRule: BossPhase2Rule;
  exploded: boolean;
  explosionDamage: number;
} {
  if (
    !rule.active ||
    rule.archetype !== 'memory_leech' ||
    !rule.cursedBomb ||
    rule.cursedBomb.purified ||
    rule.cursedBomb.exploded
  ) {
    return { nextRule: rule, exploded: false, explosionDamage: 0 };
  }

  const nextFuse = Math.max(0, rule.cursedBomb.fuseTurns - 1);
  if (nextFuse <= 0) {
    const explosionDamage = Math.max(
      14,
      Math.round(Math.max(0, Number.isFinite(heroMaxHp) ? heroMaxHp : 0) * 0.18)
    );
    return {
      nextRule: {
        ...rule,
        cursedBomb: {
          ...rule.cursedBomb,
          fuseTurns: 0,
          exploded: true,
        },
      },
      exploded: true,
      explosionDamage,
    };
  }

  return {
    nextRule: {
      ...rule,
      cursedBomb: {
        ...rule.cursedBomb,
        fuseTurns: nextFuse,
      },
    },
    exploded: false,
    explosionDamage: 0,
  };
}

export function resolveRegisterWardenHit(
  rule: BossPhase2Rule,
  params: {
    matchedSkillLock: boolean;
    isNuanceOrGrammar: boolean;
  }
): {
  nextRule: BossPhase2Rule;
  damageMultiplier: number;
  barrierBrokenNow: boolean;
} {
  if (!rule.active || rule.archetype !== 'register_warden' || !rule.nuanceBarrier) {
    return {
      nextRule: rule,
      damageMultiplier: 1.0,
      barrierBrokenNow: false,
    };
  }

  if (params.matchedSkillLock || params.isNuanceOrGrammar) {
    return {
      nextRule: {
        ...rule,
        nuanceBarrier: false,
      },
      damageMultiplier: 1.0,
      barrierBrokenNow: true,
    };
  }

  return {
    nextRule: rule,
    damageMultiplier: 0.5,
    barrierBrokenNow: false,
  };
}
