import { z } from 'zod';

// ============================================================================
// HẰNG SỐ & SCHEMA DÙNG CHUNG
// ============================================================================

export const uiLanguageSchema = z.enum(['vi', 'en']);

export const ttsLangSchema = z.enum(['en-US', 'ja-JP', 'zh-CN']);

export const targetLanguageSchema = z.enum(['en', 'ja', 'zh']);

export const SHARE_CODE_PATTERN = /^[A-HJ-NP-Z2-9]{6}$/;

export function normalizeCodeValue(raw: string): string {
  return raw.trim().replace(/[\s-]+/g, '').toUpperCase();
}

/**
 * Mã định danh linh hoạt (3..32 ký tự) cho PvP, Bang Hội, Global Raid
 * (hỗ trợ cả syncCode 6 ký tự lẫn mã NPC_* hoặc hero_*).
 */
export const syncCodeFlexibleSchema = z
  .string()
  .trim()
  .min(3, 'Mã định danh (syncCode) phải dài từ 3 đến 32 ký tự.')
  .max(32, 'Mã định danh (syncCode) tối đa 32 ký tự.');

// ============================================================================
// 1. AI & HỌC TẬP
// ============================================================================

export const writingEvaluateSchema = z
  .object({
    sentence: z
      .string()
      .trim()
      .min(
        3,
        'Hãy viết ít nhất một câu tiếng Anh ngắn (tối thiểu 3 ký tự) để tung chiêu.'
      )
      .max(400, 'Câu quá dài (tối đa 400 ký tự). Hãy giữ câu ngắn gọn và súc tích.'),
    promptContext: z.string().trim().max(600).optional(),
    targetKeywords: z
      .array(z.string().trim().max(80))
      .max(12)
      .optional()
      .default([]),
    cefrLevel: z.string().trim().max(24).optional().default('A2'),
    monsterName: z.string().trim().max(120).optional().default('Monster'),
  })
  .passthrough();

export const ttsRequestSchema = z
  .object({
    text: z
      .string()
      .trim()
      .min(2, 'Văn bản đọc phải có ít nhất 2 ký tự.')
      .max(500, 'Văn bản đọc tối đa 500 ký tự.'),
    voiceName: z
      .enum(['Puck', 'Charon', 'Kore', 'Fenrir', 'Zephyr'])
      .optional()
      .default('Kore'),
    format: z.enum(['json', 'binary']).optional(),
    language: uiLanguageSchema.optional(),
    lang: ttsLangSchema.optional().default('en-US'),
    style: z.string().trim().max(240).optional(),
  })
  .passthrough();

export const customDungeonGenerateSchema = z
  .object({
    mode: z.enum(['topic', 'text']),
    input: z
      .string()
      .trim()
      .min(3, 'Nội dung đầu vào phải có ít nhất 3 ký tự.')
      .max(2500, 'Nội dung đầu vào quá dài (tối đa 2500 ký tự).'),
    difficulty: z.enum(['easy', 'medium', 'hard']).optional().default('medium'),
    wordCount: z.coerce.number().finite().min(1).max(30).optional(),
    uiLanguage: uiLanguageSchema.optional(),
  })
  .passthrough();

export const docDungeonGenerateSchema = z
  .object({
    sourceText: z
      .string()
      .trim()
      .min(120, 'Độ dài văn bản tối thiểu là 120 ký tự.')
      .max(6000, 'Độ dài văn bản tối đa là 6000 ký tự.'),
    difficulty: z
      .enum(['A2-B1', 'B1-B2', 'B2-C1'])
      .optional()
      .default('B1-B2'),
    customTitle: z.string().trim().max(100).optional(),
    uiLanguage: uiLanguageSchema.optional(),
  })
  .passthrough();

/**
 * Schema gộp hỗ trợ kiểm duyệt cả `/api/dungeon/generate` lẫn `/api/doc-dungeon/generate`.
 */
export const dungeonGenerateSchema = z.union([
  docDungeonGenerateSchema,
  customDungeonGenerateSchema,
]);

export const ALLOWED_IMAGE_MIMES = [
  'image/jpeg',
  'image/png',
  'image/webp',
] as const;

