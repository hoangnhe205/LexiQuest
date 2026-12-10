import { describe, expect, it } from 'vitest';
import { ENCOUNTERS } from '../../data/gameData';
import {
  generateSyncCode,
  isValidSyncCode,
  MAX_CLOUD_SAVE_PAYLOAD_BYTES,
  normalizeSyncCode,
  SYNC_CODE_LENGTH,
  validateCloudSavePayloadSize,
} from '../../server/cloudSave';
import {
  claimGoalTrackDailyReward,
  claimGoalTrackMilestone,
  createGoalTrackState,
  ensureGoalTrackToday,
  getClaimableGoalMilestones,
  getGoalTrackDailySummary,
  GOAL_TRACK_DAILY_REWARD_GOLD,
  GOAL_TRACK_MILESTONE_REWARD,
  GOAL_TRACK_MILESTONES,
  GOAL_TRACK_TOTAL_DAYS,
  GOAL_TRACKS,
  normalizeGoalTrackState,
  recordGoalTrackActivity,
} from '../goalTrack';
import {
  aggregateBossRushAugments,
  BOSS_RUSH_AUGMENTS,
  BOSS_RUSH_BASE_IDS,
  BOSS_RUSH_FULL_REWARD,
  buildBossRushEncounters,
  calculateBossRushRewards,
  computeBossRushNextHp,
  rollBossRushAugmentChoices,
} from '../bossRush';

describe('Đợt 4 Endgame — Cloud Save syncCode & Payload Validation', () => {
  it('generateSyncCode luôn sinh mã 6 ký tự in hoa dễ đọc và không chứa O/0/I/1', () => {
    for (let i = 0; i < 200; i++) {
      const code = generateSyncCode();
      expect(code).toHaveLength(SYNC_CODE_LENGTH);
      expect(code).toMatch(/^[A-Z0-9]{6}$/);
      expect(code).not.toMatch(/[O0I1]/);
      expect(isValidSyncCode(code)).toBe(true);
    }
  });

  it('isValidSyncCode chuẩn hóa in hoa và từ chối mã sai định dạng hoặc chứa O/0/I/1', () => {
    expect(normalizeSyncCode('  k7m9p2 ')).toBe('K7M9P2');
    expect(isValidSyncCode('k7m9p2')).toBe(true);
    expect(isValidSyncCode('ABCDEF')).toBe(true);
    expect(isValidSyncCode('234567')).toBe(true);

    // Từ chối ký tự dễ nhầm O, 0, I, 1
    expect(isValidSyncCode('ABCOEF')).toBe(false);
    expect(isValidSyncCode('ABC0EF')).toBe(false);
    expect(isValidSyncCode('ABCIEF')).toBe(false);
    expect(isValidSyncCode('ABC1EF')).toBe(false);

    // Từ chối sai độ dài hoặc ký tự đặc biệt
    expect(isValidSyncCode('ABC23')).toBe(false);
    expect(isValidSyncCode('ABC2345')).toBe(false);
    expect(isValidSyncCode('ABC-23')).toBe(false);
    expect(isValidSyncCode('')).toBe(false);
  });

  it('validateCloudSavePayloadSize chấp nhận heroState hợp lệ và chặn payload vượt 512KB', () => {
    const okRes = validateCloudSavePayloadSize({ level: 5, gold: 120 });
    expect(okRes.valid).toBe(true);
    expect(okRes.byteLength).toBeGreaterThan(0);

    const invalidType = validateCloudSavePayloadSize(['not-an-object']);
    expect(invalidType.valid).toBe(false);

    const hugePayload = {
      blob: 'x'.repeat(MAX_CLOUD_SAVE_PAYLOAD_BYTES + 1024),
    };
    const tooLargeRes = validateCloudSavePayloadSize(hugePayload);
    expect(tooLargeRes.valid).toBe(false);
    expect(tooLargeRes.byteLength).toBeGreaterThan(MAX_CLOUD_SAVE_PAYLOAD_BYTES);
  });
});

