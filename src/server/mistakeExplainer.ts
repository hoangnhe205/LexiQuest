import { GoogleGenAI, Type } from '@google/genai';
import type { Request, Response } from 'express';
import type { UiLanguage } from '../types/game';
import {
  buildLocalMistakeExplanation,
  type ExplainTargetLanguage,
  type MistakeExplainExample,
  type MistakeExplainInput,
  type MistakeExplainResult,
  type MistakeSkillType,
} from '../utils/mistakeExplainerFallback';
import { LruTtlCache } from './ttsCache';

export {
  buildLocalMistakeExplanation,
  type ExplainTargetLanguage,
  type MistakeExplainExample,
  type MistakeExplainInput,
  type MistakeExplainResult,
  type MistakeSkillType,
};

export const MISTAKE_EXPLAIN_CACHE_MAX_SIZE = 200;
export const MISTAKE_EXPLAIN_CACHE_TTL_MS = 24 * 60 * 60 * 1000; // 24 giờ

const GEMINI_EXPLAIN_MODELS = [
  'gemini-2.5-flash',
  'gemini-2.5-flash-lite',
  'gemini-2.0-flash',
] as const;

export const mistakeExplainCache = new LruTtlCache<MistakeExplainResult>({
  maxSize: MISTAKE_EXPLAIN_CACHE_MAX_SIZE,
  ttlMs: MISTAKE_EXPLAIN_CACHE_TTL_MS,
});

function normalizeKeyPart(raw: string): string {
  return String(raw || '')
    .trim()
    .replace(/\s+/g, ' ')
    .toLowerCase();
}

/**
 * Chuẩn hóa khóa LRU Cache theo (targetLanguage + uiLanguage + questionPrompt + chosenAnswer + correctAnswer).
 */
export function normalizeExplainCacheKey(params: {
  questionPrompt: string;
  chosenAnswer: string;
  correctAnswer: string;
  uiLanguage?: UiLanguage;
  targetLanguage?: ExplainTargetLanguage;
}): string {
  const lang: UiLanguage = params.uiLanguage === 'en' ? 'en' : 'vi';
  const targetLang: ExplainTargetLanguage =
    params.targetLanguage === 'ja' || params.targetLanguage === 'zh'
      ? params.targetLanguage
      : 'en';
  return [
    targetLang,
    lang,
    normalizeKeyPart(params.questionPrompt),
    normalizeKeyPart(params.chosenAnswer),
    normalizeKeyPart(params.correctAnswer),
  ].join('||');
}

function isRetryableOrSwitchableAiError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err);
  return (
    msg.includes('503') ||
    msg.includes('429') ||
    msg.includes('404') ||
    msg.includes('UNAVAILABLE') ||
    msg.includes('RESOURCE_EXHAUSTED') ||
    msg.includes('NOT_FOUND') ||
    msg.includes('FAILED_PRECONDITION') ||
    msg.includes('high demand') ||
    msg.includes('overloaded') ||
    msg.includes('fetch failed')
  );
}

function parseJsonCleanly(rawText: string): Record<string, unknown> {
  const cleaned = rawText
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
  return JSON.parse(cleaned || '{}') as Record<string, unknown>;
}

function sanitizeGeminiExplainPayload(
  parsed: Record<string, unknown>,
  fallback: MistakeExplainResult
): MistakeExplainResult | null {
  const whyWrong =
    typeof parsed.whyWrong === 'string' ? parsed.whyWrong.trim() : '';
  const grammarRule =
    typeof parsed.grammarRule === 'string' ? parsed.grammarRule.trim() : '';
  const contrastTip =
    typeof parsed.contrastTip === 'string' ? parsed.contrastTip.trim() : '';

  if (!whyWrong || !grammarRule || !contrastTip) {
    return null;
  }

  const rawExamples = Array.isArray(parsed.examples) ? parsed.examples : [];
  const examples: MistakeExplainExample[] = rawExamples
    .map((item) => {
      if (!item || typeof item !== 'object') return null;
      const obj = item as Record<string, unknown>;
      const en = typeof obj.en === 'string' ? obj.en.trim() : '';
      const vi = typeof obj.vi === 'string' ? obj.vi.trim() : '';
      if (!en || !vi) return null;
      return { en: en.slice(0, 260), vi: vi.slice(0, 260) };
    })
    .filter((ex): ex is MistakeExplainExample => ex !== null)
    .slice(0, 3);

  return {
    whyWrong: whyWrong.slice(0, 420),
    grammarRule: grammarRule.slice(0, 360),
    contrastTip: contrastTip.slice(0, 360),
    examples: examples.length > 0 ? examples : fallback.examples,
    source: 'gemini',
  };
}

