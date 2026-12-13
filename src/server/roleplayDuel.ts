import { GoogleGenAI, Type } from '@google/genai';
import type { Express, NextFunction, Request, Response } from 'express';
import {
  getRoleplayDuelScenarioById,
  ROLEPLAY_DUEL_SCENARIOS,
  type RoleplayDuelScenario,
  type RoleplayDuelScenarioId,
} from '../data/roleplayScenarios';
import type { UiLanguage } from '../types/game';
import { roleplayTurnSchema } from './apiSchemas';
import { validateRequest } from './validation';

export interface RoleplayRubric {
  fluency: number;
  grammar: number;
  relevance: number;
}

export type RoleplayGrade = 'S' | 'A' | 'B' | 'C';

export interface RoleplayTurnDamageResult {
  damage: number;
  grade: RoleplayGrade;
  overallScore: number;
}

export interface RoleplayDuelHistoryEntry {
  role: 'npc' | 'user';
  text: string;
}

export interface EvaluateRoleplayTurnFallbackParams {
  scenarioId: string;
  turnNumber: number;
  maxTurns?: number;
  userMessage: string;
  history?: RoleplayDuelHistoryEntry[];
  uiLanguage?: UiLanguage;
  streakBonus?: number;
}

export interface RoleplayDuelTurnResponse {
  npcReplyEn: string;
  rubric: RoleplayRubric;
  overallScore: number;
  damage: number;
  grade: RoleplayGrade;
  feedback: string;
  betterExpressionEn: string;
  isFinalTurn: boolean;
  usedFallback?: boolean;
}

const GEMINI_FALLBACK_MODELS = [
  'gemini-2.5-flash',
  'gemini-2.5-flash-lite',
  'gemini-2.0-flash',
] as const;

const MAX_DUEL_MESSAGE_LENGTH = 600;

function clampScore(value: unknown): number {
  const num = Number(value);
  if (!Number.isFinite(num)) return 0;
  return Math.max(0, Math.min(100, Math.round(num)));
}

function normalizeUiLanguage(raw: unknown): UiLanguage {
  return raw === 'en' ? 'en' : 'vi';
}

