import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';
import swaggerUi from 'swagger-ui-express';
import { fileURLToPath } from 'url';
import { GoogleGenAI, Type } from '@google/genai';
import {
  aiCustomDungeonSchema,
  defineWordSchema,
  explainMistakeSchema,
  generateFarmSchema,
  grammarDoctorSchema,
  scanVocabImageSchema,
  tavernChatSchema,
  ttsRequestSchema,
  writingEvaluateSchema,
} from './src/server/apiSchemas';
import { handleExplainMistake } from './src/server/mistakeExplainer';
import {
  buildOpenApiSpec,
  SWAGGER_DARK_THEME_CSS,
} from './src/server/openapiSpec';
import { apiJsonErrorHandler, validateRequest } from './src/server/validation';
import { healthCheckHandler } from './src/server/health';
import { runSupabaseKeepAlive } from './src/server/supabaseKeepAlive';
import { registerDailyDungeonRoutes } from './src/server/dailyDungeon';
import { registerCustomDungeonRoutes } from './src/server/customDungeon';
import { registerVisionDungeonRoutes } from './src/server/visionDungeon';
import { registerCloudSaveRoutes } from './src/server/cloudSave';
import { registerCommunitySystemRoutes } from './src/server/communitySystems';
import { registerRoleplayTavernRoutes } from './src/server/roleplayTavern';
import { registerRoleplayDuelRoutes } from './src/server/roleplayDuel';
import { registerStudyGuildRoutes } from './src/server/studyGuilds';
import { registerPronunciationCoachRoutes } from './src/server/pronunciationCoach';
import { registerGuildVaultAndStoryRoutes } from './src/server/guildVaultAndStories';
import { registerDocDungeonAndCoachRoutes } from './src/server/docDungeonAndCoach';
import { registerSharedDungeonRoutes } from './src/server/sharedDungeons';
import { registerCapturedWordsRoutes } from './src/server/capturedWords';
import { registerClassroomArenaRoutes } from './src/server/classroomArena';
import {
  createCorsMiddleware,
  isAllowedCorsOrigin,
  isAllowedCorsOriginForPath,
  isChromeExtensionOrigin,
} from './src/server/corsConfig';

export {
  isAllowedCorsOrigin,
  isAllowedCorsOriginForPath,
  isChromeExtensionOrigin,
};
import {
  AI_RATE_LIMIT_MAX_REQUESTS,
  AI_RATE_LIMIT_WINDOW_MS,
  TTS_RATE_LIMIT_MAX_REQUESTS,
  TTS_RATE_LIMIT_WINDOW_MS,
  createRateLimitMiddleware,
  normalizeTtsCacheKey,
  ttsAudioCache,
} from './src/server/ttsCache';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.set('trust proxy', 1);

const isProd = process.env.NODE_ENV === 'production';
const distPath = path.resolve(__dirname, 'dist');
const distAssetsPath = path.join(distPath, 'assets');

// Đăng ký express.static TRƯỚC mọi middleware API & Rate Limiter để không bao giờ chặn/treo file tĩnh JS/CSS/SVG/manifest
if (isProd && fs.existsSync(distPath)) {
  if (fs.existsSync(distAssetsPath)) {
    app.use(
      '/assets',
      express.static(distAssetsPath, {
        immutable: true,
        maxAge: '1y',
        setHeaders(res) {
          res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
        },
      })
    );
  }
  app.use(
    express.static(distPath, {
      index: false,
      setHeaders(res, filePath) {
        const base = path.basename(filePath);
        if (
          base === 'index.html' ||
          base === 'sw.js' ||
          base === 'registerSW.js' ||
          base === 'manifest.webmanifest'
        ) {
          res.setHeader('Cache-Control', 'no-cache');
        } else {
          res.setHeader('Cache-Control', 'public, max-age=86400');
        }
      },
    })
  );
  // Trả 404 ngay cho chunk/asset không tồn tại thay vì trả index.html gây lỗi MIME hoặc treo tải
  app.use('/assets', (_req, res) => {
    res.status(404).type('text/plain').send('Asset not found');
  });
}

app.use(createCorsMiddleware());
app.use(express.json({ limit: '10mb' }));

const PORT = Number(process.env.PORT) || 3000;

const GEMINI_FALLBACK_MODELS = [
  'gemini-2.5-flash',
  'gemini-2.5-flash-lite',
  'gemini-2.0-flash',
] as const;

type GenerateContentParams = Parameters<GoogleGenAI['models']['generateContent']>[0];

function createAiClient() {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY chưa được cấu hình trên máy chủ.');
  }
  return new GoogleGenAI({ apiKey });
}

function isRetryableAiError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err);
  return (
    msg.includes('503') ||
    msg.includes('429') ||
    msg.includes('UNAVAILABLE') ||
    msg.includes('RESOURCE_EXHAUSTED') ||
    msg.includes('high demand') ||
    msg.includes('overloaded') ||
    msg.includes('fetch failed')
  );
}

function isGeoOrModelBlockedError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err);
  return (
    msg.includes('User location is not supported') ||
    msg.includes('FAILED_PRECONDITION') ||
    msg.includes('404') ||
    msg.includes('NOT_FOUND')
  );
}

function formatFriendlyAiError(err: unknown, fallbackMessage: string): { status: number; message: string } {
  const msg = err instanceof Error ? err.message : String(err);
  if (isRetryableAiError(err)) {
    return {
      status: 503,
      message: 'Máy chủ Gemini AI đang quá tải tạm thời. Bạn hãy chờ vài giây rồi thử lại nhé.',
    };
  }
  if (msg.includes('User location is not supported') || msg.includes('FAILED_PRECONDITION')) {
    return {
      status: 503,
      message: 'Khu vực máy chủ hiện tạm bị giới hạn gọi Gemini AI. Vui lòng thử lại sau ít phút.',
    };
  }
  if (msg.includes('GEMINI_API_KEY') || msg.includes('API_KEY_INVALID') || msg.includes('401')) {
    return {
      status: 500,
      message: 'Khóa GEMINI_API_KEY trên máy chủ chưa hợp lệ hoặc chưa được thiết lập.',
    };
  }
  return { status: 502, message: fallbackMessage };
}

function parseAiJson(rawText: string | undefined): Record<string, any> {
  const cleaned = (rawText ?? '{}')
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
  return JSON.parse(cleaned || '{}');
}

async function generateWithFallback(
  ai: GoogleGenAI,
  params: Omit<GenerateContentParams, 'model'> & { model?: string }
) {
  const modelsToTry = params.model
    ? [params.model, ...GEMINI_FALLBACK_MODELS.filter((m) => m !== params.model)]
    : [...GEMINI_FALLBACK_MODELS];

  let lastError: unknown;

  for (const model of modelsToTry) {
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        return await ai.models.generateContent({
          ...params,
          model,
        });
      } catch (err) {
        lastError = err;
        const retryable = isRetryableAiError(err);
        const switchModel = isGeoOrModelBlockedError(err);

        if (!retryable && !switchModel) {
          throw err;
        }
        // Nếu model không tồn tại (404) thì chuyển thẳng sang model tiếp theo
        if (switchModel) break;

        if (attempt === 0) {
          await new Promise((resolve) => setTimeout(resolve, 700));
        }
      }
    }
  }

  throw lastError;
}

