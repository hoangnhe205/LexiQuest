import { describe, expect, it } from 'vitest';
import {
  CHALLENGE_TIERS,
  INITIAL_PARALLEL_ELO,
  createInitialParallelElo,
  getRecommendedChallengeTier,
  setSelectedChallengeTier,
  updateParallelElo,
} from '../parallelElo';
import {
  MECHANICAL_AFFIX_CATALOG,
  MECHANICAL_AFFIX_IDS,
  calculateAffixRerollCost,
  computeActiveAffixBonuses,
  createEmptyAffixOverrideStore,
  getItemAffix,
  rerollItemAffix,
  type AffixOverrideStore,
  type MechanicalAffixId,
} from '../mechanicalAffixes';
import {
  DAILY_LOOP_MILESTONES,
  claimDailyLoopMilestone,
  createDailyLoopState,
  normalizeDailyLoopState,
  recordDailyLoopActivity,
  recordFsrsReviewTick,
} from '../dailyLoopEngine';

function storeWithAffix(itemId: string, affixId: MechanicalAffixId): AffixOverrideStore {
  return {
    overrides: { [itemId]: affixId },
    rerollCounts: {},
  };
}

describe('Wave 36 — Parallel Elo', () => {
  it('1. initializes at 1000 / 1000 on turn 0 with standard tier', () => {
    const state = createInitialParallelElo();
    expect(state.ratingEven).toBe(INITIAL_PARALLEL_ELO);
    expect(state.ratingOdd).toBe(INITIAL_PARALLEL_ELO);
    expect(state.effectiveRating).toBe(INITIAL_PARALLEL_ELO);
    expect(state.turnCount).toBe(0);
    expect(state.selectedTier).toBe('standard');
  });

  it('2. updates ONLY ratingEven on even turns', () => {
    const start = createInitialParallelElo();
    const afterTurn0 = updateParallelElo(start, {
      questionDifficulty: 1000,
      isCorrect: true,
      responseMs: 2500,
    });
    expect(afterTurn0.turnCount).toBe(1);
    expect(afterTurn0.ratingEven).toBeGreaterThan(1000);
    expect(afterTurn0.ratingOdd).toBe(1000);
    expect(afterTurn0.effectiveRating).toBe(
      Math.round((afterTurn0.ratingEven + afterTurn0.ratingOdd) / 2)
    );
  });

  it('3. updates ONLY ratingOdd on odd turns', () => {
    const t0 = updateParallelElo(createInitialParallelElo(), {
      questionDifficulty: 1000,
      isCorrect: true,
      responseMs: 5000,
    });
    const t1 = updateParallelElo(t0, {
      questionDifficulty: 1000,
      isCorrect: true,
      responseMs: 5000,
    });
    expect(t1.turnCount).toBe(2);
    expect(t1.ratingEven).toBe(t0.ratingEven);
    expect(t1.ratingOdd).toBeGreaterThan(1000);
    expect(t1.effectiveRating).toBe(
      Math.round((t1.ratingEven + t1.ratingOdd) / 2)
    );
  });

  it('4. lowers rating on wrong answers and clamps within [400, 2600]', () => {
    let s = createInitialParallelElo();
    for (let i = 0; i < 60; i += 1) {
      s = updateParallelElo(s, {
        questionDifficulty: 400,
        isCorrect: false,
        responseMs: 9000,
      });
    }
    expect(s.ratingEven).toBeGreaterThanOrEqual(400);
    expect(s.ratingOdd).toBeGreaterThanOrEqual(400);
    expect(s.effectiveRating).toBeLessThan(1000);
  });

  it('5. exposes 3 transparent challenge tiers and recommends based on effectiveRating', () => {
    expect(CHALLENGE_TIERS.standard.rewardMultiplier).toBe(1.0);
    expect(CHALLENGE_TIERS.focused.rewardMultiplier).toBe(1.15);
    expect(CHALLENGE_TIERS.master.rewardMultiplier).toBe(1.3);

    expect(getRecommendedChallengeTier(950)).toBe('standard');
    expect(getRecommendedChallengeTier(1150)).toBe('focused');
    expect(getRecommendedChallengeTier(1399)).toBe('focused');
    expect(getRecommendedChallengeTier(1400)).toBe('master');

    const optedIn = setSelectedChallengeTier(createInitialParallelElo(), 'master');
    expect(optedIn.selectedTier).toBe('master');
  });
});

