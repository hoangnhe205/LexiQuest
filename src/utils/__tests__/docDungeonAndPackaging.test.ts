import { describe, expect, it } from 'vitest';
import { INITIAL_HERO_STATE } from '../../data/gameData';
import { isAllowedCorsOrigin } from '../../server/corsConfig';
import type { HeroSaveState } from '../../types/game';
import { apiUrl, getApiBaseUrl } from '../apiConfig';
import {
  buildDocDungeonEncounter,
  buildFallbackDocDungeon,
  DOC_DUNGEON_REWARDS,
  parseDocDungeonResponse,
} from '../docDungeon';
import { getFeatureUnlockMap } from '../featureUnlocks';
import { getLexiPassTier, grantLexiPassXp } from '../lexiPass';
import {
  buildFallbackMistakeReview,
  deduplicateBattleMistakes,
  parsePostBattleReviewResponse,
  type BattleMistakeRecord,
} from '../postBattleCoach';

describe('Wave 22 — API Config & Multi-Platform CORS', () => {
  it('1. getApiBaseUrl và apiUrl xử lý chuẩn khi base rỗng, có dấu / cuối và không có dấu / cuối', () => {
    expect(getApiBaseUrl('')).toBe('');
    expect(getApiBaseUrl('  https://lexiquest-1.onrender.com/  ')).toBe(
      'https://lexiquest-1.onrender.com'
    );
    expect(getApiBaseUrl('https://lexiquest-1.onrender.com///')).toBe(
      'https://lexiquest-1.onrender.com'
    );

    expect(apiUrl('/api/doc-dungeon/generate', '')).toBe(
      '/api/doc-dungeon/generate'
    );
    expect(
      apiUrl('/api/doc-dungeon/generate', 'https://lexiquest-1.onrender.com/')
    ).toBe('https://lexiquest-1.onrender.com/api/doc-dungeon/generate');
    expect(
      apiUrl('api/battle/review-mistakes', 'https://lexiquest-1.onrender.com')
    ).toBe('https://lexiquest-1.onrender.com/api/battle/review-mistakes');
    expect(
      apiUrl('https://example.com/custom', 'https://lexiquest-1.onrender.com')
    ).toBe('https://example.com/custom');
  });

  it('2. isAllowedCorsOrigin chấp nhận same-origin, localhost, Capacitor, itch.io/itch.zone/hwcdn và Render', () => {
    expect(isAllowedCorsOrigin(undefined)).toBe(true);
    expect(isAllowedCorsOrigin(null)).toBe(true);
    expect(isAllowedCorsOrigin('')).toBe(true);
    expect(isAllowedCorsOrigin('http://localhost:3000')).toBe(true);
    expect(isAllowedCorsOrigin('http://127.0.0.1:5173')).toBe(true);
    expect(isAllowedCorsOrigin('https://localhost')).toBe(true);
    expect(isAllowedCorsOrigin('capacitor://localhost')).toBe(true);
    expect(isAllowedCorsOrigin('ionic://localhost')).toBe(true);
    expect(isAllowedCorsOrigin('https://lexiquest-1.onrender.com')).toBe(true);
    expect(isAllowedCorsOrigin('https://lexiquest.itch.io')).toBe(true);
    expect(isAllowedCorsOrigin('https://html-classic.itch.zone')).toBe(true);
    expect(isAllowedCorsOrigin('https://v6p9d9t4.ssl.hwcdn.net')).toBe(true);
  });

  it('3. isAllowedCorsOrigin hỗ trợ ALLOWED_ORIGINS tùy biến và từ chối origin lạ/không hợp lệ', () => {
    expect(isAllowedCorsOrigin('https://evil-phishing.com')).toBe(false);
    expect(isAllowedCorsOrigin('https://onrender.com.evil.org')).toBe(false);
    expect(isAllowedCorsOrigin('http://insecure.itch.io')).toBe(false);
    expect(isAllowedCorsOrigin('not-a-valid-url')).toBe(false);

    expect(
      isAllowedCorsOrigin(
        'https://play.lexiquest.vn',
        'https://play.lexiquest.vn, https://*.customhost.dev'
      )
    ).toBe(true);
    expect(
      isAllowedCorsOrigin(
        'https://staging.customhost.dev',
        'https://play.lexiquest.vn, https://*.customhost.dev'
      )
    ).toBe(true);
  });
});