function isRetryableAiError(err: unknown): boolean {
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

/**
 * Quy đổi điểm 3 tiêu chí (fluency, grammar, relevance: 0-100) thành sát thương lên Ý Chí Boss/NPC.
 */
export function calculateRoleplayTurnDamage(
  rubric: RoleplayRubric,
  streakBonus = 0
): RoleplayTurnDamageResult {
  const fluency = clampScore(rubric?.fluency);
  const grammar = clampScore(rubric?.grammar);
  const relevance = clampScore(rubric?.relevance);

  const overallScore = Math.round(
    fluency * 0.35 + grammar * 0.3 + relevance * 0.35
  );

  const grade: RoleplayGrade =
    overallScore >= 88
      ? 'S'
      : overallScore >= 74
        ? 'A'
        : overallScore >= 55
          ? 'B'
          : 'C';

  const gradeMultiplier =
    grade === 'S'
      ? 1.2
      : grade === 'A'
        ? 1.08
        : grade === 'B'
          ? 1.0
          : 0.8;

  const safeStreakBonus = Number.isFinite(streakBonus)
    ? Math.max(0, Math.min(25, Math.round(streakBonus)))
    : 0;

  const baseDamage = Math.max(5, Math.round(overallScore * 0.55));
  const damage = Math.max(
    4,
    Math.round(baseDamage * gradeMultiplier) + safeStreakBonus
  );

  return { damage, grade, overallScore };
}

interface ScenarioFallbackScript {
  midReplies: string[];
  finalReply: string;
  betterExpressions: string[];
}

const SCENARIO_FALLBACK_SCRIPTS: Record<
  RoleplayDuelScenarioId,
  ScenarioFallbackScript
> = {
  tech_internship_interview: {
    midReplies: [
      'Good overview! What debugging steps did you take first, and how did you verify the fix did not break existing features?',
      'That shows solid ownership. Can you describe a moment when a teammate disagreed with your technical approach and how you resolved it?',
      'Nice problem-solving mindset. If you joined our team next month, what engineering habit would you prioritize first?',
    ],
    finalReply:
      'Thank you for the thoughtful answers! Your technical clarity and teamwork mindset really stood out today.',
    betterExpressions: [
      'I isolated the root cause using logs and unit tests, then walked my teammates through the fix during code review.',
      'To balance speed and quality, I documented the trade-offs clearly and paired with my teammate to validate edge cases.',
    ],
  },
  goblin_merchant_negotiation: {
    midReplies: [
      'Hmph, clever tongue! Gold is scarce in the dungeon—what extra value or bundle are you offering for a lower price?',
      'Hmm, 180 gold still pinches Grizzlefang’s purse! Give me one honest reason this blade deserves to leave my shelf cheap.',
    ],
    finalReply:
      'Gah, you bargain sharper than a goblin dagger! Fine—we have a fair deal. Take the blade and tell your guild about my shop!',
    betterExpressions: [
      'I appreciate the craftsmanship, so would you accept 180 gold if I also pick up two healing potions today?',
      'If we agree on a fair price right now, I will bring my entire guild back to trade with you next week.',
    ],
  },
  clear_name_before_lord: {
    midReplies: [
      'Bold words, traveler. Yet my guards saw shadows near the vault—who can corroborate your account of what happened?',
      'Your timeline makes some sense, but why should I entrust the safety of the Citadel archive to an outsider?',
    ],
    finalReply:
      'Your reasoning is consistent and your evidence rings true. Rise, hero—your name is cleared before the Citadel Court!',
    betterExpressions: [
      'My Lord, the night watchman witnessed my arrival and can confirm I sounded the alarm before any scroll was touched.',
      'I acted solely to protect the archive; examine the lock marks and you will see I prevented the break-in.',
    ],
  },
  production_incident_standup: {
    midReplies: [
      'Understood on the symptom. How many active customers are impacted right now, and do we have a safe rollback target ready?',
      'Good call. What monitoring alerts or feature flags will confirm that checkout latency is returning to normal?',
      'Solid mitigation plan. What follow-up action item should we add to the post-mortem so this regression cannot ship again?',
    ],
    finalReply:
      'Clear, calm incident leadership. Latency is dropping back under 200ms—great standup report, let us close out the post-mortem!',
    betterExpressions: [
      'The latency spike stemmed from an unindexed query in the latest release; we are rolling back now while monitoring error rates.',
      'Approximately 12% of checkout requests are delayed, so I will toggle the fallback cache and verify p95 latency recovers.',
    ],
  },
  midnight_tavern_parley: {
    midReplies: [
      'A warm bowl of stew is simmering right now! Would you prefer a quiet corner room upstairs, and where are you headed at dawn?',
      'That road gets foggy before sunrise—stay on the lantern path past the mill. Anything else I can prepare for your stay tonight?',
    ],
    finalReply:
      'Here is your room key and a steaming tray of food. Rest well tonight, adventurer, and safe travels up the northern road!',
    betterExpressions: [
      'Could I please book a quiet room for tonight, order a hot meal, and ask for directions to the northern watchtower?',
      'Thank you kindly! I would like the stew and a single room away from the street, please.',
    ],
  },
  debate_ancient_archmage: {
    midReplies: [
      'An idealistic thesis, scholar. Yet when potent knowledge is unrestricted, reckless actors weaponize it faster than councils can react—how do you prevent that?',
      'Transparency alone does not guarantee wisdom. Who holds authority to enforce safeguards without recreating the very monopoly you critique?',
      'Compelling nuance. Give me one concrete principle that balances academic freedom with collective accountability.',
    ],
    finalReply:
      'Rarely have I debated a mortal with such balanced rigor! Open inquiry paired with accountable safeguards—you have earned the Archmage’s respect.',
    betterExpressions: [
      'Open access should not mean zero oversight; transparent peer review and tiered safeguards reduce misuse more effectively than secrecy.',
      'Concentrating power in a closed elite erodes public trust, whereas accountable governance expands both safety and equity.',
    ],
  },
};

/**
 * Chấm điểm & sinh phản hồi dự phòng cục bộ khi thiếu GEMINI_API_KEY hoặc AI gặp sự cố.
 */
export function evaluateRoleplayTurnFallback(
  params: EvaluateRoleplayTurnFallbackParams
): RoleplayDuelTurnResponse {
  const scenario: RoleplayDuelScenario =
    getRoleplayDuelScenarioById(params.scenarioId) ?? ROLEPLAY_DUEL_SCENARIOS[0];
  const maxTurns =
    params.maxTurns === 3 || params.maxTurns === 4
      ? params.maxTurns
      : scenario.maxTurns;
  const turnNumber = Math.max(1, Math.min(maxTurns, Math.round(params.turnNumber || 1)));
  const isFinalTurn = turnNumber >= maxTurns;
  const uiLanguage = normalizeUiLanguage(params.uiLanguage);
  const isEn = uiLanguage === 'en';

  const rawMsg = typeof params.userMessage === 'string' ? params.userMessage.trim() : '';
  const words = rawMsg.split(/\s+/).filter(Boolean);
  const lower = rawMsg.toLowerCase();

  const hasVietnameseDiacritics =
    /[àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđ]/i.test(
      rawMsg
    );

  const script = SCENARIO_FALLBACK_SCRIPTS[scenario.id];
  const betterExpressionEn =
    script.betterExpressions[(turnNumber - 1) % script.betterExpressions.length];

  if (words.length === 0) {
    const emptyRubric: RoleplayRubric = { fluency: 12, grammar: 15, relevance: 10 };
    const { damage, grade, overallScore } = calculateRoleplayTurnDamage(
      emptyRubric,
      params.streakBonus
    );
    return {
      npcReplyEn: isFinalTurn
        ? script.finalReply
        : `${scenario.npcName} waits patiently: "Go ahead—share your answer in English!"`,
      rubric: emptyRubric,
      overallScore,
      damage,
      grade,
      feedback: isEn
        ? 'Your reply was empty. Try writing or speaking a complete English sentence using the mission keywords.'
        : 'Bạn chưa nhập hoặc nói câu trả lời. Hãy thử nói một câu tiếng Anh ngắn bám sát mục tiêu nhiệm vụ nhé.',
      betterExpressionEn,
      isFinalTurn,
      usedFallback: true,
    };
  }

  if (hasVietnameseDiacritics) {
    const viRubric: RoleplayRubric = { fluency: 28, grammar: 30, relevance: 25 };
    const { damage, grade, overallScore } = calculateRoleplayTurnDamage(
      viRubric,
      params.streakBonus
    );
    return {
      npcReplyEn: isFinalTurn
        ? script.finalReply
        : 'Could you say that in English so we can continue our parley?',
      rubric: viRubric,
      overallScore,
      damage,
      grade,
      feedback: isEn
        ? 'Please respond strictly in English so the NPC can understand and score your speaking.'
        : 'Hãy trả lời hoàn toàn bằng tiếng Anh thay vì tiếng Việt để NPC hiểu và cộng sát thương tối đa nhé.',
      betterExpressionEn,
      isFinalTurn,
      usedFallback: true,
    };
  }

  const matchedKeywords = scenario.targetKeywords.filter((kw) => {
    const base = kw.toLowerCase().trim();
    if (!base) return false;
    const stem = base.length > 4 ? base.slice(0, -1) : base;
    return lower.includes(base) || lower.includes(stem);
  });

  const hasConnector =
    /\b(because|since|so|therefore|however|although|while|and|but|if|when|please|could|would)\b/i.test(
      rawMsg
    );
  const hasBasicVerbOrPronoun =
    /\b(i|we|you|it|they|this|that|am|is|are|was|were|have|has|had|can|could|will|would|did|do|built|fixed|offer|need)\b/i.test(
      rawMsg
    );
  const startsCapitalized = /^[A-Z"']/.test(rawMsg);
  const endsPunctuated = /[.!?]$/.test(rawMsg);

  let fluency = 48 + Math.min(28, words.length * 2);
  if (hasConnector) fluency += 12;
  if (words.length >= 12) fluency += 6;
  fluency = Math.max(20, Math.min(96, fluency));

  let grammar = 52 + (hasBasicVerbOrPronoun ? 18 : 0);
  if (startsCapitalized) grammar += 8;
  if (endsPunctuated) grammar += 8;
  if (words.length >= 6) grammar += 6;
  grammar = Math.max(20, Math.min(95, grammar));

  let relevance = 46 + matchedKeywords.length * 16;
  if (words.length >= 5) relevance += 8;
  relevance = Math.max(20, Math.min(98, relevance));

  const rubric: RoleplayRubric = { fluency, grammar, relevance };
  const { damage, grade, overallScore } = calculateRoleplayTurnDamage(
    rubric,
    params.streakBonus
  );

  const npcReplyEn = isFinalTurn
    ? script.finalReply
    : script.midReplies[(turnNumber - 1) % script.midReplies.length];

  const feedback = isEn
    ? matchedKeywords.length > 0
      ? `Strong contextual response using key terms (${matchedKeywords.join(', ')}). ${
          !endsPunctuated ? 'Remember to end sentences cleanly with punctuation.' : 'Keep the clear structure going!'
        }`
      : `Your sentence is understandable, though adding mission keywords (${scenario.targetKeywords
          .slice(0, 3)
          .join(', ')}) will deal higher Willpower damage.`
    : matchedKeywords.length > 0
      ? `Diễn đạt khá tự nhiên và bám sát từ khóa (${matchedKeywords.join(', ')}). ${
          !startsCapitalized || !endsPunctuated
            ? 'Lưu ý viết hoa đầu câu và thêm dấu câu đầy đủ hơn.'
            : 'Hãy giữ mạch lập luận rõ ràng như vậy!'
        }`
      : `Ý chính đã rõ, nhưng bạn nên lồng thêm từ khóa tình huống (${scenario.targetKeywords
          .slice(0, 3)
          .join(', ')}) và từ nối (because, although, so) để gây sát thương cao hơn.`;

  return {
    npcReplyEn,
    rubric,
    overallScore,
    damage,
    grade,
    feedback,
    betterExpressionEn,
    isFinalTurn,
    usedFallback: true,
  };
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

function buildDuelGeminiPrompt(
  scenario: RoleplayDuelScenario,
  turnNumber: number,
  maxTurns: number,
  userMessage: string,
  history: RoleplayDuelHistoryEntry[],
  uiLanguage: UiLanguage
): string {
  const isEn = uiLanguage === 'en';
  const isFinalTurn = turnNumber >= maxTurns;
  const historyLines =
    history.length > 0
      ? history
          .map((h) => `${h.role === 'user' ? 'Player' : scenario.npcName}: ${h.text}`)
          .join('\n')
      : `${scenario.npcName}: ${scenario.openingLineEn}`;

  return [
    `You are ${scenario.npcName} (${scenario.npcRole}) in LexiQuest's RPG Voice Roleplay Duel.`,
    `Scenario: ${scenario.titleEn} (CEFR ${scenario.cefr}).`,
    `Mission Goal: ${scenario.missionGoalEn}`,
    `Target Keywords: ${scenario.targetKeywords.join(', ')}`,
    `Turn: ${turnNumber} of ${maxTurns}. ${
      isFinalTurn
        ? 'This is the FINAL turn: deliver a decisive in-character closing remark wrapping up the duel.'
        : 'Stay in character and ask one focused follow-up question or pushback.'
    }`,
    ``,
    `Dialogue history:`,
    historyLines,
    ``,
    `Player's latest response: "${userMessage}"`,
    ``,
    `Return ONLY valid JSON matching this schema:`,
    `- npcReplyEn: 1-3 natural in-character English sentences.`,
    `- rubric: object with integer scores 0-100 for fluency, grammar, and relevance.`,
    isEn
      ? `- feedback: 1-2 clear, constructive sentences in ENGLISH pointing out grammar/word-choice tips.`
      : `- feedback: 1-2 clear, constructive sentences in VIETNAMESE explaining errors and how to sound sharper.`,
    `- betterExpressionEn: 1 natural, higher-impact English sentence the player could say next time.`,
  ].join('\n');
}

async function generateDuelTurnFromGemini(
  apiKey: string,
  prompt: string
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
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              npcReplyEn: { type: Type.STRING },
              rubric: {
                type: Type.OBJECT,
                properties: {
                  fluency: { type: Type.INTEGER },
                  grammar: { type: Type.INTEGER },
                  relevance: { type: Type.INTEGER },
                },
                required: ['fluency', 'grammar', 'relevance'],
              },
              feedback: { type: Type.STRING },
              betterExpressionEn: { type: Type.STRING },
            },
            required: ['npcReplyEn', 'rubric', 'feedback', 'betterExpressionEn'],
          },
        },
      });
      if (response.text && response.text.trim()) {
        return response.text;
      }
      lastError = new Error('Empty JSON response from Gemini');
    } catch (err) {
      lastError = err;
      if (!isRetryableAiError(err)) {
        throw err;
      }
    }
  }

  throw lastError ?? new Error('Gemini unavailable for roleplay duel');
}

