import { describe, expect, it } from 'vitest';
import { INITIAL_HERO_STATE } from '../../data/gameData';
import type { HeroSaveState } from '../../types/game';
import {
  AWAKENED_COMPANION_ULTIMATE_RAGE,
  BASE_COMPANION_ULTIMATE_RAGE,
  evolveCompanion,
  gainCompanionRage,
  getCompanionLevel,
  getCompanionUltimateConfig,
  getEvolutionCost,
} from '../companionEvolution';
import { getEquippedCompanionPerks } from '../gachaSystem';
import {
  evaluateRoleplaySessionReward,
  isRoleplayPassed,
  parseRoleplayResponse,
  ROLEPLAY_PASS_SCORE,
  ROLEPLAY_SCENARIOS,
  validateRoleplayTurnInput,
} from '../../server/roleplayTavern';

function createHeroFixture(
  overrides: Partial<HeroSaveState> = {}
): HeroSaveState {
  return {
    ...INITIAL_HERO_STATE,
    gold: 1000,
    runeShards: 50,
    ownedCompanions: ['ink_drake', 'chrono_owl', 'lexi_fox', 'azure_slime'],
    equippedCompanion: 'ink_drake',
    companionLevels: {},
    clearedRoleplayScenarioIds: [],
    roleplaySessionsCompleted: 0,
    ...overrides,
  };
}

describe('companionEvolution — Tiến Hóa Linh Thú (Lv.1 → Lv.2 → Lv.3)', () => {
  it('trừ đúng 180V + 8 Mảnh cho Lv.1→2 và 420V + 18 Mảnh cho Lv.2→3 mà không mutate state gốc', () => {
    const hero = createHeroFixture({ gold: 700, runeShards: 30 });
    expect(getCompanionLevel(hero, 'ink_drake')).toBe(1);
    expect(getEvolutionCost(1)).toMatchObject({
      toLevel: 2,
      tierNameVi: 'Tinh Anh',
      gold: 180,
      runeShards: 8,
    });

    const lv2Outcome = evolveCompanion(hero, 'ink_drake');
    expect(lv2Outcome.ok).toBe(true);
    expect(lv2Outcome.previousLevel).toBe(1);
    expect(lv2Outcome.newLevel).toBe(2);
    expect(lv2Outcome.nextState.gold).toBe(700 - 180);
    expect(lv2Outcome.nextState.runeShards).toBe(30 - 8);
    expect(getCompanionLevel(lv2Outcome.nextState, 'ink_drake')).toBe(2);
    // Đảm bảo thuần hàm (không sửa object gốc)
    expect(hero.gold).toBe(700);
    expect(hero.companionLevels?.ink_drake).toBeUndefined();

    expect(getEvolutionCost(2)).toMatchObject({
      toLevel: 3,
      tierNameVi: 'Thức Tỉnh',
      gold: 420,
      runeShards: 18,
    });

    const lv3Outcome = evolveCompanion(lv2Outcome.nextState, 'ink_drake');
    expect(lv3Outcome.ok).toBe(true);
    expect(lv3Outcome.previousLevel).toBe(2);
    expect(lv3Outcome.newLevel).toBe(3);
    expect(lv3Outcome.nextState.gold).toBe(700 - 180 - 420);
    expect(lv3Outcome.nextState.runeShards).toBe(30 - 8 - 18);
    expect(getCompanionLevel(lv3Outcome.nextState, 'ink_drake')).toBe(3);
    expect(getEvolutionCost(3)).toBeNull();
  });

  it('chặn tiến hóa khi thiếu Vàng hoặc thiếu Mảnh Cổ Ngữ', () => {
    const lowGoldHero = createHeroFixture({ gold: 179, runeShards: 20 });
    const resLowGold = evolveCompanion(lowGoldHero, 'ink_drake');
    expect(resLowGold.ok).toBe(false);
    expect(resLowGold.nextState).toBe(lowGoldHero);
    expect(resLowGold.error).toContain('Vàng');

    const lowShardsHero = createHeroFixture({ gold: 500, runeShards: 7 });
    const resLowShards = evolveCompanion(lowShardsHero, 'ink_drake');
    expect(resLowShards.ok).toBe(false);
    expect(resLowShards.nextState).toBe(lowShardsHero);
    expect(resLowShards.error).toContain('Mảnh Cổ Ngữ');
  });

  it('chặn tiến hóa khi chưa sở hữu Linh Thú hoặc đã đạt tối đa cấp 3 (Thức Tỉnh)', () => {
    const unownedHero = createHeroFixture({
      ownedCompanions: ['azure_slime'],
      gold: 999,
      runeShards: 99,
    });
    const resUnowned = evolveCompanion(unownedHero, 'ink_drake');
    expect(resUnowned.ok).toBe(false);
    expect(resUnowned.nextState).toBe(unownedHero);

    const maxLevelHero = createHeroFixture({
      ownedCompanions: ['ink_drake'],
      companionLevels: { ink_drake: 3 },
      gold: 999,
      runeShards: 99,
    });
    const resMax = evolveCompanion(maxLevelHero, 'ink_drake');
    expect(resMax.ok).toBe(false);
    expect(resMax.newLevel).toBe(3);
    expect(resMax.nextState).toBe(maxLevelHero);
  });
});

