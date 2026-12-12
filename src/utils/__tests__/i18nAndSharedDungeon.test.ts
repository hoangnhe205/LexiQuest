import { describe, expect, it } from 'vitest';
import { INITIAL_HERO_STATE } from '../../data/gameData';
import { GLOBAL_ACADEMIC_DECK } from '../../data/globalAcademicDeck';
import {
  generateShareCode,
  isValidShareCode,
  mergeDungeonLeaderboard,
  normalizeShareCode,
  type SharedDungeonLeaderboardEntry,
} from '../../server/sharedDungeons';
import type { GearItem, HeroSaveState } from '../../types/game';
import {
  buildAcademicArenaEncounter,
  buildAcademicBattleQuestions,
  getQuestionDisplayHint,
} from '../academicMode';
import { buildFallbackDocDungeon } from '../docDungeon';
import { mergeGuestAndCloudHero } from '../guestSync';
import { detectInitialLanguage, translate } from '../i18n';
import { buildFallbackMistakeReview } from '../postBattleCoach';

describe('Batch 24 — Lightweight Zero-Dep i18n System', () => {
  it('1. detectInitialLanguage ưu tiên savedLang hợp lệ và nhận diện browserLang chính xác', () => {
    expect(detectInitialLanguage('en', 'vi-VN')).toBe('en');
    expect(detectInitialLanguage('VI', 'en-US')).toBe('vi');
    expect(detectInitialLanguage(null, 'vi-VN')).toBe('vi');
    expect(detectInitialLanguage(undefined, 'vi')).toBe('vi');
    expect(detectInitialLanguage(null, 'en-US')).toBe('en');
    expect(detectInitialLanguage('fr', 'ja-JP')).toBe('en');
    expect(detectInitialLanguage(undefined, undefined)).toBe('en');
  });

  it('2. translate dịch đúng VI/EN, nội suy tham số {count}/{name} và fallback an toàn không bao giờ trả undefined', () => {
    expect(translate('vi', 'topbar.quickBattle')).toBe('Vào trận');
    expect(translate('en', 'topbar.quickBattle')).toBe('Battle');
    expect(translate('vi', 'town.gold', { count: 250 })).toBe('250 Vàng');
    expect(translate('en', 'town.gold', { count: 250 })).toBe('250 Gold');
    expect(translate('en', 'battle.victoryTitle', { name: 'Chronos' })).toBe(
      'Defeated Chronos!'
    );

    const missing = translate('vi', 'nonexistent.missing.key');
    expect(missing).toBe('nonexistent.missing.key');
    expect(missing).toBeDefined();
  });

  it('3. buildFallbackDocDungeon & buildFallbackMistakeReview hỗ trợ uiLanguage="en" trả về nội dung tiếng Anh', () => {
    const sampleDoc =
      'Modern cloud services rely on rate limiting and idempotency keys to protect public REST APIs from traffic spikes and minimize network latency.';
    const enDungeon = buildFallbackDocDungeon(sampleDoc, undefined, 'B1-B2', 'en');
    expect(enDungeon.questions.length).toBeGreaterThanOrEqual(6);
    expect(enDungeon.summaryVi).toContain('Local quick analysis');
    expect(enDungeon.questions[0].prompt).toMatch(/Fill in the blank|Based on/i);

    const enReview = buildFallbackMistakeReview(
      [
        {
          prompt: 'What does latency mean?',
          focusWord: 'latency',
          userAnswer: 'storage',
          correctAnswer: 'network delay',
          skillType: 'reading',
        },
      ],
      'defeat',
      'en'
    );
    expect(enReview.diagnosisVi).toContain('mistake');
    expect(enReview.mistakeBreakdowns[0].whyWrongVi).toContain('correct answer');
    expect(enReview.nextFocusVi).toContain('Next turn tip');
  });
});