// Dự phòng chấm bài viết cục bộ khi Gemini quá tải hoặc bị giới hạn vùng
function evaluateWritingLocally(sentence: string, keywordsList: string[]) {
  const clean = sentence.trim();
  const lower = clean.toLowerCase();
  const words = clean.split(/\s+/).filter(Boolean);
  const hasVietnameseDiacritics = /[àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđ]/i.test(clean);

  const usedKeywords = keywordsList.filter((kw) => {
    const base = kw.toLowerCase().trim();
    if (!base) return false;
    const stem = base.length > 4 ? base.slice(0, -1) : base;
    return lower.includes(base) || lower.includes(stem);
  });

  if (hasVietnameseDiacritics || words.length < 2) {
    return {
      score: 25,
      verdict: 'MISS',
      usedKeywords: [],
      grammarIssues: ['Hãy viết một câu tiếng Anh hoàn chỉnh (tối thiểu 3–4 từ) thay vì tiếng Việt.'],
      feedbackVi: 'Câu quá ngắn hoặc chứa tiếng Việt. Hãy thử viết lại bằng tiếng Anh nhé! (Chấm dự phòng)',
      correctedSentence:
        keywordsList.length > 0
          ? `I will ${keywordsList.join(' and ')} to win this challenge.`
          : 'I am ready to practice English every day.',
      bonusNote: '',
    };
  }

  let score = 52;
  if (words.length >= 5) score += 12;
  if (words.length >= 8) score += 8;
  if (keywordsList.length > 0) {
    score += Math.round((usedKeywords.length / keywordsList.length) * 24);
  } else {
    score += 12;
  }

  const grammarIssues: string[] = [];
  if (!/^[A-Z]/.test(clean)) {
    grammarIssues.push('Nên viết hoa chữ cái đầu câu.');
    score -= 3;
  }
  if (!/[.!?]$/.test(clean)) {
    grammarIssues.push('Nên thêm dấu chấm câu (., !, ?) ở cuối câu.');
    score -= 2;
  }
  if (keywordsList.length > 0 && usedKeywords.length < keywordsList.length) {
    const missing = keywordsList.filter((k) => !usedKeywords.includes(k));
    grammarIssues.push(`Chưa dùng từ khóa mục tiêu: ${missing.join(', ')}.`);
  }

  score = Math.max(30, Math.min(95, score));
  const verdict =
    score >= 85 ? 'CRITICAL' : score >= 65 ? 'HIT' : score >= 40 ? 'GRAZE' : 'MISS';

  const polished =
    clean.charAt(0).toUpperCase() + clean.slice(1) + (/[.!?]$/.test(clean) ? '' : '.');

  return {
    score,
    verdict,
    usedKeywords,
    grammarIssues: grammarIssues.slice(0, 2),
    feedbackVi:
      verdict === 'CRITICAL' || verdict === 'HIT'
        ? 'Câu tiếng Anh rõ nghĩa và bám sát từ khóa mục tiêu. (Chấm dự phòng do AI tạm bận)'
        : 'Bạn đã tạo được ý chính, hãy mở rộng thêm câu và lồng đủ từ khóa nhé. (Chấm dự phòng do AI tạm bận)',
    correctedSentence: polished,
    bonusNote:
      usedKeywords.length > 0
        ? `Đã lồng ghép ${usedKeywords.length}/${keywordsList.length} từ khóa mục tiêu.`
        : '',
  };
}

// Dự phòng Bác Sĩ Ngữ Pháp cục bộ khi toàn bộ model Gemini tạm quá tải (503)
function buildLocalGrammarDiagnosis(writings: any[], weakWords: string[]) {
  const avgScore =
    writings.length > 0
      ? Math.round(
          writings.reduce((acc, w) => acc + (Number(w?.score) || 0), 0) / writings.length
        )
      : 65;

  const sampleBad = writings[0]?.sentence
    ? String(writings[0].sentence)
    : 'I ready to practice more challenge';
  const sampleGood = writings[0]?.correctedSentence
    ? String(writings[0].correctedSentence)
    : 'I am ready to practice hard and conquer this challenge.';

  const weakWordText =
    weakWords.length > 0
      ? `Các từ cần ôn lại nhiều hơn: ${weakWords.slice(0, 5).join(', ')}.`
      : 'Hãy tiếp tục luyện viết các câu đầy đủ chủ ngữ - động từ và dùng từ nối tự nhiên.';

  return {
    summaryVi: `Hệ thống AI chính đang quá tải nên kích hoạt phân tích nhanh cục bộ. Điểm viết trung bình gần đây của bạn đạt khoảng ${avgScore}/100. ${weakWordText}`,
    strengthsVi:
      'Bạn chủ động lồng ghép từ khóa mục tiêu vào câu và diễn đạt được ý chính khá rõ ràng.',
    patterns: [
      {
        titleVi: 'Thiếu động từ to-be hoặc động từ chính rõ ràng',
        explanationVi:
          'Trong câu có tính từ như ready/happy, tiếng Anh bắt buộc có động từ to-be (am/is/are) và động từ phù hợp đi kèm danh từ.',
        exampleBad: sampleBad,
        exampleGood: sampleGood,
      },
      {
        titleVi: 'Chia danh từ số nhiều & lượng từ (more / many)',
        explanationVi:
          'Sau các lượng từ như more, many hoặc số đếm > 1, danh từ đếm được cần chuyển sang dạng số nhiều (-s/-es).',
        exampleBad: 'I want to do more challenge every day.',
        exampleGood: 'I want to take on more challenges every day.',
      },
    ],
    drills: [
      {
        promptVi: 'Chọn cách viết tự nhiên và đúng ngữ pháp nhất cho câu sau:',
        buggySentence: 'I ___ ready to practice and face new challenges.',
        options: ['am', 'is', 'are', 'be'],
        correctIndex: 0,
        explanationVi: 'Chủ ngữ "I" luôn đi với động từ to-be "am" ở thì hiện tại đơn.',
      },
      {
        promptVi: 'Sửa lỗi danh từ đếm được sau lượng từ "more":',
        buggySentence: 'She wants to overcome more ___ this semester.',
        options: ['challenges', 'challenge', 'challenging', 'challenged'],
        correctIndex: 0,
        explanationVi: '"Challenge" là danh từ đếm được, sau "more" cần dùng số nhiều "challenges".',
      },
      {
        promptVi: 'Chọn cụm động từ (collocation) tự nhiên nhất:',
        buggySentence: 'I practice every day to ___ my fear of speaking English.',
        options: ['overcome', 'do', 'make', 'say'],
        correctIndex: 0,
        explanationVi: 'Động từ "overcome" kết hợp tự nhiên với "fear / challenge / obstacle" (vượt qua).',
      },
    ],
  };
}

// Bộ giới hạn lượt gọi nhẹ theo IP để bảo vệ hạn mức GEMINI_API_KEY miễn phí
const rateLimitStore = new Map<string, number[]>();

function checkRateLimit(
  req: express.Request,
  bucket: string,
  maxRequests: number,
  windowMs: number
): { allowed: boolean; retryAfterSec: number } {
  const ip = req.ip || req.socket.remoteAddress || 'unknown';
  const key = `${bucket}::${ip}`;
  const now = Date.now();
  const timestamps = (rateLimitStore.get(key) ?? []).filter((t) => now - t < windowMs);

  if (timestamps.length >= maxRequests) {
    const oldest = timestamps[0];
    const retryAfterSec = Math.max(1, Math.ceil((windowMs - (now - oldest)) / 1000));
    rateLimitStore.set(key, timestamps);
    return { allowed: false, retryAfterSec };
  }

  timestamps.push(now);
  rateLimitStore.set(key, timestamps);
  return { allowed: true, retryAfterSec: 0 };
}

function normalizeOptions(rawOptions: unknown, rawCorrect: unknown) {
  const arr = Array.isArray(rawOptions)
    ? rawOptions.map((o) => String(o ?? '').trim()).filter(Boolean).slice(0, 4)
    : [];
  while (arr.length < 4) {
    arr.push(`Option ${arr.length + 1}`);
  }
  const idx = Number(rawCorrect);
  const correctIndex = Number.isInteger(idx) && idx >= 0 && idx < arr.length ? idx : 0;
  return { options: arr, correctIndex };
}