describe('gachaSystem & companionEvolution — Hệ số nội tại & Tuyệt Chiêu', () => {
  it('getEquippedCompanionPerks nhân đúng hệ số 1.0x (Lv.1), 1.25x (Lv.2) và 1.5x (Lv.3)', () => {
    const drakeLv1 = getEquippedCompanionPerks(
      createHeroFixture({ equippedCompanion: 'ink_drake', companionLevels: {} })
    );
    expect(drakeLv1.heavyAndVoiceBonus).toBeCloseTo(0.15, 5);
    expect(drakeLv1.critBonus).toBeCloseTo(0.1, 5);

    const drakeLv2 = getEquippedCompanionPerks(
      createHeroFixture({
        equippedCompanion: 'ink_drake',
        companionLevels: { ink_drake: 2 },
      })
    );
    expect(drakeLv2.heavyAndVoiceBonus).toBeCloseTo(0.15 * 1.25, 5);
    expect(drakeLv2.critBonus).toBeCloseTo(0.1 * 1.25, 5);

    const drakeLv3 = getEquippedCompanionPerks(
      createHeroFixture({
        equippedCompanion: 'ink_drake',
        companionLevels: { ink_drake: 3 },
      })
    );
    expect(drakeLv3.heavyAndVoiceBonus).toBeCloseTo(0.15 * 1.5, 5);
    expect(drakeLv3.critBonus).toBeCloseTo(0.1 * 1.5, 5);

    const owlLv3 = getEquippedCompanionPerks(
      createHeroFixture({
        equippedCompanion: 'chrono_owl',
        companionLevels: { chrono_owl: 3 },
      })
    );
    expect(owlLv3.extraParryDodgeSec).toBeCloseTo(4.5, 4);
    expect(owlLv3.parryHeal).toBe(15);

    const foxLv2 = getEquippedCompanionPerks(
      createHeroFixture({
        equippedCompanion: 'lexi_fox',
        companionLevels: { lexi_fox: 2 },
      })
    );
    expect(foxLv2.freeHintPerBattle).toBe(true);
    expect(foxLv2.extraGoldPercent).toBeCloseTo(0.25, 5);

    const slimeLv3 = getEquippedCompanionPerks(
      createHeroFixture({
        equippedCompanion: 'azure_slime',
        companionLevels: { azure_slime: 3 },
      })
    );
    expect(slimeLv3.mistakeShieldPercent).toBeCloseTo(0.18, 5);
    expect(slimeLv3.extraXpPercent).toBeCloseTo(0.15, 5);
  });

  it('getCompanionUltimateConfig trả đúng chiêu cuối và giảm mốc Nộ từ 100 xuống 80 ở cấp 3', () => {
    const drakeLv1 = getCompanionUltimateConfig('ink_drake', 1);
    const drakeLv2 = getCompanionUltimateConfig('ink_drake', 2);
    const drakeLv3 = getCompanionUltimateConfig('ink_drake', 3);

    expect(drakeLv1.rageCost).toBe(BASE_COMPANION_ULTIMATE_RAGE);
    expect(drakeLv2.rageCost).toBe(BASE_COMPANION_ULTIMATE_RAGE);
    expect(drakeLv3.rageCost).toBe(AWAKENED_COMPANION_ULTIMATE_RAGE);
    expect(drakeLv3.eliminateWrongCount).toBe(2);
    expect(drakeLv3.trueDamageMaxHpPercent).toBeCloseTo(0.18, 4);

    const owlUlt = getCompanionUltimateConfig('chrono_owl', 3);
    expect(owlUlt.rageCost).toBe(80);
    expect(owlUlt.stunTurns).toBe(1);
    expect(owlUlt.healMaxHpPercent).toBeCloseTo(0.22, 4);

    const foxUlt = getCompanionUltimateConfig('lexi_fox', 2);
    expect(foxUlt.rageCost).toBe(100);
    expect(foxUlt.revealClue).toBe(true);
    expect(foxUlt.extraBattleGoldPercent).toBeCloseTo(0.3, 4);

    const slimeUlt = getCompanionUltimateConfig('azure_slime', 3);
    expect(slimeUlt.rageCost).toBe(80);
    expect(slimeUlt.shieldMaxHpPercent).toBeCloseTo(0.3, 4);
    expect(slimeUlt.purifyCursedCount).toBe(1);
  });

  it('gainCompanionRage cộng đúng Nộ theo hành động và chặn trần ở maxRage (100 ở Lv.1-2, 80 ở Lv.3)', () => {
    expect(gainCompanionRage(0, 100, 'normal')).toBe(25);
    expect(gainCompanionRage(25, 100, 'heavy')).toBe(60);
    expect(gainCompanionRage(60, 100, 'voice')).toBe(95);
    expect(gainCompanionRage(95, 100, 'parry')).toBe(100);
    expect(gainCompanionRage(100, 100, 'dodge')).toBe(100);

    // Linh Thú cấp 3 có trần 80 Nộ
    expect(gainCompanionRage(0, 80, 'parry')).toBe(20);
    expect(gainCompanionRage(20, 80, 'dodge')).toBe(40);
    expect(gainCompanionRage(40, 80, 'normal')).toBe(65);
    expect(gainCompanionRage(65, 80, 'heavy')).toBe(80);
  });
});

