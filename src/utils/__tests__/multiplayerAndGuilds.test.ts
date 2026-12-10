import { describe, expect, it } from 'vitest';
import {
  buildSeededMatchQuestions,
  computeSpeedMultiplier,
  COOP_SYNERGY_MULTIPLIER,
  generateRoomCode,
  isValidRoomCode,
  resolveCoopRound,
  resolvePvpRound,
} from '../realtimeRoom';
import {
  calculateNextGuildStreak,
  computeGuildBuffPercent,
  computeGuildBuffStatus,
  generateGuildInviteCode,
  getGuildTodayDate,
  getGuildWeekKey,
  hasCheckedInToday,
  resolveWeeklyGuildPoints,
  validateGuildContributePayload,
  validateGuildMotto,
  validateGuildName,
} from '../../server/studyGuilds';

describe('Đợt 10 · Phòng Đấu Realtime (1v1 & Co-op Boss)', () => {
  it('generateRoomCode sinh đúng 4 ký tự in hoa hợp lệ và không chứa O/0/I/1', () => {
    for (let i = 0; i < 150; i += 1) {
      const code = generateRoomCode();
      expect(code).toHaveLength(4);
      expect(code).toMatch(/^[A-HJ-NP-Z2-9]{4}$/);
      expect(code).not.toMatch(/[O0I1]/);
      expect(isValidRoomCode(code)).toBe(true);
    }
    expect(isValidRoomCode('O0I1')).toBe(false);
    expect(isValidRoomCode('AB')).toBe(false);
  });

  it('buildSeededMatchQuestions với cùng seed luôn trả về bộ 10 câu hỏi và thứ tự đáp án y hệt nhau', () => {
    const first = buildSeededMatchQuestions('A1-A2', 20261210, 10);
    const second = buildSeededMatchQuestions('A1-A2', 20261210, 10);
    const differentSeed = buildSeededMatchQuestions('A1-A2', 99887766, 10);

    expect(first).toHaveLength(10);
    expect(second).toEqual(first);
    expect(differentSeed).toHaveLength(10);
    expect(differentSeed.map((q) => q.question)).not.toEqual(
      first.map((q) => q.question)
    );

    // Kiểm tra mọi câu hỏi đều là Reading hoặc Listening hợp lệ với 4 đáp án
    for (const q of first) {
      expect(['reading', 'listening']).toContain(q.skill);
      expect(q.options.length).toBeGreaterThanOrEqual(2);
      expect(q.correctIndex).toBeGreaterThanOrEqual(0);
      expect(q.correctIndex).toBeLessThan(q.options.length);
    }
  });

  it('buildSeededMatchQuestions hỗ trợ đầy đủ cả 3 dải CEFR A1-A2, A2-B1 và B1-B2', () => {
    const a1 = buildSeededMatchQuestions('A1-A2', 42, 10);
    const a2 = buildSeededMatchQuestions('A2-B1', 42, 10);
    const b1 = buildSeededMatchQuestions('B1-B2', 42, 10);

    expect(a1).toHaveLength(10);
    expect(a2).toHaveLength(10);
    expect(b1).toHaveLength(10);
    expect(a1[0].cefrBand).toBe('A1-A2');
    expect(a2[0].cefrBand).toBe('A2-B1');
    expect(b1[0].cefrBand).toBe('B1-B2');
  });

  it('computeSpeedMultiplier trả về hệ số tốc độ trong khoảng [1.0, 1.35]', () => {
    expect(computeSpeedMultiplier(0, 12000)).toBe(1.35);
    expect(computeSpeedMultiplier(12000, 12000)).toBe(1.0);
    const mid = computeSpeedMultiplier(6000, 12000);
    expect(mid).toBeGreaterThan(1.1);
    expect(mid).toBeLessThan(1.25);
  });

  it('resolvePvpRound ưu tiên sát thương mạnh cho người trả lời đúng nhanh hơn và phản đòn nhẹ cho người chậm hơn', () => {
    const res = resolvePvpRound(
      { selectedIndex: 0, isCorrect: true, responseTimeMs: 2000 },
      { selectedIndex: 0, isCorrect: true, responseTimeMs: 9000 },
      40,
      40
    );

    expect(res.firstStriker).toBe('p1');
    expect(res.p1SpeedMultiplier).toBeGreaterThan(res.p2SpeedMultiplier);
    expect(res.damageToP2).toBeGreaterThan(res.damageToP1);
    expect(res.damageToP1).toBeGreaterThan(0);

    // Ngược lại khi P2 nhanh hơn
    const resP2Fast = resolvePvpRound(
      { selectedIndex: 1, isCorrect: true, responseTimeMs: 8500 },
      { selectedIndex: 1, isCorrect: true, responseTimeMs: 1800 },
      40,
      40
    );
    expect(resP2Fast.firstStriker).toBe('p2');
    expect(resP2Fast.damageToP1).toBeGreaterThan(resP2Fast.damageToP2);
  });

  it('resolvePvpRound xử lý đúng trường hợp 1 bên sai và cả 2 cùng sai', () => {
    const onlyP1 = resolvePvpRound(
      { selectedIndex: 2, isCorrect: true, responseTimeMs: 3000 },
      { selectedIndex: 1, isCorrect: false, responseTimeMs: 1500 },
      40,
      50
    );
    expect(onlyP1.firstStriker).toBe('p1');
    expect(onlyP1.damageToP2).toBeGreaterThan(40);
    expect(onlyP1.damageToP1).toBe(0);

    const bothWrong = resolvePvpRound(
      { selectedIndex: 0, isCorrect: false, responseTimeMs: 4000 },
      { selectedIndex: null, isCorrect: false, responseTimeMs: 12000 },
      40,
      40
    );
    expect(bothWrong.firstStriker).toBe('none');
    expect(bothWrong.damageToP1).toBe(0);
    expect(bothWrong.damageToP2).toBe(0);
  });

  it('resolveCoopRound kích hoạt Đòn Hợp Kích 1.6x và tăng sharedCombo khi cả 2 cùng đúng', () => {
    const res = resolveCoopRound(
      { selectedIndex: 0, isCorrect: true, responseTimeMs: 12000 },
      { selectedIndex: 0, isCorrect: true, responseTimeMs: 12000 },
      50,
      50,
      30,
      2
    );

    expect(res.isSynergyStrike).toBe(true);
    expect(res.synergyMultiplier).toBe(COOP_SYNERGY_MULTIPLIER);
    expect(res.nextSharedCombo).toBe(3);
    // 50 * 1.0 * 1.6 = 80 mỗi người => tổng 160 sát thương
    expect(res.p1Damage).toBe(80);
    expect(res.p2Damage).toBe(80);
    expect(res.totalDamageToBoss).toBe(160);
    expect(res.bossAoeTriggered).toBe(false);
    expect(res.bossDamageToP1).toBe(0);
    expect(res.bossDamageToP2).toBe(0);
  });

  it('resolveCoopRound reset combo khi 1 người sai và Boss phản đòn diện rộng khi cả 2 sai', () => {
    const oneWrong = resolveCoopRound(
      { selectedIndex: 0, isCorrect: true, responseTimeMs: 6000 },
      { selectedIndex: 3, isCorrect: false, responseTimeMs: 5000 },
      40,
      40,
      30,
      4
    );
    expect(oneWrong.isSynergyStrike).toBe(false);
    expect(oneWrong.nextSharedCombo).toBe(0);
    expect(oneWrong.totalDamageToBoss).toBeGreaterThan(0);
    expect(oneWrong.bossAoeTriggered).toBe(false);
    expect(oneWrong.bossDamageToP1).toBe(0);
    expect(oneWrong.bossDamageToP2).toBeGreaterThan(0);

    const bothWrong = resolveCoopRound(
      { selectedIndex: 2, isCorrect: false, responseTimeMs: 7000 },
      { selectedIndex: 1, isCorrect: false, responseTimeMs: 8000 },
      40,
      40,
      32,
      3
    );
    expect(bothWrong.isSynergyStrike).toBe(false);
    expect(bothWrong.nextSharedCombo).toBe(0);
    expect(bothWrong.totalDamageToBoss).toBe(0);
    expect(bothWrong.bossAoeTriggered).toBe(true);
    expect(bothWrong.bossDamageToP1).toBe(32);
    expect(bothWrong.bossDamageToP2).toBe(32);
  });
});

