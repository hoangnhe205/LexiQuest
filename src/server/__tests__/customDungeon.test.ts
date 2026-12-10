import type { Request, Response } from 'express';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  checkCustomDungeonRateLimit,
  handleGenerateCustomDungeon,
  MAX_INPUT_LENGTH,
  parseAndNormalizeDungeonJson,
  resetCustomDungeonRateLimit,
  validateCustomDungeonInput,
} from '../customDungeon';

function createMockResponse() {
  const json = vi.fn();
  const status = vi.fn().mockReturnValue({ json });
  const res = { status, json } as unknown as Response;
  return { res, status, json };
}

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
  resetCustomDungeonRateLimit();
});

describe('validateCustomDungeonInput', () => {
  it('chấp nhận payload hợp lệ và chuẩn hóa wordCount trong [6, 12] (mặc định 10)', () => {
    const defaultCount = validateCustomDungeonInput({
      mode: 'topic',
      input: 'IT & Lập trình Backend',
      difficulty: 'medium',
    });
    expect(defaultCount.valid).toBe(true);
    expect(defaultCount.data?.wordCount).toBe(10);
    expect(defaultCount.data?.mode).toBe('topic');
    expect(defaultCount.data?.difficulty).toBe('medium');

    const clampedLow = validateCustomDungeonInput({
      mode: 'text',
      input: 'This is a short English paragraph for vocabulary extraction.',
      difficulty: 'easy',
      wordCount: 2,
    });
    expect(clampedLow.valid).toBe(true);
    expect(clampedLow.data?.wordCount).toBe(6);

    const clampedHigh = validateCustomDungeonInput({
      mode: 'topic',
      input: 'IELTS Học thuật',
      difficulty: 'hard',
      wordCount: 25,
    });
    expect(clampedHigh.valid).toBe(true);
    expect(clampedHigh.data?.wordCount).toBe(12);
  });

  it('chặn input rỗng hoặc quá ngắn (< 3 ký tự)', () => {
    expect(
      validateCustomDungeonInput({
        mode: 'topic',
        input: '',
        difficulty: 'easy',
      }).valid
    ).toBe(false);

    expect(
      validateCustomDungeonInput({
        mode: 'topic',
        input: '  ab  ',
        difficulty: 'easy',
      }).valid
    ).toBe(false);

    expect(
      validateCustomDungeonInput({
        mode: 'text',
        input: 'hi',
        difficulty: 'medium',
      }).valid
    ).toBe(false);
  });

  it('chặn input quá dài (> 2500 ký tự)', () => {
    const tooLong = 'a'.repeat(MAX_INPUT_LENGTH + 1);
    const resTooLong = validateCustomDungeonInput({
      mode: 'text',
      input: tooLong,
      difficulty: 'hard',
    });
    expect(resTooLong.valid).toBe(false);

    const exactMax = 'a'.repeat(MAX_INPUT_LENGTH);
    const resExactMax = validateCustomDungeonInput({
      mode: 'text',
      input: exactMax,
      difficulty: 'hard',
    });
    expect(resExactMax.valid).toBe(true);
  });

  it('chặn mode không hợp lệ và difficulty không hợp lệ', () => {
    expect(
      validateCustomDungeonInput({
        mode: 'voice',
        input: 'Business English',
        difficulty: 'medium',
      }).valid
    ).toBe(false);

    expect(
      validateCustomDungeonInput({
        mode: '',
        input: 'Business English',
        difficulty: 'medium',
      }).valid
    ).toBe(false);

    expect(
      validateCustomDungeonInput({
        mode: 'topic',
        input: 'Business English',
        difficulty: 'nightmare',
      }).valid
    ).toBe(false);
  });
});

