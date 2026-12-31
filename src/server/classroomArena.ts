import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { randomBytes, randomUUID, timingSafeEqual } from 'node:crypto';
import type { Express, Request, Response } from 'express';
import {
  CLASSROOM_BOSS_CATALOG,
  aggregateClassroomReport,
  calculateClassroomAttackDamage,
  calculateClassroomBossMaxHp,
  generateClassroomCode,
  getClassroomPresetQuestions,
  isValidClassroomCode,
  normalizeClassroomCode,
  parseCustomClassroomLines,
  type ClassroomKnightClass,
  type ClassroomPublicQuestion,
  type ClassroomQuestion,
  type ClassroomReport,
  type ClassroomSessionPublic,
  type ClassroomSessionStatus,
  type ClassroomSettings,
  type ClassroomSourceType,
  type ClassroomSubmission,
} from '../utils/classroomEngine';
import {
  classroomCreateSessionSchema,
  classroomRoomCodeParamSchema,
  classroomSubmitAnswerSchema,
  classroomUpdateStateSchema,
} from './apiSchemas';
import {
  isValidCapturedSyncCode,
  listCapturedWordsForSyncCode,
  normalizeCapturedSyncCode,
  type CapturedWordRecord,
} from './capturedWords';
import {
  isValidShareCode,
  loadSharedDungeon,
  normalizeShareCode,
} from './sharedDungeons';
import { createRateLimitMiddleware } from './ttsCache';
import { validateRequest } from './validation';

export interface StoredClassroomSession {
  roomCode: string;
  hostToken: string;
  title: string;
  bossName: string;
  bossArchetype: string;
  bossMaxHp: number;
  status: ClassroomSessionStatus;
  currentQuestionIndex: number;
  questionStartedAt: string | null;
  questions: ClassroomQuestion[];
  settings: ClassroomSettings;
  createdAt: string;
}

const MAX_MEMORY_CLASSROOM_SESSIONS = 300;

class ClassroomArenaMemoryStore {
  private readonly sessions = new Map<string, StoredClassroomSession>();
  private readonly submissionsByRoom = new Map<
    string,
    Map<string, ClassroomSubmission>
  >();

  public hasSession(roomCode: string): boolean {
    return this.sessions.has(roomCode);
  }

  public getSession(roomCode: string): StoredClassroomSession | undefined {
    const rec = this.sessions.get(roomCode);
    if (!rec) return undefined;
    // Refresh LRU order
    this.sessions.delete(roomCode);
    this.sessions.set(roomCode, rec);
    return rec;
  }

  public setSession(session: StoredClassroomSession): void {
    if (this.sessions.has(session.roomCode)) {
      this.sessions.delete(session.roomCode);
    }
    this.sessions.set(session.roomCode, session);
    if (!this.submissionsByRoom.has(session.roomCode)) {
      this.submissionsByRoom.set(session.roomCode, new Map());
    }

    while (this.sessions.size > MAX_MEMORY_CLASSROOM_SESSIONS) {
      const oldestCode = this.sessions.keys().next().value;
      if (!oldestCode) break;
      this.sessions.delete(oldestCode);
      this.submissionsByRoom.delete(oldestCode);
    }
  }

  public getSubmissions(roomCode: string): ClassroomSubmission[] {
    const map = this.submissionsByRoom.get(roomCode);
    if (!map) return [];
    return Array.from(map.values());
  }

  public findSubmission(
    roomCode: string,
    studentId: string,
    questionIndex: number
  ): ClassroomSubmission | undefined {
    const map = this.submissionsByRoom.get(roomCode);
    if (!map) return undefined;
    return map.get(`${studentId}::${questionIndex}`);
  }

  public saveSubmissionIdempotent(submission: ClassroomSubmission): {
    accepted: boolean;
    stored: ClassroomSubmission;
  } {
    let map = this.submissionsByRoom.get(submission.roomCode);
    if (!map) {
      map = new Map();
      this.submissionsByRoom.set(submission.roomCode, map);
    }
    const key = `${submission.studentId}::${submission.questionIndex}`;
    const existing = map.get(key);
    if (existing) {
      return { accepted: false, stored: existing };
    }
    map.set(key, submission);
    return { accepted: true, stored: submission };
  }

  public replaceSubmissions(
    roomCode: string,
    list: readonly ClassroomSubmission[]
  ): void {
    const map = new Map<string, ClassroomSubmission>();
    for (const sub of list) {
      const key = `${sub.studentId}::${sub.questionIndex}`;
      if (!map.has(key)) {
        map.set(key, sub);
      }
    }
    this.submissionsByRoom.set(roomCode, map);
  }

  public clear(): void {
    this.sessions.clear();
    this.submissionsByRoom.clear();
  }
}

export const memoryClassroomStore = new ClassroomArenaMemoryStore();

export function resetClassroomMemoryStore(): void {
  memoryClassroomStore.clear();
}

let supabaseClassroomMissingUntil = 0;

function isMissingTableError(
  err: { code?: string; message?: string } | null
): boolean {
  if (!err) return false;
  const code = String(err.code ?? '');
  const msg = String(err.message ?? '').toLowerCase();
  return (
    code === 'PGRST205' ||
    code === '42P01' ||
    msg.includes('could not find the table') ||
    msg.includes('does not exist')
  );
}