export const dungeonFromImageSchema = z
  .object({
    imageBase64: z
      .string()
      .trim()
      .min(100, 'Dữ liệu hình ảnh base64 quá ngắn hoặc không hợp lệ.')
      .max(4_500_000, 'Dung lượng ảnh vượt quá giới hạn cho phép.'),
    mimeType: z.enum(ALLOWED_IMAGE_MIMES).optional(),
    focusNote: z.string().trim().max(220).optional(),
    difficulty: z.enum(['easy', 'medium', 'hard']).optional().default('medium'),
  })
  .passthrough()
  .superRefine((data, ctx) => {
    const match = data.imageBase64.match(
      /^data:(image\/[a-zA-Z0-9.+-]+);base64,([\s\S]+)$/i
    );
    const inferredMime = match?.[1]?.toLowerCase();
    const cleanBase64 = (match ? match[2] : data.imageBase64).replace(
      /\s+/g,
      ''
    );

    const effectiveMime = data.mimeType ?? inferredMime ?? '';
    if (
      !(ALLOWED_IMAGE_MIMES as readonly string[]).includes(effectiveMime)
    ) {
      ctx.addIssue({
        code: 'custom',
        path: ['mimeType'],
        message:
          "Định dạng ảnh không được hỗ trợ. Chỉ chấp nhận 'image/jpeg', 'image/png' hoặc 'image/webp'.",
      });
    }

    if (
      cleanBase64.length < 100 ||
      !/^[A-Za-z0-9+/=]+$/.test(cleanBase64)
    ) {
      ctx.addIssue({
        code: 'custom',
        path: ['imageBase64'],
        message: 'Chuỗi base64 của ảnh không hợp lệ hoặc quá nhỏ.',
      });
    }
  });

export const battleMistakeItemSchema = z
  .object({
    prompt: z.string().trim().min(1).max(600),
    focusWord: z.string().trim().min(1).max(100),
    userAnswer: z.string().max(400).optional().default(''),
    correctAnswer: z.string().trim().min(1).max(400),
    skillType: z
      .enum(['reading', 'listening', 'writing', 'parry', 'dodge'])
      .optional()
      .default('reading'),
    meaningVi: z.string().max(300).optional(),
    exampleEn: z.string().max(400).optional(),
  })
  .passthrough();

export const battleReviewMistakesSchema = z
  .object({
    mistakes: z
      .array(battleMistakeItemSchema)
      .min(1, 'Không có lỗi sai nào cần phân tích trong trận đấu này.')
      .max(20, 'Danh sách lỗi sai tối đa 20 mục.'),
    stageName: z.string().trim().max(120).optional().default('LexiQuest Battle'),
    outcome: z.enum(['victory', 'defeat']).optional().default('defeat'),
    uiLanguage: uiLanguageSchema.optional(),
  })
  .passthrough();

export const explainMistakeSkillSchema = z.enum([
  'reading',
  'listening',
  'writing',
  'speaking',
  'grammar',
  'vocab',
]);

export const explainMistakeSchema = z
  .object({
    questionPrompt: z
      .string()
      .trim()
      .min(1, 'Nội dung câu hỏi (questionPrompt) không được để trống.')
      .max(600, 'Nội dung câu hỏi (questionPrompt) tối đa 600 ký tự.'),
    chosenAnswer: z
      .string()
      .trim()
      .min(1, 'Đáp án đã chọn (chosenAnswer) không được để trống.')
      .max(300, 'Đáp án đã chọn (chosenAnswer) tối đa 300 ký tự.'),
    correctAnswer: z
      .string()
      .trim()
      .min(1, 'Đáp án đúng (correctAnswer) không được để trống.')
      .max(300, 'Đáp án đúng (correctAnswer) tối đa 300 ký tự.'),
    skillType: explainMistakeSkillSchema.optional(),
    contextSentence: z
      .string()
      .trim()
      .max(500, 'Câu ngữ cảnh (contextSentence) tối đa 500 ký tự.')
      .optional(),
    uiLanguage: uiLanguageSchema.optional().default('vi'),
    targetLanguage: targetLanguageSchema.optional().default('en'),
  })
  .passthrough();

export const roleplayHistoryEntrySchema = z
  .object({
    role: z.enum(['npc', 'user', 'player']),
    text: z.string().max(500),
  })
  .passthrough();

