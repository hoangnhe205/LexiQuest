import { describe, expect, it } from 'vitest';
import {
  advanceFocusGauge,
  applyInkBlurToWord,
  createBossSkillLocks,
  createInitialFocusGauge,
  cycleCombatStance,
  gainLiveMana,
  getBossPhase2Archetype,
  getFocusZoneModifiers,
  getStanceModifiers,
  MAX_LIVE_MANA,
  pickNextHighlightedSkill,
  pickPoisonedOptionIndex,
  recordTimeEaterAction,
  resolveEnemyAttack,
  resolveFocusZone,
  resolveMemoryLeechPurify,
  resolveRegisterWardenHit,
  resolveSkillLockHit,
  tickBossSkillLockCountdown,
  tickInkCorruptorTurn,
  tickMemoryLeechFuse,
  triggerBossPhase2,
} from '../tacticalCombatEngine';
import { resolveBattleHotkeyAction } from '../battleHotkeys';
import { diffGamepadSnapshot } from '../gamepadController';

describe('Wave 35 — Tactical Combat Engine: Focus Overdrive', () => {
  it('1. initializes at value 25 in neutral zone with 1.0x multipliers', () => {
    const fg = createInitialFocusGauge();
    expect(fg.value).toBe(25);
    expect(fg.zone).toBe('neutral');
    expect(fg.damageMultiplier).toBe(1.0);
    expect(fg.damageTakenMultiplier).toBe(1.0);
    expect(fg.rageMultiplier).toBe(1.0);
  });

  it('2. resolves zones accurately across neutral (0..34), sweet (35..74), overheat (75..100)', () => {
    expect(resolveFocusZone(0)).toBe('neutral');
    expect(resolveFocusZone(34)).toBe('neutral');
    expect(resolveFocusZone(35)).toBe('sweet');
    expect(resolveFocusZone(74)).toBe('sweet');
    expect(resolveFocusZone(75)).toBe('overheat');
    expect(resolveFocusZone(100)).toBe('overheat');
    expect(resolveFocusZone(140)).toBe('overheat');
    expect(resolveFocusZone(-10)).toBe('neutral');
  });

  it('3. returns distinct damage/taken/rage multipliers per zone', () => {
    expect(getFocusZoneModifiers('neutral')).toEqual({
      damageMultiplier: 1.0,
      damageTakenMultiplier: 1.0,
      rageMultiplier: 1.0,
    });
    expect(getFocusZoneModifiers('sweet')).toEqual({
      damageMultiplier: 1.25,
      damageTakenMultiplier: 0.9,
      rageMultiplier: 1.25,
    });
    expect(getFocusZoneModifiers('overheat')).toEqual({
      damageMultiplier: 1.4,
      damageTakenMultiplier: 1.25,
      rageMultiplier: 1.5,
    });
  });

  it('4. pushes gauge +15 on non-highlighted skill and +10 on taking damage (neutral -> sweet -> overheat)', () => {
    let fg = createInitialFocusGauge({ initialSkill: 'reading' });
    // +15 -> 40 (sweet)
    fg = advanceFocusGauge(fg, { usedSkill: 'listening', isCorrect: true });
    expect(fg.value).toBe(40);
    expect(fg.zone).toBe('sweet');
    expect(fg.highlightedSkill).toBe('reading');

    // +15 + 10 -> 65 (still sweet)
    fg = advanceFocusGauge(fg, {
      usedSkill: 'writing',
      isCorrect: false,
      tookDamage: true,
    });
    expect(fg.value).toBe(65);
    expect(fg.zone).toBe('sweet');

    // +15 -> 80 (overheat)
    fg = advanceFocusGauge(fg, { usedSkill: 'listening', isCorrect: true });
    expect(fg.value).toBe(80);
    expect(fg.zone).toBe('overheat');
    expect(fg.damageMultiplier).toBe(1.4);
  });

  it('5. pulls gauge back -22 and rotates highlightedSkill when hitting the lit skill correctly', () => {
    const start = advanceFocusGauge(
      createInitialFocusGauge({ initialSkill: 'reading' }),
      { usedSkill: 'listening', isCorrect: true }
    );
    expect(start.value).toBe(40);

    const next = advanceFocusGauge(start, {
      usedSkill: 'reading',
      isCorrect: true,
    });
    expect(next.value).toBe(18);
    expect(next.zone).toBe('neutral');
    expect(next.highlightedSkill).not.toBe('reading');
  });

  it('6. clamps gauge strictly within 0..100 on extreme pullbacks or pushes', () => {
    const low = advanceFocusGauge(
      createInitialFocusGauge({ initialSkill: 'reading' }),
      { usedSkill: 'reading', isCorrect: true }
    );
    expect(low.value).toBe(3);

    const lower = advanceFocusGauge(low, {
      usedSkill: low.highlightedSkill,
      isCorrect: true,
    });
    expect(lower.value).toBe(0);

    let high = lower;
    for (let i = 0; i < 10; i += 1) {
      high = advanceFocusGauge(high, {
        usedSkill: 'writing',
        isCorrect: false,
        tookDamage: true,
      });
    }
    expect(high.value).toBe(100);
  });

  it('7. never highlights speaking when noMicMode is enabled', () => {
    const fg = createInitialFocusGauge({
      noMicMode: true,
      initialSkill: 'speaking',
    });
    expect(fg.highlightedSkill).not.toBe('speaking');

    let cur = fg.highlightedSkill;
    for (let i = 0; i < 8; i += 1) {
      cur = pickNextHighlightedSkill(cur, true);
      expect(cur).not.toBe('speaking');
    }
  });
});

