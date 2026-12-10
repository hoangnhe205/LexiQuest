import { GoogleGenAI, Type } from '@google/genai';
import type { Express, Request, Response } from 'express';
import {
  evaluateRoleplaySessionReward,
  getRoleplayScenarioById,
  isRoleplayPassed,
  ROLEPLAY_FIRST_CLEAR_TICKETS,
  ROLEPLAY_MAX_TURNS,
  ROLEPLAY_PASS_SCORE,
  ROLEPLAY_REWARD_GOLD,
  ROLEPLAY_REWARD_SHARDS,
  ROLEPLAY_SCENARIOS,
  type RoleplayScenarioDefinition,
  type RoleplayScenarioId,
} from '../data/roleplayScenarios';

export {
  evaluateRoleplaySessionReward,
  getRoleplayScenarioById,
  isRoleplayPassed,
  ROLEPLAY_FIRST_CLEAR_TICKETS,
  ROLEPLAY_MAX_TURNS,
  ROLEPLAY_PASS_SCORE,
  ROLEPLAY_REWARD_GOLD,
  ROLEPLAY_REWARD_SHARDS,
  ROLEPLAY_SCENARIOS,
  type RoleplayScenarioDefinition,
  type RoleplayScenarioId,
};

export const MIN_ROLEPLAY_MESSAGE_LENGTH = 2;
export const MAX_ROLEPLAY_MESSAGE_LENGTH = 400;
export const MAX_ROLEPLAY_TURN_SCORE = 20;

export interface RoleplayHistoryEntry {
  role: 'npc' | 'player';
  text: string;
}

export interface RoleplayTurnRequest {
  scenarioId: RoleplayScenarioId;
  turnNumber: number;
  history: RoleplayHistoryEntry[];
  playerMessage: string;
}

export interface RoleplayTurnResponse {
  npcReplyEn: string;
  npcReplyVi: string;
  turnScore: number;
  naturalSuggestionEn: string;
  feedbackVi: string;
  isFinalTurn: boolean;
}

export interface RoleplayValidationResult {
  valid: boolean;
  error?: string;
  data?: RoleplayTurnRequest;
}

const GEMINI_FALLBACK_MODELS = [
  'gemini-2.5-flash',
  'gemini-2.5-flash-lite',
  'gemini-2.0-flash',
] as const;

