import type { Request, Response } from 'express';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  applyGlobalRaidAttack,
  buildNpcGhostsForRating,
  calculateNextPvpRating,
  createInitialGlobalRaidBossState,
  GLOBAL_RAID_MAX_HP,
  handleGlobalRaidAttack,
  handlePvpRegister,
  PVP_MIN_RATING,
  resetCommunityRateLimits,
  selectClosestPvpOpponents,
  validateCommunityDungeonPayload,
  validateGlobalRaidAttackPayload,
  validatePvpRegisterPayload,
  validatePvpResultPayload,
  type CommunityDungeonWordPayload,
  type PvpGhostRecord,
} from '../communitySystems';

function createMockResponse() {
  const json = vi.fn();
  const status = vi.fn().mockReturnValue({ json });
  const res = { status, json } as unknown as Response;
  return { res, status, json };
}

function createSampleWords(count: number): CommunityDungeonWordPayload[] {
  return Array.from({ length: count }, (_, idx) => ({
    word: `lexicon_${idx + 1}`,
    ipa: `/ˈlek.sɪ.kɒn/`,
    meaningVi: `Từ vựng mẫu số ${idx + 1}`,
    options: [
      `Từ vựng mẫu số ${idx + 1}`,
      'Phương án nhiễu A',
      'Phương án nhiễu B',
      'Phương án nhiễu C',
    ],
    correctIndex: 0,
    exampleEn: `This is example sentence number ${idx + 1}.`,
    exampleVi: `Đây là câu ví dụ số ${idx + 1}.`,
  }));
}

afterEach(() => {
  resetCommunityRateLimits();
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
});

