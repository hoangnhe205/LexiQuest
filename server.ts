import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, Type } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.set('trust proxy', 1);
app.use(express.json({ limit: '10mb' }));

const PORT = Number(process.env.PORT) || 3000;

function createAiClient() {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY chưa được cấu hình trên máy chủ.');
  }
  return new GoogleGenAI({ apiKey });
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

// Đóng gói raw PCM (24kHz, 16-bit, mono) từ Gemini TTS thành file WAV chuẩn để trình duyệt phát
function pcmBase64ToWavBase64(pcmBase64: string, sampleRate = 24000): string {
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
  return Buffer.concat([header, pcmData]).toString('base64');
}

const ttsCache = new Map<string, string>();
const MAX_TTS_CACHE = 80;

app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok' });
});

// 1. AI Spell-Forging: Chấm câu Viết
app.post('/api/combat/evaluate-writing', async (req, res) => {
  try {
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

    const response = await ai.models.generateContent({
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

    const rawText = (response.text ?? '{}').trim();
    const parsed = JSON.parse(rawText);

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
    console.error('[evaluate-writing error]', message);
    return res.status(502).json({
      error: `Không thể chấm câu qua Gemini AI: ${message}`,
    });
  }
});

// 2. Listening Echoes TTS: Giọng đọc tiếng Anh qua gemini-2.5-flash-preview-tts
app.post('/api/audio/tts', async (req, res) => {
  try {
    const { text, voiceName = 'Kore' } = req.body ?? {};

    if (typeof text !== 'string' || text.trim().length < 2) {
      return res.status(400).json({ error: 'Văn bản đọc không hợp lệ.' });
    }

    const cleanText = text.trim().slice(0, 350);
    const allowedVoices = ['Puck', 'Charon', 'Kore', 'Fenrir', 'Zephyr'];
    const safeVoice = allowedVoices.includes(voiceName) ? voiceName : 'Kore';
    const cacheKey = `${safeVoice}::${cleanText}`;

    const cached = ttsCache.get(cacheKey);
    if (cached) {
      return res.json({ audioBase64: cached, mimeType: 'audio/wav', cached: true });
    }

    const ai = createAiClient();

    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash-preview-tts',
      contents: `Read this English sentence clearly and naturally: ${cleanText}`,
      config: {
        responseModalities: ['AUDIO'],
        speechConfig: {
          voiceConfig: {
            prebuiltVoiceConfig: { voiceName: safeVoice },
          },
        },
      },
    });

    const inlineData = response.candidates?.[0]?.content?.parts?.[0]?.inlineData;
    const rawAudio = inlineData?.data;
    if (!rawAudio) {
      return res.status(502).json({
        error: 'Gemini TTS không trả về dữ liệu âm thanh. Vui lòng thử lại.',
      });
    }

    const mime = inlineData?.mimeType ?? '';
    const wavBase64 = mime.includes('wav') ? rawAudio : pcmBase64ToWavBase64(rawAudio);

    if (ttsCache.size >= MAX_TTS_CACHE) {
      const firstKey = ttsCache.keys().next().value;
      if (firstKey) ttsCache.delete(firstKey);
    }
    ttsCache.set(cacheKey, wavBase64);

    return res.json({ audioBase64: wavBase64, mimeType: 'audio/wav', cached: false });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Lỗi tạo âm thanh TTS.';
    console.error('[tts error]', message);
    return res.status(502).json({
      error: `Không thể phát giọng đọc AI lúc này: ${message}`,
    });
  }
});

