import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { Express, Request, Response } from 'express';
import type { UiLanguage } from '../types/game';
import {
  DOC_BOSS_ARCHETYPES,
  type DocBossArchetype,
  type DocDungeonDifficulty,
  type DocDungeonResult,
} from '../utils/docDungeon';
import {
  shareCodeParamSchema,
  shareDungeonSchema,
  shareDungeonScoreSchema,
} from './apiSchemas';
import { createRateLimitMiddleware } from './ttsCache';
import { validateRequest } from './validation';

/**
 * Readable 6-character share code alphabet (excludes 0, O, 1, I to avoid visual ambiguity).
 */
export const SHARE_CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export const SHARE_CODE_LENGTH = 6;
export const MAX_MEMORY_SHARED_DUNGEONS = 200;
export const MAX_SHARED_DUNGEON_PAYLOAD_BYTES = 200 * 1024; // 200KB

const SHARE_CODE_REGEX = /^[A-HJ-NP-Z2-9]{6}$/;

export interface SharedDungeonLeaderboardEntry {
  playerName: string;
  score: number;
  accuracy: number;
  clearedAt: string;
}

export interface StoredSharedDungeon {
  code: string;
  dungeon: DocDungeonResult;
  uiLanguage: UiLanguage;
  authorName: string;
  playCount: number;
  leaderboard: SharedDungeonLeaderboardEntry[];
  createdAt: string;
}

/**
 * Generates a readable share code using only unambiguous uppercase letters and digits (no 0/O/1/I).
 */
export function generateShareCode(
  length = SHARE_CODE_LENGTH,
  randomFn: () => number = Math.random
): string {
  const safeLen = Math.max(4, Math.min(12, Math.floor(length)));
  let code = '';
  for (let i = 0; i < safeLen; i++) {
    const idx = Math.floor(randomFn() * SHARE_CODE_ALPHABET.length);
    const clampedIdx = Math.max(0, Math.min(SHARE_CODE_ALPHABET.length - 1, idx));
    code += SHARE_CODE_ALPHABET[clampedIdx];
  }
  return code;
}

/**
 * Normalizes a user-entered share code by stripping whitespace/hyphens and uppercasing.
 */
export function normalizeShareCode(raw: string): string {
  return String(raw ?? '')
    .trim()
    .replace(/[\s-]+/g, '')
    .toUpperCase();
}

export function isValidShareCode(raw: string): boolean {
  return SHARE_CODE_REGEX.test(normalizeShareCode(raw));
}

function sanitizeLeaderboardEntry(
  raw: Partial<SharedDungeonLeaderboardEntry> | null | undefined
): SharedDungeonLeaderboardEntry | null {
  if (!raw || typeof raw !== 'object') return null;
  const playerName =
    typeof raw.playerName === 'string' && raw.playerName.trim()
      ? raw.playerName.trim().slice(0, 32)
      : 'Scholar';
  const rawScore = Number(raw.score);
  const score =
    Number.isFinite(rawScore) && rawScore >= 0 ? Math.round(rawScore) : 0;
  const rawAcc = Number(raw.accuracy);
  const accuracy = Number.isFinite(rawAcc)
    ? Math.max(0, Math.min(100, Math.round(rawAcc)))
    : 0;
  const clearedAt =
    typeof raw.clearedAt === 'string' && raw.clearedAt.trim()
      ? raw.clearedAt.trim()
      : new Date().toISOString();

  return { playerName, score, accuracy, clearedAt };
}

/**
 * Merges a new clear record into the dungeon's leaderboard:
 * sorted by score descending, then accuracy descending, keeping top `limit` (default 5).
 */
export function mergeDungeonLeaderboard(
  current: readonly SharedDungeonLeaderboardEntry[],
  entry: SharedDungeonLeaderboardEntry,
  limit = 5
): SharedDungeonLeaderboardEntry[] {
  const safeLimit = Math.max(1, Math.min(20, Math.floor(limit)));
  const cleanedCurrent = Array.isArray(current)
    ? current
        .map((item) => sanitizeLeaderboardEntry(item))
        .filter((item): item is SharedDungeonLeaderboardEntry => item !== null)
    : [];
  const cleanedEntry = sanitizeLeaderboardEntry(entry);
  const combined = cleanedEntry
    ? [...cleanedCurrent, cleanedEntry]
    : cleanedCurrent;

  combined.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    if (b.accuracy !== a.accuracy) return b.accuracy - a.accuracy;
    return a.clearedAt.localeCompare(b.clearedAt);
  });

  return combined.slice(0, safeLimit);
}

