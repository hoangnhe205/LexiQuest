import { GoogleGenAI, Type } from '@google/genai';
import express, { type Express, type Request, type Response } from 'express';
import { dungeonFromImageSchema } from './apiSchemas';
import {
  stripMarkdownJsonFence,
  type CustomDungeonDifficulty,
} from './customDungeon';
import { validateRequest } from './validation';

export type VisionMimeType = 'image/jpeg' | 'image/png' | 'image/webp';

export interface VisionDungeonInput {
  imageBase64: string;
  mimeType: VisionMimeType;
  focusNote?: string;
  difficulty: CustomDungeonDifficulty;
}

export interface VisionDungeonWord {
  word: string;
  phonetic: string;
  ipa: string;
  meaningVi: string;
  options: [string, string, string, string];
  correctIndex: number;
  exampleEn: string;
  exampleVi: string;
}

export interface VisionDungeonPayload {
  dungeonTitle: string;
  bossName: string;
  difficulty: CustomDungeonDifficulty;
  mode: 'image';
  words: VisionDungeonWord[];
}

export interface VisionValidationResult {
  valid: boolean;
  status?: number;
  error?: string;
  data?: VisionDungeonInput;
}

export const ALLOWED_VISION_MIMES: readonly VisionMimeType[] = [
  'image/jpeg',
  'image/png',
  'image/webp',
];
export const MAX_IMAGE_BASE64_BYTES = 3 * 1024 * 1024; // <= 3MB base64
export const MIN_VISION_WORDS = 6;
export const MAX_VISION_WORDS = 12;

const GEMINI_VISION_MODELS = [
  'gemini-2.5-flash',
  'gemini-2.5-flash-lite',
  'gemini-2.0-flash',
] as const;

const ALLOWED_DIFFICULTIES: readonly CustomDungeonDifficulty[] = [
  'easy',
  'medium',
  'hard',
];

const FALLBACK_DISTRACTORS_VI = [
  'sự trì hoãn tạm thời',
  'nguyên tắc bảo toàn',
  'quy trình kiểm duyệt',
  'tín hiệu cảnh báo sớm',
  'giải pháp thay thế',
  'khả năng thích nghi',
  'điều kiện tiên quyết',
  'tài nguyên dự phòng',
];

export function validateVisionDungeonInput(raw: unknown): VisionValidationResult {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { valid: false, status: 400, error: 'Dữ liệu ảnh gửi lên không hợp lệ.' };
  }

  const body = raw as Record<string, unknown>;
  const rawBase64 = typeof body.imageBase64 === 'string' ? body.imageBase64.trim() : '';

  if (!rawBase64) {
    return {
      valid: false,
      status: 400,
      error: 'Thiếu dữ liệu hình ảnh (imageBase64). Hãy chụp hoặc chọn một ảnh rõ nét.',
    };
  }

  // Hỗ trợ cả chuỗi base64 thuần lẫn data URL
  let inferredMime: string | undefined;
  const dataUrlMatch = rawBase64.match(
    /^data:(image\/[a-zA-Z0-9.+-]+);base64,([\s\S]+)$/i
  );
  const cleanBase64 = (dataUrlMatch ? dataUrlMatch[2] : rawBase64).replace(/\s+/g, '');
  if (dataUrlMatch?.[1]) {
    inferredMime = dataUrlMatch[1].toLowerCase();
  }

  const rawMime =
    typeof body.mimeType === 'string' && body.mimeType.trim()
      ? body.mimeType.trim().toLowerCase()
      : inferredMime ?? '';

  if (!ALLOWED_VISION_MIMES.includes(rawMime as VisionMimeType)) {
    return {
      valid: false,
      status: 400,
      error:
        "Định dạng ảnh không được hỗ trợ. Chỉ chấp nhận 'image/jpeg', 'image/png' hoặc 'image/webp'.",
    };
  }

  if (cleanBase64.length < 100 || !/^[A-Za-z0-9+/=]+$/.test(cleanBase64)) {
    return {
      valid: false,
      status: 400,
      error: 'Dữ liệu base64 của ảnh bị hỏng hoặc quá nhỏ.',
    };
  }

  if (Buffer.byteLength(cleanBase64, 'utf8') > MAX_IMAGE_BASE64_BYTES) {
    return {
      valid: false,
      status: 413,
      error:
        'Dung lượng ảnh vượt quá giới hạn 3MB sau khi mã hóa base64. Hãy nén hoặc cắt gọn ảnh trước khi quét.',
    };
  }

  const focusNote =
    typeof body.focusNote === 'string' && body.focusNote.trim()
      ? body.focusNote.trim().slice(0, 220)
      : undefined;

  const difficulty: CustomDungeonDifficulty =
    typeof body.difficulty === 'string' &&
    ALLOWED_DIFFICULTIES.includes(body.difficulty as CustomDungeonDifficulty)
      ? (body.difficulty as CustomDungeonDifficulty)
      : 'medium';

  return {
    valid: true,
    data: {
      imageBase64: cleanBase64,
      mimeType: rawMime as VisionMimeType,
      focusNote,
      difficulty,
    },
  };
}