function getServiceSupabase(): SupabaseClient | null {
  if (process.env.VITEST || process.env.NODE_ENV === 'test') {
    return null;
  }
  if (Date.now() < supabaseClassroomMissingUntil) {
    return null;
  }
  const url = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceKey) return null;
  return createClient(url, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

export function generateHostToken(): string {
  return randomBytes(16).toString('hex');
}

export function verifyHostToken(expected: string, provided: string): boolean {
  const cleanExpected = String(expected ?? '').trim();
  const cleanProvided = String(provided ?? '').trim();
  if (!cleanExpected || !cleanProvided) return false;
  const bufA = Buffer.from(cleanExpected, 'utf8');
  const bufB = Buffer.from(cleanProvided, 'utf8');
  if (bufA.length !== bufB.length) return false;
  return timingSafeEqual(bufA, bufB);
}

function sanitizeQuestionsList(raw: unknown): ClassroomQuestion[] {
  if (!Array.isArray(raw)) return [];
  const out: ClassroomQuestion[] = [];

  for (let i = 0; i < raw.length && out.length < 50; i += 1) {
    const item = raw[i];
    if (!item || typeof item !== 'object') continue;
    const rec = item as Record<string, unknown>;
    const prompt = typeof rec.prompt === 'string' ? rec.prompt.trim() : '';
    if (!prompt) continue;

    const optsRaw = Array.isArray(rec.options) ? rec.options : [];
    const options = optsRaw
      .map((o) => String(o ?? '').trim())
      .filter(Boolean)
      .slice(0, 4);
    if (options.length !== 4) continue;

    const idx = Number(rec.correctIndex);
    const correctIndex =
      Number.isInteger(idx) && idx >= 0 && idx <= 3 ? idx : 0;

    out.push({
      id:
        typeof rec.id === 'string' && rec.id.trim()
          ? rec.id.trim()
          : `cls_q_${i + 1}`,
      prompt: prompt.slice(0, 600),
      options: options.map((o) => o.slice(0, 300)),
      correctIndex,
      explanation:
        typeof rec.explanation === 'string' && rec.explanation.trim()
          ? rec.explanation.trim().slice(0, 500)
          : undefined,
      skillTag:
        typeof rec.skillTag === 'string' && rec.skillTag.trim()
          ? rec.skillTag.trim().slice(0, 40)
          : 'vocab',
      focusWord:
        typeof rec.focusWord === 'string' && rec.focusWord.trim()
          ? rec.focusWord.trim().slice(0, 100)
          : undefined,
    });
  }

  return out;
}

function mapSupabaseSessionRow(
  row: Record<string, unknown>
): StoredClassroomSession | null {
  const roomCode = normalizeClassroomCode(String(row.room_code ?? ''));
  const hostToken = String(row.host_token ?? '').trim();
  const questions = sanitizeQuestionsList(row.questions);
  if (!roomCode || !hostToken || questions.length === 0) {
    return null;
  }

  const rawSettings =
    row.settings && typeof row.settings === 'object'
      ? (row.settings as Record<string, unknown>)
      : {};

  const statusRaw = String(row.status ?? 'lobby');
  const status: ClassroomSessionStatus =
    statusRaw === 'active' || statusRaw === 'finished' ? statusRaw : 'lobby';

  return {
    roomCode,
    hostToken,
    title: String(row.title ?? 'Đấu Trường Lớp Học'),
    bossName: String(row.boss_name ?? 'Hắc Long Cổ Ngữ Malakor'),
    bossArchetype: String(row.boss_archetype ?? 'obsidian_dragon'),
    bossMaxHp: Math.max(1200, Number(row.boss_max_hp) || 1200),
    status,
    currentQuestionIndex: Math.max(
      0,
      Math.min(questions.length - 1, Number(row.current_question_index) || 0)
    ),
    questionStartedAt:
      typeof row.question_started_at === 'string'
        ? row.question_started_at
        : null,
    questions,
    settings: {
      expectedStudents: Math.max(
        1,
        Number(rawSettings.expectedStudents) || 20
      ),
      timeLimitSec: Math.max(5, Number(rawSettings.timeLimitSec) || 20),
      sourceType:
        typeof rawSettings.sourceType === 'string'
          ? (rawSettings.sourceType as ClassroomSourceType)
          : 'preset',
      presetId:
        typeof rawSettings.presetId === 'string'
          ? rawSettings.presetId
          : undefined,
      uiLanguage: rawSettings.uiLanguage === 'en' ? 'en' : 'vi',
      answerRevealed: Boolean(rawSettings.answerRevealed),
    },
    createdAt: String(row.created_at ?? new Date().toISOString()),
  };
}

function mapSupabaseSubmissionRow(
  row: Record<string, unknown>
): ClassroomSubmission {
  const kRaw = String(row.knight_class ?? 'duelist');
  const knightClass: ClassroomKnightClass =
    kRaw === 'arcanist' || kRaw === 'scholar' ? kRaw : 'duelist';

  return {
    id: typeof row.id === 'string' ? row.id : undefined,
    roomCode: normalizeClassroomCode(String(row.room_code ?? '')),
    studentId: String(row.student_id ?? '').trim(),
    studentName: String(row.student_name ?? 'Hiệp Sĩ').trim(),
    knightClass,
    questionIndex: Math.max(0, Number(row.question_index) || 0),
    chosenIndex: Math.max(0, Math.min(3, Number(row.chosen_index) || 0)),
    isCorrect: Boolean(row.is_correct),
    damageDealt: Math.max(0, Number(row.damage_dealt) || 0),
    responseMs: Math.max(0, Number(row.response_ms) || 0),
    createdAt:
      typeof row.created_at === 'string'
        ? row.created_at
        : new Date().toISOString(),
  };
}

async function loadSessionAndSubmissions(roomCodeRaw: string): Promise<{
  session: StoredClassroomSession;
  submissions: ClassroomSubmission[];
  storage: 'supabase' | 'memory';
} | null> {
  const roomCode = normalizeClassroomCode(roomCodeRaw);
  const supabase = getServiceSupabase();

  if (supabase) {
    try {
      const [sessionRes, subsRes] = await Promise.all([
        supabase
          .from('classroom_sessions')
          .select('*')
          .eq('room_code', roomCode)
          .maybeSingle(),
        supabase
          .from('classroom_submissions')
          .select('*')
          .eq('room_code', roomCode)
          .order('created_at', { ascending: true }),
      ]);

      if (!sessionRes.error && sessionRes.data) {
        const mappedSession = mapSupabaseSessionRow(
          sessionRes.data as Record<string, unknown>
        );
        if (mappedSession) {
          const submissions = Array.isArray(subsRes.data)
            ? subsRes.data.map((r) =>
                mapSupabaseSubmissionRow(r as Record<string, unknown>)
              )
            : [];
          memoryClassroomStore.setSession(mappedSession);
          memoryClassroomStore.replaceSubmissions(roomCode, submissions);
          return {
            session: mappedSession,
            submissions,
            storage: 'supabase',
          };
        }
      }
      if (
        isMissingTableError(sessionRes.error) ||
        isMissingTableError(subsRes.error)
      ) {
        supabaseClassroomMissingUntil = Date.now() + 5 * 60 * 1000;
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      console.warn('[classroomArena] Supabase read fallback to memory:', msg);
    }
  }

  const memSession = memoryClassroomStore.getSession(roomCode);
  if (!memSession) return null;
  return {
    session: memSession,
    submissions: memoryClassroomStore.getSubmissions(roomCode),
    storage: 'memory',
  };
}

/**
 * Xây dựng dữ liệu phòng công khai:
 * - TUYỆT ĐỐI ẩn `hostToken` và mảng `questions` gốc.
 * - Khi câu hỏi đang mở (`status === 'active'` và `answerRevealed === false`),
 *   CHỈ gửi `prompt`, `options`, `skillTag` (và `focusWord`), KHÔNG gửi `correctIndex` hoặc `explanation`.
 */
export function buildPublicClassroomSession(
  session: StoredClassroomSession,
  submissions: readonly ClassroomSubmission[]
): ClassroomSessionPublic {
  let totalDamage = 0;
  const participantSet = new Set<string>();
  const answeredCurrentSet = new Set<string>();
  const seenKeys = new Set<string>();

  for (const sub of submissions) {
    const sid = sub.studentId.trim();
    if (!sid) continue;
    const dedupeKey = `${sid}::${sub.questionIndex}`;
    if (seenKeys.has(dedupeKey)) continue;
    seenKeys.add(dedupeKey);

    totalDamage += Math.max(0, sub.damageDealt);
    participantSet.add(sid);
    if (sub.questionIndex === session.currentQuestionIndex) {
      answeredCurrentSet.add(sid);
    }
  }

  const bossCurrentHp = Math.max(0, session.bossMaxHp - totalDamage);
  const answerRevealed = Boolean(
    session.settings.answerRevealed || session.status === 'finished'
  );

  let currentQuestion: ClassroomPublicQuestion | null = null;
  if (
    session.status !== 'lobby' &&
    session.currentQuestionIndex >= 0 &&
    session.currentQuestionIndex < session.questions.length
  ) {
    const rawQ = session.questions[session.currentQuestionIndex];
    currentQuestion = {
      id: rawQ.id,
      index: session.currentQuestionIndex,
      prompt: rawQ.prompt,
      options: [...rawQ.options],
      skillTag: rawQ.skillTag || 'vocab',
      ...(rawQ.focusWord ? { focusWord: rawQ.focusWord } : {}),
      ...(answerRevealed
        ? {
            correctIndex: rawQ.correctIndex,
            explanation: rawQ.explanation ?? '',
          }
        : {}),
    };
  }

  return {
    roomCode: session.roomCode,
    title: session.title,
    bossName: session.bossName,
    bossArchetype: session.bossArchetype,
    bossMaxHp: session.bossMaxHp,
    bossCurrentHp,
    status: session.status,
    currentQuestionIndex: session.currentQuestionIndex,
    totalQuestions: session.questions.length,
    questionStartedAt: session.questionStartedAt,
    answerRevealed,
    currentQuestion,
    settings: {
      expectedStudents: session.settings.expectedStudents,
      timeLimitSec: session.settings.timeLimitSec,
      sourceType: session.settings.sourceType,
      presetId: session.settings.presetId,
      uiLanguage: session.settings.uiLanguage,
      answerRevealed,
    },
    answeredCount: answeredCurrentSet.size,
    participantCount: participantSet.size,
    createdAt: session.createdAt,
  };
}

function buildQuestionsFromCapturedWords(
  words: readonly CapturedWordRecord[]
): ClassroomQuestion[] {
  const fallbackFillers = [
    'resilient',
    'idempotent',
    'pragmatic',
    'ubiquitous',
    'mitigate',
    'ephemeral',
  ];

  const allWords = words.map((w) => w.word.trim()).filter(Boolean);
  for (const fw of fallbackFillers) {
    if (!allWords.some((existing) => existing.toLowerCase() === fw.toLowerCase())) {
      allWords.push(fw);
    }
  }

  const questions: ClassroomQuestion[] = [];
  const slice = words.slice(0, 20);

  for (let i = 0; i < slice.length; i += 1) {
    const item = slice[i];
    const targetWord = item.word.trim();
    if (!targetWord) continue;

    // Nếu có meaningHint thì ưu tiên dùng parseCustomClassroomLines nếu toàn bộ có meaningHint;
    // hoặc sinh câu điền khuyết theo contextSentence gốc
    const escaped = targetWord.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const context = item.contextSentence?.trim() || '';
    const hasWordInContext =
      context.length > 0 && new RegExp(`\\b${escaped}\\b`, 'i').test(context);

    const distractors: string[] = [];
    for (let step = 1; step <= allWords.length && distractors.length < 3; step += 1) {
      const candidate = allWords[(i + step) % allWords.length];
      if (
        candidate.toLowerCase() !== targetWord.toLowerCase() &&
        !distractors.some((d) => d.toLowerCase() === candidate.toLowerCase())
      ) {
        distractors.push(candidate);
      }
    }
    while (distractors.length < 3) {
      distractors.push(`option_${distractors.length + 1}`);
    }

    const correctIndex = (i * 3 + targetWord.length) % 4;
    const options: string[] = [];
    let dIdx = 0;
    for (let optIdx = 0; optIdx < 4; optIdx += 1) {
      if (optIdx === correctIndex) {
        options.push(targetWord);
      } else {
        options.push(distractors[dIdx]);
        dIdx += 1;
      }
    }

    const blankedContext = hasWordInContext
      ? context.replace(new RegExp(`\\b${escaped}\\b`, 'i'), '____')
      : '';

    const prompt = blankedContext
      ? `Fill in the blank: "${blankedContext}"${
          item.meaningHint ? ` (Gợi ý: ${item.meaningHint})` : ''
        }`
      : item.meaningHint
        ? `Chọn từ tiếng Anh khớp với nghĩa "${item.meaningHint}":`
        : `Select the captured vocabulary term from "${
            item.sourceTitle || 'Web Reading'
          }":`;

    questions.push({
      id: `cap_q_${i + 1}`,
      prompt: prompt.slice(0, 600),
      options,
      correctIndex,
      explanation: item.meaningHint
        ? `${targetWord}: ${item.meaningHint}`
        : context || `Đáp án đúng: ${targetWord}`,
      skillTag: 'web_loot',
      focusWord: targetWord,
    });
  }

  return questions;
}

function computePriorStreak(
  submissions: readonly ClassroomSubmission[],
  studentId: string,
  beforeQuestionIndex: number
): number {
  if (beforeQuestionIndex <= 0) return 0;
  const byQ = new Map<number, ClassroomSubmission>();
  for (const sub of submissions) {
    if (sub.studentId === studentId && !byQ.has(sub.questionIndex)) {
      byQ.set(sub.questionIndex, sub);
    }
  }

  let streak = 0;
  for (let q = beforeQuestionIndex - 1; q >= 0; q -= 1) {
    const prev = byQ.get(q);
    if (!prev || !prev.isCorrect) break;
    streak += 1;
  }
  return streak;
}

function resolveBossProfile(
  bossArchetypeRaw: string | undefined,
  bossNameRaw: string | undefined,
  uiLanguage: 'vi' | 'en'
): { bossArchetype: string; bossName: string } {
  const cleanArch = (bossArchetypeRaw || 'obsidian_dragon').trim();
  const matched = CLASSROOM_BOSS_CATALOG.find((b) => b.archetype === cleanArch);
  if (bossNameRaw?.trim()) {
    return {
      bossArchetype: matched?.archetype ?? cleanArch,
      bossName: bossNameRaw.trim().slice(0, 100),
    };
  }
  if (matched) {
    return {
      bossArchetype: matched.archetype,
      bossName: uiLanguage === 'en' ? matched.nameEn : matched.nameVi,
    };
  }
  return {
    bossArchetype: 'obsidian_dragon',
    bossName:
      uiLanguage === 'en'
        ? 'Malakor the Obsidian Wyrm'
        : 'Hắc Long Cổ Ngữ Malakor',
  };
}

/**
 * POST /api/classroom/sessions
 */
export async function handleCreateClassroomSession(
  req: Request,
  res: Response
): Promise<Response> {
  const body = (req.body ?? {}) as Record<string, unknown>;
  const uiLanguage: 'vi' | 'en' = body.uiLanguage === 'en' ? 'en' : 'vi';
  const expectedStudents = Math.max(
    1,
    Math.min(500, Number(body.expectedStudents) || 20)
  );
  const timeLimitSec = Math.max(
    5,
    Math.min(120, Number(body.timeLimitSec) || 20)
  );

  const inferredSource: ClassroomSourceType =
    typeof body.source === 'string'
      ? (body.source as ClassroomSourceType)
      : Array.isArray(body.questions) && body.questions.length > 0
        ? 'questions'
        : typeof body.customText === 'string' && body.customText.trim()
          ? 'custom_text'
          : typeof body.sharedDungeonCode === 'string' &&
              body.sharedDungeonCode.trim()
            ? 'shared_dungeon'
            : typeof body.capturedSyncCode === 'string' &&
                body.capturedSyncCode.trim()
              ? 'captured_words'
              : 'preset';

  let questions: ClassroomQuestion[] = [];
  let defaultTitle =
    uiLanguage === 'en' ? 'LexiQuest Classroom Arena' : 'Đấu Trường Lớp Học LexiQuest';
  let suggestedBossArch =
    typeof body.bossArchetype === 'string' ? body.bossArchetype : undefined;
  let suggestedBossName =
    typeof body.bossName === 'string' ? body.bossName : undefined;

  if (inferredSource === 'questions') {
    questions = sanitizeQuestionsList(body.questions);
    if (questions.length === 0) {
      return res.status(400).json({
        error: 'Danh sách câu hỏi trực tiếp không hợp lệ hoặc trống.',
        code: 'VALIDATION_ERROR',
      });
    }
  } else if (inferredSource === 'custom_text') {
    const rawText = typeof body.customText === 'string' ? body.customText : '';
    questions = parseCustomClassroomLines(rawText);
    if (questions.length === 0) {
      return res.status(400).json({
        error:
          'Không thể trích xuất câu hỏi từ văn bản đã dán. Hãy nhập theo mẫu "word | meaning" hoặc "question | A | B | C | D | correctIndex".',
        code: 'VALIDATION_ERROR',
      });
    }
    defaultTitle =
      uiLanguage === 'en'
        ? `Custom Classroom Deck (${questions.length} Qs)`
        : `Đấu Trường Đề Tự Soạn (${questions.length} câu)`;
  } else if (inferredSource === 'shared_dungeon') {
    const code = normalizeShareCode(String(body.sharedDungeonCode ?? ''));
    if (!isValidShareCode(code)) {
      return res.status(400).json({
        error:
          'Mã Hầm Ngục Chia Sẻ không hợp lệ (cần đúng 6 ký tự chữ/số dễ đọc).',
        code: 'VALIDATION_ERROR',
      });
    }
    const loaded = await loadSharedDungeon(code);
    if (!loaded) {
      return res.status(404).json({
        error: `Không tìm thấy Hầm Ngục Chia Sẻ với mã "${code}".`,
      });
    }
    questions = loaded.record.dungeon.questions.map((q, idx) => ({
      id: `shared_${code}_${idx + 1}`,
      prompt: q.prompt,
      options: [...q.options],
      correctIndex: q.correctIndex,
      explanation: q.explanationVi || undefined,
      skillTag: 'doc_dungeon',
      focusWord: q.focusWord || undefined,
    }));
    defaultTitle = loaded.record.dungeon.dungeonTitleVi || defaultTitle;
    if (!suggestedBossName) {
      suggestedBossName = loaded.record.dungeon.bossNameVi;
    }
  } else if (inferredSource === 'captured_words') {
    const syncCode = normalizeCapturedSyncCode(
      String(body.capturedSyncCode ?? '')
    );
    if (!isValidCapturedSyncCode(syncCode)) {
      return res.status(400).json({
        error: 'Mã đồng bộ Từ Bắt Trên Web phải gồm đúng 6 ký tự chữ/số.',
        code: 'VALIDATION_ERROR',
      });
    }
    const captured = await listCapturedWordsForSyncCode(syncCode);
    if (!captured.words || captured.words.length === 0) {
      return res.status(404).json({
        error: `Không có từ vựng bắt trên web nào đang chờ ôn cho mã "${syncCode}".`,
      });
    }
    questions = buildQuestionsFromCapturedWords(captured.words);
    defaultTitle =
      uiLanguage === 'en'
        ? `Web Loot Arena (${syncCode})`
        : `Đấu Trường Từ Bắt Trên Web (${syncCode})`;
  } else {
    const presetId =
      typeof body.presetId === 'string' ? body.presetId : 'cefr_a2_b1';
    const { preset, questions: presetQs } = getClassroomPresetQuestions(presetId);
    questions = presetQs;
    defaultTitle = uiLanguage === 'en' ? preset.labelEn : preset.labelVi;
    if (!body.bossArchetype) {
      suggestedBossArch = preset.defaultBossArchetype;
    }
  }

  const title =
    typeof body.title === 'string' && body.title.trim()
      ? body.title.trim().slice(0, 120)
      : defaultTitle;
  const { bossArchetype, bossName } = resolveBossProfile(
    suggestedBossArch,
    suggestedBossName,
    uiLanguage
  );
  const bossMaxHp = calculateClassroomBossMaxHp(
    expectedStudents,
    questions.length
  );

  let roomCode = generateClassroomCode();
  for (let attempt = 0; attempt < 8; attempt += 1) {
    if (!memoryClassroomStore.hasSession(roomCode)) break;
    roomCode = generateClassroomCode();
  }

  const hostToken = generateHostToken();
  const createdAt = new Date().toISOString();
  const settings: ClassroomSettings = {
    expectedStudents,
    timeLimitSec,
    sourceType: inferredSource,
    presetId:
      inferredSource === 'preset'
        ? String(body.presetId || 'cefr_a2_b1')
        : undefined,
    uiLanguage,
    answerRevealed: false,
  };

  const storedSession: StoredClassroomSession = {
    roomCode,
    hostToken,
    title,
    bossName,
    bossArchetype,
    bossMaxHp,
    status: 'lobby',
    currentQuestionIndex: 0,
    questionStartedAt: null,
    questions,
    settings,
    createdAt,
  };

  memoryClassroomStore.setSession(storedSession);

  const supabase = getServiceSupabase();
  if (supabase) {
    try {
      const { error } = await supabase.from('classroom_sessions').upsert(
        {
          room_code: roomCode,
          host_token: hostToken,
          title,
          boss_name: bossName,
          boss_archetype: bossArchetype,
          boss_max_hp: bossMaxHp,
          status: 'lobby',
          current_question_index: 0,
          question_started_at: null,
          questions,
          settings,
          created_at: createdAt,
        },
        { onConflict: 'room_code' }
      );
      if (error) {
        if (isMissingTableError(error)) {
          supabaseClassroomMissingUntil = Date.now() + 5 * 60 * 1000;
        }
        console.warn(
          '[POST /api/classroom/sessions] Supabase fallback to memory:',
          error.message
        );
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      console.warn('[POST /api/classroom/sessions] Supabase exception:', msg);
    }
  }

  return res.status(201).json({
    roomCode,
    hostToken,
    session: buildPublicClassroomSession(storedSession, []),
  });
}

/**
 * GET /api/classroom/sessions/:roomCode
 */
export async function handleGetClassroomSession(
  req: Request,
  res: Response
): Promise<Response> {
  const roomCode = normalizeClassroomCode(String(req.params.roomCode ?? ''));
  if (!isValidClassroomCode(roomCode)) {
    return res.status(400).json({
      error: 'Mã phòng lớp học phải gồm đúng 6 chữ số (100000–999999).',
      code: 'VALIDATION_ERROR',
    });
  }

  const loaded = await loadSessionAndSubmissions(roomCode);
  if (!loaded) {
    return res.status(404).json({
      error: `Không tìm thấy phòng học với mã "${roomCode}".`,
    });
  }

  return res.json(
    buildPublicClassroomSession(loaded.session, loaded.submissions)
  );
}

/**
 * POST /api/classroom/sessions/:roomCode/state
 */
export async function handleUpdateClassroomState(
  req: Request,
  res: Response
): Promise<Response> {
  const roomCode = normalizeClassroomCode(String(req.params.roomCode ?? ''));
  if (!isValidClassroomCode(roomCode)) {
    return res.status(400).json({
      error: 'Mã phòng lớp học không hợp lệ.',
      code: 'VALIDATION_ERROR',
    });
  }

  const loaded = await loadSessionAndSubmissions(roomCode);
  if (!loaded) {
    return res.status(404).json({
      error: `Không tìm thấy phòng học với mã "${roomCode}".`,
    });
  }

  const body = (req.body ?? {}) as Record<string, unknown>;
  const providedToken = String(body.hostToken ?? '');
  if (!verifyHostToken(loaded.session.hostToken, providedToken)) {
    return res.status(403).json({
      error: 'Mã xác thực chủ phòng (hostToken) không hợp lệ.',
    });
  }

  const action = String(body.action ?? '');
  const session = loaded.session;
  const nowIso = new Date().toISOString();

  if (action === 'start') {
    if (session.status === 'lobby') {
      session.status = 'active';
      session.currentQuestionIndex = 0;
      session.questionStartedAt = nowIso;
      session.settings = { ...session.settings, answerRevealed: false };
    }
  } else if (action === 'reveal') {
    if (session.status === 'active') {
      session.settings = { ...session.settings, answerRevealed: true };
    }
  } else if (action === 'next') {
    if (session.status === 'active') {
      if (session.currentQuestionIndex + 1 < session.questions.length) {
        session.currentQuestionIndex += 1;
        session.questionStartedAt = nowIso;
        session.settings = { ...session.settings, answerRevealed: false };
      } else {
        session.status = 'finished';
        session.settings = { ...session.settings, answerRevealed: true };
      }
    }
  } else if (action === 'finish') {
    session.status = 'finished';
    session.settings = { ...session.settings, answerRevealed: true };
  } else {
    return res.status(400).json({
      error: 'Hành động chuyển trạng thái không hợp lệ.',
      code: 'VALIDATION_ERROR',
    });
  }

  memoryClassroomStore.setSession(session);

  if (loaded.storage === 'supabase') {
    const supabase = getServiceSupabase();
    if (supabase) {
      try {
        await supabase
          .from('classroom_sessions')
          .update({
            status: session.status,
            current_question_index: session.currentQuestionIndex,
            question_started_at: session.questionStartedAt,
            settings: session.settings,
          })
          .eq('room_code', roomCode);
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : String(err);
        console.warn('[POST /api/classroom/sessions/:roomCode/state]', msg);
      }
    }
  }

  return res.json({
    ok: true,
    session: buildPublicClassroomSession(session, loaded.submissions),
  });
}

/**
 * POST /api/classroom/sessions/:roomCode/answer
 */
export async function handleSubmitClassroomAnswer(
  req: Request,
  res: Response
): Promise<Response> {
  const roomCode = normalizeClassroomCode(String(req.params.roomCode ?? ''));
  if (!isValidClassroomCode(roomCode)) {
    return res.status(400).json({
      error: 'Mã phòng lớp học không hợp lệ.',
      code: 'VALIDATION_ERROR',
    });
  }

  const loaded = await loadSessionAndSubmissions(roomCode);
  if (!loaded) {
    return res.status(404).json({
      error: `Không tìm thấy phòng học với mã "${roomCode}".`,
    });
  }

  const { session, submissions } = loaded;
  if (session.status === 'lobby') {
    return res.status(409).json({
      error: 'Giáo viên chưa bắt đầu trận chiến. Vui lòng chờ ở phòng chờ!',
    });
  }
  if (session.status === 'finished') {
    return res.status(409).json({
      error: 'Trận chiến lớp học đã kết thúc.',
    });
  }

  const body = (req.body ?? {}) as Record<string, unknown>;
  const studentId = String(body.studentId ?? '').trim();
  const studentName = String(body.studentName ?? 'Hiệp Sĩ').trim().slice(0, 40);
  const kRaw = String(body.knightClass ?? 'duelist');
  const knightClass: ClassroomKnightClass =
    kRaw === 'arcanist' || kRaw === 'scholar' ? kRaw : 'duelist';
  const questionIndex = Number(body.questionIndex);
  const chosenIndex = Number(body.chosenIndex);
  const timeLimitMs = Math.max(5, session.settings.timeLimitSec || 20) * 1000;
  const responseMs = Math.max(
    0,
    Math.min(300_000, Math.round(Number(body.responseMs) || 5000))
  );

  if (
    !Number.isInteger(questionIndex) ||
    questionIndex < 0 ||
    questionIndex >= session.questions.length
  ) {
    return res.status(400).json({
      error: 'Chỉ số câu hỏi (questionIndex) không hợp lệ.',
      code: 'VALIDATION_ERROR',
    });
  }

  const question = session.questions[questionIndex];

  // Kiểm tra idempotent trước: nếu học viên đã nộp câu này rồi thì trả lại đúng kết quả cũ, KHÔNG cộng dồn sát thương
  const existingSubmission = submissions.find(
    (s) => s.studentId === studentId && s.questionIndex === questionIndex
  );

  if (existingSubmission) {
    const priorStreak = computePriorStreak(
      submissions,
      studentId,
      questionIndex
    );
    const attackReplay = calculateClassroomAttackDamage({
      isCorrect: existingSubmission.isCorrect,
      responseMs: existingSubmission.responseMs,
      timeLimitMs,
      streak: priorStreak,
      knightClass: existingSubmission.knightClass,
    });
    const currentTotalDamage = submissions.reduce(
      (sum, s) => sum + Math.max(0, s.damageDealt),
      0
    );
    const bossCurrentHp = Math.max(0, session.bossMaxHp - currentTotalDamage);

    return res.json({
      accepted: false,
      isCorrect: existingSubmission.isCorrect,
      correctIndex: question.correctIndex,
      explanation: question.explanation ?? '',
      damageDealt: existingSubmission.damageDealt,
      isCrit: attackReplay.isCrit,
      bossCurrentHp,
      bossMaxHp: session.bossMaxHp,
      streak: existingSubmission.isCorrect ? priorStreak + 1 : 0,
    });
  }

  if (questionIndex !== session.currentQuestionIndex) {
    return res.status(409).json({
      error: 'Câu hỏi này không còn mở để nộp đáp án.',
    });
  }

  if (session.settings.answerRevealed) {
    return res.status(409).json({
      error: 'Giáo viên đã công bố đáp án cho câu hỏi này.',
    });
  }

  const isCorrect = chosenIndex === question.correctIndex;
  const priorStreak = computePriorStreak(submissions, studentId, questionIndex);
  const { damage, isCrit } = calculateClassroomAttackDamage({
    isCorrect,
    responseMs,
    timeLimitMs,
    streak: priorStreak,
    knightClass,
  });

  const newSubmission: ClassroomSubmission = {
    id: randomUUID(),
    roomCode,
    studentId,
    studentName,
    knightClass,
    questionIndex,
    chosenIndex,
    isCorrect,
    damageDealt: damage,
    responseMs,
    createdAt: new Date().toISOString(),
  };

  let accepted = true;
  let effectiveSubmission = newSubmission;

  if (loaded.storage === 'supabase') {
    const supabase = getServiceSupabase();
    if (supabase) {
      try {
        const { data: inserted, error: insertErr } = await supabase
          .from('classroom_submissions')
          .insert({
            room_code: roomCode,
            student_id: studentId,
            student_name: studentName,
            knight_class: knightClass,
            question_index: questionIndex,
            chosen_index: chosenIndex,
            is_correct: isCorrect,
            damage_dealt: damage,
            response_ms: responseMs,
          })
          .select('*')
          .single();

        if (insertErr) {
          // 23505 = unique_violation (gửi trùng song song)
          if (String(insertErr.code) === '23505') {
            accepted = false;
            const { data: dupRow } = await supabase
              .from('classroom_submissions')
              .select('*')
              .eq('room_code', roomCode)
              .eq('student_id', studentId)
              .eq('question_index', questionIndex)
              .maybeSingle();
            if (dupRow) {
              effectiveSubmission = mapSupabaseSubmissionRow(
                dupRow as Record<string, unknown>
              );
            }
          } else {
            console.warn(
              '[POST /api/classroom/sessions/:roomCode/answer]',
              insertErr.message
            );
          }
        } else if (inserted) {
          effectiveSubmission = mapSupabaseSubmissionRow(
            inserted as Record<string, unknown>
          );
        }
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : String(err);
        console.warn('[classroom answer supabase fallback]', msg);
      }
    }
  }

  const memSave = memoryClassroomStore.saveSubmissionIdempotent(
    effectiveSubmission
  );
  if (!memSave.accepted) {
    accepted = false;
    effectiveSubmission = memSave.stored;
  }

  const allSubmissions = memoryClassroomStore.getSubmissions(roomCode);
  const totalDamage = allSubmissions.reduce(
    (sum, s) => sum + Math.max(0, s.damageDealt),
    0
  );
  const bossCurrentHp = Math.max(0, session.bossMaxHp - totalDamage);

  const effectiveIsCrit = accepted
    ? isCrit
    : calculateClassroomAttackDamage({
        isCorrect: effectiveSubmission.isCorrect,
        responseMs: effectiveSubmission.responseMs,
        timeLimitMs,
        streak: priorStreak,
        knightClass: effectiveSubmission.knightClass,
      }).isCrit;

  return res.json({
    accepted,
    isCorrect: effectiveSubmission.isCorrect,
    correctIndex: question.correctIndex,
    explanation: question.explanation ?? '',
    damageDealt: effectiveSubmission.damageDealt,
    isCrit: effectiveIsCrit,
    bossCurrentHp,
    bossMaxHp: session.bossMaxHp,
    streak: effectiveSubmission.isCorrect ? priorStreak + 1 : 0,
  });
}

/**
 * GET /api/classroom/sessions/:roomCode/report
 */
export async function handleGetClassroomReport(
  req: Request,
  res: Response
): Promise<Response> {
  const roomCode = normalizeClassroomCode(String(req.params.roomCode ?? ''));
  if (!isValidClassroomCode(roomCode)) {
    return res.status(400).json({
      error: 'Mã phòng lớp học không hợp lệ.',
      code: 'VALIDATION_ERROR',
    });
  }

  const loaded = await loadSessionAndSubmissions(roomCode);
  if (!loaded) {
    return res.status(404).json({
      error: `Không tìm thấy phòng học với mã "${roomCode}".`,
    });
  }

  const report: ClassroomReport = aggregateClassroomReport(
    {
      roomCode: loaded.session.roomCode,
      title: loaded.session.title,
      bossName: loaded.session.bossName,
      bossArchetype: loaded.session.bossArchetype,
      bossMaxHp: loaded.session.bossMaxHp,
      questions: loaded.session.questions,
    },
    loaded.submissions
  );

  return res.json(report);
}

export function registerClassroomArenaRoutes(app: Express): void {
  const createLimiter = createRateLimitMiddleware({
    maxRequests: 25,
    windowMs: 10 * 60 * 1000,
    message: 'Bạn tạo phòng lớp học quá nhanh. Vui lòng chờ ít phút.',
  });
  const readLimiter = createRateLimitMiddleware({
    maxRequests: 180,
    windowMs: 60 * 1000,
    message: 'Tần suất làm mới trạng thái phòng quá cao.',
  });
  const stateLimiter = createRateLimitMiddleware({
    maxRequests: 90,
    windowMs: 60 * 1000,
    message: 'Bạn chuyển trạng thái câu hỏi quá nhanh.',
  });
  const answerLimiter = createRateLimitMiddleware({
    maxRequests: 180,
    windowMs: 60 * 1000,
    message: 'Tần suất gửi đáp án từ mạng lớp học quá nhanh, vui lòng thử lại.',
  });

  app.post(
    '/api/classroom/sessions',
    createLimiter,
    validateRequest({ body: classroomCreateSessionSchema }),
    handleCreateClassroomSession
  );

  app.get(
    '/api/classroom/sessions/:roomCode',
    readLimiter,
    validateRequest({ params: classroomRoomCodeParamSchema }),
    handleGetClassroomSession
  );

  app.post(
    '/api/classroom/sessions/:roomCode/state',
    stateLimiter,
    validateRequest({
      params: classroomRoomCodeParamSchema,
      body: classroomUpdateStateSchema,
    }),
    handleUpdateClassroomState
  );

  app.post(
    '/api/classroom/sessions/:roomCode/answer',
    answerLimiter,
    validateRequest({
      params: classroomRoomCodeParamSchema,
      body: classroomSubmitAnswerSchema,
    }),
    handleSubmitClassroomAnswer
  );

  app.get(
    '/api/classroom/sessions/:roomCode/report',
    readLimiter,
    validateRequest({ params: classroomRoomCodeParamSchema }),
    handleGetClassroomReport
  );
}
