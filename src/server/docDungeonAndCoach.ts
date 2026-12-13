import { GoogleGenAI, Type } from '@google/genai';
import type { Express, Request, Response } from 'express';
import type { UiLanguage } from '../types/game';
import {
  battleReviewMistakesSchema,
  docDungeonGenerateSchema,
} from './apiSchemas';
import { validateRequest } from './validation';
import {
  buildFallbackDocDungeon,
  DOC_DUNGEON_MAX_LENGTH,
  DOC_DUNGEON_MIN_LENGTH,
  parseDocDungeonResponse,
  type DocDungeonDifficulty,
} from '../utils/docDungeon';
import {
  buildFallbackMistakeReview,
  deduplicateBattleMistakes,
  parsePostBattleReviewResponse,
  type BattleMistakeRecord,
} from '../utils/postBattleCoach';

export {
  buildFallbackDocDungeon,
  parseDocDungeonResponse,
  deduplicateBattleMistakes,
  parsePostBattleReviewResponse,
  buildFallbackMistakeReview,
};

const GEMINI_FALLBACK_MODELS = [
  'gemini-2.5-flash',
  'gemini-2.5-flash-lite',
  'gemini-2.0-flash',
] as const;

function isRetryableOrSwitchableError(err: unknown): boolean {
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

function normalizeDifficulty(raw: unknown): DocDungeonDifficulty {
  if (raw === 'A2-B1' || raw === 'B1-B2' || raw === 'B2-C1') {
    return raw;
  }
  return 'B1-B2';
}

function normalizeUiLanguage(raw: unknown): UiLanguage {
  return raw === 'en' ? 'en' : 'vi';
}

async function generateJsonWithGeminiFallback(
  apiKey: string,
  prompt: string,
  responseSchema: Record<string, unknown>
): Promise<string> {
  const ai = new GoogleGenAI({ apiKey });
  let lastError: unknown;

  for (const model of GEMINI_FALLBACK_MODELS) {
    try {
      const response = await ai.models.generateContent({
        model,
        contents: prompt,
        config: {
          responseMimeType: 'application/json',
          responseSchema: responseSchema as never,
        },
      });
      if (response.text && response.text.trim()) {
        return response.text;
      }
      lastError = new Error('Gemini AI không trả về nội dung JSON.');
    } catch (err) {
      lastError = err;
      if (!isRetryableOrSwitchableError(err)) {
        throw err;
      }
    }
  }

  throw lastError ?? new Error('Không thể kết nối Gemini AI.');
}

/**
 * POST /api/doc-dungeon/generate
 * Phân tích tài liệu tiếng Anh thật (120..6000 ký tự) thành Boss Dungeon 6–8 câu hỏi + từ khóa.
 */
export async function handleGenerateDocDungeon(
  req: Request,
  res: Response
): Promise<Response> {
  const {
    sourceText,
    difficulty: rawDifficulty,
    customTitle,
    uiLanguage: rawLang,
  } = req.body ?? {};
  const uiLanguage = normalizeUiLanguage(rawLang);
  const isEn = uiLanguage === 'en';

  if (typeof sourceText !== 'string') {
    return res.status(400).json({
      error: isEn
        ? 'Please paste your English text into the document field.'
        : 'Vui lòng dán nội dung văn bản tiếng Anh vào ô tài liệu.',
    });
  }

  const trimmed = sourceText.trim();
  if (
    trimmed.length < DOC_DUNGEON_MIN_LENGTH ||
    trimmed.length > DOC_DUNGEON_MAX_LENGTH
  ) {
    return res.status(400).json({
      error: isEn
        ? `Document length must be between ${DOC_DUNGEON_MIN_LENGTH} and ${DOC_DUNGEON_MAX_LENGTH} characters (currently ${trimmed.length}).`
        : `Độ dài văn bản phải nằm trong khoảng ${DOC_DUNGEON_MIN_LENGTH} đến ${DOC_DUNGEON_MAX_LENGTH} ký tự (hiện tại: ${trimmed.length} ký tự).`,
    });
  }

  const difficulty = normalizeDifficulty(rawDifficulty);
  const safeCustomTitle =
    typeof customTitle === 'string' && customTitle.trim()
      ? customTitle.trim().slice(0, 100)
      : undefined;

  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    return res.json(
      buildFallbackDocDungeon(trimmed, safeCustomTitle, difficulty, uiLanguage)
    );
  }

  try {
    const prompt = [
      isEn
        ? `You are the Dungeon Architect for LexiQuest, a pixel-RPG English vocabulary & reading mastery game.`
        : `You are the Dungeon Architect for LexiQuest, a Vietnamese pixel-RPG English learning game.`,
      `Analyze the real English document below (CEFR target: ${difficulty}) and transform it into a Boss Dungeon.`,
      safeCustomTitle ? `Player's Custom Dungeon Title hint: "${safeCustomTitle}"` : '',
      ``,
      `Document:`,
      `"""`,
      trimmed,
      `"""`,
      ``,
      `Return strict JSON with:`,
      isEn
        ? `- dungeonTitleVi: engaging English RPG dungeon title based on the document.`
        : `- dungeonTitleVi: engaging Vietnamese RPG dungeon title based on the document.`,
      isEn
        ? `- bossNameVi: creative English RPG Boss name guarding this knowledge.`
        : `- bossNameVi: creative Vietnamese RPG Boss name guarding this knowledge.`,
      `- bossArchetype: one of "clockwork" | "wraith" | "dragon_boss" | "undead_knight" | "dummy_golem".`,
      isEn
        ? `- summaryVi: 2-3 clear English sentences summarizing the document's core meaning.`
        : `- summaryVi: 2-3 clear Vietnamese sentences summarizing the document's core meaning.`,
      isEn
        ? `- keyTerms: 5 to 8 high-value English terms extracted directly from the document, each with word, ipa, meaningVi (concise English definition), contextEn (exact or adapted sentence from the text).`
        : `- keyTerms: 5 to 8 high-value English terms extracted directly from the document, each with word, ipa, meaningVi (concise Vietnamese), contextEn (exact or adapted sentence from the text).`,
      isEn
        ? `- questions: 6 to 8 multiple-choice questions mixing reading comprehension (main idea / detail / inference) and vocabulary-in-context from the document. Each item has prompt (clear English question, optionally quoting a short excerpt), meaningVi (concise English definition of focusWord), focusWord (English keyword), options (EXACTLY 4 distinct options), correctIndex (0..3), explanationVi (clear English explanation citing the text).`
        : `- questions: 6 to 8 multiple-choice questions mixing reading comprehension (main idea / detail / inference) and vocabulary-in-context from the document. Each item has prompt (clear Vietnamese question, optionally quoting a short English excerpt), meaningVi (concise Vietnamese meaning of focusWord), focusWord (English keyword), options (EXACTLY 4 distinct options), correctIndex (0..3), explanationVi (clear Vietnamese explanation citing the text).`,
    ]
      .filter(Boolean)
      .join('\n');

    const schema = {
      type: Type.OBJECT,
      properties: {
        dungeonTitleVi: { type: Type.STRING },
        bossNameVi: { type: Type.STRING },
        bossArchetype: { type: Type.STRING },
        summaryVi: { type: Type.STRING },
        keyTerms: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              word: { type: Type.STRING },
              ipa: { type: Type.STRING },
              meaningVi: { type: Type.STRING },
              contextEn: { type: Type.STRING },
            },
            required: ['word', 'ipa', 'meaningVi', 'contextEn'],
          },
        },
        questions: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              prompt: { type: Type.STRING },
              meaningVi: { type: Type.STRING },
              focusWord: { type: Type.STRING },
              options: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
              correctIndex: { type: Type.INTEGER },
              explanationVi: { type: Type.STRING },
            },
            required: [
              'prompt',
              'meaningVi',
              'focusWord',
              'options',
              'correctIndex',
              'explanationVi',
            ],
          },
        },
      },
      required: [
        'dungeonTitleVi',
        'bossNameVi',
        'bossArchetype',
        'summaryVi',
        'keyTerms',
        'questions',
      ],
    };

    const rawText = await generateJsonWithGeminiFallback(apiKey, prompt, schema);
    const parsed = parseDocDungeonResponse(rawText, {
      sourceText: trimmed,
      customTitle: safeCustomTitle,
      difficulty,
      uiLanguage,
    });

    if (!parsed) {
      return res.json(
        buildFallbackDocDungeon(trimmed, safeCustomTitle, difficulty, uiLanguage)
      );
    }

    return res.json(parsed);
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    console.error('[POST /api/doc-dungeon/generate fallback]', msg);
    return res.json(
      buildFallbackDocDungeon(trimmed, safeCustomTitle, difficulty, uiLanguage)
    );
  }
}

