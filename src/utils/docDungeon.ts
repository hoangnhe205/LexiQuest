import type {
  ChapterId,
  EncounterNode,
  ReadingChallenge,
  SpriteType,
  WritingChallenge,
} from '../types/game';

export type DocDungeonDifficulty = 'A2-B1' | 'B1-B2' | 'B2-C1';

export type DocBossArchetype =
  | 'clockwork'
  | 'wraith'
  | 'dragon_boss'
  | 'undead_knight'
  | 'dummy_golem';

export interface DocDungeonKeyTerm {
  word: string;
  ipa: string;
  meaningVi: string;
  contextEn: string;
}

export interface DocDungeonQuestion {
  prompt: string;
  meaningVi: string;
  focusWord: string;
  options: [string, string, string, string];
  correctIndex: 0 | 1 | 2 | 3;
  explanationVi: string;
}

export interface DocDungeonResult {
  dungeonTitleVi: string;
  bossNameVi: string;
  bossArchetype: DocBossArchetype;
  summaryVi: string;
  keyTerms: DocDungeonKeyTerm[];
  questions: DocDungeonQuestion[];
  difficulty: DocDungeonDifficulty;
  fallback?: boolean;
}

export const DOC_DUNGEON_MIN_LENGTH = 120;
export const DOC_DUNGEON_MAX_LENGTH = 6000;

export const DOC_DUNGEON_REWARDS = {
  gold: 85,
  runeShards: 3,
  passXp: 35,
  xp: 110,
} as const;

export const DOC_BOSS_ARCHETYPES: readonly DocBossArchetype[] = [
  'clockwork',
  'wraith',
  'dragon_boss',
  'undead_knight',
  'dummy_golem',
];

export const DOC_DUNGEON_SAMPLES: readonly {
  id: 'api_cloud' | 'toeic_office' | 'ai_tech';
  labelVi: string;
  titleVi: string;
  difficulty: DocDungeonDifficulty;
  sourceText: string;
}[] = [
  {
    id: 'api_cloud',
    labelVi: 'Tài liệu API/Cloud IT',
    titleVi: 'Pháo Đài Kiến Trúc Cloud API',
    difficulty: 'B1-B2',
    sourceText:
      'Modern cloud services rely on rate limiting and idempotency keys to protect public REST APIs from traffic spikes. When a client retries a timed-out payment request, an idempotent endpoint guarantees that the transaction is processed only once. Engineers also deploy distributed caching layers near edge regions to minimize network latency and improve system scalability during peak hours.',
  },
  {
    id: 'toeic_office',
    labelVi: 'Bài đọc TOEIC Văn phòng',
    titleVi: 'Hầm Ngục Thông Báo Nội Bộ TOEIC',
    difficulty: 'A2-B1',
    sourceText:
      'Internal Memo: Starting next Monday, all department managers must submit their quarterly budget proposals before Friday at 5:00 PM. Because our company is adopting a hybrid work schedule, team meetings will take place both on-site and through video conferences. Please ensure that every expense report includes official receipts to comply with annual audit requirements.',
  },
  {
    id: 'ai_tech',
    labelVi: 'Tin tức Công nghệ AI',
    titleVi: 'Tháp Cổ Ngữ Trí Tuệ Nhân Tạo',
    difficulty: 'B2-C1',
    sourceText:
      'Lightweight multimodal AI models are increasingly deployed directly on mobile devices instead of remote data centers. Running inference locally preserves user privacy, reduces cloud bandwidth costs, and enables instant feedback even without an internet connection. However, developers must carefully benchmark quantization techniques so that smaller models maintain high accuracy on complex reasoning tasks.',
  },
];

const MINI_TERM_GLOSSARY: Record<
  string,
  { ipa: string; meaningVi: string }