// 3. Adaptive Farm Encounter Generator
app.post('/api/quest/generate-farm', async (req, res) => {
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

    const response = await ai.models.generateContent({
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

    const parsed = JSON.parse((response.text ?? '{}').trim());
    return res.json(parsed);
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Lỗi tạo quái Farm AI.';
    console.error('[generate-farm error]', message);
    return res.status(502).json({
      error: `Không thể triệu hồi quái Farm AI: ${message}`,
    });
  }
});

// 4. Custom AI Dungeon Generator (5 stages: 4 stages + 1 Boss)
app.post('/api/ai/custom-dungeon', async (req, res) => {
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

    const response = await ai.models.generateContent({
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

    const parsed = JSON.parse((response.text ?? '{}').trim());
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
    const message = err instanceof Error ? err.message : 'Lỗi tạo Hầm Ngục AI.';
    console.error('[custom-dungeon error]', message);
    return res.status(502).json({
      error: `Không thể tạo Hầm Ngục AI: ${message}`,
    });
  }
});

// 5. Grammar Doctor AI: Phân tích thói quen sai ngữ pháp & tạo 3 bài tập sửa lỗi nhanh
app.post('/api/ai/grammar-doctor', async (req, res) => {
  try {
    const limit = checkRateLimit(req, 'grammar_doctor', 10, 10 * 60 * 1000);
    if (!limit.allowed) {
      return res.status(429).json({
        error: `Bác Sĩ Ngữ Pháp đang nghỉ một chút. Hãy thử lại sau ${limit.retryAfterSec} giây.`,
      });
    }

    const { writingHistory = [], weakWords = [], skillSummary = {} } = req.body ?? {};

    const writings = Array.isArray(writingHistory) ? writingHistory.slice(0, 10) : [];
    const words = Array.isArray(weakWords) ? weakWords.slice(0, 12) : [];

    if (writings.length === 0 && words.length === 0) {
      return res.status(400).json({
        error: 'Chưa đủ dữ liệu để phân tích. Hãy viết ít nhất 1 câu Trọng Kích hoặc chơi vài lượt trước nhé!',
      });
    }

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

    const response = await ai.models.generateContent({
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

    const parsed = JSON.parse((response.text ?? '{}').trim());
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
    const message = err instanceof Error ? err.message : 'Lỗi chẩn đoán Bác Sĩ Ngữ Pháp.';
    console.error('[grammar-doctor error]', message);
    return res.status(502).json({
      error: `Không thể chạy Bác Sĩ Ngữ Pháp AI: ${message}`,
    });
  }
});

// 6. Quán Rượu Giao Tiếp (AI Roleplay NPC: Thương nhân mặc cả & Thợ rèn nhiệm vụ ẩn)
app.post('/api/ai/tavern-chat', async (req, res) => {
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

    const response = await ai.models.generateContent({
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

    const parsed = JSON.parse((response.text ?? '{}').trim());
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
    const message = err instanceof Error ? err.message : 'Lỗi hội thoại NPC Quán Rượu.';
    console.error('[tavern-chat error]', message);
    return res.status(502).json({
      error: `Không thể kết nối NPC Quán Rượu: ${message}`,
    });
  }
});
// 7. Snap-to-Dungeon: Quét ảnh vở ghi chép / slide tài liệu trích xuất từ vựng tiếng Anh
app.post('/api/ai/scan-vocab-image', async (req, res) => {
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

    const response = await ai.models.generateContent({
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

    const parsed = JSON.parse((response.text ?? '{}').trim());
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
    const message = err instanceof Error ? err.message : 'Lỗi quét ảnh bằng AI.';
    console.error('[scan-vocab-image error]', message);
    return res.status(502).json({
      error: `Không thể đọc ảnh qua Gemini AI: ${message}`,
    });
  }
});
// 8. Click-to-Translate: Tra nghĩa & phiên âm từ tiếng Anh ngay trong trận
app.post('/api/ai/define-word', async (req, res) => {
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

      const response = await ai.models.generateContent({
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

      const parsed = JSON.parse((response.text ?? '{}').trim());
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
    const msg = err instanceof Error ? err.message : 'Lỗi tra từ.';
    return res.status(502).json({ error: msg });
  }
});
async function startServer() {
  const isProd = process.env.NODE_ENV === 'production';

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distPath)) {
      app.use(express.static(distPath));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distPath, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`LexiQuest server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();