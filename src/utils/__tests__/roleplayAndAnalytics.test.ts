import { describe, expect, it } from 'vitest';
import { INITIAL_HERO_STATE } from '../../data/gameData';
import {
  getRoleplayDuelScenarioById,
  ROLEPLAY_DUEL_SCENARIOS,
} from '../../data/roleplayScenarios';
import {
  calculateRoleplayTurnDamage,
  evaluateRoleplayTurnFallback,
} from '../../server/roleplayDuel';
import type { HeroSaveState, LearningTelemetry } from '../../types/game';
import {
  buildActivityHeatmapGrid,
  computeStudyStreaks,
  detectWeakestSkillAndAction,
  LEARNING_TELEMETRY_MAX_DAYS,
  normalizeLearningTelemetry,
  recordLearningActivity,
} from '../learningAnalytics';

function makeDate(year: number, month1Based: number, day: number): Date {
  return new Date(year, month1Based - 1, day, 12, 0, 0, 0);
}

describe('Đợt 25 — AI Đấu Khẩu Nhập Vai 3–4 Lượt (Roleplay Duel)', () => {
  it('1. ROLEPLAY_DUEL_SCENARIOS chứa đủ 6 kịch bản A2–C1 với 3 hoặc 4 lượt và dữ liệu đầy đủ', () => {
    expect(ROLEPLAY_DUEL_SCENARIOS).toHaveLength(6);
    expect(ROLEPLAY_DUEL_SCENARIOS.map((s) => s.id)).toEqual([
      'tech_internship_interview',
      'goblin_merchant_negotiation',
      'clear_name_before_lord',
      'production_incident_standup',
      'midnight_tavern_parley',
      'debate_ancient_archmage',
    ]);

    for (const sc of ROLEPLAY_DUEL_SCENARIOS) {
      expect([3, 4]).toContain(sc.maxTurns);
      expect(['A2', 'B1', 'B2', 'C1']).toContain(sc.cefr);
      expect(sc.bossWillpower).toBeGreaterThanOrEqual(100);
      expect(sc.targetKeywords.length).toBeGreaterThanOrEqual(4);
      expect(sc.suggestedOpenersEn.length).toBeGreaterThanOrEqual(2);
      expect(getRoleplayDuelScenarioById(sc.id)).toBe(sc);
    }
  });

  it('2. calculateRoleplayTurnDamage quy đổi đúng điểm 3 tiêu chí thành sát thương & hạng S/A/B/C', () => {
    const gradeS = calculateRoleplayTurnDamage({
      fluency: 92,
      grammar: 90,
      relevance: 95,
    });
    expect(gradeS.grade).toBe('S');
    expect(gradeS.overallScore).toBeGreaterThanOrEqual(88);
    expect(gradeS.damage).toBeGreaterThan(50);

    const gradeA = calculateRoleplayTurnDamage({
      fluency: 80,
      grammar: 76,
      relevance: 78,
    });
    expect(gradeA.grade).toBe('A');
    expect(gradeA.overallScore).toBeGreaterThanOrEqual(74);
    expect(gradeA.overallScore).toBeLessThan(88);

    const gradeB = calculateRoleplayTurnDamage({
      fluency: 60,
      grammar: 58,
      relevance: 62,
    });
    expect(gradeB.grade).toBe('B');

    const gradeC = calculateRoleplayTurnDamage({
      fluency: 30,
      grammar: 25,
      relevance: 20,
    });
    expect(gradeC.grade).toBe('C');
    expect(gradeC.damage).toBeGreaterThanOrEqual(4);

    // Streak bonus cộng thêm hợp lý và bị chặn trần 25
    const withStreak = calculateRoleplayTurnDamage(
      { fluency: 70, grammar: 70, relevance: 70 },
      10
    );
    const noStreak = calculateRoleplayTurnDamage({
      fluency: 70,
      grammar: 70,
      relevance: 70,
    });
    expect(withStreak.damage - noStreak.damage).toBe(10);
  });

  it('3. calculateRoleplayTurnDamage kẹp biên [0, 100] và xử lý giá trị NaN an toàn', () => {
    const clamped = calculateRoleplayTurnDamage({
      fluency: 250,
      grammar: -40,
      relevance: Number.NaN,
    });
    // fluency=100, grammar=0, relevance=0 -> overallScore = 35 -> grade C
    expect(clamped.overallScore).toBe(35);
    expect(clamped.grade).toBe('C');
    expect(clamped.damage).toBeGreaterThan(0);
  });

  it('4. evaluateRoleplayTurnFallback trả về nhận xét đúng ngôn ngữ vi / en và chấm cao hơn khi khớp từ khóa', () => {
    const weakReply = evaluateRoleplayTurnFallback({
      scenarioId: 'goblin_merchant_negotiation',
      turnNumber: 1,
      maxTurns: 3,
      userMessage: 'hello',
      uiLanguage: 'vi',
    });
    const strongReply = evaluateRoleplayTurnFallback({
      scenarioId: 'goblin_merchant_negotiation',
      turnNumber: 1,
      maxTurns: 3,
      userMessage:
        'Could you offer a fair discount on this price because I want a good gold deal?',
      uiLanguage: 'vi',
    });

    expect(strongReply.overallScore).toBeGreaterThan(weakReply.overallScore);
    expect(strongReply.damage).toBeGreaterThan(weakReply.damage);
    expect(strongReply.feedback).toMatch(/từ khóa|Diễn đạt|lập luận/i);
    expect(strongReply.isFinalTurn).toBe(false);

    const englishFeedback = evaluateRoleplayTurnFallback({
      scenarioId: 'production_incident_standup',
      turnNumber: 4,
      maxTurns: 4,
      userMessage:
        'The database latency spike happened after deploy, so we will do a rollback and monitor logs.',
      uiLanguage: 'en',
    });
    expect(englishFeedback.isFinalTurn).toBe(true);
    expect(englishFeedback.feedback).toMatch(/Strong contextual|sentence|keywords/i);
    expect(englishFeedback.betterExpressionEn.length).toBeGreaterThan(10);
  });

  it('5. evaluateRoleplayTurnFallback xử lý chuỗi rỗng / khoảng trắng hoặc tiếng Việt an toàn không throw', () => {
    const emptyRes = evaluateRoleplayTurnFallback({
      scenarioId: 'tech_internship_interview',
      turnNumber: 2,
      userMessage: '   ',
      uiLanguage: 'en',
    });
    expect(emptyRes.grade).toBe('C');
    expect(emptyRes.damage).toBeGreaterThan(0);
    expect(emptyRes.npcReplyEn.length).toBeGreaterThan(5);
    expect(emptyRes.feedback).toContain('empty');

    const viRes = evaluateRoleplayTurnFallback({
      scenarioId: 'midnight_tavern_parley',
      turnNumber: 3,
      userMessage: 'Cho tôi đặt một phòng yên tĩnh tối nay nhé',
      uiLanguage: 'vi',
    });
    expect(viRes.grade).toBe('C');
    expect(viRes.isFinalTurn).toBe(true);
    expect(viRes.feedback).toContain('tiếng Anh');
  });
});

