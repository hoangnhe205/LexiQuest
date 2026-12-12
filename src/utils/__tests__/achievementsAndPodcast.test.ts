import { describe, expect, it } from 'vitest';
import { GACHA_CATALOG_300 } from '../../data/gachaCatalog300';
import { INITIAL_HERO_STATE } from '../../data/gameData';
import type { CursedWord, HeroSaveState, LexiconEntry } from '../../types/game';
import {
  ACHIEVEMENT_CATEGORIES,
  ACHIEVEMENTS_CATALOG,
  claimAchievementReward,
  claimAllAchievementRewards,
  evaluateAchievements,
  MAX_EQUIPPED_BADGES,
  toggleEquippedBadge,
  type AchievementCategory,
} from '../achievements';
import {
  buildPodcastPlaylist,
  FALLBACK_CEFR_TRACKS,
  isFallbackPlaylist,
} from '../podcastPlaylist';
import {
  ACHIEVEMENTS,
  countGoldMasteryWords,
} from '../companionsAndAchievements';

function createHero(overrides: Partial<HeroSaveState> = {}): HeroSaveState {
  return {
    ...INITIAL_HERO_STATE,
    telemetry: {
      ...INITIAL_HERO_STATE.telemetry,
      listening: { ...INITIAL_HERO_STATE.telemetry.listening },
      reading: { ...INITIAL_HERO_STATE.telemetry.reading },
      writing: { ...INITIAL_HERO_STATE.telemetry.writing },
      speaking: { correct: 0, total: 0 },
      writingHistory: [],
      ...(overrides.telemetry ?? {}),
    },
    clearedNodeIds: [...(overrides.clearedNodeIds ?? [])],
    lexicon: { ...(overrides.lexicon ?? {}) },
    cursedQueue: [...(overrides.cursedQueue ?? [])],
    discoveredItemIds: [...(overrides.discoveredItemIds ?? [])],
    ownedCompanions: [...(overrides.ownedCompanions ?? [])],
    collectedDiaryIds: [...(overrides.collectedDiaryIds ?? [])],
    unlockedEndings: [...(overrides.unlockedEndings ?? [])],
    unlockedAchievementIds: [...(overrides.unlockedAchievementIds ?? [])],
    claimedAchievementIds: [...(overrides.claimedAchievementIds ?? [])],
    equippedBadgeIds: [...(overrides.equippedBadgeIds ?? [])],
    ...overrides,
  };
}

function makeLexiconEntry(
  word: string,
  correctCount: number,
  wrongCount: number,
  lastSeenAt = 1000
): LexiconEntry {
  return {
    word,
    phonetic: `/${word}/`,
    meaningVi: `Nghĩa của ${word}`,
    exampleEn: `This is an example with ${word}.`,
    chapterId: 'meadow',
    monsterSourceVi: 'Slime Thảo Nguyên',
    correctCount,
    wrongCount,
    lastSeenAt,
  };
}

function makeCursedWord(id: string, word: string): CursedWord {
  return {
    id,
    word,
    meaningVi: `Nghĩa nguyền ${word}`,
    chapterId: 'meadow',
    addedAt: Date.now(),
    challenge: {
      id: `ch_${id}`,
      skill: 'reading',
      focusWord: word,
      focusPhonetic: `/${word}/`,
      focusMeaningVi: `Nghĩa nguyền ${word}`,
      exampleEn: `Purify the word ${word} quickly.`,
      passage: `Purify the word ${word} quickly.`,
      clueSubstring: word,
      question: `What does ${word} mean?`,
      options: ['A', 'B', 'C', 'D'],
      correctIndex: 0,
      explanationVi: 'Giải thích',
    },
  };
}

