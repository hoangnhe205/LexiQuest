import { ENCOUNTERS } from '../data/gameData';
import type {
  CefrExamResult,
  CefrLevelGrade,
  CefrSkillId,
  ChapterId,
  EncounterNode,
  ListeningChallenge,
  ReadingChallenge,
  WritingChallenge,
} from '../types/game';
import { SYNTAX_FALLBACK_SENTENCES } from './voiceAndSyntax';

export const CEFR_EXAM_DURATION_SEC = 600; // 10 phút
export const CEFR_EXAM_TOTAL_QUESTIONS = 15; // 5 kỹ năng x 3 câu
export const CEFR_EXAM_HISTORY_MAX = 10;

export const CEFR_SKILL_ORDER: readonly CefrSkillId[] = [
  'reading',
  'grammar',
  'listening',
  'speaking',
  'writing',
];

export const CEFR_SKILL_META: Record<
  CefrSkillId,
  {
    id: CefrSkillId;
    labelVi: string;
    labelEn: string;
    shortVi: string;
    accentColor: string;
    descVi: string;
  }
> = {
  reading: {
    id: 'reading',
    labelVi: 'Đọc Hiểu',
    labelEn: 'Reading',
    shortVi: 'Đọc',
    accentColor: '#10b981',
    descVi: 'Đọc đoạn ngữ cảnh ngắn và chọn đáp án chính xác.',
  },
  grammar: {
    id: 'grammar',
    labelVi: 'Ngữ Pháp',
    labelEn: 'Grammar',
    shortVi: 'Ngữ pháp',
    accentColor: '#f59e0b',
    descVi: 'Nhận diện chia thì, cấu trúc câu, đảo ngữ và bẫy ngữ pháp.',
  },
  listening: {
    id: 'listening',
    labelVi: 'Nghe Hiểu',
    labelEn: 'Listening',
    shortVi: 'Nghe',
    accentColor: '#38bdf8',
    descVi: 'Nghe câu tiếng Anh qua TTS và chọn phương án đúng.',
  },
  speaking: {
    id: 'speaking',
    labelVi: 'Phát Âm (Nói)',
    labelEn: 'Speaking',
    shortVi: 'Nói',
    accentColor: '#c084fc',
    descVi: 'Đọc to câu tiếng Anh bằng Micro (hoặc gõ dự phòng nếu không có mic).',
  },
  writing: {
    id: 'writing',
    labelVi: 'Viết Câu',
    labelEn: 'Writing',
    shortVi: 'Viết',
    accentColor: '#f43f5e',
    descVi: 'Viết câu tiếng Anh hoàn chỉnh sử dụng từ khóa cho sẵn.',
  },
};

export interface CefrMcQuestion {
  id: string;
  skill: 'reading' | 'grammar';
  chapterId: ChapterId;
  cefrTag: string;
  passage: string;
  question: string;
  options: string[];
  correctIndex: number;
  explanationVi: string;
}

export interface CefrListeningQuestion {
  id: string;
  skill: 'listening';
  chapterId: ChapterId;
  cefrTag: string;
  audioText: string;
  voiceName?: 'Kore' | 'Puck' | 'Charon' | 'Fenrir' | 'Zephyr';
  question: string;
  options: string[];
  correctIndex: number;
  explanationVi: string;
}

export interface CefrSpeakingQuestion {
  id: string;
  skill: 'speaking';
  chapterId: ChapterId;
  cefrTag: string;
  targetSentence: string;
  hintVi: string;
}

export interface CefrWritingQuestion {
  id: string;
  skill: 'writing';
  chapterId: ChapterId;
  cefrTag: string;
  promptVi: string;
  targetKeywords: string[];
  sampleAnswer: string;
}

export type CefrExamQuestion =
  | CefrMcQuestion
  | CefrListeningQuestion
  | CefrSpeakingQuestion
  | CefrWritingQuestion;

export interface CefrExamAnswer {
  questionId?: string;
  skill: CefrSkillId;
  /** Điểm của câu trả lời trong khoảng 0..100 (MC: đúng=100, sai=0; Nói/Viết: 0..100) */
  score: number;
  /** Ghi chú hoặc đáp án người chơi đã nhập */
  responseText?: string;
}