export const roleplayTurnSchema = z
  .object({
    scenarioId: z
      .string()
      .trim()
      .min(1, 'scenarioId không được để trống.')
      .max(80),
    turnNumber: z.coerce
      .number()
      .int('turnNumber phải là số nguyên.')
      .min(1, 'turnNumber tối thiểu là 1.')
      .max(10, 'turnNumber tối đa là 10.')
      .optional()
      .default(1),
    maxTurns: z.coerce.number().int().min(1).max(10).optional(),
    userMessage: z
      .string()
      .trim()
      .min(1, 'userMessage không được để trống.')
      .max(600, 'userMessage tối đa 600 ký tự.')
      .optional(),
    playerMessage: z
      .string()
      .trim()
      .min(1, 'playerMessage không được để trống.')
      .max(600, 'playerMessage tối đa 600 ký tự.')
      .optional(),
    history: z
      .array(roleplayHistoryEntrySchema)
      .max(20)
      .optional()
      .default([]),
    uiLanguage: uiLanguageSchema.optional(),
  })
  .passthrough()
  .refine((data) => Boolean(data.userMessage || data.playerMessage), {
    message: 'Cần cung cấp userMessage hoặc playerMessage không rỗng.',
    path: ['userMessage'],
  });

export const generateFarmSchema = z
  .object({
    chapterId: z.string().trim().max(64).optional().default('meadow'),
    cefrLevel: z.string().trim().max(24).optional().default('A1-A2'),
    chapterTheme: z
      .string()
      .trim()
      .max(200)
      .optional()
      .default('Daily life and directions'),
    weakWords: z
      .array(z.string().trim().max(64))
      .max(20)
      .optional()
      .default([]),
  })
  .passthrough();

export const aiCustomDungeonSchema = z
  .object({
    topic: z.string().trim().max(140).optional().default(''),
    vocabList: z
      .array(z.string().trim().min(1).max(60))
      .max(30)
      .optional()
      .default([]),
    cefrLevel: z.string().trim().max(24).optional().default('B1'),
  })
  .passthrough()
  .refine((d) => d.topic.length > 0 || d.vocabList.length >= 3, {
    message:
      'Hãy nhập chủ đề hoặc cung cấp tối thiểu 3 từ vựng tiếng Anh.',
    path: ['topic'],
  });

export const grammarDoctorSchema = z
  .object({
    writingHistory: z
      .array(z.object({}).passthrough())
      .max(30)
      .optional()
      .default([]),
    weakWords: z
      .array(z.string().trim().max(64))
      .max(30)
      .optional()
      .default([]),
    skillSummary: z.record(z.string(), z.unknown()).optional().default({}),
  })
  .passthrough()
  .refine(
    (d) => d.writingHistory.length > 0 || d.weakWords.length > 0,
    {
      message:
        'Chưa đủ dữ liệu để phân tích. Hãy viết ít nhất 1 câu hoặc cung cấp từ hay sai.',
      path: ['writingHistory'],
    }
  );

export const tavernChatSchema = z
  .object({
    npcId: z.string().trim().max(40).optional().default('merchant'),
    history: z
      .array(
        z
          .object({
            role: z.string().max(20).optional(),
            text: z.string().max(400).optional(),
          })
          .passthrough()
      )
      .max(20)
      .optional()
      .default([]),
    message: z
      .string()
      .trim()
      .min(2, 'Hãy nhập hoặc nói một câu tiếng Anh với NPC (tối thiểu 2 ký tự).')
      .max(350, 'Tin nhắn tối đa 350 ký tự.'),
    currentDiscount: z.coerce.number().finite().min(0).max(50).optional().default(0),
    turnCount: z.coerce.number().int().min(1).max(20).optional().default(1),
  })
  .passthrough();

export const scanVocabImageSchema = z
  .object({
    imageBase64: z
      .string()
      .trim()
      .min(100, 'Dữ liệu hình ảnh không hợp lệ hoặc quá ngắn.')
      .max(6_000_000),
    mimeType: z.string().trim().max(64).optional().default('image/jpeg'),
  })
  .passthrough();

export const defineWordSchema = z
  .object({
    word: z
      .string()
      .trim()
      .min(2, 'Từ cần tra phải dài từ 2 đến 60 ký tự.')
      .max(60, 'Từ cần tra quá dài.'),
    contextSentence: z.string().trim().max(300).optional().default(''),
  })
  .passthrough();