describe('Async PvP: công thức Elo, kiểm duyệt chỉ số & ghép cặp Bóng Ma', () => {
  it('tính đúng điểm Elo PvP khi thắng (+25) và khi thua (-12)', () => {
    expect(calculateNextPvpRating(1000, true)).toBe(1025);
    expect(calculateNextPvpRating(1150, true)).toBe(1175);
    expect(calculateNextPvpRating(1000, false)).toBe(988);
    expect(calculateNextPvpRating(1200, false)).toBe(1188);
  });

  it('giữ sàn Elo ở mức 800, không bao giờ tụt dưới 800 khi thua liên tiếp', () => {
    expect(calculateNextPvpRating(805, false)).toBe(PVP_MIN_RATING);
    expect(calculateNextPvpRating(800, false)).toBe(PVP_MIN_RATING);
    expect(calculateNextPvpRating(750, false)).toBe(PVP_MIN_RATING);
  });

  it('chấp nhận payload đăng ký Bóng Ma hợp lệ (level 1-99, combatPower <= 5000) và chuẩn hóa heroClass', () => {
    const res = validatePvpRegisterPayload({
      syncCode: 'ab7k9m',
      playerName: 'HiepSiAnhSang',
      heroClass: 'wordweaver',
      level: 18,
      combatPower: 2450,
      snapshot: {
        setSummary: 'Bộ Long Ngữ Hắc Diện (4/4)',
        companionNameVi: 'Tiểu Long Mực',
        atk: 120,
        maxHp: 380,
      },
    });

    expect(res.valid).toBe(true);
    expect(res.data?.syncCode).toBe('AB7K9M');
    expect(res.data?.heroClass).toBe('arcanist');
    expect(res.data?.combatPower).toBe(2450);
  });

  it('chặn combatPower vượt quá 5000, <= 0 hoặc level ngoài khoảng 1–99', () => {
    const base = {
      syncCode: 'HERO22',
      playerName: 'TestKnight',
      heroClass: 'duelist',
      level: 10,
      combatPower: 1500,
      snapshot: {},
    };

    expect(validatePvpRegisterPayload({ ...base, combatPower: 5001 }).valid).toBe(false);
    expect(validatePvpRegisterPayload({ ...base, combatPower: 0 }).valid).toBe(false);
    expect(validatePvpRegisterPayload({ ...base, combatPower: -50 }).valid).toBe(false);
    expect(validatePvpRegisterPayload({ ...base, level: 0 }).valid).toBe(false);
    expect(validatePvpRegisterPayload({ ...base, level: 100 }).valid).toBe(false);
  });

  it('loại trừ chính người gọi, bổ sung đúng 3 Bóng Ma NPC khi thiếu người chơi thật và giới hạn tối đa 6 đối thủ gần Elo nhất', () => {
    const npcOnly = selectClosestPvpOpponents([], 'SELF01', 1100);
    expect(npcOnly).toHaveLength(3);
    expect(npcOnly.every((g) => g.isNpc === true)).toBe(true);

    const realPool: PvpGhostRecord[] = [
      {
        syncCode: 'SELF01',
        playerName: 'ChinhToi',
        heroClass: 'duelist',
        level: 12,
        combatPower: 1200,
        rating: 1100,
        wins: 5,
        losses: 2,
        snapshot: {},
        updatedAt: '2026-12-10T00:00:00.000Z',
      },
      ...[900, 1020, 1090, 1110, 1140, 1250, 1600, 1900].map((rating, idx) => ({
        syncCode: `PLR00${idx}`,
        playerName: `Player_${idx}`,
        heroClass: 'scholar' as const,
        level: 10,
        combatPower: 1100,
        rating,
        wins: 4,
        losses: 2,
        snapshot: {},
        updatedAt: '2026-12-10T00:00:00.000Z',
      })),
    ];

    const matched = selectClosestPvpOpponents(realPool, 'SELF01', 1100);
    expect(matched).toHaveLength(6);
    expect(matched.some((g) => g.syncCode === 'SELF01')).toBe(false);
    expect(matched[0].rating).toBe(1110);
    expect(matched[1].rating).toBe(1090);

    // Đảm bảo NPC được sinh theo mốc Elo không bao giờ dưới 800
    const lowEloNpcs = buildNpcGhostsForRating(800);
    expect(lowEloNpcs).toHaveLength(3);
    expect(lowEloNpcs.every((n) => n.rating >= PVP_MIN_RATING)).toBe(true);
  });

  it('chặn payload kết quả PvP tự đấu với chính mình hoặc turnsUsed không hợp lệ', () => {
    expect(
      validatePvpResultPayload({
        syncCode: 'AAA111',
        opponentCode: 'AAA111',
        won: true,
        turnsUsed: 6,
      }).valid
    ).toBe(false);

    expect(
      validatePvpResultPayload({
        syncCode: 'AAA111',
        opponentCode: 'BBB222',
        won: true,
        turnsUsed: 0,
      }).valid
    ).toBe(false);

    expect(
      validatePvpResultPayload({
        syncCode: 'AAA111',
        opponentCode: 'BBB222',
        won: true,
        turnsUsed: 8,
      }).valid
    ).toBe(true);
  });
});