export type ExplainAiGenerator = (
  input: Required<
    Pick<
      MistakeExplainInput,
      | 'questionPrompt'
      | 'chosenAnswer'
      | 'correctAnswer'
      | 'uiLanguage'
      | 'targetLanguage'
    >
  > &
    Pick<MistakeExplainInput, 'skillType' | 'contextSentence'>,
  apiKey: string
) => Promise<string>;

const defaultGeminiExplainGenerator: ExplainAiGenerator = async (
  input,
  apiKey
) => {
  const ai = new GoogleGenAI({ apiKey });
  const isEn = input.uiLanguage === 'en';
  const targetLang = input.targetLanguage;

  const tutorPersona =
    targetLang === 'ja'
      ? isEn
        ? 'You are a concise, encouraging Japanese (JLPT) combat tutor inside LexiQuest. Clearly explain Japanese particle usage (は/が/に/で/を/へ), Kanji readings (Furigana + Romaji), and polite vs plain nuance (です/ます).'
        : 'Bạn là Gia Sư Tiếng Nhật (JLPT) ngắn gọn, dễ hiểu trong game Pixel RPG LexiQuest. Hãy giải thích rõ cách dùng trợ từ (は/が/に/で/を/へ), cách đọc Kanji (Furigana + Romaji) và sắc thái lịch sự (です/ます hay thể thường).'
      : targetLang === 'zh'
        ? isEn
          ? 'You are a concise, encouraging Mandarin Chinese (HSK) combat tutor inside LexiQuest. Clearly explain Simplified Hanzi characters, toned Pinyin, and key Chinese sentence structures (把/被/了/过/的-得-地).'
          : 'Bạn là Gia Sư Tiếng Trung (HSK) ngắn gọn, dễ hiểu trong game Pixel RPG LexiQuest. Hãy giải thích rõ Hán tự giản thể, Pinyin chuẩn dấu thanh điệu và cấu trúc câu tiếng Trung (把/被/了/过/的-得-地).'
        : isEn
          ? 'You are a concise, encouraging English combat tutor inside LexiQuest (a 16-bit Pixel RPG).'
          : 'Bạn là Gia Sư Tiếng Anh Chiến Thuật ngắn gọn, dễ hiểu trong game Pixel RPG LexiQuest.';

  const prompt = [
    tutorPersona,
    `Target Language: ${targetLang}`,
    `Skill Type: ${input.skillType ?? 'vocab'}`,
    `Question Prompt: "${input.questionPrompt}"`,
    input.contextSentence ? `Context Sentence: "${input.contextSentence}"` : '',
    `Player's Wrong Answer: "${input.chosenAnswer}"`,
    `Correct Answer: "${input.correctAnswer}"`,
    '',
    isEn
      ? 'Explain clearly in English why the chosen answer is wrong and how to remember the correct answer:'
      : 'Giải thích rõ ràng, súc tích bằng tiếng Việt tại sao đáp án đã chọn bị sai và mẹo nhớ đáp án đúng:',
    isEn
      ? '- whyWrong: 1-2 crisp sentences comparing chosenAnswer vs correctAnswer in this exact context.'
      : '- whyWrong: 1-2 câu ngắn gọn chỉ rõ vì sao đáp án chọn bị sai và vì sao đáp án đúng mới khớp ngữ cảnh.',
    isEn
      ? '- grammarRule: 1 concise sentence stating the core grammar, collocation, or comprehension rule.'
      : '- grammarRule: 1 câu nêu quy tắc ngữ pháp, từ loại, cụm cố định (collocation) hoặc kỹ năng cốt lõi.',
    isEn
      ? '- contrastTip: 1 memorable tip to distinguish chosenAnswer from correctAnswer quickly.'
      : '- contrastTip: 1 mẹo phân biệt nhanh và ghi nhớ để không nhầm lại giữa hai phương án.',
    '- examples: EXACTLY 2 short, practical bilingual example sentences ({ en, vi }) using the correct form/word naturally.',
  ]
    .filter(Boolean)
    .join('\n');

  const responseSchema = {
    type: Type.OBJECT,
    properties: {
      whyWrong: { type: Type.STRING },
      grammarRule: { type: Type.STRING },
      contrastTip: { type: Type.STRING },
      examples: {
        type: Type.ARRAY,
        items: {
          type: Type.OBJECT,
          properties: {
            en: { type: Type.STRING },
            vi: { type: Type.STRING },
          },
          required: ['en', 'vi'],
        },
      },
    },
    required: ['whyWrong', 'grammarRule', 'contrastTip', 'examples'],
  };

  let lastError: unknown;
  for (const model of GEMINI_EXPLAIN_MODELS) {
    try {
      const response = await ai.models.generateContent({
        model,
        contents: prompt,
        config: {
          responseMimeType: 'application/json',
          responseSchema,
        },
      });
      if (response.text && response.text.trim()) {
        return response.text;
      }
      lastError = new Error('Empty response from Gemini.');
    } catch (err) {
      lastError = err;
      if (!isRetryableOrSwitchableAiError(err)) {
        throw err;
      }
    }
  }

  throw lastError ?? new Error('Unable to reach Gemini models.');
};