const CHAPTER_ORDER: readonly ChapterId[] = ['meadow', 'clockwork', 'citadel'];

const CHAPTER_CEFR_TAG: Record<ChapterId, string> = {
  meadow: 'A1–A2',
  clockwork: 'A2–B1',
  citadel: 'B1–B2',
};

const FALLBACK_GRAMMAR_BY_CHAPTER: Record<ChapterId, CefrMcQuestion> = {
  meadow: {
    id: 'cefr_grammar_fallback_meadow',
    skill: 'grammar',
    chapterId: 'meadow',
    cefrTag: 'A1–A2',
    passage: 'She ___ to the village library every Saturday morning to read English books.',
    question: 'Chọn dạng động từ đúng ở thì Hiện tại đơn:',
    options: ['goes', 'go', 'going', 'gone'],
    correctIndex: 0,
    explanationVi: 'Chủ ngữ ngôi thứ ba số ít "She" đi với động từ thêm -es ("goes") ở thì Hiện tại đơn.',
  },
  clockwork: {
    id: 'cefr_grammar_fallback_clockwork',
    skill: 'grammar',
    chapterId: 'clockwork',
    cefrTag: 'A2–B1',
    passage: 'By the time we arrived at the clockwork station, the express train ___ already left.',
    question: 'Chọn trợ động từ đúng diễn tả hành động xảy ra trước một mốc quá khứ:',
    options: ['had', 'has', 'have', 'was'],
    correctIndex: 0,
    explanationVi: 'Thì Quá khứ hoàn thành (had + V3/ed) diễn tả hành động xảy ra trước một hành động khác trong quá khứ.',
  },
  citadel: {
    id: 'cefr_grammar_fallback_citadel',
    skill: 'grammar',
    chapterId: 'citadel',
    cefrTag: 'B1–B2',
    passage: 'Rarely ___ such a persuasive argument been presented before the council.',
    question: 'Chọn trợ động từ phù hợp với cấu trúc đảo ngữ sau trạng từ phủ định "Rarely":',
    options: ['has', 'is', 'did', 'does'],
    correctIndex: 0,
    explanationVi: 'Đảo ngữ với "Rarely" ở thể bị động hiện tại hoàn thành: Rarely + has + S + been + V3.',
  },
};

const FALLBACK_WRITING_BY_CHAPTER: Record<ChapterId, CefrWritingQuestion> = {
  meadow: {
    id: 'cefr_writing_fallback_meadow',
    skill: 'writing',
    chapterId: 'meadow',
    cefrTag: 'A1–A2',
    promptVi: 'Viết 1 câu tiếng Anh ngắn mô tả thói quen học tập mỗi ngày của bạn, có dùng từ khóa bên dưới.',
    targetKeywords: ['study', 'morning'],
    sampleAnswer: 'I study English every morning before breakfast.',
  },
  clockwork: {
    id: 'cefr_writing_fallback_clockwork',
    skill: 'writing',
    chapterId: 'clockwork',
    cefrTag: 'A2–B1',
    promptVi: 'Viết 1 câu tiếng Anh về kế hoạch công việc hoặc dự án nhóm, có dùng từ khóa cho sẵn.',
    targetKeywords: ['deadline', 'prepare'],
    sampleAnswer: 'We must prepare the report carefully before the Friday deadline.',
  },
  citadel: {
    id: 'cefr_writing_fallback_citadel',
    skill: 'writing',
    chapterId: 'citadel',
    cefrTag: 'B1–B2',
    promptVi: 'Viết 1 câu tiếng Anh bày tỏ quan điểm học thuật/lập luận rõ ràng, có lồng ghép từ khóa cho sẵn.',
    targetKeywords: ['although', 'evidence'],
    sampleAnswer: 'Although the theory sounded convincing, we needed stronger evidence to verify it.',
  },
};

function pickRandomItem<T>(items: T[], rng: () => number): T | null {
  if (items.length === 0) return null;
  const idx = Math.floor(rng() * items.length) % items.length;
  return items[idx] ?? items[0];
}

