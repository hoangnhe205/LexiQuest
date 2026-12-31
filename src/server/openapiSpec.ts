export interface OpenApiSpecDocument {
  openapi: '3.0.3';
  info: {
    title: string;
    version: string;
    description: string;
    contact?: {
      name: string;
      url?: string;
    };
  };
  servers: Array<{
    url: string;
    description: string;
  }>;
  tags: Array<{
    name: string;
    description: string;
  }>;
  paths: Record<string, Record<string, unknown>>;
  components: {
    schemas: Record<string, unknown>;
  };
}

export const SWAGGER_DARK_THEME_CSS = `
  html, body {
    background-color: #0f172a !important;
    color: #e2e8f0 !important;
  }
  .swagger-ui {
    color: #e2e8f0 !important;
    font-family: ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
  }
  .swagger-ui .topbar {
    display: none !important;
  }
  .swagger-ui .information-container,
  .swagger-ui .scheme-container {
    background: #1e293b !important;
    border-bottom: 1px solid #334155 !important;
    box-shadow: none !important;
    margin-bottom: 16px;
  }
  .swagger-ui .info .title,
  .swagger-ui .info h1,
  .swagger-ui .info h2,
  .swagger-ui .info h3,
  .swagger-ui .info p,
  .swagger-ui .info li,
  .swagger-ui .opblock-tag,
  .swagger-ui .opblock .opblock-summary-operation-id,
  .swagger-ui .opblock .opblock-summary-path,
  .swagger-ui .opblock .opblock-summary-description,
  .swagger-ui .opblock-section-header h4,
  .swagger-ui table thead tr th,
  .swagger-ui table tbody tr td,
  .swagger-ui .parameter__name,
  .swagger-ui .parameter__type,
  .swagger-ui .response-col_status,
  .swagger-ui .response-col_description,
  .swagger-ui .model-title,
  .swagger-ui .model,
  .swagger-ui label {
    color: #e2e8f0 !important;
  }
  .swagger-ui .opblock-tag {
    border-bottom: 1px solid #334155 !important;
  }
  .swagger-ui .opblock {
    background: #1e293b !important;
    border-color: #334155 !important;
  }
  .swagger-ui .opblock .opblock-section-header {
    background: #0f172a !important;
    border-bottom: 1px solid #334155 !important;
  }
  .swagger-ui .opblock-body pre.microlight,
  .swagger-ui textarea,
  .swagger-ui input[type="text"],
  .swagger-ui input[type="number"],
  .swagger-ui select {
    background: #0f172a !important;
    color: #f8fafc !important;
    border: 1px solid #475569 !important;
  }
  .swagger-ui .btn {
    color: #f8fafc !important;
    border-color: #475569 !important;
    background: #1e293b !important;
  }
  .swagger-ui .btn.execute {
    background: #0284c7 !important;
    border-color: #38bdf8 !important;
  }
  .swagger-ui section.models {
    background: #1e293b !important;
    border: 1px solid #334155 !important;
  }
  .swagger-ui section.models .model-container {
    background: #0f172a !important;
  }
`;

function jsonContent(schemaRefOrDef: Record<string, unknown>, example?: unknown) {
  return {
    'application/json': {
      schema: schemaRefOrDef,
      ...(example !== undefined ? { example } : {}),
    },
  };
}

function errorResponses(options?: { notFound?: boolean; rateLimit?: boolean }) {
  const res: Record<string, unknown> = {
    '400': {
      description: 'Dữ liệu đầu vào không hợp lệ (Zod validation hoặc JSON sai cú pháp)',
      content: jsonContent({
        $ref: '#/components/schemas/ValidationErrorResponse',
      }),
    },
  };
  if (options?.notFound) {
    res['404'] = {
      description: 'Không tìm thấy tài nguyên yêu cầu',
      content: jsonContent({ $ref: '#/components/schemas/ErrorResponse' }),
    };
  }
  if (options?.rateLimit) {
    res['429'] = {
      description: 'Vượt quá giới hạn tần suất gọi API (Rate Limit)',
      content: jsonContent({ $ref: '#/components/schemas/ErrorResponse' }),
    };
  }
  return res;
}

/**
 * Sinh tài liệu đặc tả OpenAPI 3.0.3 đầy đủ cho toàn bộ backend LexiQuest.
 */
