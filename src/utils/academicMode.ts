import {
  GLOBAL_ACADEMIC_DECK,
  type AcademicCategory,
  type AcademicCategoryFilter,
  type AcademicWordEntry,
} from '../data/globalAcademicDeck';
import type {
  EncounterNode,
  ReadingChallenge,
  SpriteType,
  StudyMode,
  UiLanguage,
  WritingChallenge,
} from '../types/game';

export type AcademicQuestionKind = 'definition_en' | 'synonym' | 'context_cloze';

export interface AcademicBattleQuestion {
  id: string;
  word: string;
  ipa: string;
  category: AcademicCategory;
  cefr: AcademicWordEntry['cefr'];
  kind: AcademicQuestionKind;
  prompt: string;
  passage: string;
  clueSubstring: string;
  options: [string, string, string, string];
  correctIndex: 0 | 1 | 2 | 3;
  definitionEn: string;
  meaningVi: string;
  exampleEn: string;
  explanationEn: string;
  explanationVi: string;
}

/**
 * Deterministic Mulberry32 PRNG for reproducible tests and balanced shuffling.
 */
export function createSeededRng(seed: number): () => number {
  let state = (Math.floor(seed) || 1) >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffleWithRng<T>(items: readonly T[], rng: () => number): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function pickDistinctFromPool(
  pool: readonly string[],
  excludeLower: string,
  count: number,
  rng: () => number
): string[] {
  const candidates = shuffleWithRng(
    Array.from(new Set(pool)).filter(
      (item) => item.trim().length > 0 && item.trim().toLowerCase() !== excludeLower
    ),
    rng
  );
  return candidates.slice(0, count);
}

function blankWordInSentence(sentence: string, word: string): string {
  const escaped = word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const regex = new RegExp(`\\b${escaped}\\b`, 'i');
  if (regex.test(sentence)) {
    return sentence.replace(regex, '____');
  }
  return `${sentence} (____)`;
}

/**
 * Generates diverse Global Academic Battle questions (definition, synonym, context cloze)
 * for SAT/GRE, IELTS Academic, Tech/CS, or Mix All.
 */
export function buildAcademicBattleQuestions(
  category: AcademicCategoryFilter = 'all',
  count = 8,
  seed: number = Date.now()
): AcademicBattleQuestion[] {
  const safeCount = Math.max(1, Math.floor(count));
  const rng = createSeededRng(seed);

  const filtered =
    category === 'all'
      ? GLOBAL_ACADEMIC_DECK
      : GLOBAL_ACADEMIC_DECK.filter((entry) => entry.category === category);
  const sourcePool = filtered.length > 0 ? filtered : GLOBAL_ACADEMIC_DECK;
  const shuffledEntries = shuffleWithRng(sourcePool, rng);

  const allSynonyms = GLOBAL_ACADEMIC_DECK.map((e) => e.synonym);
  const allWords = GLOBAL_ACADEMIC_DECK.map((e) => e.word);

  const kinds: readonly AcademicQuestionKind[] = [
    'definition_en',
    'synonym',
    'context_cloze',
  ];

  const questions: AcademicBattleQuestion[] = [];

  for (let i = 0; i < safeCount; i++) {
    const entry = shuffledEntries[i % shuffledEntries.length];
    const kind = kinds[i % kinds.length];

    let prompt = '';
    let passage = entry.contextSentenceEn;
    let clueSubstring = entry.word;
    let correctOption = entry.definitionEn;
    let distractors: string[] = [...entry.distractorsEn];

    if (kind === 'definition_en') {
      prompt = `Which English definition best matches "${entry.word}" (${entry.ipa})?`;
      correctOption = entry.definitionEn;
      distractors = [...entry.distractorsEn];
    } else if (kind === 'synonym') {
      prompt = `Select the closest academic synonym for "${entry.word}" (${entry.ipa}):`;
      correctOption = entry.synonym;
      distractors = pickDistinctFromPool(
        allSynonyms,
        entry.synonym.toLowerCase(),
        3,
        rng
      );
    } else {
      const blanked = blankWordInSentence(entry.contextSentenceEn, entry.word);
      passage = blanked;
      clueSubstring = '';
      prompt = `Choose the exact academic word to complete the sentence: "${blanked}"`;
      correctOption = entry.word;
      distractors = pickDistinctFromPool(
        allWords,
        entry.word.toLowerCase(),
        3,
        rng
      );
    }

    // Guarantee 4 unique options
    const uniqueOptions: string[] = [correctOption];
    const seen = new Set<string>([correctOption.trim().toLowerCase()]);
    for (const d of distractors) {
      const trimmed = d.trim();
      const lower = trimmed.toLowerCase();
      if (!trimmed || seen.has(lower)) continue;
      seen.add(lower);
      uniqueOptions.push(trimmed);
      if (uniqueOptions.length === 4) break;
    }

    // Safety backfill if pool ever lacked uniqueness
    const fallbackPool =
      kind === 'definition_en'
        ? GLOBAL_ACADEMIC_DECK.map((e) => e.definitionEn)
        : kind === 'synonym'
          ? allSynonyms
          : allWords;
    for (const candidate of fallbackPool) {
      if (uniqueOptions.length === 4) break;
      const lower = candidate.trim().toLowerCase();
      if (!seen.has(lower)) {
        seen.add(lower);
        uniqueOptions.push(candidate.trim());
      }
    }

    const shuffledOptions = shuffleWithRng(uniqueOptions, rng);
    const correctIdx = shuffledOptions.findIndex(
      (opt) => opt.toLowerCase() === correctOption.trim().toLowerCase()
    );
    const safeCorrectIndex = (correctIdx >= 0 && correctIdx <= 3
      ? correctIdx
      : 0) as 0 | 1 | 2 | 3;

    questions.push({
      id: `acad-${category}-${i}-${entry.word}`,
      word: entry.word,
      ipa: entry.ipa,
      category: entry.category,
      cefr: entry.cefr,
      kind,
      prompt,
      passage,
      clueSubstring,
      options: [
        shuffledOptions[0],
        shuffledOptions[1],
        shuffledOptions[2],
        shuffledOptions[3],
      ],
      correctIndex: safeCorrectIndex,
      definitionEn: entry.definitionEn,
      meaningVi: entry.meaningVi,
      exampleEn: entry.contextSentenceEn,
      explanationEn: `"${entry.word}" (${entry.cefr}) means ${entry.definitionEn}. Synonym: ${entry.synonym}.`,
      explanationVi: `"${entry.word}" (${entry.cefr}) nghĩa là "${entry.meaningVi}" (${entry.definitionEn}). Từ đồng nghĩa: ${entry.synonym}.`,
    });
  }

  return questions;
}

export interface QuestionHintSource {
  focusWord?: string;
  word?: string;
  focusMeaningVi?: string;
  meaningVi?: string;
  focusDefinitionEn?: string;
  definitionEn?: string;
  exampleEn?: string;
  contextSentenceEn?: string;
  passage?: string;
}

/**
 * Resolves the study hint text for a question based on active studyMode and uiLanguage.
 * In `academic_en` mode, strictly prefers English definitions/context over Vietnamese translations.
 */
export function getQuestionDisplayHint(
  question: QuestionHintSource,
  studyMode: StudyMode = 'bilingual_vi',
  uiLanguage: UiLanguage = 'vi'
): string {
  const defEn = (question.focusDefinitionEn || question.definitionEn || '').trim();
  const exampleEn = (
    question.exampleEn ||
    question.contextSentenceEn ||
    question.passage ||
    ''
  ).trim();
  const meaningVi = (question.focusMeaningVi || question.meaningVi || '').trim();
  const word = (question.focusWord || question.word || '').trim();

  if (studyMode === 'academic_en') {
    if (defEn) return defEn;
    if (exampleEn) return `Context: "${exampleEn}"`;
    return word ? `Academic term: ${word}` : 'Analyze the English context carefully.';
  }

  if (uiLanguage === 'en') {
    if (defEn) return defEn;
    if (meaningVi) return meaningVi;
    return exampleEn || (word ? `Keyword: ${word}` : '');
  }

  if (meaningVi) return meaningVi;
  if (defEn) return defEn;
  return exampleEn || word;
}

const ACADEMIC_BOSS_META: Record<
  AcademicCategoryFilter,
  {
    nameVi: string;
    nameEn: string;
    subtitle: string;
    sprite: SpriteType;
    cefr: string;
  }
> = {
  all: {
    nameVi: 'Đại Học Giả Bách Khoa',
    nameEn: 'Grand Academic Archon',
    subtitle: 'SAT / GRE · IELTS · Tech & CS',
    sprite: 'obsidian_dragon',
    cefr: 'B2–C2',
  },
  sat_gre: {
    nameVi: 'Thủ Thư Đỉnh SAT / GRE',
    nameEn: 'SAT/GRE Lexicon Warden',
    subtitle: 'SAT & GRE High-Impact Vocabulary',
    sprite: 'librarian',
    cefr: 'C1–C2',
  },
  ielts_academic: {
    nameVi: 'Cú Cổ Ngữ IELTS Academic',
    nameEn: 'IELTS Discourse Sage',
    subtitle: 'IELTS Band 7.5–9.0 Academic Core',
    sprite: 'clock_owl',
    cefr: 'B2–C1',
  },
  tech_cs: {
    nameVi: 'Kiến Trúc Sư Hệ Thống Tech',
    nameEn: 'Systems Architecture Sentinel',
    subtitle: 'Distributed Systems & Engineering CS',
    sprite: 'chronos',
    cefr: 'B2–C2',
  },
};

/**
 * Builds a playable BattleArena Boss Encounter for Global Academic Arena.
 */
export function buildAcademicArenaEncounter(
  category: AcademicCategoryFilter = 'all',
  uiLanguage: UiLanguage = 'vi',
  seed: number = Date.now()
): EncounterNode {
  const meta = ACADEMIC_BOSS_META[category];
  const questions = buildAcademicBattleQuestions(category, 10, seed);
  const ts = Date.now();

  const readingChallenges: ReadingChallenge[] = questions.map((q, idx) => ({
    id: `acad-battle-${ts}-${idx}`,
    skill: 'reading',
    tier: idx >= 5 ? 'heavy' : 'normal',
    focusWord: q.word,
    focusPhonetic: q.ipa,
    focusMeaningVi: q.meaningVi,
    focusDefinitionEn: q.definitionEn,
    exampleEn: q.exampleEn,
    passage: q.passage,
    clueSubstring: q.clueSubstring,
    question: q.prompt,
    options: [...q.options],
    correctIndex: q.correctIndex,
    explanationVi: uiLanguage === 'en' ? q.explanationEn : q.explanationVi,
  }));

  const targetTerms = questions.slice(0, 2);
  const writingChallenge: WritingChallenge = {
    id: `acad-write-${ts}`,
    skill: 'writing',
    tier: 'heavy',
    focusWord: targetTerms[0]?.word ?? 'pragmatic',
    focusPhonetic: targetTerms[0]?.ipa ?? '',
    focusMeaningVi: targetTerms[0]?.meaningVi ?? 'thực tế, hợp lý',
    focusDefinitionEn:
      targetTerms[0]?.definitionEn ??
      'dealing with matters realistically and sensibly',
    exampleEn:
      targetTerms[0]?.exampleEn ??
      'A pragmatic strategy helps mitigate complex engineering risks.',
    promptVi:
      uiLanguage === 'en'
        ? `Write 1 concise academic English sentence using: ${targetTerms
            .map((t) => t.word)
            .join(', ')}.`
        : `Viết 1 câu tiếng Anh học thuật có chứa từ khóa: ${targetTerms
            .map((t) => t.word)
            .join(', ')}.`,
    targetKeywords: targetTerms.map((t) => t.word),
    sampleAnswer:
      targetTerms[0]?.exampleEn ??
      'Teams use pragmatic benchmarks to mitigate latency spikes.',
  };

  return {
    id: `academic_arena_${category}_${ts}`,
    chapterId: category === 'tech_cs' ? 'clockwork' : 'citadel',
    nameVi: uiLanguage === 'en' ? meta.nameEn : meta.nameVi,
    subtitleEn: meta.subtitle,
    kind: 'boss',
    sprite: meta.sprite,
    cefrLevel: meta.cefr,
    maxHp: 230,
    atk: 20,
    recommendedLevel: 4,
    rewardXp: 130,
    rewardGold: 95,
    rewardShards: 3,
    lootPoolIds: [],
    isRepeatable: true,
    isAiGenerated: true,
    parryTimeSec: 15,
    dodgeTimeSec: 12,
    normalPool: readingChallenges.slice(0, 6),
    heavyPool: [...readingChallenges.slice(5), writingChallenge],
    parryPool: readingChallenges.slice(0, 5),
    dodgePool: readingChallenges.slice(5),
  };
}