describe('Hệ thống 25 Thành Tựu & Huy Hiệu (src/utils/achievements.ts)', () => {
  it('1. ACHIEVEMENTS_CATALOG có đúng 25 thành tựu, id duy nhất và chia đều 5 nhóm × 5 mốc', () => {
    expect(ACHIEVEMENTS_CATALOG).toHaveLength(25);

    const uniqueIds = new Set(ACHIEVEMENTS_CATALOG.map((a) => a.id));
    expect(uniqueIds.size).toBe(25);

    const counts: Record<AchievementCategory, number> = {
      campaign: 0,
      skills: 0,
      collection: 0,
      endgame: 0,
      community: 0,
    };
    for (const ach of ACHIEVEMENTS_CATALOG) {
      counts[ach.category] += 1;
      expect(ach.titleVi.trim().length).toBeGreaterThan(0);
      expect(ach.descriptionVi.trim().length).toBeGreaterThan(0);
      expect(ach.badgeIcon.trim().length).toBeGreaterThan(0);
      expect(ach.badgeColor.trim().length).toBeGreaterThan(0);
      const totalRewardVal =
        (ach.reward.gold ?? 0) +
        (ach.reward.runeShards ?? 0) +
        (ach.reward.summonTickets ?? 0);
      expect(totalRewardVal).toBeGreaterThan(0);
    }

    expect(ACHIEVEMENT_CATEGORIES).toHaveLength(5);
    expect(counts).toEqual({
      campaign: 5,
      skills: 5,
      collection: 5,
      endgame: 5,
      community: 5,
    });
  });

  it('2. evaluateAchievements mở khóa chính xác nhóm Chiến Dịch (thắng trận, qua chương, 9 nhật ký, 3 kết cục)', () => {
    const hero = createHero({
      clearedNodeIds: ['meadow-stage-36', 'clockwork-stage-36'],
      collectedDiaryIds: [
        'diary_meadow_1',
        'diary_meadow_2',
        'diary_meadow_3',
        'diary_clockwork_1',
        'diary_clockwork_2',
        'diary_clockwork_3',
        'diary_citadel_1',
        'diary_citadel_2',
        'diary_citadel_3',
      ],
      unlockedEndings: ['light', 'order', 'secret'],
      telemetry: {
        ...INITIAL_HERO_STATE.telemetry,
        battlesWon: 12,
      },
    });

    const evalRes = evaluateAchievements(hero);
    expect(evalRes.newlyUnlockedIds).toEqual(
      expect.arrayContaining([
        'camp_first_victory',
        'camp_chapter_1',
        'camp_chapter_2',
        'camp_diaries_9',
        'camp_endings_3',
      ])
    );
    expect(evalRes.progressById.camp_diaries_9.current).toBe(9);
    expect(evalRes.progressById.camp_endings_3.current).toBe(3);
  });

  it('3. evaluateAchievements mở khóa chính xác nhóm Sưu Tầm (30/100/200 món, 4 linh thú, 50 từ vựng)', () => {
    const discovered200 = GACHA_CATALOG_300.slice(0, 200).map((item) => item.id);
    const lexicon50: Record<string, LexiconEntry> = {};
    for (let i = 0; i < 50; i += 1) {
      lexicon50[`word_${i}`] = makeLexiconEntry(`word_${i}`, 2, 0);
    }

    const hero = createHero({
      discoveredItemIds: discovered200,
      ownedCompanions: ['ink_drake', 'chrono_owl', 'lexi_fox', 'azure_slime'],
      lexicon: lexicon50,
    });

    const evalRes = evaluateAchievements(hero);
    expect(evalRes.newlyUnlockedIds).toEqual(
      expect.arrayContaining([
        'col_lexicon_50',
        'col_items_30',
        'col_items_100',
        'col_items_200',
        'col_companions_4',
      ])
    );
    expect(evalRes.progressById.col_items_200.current).toBeGreaterThanOrEqual(200);
  });

  it('4. evaluateAchievements mở khóa chính xác nhóm Endgame & Cộng Đồng (Tháp, Boss Rush, Lộ Trình, PvP, Raid)', () => {
    const hero = createHero({
      towerBestFloor: 12,
      bossRushBestClears: 5,
      unwrittenIslandsCleared: 6,
      goalTrack: {
        trackId: 'ielts',
        startedAt: '2026-12-01',
        completedDays: [
          '2026-12-01',
          '2026-12-02',
          '2026-12-03',
          '2026-12-04',
          '2026-12-05',
          '2026-12-06',
          '2026-12-07',
        ],
        dailyProgress: {
          date: '2026-12-07',
          battlesWon: 1,
          writingOrVoiceCount: 1,
          reviewOrAiDungeonCount: 1,
          claimed: true,
        },
        claimedMilestones: [7],
      },
      pvpWins: 11,
      pvpRating: 1250,
      raidContributedWeeks: {
        '2026-W47': 1200,
        '2026-W48': 2400,
        '2026-W49': 1800,
        '2026-W50': 3100,
      },
    });

    const evalRes = evaluateAchievements(hero);
    expect(evalRes.newlyUnlockedIds).toEqual(
      expect.arrayContaining([
        'end_tower_10',
        'end_boss_rush_1',
        'end_boss_rush_5',
        'end_goal_track_7',
        'end_unwritten_5',
        'com_pvp_win_1',
        'com_pvp_win_10',
        'com_pvp_rating_1200',
        'com_raid_week_1',
        'com_raid_week_4',
      ])
    );
  });

  it('5. evaluateAchievements không báo lại thành tựu đã nằm sẵn trong unlockedAchievementIds', () => {
    const hero = createHero({
      telemetry: {
        ...INITIAL_HERO_STATE.telemetry,
        battlesWon: 5,
      },
      unlockedAchievementIds: ['camp_first_victory'],
    });

    const evalRes = evaluateAchievements(hero);
    expect(evalRes.newlyUnlockedIds).not.toContain('camp_first_victory');
    expect(evalRes.unlockedIds).toContain('camp_first_victory');
    expect(evalRes.claimableIds).toContain('camp_first_victory');
  });

  it('6. claimAchievementReward cộng đúng Vàng, Mảnh Cổ Ngữ, Cuộn Triệu Hồi và chặn nhận lần 2', () => {
    const hero = createHero({
      gold: 100,
      runeShards: 5,
      summonTickets: 2,
      clearedNodeIds: ['meadow-stage-36'],
    });

    // Nhận lần 1: thành công (+140 Vàng, +4 Mảnh, +1 Cuộn Triệu Hồi)
    const first = claimAchievementReward(hero, 'camp_chapter_1');
    expect(first.claimed).toBe(true);
    expect(first.reward).toEqual({ gold: 140, runeShards: 4, summonTickets: 1 });
    expect(first.hero.gold).toBe(240);
    expect(first.hero.runeShards).toBe(9);
    expect(first.hero.summonTickets).toBe(3);
    expect(first.hero.claimedAchievementIds).toContain('camp_chapter_1');

    // Nhận lần 2: bị chặn
    const second = claimAchievementReward(first.hero, 'camp_chapter_1');
    expect(second.claimed).toBe(false);
    expect(second.reason).toBe('already_claimed');
    expect(second.hero.gold).toBe(240);
    expect(second.hero.runeShards).toBe(9);
    expect(second.hero.summonTickets).toBe(3);

    // Thành tựu chưa mở khóa: bị chặn
    const locked = claimAchievementReward(first.hero, 'camp_endings_3');
    expect(locked.claimed).toBe(false);
    expect(locked.reason).toBe('locked');
  });

  it('7. claimAllAchievementRewards nhận trọn bộ mọi mốc đủ điều kiện và không phát trùng khi gọi lại', () => {
    const hero = createHero({
      gold: 50,
      runeShards: 0,
      summonTickets: 0,
      telemetry: {
        ...INITIAL_HERO_STATE.telemetry,
        battlesWon: 1,
      },
      pvpWins: 1,
    });

    const batch1 = claimAllAchievementRewards(hero);
    expect(batch1.claimedIds).toEqual(
      expect.arrayContaining(['camp_first_victory', 'com_pvp_win_1'])
    );
    expect(batch1.totalReward.gold).toBe(60 + 120);
    expect(batch1.totalReward.runeShards).toBe(2 + 3);
    expect(batch1.hero.gold).toBe(50 + 180);
    expect(batch1.hero.runeShards).toBe(5);

    const batch2 = claimAllAchievementRewards(batch1.hero);
    expect(batch2.claimedIds).toHaveLength(0);
    expect(batch2.totalReward).toEqual({ gold: 0, runeShards: 0, summonTickets: 0 });
  });

  it('8. toggleEquippedBadge chặn gắn thành tựu chưa mở khóa và giới hạn tối đa 3 huy hiệu', () => {
    const baseHero = createHero({
      unlockedAchievementIds: [
        'camp_first_victory',
        'camp_chapter_1',
        'camp_chapter_2',
        'com_pvp_win_1',
      ],
    });

    // Chặn gắn thành tựu chưa mở khóa
    const lockedAttempt = toggleEquippedBadge(baseHero, 'camp_endings_3');
    expect(lockedAttempt.changed).toBe(false);
    expect(lockedAttempt.reason).toBe('locked');

    // Gắn đủ 3 huy hiệu hợp lệ
    const r1 = toggleEquippedBadge(baseHero, 'camp_first_victory');
    const r2 = toggleEquippedBadge(r1.hero, 'camp_chapter_1');
    const r3 = toggleEquippedBadge(r2.hero, 'camp_chapter_2');
    expect(r3.changed).toBe(true);
    expect(r3.hero.equippedBadgeIds).toHaveLength(MAX_EQUIPPED_BADGES);

    // Gắn huy hiệu thứ 4 phải bị chặn
    const r4 = toggleEquippedBadge(r3.hero, 'com_pvp_win_1');
    expect(r4.changed).toBe(false);
    expect(r4.reason).toBe('limit_reached');
    expect(r4.hero.equippedBadgeIds).toHaveLength(3);

    // Tháo 1 huy hiệu ra rồi gắn huy hiệu thứ 4 thành công
    const unpinned = toggleEquippedBadge(r3.hero, 'camp_chapter_1');
    expect(unpinned.changed).toBe(true);
    expect(unpinned.equipped).toBe(false);
    expect(unpinned.hero.equippedBadgeIds).toEqual([
      'camp_first_victory',
      'camp_chapter_2',
    ]);

    const repinned = toggleEquippedBadge(unpinned.hero, 'com_pvp_win_1');
    expect(repinned.changed).toBe(true);
    expect(repinned.hero.equippedBadgeIds).toEqual([
      'camp_first_victory',
      'camp_chapter_2',
      'com_pvp_win_1',
    ]);
  });
});