/**
 * In-memory LRU cache (max 200 entries) so shared dungeons work immediately
 * even before Supabase env vars or SQL migrations are applied.
 */
class SharedDungeonLruStore {
  private readonly maxSize: number;
  private readonly map = new Map<string, StoredSharedDungeon>();

  constructor(maxSize = MAX_MEMORY_SHARED_DUNGEONS) {
    this.maxSize = maxSize;
  }

  get(code: string): StoredSharedDungeon | undefined {
    const record = this.map.get(code);
    if (!record) return undefined;
    this.map.delete(code);
    this.map.set(code, record);
    return record;
  }

  set(code: string, value: StoredSharedDungeon): void {
    if (this.map.has(code)) {
      this.map.delete(code);
    }
    this.map.set(code, value);
    while (this.map.size > this.maxSize) {
      const oldestKey = this.map.keys().next().value;
      if (oldestKey === undefined) break;
      this.map.delete(oldestKey);
    }
  }

  has(code: string): boolean {
    return this.map.has(code);
  }
}

export const memorySharedDungeons = new SharedDungeonLruStore(
  MAX_MEMORY_SHARED_DUNGEONS
);

function getServiceRoleSupabase(): SupabaseClient | null {
  const url = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceKey) return null;
  return createClient(url, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

function validateDungeonPayload(raw: unknown): DocDungeonResult | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return null;
  }
  const obj = raw as Record<string, unknown>;
  const dungeonTitleVi =
    typeof obj.dungeonTitleVi === 'string' ? obj.dungeonTitleVi.trim().slice(0, 100) : '';
  const bossNameVi =
    typeof obj.bossNameVi === 'string' ? obj.bossNameVi.trim().slice(0, 90) : '';
  const summaryVi =
    typeof obj.summaryVi === 'string' ? obj.summaryVi.trim().slice(0, 800) : '';
  const bossArchetype: DocBossArchetype =
    typeof obj.bossArchetype === 'string' &&
    DOC_BOSS_ARCHETYPES.includes(obj.bossArchetype as DocBossArchetype)
      ? (obj.bossArchetype as DocBossArchetype)
      : 'clockwork';
  const difficulty: DocDungeonDifficulty =
    obj.difficulty === 'A2-B1' ||
    obj.difficulty === 'B1-B2' ||
    obj.difficulty === 'B2-C1'
      ? obj.difficulty
      : 'B1-B2';

  if (!dungeonTitleVi || !bossNameVi || !Array.isArray(obj.questions)) {
    return null;
  }

  const questions = obj.questions
    .filter((q): q is DocDungeonResult['questions'][number] => {
      if (!q || typeof q !== 'object' || Array.isArray(q)) return false;
      const rec = q as Record<string, unknown>;
      return (
        typeof rec.prompt === 'string' &&
        rec.prompt.trim().length > 0 &&
        Array.isArray(rec.options) &&
        rec.options.length === 4 &&
        Number.isInteger(Number(rec.correctIndex)) &&
        Number(rec.correctIndex) >= 0 &&
        Number(rec.correctIndex) <= 3
      );
    })
    .slice(0, 8);

  if (questions.length === 0) {
    return null;
  }

  const keyTerms = Array.isArray(obj.keyTerms)
    ? obj.keyTerms
        .filter((t): t is DocDungeonResult['keyTerms'][number] => {
          if (!t || typeof t !== 'object' || Array.isArray(t)) return false;
          const rec = t as Record<string, unknown>;
          return (
            typeof rec.word === 'string' &&
            rec.word.trim().length > 0 &&
            typeof rec.meaningVi === 'string' &&
            rec.meaningVi.trim().length > 0
          );
        })
        .slice(0, 10)
    : [];

  return {
    dungeonTitleVi,
    bossNameVi,
    bossArchetype,
    summaryVi: summaryVi || dungeonTitleVi,
    keyTerms,
    questions,
    difficulty,
    fallback: Boolean(obj.fallback),
  };
}