describe('Batch 24 — Global Academic Mode (SAT / IELTS / Tech)', () => {
  it('4. GLOBAL_ACADEMIC_DECK có đủ 48 từ chia đều 3 gói (16/16/16) và mỗi câu ví dụ đều chứa từ gốc', () => {
    expect(GLOBAL_ACADEMIC_DECK).toHaveLength(48);
    expect(
      GLOBAL_ACADEMIC_DECK.filter((w) => w.category === 'sat_gre')
    ).toHaveLength(16);
    expect(
      GLOBAL_ACADEMIC_DECK.filter((w) => w.category === 'ielts_academic')
    ).toHaveLength(16);
    expect(
      GLOBAL_ACADEMIC_DECK.filter((w) => w.category === 'tech_cs')
    ).toHaveLength(16);

    for (const entry of GLOBAL_ACADEMIC_DECK) {
      const escaped = entry.word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      expect(entry.contextSentenceEn).toMatch(new RegExp(`\\b${escaped}\\b`, 'i'));
      expect(entry.distractorsEn).toHaveLength(3);
      expect(entry.distractorsEn).not.toContain(entry.definitionEn);
    }
  });

  it('5. buildAcademicBattleQuestions sinh đúng số lượng câu hỏi theo từng category với 4 phương án không trùng', () => {
    const categories = ['sat_gre', 'ielts_academic', 'tech_cs', 'all'] as const;
    for (const cat of categories) {
      const qs = buildAcademicBattleQuestions(cat, 8, 20261212);
      expect(qs).toHaveLength(8);
      for (const q of qs) {
        if (cat !== 'all') {
          expect(q.category).toBe(cat);
        }
        expect(q.options).toHaveLength(4);
        const lowerSet = new Set(q.options.map((o) => o.trim().toLowerCase()));
        expect(lowerSet.size).toBe(4);
        expect(q.correctIndex).toBeGreaterThanOrEqual(0);
        expect(q.correctIndex).toBeLessThanOrEqual(3);
      }
    }
  });

  it('6. buildAcademicBattleQuestions gắn đúng correctIndex cho definition_en, synonym và context_cloze', () => {
    const qs = buildAcademicBattleQuestions('all', 9, 424242);
    const byWord = new Map(GLOBAL_ACADEMIC_DECK.map((e) => [e.word, e]));

    for (const q of qs) {
      const entry = byWord.get(q.word)!;
      expect(entry).toBeDefined();
      const pickedCorrect = q.options[q.correctIndex];
      if (q.kind === 'definition_en') {
        expect(pickedCorrect).toBe(entry.definitionEn);
      } else if (q.kind === 'synonym') {
        expect(pickedCorrect).toBe(entry.synonym);
      } else {
        expect(pickedCorrect).toBe(entry.word);
        expect(q.prompt).toContain('____');
      }
    }
  });

  it('7. getQuestionDisplayHint hiển thị gợi ý tiếng Anh ở academic_en và tiếng Việt ở bilingual_vi', () => {
    const sample = {
      focusWord: 'mitigate',
      focusMeaningVi: 'làm dịu bớt, giảm nhẹ',
      focusDefinitionEn: 'to make something harmful or severe less intense',
      exampleEn: 'Wetlands help mitigate storm surges.',
    };

    expect(getQuestionDisplayHint(sample, 'academic_en', 'vi')).toBe(
      'to make something harmful or severe less intense'
    );
    expect(getQuestionDisplayHint(sample, 'bilingual_vi', 'vi')).toBe(
      'làm dịu bớt, giảm nhẹ'
    );
    expect(
      getQuestionDisplayHint(
        {
          focusWord: 'latency',
          focusMeaningVi: 'độ trễ mạng',
          exampleEn: 'Edge caching cuts network latency.',
        },
        'academic_en',
        'en'
      )
    ).toBe('Context: "Edge caching cuts network latency."');
  });

  it('8. buildAcademicArenaEncounter tạo Boss Encounter đầy đủ pools cho BattleArena', () => {
    const encounter = buildAcademicArenaEncounter('tech_cs', 'en', 999);
    expect(encounter.kind).toBe('boss');
    expect(encounter.normalPool.length).toBeGreaterThanOrEqual(6);
    expect(encounter.heavyPool.length).toBeGreaterThanOrEqual(4);
    expect(encounter.parryPool.length).toBeGreaterThanOrEqual(4);
    expect(encounter.dodgePool.length).toBeGreaterThanOrEqual(4);
    expect(encounter.rewardGold).toBeGreaterThan(0);
  });
});

