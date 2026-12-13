import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { Express, Request, Response } from 'express';
import {
  dailyDungeonSubmitSchema,
  towerLeaderboardSubmitSchema,
} from './apiSchemas';
import { validateRequest } from './validation';

const UTC_PLUS_7_OFFSET_MS = 7 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;

export const MIN_DAILY_CLEAR_TIME_MS = 8000;
export const MAX_DAILY_SCORE = 50000;
export const MIN_PLAYER_NAME_LEN = 1;
export const MAX_PLAYER_NAME_LEN = 24;

export interface DailyDungeonModifier {
  id: string;
  nameVi: string;
  shortTagVi: string;
  descriptionVi: string;
  accentColor: string;
  enemyHpMult: number;
  enemyAtkMult: number;
  parryTimeDeltaSec: number;
  dodgeTimeDeltaSec: number;
  scoreBonusPct: number;
}

export const DAILY_DUNGEON_MODIFIERS: DailyDungeonModifier[] = [
  {
    id: 'chrono_surge',
    nameVi: 'Xung Nhịp Thời Không',
    shortTagVi: '-2s Đỡ/Né · +20% Điểm',
    descriptionVi:
      'Dòng thời gian bị bóp méo: thời gian Parry và Né đòn giảm 2 giây, bù lại tổng điểm Hầm Ngục tăng +20%.',
    accentColor: '#38bdf8',
    enemyHpMult: 1.0,
    enemyAtkMult: 1.1,
    parryTimeDeltaSec: -2,
    dodgeTimeDeltaSec: -2,
    scoreBonusPct: 0.2,
  },
  {
    id: 'obsidian_fortress',
    nameVi: 'Thành Quách Hắc Diện',
    shortTagVi: '+35% HP Quái · +15% Điểm',
    descriptionVi:
      'Quái vật được bọc giáp cổ ngữ dày đặc (+35% HP tối đa), yêu cầu chuỗi combo dài và đòn Trọng Kích chuẩn xác.',
    accentColor: '#f43f5e',
    enemyHpMult: 1.35,
    enemyAtkMult: 1.0,
    parryTimeDeltaSec: 0,
    dodgeTimeDeltaSec: 0,
    scoreBonusPct: 0.15,
  },
  {
    id: 'blood_moon',
    nameVi: 'Huyết Nguyệt Cuồng Nộ',
    shortTagVi: '+30% ATK Quái · +25% Điểm',
    descriptionVi:
      'Ánh trăng đỏ khiến quái vật đánh đau hơn +30%. Trả lời sai hoặc đỡ trượt sẽ trả giá đắt, nhưng thưởng +25% điểm.',
    accentColor: '#fb7185',
    enemyHpMult: 1.05,
    enemyAtkMult: 1.3,
    parryTimeDeltaSec: -1,
    dodgeTimeDeltaSec: -1,
    scoreBonusPct: 0.25,
  },
  {
    id: 'arcane_clarity',
    nameVi: 'Minh Triết Cổ Ngữ',
    shortTagVi: '+2s Parry · +10% Điểm',
    descriptionVi:
      'Khí trời quang đãng giúp tăng +2 giây cửa sổ Parry và +1 giây Né đòn, nhưng quái vật có thêm +20% HP.',
    accentColor: '#10b981',
    enemyHpMult: 1.2,
    enemyAtkMult: 1.0,
    parryTimeDeltaSec: 2,
    dodgeTimeDeltaSec: 1,
    scoreBonusPct: 0.1,
  },
  {
    id: 'gilded_labyrinth',
    nameVi: 'Mê Cung Hoàng Kim',
    shortTagVi: '+15% HP/ATK · +18% Điểm',
    descriptionVi:
      'Phế tích vàng ròng đánh thức hộ vệ tinh anh (+15% HP và +15% ATK). Hạ gục nhanh để bứt phá điểm thưởng +18%.',
    accentColor: '#f59e0b',
    enemyHpMult: 1.15,
    enemyAtkMult: 1.15,
    parryTimeDeltaSec: 0,
    dodgeTimeDeltaSec: -1,
    scoreBonusPct: 0.18,
  },
  {
    id: 'whispering_storm',
    nameVi: 'Bão Thì Thầm',
    shortTagVi: '+25% HP · -1s Né · +22% Điểm',
    descriptionVi:
      'Gió bão gào thét giữa hầm ngục (+25% HP quái, -1s thời gian Né). Giữ nhịp combo cao để nhân thêm +22% điểm.',
    accentColor: '#a78bfa',
    enemyHpMult: 1.25,
    enemyAtkMult: 1.1,
    parryTimeDeltaSec: -1,
    dodgeTimeDeltaSec: -1,
    scoreBonusPct: 0.22,
  },
];