describe('Đợt 10 · Bang Hội Học Tập (Study Guilds)', () => {
  it('kiểm duyệt tên Bang (3..32 ký tự), khẩu hiệu (<= 80 ký tự) và sinh mã mời 6 ký tự không có O/0/I/1', () => {
    expect(validateGuildName('AB').valid).toBe(false);
    expect(validateGuildName('A'.repeat(33)).valid).toBe(false);
    expect(validateGuildName('   Hiệp Sĩ   IELTS  ').valid).toBe(true);
    expect(validateGuildName('   Hiệp Sĩ   IELTS  ').data).toBe(
      'Hiệp Sĩ IELTS'
    );

    expect(validateGuildMotto('').valid).toBe(true);
    expect(validateGuildMotto('Mỗi ngày 1 trận thắng!').valid).toBe(true);
    expect(validateGuildMotto('X'.repeat(81)).valid).toBe(false);

    for (let i = 0; i < 80; i += 1) {
      const invite = generateGuildInviteCode();
      expect(invite).toHaveLength(6);
      expect(invite).toMatch(/^[A-HJ-NP-Z2-9]{6}$/);
      expect(invite).not.toMatch(/[O0I1]/);
    }
  });

  it('tính Buff Bang Hội chính xác: +10% khi dưới 500 điểm và +15% từ 500 điểm trở lên', () => {
    expect(computeGuildBuffPercent(0)).toBe(10);
    expect(computeGuildBuffPercent(499)).toBe(10);
    expect(computeGuildBuffPercent(500)).toBe(15);
    expect(computeGuildBuffPercent(1250)).toBe(15);

    const statusLow = computeGuildBuffStatus(250);
    expect(statusLow.buffPercent).toBe(10);
    expect(statusLow.isEnhanced).toBe(false);
    expect(statusLow.pointsToNext).toBe(250);
    expect(statusLow.progressPercent).toBe(50);

    const statusHigh = computeGuildBuffStatus(620);
    expect(statusHigh.buffPercent).toBe(15);
    expect(statusHigh.isEnhanced).toBe(true);
    expect(statusHigh.pointsToNext).toBe(0);
    expect(statusHigh.progressPercent).toBe(100);
  });

  it('tự động reset weekly_points về 0 khi chuyển sang week_key mới', () => {
    const sameWeek = resolveWeeklyGuildPoints(420, '2026-W50', '2026-W50');
    expect(sameWeek).toEqual({
      weeklyPoints: 420,
      weekKey: '2026-W50',
      didReset: false,
    });

    const newWeek = resolveWeeklyGuildPoints(680, '2026-W50', '2026-W51');
    expect(newWeek).toEqual({
      weeklyPoints: 0,
      weekKey: '2026-W51',
      didReset: true,
    });
  });

  it('tính đúng guild_streak liên tiếp theo ngày UTC+7 và kiểm tra điểm danh 1 lần/ngày', () => {
    // Ngày đầu tiên
    const day1 = calculateNextGuildStreak(0, null, '2026-12-10');
    expect(day1).toEqual({ guildStreak: 1, lastActiveDate: '2026-12-10' });

    // Cùng ngày: giữ nguyên streak
    const sameDay = calculateNextGuildStreak(5, '2026-12-10', '2026-12-10');
    expect(sameDay).toEqual({ guildStreak: 5, lastActiveDate: '2026-12-10' });

    // Ngày kế tiếp liên tiếp: tăng +1
    const nextDay = calculateNextGuildStreak(5, '2026-12-10', '2026-12-11');
    expect(nextDay).toEqual({ guildStreak: 6, lastActiveDate: '2026-12-11' });

    // Bỏ lỡ >= 2 ngày: reset về 1
    const broken = calculateNextGuildStreak(9, '2026-12-08', '2026-12-11');
    expect(broken).toEqual({ guildStreak: 1, lastActiveDate: '2026-12-11' });

    // Kiểm tra múi giờ UTC+7 (2026-12-10T18:00:00Z => 2026-12-11 01:00 UTC+7)
    const utcEvening = new Date('2026-12-10T18:00:00Z');
    expect(getGuildTodayDate(utcEvening)).toBe('2026-12-11');
    expect(getGuildWeekKey(utcEvening)).toMatch(/^\d{4}-W\d{2}$/);

    // Kiểm tra điểm danh ngày
    expect(hasCheckedInToday('2026-12-11', '2026-12-11')).toBe(true);
    expect(hasCheckedInToday('2026-12-10', '2026-12-11')).toBe(false);
    expect(hasCheckedInToday(null, '2026-12-11')).toBe(false);
  });

  it('kiểm duyệt payload cống hiến điểm Bang Hội trong khoảng 1..100', () => {
    expect(
      validateGuildContributePayload({ syncCode: 'HERO12', points: 10 }).valid
    ).toBe(true);
    expect(
      validateGuildContributePayload({
        syncCode: 'HERO12',
        points: 20,
        isCheckin: true,
      }).valid
    ).toBe(true);
    expect(
      validateGuildContributePayload({ syncCode: 'HERO12', points: 0 }).valid
    ).toBe(false);
    expect(
      validateGuildContributePayload({ syncCode: 'HERO12', points: 101 }).valid
    ).toBe(false);
  });
});