describe('Wave 35 — Tactical Combat Engine: Skill Locks & Live Mana', () => {
  it('8. clamps Live Mana between 0 and MAX_LIVE_MANA (3)', () => {
    expect(gainLiveMana(0, 1)).toBe(1);
    expect(gainLiveMana(2, 5)).toBe(MAX_LIVE_MANA);
    expect(gainLiveMana(1, -4)).toBe(0);
  });

  it('9. creates 2..4 locks with 2..3 countdown turns and valid telegraph types', () => {
    const p1 = createBossSkillLocks(1, 1, ['reading', 'listening']);
    expect(p1.totalLocks).toBeGreaterThanOrEqual(2);
    expect(p1.totalLocks).toBeLessThanOrEqual(4);
    expect(p1.locksRemaining).toBe(p1.totalLocks);
    expect(p1.turnsUntilCast).toBeGreaterThanOrEqual(2);
    expect(p1.turnsUntilCast).toBeLessThanOrEqual(3);
    expect(p1.telegraphType).toBe('normal');

    const p2 = createBossSkillLocks(12, 2, ['reading', 'listening', 'writing']);
    expect(p2.totalLocks).toBe(4);
    expect(p2.turnsUntilCast).toBe(2);
    expect(p2.telegraphType).toBe('unparryable');
  });

  it('10. breaks 1 matching lock normally and 0 locks on skill mismatch', () => {
    const state = createBossSkillLocks(1, 1, ['reading', 'listening'], 0);
    const firstSkill = state.locks[0].skill;
    const missSkill = firstSkill === 'writing' ? 'speaking' : 'writing';

    const missRes = resolveSkillLockHit(state, { hitSkill: missSkill });
    expect(missRes.matchedLock).toBe(false);
    expect(missRes.locksBrokenCount).toBe(0);
    expect(missRes.nextState.locksRemaining).toBe(state.locksRemaining);

    const hitRes = resolveSkillLockHit(state, { hitSkill: firstSkill });
    expect(hitRes.matchedLock).toBe(true);
    expect(hitRes.locksBrokenCount).toBe(1);
    expect(hitRes.nextState.locksRemaining).toBe(state.locksRemaining - 1);
    expect(hitRes.liveManaBonusMultiplier).toBe(1.0);
  });

  it('11. breaks 2 locks (max) in one turn when consuming Live Mana and adds +15% per mana', () => {
    const state = createBossSkillLocks(10, 1, ['reading', 'listening', 'writing'], 0);
    const targetSkill = state.locks[0].skill;
    const res = resolveSkillLockHit(state, {
      hitSkill: targetSkill,
      consumedLiveMana: 2,
    });
    expect(res.matchedLock).toBe(true);
    expect(res.locksBrokenCount).toBe(2);
    expect(res.nextState.locksRemaining).toBe(state.totalLocks - 2);
    expect(res.liveManaBonusMultiplier).toBe(1.3);
  });

  it('12. breaking all locks returns brokenAll, stuns boss 1 turn, and unlocks Flow Stance', () => {
    const state = createBossSkillLocks(1, 1, ['reading', 'listening'], 0);
    expect(state.totalLocks).toBe(2);

    const res = resolveSkillLockHit(state, {
      hitSkill: state.locks[0].skill,
      consumedLiveMana: 1,
    });
    expect(res.brokenAll).toBe(true);
    expect(res.unlockedFlowStance).toBe(true);
    expect(res.nextState.locksRemaining).toBe(0);
    expect(res.nextState.stunnedTurns).toBe(1);

    const ticked = tickBossSkillLockCountdown(res.nextState);
    expect(ticked.shouldCastNow).toBe(false);
    expect(ticked.nextState.stunnedTurns).toBe(0);
  });
});

