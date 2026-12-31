import type { NextFunction, Request, Response } from 'express';
import { describe, expect, it, vi } from 'vitest';
import { z } from 'zod';
import {
  cloudSaveCodeParamSchema,
  cloudSavePushSchema,
  dailyDungeonSubmitSchema,
  dungeonGenerateSchema,
  roleplayTurnSchema,
  shareCodeParamSchema,
  shareDungeonScoreSchema,
  ttsRequestSchema,
  writingEvaluateSchema,
} from '../apiSchemas';
import { buildOpenApiSpec } from '../openapiSpec';
import {
  apiJsonErrorHandler,
  formatZodIssues,
  validateRequest,
} from '../validation';

function createMockResponse() {
  const json = vi.fn();
  const status = vi.fn().mockReturnValue({ json });
  const res = {
    locals: {},
    status,
    json,
  } as unknown as Response;
  return { res, status, json };
}

describe('validation middleware & error handler', () => {
  it('1. formatZodIssues chuyển lỗi Zod thành danh sách details ngắn gọn với path lồng nhau', () => {
    const schema = z.object({
      dungeon: z.object({
        title: z.string().min(3, 'Tiêu đề quá ngắn'),
      }),
    });
    const parsed = schema.safeParse({ dungeon: { title: 'a' } });
    expect(parsed.success).toBe(false);
    if (!parsed.success) {
      const formatted = formatZodIssues('body', parsed.error.issues);
      expect(formatted).toEqual([
        {
          location: 'body',
          path: 'dungeon.title',
          message: 'Tiêu đề quá ngắn',
        },
      ]);
    }
  });

  it('2. validateRequest cho qua payload hợp lệ, làm sạch/ép kiểu vào req.body, req.params và res.locals.validated', () => {
    const middleware = validateRequest({
      params: shareCodeParamSchema,
      body: shareDungeonScoreSchema,
    });

    const req = {
      params: { code: 'k7-m9p2 ' },
      body: { playerName: '  HiepSi  ', score: '1500', accuracy: '95' },
      query: {},
    } as unknown as Request;
    const { res, status } = createMockResponse();
    const next = vi.fn() as unknown as NextFunction;

    middleware(req, res, next);

    expect(next).toHaveBeenCalledTimes(1);
    expect(status).not.toHaveBeenCalled();
    expect(req.params.code).toBe('K7M9P2');
    expect(req.body.playerName).toBe('HiepSi');
    expect(req.body.score).toBe(1500);
    expect(req.body.accuracy).toBe(95);
    expect(res.locals.validated).toEqual({
      params: { code: 'K7M9P2' },
      body: expect.objectContaining({
        playerName: 'HiepSi',
        score: 1500,
        accuracy: 95,
      }),
    });
  });

  it('3. validateRequest xử lý an toàn khi req.query là getter chỉ đọc (Express 5) và lưu vào res.locals.validated.query', () => {
    const middleware = validateRequest({
      query: z.object({
        rating: z.coerce.number().int().min(800),
      }),
    });

    const req = {
      params: {},
      body: {},
    } as unknown as Request;
    Object.defineProperty(req, 'query', {
      configurable: true,
      get() {
        return { rating: '1250' };
      },
    });

    const { res, status } = createMockResponse();
    const next = vi.fn() as unknown as NextFunction;

    expect(() => middleware(req, res, next)).not.toThrow();
    expect(next).toHaveBeenCalledTimes(1);
    expect(status).not.toHaveBeenCalled();
    expect(res.locals.validated.query).toEqual({ rating: 1250 });
  });

  it('4. validateRequest chặn payload thiếu trường / sai kiểu / vượt độ dài với HTTP 400 VALIDATION_ERROR và details đúng tên trường', () => {
    const middleware = validateRequest({
      body: writingEvaluateSchema,
    });

    const req = {
      params: {},
      query: {},
      body: { sentence: 'hi' },
    } as unknown as Request;
    const { res, status, json } = createMockResponse();
    const next = vi.fn() as unknown as NextFunction;

    middleware(req, res, next);

    expect(next).not.toHaveBeenCalled();
    expect(status).toHaveBeenCalledWith(400);
    expect(json).toHaveBeenCalledWith(
      expect.objectContaining({
        code: 'VALIDATION_ERROR',
        error: expect.any(String),
        details: expect.arrayContaining([
          expect.objectContaining({
            location: 'body',
            path: 'sentence',
          }),
        ]),
      })
    );
  });

  it('5. validateRequest báo đúng location="params" và location="query" khi params/query không hợp lệ', () => {
    const middleware = validateRequest({
      params: shareCodeParamSchema,
      query: z.object({ limit: z.coerce.number().int().min(1) }),
    });

    const req = {
      params: { code: '00OOII' },
      query: { limit: '0' },
      body: {},
    } as unknown as Request;
    const { res, status, json } = createMockResponse();
    const next = vi.fn() as unknown as NextFunction;

    middleware(req, res, next);

    expect(next).not.toHaveBeenCalled();
    expect(status).toHaveBeenCalledWith(400);
    const payload = json.mock.calls[0][0];
    expect(payload.code).toBe('VALIDATION_ERROR');
    expect(payload.details).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ location: 'params', path: 'code' }),
        expect.objectContaining({ location: 'query', path: 'limit' }),
      ])
    );
  });

  it('6. apiJsonErrorHandler bắt SyntaxError (JSON sai cú pháp) và trả HTTP 400 INVALID_JSON', () => {
    const syntaxErr = new SyntaxError('Unexpected token } in JSON');
    (syntaxErr as unknown as { status: number; body: string }).status = 400;
    (syntaxErr as unknown as { body: string }).body = '{bad';

    const req = {} as Request;
    const { res, status, json } = createMockResponse();
    const next = vi.fn() as unknown as NextFunction;

    apiJsonErrorHandler(syntaxErr, req, res, next);

    expect(next).not.toHaveBeenCalled();
    expect(status).toHaveBeenCalledWith(400);
    expect(json).toHaveBeenCalledWith(
      expect.objectContaining({
        code: 'INVALID_JSON',
        error: expect.any(String),
      })
    );
  });

  it('7. apiJsonErrorHandler bắt lỗi entity.too.large và trả HTTP 413 PAYLOAD_TOO_LARGE', () => {
    const tooLargeErr = Object.assign(new Error('request entity too large'), {
      type: 'entity.too.large',
      status: 413,
    });

    const req = {} as Request;
    const { res, status, json } = createMockResponse();
    const next = vi.fn() as unknown as NextFunction;

    apiJsonErrorHandler(tooLargeErr, req, res, next);

    expect(next).not.toHaveBeenCalled();
    expect(status).toHaveBeenCalledWith(413);
    expect(json).toHaveBeenCalledWith(
      expect.objectContaining({
        code: 'PAYLOAD_TOO_LARGE',
        error: expect.any(String),
      })
    );
  });

  it('8. apiJsonErrorHandler chuyển tiếp lỗi khác sang next(err)', () => {
    const otherErr = new Error('Unexpected database timeout');
    const req = {} as Request;
    const { res, status } = createMockResponse();
    const next = vi.fn() as unknown as NextFunction;

    apiJsonErrorHandler(otherErr, req, res, next);

    expect(status).not.toHaveBeenCalled();
    expect(next).toHaveBeenCalledWith(otherErr);
  });
});

