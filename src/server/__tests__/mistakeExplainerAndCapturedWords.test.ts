import fs from 'node:fs';
import path from 'node:path';
import type { NextFunction, Request, Response } from 'express';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  capturedWordCreateSchema,
  capturedWordMasterSchema,
  explainMistakeSchema,
} from '../apiSchemas';
import {
  createCapturedWordRecord,
  handleCreateCapturedWord,
  handleListCapturedWords,
  handleMasterCapturedWord,
  listCapturedWordsForSyncCode,
  masterCapturedWordById,
  normalizeCapturedWord,
  resetCapturedWordsMemoryStore,
} from '../capturedWords';
import {
  createCorsMiddleware,
  isAllowedCorsOrigin,
  isAllowedCorsOriginForPath,
  isChromeExtensionOrigin,
} from '../corsConfig';
import {
  MISTAKE_EXPLAIN_CACHE_MAX_SIZE,
  explainMistakeWithCache,
  handleExplainMistake,
  mistakeExplainCache,
  type MistakeExplainResult,
} from '../mistakeExplainer';
import { buildOpenApiSpec } from '../openapiSpec';
import { LruTtlCache } from '../ttsCache';

function createMockExpressRes() {
  const headers: Record<string, string> = {};
  const json = vi.fn().mockImplementation(function (this: Response) {
    return this;
  });
  const end = vi.fn().mockImplementation(function (this: Response) {
    return this;
  });
  const status = vi.fn();
  const setHeader = vi.fn((key: string, val: string) => {
    headers[key.toLowerCase()] = String(val);
  });

  const res = {
    locals: {},
    setHeader,
    status,
    json,
    end,
  } as unknown as Response;

  status.mockReturnValue(res);

  return { res, status, json, end, headers };
}