export async function handleRoleplayDuelTurn(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<Response | void> {
  const body = (req.body ?? {}) as Record<string, unknown>;

  // Giữ tương thích 100% với route Quán Trọ AI cũ nếu client gửi playerMessage với scenarioId của Tavern
  const scenarioIdRaw =
    typeof body.scenarioId === 'string' ? body.scenarioId.trim() : '';
  const duelScenario = getRoleplayDuelScenarioById(scenarioIdRaw);
  if (
    !duelScenario &&
    typeof body.playerMessage === 'string' &&
    typeof body.userMessage !== 'string'
  ) {
    return next();
  }

  if (!duelScenario) {
    return res.status(400).json({
      error: 'Invalid roleplay duel scenarioId.',
    });
  }

  if (typeof body.userMessage !== 'string') {
    return res.status(400).json({
      error: 'userMessage must be a non-empty string.',
    });
  }

  const userMessage = body.userMessage.trim();
  if (userMessage.length === 0 || userMessage.length > MAX_DUEL_MESSAGE_LENGTH) {
    return res.status(400).json({
      error: `userMessage must be between 1 and ${MAX_DUEL_MESSAGE_LENGTH} characters.`,
    });
  }

  const uiLanguage = normalizeUiLanguage(body.uiLanguage);
  const rawMaxTurns = Number(body.maxTurns);
  const maxTurns =
    rawMaxTurns === 3 || rawMaxTurns === 4
      ? rawMaxTurns
      : duelScenario.maxTurns;
  const rawTurn = Number(body.turnNumber);
  const turnNumber =
    Number.isInteger(rawTurn) && rawTurn >= 1
      ? Math.min(maxTurns, rawTurn)
      : 1;
  const isFinalTurn = turnNumber >= maxTurns;

  const history: RoleplayDuelHistoryEntry[] = [];
  if (Array.isArray(body.history)) {
    for (const item of body.history.slice(-12)) {
      if (!item || typeof item !== 'object') continue;
      const entry = item as Record<string, unknown>;
      const role =
        entry.role === 'user' || entry.role === 'player'
          ? 'user'
          : entry.role === 'npc'
            ? 'npc'
            : null;
      const text =
        typeof entry.text === 'string' ? entry.text.trim().slice(0, 400) : '';
      if (role && text) {
        history.push({ role, text });
      }
    }
  }

  const fallbackParams: EvaluateRoleplayTurnFallbackParams = {
    scenarioId: duelScenario.id,
    turnNumber,
    maxTurns,
    userMessage,
    history,
    uiLanguage,
  };

  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    return res.json(evaluateRoleplayTurnFallback(fallbackParams));
  }

  try {
    const prompt = buildDuelGeminiPrompt(
      duelScenario,
      turnNumber,
      maxTurns,
      userMessage,
      history,
      uiLanguage
    );
    const rawText = await generateDuelTurnFromGemini(apiKey, prompt);
    const cleaned = stripJsonCodeFence(rawText);
    const parsed = JSON.parse(cleaned) as Record<string, unknown>;

    const npcReplyEn =
      typeof parsed.npcReplyEn === 'string' && parsed.npcReplyEn.trim().length > 0
        ? parsed.npcReplyEn.trim()
        : '';
    const feedback =
      typeof parsed.feedback === 'string' && parsed.feedback.trim().length > 0
        ? parsed.feedback.trim()
        : '';
    const betterExpressionEn =
      typeof parsed.betterExpressionEn === 'string' &&
      parsed.betterExpressionEn.trim().length > 0
        ? parsed.betterExpressionEn.trim()
        : '';

    const rawRubric =
      parsed.rubric && typeof parsed.rubric === 'object'
        ? (parsed.rubric as Record<string, unknown>)
        : null;

    if (!npcReplyEn || !rawRubric) {
      return res.json(evaluateRoleplayTurnFallback(fallbackParams));
    }

    const rubric: RoleplayRubric = {
      fluency: clampScore(rawRubric.fluency),
      grammar: clampScore(rawRubric.grammar),
      relevance: clampScore(rawRubric.relevance),
    };
    const { damage, grade, overallScore } = calculateRoleplayTurnDamage(rubric);
    const fallback = evaluateRoleplayTurnFallback(fallbackParams);

    return res.json({
      npcReplyEn,
      rubric,
      overallScore,
      damage,
      grade,
      feedback: feedback || fallback.feedback,
      betterExpressionEn: betterExpressionEn || fallback.betterExpressionEn,
      isFinalTurn,
      usedFallback: false,
    } satisfies RoleplayDuelTurnResponse);
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    console.error('[POST /api/roleplay/turn duel fallback]', msg);
    return res.json(evaluateRoleplayTurnFallback(fallbackParams));
  }
}

export function registerRoleplayDuelRoutes(app: Express): void {
  app.post(
    '/api/roleplay/turn',
    validateRequest({ body: roleplayTurnSchema }),
    handleRoleplayDuelTurn
  );
}