export const ALLOWED_AUDIO_MIME_LIST = [
  'audio/webm',
  'audio/mp4',
  'audio/ogg',
  'audio/wav',
] as const;

export const pronunciationAnalyzeSchema = z
  .object({
    targetSentence: z
      .string()
      .trim()
      .min(3, 'Câu mục tiêu (targetSentence) cần dài từ 3 đến 350 ký tự.')
      .max(350, 'Câu mục tiêu (targetSentence) tối đa 350 ký tự.'),
    audioBase64: z
      .string()
      .trim()
      .min(100, 'Dữ liệu âm thanh base64 quá ngắn hoặc bị lỗi.')
      .max(4_500_000, 'Bản thu âm vượt quá giới hạn cho phép.'),
    mimeType: z.string().trim().max(80).optional(),
    focusCategory: z
      .enum(['ending_sounds', 'word_stress', 'intonation'])
      .optional()
      .default('ending_sounds'),
  })
  .passthrough();

// ============================================================================
// 2. CHIA SẺ HẦM NGỤC & CLOUD SAVE
// ============================================================================

export const shareDungeonSchema = z
  .object({
    dungeon: z
      .object({
        dungeonTitleVi: z.string().trim().min(1).max(120),
        bossNameVi: z.string().trim().min(1).max(100),
        bossArchetype: z.string().trim().max(40).optional(),
        summaryVi: z.string().trim().max(1000).optional(),
        difficulty: z.enum(['A2-B1', 'B1-B2', 'B2-C1']).optional(),
        keyTerms: z
          .array(
            z
              .object({
                word: z.string().trim().min(1).max(100),
                meaningVi: z.string().trim().min(1).max(300),
              })
              .passthrough()
          )
          .max(15)
          .optional()
          .default([]),
        questions: z
          .array(
            z
              .object({
                prompt: z.string().trim().min(1).max(600),
                options: z
                  .array(z.string().trim().min(1).max(300))
                  .length(4),
                correctIndex: z.coerce.number().int().min(0).max(3),
              })
              .passthrough()
          )
          .min(1, 'Hầm ngục chia sẻ phải có ít nhất 1 câu hỏi.')
          .max(12, 'Hầm ngục chia sẻ tối đa 12 câu hỏi.'),
      })
      .passthrough(),
    uiLanguage: uiLanguageSchema.optional().default('vi'),
    authorName: z.string().trim().max(40).optional(),
  })
  .passthrough();

export const shareCodeParamSchema = z.object({
  code: z
    .string()
    .transform(normalizeCodeValue)
    .refine((val) => SHARE_CODE_PATTERN.test(val), {
      message:
        'Mã chia sẻ phải gồm đúng 6 ký tự chữ in hoa hoặc số hợp lệ (không chứa O, 0, I, 1).',
    }),
});

export const shareDungeonScoreSchema = z
  .object({
    playerName: z
      .string()
      .trim()
      .min(1, 'Tên người chơi không được để trống.')
      .max(32, 'Tên người chơi tối đa 32 ký tự.')
      .optional()
      .default('Scholar'),
    score: z.coerce
      .number()
      .finite('Điểm số không hợp lệ.')
      .min(0, 'Điểm số không được âm.')
      .max(1_000_000, 'Điểm số vượt quá giới hạn.'),
    accuracy: z.coerce
      .number()
      .finite('Độ chính xác không hợp lệ.')
      .min(0, 'Độ chính xác tối thiểu 0%.')
      .max(100, 'Độ chính xác tối đa 100%.')
      .optional()
      .default(0),
    clearedAt: z.string().trim().max(64).optional(),
  })
  .passthrough();

export const cloudSavePushSchema = z
  .object({
    syncCode: z
      .string()
      .trim()
      .optional()
      .transform((val) => (val ? val.toUpperCase() : undefined))
      .refine((val) => !val || SHARE_CODE_PATTERN.test(val), {
        message:
          'Mã đồng bộ không hợp lệ. Mã phải gồm đúng 6 ký tự chữ in hoa hoặc số (không dùng O, 0, I, 1).',
      }),
    playerName: z.string().trim().max(40).optional(),
    heroState: z
      .object({})
      .passthrough()
      .describe('Trạng thái lưu nhân vật (giữ nguyên toàn bộ trường mới).'),
  })
  .passthrough();

