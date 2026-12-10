import type { Request, Response } from 'express';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  generateDailyDungeonConfig,
  getUtcPlus7DateKey,
  getUtcPlus7WeekKey,
  handleSubmitDailyDungeon,
  handleSubmitTowerLeaderboard,
  validateDailyDungeonSubmission,
  validateTowerLeaderboardSubmission,
} from '../dailyDungeon';

function createMockResponse() {
  const json = vi.fn();
  const status = vi.fn().mockReturnValue({ json });
  const res = { status, json } as unknown as Response;
  return { res, status, json };
}

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
});

describe('Daily Dungeon deterministic generator (Mulberry32)', () => {
  it('cùng 1 ngày YYYY-MM-DD luôn sinh ra đúng 1 bộ seed, modifier và chỉ số quái/từ vựng giống hệt nhau', () => {
    const fixedNow = new Date('2026-12-10T08:00:00.000Z');
    const first = generateDailyDungeonConfig('2026-12-10', fixedNow);
    const second = generateDailyDungeonConfig('2026-12-10', fixedNow);

    expect(first.runDate).toBe('2026-12-10');
    expect(first.seed).toBe(second.seed);
    expect(first.modifier).toEqual(second.modifier);
    expect(first.monsterIndices).toEqual(second.monsterIndices);
    expect(first.vocabIndices).toEqual(second.vocabIndices);
    expect(first.monsterIndices.length).toBeGreaterThan(0);
    expect(first.vocabIndices.length).toBeGreaterThan(0);
  });

  it('2 ngày khác nhau sinh ra seed và cấu hình khác nhau', () => {
    const fixedNow = new Date('2026-12-10T08:00:00.000Z');
    const dayA = generateDailyDungeonConfig('2026-12-10', fixedNow);
    const dayB = generateDailyDungeonConfig('2026-12-11', fixedNow);

    expect(dayA.seed).not.toBe(dayB.seed);
    expect(dayA.monsterIndices).not.toEqual(dayB.monsterIndices);
    expect(dayA.vocabIndices).not.toEqual(dayB.vocabIndices);
  });

  it('tính đúng ngày và mã tuần theo múi giờ UTC+7', () => {
    // 17:30 UTC ngày 10/12 là 00:30 ngày 11/12 theo giờ Việt Nam (UTC+7)
    const crossMidnightUtc = new Date('2026-12-10T17:30:00.000Z');
    expect(getUtcPlus7DateKey(crossMidnightUtc)).toBe('2026-12-11');
    expect(getUtcPlus7WeekKey(crossMidnightUtc)).toMatch(/^\d{4}-W\d{2}$/);
  });
});