function collectChapterChallenges(
  encounters: EncounterNode[],
  chapterId: ChapterId
): {
  readings: ReadingChallenge[];
  grammars: ReadingChallenge[];
  listenings: ListeningChallenge[];
  writings: WritingChallenge[];
} {
  const readings: ReadingChallenge[] = [];
  const grammars: ReadingChallenge[] = [];
  const listenings: ListeningChallenge[] = [];
  const writings: WritingChallenge[] = [];

  const chapterNodes = encounters.filter((e) => e.chapterId === chapterId);
  for (const node of chapterNodes) {
    for (const ch of node.normalPool) {
      if (ch.skill === 'reading') readings.push(ch);
      else if (ch.skill === 'listening') listenings.push(ch);
      else if (ch.skill === 'writing') writings.push(ch);
    }
    for (const ch of [...node.dodgePool, ...node.parryPool]) {
      if (ch.skill === 'reading') grammars.push(ch);
      else if (ch.skill === 'listening') listenings.push(ch);
    }
    for (const ch of node.heavyPool) {
      if (ch.skill === 'writing') writings.push(ch);
      else if (ch.skill === 'reading') grammars.push(ch);
    }
  }

  return { readings, grammars, listenings, writings };
}

/**
 * Tạo bộ đề Sát Hạch CEFR gồm đúng 15 nhiệm vụ chia đều 5 kỹ năng
 * (Reading 3, Grammar 3, Listening 3, Speaking 3, Writing 3) trải đều 3 chương A1–B2.
 */
export function buildCefrExamQuestions(
  encounters: EncounterNode[] = ENCOUNTERS,
  rng: () => number = Math.random
): CefrExamQuestion[] {
  const readingQs: CefrMcQuestion[] = [];
  const grammarQs: CefrMcQuestion[] = [];
  const listeningQs: CefrListeningQuestion[] = [];
  const speakingQs: CefrSpeakingQuestion[] = [];
  const writingQs: CefrWritingQuestion[] = [];

  const usedReadingIds = new Set<string>();

  for (const chapterId of CHAPTER_ORDER) {
    const pools = collectChapterChallenges(encounters, chapterId);
    const cefrTag = CHAPTER_CEFR_TAG[chapterId];

    // 1. Reading (1 câu / chương = 3 câu)
    const pickedRead = pickRandomItem(pools.readings, rng);
    if (pickedRead) {
      usedReadingIds.add(pickedRead.id);
      readingQs.push({
        id: `cefr_read_${chapterId}_${pickedRead.id}`,
        skill: 'reading',
        chapterId,
        cefrTag,
        passage: pickedRead.passage,
        question: pickedRead.question,
        options: [...pickedRead.options],
        correctIndex: pickedRead.correctIndex,
        explanationVi: pickedRead.explanationVi,
      });
    } else {
      readingQs.push({
        ...FALLBACK_GRAMMAR_BY_CHAPTER[chapterId],
        id: `cefr_read_fb_${chapterId}`,
        skill: 'reading',
      });
    }

    // 2. Grammar (1 câu / chương = 3 câu, ưu tiên câu dodge/parry ngữ pháp khác với câu reading đã chọn)
    const distinctGrammars = pools.grammars.filter((g) => !usedReadingIds.has(g.id));
    const pickedGrammar = pickRandomItem(distinctGrammars, rng);
    if (pickedGrammar) {
      grammarQs.push({
        id: `cefr_gram_${chapterId}_${pickedGrammar.id}`,
        skill: 'grammar',
        chapterId,
        cefrTag,
        passage: pickedGrammar.passage,
        question: pickedGrammar.question,
        options: [...pickedGrammar.options],
        correctIndex: pickedGrammar.correctIndex,
        explanationVi: pickedGrammar.explanationVi,
      });
    } else {
      grammarQs.push({ ...FALLBACK_GRAMMAR_BY_CHAPTER[chapterId] });
    }

    // 3. Listening (1 câu / chương = 3 câu)
    const pickedListen = pickRandomItem(pools.listenings, rng);
    if (pickedListen) {
      listeningQs.push({
        id: `cefr_listen_${chapterId}_${pickedListen.id}`,
        skill: 'listening',
        chapterId,
        cefrTag,
        audioText: pickedListen.audioText,
        voiceName: pickedListen.voiceName ?? 'Kore',
        question: pickedListen.question,
        options: [...pickedListen.options],
        correctIndex: pickedListen.correctIndex,
        explanationVi: pickedListen.explanationVi,
      });
    } else {
      const fallbackSpeak = SYNTAX_FALLBACK_SENTENCES[chapterId][0];
      listeningQs.push({
        id: `cefr_listen_fb_${chapterId}`,
        skill: 'listening',
        chapterId,
        cefrTag,
        audioText: fallbackSpeak.sentence,
        voiceName: 'Kore',
        question: 'Bạn vừa nghe câu nào có ý nghĩa phù hợp nhất?',
        options: [
          fallbackSpeak.hintVi,
          'Trời hôm nay có mưa lớn trên toàn thành phố.',
          'Cuộc họp đã bị hủy vào phút chót.',
          'Chúng tôi cần thêm bản đồ để tìm kho báu.',
        ],
        correctIndex: 0,
        explanationVi: `Nội dung gốc: "${fallbackSpeak.sentence}".`,
      });
    }

    // 4. Speaking (1 câu / chương = 3 câu)
    const speakCandidates = SYNTAX_FALLBACK_SENTENCES[chapterId];
    const pickedSpeak = pickRandomItem(speakCandidates, rng) ?? speakCandidates[0];
    speakingQs.push({
      id: `cefr_speak_${chapterId}_${Math.floor(rng() * 10000)}`,
      skill: 'speaking',
      chapterId,
      cefrTag,
      targetSentence: pickedSpeak.sentence,
      hintVi: pickedSpeak.hintVi,
    });

    // 5. Writing (1 câu / chương = 3 câu)
    const pickedWrite = pickRandomItem(pools.writings, rng);
    if (pickedWrite && pickedWrite.targetKeywords.length > 0) {
      writingQs.push({
        id: `cefr_write_${chapterId}_${pickedWrite.id}`,
        skill: 'writing',
        chapterId,
        cefrTag,
        promptVi: pickedWrite.promptVi,
        targetKeywords: [...pickedWrite.targetKeywords],
        sampleAnswer: pickedWrite.sampleAnswer,
      });
    } else {
      writingQs.push({ ...FALLBACK_WRITING_BY_CHAPTER[chapterId] });
    }
  }

  return [
    ...readingQs,
    ...grammarQs,
    ...listeningQs,
    ...speakingQs,
    ...writingQs,
  ];
}

