import { GoogleGenAI, Type } from '@google/genai';
import express, { type Express, type Request, type Response } from 'express';
import { pronunciationAnalyzeSchema } from './apiSchemas';
import { validateRequest } from './validation';

export type ShadowingFocusCategory = 'ending_sounds' | 'word_stress' | 'intonation';

export type PronunciationIssueType =
  | 'ending_sound'
  | 'word_stress'
  | 'vowel'
  | 'intonation'
  | 'omission';

export interface PronunciationIssueTag {
  word: string;
  issueType: PronunciationIssueType;
  tipVi: string;
}

export interface PronunciationAnalysisResult {
  overallScore: number;
  accuracyScore: number;
  fluencyScore: number;
  intonationScore: number;
  transcriptHeard: string;
  issueTags: PronunciationIssueTag[];
  praiseVi: string;
  drillAdviceVi: string;
  isFallback?: boolean;
}

export interface PronunciationAnalyzeInput {
  targetSentence: string;
  audioBase64: string;
  mimeType: AllowedAudioMimeType;
  focusCategory: ShadowingFocusCategory;
}

export type AllowedAudioMimeType =
  | 'audio/webm'
  | 'audio/mp4'
  | 'audio/ogg'
  | 'audio/wav';

export const ALLOWED_AUDIO_MIMES: readonly AllowedAudioMimeType[] = [
  'audio/webm',
  'audio/mp4',
  'audio/ogg',
  'audio/wav',
];

export const ALLOWED_FOCUS_CATEGORIES: readonly ShadowingFocusCategory[] = [
  'ending_sounds',
  'word_stress',
  'intonation',
];

export const ALLOWED_ISSUE_TYPES: readonly PronunciationIssueType[] = [
  'ending_sound',
  'word_stress',
  'vowel',
  'intonation',
  'omission',
];

export const MAX_AUDIO_BASE64_BYTES = 3 * 1024 * 1024; // <= 3MB base64

const GEMINI_AUDIO_MODELS = [
  'gemini-2.5-flash',
  'gemini-2.5-flash-lite',
  'gemini-2.0-flash',
] as const;

export function normalizeAudioMimeType(rawMime?: string | null): AllowedAudioMimeType | null {
  if (typeof rawMime !== 'string') return null;
  const base = rawMime.split(';')[0].trim().toLowerCase();
  if ((ALLOWED_AUDIO_MIMES as readonly string[]).includes(base)) {
    return base as AllowedAudioMimeType;
  }
  return null;
}

function clampScore(value: unknown, fallback = 65): number {
  const num = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(num)) return fallback;
  return Math.max(0, Math.min(100, Math.round(num)));
}

function stripJsonCodeFence(rawText: string): string {
  let cleaned = (rawText ?? '').trim();
  const fenceMatch = cleaned.match(/```(?:json)?\s*([\s\S]*?)\s*```/i);
  if (fenceMatch && fenceMatch[1]) {
    cleaned = fenceMatch[1].trim();
  } else {
    cleaned = cleaned
      .replace(/^```(?:json)?\s*/i, '')
      .replace(/\s*```$/i, '')
      .trim();
  }

  const firstBrace = cleaned.indexOf('{');
  const lastBrace = cleaned.lastIndexOf('}');
  if (firstBrace !== -1 && lastBrace > firstBrace) {
    cleaned = cleaned.slice(firstBrace, lastBrace + 1);
  }
  return cleaned;
}

export function buildFallbackPronunciationResult(
  targetSentence = ''
): PronunciationAnalysisResult {
  const safeTarget = targetSentence.trim();
  return {
    overallScore: 68,
    accuracyScore: 70,
    fluencyScore: 68,
    intonationScore: 66,
    transcriptHeard: safeTarget || '(Không thể bóc tách rõ bản ghi âm)',
    issueTags: [],
    praiseVi:
      'Bạn đã hoàn thành lượt thu âm rất chủ động! Hệ thống phân tích AI vừa trả về định dạng chưa chuẩn nên đang hiển thị phản hồi dự phòng.',
    drillAdviceVi:
      'Hãy nghe lại giọng mẫu ở tốc độ 0.8x, chú ý bật rõ phụ âm cuối và trọng âm chính rồi thử soi lại một lượt nhé.',
    isFallback: true,
  };
}