describe('validateDailyDungeonSubmission (anti-cheat)', () => {
  const validPayload = {
    playerId: 'hero_abc12345',
    playerName: 'HiepSiLexi',
    runDate: '2026-12-10',
    score: 24500,
    maxCombo: 9,
    clearTimeMs: 42000,
    loadoutSnapshot: { heroLevel: 7, equipped: [] },
  };

  it('chấp nhận payload hợp lệ và các giá trị biên (score 0..50000, clearTimeMs >= 8000)', () => {
    const ok1 = validateDailyDungeonSubmission(validPayload);
    expect(ok1.valid).toBe(true);
    expect(ok1.data?.score).toBe(24500);
    expect(ok1.data?.clearTimeMs).toBe(42000);

    const okBoundaryMin = validateDailyDungeonSubmission({
      ...validPayload,
      score: 0,
      clearTimeMs: 8000,
      playerName: 'A',
    });
    expect(okBoundaryMin.valid).toBe(true);

    const okBoundaryMax = validateDailyDungeonSubmission({
      ...validPayload,
      score: 50000,
      clearTimeMs: 8000,
      playerName: '123456789012345678901234', // 24 ký tự
    });
    expect(okBoundaryMax.valid).toBe(true);
  });

  it('chặn payload gian lận clearTimeMs < 8000', () => {
    expect(
      validateDailyDungeonSubmission({ ...validPayload, clearTimeMs: 7999 }).valid
    ).toBe(false);
    expect(
      validateDailyDungeonSubmission({ ...validPayload, clearTimeMs: 0 }).valid
    ).toBe(false);
    expect(
      validateDailyDungeonSubmission({ ...validPayload, clearTimeMs: -1500 }).valid
    ).toBe(false);
  });

  it('chặn payload gian lận score < 0 hoặc score > 50000', () => {
    expect(
      validateDailyDungeonSubmission({ ...validPayload, score: -1 }).valid
    ).toBe(false);
    expect(
      validateDailyDungeonSubmission({ ...validPayload, score: 50001 }).valid
    ).toBe(false);
    expect(
      validateDailyDungeonSubmission({ ...validPayload, score: Number.NaN }).valid
    ).toBe(false);
  });

  it('chặn playerName rỗng hoặc vượt quá 24 ký tự', () => {
    expect(
      validateDailyDungeonSubmission({ ...validPayload, playerName: '   ' }).valid
    ).toBe(false);
    expect(
      validateDailyDungeonSubmission({
        ...validPayload,
        playerName: 'TenNguoiChoiQuaDaiHonHaiMuoiBonKyTu',
      }).valid
    ).toBe(false);
  });
});

describe('validateTowerLeaderboardSubmission & 503 safe fallback', () => {
  it('chặn highestFloor < 1 và chấp nhận highestFloor >= 1', () => {
    expect(
      validateTowerLeaderboardSubmission({
        playerId: 'hero_abc12345',
        playerName: 'HiepSi',
        highestFloor: 0,
      }).valid
    ).toBe(false);

    expect(
      validateTowerLeaderboardSubmission({
        playerId: 'hero_abc12345',
        playerName: 'HiepSi',
        highestFloor: -3,
      }).valid
    ).toBe(false);

    const ok = validateTowerLeaderboardSubmission({
      playerId: 'hero_abc12345',
      playerName: 'HiepSi',
      highestFloor: 12,
      heroLevel: 9,
      loadoutSnapshot: { equipped: [] },
    });
    expect(ok.valid).toBe(true);
    expect(ok.data?.highestFloor).toBe(12);
  });

  it('trả về HTTP 503 an toàn khi thiếu SUPABASE_SERVICE_ROLE_KEY', async () => {
    vi.stubEnv('SUPABASE_SERVICE_ROLE_KEY', '');
    const today = getUtcPlus7DateKey();

    const dailyReq = {
      body: {
        playerId: 'hero_test_503',
        playerName: 'HiepSi',
        runDate: today,
        score: 15000,
        maxCombo: 6,
        clearTimeMs: 25000,
        loadoutSnapshot: {},
      },
    } as Request;
    const dailyRes = createMockResponse();
    await handleSubmitDailyDungeon(dailyReq, dailyRes.res);

    expect(dailyRes.status).toHaveBeenCalledWith(503);
    expect(dailyRes.json).toHaveBeenCalledWith(
      expect.objectContaining({
        error: expect.stringContaining('SUPABASE_SERVICE_ROLE_KEY'),
      })
    );

    const towerReq = {
      body: {
        playerId: 'hero_test_503',
        playerName: 'HiepSi',
        highestFloor: 5,
        heroLevel: 4,
        loadoutSnapshot: {},
      },
    } as Request;
    const towerRes = createMockResponse();
    await handleSubmitTowerLeaderboard(towerReq, towerRes.res);

    expect(towerRes.status).toHaveBeenCalledWith(503);
    expect(towerRes.json).toHaveBeenCalledWith(
      expect.objectContaining({
        error: expect.stringContaining('SUPABASE_SERVICE_ROLE_KEY'),
      })
    );
  });
});
