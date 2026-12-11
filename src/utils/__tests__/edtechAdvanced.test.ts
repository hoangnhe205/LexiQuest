import { describe, expect, it } from 'vitest';
import { INITIAL_HERO_STATE } from '../../data/gameData';
import type { HeroSaveState } from '../../types/game';
import {
  MAX_AUDIO_BASE64_BYTES,
  normalizeAudioMimeType,
  parsePronunciationResponse,
  validatePronunciationInput,
} from '../../server/pronunciationCoach';
import {
  getDrillsByCategory,
  SHADOWING_DRILLS,
} from '../../data/shadowingDrills';
import {
  getScrollBugCount,
  getScrollsByTier,
  GRAMMAR_SCROLLS,
} from '../../data/grammarScrolls';
import {
  calculateScrollClearReward,
  createScrollSession,
  inspectScrollSegment,
  SCROLL_BASE_REWARD_GOLD,
  SCROLL_BASE_REWARD_SHARDS,
  SCROLL_FIRST_CLEAR_BONUS_GOLD,
  submitSegmentFix,
} from '../scrollDebugger';
import {
  computeMasteryConstellation,
  type ConstellationRecommendedAction,
} from '../masteryConstellation';
import { getFeatureUnlockMap } from '../featureUnlocks';

function makeHero(overrides: Partial<HeroSaveState> = {}): HeroSaveState {
  return {
    ...INITIAL_HERO_STATE,
    level: 1,
    clearedNodeIds: [],
    lexicon: {},
    cursedQueue: [],
    telemetry: {
      ...INITIAL_HERO_STATE.telemetry,
      listening: { correct: 0, total: 0 },
      reading: { correct: 0, total: 0 },
      writing: { correct: 0, total: 0, totalScore: 0 },
      speaking: { correct: 0, total: 0 },
      syntaxBreaks: 0,
      purifiedCount: 0,
    },
    pronunciationStats: {
      sessionsCompleted: 0,
      totalScore: 0,
      bestScore: 0,
      lastRewardDate: null,
      rewardsClaimedToday: 0,
    },
    grammarDebugStats: {
      clearedScrollIds: [],
      totalFixedBugs: 0,
      totalAttempts: 0,
      categoryFixes: {},
    },
    cefrExamHistory: [],
    ...overrides,
  };
}