export const cloudSaveCodeParamSchema = z.object({
  code: z
    .string()
    .transform((val) => val.trim().toUpperCase())
    .refine((val) => SHARE_CODE_PATTERN.test(val), {
      message:
        'Mã đồng bộ phải gồm đúng 6 ký tự in hoa dễ đọc (chữ cái và số, bỏ O/0/I/1).',
    }),
});

export const CAPTURED_WORD_SYNC_CODE_PATTERN = /^[A-Z0-9]{6}$/;

export const capturedWordSyncCodeValueSchema = z
  .string()
  .trim()
  .transform((val) => val.toUpperCase())
  .refine((val) => CAPTURED_WORD_SYNC_CODE_PATTERN.test(val), {
    message: 'Mã đồng bộ (syncCode) phải gồm đúng 6 ký tự chữ in hoa hoặc số.',
  });

export const capturedWordCreateSchema = z
  .object({
    syncCode: capturedWordSyncCodeValueSchema,
    word: z
      .string()
      .trim()
      .min(1, 'Từ vựng cần bắt (word) không được để trống.')
      .max(80, 'Từ vựng cần bắt (word) tối đa 80 ký tự.')
      .refine((val) => /[\p{L}\p{N}]/u.test(val), {
        message: 'Từ vựng cần bắt (word) phải chứa ít nhất 1 chữ cái hoặc chữ số.',
      }),
    contextSentence: z
      .string()
      .trim()
      .max(500, 'Câu ngữ cảnh (contextSentence) tối đa 500 ký tự.')
      .optional(),
    sourceUrl: z
      .string()
      .trim()
      .max(1000, 'Đường dẫn nguồn (sourceUrl) tối đa 1000 ký tự.')
      .optional(),
    sourceTitle: z
      .string()
      .trim()
      .max(300, 'Tiêu đề trang nguồn (sourceTitle) tối đa 300 ký tự.')
      .optional(),
    meaningHint: z
      .string()
      .trim()
      .max(300, 'Gợi ý nghĩa (meaningHint) tối đa 300 ký tự.')
      .optional(),
  })
  .passthrough();

export const capturedWordSyncCodeParamSchema = z.object({
  syncCode: capturedWordSyncCodeValueSchema,
});

export const capturedWordIdParamSchema = z.object({
  id: z
    .string()
    .trim()
    .min(1, 'Mã từ vựng (id) không hợp lệ.')
    .max(80, 'Mã từ vựng (id) tối đa 80 ký tự.'),
});

export const capturedWordMasterSchema = z
  .object({
    syncCode: capturedWordSyncCodeValueSchema,
  })
  .passthrough();

// ============================================================================
// 3. ENDGAME, BẢNG XẾP HẠNG, PVP, BANG HỘI & RAID
// ============================================================================

export const dailyDungeonSubmitSchema = z
  .object({
    playerId: z.string().trim().min(2).max(64),
    playerName: z.string().trim().min(1).max(24),
    runDate: z
      .string()
      .trim()
      .regex(/^\d{4}-\d{2}-\d{2}$/, 'runDate phải theo định dạng YYYY-MM-DD.'),
    score: z.coerce.number().finite().min(0).max(50000),
    maxCombo: z.coerce.number().finite().min(0).max(500).optional().default(0),
    clearTimeMs: z.coerce.number().finite().min(8000).max(3600000),
    loadoutSnapshot: z.object({}).passthrough().nullable().optional(),
  })
  .passthrough();

export const towerLeaderboardSubmitSchema = z
  .object({
    playerId: z.string().trim().min(2).max(64),
    playerName: z.string().trim().min(1).max(24),
    highestFloor: z.coerce.number().int().min(1).max(9999),
    heroLevel: z.coerce.number().int().min(1).max(999).optional().default(1),
    loadoutSnapshot: z.object({}).passthrough().nullable().optional(),
  })
  .passthrough();