describe('Đợt 4 Endgame — Lộ Trình Mục Tiêu 30 Ngày (Goal Track)', () => {
  it('khởi tạo đầy đủ 3 lộ trình mục tiêu và giữ tương thích ngược khi chuẩn hóa', () => {
    expect(Object.keys(GOAL_TRACKS)).toEqual(['toeic', 'ielts', 'it_interview']);

    const state = createGoalTrackState('ielts', '2026-12-01');
    expect(state.trackId).toBe('ielts');
    expect(state.startedAt).toBe('2026-12-01');
    expect(state.completedDays).toEqual([]);
    expect(state.dailyProgress).toEqual({
      date: '2026-12-01',
      battlesWon: 0,
      writingOrVoiceCount: 0,
      reviewOrAiDungeonCount: 0,
      claimed: false,
    });
    expect(normalizeGoalTrackState(null)).toBeNull();
    expect(normalizeGoalTrackState({ trackId: 'unknown' })).toBeNull();
  });

  it('cập nhật đúng tiến độ trong ngày và tự động reset khi sang ngày mới', () => {
    let state = createGoalTrackState('toeic', '2026-12-01');
    state = recordGoalTrackActivity(
      state,
      { battlesWon: 1, writingOrVoiceCount: 1 },
      '2026-12-01'
    )!;
    state = recordGoalTrackActivity(
      state,
      { battlesWon: 1, reviewOrAiDungeonCount: 1 },
      '2026-12-01'
    )!;

    expect(state.dailyProgress).toEqual({
      date: '2026-12-01',
      battlesWon: 2,
      writingOrVoiceCount: 1,
      reviewOrAiDungeonCount: 1,
      claimed: false,
    });

    // Sang ngày mới -> tự reset tiến độ ngày nhưng giữ trackId và startedAt
    const nextDay = ensureGoalTrackToday(state, '2026-12-02');
    expect(nextDay.dailyProgress).toEqual({
      date: '2026-12-02',
      battlesWon: 0,
      writingOrVoiceCount: 0,
      reviewOrAiDungeonCount: 0,
      claimed: false,
    });
    expect(nextDay.trackId).toBe('toeic');
    expect(nextDay.startedAt).toBe('2026-12-01');
  });

  it('chỉ cho nhận thưởng hôm nay (+80 Vàng) khi đủ 3/3 và mỗi ngày chỉ nhận đúng 1 lần', () => {
    let state = createGoalTrackState('it_interview', '2026-12-05');
    state = recordGoalTrackActivity(
      state,
      { battlesWon: 1, writingOrVoiceCount: 1 },
      '2026-12-05'
    )!;

    // Chưa đủ 3/3 -> không được nhận
    const earlyClaim = claimGoalTrackDailyReward(state, '2026-12-05');
    expect(earlyClaim.claimed).toBe(false);
    expect(earlyClaim.goldReward).toBe(0);

    // Hoàn thành đủ 3/3
    state = recordGoalTrackActivity(
      state,
      { battlesWon: 1, reviewOrAiDungeonCount: 1 },
      '2026-12-05'
    )!;
    const summary = getGoalTrackDailySummary(state, '2026-12-05');
    expect(summary.tasksCompleted).toBe(3);
    expect(summary.canClaimToday).toBe(true);

    const firstClaim = claimGoalTrackDailyReward(state, '2026-12-05');
    expect(firstClaim.claimed).toBe(true);
    expect(firstClaim.goldReward).toBe(GOAL_TRACK_DAILY_REWARD_GOLD);
    expect(firstClaim.nextState.dailyProgress.claimed).toBe(true);
    expect(firstClaim.nextState.completedDays).toEqual(['2026-12-05']);

    // Cố nhận lại cùng ngày -> bị chặn
    const duplicateClaim = claimGoalTrackDailyReward(
      firstClaim.nextState,
      '2026-12-05'
    );
    expect(duplicateClaim.claimed).toBe(false);
    expect(duplicateClaim.goldReward).toBe(0);
    expect(duplicateClaim.nextState.completedDays).toEqual(['2026-12-05']);
  });

  it('mở khóa và nhận đúng các mốc tuần 7 / 14 / 21 / 30 (+1 Cuộn Triệu Hồi & +5 Mảnh)', () => {
    const makeDays = (count: number) =>
      Array.from(
        { length: count },
        (_, i) => `2026-11-${String(i + 1).padStart(2, '0')}`
      );

    // Ngày 6: chưa mở mốc nào
    let state = {
      ...createGoalTrackState('toeic', '2026-11-01'),
      completedDays: makeDays(6),
    };
    expect(getClaimableGoalMilestones(state)).toEqual([]);
    expect(claimGoalTrackMilestone(state, 7).claimed).toBe(false);

    // Ngày 7: mở mốc 7
    state = { ...state, completedDays: makeDays(7) };
    expect(getClaimableGoalMilestones(state)).toEqual([7]);
    const claim7 = claimGoalTrackMilestone(state, 7);
    expect(claim7.claimed).toBe(true);
    expect(claim7.summonTicketsReward).toBe(
      GOAL_TRACK_MILESTONE_REWARD.summonTickets
    );
    expect(claim7.runeShardsReward).toBe(GOAL_TRACK_MILESTONE_REWARD.runeShards);
    expect(claim7.nextState.claimedMilestones).toEqual([7]);

    // Không thể nhận lại mốc 7
    expect(claimGoalTrackMilestone(claim7.nextState, 7).claimed).toBe(false);

    // Ngày 30: mở đồng thời các mốc 14, 21, 30 còn lại
    const day30State = {
      ...claim7.nextState,
      completedDays: makeDays(GOAL_TRACK_TOTAL_DAYS),
    };
    expect(getClaimableGoalMilestones(day30State)).toEqual([14, 21, 30]);
    expect(GOAL_TRACK_MILESTONES).toEqual([7, 14, 21, 30]);

    // Kiểm tra giới hạn tối đa 30 ngày trong completedDays
    const completedDay31 = recordGoalTrackActivity(
      day30State,
      { battlesWon: 2, writingOrVoiceCount: 1, reviewOrAiDungeonCount: 1 },
      '2026-12-10'
    )!;
    const claim31 = claimGoalTrackDailyReward(completedDay31, '2026-12-10');
    expect(claim31.claimed).toBe(true);
    expect(claim31.nextState.completedDays).toHaveLength(GOAL_TRACK_TOTAL_DAYS);
  });
});

