import { describe, expect, it } from 'vitest';
import {
  aggregateClassroomReport,
  buildClassroomReportCsv,
  calculateClassroomAttackDamage,
  calculateClassroomBossMaxHp,
  generateClassroomCode,
  parseCustomClassroomLines,
  type ClassroomQuestion,
  type ClassroomSubmission,
} from '../classroomEngine';

const questions: ClassroomQuestion[] = [
  { id: 'q1', prompt: 'Q1', options: ['a', 'b', 'c', 'd'], correctIndex: 0 },
  { id: 'q2', prompt: 'Q2', options: ['a', 'b', 'c', 'd'], correctIndex: 1 },
];

function sub(
  studentId: string,
  qi: number,
  correct: boolean,
  dmg: number,
  ms: number,
  name = studentId
): ClassroomSubmission {
  return {
    roomCode: '123456',
    studentId,
    studentName: name,
    knightClass: 'duelist',
    questionIndex: qi,
    chosenIndex: 0,
    isCorrect: correct,
    damageDealt: dmg,
    responseMs: ms,
  };
}

const session = {
  roomCode: '123456',
  title: 'T',
  bossName: 'B',
  bossArchetype: 'chronos',
  bossMaxHp: 1000,
  questions,
};

describe('Batch 31 — classroomEngine', () => {
  it('1. generateClassroomCode luôn đúng 6 chữ số trong 100000–999999', () => {
    for (let i = 0; i < 100; i++) {
      const c = generateClassroomCode();
      expect(c).toMatch(/^[1-9]\d{5}$/);
    }
    expect(generateClassroomCode(() => 0)).toBe('100000');
    expect(generateClassroomCode(() => 0.9999999999)).toBe('999999');
  });

  it('2. calculateClassroomBossMaxHp tối thiểu 1200 và tăng theo sĩ số/số câu', () => {
    expect(calculateClassroomBossMaxHp(1, 1)).toBe(1200);
    const small = calculateClassroomBossMaxHp(10, 8);
    const big = calculateClassroomBossMaxHp(40, 20);
    expect(big).toBeGreaterThan(small);
    expect(big).toBeGreaterThan(1200);
  });

  it('3. trả lời sai gây 0 sát thương', () => {
    expect(
      calculateClassroomAttackDamage({
        isCorrect: false,
        responseMs: 100,
        timeLimitMs: 20000,
        streak: 5,
        knightClass: 'arcanist',
      })
    ).toEqual({ damage: 0, isCrit: false });
  });

  it('4. trả lời đúng gây tối thiểu 100 và nhanh hơn thì mạnh hơn', () => {
    const slow = calculateClassroomAttackDamage({
      isCorrect: true,
      responseMs: 20000,
      timeLimitMs: 20000,
      streak: 0,
      knightClass: 'scholar',
    });
    const fast = calculateClassroomAttackDamage({
      isCorrect: true,
      responseMs: 500,
      timeLimitMs: 20000,
      streak: 0,
      knightClass: 'scholar',
    });
    expect(slow.damage).toBe(100);
    expect(fast.damage).toBeGreaterThan(slow.damage);
  });

  it('5. streak tăng sát thương', () => {
    const base = { isCorrect: true, responseMs: 10000, timeLimitMs: 20000, knightClass: 'duelist' as const };
    const s0 = calculateClassroomAttackDamage({ ...base, streak: 0 });
    const s3 = calculateClassroomAttackDamage({ ...base, streak: 3 });
    expect(s3.damage).toBeGreaterThan(s0.damage);
  });

  it('6. chí mạng theo chức nghiệp', () => {
    const arc = calculateClassroomAttackDamage({
      isCorrect: true, responseMs: 15000, timeLimitMs: 20000, streak: 2, knightClass: 'arcanist',
    });
    expect(arc.isCrit).toBe(true);
    const sch = calculateClassroomAttackDamage({
      isCorrect: true, responseMs: 19000, timeLimitMs: 20000, streak: 0, knightClass: 'scholar',
    });
    expect(sch.isCrit).toBe(false);
  });

  it('7. parseCustomClassroomLines nhận word | meaning', () => {
    const qs = parseCustomClassroomLines('cat | con mèo\ndog | con chó\nbird | con chim');
    expect(qs).toHaveLength(3);
    for (const q of qs) {
      expect(q.options).toHaveLength(4);
      expect(new Set(q.options).size).toBe(4);
    }
    expect(qs[0].options[qs[0].correctIndex]).toBe('con mèo');
  });

  it('8. parseCustomClassroomLines nhận question | A | B | C | D | correct và bỏ dòng rác', () => {
    const qs = parseCustomClassroomLines('What? | x | y | z | w | C\nrác không có dấu gạch\n\n');
    expect(qs).toHaveLength(1);
    expect(qs[0].correctIndex).toBe(2);
    expect(parseCustomClassroomLines('')).toEqual([]);
  });

  it('9. aggregateClassroomReport: BXH theo sát thương rồi tốc độ, và boss bị hạ', () => {
    const report = aggregateClassroomReport(session, [
      sub('a', 0, true, 400, 3000, 'An'),
      sub('b', 0, true, 400, 1000, 'Binh'),
      sub('c', 0, false, 0, 2000, 'Cuong'),
      sub('b', 1, true, 300, 1000, 'Binh'),
      sub('a', 1, true, 300, 3000, 'An'),
      sub('a', 1, true, 999, 1, 'An'),
    ]);
    expect(report.leaderboard.map((e) => e.studentId)).toEqual(['b', 'a', 'c']);
    expect(report.totalDamage).toBe(1400);
    expect(report.bossDefeated).toBe(true);
    expect(report.bossCurrentHp).toBe(0);
    expect(report.participantCount).toBe(3);
    expect(report.classAccuracy).toBe(80);
  });

  it('10. topMissedQuestions sắp xếp theo tỷ lệ sai giảm dần', () => {
    const report = aggregateClassroomReport(session, [
      sub('a', 0, false, 0, 1000),
      sub('b', 0, true, 100, 1000),
      sub('a', 1, false, 0, 1000),
      sub('b', 1, false, 0, 1000),
    ]);
    expect(report.topMissedQuestions[0].questionIndex).toBe(1);
    expect(report.topMissedQuestions[0].wrongRate).toBe(100);
    expect(report.topMissedQuestions[1].wrongRate).toBe(50);
    expect(report.bossDefeated).toBe(false);
  });

  it('11. buildClassroomReportCsv có BOM và chống CSV injection', () => {
    const report = aggregateClassroomReport(session, [
      sub('a', 0, true, 100, 1000, '=HYPERLINK("x")'),
      sub('b', 0, true, 100, 1000, '+cmd'),
      sub('c', 0, true, 100, 1000, '@evil'),
      sub('d', 0, true, 100, 1000, '-1+1'),
      sub('e', 0, true, 100, 1000, 'Lan, Anh'),
    ]);
    const csv = buildClassroomReportCsv(report);
    expect(csv.charCodeAt(0)).toBe(0xfeff);
    expect(csv).toContain("'=HYPERLINK");
    expect(csv).toContain("'+cmd");
    expect(csv).toContain("'@evil");
    expect(csv).toContain("'-1+1");
    expect(csv).toContain('"Lan, Anh"');
  });
});