describe('Phòng Luyện Shadowing & Soi Phát Âm AI', () => {
  it('1. parsePronunciationResponse đọc đúng JSON thuần với đầy đủ điểm số và issueTags', () => {
    const raw = JSON.stringify({
      overallScore: 84,
      accuracyScore: 86,
      fluencyScore: 82,
      intonationScore: 84,
      transcriptHeard: 'She checked six scripts and fixed both bugs before noon.',
      issueTags: [
        {
          word: 'scripts',
          issueType: 'ending_sound',
          tipVi: 'Bật rõ cụm phụ âm cuối /pts/ thay vì bỏ /s/.',
        },
      ],
      praiseVi: 'Nhịp đọc tự nhiên và rõ ràng!',
      drillAdviceVi: 'Luyện chậm lại cụm "six scripts" ở tốc độ 0.8x.',
    });

    const parsed = parsePronunciationResponse(raw);
    expect(parsed.isFallback).toBeUndefined();
    expect(parsed.overallScore).toBe(84);
    expect(parsed.accuracyScore).toBe(86);
    expect(parsed.fluencyScore).toBe(82);
    expect(parsed.intonationScore).toBe(84);
    expect(parsed.issueTags).toHaveLength(1);
    expect(parsed.issueTags[0]).toEqual({
      word: 'scripts',
      issueType: 'ending_sound',
      tipVi: 'Bật rõ cụm phụ âm cuối /pts/ thay vì bỏ /s/.',
    });
  });

  it('2. parsePronunciationResponse đọc đúng JSON bọc trong markdown code fence ```json ... ```', () => {
    const fenced = [
      'Dưới đây là kết quả chấm điểm:',
      '```json',
      JSON.stringify({
        overallScore: 91,
        accuracyScore: 92,
        fluencyScore: 90,
        intonationScore: 91,
        transcriptHeard: 'We redesigned the system architecture to improve reliability.',
        issueTags: [
          {
            word: 'architecture',
            issueType: 'word_stress',
            tipVi: 'Nhấn mạnh âm tiết đầu AR-chitecture.',
          },
        ],
        praiseVi: 'Trọng âm từ dài rất chuẩn xác!',
        drillAdviceVi: 'Giữ tốc độ đều và tiếp tục nâng câu B2.',
      }),
      '```',
    ].join('\n');

    const parsed = parsePronunciationResponse(fenced);
    expect(parsed.overallScore).toBe(91);
    expect(parsed.accuracyScore).toBe(92);
    expect(parsed.issueTags[0].issueType).toBe('word_stress');
  });

  it('3. parsePronunciationResponse kẹp điểm nghiêm ngặt trong 0..100', () => {
    const outOfRange = JSON.stringify({
      overallScore: 145,
      accuracyScore: -20,
      fluencyScore: 108.7,
      intonationScore: -1,
      transcriptHeard: 'Test',
      issueTags: [],
      praiseVi: 'Tốt',
      drillAdviceVi: 'Luyện thêm',
    });

    const parsed = parsePronunciationResponse(outOfRange);
    expect(parsed.overallScore).toBe(100);
    expect(parsed.accuracyScore).toBe(0);
    expect(parsed.fluencyScore).toBe(100);
    expect(parsed.intonationScore).toBe(0);
  });

  it('4. parsePronunciationResponse trả fallback an toàn khi nhận JSON lỗi hoặc chuỗi rỗng', () => {
    const malformed = parsePronunciationResponse(
      '{ broken json ::: not valid',
      'Hello world'
    );
    expect(malformed.isFallback).toBe(true);
    expect(malformed.overallScore).toBeGreaterThanOrEqual(0);
    expect(malformed.overallScore).toBeLessThanOrEqual(100);
    expect(malformed.transcriptHeard).toBe('Hello world');

    const empty = parsePronunciationResponse('', 'Practice sentence');
    expect(empty.isFallback).toBe(true);
    expect(empty.praiseVi.length).toBeGreaterThan(10);
  });

  it('5. normalizeAudioMimeType & validatePronunciationInput chuẩn hóa mimeType có codecs và chặn file > 3MB', () => {
    expect(normalizeAudioMimeType('audio/webm;codecs=opus')).toBe('audio/webm');
    expect(normalizeAudioMimeType('audio/ogg; codecs=opus')).toBe('audio/ogg');
    expect(normalizeAudioMimeType('audio/mp4')).toBe('audio/mp4');
    expect(normalizeAudioMimeType('audio/wav')).toBe('audio/wav');
    expect(normalizeAudioMimeType('video/mp4')).toBeNull();

    const validBase64 = 'A'.repeat(240);
    const ok = validatePronunciationInput({
      targetSentence: 'She checked six scripts.',
      audioBase64: validBase64,
      mimeType: 'audio/webm;codecs=opus',
      focusCategory: 'ending_sounds',
    });
    expect(ok.valid).toBe(true);
    expect(ok.data?.mimeType).toBe('audio/webm');

    const oversized = validatePronunciationInput({
      targetSentence: 'She checked six scripts.',
      audioBase64: 'A'.repeat(MAX_AUDIO_BASE64_BYTES + 16),
      mimeType: 'audio/webm',
      focusCategory: 'ending_sounds',
    });
    expect(oversized.valid).toBe(false);
    expect(oversized.status).toBe(413);
  });

  it('6. Kho SHADOWING_DRILLS có đủ 18 câu chia đều 3 chuyên đề (6 câu/chuyên đề)', () => {
    expect(SHADOWING_DRILLS).toHaveLength(18);
    expect(getDrillsByCategory('ending_sounds')).toHaveLength(6);
    expect(getDrillsByCategory('word_stress')).toHaveLength(6);
    expect(getDrillsByCategory('intonation')).toHaveLength(6);
    for (const drill of SHADOWING_DRILLS) {
      expect(drill.sentenceEn.trim().length).toBeGreaterThan(10);
      expect(drill.ipaHint.trim().length).toBeGreaterThan(5);
      expect(drill.focusWords.length).toBeGreaterThan(0);
    }
  });
});