// Đóng gói raw PCM (24kHz, 16-bit, mono) từ Gemini TTS thành Buffer WAV chuẩn để trình duyệt phát
function pcmBase64ToWavBuffer(pcmBase64: string, sampleRate = 24000): Buffer {
  const pcmData = Buffer.from(pcmBase64, 'base64');
  const header = Buffer.alloc(44);
  header.write('RIFF', 0);
  header.writeUInt32LE(36 + pcmData.length, 4);
  header.write('WAVE', 8);
  header.write('fmt ', 12);
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20); // PCM
  header.writeUInt16LE(1, 22); // Mono
  header.writeUInt32LE(sampleRate, 24);
  header.writeUInt32LE(sampleRate * 2, 28);
  header.writeUInt16LE(2, 32);
  header.writeUInt16LE(16, 34);
  header.write('data', 36);
  header.writeUInt32LE(pcmData.length, 40);
  return Buffer.concat([header, pcmData]);
}

// Middleware giới hạn tần suất (Sliding Window theo IP) cho các route tốn tài nguyên
const ttsRateLimitMiddleware = createRateLimitMiddleware({
  maxRequests: TTS_RATE_LIMIT_MAX_REQUESTS,
  windowMs: TTS_RATE_LIMIT_WINDOW_MS,
  message:
    'Bạn đã yêu cầu phát âm quá nhanh (tối đa 40 lượt/phút). Vui lòng chờ một lát rồi nghe tiếp nhé!',
});

const aiRateLimitMiddleware = createRateLimitMiddleware({
  maxRequests: AI_RATE_LIMIT_MAX_REQUESTS,
  windowMs: AI_RATE_LIMIT_WINDOW_MS,
  message:
    'Bạn đang gửi yêu cầu AI quá nhanh (tối đa 20 lượt/phút). Vui lòng nghỉ tay một chút rồi thử lại nhé!',
});

app.use('/api/audio/tts', ttsRateLimitMiddleware);
app.use(
  [
    '/api/writing',
    '/api/combat/evaluate-writing',
    '/api/ai',
    '/api/quest/generate-farm',
    '/api/dungeon/generate',
    '/api/dungeon/generate-from-image',
    '/api/doc-dungeon',
    '/api/battle/review-mistakes',
    '/api/battle/explain-mistake',
    '/api/roleplay',
    '/api/pronunciation',
  ],
  aiRateLimitMiddleware
);

app.get('/health', async (req, res) => {
  if (req.query?.db === '1' || req.query?.db === 'true') {
    const database = await runSupabaseKeepAlive({
      force: req.query?.force === '1' || req.query?.force === 'true',
    });
    res.status(200).json({
      status: 'ok',
      uptime: Math.floor(process.uptime()),
      timestamp: Date.now(),
      database,
    });
    return;
  }
  healthCheckHandler(req, res);
});

app.get('/api/health/keepalive', async (req, res) => {
  const database = await runSupabaseKeepAlive({
    force: req.query?.force === '1' || req.query?.force === 'true',
  });
  res.status(200).json({
    status: 'ok',
    uptime: Math.floor(process.uptime()),
    timestamp: Date.now(),
    database,
  });
});

app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok' });
});

// Tài liệu API tương tác OpenAPI 3.0.3 & Swagger UI (không bị AI rate limiter chặn)
app.get('/api/openapi.json', (req, res) => {
  const host = req.get('host');
  const baseUrl = host ? `${req.protocol}://${host}` : undefined;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  return res.json(buildOpenApiSpec(baseUrl));
});

app.use(
  '/api-docs',
  swaggerUi.serve,
  swaggerUi.setup(buildOpenApiSpec(), {
    customSiteTitle: 'LexiQuest API Docs',
    customCss: SWAGGER_DARK_THEME_CSS,
    swaggerOptions: {
      displayRequestDuration: true,
      docExpansion: 'list',
      filter: true,
    },
  })
);

// 1. AI Spell-Forging & CEFR Writing Evaluator: Chấm câu Viết
const handleEvaluateWriting: express.RequestHandler = async (req, res) => {
  const limit = checkRateLimit(req, 'writing', 40, 10 * 60 * 1000);
  if (!limit.allowed) {
    return res.status(429).json({
      error: `Bạn gửi yêu cầu quá nhanh. Hãy thử lại sau ${limit.retryAfterSec} giây.`,
    });
  }

  const {
    sentence,
    promptContext,
    targetKeywords = [],
    cefrLevel = 'A2',
    monsterName = 'Monster',
  } = req.body ?? {};

  if (typeof sentence !== 'string' || sentence.trim().length < 3) {
    return res.status(400).json({
      error: 'Hãy viết ít nhất một câu tiếng Anh ngắn (tối thiểu 3 ký tự) để tung chiêu.',
    });
  }

  if (sentence.length > 400) {
    return res.status(400).json({
      error: 'Câu quá dài (tối đa 400 ký tự). Hãy giữ câu ngắn gọn và súc tích.',
    });
  }

  const keywordsList = Array.isArray(targetKeywords)
    ? targetKeywords.filter((k): k is string => typeof k === 'string').slice(0, 6)
    : [];

  try {
    const ai = createAiClient();

    const evalPrompt = [
      `You are the English Combat Judge for LexiQuest, an educational pixel RPG.`,
      `CEFR Level: ${cefrLevel}`,
      `Enemy: ${monsterName}`,
      `Task Prompt: ${String(promptContext || 'Write a natural English sentence.')}`,
      `Target Keywords (bonus points if used naturally): ${keywordsList.join(', ') || 'none'}`,
      `Player's Written Sentence: "${sentence.trim()}"`,
      ``,
      `Evaluate the player's sentence fairly for CEFR ${cefrLevel}:`,
      `- score: 0 to 100.`,
      `  * 85-100: Accurate grammar, natural meaning, matches the prompt and uses target keywords well -> verdict "CRITICAL".`,
      `  * 65-84: Clear meaning, mostly correct grammar (minor issues ok) -> verdict "HIT".`,
      `  * 40-64: Understandable attempt with noticeable grammar/vocab errors or missed prompt focus -> verdict "GRAZE".`,
      `  * 0-39: Nonsense, off-topic, Vietnamese instead of English, or broken -> verdict "MISS".`,
      `- usedKeywords: which of the targetKeywords (or their inflected forms) appeared correctly in the sentence.`,
      `- grammarIssues: up to 2 concise bullet points in Vietnamese pointing out errors (empty array if none).`,
      `- feedbackVi: 1-2 short, encouraging sentences in Vietnamese explaining the result.`,
      `- correctedSentence: a natural, polished English version of the player's intended sentence.`,
      `- bonusNote: short Vietnamese note if the player used good phrasing/tense/connectors, else empty string.`,
    ].join('\n');

    const response = await generateWithFallback(ai, {
      model: 'gemini-2.5-flash',
      contents: evalPrompt,
      config: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            score: { type: Type.INTEGER },
            verdict: { type: Type.STRING },
            usedKeywords: { type: Type.ARRAY, items: { type: Type.STRING } },
            grammarIssues: { type: Type.ARRAY, items: { type: Type.STRING } },
            feedbackVi: { type: Type.STRING },
            correctedSentence: { type: Type.STRING },
            bonusNote: { type: Type.STRING },
          },
          required: [
            'score',
            'verdict',
            'usedKeywords',
            'grammarIssues',
            'feedbackVi',
            'correctedSentence',
            'bonusNote',
          ],
        },
      },
    });

    const parsed = parseAiJson(response.text);

    const score = Math.max(0, Math.min(100, Number(parsed.score) || 0));
    const allowedVerdicts = ['CRITICAL', 'HIT', 'GRAZE', 'MISS'];
    const verdict = allowedVerdicts.includes(parsed.verdict)
      ? parsed.verdict
      : score >= 85
        ? 'CRITICAL'
        : score >= 65
          ? 'HIT'
          : score >= 40
            ? 'GRAZE'
            : 'MISS';

    return res.json({
      score,
      verdict,
      usedKeywords: Array.isArray(parsed.usedKeywords) ? parsed.usedKeywords : [],
      grammarIssues: Array.isArray(parsed.grammarIssues) ? parsed.grammarIssues : [],
      feedbackVi: String(parsed.feedbackVi || 'Đã đánh giá câu của bạn.'),
      correctedSentence: String(parsed.correctedSentence || sentence.trim()),
      bonusNote: String(parsed.bonusNote || ''),
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Lỗi máy chủ khi chấm bài viết.';
    console.error('[evaluate-writing fallback triggered]', message);
    return res.json(evaluateWritingLocally(sentence, keywordsList));
  }
};