describe('Wave 35 — Tactical Combat Engine: 3 Stances & Parry Balance', () => {
  it('13. returns exact modifiers for guard, assault, and flow stances and cycles properly', () => {
    expect(getStanceModifiers('guard')).toEqual({
      stance: 'guard',
      damageOut: 0.85,
      damageIn: 0.7,
      parryShieldBonus: true,
      extraLiveMana: 0,
    });
    expect(getStanceModifiers('assault')).toEqual({
      stance: 'assault',
      damageOut: 1.25,
      damageIn: 1.2,
      parryShieldBonus: false,
      extraLiveMana: 0,
    });
    expect(getStanceModifiers('flow')).toEqual({
      stance: 'flow',
      damageOut: 1.35,
      damageIn: 1.0,
      parryShieldBonus: false,
      extraLiveMana: 1,
    });

    expect(cycleCombatStance('guard', false)).toBe('assault');
    expect(cycleCombatStance('assault', false)).toBe('guard');
    expect(cycleCombatStance('assault', true)).toBe('flow');
    expect(cycleCombatStance('flow', true)).toBe('guard');
  });

  it('14. unparryable attacks ignore parrySuccess, reduce 25% per broken lock, then apply stance and shield', () => {
    const res = resolveEnemyAttack({
      baseDamage: 100,
      telegraphType: 'unparryable',
      parrySuccess: true,
      stance: 'guard',
      activeShield: 10,
      locksRemaining: 2,
      totalLocks: 4, // 2 broken -> 50% damage -> 50 * 0.70 (guard) = 35 -> minus 10 shield = 25
    });
    expect(res.parryEffective).toBe(false);
    expect(res.exposed).toBe(false);
    expect(res.locksBrokenRatio).toBe(0.5);
    expect(res.mitigatedDamageBeforeShield).toBe(35);
    expect(res.shieldAbsorbed).toBe(10);
    expect(res.finalHpDamage).toBe(25);
    expect(res.remainingShield).toBe(0);
  });

  it('15. normal parry success grants bonus shield in guard stance and missed parry sets exposed (+15%)', () => {
    const parried = resolveEnemyAttack({
      baseDamage: 40,
      telegraphType: 'normal',
      parrySuccess: true,
      stance: 'guard',
      activeShield: 0,
      locksRemaining: 2,
      totalLocks: 2,
    });
    expect(parried.parryEffective).toBe(true);
    expect(parried.finalHpDamage).toBe(0);
    expect(parried.grantedParryShield).toBe(14);

    const exposed = resolveEnemyAttack({
      baseDamage: 100,
      telegraphType: 'normal',
      parrySuccess: false,
      attemptedParry: true,
      stance: 'flow', // 1.0x
      activeShield: 0,
      locksRemaining: 2,
      totalLocks: 2,
    });
    expect(exposed.exposed).toBe(true);
    expect(exposed.finalHpDamage).toBe(115);
  });
});

