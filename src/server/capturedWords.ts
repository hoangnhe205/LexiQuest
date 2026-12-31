import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { randomUUID } from 'node:crypto';
import type { Express, Request, Response } from 'express';
import {
  CAPTURED_WORD_SYNC_CODE_PATTERN,
  capturedWordCreateSchema,
  capturedWordIdParamSchema,
  capturedWordMasterSchema,
  capturedWordSyncCodeParamSchema,
} from './apiSchemas';
import { createRateLimitMiddleware } from './ttsCache';
import { validateRequest } from './validation';

export type CapturedWordStatus = 'pending' | 'mastered';

export interface CapturedWordRecord {
  id: string;
  syncCode: string;
  word: string;
  contextSentence: string;
  sourceUrl: string;
  sourceTitle: string;
  meaningHint: string;
  status: CapturedWordStatus;
  createdAt: string;
}

export interface CreateCapturedWordInput {
  syncCode: string;
  word: string;
  contextSentence?: string;
  sourceUrl?: string;
  sourceTitle?: string;
  meaningHint?: string;
}

export const MAX_PENDING_CAPTURED_WORDS = 50;
const MAX_MEMORY_RECORDS_PER_SYNC_CODE = 300;
const MAX_MEMORY_SYNC_CODES = 500;

/**
 * Chuẩn hóa mã đồng bộ 6 ký tự in hoa chữ/số.
 */
export function normalizeCapturedSyncCode(raw: string): string {
  return String(raw ?? '').trim().toUpperCase();
}

export function isValidCapturedSyncCode(raw: string): boolean {
  return CAPTURED_WORD_SYNC_CODE_PATTERN.test(normalizeCapturedSyncCode(raw));
}

/**
 * Chuẩn hóa từ vựng bắt từ web:
 * - Gộp khoảng trắng thừa ở giữa.
 * - Loại bỏ dấu câu/ngoặc kép bao quanh đầu-cuối (giữ lại dấu gạch nối & dấu nháy đơn bên trong từ).
 */
export function normalizeCapturedWord(raw: string): string {
  const collapsed = String(raw ?? '')
    .trim()
    .replace(/\s+/g, ' ');
  const stripped = collapsed
    .replace(/^[^\p{L}\p{N}]+/gu, '')
    .replace(/[^\p{L}\p{N}]+$/gu, '')
    .trim();
  return (stripped || collapsed).slice(0, 80);
}

export function normalizeCapturedWordDedupeKey(word: string): string {
  return normalizeCapturedWord(word).toLowerCase();
}

class CapturedWordsMemoryStore {
  private readonly byId = new Map<string, CapturedWordRecord>();
  private readonly idsBySyncCode = new Map<string, string[]>();
  private seqCounter = 0;

  private ensureSyncBucket(syncCode: string): string[] {
    let bucket = this.idsBySyncCode.get(syncCode);
    if (!bucket) {
      if (this.idsBySyncCode.size >= MAX_MEMORY_SYNC_CODES) {
        const oldestSync = this.idsBySyncCode.keys().next().value;
        if (oldestSync !== undefined) {
          const oldIds = this.idsBySyncCode.get(oldestSync) ?? [];
          for (const id of oldIds) {
            this.byId.delete(id);
          }
          this.idsBySyncCode.delete(oldestSync);
        }
      }
      bucket = [];
      this.idsBySyncCode.set(syncCode, bucket);
    }
    return bucket;
  }