/**
 * Fallback chấm bài Viết cục bộ khi offline hoặc máy chủ AI không phản hồi.
 * Kiểm tra độ dài, ký tự tiếng Anh và mức độ sử dụng từ khóa mục tiêu.
 */
export function evaluateCefrWritingLocally(
  sentence: string,
  targetKeywords: string[]
): {
  score: number;
  usedKeywords: string[];
  feedbackVi: string;
} {
  const clean = sentence.trim();
  if (!clean) {
    return {
      score: 0,
      usedKeywords: [],
      feedbackVi: 'Bạn chưa nhập câu trả lời.',
    };
  }

  const lower = clean.toLowerCase();
  const words = clean.split(/\s+/).filter(Boolean);
  const hasVietnameseDiacritics =
    /[àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđ]/i.test(
      clean
    );

  const usedKeywords = targetKeywords.filter((kw) => {
    const base = kw.toLowerCase().trim();
    if (!base) return false;
    const stem = base.length > 4 ? base.slice(0, -1) : base;
    return lower.includes(base) || lower.includes(stem);
  });

  if (hasVietnameseDiacritics || words.length < 3) {
    return {
      score: 20,
      usedKeywords: [],
      feedbackVi:
        'Câu quá ngắn hoặc chứa tiếng Việt. Hãy viết câu tiếng Anh hoàn chỉnh (≥4 từ).',
    };
  }

  let score = 45;
  if (words.length >= 5) score += 12;
  if (words.length >= 8) score += 10;
  if (targetKeywords.length > 0) {
    score += Math.round((usedKeywords.length / targetKeywords.length) * 28);
  } else {
    score += 18;
  }

  if (/^[A-Z]/.test(clean)) score += 3;
  if (/[.!?]$/.test(clean)) score += 2;

  const clamped = Math.max(0, Math.min(100, Math.round(score)));
  const feedbackVi =
    usedKeywords.length === targetKeywords.length && targetKeywords.length > 0
      ? `Tốt! Đã dùng đủ ${usedKeywords.length}/${targetKeywords.length} từ khóa (chấm cục bộ).`
      : `Đã dùng ${usedKeywords.length}/${targetKeywords.length} từ khóa mục tiêu (chấm cục bộ).`;

  return {
    score: clamped,
    usedKeywords,
    feedbackVi,
  };
}