describe('Batch 30 — Schemas: explainMistakeSchema & capturedWordCreateSchema', () => {
  it('1. explainMistakeSchema chấp nhận payload hợp lệ, tự động trim và gán uiLanguage mặc định là "vi"', () => {
    const parsed = explainMistakeSchema.safeParse({
      questionPrompt: '  Choose the right adjective: "A ___ architecture"  ',
      chosenAnswer: '  resilience ',
      correctAnswer: ' resilient ',
      skillType: 'grammar',
      contextSentence: '  A resilient architecture tolerates node failures. ',
    });

    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.questionPrompt).toBe(
        'Choose the right adjective: "A ___ architecture"'
      );
      expect(parsed.data.chosenAnswer).toBe('resilience');
      expect(parsed.data.correctAnswer).toBe('resilient');
      expect(parsed.data.uiLanguage).toBe('vi');
    }
  });

  it('2. explainMistakeSchema từ chối chuỗi rỗng cho questionPrompt, chosenAnswer, correctAnswer', () => {
    expect(
      explainMistakeSchema.safeParse({
        questionPrompt: '   ',
        chosenAnswer: 'wrong',
        correctAnswer: 'right',
      }).success
    ).toBe(false);

    expect(
      explainMistakeSchema.safeParse({
        questionPrompt: 'Valid prompt?',
        chosenAnswer: '',
        correctAnswer: 'right',
      }).success
    ).toBe(false);

    expect(
      explainMistakeSchema.safeParse({
        questionPrompt: 'Valid prompt?',
        chosenAnswer: 'wrong',
        correctAnswer: '   ',
      }).success
    ).toBe(false);
  });

  it('3. explainMistakeSchema từ chối payload vượt quá độ dài tối đa hoặc sai skillType', () => {
    expect(
      explainMistakeSchema.safeParse({
        questionPrompt: 'Q'.repeat(601),
        chosenAnswer: 'A',
        correctAnswer: 'B',
      }).success
    ).toBe(false);

    expect(
      explainMistakeSchema.safeParse({
        questionPrompt: 'Valid?',
        chosenAnswer: 'A'.repeat(301),
        correctAnswer: 'B',
      }).success
    ).toBe(false);

    expect(
      explainMistakeSchema.safeParse({
        questionPrompt: 'Valid?',
        chosenAnswer: 'A',
        correctAnswer: 'B',
        contextSentence: 'C'.repeat(501),
      }).success
    ).toBe(false);

    expect(
      explainMistakeSchema.safeParse({
        questionPrompt: 'Valid?',
        chosenAnswer: 'A',
        correctAnswer: 'B',
        skillType: 'telepathy',
      }).success
    ).toBe(false);
  });

  it('4. capturedWordCreateSchema chấp nhận input hợp lệ và chuẩn hóa syncCode 6 ký tự viết hoa', () => {
    const parsed = capturedWordCreateSchema.safeParse({
      syncCode: ' k7m9p2 ',
      word: '  idempotent ',
      contextSentence: 'An idempotent endpoint handles retries safely.',
      sourceUrl: 'https://example.com/api-design',
      sourceTitle: 'API Design Guide',
      meaningHint: 'bất biến khi lặp lại',
    });

    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.syncCode).toBe('K7M9P2');
      expect(parsed.data.word).toBe('idempotent');
    }
  });

  it('5. capturedWordCreateSchema từ chối từ rỗng, chỉ có dấu câu hoặc vượt quá 80 ký tự', () => {
    expect(
      capturedWordCreateSchema.safeParse({
        syncCode: 'K7M9P2',
        word: '   ',
      }).success
    ).toBe(false);

    expect(
      capturedWordCreateSchema.safeParse({
        syncCode: 'K7M9P2',
        word: '...',
      }).success
    ).toBe(false);

    expect(
      capturedWordCreateSchema.safeParse({
        syncCode: 'K7M9P2',
        word: 'w'.repeat(81),
      }).success
    ).toBe(false);
  });

  it('6. capturedWordCreateSchema & capturedWordMasterSchema chặn syncCode sai định dạng', () => {
    for (const badCode of ['', 'AB12', 'ABCDEFG', 'AB_123', 'AB-123']) {
      expect(
        capturedWordCreateSchema.safeParse({
          syncCode: badCode,
          word: 'resilient',
        }).success
      ).toBe(false);

      expect(
        capturedWordMasterSchema.safeParse({
          syncCode: badCode,
        }).success
      ).toBe(false);
    }
  });
});