/**
 * Hàm thuần đọc và chuẩn hóa phản hồi JSON từ Gemini AI:
 * - Chấp nhận cả JSON thuần lẫn khối ```json ... ```
 * - Kẹp toàn bộ điểm số vào khoảng 0..100
 * - Trả về fallback an toàn nếu chuỗi không hợp lệ hoặc thiếu trường quan trọng
 */
export function parsePronunciationResponse(
  rawText: string,
  targetSentence = ''
): PronunciationAnalysisResult {
  if (typeof rawText !== 'string' || !rawText.trim()) {
    return buildFallbackPronunciationResult(targetSentence);
  }

  try {
    const cleaned = stripJsonCodeFence(rawText);
    const parsed = JSON.parse(cleaned) as Record<string, unknown>;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return buildFallbackPronunciationResult(targetSentence);
    }

    const hasAnyScore =
      parsed.overallScore !== undefined ||
      parsed.accuracyScore !== undefined ||
      parsed.fluencyScore !== undefined ||
      parsed.intonationScore !== undefined;

    if (!hasAnyScore) {
      return buildFallbackPronunciationResult(targetSentence);
    }

    const accuracyScore = clampScore(parsed.accuracyScore, clampScore(parsed.overallScore, 70));
    const fluencyScore = clampScore(parsed.fluencyScore, clampScore(parsed.overallScore, 70));
    const intonationScore = clampScore(parsed.intonationScore, clampScore(parsed.overallScore, 70));
    const computedAverage = Math.round((accuracyScore + fluencyScore + intonationScore) / 3);
    const overallScore =
      parsed.overallScore !== undefined
        ? clampScore(parsed.overallScore, computedAverage)
        : computedAverage;

    const transcriptHeard =
      typeof parsed.transcriptHeard === 'string' && parsed.transcriptHeard.trim()
        ? parsed.transcriptHeard.trim().slice(0, 400)
        : targetSentence.trim() || '(Chưa nhận diện được lời nói)';

    const rawTags = Array.isArray(parsed.issueTags) ? parsed.issueTags : [];
    const issueTags: PronunciationIssueTag[] = [];
    for (const item of rawTags.slice(0, 8)) {
      if (!item || typeof item !== 'object' || Array.isArray(item)) continue;
      const obj = item as Record<string, unknown>;
      const word = typeof obj.word === 'string' ? obj.word.trim().slice(0, 48) : '';
      const tipVi = typeof obj.tipVi === 'string' ? obj.tipVi.trim().slice(0, 220) : '';
      const rawType = typeof obj.issueType === 'string' ? obj.issueType.trim() : '';
      const issueType: PronunciationIssueType = (
        ALLOWED_ISSUE_TYPES as readonly string[]
      ).includes(rawType)
        ? (rawType as PronunciationIssueType)
        : 'ending_sound';
      if (word && tipVi) {
        issueTags.push({ word, issueType, tipVi });
      }
    }

    const praiseVi =
      typeof parsed.praiseVi === 'string' && parsed.praiseVi.trim()
        ? parsed.praiseVi.trim().slice(0, 320)
        : overallScore >= 75
          ? 'Phát âm rõ ràng, nhịp nói tự tin và bám sát câu mẫu!'
          : 'Bạn đã truyền tải được khung câu cơ bản, tiếp tục rèn đều tay sẽ bật lên rất nhanh.';

    const drillAdviceVi =
      typeof parsed.drillAdviceVi === 'string' && parsed.drillAdviceVi.trim()
        ? parsed.drillAdviceVi.trim().slice(0, 360)
        : 'Nghe chậm 0.8x hai lần, lặp lại từng cụm từ ngắn rồi ghép lại thành câu hoàn chỉnh.';

    return {
      overallScore,
      accuracyScore,
      fluencyScore,
      intonationScore,
      transcriptHeard,
      issueTags,
      praiseVi,
      drillAdviceVi,
    };
  } catch {
    return buildFallbackPronunciationResult(targetSentence);
  }
}

export interface PronunciationValidationResult {
  valid: boolean;
  status?: number;
  error?: string;
  data?: PronunciationAnalyzeInput;
}