> = {
  idempotency: { ipa: '/ˌaɪ.dɛmˈpoʊ.tən.si/', meaningVi: 'tính lũy đẳng (gửi lặp không nhân đôi kết quả)' },
  idempotent: { ipa: '/ˌaɪ.dɛmˈpoʊ.tənt/', meaningVi: 'có tính lũy đẳng, xử lý lặp an toàn' },
  latency: { ipa: '/ˈleɪ.tən.si/', meaningVi: 'độ trễ mạng' },
  scalability: { ipa: '/ˌskeɪ.ləˈbɪl.ə.ti/', meaningVi: 'khả năng mở rộng quy mô' },
  caching: { ipa: '/ˈkæʃ.ɪŋ/', meaningVi: 'lưu đệm dữ liệu tạm thời' },
  endpoint: { ipa: '/ˈɛnd.pɔɪnt/', meaningVi: 'điểm cuối API' },
  distributed: { ipa: '/dɪˈstrɪb.juː.tɪd/', meaningVi: 'phân tán trên nhiều nút' },
  transaction: { ipa: '/trænˈzæk.ʃən/', meaningVi: 'giao dịch' },
  quarterly: { ipa: '/ˈkwɔːr.tər.li/', meaningVi: 'theo từng quý' },
  proposal: { ipa: '/prəˈpoʊ.zəl/', meaningVi: 'bản đề xuất' },
  proposals: { ipa: '/prəˈpoʊ.zəlz/', meaningVi: 'các bản đề xuất' },
  schedule: { ipa: '/ˈskɛdʒ.uːl/', meaningVi: 'lịch trình làm việc' },
  comply: { ipa: '/kəmˈplaɪ/', meaningVi: 'tuân thủ quy định' },
  compliance: { ipa: '/kəmˈplaɪ.əns/', meaningVi: 'sự tuân thủ' },
  receipts: { ipa: '/rɪˈsiːts/', meaningVi: 'hóa đơn, biên lai' },
  audit: { ipa: '/ˈɔː.dɪt/', meaningVi: 'kiểm toán' },
  hybrid: { ipa: '/ˈhaɪ.brɪd/', meaningVi: 'kết hợp (trực tiếp và từ xa)' },
  department: { ipa: '/dɪˈpɑːrt.mənt/', meaningVi: 'phòng ban' },
  multimodal: { ipa: '/ˌmʌl.tiˈmoʊ.dəl/', meaningVi: 'đa phương thức (chữ, ảnh, âm thanh)' },
  inference: { ipa: '/ˈɪn.fər.əns/', meaningVi: 'suy luận mô hình AI' },
  privacy: { ipa: '/ˈprɪv.ə.si/', meaningVi: 'quyền riêng tư' },
  bandwidth: { ipa: '/ˈbænd.wɪdθ/', meaningVi: 'băng thông truyền tải' },
  quantization: { ipa: '/ˌkwɒn.taɪˈzeɪ.ʃən/', meaningVi: 'lượng tử hóa nén mô hình' },
  accuracy: { ipa: '/ˈæk.jər.ə.si/', meaningVi: 'độ chính xác' },
  benchmark: { ipa: '/ˈbɛntʃ.mɑːrk/', meaningVi: 'đo chuẩn hiệu năng' },
  reasoning: { ipa: '/ˈriː.zən.ɪŋ/', meaningVi: 'tư duy suy luận' },
  automation: { ipa: '/ˌɔː.təˈmeɪ.ʃən/', meaningVi: 'tự động hóa' },
  reliability: { ipa: '/rɪˌlaɪ.əˈbɪl.ə.ti/', meaningVi: 'độ tin cậy' },
  performance: { ipa: '/pərˈfɔːr.məns/', meaningVi: 'hiệu suất' },
  architecture: { ipa: '/ˈɑːr.kɪ.tɛk.tʃər/', meaningVi: 'kiến trúc hệ thống' },
  deadline: { ipa: '/ˈdɛd.laɪn/', meaningVi: 'hạn chót hoàn thành' },
  strategy: { ipa: '/ˈstræt.ə.dʒi/', meaningVi: 'chiến lược' },
  security: { ipa: '/sɪˈkjʊr.ə.ti/', meaningVi: 'bảo mật an toàn' },
  optimize: { ipa: '/ˈɒp.tɪ.maɪz/', meaningVi: 'tối ưu hóa' },
};