describe('Đợt 4 Endgame — Boss Rush (Tử Chiến Thức Tỉnh)', () => {
  it('xây dựng đúng 3 Boss Thức Tỉnh từ 3 Boss cuối chương với HP +30% và ATK +20%', () => {
    const bosses = buildBossRushEncounters(ENCOUNTERS);
    expect(bosses).toHaveLength(3);

    BOSS_RUSH_BASE_IDS.forEach((baseId, idx) => {
      const base = ENCOUNTERS.find((n) => n.id === baseId)!;
      const awakened = bosses[idx];

      expect(awakened.id).toBe(`boss_rush_${idx + 1}`);
      expect(awakened.kind).toBe('boss');
      expect(awakened.nameVi.endsWith('(Thức Tỉnh)')).toBe(true);
      expect(awakened.maxHp).toBe(Math.round(base.maxHp * 1.3));
      expect(awakened.atk).toBe(Math.round(base.atk * 1.2));
      expect(awakened.sprite).toBe(base.sprite);
    });
  });

  it('bốc đúng 3 Bùa Chú không trùng lặp từ bể 6 Bùa Chú và loại trừ Bùa đã chọn', () => {
    expect(BOSS_RUSH_AUGMENTS).toHaveLength(6);

    const firstRoll = rollBossRushAugmentChoices([], 3);
    expect(firstRoll).toHaveLength(3);
    expect(new Set(firstRoll.map((a) => a.id)).size).toBe(3);

    const owned = [firstRoll[0].id];
    for (let i = 0; i < 30; i++) {
      const secondRoll = rollBossRushAugmentChoices(owned, 3);
      expect(secondRoll).toHaveLength(3);
      const ids = secondRoll.map((a) => a.id);
      expect(new Set(ids).size).toBe(3);
      expect(ids).not.toContain(owned[0]);
    }
  });

  it('cộng dồn chính xác hiệu ứng Bùa Chú chiến thuật và cơ chế giữ HP giữa trận', () => {
    const stacked = aggregateBossRushAugments([
      'grammar_blade',
      'chrono_lens',
      'obsidian_shield',
      'knowledge_leech',
      'crit_burst',
      'rune_spring',
    ]);

    expect(stacked.heavyAndVoiceDmgBonus).toBeCloseTo(0.25);
    expect(stacked.extraParryDodgeSec).toBe(3);
    expect(stacked.damageReductionPercent).toBeCloseTo(0.25);
    expect(stacked.healOnCorrectAnswer).toBe(12);
    expect(stacked.critRateBonus).toBeCloseTo(0.2);
    expect(stacked.instantHealPercent).toBeCloseTo(0.45);

    // Không tự hồi HP khi chọn Bùa Chú thường
    expect(computeBossRushNextHp(65, 200, 'grammar_blade')).toBe(65);
    // Hồi ngay 45% Max HP khi chọn Suối Nguồn Cổ Ngữ (65 + 90 = 155)
    expect(computeBossRushNextHp(65, 200, 'rune_spring')).toBe(155);
    // Không vượt quá Max HP
    expect(computeBossRushNextHp(180, 200, 'rune_spring')).toBe(200);
  });

  it('tính đúng thưởng phá đảo lần đầu trong ngày (100%), lặp lại (40%) và thưởng an ủi', () => {
    const firstFull = calculateBossRushRewards({
      bossesDefeated: 3,
      alreadyClaimedFullToday: false,
    });
    expect(firstFull.isFullClear).toBe(true);
    expect(firstFull.isFullDailyReward).toBe(true);
    expect(firstFull.gold).toBe(BOSS_RUSH_FULL_REWARD.gold);
    expect(firstFull.runeShards).toBe(BOSS_RUSH_FULL_REWARD.runeShards);
    expect(firstFull.summonTickets).toBe(BOSS_RUSH_FULL_REWARD.summonTickets);

    const repeatFull = calculateBossRushRewards({
      bossesDefeated: 3,
      alreadyClaimedFullToday: true,
    });
    expect(repeatFull.isFullClear).toBe(true);
    expect(repeatFull.isFullDailyReward).toBe(false);
    expect(repeatFull.gold).toBe(120);
    expect(repeatFull.runeShards).toBe(5);
    expect(repeatFull.summonTickets).toBe(1);

    const lossAtBoss1 = calculateBossRushRewards({
      bossesDefeated: 0,
      alreadyClaimedFullToday: false,
    });
    const lossAtBoss2 = calculateBossRushRewards({
      bossesDefeated: 1,
      alreadyClaimedFullToday: false,
    });
    const lossAtBoss3 = calculateBossRushRewards({
      bossesDefeated: 2,
      alreadyClaimedFullToday: false,
    });

    expect(lossAtBoss1.isFullClear).toBe(false);
    expect(lossAtBoss2.gold).toBeGreaterThan(lossAtBoss1.gold);
    expect(lossAtBoss3.gold).toBeGreaterThan(lossAtBoss2.gold);
    expect(lossAtBoss3.summonTickets).toBe(0);
  });
});