export async function loadSharedDungeon(
  code: string
): Promise<{ record: StoredSharedDungeon; storage: 'supabase' | 'memory' } | null> {
  const supabase = getServiceRoleSupabase();
  if (supabase) {
    try {
      const { data, error } = await supabase
        .from('shared_dungeons')
        .select('*')
        .eq('code', code)
        .maybeSingle();

      if (!error && data && data.payload) {
        const validated = validateDungeonPayload(data.payload);
        if (validated) {
          const record: StoredSharedDungeon = {
            code: String(data.code || code),
            dungeon: validated,
            uiLanguage: data.ui_language === 'en' ? 'en' : 'vi',
            authorName: String(data.author_name || 'Scholar'),
            playCount: Math.max(0, Number(data.play_count) || 0),
            leaderboard: Array.isArray(data.leaderboard)
              ? (data.leaderboard as SharedDungeonLeaderboardEntry[])
              : [],
            createdAt: String(data.created_at || new Date().toISOString()),
          };
          memorySharedDungeons.set(code, record);
          return { record, storage: 'supabase' };
        }
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      console.warn('[sharedDungeons] Supabase read fallback to memory:', msg);
    }
  }

  const mem = memorySharedDungeons.get(code);
  if (mem) {
    return { record: mem, storage: 'memory' };
  }
  return null;
}

/**
 * POST /api/doc-dungeon/share
 */
export async function handleShareDocDungeon(
  req: Request,
  res: Response
): Promise<Response> {
  const body = (req.body ?? {}) as Record<string, unknown>;
  const dungeon = validateDungeonPayload(body.dungeon);
  if (!dungeon) {
    return res.status(400).json({
      error: 'Invalid dungeon payload. Please generate a dungeon before sharing.',
    });
  }

  const serialized = JSON.stringify(dungeon);
  if (Buffer.byteLength(serialized, 'utf8') > MAX_SHARED_DUNGEON_PAYLOAD_BYTES) {
    return res.status(413).json({
      error: 'Shared dungeon payload exceeds the 200KB limit.',
    });
  }

  const uiLanguage: UiLanguage = body.uiLanguage === 'en' ? 'en' : 'vi';
  const authorName =
    typeof body.authorName === 'string' && body.authorName.trim()
      ? body.authorName.trim().slice(0, 32)
      : 'Scholar';

  let code = generateShareCode(SHARE_CODE_LENGTH);
  for (let attempt = 0; attempt < 5; attempt++) {
    if (!memorySharedDungeons.has(code)) break;
    code = generateShareCode(SHARE_CODE_LENGTH);
  }

  const createdAt = new Date().toISOString();
  const record: StoredSharedDungeon = {
    code,
    dungeon,
    uiLanguage,
    authorName,
    playCount: 0,
    leaderboard: [],
    createdAt,
  };

  memorySharedDungeons.set(code, record);
  let storage: 'supabase' | 'memory' = 'memory';

  const supabase = getServiceRoleSupabase();
  if (supabase) {
    try {
      const { error } = await supabase.from('shared_dungeons').upsert(
        {
          code,
          title: dungeon.dungeonTitleVi,
          boss_name: dungeon.bossNameVi,
          boss_archetype: dungeon.bossArchetype,
          difficulty: dungeon.difficulty,
          ui_language: uiLanguage,
          author_name: authorName,
          payload: dungeon,
          play_count: 0,
          leaderboard: [],
          created_at: createdAt,
        },
        { onConflict: 'code' }
      );
      if (!error) {
        storage = 'supabase';
      } else {
        console.warn('[POST /api/doc-dungeon/share supabase warning]', error.message);
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      console.warn('[POST /api/doc-dungeon/share fallback]', msg);
    }
  }

  return res.json({
    code,
    sharePath: `/?dungeon=${code}`,
    storage,
  });
}

/**
 * GET /api/doc-dungeon/share/:code
 */
export async function handleGetSharedDocDungeon(
  req: Request,
  res: Response
): Promise<Response> {
  const code = normalizeShareCode(String(req.params.code ?? ''));
  if (!isValidShareCode(code)) {
    return res.status(404).json({
      error: `Shared dungeon "${code || ''}" was not found.`,
    });
  }

  const loaded = await loadSharedDungeon(code);
  if (!loaded) {
    return res.status(404).json({
      error: `Shared dungeon "${code}" was not found.`,
    });
  }

  const updatedPlayCount = loaded.record.playCount + 1;
  loaded.record.playCount = updatedPlayCount;
  memorySharedDungeons.set(code, loaded.record);

  if (loaded.storage === 'supabase') {
    const supabase = getServiceRoleSupabase();
    if (supabase) {
      try {
        await supabase
          .from('shared_dungeons')
          .update({ play_count: updatedPlayCount })
          .eq('code', code);
      } catch {
        // Ignore non-critical playCount persistence errors.
      }
    }
  }

  return res.json({
    code: loaded.record.code,
    dungeon: loaded.record.dungeon,
    authorName: loaded.record.authorName,
    playCount: loaded.record.playCount,
    leaderboard: loaded.record.leaderboard,
  });
}

/**
 * POST /api/doc-dungeon/share/:code/score
 */
export async function handleSubmitSharedDungeonScore(
  req: Request,
  res: Response
): Promise<Response> {
  const code = normalizeShareCode(String(req.params.code ?? ''));
  if (!isValidShareCode(code)) {
    return res.status(404).json({
      error: `Shared dungeon "${code || ''}" was not found.`,
    });
  }

  const loaded = await loadSharedDungeon(code);
  if (!loaded) {
    return res.status(404).json({
      error: `Shared dungeon "${code}" was not found.`,
    });
  }

  const body = (req.body ?? {}) as Record<string, unknown>;
  const entry = sanitizeLeaderboardEntry({
    playerName: typeof body.playerName === 'string' ? body.playerName : 'Scholar',
    score: Number(body.score),
    accuracy: Number(body.accuracy),
    clearedAt: typeof body.clearedAt === 'string' ? body.clearedAt : undefined,
  });

  if (!entry) {
    return res.status(400).json({ error: 'Invalid leaderboard score entry.' });
  }

  const nextLeaderboard = mergeDungeonLeaderboard(
    loaded.record.leaderboard,
    entry,
    5
  );
  loaded.record.leaderboard = nextLeaderboard;
  memorySharedDungeons.set(code, loaded.record);

  if (loaded.storage === 'supabase') {
    const supabase = getServiceRoleSupabase();
    if (supabase) {
      try {
        await supabase
          .from('shared_dungeons')
          .update({ leaderboard: nextLeaderboard })
          .eq('code', code);
      } catch {
        // Memory record is already updated.
      }
    }
  }

  return res.json({
    code: loaded.record.code,
    leaderboard: nextLeaderboard,
  });
}

export function registerSharedDungeonRoutes(app: Express): void {
  const shareWriteLimiter = createRateLimitMiddleware({
    maxRequests: 20,
    windowMs: 10 * 60 * 1000,
    message: 'Bạn chia sẻ hầm ngục quá nhanh. Vui lòng đợi một chút.',
  });
  const shareReadLimiter = createRateLimitMiddleware({
    maxRequests: 60,
    windowMs: 60 * 1000,
    message: 'Bạn tra cứu mã hầm ngục quá nhanh.',
  });
  const shareScoreLimiter = createRateLimitMiddleware({
    maxRequests: 30,
    windowMs: 60 * 1000,
    message: 'Bạn gửi điểm quá nhanh.',
  });

  app.post(
    '/api/doc-dungeon/share',
    shareWriteLimiter,
    validateRequest({ body: shareDungeonSchema }),
    handleShareDocDungeon
  );
  app.get(
    '/api/doc-dungeon/share/:code',
    shareReadLimiter,
    validateRequest({ params: shareCodeParamSchema }),
    handleGetSharedDocDungeon
  );
  app.post(
    '/api/doc-dungeon/share/:code/score',
    shareScoreLimiter,
    validateRequest({
      params: shareCodeParamSchema,
      body: shareDungeonScoreSchema,
    }),
    handleSubmitSharedDungeonScore
  );
}