const ENGLISH_STOPWORDS = new Set([
  'about', 'above', 'after', 'again', 'against', 'almost', 'alone', 'along',
  'already', 'always', 'among', 'another', 'around', 'because', 'before',
  'being', 'below', 'between', 'beyond', 'could', 'during', 'either', 'enough',
  'every', 'first', 'found', 'further', 'great', 'having', 'however', 'inside',
  'instead', 'into', 'large', 'later', 'least', 'little', 'local', 'locally',
  'might', 'month', 'more', 'most', 'never', 'often', 'other', 'others',
  'please', 'quite', 'rather', 'really', 'should', 'since', 'small', 'smaller',
  'starting', 'still', 'study', 'system', 'their', 'there', 'these', 'thing',
  'those', 'though', 'through', 'today', 'under', 'until', 'using', 'valid',
  'where', 'which', 'while', 'within', 'without', 'would', 'years',
]);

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

function normalizeBossArchetype(raw: unknown): DocBossArchetype {
  if (
    typeof raw === 'string' &&
    DOC_BOSS_ARCHETYPES.includes(raw as DocBossArchetype)
  ) {
    return raw as DocBossArchetype;
  }
  return 'clockwork';
}

function normalizeDifficulty(raw: unknown): DocDungeonDifficulty {
  if (raw === 'A2-B1' || raw === 'B1-B2' || raw === 'B2-C1') {
    return raw;
  }
  return 'B1-B2';
}

function normalizeCorrectIndex(raw: unknown, maxLen: number): 0 | 1 | 2 | 3 {
  const num = Number(raw);
  if (Number.isInteger(num) && num >= 0 && num < maxLen && num <= 3) {
    return num as 0 | 1 | 2 | 3;
  }
  return 0;
}

function inferBossArchetypeFromText(text: string): DocBossArchetype {
  const lower = text.toLowerCase();
  if (/api|cloud|server|latency|database|code|endpoint|cache/.test(lower)) {
    return 'clockwork';
  }
  if (/ai|model|neural|quantum|dragon|inference|algorithm/.test(lower)) {
    return 'dragon_boss';
  }
  if (/memo|audit|budget|meeting|office|deadline|contract/.test(lower)) {
    return 'undead_knight';
  }
  if (/security|privacy|shadow|malware|encrypted|risk/.test(lower)) {
    return 'wraith';
  }
  return 'dummy_golem';
}

function splitSentences(sourceText: string): string[] {
  return sourceText
    .replace(/\s+/g, ' ')
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter((s) => s.length >= 20);
}