describe('Đợt 25 — Bản Đồ Năng Lực (EMA, Heatmap 12 Tuần, Streak & Vá Lỗ Hổng)', () => {
  it('6. recordLearningActivity cập nhật điểm kỹ năng bằng EMA trong biên [0, 100] và không mutate object gốc', () => {
    const initial: LearningTelemetry = {
      skills: { listening: 50, speaking: 20, reading: 80, writing: 40 },
      dailyActivity: { '2026-12-10': 2 },
      roleplaySessionsCompleted: 0,
    };

    const updated = recordLearningActivity(initial, {
      skill: 'speaking',
      score: 100,
      units: 3,
      date: makeDate(2026, 12, 10),
      incrementRoleplayCompleted: true,
    });

    // 20 * 0.72 + 100 * 0.28 = 14.4 + 28 = 42.4 -> 42
    expect(updated.skills.speaking).toBe(42);
    expect(updated.skills.speaking).toBeGreaterThanOrEqual(0);
    expect(updated.skills.speaking).toBeLessThanOrEqual(100);
    expect(updated.dailyActivity['2026-12-10']).toBe(5);
    expect(updated.roleplaySessionsCompleted).toBe(1);

    // Pure check
    expect(initial.skills.speaking).toBe(20);
    expect(initial.dailyActivity['2026-12-10']).toBe(2);
    expect(initial.roleplaySessionsCompleted).toBe(0);
  });

  it('7. recordLearningActivity kẹp điểm vượt biên (>100 hoặc <0) về [0, 100]', () => {
    const highBase: LearningTelemetry = {
      skills: { listening: 98, speaking: 10, reading: 50, writing: 50 },
      dailyActivity: {},
      roleplaySessionsCompleted: 0,
    };
    const afterHigh = recordLearningActivity(highBase, {
      skill: 'listening',
      score: 999,
      date: makeDate(2026, 12, 12),
    });
    expect(afterHigh.skills.listening).toBeLessThanOrEqual(100);

    const lowBase: LearningTelemetry = {
      skills: { listening: 50, speaking: 2, reading: 50, writing: 50 },
      dailyActivity: {},
      roleplaySessionsCompleted: 0,
    };
    const afterLow = recordLearningActivity(lowBase, {
      skill: 'speaking',
      score: -50,
      date: makeDate(2026, 12, 12),
    });
    expect(afterLow.skills.speaking).toBeGreaterThanOrEqual(0);
  });

  it('8. recordLearningActivity tự động cắt gọn dailyActivity giữ tối đa 120 ngày gần nhất', () => {
    const oldDaily: Record<string, number> = {};
    const base = makeDate(2026, 1, 1);
    for (let i = 0; i < 135; i += 1) {
      const d = new Date(base.getFullYear(), base.getMonth(), base.getDate() + i);
      const yyyy = d.getFullYear();
      const mm = String(d.getMonth() + 1).padStart(2, '0');
      const dd = String(d.getDate()).padStart(2, '0');
      oldDaily[`${yyyy}-${mm}-${dd}`] = 2;
    }

    const initial: LearningTelemetry = {
      skills: { listening: 50, speaking: 50, reading: 50, writing: 50 },
      dailyActivity: oldDaily,
      roleplaySessionsCompleted: 0,
    };

    const next = recordLearningActivity(initial, {
      skill: 'reading',
      score: 85,
      units: 1,
      date: makeDate(2026, 6, 1),
    });

    const keys = Object.keys(next.dailyActivity).sort();
    expect(keys).toHaveLength(LEARNING_TELEMETRY_MAX_DAYS);
    expect(keys[keys.length - 1]).toBe('2026-06-01');
    expect(keys[0]).not.toBe('2026-01-01');
  });

  it('9. normalizeLearningTelemetry ước lượng hợp lý từ save cũ chưa có learningTelemetry', () => {
    const legacyHero: Partial<HeroSaveState> = {
      ...INITIAL_HERO_STATE,
      telemetry: {
        ...INITIAL_HERO_STATE.telemetry,
        listening: { correct: 8, total: 10 },
        reading: { correct: 9, total: 10 },
        writing: { correct: 3, total: 4, totalScore: 300 },
      },
      learningActivity: {
        '2026-12-11': {
          wordsStudied: 6,
          correctCount: 5,
          wrongCount: 1,
          sessionsCount: 1,
        },
      },
    };

    const normalized = normalizeLearningTelemetry(undefined, legacyHero);
    expect(normalized.skills.listening).toBe(80);
    expect(normalized.skills.reading).toBe(90);
    expect(normalized.skills.writing).toBe(75);
    expect(normalized.skills.speaking).toBeGreaterThanOrEqual(25);
    expect(normalized.dailyActivity['2026-12-11']).toBe(6);
  });

  it('10. buildActivityHeatmapGrid sinh đúng 84 ô cho 12 tuần và phân bậc màu 0..4 chính xác', () => {
    const end = makeDate(2026, 12, 12);
    const grid = buildActivityHeatmapGrid(
      {
        '2026-12-08': 1,
        '2026-12-09': 3,
        '2026-12-10': 8,
        '2026-12-11': 15,
        '2026-12-12': 0,
      },
      12,
      end
    );

    expect(grid).toHaveLength(84);
    expect(grid[grid.length - 1].dateKey).toBe('2026-12-12');
    expect(grid.find((c) => c.dateKey === '2026-12-08')?.level).toBe(1);
    expect(grid.find((c) => c.dateKey === '2026-12-09')?.level).toBe(2);
    expect(grid.find((c) => c.dateKey === '2026-12-10')?.level).toBe(3);
    expect(grid.find((c) => c.dateKey === '2026-12-11')?.level).toBe(4);
    expect(grid.find((c) => c.dateKey === '2026-12-12')?.level).toBe(0);
  });

  it('11. computeStudyStreaks tính đúng currentStreak khi hôm nay đã học và khi hôm qua học còn hôm nay chưa học', () => {
    const today = makeDate(2026, 12, 12);

    const activeToday = computeStudyStreaks(
      {
        '2026-12-09': 2,
        '2026-12-10': 4,
        '2026-12-11': 1,
        '2026-12-12': 3,
      },
      today
    );
    expect(activeToday.currentStreak).toBe(4);
    expect(activeToday.bestStreak).toBe(4);
    expect(activeToday.activeDaysLast30).toBe(4);

    // Hôm nay chưa học (chưa có key 12-12), nhưng hôm qua & 2 ngày trước có học -> streak vẫn giữ 3
    const activeYesterdayOnly = computeStudyStreaks(
      {
        '2026-12-09': 2,
        '2026-12-10': 3,
        '2026-12-11': 1,
      },
      today
    );
    expect(activeYesterdayOnly.currentStreak).toBe(3);
    expect(activeYesterdayOnly.bestStreak).toBe(3);
  });

  it('12. computeStudyStreaks tính đúng bestStreak khi chuỗi hiện tại ngắn hơn chuỗi lịch sử hoặc bị đứt', () => {
    const today = makeDate(2026, 12, 12);
    const res = computeStudyStreaks(
      {
        '2026-11-01': 2,
        '2026-11-02': 3,
        '2026-11-03': 4,
        '2026-11-04': 5,
        '2026-11-05': 2,
        // gap
        '2026-12-10': 3, // currentStreak = 0 vì cả 11 và 12 đều nghỉ
      },
      today
    );
    expect(res.currentStreak).toBe(0);
    expect(res.bestStreak).toBe(5);
    expect(res.activeDaysLast30).toBe(1);
  });

  it('13. detectWeakestSkillAndAction ưu tiên cursed_review khi cursedCount >= 5', () => {
    const telemetry: LearningTelemetry = {
      skills: { listening: 70, speaking: 25, reading: 80, writing: 65 },
      dailyActivity: {},
      roleplaySessionsCompleted: 0,
    };

    const action = detectWeakestSkillAndAction(telemetry, 5);
    expect(action.weakestSkill).toBe('speaking');
    expect(action.targetAction).toBe('cursed_review');
    expect(action.reasonKey).toBe('analytics.patchReason.cursed');
  });

  it('14. detectWeakestSkillAndAction chọn đúng kỹ năng thấp điểm nhất và trả về targetAction tương ứng', () => {
    expect(
      detectWeakestSkillAndAction(
        {
          skills: { listening: 60, speaking: 30, reading: 75, writing: 55 },
          dailyActivity: {},
          roleplaySessionsCompleted: 0,
        },
        0
      )
    ).toMatchObject({
      weakestSkill: 'speaking',
      score: 30,
      targetAction: 'roleplay',
    });

    expect(
      detectWeakestSkillAndAction(
        {
          skills: { listening: 60, speaking: 70, reading: 28, writing: 55 },
          dailyActivity: {},
          roleplaySessionsCompleted: 0,
        },
        2
      )
    ).toMatchObject({
      weakestSkill: 'reading',
      score: 28,
      targetAction: 'academic_reading',
    });

    expect(
      detectWeakestSkillAndAction(
        {
          skills: { listening: 60, speaking: 70, reading: 75, writing: 22 },
          dailyActivity: {},
          roleplaySessionsCompleted: 0,
        },
        1
      )
    ).toMatchObject({
      weakestSkill: 'writing',
      score: 22,
      targetAction: 'battle_writing',
    });

    expect(
      detectWeakestSkillAndAction(
        {
          skills: { listening: 19, speaking: 70, reading: 75, writing: 65 },
          dailyActivity: {},
          roleplaySessionsCompleted: 0,
        },
        4
      )
    ).toMatchObject({
      weakestSkill: 'listening',
      score: 19,
      targetAction: 'battle_listening',
    });
  });
});
