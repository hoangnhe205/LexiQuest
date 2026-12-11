export type BattleMistakeSkillType =
  | 'reading'
  | 'listening'
  | 'writing'
  | 'parry'
  | 'dodge';

export interface BattleMistakeRecord {
  prompt: string;
  focusWord: string;
  userAnswer: string;
  correctAnswer: string;
  skillType: BattleMistakeSkillType;
  meaningVi?: string;
  exampleEn?: string;
}

export interface MistakeBreakdownItem {
  focusWord: string;
  whyWrongVi: string;
  memoryTipVi: string;
  exampleEn: string;
}

export interface PostBattleReviewResult {
  diagnosisVi: string;
  mistakeBreakdowns: MistakeBreakdownItem[];
  nextFocusVi: string;
  fallback?: boolean;
}

const ALLOWED_SKILL_TYPES: readonly BattleMistakeSkillType[] = [
  'reading',
  'listening',
  'writing',
  'parry',
  'dodge',
];

function stripJsonFence(rawText: string): string {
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

/**
 * Lọc trùng lặp lỗi sai trong trận (không phân biệt hoa thường theo `focusWord` hoặc `prompt`)
 * và giữ tối đa `maxItems` lỗi tiêu biểu nhất (mặc định 5).
 */
export function deduplicateBattleMistakes(
  mistakes: readonly BattleMistakeRecord[],
  maxItems = 5
): BattleMistakeRecord[] {
  if (!Array.isArray(mistakes) || maxItems <= 0) return [];

  const result: BattleMistakeRecord[] = [];
  const seenKeys = new Set<string>();

  for (const item of mistakes) {
    if (!item || typeof item !== 'object') continue;
    const focusWord = String(item.focusWord ?? '').trim();
    const prompt = String(item.prompt ?? '').trim();
    const correctAnswer = String(item.correctAnswer ?? '').trim();
    const userAnswer = String(item.userAnswer ?? '').trim();
    const skillType = ALLOWED_SKILL_TYPES.includes(item.skillType)
      ? item.skillType
      : 'reading';

    if (!focusWord && !prompt) continue;

    const dedupKey = (focusWord || prompt).toLowerCase();
    if (seenKeys.has(dedupKey)) continue;
    seenKeys.add(dedupKey);

    result.push({
      prompt: prompt || `Câu hỏi về từ "${focusWord}"`,
      focusWord: focusWord || 'vocabulary',
      userAnswer: userAnswer || '(Chưa trả lời / Hết giờ)',
      correctAnswer: correctAnswer || focusWord,
      skillType,
      meaningVi:
        typeof item.meaningVi === 'string' ? item.meaningVi.trim() : undefined,
      exampleEn:
        typeof item.exampleEn === 'string' ? item.exampleEn.trim() : undefined,
    });

    if (result.length >= maxItems) break;
  }

  return result;
}

function getSkillLabelVi(skill: BattleMistakeSkillType): string {
  switch (skill) {
    case 'listening':
      return 'Nghe hiểu';
    case 'writing':
      return 'Viết Trọng Kích';
    case 'parry':
      return 'Phản đòn (Parry)';
    case 'dodge':
      return 'Né Trọng Kích (Dodge)';
    default:
      return 'Đọc hiểu & Từ vựng';
  }
}

/**
 * Bộ chữa bài dự phòng cục bộ bằng tiếng Việt khi thiếu GEMINI_API_KEY hoặc mất kết nối.
 */
export function buildFallbackMistakeReview(
  mistakes: readonly BattleMistakeRecord[],
  outcome: 'victory' | 'defeat' = 'defeat'
): PostBattleReviewResult {
  const deduped = deduplicateBattleMistakes(mistakes, 5);
  const skillCounts = new Map<BattleMistakeSkillType, number>();
  for (const m of deduped) {
    skillCounts.set(m.skillType, (skillCounts.get(m.skillType) ?? 0) + 1);
  }

  let topSkill: BattleMistakeSkillType = 'reading';
  let topCount = 0;
  for (const [skill, count] of skillCounts.entries()) {
    if (count > topCount) {
      topSkill = skill;
      topCount = count;
    }
  }

  const diagnosisVi =
    deduped.length === 0
      ? 'Bạn đã hoàn thành trận đấu rất ổn định và chưa ghi nhận lỗi sai nào cần sửa.'
      : outcome === 'victory'
        ? `Dù đã giành chiến thắng, bạn vẫn vấp ${deduped.length} lỗi nhỏ (tập trung ở kỹ năng ${getSkillLabelVi(topSkill)}). Ôn nhanh ngay bên dưới để khóa chặt kiến thức!`
        : `Trận vừa rồi bạn mắc ${deduped.length} lỗi đáng chú ý, chủ yếu ở kỹ năng ${getSkillLabelVi(topSkill)}. Hãy xem kỹ đối chiếu đáp án và đưa các từ này vào Vườn SRS để phục thù.`;

  const mistakeBreakdowns: MistakeBreakdownItem[] = deduped.map((m) => {
    const whyWrongVi =
      m.skillType === 'writing'
        ? `Câu viết của bạn ("${m.userAnswer}") chưa đạt độ chính xác/từ khóa như mẫu ("${m.correctAnswer}").`
        : `Bạn chọn "${m.userAnswer}" trong khi đáp án đúng là "${m.correctAnswer}".`;

    const memoryTipVi = m.meaningVi
      ? `Ghi nhớ "${m.focusWord}" = "${m.meaningVi}". Hãy đọc to 2 lần kèm câu ví dụ.`
      : `Đối chiếu trực tiếp từ khóa "${m.focusWord}" với đáp án "${m.correctAnswer}" để tránh nhầm nghĩa.`;

    const exampleEn =
      m.exampleEn && m.exampleEn.length > 0
        ? m.exampleEn
        : `I will review "${m.focusWord}" so I can answer accurately next time.`;

    return {
      focusWord: m.focusWord,
      whyWrongVi,
      memoryTipVi,
      exampleEn,
    };
  });

  const nextFocusVi =
    topSkill === 'listening'
      ? 'Mẹo lượt tới: Bấm nghe chậm 0.75x ở câu Listening và bắt từ khóa chính trước khi chọn.'
      : topSkill === 'writing'
        ? 'Mẹo lượt tới: Viết câu Trọng Kích có đủ Chủ ngữ + Động từ + toàn bộ từ khóa mục tiêu.'
        : topSkill === 'parry' || topSkill === 'dodge'
          ? 'Mẹo lượt tới: Đọc nhanh từ khóa được gạch chân/ngữ cảnh trước khi đồng hồ đếm ngược hết giờ.'
          : 'Mẹo lượt tới: Đưa các từ vừa sai vào Hàng Chờ Bị Nguyền / Vườn SRS và ôn lại 1 lượt trước khi tái đấu.';

  return {
    diagnosisVi,
    mistakeBreakdowns,
    nextFocusVi,
    fallback: true,
  };
}

/**
 * Parse phản hồi JSON chữa bài sau trận từ Gemini AI.
 */
export function parsePostBattleReviewResponse(
  rawText: string,
  fallbackMistakes?: readonly BattleMistakeRecord[],
  outcome: 'victory' | 'defeat' = 'defeat'
): PostBattleReviewResult | null {
  const cleaned = stripJsonFence(rawText);
  if (!cleaned) {
    return fallbackMistakes
      ? buildFallbackMistakeReview(fallbackMistakes, outcome)
      : null;
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(cleaned);
  } catch {
    return fallbackMistakes
      ? buildFallbackMistakeReview(fallbackMistakes, outcome)
      : null;
  }

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return fallbackMistakes
      ? buildFallbackMistakeReview(fallbackMistakes, outcome)
      : null;
  }

  const obj = parsed as Record<string, unknown>;
  const diagnosisVi =
    typeof obj.diagnosisVi === 'string' ? obj.diagnosisVi.trim() : '';
  const nextFocusVi =
    typeof obj.nextFocusVi === 'string' ? obj.nextFocusVi.trim() : '';

  const rawBreakdowns = Array.isArray(obj.mistakeBreakdowns)
    ? obj.mistakeBreakdowns
    : [];
  const mistakeBreakdowns: MistakeBreakdownItem[] = [];

  for (const item of rawBreakdowns) {
    if (!item || typeof item !== 'object' || Array.isArray(item)) continue;
    const rec = item as Record<string, unknown>;
    const focusWord =
      typeof rec.focusWord === 'string' ? rec.focusWord.trim() : '';
    const whyWrongVi =
      typeof rec.whyWrongVi === 'string' ? rec.whyWrongVi.trim() : '';
    const memoryTipVi =
      typeof rec.memoryTipVi === 'string' ? rec.memoryTipVi.trim() : '';
    const exampleEn =
      typeof rec.exampleEn === 'string' ? rec.exampleEn.trim() : '';

    if (!focusWord || !whyWrongVi) continue;

    mistakeBreakdowns.push({
      focusWord,
      whyWrongVi,
      memoryTipVi:
        memoryTipVi || `Ghi nhớ cách dùng từ "${focusWord}" theo ngữ cảnh.`,
      exampleEn:
        exampleEn || `Practicing "${focusWord}" helps build lasting fluency.`,
    });
  }

  if (!diagnosisVi || mistakeBreakdowns.length === 0) {
    return fallbackMistakes
      ? buildFallbackMistakeReview(fallbackMistakes, outcome)
      : null;
  }

  return {
    diagnosisVi,
    mistakeBreakdowns: mistakeBreakdowns.slice(0, 5),
    nextFocusVi:
      nextFocusVi ||
      'Hãy đưa các từ vừa sai vào Vườn SRS / Hàng Chờ Bị Nguyền để ôn lại.',
    fallback: false,
  };
}