describe('Batch 24 — Shared Doc Dungeons (Codes & Leaderboard)', () => {
  it('9. generateShareCode luôn tạo mã 6 ký tự dễ đọc và loại bỏ 0/O/1/I', () => {
    for (let i = 0; i < 60; i++) {
      const code = generateShareCode(6);
      expect(code).toHaveLength(6);
      expect(code).toMatch(/^[A-HJ-NP-Z2-9]{6}$/);
      expect(code).not.toMatch(/[0O1I]/);
      expect(isValidShareCode(code)).toBe(true);
    }
  });

  it('10. normalizeShareCode chuẩn hóa chữ thường và loại bỏ khoảng trắng / dấu gạch', () => {
    expect(normalizeShareCode('  k7m-9p2  ')).toBe('K7M9P2');
    expect(normalizeShareCode('ab cd 23')).toBe('ABCD23');
    expect(isValidShareCode('  k7m9p2 ')).toBe(true);
    expect(isValidShareCode('K7M0P2')).toBe(false);
    expect(isValidShareCode('K7M1O2')).toBe(false);
  });

  it('11. mergeDungeonLeaderboard sắp xếp theo score giảm dần, rồi accuracy giảm dần, giữ tối đa 5 kỷ lục', () => {
    const existing: SharedDungeonLeaderboardEntry[] = [
      { playerName: 'Alice', score: 900, accuracy: 85, clearedAt: '2026-12-12T01:00:00Z' },
      { playerName: 'Bob', score: 1200, accuracy: 80, clearedAt: '2026-12-12T01:05:00Z' },
      { playerName: 'Cara', score: 1200, accuracy: 95, clearedAt: '2026-12-12T01:10:00Z' },
      { playerName: 'Dan', score: 750, accuracy: 70, clearedAt: '2026-12-12T01:15:00Z' },
      { playerName: 'Eve', score: 1050, accuracy: 90, clearedAt: '2026-12-12T01:20:00Z' },
    ];

    const updated = mergeDungeonLeaderboard(
      existing,
      {
        playerName: 'Frank',
        score: 1100,
        accuracy: 100,
        clearedAt: '2026-12-12T01:25:00Z',
      },
      5
    );

    expect(updated).toHaveLength(5);
    expect(updated.map((e) => e.playerName)).toEqual([
      'Cara',
      'Bob',
      'Frank',
      'Eve',
      'Alice',
    ]);
    expect(updated.some((e) => e.playerName === 'Dan')).toBe(false);
  });
});

