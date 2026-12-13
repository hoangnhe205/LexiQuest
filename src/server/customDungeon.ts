import { GoogleGenAI, Type } from '@google/genai';
import type { Express, Request, Response } from 'express';
import { customDungeonGenerateSchema } from './apiSchemas';
import { validateRequest } from './validation';

export type CustomDungeonMode = 'topic' | 'text';
export type CustomDungeonDifficulty = 'easy' | 'medium' | 'hard';

export interface CustomDungeonGenerateInput {
  mode: CustomDungeonMode;
  input: string;
  difficulty: CustomDungeonDifficulty;
  wordCount: number;
}

export interface CustomDungeonWordItem {
  word: string;
  ipa: string;
  meaningVi: string;
  options: [string, string, string, string];
  correctIndex: number;
  exampleEn: string;
  exampleVi: string;
}

export interface CustomDungeonGeneratedPayload {
  dungeonTitle: string;
  bossName: string;
  difficulty: CustomDungeonDifficulty;
  mode: CustomDungeonMode;
  words: CustomDungeonWordItem[];
}

export interface ValidationResult<T> {
  valid: boolean;
  error?: string;
  data?: T;
}

export const MIN_INPUT_LENGTH = 3;
export const MAX_INPUT_LENGTH = 2500;
export const MIN_WORD_COUNT = 6;
export const MAX_WORD_COUNT = 12;
export const DEFAULT_WORD_COUNT = 10;

export const RATE_LIMIT_MAX_REQUESTS = 5;
export const RATE_LIMIT_WINDOW_MS = 5 * 60 * 1000;

const GEMINI_FALLBACK_MODELS = [
  'gemini-2.5-flash',
  'gemini-2.5-flash-lite',
  'gemini-2.0-flash',
] as const;

const ALLOWED_MODES: readonly CustomDungeonMode[] = ['topic', 'text'];
const ALLOWED_DIFFICULTIES: readonly CustomDungeonDifficulty[] = [
  'easy',
  'medium',
  'hard',
];

const ipRateLimitMap = new Map<string, number[]>();

/**
 * Xóa bộ đếm giới hạn tần suất (dùng cho kiểm thử tự động).
 */
export function resetCustomDungeonRateLimit(): void {
  ipRateLimitMap.clear();
}

/**
 * Giới hạn tần suất nhẹ theo IP: tối đa 5 lần / 5 phút.
 */
export function checkCustomDungeonRateLimit(
  ipKey: string,
  nowMs: number = Date.now()
): { allowed: boolean; retryAfterSec: number } {
  const key = ipKey || 'unknown';
  const recent = (ipRateLimitMap.get(key) ?? []).filter(
    (ts) => nowMs - ts < RATE_LIMIT_WINDOW_MS
  );

  if (recent.length >= RATE_LIMIT_MAX_REQUESTS) {
    const oldest = recent[0];
    const retryAfterSec = Math.max(
      1,
      Math.ceil((RATE_LIMIT_WINDOW_MS - (nowMs - oldest)) / 1000)
    );
    ipRateLimitMap.set(key, recent);
    return { allowed: false, retryAfterSec };
  }

  recent.push(nowMs);
  ipRateLimitMap.set(key, recent);
  return { allowed: true, retryAfterSec: 0 };
}

/**
 * Kiểm duyệt đầu vào cho POST /api/dungeon/generate.
 */