export function validateRoleplayTurnInput(raw: unknown): RoleplayValidationResult {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { valid: false, error: 'Dữ liệu yêu cầu hội thoại không hợp lệ.' };
  }

  const body = raw as Record<string, unknown>;
  const scenarioId = typeof body.scenarioId === 'string' ? body.scenarioId.trim() : '';
  const scenario = getRoleplayScenarioById(scenarioId);
  if (!scenario) {
    return {
      valid: false,
      error:
        'Kịch bản nhập vai không hợp lệ. Vui lòng chọn một kịch bản có sẵn trong Quán Trọ AI.',
    };
  }

  const turnNum = Number(body.turnNumber);
  if (
    !Number.isInteger(turnNum) ||
    turnNum < 1 ||
    turnNum > ROLEPLAY_MAX_TURNS
  ) {
    return {
      valid: false,
      error: `Lượt hội thoại (turnNumber) phải là số nguyên từ 1 đến ${ROLEPLAY_MAX_TURNS}.`,
    };
  }

  if (typeof body.playerMessage !== 'string') {
    return {
      valid: false,
      error: 'Hãy nhập hoặc nói câu trả lời tiếng Anh của bạn.',
    };
  }

  const trimmedMsg = body.playerMessage.trim();
  if (trimmedMsg.length < MIN_ROLEPLAY_MESSAGE_LENGTH) {
    return {
      valid: false,
      error: `Câu trả lời quá ngắn (tối thiểu ${MIN_ROLEPLAY_MESSAGE_LENGTH} ký tự).`,
    };
  }
  if (trimmedMsg.length > MAX_ROLEPLAY_MESSAGE_LENGTH) {
    return {
      valid: false,
      error: `Câu trả lời quá dài (tối đa ${MAX_ROLEPLAY_MESSAGE_LENGTH} ký tự).`,
    };
  }

  const sanitizedHistory: RoleplayHistoryEntry[] = [];
  if (Array.isArray(body.history)) {
    for (const entry of body.history.slice(-12)) {
      if (!entry || typeof entry !== 'object') continue;
      const item = entry as Record<string, unknown>;
      const role = item.role === 'player' ? 'player' : item.role === 'npc' ? 'npc' : null;
      const text = typeof item.text === 'string' ? item.text.trim().slice(0, 350) : '';
      if (role && text) {
        sanitizedHistory.push({ role, text });
      }
    }
  }

  return {
    valid: true,
    data: {
      scenarioId: scenario.id,
      turnNumber: turnNum,
      history: sanitizedHistory,
      playerMessage: trimmedMsg,
    },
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

export function buildFallbackRoleplayTurn(options?: {
  scenarioId?: RoleplayScenarioId;
  turnNumber?: number;
  playerMessage?: string;
}): RoleplayTurnResponse {
  const scenario =
    getRoleplayScenarioById(options?.scenarioId) ?? ROLEPLAY_SCENARIOS[0];
  const turnNumber = Math.max(
    1,
    Math.min(ROLEPLAY_MAX_TURNS, Math.round(options?.turnNumber ?? 1))
  );
  const isFinalTurn = turnNumber >= ROLEPLAY_MAX_TURNS;
  const msg = (options?.playerMessage ?? '').trim();
  const words = msg.split(/\s+/).filter(Boolean);
  const hasVietnamese =
    /[àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđ]/i.test(
      msg
    );

  let turnScore = 11;
  if (hasVietnamese || words.length < 2) {
    turnScore = 5;
  } else {
    if (words.length >= 5) turnScore += 3;
    if (words.length >= 9) turnScore += 2;
    if (/\b(please|could|would|because|experience|help|fair|discount|promise|project)\b/i.test(msg)) {
      turnScore += 2;
    }
  }
  turnScore = Math.max(0, Math.min(MAX_ROLEPLAY_TURN_SCORE, turnScore));

  const fallbackByScenario: Record<
    RoleplayScenarioId,
    {
      midEn: string;
      midVi: string;
      endEn: string;
      endVi: string;
      suggestionEn: string;
    }
  > = {
    clockwork_merchant: {
      midEn:
        'Interesting offer, traveler! Tell me why you need these Rune Shards and name your best fair price.',
      midVi:
        'Lời đề nghị thú vị đấy lữ khách! Hãy nói ta nghe vì sao ngươi cần Mảnh Cổ Ngữ này và đưa ra mức giá hợp lý nhất đi.',
      endEn:
        'You drive a sharp bargain, hero! Let us shake hands and wrap up this Clockwork Market deal.',
      endVi:
        'Ngươi mặc cả sắc sảo lắm, hiệp sĩ! Bắt tay chốt giao dịch tại Chợ Đồng Hồ nào.',
      suggestionEn:
        'Could you offer a fairer price if I become a regular customer at your stall?',
    },
    it_guild_interview: {
      midEn:
        'Thank you for sharing that. How do you usually collaborate with teammates when a deadline gets tight?',
      midVi:
        'Cảm ơn bạn đã chia sẻ. Bạn thường phối hợp với đồng đội thế nào khi tiến độ gấp rút?',
      endEn:
        'That concludes our final interview question. Thank you for speaking clearly with the IT Knights Council!',
      endVi:
        'Đó là câu hỏi phỏng vấn cuối cùng. Cảm ơn bạn đã trao đổi rõ ràng cùng Hội Đồng Hiệp Sĩ IT!',
      suggestionEn:
        'I break complex problems into smaller tasks and communicate clearly with my team to deliver on time.',
    },
    citadel_gatekeeper: {
      midEn:
        'Hmm, you sound determined. What guarantee can you give me that opening this gate will not put the Citadel at risk?',
      midVi:
        'Hừm, nghe ngươi có vẻ rất quyết tâm. Ngươi có thể đảm bảo gì rằng mở cổng sẽ không khiến Thành Trì gặp nguy?',
      endEn:
        'Very well, traveler. I have heard your case in full—let us see whether the Citadel Council grants you entry.',
      endVi:
        'Được rồi, lữ khách. Ta đã nghe hết lập luận của ngươi — hãy xem Hội Đồng Thành Trì có chấp thuận mở cổng không.',
      suggestionEn:
        'I respect your duty, Captain, and I give you my word that my mission is only to protect the Citadel.',
    },
  };

  const pack = fallbackByScenario[scenario.id];
  const feedbackVi = hasVietnamese
    ? 'Hãy trả lời hoàn toàn bằng tiếng Anh để NPC hiểu rõ ý bạn hơn nhé. (Phản hồi dự phòng)'
    : turnScore >= 14
      ? 'Câu trả lời tiếng Anh rõ ý, lịch sự và bám sát tình huống nhập vai! (Chấm dự phòng)'
      : 'Bạn đã truyền đạt được ý chính; hãy mở rộng thêm lý do hoặc dùng câu đầy đủ chủ ngữ - động từ hơn. (Chấm dự phòng)';

  return {
    npcReplyEn: isFinalTurn ? pack.endEn : pack.midEn,
    npcReplyVi: isFinalTurn ? pack.endVi : pack.midVi,
    turnScore,
    naturalSuggestionEn: pack.suggestionEn,
    feedbackVi,
    isFinalTurn,
  };
}

/**
 * Parse phản hồi JSON từ Gemini AI cho Quán Trọ Nhập Vai:
 * - Hỗ trợ cả JSON thuần lẫn JSON bọc trong markdown fence ```json ... ```
 * - Chuẩn hóa turnScore (0..20) & isFinalTurn
 * - Tự động fallback an toàn nếu Gemini trả sai định dạng để không bao giờ treo phiên
 */
export function parseRoleplayResponse(
  rawText: string,
  context?: {
    scenarioId?: RoleplayScenarioId;
    turnNumber?: number;
    playerMessage?: string;
  }
): RoleplayTurnResponse {
  const fallback = buildFallbackRoleplayTurn(context);
  const cleaned = stripJsonCodeFence(rawText);
  if (!cleaned) {
    return fallback;
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(cleaned);
  } catch {
    return fallback;
  }

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return fallback;
  }

  const obj = parsed as Record<string, unknown>;
  const npcReplyEn =
    typeof obj.npcReplyEn === 'string' && obj.npcReplyEn.trim().length > 0
      ? obj.npcReplyEn.trim()
      : '';

  if (!npcReplyEn) {
    return fallback;
  }

  const npcReplyVi =
    typeof obj.npcReplyVi === 'string' && obj.npcReplyVi.trim().length > 0
      ? obj.npcReplyVi.trim()
      : fallback.npcReplyVi;

  const rawScore = Number(obj.turnScore);
  const turnScore = Number.isFinite(rawScore)
    ? Math.max(0, Math.min(MAX_ROLEPLAY_TURN_SCORE, Math.round(rawScore)))
    : fallback.turnScore;

  const naturalSuggestionEn =
    typeof obj.naturalSuggestionEn === 'string' &&
    obj.naturalSuggestionEn.trim().length > 0
      ? obj.naturalSuggestionEn.trim()
      : fallback.naturalSuggestionEn;

  const feedbackVi =
    typeof obj.feedbackVi === 'string' && obj.feedbackVi.trim().length > 0
      ? obj.feedbackVi.trim()
      : fallback.feedbackVi;

  const isFinalTurn =
    context?.turnNumber !== undefined
      ? context.turnNumber >= ROLEPLAY_MAX_TURNS
      : Boolean(obj.isFinalTurn);

  return {
    npcReplyEn,
    npcReplyVi,
    turnScore,
    naturalSuggestionEn,
    feedbackVi,
    isFinalTurn,
  };
}