describe('Batch 30 — AI Mistake Explainer: LRU Cache & Safe Fallback', () => {
  beforeEach(() => {
    mistakeExplainCache.clear();
  });

  it('7. explainMistakeWithCache trả fallback an toàn (source="fallback") khi không có API key cho cả VI và EN', async () => {
    const viRes = await explainMistakeWithCache(
      {
        questionPrompt: 'Select the right word: "She spoke very ___."',
        chosenAnswer: 'fluent',
        correctAnswer: 'fluently',
        skillType: 'grammar',
        contextSentence: 'She spoke very fluently during the interview.',
        uiLanguage: 'vi',
      },
      { apiKey: '' }
    );

    expect(viRes.cacheHit).toBe(false);
    expect(viRes.result.source).toBe('fallback');
    expect(viRes.result.whyWrong).toContain('fluent');
    expect(viRes.result.whyWrong).toContain('fluently');
    expect(viRes.result.grammarRule.length).toBeGreaterThan(10);
    expect(viRes.result.contrastTip.length).toBeGreaterThan(10);
    expect(viRes.result.examples.length).toBeGreaterThanOrEqual(2);

    const enRes = await explainMistakeWithCache(
      {
        questionPrompt: 'Select the right preposition: "depend ___"',
        chosenAnswer: 'in',
        correctAnswer: 'on',
        skillType: 'grammar',
        uiLanguage: 'en',
      },
      { apiKey: '' }
    );

    expect(enRes.result.source).toBe('fallback');
    expect(enRes.result.whyWrong).toContain('on');
    expect(enRes.result.grammarRule).toContain('preposition');
  });

  it('8. explainMistakeWithCache không ném lỗi 500 mà chuyển về fallback khi Gemini ném lỗi mạng/quá tải', async () => {
    const failingGenerator = vi
      .fn()
      .mockRejectedValue(new Error('503 UNAVAILABLE: model overloaded'));

    const out = await explainMistakeWithCache(
      {
        questionPrompt: 'Meaning of ephemeral?',
        chosenAnswer: 'permanent',
        correctAnswer: 'short-lived',
        skillType: 'vocab',
        uiLanguage: 'vi',
      },
      { apiKey: 'test-key', aiGenerator: failingGenerator }
    );

    expect(failingGenerator).toHaveBeenCalledTimes(1);
    expect(out.result.source).toBe('fallback');
    expect(out.result.whyWrong).toContain('short-lived');
  });

  it('9. LRU Cache hoạt động chuẩn (MISS -> HIT theo khóa chuẩn hóa) và không gọi lại Gemini lần 2', async () => {
    const mockAi = vi.fn().mockResolvedValue(
      JSON.stringify({
        whyWrong: 'Bạn chọn danh từ resilience trong khi sau động từ to-be/remain cần tính từ resilient.',
        grammarRule: 'Sau linking verb (remain, stay, become) cần dùng tính từ (Adjective).',
        contrastTip: 'resilient (tính từ: bền bỉ) vs resilience (danh từ: sự bền bỉ).',
        examples: [
          {
            en: 'Our system remained resilient under load.',
            vi: 'Hệ thống vẫn bền bỉ dưới tải cao.',
          },
        ],
      })
    );

    const first = await explainMistakeWithCache(
      {
        questionPrompt: 'The server remained ___ during peak traffic.',
        chosenAnswer: 'resilience',
        correctAnswer: 'resilient',
        uiLanguage: 'vi',
      },
      { apiKey: 'fake-gemini-key', aiGenerator: mockAi }
    );

    expect(first.cacheHit).toBe(false);
    expect(first.result.source).toBe('gemini');

    // Gọi lần 2 với khoảng trắng thừa & chữ hoa/thường khác nhau -> vẫn phải HIT cache
    const second = await explainMistakeWithCache(
      {
        questionPrompt: '  the   server REMAINED ___ during peak traffic. ',
        chosenAnswer: 'RESILIENCE',
        correctAnswer: 'Resilient',
        uiLanguage: 'vi',
      },
      { apiKey: 'fake-gemini-key', aiGenerator: mockAi }
    );

    expect(second.cacheHit).toBe(true);
    expect(second.result).toEqual(first.result);
    expect(mockAi).toHaveBeenCalledTimes(1);
  });

  it('10. handleExplainMistake gắn đúng header X-Explain-Cache: MISS ở lần đầu và HIT ở lần kế tiếp', async () => {
    const prevKey = process.env.GEMINI_API_KEY;
    process.env.GEMINI_API_KEY = '';
    try {
      const payload = {
        questionPrompt: 'What does mitigate mean?',
        chosenAnswer: 'aggravate',
        correctAnswer: 'reduce severity',
        uiLanguage: 'en',
      };

      const req1 = { body: payload } as unknown as Request;
      const res1 = createMockExpressRes();
      await handleExplainMistake(req1, res1.res);
      expect(res1.headers['x-explain-cache']).toBe('MISS');

      const req2 = { body: payload } as unknown as Request;
      const res2 = createMockExpressRes();
      await handleExplainMistake(req2, res2.res);
      expect(res2.headers['x-explain-cache']).toBe('HIT');
      expect(res2.json).toHaveBeenCalledWith(
        expect.objectContaining({
          source: 'fallback',
          whyWrong: expect.any(String),
        })
      );
    } finally {
      process.env.GEMINI_API_KEY = prevKey;
    }
  });

  it('11. LRU Cache giới hạn tối đa 200 mục và tự đuổi mục cũ nhất khi vượt ngưỡng', async () => {
    expect(MISTAKE_EXPLAIN_CACHE_MAX_SIZE).toBe(200);
    const localCache = new LruTtlCache<MistakeExplainResult>({
      maxSize: MISTAKE_EXPLAIN_CACHE_MAX_SIZE,
      ttlMs: 60_000,
    });

    for (let i = 0; i < 205; i++) {
      await explainMistakeWithCache(
        {
          questionPrompt: `Question #${i}`,
          chosenAnswer: `wrong_${i}`,
          correctAnswer: `right_${i}`,
          uiLanguage: 'vi',
        },
        { cache: localCache, apiKey: '' }
      );
    }

    expect(localCache.size).toBe(200);

    // Mục #0 đã bị đuổi khỏi cache -> gọi lại phải là MISS
    const checkEvicted = await explainMistakeWithCache(
      {
        questionPrompt: 'Question #0',
        chosenAnswer: 'wrong_0',
        correctAnswer: 'right_0',
        uiLanguage: 'vi',
      },
      { cache: localCache, apiKey: '' }
    );
    expect(checkEvicted.cacheHit).toBe(false);
  });
});