app.post(
  '/api/combat/evaluate-writing',
  validateRequest({ body: writingEvaluateSchema }),
  handleEvaluateWriting
);
app.post(
  '/api/writing/evaluate',
  validateRequest({ body: writingEvaluateSchema }),
  handleEvaluateWriting
);

// 2. Listening Echoes TTS: Giọng đọc đa ngôn ngữ (en-US / ja-JP / zh-CN) qua gemini-2.5-flash-preview-tts (LRU Cache 120 mục / 24h)
app.post(
  '/api/audio/tts',
  validateRequest({ body: ttsRequestSchema }),
  async (req, res) => {
  try {
    const { text, voiceName = 'Kore', format, lang = 'en-US' } = req.body ?? {};

    if (typeof text !== 'string' || text.trim().length < 2) {
      return res.status(400).json({ error: 'Văn bản đọc không hợp lệ.' });
    }

    const cleanText = text.trim().slice(0, 350);
    const allowedVoices = ['Puck', 'Charon', 'Kore', 'Fenrir', 'Zephyr'];
    const safeVoice = allowedVoices.includes(voiceName) ? voiceName : 'Kore';
    const safeLang =
      lang === 'ja-JP' || lang === 'zh-CN' ? lang : 'en-US';
    const cacheKey = normalizeTtsCacheKey(cleanText, safeVoice, safeLang);
    const wantsBinary =
      format === 'binary' ||
      req.query.format === 'binary' ||
      (typeof req.headers.accept === 'string' && req.headers.accept.includes('audio/'));

    const cached = ttsAudioCache.get(cacheKey);
    if (cached) {
      res.setHeader('X-TTS-Cache', 'HIT');
      if (wantsBinary) {
        res.setHeader('Content-Type', cached.mimeType);
        return res.send(cached.audioBuffer);
      }
      return res.json({
        audioBase64: cached.audioBase64,
        mimeType: cached.mimeType,
        cached: true,
      });
    }

    const ai = createAiClient();
    const ttsInstruction =
      safeLang === 'ja-JP'
        ? `Read this Japanese text clearly and naturally with standard Tokyo pronunciation: ${cleanText}`
        : safeLang === 'zh-CN'
          ? `Read this Mandarin Chinese text clearly and naturally with accurate tones: ${cleanText}`
          : `Read this English sentence clearly and naturally: ${cleanText}`;

    let response;
    let lastTtsErr: unknown;
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        response = await ai.models.generateContent({
          model: 'gemini-2.5-flash-preview-tts',
          contents: ttsInstruction,
          config: {
            responseModalities: ['AUDIO'],
            speechConfig: {
              voiceConfig: {
                prebuiltVoiceConfig: { voiceName: safeVoice },
              },
            },
          },
        });
        break;
      } catch (err) {
        lastTtsErr = err;
        if (!isRetryableAiError(err) || attempt === 1) throw err;
        await new Promise((resolve) => setTimeout(resolve, 700));
      }
    }

    if (!response) throw lastTtsErr;

    const inlineData = response.candidates?.[0]?.content?.parts?.[0]?.inlineData;
    const rawAudio = inlineData?.data;
    if (!rawAudio) {
      return res.status(502).json({
        error: 'Gemini TTS không trả về dữ liệu âm thanh. Vui lòng thử lại.',
      });
    }

    const mime = inlineData?.mimeType ?? '';
    const audioBuffer = mime.includes('wav')
      ? Buffer.from(rawAudio, 'base64')
      : pcmBase64ToWavBuffer(rawAudio);
    const audioBase64 = audioBuffer.toString('base64');

    ttsAudioCache.set(cacheKey, {
      audioBuffer,
      audioBase64,
      mimeType: 'audio/wav',
    });

    res.setHeader('X-TTS-Cache', 'MISS');
    if (wantsBinary) {
      res.setHeader('Content-Type', 'audio/wav');
      return res.send(audioBuffer);
    }
    return res.json({ audioBase64, mimeType: 'audio/wav', cached: false });
  } catch (err: unknown) {
    const rawMsg = err instanceof Error ? err.message : 'Lỗi tạo âm thanh TTS.';
    console.error('[tts error]', rawMsg);
    const friendly = formatFriendlyAiError(err, 'Không thể phát giọng đọc AI lúc này.');
    return res.status(friendly.status).json({ error: friendly.message });
  }
});