describe('Batch 24 — Guest Sync & Safe Cloud Merge', () => {
  const makeSword = (id: string, upgradeLevel = 0): GearItem => ({
    id,
    nameVi: `Sword ${id}`,
    slot: 'weapon',
    rarity: 'advanced',
    upgradeLevel,
    baseAtk: 15,
    baseHp: 0,
    baseDef: 0,
    perkLabelVi: 'Test',
    perk: {},
  });

  it('12. mergeGuestAndCloudHero giữ level, gold, xp và highestStageUnlocked cao hơn giữa Guest và Cloud', () => {
    const guestHero: HeroSaveState = {
      ...INITIAL_HERO_STATE,
      level: 7,
      gold: 420,
      xp: 90,
      highestStageUnlocked: 12,
      clearedNodeIds: ['meadow-stage-1', 'meadow-stage-2'],
      uiLanguage: 'en',
    };

    const cloudHero: Partial<HeroSaveState> = {
      level: 5,
      gold: 980,
      xp: 140,
      highestStageUnlocked: 18,
      clearedNodeIds: ['meadow-stage-1', 'meadow-stage-3'],
      uiLanguage: 'vi',
      cloudSyncCode: 'K7M9P2',
    };

    const merged = mergeGuestAndCloudHero(guestHero, cloudHero);
    expect(merged.level).toBe(7);
    expect(merged.gold).toBe(980);
    expect(merged.xp).toBe(140);
    expect(merged.highestStageUnlocked).toBe(18);
    expect(merged.uiLanguage).toBe('en');
    expect(merged.cloudSyncCode).toBe('K7M9P2');
  });

  it('13. mergeGuestAndCloudHero gộp không trùng lặp inventory, companions, learnedWords và cursedQueue', () => {
    const guestHero: HeroSaveState = {
      ...INITIAL_HERO_STATE,
      inventory: [makeSword('blade_1', 2), makeSword('blade_guest', 1)],
      ownedCompanions: ['ink_drake', 'lexi_fox'],
      unlockedCompanions: ['ink_drake', 'lexi_fox'],
      learnedWords: ['latency', 'mitigate'],
      lexicon: {
        latency: {
          word: 'latency',
          phonetic: '/ˈleɪ.tən.si/',
          meaningVi: 'độ trễ',
          exampleEn: 'Low latency matters.',
          chapterId: 'clockwork',
          monsterSourceVi: 'Boss',
          correctCount: 3,
          wrongCount: 1,
          lastSeenAt: 1000,
        },
      },
      cursedQueue: [
        {
          id: 'c1',
          word: 'ephemeral',
          meaningVi: 'ngắn ngủi',
          chapterId: 'meadow',
          challenge: {
            id: 'ch1',
            skill: 'reading',
            focusWord: 'ephemeral',
            focusMeaningVi: 'ngắn ngủi',
            exampleEn: 'Fame is ephemeral.',
            passage: 'Fame is ephemeral.',
            clueSubstring: 'ephemeral',
            question: 'Meaning?',
            options: ['short-lived', 'a', 'b', 'c'],
            correctIndex: 0,
            explanationVi: 'short-lived',
          },
          addedAt: 1000,
        },
      ],
    };

    const cloudHero: Partial<HeroSaveState> = {
      inventory: [makeSword('blade_1', 5), makeSword('blade_cloud', 1)],
      ownedCompanions: ['lexi_fox', 'chrono_owl'],
      unlockedCompanions: ['lexi_fox', 'chrono_owl'],
      learnedWords: ['mitigate', 'resilient'],
      cursedQueue: [
        {
          ...guestHero.cursedQueue[0],
          id: 'c1-dup',
        },
        {
          ...guestHero.cursedQueue[0],
          id: 'c2',
          word: 'pragmatic',
        },
      ],
    };

    const merged = mergeGuestAndCloudHero(guestHero, cloudHero);
    expect(merged.inventory.map((i) => i.id).sort()).toEqual([
      'blade_1',
      'blade_cloud',
      'blade_guest',
    ]);
    expect(
      merged.inventory.find((i) => i.id === 'blade_1')?.upgradeLevel
    ).toBe(5);
    expect(merged.unlockedCompanions?.sort()).toEqual([
      'chrono_owl',
      'ink_drake',
      'lexi_fox',
    ]);
    expect(merged.learnedWords?.sort()).toEqual([
      'latency',
      'mitigate',
      'resilient',
    ]);
    expect(merged.cursedQueue.map((c) => c.word)).toEqual([
      'ephemeral',
      'pragmatic',
    ]);
  });

  it('14. mergeGuestAndCloudHero giữ nguyên uiLanguage hiện tại kể cả khi Cloud có giá trị khác hoặc thiếu', () => {
    const guestEn: HeroSaveState = {
      ...INITIAL_HERO_STATE,
      uiLanguage: 'en',
      studyMode: 'academic_en',
    };
    const merged = mergeGuestAndCloudHero(guestEn, {
      uiLanguage: 'vi',
      studyMode: 'bilingual_vi',
    });
    expect(merged.uiLanguage).toBe('en');
    expect(merged.studyMode).toBe('academic_en');
  });
});