export function validateCustomDungeonInput(
  raw: unknown
): ValidationResult<CustomDungeonGenerateInput> {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { valid: false, error: 'Dữ liệu yêu cầu không hợp lệ.' };
  }

  const body = raw as Record<string, unknown>;

  if (
    typeof body.mode !== 'string' ||
    !ALLOWED_MODES.includes(body.mode as CustomDungeonMode)
  ) {
    return {
      valid: false,
      error: "Chế độ tạo hầm ngục (mode) phải là 'topic' hoặc 'text'.",
    };
  }
  const mode = body.mode as CustomDungeonMode;

  if (typeof body.input !== 'string') {
    return { valid: false, error: 'Nội dung đầu vào (input) không được để trống.' };
  }
  const trimmedInput = body.input.trim();
  if (trimmedInput.length < MIN_INPUT_LENGTH) {
    return {
      valid: false,
      error: `Nội dung đầu vào phải có ít nhất ${MIN_INPUT_LENGTH} ký tự.`,
    };
  }
  if (trimmedInput.length > MAX_INPUT_LENGTH) {
    return {
      valid: false,
      error: `Nội dung đầu vào quá dài (tối đa ${MAX_INPUT_LENGTH} ký tự).`,
    };
  }

  let difficulty: CustomDungeonDifficulty = 'medium';
  if (body.difficulty !== undefined) {
    if (
      typeof body.difficulty !== 'string' ||
      !ALLOWED_DIFFICULTIES.includes(body.difficulty as CustomDungeonDifficulty)
    ) {
      return {
        valid: false,
        error: "Độ khó (difficulty) phải là 'easy', 'medium' hoặc 'hard'.",
      };
    }
    difficulty = body.difficulty as CustomDungeonDifficulty;
  }

  let wordCount = DEFAULT_WORD_COUNT;
  if (body.wordCount !== undefined && body.wordCount !== null && body.wordCount !== '') {
    const parsedCount = Number(body.wordCount);
    if (!Number.isFinite(parsedCount)) {
      return {
        valid: false,
        error: `Số lượng từ vựng (wordCount) phải nằm trong khoảng ${MIN_WORD_COUNT} đến ${MAX_WORD_COUNT}.`,
      };
    }
    wordCount = Math.max(
      MIN_WORD_COUNT,
      Math.min(MAX_WORD_COUNT, Math.round(parsedCount))
    );
  }

  return {
    valid: true,
    data: {
      mode,
      input: trimmedInput,
      difficulty,
      wordCount,
    },
  };
}

/**
 * Loại bỏ markdown code fence (```json ... ```) và cắt chuỗi JSON hợp lệ.
 */
export function stripMarkdownJsonFence(rawText: string): string {
  let cleaned = (rawText ?? '').trim();

  // Trích xuất nội dung nằm trong markdown code fence nếu có
  const fenceMatch = cleaned.match(/```(?:json)?\s*([\s\S]*?)\s*```/i);
  if (fenceMatch && fenceMatch[1]) {
    cleaned = fenceMatch[1].trim();
  } else {
    cleaned = cleaned
      .replace(/^```(?:json)?\s*/i, '')
      .replace(/\s*```$/i, '')
      .trim();
  }

  // Nếu vẫn còn chữ thừa bên ngoài object JSON gốc, lấy từ '{' đầu tiên đến '}' cuối cùng
  const firstBrace = cleaned.indexOf('{');
  const lastBrace = cleaned.lastIndexOf('}');
  if (firstBrace !== -1 && lastBrace > firstBrace) {
    cleaned = cleaned.slice(firstBrace, lastBrace + 1);
  }

  return cleaned;
}

/**
 * Parse và chuẩn hóa JSON hầm ngục từ Gemini AI:
 * - Loại bỏ markdown fence nếu có
 * - Đảm bảo mỗi phần tử có đủ 4 đáp án hợp lệ, không trùng nhau (loại bỏ phần tử thiếu đáp án)
 * - Chuẩn hóa correctIndex trong 0..3 và loại trùng từ vựng
 */