// 3. Adaptive Farm Encounter Generator
app.post(
  '/api/quest/generate-farm',
  validateRequest({ body: generateFarmSchema }),
  async (req, res) => {
  try {
    const limit = checkRateLimit(req, 'farm', 15, 10 * 60 * 1000);
    if (!limit.allowed) {
      return res.status(429).json({
        error: `Bạn đã triệu hồi quá nhiều quái Farm. Chờ ${limit.retryAfterSec} giây rồi thử lại.`,
      });
    }

    const {
      chapterId = 'meadow',
      cefrLevel = 'A1-A2',
      chapterTheme = 'Daily life and directions',
      weakWords = [],
    } = req.body ?? {};

    const weakList = Array.isArray(weakWords)
      ? weakWords.filter((w): w is string => typeof w === 'string').slice(0, 5)
      : [];

    const ai = createAiClient();

    const genPrompt = [
      `Create a rich English RPG monster encounter for LexiQuest with 4 distinct combat challenge roles.`,
      `Biome: ${chapterId} | CEFR: ${cefrLevel} | Theme: ${chapterTheme}`,
      weakList.length > 0
        ? `Naturally weave 1-2 of these review words into the questions: ${weakList.join(', ')}`
        : `Focus on practical English skills at ${cefrLevel} level.`,
      ``,
      `Return JSON with:`,
      `- monsterNameVi: creative fantasy pixel monster name in Vietnamese`,
      `- monsterSubtitle: short English title (2-3 words)`,
      `- normalReading: standard difficulty reading passage (2 sentences), clueSubstring verbatim in passage, question in Vietnamese, 4 English options, correctIndex (0-3), explanationVi, focusWord, focusMeaningVi.`,
      `- normalListening: standard difficulty spoken English sentence (10-15 words), question in Vietnamese, 4 options, correctIndex (0-3), explanationVi, focusWord, focusMeaningVi.`,
      `- heavyWriting: harder RPG writing prompt in Vietnamese for a Heavy Attack (AI-graded), 2-3 targetKeywords, sampleAnswer, focusWord, focusMeaningVi.`,
      `- parryChallenge: crisp timed Parry reading challenge (1-2 sentences, quick comprehension/vocab), clueSubstring, question in Vietnamese, 4 options, correctIndex (0-3), explanationVi, focusWord, focusMeaningVi.`,
      `- dodgeChallenge: the HARDEST question of the encounter (nuanced grammar trap, conditional, phrasal verb, or inference for a short 10s Dodge window), passage (1-2 sentences), clueSubstring, question in Vietnamese, 4 tricky options, correctIndex (0-3), explanationVi, focusWord, focusMeaningVi.`,
    ].join('\n');

    const mcSchema = {
      type: Type.OBJECT,
      properties: {
        passage: { type: Type.STRING },
        clueSubstring: { type: Type.STRING },
        question: { type: Type.STRING },
        options: { type: Type.ARRAY, items: { type: Type.STRING } },
        correctIndex: { type: Type.INTEGER },
        explanationVi: { type: Type.STRING },
        focusWord: { type: Type.STRING },
        focusMeaningVi: { type: Type.STRING },
      },
      required: [
        'passage',
        'clueSubstring',
        'question',
        'options',
        'correctIndex',
        'explanationVi',
        'focusWord',
        'focusMeaningVi',
      ],
    };

    const response = await generateWithFallback(ai, {
      model: 'gemini-2.5-flash',
      contents: genPrompt,
      config: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            monsterNameVi: { type: Type.STRING },
            monsterSubtitle: { type: Type.STRING },
            normalReading: mcSchema,
            normalListening: {
              type: Type.OBJECT,
              properties: {
                audioText: { type: Type.STRING },
                question: { type: Type.STRING },
                options: { type: Type.ARRAY, items: { type: Type.STRING } },
                correctIndex: { type: Type.INTEGER },
                explanationVi: { type: Type.STRING },
                focusWord: { type: Type.STRING },
                focusMeaningVi: { type: Type.STRING },
              },
              required: [
                'audioText',
                'question',
                'options',
                'correctIndex',
                'explanationVi',
                'focusWord',
                'focusMeaningVi',
              ],
            },
            heavyWriting: {
              type: Type.OBJECT,
              properties: {
                promptVi: { type: Type.STRING },
                targetKeywords: { type: Type.ARRAY, items: { type: Type.STRING } },
                sampleAnswer: { type: Type.STRING },
                focusWord: { type: Type.STRING },
                focusMeaningVi: { type: Type.STRING },
              },
              required: [
                'promptVi',
                'targetKeywords',
                'sampleAnswer',
                'focusWord',
                'focusMeaningVi',
              ],
            },
            parryChallenge: mcSchema,
            dodgeChallenge: mcSchema,
          },
          required: [
            'monsterNameVi',
            'monsterSubtitle',
            'normalReading',
            'normalListening',
            'heavyWriting',
            'parryChallenge',
            'dodgeChallenge',
          ],
        },
      },
    });

    const parsed = parseAiJson(response.text);
    return res.json(parsed);
  } catch (err: unknown) {
    const rawMsg = err instanceof Error ? err.message : 'Lỗi tạo quái Farm AI.';
    console.error('[generate-farm error]', rawMsg);
    const friendly = formatFriendlyAiError(err, 'Không thể triệu hồi quái Farm AI lúc này.');
    return res.status(friendly.status).json({ error: friendly.message });
  }
});

// 4. Custom AI Dungeon Generator (5 stages: 4 stages + 1 Boss)
app.post(
  '/api/ai/custom-dungeon',
  validateRequest({ body: aiCustomDungeonSchema }),
  async (req, res) => {
  try {
    const limit = checkRateLimit(req, 'custom_dungeon', 8, 10 * 60 * 1000);
    if (!limit.allowed) {
      return res.status(429).json({
        error: `Bạn đã tạo hầm ngục quá nhanh. Vui lòng thử lại sau ${limit.retryAfterSec} giây.`,
      });
    }

    const {
      topic = '',
      vocabList = [],
      cefrLevel = 'B1',
    } = req.body ?? {};

    const cleanTopic = typeof topic === 'string' ? topic.trim().slice(0, 140) : '';
    const cleanVocab = Array.isArray(vocabList)
      ? vocabList
          .map((w) => String(w ?? '').trim())
          .filter(Boolean)
          .slice(0, 20)
      : [];

    if (!cleanTopic && cleanVocab.length < 3) {
      return res.status(400).json({
        error: 'Hãy nhập chủ đề (VD: Phỏng vấn IT, TOEIC văn phòng) hoặc tối thiểu 3 từ vựng tiếng Anh.',
      });
    }

    const ai = createAiClient();

    const mcSchema = {
      type: Type.OBJECT,
      properties: {
        passage: { type: Type.STRING },
        clueSubstring: { type: Type.STRING },
        question: { type: Type.STRING },
        options: { type: Type.ARRAY, items: { type: Type.STRING } },
        correctIndex: { type: Type.INTEGER },
        explanationVi: { type: Type.STRING },
        focusWord: { type: Type.STRING },
        focusMeaningVi: { type: Type.STRING },
      },
      required: [
        'passage',
        'clueSubstring',
        'question',
        'options',
        'correctIndex',
        'explanationVi',
        'focusWord',
        'focusMeaningVi',
      ],
    };

    const stageSchema = {
      type: Type.OBJECT,
      properties: {
        stageNumber: { type: Type.INTEGER },
        monsterNameVi: { type: Type.STRING },
        monsterSubtitle: { type: Type.STRING },
        normalReading: mcSchema,
        normalListening: {
          type: Type.OBJECT,
          properties: {
            audioText: { type: Type.STRING },
            question: { type: Type.STRING },
            options: { type: Type.ARRAY, items: { type: Type.STRING } },
            correctIndex: { type: Type.INTEGER },
            explanationVi: { type: Type.STRING },
            focusWord: { type: Type.STRING },
            focusMeaningVi: { type: Type.STRING },
          },
          required: [
            'audioText',
            'question',
            'options',
            'correctIndex',
            'explanationVi',
            'focusWord',
            'focusMeaningVi',
          ],
        },
        heavyWriting: {
          type: Type.OBJECT,
          properties: {
            promptVi: { type: Type.STRING },
            targetKeywords: { type: Type.ARRAY, items: { type: Type.STRING } },
            sampleAnswer: { type: Type.STRING },
            focusWord: { type: Type.STRING },
            focusMeaningVi: { type: Type.STRING },
          },
          required: [
            'promptVi',
            'targetKeywords',
            'sampleAnswer',
            'focusWord',
            'focusMeaningVi',
          ],
        },
        parryChallenge: mcSchema,
        dodgeChallenge: mcSchema,
      },
      required: [
        'stageNumber',
        'monsterNameVi',
        'monsterSubtitle',
        'normalReading',
        'normalListening',
        'heavyWriting',
        'parryChallenge',
        'dodgeChallenge',
      ],
    };

    const prompt = [
      `Design a 5-stage Custom English Learning RPG Dungeon for LexiQuest.`,
      `Target CEFR Level: ${cefrLevel}`,
      cleanTopic ? `User Topic / Goal: ${cleanTopic}` : `User Goal: Master the provided vocabulary list`,
      cleanVocab.length > 0
        ? `Must weave these user vocabulary words across the 5 stages: ${cleanVocab.join(', ')}`
        : `Choose practical, high-value vocabulary fitting the topic.`,
      ``,
      `Requirements:`,
      `- Generate EXACTLY 5 stages (stageNumber 1 to 5). Stage 5 is the Final Boss with harder questions.`,
      `- Every stage has a themed Vietnamese fantasy monster name (monsterNameVi) & short English title (monsterSubtitle).`,
      `- Keep passages crisp (1-2 natural English sentences). clueSubstring MUST appear verbatim inside passage.`,
      `- All questions and explanationVi MUST be in clear Vietnamese. Options can be English or Vietnamese depending on the question, ALWAYS 4 distinct options.`,
      `- heavyWriting has promptVi in Vietnamese, 2-3 English targetKeywords, and a natural sampleAnswer.`,
      `- dodgeChallenge is the trickiest grammar/context question of that stage.`,
    ].join('\n');

    const response = await generateWithFallback(ai, {
      model: 'gemini-2.5-flash',
      contents: prompt,
      config: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            titleVi: { type: Type.STRING },
            topicEn: { type: Type.STRING },
            stages: {
              type: Type.ARRAY,
              items: stageSchema,
            },
          },
          required: ['titleVi', 'topicEn', 'stages'],
        },
      },
    });

    const parsed = parseAiJson(response.text);
    const rawStages = Array.isArray(parsed.stages) ? parsed.stages.slice(0, 5) : [];

    if (rawStages.length === 0) {
      throw new Error('AI không trả về đủ dữ liệu màn chơi.');
    }

    const stages = rawStages.map((s: any, i: number) => {
      const nr = normalizeOptions(s.normalReading?.options, s.normalReading?.correctIndex);
      const nl = normalizeOptions(s.normalListening?.options, s.normalListening?.correctIndex);
      const pc = normalizeOptions(s.parryChallenge?.options, s.parryChallenge?.correctIndex);
      const dc = normalizeOptions(s.dodgeChallenge?.options, s.dodgeChallenge?.correctIndex);
      return {
        stageNumber: i + 1,
        monsterNameVi: String(s.monsterNameVi || `Quái Vật Ải ${i + 1}`),
        monsterSubtitle: String(s.monsterSubtitle || `Stage ${i + 1} Guardian`),
        normalReading: { ...s.normalReading, ...nr },
        normalListening: { ...s.normalListening, ...nl },
        heavyWriting: {
          ...s.heavyWriting,
          targetKeywords: Array.isArray(s.heavyWriting?.targetKeywords)
            ? s.heavyWriting.targetKeywords.slice(0, 4)
            : [],
        },
        parryChallenge: { ...s.parryChallenge, ...pc },
        dodgeChallenge: { ...s.dodgeChallenge, ...dc },
      };
    });

    return res.json({
      titleVi: String(parsed.titleVi || cleanTopic || 'Hầm Ngục Từ Vựng'),
      topicEn: String(parsed.topicEn || cleanTopic || 'Custom Vocabulary Dungeon'),
      cefrLevel: String(cefrLevel),
      stages,
    });
  } catch (err: unknown) {
    const rawMsg = err instanceof Error ? err.message : 'Lỗi tạo Hầm Ngục AI.';
    console.error('[custom-dungeon error]', rawMsg);
    const friendly = formatFriendlyAiError(err, 'Không thể tạo Hầm Ngục AI lúc này.');
    return res.status(friendly.status).json({ error: friendly.message });
  }
});

