import type {
  ChapterId,
  EncounterNode,
  ReadingChallenge,
  SpriteType,
  UiLanguage,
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
  { ipa: string; meaningVi: string; meaningEn: string }
> = {
  idempotency: { ipa: '/ˌaɪ.dɛmˈpoʊ.tən.si/', meaningVi: 'tính lũy đẳng (gửi lặp không nhân đôi kết quả)', meaningEn: 'property ensuring repeated requests produce the same outcome' },
  idempotent: { ipa: '/ˌaɪ.dɛmˈpoʊ.tənt/', meaningVi: 'có tính lũy đẳng, xử lý lặp an toàn', meaningEn: 'safe to retry without duplicate side effects' },
  latency: { ipa: '/ˈleɪ.tən.si/', meaningVi: 'độ trễ mạng', meaningEn: 'network delay before data transfer begins' },
  scalability: { ipa: '/ˌskeɪ.ləˈbɪl.ə.ti/', meaningVi: 'khả năng mở rộng quy mô', meaningEn: 'ability of a system to handle growing load' },
  caching: { ipa: '/ˈkæʃ.ɪŋ/', meaningVi: 'lưu đệm dữ liệu tạm thời', meaningEn: 'storing temporary data for faster access' },
  endpoint: { ipa: '/ˈɛnd.pɔɪnt/', meaningVi: 'điểm cuối API', meaningEn: 'specific URL where an API receives requests' },
  distributed: { ipa: '/dɪˈstrɪb.juː.tɪd/', meaningVi: 'phân tán trên nhiều nút', meaningEn: 'spread across multiple networked nodes' },
  transaction: { ipa: '/trænˈzæk.ʃən/', meaningVi: 'giao dịch', meaningEn: 'a discrete unit of work or exchange' },
  quarterly: { ipa: '/ˈkwɔːr.tər.li/', meaningVi: 'theo từng quý', meaningEn: 'occurring once every three months' },
  proposal: { ipa: '/prəˈpoʊ.zəl/', meaningVi: 'bản đề xuất', meaningEn: 'a formal written plan or suggestion' },
  proposals: { ipa: '/prəˈpoʊ.zəlz/', meaningVi: 'các bản đề xuất', meaningEn: 'formal written plans or suggestions' },
  schedule: { ipa: '/ˈskɛdʒ.uːl/', meaningVi: 'lịch trình làm việc', meaningEn: 'a planned timetable of events or tasks' },
  comply: { ipa: '/kəmˈplaɪ/', meaningVi: 'tuân thủ quy định', meaningEn: 'to act in accordance with rules or standards' },
  compliance: { ipa: '/kəmˈplaɪ.əns/', meaningVi: 'sự tuân thủ', meaningEn: 'conformity in fulfilling official requirements' },
  receipts: { ipa: '/rɪˈsiːts/', meaningVi: 'hóa đơn, biên lai', meaningEn: 'written acknowledgments of payment' },
  audit: { ipa: '/ˈɔː.dɪt/', meaningVi: 'kiểm toán', meaningEn: 'an official inspection of financial or system records' },
  hybrid: { ipa: '/ˈhaɪ.brɪd/', meaningVi: 'kết hợp (trực tiếp và từ xa)', meaningEn: 'combining two different modes, such as on-site and remote' },
  department: { ipa: '/dɪˈpɑːrt.mənt/', meaningVi: 'phòng ban', meaningEn: 'a specialized division of an organization' },
  multimodal: { ipa: '/ˌmʌl.tiˈmoʊ.dəl/', meaningVi: 'đa phương thức (chữ, ảnh, âm thanh)', meaningEn: 'combining multiple data types such as text, images, and audio' },
  inference: { ipa: '/ˈɪn.fər.əns/', meaningVi: 'suy luận mô hình AI', meaningEn: 'generating predictions from a trained AI model' },
  privacy: { ipa: '/ˈprɪv.ə.si/', meaningVi: 'quyền riêng tư', meaningEn: 'protection of personal information from unauthorized access' },
  bandwidth: { ipa: '/ˈbænd.wɪdθ/', meaningVi: 'băng thông truyền tải', meaningEn: 'maximum data transfer capacity of a network' },
  quantization: { ipa: '/ˌkwɒn.taɪˈzeɪ.ʃən/', meaningVi: 'lượng tử hóa nén mô hình', meaningEn: 'reducing numerical precision to compress AI models' },
  accuracy: { ipa: '/ˈæk.jər.ə.si/', meaningVi: 'độ chính xác', meaningEn: 'degree to which a result matches the true value' },
  benchmark: { ipa: '/ˈbɛntʃ.mɑːrk/', meaningVi: 'đo chuẩn hiệu năng', meaningEn: 'to measure performance against a standard reference' },
  reasoning: { ipa: '/ˈriː.zən.ɪŋ/', meaningVi: 'tư duy suy luận', meaningEn: 'logical thinking used to draw conclusions' },
  automation: { ipa: '/ˌɔː.təˈmeɪ.ʃən/', meaningVi: 'tự động hóa', meaningEn: 'use of technology to execute tasks with minimal human input' },
  reliability: { ipa: '/rɪˌlaɪ.əˈbɪl.ə.ti/', meaningVi: 'độ tin cậy', meaningEn: 'consistency of a system performing without failure' },
  performance: { ipa: '/pərˈfɔːr.məns/', meaningVi: 'hiệu suất', meaningEn: 'how fast and efficiently a system executes tasks' },
  architecture: { ipa: '/ˈɑːr.kɪ.tɛk.tʃər/', meaningVi: 'kiến trúc hệ thống', meaningEn: 'overall structural design of a software system' },
  deadline: { ipa: '/ˈdɛd.laɪn/', meaningVi: 'hạn chót hoàn thành', meaningEn: 'the latest time by which a task must be finished' },
  strategy: { ipa: '/ˈstræt.ə.dʒi/', meaningVi: 'chiến lược', meaningEn: 'a long-term plan designed to achieve a major goal' },
  security: { ipa: '/sɪˈkjʊr.ə.ti/', meaningVi: 'bảo mật an toàn', meaningEn: 'measures taken to protect systems and data from threats' },
  optimize: { ipa: '/ˈɒp.tɪ.maɪz/', meaningVi: 'tối ưu hóa', meaningEn: 'to make as effective or efficient as possible' },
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

function extractCandidateKeywords(
  sourceText: string,
  uiLanguage: UiLanguage = 'vi'
): Array<{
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
        uiLanguage === 'en'
          ? (glossaryHit?.meaningEn ?? `key concept "${clean}" in the passage`)
          : (glossaryHit?.meaningVi ?? `thuật ngữ trọng tâm "${clean}" trong ngữ cảnh đoạn văn`),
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

const FALLBACK_EN_DISTRACTORS = [
  'Information not mentioned anywhere in the passage',
  'Eliminating all security checks and halting operations immediately',
  'Skipping verification steps solely to cut short-term paperwork',
  'Completely replacing all human decision-making across every team',
];

/**
 * Bộ phân tích dự phòng cục bộ khi thiếu GEMINI_API_KEY hoặc Gemini quá tải/lỗi JSON.
 * Luôn sinh được từ 6 đến 8 câu hỏi đọc hiểu + điền từ ngữ cảnh hợp lệ.
 */
export function buildFallbackDocDungeon(
  sourceText: string,
  customTitle?: string,
  difficulty: DocDungeonDifficulty = 'B1-B2',
  uiLanguage: UiLanguage = 'vi'
): DocDungeonResult {
  const isEn = uiLanguage === 'en';
  const cleanSource = sourceText.trim().replace(/\s+/g, ' ');
  const sentences = splitSentences(cleanSource);
  const keyTerms = extractCandidateKeywords(cleanSource, uiLanguage);

  const effectiveTerms: DocDungeonKeyTerm[] =
    keyTerms.length >= 4
      ? keyTerms
      : [
          ...keyTerms,
          ...[
            {
              word: 'context',
              ipa: '/ˈkɒn.tɛkst/',
              meaningVi: isEn ? 'surrounding meaning or setting' : 'ngữ cảnh',
              contextEn: sentences[0] ?? cleanSource.slice(0, 140),
            },
            {
              word: 'process',
              ipa: '/ˈprɒs.ɛs/',
              meaningVi: isEn ? 'a series of actions to achieve a result' : 'quy trình xử lý',
              contextEn: sentences[0] ?? cleanSource.slice(0, 140),
            },
            {
              word: 'benefit',
              ipa: '/ˈbɛn.ɪ.fɪt/',
              meaningVi: isEn ? 'key advantage or positive outcome' : 'lợi ích chính',
              contextEn: sentences[0] ?? cleanSource.slice(0, 140),
            },
            {
              word: 'requirement',
              ipa: '/rɪˈkwaɪər.mənt/',
              meaningVi: isEn ? 'mandatory condition or specification' : 'yêu cầu bắt buộc',
              contextEn: sentences[0] ?? cleanSource.slice(0, 140),
            },
          ].slice(0, Math.max(0, 4 - keyTerms.length)),
        ];

  const bossArchetype = inferBossArchetypeFromText(cleanSource);
  const cleanTitle = customTitle?.trim();
  const dungeonTitleVi =
    cleanTitle && cleanTitle.length > 0
      ? cleanTitle.slice(0, 80)
      : isEn
        ? bossArchetype === 'clockwork'
          ? 'System Architecture Vault'
          : bossArchetype === 'dragon_boss'
            ? 'AI Research Spire'
            : bossArchetype === 'undead_knight'
              ? 'Executive Briefing Citadel'
              : 'Real-Document Sanctum'
        : bossArchetype === 'clockwork'
          ? 'Hầm Ngục Tài Liệu Hệ Thống'
          : bossArchetype === 'dragon_boss'
            ? 'Tháp Nghiên Cứu Công Nghệ'
            : bossArchetype === 'undead_knight'
              ? 'Lưu Trữ Hồ Sơ Công Sở'
              : 'Mật Thất Tài Liệu Thực Chiến';

  const bossNameVi = isEn
    ? bossArchetype === 'clockwork'
      ? 'Clockwork Archivist'
      : bossArchetype === 'dragon_boss'
        ? 'Pyrebound Scholar Wyrm'
        : bossArchetype === 'undead_knight'
          ? 'Auditor Knight'
          : bossArchetype === 'wraith'
            ? 'Cipher Wraith'
            : 'Manuscript Colossus'
    : bossArchetype === 'clockwork'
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
      prompt: isEn
        ? `Fill in the blank from the document context: "${blanked}"`
        : `Điền từ đúng trong ngữ cảnh tài liệu: "${blanked}"`,
      meaningVi: term.meaningVi,
      focusWord: term.word,
      options: [opts[0], opts[1], opts[2], opts[3]],
      correctIndex,
      explanationVi: isEn
        ? `The correct word is "${term.word}" (${term.meaningVi}). Original sentence: "${sourceSentence}"`
        : `Từ đúng là "${term.word}" (${term.meaningVi}). Câu gốc: "${sourceSentence}"`,
    });
  }

  // 2. Tạo thêm câu đọc hiểu ý chính & nghĩa từ vựng để luôn đạt 6–8 câu
  const firstSentence = sentences[0] ?? cleanSource.slice(0, 160);
  const secondSentence = sentences[1] ?? firstSentence;
  const distractorPool = isEn ? FALLBACK_EN_DISTRACTORS : FALLBACK_VI_DISTRACTORS;

  const extraComprehension: DocDungeonQuestion[] = [
    {
      prompt: isEn
        ? `Based on the opening sentence ("${firstSentence.slice(0, 115)}${firstSentence.length > 115 ? '...' : ''}"), what is the main focus of this document?`
        : `Theo câu mở đầu ("${firstSentence.slice(0, 115)}${firstSentence.length > 115 ? '...' : ''}"), trọng tâm của tài liệu là gì?`,
      meaningVi: isEn ? 'Main idea comprehension' : 'Đọc hiểu ý chính của đoạn văn',
      focusWord: effectiveTerms[0]?.word ?? 'document',
      options: [
        isEn
          ? `Explaining mechanisms and requirements centered around ${effectiveTerms[0]?.word ?? 'the main topic'}`
          : `Trình bày cơ chế và yêu cầu xoay quanh ${effectiveTerms[0]?.word ?? 'chủ đề chính'}`,
        distractorPool[0],
        distractorPool[1],
        distractorPool[2],
      ],
      correctIndex: 0,
      explanationVi: isEn
        ? `The opening sentence directly introduces the core subject: "${firstSentence}".`
        : `Câu mở đầu nêu trực tiếp chủ đề trọng tâm: "${firstSentence}".`,
    },
    {
      prompt: isEn
        ? `In the passage context ("${secondSentence.slice(0, 110)}${secondSentence.length > 110 ? '...' : ''}"), what does "${effectiveTerms[1]?.word ?? effectiveTerms[0]?.word ?? 'key'}" best mean?`
        : `Trong ngữ cảnh bài đọc ("${secondSentence.slice(0, 110)}${secondSentence.length > 110 ? '...' : ''}"), từ "${effectiveTerms[1]?.word ?? effectiveTerms[0]?.word ?? 'key'}" mang ý nghĩa nào phù hợp nhất?`,
      meaningVi:
        effectiveTerms[1]?.meaningVi ??
        effectiveTerms[0]?.meaningVi ??
        (isEn ? 'contextual meaning' : 'ý nghĩa ngữ cảnh'),
      focusWord: effectiveTerms[1]?.word ?? effectiveTerms[0]?.word ?? 'context',
      options: [
        isEn
          ? 'An unrelated side detail outside the text'
          : 'Khái niệm phụ không liên quan tới nội dung',
        effectiveTerms[1]?.meaningVi ??
          effectiveTerms[0]?.meaningVi ??
          (isEn ? 'core concept in context' : 'khái niệm cốt lõi trong ngữ cảnh'),
        isEn
          ? 'A critical bug requiring complete deletion'
          : 'Lỗi kỹ thuật buộc phải xóa bỏ hoàn toàn',
        isEn
          ? 'A fixed annual public holiday'
          : 'Một ngày lễ cố định hằng năm',
      ],
      correctIndex: 1,
      explanationVi: isEn
        ? `Based on "${secondSentence}", the best match is "${effectiveTerms[1]?.meaningVi ?? effectiveTerms[0]?.meaningVi ?? 'core concept'}".`
        : `Dựa trên câu "${secondSentence}", đáp án phù hợp nhất là "${effectiveTerms[1]?.meaningVi ?? effectiveTerms[0]?.meaningVi ?? 'khái niệm cốt lõi'}".`,
    },
    {
      prompt: isEn
        ? `Which statement accurately reflects a key takeaway from the document?`
        : `Chi tiết nào phản ánh đúng thông điệp được rút ra từ tài liệu vừa đọc?`,
      meaningVi: isEn ? 'Synthesizing key details from the passage' : 'Tổng hợp thông tin chi tiết từ văn bản',
      focusWord: effectiveTerms[2]?.word ?? effectiveTerms[0]?.word ?? 'summary',
      options: [
        distractorPool[1],
        distractorPool[2],
        isEn
          ? `The text highlights the role of ${effectiveTerms.slice(0, 3).map((t) => t.word).join(', ')}`
          : `Tài liệu nhấn mạnh vai trò của ${effectiveTerms.slice(0, 3).map((t) => t.word).join(', ')}`,
        distractorPool[3],
      ],
      correctIndex: 2,
      explanationVi: isEn
        ? `The passage focuses on these core elements: ${effectiveTerms.slice(0, 3).map((t) => t.word).join(', ')}.`
        : `Văn bản tập trung giải thích các yếu tố: ${effectiveTerms.slice(0, 3).map((t) => t.word).join(', ')}.`,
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
    summaryVi: isEn
      ? `Local quick analysis (${cleanSource.length} chars, CEFR ${difficulty}). Core terms extracted: ${termPreview}.`
      : `Bản phân tích nhanh tài liệu (${cleanSource.length} ký tự, cấp độ ${difficulty}). Các từ khóa trọng tâm gồm: ${termPreview}. (Chế độ phân tích cục bộ)`,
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
    uiLanguage?: UiLanguage;
  }
): DocDungeonResult | null {
  const difficulty = normalizeDifficulty(options?.difficulty);
  const uiLanguage: UiLanguage = options?.uiLanguage === 'en' ? 'en' : 'vi';
  const cleaned = stripJsonFence(rawText);

  if (!cleaned) {
    return options?.sourceText
      ? buildFallbackDocDungeon(options.sourceText, options.customTitle, difficulty, uiLanguage)
      : null;
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(cleaned);
  } catch {
    return options?.sourceText
      ? buildFallbackDocDungeon(options.sourceText, options.customTitle, difficulty, uiLanguage)
      : null;
  }

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return options?.sourceText
      ? buildFallbackDocDungeon(options.sourceText, options.customTitle, difficulty, uiLanguage)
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
        : focusWord || (uiLanguage === 'en' ? 'Reading comprehension' : 'Đọc hiểu tài liệu');
    const explanationVi =
      typeof q.explanationVi === 'string' && q.explanationVi.trim()
        ? q.explanationVi.trim()
        : uiLanguage === 'en'
          ? `The correct answer connects directly to "${focusWord || 'the passage'}".`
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
      ? buildFallbackDocDungeon(options.sourceText, options.customTitle, difficulty, uiLanguage)
      : null;
  }

  const dungeonTitleVi =
    typeof obj.dungeonTitleVi === 'string' && obj.dungeonTitleVi.trim()
      ? obj.dungeonTitleVi.trim().slice(0, 100)
      : options?.customTitle?.trim() ||
        (uiLanguage === 'en' ? 'Real-Document Dungeon' : 'Hầm Ngục Tài Liệu Thật');

  const bossNameVi =
    typeof obj.bossNameVi === 'string' && obj.bossNameVi.trim()
      ? obj.bossNameVi.trim().slice(0, 90)
      : uiLanguage === 'en'
        ? 'Archive Guardian'
        : 'Vệ Thần Cổ Thư';

  const summaryVi =
    typeof obj.summaryVi === 'string' && obj.summaryVi.trim()
      ? obj.summaryVi.trim()
      : uiLanguage === 'en'
        ? 'A custom Boss dungeon forged directly from your English document.'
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
  sourceText: string,
  options?: {
    sharedDungeonCode?: string;
    uiLanguage?: UiLanguage;
  }
): EncounterNode {
  const visuals = mapArchetypeToVisuals(dungeon.bossArchetype);
  const excerpt = sourceText.trim().replace(/\s+/g, ' ').slice(0, 260);
  const ts = Date.now();
  const isEn = options?.uiLanguage === 'en';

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
    promptVi: isEn
      ? `Write 1 English sentence summarizing a key idea from the document using: ${
          keywordSample.map((t) => t.word).join(', ') || 'key idea'
        }.`
      : `Viết 1 câu tiếng Anh tóm tắt ý trong tài liệu có dùng từ khóa: ${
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
    sharedDungeonCode: options?.sharedDungeonCode,
    parryTimeSec: dungeon.difficulty === 'B2-C1' ? 13 : 15,
    dodgeTimeSec: dungeon.difficulty === 'B2-C1' ? 10 : 12,
    normalPool,
    heavyPool,
    parryPool,
    dodgePool,
  };
}