function normalizeVisionWords(rawWords: unknown): VisionDungeonWord[] {
  if (!Array.isArray(rawWords)) return [];

  const seen = new Set<string>();
  const normalized: VisionDungeonWord[] = [];

  for (const entry of rawWords) {
    if (!entry || typeof entry !== 'object' || Array.isArray(entry)) continue;
    const item = entry as Record<string, unknown>;
    const word = typeof item.word === 'string' ? item.word.trim().slice(0, 64) : '';
    const meaningVi =
      typeof item.meaningVi === 'string' ? item.meaningVi.trim().slice(0, 120) : '';
    if (word.length < 2 || !meaningVi) continue;

    const key = word.toLowerCase();
    if (seen.has(key)) continue;

    const phonetic =
      typeof item.phonetic === 'string' && item.phonetic.trim()
        ? item.phonetic.trim().slice(0, 64)
        : typeof item.ipa === 'string' && item.ipa.trim()
          ? item.ipa.trim().slice(0, 64)
          : '';

    const rawOptions = Array.isArray(item.options)
      ? item.options.map((o) => String(o ?? '').trim()).filter(Boolean)
      : [];

    const uniqueOptions: string[] = [];
    const seenOpt = new Set<string>();
    for (const opt of rawOptions) {
      const optKey = opt.toLowerCase();
      if (seenOpt.has(optKey)) continue;
      seenOpt.add(optKey);
      uniqueOptions.push(opt);
    }

    if (!seenOpt.has(meaningVi.toLowerCase())) {
      uniqueOptions.unshift(meaningVi);
      seenOpt.add(meaningVi.toLowerCase());
    }

    let fallbackIdx = 0;
    while (uniqueOptions.length < 4 && fallbackIdx < FALLBACK_DISTRACTORS_VI.length) {
      const candidate = FALLBACK_DISTRACTORS_VI[fallbackIdx];
      fallbackIdx += 1;
      if (!seenOpt.has(candidate.toLowerCase())) {
        seenOpt.add(candidate.toLowerCase());
        uniqueOptions.push(candidate);
      }
    }

    if (uniqueOptions.length < 4) continue;

    const finalOptions = uniqueOptions.slice(0, 4);
    let correctIndex = finalOptions.findIndex(
      (opt) => opt.toLowerCase() === meaningVi.toLowerCase()
    );
    if (correctIndex < 0) {
      finalOptions[0] = meaningVi;
      correctIndex = 0;
    }

    const exampleEn =
      typeof item.exampleEn === 'string' && item.exampleEn.trim()
        ? item.exampleEn.trim().slice(0, 220)
        : `We review "${word}" from our study notes.`;
    const exampleVi =
      typeof item.exampleVi === 'string' && item.exampleVi.trim()
        ? item.exampleVi.trim().slice(0, 220)
        : meaningVi;

    seen.add(key);
    normalized.push({
      word,
      phonetic,
      ipa: phonetic,
      meaningVi,
      options: [
        finalOptions[0],
        finalOptions[1],
        finalOptions[2],
        finalOptions[3],
      ],
      correctIndex,
      exampleEn,
      exampleVi,
    });
  }

  return normalized.slice(0, MAX_VISION_WORDS);
}

export function parseVisionDungeonResponse(
  rawText: string,
  fallbackDifficulty: CustomDungeonDifficulty
): { unreadable: boolean; payload?: VisionDungeonPayload } {
  const cleaned = stripMarkdownJsonFence(rawText);
  if (!cleaned) {
    return { unreadable: true };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(cleaned);
  } catch {
    return { unreadable: true };
  }

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return { unreadable: true };
  }

  const obj = parsed as Record<string, unknown>;
  if (obj.unreadable === true) {
    return { unreadable: true };
  }

  const words = normalizeVisionWords(obj.words);
  if (words.length < MIN_VISION_WORDS) {
    return { unreadable: true };
  }

  const difficulty: CustomDungeonDifficulty =
    typeof obj.difficulty === 'string' &&
    ALLOWED_DIFFICULTIES.includes(obj.difficulty as CustomDungeonDifficulty)
      ? (obj.difficulty as CustomDungeonDifficulty)
      : fallbackDifficulty;

  const dungeonTitle =
    typeof obj.dungeonTitle === 'string' && obj.dungeonTitle.trim()
      ? obj.dungeonTitle.trim().slice(0, 120)
      : 'Hầm Ngục Quét Ảnh Sách';

  const bossName =
    typeof obj.bossName === 'string' && obj.bossName.trim()
      ? obj.bossName.trim().slice(0, 100)
      : 'Hộ Vệ Trang Sách Cổ';

  return {
    unreadable: false,
    payload: {
      dungeonTitle,
      bossName,
      difficulty,
      mode: 'image',
      words,
    },
  };
}