describe('Trình Tạo Danh Sách Phát Nghe Rảnh Tay (src/utils/podcastPlaylist.ts)', () => {
  it('9. buildPodcastPlaylist nguồn "cursed" gom đúng từ bị nguyền và khử trùng lặp không phân biệt hoa thường', () => {
    const hero = createHero({
      cursedQueue: [
        makeCursedWord('c1', 'Resilient'),
        makeCursedWord('c2', 'resilient'),
        makeCursedWord('c3', 'Itinerary'),
      ],
    });

    const playlist = buildPodcastPlaylist(hero, 'cursed');
    expect(isFallbackPlaylist(playlist)).toBe(false);
    expect(playlist.map((t) => t.word)).toEqual(['Resilient', 'Itinerary']);
    expect(playlist[0].phonetic).toBe('/Resilient/');
  });

  it('10. buildPodcastPlaylist nguồn "weakest" sắp xếp ưu tiên từ có tỷ lệ sai cao nhất', () => {
    const hero = createHero({
      lexicon: {
        apple: makeLexiconEntry('apple', 10, 0, 3000),
        negotiate: makeLexiconEntry('negotiate', 1, 4, 2000), // 80% sai
        clarify: makeLexiconEntry('clarify', 2, 2, 2500), // 50% sai
      },
    });

    const playlist = buildPodcastPlaylist(hero, 'weakest');
    expect(isFallbackPlaylist(playlist)).toBe(false);
    expect(playlist.map((t) => t.word)).toEqual(['negotiate', 'clarify']);
  });

  it('11. buildPodcastPlaylist nguồn "lexicon" trả về toàn bộ từ và khử trùng lặp', () => {
    const hero = createHero({
      lexicon: {
        alpha: makeLexiconEntry('Alpha', 3, 0, 100),
        alpha_dup: makeLexiconEntry('alpha', 1, 0, 200),
        beta: makeLexiconEntry('Beta', 2, 1, 300),
      },
    });

    const playlist = buildPodcastPlaylist(hero, 'lexicon');
    expect(isFallbackPlaylist(playlist)).toBe(false);
    expect(playlist).toHaveLength(2);
    expect(playlist.map((t) => t.word.toLowerCase())).toEqual(['beta', 'alpha']);
  });

  it('12. buildPodcastPlaylist nguồn "custom_dungeons" gom và khử trùng lặp từ nhiều Hầm Ngục AI', () => {
    const hero = createHero();
    const mockDungeons = [
      {
        id: 'd1',
        dungeonTitle: 'IT Interview',
        words: [
          {
            word: 'Latency',
            ipa: '/ˈleɪ.tən.si/',
            meaningVi: 'Độ trễ',
            exampleEn: 'Low latency improves gameplay.',
            exampleVi: 'Độ trễ thấp cải thiện trải nghiệm chơi.',
          },
          {
            word: 'Throughput',
            ipa: '/ˈθruː.pʊt/',
            meaningVi: 'Thông lượng',
            exampleEn: 'We increased server throughput.',
          },
        ],
      },
      {
        id: 'd2',
        dungeonTitle: 'Backend Deep Dive',
        words: [
          {
            word: 'latency',
            ipa: '/ˈleɪ.tən.si/',
            meaningVi: 'Độ trễ mạng',
            exampleEn: 'Duplicate word should be skipped.',
          },
          {
            word: 'Cache',
            ipa: '/kæʃ/',
            meaningVi: 'Bộ nhớ đệm',
            exampleEn: 'TTS uses an LRU cache.',
          },
        ],
      },
    ];

    const playlist = buildPodcastPlaylist(hero, 'custom_dungeons', mockDungeons);
    expect(isFallbackPlaylist(playlist)).toBe(false);
    expect(playlist.map((t) => t.word)).toEqual(['Latency', 'Throughput', 'Cache']);
    expect(playlist[0].exampleVi).toBe('Độ trễ thấp cải thiện trải nghiệm chơi.');
  });

  it('13. buildPodcastPlaylist trả về đúng 10 từ mẫu CEFR dự phòng khi kho từ rỗng', () => {
    const emptyHero = createHero({
      lexicon: {},
      cursedQueue: [],
    });

    const cursedFallback = buildPodcastPlaylist(emptyHero, 'cursed');
    const weakestFallback = buildPodcastPlaylist(emptyHero, 'weakest');
    const lexiconFallback = buildPodcastPlaylist(emptyHero, 'lexicon');
    const customFallback = buildPodcastPlaylist(emptyHero, 'custom_dungeons', []);

    for (const list of [
      cursedFallback,
      weakestFallback,
      lexiconFallback,
      customFallback,
    ]) {
      expect(list).toHaveLength(10);
      expect(list).toHaveLength(FALLBACK_CEFR_TRACKS.length);
      expect(isFallbackPlaylist(list)).toBe(true);
    }
  });

  it('14. countGoldMasteryWords và ACHIEVEMENTS không văng lỗi khi lexicon hoặc writingHistory bị undefined', () => {
    const malformedHero = {
      ...createHero(),
      lexicon: undefined,
      telemetry: {
        ...INITIAL_HERO_STATE.telemetry,
        writingHistory: undefined,
      },
    } as unknown as HeroSaveState;

    expect(countGoldMasteryWords(malformedHero)).toBe(0);
    for (const ach of ACHIEVEMENTS) {
      const progress = ach.getProgress(malformedHero);
      expect(typeof progress.current).toBe('number');
      expect(Number.isFinite(progress.current)).toBe(true);
    }
  });
});