export function parseAndNormalizeDungeonJson(
  rawText: string,
  options?: {
    expectedWordCount?: number;
    fallbackTitle?: string;
    difficulty?: CustomDungeonDifficulty;
    mode?: CustomDungeonMode;
  }
): CustomDungeonGeneratedPayload {
  const cleaned = stripMarkdownJsonFence(rawText);
  if (!cleaned) {
    throw new Error('Gemini AI trả về phản hồi rỗng.');
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(cleaned);
  } catch {
    throw new Error('Không thể phân tích JSON hầm ngục từ Gemini AI.');
  }

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new Error('Cấu trúc JSON hầm ngục không hợp lệ.');
  }

  const obj = parsed as Record<string, unknown>;
  const dungeonTitle =
    typeof obj.dungeonTitle === 'string' && obj.dungeonTitle.trim()
      ? obj.dungeonTitle.trim().slice(0, 120)
      : options?.fallbackTitle?.trim() || 'Hầm Ngục Cổ Ngữ AI';

  const bossName =
    typeof obj.bossName === 'string' && obj.bossName.trim()
      ? obj.bossName.trim().slice(0, 100)
      : 'Chúa Tể Hư Không Ngôn Từ';

  const rawWords = Array.isArray(obj.words) ? obj.words : [];
  const seenWords = new Set<string>();
  const normalizedWords: CustomDungeonWordItem[] = [];

  for (const entry of rawWords) {
    if (!entry || typeof entry !== 'object' || Array.isArray(entry)) continue;
    const item = entry as Record<string, unknown>;

    const word = typeof item.word === 'string' ? item.word.trim() : '';
    const meaningVi = typeof item.meaningVi === 'string' ? item.meaningVi.trim() : '';
    if (!word || !meaningVi) continue;

    const wordKey = word.toLowerCase();
    if (seenWords.has(wordKey)) continue;

    if (!Array.isArray(item.options)) continue;

    const rawOptions = item.options.map((o) => String(o ?? '').trim());
    const rawCorrectIdx = Number(item.correctIndex);
    const declaredCorrectText =
      Number.isInteger(rawCorrectIdx) &&
      rawCorrectIdx >= 0 &&
      rawCorrectIdx < rawOptions.length
        ? rawOptions[rawCorrectIdx]
        : '';

    // Loại bỏ đáp án rỗng và đáp án trùng nhau (không phân biệt hoa thường)
    const uniqueOptions: string[] = [];
    const seenOptions = new Set<string>();
    for (const opt of rawOptions) {
      if (!opt) continue;
      const optKey = opt.toLowerCase();
      if (seenOptions.has(optKey)) continue;
      seenOptions.add(optKey);
      uniqueOptions.push(opt);
    }

    // Loại bỏ phần tử thiếu đáp án (< 4 đáp án hợp lệ không trùng nhau)
    if (uniqueOptions.length < 4) continue;

    let finalOptions: string[];
    let finalCorrectIndex = -1;

    // Xác định đáp án đúng ưu tiên theo correctIndex gốc, sau đó so khớp với meaningVi
    const targetAnswerText = declaredCorrectText || meaningVi;
    const targetIdxInUnique = uniqueOptions.findIndex(
      (opt) => opt.toLowerCase() === targetAnswerText.toLowerCase()
    );

    if (targetIdxInUnique >= 0 && targetIdxInUnique < 4) {
      finalOptions = uniqueOptions.slice(0, 4);
      finalCorrectIndex = targetIdxInUnique;
    } else if (targetIdxInUnique >= 4) {
      // Nếu có > 4 đáp án và đáp án đúng nằm ngoài top 4, giữ đáp án đúng trong 4 đáp án
      finalOptions = [...uniqueOptions.slice(0, 3), uniqueOptions[targetIdxInUnique]];
      finalCorrectIndex = 3;
    } else {
      const meaningIdx = uniqueOptions.findIndex(
        (opt) => opt.toLowerCase() === meaningVi.toLowerCase()
      );
      if (meaningIdx >= 0 && meaningIdx < 4) {
        finalOptions = uniqueOptions.slice(0, 4);
        finalCorrectIndex = meaningIdx;
      } else if (
        Number.isInteger(rawCorrectIdx) &&
        rawCorrectIdx >= 0 &&
        rawCorrectIdx < 4
      ) {
        finalOptions = uniqueOptions.slice(0, 4);
        finalCorrectIndex = rawCorrectIdx;
      } else {
        finalOptions = uniqueOptions.slice(0, 4);
        finalCorrectIndex = 0;
      }
    }

    const ipa = typeof item.ipa === 'string' ? item.ipa.trim() : '';
    const exampleEn =
      typeof item.exampleEn === 'string' && item.exampleEn.trim()
        ? item.exampleEn.trim()
        : `We study "${word}" in this dungeon.`;
    const exampleVi =
      typeof item.exampleVi === 'string' && item.exampleVi.trim()
        ? item.exampleVi.trim()
        : meaningVi;

    seenWords.add(wordKey);
    normalizedWords.push({
      word,
      ipa,
      meaningVi,
      options: [
        finalOptions[0],
        finalOptions[1],
        finalOptions[2],
        finalOptions[3],
      ],
      correctIndex: finalCorrectIndex,
      exampleEn,
      exampleVi,
    });
  }

  const limit = options?.expectedWordCount
    ? Math.max(MIN_WORD_COUNT, Math.min(MAX_WORD_COUNT, options.expectedWordCount))
    : MAX_WORD_COUNT;

  const finalWords = normalizedWords.slice(0, limit);
  if (finalWords.length === 0) {
    throw new Error('Không tìm thấy từ vựng hợp lệ nào trong phản hồi của Gemini AI.');
  }

  return {
    dungeonTitle,
    bossName,
    difficulty: options?.difficulty ?? 'medium',
    mode: options?.mode ?? 'topic',
    words: finalWords,
  };
}