describe('API Zod Schemas contract', () => {
  it('9. writingEvaluateSchema chấp nhận input hợp lệ với default và chặn chuỗi rỗng / vượt 400 ký tự', () => {
    const ok = writingEvaluateSchema.safeParse({
      sentence: '  I practice English speaking every evening.  ',
      targetKeywords: ['practice', 'speaking'],
    });
    expect(ok.success).toBe(true);
    if (ok.success) {
      expect(ok.data.sentence).toBe('I practice English speaking every evening.');
      expect(ok.data.cefrLevel).toBe('A2');
      expect(ok.data.monsterName).toBe('Monster');
    }

    expect(writingEvaluateSchema.safeParse({ sentence: '   ' }).success).toBe(false);
    expect(
      writingEvaluateSchema.safeParse({ sentence: 'a'.repeat(401) }).success
    ).toBe(false);
  });

  it('10. roleplayTurnSchema tương thích cả Duel (userMessage) lẫn Tavern (playerMessage) và chặn turnNumber > 10', () => {
    const duelOk = roleplayTurnSchema.safeParse({
      scenarioId: 'tech_internship_interview',
      turnNumber: 2,
      maxTurns: 4,
      userMessage: 'I verified the bug fix with automated unit tests.',
      history: [{ role: 'npc', text: 'Tell me about your debugging process.' }],
      uiLanguage: 'vi',
    });
    expect(duelOk.success).toBe(true);

    const tavernOk = roleplayTurnSchema.safeParse({
      scenarioId: 'clockwork_merchant',
      turnNumber: 1,
      playerMessage: 'Could you offer me a fair discount?',
      history: [{ role: 'player', text: 'Hello merchant!' }],
    });
    expect(tavernOk.success).toBe(true);

    expect(
      roleplayTurnSchema.safeParse({
        scenarioId: 'tech_internship_interview',
        turnNumber: 11,
        userMessage: 'Hello',
      }).success
    ).toBe(false);

    expect(
      roleplayTurnSchema.safeParse({
        scenarioId: 'tech_internship_interview',
        turnNumber: 1,
      }).success
    ).toBe(false);
  });

  it('11. shareDungeonScoreSchema & shareCodeParamSchema chặn điểm âm, accuracy > 100 và mã chia sẻ sai định dạng', () => {
    const okScore = shareDungeonScoreSchema.safeParse({
      playerName: 'ScholarOne',
      score: 2400,
      accuracy: 88,
    });
    expect(okScore.success).toBe(true);

    expect(shareDungeonScoreSchema.safeParse({ score: -5 }).success).toBe(false);
    expect(
      shareDungeonScoreSchema.safeParse({ score: 100, accuracy: 120 }).success
    ).toBe(false);

    expect(shareCodeParamSchema.safeParse({ code: 'abc' }).success).toBe(false);
    expect(shareCodeParamSchema.safeParse({ code: 'O01I23' }).success).toBe(false);
    const okCode = shareCodeParamSchema.safeParse({ code: ' k7m9p2 ' });
    expect(okCode.success).toBe(true);
    if (okCode.success) {
      expect(okCode.data.code).toBe('K7M9P2');
    }
  });

  it('12. cloudSavePushSchema giữ nguyên field mới trong heroState (.passthrough) và chặn syncCode sai định dạng', () => {
    const pushed = cloudSavePushSchema.safeParse({
      syncCode: 'k7m9p2',
      playerName: 'Hero28',
      heroState: {
        level: 14,
        futureBatch28Flag: true,
        customInventory: ['relic_99'],
      },
    });
    expect(pushed.success).toBe(true);
    if (pushed.success) {
      expect(pushed.data.syncCode).toBe('K7M9P2');
      expect((pushed.data.heroState as Record<string, unknown>).futureBatch28Flag).toBe(
        true
      );
    }

    expect(
      cloudSavePushSchema.safeParse({
        syncCode: 'BAD0O1',
        heroState: { level: 1 },
      }).success
    ).toBe(false);

    expect(
      cloudSavePushSchema.safeParse({
        heroState: null,
      }).success
    ).toBe(false);

    expect(cloudSaveCodeParamSchema.safeParse({ code: '12345O' }).success).toBe(false);
  });

  it('13. dungeonGenerateSchema hỗ trợ cả doc-dungeon lẫn custom-dungeon và chặn text quá ngắn hoặc uiLanguage sai', () => {
    const docOk = dungeonGenerateSchema.safeParse({
      sourceText:
        'Modern cloud services rely on rate limiting and idempotency keys to protect public REST APIs from traffic spikes and minimize network latency.',
      difficulty: 'B1-B2',
      uiLanguage: 'en',
    });
    expect(docOk.success).toBe(true);

    const customOk = dungeonGenerateSchema.safeParse({
      mode: 'topic',
      input: 'System Design',
      difficulty: 'hard',
      wordCount: 8,
    });
    expect(customOk.success).toBe(true);

    expect(
      dungeonGenerateSchema.safeParse({
        sourceText: 'Too short',
        uiLanguage: 'vi',
      }).success
    ).toBe(false);

    expect(
      dungeonGenerateSchema.safeParse({
        mode: 'topic',
        input: 'System Design',
        uiLanguage: 'fr',
      }).success
    ).toBe(false);
  });

  it('14. ttsRequestSchema & dailyDungeonSubmitSchema kiểm duyệt độ dài, voiceName và anti-cheat clearTimeMs', () => {
    expect(
      ttsRequestSchema.safeParse({
        text: 'Latency measures network delay.',
        voiceName: 'Kore',
        style: 'Clear English dictionary pronunciation',
      }).success
    ).toBe(true);

    expect(
      ttsRequestSchema.safeParse({
        text: 'a',
        voiceName: 'UnknownVoice',
      }).success
    ).toBe(false);

    expect(
      dailyDungeonSubmitSchema.safeParse({
        playerId: 'hero_1',
        playerName: 'Knight',
        runDate: '2026-12-13',
        score: 5000,
        clearTimeMs: 12000,
      }).success
    ).toBe(true);

    expect(
      dailyDungeonSubmitSchema.safeParse({
        playerId: 'hero_1',
        playerName: 'Knight',
        runDate: '2026-12-13',
        score: 5000,
        clearTimeMs: 3000,
      }).success
    ).toBe(false);
  });
});