function buildRoleplayPrompt(
  scenario: RoleplayScenarioDefinition,
  input: RoleplayTurnRequest
): string {
  const historyLines =
    input.history.length > 0
      ? input.history
          .map(
            (h) => `${h.role === 'player' ? 'Player' : 'NPC'}: ${h.text}`
          )
          .join('\n')
      : `NPC: ${scenario.openingLineEn}`;

  const isFinalTurn = input.turnNumber >= ROLEPLAY_MAX_TURNS;

  return [
    scenario.personaPrompt,
    `Scenario: ${scenario.titleVi} (${scenario.cefrLevel})`,
    `Goal: ${scenario.goalVi}`,
    `Current turn: ${input.turnNumber} of ${ROLEPLAY_MAX_TURNS}.${
      isFinalTurn
        ? ' This is the FINAL turn (turn 5): give a clear, satisfying closing reply wrapping up the conversation.'
        : ' Keep the dialogue engaging and ask a concise in-character follow-up question.'
    }`,
    ``,
    `Conversation history:`,
    historyLines,
    ``,
    `Player's latest message: "${input.playerMessage}"`,
    ``,
    `Respond ONLY with valid JSON matching this exact schema:`,
    `- npcReplyEn: 1-3 natural English sentences in character.`,
    `- npcReplyVi: accurate, natural Vietnamese translation of npcReplyEn.`,
    `- turnScore: integer from 0 to 20 evaluating clarity, grammar, naturalness, and relevance to the scenario goal (17-20 excellent, 13-16 good, 8-12 understandable with mistakes, 0-7 off-topic/Vietnamese/broken).`,
    `- naturalSuggestionEn: 1 concise, natural English sentence showing a more native or persuasive way the player could have phrased their reply.`,
    `- feedbackVi: 1-2 short, encouraging Vietnamese coaching sentences explaining the score and one quick tip.`,
    `- isFinalTurn: boolean (${isFinalTurn ? 'true' : 'false'}).`,
  ].join('\n');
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

async function callGeminiRoleplayTurn(
  apiKey: string,
  scenario: RoleplayScenarioDefinition,
  input: RoleplayTurnRequest
): Promise<string> {
  const ai = new GoogleGenAI({ apiKey });
  const prompt = buildRoleplayPrompt(scenario, input);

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
              npcReplyVi: { type: Type.STRING },
              turnScore: { type: Type.INTEGER },
              naturalSuggestionEn: { type: Type.STRING },
              feedbackVi: { type: Type.STRING },
              isFinalTurn: { type: Type.BOOLEAN },
            },
            required: [
              'npcReplyEn',
              'npcReplyVi',
              'turnScore',
              'naturalSuggestionEn',
              'feedbackVi',
              'isFinalTurn',
            ],
          },
        },
      });
      if (response.text && response.text.trim()) {
        return response.text;
      }
      lastError = new Error('Gemini AI trả về phản hồi rỗng.');
    } catch (err) {
      lastError = err;
      if (!isRetryableAiError(err)) {
        throw err;
      }
    }
  }

  throw lastError ?? new Error('Không thể kết nối Gemini AI cho Quán Trọ.');
}

