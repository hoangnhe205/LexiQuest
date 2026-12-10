import type { ChapterId, Challenge, EncounterNode } from '../types/game';

export type VoiceScoreTier = 'crit' | 'hit' | 'miss';

export interface VoiceScoreResult {
  accuracy: number;
  tier: VoiceScoreTier;
  matchedWords: string[];
  missingWords: string[];
}

export const VOICE_CHANT_MULTIPLIERS: Record<VoiceScoreTier, number> = {
  crit: 1.65,
  hit: 1.35,
  miss: 0,
};

export interface SyntaxChunk {
  id: string;
  text: string;
  correctIndex: number;
}

export interface SyntaxPuzzle {
  originalSentence: string;
  hintVi: string;
  chunks: SyntaxChunk[];
  orderedIds: string[];
}

export interface SyntaxFallbackEntry {
  sentence: string;
  hintVi: string;
}

export const SYNTAX_FALLBACK_SENTENCES: Record<ChapterId, SyntaxFallbackEntry[]> = {
  meadow: [
    {
      sentence: 'I always study English every morning before breakfast',
      hintVi: 'Tôi luôn học tiếng Anh mỗi buổi sáng trước bữa ăn sáng.',
    },
    {
      sentence: 'The brave knight walks across the quiet green meadow',
      hintVi: 'Hiệp sĩ dũng cảm bước qua thảo nguyên xanh yên tĩnh.',
    },
    {
      sentence: 'Please turn left at the corner near the old bridge',
      hintVi: 'Làm ơn rẽ trái ở góc đường gần cây cầu cũ.',
    },
    {
      sentence: 'We usually meet our friends at the village market',
      hintVi: 'Chúng tôi thường gặp bạn bè ở khu chợ trong làng.',
    },
  ],
  clockwork: [
    {
      sentence: 'She has already finished the report for the morning meeting',
      hintVi: 'Cô ấy đã hoàn thành bản báo cáo cho cuộc họp buổi sáng rồi.',
    },
    {
      sentence: 'We decided to put off the journey until the storm passed',
      hintVi: 'Chúng tôi quyết định hoãn chuyến đi cho đến khi cơn bão qua đi.',
    },
    {
      sentence: 'The merchant carefully checked every silver clock before opening',
      hintVi: 'Người thương nhân kiểm tra cẩn thận từng chiếc đồng hồ bạc trước khi mở cửa.',
    },
    {
      sentence: 'Although the train arrived late, everyone reached the station safely',
      hintVi: 'Mặc dù chuyến tàu đến muộn, mọi người đều tới nhà ga an toàn.',
    },
  ],
  citadel: [
    {
      sentence: 'Had the scholars deciphered the ancient runes, the citadel would have survived',
      hintVi: 'Nếu các học giả giải mã được cổ ngữ, thành trì hẳn đã đứng vững.',
    },
    {
      sentence: 'Not only did the guardian master syntax, but he also conquered fear',
      hintVi: 'Người hộ vệ không chỉ làm chủ cú pháp mà còn chế ngự nỗi sợ.',
    },
    {
      sentence: 'Despite the overwhelming darkness, our unwavering determination led us to victory',
      hintVi: 'Bất chấp bóng tối bao trùm, sự kiên định không lay chuyển đã dẫn chúng ta tới chiến thắng.',
    },
    {
      sentence: 'Never before have the obsidian gates trembled before such clear eloquence',
      hintVi: 'Chưa bao giờ cổng hắc diện thạch run rẩy trước tài hùng biện sắc bén đến thế.',
    },
  ],
};