  public createOrDedupePending(input: CreateCapturedWordInput): {
    item: CapturedWordRecord;
    deduplicated: boolean;
  } {
    const syncCode = normalizeCapturedSyncCode(input.syncCode);
    const cleanWord = normalizeCapturedWord(input.word);
    const dedupeKey = cleanWord.toLowerCase();
    const bucket = this.ensureSyncBucket(syncCode);

    // Kiểm tra trùng từ đang ở trạng thái 'pending' của cùng syncCode
    for (let i = bucket.length - 1; i >= 0; i--) {
      const existing = this.byId.get(bucket[i]);
      if (
        existing &&
        existing.status === 'pending' &&
        existing.word.toLowerCase() === dedupeKey
      ) {
        if (!existing.contextSentence && input.contextSentence?.trim()) {
          existing.contextSentence = input.contextSentence.trim().slice(0, 500);
        }
        if (!existing.sourceUrl && input.sourceUrl?.trim()) {
          existing.sourceUrl = input.sourceUrl.trim().slice(0, 1000);
        }
        if (!existing.sourceTitle && input.sourceTitle?.trim()) {
          existing.sourceTitle = input.sourceTitle.trim().slice(0, 300);
        }
        if (!existing.meaningHint && input.meaningHint?.trim()) {
          existing.meaningHint = input.meaningHint.trim().slice(0, 300);
        }
        return { item: { ...existing }, deduplicated: true };
      }
    }

    this.seqCounter += 1;
    const nowMs = Date.now() + (this.seqCounter % 1000 === 0 ? 0 : 0);
    const record: CapturedWordRecord = {
      id: randomUUID(),
      syncCode,
      word: cleanWord,
      contextSentence: String(input.contextSentence ?? '').trim().slice(0, 500),
      sourceUrl: String(input.sourceUrl ?? '').trim().slice(0, 1000),
      sourceTitle: String(input.sourceTitle ?? '').trim().slice(0, 300),
      meaningHint: String(input.meaningHint ?? '').trim().slice(0, 300),
      status: 'pending',
      createdAt: new Date(nowMs).toISOString(),
    };

    this.byId.set(record.id, record);
    bucket.push(record.id);

    while (bucket.length > MAX_MEMORY_RECORDS_PER_SYNC_CODE) {
      const evictedId = bucket.shift();
      if (evictedId) {
        this.byId.delete(evictedId);
      }
    }

    return { item: { ...record }, deduplicated: false };
  }

  public listForSyncCode(syncCodeRaw: string): {
    words: CapturedWordRecord[];
    pendingCount: number;
    masteredCount: number;
  } {
    const syncCode = normalizeCapturedSyncCode(syncCodeRaw);
    const bucket = this.idsBySyncCode.get(syncCode) ?? [];
    const pendingAll: CapturedWordRecord[] = [];
    let masteredCount = 0;

    // Duyệt ngược từ mới nhất về cũ nhất
    for (let i = bucket.length - 1; i >= 0; i--) {
      const rec = this.byId.get(bucket[i]);
      if (!rec) continue;
      if (rec.status === 'mastered') {
        masteredCount += 1;
      } else {
        pendingAll.push({ ...rec });
      }
    }

    return {
      words: pendingAll.slice(0, MAX_PENDING_CAPTURED_WORDS),
      pendingCount: pendingAll.length,
      masteredCount,
    };
  }

  public markMastered(
    id: string,
    syncCodeRaw: string
  ):
    | { ok: true; item: CapturedWordRecord }
    | { ok: false; reason: 'not_found' | 'forbidden' } {
    const rec = this.byId.get(id);
    if (!rec) {
      return { ok: false, reason: 'not_found' };
    }
    const syncCode = normalizeCapturedSyncCode(syncCodeRaw);
    if (rec.syncCode !== syncCode) {
      return { ok: false, reason: 'forbidden' };
    }
    rec.status = 'mastered';
    return { ok: true, item: { ...rec } };
  }

  public clear(): void {
    this.byId.clear();
    this.idsBySyncCode.clear();
    this.seqCounter = 0;
  }
}

export const memoryCapturedWords = new CapturedWordsMemoryStore();

export function resetCapturedWordsMemoryStore(): void {
  memoryCapturedWords.clear();
}

let supabaseTableMissingUntil = 0;