/**
 * POST /api/battle/review-mistakes
 * AI Chữa Bài Sau Trận (Post-Battle Mistake Coach).
 */
export async function handleReviewBattleMistakes(
  req: Request,
  res: Response
): Promise<Response> {
  const {
    mistakes,
    stageName = 'LexiQuest Battle',
    outcome,
    uiLanguage: rawLang,
  } = req.body ?? {};
  const uiLanguage = normalizeUiLanguage(rawLang);
  const isEn = uiLanguage === 'en';
  const safeOutcome: 'victory' | 'defeat' =
    outcome === 'victory' ? 'victory' : 'defeat';

  const cleanedMistakes = deduplicateBattleMistakes(
    Array.isArray(mistakes) ? (mistakes as BattleMistakeRecord[]) : [],
    5
  );

  if (cleanedMistakes.length === 0) {
    return res.status(400).json({
      error: isEn
        ? 'No mistakes recorded to analyze in this battle.'
        : 'Không có lỗi sai nào cần phân tích trong trận đấu này.',
    });
  }

  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    return res.json(
      buildFallbackMistakeReview(cleanedMistakes, safeOutcome, uiLanguage)
    );
  }

  try {
    const mistakeDump = cleanedMistakes
      .map(
        (m, idx) =>
          `${idx + 1}. [${m.skillType}] Word="${m.focusWord}" | Prompt="${m.prompt.slice(
            0,
            180
          )}" | PlayerAnswered="${m.userAnswer.slice(
            0,
            120
          )}" | Correct="${m.correctAnswer.slice(0, 120)}"`
      )
      .join('\n');

    const prompt = [
      isEn
        ? `You are the Post-Battle English Coach for LexiQuest (an RPG vocabulary & reading game).`
        : `You are the Post-Battle English Coach for LexiQuest (Vietnamese RPG English learner).`,
      `Stage: "${String(stageName).slice(0, 100)}" | Outcome: ${safeOutcome}`,
      `Player's mistakes (max 5):`,
      mistakeDump,
      ``,
      isEn
        ? `Return concise, encouraging English coaching JSON with:`
        : `Return concise, encouraging Vietnamese coaching JSON with:`,
      isEn
        ? `- diagnosisVi: 1-2 short English sentences diagnosing the main mistake pattern in this battle.`
        : `- diagnosisVi: 1-2 short Vietnamese sentences diagnosing the main mistake pattern in this battle.`,
      `- mistakeBreakdowns: array matching each mistake above (up to 5 items), each with:`,
      `  * focusWord: English keyword`,
      isEn
        ? `  * whyWrongVi: 1 concise English sentence explaining why the player's answer missed and why the correct answer fits`
        : `  * whyWrongVi: 1 concise Vietnamese sentence explaining why the player's answer missed and why the correct answer fits`,
      isEn
        ? `  * memoryTipVi: 1 quick English memory hook or collocation tip`
        : `  * memoryTipVi: 1 quick Vietnamese memory hook or collocation tip`,
      `  * exampleEn: 1 short natural English sentence using focusWord`,
      isEn
        ? `- nextFocusVi: 1 actionable English recommendation for the next battle.`
        : `- nextFocusVi: 1 actionable Vietnamese recommendation for the next battle.`,
    ].join('\n');

    const schema = {
      type: Type.OBJECT,
      properties: {
        diagnosisVi: { type: Type.STRING },
        mistakeBreakdowns: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              focusWord: { type: Type.STRING },
              whyWrongVi: { type: Type.STRING },
              memoryTipVi: { type: Type.STRING },
              exampleEn: { type: Type.STRING },
            },
            required: ['focusWord', 'whyWrongVi', 'memoryTipVi', 'exampleEn'],
          },
        },
        nextFocusVi: { type: Type.STRING },
      },
      required: ['diagnosisVi', 'mistakeBreakdowns', 'nextFocusVi'],
    };

    const rawText = await generateJsonWithGeminiFallback(apiKey, prompt, schema);
    const parsed = parsePostBattleReviewResponse(
      rawText,
      cleanedMistakes,
      safeOutcome,
      uiLanguage
    );

    if (!parsed) {
      return res.json(
        buildFallbackMistakeReview(cleanedMistakes, safeOutcome, uiLanguage)
      );
    }

    return res.json(parsed);
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    console.error('[POST /api/battle/review-mistakes fallback]', msg);
    return res.json(
      buildFallbackMistakeReview(cleanedMistakes, safeOutcome, uiLanguage)
    );
  }
}

export function registerDocDungeonAndCoachRoutes(app: Express): void {
  app.post(
    '/api/doc-dungeon/generate',
    validateRequest({ body: docDungeonGenerateSchema }),
    handleGenerateDocDungeon
  );
  app.post(
    '/api/battle/review-mistakes',
    validateRequest({ body: battleReviewMistakesSchema }),
    handleReviewBattleMistakes
  );
}