// 5. Grammar Doctor AI: Phân tích thói quen sai ngữ pháp & tạo 3 bài tập sửa lỗi nhanh
app.post(
  '/api/ai/grammar-doctor',
  validateRequest({ body: grammarDoctorSchema }),
  async (req, res) => {
  const limit = checkRateLimit(req, 'grammar_doctor', 10, 10 * 60 * 1000);
  if (!limit.allowed) {
    return res.status(429).json({
      error: `Bác Sĩ Ngữ Pháp đang nghỉ một chút. Hãy thử lại sau ${limit.retryAfterSec} giây.`,
    });
  }

  const { writingHistory = [], weakWords = [], skillSummary = {} } = req.body ?? {};

  const writings = Array.isArray(writingHistory) ? writingHistory.slice(0, 10) : [];
  const words = Array.isArray(weakWords)
    ? weakWords.filter((w): w is string => typeof w === 'string').slice(0, 12)
    : [];

  if (writings.length === 0 && words.length === 0) {
    return res.status(400).json({
      error: 'Chưa đủ dữ liệu để phân tích. Hãy viết ít nhất 1 câu Trọng Kích hoặc chơi vài lượt trước nhé!',
    });
  }

  try {
    const ai = createAiClient();

    const writingDump = writings
      .map(
        (w: any, idx: number) =>
          `${idx + 1}. Player wrote: "${String(w.sentence || '')}" | Corrected: "${String(
            w.correctedSentence || ''
          )}" | Score: ${Number(w.score || 0)}`
      )
      .join('\n');

    const prompt = [
      `You are the "Grammar Doctor" (Bác Sĩ Ngữ Pháp) for a Vietnamese English learner playing LexiQuest.`,
      `Skill accuracy summary: ${JSON.stringify(skillSummary)}`,
      words.length > 0 ? `Frequently missed words: ${words.join(', ')}` : '',
      writings.length > 0
        ? `Recent English sentences written by the player:\n${writingDump}`
        : `No writing sentences yet; base diagnosis on missed vocabulary and skill stats.`,
      ``,
      `Respond in Vietnamese with a concise, supportive, actionable diagnosis:`,
      `- summaryVi: 2-3 sentences diagnosing their main habits and current level.`,
      `- strengthsVi: 1-2 sentences highlighting what they do well.`,
      `- patterns: up to 3 specific recurring weakness patterns (e.g. chia thì quá khứ, thiếu s/es, dùng giới từ, lỗi chính tả/từ vựng). Each has titleVi, explanationVi, exampleBad (English), exampleGood (English).`,
      `- drills: EXACTLY 3 quick-fix multiple choice exercises targeting those exact weaknesses. Each has promptVi (Vietnamese), buggySentence (English sentence with an error or blank), 4 English options, correctIndex (0-3), explanationVi.`,
    ]
      .filter(Boolean)
      .join('\n');

    const response = await generateWithFallback(ai, {
      model: 'gemini-2.5-flash',
      contents: prompt,
      config: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            summaryVi: { type: Type.STRING },
            strengthsVi: { type: Type.STRING },
            patterns: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  titleVi: { type: Type.STRING },
                  explanationVi: { type: Type.STRING },
                  exampleBad: { type: Type.STRING },
                  exampleGood: { type: Type.STRING },
                },
                required: ['titleVi', 'explanationVi', 'exampleBad', 'exampleGood'],
              },
            },
            drills: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  promptVi: { type: Type.STRING },
                  buggySentence: { type: Type.STRING },
                  options: { type: Type.ARRAY, items: { type: Type.STRING } },
                  correctIndex: { type: Type.INTEGER },
                  explanationVi: { type: Type.STRING },
                },
                required: [
                  'promptVi',
                  'buggySentence',
                  'options',
                  'correctIndex',
                  'explanationVi',
                ],
              },
            },
          },
          required: ['summaryVi', 'strengthsVi', 'patterns', 'drills'],
        },
      },
    });

    const parsed = parseAiJson(response.text);
    const drills = Array.isArray(parsed.drills)
      ? parsed.drills.slice(0, 3).map((d: any) => ({
          ...d,
          ...normalizeOptions(d.options, d.correctIndex),
        }))
      : [];

    return res.json({
      summaryVi: String(parsed.summaryVi || 'Đã hoàn tất phân tích ngữ pháp.'),
      strengthsVi: String(parsed.strengthsVi || ''),
      patterns: Array.isArray(parsed.patterns) ? parsed.patterns.slice(0, 3) : [],
      drills,
    });
  } catch (err: unknown) {
    const rawMsg = err instanceof Error ? err.message : 'Lỗi chẩn đoán Bác Sĩ Ngữ Pháp.';
    console.error('[grammar-doctor fallback triggered]', rawMsg);
    return res.json(buildLocalGrammarDiagnosis(writings, words));
  }
});