export interface DailyDungeonConfig {
  runDate: string; // YYYY-MM-DD (UTC+7)
  seed: number; // uint32
  modifier: DailyDungeonModifier;
  monsterIndices: number[];
  vocabIndices: number[];
  msUntilReset: number;
  secondsUntilReset: number;
  resetAtIso: string;
}

export interface DailyDungeonSubmitPayload {
  playerId: string;
  playerName: string;
  runDate: string;
  score: number;
  maxCombo: number;
  clearTimeMs: number;
  loadoutSnapshot?: Record<string, unknown> | null;
}

export interface TowerLeaderboardSubmitPayload {
  playerId: string;
  playerName: string;
  highestFloor: number;
  heroLevel?: number;
  loadoutSnapshot?: Record<string, unknown> | null;
}

export interface ValidationResult<T> {
  valid: boolean;
  error?: string;
  data?: T;
}

/**
 * Trả về ngày hiện tại theo múi giờ UTC+7 dạng YYYY-MM-DD.
 */
export function getUtcPlus7DateKey(now: Date = new Date()): string {
  const shifted = new Date(now.getTime() + UTC_PLUS_7_OFFSET_MS);
  const year = shifted.getUTCFullYear();
  const month = String(shifted.getUTCMonth() + 1).padStart(2, '0');
  const day = String(shifted.getUTCDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * Tính số mili-giây còn lại cho tới 00:00:00 ngày tiếp theo theo múi giờ UTC+7.
 */
export function getTimeUntilUtcPlus7Reset(now: Date = new Date()): {
  msUntilReset: number;
  secondsUntilReset: number;
  resetAtIso: string;
} {
  const shiftedMs = now.getTime() + UTC_PLUS_7_OFFSET_MS;
  const currentDayStartShifted = Math.floor(shiftedMs / DAY_MS) * DAY_MS;
  const nextMidnightUtcMs = currentDayStartShifted + DAY_MS - UTC_PLUS_7_OFFSET_MS;
  const msUntilReset = Math.max(0, nextMidnightUtcMs - now.getTime());
  return {
    msUntilReset,
    secondsUntilReset: Math.ceil(msUntilReset / 1000),
    resetAtIso: new Date(nextMidnightUtcMs).toISOString(),
  };
}

/**
 * Trả về mã tuần ISO dạng YYYY-Www theo múi giờ UTC+7.
 */
export function getUtcPlus7WeekKey(now: Date = new Date()): string {
  const shifted = new Date(now.getTime() + UTC_PLUS_7_OFFSET_MS);
  const d = new Date(
    Date.UTC(shifted.getUTCFullYear(), shifted.getUTCMonth(), shifted.getUTCDate())
  );
  const dayNum = d.getUTCDay() || 7; // Mon=1 .. Sun=7
  d.setUTCDate(d.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil(((d.getTime() - yearStart.getTime()) / DAY_MS + 1) / 7);
  return `${d.getUTCFullYear()}-W${String(weekNo).padStart(2, '0')}`;
}

/**
 * Chuyển chuỗi ngày YYYY-MM-DD thành hạt giống uint32 ổn định (FNV-1a + avalanche).
 */
export function hashDateSeed(dateKey: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < dateKey.length; i++) {
    h ^= dateKey.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  // Avalanche mix để 2 ngày liền kề khác biệt mạnh
  h ^= h >>> 16;
  h = Math.imul(h, 0x85ebca6b) >>> 0;
  h ^= h >>> 13;
  h = Math.imul(h, 0xc2b2ae35) >>> 0;
  h ^= h >>> 16;
  return h >>> 0;
}

/**
 * Bộ sinh số giả ngẫu nhiên Mulberry32 trả về số thực đều trong [0, 1).
 */
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return function next(): number {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function pickUniqueIndices(
  rng: () => number,
  poolSize: number,
  count: number
): number[] {
  const safeCount = Math.min(count, poolSize);
  const indices = Array.from({ length: poolSize }, (_, i) => i);
  for (let i = indices.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [indices[i], indices[j]] = [indices[j], indices[i]];
  }
  return indices.slice(0, safeCount);
}

/**
 * Sinh cấu hình Daily Dungeon cố định cho một ngày YYYY-MM-DD.
 */
export function generateDailyDungeonConfig(
  runDate: string,
  now: Date = new Date()
): DailyDungeonConfig {
  const seed = hashDateSeed(runDate);
  const rng = mulberry32(seed);

  const modifierIndex = Math.floor(rng() * DAILY_DUNGEON_MODIFIERS.length);
  const modifier = DAILY_DUNGEON_MODIFIERS[modifierIndex];

  // Chọn 5 chỉ số quái vật (trong kho 108 ải) và 12 chỉ số từ vựng/câu hỏi cố định trong ngày
  const monsterIndices = pickUniqueIndices(rng, 108, 5);
  const vocabIndices = pickUniqueIndices(rng, 108, 12);

  const resetInfo = getTimeUntilUtcPlus7Reset(now);

  return {
    runDate,
    seed,
    modifier,
    monsterIndices,
    vocabIndices,
    ...resetInfo,
  };
}

function sanitizeLoadoutSnapshot(raw: unknown): Record<string, unknown> {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return {};
  }
  try {
    const serialized = JSON.stringify(raw);
    if (serialized.length > 24000) {
      return {};
    }
    return JSON.parse(serialized) as Record<string, unknown>;
  } catch {
    return {};
  }
}

/**
 * Kiểm duyệt anti-cheat cho payload nộp điểm Hầm Ngục Ngày.
 */
export function validateDailyDungeonSubmission(
  raw: unknown
): ValidationResult<DailyDungeonSubmitPayload> {
  if (!raw || typeof raw !== 'object') {
    return { valid: false, error: 'Dữ liệu gửi điểm không hợp lệ.' };
  }
  const body = raw as Record<string, unknown>;

  const playerId = typeof body.playerId === 'string' ? body.playerId.trim() : '';
  if (playerId.length < 2 || playerId.length > 64) {
    return { valid: false, error: 'Mã người chơi (playerId) không hợp lệ.' };
  }

  const playerName =
    typeof body.playerName === 'string' ? body.playerName.trim() : '';
  if (
    playerName.length < MIN_PLAYER_NAME_LEN ||
    playerName.length > MAX_PLAYER_NAME_LEN
  ) {
    return {
      valid: false,
      error: `Tên hiển thị phải dài từ ${MIN_PLAYER_NAME_LEN} đến ${MAX_PLAYER_NAME_LEN} ký tự.`,
    };
  }

  const runDate = typeof body.runDate === 'string' ? body.runDate.trim() : '';
  if (!/^\d{4}-\d{2}-\d{2}$/.test(runDate)) {
    return {
      valid: false,
      error: 'Ngày Hầm Ngục (runDate) phải theo định dạng YYYY-MM-DD.',
    };
  }

  const score = Number(body.score);
  if (!Number.isFinite(score) || score < 0 || score > MAX_DAILY_SCORE) {
    return {
      valid: false,
      error: `Điểm số không hợp lệ (chỉ chấp nhận từ 0 đến ${MAX_DAILY_SCORE}).`,
    };
  }

  const clearTimeMs = Number(body.clearTimeMs);
  if (
    !Number.isFinite(clearTimeMs) ||
    clearTimeMs < MIN_DAILY_CLEAR_TIME_MS ||
    clearTimeMs > 3600000
  ) {
    return {
      valid: false,
      error: `Thời gian hoàn thành không hợp lệ (tối thiểu ${MIN_DAILY_CLEAR_TIME_MS}ms).`,
    };
  }

  const maxCombo =
    body.maxCombo === undefined ? 0 : Number(body.maxCombo);
  if (!Number.isFinite(maxCombo) || maxCombo < 0 || maxCombo > 500) {
    return { valid: false, error: 'Chỉ số maxCombo không hợp lệ.' };
  }

  return {
    valid: true,
    data: {
      playerId,
      playerName,
      runDate,
      score: Math.round(score),
      maxCombo: Math.round(maxCombo),
      clearTimeMs: Math.round(clearTimeMs),
      loadoutSnapshot: sanitizeLoadoutSnapshot(body.loadoutSnapshot),
    },
  };
}

/**
 * Kiểm duyệt payload nộp kỷ lục Tháp Vô Tận hàng tuần.
 */
export function validateTowerLeaderboardSubmission(
  raw: unknown
): ValidationResult<TowerLeaderboardSubmitPayload> {
  if (!raw || typeof raw !== 'object') {
    return { valid: false, error: 'Dữ liệu Tháp Vô Tận không hợp lệ.' };
  }
  const body = raw as Record<string, unknown>;

  const playerId = typeof body.playerId === 'string' ? body.playerId.trim() : '';
  if (playerId.length < 2 || playerId.length > 64) {
    return { valid: false, error: 'Mã người chơi (playerId) không hợp lệ.' };
  }

  const playerName =
    typeof body.playerName === 'string' ? body.playerName.trim() : '';
  if (
    playerName.length < MIN_PLAYER_NAME_LEN ||
    playerName.length > MAX_PLAYER_NAME_LEN
  ) {
    return {
      valid: false,
      error: `Tên hiển thị phải dài từ ${MIN_PLAYER_NAME_LEN} đến ${MAX_PLAYER_NAME_LEN} ký tự.`,
    };
  }

  const highestFloor = Number(body.highestFloor);
  if (
    !Number.isFinite(highestFloor) ||
    !Number.isInteger(highestFloor) ||
    highestFloor < 1 ||
    highestFloor > 9999
  ) {
    return {
      valid: false,
      error: 'Kỷ lục tầng cao nhất (highestFloor) phải là số nguyên >= 1.',
    };
  }

  const rawLevel = body.heroLevel === undefined ? 1 : Number(body.heroLevel);
  const heroLevel =
    Number.isFinite(rawLevel) && rawLevel >= 1
      ? Math.min(999, Math.round(rawLevel))
      : 1;

  return {
    valid: true,
    data: {
      playerId,
      playerName,
      highestFloor,
      heroLevel,
      loadoutSnapshot: sanitizeLoadoutSnapshot(body.loadoutSnapshot),
    },
  };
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

function getReadSupabase(): SupabaseClient | null {
  const serviceClient = getServiceRoleSupabase();
  if (serviceClient) return serviceClient;
  const url = getSupabaseUrl();
  const anonKey =
    process.env.SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_ANON_KEY;
  if (!url || !anonKey) return null;
  return createClient(url, anonKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

export async function handleGetDailyDungeon(_req: Request, res: Response) {
  try {
    const runDate = getUtcPlus7DateKey();
    const dungeon = generateDailyDungeonConfig(runDate);
    const supabase = getReadSupabase();

    if (!supabase) {
      return res.json({
        ...dungeon,
        leaderboard: [],
        supabaseConfigured: false,
        warning:
          'Chưa cấu hình kết nối Supabase nên Bảng Xếp Hạng tạm thời chưa có dữ liệu máy chủ.',
      });
    }

    const { data, error } = await supabase
      .from('daily_dungeon_runs')
      .select(
        'player_id, player_name, run_date, score, max_combo, clear_time_ms, loadout_snapshot, updated_at'
      )
      .eq('run_date', runDate)
      .order('score', { ascending: false })
      .order('clear_time_ms', { ascending: true })
      .limit(20);

    if (error) {
      console.error('[GET /api/daily-dungeon supabase error]', error.message);
      return res.json({
        ...dungeon,
        leaderboard: [],
        supabaseConfigured: true,
        warning: `Chưa khởi tạo bảng daily_dungeon_runs trên Supabase (${error.message}).`,
      });
    }

    return res.json({
      ...dungeon,
      leaderboard: data ?? [],
      supabaseConfigured: true,
    });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Lỗi tải Hầm Ngục Ngày.';
    console.error('[GET /api/daily-dungeon error]', msg);
    return res.status(500).json({ error: 'Không thể tải dữ liệu Hầm Ngục Ngày.' });
  }
}

export async function handleSubmitDailyDungeon(req: Request, res: Response) {
  const check = validateDailyDungeonSubmission(req.body);
  if (!check.valid || !check.data) {
    return res.status(400).json({ error: check.error });
  }

  const today = getUtcPlus7DateKey();
  if (check.data.runDate !== today) {
    return res.status(400).json({
      error: `Lượt chơi thuộc ngày ${check.data.runDate} đã hết hạn (hôm nay là ${today}).`,
    });
  }

  const supabase = getServiceRoleSupabase();
  if (!supabase) {
    return res.status(503).json({
      error:
        'Máy chủ chưa cấu hình SUPABASE_SERVICE_ROLE_KEY nên tạm không thể lưu điểm Hầm Ngục Ngày lên Bảng Xếp Hạng.',
    });
  }

  try {
    const {
      playerId,
      playerName,
      runDate,
      score,
      maxCombo,
      clearTimeMs,
      loadoutSnapshot,
    } = check.data;

    const { data: existing, error: fetchErr } = await supabase
      .from('daily_dungeon_runs')
      .select('score, clear_time_ms, max_combo')
      .eq('player_id', playerId)
      .eq('run_date', runDate)
      .maybeSingle();

    if (fetchErr) {
      console.error('[POST /api/daily-dungeon/submit select error]', fetchErr.message);
      return res.status(502).json({
        error: `Lỗi truy vấn Supabase: ${fetchErr.message}`,
      });
    }

    const isBetter =
      !existing ||
      score > Number(existing.score ?? -1) ||
      (score === Number(existing.score ?? -1) &&
        clearTimeMs < Number(existing.clear_time_ms ?? Number.MAX_SAFE_INTEGER));

    if (!isBetter) {
      return res.json({
        ok: true,
        updated: false,
        message: `Đã hoàn thành Hầm Ngục! Kỷ lục hôm nay vẫn là ${existing.score} điểm.`,
        bestScore: existing.score,
        bestClearTimeMs: existing.clear_time_ms,
      });
    }

    const nowIso = new Date().toISOString();
    const record = {
      player_id: playerId,
      player_name: playerName,
      run_date: runDate,
      score,
      max_combo: maxCombo,
      clear_time_ms: clearTimeMs,
      loadout_snapshot: loadoutSnapshot ?? {},
      updated_at: nowIso,
    };

    const { error: upsertErr } = await supabase
      .from('daily_dungeon_runs')
      .upsert(record, { onConflict: 'player_id,run_date' });

    if (upsertErr) {
      console.error('[POST /api/daily-dungeon/submit upsert error]', upsertErr.message);
      return res.status(502).json({
        error: `Lỗi lưu kỷ lục Hầm Ngục Ngày: ${upsertErr.message}`,
      });
    }

    return res.json({
      ok: true,
      updated: true,
      message: existing
        ? `Phá kỷ lục cá nhân mới: ${score.toLocaleString('vi-VN')} điểm!`
        : `Đã ghi danh Hầm Ngục Ngày: ${score.toLocaleString('vi-VN')} điểm!`,
      record,
    });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Lỗi gửi điểm Hầm Ngục.';
    console.error('[POST /api/daily-dungeon/submit error]', msg);
    return res.status(500).json({ error: 'Lỗi máy chủ khi lưu điểm Hầm Ngục Ngày.' });
  }
}

export async function handleGetTowerLeaderboard(_req: Request, res: Response) {
  try {
    const weekKey = getUtcPlus7WeekKey();
    const supabase = getReadSupabase();

    if (!supabase) {
      return res.json({
        weekKey,
        leaderboard: [],
        supabaseConfigured: false,
        warning:
          'Chưa cấu hình kết nối Supabase nên Bảng Xếp Hạng Tháp Tuần tạm thời chưa có dữ liệu.',
      });
    }

    const { data, error } = await supabase
      .from('tower_leaderboard')
      .select(
        'player_id, player_name, week_key, highest_floor, hero_level, loadout_snapshot, updated_at'
      )
      .eq('week_key', weekKey)
      .order('highest_floor', { ascending: false })
      .order('updated_at', { ascending: true })
      .limit(20);

    if (error) {
      console.error('[GET /api/leaderboard/tower supabase error]', error.message);
      return res.json({
        weekKey,
        leaderboard: [],
        supabaseConfigured: true,
        warning: `Chưa khởi tạo bảng tower_leaderboard trên Supabase (${error.message}).`,
      });
    }

    return res.json({
      weekKey,
      leaderboard: data ?? [],
      supabaseConfigured: true,
    });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Lỗi tải BXH Tháp Vô Tận.';
    console.error('[GET /api/leaderboard/tower error]', msg);
    return res.status(500).json({ error: 'Không thể tải Bảng Xếp Hạng Tháp Vô Tận.' });
  }
}

export async function handleSubmitTowerLeaderboard(req: Request, res: Response) {
  const check = validateTowerLeaderboardSubmission(req.body);
  if (!check.valid || !check.data) {
    return res.status(400).json({ error: check.error });
  }

  const supabase = getServiceRoleSupabase();
  if (!supabase) {
    return res.status(503).json({
      error:
        'Máy chủ chưa cấu hình SUPABASE_SERVICE_ROLE_KEY nên tạm không thể cập nhật Bảng Xếp Hạng Tháp Vô Tận.',
    });
  }

  try {
    const weekKey = getUtcPlus7WeekKey();
    const { playerId, playerName, highestFloor, heroLevel, loadoutSnapshot } =
      check.data;

    const { data: existing, error: fetchErr } = await supabase
      .from('tower_leaderboard')
      .select('highest_floor')
      .eq('player_id', playerId)
      .eq('week_key', weekKey)
      .maybeSingle();

    if (fetchErr) {
      console.error('[POST /api/leaderboard/tower select error]', fetchErr.message);
      return res.status(502).json({
        error: `Lỗi truy vấn Supabase: ${fetchErr.message}`,
      });
    }

    const prevBest = existing ? Number(existing.highest_floor ?? 0) : 0;
    const isHigher = highestFloor > prevBest;
    const finalFloor = Math.max(prevBest, highestFloor);

    // Chỉ cập nhật khi đạt tầng cao hơn hoặc bằng kỷ lục tuần (để làm mới loadoutSnapshot)
    if (existing && highestFloor < prevBest) {
      return res.json({
        ok: true,
        updated: false,
        weekKey,
        highestFloor: prevBest,
        message: `Kỷ lục Tháp tuần ${weekKey} của bạn vẫn là Tầng ${prevBest}.`,
      });
    }

    const nowIso = new Date().toISOString();
    const record = {
      player_id: playerId,
      player_name: playerName,
      week_key: weekKey,
      highest_floor: finalFloor,
      hero_level: heroLevel ?? 1,
      loadout_snapshot: loadoutSnapshot ?? {},
      updated_at: nowIso,
    };

    const { error: upsertErr } = await supabase
      .from('tower_leaderboard')
      .upsert(record, { onConflict: 'player_id,week_key' });

    if (upsertErr) {
      console.error('[POST /api/leaderboard/tower upsert error]', upsertErr.message);
      return res.status(502).json({
        error: `Lỗi lưu kỷ lục Tháp Vô Tận: ${upsertErr.message}`,
      });
    }

    return res.json({
      ok: true,
      updated: true,
      improved: isHigher,
      weekKey,
      record,
      message: `Đã cập nhật BXH Tháp tuần ${weekKey}: Tầng ${finalFloor}!`,
    });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Lỗi lưu BXH Tháp.';
    console.error('[POST /api/leaderboard/tower error]', msg);
    return res.status(500).json({ error: 'Lỗi máy chủ khi lưu BXH Tháp Vô Tận.' });
  }
}

export function registerDailyDungeonRoutes(app: Express): void {
  app.get('/api/daily-dungeon', handleGetDailyDungeon);
  app.post(
    '/api/daily-dungeon/submit',
    validateRequest({ body: dailyDungeonSubmitSchema }),
    handleSubmitDailyDungeon
  );
  app.get('/api/leaderboard/tower', handleGetTowerLeaderboard);
  app.post(
    '/api/leaderboard/tower',
    validateRequest({ body: towerLeaderboardSubmitSchema }),
    handleSubmitTowerLeaderboard
  );
}
