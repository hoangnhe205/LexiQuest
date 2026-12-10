import { describe, expect, it } from 'vitest';
import {
  SYNTAX_FALLBACK_SENTENCES,
  VOICE_CHANT_MULTIPLIERS,
  buildSyntaxPuzzle,
  normalizeSpeechText,
  scoreSpokenPhrase,
  verifySyntaxOrder,
} from '../voiceAndSyntax';

describe('voiceAndSyntax — Voice Chant Evaluator', () => {
  it('normalizeSpeechText chuyển chữ thường, bỏ dấu câu và chuẩn hóa khoảng trắng', () => {
    expect(normalizeSpeechText('  Hello,   WORLD!! How   are you?  ')).toBe(
      'hello world how are you'
    );
    expect(normalizeSpeechText('...---!!!   ')).toBe('');
    expect(normalizeSpeechText('')).toBe('');
  });

  it('normalizeSpeechText mở rộng đúng các dạng viết tắt tiếng Anh phổ biến', () => {
    expect(normalizeSpeechText("I'm ready, don't stop!")).toBe(
      'i am ready do not stop'
    );
    expect(normalizeSpeechText("She won't give up and can't fail.")).toBe(
      'she will not give up and can not fail'
    );
    expect(normalizeSpeechText("They’re sure it’s working & we’ll win.")).toBe(
      'they are sure it is working we will win'
    );
    expect(normalizeSpeechText("Let's check what's inside — I've seen it.")).toBe(
      'let us check what is inside i have seen it'
    );
  });

  it('scoreSpokenPhrase đạt ngưỡng crit (>= 0.90) khi khớp chuẩn kể cả khác viết tắt/dấu câu', () => {
    const res = scoreSpokenPhrase(
      "I'm brave and I don't fear the dragon!",
      'i am brave and i do not fear the dragon'
    );
    expect(res.accuracy).toBe(1);
    expect(res.tier).toBe('crit');
    expect(res.missingWords).toEqual([]);
    expect(res.matchedWords).toHaveLength(10);
    expect(VOICE_CHANT_MULTIPLIERS[res.tier]).toBe(1.65);
  });

  it('scoreSpokenPhrase cho phép sai lệch nhẹ phát âm và số nhiều mà vẫn đạt crit', () => {
    const pluralRes = scoreSpokenPhrase(
      'The knights protect ancient villages today',
      'The knight protect ancient village today'
    );
    expect(pluralRes.accuracy).toBeGreaterThanOrEqual(0.9);
    expect(pluralRes.tier).toBe('crit');
    expect(pluralRes.missingWords).toEqual([]);

    const fuzzyRes = scoreSpokenPhrase(
      'The ancient dragon breathes bright fire',
      'The ansient dragon breathes bright fire'
    );
    expect(fuzzyRes.accuracy).toBeGreaterThanOrEqual(0.9);
    expect(fuzzyRes.tier).toBe('crit');
    expect(fuzzyRes.missingWords).toEqual([]);
  });

  it('scoreSpokenPhrase đạt ngưỡng hit (0.75 <= accuracy < 0.90) khi thiếu 1 phần nhỏ từ khóa', () => {
    const res = scoreSpokenPhrase(
      'The brave knight guards the castle gate',
      'The brave knight guards castle gate'
    );
    expect(res.accuracy).toBeGreaterThanOrEqual(0.75);
    expect(res.accuracy).toBeLessThan(0.9);
    expect(res.tier).toBe('hit');
    expect(res.missingWords).toContain('the');
    expect(VOICE_CHANT_MULTIPLIERS[res.tier]).toBe(1.35);

    // Đúng đúng biên 75% (3/4 từ)
    const boundaryRes = scoreSpokenPhrase(
      'Brave knights protect peace',
      'Brave knights protect'
    );
    expect(boundaryRes.accuracy).toBe(0.75);
    expect(boundaryRes.tier).toBe('hit');
    expect(boundaryRes.missingWords).toEqual(['peace']);
  });

  it('scoreSpokenPhrase trả về miss (< 0.75) khi đọc thiếu nhiều từ, sai hoàn toàn hoặc trống', () => {
    const shortRes = scoreSpokenPhrase(
      'The brave knight guards the gate',
      'The brave'
    );
    expect(shortRes.accuracy).toBeLessThan(0.75);
    expect(shortRes.tier).toBe('miss');
    expect(shortRes.missingWords.length).toBeGreaterThanOrEqual(4);

    const emptyRes = scoreSpokenPhrase('Knowledge is power', '   ');
    expect(emptyRes.accuracy).toBe(0);
    expect(emptyRes.tier).toBe('miss');
    expect(emptyRes.missingWords).toEqual(['knowledge', 'is', 'power']);

    const wrongRes = scoreSpokenPhrase(
      'Knowledge is power in battle',
      'banana orange mountain river'
    );
    expect(wrongRes.accuracy).toBeLessThan(0.75);
    expect(wrongRes.tier).toBe('miss');
  });

  it('scoreSpokenPhrase giảm điểm khi spam quá nhiều từ nhiễu không liên quan', () => {
    const spammed = scoreSpokenPhrase(
      'Brave knights guard the gate',
      'apple banana orange car train brave knights guard the gate dog cat house tree'
    );
    expect(spammed.accuracy).toBeLessThan(0.75);
    expect(spammed.tier).toBe('miss');
  });
});