describe('Chợ Hầm Ngục Cộng Đồng: kiểm duyệt dữ liệu chia sẻ', () => {
  const validDungeonPayload = {
    authorName: 'HiepSiNgonTu',
    dungeonTitle: 'Hầm Ngục Phỏng Vấn Frontend',
    bossName: 'Quỷ Dữ Async/Await',
    difficulty: 'medium',
    words: createSampleWords(8),
  };

  it('chấp nhận Hầm Ngục Cộng Đồng hợp lệ với 6..12 từ đầy đủ word, meaningVi, options[4], correctIndex', () => {
    const ok8 = validateCommunityDungeonPayload(validDungeonPayload);
    expect(ok8.valid).toBe(true);
    expect(ok8.data?.words).toHaveLength(8);

    const ok6 = validateCommunityDungeonPayload({
      ...validDungeonPayload,
      words: createSampleWords(6),
    });
    expect(ok6.valid).toBe(true);

    const ok12 = validateCommunityDungeonPayload({
      ...validDungeonPayload,
      words: createSampleWords(12),
    });
    expect(ok12.valid).toBe(true);
  });

  it('chặn Hầm Ngục bị thiếu từ (< 6 từ) hoặc vượt quá 12 từ', () => {
    const tooFew = validateCommunityDungeonPayload({
      ...validDungeonPayload,
      words: createSampleWords(5),
    });
    expect(tooFew.valid).toBe(false);

    const tooMany = validateCommunityDungeonPayload({
      ...validDungeonPayload,
      words: createSampleWords(13),
    });
    expect(tooMany.valid).toBe(false);
  });

  it('chặn khi sai số lượng đáp án options (không đủ 4) hoặc correctIndex ngoài 0..3', () => {
    const badOptionsWords = createSampleWords(6).map((w, i) =>
      i === 2 ? { ...w, options: ['Chỉ có 2 đáp án', 'Đáp án 2'] } : w
    );
    expect(
      validateCommunityDungeonPayload({
        ...validDungeonPayload,
        words: badOptionsWords,
      }).valid
    ).toBe(false);

    const badIndexWords = createSampleWords(6).map((w, i) =>
      i === 1 ? { ...w, correctIndex: 4 } : w
    );
    expect(
      validateCommunityDungeonPayload({
        ...validDungeonPayload,
        words: badIndexWords,
      }).valid
    ).toBe(false);
  });

  it('chặn khi tiêu đề Hầm Ngục (dungeonTitle) rỗng hoặc tên Boss rỗng', () => {
    expect(
      validateCommunityDungeonPayload({
        ...validDungeonPayload,
        dungeonTitle: '   ',
      }).valid
    ).toBe(false);

    expect(
      validateCommunityDungeonPayload({
        ...validDungeonPayload,
        bossName: '',
      }).valid
    ).toBe(false);
  });
});