describe('buildOpenApiSpec OpenAPI 3.0.3 contract', () => {
  it('15. buildOpenApiSpec() trả về OpenAPI 3.0.3 hợp lệ với info, servers và đủ 6 tags', () => {
    const spec = buildOpenApiSpec('https://example.lexiquest.test');

    expect(spec.openapi).toBe('3.0.3');
    expect(spec.info.title).toBe('LexiQuest Backend API');
    expect(spec.info.version).toBe('2.0.0');

    const serverUrls = spec.servers.map((s) => s.url);
    expect(serverUrls).toContain('https://example.lexiquest.test');
    expect(serverUrls).toContain('/');
    expect(serverUrls).toContain('https://lexiquest-1.onrender.com');
    expect(serverUrls).toContain('http://localhost:3000');

    const tagNames = spec.tags.map((t) => t.name);
    expect(tagNames).toEqual([
      'System',
      'AI & Learning',
      'Shared Dungeons',
      'Cloud Save',
      'Endgame & Leaderboard',
      'Community & Multiplayer',
      'Classroom Arena',
    ]);
  });

  it('16. buildOpenApiSpec() chứa đủ endpoint chính, components.schemas.ValidationErrorResponse và mọi path bắt đầu bằng /', () => {
    const spec = buildOpenApiSpec();
    const pathKeys = Object.keys(spec.paths);

    expect(pathKeys.length).toBeGreaterThanOrEqual(25);
    for (const p of pathKeys) {
      expect(p.startsWith('/')).toBe(true);
    }

    expect(spec.paths['/health']).toBeDefined();
    expect(spec.paths['/api/openapi.json']).toBeDefined();
    expect(spec.paths['/api/roleplay/turn']).toBeDefined();
    expect(spec.paths['/api/doc-dungeon/share']).toBeDefined();
    expect(spec.paths['/api/writing/evaluate']).toBeDefined();
    expect(spec.paths['/api/cloud-save/push']).toBeDefined();
    expect(spec.paths['/api/guilds/create']).toBeDefined();

    expect(spec.components.schemas.HealthResponse).toBeDefined();
    expect(spec.components.schemas.ValidationErrorResponse).toBeDefined();
  });
});