describe('voiceAndSyntax — Syntax Weaver Generator & Verifier', () => {
  it('buildSyntaxPuzzle tách câu trung bình và dài thành đúng 5–8 mảnh và bảo toàn toàn bộ từ', () => {
    const sentences = [
      'The brave knight walks across the quiet meadow',
      'She has already finished the report for the morning meeting at the guild',
      'Not only did the guardian master ancient syntax, but he also conquered every shadow in the citadel',
    ];

    for (const sentence of sentences) {
      const puzzle = buildSyntaxPuzzle(sentence, 'Gợi ý tiếng Việt');
      expect(puzzle.chunks.length).toBeGreaterThanOrEqual(5);
      expect(puzzle.chunks.length).toBeLessThanOrEqual(8);
      expect(puzzle.orderedIds).toHaveLength(puzzle.chunks.length);
      expect(puzzle.hintVi).toBe('Gợi ý tiếng Việt');

      // Bảo toàn đầy đủ toàn bộ từ theo thứ tự đúng
      const orderedText = [...puzzle.chunks]
        .sort((a, b) => a.correctIndex - b.correctIndex)
        .map((c) => c.text)
        .join(' ');
      expect(orderedText).toBe(puzzle.originalSentence);
    }
  });

  it('buildSyntaxPuzzle luôn xáo trộn ra thứ tự khác với bản gốc', () => {
    const sentence = 'We usually meet our friends near the old village bridge';
    for (let run = 0; run < 20; run += 1) {
      const puzzle = buildSyntaxPuzzle(sentence);
      const shuffledText = puzzle.chunks.map((c) => c.text).join(' ');
      expect(shuffledText.toLowerCase()).not.toBe(
        puzzle.originalSentence.toLowerCase()
      );
    }
  });

  it('buildSyntaxPuzzle dùng câu dự phòng hợp lệ khi câu đầu vào rỗng hoặc quá ngắn (< 5 từ)', () => {
    const puzzle = buildSyntaxPuzzle('Too short');
    expect(puzzle.chunks.length).toBeGreaterThanOrEqual(5);
    expect(puzzle.chunks.length).toBeLessThanOrEqual(8);
    expect(verifySyntaxOrder(puzzle.orderedIds, puzzle)).toBe(true);
  });

  it('verifySyntaxOrder chấp nhận thứ tự đúng và từ chối thứ tự sai, thiếu mảnh hoặc trùng ID', () => {
    const puzzle = buildSyntaxPuzzle(
      'The merchant checked every silver clock before sunrise'
    );

    expect(verifySyntaxOrder(puzzle.orderedIds, puzzle)).toBe(true);

    // Đảo 2 mảnh đầu -> sai
    const swapped = [...puzzle.orderedIds];
    [swapped[0], swapped[1]] = [swapped[1], swapped[0]];
    expect(verifySyntaxOrder(swapped, puzzle)).toBe(false);

    // Thiếu mảnh -> sai
    expect(verifySyntaxOrder(puzzle.orderedIds.slice(0, -1), puzzle)).toBe(false);

    // Lặp lại cùng 1 ID -> sai
    const duplicated = [...puzzle.orderedIds.slice(0, -1), puzzle.orderedIds[0]];
    expect(verifySyntaxOrder(duplicated, puzzle)).toBe(false);

    // ID không tồn tại -> sai
    const unknown = [...puzzle.orderedIds.slice(0, -1), 'unknown_id'];
    expect(verifySyntaxOrder(unknown, puzzle)).toBe(false);
  });

  it('verifySyntaxOrder chấp nhận đúng khi câu có 2 mảnh giống hệt chữ nhau bị hoán đổi vị trí ID', () => {
    // Câu 6 từ -> tách đúng 6 mảnh đơn, trong đó có 2 mảnh đều là "the"
    const puzzle = buildSyntaxPuzzle('the knight met the brave dragon');
    expect(puzzle.chunks.length).toBe(6);

    const orderedChunks = [...puzzle.chunks].sort(
      (a, b) => a.correctIndex - b.correctIndex
    );
    const theIndices = orderedChunks
      .map((chunk, idx) => (chunk.text.toLowerCase() === 'the' ? idx : -1))
      .filter((idx) => idx !== -1);

    expect(theIndices).toHaveLength(2);

    // Hoán đổi ID của 2 mảnh "the" giống chữ nhau -> vẫn tạo ra câu giống hệt gốc -> phải hợp lệ
    const altIds = [...puzzle.orderedIds];
    const [firstTheIdx, secondTheIdx] = theIndices;
    [altIds[firstTheIdx], altIds[secondTheIdx]] = [
      altIds[secondTheIdx],
      altIds[firstTheIdx],
    ];

    expect(altIds).not.toEqual(puzzle.orderedIds);
    expect(verifySyntaxOrder(altIds, puzzle)).toBe(true);
  });

  it('bộ câu dự phòng đủ 3 chương (meadow, clockwork, citadel) và đều tạo được puzzle 5–8 mảnh', () => {
    const chapters = ['meadow', 'clockwork', 'citadel'] as const;
    for (const ch of chapters) {
      const list = SYNTAX_FALLBACK_SENTENCES[ch];
      expect(list.length).toBeGreaterThanOrEqual(3);
      for (const item of list) {
        const puzzle = buildSyntaxPuzzle(item.sentence, item.hintVi);
        expect(puzzle.chunks.length).toBeGreaterThanOrEqual(5);
        expect(puzzle.chunks.length).toBeLessThanOrEqual(8);
        expect(verifySyntaxOrder(puzzle.orderedIds, puzzle)).toBe(true);
      }
    }
  });
});