export interface ExplainMistakeOptions {
  cache?: LruTtlCache<MistakeExplainResult>;
  apiKey?: string;
  aiGenerator?: ExplainAiGenerator;
}

/**
 * Xử lý giải thích lỗi sai có LRU Cache 200 mục và local fallback an toàn 100% (không bao giờ ném lỗi 500).
 */
export async function explainMistakeWithCache(
  rawInput: MistakeExplainInput,
  options: ExplainMistakeOptions = {}
): Promise<{ result: MistakeExplainResult; cacheHit: boolean }> {
  const uiLanguage: UiLanguage = rawInput.uiLanguage === 'en' ? 'en' : 'vi';
  const targetLanguage: ExplainTargetLanguage =
    rawInput.targetLanguage === 'ja' || rawInput.targetLanguage === 'zh'
      ? rawInput.targetLanguage
      : 'en';
  const normalizedInput = {
    questionPrompt: String(rawInput.questionPrompt ?? '').trim().slice(0, 600),
    chosenAnswer: String(rawInput.chosenAnswer ?? '').trim().slice(0, 300),
    correctAnswer: String(rawInput.correctAnswer ?? '').trim().slice(0, 300),
    skillType: rawInput.skillType,
    contextSentence:
      typeof rawInput.contextSentence === 'string' &&
      rawInput.contextSentence.trim().length > 0
        ? rawInput.contextSentence.trim().slice(0, 500)
        : undefined,
    uiLanguage,
    targetLanguage,
  };

  const cache = options.cache ?? mistakeExplainCache;
  const cacheKey = normalizeExplainCacheKey(normalizedInput);
  const cached = cache.get(cacheKey);
  if (cached) {
    return { result: cached, cacheHit: true };
  }

  const fallback = buildLocalMistakeExplanation(normalizedInput);
  const apiKey = (
    options.apiKey !== undefined
      ? options.apiKey
      : process.env.GEMINI_API_KEY ?? ''
  ).trim();

  if (!apiKey) {
    cache.set(cacheKey, fallback);
    return { result: fallback, cacheHit: false };
  }

  try {
    const generator = options.aiGenerator ?? defaultGeminiExplainGenerator;
    const rawJsonText = await generator(normalizedInput, apiKey);
    const parsed = parseJsonCleanly(rawJsonText);
    const sanitized = sanitizeGeminiExplainPayload(parsed, fallback);
    const finalResult = sanitized ?? fallback;
    cache.set(cacheKey, finalResult);
    return { result: finalResult, cacheHit: false };
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    console.warn('[POST /api/battle/explain-mistake fallback triggered]', msg);
    cache.set(cacheKey, fallback);
    return { result: fallback, cacheHit: false };
  }
}

/**
 * Express handler cho `POST /api/battle/explain-mistake`.
 */
export async function handleExplainMistake(
  req: Request,
  res: Response
): Promise<Response> {
  const body = (req.body ?? {}) as Record<string, unknown>;
  const { result, cacheHit } = await explainMistakeWithCache({
    questionPrompt: String(body.questionPrompt ?? ''),
    chosenAnswer: String(body.chosenAnswer ?? ''),
    correctAnswer: String(body.correctAnswer ?? ''),
    skillType:
      typeof body.skillType === 'string'
        ? (body.skillType as MistakeSkillType)
        : undefined,
    contextSentence:
      typeof body.contextSentence === 'string' ? body.contextSentence : undefined,
    uiLanguage: body.uiLanguage === 'en' ? 'en' : 'vi',
    targetLanguage:
      body.targetLanguage === 'ja' || body.targetLanguage === 'zh'
        ? body.targetLanguage
        : 'en',
  });

  res.setHeader('X-Explain-Cache', cacheHit ? 'HIT' : 'MISS');
  return res.json(result);
}