export async function handleRoleplayTurn(
  req: Request,
  res: Response
): Promise<Response> {
  const validation = validateRoleplayTurnInput(req.body);
  if (!validation.valid || !validation.data) {
    return res.status(400).json({ error: validation.error });
  }

  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    return res.status(503).json({
      error:
        'Máy chủ chưa cấu hình GEMINI_API_KEY nên Quán Trọ Nhập Vai AI tạm thời chưa sẵn sàng.',
    });
  }

  const input = validation.data;
  const scenario = getRoleplayScenarioById(input.scenarioId)!;

  try {
    const rawText = await callGeminiRoleplayTurn(apiKey, scenario, input);
    const parsed = parseRoleplayResponse(rawText, {
      scenarioId: input.scenarioId,
      turnNumber: input.turnNumber,
      playerMessage: input.playerMessage,
    });
    return res.json(parsed);
  } catch (err: unknown) {
    const rawMsg = err instanceof Error ? err.message : String(err);
    console.error('[POST /api/roleplay/turn fallback triggered]', rawMsg);
    return res.json(
      buildFallbackRoleplayTurn({
        scenarioId: input.scenarioId,
        turnNumber: input.turnNumber,
        playerMessage: input.playerMessage,
      })
    );
  }
}

export function registerRoleplayTavernRoutes(app: Express): void {
  app.post('/api/roleplay/turn', handleRoleplayTurn);
}
