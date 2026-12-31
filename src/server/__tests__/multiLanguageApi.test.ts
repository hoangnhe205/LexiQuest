import type { Request, Response } from 'express';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  classroomCreateSessionSchema,
  explainMistakeSchema,
  ttsRequestSchema,
} from '../apiSchemas';
import {
  handleCreateClassroomSession,
  resetClassroomMemoryStore,
} from '../classroomArena';
import {
  explainMistakeWithCache,
  mistakeExplainCache,
} from '../mistakeExplainer';
import { buildOpenApiSpec } from '../openapiSpec';
import { normalizeTtsCacheKey } from '../ttsCache';

function mockRes() {
  const res: any = { locals: {} };
  res.status = vi.fn().mockReturnValue(res);
  res.json = vi.fn().mockReturnValue(res);
  return res as Response & {
    status: ReturnType<typeof vi.fn>;
    json: ReturnType<typeof vi.fn>;
  };
}

describe('Batch 32 — Multi-Language Backend API (EN / JA / ZH)', () => {
  beforeEach(() => {
    mistakeExplainCache.clear();
    resetClassroomMemoryStore();
  });

  it('1. ttsRequestSchema hỗ trợ lang en-US / ja-JP / zh-CN và mặc định en-US', () => {
    const def = ttsRequestSchema.safeParse({ text: 'Hello world' });
    expect(def.success).toBe(true);
    if (def.success) expect(def.data.lang).toBe('en-US');

    const ja = ttsRequestSchema.safeParse({ text: 'こんにちは', lang: 'ja-JP' });
    expect(ja.success).toBe(true);

    const zh = ttsRequestSchema.safeParse({ text: '你好世界', lang: 'zh-CN' });
    expect(zh.success).toBe(true);

    const bad = ttsRequestSchema.safeParse({ text: 'Bonjour', lang: 'fr-FR' });
    expect(bad.success).toBe(false);
  });

  it('2. normalizeTtsCacheKey giữ tương thích ngược cho en-US và tách khóa cho ja-JP / zh-CN', () => {
    const enKey = normalizeTtsCacheKey('Hello World', 'Kore', 'en-US');
    const enDefault = normalizeTtsCacheKey('Hello World', 'Kore');
    const jaKey = normalizeTtsCacheKey('Hello World', 'Kore', 'ja-JP');
    const zhKey = normalizeTtsCacheKey('Hello World', 'Kore', 'zh-CN');

    expect(enKey).toBe('kore::hello world');
    expect(enKey).toBe(enDefault);
    expect(jaKey).toBe('kore::ja-jp::hello world');
    expect(zhKey).toBe('kore::zh-cn::hello world');
    expect(jaKey).not.toBe(zhKey);
  });

  it('3. explainMistakeSchema chấp nhận targetLanguage ja/zh và mặc định en khi bỏ trống', () => {
    const def = explainMistakeSchema.safeParse({
      questionPrompt: 'Prompt',
      chosenAnswer: 'A',
      correctAnswer: 'B',
    });
    expect(def.success).toBe(true);
    if (def.success) expect(def.data.targetLanguage).toBe('en');

    expect(
      explainMistakeSchema.safeParse({
        questionPrompt: 'Prompt',
        chosenAnswer: 'を',
        correctAnswer: 'は',
        targetLanguage: 'ja',
      }).success
    ).toBe(true);

    expect(
      explainMistakeSchema.safeParse({
        questionPrompt: 'Prompt',
        chosenAnswer: '被',
        correctAnswer: '把',
        targetLanguage: 'zh',
      }).success
    ).toBe(true);

    expect(
      explainMistakeSchema.safeParse({
        questionPrompt: 'Prompt',
        chosenAnswer: 'A',
        correctAnswer: 'B',
        targetLanguage: 'kr',
      }).success
    ).toBe(false);
  });

  it('4. explainMistakeWithCache trả local fallback đúng sắc thái JA (trợ từ/Kanji) và ZH (Hán tự/Pinyin)', async () => {
    const jaRes = await explainMistakeWithCache(
      {
        questionPrompt: '私（　）学生です。',
        chosenAnswer: 'を',
        correctAnswer: 'は',
        skillType: 'grammar',
        uiLanguage: 'vi',
        targetLanguage: 'ja',
      },
      { apiKey: '' }
    );
    expect(jaRes.result.source).toBe('fallback');
    expect(jaRes.result.grammarRule.toLowerCase()).toContain('trợ từ');

    const zhRes = await explainMistakeWithCache(
      {
        questionPrompt: '我（　）房间打扫干净了。',
        chosenAnswer: '被',
        correctAnswer: '把',
        skillType: 'grammar',
        uiLanguage: 'vi',
        targetLanguage: 'zh',
      },
      { apiKey: '' }
    );
    expect(zhRes.result.source).toBe('fallback');
    expect(zhRes.result.contrastTip).toContain('Pinyin');
  });

  it('5. LRU cache tách riêng khóa giữa targetLanguage en, ja, zh', async () => {
    const base = {
      questionPrompt: 'Choose the right answer',
      chosenAnswer: 'wrong',
      correctAnswer: 'right',
      uiLanguage: 'vi' as const,
    };
    const rEn = await explainMistakeWithCache(
      { ...base, targetLanguage: 'en' },
      { apiKey: '' }
    );
    const rJa = await explainMistakeWithCache(
      { ...base, targetLanguage: 'ja' },
      { apiKey: '' }
    );
    const rZh = await explainMistakeWithCache(
      { ...base, targetLanguage: 'zh' },
      { apiKey: '' }
    );

    expect(rEn.cacheHit).toBe(false);
    expect(rJa.cacheHit).toBe(false);
    expect(rZh.cacheHit).toBe(false);

    const rJaSecond = await explainMistakeWithCache(
      { ...base, targetLanguage: 'ja' },
      { apiKey: '' }
    );
    expect(rJaSecond.cacheHit).toBe(true);
    expect(rJaSecond.result).toEqual(rJa.result);
    expect(rJaSecond.result.whyWrong).not.toEqual(rEn.result.whyWrong);
  });

  it('6. explainMistakeWithCache truyền targetLanguage vào AI generator', async () => {
    const mockAi = vi.fn().mockResolvedValue(
      JSON.stringify({
        whyWrong: 'Trợ từ で dùng cho nơi diễn ra hành động.',
        grammarRule: 'Địa điểm + で + Động từ.',
        contrastTip: 'Phân biệt で (nơi hành động) và に (tồn tại/đích đến).',
        examples: [{ en: 'カフェで勉強します。', vi: 'Học ở quán cà phê.' }],
      })
    );

    const out = await explainMistakeWithCache(
      {
        questionPrompt: 'カフェ（　）勉強します。',
        chosenAnswer: 'に',
        correctAnswer: 'で',
        uiLanguage: 'vi',
        targetLanguage: 'ja',
      },
      { apiKey: 'test-key', aiGenerator: mockAi }
    );

    expect(out.result.source).toBe('gemini');
    expect(mockAi).toHaveBeenCalledTimes(1);
    expect(mockAi.mock.calls[0][0].targetLanguage).toBe('ja');
  });

  it('7. classroomArena tạo phòng thành công với preset ja-jlpt và zh-hsk', async () => {
    expect(
      classroomCreateSessionSchema.safeParse({
        source: 'preset',
        presetId: 'ja-jlpt',
      }).success
    ).toBe(true);
    expect(
      classroomCreateSessionSchema.safeParse({
        source: 'preset',
        presetId: 'zh-hsk',
      }).success
    ).toBe(true);

    const resJa = mockRes();
    await handleCreateClassroomSession(
      { body: { source: 'preset', presetId: 'ja-jlpt' } } as Request,
      resJa
    );
    const jaOut = resJa.json.mock.calls[0][0];
    expect(jaOut.roomCode).toMatch(/^[1-9]\d{5}$/);
    expect(jaOut.session.totalQuestions).toBeGreaterThanOrEqual(8);
    expect(jaOut.session.settings.presetId).toBe('ja-jlpt');

    const resZh = mockRes();
    await handleCreateClassroomSession(
      { body: { source: 'preset', presetId: 'zh-hsk' } } as Request,
      resZh
    );
    const zhOut = resZh.json.mock.calls[0][0];
    expect(zhOut.roomCode).toMatch(/^[1-9]\d{5}$/);
    expect(zhOut.session.totalQuestions).toBeGreaterThanOrEqual(8);
    expect(zhOut.session.settings.presetId).toBe('zh-hsk');
  });

  it('8. buildOpenApiSpec() phản ánh lang, targetLanguage và preset ja-jlpt / zh-hsk', () => {
    const spec = buildOpenApiSpec();
    const ttsProps = (spec.components.schemas.TtsRequest as any).properties;
    expect(ttsProps.lang.enum).toEqual(['en-US', 'ja-JP', 'zh-CN']);

    const explainProps = (spec.components.schemas.ExplainMistakeRequest as any)
      .properties;
    expect(explainProps.targetLanguage.enum).toEqual(['en', 'ja', 'zh']);

    const clsProps = (spec.components.schemas.ClassroomCreateSessionRequest as any)
      .properties;
    expect(clsProps.presetId.enum).toContain('ja-jlpt');
    expect(clsProps.presetId.enum).toContain('zh-hsk');
  });
});