export function buildOpenApiSpec(baseUrl?: string): OpenApiSpecDocument {
  const servers: Array<{ url: string; description: string }> = [];
  const seenUrls = new Set<string>();

  const pushServer = (url: string, description: string) => {
    const clean = url.trim();
    if (!clean || seenUrls.has(clean)) return;
    seenUrls.add(clean);
    servers.push({ url: clean, description });
  };

  if (baseUrl) {
    pushServer(baseUrl, 'Current Server');
  }
  pushServer('/', 'Current Origin (Relative)');
  pushServer('https://lexiquest-1.onrender.com', 'Production (Render)');
  pushServer('http://localhost:3000', 'Local Development');

  return {
    openapi: '3.0.3',
    info: {
      title: 'LexiQuest Backend API',
      version: '2.0.0',
      description:
        'Hệ thống Backend REST API cho game RPG Pixel học tiếng Anh 4 kỹ năng LexiQuest: chấm viết & đối thoại AI (Google Gemini), Text-to-Speech có LRU Cache, Vision OCR & Shadowing Coach, Hầm Ngục từ tài liệu thật & chia sẻ mã 6 ký tự, Cloud Save đa thiết bị, Daily Dungeon, Tháp Vô Tận, Async PvP, Bang Hội Học Tập (Vault/Raid) và Global World Boss.',
      contact: {
        name: 'LexiQuest',
        url: 'https://lexiquest-1.onrender.com',
      },
    },
    servers,
    tags: [
      {
        name: 'System',
        description: 'Kiểm tra sức khỏe dịch vụ và đặc tả OpenAPI',
      },
      {
        name: 'AI & Learning',
        description:
          'Chấm viết CEFR, phát âm TTS, OCR ảnh sách, Hầm Ngục tài liệu thật, Post-Battle Coach, Đấu Khẩu & Quán Trọ AI, Shadowing Coach',
      },
      {
        name: 'Shared Dungeons',
        description:
          'Chia sẻ Hầm Ngục tài liệu thật bằng mã 6 ký tự và bảng xếp hạng bạn bè',
      },
      {
        name: 'Cloud Save',
        description: 'Đồng bộ dữ liệu nhân vật đa thiết bị qua Supabase',
      },
      {
        name: 'Endgame & Leaderboard',
        description: 'Daily Dungeon theo seed UTC+7 và Bảng Xếp Hạng Tháp Vô Tận',
      },
      {
        name: 'Community & Multiplayer',
        description:
          'Async PvP Bóng Ma, Chợ Hầm Ngục Cộng Đồng, Cốt Truyện Cộng Đồng, Global Raid và Bang Hội Học Tập (Vault & Raid)',
      },
      {
        name: 'Classroom Arena',
        description:
          'Chế Độ Đấu Trường Lớp Học thời gian thực (Kahoot RPG): tạo phòng mã 6 chữ số, điều phối câu hỏi, nộp đáp án idempotent diệt Boss chung và xuất báo cáo học tập',
      },
    ],
    paths: {
      '/health': {
        get: {
          tags: ['System'],
          summary: 'Health check cho Render, UptimeRobot & Supabase Keep-Alive (?db=1)',
          parameters: [
            {
              name: 'db',
              in: 'query',
              required: false,
              description: 'Truyền db=1 để chạy ping nhẹ giữ Supabase Free không pause (cooldown 10 phút).',
              schema: { type: 'string', enum: ['1', 'true'] },
            },
            {
              name: 'force',
              in: 'query',
              required: false,
              description: 'Truyền force=1 cùng db=1 để bỏ qua cooldown 10 phút.',
              schema: { type: 'string', enum: ['1', 'true'] },
            },
          ],
          responses: {
            '200': {
              description: 'Máy chủ đang hoạt động bình thường (kèm trạng thái database nếu có ?db=1)',
              content: jsonContent({
                $ref: '#/components/schemas/HealthResponse',
              }),
            },
          },
        },
      },
      '/api/health/keepalive': {
        get: {
          tags: ['System'],
          summary: 'Ping nhẹ Supabase Free chống pause (head: true, count: exact, cooldown 10 phút)',
          parameters: [
            {
              name: 'force',
              in: 'query',
              required: false,
              description: 'Truyền force=1 để bỏ qua cooldown 10 phút.',
              schema: { type: 'string', enum: ['1', 'true'] },
            },
          ],
          responses: {
            '200': {
              description: 'Trả về trạng thái máy chủ và kết quả kiểm tra kết nối Supabase',
              content: jsonContent({
                $ref: '#/components/schemas/HealthResponse',
              }),
            },
          },
        },
      },
      '/api/health': {
        get: {
          tags: ['System'],
          summary: 'API Health check rút gọn',
          responses: {
            '200': {
              description: 'Trả về status ok',
              content: jsonContent(
                {
                  type: 'object',
                  properties: { status: { type: 'string', example: 'ok' } },
                },
                { status: 'ok' }
              ),
            },
          },
        },
      },
      '/api/openapi.json': {
        get: {
          tags: ['System'],
          summary: 'Lấy tài liệu đặc tả OpenAPI 3.0.3 dạng JSON',
          responses: {
            '200': {
              description: 'JSON OpenAPI 3.0.3 specification',
              content: jsonContent({ type: 'object' }),
            },
          },
        },
      },

      // === AI & Learning ===
      '/api/writing/evaluate': {
        post: {
          tags: ['AI & Learning'],
          summary: 'Chấm điểm câu viết tiếng Anh (CEFR & Trọng Kích)',
          requestBody: {
            required: true,
            content: jsonContent(
              { $ref: '#/components/schemas/WritingEvaluateRequest' },
              {
                sentence:
                  'We should deploy an idempotent API endpoint to prevent duplicate transactions.',
                promptContext: 'Write a sentence about reliable backend APIs.',
                targetKeywords: ['deploy', 'idempotent'],
                cefrLevel: 'B1',
                monsterName: 'Malakor',
              }
            ),
          },
          responses: {
            '200': {
              description: 'Kết quả chấm câu chi tiết',
              content: jsonContent({
                $ref: '#/components/schemas/WritingEvaluateResponse',
              }),
            },
            ...errorResponses({ rateLimit: true }),
          },
        },
      },
      '/api/combat/evaluate-writing': {
        post: {
          tags: ['AI & Learning'],
          summary: 'Alias chấm câu Trọng Kích trong chiến đấu',
          requestBody: {
            required: true,
            content: jsonContent(
              { $ref: '#/components/schemas/WritingEvaluateRequest' },
              {
                sentence: 'I practice English every morning to improve my fluency.',
                promptContext: 'Write about your English learning routine.',
                targetKeywords: ['practice', 'fluency'],
                cefrLevel: 'A2',
                monsterName: 'Slime Cổ Ngữ',
              }
            ),
          },
          responses: {
            '200': {
              description: 'Kết quả chấm câu chiến đấu',
              content: jsonContent({
                $ref: '#/components/schemas/WritingEvaluateResponse',
              }),
            },
            ...errorResponses({ rateLimit: true }),
          },
        },
      },
      '/api/audio/tts': {
        post: {
          tags: ['AI & Learning'],
          summary: 'Tổng hợp giọng đọc đa ngôn ngữ EN / JA / ZH (Gemini TTS + LRU Cache)',
          requestBody: {
            required: true,
            content: jsonContent(
              { $ref: '#/components/schemas/TtsRequest' },
              {
                text: 'Distributed caching minimizes network latency.',
                voiceName: 'Kore',
                lang: 'en-US',
              }
            ),
          },
          responses: {
            '200': {
              description: 'Trả về audioBase64 WAV hoặc binary WAV',
              content: jsonContent({
                type: 'object',
                properties: {
                  audioBase64: { type: 'string' },
                  mimeType: { type: 'string', example: 'audio/wav' },
                  cached: { type: 'boolean' },
                },
              }),
            },
            ...errorResponses({ rateLimit: true }),
          },
        },
      },
      '/api/quest/generate-farm': {
        post: {
          tags: ['AI & Learning'],
          summary: 'Sinh quái vật Farm thích ứng theo từ hay sai',
          requestBody: {
            required: true,
            content: jsonContent(
              {
                type: 'object',
                properties: {
                  chapterId: { type: 'string' },
                  cefrLevel: { type: 'string' },
                  chapterTheme: { type: 'string' },
                  weakWords: { type: 'array', items: { type: 'string' } },
                },
              },
              {
                chapterId: 'clockwork',
                cefrLevel: 'A2-B1',
                chapterTheme: 'Workplace & Technology',
                weakWords: ['latency', 'deadline'],
              }
            ),
          },
          responses: {
            '200': { description: 'Dữ liệu quái Farm AI', content: jsonContent({ type: 'object' }) },
            ...errorResponses({ rateLimit: true }),
          },
        },
      },
      '/api/ai/custom-dungeon': {
        post: {
          tags: ['AI & Learning'],
          summary: 'Sinh Hầm Ngục 5 ải từ chủ đề hoặc danh sách từ vựng',
          requestBody: {
            required: true,
            content: jsonContent(
              {
                type: 'object',
                properties: {
                  topic: { type: 'string' },
                  vocabList: { type: 'array', items: { type: 'string' } },
                  cefrLevel: { type: 'string' },
                },
              },
              {
                topic: 'Backend Engineering',
                vocabList: ['throughput', 'latency', 'cache'],
                cefrLevel: 'B1',
              }
            ),
          },
          responses: {
            '200': { description: 'Hầm ngục 5 ải', content: jsonContent({ type: 'object' }) },
            ...errorResponses({ rateLimit: true }),
          },
        },
      },
      '/api/ai/grammar-doctor': {
        post: {
          tags: ['AI & Learning'],
          summary: 'Bác Sĩ Ngữ Pháp AI chẩn đoán lỗi sai và sinh 3 bài luyện nhanh',
          requestBody: {
            required: true,
            content: jsonContent(
              {
                type: 'object',
                properties: {
                  writingHistory: { type: 'array', items: { type: 'object' } },
                  weakWords: { type: 'array', items: { type: 'string' } },
                  skillSummary: { type: 'object' },
                },
              },
              {
                writingHistory: [
                  {
                    sentence: 'I ready to do more challenge.',
                    correctedSentence: 'I am ready to take on more challenges.',
                    score: 58,
                  },
                ],
                weakWords: ['challenge', 'overcome'],
                skillSummary: { reading: 82, writing: 64 },
              }
            ),
          },
          responses: {
            '200': { description: 'Phác đồ ôn tập ngữ pháp', content: jsonContent({ type: 'object' }) },
            ...errorResponses({ rateLimit: true }),
          },
        },
      },
      '/api/ai/tavern-chat': {
        post: {
          tags: ['AI & Learning'],
          summary: 'Đối thoại mặc cả / nhận nhiệm vụ với NPC Quán Rượu',
          requestBody: {
            required: true,
            content: jsonContent(
              {
                type: 'object',
                required: ['message'],
                properties: {
                  npcId: { type: 'string', enum: ['merchant', 'blacksmith'] },
                  message: { type: 'string' },
                  history: { type: 'array', items: { type: 'object' } },
                  currentDiscount: { type: 'integer' },
                  turnCount: { type: 'integer' },
                },
              },
              {
                npcId: 'merchant',
                message: 'Could you give me a 15% discount if I buy two scrolls today?',
                history: [],
                currentDiscount: 0,
                turnCount: 1,
              }
            ),
          },
          responses: {
            '200': { description: 'Phản hồi NPC', content: jsonContent({ type: 'object' }) },
            ...errorResponses({ rateLimit: true }),
          },
        },
      },
      '/api/ai/scan-vocab-image': {
        post: {
          tags: ['AI & Learning'],
          summary: 'Quét ảnh tài liệu trích xuất tối đa 20 từ vựng tiếng Anh',
          requestBody: {
            required: true,
            content: jsonContent(
              { $ref: '#/components/schemas/DungeonFromImageRequest' },
              {
                imageBase64: 'A'.repeat(120),
                mimeType: 'image/jpeg',
              }
            ),
          },
          responses: {
            '200': { description: 'Danh sách từ vựng trích xuất', content: jsonContent({ type: 'object' }) },
            ...errorResponses({ rateLimit: true }),
          },
        },
      },
      '/api/ai/define-word': {
        post: {
          tags: ['AI & Learning'],
          summary: 'Tra nghĩa, phiên âm IPA và ví dụ từ tiếng Anh theo ngữ cảnh',
          requestBody: {
            required: true,
            content: jsonContent(
              {
                type: 'object',
                required: ['word'],
                properties: {
                  word: { type: 'string' },
                  contextSentence: { type: 'string' },
                },
              },
              {
                word: 'idempotent',
                contextSentence: 'An idempotent endpoint processes retries safely.',
              }
            ),
          },
          responses: {
            '200': { description: 'Thông tin từ điển theo ngữ cảnh', content: jsonContent({ type: 'object' }) },
            ...errorResponses({ rateLimit: true }),
          },
        },
      },
      '/api/dungeon/generate': {
        post: {
          tags: ['AI & Learning'],
          summary: 'Sinh Hầm Ngục AI theo chủ đề hoặc đoạn văn bản',
          requestBody: {
            required: true,
            content: jsonContent(
              { $ref: '#/components/schemas/CustomDungeonGenerateRequest' },
              {
                mode: 'topic',
                input: 'Cloud Architecture & Microservices',
                difficulty: 'medium',
                wordCount: 8,
              }
            ),
          },
          responses: {
            '200': { description: 'Bộ từ vựng & Boss Hầm Ngục', content: jsonContent({ type: 'object' }) },
            ...errorResponses({ rateLimit: true }),
          },
        },
      },
      '/api/dungeon/generate-from-image': {
        post: {
          tags: ['AI & Learning'],
          summary: 'Gemini Vision OCR biến ảnh chụp sách/slide thành Hầm Ngục AI',
          requestBody: {
            required: true,
            content: jsonContent(
              { $ref: '#/components/schemas/DungeonFromImageRequest' },
              {
                imageBase64: 'A'.repeat(120),
                mimeType: 'image/png',
                difficulty: 'medium',
                focusNote: 'IELTS Vocabulary',
              }
            ),
          },
          responses: {
            '200': { description: 'Hầm Ngục OCR thành công', content: jsonContent({ type: 'object' }) },
            ...errorResponses({ rateLimit: true }),
          },
        },
      },
      '/api/doc-dungeon/generate': {
        post: {
          tags: ['AI & Learning'],
          summary: 'Sinh Hầm Ngục Boss từ tài liệu tiếng Anh thật (120..6000 ký tự)',
          requestBody: {
            required: true,
            content: jsonContent(
              { $ref: '#/components/schemas/DocDungeonGenerateRequest' },
              {
                sourceText:
                  'Modern cloud services rely on rate limiting and idempotency keys to protect public REST APIs from traffic spikes and minimize network latency during peak hours.',
                difficulty: 'B1-B2',
                customTitle: 'Cloud API Fortress',
                uiLanguage: 'vi',
              }
            ),
          },
          responses: {
            '200': { description: 'Hầm Ngục tài liệu thật', content: jsonContent({ type: 'object' }) },
            ...errorResponses({ rateLimit: true }),
          },
        },
      },
      '/api/battle/review-mistakes': {
        post: {
          tags: ['AI & Learning'],
          summary: 'Post-Battle Mistake Coach phân tích lỗi sai sau trận',
          requestBody: {
            required: true,
            content: jsonContent(
              { $ref: '#/components/schemas/BattleReviewMistakesRequest' },
              {
                mistakes: [
                  {
                    prompt: 'What does latency mean in networking?',
                    focusWord: 'latency',
                    userAnswer: 'storage capacity',
                    correctAnswer: 'network delay',
                    skillType: 'reading',
                  },
                ],
                stageName: 'Cloud API Fortress',
                outcome: 'victory',
                uiLanguage: 'vi',
              }
            ),
          },
          responses: {
            '200': { description: 'Phân tích và mẹo ghi nhớ sau trận', content: jsonContent({ type: 'object' }) },
            ...errorResponses({ rateLimit: true }),
          },
        },
      },
      '/api/battle/explain-mistake': {
        post: {
          tags: ['AI & Learning'],
          summary:
            'AI Giải Thích Tại Sao? đa ngôn ngữ EN / JA / ZH ngay trong trận (LRU Cache 200 mục + Local Fallback an toàn)',
          requestBody: {
            required: true,
            content: jsonContent(
              { $ref: '#/components/schemas/ExplainMistakeRequest' },
              {
                questionPrompt:
                  'Choose the best word to complete: "The distributed cache remained ___ during the traffic spike."',
                chosenAnswer: 'resilience',
                correctAnswer: 'resilient',
                skillType: 'grammar',
                contextSentence:
                  'The distributed cache remained resilient during the traffic spike.',
                uiLanguage: 'vi',
                targetLanguage: 'en',
              }
            ),
          },
          responses: {
            '200': {
              description:
                'Phân tích chi tiết vì sao sai, quy tắc cốt lõi, mẹo phân biệt và 2 ví dụ thực tế',
              headers: {
                'X-Explain-Cache': {
                  description: 'Trạng thái bộ nhớ đệm LRU (HIT hoặc MISS)',
                  schema: { type: 'string', enum: ['HIT', 'MISS'] },
                },
              },
              content: jsonContent({
                $ref: '#/components/schemas/ExplainMistakeResponse',
              }),
            },
            ...errorResponses({ rateLimit: true }),
          },
        },
      },
      '/api/roleplay/turn': {
        post: {
          tags: ['AI & Learning'],
          summary: 'Xử lý 1 lượt Đấu Khẩu Nhập Vai (Roleplay Duel) hoặc Quán Trọ AI',
          requestBody: {
            required: true,
            content: jsonContent(
              { $ref: '#/components/schemas/RoleplayTurnRequest' },
              {
                scenarioId: 'tech_internship_interview',
                turnNumber: 1,
                maxTurns: 4,
                userMessage:
                  'I isolated the bug using unit tests and rolled back the faulty query.',
                history: [],
                uiLanguage: 'vi',
              }
            ),
          },
          responses: {
            '200': { description: 'Phản hồi NPC, điểm rubric & sát thương', content: jsonContent({ type: 'object' }) },
            ...errorResponses({ rateLimit: true }),
          },
        },
      },
      '/api/pronunciation/analyze': {
        post: {
          tags: ['AI & Learning'],
          summary: 'AI Shadowing & Pronunciation Coach chấm phát âm từ bản ghi âm',
          requestBody: {
            required: true,
            content: jsonContent(
              {
                type: 'object',
                required: ['targetSentence', 'audioBase64'],
                properties: {
                  targetSentence: { type: 'string' },
                  audioBase64: { type: 'string' },
                  mimeType: { type: 'string', enum: ['audio/webm', 'audio/mp4', 'audio/ogg', 'audio/wav'] },
                  focusCategory: { type: 'string', enum: ['ending_sounds', 'word_stress', 'intonation'] },
                },
              },
              {
                targetSentence: 'She works with scalable microservices every day.',
                audioBase64: 'A'.repeat(120),
                mimeType: 'audio/webm',
                focusCategory: 'ending_sounds',
              }
            ),
          },
          responses: {
            '200': { description: 'Điểm phát âm & gợi ý chỉnh âm', content: jsonContent({ type: 'object' }) },
            ...errorResponses({ rateLimit: true }),
          },
        },
      },

      // === Shared Dungeons ===
      '/api/doc-dungeon/share': {
        post: {
          tags: ['Shared Dungeons'],
          summary: 'Chia sẻ Hầm Ngục tài liệu thật và nhận mã 6 ký tự',
          requestBody: {
            required: true,
            content: jsonContent(
              { $ref: '#/components/schemas/ShareDungeonRequest' },
              {
                dungeon: {
                  dungeonTitleVi: 'Pháo Đài Kiến Trúc Cloud API',
                  bossNameVi: 'Chúa Tể Rate Limiter',
                  bossArchetype: 'clockwork',
                  summaryVi: 'Ôn tập từ vựng API và hiệu năng hệ thống.',
                  difficulty: 'B1-B2',
                  keyTerms: [
                    { word: 'idempotent', meaningVi: 'bất biến khi lặp lại' },
                  ],
                  questions: [
                    {
                      prompt: 'What does an idempotent endpoint guarantee?',
                      meaningVi: 'bất biến khi gọi lại',
                      focusWord: 'idempotent',
                      options: [
                        'Processed only once',
                        'Higher latency',
                        'Manual restart',
                        'No authentication',
                      ],
                      correctIndex: 0,
                      explanationVi: 'Idempotent đảm bảo giao dịch chỉ xử lý một lần.',
                    },
                  ],
                },
                uiLanguage: 'vi',
                authorName: 'Scholar',
              }
            ),
          },
          responses: {
            '200': {
              description: 'Tạo mã chia sẻ thành công',
              content: jsonContent({
                type: 'object',
                properties: {
                  code: { type: 'string', example: 'K7M9P2' },
                  sharePath: { type: 'string', example: '/?dungeon=K7M9P2' },
                  storage: { type: 'string', enum: ['supabase', 'memory'] },
                },
              }),
            },
            ...errorResponses({ rateLimit: true }),
          },
        },
      },
      '/api/doc-dungeon/share/{code}': {
        get: {
          tags: ['Shared Dungeons'],
          summary: 'Tải Hầm Ngục được chia sẻ theo mã 6 ký tự',
          parameters: [
            {
              name: 'code',
              in: 'path',
              required: true,
              schema: { type: 'string', example: 'K7M9P2' },
            },
          ],
          responses: {
            '200': { description: 'Thông tin Hầm Ngục & BXH mini', content: jsonContent({ type: 'object' }) },
            ...errorResponses({ notFound: true, rateLimit: true }),
          },
        },
      },
      '/api/doc-dungeon/share/{code}/score': {
        post: {
          tags: ['Shared Dungeons'],
          summary: 'Nộp điểm hoàn thành Hầm Ngục chia sẻ lên Top 5 của mã',
          parameters: [
            {
              name: 'code',
              in: 'path',
              required: true,
              schema: { type: 'string', example: 'K7M9P2' },
            },
          ],
          requestBody: {
            required: true,
            content: jsonContent(
              { $ref: '#/components/schemas/ShareDungeonScoreRequest' },
              {
                playerName: 'HiepSiLexi',
                score: 1850,
                accuracy: 92,
              }
            ),
          },
          responses: {
            '200': { description: 'Bảng xếp hạng Top 5 đã cập nhật', content: jsonContent({ type: 'object' }) },
            ...errorResponses({ notFound: true, rateLimit: true }),
          },
        },
      },

      // === Cloud Save ===
      '/api/cloud-save/push': {
        post: {
          tags: ['Cloud Save'],
          summary: 'Đẩy dữ liệu nhân vật lên Supabase (tự sinh hoặc dùng mã 6 ký tự)',
          requestBody: {
            required: true,
            content: jsonContent(
              { $ref: '#/components/schemas/CloudSavePushRequest' },
              {
                syncCode: 'K7M9P2',
                playerName: 'HiepSiLexi',
                heroState: {
                  level: 5,
                  gold: 420,
                  xp: 180,
                },
              }
            ),
          },
          responses: {
            '200': {
              description: 'Lưu thành công',
              content: jsonContent({
                type: 'object',
                properties: {
                  syncCode: { type: 'string', example: 'K7M9P2' },
                  updatedAt: { type: 'string', format: 'date-time' },
                },
              }),
            },
            ...errorResponses(),
          },
        },
      },
      '/api/cloud-save/{code}': {
        get: {
          tags: ['Cloud Save'],
          summary: 'Tải dữ liệu nhân vật từ Cloud Save theo mã 6 ký tự',
          parameters: [
            {
              name: 'code',
              in: 'path',
              required: true,
              schema: { type: 'string', example: 'K7M9P2' },
            },
          ],
          responses: {
            '200': { description: 'Trạng thái nhân vật từ Cloud', content: jsonContent({ type: 'object' }) },
            ...errorResponses({ notFound: true }),
          },
        },
      },
      '/api/captured-words': {
        post: {
          tags: ['Cloud Save'],
          summary:
            'Bắt từ vựng + câu ngữ cảnh từ Chrome Extension (tự loại bỏ trùng lặp pending theo syncCode)',
          requestBody: {
            required: true,
            content: jsonContent(
              { $ref: '#/components/schemas/CapturedWordCreateRequest' },
              {
                syncCode: 'K7M9P2',
                word: 'idempotent',
                contextSentence:
                  'An idempotent API endpoint safely handles duplicate retry requests.',
                sourceUrl: 'https://developer.mozilla.org/en-US/docs/Glossary/Idempotent',
                sourceTitle: 'Idempotent - MDN Web Docs',
                meaningHint: 'bất biến khi lặp lại',
              }
            ),
          },
          responses: {
            '200': {
              description: 'Đã lưu từ vựng bắt trên web (hoặc gộp trùng pending)',
              content: jsonContent({
                type: 'object',
                required: ['ok', 'item', 'deduplicated', 'storage'],
                properties: {
                  ok: { type: 'boolean', example: true },
                  item: { $ref: '#/components/schemas/CapturedWordRecord' },
                  deduplicated: { type: 'boolean', example: false },
                  storage: { type: 'string', enum: ['supabase', 'memory'] },
                },
              }),
            },
            ...errorResponses({ rateLimit: true }),
          },
        },
      },
      '/api/captured-words/{syncCode}': {
        get: {
          tags: ['Cloud Save'],
          summary:
            'Lấy tối đa 50 từ mới nhất đang chờ diệt (pending) và tổng số từ đã thuần hóa theo syncCode',
          parameters: [
            {
              name: 'syncCode',
              in: 'path',
              required: true,
              schema: {
                type: 'string',
                pattern: '^[A-Z0-9]{6}$',
                example: 'K7M9P2',
              },
            },
          ],
          responses: {
            '200': {
              description: 'Danh sách từ bắt từ web của người chơi',
              content: jsonContent({
                type: 'object',
                required: [
                  'syncCode',
                  'words',
                  'pendingCount',
                  'masteredCount',
                  'storage',
                ],
                properties: {
                  syncCode: { type: 'string', example: 'K7M9P2' },
                  words: {
                    type: 'array',
                    items: { $ref: '#/components/schemas/CapturedWordRecord' },
                  },
                  pendingCount: { type: 'integer', example: 3 },
                  masteredCount: { type: 'integer', example: 12 },
                  storage: { type: 'string', enum: ['supabase', 'memory'] },
                },
              }),
            },
            ...errorResponses({ rateLimit: true }),
          },
        },
      },
      '/api/captured-words/{id}/master': {
        post: {
          tags: ['Cloud Save'],
          summary:
            'Đánh dấu từ vựng bắt từ web đã thuần hóa (mastered, kiểm tra khớp syncCode)',
          parameters: [
            {
              name: 'id',
              in: 'path',
              required: true,
              schema: { type: 'string', format: 'uuid' },
            },
          ],
          requestBody: {
            required: true,
            content: jsonContent(
              { $ref: '#/components/schemas/CapturedWordMasterRequest' },
              { syncCode: 'K7M9P2' }
            ),
          },
          responses: {
            '200': {
              description: 'Chuyển trạng thái sang mastered thành công',
              content: jsonContent({
                type: 'object',
                required: ['ok', 'item', 'storage'],
                properties: {
                  ok: { type: 'boolean', example: true },
                  item: { $ref: '#/components/schemas/CapturedWordRecord' },
                  storage: { type: 'string', enum: ['supabase', 'memory'] },
                },
              }),
            },
            '403': {
              description: 'syncCode không khớp với chủ sở hữu từ vựng',
              content: jsonContent({ $ref: '#/components/schemas/ErrorResponse' }),
            },
            ...errorResponses({ notFound: true, rateLimit: true }),
          },
        },
      },

      // === Endgame & Leaderboard ===
      '/api/daily-dungeon': {
        get: {
          tags: ['Endgame & Leaderboard'],
          summary: 'Lấy cấu hình Hầm Ngục Ngày (seed + modifier UTC+7) và Top 20',
          responses: {
            '200': { description: 'Cấu hình Hầm Ngục Ngày', content: jsonContent({ type: 'object' }) },
          },
        },
      },
      '/api/daily-dungeon/submit': {
        post: {
          tags: ['Endgame & Leaderboard'],
          summary: 'Nộp điểm Hầm Ngục Ngày (có kiểm duyệt Anti-Cheat)',
          requestBody: {
            required: true,
            content: jsonContent(
              { $ref: '#/components/schemas/DailyDungeonSubmitRequest' },
              {
                playerId: 'hero_abc12345',
                playerName: 'HiepSiLexi',
                runDate: '2026-12-13',
                score: 12400,
                maxCombo: 8,
                clearTimeMs: 36500,
                loadoutSnapshot: { heroLevel: 6 },
              }
            ),
          },
          responses: {
            '200': { description: 'Ghi nhận điểm thành công', content: jsonContent({ type: 'object' }) },
            ...errorResponses(),
          },
        },
      },
      '/api/leaderboard/tower': {
        get: {
          tags: ['Endgame & Leaderboard'],
          summary: 'Lấy Bảng Xếp Hạng Tháp Vô Tận tuần hiện tại',
          responses: {
            '200': { description: 'Top 20 leo Tháp Vô Tận', content: jsonContent({ type: 'object' }) },
          },
        },
        post: {
          tags: ['Endgame & Leaderboard'],
          summary: 'Cập nhật kỷ lục tầng cao nhất Tháp Vô Tận',
          requestBody: {
            required: true,
            content: jsonContent(
              { $ref: '#/components/schemas/TowerLeaderboardSubmitRequest' },
              {
                playerId: 'hero_abc12345',
                playerName: 'HiepSiLexi',
                highestFloor: 15,
                heroLevel: 10,
                loadoutSnapshot: { heroLevel: 10 },
              }
            ),
          },
          responses: {
            '200': { description: 'Cập nhật BXH Tháp thành công', content: jsonContent({ type: 'object' }) },
            ...errorResponses(),
          },
        },
      },

      // === Community & Multiplayer ===
      '/api/pvp/register': {
        post: {
          tags: ['Community & Multiplayer'],
          summary: 'Đăng ký hoặc cập nhật Bóng Ma Đấu Trường Async PvP',
          requestBody: {
            required: true,
            content: jsonContent(
              { $ref: '#/components/schemas/PvpRegisterRequest' },
              {
                syncCode: 'K7M9P2',
                playerName: 'HiepSiLexi',
                heroClass: 'duelist',
                level: 12,
                combatPower: 1450,
                snapshot: { atk: 120, maxHp: 580, def: 32 },
              }
            ),
          },
          responses: {
            '200': { description: 'Hồ sơ Bóng Ma PvP', content: jsonContent({ type: 'object' }) },
            ...errorResponses(),
          },
        },
      },
      '/api/pvp/opponents': {
        get: {
          tags: ['Community & Multiplayer'],
          summary: 'Tìm tối đa 6 đối thủ PvP gần Elo và BXH Top 15',
          parameters: [
            { name: 'syncCode', in: 'query', schema: { type: 'string', example: 'K7M9P2' } },
            { name: 'rating', in: 'query', schema: { type: 'integer', example: 1050 } },
          ],
          responses: {
            '200': { description: 'Danh sách đối thủ và BXH Elo', content: jsonContent({ type: 'object' }) },
            ...errorResponses(),
          },
        },
      },
      '/api/pvp/result': {
        post: {
          tags: ['Community & Multiplayer'],
          summary: 'Ghi nhận kết quả trận Async PvP và cập nhật Elo',
          requestBody: {
            required: true,
            content: jsonContent(
              { $ref: '#/components/schemas/PvpResultRequest' },
              {
                syncCode: 'K7M9P2',
                opponentCode: 'NPC_DUELIST_V1',
                won: true,
                turnsUsed: 6,
              }
            ),
          },
          responses: {
            '200': { description: 'Điểm Elo mới', content: jsonContent({ type: 'object' }) },
            ...errorResponses({ rateLimit: true }),
          },
        },
      },
      '/api/community-dungeons': {
        get: {
          tags: ['Community & Multiplayer'],
          summary: 'Lấy danh sách Hầm Ngục Cộng Đồng',
          parameters: [
            { name: 'sort', in: 'query', schema: { type: 'string', enum: ['likes', 'recent'] } },
            { name: 'q', in: 'query', schema: { type: 'string' } },
          ],
          responses: {
            '200': { description: 'Danh sách Hầm Ngục Cộng Đồng', content: jsonContent({ type: 'object' }) },
            ...errorResponses(),
          },
        },
        post: {
          tags: ['Community & Multiplayer'],
          summary: 'Chia sẻ Hầm Ngục từ vựng lên Chợ Cộng Đồng',
          requestBody: {
            required: true,
            content: jsonContent(
              { $ref: '#/components/schemas/CommunityDungeonCreateRequest' },
              {
                authorName: 'HiepSiLexi',
                dungeonTitle: 'Hầm Ngục Thuật Ngữ Cloud',
                bossName: 'Chúa Tể Latency',
                difficulty: 'medium',
                words: Array.from({ length: 6 }, (_, i) => ({
                  word: `term${i + 1}`,
                  ipa: '/tɜːrm/',
                  meaningVi: `thuật ngữ ${i + 1}`,
                  options: [`thuật ngữ ${i + 1}`, 'sai 1', 'sai 2', 'sai 3'],
                  correctIndex: 0,
                })),
              }
            ),
          },
          responses: {
            '201': { description: 'Đã đăng lên Chợ Cộng Đồng', content: jsonContent({ type: 'object' }) },
            ...errorResponses(),
          },
        },
      },
      '/api/community-dungeons/{id}/action': {
        post: {
          tags: ['Community & Multiplayer'],
          summary: 'Thả tim (like) hoặc tăng lượt chơi (play) Hầm Ngục Cộng Đồng',
          parameters: [
            { name: 'id', in: 'path', required: true, schema: { type: 'string' } },
          ],
          requestBody: {
            required: true,
            content: jsonContent(
              {
                type: 'object',
                required: ['type'],
                properties: { type: { type: 'string', enum: ['like', 'play'] } },
              },
              { type: 'like' }
            ),
          },
          responses: {
            '200': { description: 'Cập nhật tương tác thành công', content: jsonContent({ type: 'object' }) },
            ...errorResponses({ notFound: true, rateLimit: true }),
          },
        },
      },
      '/api/global-raid': {
        get: {
          tags: ['Community & Multiplayer'],
          summary: 'Lấy trạng thái World Boss tuần toàn server',
          responses: {
            '200': { description: 'Thông tin HP & Top 10 sát thương Global Raid', content: jsonContent({ type: 'object' }) },
          },
        },
      },
      '/api/global-raid/attack': {
        post: {
          tags: ['Community & Multiplayer'],
          summary: 'Gửi sát thương lên World Boss tuần toàn server',
          requestBody: {
            required: true,
            content: jsonContent(
              { $ref: '#/components/schemas/GlobalRaidAttackRequest' },
              {
                playerName: 'HiepSiLexi',
                syncCode: 'K7M9P2',
                damageDealt: 1250,
              }
            ),
          },
          responses: {
            '200': { description: 'Cập nhật HP World Boss', content: jsonContent({ type: 'object' }) },
            ...errorResponses(),
          },
        },
      },
      '/api/guilds': {
        get: {
          tags: ['Community & Multiplayer'],
          summary: 'Danh sách Top 20 Bang Hội Học Tập (hỗ trợ tìm kiếm ?q=)',
          parameters: [{ name: 'q', in: 'query', schema: { type: 'string' } }],
          responses: {
            '200': { description: 'Danh sách Bang Hội', content: jsonContent({ type: 'object' }) },
            ...errorResponses(),
          },
        },
      },
      '/api/guilds/me': {
        get: {
          tags: ['Community & Multiplayer'],
          summary: 'Lấy thông tin Bang Hội hiện tại của người chơi',
          parameters: [
            {
              name: 'syncCode',
              in: 'query',
              required: true,
              schema: { type: 'string', example: 'K7M9P2' },
            },
          ],
          responses: {
            '200': { description: 'Thông tin Bang Hội & thành viên', content: jsonContent({ type: 'object' }) },
            ...errorResponses(),
          },
        },
      },
      '/api/guilds/create': {
        post: {
          tags: ['Community & Multiplayer'],
          summary: 'Tạo Bang Hội Học Tập mới',
          requestBody: {
            required: true,
            content: jsonContent(
              { $ref: '#/components/schemas/GuildCreateRequest' },
              {
                syncCode: 'K7M9P2',
                playerName: 'HiepSiLexi',
                heroClass: 'duelist',
                level: 8,
                name: 'Học Viện Cổ Ngữ',
                motto: 'Mỗi ngày 20 từ vựng!',
                emblem: 'owl',
              }
            ),
          },
          responses: {
            '201': { description: 'Tạo Bang Hội thành công', content: jsonContent({ type: 'object' }) },
            ...errorResponses(),
          },
        },
      },
      '/api/guilds/join': {
        post: {
          tags: ['Community & Multiplayer'],
          summary: 'Gia nhập Bang Hội bằng mã mời 6 ký tự',
          requestBody: {
            required: true,
            content: jsonContent(
              { $ref: '#/components/schemas/GuildJoinRequest' },
              {
                syncCode: 'P4N8R3',
                playerName: 'TanBinh',
                heroClass: 'scholar',
                level: 4,
                inviteCode: 'ABC234',
              }
            ),
          },
          responses: {
            '200': { description: 'Gia nhập Bang Hội thành công', content: jsonContent({ type: 'object' }) },
            ...errorResponses({ notFound: true }),
          },
        },
      },
      '/api/guilds/leave': {
        post: {
          tags: ['Community & Multiplayer'],
          summary: 'Rời Bang Hội hiện tại',
          requestBody: {
            required: true,
            content: jsonContent(
              {
                type: 'object',
                required: ['syncCode'],
                properties: { syncCode: { type: 'string' } },
              },
              { syncCode: 'K7M9P2' }
            ),
          },
          responses: {
            '200': { description: 'Rời Bang Hội thành công', content: jsonContent({ type: 'object' }) },
            ...errorResponses({ notFound: true }),
          },
        },
      },
      '/api/guilds/contribute': {
        post: {
          tags: ['Community & Multiplayer'],
          summary: 'Điểm danh ngày hoặc cống hiến điểm tuần cho Bang Hội',
          requestBody: {
            required: true,
            content: jsonContent(
              { $ref: '#/components/schemas/GuildContributeRequest' },
              {
                syncCode: 'K7M9P2',
                points: 20,
                isCheckin: true,
              }
            ),
          },
          responses: {
            '200': { description: 'Cập nhật điểm Bang Hội & Buff', content: jsonContent({ type: 'object' }) },
            ...errorResponses({ notFound: true }),
          },
        },
      },
      '/api/guilds/{guildId}/vault': {
        get: {
          tags: ['Community & Multiplayer'],
          summary: 'Xem danh sách trang bị trong Kho Đồ Bang Hội',
          parameters: [{ name: 'guildId', in: 'path', required: true, schema: { type: 'string' } }],
          responses: {
            '200': { description: 'Danh sách vật phẩm Kho Đồ Bang', content: jsonContent({ type: 'object' }) },
            ...errorResponses(),
          },
        },
      },
      '/api/guilds/{guildId}/vault/donate': {
        post: {
          tags: ['Community & Multiplayer'],
          summary: 'Quyên góp trang bị vào Kho Đồ Bang Hội',
          parameters: [{ name: 'guildId', in: 'path', required: true, schema: { type: 'string' } }],
          requestBody: {
            required: true,
            content: jsonContent(
              {
                type: 'object',
                required: ['syncCode', 'playerName', 'item'],
                properties: {
                  syncCode: { type: 'string' },
                  playerName: { type: 'string' },
                  item: { type: 'object' },
                },
              },
              {
                syncCode: 'K7M9P2',
                playerName: 'HiepSiLexi',
                item: {
                  id: 'blade_01',
                  nameVi: 'Kiếm Đồng Hồ Cổ',
                  slot: 'weapon',
                  rarity: 'intermediate',
                },
              }
            ),
          },
          responses: {
            '201': { description: 'Quyên góp thành công', content: jsonContent({ type: 'object' }) },
            ...errorResponses(),
          },
        },
      },
      '/api/guilds/{guildId}/vault/borrow': {
        post: {
          tags: ['Community & Multiplayer'],
          summary: 'Mượn trang bị từ Kho Đồ Bang Hội (thời hạn 24h)',
          parameters: [{ name: 'guildId', in: 'path', required: true, schema: { type: 'string' } }],
          requestBody: {
            required: true,
            content: jsonContent(
              {
                type: 'object',
                required: ['syncCode', 'playerName', 'vaultItemId'],
                properties: {
                  syncCode: { type: 'string' },
                  playerName: { type: 'string' },
                  vaultItemId: { type: 'string' },
                },
              },
              {
                syncCode: 'P4N8R3',
                playerName: 'TanBinh',
                vaultItemId: 'vault_item_1',
              }
            ),
          },
          responses: {
            '200': { description: 'Mượn đồ thành công', content: jsonContent({ type: 'object' }) },
            ...errorResponses({ notFound: true }),
          },
        },
      },
      '/api/guilds/{guildId}/vault/return': {
        post: {
          tags: ['Community & Multiplayer'],
          summary: 'Trả trang bị đã mượn về Kho Đồ Bang Hội',
          parameters: [{ name: 'guildId', in: 'path', required: true, schema: { type: 'string' } }],
          requestBody: {
            required: true,
            content: jsonContent(
              {
                type: 'object',
                required: ['syncCode', 'vaultItemId'],
                properties: {
                  syncCode: { type: 'string' },
                  vaultItemId: { type: 'string' },
                },
              },
              {
                syncCode: 'P4N8R3',
                vaultItemId: 'vault_item_1',
              }
            ),
          },
          responses: {
            '200': { description: 'Trả đồ thành công', content: jsonContent({ type: 'object' }) },
            ...errorResponses({ notFound: true }),
          },
        },
      },
      '/api/guilds/{guildId}/raid': {
        get: {
          tags: ['Community & Multiplayer'],
          summary: 'Xem trạng thái Boss Đột Kích Bang Hội tuần',
          parameters: [{ name: 'guildId', in: 'path', required: true, schema: { type: 'string' } }],
          responses: {
            '200': { description: 'Trạng thái Boss Bang Hội', content: jsonContent({ type: 'object' }) },
            ...errorResponses(),
          },
        },
      },
      '/api/guilds/{guildId}/raid/attack': {
        post: {
          tags: ['Community & Multiplayer'],
          summary: 'Gửi sát thương lên Boss Đột Kích Bang Hội',
          parameters: [{ name: 'guildId', in: 'path', required: true, schema: { type: 'string' } }],
          requestBody: {
            required: true,
            content: jsonContent(
              {
                type: 'object',
                required: ['syncCode', 'playerName', 'damageDealt'],
                properties: {
                  syncCode: { type: 'string' },
                  playerName: { type: 'string' },
                  damageDealt: { type: 'number' },
                },
              },
              {
                syncCode: 'K7M9P2',
                playerName: 'HiepSiLexi',
                damageDealt: 950,
              }
            ),
          },
          responses: {
            '200': { description: 'Cập nhật HP Boss Bang Hội', content: jsonContent({ type: 'object' }) },
            ...errorResponses(),
          },
        },
      },
      '/api/community-stories': {
        get: {
          tags: ['Community & Multiplayer'],
          summary: 'Lấy danh sách Cốt Truyện Cộng Đồng',
          parameters: [
            { name: 'sort', in: 'query', schema: { type: 'string', enum: ['likes', 'recent'] } },
            { name: 'cefr', in: 'query', schema: { type: 'string' } },
            { name: 'q', in: 'query', schema: { type: 'string' } },
          ],
          responses: {
            '200': { description: 'Danh sách Cốt Truyện Cộng Đồng', content: jsonContent({ type: 'object' }) },
            ...errorResponses(),
          },
        },
        post: {
          tags: ['Community & Multiplayer'],
          summary: 'Xuất bản Cốt Truyện Cộng Đồng mới',
          requestBody: {
            required: true,
            content: jsonContent(
              {
                type: 'object',
                required: ['authorCode', 'authorName', 'titleVi', 'bossName', 'frames', 'questions'],
                properties: {
                  authorCode: { type: 'string' },
                  authorName: { type: 'string' },
                  titleVi: { type: 'string' },
                  cefrLevel: { type: 'string' },
                  bossName: { type: 'string' },
                  frames: { type: 'array', items: { type: 'object' } },
                  questions: { type: 'array', items: { type: 'object' } },
                },
              },
              {
                authorCode: 'K7M9P2',
                authorName: 'HiepSiLexi',
                titleVi: 'Bí Ẩn Tháp Đồng Hồ',
                cefrLevel: 'A2-B1',
                bossName: 'Hộ Vệ Chronos',
                frames: [
                  { speaker: 'Narrator', textEn: 'The clock stopped at midnight.', textVi: 'Đồng hồ dừng lúc nửa đêm.' },
                  { speaker: 'Chronos', textEn: 'Answer my words to pass!', textVi: 'Hãy trả lời câu hỏi để qua cổng!' },
                ],
                questions: Array.from({ length: 5 }, (_, i) => ({
                  word: `word${i + 1}`,
                  meaningVi: `nghĩa ${i + 1}`,
                  options: [`nghĩa ${i + 1}`, 'a', 'b', 'c'],
                  correctIndex: 0,
                })),
              }
            ),
          },
          responses: {
            '201': { description: 'Xuất bản thành công', content: jsonContent({ type: 'object' }) },
            ...errorResponses(),
          },
        },
      },
      '/api/community-stories/{id}/action': {
        post: {
          tags: ['Community & Multiplayer'],
          summary: 'Thả tim (like) hoặc tăng lượt chơi (play) Cốt Truyện Cộng Đồng',
          parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
          requestBody: {
            required: true,
            content: jsonContent(
              {
                type: 'object',
                required: ['type'],
                properties: { type: { type: 'string', enum: ['like', 'play'] } },
              },
              { type: 'play' }
            ),
          },
          responses: {
            '200': { description: 'Cập nhật tương tác thành công', content: jsonContent({ type: 'object' }) },
            ...errorResponses({ notFound: true }),
          },
        },
      },

      // === Classroom Arena (Batch 31) ===
      '/api/classroom/sessions': {
        post: {
          tags: ['Classroom Arena'],
          summary:
            'Tạo phòng Đấu Trường Lớp Học mới (từ kho đề CEFR/IT, dán văn bản word | meaning, danh sách câu hỏi, mã Hầm Ngục Chia Sẻ hoặc Từ Bắt Trên Web)',
          requestBody: {
            required: true,
            content: jsonContent(
              { $ref: '#/components/schemas/ClassroomCreateSessionRequest' },
              {
                source: 'preset',
                presetId: 'it_english',
                expectedStudents: 20,
                timeLimitSec: 20,
                bossArchetype: 'obsidian_dragon',
                uiLanguage: 'vi',
              }
            ),
          },
          responses: {
            '201': {
              description: 'Tạo phòng thành công, trả về roomCode 6 chữ số và hostToken',
              content: jsonContent({
                type: 'object',
                required: ['roomCode', 'hostToken', 'session'],
                properties: {
                  roomCode: { type: 'string', example: '482915' },
                  hostToken: {
                    type: 'string',
                    example: '9f8e7d6c5b4a3f2e1d0c9b8a7f6e5d4c',
                  },
                  session: {
                    $ref: '#/components/schemas/ClassroomSessionPublic',
                  },
                },
              }),
            },
            ...errorResponses({ notFound: true, rateLimit: true }),
          },
        },
      },
      '/api/classroom/sessions/{roomCode}': {
        get: {
          tags: ['Classroom Arena'],
          summary:
            'Lấy trạng thái công khai của phòng học (ẩn hostToken và ẩn correctIndex khi câu hỏi đang mở)',
          parameters: [
            {
              name: 'roomCode',
              in: 'path',
              required: true,
              schema: {
                type: 'string',
                pattern: '^[1-9]\\d{5}$',
                example: '482915',
              },
            },
          ],
          responses: {
            '200': {
              description: 'Trạng thái phòng học công khai',
              content: jsonContent({
                $ref: '#/components/schemas/ClassroomSessionPublic',
              }),
            },
            ...errorResponses({ notFound: true, rateLimit: true }),
          },
        },
      },
      '/api/classroom/sessions/{roomCode}/state': {
        post: {
          tags: ['Classroom Arena'],
          summary:
            'Chủ phòng (Host) điều khiển trạng thái trận đấu (start, reveal, next, finish — yêu cầu khớp hostToken)',
          parameters: [
            {
              name: 'roomCode',
              in: 'path',
              required: true,
              schema: {
                type: 'string',
                pattern: '^[1-9]\\d{5}$',
                example: '482915',
              },
            },
          ],
          requestBody: {
            required: true,
            content: jsonContent(
              { $ref: '#/components/schemas/ClassroomUpdateStateRequest' },
              {
                hostToken: '9f8e7d6c5b4a3f2e1d0c9b8a7f6e5d4c',
                action: 'start',
              }
            ),
          },
          responses: {
            '200': {
              description: 'Đã chuyển trạng thái phòng thành công',
              content: jsonContent({
                type: 'object',
                required: ['ok', 'session'],
                properties: {
                  ok: { type: 'boolean', example: true },
                  session: {
                    $ref: '#/components/schemas/ClassroomSessionPublic',
                  },
                },
              }),
            },
            '403': {
              description: 'Sai hostToken',
              content: jsonContent({ $ref: '#/components/schemas/ErrorResponse' }),
            },
            ...errorResponses({ notFound: true, rateLimit: true }),
          },
        },
      },
      '/api/classroom/sessions/{roomCode}/answer': {
        post: {
          tags: ['Classroom Arena'],
          summary:
            'Học viên nộp đáp án (chấm điểm, tính sát thương theo tốc độ/combo/chức nghiệp và chống cộng dồn idempotent)',
          parameters: [
            {
              name: 'roomCode',
              in: 'path',
              required: true,
              schema: {
                type: 'string',
                pattern: '^[1-9]\\d{5}$',
                example: '482915',
              },
            },
          ],
          requestBody: {
            required: true,
            content: jsonContent(
              { $ref: '#/components/schemas/ClassroomSubmitAnswerRequest' },
              {
                studentId: 'stu_lan_anh_01',
                studentName: 'Lan Anh',
                knightClass: 'duelist',
                questionIndex: 0,
                chosenIndex: 0,
                responseMs: 3200,
              }
            ),
          },
          responses: {
            '200': {
              description: 'Kết quả chấm câu hỏi và sát thương gây lên Boss',
              content: jsonContent({
                $ref: '#/components/schemas/ClassroomSubmitAnswerResponse',
              }),
            },
            '409': {
              description: 'Phòng chưa bắt đầu, đã kết thúc hoặc câu hỏi đã đóng',
              content: jsonContent({ $ref: '#/components/schemas/ErrorResponse' }),
            },
            ...errorResponses({ notFound: true, rateLimit: true }),
          },
        },
      },
      '/api/classroom/sessions/{roomCode}/report': {
        get: {
          tags: ['Classroom Arena'],
          summary:
            'Lấy báo cáo tổng kết Đấu Trường Lớp Học (BXH MVP, tỷ lệ đúng cả lớp, Top câu sai nhiều nhất)',
          parameters: [
            {
              name: 'roomCode',
              in: 'path',
              required: true,
              schema: {
                type: 'string',
                pattern: '^[1-9]\\d{5}$',
                example: '482915',
              },
            },
          ],
          responses: {
            '200': {
              description: 'Báo cáo tổng kết lớp học đầy đủ',
              content: jsonContent({
                $ref: '#/components/schemas/ClassroomReportResponse',
              }),
            },
            ...errorResponses({ notFound: true, rateLimit: true }),
          },
        },
      },
    },
    components: {
      schemas: {
        SupabaseKeepAliveStatus: {
          type: 'object',
          required: ['configured', 'ok', 'cached', 'latencyMs', 'checkedAt'],
          properties: {
            configured: { type: 'boolean', example: true },
            ok: { type: 'boolean', example: true },
            skipped: { type: 'boolean', example: false },
            cached: { type: 'boolean', example: false },
            latencyMs: { type: 'integer', example: 42 },
            checkedAt: { type: 'string', format: 'date-time' },
            table: { type: 'string', example: 'shared_dungeons' },
            rowCount: { type: 'integer', nullable: true, example: 12 },
            error: { type: 'string' },
          },
        },
        HealthResponse: {
          type: 'object',
          required: ['status', 'uptime', 'timestamp'],
          properties: {
            status: { type: 'string', example: 'ok' },
            uptime: { type: 'integer', example: 120 },
            timestamp: { type: 'integer', example: 1765600000000 },
            database: { $ref: '#/components/schemas/SupabaseKeepAliveStatus' },
          },
        },
        ValidationIssueDetail: {
          type: 'object',
          required: ['location', 'path', 'message'],
          properties: {
            location: { type: 'string', enum: ['body', 'params', 'query'] },
            path: { type: 'string', example: 'sentence' },
            message: {
              type: 'string',
              example: 'Hãy viết ít nhất một câu tiếng Anh ngắn (tối thiểu 3 ký tự) để tung chiêu.',
            },
          },
        },
        ValidationErrorResponse: {
          type: 'object',
          required: ['error', 'code'],
          properties: {
            error: { type: 'string' },
            code: {
              type: 'string',
              enum: ['VALIDATION_ERROR', 'INVALID_JSON', 'PAYLOAD_TOO_LARGE'],
              example: 'VALIDATION_ERROR',
            },
            details: {
              type: 'array',
              items: { $ref: '#/components/schemas/ValidationIssueDetail' },
            },
          },
        },
        ErrorResponse: {
          type: 'object',
          required: ['error'],
          properties: {
            error: { type: 'string' },
            retryAfterSec: { type: 'integer' },
          },
        },
        WritingEvaluateRequest: {
          type: 'object',
          required: ['sentence'],
          properties: {
            sentence: { type: 'string', minLength: 3, maxLength: 400 },
            promptContext: { type: 'string' },
            targetKeywords: { type: 'array', items: { type: 'string' } },
            cefrLevel: { type: 'string', example: 'B1' },
            monsterName: { type: 'string', example: 'Malakor' },
          },
        },
        WritingEvaluateResponse: {
          type: 'object',
          required: [
            'score',
            'verdict',
            'usedKeywords',
            'grammarIssues',
            'feedbackVi',
            'correctedSentence',
          ],
          properties: {
            score: { type: 'integer', minimum: 0, maximum: 100 },
            verdict: { type: 'string', enum: ['CRITICAL', 'HIT', 'GRAZE', 'MISS'] },
            usedKeywords: { type: 'array', items: { type: 'string' } },
            grammarIssues: { type: 'array', items: { type: 'string' } },
            feedbackVi: { type: 'string' },
            correctedSentence: { type: 'string' },
            bonusNote: { type: 'string' },
          },
        },
        TtsRequest: {
          type: 'object',
          required: ['text'],
          properties: {
            text: { type: 'string', minLength: 2, maxLength: 500 },
            voiceName: {
              type: 'string',
              enum: ['Puck', 'Charon', 'Kore', 'Fenrir', 'Zephyr'],
              default: 'Kore',
            },
            format: { type: 'string', enum: ['json', 'binary'] },
            language: { type: 'string', enum: ['vi', 'en'] },
            lang: {
              type: 'string',
              enum: ['en-US', 'ja-JP', 'zh-CN'],
              default: 'en-US',
            },
            style: { type: 'string' },
          },
        },
        CustomDungeonGenerateRequest: {
          type: 'object',
          required: ['mode', 'input'],
          properties: {
            mode: { type: 'string', enum: ['topic', 'text'] },
            input: { type: 'string', minLength: 3, maxLength: 2500 },
            difficulty: { type: 'string', enum: ['easy', 'medium', 'hard'], default: 'medium' },
            wordCount: { type: 'integer', minimum: 6, maximum: 12, default: 10 },
            uiLanguage: { type: 'string', enum: ['vi', 'en'] },
          },
        },
        DocDungeonGenerateRequest: {
          type: 'object',
          required: ['sourceText'],
          properties: {
            sourceText: { type: 'string', minLength: 120, maxLength: 6000 },
            difficulty: { type: 'string', enum: ['A2-B1', 'B1-B2', 'B2-C1'], default: 'B1-B2' },
            customTitle: { type: 'string', maxLength: 100 },
            uiLanguage: { type: 'string', enum: ['vi', 'en'], default: 'vi' },
          },
        },
        DungeonFromImageRequest: {
          type: 'object',
          required: ['imageBase64'],
          properties: {
            imageBase64: { type: 'string', minLength: 100 },
            mimeType: { type: 'string', enum: ['image/jpeg', 'image/png', 'image/webp'] },
            focusNote: { type: 'string', maxLength: 220 },
            difficulty: { type: 'string', enum: ['easy', 'medium', 'hard'] },
          },
        },
        BattleReviewMistakesRequest: {
          type: 'object',
          required: ['mistakes'],
          properties: {
            mistakes: {
              type: 'array',
              minItems: 1,
              maxItems: 20,
              items: {
                type: 'object',
                required: ['prompt', 'focusWord', 'correctAnswer'],
                properties: {
                  prompt: { type: 'string' },
                  focusWord: { type: 'string' },
                  userAnswer: { type: 'string' },
                  correctAnswer: { type: 'string' },
                  skillType: {
                    type: 'string',
                    enum: ['reading', 'listening', 'writing', 'parry', 'dodge'],
                  },
                },
              },
            },
            stageName: { type: 'string' },
            outcome: { type: 'string', enum: ['victory', 'defeat'] },
            uiLanguage: { type: 'string', enum: ['vi', 'en'] },
          },
        },
        ExplainMistakeRequest: {
          type: 'object',
          required: ['questionPrompt', 'chosenAnswer', 'correctAnswer'],
          properties: {
            questionPrompt: { type: 'string', minLength: 1, maxLength: 600 },
            chosenAnswer: { type: 'string', minLength: 1, maxLength: 300 },
            correctAnswer: { type: 'string', minLength: 1, maxLength: 300 },
            skillType: {
              type: 'string',
              enum: [
                'reading',
                'listening',
                'writing',
                'speaking',
                'grammar',
                'vocab',
              ],
            },
            contextSentence: { type: 'string', maxLength: 500 },
            uiLanguage: {
              type: 'string',
              enum: ['vi', 'en'],
              default: 'vi',
            },
            targetLanguage: {
              type: 'string',
              enum: ['en', 'ja', 'zh'],
              default: 'en',
            },
          },
        },
        ExplainMistakeResponse: {
          type: 'object',
          required: [
            'whyWrong',
            'grammarRule',
            'contrastTip',
            'examples',
            'source',
          ],
          properties: {
            whyWrong: { type: 'string' },
            grammarRule: { type: 'string' },
            contrastTip: { type: 'string' },
            examples: {
              type: 'array',
              items: {
                type: 'object',
                required: ['en', 'vi'],
                properties: {
                  en: { type: 'string' },
                  vi: { type: 'string' },
                },
              },
            },
            source: { type: 'string', enum: ['gemini', 'fallback'] },
          },
        },
        RoleplayTurnRequest: {
          type: 'object',
          required: ['scenarioId'],
          properties: {
            scenarioId: { type: 'string' },
            turnNumber: { type: 'integer', minimum: 1, maximum: 10, default: 1 },
            maxTurns: { type: 'integer', minimum: 1, maximum: 10 },
            userMessage: { type: 'string', minLength: 1, maxLength: 600 },
            playerMessage: { type: 'string', minLength: 1, maxLength: 600 },
            history: {
              type: 'array',
              items: {
                type: 'object',
                required: ['role', 'text'],
                properties: {
                  role: { type: 'string', enum: ['npc', 'user', 'player'] },
                  text: { type: 'string' },
                },
              },
            },
            uiLanguage: { type: 'string', enum: ['vi', 'en'] },
          },
        },
        ShareDungeonRequest: {
          type: 'object',
          required: ['dungeon'],
          properties: {
            dungeon: { type: 'object' },
            uiLanguage: { type: 'string', enum: ['vi', 'en'] },
            authorName: { type: 'string' },
          },
        },
        ShareDungeonScoreRequest: {
          type: 'object',
          required: ['score'],
          properties: {
            playerName: { type: 'string', minLength: 1, maxLength: 32 },
            score: { type: 'number', minimum: 0 },
            accuracy: { type: 'number', minimum: 0, maximum: 100 },
            clearedAt: { type: 'string' },
          },
        },
        CloudSavePushRequest: {
          type: 'object',
          required: ['heroState'],
          properties: {
            syncCode: { type: 'string', example: 'K7M9P2' },
            playerName: { type: 'string', example: 'HiepSiLexi' },
            heroState: { type: 'object', additionalProperties: true },
          },
        },
        CapturedWordCreateRequest: {
          type: 'object',
          required: ['syncCode', 'word'],
          properties: {
            syncCode: {
              type: 'string',
              minLength: 6,
              maxLength: 6,
              pattern: '^[A-Z0-9]{6}$',
              example: 'K7M9P2',
            },
            word: { type: 'string', minLength: 1, maxLength: 80, example: 'idempotent' },
            contextSentence: { type: 'string', maxLength: 500 },
            sourceUrl: { type: 'string', maxLength: 1000 },
            sourceTitle: { type: 'string', maxLength: 300 },
            meaningHint: { type: 'string', maxLength: 300 },
          },
        },
        CapturedWordMasterRequest: {
          type: 'object',
          required: ['syncCode'],
          properties: {
            syncCode: {
              type: 'string',
              minLength: 6,
              maxLength: 6,
              pattern: '^[A-Z0-9]{6}$',
              example: 'K7M9P2',
            },
          },
        },
        CapturedWordRecord: {
          type: 'object',
          required: ['id', 'syncCode', 'word', 'status', 'createdAt'],
          properties: {
            id: { type: 'string', format: 'uuid' },
            syncCode: { type: 'string', example: 'K7M9P2' },
            word: { type: 'string', example: 'idempotent' },
            contextSentence: { type: 'string' },
            sourceUrl: { type: 'string' },
            sourceTitle: { type: 'string' },
            meaningHint: { type: 'string' },
            status: { type: 'string', enum: ['pending', 'mastered'] },
            createdAt: { type: 'string', format: 'date-time' },
          },
        },
        DailyDungeonSubmitRequest: {
          type: 'object',
          required: ['playerId', 'playerName', 'runDate', 'score', 'clearTimeMs'],
          properties: {
            playerId: { type: 'string' },
            playerName: { type: 'string' },
            runDate: { type: 'string', pattern: '^\\d{4}-\\d{2}-\\d{2}$' },
            score: { type: 'integer', minimum: 0, maximum: 50000 },
            maxCombo: { type: 'integer', minimum: 0, maximum: 500 },
            clearTimeMs: { type: 'integer', minimum: 8000, maximum: 3600000 },
            loadoutSnapshot: { type: 'object', nullable: true, additionalProperties: true },
          },
        },
        TowerLeaderboardSubmitRequest: {
          type: 'object',
          required: ['playerId', 'playerName', 'highestFloor'],
          properties: {
            playerId: { type: 'string' },
            playerName: { type: 'string' },
            highestFloor: { type: 'integer', minimum: 1, maximum: 9999 },
            heroLevel: { type: 'integer', minimum: 1, maximum: 999 },
            loadoutSnapshot: { type: 'object', nullable: true, additionalProperties: true },
          },
        },
        PvpRegisterRequest: {
          type: 'object',
          required: ['syncCode', 'playerName', 'level', 'combatPower'],
          properties: {
            syncCode: { type: 'string' },
            playerName: { type: 'string' },
            heroClass: { type: 'string' },
            level: { type: 'integer', minimum: 1, maximum: 99 },
            combatPower: { type: 'number', minimum: 1, maximum: 5000 },
            snapshot: { type: 'object', additionalProperties: true },
          },
        },
        PvpResultRequest: {
          type: 'object',
          required: ['syncCode', 'opponentCode', 'won', 'turnsUsed'],
          properties: {
            syncCode: { type: 'string' },
            opponentCode: { type: 'string' },
            won: { type: 'boolean' },
            turnsUsed: { type: 'integer', minimum: 1, maximum: 16 },
          },
        },
        CommunityDungeonCreateRequest: {
          type: 'object',
          required: ['authorName', 'dungeonTitle', 'bossName', 'difficulty', 'words'],
          properties: {
            authorName: { type: 'string' },
            dungeonTitle: { type: 'string' },
            bossName: { type: 'string' },
            difficulty: { type: 'string', enum: ['easy', 'medium', 'hard'] },
            words: { type: 'array', minItems: 6, maxItems: 12, items: { type: 'object' } },
          },
        },
        GlobalRaidAttackRequest: {
          type: 'object',
          required: ['playerName', 'syncCode', 'damageDealt'],
          properties: {
            playerName: { type: 'string' },
            syncCode: { type: 'string' },
            damageDealt: { type: 'number', minimum: 1, maximum: 15000 },
          },
        },
        GuildCreateRequest: {
          type: 'object',
          required: ['syncCode', 'playerName', 'name'],
          properties: {
            syncCode: { type: 'string' },
            playerName: { type: 'string' },
            heroClass: { type: 'string' },
            level: { type: 'integer' },
            name: { type: 'string', minLength: 3, maxLength: 32 },
            motto: { type: 'string', maxLength: 80 },
            emblem: { type: 'string' },
          },
        },
        GuildJoinRequest: {
          type: 'object',
          required: ['syncCode', 'playerName', 'inviteCode'],
          properties: {
            syncCode: { type: 'string' },
            playerName: { type: 'string' },
            heroClass: { type: 'string' },
            level: { type: 'integer' },
            inviteCode: { type: 'string', minLength: 6, maxLength: 6 },
          },
        },
        GuildContributeRequest: {
          type: 'object',
          required: ['syncCode'],
          properties: {
            syncCode: { type: 'string' },
            points: { type: 'integer', minimum: 1, maximum: 100 },
            isCheckin: { type: 'boolean' },
          },
        },
        ClassroomCreateSessionRequest: {
          type: 'object',
          properties: {
            source: {
              type: 'string',
              enum: [
                'preset',
                'custom_text',
                'questions',
                'shared_dungeon',
                'captured_words',
              ],
            },
            presetId: {
              type: 'string',
              enum: [
                'cefr_a1_a2',
                'cefr_a2_b1',
                'cefr_b1_b2',
                'it_english',
                'ja-jlpt',
                'zh-hsk',
              ],
            },
            title: { type: 'string', maxLength: 120 },
            bossName: { type: 'string', maxLength: 100 },
            bossArchetype: { type: 'string', example: 'obsidian_dragon' },
            customText: { type: 'string', maxLength: 12000 },
            questions: { type: 'array', items: { type: 'object' } },
            sharedDungeonCode: { type: 'string', example: 'K7M9P2' },
            capturedSyncCode: { type: 'string', example: 'K7M9P2' },
            expectedStudents: { type: 'integer', minimum: 1, maximum: 500, default: 20 },
            timeLimitSec: { type: 'integer', minimum: 5, maximum: 120, default: 20 },
            uiLanguage: { type: 'string', enum: ['vi', 'en'], default: 'vi' },
          },
        },
        ClassroomSessionPublic: {
          type: 'object',
          required: [
            'roomCode',
            'title',
            'bossName',
            'bossArchetype',
            'bossMaxHp',
            'bossCurrentHp',
            'status',
            'currentQuestionIndex',
            'totalQuestions',
            'answerRevealed',
            'answeredCount',
            'participantCount',
          ],
          properties: {
            roomCode: { type: 'string', example: '482915' },
            title: { type: 'string' },
            bossName: { type: 'string' },
            bossArchetype: { type: 'string' },
            bossMaxHp: { type: 'integer' },
            bossCurrentHp: { type: 'integer' },
            status: { type: 'string', enum: ['lobby', 'active', 'finished'] },
            currentQuestionIndex: { type: 'integer' },
            totalQuestions: { type: 'integer' },
            questionStartedAt: { type: 'string', nullable: true, format: 'date-time' },
            answerRevealed: { type: 'boolean' },
            currentQuestion: { type: 'object', nullable: true },
            settings: { type: 'object' },
            answeredCount: { type: 'integer' },
            participantCount: { type: 'integer' },
            createdAt: { type: 'string', format: 'date-time' },
          },
        },
        ClassroomUpdateStateRequest: {
          type: 'object',
          required: ['hostToken', 'action'],
          properties: {
            hostToken: { type: 'string' },
            action: {
              type: 'string',
              enum: ['start', 'reveal', 'next', 'finish'],
            },
          },
        },
        ClassroomSubmitAnswerRequest: {
          type: 'object',
          required: ['studentId', 'studentName', 'questionIndex', 'chosenIndex'],
          properties: {
            studentId: { type: 'string', minLength: 2, maxLength: 80 },
            studentName: { type: 'string', minLength: 1, maxLength: 40 },
            knightClass: {
              type: 'string',
              enum: ['duelist', 'arcanist', 'scholar'],
              default: 'duelist',
            },
            questionIndex: { type: 'integer', minimum: 0 },
            chosenIndex: { type: 'integer', minimum: 0, maximum: 3 },
            responseMs: { type: 'integer', minimum: 0, maximum: 300000 },
          },
        },
        ClassroomSubmitAnswerResponse: {
          type: 'object',
          required: [
            'accepted',
            'isCorrect',
            'correctIndex',
            'explanation',
            'damageDealt',
            'isCrit',
            'bossCurrentHp',
            'bossMaxHp',
            'streak',
          ],
          properties: {
            accepted: { type: 'boolean' },
            isCorrect: { type: 'boolean' },
            correctIndex: { type: 'integer', minimum: 0, maximum: 3 },
            explanation: { type: 'string' },
            damageDealt: { type: 'integer' },
            isCrit: { type: 'boolean' },
            bossCurrentHp: { type: 'integer' },
            bossMaxHp: { type: 'integer' },
            streak: { type: 'integer' },
          },
        },
        ClassroomReportResponse: {
          type: 'object',
          required: [
            'roomCode',
            'title',
            'bossName',
            'bossMaxHp',
            'bossCurrentHp',
            'bossDefeated',
            'totalDamage',
            'classAccuracy',
            'participantCount',
            'leaderboard',
            'topMissedQuestions',
          ],
          properties: {
            roomCode: { type: 'string' },
            title: { type: 'string' },
            bossName: { type: 'string' },
            bossArchetype: { type: 'string' },
            bossMaxHp: { type: 'integer' },
            bossCurrentHp: { type: 'integer' },
            bossDefeated: { type: 'boolean' },
            totalDamage: { type: 'integer' },
            totalQuestions: { type: 'integer' },
            totalSubmissions: { type: 'integer' },
            classAccuracy: { type: 'number' },
            participantCount: { type: 'integer' },
            leaderboard: { type: 'array', items: { type: 'object' } },
            topMissedQuestions: { type: 'array', items: { type: 'object' } },
            generatedAt: { type: 'string', format: 'date-time' },
          },
        },
      },
    },
  };
}