// 6. Quán Rượu Giao Tiếp (AI Roleplay NPC: Thương nhân mặc cả & Thợ rèn nhiệm vụ ẩn)
app.post(
  '/api/ai/tavern-chat',
  validateRequest({ body: tavernChatSchema }),
  async (req, res) => {
  try {
    const limit = checkRateLimit(req, 'tavern', 30, 10 * 60 * 1000);
    if (!limit.allowed) {
      return res.status(429).json({
        error: `Bạn nói chuyện quá nhanh! Chờ ${limit.retryAfterSec} giây để NPC thở đã nhé.`,
      });
    }

    const {
      npcId = 'merchant',
      history = [],
      message = '',
      currentDiscount = 0,
      turnCount = 1,
    } = req.body ?? {};

    if (typeof message !== 'string' || message.trim().length < 2) {
      return res.status(400).json({ error: 'Hãy nhập hoặc nói một câu tiếng Anh với NPC.' });
    }

    const cleanMsg = message.trim().slice(0, 350);
    const safeNpc = npcId === 'blacksmith' ? 'blacksmith' : 'merchant';
    const recentHistory = Array.isArray(history)
      ? history
          .slice(-8)
          .map(
            (m: any) =>
              `${m.role === 'user' ? 'Hero' : 'NPC'}: ${String(m.text || '').slice(0, 220)}`
          )
          .join('\n')
      : '';

    const ai = createAiClient();

    const persona =
      safeNpc === 'merchant'
        ? [
            `You are Barnaby, a witty medieval pixel-RPG merchant in the LexiQuest Tavern selling Hint Scrolls (40g) and Rune Shard Pouches (70g).`,
            `The Hero is bargaining in English for a discount (current discount: ${Number(currentDiscount) || 0}%, max 50%).`,
            `- Evaluate the player's English message: if polite, persuasive, natural English, increase discountPercent by +10 to +25 (capped at 50).`,
            `- If the message is Vietnamese, gibberish, or rude/too short (1 word), keep discountPercent same and gently ask them to bargain in proper English.`,
            `- Set questCompleted to false.`,
          ].join('\n')
        : [
            `You are Torin, a veteran fantasy blacksmith in the LexiQuest Tavern who gives a secret daily bounty (+60 Gold & +2 Rune Shards) to heroes who hold a natural English conversation (about adventures, training, weapons, or learning goals).`,
            `This is turn #${Number(turnCount) || 1} of the conversation.`,
            `- Respond warmly in character in 1-3 short, engaging English sentences and ask a follow-up question.`,
            `- Set discountPercent to 0.`,
            `- Set questCompleted to true ONLY when turnCount >= 2 AND the Hero has responded clearly in genuine English with naturalnessScore >= 65.`,
          ].join('\n');

    const prompt = [
      persona,
      recentHistory ? `\nConversation so far:\n${recentHistory}` : '',
      `\nHero's latest message: "${cleanMsg}"`,
      ``,
      `Return JSON with:`,
      `- npcReplyEn: 1-3 natural, playful English sentences in character.`,
      `- npcReplyVi: concise Vietnamese translation of npcReplyEn.`,
      `- naturalnessScore: 0-100 rating of the Hero's English message.`,
      `- grammarTipVi: 1 short Vietnamese coaching tip (praise or quick correction of their English sentence).`,
      `- discountPercent: integer 0-50 (for merchant, never lower than ${Number(currentDiscount) || 0}).`,
      `- questCompleted: boolean (for blacksmith).`,
      `- mood: "impressed" | "friendly" | "skeptical".`,
    ].join('\n');

    const response = await generateWithFallback(ai, {
      model: 'gemini-2.5-flash',
      contents: prompt,
      config: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            npcReplyEn: { type: Type.STRING },
            npcReplyVi: { type: Type.STRING },
            naturalnessScore: { type: Type.INTEGER },
            grammarTipVi: { type: Type.STRING },
            discountPercent: { type: Type.INTEGER },
            questCompleted: { type: Type.BOOLEAN },
            mood: { type: Type.STRING },
          },
          required: [
            'npcReplyEn',
            'npcReplyVi',
            'naturalnessScore',
            'grammarTipVi',
            'discountPercent',
            'questCompleted',
            'mood',
          ],
        },
      },
    });

    const parsed = parseAiJson(response.text);
    const score = Math.max(0, Math.min(100, Number(parsed.naturalnessScore) || 0));
    const discount =
      safeNpc === 'merchant'
        ? Math.max(
            Number(currentDiscount) || 0,
            Math.min(50, Number(parsed.discountPercent) || 0)
          )
        : 0;

    return res.json({
      npcReplyEn: String(parsed.npcReplyEn || 'Welcome, traveler! Tell me more in English.'),
      npcReplyVi: String(parsed.npcReplyVi || ''),
      naturalnessScore: score,
      grammarTipVi: String(parsed.grammarTipVi || ''),
      discountPercent: discount,
      questCompleted: safeNpc === 'blacksmith' && Boolean(parsed.questCompleted),
      mood: ['impressed', 'friendly', 'skeptical'].includes(parsed.mood)
        ? parsed.mood
        : 'friendly',
    });
  } catch (err: unknown) {
    const rawMsg = err instanceof Error ? err.message : 'Lỗi hội thoại NPC Quán Rượu.';
    console.error('[tavern-chat error]', rawMsg);
    const friendly = formatFriendlyAiError(err, 'Không thể kết nối NPC Quán Rượu lúc này.');
    return res.status(friendly.status).json({ error: friendly.message });
  }
});

// 7. Snap-to-Dungeon: Quét ảnh vở ghi chép / slide tài liệu trích xuất từ vựng tiếng Anh
app.post(
  '/api/ai/scan-vocab-image',
  validateRequest({ body: scanVocabImageSchema }),
  async (req, res) => {
  try {
    const limit = checkRateLimit(req, 'scan_image', 10, 10 * 60 * 1000);
    if (!limit.allowed) {
      return res.status(429).json({
        error: `Bạn quét ảnh quá nhanh. Vui lòng thử lại sau ${limit.retryAfterSec} giây.`,
      });
    }

    const { imageBase64, mimeType = 'image/jpeg' } = req.body ?? {};
    if (typeof imageBase64 !== 'string' || imageBase64.length < 100) {
      return res.status(400).json({ error: 'Dữ liệu hình ảnh không hợp lệ.' });
    }

    const cleanBase64 = imageBase64.replace(/^data:image\/[a-zA-Z0-9.+-]+;base64,/, '');
    const allowedMimes = ['image/jpeg', 'image/png', 'image/webp'];
    const safeMime = allowedMimes.includes(mimeType) ? mimeType : 'image/jpeg';

    const ai = createAiClient();

    const prompt = [
      `Analyze this study image (notes, textbook page, vocabulary table, or slide) for an English learning RPG.`,
      `Extract up to 20 important English vocabulary words or short phrases visible in the image.`,
      `Return JSON with:`,
      `- suggestedTopic: concise Vietnamese/English title describing the topic of this study material (e.g. "Từ vựng IELTS Environment", "Ôn tập TOEIC Văn phòng").`,
      `- cefrLevel: one of "A1-A2", "B1", "B1-B2", or "B2" estimated from the vocabulary difficulty.`,
      `- vocabList: array of 3 to 20 clean English words/phrases extracted from the image (lowercase or standard capitalization, no numbering/bullets).`,
      `- noteVi: 1 short Vietnamese sentence summarizing what was scanned.`,
    ].join('\n');

    const response = await generateWithFallback(ai, {
      model: 'gemini-2.5-flash',
      contents: [
        {
          role: 'user',
          parts: [
            { inlineData: { mimeType: safeMime, data: cleanBase64 } },
            { text: prompt },
          ],
        },
      ],
      config: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            suggestedTopic: { type: Type.STRING },
            cefrLevel: { type: Type.STRING },
            vocabList: { type: Type.ARRAY, items: { type: Type.STRING } },
            noteVi: { type: Type.STRING },
          },
          required: ['suggestedTopic', 'cefrLevel', 'vocabList', 'noteVi'],
        },
      },
    });

    const parsed = parseAiJson(response.text);
    const vocabList = Array.isArray(parsed.vocabList)
      ? parsed.vocabList
          .map((w: unknown) => String(w ?? '').trim())
          .filter((w: string) => w.length >= 2 && w.length <= 45)
          .slice(0, 20)
      : [];

    if (vocabList.length === 0) {
      return res.status(400).json({
        error: 'Không tìm thấy từ vựng tiếng Anh rõ nét trong ảnh. Hãy chụp gần và sáng hơn nhé.',
      });
    }

    const validCefr = ['A1-A2', 'B1', 'B1-B2', 'B2'];
    const cefrLevel = validCefr.includes(parsed.cefrLevel) ? parsed.cefrLevel : 'B1';

    return res.json({
      suggestedTopic: String(parsed.suggestedTopic || 'Từ vựng quét từ tài liệu'),
      cefrLevel,
      vocabList,
      noteVi: String(parsed.noteVi || `Đã trích xuất ${vocabList.length} từ vựng từ ảnh.`),
    });
  } catch (err: unknown) {
    const rawMsg = err instanceof Error ? err.message : 'Lỗi quét ảnh bằng AI.';
    console.error('[scan-vocab-image error]', rawMsg);
    const friendly = formatFriendlyAiError(err, 'Không thể đọc ảnh qua Gemini AI lúc này.');
    return res.status(friendly.status).json({ error: friendly.message });
  }
});