describe('roleplayTavern — Parse JSON, Kiểm duyệt đầu vào & Ngưỡng thưởng >= 65', () => {
  it('định nghĩa đúng 3 kịch bản nhập vai chuẩn', () => {
    expect(ROLEPLAY_SCENARIOS.map((s) => s.id)).toEqual([
      'clockwork_merchant',
      'it_guild_interview',
      'citadel_gatekeeper',
    ]);
  });

  it('parseRoleplayResponse xử lý chính xác JSON thuần và chuẩn hóa điểm 0..20 & isFinalTurn', () => {
    const rawJson = JSON.stringify({
      npcReplyEn: 'Fair point! I can drop the price to 240 Gold if you buy two.',
      npcReplyVi: 'Hợp lý đấy! Ta có thể giảm xuống 240 Vàng nếu ngươi mua hai túi.',
      turnScore: 24, // vượt trần 20 -> phải clamp về 20
      naturalSuggestionEn: 'Would you consider 220 Gold if I purchase two pouches today?',
      feedbackVi: 'Cách mặc cả rất lịch sự và thuyết phục!',
      isFinalTurn: false,
    });

    const parsed = parseRoleplayResponse(rawJson, {
      scenarioId: 'clockwork_merchant',
      turnNumber: 2,
    });

    expect(parsed.npcReplyEn).toContain('240 Gold');
    expect(parsed.npcReplyVi).toContain('240 Vàng');
    expect(parsed.turnScore).toBe(20);
    expect(parsed.naturalSuggestionEn).toContain('220 Gold');
    expect(parsed.feedbackVi).toContain('thuyết phục');
    expect(parsed.isFinalTurn).toBe(false);

    const parsedTurn5 = parseRoleplayResponse(rawJson, {
      scenarioId: 'clockwork_merchant',
      turnNumber: 5,
    });
    expect(parsedTurn5.isFinalTurn).toBe(true);
  });

  it('parseRoleplayResponse xử lý chính xác JSON bọc trong markdown fence ```json ... ```', () => {
    const fenced = [
      'Here is the NPC response:',
      '```json',
      '{',
      '  "npcReplyEn": "Great answer! Tell me how you handle tight deadlines.",',
      '  "npcReplyVi": "Câu trả lời hay lắm! Hãy kể cách bạn xử lý khi gấp tiến độ.",',
      '  "turnScore": 17,',
      '  "naturalSuggestionEn": "I prioritize critical tasks and keep my team updated early.",',
      '  "feedbackVi": "Diễn đạt mạch lạc, dùng từ chuyên ngành chính xác.",',
      '  "isFinalTurn": false',
      '}',
      '```',
    ].join('\n');

    const parsed = parseRoleplayResponse(fenced, {
      scenarioId: 'it_guild_interview',
      turnNumber: 3,
    });

    expect(parsed.npcReplyEn).toBe(
      'Great answer! Tell me how you handle tight deadlines.'
    );
    expect(parsed.turnScore).toBe(17);
    expect(parsed.isFinalTurn).toBe(false);
    expect(parsed.naturalSuggestionEn).toContain('prioritize critical tasks');
  });

  it('parseRoleplayResponse tự động fallback an toàn khi Gemini trả chuỗi hỏng hoặc sai định dạng', () => {
    const broken = parseRoleplayResponse('not-valid-json {{{', {
      scenarioId: 'citadel_gatekeeper',
      turnNumber: 5,
      playerMessage: 'Please open the gate because I bring urgent news for the council.',
    });

    expect(broken.npcReplyEn.length).toBeGreaterThan(10);
    expect(broken.npcReplyVi.length).toBeGreaterThan(5);
    expect(broken.turnScore).toBeGreaterThanOrEqual(0);
    expect(broken.turnScore).toBeLessThanOrEqual(20);
    expect(broken.naturalSuggestionEn.length).toBeGreaterThan(10);
    expect(broken.feedbackVi.length).toBeGreaterThan(5);
    expect(broken.isFinalTurn).toBe(true);
  });

  it('kiểm duyệt đúng ngưỡng đạt >= 65 điểm và phần thưởng lần đầu / lặp lại', () => {
    expect(ROLEPLAY_PASS_SCORE).toBe(65);
    expect(isRoleplayPassed(64)).toBe(false);
    expect(isRoleplayPassed(65)).toBe(true);
    expect(isRoleplayPassed(100)).toBe(true);

    const failReward = evaluateRoleplaySessionReward(64, false);
    expect(failReward).toEqual({
      passed: false,
      gold: 0,
      runeShards: 0,
      summonTickets: 0,
    });

    const firstPassReward = evaluateRoleplaySessionReward(65, false);
    expect(firstPassReward).toEqual({
      passed: true,
      gold: 100,
      runeShards: 4,
      summonTickets: 1,
    });

    const repeatPassReward = evaluateRoleplaySessionReward(88, true);
    expect(repeatPassReward).toEqual({
      passed: true,
      gold: 100,
      runeShards: 4,
      summonTickets: 0,
    });
  });

  it('validateRoleplayTurnInput kiểm duyệt chặt scenarioId, turnNumber (1..5) và playerMessage (2..400)', () => {
    expect(
      validateRoleplayTurnInput({
        scenarioId: 'unknown_id',
        turnNumber: 1,
        history: [],
        playerMessage: 'Hello merchant!',
      }).valid
    ).toBe(false);

    expect(
      validateRoleplayTurnInput({
        scenarioId: 'clockwork_merchant',
        turnNumber: 6,
        history: [],
        playerMessage: 'Hello merchant!',
      }).valid
    ).toBe(false);

    expect(
      validateRoleplayTurnInput({
        scenarioId: 'clockwork_merchant',
        turnNumber: 1,
        history: [],
        playerMessage: 'a',
      }).valid
    ).toBe(false);

    expect(
      validateRoleplayTurnInput({
        scenarioId: 'clockwork_merchant',
        turnNumber: 1,
        history: [],
        playerMessage: 'x'.repeat(401),
      }).valid
    ).toBe(false);

    const validRes = validateRoleplayTurnInput({
      scenarioId: 'it_guild_interview',
      turnNumber: 4,
      history: [
        { role: 'npc', text: 'Tell me about your debugging workflow.' },
        { role: 'player', text: 'I reproduce the issue and write tests first.' },
      ],
      playerMessage: 'I also collaborate closely during code reviews.',
    });
    expect(validRes.valid).toBe(true);
    expect(validRes.data?.turnNumber).toBe(4);
    expect(validRes.data?.history).toHaveLength(2);
  });
});