describe('Thợ Săn Lỗi Ngữ Pháp — Scroll Debugger', () => {
  it('7. GRAMMAR_SCROLLS có đủ 15 cuộn chia đều 3 cấp độ (5 cuộn/cấp)', () => {
    expect(GRAMMAR_SCROLLS).toHaveLength(15);
    expect(getScrollsByTier('communication')).toHaveLength(5);
    expect(getScrollsByTier('toeic')).toHaveLength(5);
    expect(getScrollsByTier('academic_it')).toHaveLength(5);
  });

  it('8. Mỗi cuộn trong GRAMMAR_SCROLLS có đúng 3..4 bug hợp lệ với 3 phương án và correctIndex 0..2', () => {
    const allowedCategories = new Set([
      'tense',
      'agreement',
      'preposition',
      'word_form',
      'collocation',
    ]);

    for (const scroll of GRAMMAR_SCROLLS) {
      const bugCount = getScrollBugCount(scroll);
      expect(bugCount).toBeGreaterThanOrEqual(3);
      expect(bugCount).toBeLessThanOrEqual(4);

      const nonBugCount = scroll.segments.length - bugCount;
      expect(nonBugCount).toBeGreaterThanOrEqual(2);

      for (const seg of scroll.segments) {
        if (!seg.bug) continue;
        expect(allowedCategories.has(seg.bug.category)).toBe(true);
        expect(seg.bug.options).toHaveLength(3);
        expect([0, 1, 2]).toContain(seg.bug.correctIndex);
        expect(seg.bug.explanationVi.trim().length).toBeGreaterThan(10);
        for (const opt of seg.bug.options) {
          expect(opt.trim().length).toBeGreaterThan(2);
        }
      }
    }
  });

  it('9. inspectScrollSegment trừ 1 Khiên khi bấm nhầm chữ đúng và mở khung sửa khi bấm đúng bug', () => {
    const scroll = GRAMMAR_SCROLLS[0];
    const cleanSeg = scroll.segments.find((s) => !s.bug)!;
    const bugSeg = scroll.segments.find((s) => Boolean(s.bug))!;

    let session = createScrollSession(scroll);
    expect(session.shields).toBe(3);

    const trapRes = inspectScrollSegment(session, scroll, cleanSeg.id);
    expect(trapRes.hitTrap).toBe(true);
    expect(trapRes.openedBugSegmentId).toBeNull();
    expect(trapRes.session.shields).toBe(2);
    expect(trapRes.session.mistakeCount).toBe(1);

    session = trapRes.session;
    const bugRes = inspectScrollSegment(session, scroll, bugSeg.id);
    expect(bugRes.hitTrap).toBe(false);
    expect(bugRes.openedBugSegmentId).toBe(bugSeg.id);
    expect(bugRes.session.shields).toBe(2);
    expect(bugRes.session.activeBugSegmentId).toBe(bugSeg.id);
  });

  it('10. submitSegmentFix trừ 1 Khiên khi chọn sai và chuyển status thành "lost" khi Khiên về 0', () => {
    const scroll = GRAMMAR_SCROLLS[1];
    const bugSeg = scroll.segments.find((s) => Boolean(s.bug))!;
    const wrongIndex = ((bugSeg.bug!.correctIndex + 1) % 3) as 0 | 1 | 2;

    let session = createScrollSession(scroll);
    session = inspectScrollSegment(session, scroll, bugSeg.id).session;

    const r1 = submitSegmentFix(session, scroll, bugSeg.id, wrongIndex);
    expect(r1.correct).toBe(false);
    expect(r1.session.shields).toBe(2);
    expect(r1.session.status).toBe('playing');

    const r2 = submitSegmentFix(r1.session, scroll, bugSeg.id, wrongIndex);
    expect(r2.session.shields).toBe(1);
    expect(r2.session.status).toBe('playing');

    const r3 = submitSegmentFix(r2.session, scroll, bugSeg.id, wrongIndex);
    expect(r3.session.shields).toBe(0);
    expect(r3.session.status).toBe('lost');
  });

  it('11. submitSegmentFix chuyển status thành "won" khi sửa hết toàn bộ bug và tính thưởng lần đầu chính xác', () => {
    const scroll = GRAMMAR_SCROLLS[2];
    const bugSegments = scroll.segments.filter((s) => Boolean(s.bug));
    let session = createScrollSession(scroll);

    for (let i = 0; i < bugSegments.length; i += 1) {
      const seg = bugSegments[i];
      session = inspectScrollSegment(session, scroll, seg.id).session;
      const res = submitSegmentFix(session, scroll, seg.id, seg.bug!.correctIndex);
      expect(res.correct).toBe(true);
      expect(res.fixedText).toBe(seg.bug!.options[seg.bug!.correctIndex]);
      session = res.session;
      if (i < bugSegments.length - 1) {
        expect(session.status).toBe('playing');
      }
    }

    expect(session.status).toBe('won');
    expect(session.fixedBugIds).toHaveLength(bugSegments.length);

    const firstReward = calculateScrollClearReward(scroll.id, []);
    expect(firstReward.isFirstClear).toBe(true);
    expect(firstReward.goldGained).toBe(
      SCROLL_BASE_REWARD_GOLD + SCROLL_FIRST_CLEAR_BONUS_GOLD
    );
    expect(firstReward.shardsGained).toBe(SCROLL_BASE_REWARD_SHARDS);

    const replayReward = calculateScrollClearReward(scroll.id, [scroll.id]);
    expect(replayReward.isFirstClear).toBe(false);
    expect(replayReward.goldGained).toBe(SCROLL_BASE_REWARD_GOLD);
  });
});

