import type { UiLanguage } from '../types/game';

export type MistakeSkillType =
  | 'reading'
  | 'listening'
  | 'writing'
  | 'speaking'
  | 'grammar'
  | 'vocab';

export interface MistakeExplainInput {
  questionPrompt: string;
  chosenAnswer: string;
  correctAnswer: string;
  skillType?: MistakeSkillType;
  contextSentence?: string;
  uiLanguage?: UiLanguage;
}

export interface MistakeExplainExample {
  en: string;
  vi: string;
}

export interface MistakeExplainResult {
  whyWrong: string;
  grammarRule: string;
  contrastTip: string;
  examples: MistakeExplainExample[];
  source: 'gemini' | 'fallback';
}

const PREPOSITIONS = new Set([
  'in',
  'on',
  'at',
  'to',
  'for',
  'with',
  'from',
  'by',
  'about',
  'into',
  'over',
  'under',
  'between',
  'among',
  'through',
  'during',
]);

function detectWordFormHint(
  word: string,
  lang: UiLanguage
): string | null {
  const lower = word.trim().toLowerCase();
  if (!/^[a-z'-]+$/.test(lower) || lower.length < 4) return null;

  if (PREPOSITIONS.has(lower)) {
    return lang === 'en'
      ? `"${word}" functions as a preposition governing a specific collocation.`
      : `"${word}" là giới từ đi theo cụm cố định (collocation) trong tiếng Anh.`;
  }
  if (lower.endsWith('ly') && lower.length > 4) {
    return lang === 'en'
      ? `"${word}" (-ly) typically acts as an adverb modifying a verb or adjective.`
      : `"${word}" (đuôi -ly) thường đóng vai trò trạng từ bổ nghĩa cho động từ hoặc tính từ.`;
  }
  if (
    lower.endsWith('tion') ||
    lower.endsWith('sion') ||
    lower.endsWith('ment') ||
    lower.endsWith('ness') ||
    lower.endsWith('ity')
  ) {
    return lang === 'en'
      ? `"${word}" carries a noun suffix (-tion/-ment/-ness/-ity) denoting a concept or state.`
      : `"${word}" mang hậu tố danh từ (-tion/-ment/-ness/-ity) chỉ khái niệm hoặc trạng thái.`;
  }
  if (
    lower.endsWith('ous') ||
    lower.endsWith('able') ||
    lower.endsWith('ible') ||
    lower.endsWith('ive') ||
    lower.endsWith('ful')
  ) {
    return lang === 'en'
      ? `"${word}" carries an adjective suffix (-ous/-able/-ive/-ful) describing a noun.`
      : `"${word}" mang hậu tố tính từ (-ous/-able/-ive/-ful) dùng để mô tả danh từ.`;
  }
  if (lower.endsWith('ed')) {
    return lang === 'en'
      ? `"${word}" (-ed) marks a past tense verb or passive/completed participle.`
      : `"${word}" (đuôi -ed) biểu thị động từ quá khứ hoặc phân từ mang sắc thái bị động/đã hoàn tất.`;
  }
  if (lower.endsWith('ing')) {
    return lang === 'en'
      ? `"${word}" (-ing) marks a continuous action, gerund, or active participle.`
      : `"${word}" (đuôi -ing) biểu thị hành động đang tiếp diễn, danh động từ (gerund) hoặc tính từ chủ động.`;
  }
  return null;
}

function isMostlyEnglish(text: string): boolean {
  const clean = text.trim();
  if (!clean) return false;
  const hasViDiacritics =
    /[àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđ]/i.test(
      clean
    );
  return !hasViDiacritics && /[a-zA-Z]/.test(clean);
}

/**
 * Bộ phân tích lỗi sai dự phòng (chạy được cả trên server lẫn client offline/itch.io).
 * So sánh trực tiếp đáp án người chơi chọn với đáp án đúng, kèm quy tắc cốt lõi và ví dụ song ngữ.
 */
export function buildLocalMistakeExplanation(
  input: MistakeExplainInput
): MistakeExplainResult {
  const lang: UiLanguage = input.uiLanguage === 'en' ? 'en' : 'vi';
  const prompt = String(input.questionPrompt || '').trim().slice(0, 600);
  const chosen = String(input.chosenAnswer || '').trim().slice(0, 300);
  const correct = String(input.correctAnswer || '').trim().slice(0, 300);
  const context = String(input.contextSentence || '').trim().slice(0, 500);
  const skill: MistakeSkillType = input.skillType ?? 'vocab';

  const correctFormHint = detectWordFormHint(correct, lang);
  const chosenFormHint = detectWordFormHint(chosen, lang);
  const bothPrepositions =
    PREPOSITIONS.has(chosen.toLowerCase()) &&
    PREPOSITIONS.has(correct.toLowerCase());

  let whyWrong: string;
  let grammarRule: string;
  let contrastTip: string;

  if (lang === 'en') {
    whyWrong = context
      ? `You chose "${chosen}", which does not match the meaning or structure required in "${context}". The accurate answer for this prompt is "${correct}".`
      : `You selected "${chosen}", whereas the prompt ("${prompt.slice(0, 140)}") specifically requires "${correct}" to convey the exact meaning.`;

    if (bothPrepositions) {
      grammarRule =
        'English prepositions follow fixed verb/adjective collocations rather than word-for-word translation.';
    } else if (skill === 'writing') {
      grammarRule =
        'A natural English sentence requires clear subject-verb agreement, accurate tense markers, and target keywords placed in proper clause order.';
    } else if (skill === 'listening') {
      grammarRule =
        'In spoken English, unstressed function words and word endings (-s, -ed) link together—focus on the stressed content keyword in context.';
    } else if (skill === 'grammar') {
      grammarRule =
        correctFormHint ??
        'Check subject-verb agreement, tense consistency, and part-of-speech placement around the target slot.';
    } else {
      grammarRule =
        correctFormHint ??
        'Match the target word or phrase with surrounding context clues (collocations, tone, and cause-effect markers).';
    }

    contrastTip =
      chosenFormHint && correctFormHint && chosenFormHint !== correctFormHint
        ? `${correctFormHint} Meanwhile, ${chosenFormHint.charAt(0).toLowerCase()}${chosenFormHint.slice(1)}`
        : `Anchor "${correct}" directly to the key clue in the prompt, and avoid "${chosen}" when the context calls for this exact sense.`;
  } else {
    whyWrong = context
      ? `Bạn đã chọn "${chosen}", nhưng phương án này chưa khớp ngữ nghĩa/cấu trúc trong câu ngữ cảnh "${context}". Đáp án chuẩn xác phải là "${correct}".`
      : `Bạn đã chọn "${chosen}", trong khi yêu cầu của câu hỏi ("${prompt.slice(0, 140)}") cần "${correct}" để diễn đạt đúng nghĩa và ngữ cảnh.`;

    if (bothPrepositions) {
      grammarRule =
        'Giới từ tiếng Anh đi theo cụm kết hợp cố định (collocation) với động từ/tính từ phía trước thay vì dịch từng chữ sang tiếng Việt.';
    } else if (skill === 'writing') {
      grammarRule =
        'Câu viết tiếng Anh chuẩn cần đảm bảo chủ ngữ - động từ chia đúng thì, trật tự từ tự nhiên và lồng ghép từ khóa mục tiêu đúng từ loại.';
    } else if (skill === 'listening') {
      grammarRule =
        'Khi nghe tiếng Anh, các từ chức năng thường đọc lướt hoặc nối âm; hãy bắt từ khóa mang trọng âm và đối chiếu âm cuối (-s, -ed).';
    } else if (skill === 'grammar') {
      grammarRule =
        correctFormHint ??
        'Kiểm tra sự hòa hợp chủ ngữ - động từ, dấu hiệu nhận biết thì và vị trí từ loại (danh/động/tính/trạng) quanh chỗ trống.';
    } else {
      grammarRule =
        correctFormHint ??
        'Đối chiếu từ khóa với manh mối ngữ cảnh xung quanh (cụm từ đi kèm, sắc thái câu và từ nối nguyên nhân - kết quả).';
    }

    contrastTip =
      chosenFormHint && correctFormHint && chosenFormHint !== correctFormHint
        ? `${correctFormHint} Ngược lại, ${chosenFormHint.charAt(0).toLowerCase()}${chosenFormHint.slice(1)}`
        : `Mẹo nhớ nhanh: gắn chặt "${correct}" với từ khóa chính của câu hỏi để không nhầm sang "${chosen}" ở các lượt sau.`;
  }

  const examples: MistakeExplainExample[] = [];
  if (context && isMostlyEnglish(context)) {
    examples.push({
      en: context,
      vi:
        lang === 'en'
          ? `Contextual usage featuring "${correct}".`
          : `Câu ngữ cảnh thực tế sử dụng đáp án đúng (${correct}).`,
    });
  }

  if (isMostlyEnglish(correct)) {
    const cleanTarget = correct.replace(/[.!?]+$/, '');
    const isFullSentence = cleanTarget.split(/\s+/).length >= 5;
    examples.push(
      isFullSentence
        ? {
            en: `${cleanTarget}.`,
            vi:
              lang === 'en'
                ? 'Model sentence demonstrating accurate structure.'
                : 'Câu mẫu chuẩn ngữ pháp và tự nhiên trong giao tiếp.',
          }
        : {
            en: `In this situation, "${cleanTarget}" is the most accurate choice to express the idea clearly.`,
            vi:
              lang === 'en'
                ? `Practical sentence highlighting "${cleanTarget}".`
                : `Trong tình huống này, "${cleanTarget}" là lựa chọn chính xác nhất để diễn đạt rõ ý.`,
          }
    );
  } else {
    examples.push({
      en: `Review the key clue carefully so you recognize the meaning "${correct}" immediately.`,
      vi:
        lang === 'en'
          ? `Practice connecting the English keyword with "${correct}".`
          : `Ôn kỹ từ khóa trong câu để nhận diện ngay nghĩa "${correct}" khi gặp lại.`,
    });
  }

  if (examples.length < 2) {
    examples.push({
      en: isMostlyEnglish(correct)
        ? `Mastering "${correct}" helps you avoid common traps like "${chosen}".`
        : `Careful reading of context clues prevents mixing up "${chosen}" and "${correct}".`,
      vi:
        lang === 'en'
          ? `Contrast "${correct}" against "${chosen}" during review.`
          : `Nắm vững "${correct}" giúp bạn tránh bẫy nhiễu thường gặp như "${chosen}".`,
    });
  }

  return {
    whyWrong,
    grammarRule,
    contrastTip,
    examples: examples.slice(0, 2),
    source: 'fallback',
  };
}