function isMissingTableError(err: { code?: string; message?: string } | null): boolean {
  if (!err) return false;
  const code = String(err.code ?? '');
  const msg = String(err.message ?? '').toLowerCase();
  return (
    code === 'PGRST205' ||
    code === '42P01' ||
    msg.includes('could not find the table') ||
    msg.includes('relation "public.captured_words" does not exist')
  );
}

function getSupabaseClient(): SupabaseClient | null {
  if (process.env.VITEST || process.env.NODE_ENV === 'test') {
    return null;
  }
  if (Date.now() < supabaseTableMissingUntil) {
    return null;
  }
  const url = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
  const key =
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.SUPABASE_ANON_KEY ||
    process.env.VITE_SUPABASE_ANON_KEY;
  if (!url || !key) return null;
  return createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

function mapSupabaseRow(row: Record<string, unknown>): CapturedWordRecord {
  return {
    id: String(row.id ?? ''),
    syncCode: normalizeCapturedSyncCode(String(row.sync_code ?? '')),
    word: String(row.word ?? ''),
    contextSentence: String(row.context_sentence ?? ''),
    sourceUrl: String(row.source_url ?? ''),
    sourceTitle: String(row.source_title ?? ''),
    meaningHint: String(row.meaning_hint ?? ''),
    status: row.status === 'mastered' ? 'mastered' : 'pending',
    createdAt: String(row.created_at ?? new Date().toISOString()),
  };
}

export async function createCapturedWordRecord(
  input: CreateCapturedWordInput,
  options?: { forceMemory?: boolean }
): Promise<{
  item: CapturedWordRecord;
  deduplicated: boolean;
  storage: 'supabase' | 'memory';
}> {
  const syncCode = normalizeCapturedSyncCode(input.syncCode);
  const cleanWord = normalizeCapturedWord(input.word);
  const normalizedPayload: CreateCapturedWordInput = {
    syncCode,
    word: cleanWord,
    contextSentence: input.contextSentence?.trim().slice(0, 500),
    sourceUrl: input.sourceUrl?.trim().slice(0, 1000),
    sourceTitle: input.sourceTitle?.trim().slice(0, 300),
    meaningHint: input.meaningHint?.trim().slice(0, 300),
  };

  const supabase = options?.forceMemory ? null : getSupabaseClient();
  if (supabase) {
    try {
      const { data: existingRows, error: findErr } = await supabase
        .from('captured_words')
        .select('*')
        .eq('sync_code', syncCode)
        .eq('status', 'pending')
        .ilike('word', cleanWord)
        .order('created_at', { ascending: false })
        .limit(5);

      if (!findErr && Array.isArray(existingRows)) {
        const exactMatch = existingRows.find(
          (r) =>
            String(r.word ?? '').trim().toLowerCase() ===
            cleanWord.toLowerCase()
        );
        if (exactMatch) {
          return {
            item: mapSupabaseRow(exactMatch as Record<string, unknown>),
            deduplicated: true,
            storage: 'supabase',
          };
        }
      }

      if (!findErr) {
        const { data: inserted, error: insertErr } = await supabase
          .from('captured_words')
          .insert({
            sync_code: syncCode,
            word: cleanWord,
            context_sentence: normalizedPayload.contextSentence || null,
            source_url: normalizedPayload.sourceUrl || null,
            source_title: normalizedPayload.sourceTitle || null,
            meaning_hint: normalizedPayload.meaningHint || null,
            status: 'pending',
          })
          .select('*')
          .single();

        if (!insertErr && inserted) {
          return {
            item: mapSupabaseRow(inserted as Record<string, unknown>),
            deduplicated: false,
            storage: 'supabase',
          };
        }
        if (insertErr) {
          if (isMissingTableError(insertErr)) {
            supabaseTableMissingUntil = Date.now() + 5 * 60 * 1000;
          }
          console.warn(
            '[POST /api/captured-words] Supabase insert fallback to memory:',
            insertErr.message
          );
        }
      } else {
        if (isMissingTableError(findErr)) {
          supabaseTableMissingUntil = Date.now() + 5 * 60 * 1000;
        }
        console.warn(
          '[POST /api/captured-words] Supabase query fallback to memory:',
          findErr.message
        );
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      console.warn('[POST /api/captured-words] Supabase exception fallback:', msg);
    }
  }

  const memResult = memoryCapturedWords.createOrDedupePending(normalizedPayload);
  return { ...memResult, storage: 'memory' };
}

export async function listCapturedWordsForSyncCode(
  syncCodeRaw: string,
  options?: { forceMemory?: boolean }
): Promise<{
  syncCode: string;
  words: CapturedWordRecord[];
  pendingCount: number;
  masteredCount: number;
  storage: 'supabase' | 'memory';
}> {
  const syncCode = normalizeCapturedSyncCode(syncCodeRaw);
  const supabase = options?.forceMemory ? null : getSupabaseClient();

  if (supabase) {
    try {
      const [pendingRes, masteredRes] = await Promise.all([
        supabase
          .from('captured_words')
          .select('*', { count: 'exact' })
          .eq('sync_code', syncCode)
          .eq('status', 'pending')
          .order('created_at', { ascending: false })
          .limit(MAX_PENDING_CAPTURED_WORDS),
        supabase
          .from('captured_words')
          .select('id', { count: 'exact', head: true })
          .eq('sync_code', syncCode)
          .eq('status', 'mastered'),
      ]);

      if (!pendingRes.error && !masteredRes.error && Array.isArray(pendingRes.data)) {
        const words = pendingRes.data.map((row) =>
          mapSupabaseRow(row as Record<string, unknown>)
        );
        return {
          syncCode,
          words,
          pendingCount: pendingRes.count ?? words.length,
          masteredCount: masteredRes.count ?? 0,
          storage: 'supabase',
        };
      }
      if (isMissingTableError(pendingRes.error) || isMissingTableError(masteredRes.error)) {
        supabaseTableMissingUntil = Date.now() + 5 * 60 * 1000;
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      console.warn('[GET /api/captured-words/:syncCode] fallback to memory:', msg);
    }
  }

  const mem = memoryCapturedWords.listForSyncCode(syncCode);
  return {
    syncCode,
    words: mem.words,
    pendingCount: mem.pendingCount,
    masteredCount: mem.masteredCount,
    storage: 'memory',
  };
}

export async function masterCapturedWordById(
  idRaw: string,
  syncCodeRaw: string,
  options?: { forceMemory?: boolean }
): Promise<
  | { ok: true; item: CapturedWordRecord; storage: 'supabase' | 'memory' }
  | { ok: false; reason: 'not_found' | 'forbidden' }
> {
  const id = String(idRaw ?? '').trim();
  const syncCode = normalizeCapturedSyncCode(syncCodeRaw);
  const supabase = options?.forceMemory ? null : getSupabaseClient();

  if (supabase) {
    try {
      const { data: existing, error: fetchErr } = await supabase
        .from('captured_words')
        .select('*')
        .eq('id', id)
        .maybeSingle();

      if (!fetchErr && existing) {
        const ownerCode = normalizeCapturedSyncCode(
          String((existing as Record<string, unknown>).sync_code ?? '')
        );
        if (ownerCode !== syncCode) {
          return { ok: false, reason: 'forbidden' };
        }

        const { data: updated, error: updateErr } = await supabase
          .from('captured_words')
          .update({ status: 'mastered' })
          .eq('id', id)
          .eq('sync_code', syncCode)
          .select('*')
          .single();

        if (!updateErr && updated) {
          return {
            ok: true,
            item: mapSupabaseRow(updated as Record<string, unknown>),
            storage: 'supabase',
          };
        }
      } else if (!fetchErr && !existing) {
        // Kiểm tra tiếp trong memory fallback phòng trường hợp bản ghi vừa lưu ở memory
        const memFallback = memoryCapturedWords.markMastered(id, syncCode);
        if (memFallback.ok) {
          return { ok: true, item: memFallback.item, storage: 'memory' };
        }
        return { ok: false, reason: 'not_found' };
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      console.warn('[POST /api/captured-words/:id/master] fallback to memory:', msg);
    }
  }

  const memRes = memoryCapturedWords.markMastered(id, syncCode);
  if (!memRes.ok) {
    return memRes;
  }
  return { ok: true, item: memRes.item, storage: 'memory' };
}

/**
 * POST /api/captured-words
 */
export async function handleCreateCapturedWord(
  req: Request,
  res: Response
): Promise<Response> {
  const body = (req.body ?? {}) as Record<string, unknown>;
  const cleanWord = normalizeCapturedWord(String(body.word ?? ''));
  if (!cleanWord) {
    return res.status(400).json({
      error: 'Từ vựng cần bắt (word) không hợp lệ.',
      code: 'VALIDATION_ERROR',
    });
  }

  const result = await createCapturedWordRecord({
    syncCode: String(body.syncCode ?? ''),
    word: cleanWord,
    contextSentence:
      typeof body.contextSentence === 'string' ? body.contextSentence : undefined,
    sourceUrl: typeof body.sourceUrl === 'string' ? body.sourceUrl : undefined,
    sourceTitle:
      typeof body.sourceTitle === 'string' ? body.sourceTitle : undefined,
    meaningHint:
      typeof body.meaningHint === 'string' ? body.meaningHint : undefined,
  });

  return res.json({
    ok: true,
    item: result.item,
    deduplicated: result.deduplicated,
    storage: result.storage,
  });
}

/**
 * GET /api/captured-words/:syncCode
 */
export async function handleListCapturedWords(
  req: Request,
  res: Response
): Promise<Response> {
  const syncCode = String(req.params.syncCode ?? '');
  const result = await listCapturedWordsForSyncCode(syncCode);
  return res.json(result);
}

/**
 * POST /api/captured-words/:id/master
 */
export async function handleMasterCapturedWord(
  req: Request,
  res: Response
): Promise<Response> {
  const id = String(req.params.id ?? '');
  const body = (req.body ?? {}) as Record<string, unknown>;
  const syncCode = String(body.syncCode ?? '');

  const result = await masterCapturedWordById(id, syncCode);
  if (!result.ok) {
    if (result.reason === 'forbidden') {
      return res.status(403).json({
        error:
          'Mã đồng bộ (syncCode) không khớp với chủ sở hữu từ vựng này.',
      });
    }
    return res.status(404).json({
      error: 'Không tìm thấy từ vựng cần đánh dấu thuần hóa.',
    });
  }

  return res.json({
    ok: true,
    item: result.item,
    storage: result.storage,
  });
}

export function registerCapturedWordsRoutes(app: Express): void {
  const writeLimiter = createRateLimitMiddleware({
    maxRequests: 60,
    windowMs: 60 * 1000,
    message: 'Bạn đang bắt từ quá nhanh. Vui lòng chờ vài giây rồi thử lại.',
  });
  const readLimiter = createRateLimitMiddleware({
    maxRequests: 90,
    windowMs: 60 * 1000,
    message: 'Bạn tải danh sách từ quá nhanh.',
  });

  app.post(
    '/api/captured-words',
    writeLimiter,
    validateRequest({ body: capturedWordCreateSchema }),
    handleCreateCapturedWord
  );

  app.get(
    '/api/captured-words/:syncCode',
    readLimiter,
    validateRequest({ params: capturedWordSyncCodeParamSchema }),
    handleListCapturedWords
  );

  app.post(
    '/api/captured-words/:id/master',
    writeLimiter,
    validateRequest({
      params: capturedWordIdParamSchema,
      body: capturedWordMasterSchema,
    }),
    handleMasterCapturedWord
  );
}