export function mapScoreToCefrLevel(overallScore: number): CefrLevelGrade {
  const score = Math.max(0, Math.min(100, Number.isFinite(overallScore) ? overallScore : 0));
  if (score < 35) return 'A1';
  if (score < 55) return 'A2';
  if (score < 75) return 'B1';
  if (score < 90) return 'B2';
  return 'B2+';
}

export function getRecommendedChapterForCefr(level: CefrLevelGrade): ChapterId {
  switch (level) {
    case 'A1':
    case 'A2':
      return 'meadow';
    case 'B1':
      return 'clockwork';
    case 'B2':
    case 'B2+':
      return 'citadel';
  }
}

function generateCertificateId(issuedAtIso: string, overallScore: number): string {
  const datePart = issuedAtIso.slice(0, 10).replace(/-/g, '');
  const hashSeed = `${issuedAtIso}_${overallScore}_${Math.floor(Math.random() * 9999)}`;
  let hash = 2166136261;
  for (let i = 0; i < hashSeed.length; i += 1) {
    hash ^= hashSeed.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const code = (hash >>> 0).toString(36).toUpperCase().padStart(4, '0').slice(0, 4);
  return `LQ-CEFR-${datePart}-${code}`;
}

/**
 * Hàm thuần chấm điểm toàn bộ bài thi Sát Hạch CEFR 5 kỹ năng.
 * Ngưỡng xếp hạng: < 35 -> A1, 35-54 -> A2, 55-74 -> B1, 75-89 -> B2, >= 90 -> B2+.
 */
export function scoreCefrExam(
  answers: CefrExamAnswer[],
  options?: {
    issuedAt?: string;
    certificateId?: string;
    heroName?: string;
    durationSec?: number;
  }
): CefrExamResult {
  const buckets: Record<CefrSkillId, number[]> = {
    reading: [],
    grammar: [],
    listening: [],
    speaking: [],
    writing: [],
  };

  for (const ans of answers) {
    if (!ans || !buckets[ans.skill]) continue;
    const clamped = Math.max(
      0,
      Math.min(100, Number.isFinite(ans.score) ? Number(ans.score) : 0)
    );
    buckets[ans.skill].push(clamped);
  }

  const skillScores: Record<CefrSkillId, number> = {
    reading: 0,
    grammar: 0,
    listening: 0,
    speaking: 0,
    writing: 0,
  };

  for (const skill of CEFR_SKILL_ORDER) {
    const arr = buckets[skill];
    if (arr.length > 0) {
      const avg = arr.reduce((sum, val) => sum + val, 0) / arr.length;
      skillScores[skill] = Math.round(avg);
    } else {
      skillScores[skill] = 0;
    }
  }

  const overallScore = Math.round(
    CEFR_SKILL_ORDER.reduce((sum, skill) => sum + skillScores[skill], 0) /
      CEFR_SKILL_ORDER.length
  );

  let strongestSkill: CefrSkillId = CEFR_SKILL_ORDER[0];
  let weakestSkill: CefrSkillId = CEFR_SKILL_ORDER[0];

  for (const skill of CEFR_SKILL_ORDER) {
    if (skillScores[skill] > skillScores[strongestSkill]) {
      strongestSkill = skill;
    }
    if (skillScores[skill] < skillScores[weakestSkill]) {
      weakestSkill = skill;
    }
  }

  const cefrLevel = mapScoreToCefrLevel(overallScore);
  const recommendedChapterId = getRecommendedChapterForCefr(cefrLevel);
  const issuedAt = options?.issuedAt ?? new Date().toISOString();
  const certificateId =
    options?.certificateId ?? generateCertificateId(issuedAt, overallScore);

  return {
    overallScore,
    skillScores,
    cefrLevel,
    strongestSkill,
    weakestSkill,
    recommendedChapterId,
    certificateId,
    issuedAt,
    heroName: options?.heroName,
    durationSec: options?.durationSec,
  };
}