describe('Bản Đồ Tinh Tú Tri Thức — Mastery Constellation & Feature Unlocks', () => {
  it('12. computeMasteryConstellation trả về đủ 6 chòm sao có điểm nằm trong 0..100 và recommendedAction hợp lệ', () => {
    const allowedActions = new Set<ConstellationRecommendedAction>([
      'flashcard',
      'podcast',
      'shadowing',
      'scroll_debugger',
      'roleplay',
      'cefr_exam',
    ]);

    const res = computeMasteryConstellation(makeHero());
    expect(res.clusters).toHaveLength(6);
    expect(res.overallMastery).toBeGreaterThanOrEqual(0);
    expect(res.overallMastery).toBeLessThanOrEqual(100);

    for (const cluster of res.clusters) {
      expect(cluster.score).toBeGreaterThanOrEqual(0);
      expect(cluster.score).toBeLessThanOrEqual(100);
      expect(allowedActions.has(cluster.recommendedAction)).toBe(true);
      expect(['dim', 'spark', 'radiant', 'astral']).toContain(cluster.rank);
    }
  });

  it('13. Điểm từng chòm sao tăng rõ rệt khi cập nhật dữ liệu học tập thực tế', () => {
    const baseline = computeMasteryConstellation(makeHero());
    const trainedHero = makeHero({
      lexicon: Object.fromEntries(
        Array.from({ length: 30 }, (_, i) => [
          `word_${i}`,
          {
            word: `word_${i}`,
            phonetic: '/wɜːrd/',
            meaningVi: 'từ vựng',
            exampleEn: 'Example sentence.',
            chapterId: 'meadow' as const,
            monsterSourceVi: 'Slime',
            correctCount: 4,
            wrongCount: 0,
            lastSeenAt: Date.now(),
          },
        ])
      ),
      telemetry: {
        ...INITIAL_HERO_STATE.telemetry,
        listening: { correct: 22, total: 25 },
        reading: { correct: 20, total: 22 },
        writing: { correct: 12, total: 14, totalScore: 1180 },
        speaking: { correct: 10, total: 12 },
        syntaxBreaks: 8,
        purifiedCount: 5,
      },
      pronunciationStats: {
        sessionsCompleted: 6,
        totalScore: 510,
        bestScore: 92,
      },
      roleplaySessionsCompleted: 3,
      grammarDebugStats: {
        clearedScrollIds: ['comm_01', 'comm_02', 'toeic_01', 'acad_01', 'acad_02'],
        totalFixedBugs: 16,
        totalAttempts: 18,
        categoryFixes: { tense: 5, agreement: 5, preposition: 6 },
      },
      labyrinthClears: 2,
      unwrittenIslandsCleared: 2,
      cefrExamHistory: [
        {
          overallScore: 82,
          skillScores: {
            reading: 85,
            grammar: 80,
            listening: 84,
            speaking: 78,
            writing: 83,
          },
          cefrLevel: 'B2',
          strongestSkill: 'reading',
          weakestSkill: 'speaking',
          recommendedChapterId: 'citadel',
          certificateId: 'LQ-TEST-01',
          issuedAt: new Date().toISOString(),
        },
      ],
    });

    const upgraded = computeMasteryConstellation(trainedHero);
    expect(upgraded.overallMastery).toBeGreaterThan(baseline.overallMastery);

    for (let i = 0; i < 6; i += 1) {
      expect(upgraded.clusters[i].score).toBeGreaterThan(baseline.clusters[i].score);
    }
  });

  it('14. computeMasteryConstellation xác định chính xác weakestCluster kèm đúng recommendedAction', () => {
    // Hero mạnh mọi kỹ năng TRỪ grammar_precision (0 cuộn, 0 syntaxBreaks)
    const heroWeakGrammar = makeHero({
      lexicon: Object.fromEntries(
        Array.from({ length: 45 }, (_, i) => [
          `v_${i}`,
          {
            word: `v_${i}`,
            phonetic: '/viː/',
            meaningVi: 'nghĩa',
            exampleEn: 'Example.',
            chapterId: 'meadow' as const,
            monsterSourceVi: 'Slime',
            correctCount: 5,
            wrongCount: 0,
            lastSeenAt: Date.now(),
          },
        ])
      ),
      telemetry: {
        ...INITIAL_HERO_STATE.telemetry,
        listening: { correct: 28, total: 30 },
        writing: { correct: 16, total: 18, totalScore: 1500 },
        speaking: { correct: 12, total: 12 },
        syntaxBreaks: 0,
        purifiedCount: 5,
      },
      pronunciationStats: {
        sessionsCompleted: 5,
        totalScore: 440,
        bestScore: 93,
      },
      roleplaySessionsCompleted: 3,
      grammarDebugStats: {
        clearedScrollIds: [],
        totalFixedBugs: 0,
        totalAttempts: 0,
        categoryFixes: {},
      },
      labyrinthClears: 3,
      cefrExamHistory: [
        {
          overallScore: 84,
          skillScores: {
            reading: 90,
            grammar: 0,
            listening: 88,
            speaking: 85,
            writing: 88,
          },
          cefrLevel: 'B2',
          strongestSkill: 'reading',
          weakestSkill: 'grammar',
          recommendedChapterId: 'citadel',
          certificateId: 'LQ-TEST-02',
          issuedAt: new Date().toISOString(),
        },
      ],
    });

    const constellation = computeMasteryConstellation(heroWeakGrammar);
    expect(constellation.weakestCluster.id).toBe('grammar_precision');
    expect(constellation.weakestCluster.recommendedAction).toBe('scroll_debugger');
    expect(constellation.strongestCluster.score).toBeGreaterThan(
      constellation.weakestCluster.score
    );
  });

  it('15. Tiến trình mở khóa gắn đúng mastery_constellation (Mốc 1) và shadowing_coach + scroll_debugger (Mốc 2)', () => {
    const m0 = getFeatureUnlockMap(makeHero({ clearedNodeIds: [], level: 1 }));
    expect(m0.mastery_constellation.unlocked).toBe(false);
    expect(m0.mastery_constellation.milestoneId).toBe(1);
    expect(m0.shadowing_coach.unlocked).toBe(false);
    expect(m0.shadowing_coach.milestoneId).toBe(2);
    expect(m0.scroll_debugger.unlocked).toBe(false);
    expect(m0.scroll_debugger.milestoneId).toBe(2);

    const m1 = getFeatureUnlockMap(
      makeHero({
        clearedNodeIds: ['meadow-stage-1', 'meadow-stage-2', 'meadow-stage-3'],
        level: 2,
      })
    );
    expect(m1.mastery_constellation.unlocked).toBe(true);
    expect(m1.shadowing_coach.unlocked).toBe(false);
    expect(m1.scroll_debugger.unlocked).toBe(false);

    const m2 = getFeatureUnlockMap(
      makeHero({
        clearedNodeIds: Array.from({ length: 8 }, (_, i) => `meadow-stage-${i + 1}`),
        level: 4,
      })
    );
    expect(m2.mastery_constellation.unlocked).toBe(true);
    expect(m2.shadowing_coach.unlocked).toBe(true);
    expect(m2.scroll_debugger.unlocked).toBe(true);
  });
});