describe('Wave 36 — Mechanical Affixes & Hard Gold Sink', () => {
  it('6. defines all 15 Mechanical Affixes (10 Wave 36 + 3 Wave 37 + 2 Wave 38)', () => {
    expect(MECHANICAL_AFFIX_IDS).toHaveLength(15);
    const expected: MechanicalAffixId[] = [
      'focus_shield',
      'lock_mana',
      'guard_riposte',
      'assault_execution',
      'flow_surge',
      'bounty_hunter',
      'fluency_crit',
      'purify_ward',
      'live_mana_amp',
      'elo_scholar',
      'morpheme_alchemist',
      'radical_pyromancer',
      'deduction_savant',
      'tone_resonance',
      'celestial_ink',
    ];
    for (const id of expected) {
      expect(MECHANICAL_AFFIX_CATALOG[id]).toBeDefined();
    }

    const wave37Overrides: AffixOverrideStore = {
      overrides: {
        w37_morph: 'morpheme_alchemist',
        w37_rad: 'radical_pyromancer',
        w37_cloze: 'deduction_savant',
      },
      rerollCounts: {},
    };
    const w37Items = [
      { id: 'w37_morph', rarity: 'epic' as const },
      { id: 'w37_rad', rarity: 'epic' as const },
      { id: 'w37_cloze', rarity: 'legendary' as const },
    ];
    const morphRes = computeActiveAffixBonuses(
      w37Items,
      { type: 'morpheme_craft', partCount: 3 },
      wave37Overrides
    );
    expect(morphRes.extraLiveMana).toBe(1);
    expect(morphRes.damageMultiplier).toBe(1.15);

    const radRes = computeActiveAffixBonuses(
      w37Items,
      { type: 'radical_fusion', partCount: 3 },
      wave37Overrides
    );
    expect(radRes.burnTurns).toBe(2);

    const clozeRes = computeActiveAffixBonuses(
      w37Items,
      { type: 'cloze_solved', firstTry: true },
      wave37Overrides
    );
    expect(clozeRes.extraGoldPct).toBe(0.25);
    expect(clozeRes.extraDailyPoints).toBe(15);

    const wave38Overrides: AffixOverrideStore = {
      overrides: {
        w38_tone: 'tone_resonance',
        w38_ink: 'celestial_ink',
      },
      rerollCounts: {},
    };
    const w38Items = [
      { id: 'w38_tone', rarity: 'epic' as const },
      { id: 'w38_ink', rarity: 'legendary' as const },
    ];
    const toneRes = computeActiveAffixBonuses(
      w38Items,
      { type: 'tone_blade_hit', matched: true },
      wave38Overrides
    );
    expect(toneRes.extraLockBreaks).toBe(1);
    expect(toneRes.pullFocusToSweetSpot).toBe(true);

    const inkRes = computeActiveAffixBonuses(
      w38Items,
      { type: 'celestial_brush_complete', perfectSeal: true },
      wave38Overrides
    );
    expect(inkRes.inkBottleRefund).toBe(1);
    expect(inkRes.critDamageBonus).toBe(0.3);
    expect(inkRes.damageMultiplier).toBe(1.3);
  });

  it('7. returns null for basic/intermediate gear and deterministic affix for Tier 3-5 gear', () => {
    expect(getItemAffix({ id: 'starter_sword', rarity: 'basic' })).toBeNull();
    expect(getItemAffix({ id: 'mid_armor', rarity: 'intermediate' })).toBeNull();

    const first = getItemAffix({ id: 'gacha_adv_01', rarity: 'advanced' });
    const second = getItemAffix({ id: 'gacha_adv_01', rarity: 'advanced' });
    expect(first).not.toBeNull();
    expect(second?.id).toBe(first?.id);
    expect(getItemAffix({ id: 'gacha_leg_01', rarity: 'legendary' })).not.toBeNull();
  });

  it('8. calculateAffixRerollCost grows progressively via 150 * 1.45^n', () => {
    expect(calculateAffixRerollCost(0)).toBe(150);
    expect(calculateAffixRerollCost(1)).toBe(218);
    expect(calculateAffixRerollCost(2)).toBe(315);
    expect(calculateAffixRerollCost(3)).toBe(457);
    expect(calculateAffixRerollCost(3)).toBeGreaterThan(calculateAffixRerollCost(2));
  });

  it('9. rerollItemAffix rejects low-tier items and always switches to a different affix for Tier 3+', () => {
    const base = createEmptyAffixOverrideStore();
    const fail = rerollItemAffix(base, { id: 'basic_1', rarity: 'basic' });
    expect(fail.ok).toBe(false);

    const item = { id: 'epic_blade_01', rarity: 'epic' as const };
    const before = getItemAffix(item, base);
    const r1 = rerollItemAffix(base, item, () => 0.35);
    expect(r1.ok).toBe(true);
    expect(r1.costGold).toBe(150);
    expect(r1.nextAffix?.id).not.toBe(before?.id);
    expect(r1.nextStore.rerollCounts[item.id]).toBe(1);
    expect(getItemAffix(item, r1.nextStore)?.id).toBe(r1.nextAffix?.id);
  });

  it('10. triggers focus_shield, lock_mana, and guard_riposte accurately', () => {
    const sword = { id: 'item_focus', rarity: 'epic' as const };
    const helm = { id: 'item_lock', rarity: 'advanced' as const };
    const armor = { id: 'item_riposte', rarity: 'legendary' as const };
    const overrides: AffixOverrideStore = {
      overrides: {
        item_focus: 'focus_shield',
        item_lock: 'lock_mana',
        item_riposte: 'guard_riposte',
      },
      rerollCounts: {},
    };

    const focusRes = computeActiveAffixBonuses(
      [sword, helm, armor],
      { type: 'focus_entered_sweet', heroMaxHp: 200 },
      overrides
    );
    expect(focusRes.shieldHp).toBe(16);
    expect(focusRes.triggeredLogs[0]).toContain('Ấn Tĩnh Tâm');

    const lockRes = computeActiveAffixBonuses(
      [sword, helm, armor],
      { type: 'skill_lock_broken', locksBrokenCount: 1 },
      overrides
    );
    expect(lockRes.extraLiveMana).toBe(1);

    const riposteRes = computeActiveAffixBonuses(
      [sword, helm, armor],
      { type: 'guard_parry', stance: 'guard' },
      overrides
    );
    expect(riposteRes.riposteDamageBonus).toBe(0.2);
    expect(riposteRes.burnTurns).toBe(2);
  });

  it('11. triggers assault_execution, fluency_crit, live_mana_amp, and flow_surge', () => {
    const items = [
      { id: 'a1', rarity: 'epic' as const },
      { id: 'a2', rarity: 'epic' as const },
      { id: 'a3', rarity: 'epic' as const },
      { id: 'a4', rarity: 'legendary' as const },
    ];
    const overrides: AffixOverrideStore = {
      overrides: {
        a1: 'assault_execution',
        a2: 'fluency_crit',
        a3: 'live_mana_amp',
        a4: 'flow_surge',
      },
      rerollCounts: {},
    };

    const atkRes = computeActiveAffixBonuses(
      items,
      {
        type: 'attack_calc',
        stance: 'assault',
        enemyHpRatio: 0.25,
        comboStreak: 3,
        consumedLiveMana: 2,
      },
      overrides
    );
    // +0.25 (assault_execution) + 0.16 (2 * 0.08 live_mana_amp) = 1.41
    expect(atkRes.damageMultiplier).toBe(1.41);
    expect(atkRes.critRateBonus).toBe(0.15);

    const flowRes = computeActiveAffixBonuses(
      items,
      { type: 'flow_activated', heroMaxHp: 250 },
      overrides
    );
    expect(flowRes.healHp).toBe(25);
    expect(flowRes.rageBonus).toBe(15);
  });

  it('12. triggers purify_ward, bounty_hunter, and elo_scholar bonuses', () => {
    const items = [
      { id: 'm1', rarity: 'epic' as const },
      { id: 'm2', rarity: 'epic' as const },
      { id: 'm3', rarity: 'advanced' as const },
    ];
    const overrides: AffixOverrideStore = {
      overrides: {
        m1: 'purify_ward',
        m2: 'bounty_hunter',
        m3: 'elo_scholar',
      },
      rerollCounts: {},
    };

    const purifyRes = computeActiveAffixBonuses(
      items,
      { type: 'purify_cursed', heroMaxHp: 200 },
      overrides
    );
    expect(purifyRes.shieldHp).toBe(24);

    const rewardRes = computeActiveAffixBonuses(
      items,
      { type: 'battle_reward', isBountyMonster: true, challengeTier: 'focused' },
      overrides
    );
    expect(rewardRes.extraGoldPct).toBe(0.35);
    expect(rewardRes.extraShardsPct).toBe(0.35);
    expect(rewardRes.extraXpPct).toBe(0.2);

    // No bonus on standard non-bounty
    const standardRes = computeActiveAffixBonuses(
      items,
      { type: 'battle_reward', isBountyMonster: false, challengeTier: 'standard' },
      overrides
    );
    expect(standardRes.extraGoldPct).toBe(0);
    expect(standardRes.extraXpPct).toBe(0);
  });

  it('13. deduplicates identical affixes across slots for clean combat balance', () => {
    const res = computeActiveAffixBonuses(
      [
        { id: 'd1', rarity: 'epic' },
        { id: 'd2', rarity: 'epic' },
      ],
      { type: 'focus_entered_sweet', heroMaxHp: 100 },
      {
        overrides: { d1: 'focus_shield', d2: 'focus_shield' },
        rerollCounts: {},
      }
    );
    expect(res.shieldHp).toBe(8);
    expect(res.triggeredAffixIds).toEqual(['focus_shield']);
  });
});