describe('Wave 22 — Real-Document Dungeon (Parser, Fallback & Encounter)', () => {
  const sampleText =
    'Modern cloud architectures use idempotency keys and distributed caching layers to keep REST API latency low during heavy traffic spikes. Engineers also benchmark throughput carefully before deploying updates to production clusters.';

  it('4. parseDocDungeonResponse đọc chính xác JSON thuần từ Gemini', () => {
    const rawJson = JSON.stringify({
      dungeonTitleVi: 'Pháo Đài Cloud API',
      bossNameVi: 'Chúa Tể Idempotency',
      bossArchetype: 'clockwork',
      summaryVi: 'Tài liệu nói về tối ưu độ trễ API bằng cache phân tán và idempotency.',
      keyTerms: [
        {
          word: 'latency',
          ipa: '/ˈleɪ.tən.si/',
          meaningVi: 'độ trễ mạng',
          contextEn: 'Keep REST API latency low during traffic spikes.',
        },
      ],
      questions: [
        {
          prompt: 'Từ "latency" trong bài có nghĩa là gì?',
          meaningVi: 'độ trễ mạng',
          focusWord: 'latency',
          options: ['độ trễ mạng', 'bộ nhớ cứng', 'bản quyền', 'giao diện'],
          correctIndex: 0,
          explanationVi: 'Latency là độ trễ mạng khi truyền tải yêu cầu.',
        },
      ],
    });

    const parsed = parseDocDungeonResponse(rawJson, { difficulty: 'B1-B2' });
    expect(parsed).not.toBeNull();
    expect(parsed?.dungeonTitleVi).toBe('Pháo Đài Cloud API');
    expect(parsed?.bossNameVi).toBe('Chúa Tể Idempotency');
    expect(parsed?.bossArchetype).toBe('clockwork');
    expect(parsed?.fallback).toBe(false);
    expect(parsed?.questions).toHaveLength(1);
    expect(parsed?.questions[0].options).toHaveLength(4);
    expect(parsed?.questions[0].correctIndex).toBe(0);
  });

  it('5. parseDocDungeonResponse gỡ bỏ markdown fence ```json ... ``` và lọc đáp án hợp lệ', () => {
    const fenced = [
      'Đây là kết quả:',
      '```json',
      JSON.stringify({
        dungeonTitleVi: 'Tháp Trí Tuệ',
        bossNameVi: 'Rồng Dữ Liệu',
        bossArchetype: 'dragon_boss',
        summaryVi: 'Tóm tắt tài liệu kỹ thuật.',
        keyTerms: [],
        questions: [
          {
            prompt: 'Chọn đáp án đúng về caching:',
            meaningVi: 'lưu đệm',
            focusWord: 'caching',
            options: ['lưu đệm', 'xóa bỏ', 'đóng gói', 'biên dịch'],
            correctIndex: 0,
            explanationVi: 'Caching giúp giảm tải truy vấn.',
          },
          {
            prompt: 'Câu hỏng thiếu đáp án sẽ bị bỏ qua',
            focusWord: 'invalid',
            options: ['chỉ 1 đáp án'],
            correctIndex: 0,
            explanationVi: 'Invalid',
          },
        ],
      }),
      '```',
    ].join('\n');

    const parsed = parseDocDungeonResponse(fenced, { difficulty: 'B2-C1' });
    expect(parsed).not.toBeNull();
    expect(parsed?.bossArchetype).toBe('dragon_boss');
    expect(parsed?.difficulty).toBe('B2-C1');
    expect(parsed?.questions).toHaveLength(1);
    expect(parsed?.questions[0].focusWord).toBe('caching');
  });

  it('6. parseDocDungeonResponse dự phòng an toàn khi JSON lỗi và có sourceText', () => {
    const parsed = parseDocDungeonResponse('{broken-json!!!', {
      sourceText: sampleText,
      customTitle: 'Tài Liệu Dự Phòng',
      difficulty: 'B1-B2',
    });
    expect(parsed).not.toBeNull();
    expect(parsed?.fallback).toBe(true);
    expect(parsed?.dungeonTitleVi).toBe('Tài Liệu Dự Phòng');
    expect(parsed!.questions.length).toBeGreaterThanOrEqual(6);
    expect(parsed!.questions.length).toBeLessThanOrEqual(8);
  });

  it('7. buildFallbackDocDungeon sinh từ 6 đến 8 câu hỏi có đủ 4 đáp án hợp lệ và không trùng', () => {
    const fb = buildFallbackDocDungeon(sampleText, undefined, 'A2-B1');
    expect(fb.fallback).toBe(true);
    expect(fb.difficulty).toBe('A2-B1');
    expect(fb.questions.length).toBeGreaterThanOrEqual(6);
    expect(fb.questions.length).toBeLessThanOrEqual(8);
    expect(fb.keyTerms.length).toBeGreaterThanOrEqual(4);

    for (const q of fb.questions) {
      expect(q.options).toHaveLength(4);
      expect(q.correctIndex).toBeGreaterThanOrEqual(0);
      expect(q.correctIndex).toBeLessThanOrEqual(3);
      const unique = new Set(q.options.map((o) => o.toLowerCase()));
      expect(unique.size).toBe(4);
    }
  });

  it('8. buildDocDungeonEncounter tạo Boss Encounter khớp archetype và phần thưởng 85 Vàng / 3 Mảnh', () => {
    const fb = buildFallbackDocDungeon(sampleText, 'Cloud Test', 'B1-B2');
    const encounter = buildDocDungeonEncounter(fb, sampleText);

    expect(encounter.id.startsWith('doc_dungeon_')).toBe(true);
    expect(encounter.kind).toBe('boss');
    expect(encounter.rewardGold).toBe(DOC_DUNGEON_REWARDS.gold);
    expect(encounter.rewardShards).toBe(DOC_DUNGEON_REWARDS.runeShards);
    expect(encounter.normalPool.length).toBeGreaterThanOrEqual(6);
    expect(encounter.heavyPool.some((c) => c.skill === 'writing')).toBe(true);
  });
});