// 8. Click-to-Translate: Tra nghĩa & phiên âm từ tiếng Anh ngay trong trận
app.post(
  '/api/ai/define-word',
  validateRequest({ body: defineWordSchema }),
  async (req, res) => {
  try {
    const limit = checkRateLimit(req, 'define_word', 40, 10 * 60 * 1000);
    if (!limit.allowed) {
      return res.status(429).json({
        error: `Bạn tra từ quá nhanh. Vui lòng thử lại sau ${limit.retryAfterSec} giây.`,
      });
    }

    const rawWord = String(req.body?.word ?? '')
      .replace(/[^a-zA-Z'-]/g, '')
      .trim();
    const contextSentence = String(req.body?.contextSentence ?? '').slice(0, 300);

    if (rawWord.length < 2 || rawWord.length > 40) {
      return res.status(400).json({ error: 'Từ cần tra không hợp lệ.' });
    }

    try {
      const ai = createAiClient();
      const prompt = [
        `Define the English word "${rawWord}" for a Vietnamese learner.`,
        contextSentence ? `Context sentence: "${contextSentence}"` : '',
        `Return JSON with:`,
        `- word: normalized base/display English word`,
        `- phonetic: IPA transcription (e.g. "/ˈtʃæl.ɪndʒ/")`,
        `- partOfSpeech: short Vietnamese label (e.g. "động từ", "danh từ", "tính từ", "trạng từ")`,
        `- meaningVi: concise, accurate Vietnamese meaning (1-6 words) matching the context`,
        `- exampleEn: 1 short natural English example sentence using this word`,
      ]
        .filter(Boolean)
        .join('\n');

      const response = await generateWithFallback(ai, {
        model: 'gemini-2.5-flash',
        contents: prompt,
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              word: { type: Type.STRING },
              phonetic: { type: Type.STRING },
              partOfSpeech: { type: Type.STRING },
              meaningVi: { type: Type.STRING },
              exampleEn: { type: Type.STRING },
            },
            required: ['word', 'phonetic', 'partOfSpeech', 'meaningVi', 'exampleEn'],
          },
        },
      });

      const parsed = parseAiJson(response.text);
      return res.json({
        word: String(parsed.word || rawWord),
        phonetic: String(parsed.phonetic || ''),
        partOfSpeech: String(parsed.partOfSpeech || 'từ vựng'),
        meaningVi: String(parsed.meaningVi || 'Chưa có nghĩa tiếng Việt'),
        exampleEn: String(parsed.exampleEn || contextSentence || rawWord),
      });
    } catch {
      // Fallback sang Free Dictionary API nếu Gemini AI tạm bận
      const dictRes = await fetch(
        `https://api.dictionaryapi.dev/api/v2/entries/en/${encodeURIComponent(rawWord.toLowerCase())}`
      );
      if (dictRes.ok) {
        const dictData = await dictRes.json();
        const first = Array.isArray(dictData) ? dictData[0] : null;
        const meaningObj = first?.meanings?.[0];
        const defText = meaningObj?.definitions?.[0]?.definition ?? 'English vocabulary';
        return res.json({
          word: first?.word || rawWord,
          phonetic: first?.phonetic || first?.phonetics?.[0]?.text || '',
          partOfSpeech: meaningObj?.partOfSpeech || 'word',
          meaningVi: defText,
          exampleEn:
            meaningObj?.definitions?.[0]?.example || contextSentence || rawWord,
        });
      }
      return res.status(502).json({ error: 'Không thể tra từ lúc này.' });
    }
  } catch (err: unknown) {
    const rawMsg = err instanceof Error ? err.message : 'Lỗi tra từ.';
    console.error('[define-word error]', rawMsg);
    return res.status(502).json({ error: 'Không thể tra từ lúc này.' });
  }
});

// 9. Daily Dungeon & Weekly Tower Leaderboard APIs (đặt phía trên SPA fallback)
registerDailyDungeonRoutes(app);

// 10. Custom Deck Dungeon Generator API (đặt phía trên SPA fallback)
registerCustomDungeonRoutes(app);

// 10b. Gemini Vision OCR Book/Slide -> Custom Dungeon API (đặt phía trên SPA fallback)
registerVisionDungeonRoutes(app);

// 11. Multi-Device Cloud Save API (Supabase, đặt phía trên SPA fallback)
registerCloudSaveRoutes(app);

// 12. Community Systems API: Async PvP, Community Dungeons & Global Raid (đặt phía trên SPA fallback)
registerCommunitySystemRoutes(app);

// 13. AI Roleplay Duel & Tavern APIs (đặt phía trên SPA fallback)
registerRoleplayDuelRoutes(app);
registerRoleplayTavernRoutes(app);

// 14. Study Guilds API (Bang Hội Học Tập, đặt phía trên SPA fallback)
registerStudyGuildRoutes(app);

// 15. AI Shadowing & Pronunciation Coach API (đặt phía trên SPA fallback)
registerPronunciationCoachRoutes(app);

// 16. Guild Vault, Guild Raid Boss & Community Stories API (Đợt 15, đặt phía trên SPA fallback)
registerGuildVaultAndStoryRoutes(app);

// 17. Real-Document Dungeon & Post-Battle Coach API (Đợt 22, đặt phía trên SPA fallback)
registerDocDungeonAndCoachRoutes(app);

// 17b. In-Battle "AI Giải Thích Tại Sao?" API (Đợt 30, LRU Cache 200 mục + Local Fallback)
app.post(
  '/api/battle/explain-mistake',
  validateRequest({ body: explainMistakeSchema }),
  handleExplainMistake
);

// 18. Shared Real-Document Dungeons API (Đợt 24, đặt phía trên SPA fallback)
registerSharedDungeonRoutes(app);

// 19. Web Captured Words API cho Chrome Extension Manifest V3 (Đợt 30, hỗ trợ CORS chrome-extension://*)
registerCapturedWordsRoutes(app);

// 20. Classroom Arena API (Đợt 31: Đấu Trường Lớp Học Thời Gian Thực, đặt phía trên SPA fallback)
registerClassroomArenaRoutes(app);

// Chuẩn hóa lỗi JSON sai cú pháp / payload quá lớn cho toàn bộ API
app.use(apiJsonErrorHandler);

async function startServer() {
  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else if (fs.existsSync(distPath)) {
    app.get('*', (req, res, next) => {
      if (
        req.path.startsWith('/api/') ||
        req.path.startsWith('/api-docs') ||
        req.path.startsWith('/assets/')
      ) {
        return next();
      }
      res.setHeader('Cache-Control', 'no-cache');
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`LexiQuest server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();