describe('Wave 35 — Tactical Combat Engine: Boss Phase 2 Rule-Changers', () => {
  it('16. maps bosses deterministically across all 4 archetypes', () => {
    expect(getBossPhase2Archetype(0)).toBe('ink_corruptor');
    expect(getBossPhase2Archetype(1)).toBe('time_eater');
    expect(getBossPhase2Archetype(2)).toBe('memory_leech');
    expect(getBossPhase2Archetype(3)).toBe('register_warden');

    expect(getBossPhase2Archetype('slime_king_meadow')).toBe('ink_corruptor');
    expect(getBossPhase2Archetype('chronos_clockwork')).toBe('time_eater');
    expect(getBossPhase2Archetype('obsidian_dragon_citadel')).toBe('memory_leech');
    expect(getBossPhase2Archetype('langpack_ja-jlpt_123')).toBe('register_warden');
  });

  it('17. time_eater cuts player turn exactly on 4th action and caps ATK buff at 3 stacks (+30%)', () => {
    let rule = triggerBossPhase2('time_eater');
    expect(rule.actionCounter).toBe(0);

    for (let cycle = 1; cycle <= 4; cycle += 1) {
      for (let i = 1; i <= 3; i += 1) {
        const step = recordTimeEaterAction(rule);
        expect(step.turnCutTriggered).toBe(false);
        expect(step.nextRule.actionCounter).toBe(i);
        rule = step.nextRule;
      }
      const cut = recordTimeEaterAction(rule);
      expect(cut.turnCutTriggered).toBe(true);
      expect(cut.nextRule.actionCounter).toBe(0);
      expect(cut.nextRule.atkBuffStacks).toBe(Math.min(3, cycle));
      expect(cut.bossAtkMultiplier).toBe(
        Number((1 + Math.min(3, cycle) * 0.1).toFixed(2))
      );
      rule = cut.nextRule;
    }
  });

  it('18. ink_corruptor masks middle characters safely for short, English, and CJK words and ticks turns', () => {
    expect(applyInkBlurToWord('a')).toBe('a');
    expect(applyInkBlurToWord('go')).toBe('go');
    expect(applyInkBlurToWord('cat')).toBe('c■t');
    expect(applyInkBlurToWord('word')).toBe('w■rd');
    expect(applyInkBlurToWord('resilient')).toBe('res■■ient');
    // CJK strings stay intact at start/end without splitting codepoints
    expect(applyInkBlurToWord('日本語')).toBe('日■語');
    expect(applyInkBlurToWord('図書館')).toBe('図■館');
    expect(applyInkBlurToWord('勉強します')).toBe('勉■■ます');

    const poisoned = pickPoisonedOptionIndex(1, 4, 2);
    expect(poisoned).not.toBeNull();
    expect(poisoned).not.toBe(1);

    let rule = triggerBossPhase2('ink_corruptor');
    expect(rule.inkBlurTurns).toBe(2);
    expect(rule.hideReadingHintTurns).toBe(2);
    rule = tickInkCorruptorTurn(rule);
    expect(rule.inkBlurTurns).toBe(1);
    rule = tickInkCorruptorTurn(rule);
    expect(rule.inkBlurTurns).toBe(0);
    expect(rule.hideReadingHintTurns).toBe(0);
  });

  it('19. memory_leech reflects damage when purified and explodes when fuse reaches 0', () => {
    const start = triggerBossPhase2('memory_leech', ['resilient'], 'fallback');
    expect(start.cursedBomb?.word).toBe('resilient');
    expect(start.cursedBomb?.fuseTurns).toBe(2);

    const purified = resolveMemoryLeechPurify(start, true, 300);
    expect(purified.purified).toBe(true);
    expect(purified.reflectDamage).toBe(42);
    expect(purified.nextRule.cursedBomb?.purified).toBe(true);

    // Detonation branch when not purified
    const fallbackRule = triggerBossPhase2('memory_leech', [], 'ephemeral');
    expect(fallbackRule.cursedBomb?.word).toBe('ephemeral');
    const tick1 = tickMemoryLeechFuse(fallbackRule, 200);
    expect(tick1.exploded).toBe(false);
    expect(tick1.nextRule.cursedBomb?.fuseTurns).toBe(1);
    const tick2 = tickMemoryLeechFuse(tick1.nextRule, 200);
    expect(tick2.exploded).toBe(true);
    expect(tick2.explosionDamage).toBe(36);
    expect(tick2.nextRule.cursedBomb?.exploded).toBe(true);
  });

  it('20. register_warden halves non-matching damage and shatters completely on matched lock or nuance/grammar hit', () => {
    const rule = triggerBossPhase2('register_warden');
    expect(rule.nuanceBarrier).toBe(true);

    const reduced = resolveRegisterWardenHit(rule, {
      matchedSkillLock: false,
      isNuanceOrGrammar: false,
    });
    expect(reduced.damageMultiplier).toBe(0.5);
    expect(reduced.barrierBrokenNow).toBe(false);
    expect(reduced.nextRule.nuanceBarrier).toBe(true);

    const broken = resolveRegisterWardenHit(reduced.nextRule, {
      matchedSkillLock: false,
      isNuanceOrGrammar: true,
    });
    expect(broken.damageMultiplier).toBe(1.0);
    expect(broken.barrierBrokenNow).toBe(true);
    expect(broken.nextRule.nuanceBarrier).toBe(false);

    const afterBreak = resolveRegisterWardenHit(broken.nextRule, {
      matchedSkillLock: false,
      isNuanceOrGrammar: false,
    });
    expect(afterBreak.damageMultiplier).toBe(1.0);
    expect(afterBreak.barrierBrokenNow).toBe(false);
  });
});