function extractCandidateKeywords(sourceText: string): Array<{
  word: string;
  ipa: string;
  meaningVi: string;
  contextEn: string;
}> {
  const sentences = splitSentences(sourceText);
  const rawTokens = sourceText.match(/[A-Za-z][A-Za-z'-]{3,24}/g) ?? [];
  const seen = new Set<string>();
  const prioritized: Array<{
    word: string;
    ipa: string;
    meaningVi: string;
    contextEn: string;
    priority: number;
  }> = [];

  for (const token of rawTokens) {
    const clean = token.replace(/^[-']+|[-']+$/g, '');
    const lower = clean.toLowerCase();
    if (clean.length < 5 || ENGLISH_STOPWORDS.has(lower) || seen.has(lower)) {
      continue;
    }
    seen.add(lower);
    const glossaryHit = MINI_TERM_GLOSSARY[lower];
    const contextEn =
      sentences.find((s) =>
        new RegExp(`\\b${lower.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i').test(s)
      ) ?? sentences[0] ?? sourceText.slice(0, 140);

    prioritized.push({
      word: clean,
      ipa: glossaryHit?.ipa ?? `/${lower}/`,
      meaningVi:
        glossaryHit?.meaningVi ??
        `thuật ngữ trọng tâm "${clean}" trong ngữ cảnh đoạn văn`,
      contextEn,
      priority: glossaryHit ? 2 : clean.length >= 7 ? 1 : 0,
    });
  }

  prioritized.sort((a, b) => b.priority - a.priority);
  return prioritized.slice(0, 8).map(({ priority: _p, ...rest }) => rest);
}

const FALLBACK_WORD_DISTRACTORS = [
  'temporary',
  'arbitrary',
  'redundant',
  'obsolete',
  'fragile',
  'passive',
  'ambiguous',
  'manual',
];

const FALLBACK_VI_DISTRACTORS = [
  'Thông tin không được đề cập trong đoạn văn',
  'Giảm toàn bộ tính bảo mật và dừng vận hành ngay lập tức',
  'Bỏ qua quy trình kiểm tra để tiết kiệm chi phí ngắn hạn',
  'Thay thế hoàn toàn con người trong mọi khâu hành chính',
];

/**
 * Bộ phân tích dự phòng cục bộ khi thiếu GEMINI_API_KEY hoặc Gemini quá tải/lỗi JSON.
 * Luôn sinh được từ 6 đến 8 câu hỏi đọc hiểu + điền từ ngữ cảnh hợp lệ.
 */
export function buildFallbackDocDungeon(
  sourceText: string,
  customTitle?: string,
  difficulty: DocDungeonDifficulty = 'B1-B2'
): DocDungeonResult {
  const cleanSource = sourceText.trim().replace(/\s+/g, ' ');
  const sentences = splitSentences(cleanSource);
  const keyTerms = extractCandidateKeywords(cleanSource);

  const effectiveTerms: DocDungeonKeyTerm[] =
    keyTerms.length >= 4
      ? keyTerms
      : [
          ...keyTerms,
          ...[
            {
              word: 'context',
              ipa: '/ˈkɒn.tɛkst/',
              meaningVi: 'ngữ cảnh',
              contextEn: sentences[0] ?? cleanSource.slice(0, 140),
            },
            {
              word: 'process',
              ipa: '/ˈprɒs.ɛs/',
              meaningVi: 'quy trình xử lý',
              contextEn: sentences[0] ?? cleanSource.slice(0, 140),
            },
            {
              word: 'benefit',
              ipa: '/ˈbɛn.ɪ.fɪt/',
              meaningVi: 'lợi ích chính',
              contextEn: sentences[0] ?? cleanSource.slice(0, 140),
            },
            {
              word: 'requirement',
              ipa: '/rɪˈkwaɪər.mənt/',
              meaningVi: 'yêu cầu bắt buộc',
              contextEn: sentences[0] ?? cleanSource.slice(0, 140),
            },
          ].slice(0, Math.max(0, 4 - keyTerms.length)),
        ];

  const bossArchetype = inferBossArchetypeFromText(cleanSource);
  const cleanTitle = customTitle?.trim();
  const dungeonTitleVi =
    cleanTitle && cleanTitle.length > 0
      ? cleanTitle.slice(0, 80)
      : bossArchetype === 'clockwork'
        ? 'Hầm Ngục Tài Liệu Hệ Thống'
        : bossArchetype === 'dragon_boss'
          ? 'Tháp Nghiên Cứu Công Nghệ'
          : bossArchetype === 'undead_knight'
            ? 'Lưu Trữ Hồ Sơ Công Sở'
            : 'Mật Thất Tài Liệu Thực Chiến';

  const bossNameVi =
    bossArchetype === 'clockwork'
      ? 'Thủ Lĩnh Cổ Máy Dữ Liệu'
      : bossArchetype === 'dragon_boss'
        ? 'Hỏa Long Tri Thức'
        : bossArchetype === 'undead_knight'
          ? 'Kỵ Sĩ Kiểm Định'
          : bossArchetype === 'wraith'
            ? 'Bóng Ma Mật Mã'
            : 'Khổng Lồ Bản Thảo';

  const wordPool = Array.from(
    new Set([
      ...effectiveTerms.map((t) => t.word),
      ...FALLBACK_WORD_DISTRACTORS,
    ])
  );

  const questions: DocDungeonQuestion[] = [];

  // 1. Tạo tối đa 5 câu điền từ vào ngữ cảnh trích trực tiếp từ đoạn văn
  for (let i = 0; i < effectiveTerms.length && questions.length < 5; i++) {
    const term = effectiveTerms[i];
    const escaped = term.word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const regex = new RegExp(`\\b${escaped}\\b`, 'i');
    const sourceSentence =
      sentences.find((s) => regex.test(s)) ?? term.contextEn;
    const blanked = regex.test(sourceSentence)
      ? sourceSentence.replace(regex, '_____')
      : `In this document, the key concept "_____" relates to ${term.meaningVi}.`;

    const distractors = wordPool
      .filter((w) => w.toLowerCase() !== term.word.toLowerCase())
      .slice(i % 3, (i % 3) + 3);
    while (distractors.length < 3) {
      distractors.push(FALLBACK_WORD_DISTRACTORS[distractors.length]);
    }

    const correctIndex = (i % 4) as 0 | 1 | 2 | 3;
    const opts = [...distractors];
    opts.splice(correctIndex, 0, term.word);

    questions.push({
      prompt: `Điền từ đúng trong ngữ cảnh tài liệu: "${blanked}"`,
      meaningVi: term.meaningVi,
      focusWord: term.word,
      options: [opts[0], opts[1], opts[2], opts[3]],
      correctIndex,
      explanationVi: `Từ đúng là "${term.word}" (${term.meaningVi}). Câu gốc: "${sourceSentence}"`,
    });
  }

  // 2. Tạo thêm câu đọc hiểu ý chính & nghĩa từ vựng để luôn đạt 6–8 câu
  const firstSentence = sentences[0] ?? cleanSource.slice(0, 160);
  const secondSentence = sentences[1] ?? firstSentence;

  const extraComprehension: DocDungeonQuestion[] = [
    {
      prompt: `Theo câu mở đầu ("${firstSentence.slice(0, 115)}${firstSentence.length > 115 ? '...' : ''}"), trọng tâm của tài liệu là gì?`,
      meaningVi: 'Đọc hiểu ý chính của đoạn văn',
      focusWord: effectiveTerms[0]?.word ?? 'document',
      options: [
        `Trình bày cơ chế và yêu cầu xoay quanh ${effectiveTerms[0]?.word ?? 'chủ đề chính'}`,
        FALLBACK_VI_DISTRACTORS[0],
        FALLBACK_VI_DISTRACTORS[1],
        FALLBACK_VI_DISTRACTORS[2],
      ],
      correctIndex: 0,
      explanationVi: `Câu mở đầu nêu trực tiếp chủ đề trọng tâm: "${firstSentence}".`,
    },
    {
      prompt: `Trong ngữ cảnh bài đọc ("${secondSentence.slice(0, 110)}${secondSentence.length > 110 ? '...' : ''}"), từ "${effectiveTerms[1]?.word ?? effectiveTerms[0]?.word ?? 'key'}" mang ý nghĩa nào phù hợp nhất?`,
      meaningVi: effectiveTerms[1]?.meaningVi ?? effectiveTerms[0]?.meaningVi ?? 'ý nghĩa ngữ cảnh',
      focusWord: effectiveTerms[1]?.word ?? effectiveTerms[0]?.word ?? 'context',
      options: [
        'Khái niệm phụ không liên quan tới nội dung',
        effectiveTerms[1]?.meaningVi ??
          effectiveTerms[0]?.meaningVi ??
          'khái niệm cốt lõi trong ngữ cảnh',
        'Lỗi kỹ thuật buộc phải xóa bỏ hoàn toàn',
        'Một ngày lễ cố định hằng năm',
      ],
      correctIndex: 1,
      explanationVi: `Dựa trên câu "${secondSentence}", đáp án phù hợp nhất là "${effectiveTerms[1]?.meaningVi ?? effectiveTerms[0]?.meaningVi ?? 'khái niệm cốt lõi'}".`,
    },
    {
      prompt: `Chi tiết nào phản ánh đúng thông điệp được rút ra từ tài liệu vừa đọc?`,
      meaningVi: 'Tổng hợp thông tin chi tiết từ văn bản',
      focusWord: effectiveTerms[2]?.word ?? effectiveTerms[0]?.word ?? 'summary',
      options: [
        FALLBACK_VI_DISTRACTORS[1],
        FALLBACK_VI_DISTRACTORS[2],
        `Tài liệu nhấn mạnh vai trò của ${effectiveTerms.slice(0, 3).map((t) => t.word).join(', ')}`,
        FALLBACK_VI_DISTRACTORS[3],
      ],
      correctIndex: 2,
      explanationVi: `Văn bản tập trung giải thích các yếu tố: ${effectiveTerms.slice(0, 3).map((t) => t.word).join(', ')}.`,
    },
  ];

  for (const extra of extraComprehension) {
    if (questions.length >= 7) break;
    questions.push(extra);
  }

  const termPreview = effectiveTerms
    .slice(0, 4)
    .map((t) => t.word)
    .join(', ');

  return {
    dungeonTitleVi,
    bossNameVi,
    bossArchetype,
    summaryVi: `Bản phân tích nhanh tài liệu (${cleanSource.length} ký tự, cấp độ ${difficulty}). Các từ khóa trọng tâm gồm: ${termPreview}. (Chế độ phân tích cục bộ)`,
    keyTerms: effectiveTerms.slice(0, 6),
    questions: questions.slice(0, 8),
    difficulty,
    fallback: true,
  };
}

/**
 * Parse JSON từ Gemini (hỗ trợ cả JSON thuần lẫn bọc ```json ... ```).
 * Nếu dữ liệu lỗi hoặc rỗng: trả về fallback nếu có `options.sourceText`, ngược lại trả `null`.
 */
export function parseDocDungeonResponse(
  rawText: string,
  options?: {
    sourceText?: string;
    customTitle?: string;
    difficulty?: DocDungeonDifficulty;
  }
): DocDungeonResult | null {
  const difficulty = normalizeDifficulty(options?.difficulty);
  const cleaned = stripJsonFence(rawText);

  if (!cleaned) {
    return options?.sourceText
      ? buildFallbackDocDungeon(options.sourceText, options.customTitle, difficulty)
      : null;
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(cleaned);
  } catch {
    return options?.sourceText
      ? buildFallbackDocDungeon(options.sourceText, options.customTitle, difficulty)
      : null;
  }

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return options?.sourceText
      ? buildFallbackDocDungeon(options.sourceText, options.customTitle, difficulty)
      : null;
  }

  const obj = parsed as Record<string, unknown>;
  const rawTerms = Array.isArray(obj.keyTerms) ? obj.keyTerms : [];
  const keyTerms: DocDungeonKeyTerm[] = [];
  const seenTerms = new Set<string>();

  for (const item of rawTerms) {
    if (!item || typeof item !== 'object' || Array.isArray(item)) continue;
    const rec = item as Record<string, unknown>;
    const word = typeof rec.word === 'string' ? rec.word.trim() : '';
    const meaningVi =
      typeof rec.meaningVi === 'string' ? rec.meaningVi.trim() : '';
    if (!word || !meaningVi) continue;
    const key = word.toLowerCase();
    if (seenTerms.has(key)) continue;
    seenTerms.add(key);

    keyTerms.push({
      word,
      ipa: typeof rec.ipa === 'string' ? rec.ipa.trim() : '',
      meaningVi,
      contextEn:
        typeof rec.contextEn === 'string' && rec.contextEn.trim()
          ? rec.contextEn.trim()
          : `Context of "${word}" in the passage.`,
    });
  }

  const rawQuestions = Array.isArray(obj.questions) ? obj.questions : [];
  const questions: DocDungeonQuestion[] = [];

  for (const qItem of rawQuestions) {
    if (!qItem || typeof qItem !== 'object' || Array.isArray(qItem)) continue;
    const q = qItem as Record<string, unknown>;
    const prompt = typeof q.prompt === 'string' ? q.prompt.trim() : '';
    const focusWord =
      typeof q.focusWord === 'string' ? q.focusWord.trim() : '';
    const meaningVi =
      typeof q.meaningVi === 'string' && q.meaningVi.trim()
        ? q.meaningVi.trim()
        : focusWord || 'Đọc hiểu tài liệu';
    const explanationVi =
      typeof q.explanationVi === 'string' && q.explanationVi.trim()
        ? q.explanationVi.trim()
        : `Đáp án đúng gắn với từ khóa "${focusWord || 'trong bài'}".`;

    if (!prompt || !Array.isArray(q.options)) continue;

    const dedupOptions: string[] = [];
    const seenOpts = new Set<string>();
    for (const rawOpt of q.options) {
      const opt = String(rawOpt ?? '').trim();
      if (!opt) continue;
      const optKey = opt.toLowerCase();
      if (seenOpts.has(optKey)) continue;
      seenOpts.add(optKey);
      dedupOptions.push(opt);
    }

    if (dedupOptions.length < 4) continue;
    const finalOptions: [string, string, string, string] = [
      dedupOptions[0],
      dedupOptions[1],
      dedupOptions[2],
      dedupOptions[3],
    ];

    questions.push({
      prompt,
      meaningVi,
      focusWord: focusWord || keyTerms[0]?.word || 'vocabulary',
      options: finalOptions,
      correctIndex: normalizeCorrectIndex(q.correctIndex, 4),
      explanationVi,
    });
  }

  if (questions.length === 0) {
    return options?.sourceText
      ? buildFallbackDocDungeon(options.sourceText, options.customTitle, difficulty)
      : null;
  }

  const dungeonTitleVi =
    typeof obj.dungeonTitleVi === 'string' && obj.dungeonTitleVi.trim()
      ? obj.dungeonTitleVi.trim().slice(0, 100)
      : options?.customTitle?.trim() || 'Hầm Ngục Tài Liệu Thật';

  const bossNameVi =
    typeof obj.bossNameVi === 'string' && obj.bossNameVi.trim()
      ? obj.bossNameVi.trim().slice(0, 90)
      : 'Vệ Thần Cổ Thư';

  const summaryVi =
    typeof obj.summaryVi === 'string' && obj.summaryVi.trim()
      ? obj.summaryVi.trim()
      : 'Hầm ngục được dựng trực tiếp từ tài liệu tiếng Anh của bạn.';

  return {
    dungeonTitleVi,
    bossNameVi,
    bossArchetype: normalizeBossArchetype(obj.bossArchetype),
    summaryVi,
    keyTerms: keyTerms.slice(0, 10),
    questions: questions.slice(0, 8),
    difficulty,
    fallback: false,
  };
}

function mapArchetypeToVisuals(archetype: DocBossArchetype): {
  sprite: SpriteType;
  chapterId: ChapterId;
} {
  switch (archetype) {
    case 'clockwork':
      return { sprite: 'chronos', chapterId: 'clockwork' };
    case 'wraith':
      return { sprite: 'wraith', chapterId: 'citadel' };
    case 'dragon_boss':
      return { sprite: 'obsidian_dragon', chapterId: 'citadel' };
    case 'undead_knight':
      return { sprite: 'ink_knight', chapterId: 'citadel' };
    case 'dummy_golem':
      return { sprite: 'golem', chapterId: 'meadow' };
  }
}

/**
 * Chuyển đổi kết quả Hầm Ngục Tài Liệu Thật thành `EncounterNode` hoàn chỉnh cho `BattleArena`.
 */
export function buildDocDungeonEncounter(
  dungeon: DocDungeonResult,
  sourceText: string
): EncounterNode {
  const visuals = mapArchetypeToVisuals(dungeon.bossArchetype);
  const excerpt = sourceText.trim().replace(/\s+/g, ' ').slice(0, 260);
  const ts = Date.now();

  const readingChallenges: ReadingChallenge[] = dungeon.questions.map(
    (q, idx) => {
      const matchedTerm = dungeon.keyTerms.find(
        (t) => t.word.toLowerCase() === q.focusWord.toLowerCase()
      );
      const passageText = matchedTerm?.contextEn || excerpt || q.prompt;
      const clue =
        passageText.toLowerCase().includes(q.focusWord.toLowerCase())
          ? q.focusWord
          : '';

      return {
        id: `doc-q-${ts}-${idx}`,
        skill: 'reading',
        tier: idx >= Math.ceil(dungeon.questions.length / 2) ? 'heavy' : 'normal',
        focusWord: q.focusWord,
        focusPhonetic: matchedTerm?.ipa ?? '',
        focusMeaningVi: q.meaningVi,
        exampleEn: matchedTerm?.contextEn ?? excerpt,
        passage: passageText,
        clueSubstring: clue,
        question: q.prompt,
        options: [...q.options],
        correctIndex: q.correctIndex,
        explanationVi: q.explanationVi,
      };
    }
  );

  const keywordSample = dungeon.keyTerms.slice(0, 3);
  const writingChallenge: WritingChallenge = {
    id: `doc-write-${ts}`,
    skill: 'writing',
    tier: 'heavy',
    focusWord: keywordSample[0]?.word ?? dungeon.questions[0]?.focusWord ?? 'document',
    focusPhonetic: keywordSample[0]?.ipa ?? '',
    focusMeaningVi:
      keywordSample[0]?.meaningVi ?? 'tóm tắt ý chính tài liệu',
    exampleEn:
      keywordSample[0]?.contextEn ??
      'This document explains the core requirements clearly.',
    promptVi: `Viết 1 câu tiếng Anh tóm tắt ý trong tài liệu có dùng từ khóa: ${
      keywordSample.map((t) => t.word).join(', ') || 'key idea'
    }.`,
    targetKeywords: keywordSample.map((t) => t.word),
    sampleAnswer:
      keywordSample[0]?.contextEn ??
      'We should apply these concepts carefully in practice.',
  };

  const normalPool = readingChallenges;
  const heavyPool = [
    ...readingChallenges.slice(Math.floor(readingChallenges.length / 2)),
    writingChallenge,
  ];
  const parryPool = readingChallenges.slice(
    0,
    Math.max(2, Math.ceil(readingChallenges.length / 2))
  );
  const dodgePool = readingChallenges.slice(
    Math.max(0, readingChallenges.length - 3)
  );

  const difficultyMult =
    dungeon.difficulty === 'B2-C1'
      ? 1.2
      : dungeon.difficulty === 'A2-B1'
        ? 0.85
        : 1.0;

  return {
    id: `doc_dungeon_${ts}`,
    chapterId: visuals.chapterId,
    nameVi: dungeon.bossNameVi,
    subtitleEn: dungeon.dungeonTitleVi,
    kind: 'boss',
    sprite: visuals.sprite,
    cefrLevel: dungeon.difficulty,
    maxHp: Math.round(210 * difficultyMult),
    atk: Math.round(19 * difficultyMult),
    recommendedLevel: dungeon.difficulty === 'B2-C1' ? 6 : 3,
    rewardXp: DOC_DUNGEON_REWARDS.xp,
    rewardGold: DOC_DUNGEON_REWARDS.gold,
    rewardShards: DOC_DUNGEON_REWARDS.runeShards,
    lootPoolIds: [],
    isRepeatable: true,
    isAiGenerated: true,
    parryTimeSec: dungeon.difficulty === 'B2-C1' ? 13 : 15,
    dodgeTimeSec: dungeon.difficulty === 'B2-C1' ? 10 : 12,
    normalPool,
    heavyPool,
    parryPool,
    dodgePool,
  };
}