export function validatePronunciationInput(raw: unknown): PronunciationValidationResult {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { valid: false, status: 400, error: 'Dữ liệu gửi lên không hợp lệ.' };
  }

  const body = raw as Record<string, unknown>;
  const targetSentence =
    typeof body.targetSentence === 'string' ? body.targetSentence.trim() : '';

  if (targetSentence.length < 3 || targetSentence.length > 350) {
    return {
      valid: false,
      status: 400,
      error: 'Câu mục tiêu (targetSentence) cần dài từ 3 đến 350 ký tự.',
    };
  }

  const rawBase64 = typeof body.audioBase64 === 'string' ? body.audioBase64.trim() : '';
  if (!rawBase64) {
    return {
      valid: false,
      status: 400,
      error: 'Thiếu dữ liệu âm thanh (audioBase64). Hãy bấm Thu Âm trước khi gửi.',
    };
  }

  // Hỗ trợ cả chuỗi base64 thuần lẫn data URL
  let inferredMime: string | undefined;
  const dataUrlMatch = rawBase64.match(
    /^data:(audio\/[a-zA-Z0-9.+-]+(?:;[^,]*)?);base64,([\s\S]+)$/i
  );
  const cleanBase64 = (dataUrlMatch ? dataUrlMatch[2] : rawBase64).replace(/\s+/g, '');
  if (dataUrlMatch?.[1]) {
    inferredMime = dataUrlMatch[1];
  }

  const rawMime =
    typeof body.mimeType === 'string' && body.mimeType.trim()
      ? body.mimeType.trim()
      : inferredMime ?? '';

  const normalizedMime = normalizeAudioMimeType(rawMime);
  if (!normalizedMime) {
    return {
      valid: false,
      status: 400,
      error:
        "Định dạng âm thanh không được hỗ trợ. Chỉ chấp nhận 'audio/webm', 'audio/mp4', 'audio/ogg' hoặc 'audio/wav'.",
    };
  }

  if (cleanBase64.length < 100 || !/^[A-Za-z0-9+/=]+$/.test(cleanBase64)) {
    return {
      valid: false,
      status: 400,
      error: 'Dữ liệu âm thanh base64 quá ngắn hoặc bị lỗi. Hãy thu âm lại rõ hơn.',
    };
  }

  if (Buffer.byteLength(cleanBase64, 'utf8') > MAX_AUDIO_BASE64_BYTES) {
    return {
      valid: false,
      status: 413,
      error:
        'Bản thu âm vượt quá giới hạn 3MB base64. Hãy thu ngắn gọn trong vòng 15 giây.',
    };
  }

  const focusCategory: ShadowingFocusCategory =
    typeof body.focusCategory === 'string' &&
    (ALLOWED_FOCUS_CATEGORIES as readonly string[]).includes(body.focusCategory)
      ? (body.focusCategory as ShadowingFocusCategory)
      : 'ending_sounds';

  return {
    valid: true,
    data: {
      targetSentence,
      audioBase64: cleanBase64,
      mimeType: normalizedMime,
      focusCategory,
    },
  };
}

function isRetryableAudioError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err);
  return (
    msg.includes('503') ||
    msg.includes('429') ||
    msg.includes('UNAVAILABLE') ||
    msg.includes('RESOURCE_EXHAUSTED') ||
    msg.includes('overloaded') ||
    msg.includes('404') ||
    msg.includes('NOT_FOUND')
  );
}