export const pvpRegisterSchema = z
  .object({
    syncCode: syncCodeFlexibleSchema,
    playerName: z.string().trim().min(1).max(32),
    heroClass: z.string().trim().max(32).optional().default('duelist'),
    level: z.coerce.number().int().min(1).max(99),
    combatPower: z.coerce.number().finite().min(1).max(5000),
    snapshot: z.object({}).passthrough().optional().default({}),
  })
  .passthrough();

export const pvpOpponentsQuerySchema = z
  .object({
    syncCode: z.string().trim().max(32).optional(),
    rating: z.coerce.number().finite().min(0).max(10000).optional(),
  })
  .passthrough();

export const pvpResultSchema = z
  .object({
    syncCode: syncCodeFlexibleSchema,
    opponentCode: syncCodeFlexibleSchema,
    won: z.boolean(),
    turnsUsed: z.coerce.number().int().min(1).max(16),
  })
  .passthrough()
  .refine(
    (d) =>
      d.syncCode.toUpperCase().replace(/[^A-Z0-9_-]/g, '') !==
      d.opponentCode.toUpperCase().replace(/[^A-Z0-9_-]/g, ''),
    {
      message: 'Không thể tự thách đấu Bóng Ma của chính mình.',
      path: ['opponentCode'],
    }
  );

export const communityDungeonsQuerySchema = z
  .object({
    sort: z.string().trim().max(24).optional(),
    q: z.string().trim().max(80).optional(),
  })
  .passthrough();

export const communityDungeonWordSchema = z
  .object({
    word: z.string().trim().min(1).max(60),
    ipa: z.string().trim().max(48).optional().default(''),
    meaningVi: z.string().trim().min(1).max(160),
    options: z.array(z.string().trim().min(1).max(120)).length(4),
    correctIndex: z.coerce.number().int().min(0).max(3),
    exampleEn: z.string().trim().max(240).optional(),
    exampleVi: z.string().trim().max(240).optional(),
  })
  .passthrough();

export const communityDungeonCreateSchema = z
  .object({
    authorName: z.string().trim().min(1).max(32),
    dungeonTitle: z.string().trim().min(2).max(80),
    bossName: z.string().trim().min(2).max(80),
    difficulty: z.enum(['easy', 'medium', 'hard']),
    words: z.array(communityDungeonWordSchema).min(6).max(12),
  })
  .passthrough();

export const entityIdParamSchema = z.object({
  id: z.string().trim().min(1, 'Mã đối tượng (id) không hợp lệ.').max(64),
});

export const communityActionSchema = z
  .object({
    type: z.enum(['like', 'play']),
  })
  .passthrough();

export const globalRaidAttackSchema = z
  .object({
    playerName: z.string().trim().min(1).max(32),
    syncCode: syncCodeFlexibleSchema,
    damageDealt: z.coerce.number().finite().min(1).max(15000),
  })
  .passthrough();

export const guildsListQuerySchema = z
  .object({
    q: z.string().trim().max(80).optional(),
  })
  .passthrough();

export const guildMeQuerySchema = z
  .object({
    syncCode: syncCodeFlexibleSchema,
  })
  .passthrough();

export const guildCreateSchema = z
  .object({
    syncCode: syncCodeFlexibleSchema,
    playerName: z.string().trim().min(1).max(32),
    heroClass: z.string().trim().max(32).optional().default('duelist'),
    level: z.coerce.number().finite().min(1).max(99).optional().default(1),
    name: z.string().trim().min(3).max(32),
    motto: z.string().trim().max(80).optional().default(''),
    emblem: z.string().trim().max(32).optional().default('shield'),
  })
  .passthrough();

export const guildJoinSchema = z
  .object({
    syncCode: syncCodeFlexibleSchema,
    playerName: z.string().trim().min(1).max(32),
    heroClass: z.string().trim().max(32).optional().default('duelist'),
    level: z.coerce.number().finite().min(1).max(99).optional().default(1),
    inviteCode: z
      .string()
      .trim()
      .transform((v) => v.toUpperCase().replace(/[^A-Z0-9]/g, ''))
      .refine((v) => v.length === 6, {
        message: 'Mã mời Bang Hội phải gồm đúng 6 ký tự.',
      }),
  })
  .passthrough();

export const guildLeaveSchema = z
  .object({
    syncCode: syncCodeFlexibleSchema,
  })
  .passthrough();