function buildDungeonPrompt(params: CustomDungeonGenerateInput): string {
  const difficultyGuide =
    params.difficulty === 'easy'
      ? 'EASY (CEFR A1-A2): high-frequency everyday English words, clear simple example sentences.'
      : params.difficulty === 'hard'
        ? 'HARD (CEFR B2-C1): advanced academic/professional/nuanced English words, rich context sentences, and plausible distractor meanings.'
        : 'MEDIUM (CEFR B1): practical intermediate English words useful in study and work, natural example sentences.';

  const sourceInstruction =
    params.mode === 'text'
      ? [
          `MODE: Extract vocabulary from the user's English passage below.`,
          `Pick the ${params.wordCount} most useful English words or short phrases directly from the passage (if the passage has fewer distinct target words, supplement with closely related vocabulary from the same context to reach EXACTLY ${params.wordCount} items).`,
          `User Passage:\n"""\n${params.input}\n"""`,
        ].join('\n')
      : [
          `MODE: Generate vocabulary by topic.`,
          `Topic: "${params.input}"`,
          `Select EXACTLY ${params.wordCount} high-value, distinct English vocabulary words fitting this topic.`,
        ].join('\n');

  return [
    `You are the Dungeon Master AI for LexiQuest, a Vietnamese pixel-RPG English vocabulary game.`,
    `Difficulty: ${difficultyGuide}`,
    sourceInstruction,
    ``,
    `Return ONLY a valid JSON object (no markdown fences, no commentary) with this exact structure:`,
    `- dungeonTitle: epic RPG-style dungeon name in Vietnamese matching the theme (e.g. "Pháo Đài Mã Nguồn", "Mê Cung Học Thuật IELTS").`,
    `- bossName: cool themed final boss name in Vietnamese or English-Vietnamese RPG style (e.g. "Chúa Tể NullPointer", "Archmage of Syntax").`,
    `- words: array of EXACTLY ${params.wordCount} unique vocabulary objects, each with:`,
    `  * word: English vocabulary word or short phrase`,
    `  * ipa: IPA phonetic transcription (e.g. "/ˈskæl.ə.bəl/")`,
    `  * meaningVi: concise, accurate Vietnamese meaning`,
    `  * options: array of EXACTLY 4 DISTINCT Vietnamese meanings (1 exact match for meaningVi, 3 plausible wrong Vietnamese meanings)`,
    `  * correctIndex: integer 0..3 matching the exact index of the correct Vietnamese meaning in options (vary correctIndex across 0, 1, 2, 3)`,
    `  * exampleEn: natural English sentence using the exact word`,
    `  * exampleVi: natural Vietnamese translation of exampleEn`,
  ].join('\n');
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

async function callGeminiForCustomDungeon(
  apiKey: string,
  params: CustomDungeonGenerateInput
): Promise<string> {
  const ai = new GoogleGenAI({ apiKey });
  const prompt = buildDungeonPrompt(params);

  let lastError: unknown;

  for (const model of GEMINI_FALLBACK_MODELS) {
    try {
      const response = await ai.models.generateContent({
        model,
        contents: prompt,
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              dungeonTitle: { type: Type.STRING },
              bossName: { type: Type.STRING },
              words: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    word: { type: Type.STRING },
                    ipa: { type: Type.STRING },
                    meaningVi: { type: Type.STRING },
                    options: {
                      type: Type.ARRAY,
                      items: { type: Type.STRING },
                    },
                    correctIndex: { type: Type.INTEGER },
                    exampleEn: { type: Type.STRING },
                    exampleVi: { type: Type.STRING },
                  },
                  required: [
                    'word',
                    'ipa',
                    'meaningVi',
                    'options',
                    'correctIndex',
                    'exampleEn',
                    'exampleVi',
                  ],
                },
              },
            },
            required: ['dungeonTitle', 'bossName', 'words'],
          },
        },
      });

      if (response.text && response.text.trim()) {
        return response.text;
      }
      lastError = new Error('Gemini AI không trả về nội dung JSON.');
    } catch (err) {
      lastError = err;
      if (!isRetryableOrSwitchableAiError(err)) {
        throw err;
      }
    }
  }

  throw lastError ?? new Error('Không thể kết nối tới Gemini AI.');
}