describe('Global Raid World Boss: trừ máu an toàn & Bảng Vàng Top 10', () => {
  it('chặn sát thương Global Raid ngoài phạm vi 1..15000', () => {
    const base = {
      playerName: 'RaidKnight',
      syncCode: 'RAID01',
      damageDealt: 4500,
    };

    expect(validateGlobalRaidAttackPayload(base).valid).toBe(true);
    expect(validateGlobalRaidAttackPayload({ ...base, damageDealt: 0 }).valid).toBe(false);
    expect(validateGlobalRaidAttackPayload({ ...base, damageDealt: -200 }).valid).toBe(
      false
    );
    expect(validateGlobalRaidAttackPayload({ ...base, damageDealt: 15001 }).valid).toBe(
      false
    );
  });

  it('trừ máu current_hp dừng chính xác ở 0 và không bao giờ xuống âm', () => {
    const initial = createInitialGlobalRaidBossState('2026-W50');
    expect(initial.maxHp).toBe(GLOBAL_RAID_MAX_HP);

    const lowHpBoss = { ...initial, currentHp: 3200 };
    const { nextState } = applyGlobalRaidAttack(lowHpBoss, {
      playerName: 'Finisher',
      syncCode: 'FIN001',
      damageDealt: 9500,
    });

    expect(nextState.currentHp).toBe(0);

    // Đánh thêm lần nữa khi HP đã bằng 0 vẫn giữ ở 0
    const afterZero = applyGlobalRaidAttack(nextState, {
      playerName: 'Finisher',
      syncCode: 'FIN001',
      damageDealt: 5000,
    });
    expect(afterZero.nextState.currentHp).toBe(0);
  });

  it('cộng dồn đúng sát thương khi cùng một người chơi đánh nhiều lần mà không tăng trùng participantsCount', () => {
    let boss = createInitialGlobalRaidBossState('2026-W50');

    const first = applyGlobalRaidAttack(boss, {
      playerName: 'KiemSiA',
      syncCode: 'USER01',
      damageDealt: 4200,
    });
    boss = first.nextState;
    expect(boss.participantsCount).toBe(1);
    expect(first.playerTotalDamage).toBe(4200);
    expect(boss.topContributors).toHaveLength(1);
    expect(boss.topContributors[0].attacksCount).toBe(1);

    const second = applyGlobalRaidAttack(boss, {
      playerName: 'KiemSiA',
      syncCode: 'USER01',
      damageDealt: 6300,
    });
    boss = second.nextState;
    expect(boss.participantsCount).toBe(1);
    expect(second.playerTotalDamage).toBe(10500);
    expect(boss.topContributors).toHaveLength(1);
    expect(boss.topContributors[0].totalDamage).toBe(10500);
    expect(boss.topContributors[0].attacksCount).toBe(2);
    expect(boss.currentHp).toBe(GLOBAL_RAID_MAX_HP - 10500);
  });

  it('sắp xếp giảm dần theo totalDamage và giữ chính xác Top 10 top_contributors khi có 12 người chơi', () => {
    let boss = createInitialGlobalRaidBossState('2026-W50');

    const players = [
      { code: 'P001', dmg: 3000 },
      { code: 'P002', dmg: 12000 },
      { code: 'P003', dmg: 7500 },
      { code: 'P004', dmg: 1500 },
      { code: 'P005', dmg: 9800 },
      { code: 'P006', dmg: 4400 },
      { code: 'P007', dmg: 11200 },
      { code: 'P008', dmg: 6100 },
      { code: 'P009', dmg: 8900 },
      { code: 'P010', dmg: 5200 },
      { code: 'P011', dmg: 14000 },
      { code: 'P012', dmg: 2200 },
    ];

    for (const p of players) {
      const res = applyGlobalRaidAttack(boss, {
        playerName: `Hero_${p.code}`,
        syncCode: p.code,
        damageDealt: p.dmg,
      });
      boss = res.nextState;
    }

    // P001 đánh thêm một lượt 13000 -> tổng 16000 phải vươn lên Top 1!
    const comeback = applyGlobalRaidAttack(boss, {
      playerName: 'Hero_P001',
      syncCode: 'P001',
      damageDealt: 13000,
    });
    boss = comeback.nextState;

    expect(boss.participantsCount).toBe(12);
    expect(boss.topContributors).toHaveLength(10);
    expect(boss.topContributors[0].syncCode).toBe('P001');
    expect(boss.topContributors[0].totalDamage).toBe(16000);
    expect(boss.topContributors[1].syncCode).toBe('P011');
    expect(boss.topContributors[1].totalDamage).toBe(14000);

    // Đảm bảo thứ tự giảm dần nghiêm ngặt
    for (let i = 1; i < boss.topContributors.length; i += 1) {
      expect(boss.topContributors[i - 1].totalDamage).toBeGreaterThanOrEqual(
        boss.topContributors[i].totalDamage
      );
    }

    // Hai người sát thương thấp nhất (P004: 1500, P012: 2200) không còn nằm trong Top 10
    expect(boss.topContributors.some((c) => c.syncCode === 'P004')).toBe(false);
    expect(boss.topContributors.some((c) => c.syncCode === 'P012')).toBe(false);
  });

  it('trả về HTTP 503 an toàn khi thiếu SUPABASE_SERVICE_ROLE_KEY cho endpoint ghi dữ liệu', async () => {
    vi.stubEnv('SUPABASE_SERVICE_ROLE_KEY', '');

    const { res: resPvp, status: statusPvp } = createMockResponse();
    await handlePvpRegister(
      {
        body: {
          syncCode: 'TEST01',
          playerName: 'HeroTest',
          heroClass: 'duelist',
          level: 5,
          combatPower: 800,
          snapshot: {},
        },
      } as Request,
      resPvp
    );
    expect(statusPvp).toHaveBeenCalledWith(503);

    const { res: resRaid, status: statusRaid } = createMockResponse();
    await handleGlobalRaidAttack(
      {
        body: {
          playerName: 'HeroTest',
          syncCode: 'TEST01',
          damageDealt: 2500,
        },
      } as Request,
      resRaid
    );
    expect(statusRaid).toHaveBeenCalledWith(503);
  });
});