describe('Batch 30 — Captured Words Store, Routes & CORS', () => {
  beforeEach(() => {
    resetCapturedWordsMemoryStore();
  });

  it('12. normalizeCapturedWord làm sạch dấu câu bao quanh và createCapturedWordRecord chống trùng lặp pending theo syncCode', async () => {
    expect(normalizeCapturedWord('  "state-of-the-art,"  ')).toBe(
      'state-of-the-art'
    );

    const first = await createCapturedWordRecord(
      {
        syncCode: 'K7M9P2',
        word: '"Idempotent."',
        contextSentence: 'Idempotent operations can be retried safely.',
      },
      { forceMemory: true }
    );
    expect(first.deduplicated).toBe(false);
    expect(first.item.word).toBe('Idempotent');
    expect(first.item.status).toBe('pending');

    // Gửi trùng từ (khác hoa/thường) cho cùng syncCode khi đang pending -> không tạo bản ghi mới
    const dup = await createCapturedWordRecord(
      {
        syncCode: 'k7m9p2',
        word: 'idempotent',
        sourceTitle: 'MDN Docs',
      },
      { forceMemory: true }
    );
    expect(dup.deduplicated).toBe(true);
    expect(dup.item.id).toBe(first.item.id);
    expect(dup.item.sourceTitle).toBe('MDN Docs');

    // SyncCode khác bắt cùng từ đó -> tạo độc lập bình thường
    const otherUser = await createCapturedWordRecord(
      {
        syncCode: 'P4N8R3',
        word: 'idempotent',
      },
      { forceMemory: true }
    );
    expect(otherUser.deduplicated).toBe(false);
    expect(otherUser.item.id).not.toBe(first.item.id);
  });

  it('13. listCapturedWordsForSyncCode trả tối đa 50 từ pending mới nhất kèm tổng số từ mastered', async () => {
    for (let i = 1; i <= 55; i++) {
      await createCapturedWordRecord(
        {
          syncCode: 'HERO30',
          word: `vocabterm${i}`,
          contextSentence: `Sentence number ${i}`,
        },
        { forceMemory: true }
      );
    }

    const listBefore = await listCapturedWordsForSyncCode('HERO30', {
      forceMemory: true,
    });
    expect(listBefore.words.length).toBe(50);
    expect(listBefore.pendingCount).toBe(55);
    expect(listBefore.masteredCount).toBe(0);
    expect(listBefore.words[0].word).toBe('vocabterm55');

    // Đánh dấu thuần hóa 2 từ
    await masterCapturedWordById(listBefore.words[0].id, 'HERO30', {
      forceMemory: true,
    });
    await masterCapturedWordById(listBefore.words[1].id, 'HERO30', {
      forceMemory: true,
    });

    const listAfter = await listCapturedWordsForSyncCode('HERO30', {
      forceMemory: true,
    });
    expect(listAfter.pendingCount).toBe(53);
    expect(listAfter.masteredCount).toBe(2);
  });

  it('14. masterCapturedWordById & Express handlers chỉ cho phép đánh dấu mastered khi khớp syncCode (chống sửa chéo)', async () => {
    const reqCreate = {
      body: {
        syncCode: 'K7M9P2',
        word: 'ubiquitous',
        contextSentence: 'Smartphones have become ubiquitous in daily life.',
      },
    } as unknown as Request;
    const resCreate = createMockExpressRes();
    await handleCreateCapturedWord(reqCreate, resCreate.res);

    const createdPayload = resCreate.json.mock.calls[0][0];
    expect(createdPayload.ok).toBe(true);
    const wordId: string = createdPayload.item.id;

    // Gửi sai syncCode -> phải trả HTTP 403
    const reqWrongOwner = {
      params: { id: wordId },
      body: { syncCode: 'HACKER' },
    } as unknown as Request;
    const resWrongOwner = createMockExpressRes();
    await handleMasterCapturedWord(reqWrongOwner, resWrongOwner.res);
    expect(resWrongOwner.status).toHaveBeenCalledWith(403);

    // Gửi id không tồn tại -> HTTP 404
    const reqMissing = {
      params: { id: '00000000-0000-0000-0000-000000000000' },
      body: { syncCode: 'K7M9P2' },
    } as unknown as Request;
    const resMissing = createMockExpressRes();
    await handleMasterCapturedWord(reqMissing, resMissing.res);
    expect(resMissing.status).toHaveBeenCalledWith(404);

    // Gửi đúng syncCode chủ sở hữu -> thành công HTTP 200 & status='mastered'
    const reqOwner = {
      params: { id: wordId },
      body: { syncCode: 'K7M9P2' },
    } as unknown as Request;
    const resOwner = createMockExpressRes();
    await handleMasterCapturedWord(reqOwner, resOwner.res);
    expect(resOwner.status).not.toHaveBeenCalled();
    expect(resOwner.json).toHaveBeenCalledWith(
      expect.objectContaining({
        ok: true,
        item: expect.objectContaining({
          id: wordId,
          status: 'mastered',
        }),
      })
    );

    // GET danh sách sau khi mastered: pending rỗng, masteredCount = 1
    const reqList = {
      params: { syncCode: 'K7M9P2' },
    } as unknown as Request;
    const resList = createMockExpressRes();
    await handleListCapturedWords(reqList, resList.res);
    expect(resList.json).toHaveBeenCalledWith(
      expect.objectContaining({
        syncCode: 'K7M9P2',
        words: [],
        pendingCount: 0,
        masteredCount: 1,
      })
    );
  });

  it('15. Từ đã mastered nếu bắt lại trên web sẽ được phép tạo bản ghi pending mới để ôn lại', async () => {
    const first = await createCapturedWordRecord(
      { syncCode: 'K7M9P2', word: 'ephemeral' },
      { forceMemory: true }
    );
    await masterCapturedWordById(first.item.id, 'K7M9P2', {
      forceMemory: true,
    });

    const recaptured = await createCapturedWordRecord(
      { syncCode: 'K7M9P2', word: 'ephemeral' },
      { forceMemory: true }
    );
    expect(recaptured.deduplicated).toBe(false);
    expect(recaptured.item.id).not.toBe(first.item.id);
    expect(recaptured.item.status).toBe('pending');
  });

  it('16. CORS cho phép chrome-extension://* trên /api/captured-words* (cả OPTIONS preflight) nhưng chặn ở route khác', () => {
    const extOrigin = 'chrome-extension://abcdefghijklmnopabcdefghijklmnop';

    expect(isChromeExtensionOrigin(extOrigin)).toBe(true);
    expect(isAllowedCorsOrigin(extOrigin)).toBe(false);
    expect(isAllowedCorsOriginForPath(extOrigin, '/api/captured-words')).toBe(
      true
    );
    expect(
      isAllowedCorsOriginForPath(extOrigin, '/api/captured-words/K7M9P2')
    ).toBe(true);
    expect(isAllowedCorsOriginForPath(extOrigin, '/api/pvp/result')).toBe(
      false
    );

    const cors = createCorsMiddleware();

    // OPTIONS preflight tới /api/captured-words -> 204 + Access-Control-Allow-Origin
    const preflightAllowedReq = {
      method: 'OPTIONS',
      originalUrl: '/api/captured-words',
      headers: { origin: extOrigin },
    } as unknown as Request;
    const preflightAllowedRes = createMockExpressRes();
    const next1 = vi.fn() as unknown as NextFunction;

    cors(preflightAllowedReq, preflightAllowedRes.res, next1);
    expect(preflightAllowedRes.status).toHaveBeenCalledWith(204);
    expect(preflightAllowedRes.headers['access-control-allow-origin']).toBe(
      extOrigin
    );
    expect(preflightAllowedRes.headers['access-control-allow-headers']).toContain(
      'Content-Type'
    );

    // OPTIONS preflight tới route khác từ chrome-extension -> 403
    const preflightBlockedReq = {
      method: 'OPTIONS',
      originalUrl: '/api/pvp/result',
      headers: { origin: extOrigin },
    } as unknown as Request;
    const preflightBlockedRes = createMockExpressRes();
    const next2 = vi.fn() as unknown as NextFunction;

    cors(preflightBlockedReq, preflightBlockedRes.res, next2);
    expect(preflightBlockedRes.status).toHaveBeenCalledWith(403);
  });
});