describe('Wave 35 — New Battle Hotkeys & Gamepad Bindings', () => {
  it('21. maps F to TOGGLE_LIVE_MANA and Tab to CYCLE_STANCE', () => {
    const ctx = {
      isTyping: false,
      disabled: false,
      hasMultipleChoice: false,
      canUltimate: false,
    };
    expect(resolveBattleHotkeyAction('f', ctx)).toEqual({ type: 'TOGGLE_LIVE_MANA' });
    expect(resolveBattleHotkeyAction('F', ctx)).toEqual({ type: 'TOGGLE_LIVE_MANA' });
    expect(resolveBattleHotkeyAction('Tab', ctx)).toEqual({ type: 'CYCLE_STANCE' });
    expect(resolveBattleHotkeyAction('f', { ...ctx, isTyping: true })).toBeNull();
    expect(resolveBattleHotkeyAction('Tab', { ...ctx, disabled: true })).toBeNull();
  });

  it('22. maps Gamepad LT/L2 (6) to CONSUME_LIVE_MANA and Select/Back (8) to CYCLE_STANCE', () => {
    const empty = Array.from({ length: 16 }, () => ({ pressed: false, value: 0 }));
    const pressLT = empty.map((b, i) => (i === 6 ? { pressed: false, value: 0.8 } : b));
    const pressSelect = empty.map((b, i) => (i === 8 ? { pressed: true, value: 1 } : b));

    expect(diffGamepadSnapshot(empty, pressLT)).toEqual(['CONSUME_LIVE_MANA']);
    expect(diffGamepadSnapshot(empty, pressSelect)).toEqual(['CYCLE_STANCE']);
  });
});