function isRetryableVisionError(err: unknown): boolean {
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

async function callGeminiVisionDungeon(
  apiKey: string,
  input: VisionDungeonInput
): Promise<string> {
  const ai = new GoogleGenAI({ apiKey });

  const prompt = [
    `You are the OCR Dungeon Master AI for LexiQuest, an English learning pixel-RPG for Vietnamese learners.`,
    `Carefully read the text in this study image (textbook page, lecture slide, worksheet, or handwritten notes).`,
    input.focusNote ? `User focus note: "${input.focusNote}"` : '',
    `Target difficulty hint: ${input.difficulty}`,
    ``,
    `Instructions:`,
    `- If the image is too blurry, blank, dark, or contains no readable English vocabulary/terms (fewer than 6 usable terms), set "unreadable": true and "words": [].`,
    `- Otherwise, set "unreadable": false and extract between 6 and 12 of the most important English vocabulary words or terms from the image.`,
    `- Return ONLY valid JSON with:`,
    `  * unreadable: boolean`,
    `  * dungeonTitle: creative Vietnamese RPG dungeon title based on the page topic`,
    `  * bossName: cool RPG boss name matching the topic`,
    `  * difficulty: "easy" | "medium" | "hard" estimated from the text`,
    `  * words: array of 6..12 objects, each with:`,
    `    - word: English word or short term`,
    `    - phonetic: IPA pronunciation (e.g. "/ˈsɪn.tæks/")`,
    `    - meaningVi: concise, accurate Vietnamese meaning`,
    `    - options: array of EXACTLY 4 DISTINCT Vietnamese meanings (1 exact match for meaningVi + 3 plausible distractors)`,
    `    - correctIndex: integer 0..3 pointing to meaningVi in options (vary across 0, 1, 2, 3)`,
    `    - exampleEn: 1 short natural English sentence using the word`,
    `    - exampleVi: concise Vietnamese translation of exampleEn`,
  ]
    .filter(Boolean)
    .join('\n');

  let lastError: unknown;
  for (const model of GEMINI_VISION_MODELS) {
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
                  data: input.imageBase64,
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
              unreadable: { type: Type.BOOLEAN },
              dungeonTitle: { type: Type.STRING },
              bossName: { type: Type.STRING },
              difficulty: { type: Type.STRING },
              words: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    word: { type: Type.STRING },
                    phonetic: { type: Type.STRING },
                    meaningVi: { type: Type.STRING },
                    options: { type: Type.ARRAY, items: { type: Type.STRING } },
                    correctIndex: { type: Type.INTEGER },
                    exampleEn: { type: Type.STRING },
                    exampleVi: { type: Type.STRING },
                  },
                  required: [
                    'word',
                    'phonetic',
                    'meaningVi',
                    'options',
                    'correctIndex',
                    'exampleEn',
                    'exampleVi',
                  ],
                },
              },
            },
            required: ['unreadable', 'dungeonTitle', 'bossName', 'difficulty', 'words'],
          },
        },
      });

      if (response.text && response.text.trim()) {
        return response.text;
      }
      lastError = new Error('Gemini Vision không trả về dữ liệu.');
    } catch (err) {
      lastError = err;
      if (!isRetryableVisionError(err)) {
        throw err;
      }
    }
  }

  throw lastError ?? new Error('Không thể gọi Gemini Vision lúc này.');
}

export async function handleGenerateDungeonFromImage(
  req: Request,
  res: Response
): Promise<Response> {
  const validation = validateVisionDungeonInput(req.body);
  if (!validation.valid || !validation.data) {
    return res.status(validation.status ?? 400).json({ error: validation.error });
  }

  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    return res.status(503).json({
      error:
        'Máy chủ chưa cấu hình GEMINI_API_KEY nên tạm thời không thể quét ảnh sách OCR bằng AI.',
    });
  }

  try {
    const rawText = await callGeminiVisionDungeon(apiKey, validation.data);
    const parsed = parseVisionDungeonResponse(rawText, validation.data.difficulty);

    if (parsed.unreadable || !parsed.payload) {
      return res.status(422).json({
        error:
          'Ảnh quá mờ hoặc không đủ chữ tiếng Anh rõ nét (cần tối thiểu 6 từ vựng). Hãy chụp gần hơn, đủ sáng và thử lại nhé!',
      });
    }

    return res.json(parsed.payload);
  } catch (err: unknown) {
    const rawMsg = err instanceof Error ? err.message : String(err);
    console.error('[POST /api/dungeon/generate-from-image error]', rawMsg);
    return res.status(503).json({
      error:
        'Gemini Vision AI đang quá tải hoặc tạm gián đoạn. Vui lòng chờ vài giây rồi thử quét lại nhé.',
    });
  }
}

export function registerVisionDungeonRoutes(app: Express): void {
  app.post(
    '/api/dungeon/generate-from-image',
    express.json({ limit: '4mb' }),
    validateRequest({ body: dungeonFromImageSchema }),
    handleGenerateDungeonFromImage
  );
}