export const guildContributeSchema = z
  .object({
    syncCode: syncCodeFlexibleSchema,
    points: z.coerce.number().int().min(1).max(100).optional(),
    isCheckin: z.boolean().optional().default(false),
  })
  .passthrough()
  .refine((d) => Boolean(d.isCheckin) || d.points !== undefined, {
    message: 'Cần cung cấp điểm cống hiến (points) từ 1 đến 100.',
    path: ['points'],
  });

export const guildIdParamSchema = z.object({
  guildId: z
    .string()
    .trim()
    .min(1, 'Mã Bang Hội (guildId) không hợp lệ.')
    .max(64),
});

export const guildVaultDonateSchema = z
  .object({
    syncCode: syncCodeFlexibleSchema,
    playerName: z.string().trim().min(1).max(32),
    item: z
      .object({
        id: z.string().trim().min(1).max(80),
        nameVi: z.string().trim().min(1).max(80),
        slot: z.enum(['weapon', 'helm', 'armor', 'relic']),
      })
      .passthrough(),
  })
  .passthrough();

export const guildVaultBorrowSchema = z
  .object({
    syncCode: syncCodeFlexibleSchema,
    playerName: z.string().trim().min(1).max(32),
    vaultItemId: z.string().trim().min(1).max(64),
  })
  .passthrough();

export const guildVaultReturnSchema = z
  .object({
    syncCode: syncCodeFlexibleSchema,
    vaultItemId: z.string().trim().min(1).max(64),
  })
  .passthrough();

export const guildRaidAttackSchema = z
  .object({
    syncCode: syncCodeFlexibleSchema,
    playerName: z.string().trim().min(1).max(32),
    damageDealt: z.coerce.number().finite().min(1).max(12000),
  })
  .passthrough();

export const communityStoriesQuerySchema = z
  .object({
    sort: z.string().trim().max(24).optional(),
    cefr: z.string().trim().max(24).optional(),
    q: z.string().trim().max(80).optional(),
  })
  .passthrough();

export const communityStoryCreateSchema = z
  .object({
    authorCode: syncCodeFlexibleSchema,
    authorName: z.string().trim().min(1).max(32),
    titleVi: z.string().trim().min(4).max(60),
    cefrLevel: z.string().trim().max(24).optional().default('A2-B1'),
    bossName: z.string().trim().min(2).max(60),
    frames: z
      .array(
        z
          .object({
            speaker: z.string().trim().min(1).max(48),
            speakerRole: z.enum(['narrator', 'hero', 'boss']).optional(),
            textEn: z.string().trim().min(1).max(260),
            textVi: z.string().trim().min(1).max(260),
          })
          .passthrough()
      )
      .min(2)
      .max(5),
    questions: z
      .array(
        z
          .object({
            word: z.string().trim().min(1).max(60),
            meaningVi: z.string().trim().min(1).max(140),
            options: z.array(z.string().trim().min(1).max(120)).length(4),
            correctIndex: z.coerce.number().int().min(0).max(3),
            exampleEn: z.string().trim().max(220).optional(),
          })
          .passthrough()
      )
      .min(5)
      .max(8),
  })
  .passthrough();

// ============================================================================
// 4. ĐẤU TRƯỜNG LỚP HỌC (CLASSROOM ARENA - ĐỢT 31)
// ============================================================================

export const CLASSROOM_ROOM_CODE_PATTERN = /^[1-9]\d{5}$/;

export const classroomRoomCodeParamSchema = z.object({
  roomCode: z
    .string()
    .transform((val) => val.trim().replace(/[\s-]+/g, ''))
    .refine((val) => CLASSROOM_ROOM_CODE_PATTERN.test(val), {
      message:
        'Mã phòng lớp học (roomCode) phải gồm đúng 6 chữ số (100000–999999).',
    }),
});

export const classroomKnightClassSchema = z.enum([
  'duelist',
  'arcanist',
  'scholar',
]);