describe('parseAndNormalizeDungeonJson', () => {
  const samplePayload = {
    dungeonTitle: 'Pháo Đài Mã Nguồn',
    bossName: 'Chúa Tể NullPointer',
    words: [
      {
        word: 'scalable',
        ipa: '/ˈskeɪ.lə.bəl/',
        meaningVi: 'có khả năng mở rộng',
        options: [
          'có khả năng mở rộng',
          'bị lỗi kết nối',
          'chậm chạp',
          'không ổn định',
        ],
        correctIndex: 0,
        exampleEn: 'We designed a scalable architecture for the new API.',
        exampleVi: 'Chúng tôi thiết kế một kiến trúc có khả năng mở rộng cho API mới.',
      },
      {
        word: 'deploy',
        ipa: '/dɪˈplɔɪ/',
        meaningVi: 'triển khai',
        options: ['xóa dữ liệu', 'triển khai', 'biên dịch', 'sao lưu'],
        correctIndex: 1,
        exampleEn: 'The team will deploy the update tonight.',
        exampleVi: 'Nhóm sẽ triển khai bản cập nhật vào tối nay.',
      },
    ],
  };

  it('xử lý đúng JSON thuần không có markdown fence', () => {
    const rawJson = JSON.stringify(samplePayload);
    const result = parseAndNormalizeDungeonJson(rawJson, {
      expectedWordCount: 10,
      difficulty: 'medium',
      mode: 'topic',
    });

    expect(result.dungeonTitle).toBe('Pháo Đài Mã Nguồn');
    expect(result.bossName).toBe('Chúa Tể NullPointer');
    expect(result.words).toHaveLength(2);
    expect(result.words[0].word).toBe('scalable');
    expect(result.words[0].options).toHaveLength(4);
    expect(result.words[0].correctIndex).toBe(0);
    expect(result.words[1].correctIndex).toBe(1);
  });

  it('xử lý đúng JSON bọc trong ```json ... ```', () => {
    const fencedJson = `Đây là kết quả:\n\`\`\`json\n${JSON.stringify(samplePayload, null, 2)}\n\`\`\``;
    const result = parseAndNormalizeDungeonJson(fencedJson, {
      expectedWordCount: 10,
      difficulty: 'hard',
      mode: 'text',
    });

    expect(result.dungeonTitle).toBe('Pháo Đài Mã Nguồn');
    expect(result.bossName).toBe('Chúa Tể NullPointer');
    expect(result.words).toHaveLength(2);
    expect(result.words[1].word).toBe('deploy');
  });

  it('loại bỏ phần tử thiếu đáp án hoặc có đáp án trùng lặp không đủ 4 đáp án riêng biệt', () => {
    const dirtyPayload = {
      dungeonTitle: 'Mê Cung Học Thuật',
      bossName: 'Archmage of Syntax',
      words: [
        // Hợp lệ: đủ 4 đáp án riêng biệt
        samplePayload.words[0],
        // Thiếu đáp án: chỉ có 2 đáp án -> phải bị loại
        {
          word: 'latency',
          ipa: '/ˈleɪ.tən.si/',
          meaningVi: 'độ trễ',
          options: ['độ trễ', 'băng thông'],
          correctIndex: 0,
          exampleEn: 'Low latency improves user experience.',
          exampleVi: 'Độ trễ thấp cải thiện trải nghiệm người dùng.',
        },
        // Có đáp án trùng lặp (chỉ còn 3 đáp án duy nhất) -> phải bị loại
        {
          word: 'redundant',
          ipa: '/rɪˈdʌn.dənt/',
          meaningVi: 'dư thừa',
          options: ['dư thừa', 'Dư Thừa', 'cần thiết', 'tối ưu'],
          correctIndex: 0,
          exampleEn: 'Remove redundant code from the module.',
          exampleVi: 'Xóa mã dư thừa khỏi mô-đun.',
        },
        // Hợp lệ: đủ 4 đáp án riêng biệt
        samplePayload.words[1],
      ],
    };

    const result = parseAndNormalizeDungeonJson(JSON.stringify(dirtyPayload), {
      expectedWordCount: 10,
    });

    expect(result.words).toHaveLength(2);
    expect(result.words.map((w) => w.word)).toEqual(['scalable', 'deploy']);
    for (const item of result.words) {
      expect(item.options).toHaveLength(4);
      const uniqueSet = new Set(item.options.map((o) => o.toLowerCase()));
      expect(uniqueSet.size).toBe(4);
    }
  });
});

describe('Custom Dungeon rate limit & 503 safe fallback', () => {
  it('giới hạn tối đa 5 lượt gọi / 5 phút theo IP', () => {
    const baseTime = 1_700_000_000_000;
    for (let i = 0; i < 5; i++) {
      expect(checkCustomDungeonRateLimit('127.0.0.1', baseTime + i * 1000).allowed).toBe(
        true
      );
    }
    const blocked = checkCustomDungeonRateLimit('127.0.0.1', baseTime + 6000);
    expect(blocked.allowed).toBe(false);
    expect(blocked.retryAfterSec).toBeGreaterThan(0);

    // IP khác vẫn được phép
    expect(checkCustomDungeonRateLimit('10.0.0.2', baseTime + 6000).allowed).toBe(true);
  });

  it('trả về HTTP 503 an toàn khi thiếu GEMINI_API_KEY', async () => {
    vi.stubEnv('GEMINI_API_KEY', '');

    const req = {
      ip: '192.168.1.99',
      body: {
        mode: 'topic',
        input: 'IT & Lập trình',
        difficulty: 'medium',
        wordCount: 8,
      },
    } as Request;

    const { res, status, json } = createMockResponse();
    await handleGenerateCustomDungeon(req, res);

    expect(status).toHaveBeenCalledWith(503);
    expect(json).toHaveBeenCalledWith(
      expect.objectContaining({
        error: expect.stringContaining('GEMINI_API_KEY'),
      })
    );
  });
});
