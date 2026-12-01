import { createClient } from '@supabase/supabase-js';
import type { HeroSaveState } from '../types/game';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const supabaseKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;

export const isCloudConfigured = Boolean(supabaseUrl && supabaseKey);

const supabase = isCloudConfigured
  ? createClient(supabaseUrl!, supabaseKey!)
  : null;

function normalizeCode(code: string): string {
  return code.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '');
}

export async function uploadSaveToCloud(
  rawCode: string,
  hero: HeroSaveState
): Promise<{ ok: boolean; message: string; updatedAt?: string }> {
  if (!supabase) {
    return { ok: false, message: 'Chưa cấu hình VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY trong .env' };
  }
  const syncCode = normalizeCode(rawCode);
  if (syncCode.length < 4) {
    return { ok: false, message: 'Mã đồng bộ cần tối thiểu 4 ký tự (chữ/số).' };
  }

  const nowIso = new Date().toISOString();
  const { error } = await supabase.from('hero_saves').upsert({
    sync_code: syncCode,
    save_data: hero,
    updated_at: nowIso,
  });

  if (error) {
    return { ok: false, message: `Lỗi đẩy Cloud: ${error.message}` };
  }
  return { ok: true, message: `Đã lưu lên Cloud với mã ${syncCode}!`, updatedAt: nowIso };
}

export async function downloadSaveFromCloud(
  rawCode: string
): Promise<{ ok: boolean; message: string; data?: HeroSaveState; updatedAt?: string }> {
  if (!supabase) {
    return { ok: false, message: 'Chưa cấu hình Supabase trong .env' };
  }
  const syncCode = normalizeCode(rawCode);
  if (syncCode.length < 4) {
    return { ok: false, message: 'Mã đồng bộ không hợp lệ.' };
  }

  const { data, error } = await supabase
    .from('hero_saves')
    .select('save_data, updated_at')
    .eq('sync_code', syncCode)
    .maybeSingle();

  if (error) {
    return { ok: false, message: `Lỗi tải Cloud: ${error.message}` };
  }
  if (!data?.save_data) {
    return { ok: false, message: `Không tìm thấy dữ liệu với mã ${syncCode}.` };
  }

  return {
    ok: true,
    message: `Đã tải dữ liệu từ mã ${syncCode}!`,
    data: data.save_data as HeroSaveState,
    updatedAt: data.updated_at as string,
  };
}