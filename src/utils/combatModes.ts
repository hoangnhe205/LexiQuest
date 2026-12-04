import type { ListeningChallenge, ReadingChallenge } from '../types/game';

export interface ScrambleToken {
  id: string;
  word: string;
}

export interface ScrambleChallengeData {
  originalSentence: string;
  expectedWords: string[];
  scrambledTokens: ScrambleToken[];
  focusWord: string;
  meaningVi: string;
  explanationVi: string;
}

export interface DictationChallengeData {
  audioText: string;
  maskedSentence: string;
  missingWord: string;
  hintPattern: string;
  focusWord: string;
  meaningVi: string;
  explanationVi: string;
}

export interface PronunciationWordResult {
  raw: string;
  clean: string;
  matched: boolean;
}

export interface PronunciationEval {
  words: PronunciationWordResult[];
  matchedCount: number;
  totalCount: number;
  matchRatio: number;
}

const STOP_WORDS = new Set([
  'the', 'and', 'that', 'this', 'with', 'from', 'have', 'been', 'were',
  'they', 'their', 'there', 'would', 'could', 'should', 'about', 'into',
  'your', 'will', 'what', 'when', 'where', 'which', 'very', 'just',
]);

function normalizeWord(word: string): string {
  return word.toLowerCase().replace(/[^a-z0-9']/g, '');
}

function shuffleTokens(tokens: ScrambleToken[]): ScrambleToken[] {
  const arr = [...tokens];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  const sameOrder = arr.every((t, idx) => t.word === tokens[idx].word);
  if (sameOrder && arr.length > 1) {
    [arr[0], arr[arr.length - 1]] = [arr[arr.length - 1], arr[0]];
  }
  return arr;
}

function extractCleanSentence(text: string): string | null {
  const cleaned = text.replace(/\s+/g, ' ').trim();
  if (!cleaned) return null;
  const firstSentence = cleaned.split(/(?<=[.!?])\s+/)[0]?.trim() ?? cleaned;
  const stripped = firstSentence.replace(/[.!?]+$/, '').trim();
  const words = stripped.split(/\s+/).filter(Boolean);
  if (words.length >= 4 && words.length <= 12) {
    return stripped;
  }
  return null;
}

export function buildScrambleData(
  challenge: ReadingChallenge
): ScrambleChallengeData | null {
  const candidate =
    extractCleanSentence(challenge.exampleEn) ??
    extractCleanSentence(challenge.passage);

  if (!candidate) return null;

  const expectedWords = candidate.split(/\s+/).filter(Boolean);
  const tokens: ScrambleToken[] = expectedWords.map((word, idx) => ({
    id: `tok_${idx}_${word}`,
    word,
  }));

  return {
    originalSentence: candidate,
    expectedWords,
    scrambledTokens: shuffleTokens(tokens),
    focusWord: challenge.focusWord,
    meaningVi: challenge.focusMeaningVi,
    explanationVi: challenge.explanationVi,
  };
}

function buildWordHintPattern(word: string): string {
  if (word.length <= 3) {
    return `${word[0]}${' _'.repeat(word.length - 1)} (${word.length} chữ cái)`;
  }
  if (word.length <= 5) {
    return `${word[0]}${' _'.repeat(word.length - 1)} (${word.length} chữ cái)`;
  }
  return `${word[0]}${' _'.repeat(word.length - 2)} ${word[word.length - 1]} (${word.length} chữ cái)`;
}

export function buildDictationData(
  challenge: ListeningChallenge
): DictationChallengeData | null {
  const text = challenge.audioText.trim();
  if (!text) return null;

  let targetWord: string | null = null;

  // Ưu tiên chọn focusWord nếu xuất hiện nguyên vẹn trong câu audio
  const rawFocus = challenge.focusWord.trim();
  if (/^[a-zA-Z]{3,}$/.test(rawFocus)) {
    const focusRegex = new RegExp(`\\b(${rawFocus})\\b`, 'i');
    const found = text.match(focusRegex);
    if (found) {
      targetWord = found[1];
    }
  }

  // Nếu focusWord là cụm từ hoặc chia khác dạng, chọn từ khóa dài nhất trong câu
  if (!targetWord) {
    const words = text.match(/\b[a-zA-Z]{4,}\b/g) ?? [];
    const contentWords = words.filter((w) => !STOP_WORDS.has(w.toLowerCase()));
    const pool = contentWords.length > 0 ? contentWords : words;
    if (pool.length === 0) return null;
    pool.sort((a, b) => b.length - a.length);
    targetWord = pool[0];
  }

  const replaceRegex = new RegExp(`\\b${targetWord}\\b`, 'i');
  const maskedSentence = text.replace(replaceRegex, '_____');
  if (maskedSentence === text) return null;

  return {
    audioText: text,
    maskedSentence,
    missingWord: targetWord,
    hintPattern: buildWordHintPattern(targetWord),
    focusWord: challenge.focusWord,
    meaningVi: challenge.focusMeaningVi,
    explanationVi: challenge.explanationVi,
  };
}

function editDistanceOneOrLess(a: string, b: string): boolean {
  if (a === b) return true;
  if (Math.abs(a.length - b.length) > 1) return false;
  let i = 0;
  let j = 0;
  let diffs = 0;
  while (i < a.length && j < b.length) {
    if (a[i] === b[j]) {
      i += 1;
      j += 1;
    } else {
      diffs += 1;
      if (diffs > 1) return false;
      if (a.length > b.length) i += 1;
      else if (b.length > a.length) j += 1;
      else {
        i += 1;
        j += 1;
      }
    }
  }
  return diffs + (a.length - i) + (b.length - j) <= 1;
}

export function evaluatePronunciationWords(
  targetSentence: string,
  spokenTranscript: string
): PronunciationEval {
  const rawTokens = targetSentence.trim().split(/\s+/).filter(Boolean);
  const spokenTokens = spokenTranscript
    .trim()
    .split(/\s+/)
    .map(normalizeWord)
    .filter(Boolean);

  // Dùng bản sao mảng từ đã đọc để tránh 1 từ đọc lặp ăn hết nhiều vị trí
  const remainingSpoken = [...spokenTokens];

  const words: PronunciationWordResult[] = rawTokens.map((raw) => {
    const clean = normalizeWord(raw);
    if (!clean) {
      return { raw, clean, matched: true };
    }

    let matchIdx = remainingSpoken.findIndex((s) => s === clean);
    if (matchIdx === -1 && clean.length >= 5) {
      matchIdx = remainingSpoken.findIndex(
        (s) => s.length >= 4 && editDistanceOneOrLess(s, clean)
      );
    }

    if (matchIdx !== -1) {
      remainingSpoken.splice(matchIdx, 1);
      return { raw, clean, matched: true };
    }
    return { raw, clean, matched: false };
  });

  const countable = words.filter((w) => w.clean.length > 0);
  const matchedCount = countable.filter((w) => w.matched).length;
  const totalCount = countable.length;

  return {
    words,
    matchedCount,
    totalCount,
    matchRatio: totalCount > 0 ? matchedCount / totalCount : 0,
  };
}

export function speakSingleWord(word: string) {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  const clean = word.replace(/[^a-zA-Z0-9'-]/g, '').trim();
  if (!clean) return;
  window.speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(clean);
  u.lang = 'en-US';
  u.rate = 0.78;
  const voices = window.speechSynthesis.getVoices();
  const enVoice =
    voices.find((v) => v.lang.startsWith('en-US')) ??
    voices.find((v) => v.lang.startsWith('en'));
  if (enVoice) u.voice = enVoice;
  window.speechSynthesis.speak(u);
}