export async function handleGenerateCustomDungeon(
  req: Request,
  res: Response
): Promise<Response> {
  const validation = validateCustomDungeonInput(req.body);
  if (!validation.valid || !validation.data) {
    return res.status(400).json({ error: validation.error });
  }

  const ipKey = req.ip || req.socket?.remoteAddress || 'unknown';
  const rateCheck = checkCustomDungeonRateLimit(ipKey);
  if (!rateCheck.allowed) {
    return res.status(429).json({
      error: `Bạn đã triệu hồi Hầm Ngục AI quá nhanh (tối đa ${RATE_LIMIT_MAX_REQUESTS} lần / 5 phút). Vui lòng thử lại sau ${rateCheck.retryAfterSec} giây.`,
    });
  }

  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    return res.status(503).json({
      error:
        'Máy chủ chưa cấu hình GEMINI_API_KEY nên tạm thời không thể triệu hồi Hầm Ngục AI.',
    });
  }

  try {
    const rawText = await callGeminiForCustomDungeon(apiKey, validation.data);
    const normalized = parseAndNormalizeDungeonJson(rawText, {
      expectedWordCount: validation.data.wordCount,
      fallbackTitle:
        validation.data.mode === 'topic'
          ? `Hầm Ngục: ${validation.data.input.slice(0, 60)}`
          : 'Hầm Ngục Trích Xuất Văn Bản',
      difficulty: validation.data.difficulty,
      mode: validation.data.mode,
    });

    return res.json(normalized);
  } catch (err: unknown) {
    const rawMsg = err instanceof Error ? err.message : String(err);
    console.error('[POST /api/dungeon/generate error]', rawMsg);
    return res.status(503).json({
      error:
        'Gemini AI hiện đang quá tải hoặc gặp sự cố khi triệu hồi Hầm Ngục. Vui lòng thử lại sau ít phút.',
    });
  }
}

export function registerCustomDungeonRoutes(app: Express): void {
  app.post(
    '/api/dungeon/generate',
    validateRequest({ body: customDungeonGenerateSchema }),
    handleGenerateCustomDungeon
  );
}