const CONTRACTION_REPLACEMENTS: Array<[RegExp, string]> = [
  [/\bcan't\b/g, 'can not'],
  [/\bcannot\b/g, 'can not'],
  [/\bwon't\b/g, 'will not'],
  [/\bshan't\b/g, 'shall not'],
  [/\bdon't\b/g, 'do not'],
  [/\bdoesn't\b/g, 'does not'],
  [/\bdidn't\b/g, 'did not'],
  [/\bisn't\b/g, 'is not'],
  [/\baren't\b/g, 'are not'],
  [/\bwasn't\b/g, 'was not'],
  [/\bweren't\b/g, 'were not'],
  [/\bhaven't\b/g, 'have not'],
  [/\bhasn't\b/g, 'has not'],
  [/\bhadn't\b/g, 'had not'],
  [/\bcouldn't\b/g, 'could not'],
  [/\bshouldn't\b/g, 'should not'],
  [/\bwouldn't\b/g, 'would not'],
  [/\bmustn't\b/g, 'must not'],
  [/\bneedn't\b/g, 'need not'],
  [/\bain't\b/g, 'is not'],
  [/\bi'm\b/g, 'i am'],
  [/\byou're\b/g, 'you are'],
  [/\bwe're\b/g, 'we are'],
  [/\bthey're\b/g, 'they are'],
  [/\blet's\b/g, 'let us'],
  [/\bhe's\b/g, 'he is'],
  [/\bshe's\b/g, 'she is'],
  [/\bit's\b/g, 'it is'],
  [/\bthat's\b/g, 'that is'],
  [/\bthere's\b/g, 'there is'],
  [/\bhere's\b/g, 'here is'],
  [/\bwhat's\b/g, 'what is'],
  [/\bwho's\b/g, 'who is'],
  [/\bwhere's\b/g, 'where is'],
  [/\bi've\b/g, 'i have'],
  [/\byou've\b/g, 'you have'],
  [/\bwe've\b/g, 'we have'],
  [/\bthey've\b/g, 'they have'],
  [/\bi'll\b/g, 'i will'],
  [/\byou'll\b/g, 'you will'],
  [/\bhe'll\b/g, 'he will'],
  [/\bshe'll\b/g, 'she will'],
  [/\bit'll\b/g, 'it will'],
  [/\bwe'll\b/g, 'we will'],
  [/\bthey'll\b/g, 'they will'],
  [/\bi'd\b/g, 'i would'],
  [/\byou'd\b/g, 'you would'],
  [/\bhe'd\b/g, 'he would'],
  [/\bshe'd\b/g, 'she would'],
  [/\bwe'd\b/g, 'we would'],
  [/\bthey'd\b/g, 'they would'],
  [/\bgonna\b/g, 'going to'],
  [/\bwanna\b/g, 'want to'],
];

/**
 * Chuẩn hóa chuỗi giọng nói tiếng Anh:
 * - Chuyển chữ thường
 * - Mở rộng các dạng viết tắt phổ biến (don't -> do not, i'm -> i am, ...)
 * - Loại bỏ dấu câu và chuẩn hóa khoảng trắng
 */
export function normalizeSpeechText(text: string): string {
  if (!text) return '';

  let normalized = text
    .toLowerCase()
    .replace(/[\u2018\u2019\u2032`]/g, "'")
    .replace(/[\u201c\u201d]/g, '"');

  for (const [pattern, replacement] of CONTRACTION_REPLACEMENTS) {
    normalized = normalized.replace(pattern, replacement);
  }

  return normalized
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function levenshteinDistance(a: string, b: string): number {
  if (a === b) return 0;
  if (a.length === 0) return b.length;
  if (b.length === 0) return a.length;

  const prev = new Array<number>(b.length + 1);
  const curr = new Array<number>(b.length + 1);

  for (let j = 0; j <= b.length; j += 1) {
    prev[j] = j;
  }

  for (let i = 1; i <= a.length; i += 1) {
    curr[0] = i;
    for (let j = 1; j <= b.length; j += 1) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      curr[j] = Math.min(
        prev[j] + 1,
        curr[j - 1] + 1,
        prev[j - 1] + cost
      );
    }
    for (let j = 0; j <= b.length; j += 1) {
      prev[j] = curr[j];
    }
  }

  return prev[b.length];
}

function charSimilarity(a: string, b: string): number {
  const maxLen = Math.max(a.length, b.length);
  if (maxLen === 0) return 1;
  return Math.max(0, 1 - levenshteinDistance(a, b) / maxLen);
}

function isPluralOrInflectionVariant(a: string, b: string): boolean {
  if (a.length < 3 || b.length < 3) return false;
  const [shortW, longW] = a.length <= b.length ? [a, b] : [b, a];
  if (longW === `${shortW}s` || longW === `${shortW}es` || longW === `${shortW}d` || longW === `${shortW}ed`) {
    return true;
  }
  if (shortW.endsWith('y') && longW === `${shortW.slice(0, -1)}ies`) {
    return true;
  }
  if (shortW.endsWith('y') && longW === `${shortW.slice(0, -1)}ied`) {
    return true;
  }
  return false;
}

/**
 * Chấm điểm cụm từ/câu người chơi đọc (hoặc gõ nhanh) so với câu mục tiêu.
 * - accuracy >= 0.90 -> 'crit' (Chí Mạng Cộng Hưởng, 1.65x)
 * - accuracy >= 0.75 -> 'hit'  (Cộng Hưởng, 1.35x)
 * - < 0.75           -> 'miss'
 */
export function scoreSpokenPhrase(target: string, spoken: string): VoiceScoreResult {
  const normTarget = normalizeSpeechText(target);
  const normSpoken = normalizeSpeechText(spoken);

  const targetWords = normTarget ? normTarget.split(' ') : [];
  const spokenWords = normSpoken ? normSpoken.split(' ') : [];

  if (targetWords.length === 0) {
    return { accuracy: 0, tier: 'miss', matchedWords: [], missingWords: [] };
  }

  if (spokenWords.length === 0) {
    return {
      accuracy: 0,
      tier: 'miss',
      matchedWords: [],
      missingWords: [...targetWords],
    };
  }

  if (normTarget === normSpoken) {
    return {
      accuracy: 1,
      tier: 'crit',
      matchedWords: [...targetWords],
      missingWords: [],
    };
  }

  const usedSpoken = new Array<boolean>(spokenWords.length).fill(false);
  const matchedWords: string[] = [];
  const missingWords: string[] = [];
  let totalCredit = 0;

  // Vòng 1: ưu tiên khớp chính xác trước để tránh fuzzy ăn nhầm từ đúng ở vị trí khác
  const wordOutcome = new Array<{ matched: boolean; credit: number }>(targetWords.length);

  for (let i = 0; i < targetWords.length; i += 1) {
    const tw = targetWords[i];
    const exactIdx = spokenWords.findIndex((sw, idx) => !usedSpoken[idx] && sw === tw);
    if (exactIdx !== -1) {
      usedSpoken[exactIdx] = true;
      wordOutcome[i] = { matched: true, credit: 1 };
    } else {
      wordOutcome[i] = { matched: false, credit: 0 };
    }
  }

  // Vòng 2: khớp linh hoạt số nhiều / phát âm lệch nhẹ theo độ tương đồng ký tự
  for (let i = 0; i < targetWords.length; i += 1) {
    if (wordOutcome[i].matched) continue;
    const tw = targetWords[i];
    let bestIdx = -1;
    let bestCredit = 0;

    for (let j = 0; j < spokenWords.length; j += 1) {
      if (usedSpoken[j]) continue;
      const sw = spokenWords[j];

      if (isPluralOrInflectionVariant(tw, sw)) {
        if (0.95 > bestCredit) {
          bestCredit = 0.95;
          bestIdx = j;
        }
        continue;
      }

      if (tw.length >= 4 && sw.length >= 3) {
        const dist = levenshteinDistance(tw, sw);
        const sim = charSimilarity(tw, sw);
        const passesFuzzy =
          dist <= 1 ||
          (tw.length >= 7 && dist <= 2 && sim >= 0.75) ||
          sim >= 0.78;
        if (passesFuzzy) {
          const credit = Math.max(0.85, sim);
          if (credit > bestCredit) {
            bestCredit = credit;
            bestIdx = j;
          }
        }
      }
    }

    if (bestIdx !== -1) {
      usedSpoken[bestIdx] = true;
      wordOutcome[i] = { matched: true, credit: bestCredit };
    }
  }

  for (let i = 0; i < targetWords.length; i += 1) {
    if (wordOutcome[i].matched) {
      matchedWords.push(targetWords[i]);
      totalCredit += wordOutcome[i].credit;
    } else {
      missingWords.push(targetWords[i]);
    }
  }

  const wordAccuracy = totalCredit / targetWords.length;
  const sentenceCharSim = charSimilarity(normTarget, normSpoken);

  // Phạt nhẹ nếu người chơi đọc thừa quá nhiều từ nhiễu
  const excessWords = Math.max(0, spokenWords.length - targetWords.length);
  const noiseFactor =
    excessWords > 1
      ? targetWords.length / (targetWords.length + excessWords * 0.5)
      : 1;

  // Nếu từ đúng nhưng đảo trật tự nặng so với câu gốc, kéo nhẹ về độ tương đồng chuỗi
  let combined = wordAccuracy * noiseFactor;
  if (wordAccuracy > 0 && sentenceCharSim < wordAccuracy - 0.25) {
    combined = (0.75 * wordAccuracy + 0.25 * sentenceCharSim) * noiseFactor;
  }

  const accuracy = Math.max(0, Math.min(1, Number(combined.toFixed(4))));
  const tier: VoiceScoreTier =
    accuracy >= 0.9 ? 'crit' : accuracy >= 0.75 ? 'hit' : 'miss';

  return {
    accuracy,
    tier,
    matchedWords,
    missingWords,
  };
}

const GLUE_NEXT_WORDS = new Set([
  'the',
  'a',
  'an',
  'my',
  'your',
  'his',
  'her',
  'its',
  'our',
  'their',
  'this',
  'that',
  'these',
  'those',
  'to',
  'in',
  'on',
  'at',
  'of',
  'for',
  'with',
  'by',
  'from',
  'into',
  'about',
  'until',
  'near',
  'across',
  'before',
  'after',
  'is',
  'are',
  'was',
  'were',
  'be',
  'been',
  'will',
  'would',
  'can',
  'could',
  'should',
  'must',
  'may',
  'might',
  'do',
  'does',
  'did',
  'have',
  'has',
  'had',
  'not',
  'very',
  'so',
  'too',
  'more',
  'most',
  'every',
  'each',
  'all',
  'some',
  'any',
  'no',
  'such',
]);

function extractBestSingleSentence(raw: string): string {
  const cleaned = raw
    .replace(/[\u201c\u201d"]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (!cleaned) return '';

  const parts = cleaned
    .split(/(?<=[.!?])\s+/)
    .map((p) => p.replace(/[.!?]+$/, '').trim())
    .filter(Boolean);

  if (parts.length === 0) {
    return cleaned.replace(/[.!?]+$/, '').trim();
  }

  const suitable = parts.find((p) => {
    const wc = p.split(/\s+/).length;
    return wc >= 5 && wc <= 18;
  });

  if (suitable) return suitable;

  // Chọn câu có số từ gần khoảng 7–12 nhất
  return [...parts].sort((a, b) => {
    const da = Math.abs(a.split(/\s+/).length - 9);
    const db = Math.abs(b.split(/\s+/).length - 9);
    return da - db;
  })[0];
}

function splitSentenceIntoPhraseChunks(words: string[]): string[] {
  if (words.length <= 8) {
    return [...words];
  }

  const targetCount =
    words.length <= 10 ? 6 : words.length <= 14 ? 7 : 8;

  const groups: string[][] = words.map((w) => [w]);

  while (groups.length > targetCount) {
    let bestIdx = 0;
    let bestScore = Number.NEGATIVE_INFINITY;

    for (let i = 0; i < groups.length - 1; i += 1) {
      const left = groups[i];
      const right = groups[i + 1];
      const combinedLen = left.length + right.length;
      const leftLastRaw = left[left.length - 1];
      const leftLastClean = leftLastRaw.toLowerCase().replace(/[^a-z']/g, '');

      let score = 0;
      // Ưu tiên ghép các mảnh còn ngắn để các cụm cân bằng (1–3 từ)
      score -= combinedLen * 3;
      if (left.length === 1 && right.length === 1) score += 2;
      if (combinedLen > 3) score -= 8;

      // Giữ từ chức năng (mạo từ, giới từ, trợ động từ) dính với từ liền sau
      if (GLUE_NEXT_WORDS.has(leftLastClean)) {
        score += 5;
      }

      // Tránh gộp ngang qua dấu phẩy / dấu chấm phẩy (ranh giới mệnh đề)
      if (/[,;:]$/.test(leftLastRaw)) {
        score -= 10;
      }

      if (score > bestScore) {
        bestScore = score;
        bestIdx = i;
      }
    }

    groups.splice(bestIdx, 2, [...groups[bestIdx], ...groups[bestIdx + 1]]);
  }

  return groups.map((g) => g.join(' '));
}

function normalizeSentenceComparison(text: string): string {
  return text.toLowerCase().replace(/\s+/g, ' ').trim();
}

function shuffleChunksDifferentFromOriginal(ordered: SyntaxChunk[]): SyntaxChunk[] {
  if (ordered.length <= 1) return [...ordered];

  const originalText = normalizeSentenceComparison(
    ordered.map((c) => c.text).join(' ')
  );

  for (let attempt = 0; attempt < 16; attempt += 1) {
    const arr = [...ordered];
    for (let i = arr.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    const candidateText = normalizeSentenceComparison(
      arr.map((c) => c.text).join(' ')
    );
    if (candidateText !== originalText) {
      return arr;
    }
  }

  // Fallback tất định nếu RNG trùng lặp: xoay hoặc hoán đổi 2 mảnh khác chữ
  const fallback = [...ordered];
  for (let i = 1; i < fallback.length; i += 1) {
    if (
      normalizeSentenceComparison(fallback[0].text) !==
      normalizeSentenceComparison(fallback[i].text)
    ) {
      [fallback[0], fallback[i]] = [fallback[i], fallback[0]];
      return fallback;
    }
  }

  // Trường hợp mọi mảnh giống hệt nhau: vẫn đảo vị trí ID
  const [first, ...rest] = fallback;
  return [...rest, first];
}

/**
 * Tách một câu tiếng Anh thành 5–8 mảnh cụm từ hợp lý và xáo trộn
 * đảm bảo thứ tự sau khi xáo luôn khác bản gốc.
 */
export function buildSyntaxPuzzle(
  sentence: string,
  hintVi?: string
): SyntaxPuzzle {
  let cleaned = extractBestSingleSentence(sentence);
  let words = cleaned ? cleaned.split(/\s+/).filter(Boolean) : [];
  let resolvedHintVi = hintVi?.trim() ?? '';

  // Nếu câu đầu vào quá ngắn (< 5 từ), dùng câu dự phòng Chương 1 để đảm bảo 5–8 mảnh
  if (words.length < 5) {
    const fallback = SYNTAX_FALLBACK_SENTENCES.meadow[0];
    cleaned = fallback.sentence;
    words = cleaned.split(/\s+/).filter(Boolean);
    if (!resolvedHintVi) {
      resolvedHintVi = fallback.hintVi;
    }
  }

  const phraseTexts = splitSentenceIntoPhraseChunks(words);
  const orderedChunks: SyntaxChunk[] = phraseTexts.map((text, index) => ({
    id: `syntax_${index}_${text.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 8) || 'p'}`,
    text,
    correctIndex: index,
  }));

  const shuffled = shuffleChunksDifferentFromOriginal(orderedChunks);

  return {
    originalSentence: cleaned,
    hintVi: resolvedHintVi || 'Ghép các mảnh cổ ngữ thành câu tiếng Anh hoàn chỉnh.',
    chunks: shuffled,
    orderedIds: orderedChunks.map((c) => c.id),
  };
}

/**
 * Kiểm tra thứ tự các mảnh người chơi đã ghép theo chuỗi câu hoàn chỉnh
 * (xử lý chính xác trường hợp câu có 2 mảnh giống chữ nhau).
 */
export function verifySyntaxOrder(
  selectedIds: string[],
  puzzle: SyntaxPuzzle
): boolean {
  if (selectedIds.length !== puzzle.chunks.length || puzzle.chunks.length === 0) {
    return false;
  }

  const uniqueIds = new Set(selectedIds);
  if (uniqueIds.size !== puzzle.chunks.length) {
    return false;
  }

  const chunkMap = new Map(puzzle.chunks.map((chunk) => [chunk.id, chunk]));
  const selectedTexts: string[] = [];

  for (const id of selectedIds) {
    const chunk = chunkMap.get(id);
    if (!chunk) return false;
    selectedTexts.push(chunk.text);
  }

  const expectedOrdered = [...puzzle.chunks].sort(
    (a, b) => a.correctIndex - b.correctIndex
  );
  const expectedSentence = normalizeSentenceComparison(
    expectedOrdered.map((c) => c.text).join(' ')
  );
  const assembledSentence = normalizeSentenceComparison(selectedTexts.join(' '));

  return assembledSentence === expectedSentence;
}

function extractCandidateFromChallenge(
  challenge: Challenge
): { sentence: string; hintVi: string; focusWord: string } | null {
  const candidates: string[] = [];
  if (challenge.exampleEn) candidates.push(challenge.exampleEn);
  if (challenge.skill === 'writing' && challenge.sampleAnswer) {
    candidates.push(challenge.sampleAnswer);
  }
  if (challenge.skill === 'listening' && challenge.audioText) {
    candidates.push(challenge.audioText);
  }

  for (const raw of candidates) {
    const best = extractBestSingleSentence(raw);
    const wordCount = best ? best.split(/\s+/).filter(Boolean).length : 0;
    if (wordCount >= 5 && wordCount <= 16) {
      const hintVi =
        challenge.skill === 'writing'
          ? challenge.promptVi
          : `Từ khóa: ${challenge.focusWord} (${challenge.focusMeaningVi})`;
      return {
        sentence: best,
        hintVi,
        focusWord: challenge.focusWord,
      };
    }
  }

  return null;
}

/**
 * Chọn câu nguồn từ ải hiện tại (ưu tiên exampleEn / sampleAnswer / audioText)
 * kèm dự phòng theo 3 chương A1-A2 / A2-B1 / B1-B2 cho Ghép Cổ Ngữ.
 */
export function pickSyntaxSourceForEncounter(
  encounter: EncounterNode
): { sentence: string; hintVi: string } {
  const allChallenges: Challenge[] = [
    ...encounter.heavyPool,
    ...encounter.normalPool,
    ...encounter.parryPool,
    ...encounter.dodgePool,
  ];

  const validCandidates = allChallenges
    .map(extractCandidateFromChallenge)
    .filter(
      (item): item is { sentence: string; hintVi: string; focusWord: string } =>
        item !== null
    );

  if (validCandidates.length > 0) {
    const picked =
      validCandidates[Math.floor(Math.random() * validCandidates.length)];
    return {
      sentence: picked.sentence,
      hintVi: picked.hintVi,
    };
  }

  const chapterPool =
    SYNTAX_FALLBACK_SENTENCES[encounter.chapterId] ??
    SYNTAX_FALLBACK_SENTENCES.meadow;
  const fallback = chapterPool[Math.floor(Math.random() * chapterPool.length)];
  return {
    sentence: fallback.sentence,
    hintVi: fallback.hintVi,
  };
}

/**
 * Chọn câu tiếng Anh để đọc trong kỹ năng Hô Chú Ngữ (Voice Chant).
 */
export function pickVoiceChantPhraseForEncounter(
  encounter: EncounterNode,
  cursorIndex = 0
): { sentence: string; hintVi: string; focusWord: string } {
  const allChallenges: Challenge[] = [
    ...encounter.normalPool,
    ...encounter.heavyPool,
    ...encounter.parryPool,
    ...encounter.dodgePool,
  ];

  const validCandidates = allChallenges
    .map(extractCandidateFromChallenge)
    .filter(
      (item): item is { sentence: string; hintVi: string; focusWord: string } =>
        item !== null
    );

  if (validCandidates.length > 0) {
    return validCandidates[cursorIndex % validCandidates.length];
  }

  const chapterPool =
    SYNTAX_FALLBACK_SENTENCES[encounter.chapterId] ??
    SYNTAX_FALLBACK_SENTENCES.meadow;
  const fallback = chapterPool[cursorIndex % chapterPool.length];
  return {
    sentence: fallback.sentence,
    hintVi: fallback.hintVi,
    focusWord: encounter.subtitleEn || encounter.nameVi,
  };
}