describe('Batch 30 — OpenAPI Spec & Chrome Extension Manifest V3', () => {
  it('17. buildOpenApiSpec() chứa đầy đủ /api/battle/explain-mistake và nhóm /api/captured-words*', () => {
    const spec = buildOpenApiSpec();

    expect(spec.paths['/api/battle/explain-mistake']).toBeDefined();
    expect(spec.paths['/api/captured-words']).toBeDefined();
    expect(spec.paths['/api/captured-words/{syncCode}']).toBeDefined();
    expect(spec.paths['/api/captured-words/{id}/master']).toBeDefined();

    expect(spec.components.schemas.ExplainMistakeRequest).toBeDefined();
    expect(spec.components.schemas.ExplainMistakeResponse).toBeDefined();
    expect(spec.components.schemas.CapturedWordCreateRequest).toBeDefined();
    expect(spec.components.schemas.CapturedWordRecord).toBeDefined();
  });

  it('18. extension/manifest.json đạt chuẩn Manifest V3 và đủ toàn bộ tệp/icon tham chiếu', () => {
    const extDir = path.resolve(process.cwd(), 'extension');
    const manifestPath = path.join(extDir, 'manifest.json');
    expect(fs.existsSync(manifestPath)).toBe(true);

    const raw = fs.readFileSync(manifestPath, 'utf8');
    const manifest = JSON.parse(raw) as Record<string, any>;

    expect(manifest.manifest_version).toBe(3);
    expect(manifest.name).toBe('LexiQuest Web Catcher');
    expect(manifest.permissions).toEqual(
      expect.arrayContaining([
        'contextMenus',
        'storage',
        'activeTab',
        'scripting',
      ])
    );
    expect(manifest.host_permissions).toEqual(
      expect.arrayContaining([
        'https://lexiquest-1.onrender.com/*',
        'http://localhost:3000/*',
      ])
    );

    const requiredFiles = [
      'background.js',
      'content.js',
      'popup.html',
      'popup.css',
      'popup.js',
      'README.md',
      'icons/icon16.png',
      'icons/icon48.png',
      'icons/icon128.png',
    ];
    for (const rel of requiredFiles) {
      const full = path.join(extDir, rel);
      expect(fs.existsSync(full)).toBe(true);
    }

    // Kiểm tra chữ ký file PNG chuẩn cho 3 icon
    for (const iconRel of [
      'icons/icon16.png',
      'icons/icon48.png',
      'icons/icon128.png',
    ]) {
      const buf = fs.readFileSync(path.join(extDir, iconRel));
      expect(buf.subarray(0, 4).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47]))).toBe(
        true
      );
    }
  });
});