export const classroomQuestionSchema = z
  .object({
    id: z.string().trim().max(80).optional(),
    prompt: z
      .string()
      .trim()
      .min(1, 'Nội dung câu hỏi (prompt) không được để trống.')
      .max(600, 'Nội dung câu hỏi (prompt) tối đa 600 ký tự.'),
    options: z
      .array(
        z
          .string()
          .trim()
          .min(1, 'Phương án trả lời không được để trống.')
          .max(300, 'Phương án trả lời tối đa 300 ký tự.')
      )
      .length(4, 'Mỗi câu hỏi phải có đúng 4 phương án A/B/C/D.'),
    correctIndex: z.coerce.number().int().min(0).max(3),
    explanation: z.string().trim().max(500).optional(),
    skillTag: z.string().trim().max(40).optional(),
    focusWord: z.string().trim().max(100).optional(),
  })
  .passthrough();

export const classroomCreateSessionSchema = z
  .object({
    source: z
      .enum([
        'preset',
        'custom_text',
        'questions',
        'shared_dungeon',
        'captured_words',
      ])
      .optional(),
    presetId: z
      .enum([
        'cefr_a1_a2',
        'cefr_a2_b1',
        'cefr_b1_b2',
        'it_english',
        'ja-jlpt',
        'zh-hsk',
      ])
      .optional()
      .default('cefr_a2_b1'),
    title: z.string().trim().min(1).max(120).optional(),
    bossName: z.string().trim().min(1).max(100).optional(),
    bossArchetype: z
      .string()
      .trim()
      .min(1)
      .max(40)
      .optional()
      .default('obsidian_dragon'),
    customText: z.string().trim().max(12_000).optional(),
    questions: z.array(classroomQuestionSchema).min(1).max(50).optional(),
    sharedDungeonCode: z.string().trim().max(16).optional(),
    capturedSyncCode: z.string().trim().max(16).optional(),
    expectedStudents: z.coerce.number().int().min(1).max(500).optional().default(20),
    timeLimitSec: z.coerce.number().int().min(5).max(120).optional().default(20),
    uiLanguage: uiLanguageSchema.optional().default('vi'),
  })
  .passthrough()
  .superRefine((data, ctx) => {
    if (data.source === 'custom_text' && !data.customText?.trim()) {
      ctx.addIssue({
        code: 'custom',
        path: ['customText'],
        message: 'Vui lòng dán danh sách câu hỏi hoặc từ vựng (customText).',
      });
    }
    if (
      data.source === 'questions' &&
      (!data.questions || data.questions.length === 0)
    ) {
      ctx.addIssue({
        code: 'custom',
        path: ['questions'],
        message: 'Danh sách câu hỏi (questions) phải có ít nhất 1 câu.',
      });
    }
    if (data.source === 'shared_dungeon' && !data.sharedDungeonCode?.trim()) {
      ctx.addIssue({
        code: 'custom',
        path: ['sharedDungeonCode'],
        message: 'Vui lòng nhập mã Hầm Ngục Chia Sẻ 6 ký tự.',
      });
    }
    if (data.source === 'captured_words' && !data.capturedSyncCode?.trim()) {
      ctx.addIssue({
        code: 'custom',
        path: ['capturedSyncCode'],
        message: 'Vui lòng nhập mã đồng bộ Từ Bắt Trên Web 6 ký tự.',
      });
    }
  });

export const classroomUpdateStateSchema = z
  .object({
    hostToken: z
      .string()
      .trim()
      .min(1, 'Thiếu mã xác thực chủ phòng (hostToken).')
      .max(128, 'Mã chủ phòng (hostToken) không hợp lệ.'),
    action: z.enum(['start', 'reveal', 'next', 'finish']),
  })
  .passthrough();

export const classroomSubmitAnswerSchema = z
  .object({
    studentId: z
      .string()
      .trim()
      .min(2, 'Mã định danh học viên (studentId) phải có ít nhất 2 ký tự.')
      .max(80, 'Mã định danh học viên (studentId) tối đa 80 ký tự.'),
    studentName: z
      .string()
      .trim()
      .min(1, 'Tên hiển thị học viên (studentName) không được để trống.')
      .max(40, 'Tên hiển thị học viên (studentName) tối đa 40 ký tự.'),
    knightClass: classroomKnightClassSchema.optional().default('duelist'),
    questionIndex: z.coerce.number().int().min(0).max(99),
    chosenIndex: z.coerce.number().int().min(0).max(3),
    responseMs: z.coerce
      .number()
      .int()
      .min(0)
      .max(300_000)
      .optional()
      .default(5000),
  })
  .passthrough();
