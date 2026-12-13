import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { Express, Request, Response } from 'express';
import { cloudSaveCodeParamSchema, cloudSavePushSchema } from './apiSchemas';
import { validateRequest } from './validation';

/**
 * Bảng chữ cái dễ đọc cho mã đồng bộ 6 ký tự (loại bỏ O, 0, I, 1 để tránh nhầm lẫn).
 */
export const SYNC_CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export const SYNC_CODE_LENGTH = 6;
export const MAX_CLOUD_SAVE_PAYLOAD_BYTES = 512 * 1024; // 512KB

const SYNC_CODE_REGEX = /^[A-HJ-NP-Z2-9]{6}$/;

/**
 * Chuẩn hóa mã đồng bộ: cắt khoảng trắng và chuyển chữ in hoa.
 */
export function normalizeSyncCode(raw: string): string {
  return String(raw ?? '').trim().toUpperCase();
}

/**
 * Kiểm duyệt mã đồng bộ 6 ký tự in hoa hợp lệ (chỉ gồm chữ-số dễ đọc, không chứa O/0/I/1).
 */
export function isValidSyncCode(raw: string): boolean {
  const normalized = normalizeSyncCode(raw);
  return SYNC_CODE_REGEX.test(normalized);
}

/**
 * Sinh mã đồng bộ 6 ký tự in hoa dễ đọc (bỏ O/0/I/1).
 */
export function generateSyncCode(randomFn: () => number = Math.random): string {
  let code = '';
  for (let i = 0; i < SYNC_CODE_LENGTH; i++) {
    const idx = Math.floor(randomFn() * SYNC_CODE_ALPHABET.length);
    code += SYNC_CODE_ALPHABET[Math.max(0, Math.min(SYNC_CODE_ALPHABET.length - 1, idx))];
  }
  return code;
}

/**
 * Kiểm tra kích thước JSON của heroState không vượt quá giới hạn 512KB.
 */
export function validateCloudSavePayloadSize(heroState: unknown): {
  valid: boolean;
  byteLength: number;
  error?: string;
} {
  if (!heroState || typeof heroState !== 'object' || Array.isArray(heroState)) {
    return {
      valid: false,
      byteLength: 0,
      error: 'Dữ liệu nhân vật (heroState) không hợp lệ.',
    };
  }
  try {
    const serialized = JSON.stringify(heroState);
    const byteLength = Buffer.byteLength(serialized, 'utf8');
    if (byteLength > MAX_CLOUD_SAVE_PAYLOAD_BYTES) {
      return {
        valid: false,
        byteLength,
        error: `Dữ liệu lưu vượt quá giới hạn tối đa ${Math.round(
          MAX_CLOUD_SAVE_PAYLOAD_BYTES / 1024
        )}KB.`,
      };
    }
    return { valid: true, byteLength };
  } catch {
    return {
      valid: false,
      byteLength: 0,
      error: 'Không thể tuần tự hóa dữ liệu nhân vật (heroState).',
    };
  }
}

function getSupabaseUrl(): string | undefined {
  return process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
}

function getServiceRoleSupabase(): SupabaseClient | null {
  const url = getSupabaseUrl();
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceKey) return null;
  return createClient(url, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

export async function handleCloudSavePush(req: Request, res: Response) {
  const body = (req.body ?? {}) as Record<string, unknown>;
  const rawSyncCode = typeof body.syncCode === 'string' ? body.syncCode.trim() : '';
  const rawPlayerName =
    typeof body.playerName === 'string' ? body.playerName.trim() : '';
  const heroState = body.heroState;

  let syncCode: string;
  if (rawSyncCode.length > 0) {
    const normalized = normalizeSyncCode(rawSyncCode);
    if (!isValidSyncCode(normalized)) {
      return res.status(400).json({
        error:
          'Mã đồng bộ không hợp lệ. Mã phải gồm đúng 6 ký tự chữ in hoa hoặc số (không dùng O, 0, I, 1).',
      });
    }
    syncCode = normalized;
  } else {
    syncCode = generateSyncCode();
  }

  const sizeCheck = validateCloudSavePayloadSize(heroState);
  if (!sizeCheck.valid) {
    const status = sizeCheck.byteLength > MAX_CLOUD_SAVE_PAYLOAD_BYTES ? 413 : 400;
    return res.status(status).json({ error: sizeCheck.error });
  }

  const supabase = getServiceRoleSupabase();
  if (!supabase) {
    return res.status(503).json({
      error:
        'Máy chủ chưa cấu hình Supabase (SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY) nên chưa thể đồng bộ Cloud Save.',
    });
  }

  try {
    const updatedAt = new Date().toISOString();
    const playerName = (rawPlayerName || 'Hiệp Sĩ LexiQuest').slice(0, 32);

    const { error } = await supabase.from('hero_saves').upsert(
      {
        sync_code: syncCode,
        player_name: playerName,
        hero_state: heroState,
        updated_at: updatedAt,
      },
      { onConflict: 'sync_code' }
    );

    if (error) {
      console.error('[POST /api/cloud-save/push supabase error]', error.message);
      return res.status(502).json({
        error: `Lỗi lưu Cloud Save lên Supabase: ${error.message}`,
      });
    }

    return res.json({
      syncCode,
      updatedAt,
    });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Lỗi máy chủ khi lưu Cloud Save.';
    console.error('[POST /api/cloud-save/push error]', msg);
    return res.status(500).json({
      error: 'Lỗi máy chủ khi đẩy dữ liệu Cloud Save.',
    });
  }
}

export async function handleCloudSavePull(req: Request, res: Response) {
  const rawCode = String(req.params.code ?? '');
  const syncCode = normalizeSyncCode(rawCode);

  if (!isValidSyncCode(syncCode)) {
    return res.status(400).json({
      error:
        'Mã đồng bộ phải gồm đúng 6 ký tự in hoa dễ đọc (chữ cái và số, bỏ O/0/I/1).',
    });
  }

  const supabase = getServiceRoleSupabase();
  if (!supabase) {
    return res.status(503).json({
      error:
        'Máy chủ chưa cấu hình Supabase (SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY) nên chưa thể tải Cloud Save.',
    });
  }

  try {
    const { data, error } = await supabase
      .from('hero_saves')
      .select('sync_code, player_name, hero_state, updated_at')
      .eq('sync_code', syncCode)
      .maybeSingle();

    if (error) {
      console.error('[GET /api/cloud-save/:code supabase error]', error.message);
      return res.status(502).json({
        error: `Lỗi truy vấn Supabase: ${error.message}`,
      });
    }

    if (!data || !data.hero_state) {
      return res.status(404).json({
        error: `Không tìm thấy bản lưu Cloud với mã ${syncCode}. Hãy kiểm tra lại mã 6 ký tự.`,
      });
    }

    return res.json({
      syncCode: data.sync_code as string,
      playerName: String(data.player_name ?? ''),
      heroState: data.hero_state,
      updatedAt: String(data.updated_at ?? ''),
    });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Lỗi tải Cloud Save.';
    console.error('[GET /api/cloud-save/:code error]', msg);
    return res.status(500).json({
      error: 'Lỗi máy chủ khi tải dữ liệu Cloud Save.',
    });
  }
}

export function registerCloudSaveRoutes(app: Express): void {
  app.post(
    '/api/cloud-save/push',
    validateRequest({ body: cloudSavePushSchema }),
    handleCloudSavePush
  );
  app.get(
    '/api/cloud-save/:code',
    validateRequest({ params: cloudSaveCodeParamSchema }),
    handleCloudSavePull
  );
}