describe('Wave 22 — Post-Battle AI Coach & Progression Wiring', () => {
  const rawMistakes: BattleMistakeRecord[] = [
    {
      prompt: 'Chọn nghĩa của từ latency',
      focusWord: 'latency',
      userAnswer: 'băng thông',
      correctAnswer: 'độ trễ mạng',
      skillType: 'reading',
    },
    {
      prompt: 'Trùng từ latency viết hoa khác',
      focusWord: 'Latency',
      userAnswer: 'sai khác',
      correctAnswer: 'độ trễ mạng',
      skillType: 'parry',
    },
    {
      prompt: 'Câu 2',
      focusWord: 'compliance',
      userAnswer: 'từ chối',
      correctAnswer: 'sự tuân thủ',
      skillType: 'reading',
    },
    {
      prompt: 'Câu 3',
      focusWord: 'idempotent',
      userAnswer: 'lặp vô tận',
      correctAnswer: 'xử lý lặp an toàn',
      skillType: 'dodge',
    },
    {
      prompt: 'Câu 4',
      focusWord: 'quantization',
      userAnswer: 'tăng dung lượng',
      correctAnswer: 'lượng tử hóa nén mô hình',
      skillType: 'listening',
    },
    {
      prompt: 'Câu 5',
      focusWord: 'audit',
      userAnswer: 'quảng cáo',
      correctAnswer: 'kiểm toán',
      skillType: 'reading',
    },
    {
      prompt: 'Câu 6 vượt ngưỡng 5',
      focusWord: 'overflow',
      userAnswer: 'tràn',
      correctAnswer: 'vượt ngưỡng',
      skillType: 'writing',
    },
  ];

  it('9. deduplicateBattleMistakes khử trùng không phân biệt hoa thường và giữ tối đa 5 lỗi', () => {
    const deduped = deduplicateBattleMistakes(rawMistakes, 5);
    expect(deduped).toHaveLength(5);
    expect(deduped.map((m) => m.focusWord.toLowerCase())).toEqual([
      'latency',
      'compliance',
      'idempotent',
      'quantization',
      'audit',
    ]);
  });

  it('10. parsePostBattleReviewResponse parse chuẩn JSON thuần lẫn markdown fence', () => {
    const fenced = [
      '```json',
      JSON.stringify({
        diagnosisVi: 'Bạn hay nhầm thuật ngữ mạng và từ vựng văn phòng.',
        mistakeBreakdowns: [
          {
            focusWord: 'latency',
            whyWrongVi: 'Latency là độ trễ, còn bandwidth mới là băng thông.',
            memoryTipVi: 'Late = trễ -> latency = độ trễ.',
            exampleEn: 'Edge caching reduces network latency.',
          },
        ],
        nextFocusVi: 'Hãy ôn kỹ nhóm từ IT trước khi vào Boss.',
      }),
      '```',
    ].join('\n');

    const res = parsePostBattleReviewResponse(fenced, rawMistakes, 'defeat');
    expect(res).not.toBeNull();
    expect(res?.fallback).toBe(false);
    expect(res?.diagnosisVi).toContain('thuật ngữ mạng');
    expect(res?.mistakeBreakdowns[0].focusWord).toBe('latency');
  });

  it('11. buildFallbackMistakeReview trả về cấu trúc chữa bài tiếng Việt đầy đủ khi mất API', () => {
    const fb = buildFallbackMistakeReview(rawMistakes, 'defeat');
    expect(fb.fallback).toBe(true);
    expect(fb.diagnosisVi.length).toBeGreaterThan(15);
    expect(fb.mistakeBreakdowns).toHaveLength(5);
    for (const item of fb.mistakeBreakdowns) {
      expect(item.focusWord.length).toBeGreaterThan(0);
      expect(item.whyWrongVi.length).toBeGreaterThan(5);
      expect(item.memoryTipVi.length).toBeGreaterThan(5);
      expect(item.exampleEn.length).toBeGreaterThan(5);
    }
    expect(fb.nextFocusVi.length).toBeGreaterThan(10);

    const parsedFallback = parsePostBattleReviewResponse(
      'invalid json',
      rawMistakes,
      'victory'
    );
    expect(parsedFallback?.fallback).toBe(true);
    expect(parsedFallback?.mistakeBreakdowns).toHaveLength(5);
  });

  it('12. doc_dungeon mở ở Mốc 1 (>= 3 ải) và grantLexiPassXp cộng chuẩn +35 Pass XP', () => {
    const lockedHero: HeroSaveState = {
      ...INITIAL_HERO_STATE,
      level: 1,
      clearedNodeIds: ['meadow-stage-1', 'meadow-stage-2'],
    };
    const unlockedHero: HeroSaveState = {
      ...INITIAL_HERO_STATE,
      level: 2,
      clearedNodeIds: ['meadow-stage-1', 'meadow-stage-2', 'meadow-stage-3'],
    };

    expect(getFeatureUnlockMap(lockedHero).doc_dungeon.unlocked).toBe(false);
    expect(getFeatureUnlockMap(lockedHero).doc_dungeon.milestoneId).toBe(1);
    expect(getFeatureUnlockMap(unlockedHero).doc_dungeon.unlocked).toBe(true);

    const afterPass = grantLexiPassXp(unlockedHero, 35);
    const prevXp = unlockedHero.lexiPass?.xp ?? 0;
    expect(afterPass.lexiPass?.xp).toBe(prevXp + 35);
    const afterThreeWins = grantLexiPassXp(
      grantLexiPassXp(afterPass, 35),
      35
    );
    expect(getLexiPassTier(afterThreeWins.lexiPass?.xp ?? 0)).toBeGreaterThanOrEqual(
      1
    );
  });
});