describe('Wave 36 — Unified Daily Loop Engine (15–20 min)', () => {
  it('14. accumulates multi-source points accurately and clamps strictly at 100', () => {
    const today = '2027-01-01';
    let s = createDailyLoopState(today);

    s = recordDailyLoopActivity(s, 'battle_win', today).nextState; // 25
    expect(s.points).toBe(25);
    s = recordDailyLoopActivity(s, 'fluency_blitz', today).nextState; // 45
    expect(s.points).toBe(45);
    s = recordDailyLoopActivity(s, 'endgame_clear', today).nextState; // 70
    expect(s.points).toBe(70);
    s = recordDailyLoopActivity(s, 'ai_or_extension', today).nextState; // 85
    expect(s.points).toBe(85);
    s = recordDailyLoopActivity(s, 'fsrs_purify', today).nextState; // capped 100
    expect(s.points).toBe(100);
    expect(
      recordDailyLoopActivity(s, 'battle_win', today).pointsAdded
    ).toBe(0);
  });

  it('15. awards fsrs_purify (+20) every 3 FSRS reviews via recordFsrsReviewTick', () => {
    const today = '2027-01-01';
    let s = createDailyLoopState(today);

    const t1 = recordFsrsReviewTick(s, 2, today);
    expect(t1.awardedCount).toBe(0);
    expect(t1.nextState.fsrsReviewBuffer).toBe(2);
    expect(t1.nextState.points).toBe(0);

    const t2 = recordFsrsReviewTick(t1.nextState, 1, today);
    expect(t2.awardedCount).toBe(1);
    expect(t2.pointsAdded).toBe(20);
    expect(t2.nextState.fsrsReviewBuffer).toBe(0);
    expect(t2.nextState.points).toBe(20);
  });

  it('16. unlocks 30/65/100 chests, blocks double-claim same day, and resets on new date', () => {
    const today = '2027-01-01';
    expect(DAILY_LOOP_MILESTONES.map((m) => m.threshold)).toEqual([30, 65, 100]);

    let s = createDailyLoopState(today);
    const tooEarly = claimDailyLoopMilestone(s, 30, today);
    expect(tooEarly.ok).toBe(false);

    s = recordDailyLoopActivity(s, 'battle_win', today).nextState;
    s = recordDailyLoopActivity(s, 'ai_or_extension', today).nextState; // 40
    const claim30 = claimDailyLoopMilestone(s, 30, today);
    expect(claim30.ok).toBe(true);
    expect(claim30.reward?.gold).toBe(120);

    // Double claim rejected
    const claim30Again = claimDailyLoopMilestone(claim30.nextState, 30, today);
    expect(claim30Again.ok).toBe(false);

    // Next day resets cleanly
    const nextDay = normalizeDailyLoopState(claim30.nextState, '2027-01-02');
    expect(nextDay.points).toBe(0);
    expect(nextDay.claimedMilestones).toEqual([]);
    expect(nextDay.dateKey).toBe('2027-01-02');
  });
});

// Keep helper reference verified
void storeWithAffix;