async function callGeminiPronunciationCoach(
  apiKey: string,
  input: PronunciationAnalyzeInput
): Promise<string> {
  const ai = new GoogleGenAI({ apiKey });

  const focusInstructionMap: Record<ShadowingFocusCategory, string> = {
    ending_sounds:
      'Pay special attention to final consonant sounds (/s/, /z/, /t/, /d/, /ed/, /k/, /p/) that Vietnamese speakers frequently drop.',
    word_stress:
      'Pay special attention to primary word stress on multi-syllable academic and IT vocabulary.',
    intonation:
      'Pay special attention to rising/falling sentence intonation, phrasing, lists, tag questions, and natural emphasis.',
  };

  const prompt = [
    `You are an expert English phonetics & shadowing coach helping a Vietnamese learner.`,
    `Target sentence: "${input.targetSentence}"`,
    `Focus category: ${input.focusCategory}`,
    focusInstructionMap[input.focusCategory],
    ``,
    `Listen carefully to the learner's attached audio recording and evaluate their pronunciation objectively and encouragingly.`,
    `Return STRICT JSON only matching this exact structure:`,
    `{`,
    `  "overallScore": integer 0..100,`,
    `  "accuracyScore": integer 0..100,`,
    `  "fluencyScore": integer 0..100,`,
    `  "intonationScore": integer 0..100,`,
    `  "transcriptHeard": "exact English words you heard from the audio (or empty description if silent)",`,
    `  "issueTags": [`,
    `    {`,
    `      "word": "specific mispronounced or dropped word from targetSentence",`,
    `      "issueType": "ending_sound" | "word_stress" | "vowel" | "intonation" | "omission",`,
    `      "tipVi": "concise practical Vietnamese pronunciation tip (max 20 words)"`,
    `    }`,
    `  ],`,
    `  "praiseVi": "1-2 encouraging sentences in Vietnamese highlighting what sounded good",`,
    `  "drillAdviceVi": "1-2 actionable sentences in Vietnamese for the next practice take"`,
    `}`,
    `If the audio is silent, noise-only, or completely off-topic, score below 30 and explain kindly in Vietnamese.`,
  ].join('\n');

  let lastError: unknown;
  for (const model of GEMINI_AUDIO_MODELS) {
    try {
      const response = await ai.models.generateContent({
        model,
        contents: [
          {
            role: 'user',
            parts: [
              {
                inlineData: {
                  mimeType: input.mimeType,
                  data: input.audioBase64,
                },
              },
              { text: prompt },
            ],
          },
        ],
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              overallScore: { type: Type.INTEGER },
              accuracyScore: { type: Type.INTEGER },
              fluencyScore: { type: Type.INTEGER },
              intonationScore: { type: Type.INTEGER },
              transcriptHeard: { type: Type.STRING },
              issueTags: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    word: { type: Type.STRING },
                    issueType: { type: Type.STRING },
                    tipVi: { type: Type.STRING },
                  },
                  required: ['word', 'issueType', 'tipVi'],
                },
              },
              praiseVi: { type: Type.STRING },
              drillAdviceVi: { type: Type.STRING },
            },
            required: [
              'overallScore',
              'accuracyScore',
              'fluencyScore',
              'intonationScore',
              'transcriptHeard',
              'issueTags',
              'praiseVi',
              'drillAdviceVi',
            ],
          },
        },
      });

      if (response.text && response.text.trim()) {
        return response.text;
      }
      lastError = new Error('Gemini không trả về văn bản phân tích phát âm.');
    } catch (err) {
      lastError = err;
      if (!isRetryableAudioError(err)) {
        throw err;
      }
    }
  }

  throw lastError ?? new Error('Không thể gọi Gemini phân tích phát âm lúc này.');
}

export async function handleAnalyzePronunciation(
  req: Request,
  res: Response
): Promise<Response> {
  const validation = validatePronunciationInput(req.body);
  if (!validation.valid || !validation.data) {
    return res.status(validation.status ?? 400).json({ error: validation.error });
  }

  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    return res.status(503).json({
      error:
        'Máy chủ chưa cấu hình GEMINI_API_KEY nên tạm thời chưa thể soi phát âm bằng AI.',
    });
  }

  try {
    const rawText = await callGeminiPronunciationCoach(apiKey, validation.data);
    const result = parsePronunciationResponse(rawText, validation.data.targetSentence);
    return res.json(result);
  } catch (err: unknown) {
    const rawMsg = err instanceof Error ? err.message : String(err);
    console.error('[POST /api/pronunciation/analyze error]', rawMsg);
    return res.status(503).json({
      error:
        'Hệ thống Gemini AI đang bận hoặc quá tải tạm thời. Vui lòng chờ vài giây rồi soi lại nhé!',
    });
  }
}

export function registerPronunciationCoachRoutes(app: Express): void {
  app.post(
    '/api/pronunciation/analyze',
    express.json({ limit: '4mb' }),
    validateRequest({ body: pronunciationAnalyzeSchema }),
    handleAnalyzePronunciation
  );
}
