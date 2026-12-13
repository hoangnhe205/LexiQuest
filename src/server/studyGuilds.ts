import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { Express, Request, Response } from 'express';
import {
  guildContributeSchema,
  guildCreateSchema,
  guildJoinSchema,
  guildLeaveSchema,
  guildMeQuerySchema,
  guildsListQuerySchema,
} from './apiSchemas';
import { getUtcPlus7DateKey, getUtcPlus7WeekKey } from './dailyDungeon';
import { validateRequest } from './validation';
import {
  normalizeHeroClassForServer,
  type NormalizedHeroClass,
  type ValidationResult,
} from './communitySystems';

// ============================================================================
// HẰNG SỐ & KIỂU DỮ LIỆU BANG HỘI HỌC TẬP (STUDY GUILDS)
// ============================================================================

export const GUILD_NAME_MIN = 3;
export const GUILD_NAME_MAX = 32;
export const GUILD_MOTTO_MAX = 80;
export const GUILD_MAX_MEMBERS = 20;
export const GUILD_TOP_LIMIT = 20;
export const GUILD_INVITE_CODE_LENGTH = 6;
export const GUILD_INVITE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export const GUILD_BUFF_BASE_PERCENT = 10;
export const GUILD_BUFF_ENHANCED_PERCENT = 15;
export const GUILD_BUFF_ENHANCED_THRESHOLD = 500;

export const GUILD_CONTRIBUTE_MIN_POINTS = 1;
export const GUILD_CONTRIBUTE_MAX_POINTS = 100;
export const GUILD_CHECKIN_DEFAULT_POINTS = 20;

export const GUILD_EMBLEMS = [
  'flame',
  'shield',
  'book',
  'crown',
  'sword',
  'owl',
] as const;

export type GuildEmblemId = (typeof GUILD_EMBLEMS)[number];
export type GuildMemberRole = 'leader' | 'member';

export interface StudyGuildRecord {
  id: string;
  name: string;
  motto: string;
  emblem: GuildEmblemId;
  inviteCode: string;
  leaderSyncCode: string;
  memberCount: number;
  maxMembers: number;
  weeklyPoints: number;
  weekKey: string;
  guildStreak: number;
  lastActiveDate: string | null;
  buffPercent: number;
  createdAt: string;
  updatedAt: string;
}

export interface StudyGuildMemberRecord {
  guildId: string;
  syncCode: string;
  playerName: string;
  heroClass: NormalizedHeroClass;
  level: number;
  role: GuildMemberRole;
  weeklyContribution: number;
  weekKey: string;
  lastCheckinDate: string | null;
  joinedAt: string;
}

export interface GuildBuffStatus {
  buffPercent: number;
  isEnhanced: boolean;
  nextThreshold: number;
  pointsToNext: number;
  progressPercent: number;
  labelVi: string;
}

export interface GuildCreateInput {
  syncCode: string;
  playerName: string;
  heroClass: NormalizedHeroClass;
  level: number;
  name: string;
  motto: string;
  emblem: GuildEmblemId;
}

export interface GuildJoinInput {
  syncCode: string;
  playerName: string;
  heroClass: NormalizedHeroClass;
  level: number;
  inviteCode: string;
}

export interface GuildContributeInput {
  syncCode: string;
  points: number;
  isCheckin: boolean;
}

// ============================================================================
// HÀM TIỆN ÍCH THUẦN TÚY (EXPORT CHO UNIT TEST)
// ============================================================================

export function getGuildWeekKey(now: Date = new Date()): string {
  return getUtcPlus7WeekKey(now);
}

export function getGuildTodayDate(now: Date = new Date()): string {
  return getUtcPlus7DateKey(now);
}

export function normalizeGuildSyncCode(raw: unknown): string {
  return String(raw ?? '')
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9_-]/g, '');
}

export function normalizeGuildInviteCode(raw: unknown): string {
  return String(raw ?? '')
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '');
}

/**
 * Sinh mã mời Bang Hội 6 ký tự dễ đọc (bỏ O/0/I/1).
 */
export function generateGuildInviteCode(
  randomFn: () => number = Math.random
): string {
  let code = '';
  for (let i = 0; i < GUILD_INVITE_CODE_LENGTH; i += 1) {
    const idx = Math.floor(randomFn() * GUILD_INVITE_ALPHABET.length);
    const safeIdx = Math.max(0, Math.min(GUILD_INVITE_ALPHABET.length - 1, idx));
    code += GUILD_INVITE_ALPHABET[safeIdx];
  }
  return code;
}

export function normalizeGuildEmblem(raw: unknown): GuildEmblemId {
  const val = String(raw ?? '').trim().toLowerCase();
  if ((GUILD_EMBLEMS as readonly string[]).includes(val)) {
    return val as GuildEmblemId;
  }
  return 'shield';
}

/**
 * Kiểm duyệt tên Bang Hội (3..32 ký tự).
 */
export function validateGuildName(raw: unknown): ValidationResult<string> {
  if (typeof raw !== 'string') {
    return { valid: false, error: 'Tên Bang Hội không hợp lệ.' };
  }
  const clean = raw.replace(/\s+/g, ' ').trim();
  if (clean.length < GUILD_NAME_MIN || clean.length > GUILD_NAME_MAX) {
    return {
      valid: false,
      error: `Tên Bang Hội phải dài từ ${GUILD_NAME_MIN} đến ${GUILD_NAME_MAX} ký tự.`,
    };
  }
  if (/[\u0000-\u001F\u007F]/.test(clean)) {
    return { valid: false, error: 'Tên Bang Hội chứa ký tự không hợp lệ.' };
  }
  return { valid: true, data: clean };
}

/**
 * Kiểm duyệt khẩu hiệu Bang Hội (<= 80 ký tự).
 */
export function validateGuildMotto(raw: unknown): ValidationResult<string> {
  if (raw === undefined || raw === null) {
    return { valid: true, data: '' };
  }
  if (typeof raw !== 'string') {
    return { valid: false, error: 'Khẩu hiệu Bang Hội không hợp lệ.' };
  }
  const clean = raw.replace(/\s+/g, ' ').trim();
  if (clean.length > GUILD_MOTTO_MAX) {
    return {
      valid: false,
      error: `Khẩu hiệu Bang Hội tối đa ${GUILD_MOTTO_MAX} ký tự.`,
    };
  }
  if (/[\u0000-\u001F\u007F]/.test(clean)) {
    return { valid: false, error: 'Khẩu hiệu Bang Hội chứa ký tự không hợp lệ.' };
  }
  return { valid: true, data: clean };
}

/**
 * Tính % Buff Bang Hội theo tổng điểm tuần:
 * - Cơ bản khi thuộc Bang: +10%
 * - Khi weekly_points >= 500: +15%
 */
export function computeGuildBuffPercent(weeklyPoints: number): number {
  const safePts = Number.isFinite(weeklyPoints) ? Math.max(0, weeklyPoints) : 0;
  return safePts >= GUILD_BUFF_ENHANCED_THRESHOLD
    ? GUILD_BUFF_ENHANCED_PERCENT
    : GUILD_BUFF_BASE_PERCENT;
}

export function computeGuildBuffStatus(weeklyPoints: number): GuildBuffStatus {
  const safePts = Number.isFinite(weeklyPoints)
    ? Math.max(0, Math.floor(weeklyPoints))
    : 0;
  const buffPercent = computeGuildBuffPercent(safePts);
  const isEnhanced = safePts >= GUILD_BUFF_ENHANCED_THRESHOLD;
  const pointsToNext = Math.max(0, GUILD_BUFF_ENHANCED_THRESHOLD - safePts);
  const progressPercent = Math.min(
    100,
    Math.round((safePts / GUILD_BUFF_ENHANCED_THRESHOLD) * 100)
  );
  const labelVi = isEnhanced
    ? `Buff Bang Hội +${buffPercent}% Vàng & EXP (Đã đạt mốc Tuần!)`
    : `Buff Bang Hội +${buffPercent}% Vàng & EXP (Còn ${pointsToNext} điểm lên +${GUILD_BUFF_ENHANCED_PERCENT}%)`;

  return {
    buffPercent,
    isEnhanced,
    nextThreshold: GUILD_BUFF_ENHANCED_THRESHOLD,
    pointsToNext,
    progressPercent,
    labelVi,
  };
}

/**
 * Tự động reset weekly_points về 0 nếu đã sang week_key mới.
 */
export function resolveWeeklyGuildPoints(
  weeklyPoints: number,
  storedWeekKey: string | null | undefined,
  currentWeekKey: string
): { weeklyPoints: number; weekKey: string; didReset: boolean } {
  const safePts = Number.isFinite(weeklyPoints)
    ? Math.max(0, Math.floor(weeklyPoints))
    : 0;
  if (!storedWeekKey || storedWeekKey !== currentWeekKey) {
    return {
      weeklyPoints: 0,
      weekKey: currentWeekKey,
      didReset: true,
    };
  }
  return {
    weeklyPoints: safePts,
    weekKey: currentWeekKey,
    didReset: false,
  };
}

function parseDateKeyUtcMs(dateKey: string): number | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateKey);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const ms = Date.UTC(year, month - 1, day);
  if (!Number.isFinite(ms)) return null;
  return ms;
}

/**
 * Tính chuỗi hoạt động liên tiếp của Bang Hội (guild_streak) theo ngày UTC+7 (YYYY-MM-DD).
 * - Cùng ngày (diff === 0): giữ nguyên streak (tối thiểu 1).
 * - Ngày kế tiếp (diff === 1): tăng streak + 1.
 * - Ngắt quãng (diff > 1 hoặc chưa có ngày): reset về 1.
 */
export function calculateNextGuildStreak(
  currentStreak: number,
  lastActiveDate: string | null | undefined,
  todayDate: string
): { guildStreak: number; lastActiveDate: string } {
  const safeStreak = Number.isFinite(currentStreak)
    ? Math.max(0, Math.floor(currentStreak))
    : 0;

  if (!lastActiveDate) {
    return { guildStreak: 1, lastActiveDate: todayDate };
  }

  if (lastActiveDate === todayDate) {
    return { guildStreak: Math.max(1, safeStreak), lastActiveDate: todayDate };
  }

  const prevMs = parseDateKeyUtcMs(lastActiveDate);
  const todayMs = parseDateKeyUtcMs(todayDate);
  if (prevMs === null || todayMs === null) {
    return { guildStreak: 1, lastActiveDate: todayDate };
  }

  const dayMs = 24 * 60 * 60 * 1000;
  const diffDays = Math.round((todayMs - prevMs) / dayMs);

  if (diffDays === 1) {
    return { guildStreak: Math.max(1, safeStreak) + 1, lastActiveDate: todayDate };
  }
  if (diffDays === 0) {
    return { guildStreak: Math.max(1, safeStreak), lastActiveDate: todayDate };
  }
  return { guildStreak: 1, lastActiveDate: todayDate };
}

export function hasCheckedInToday(
  lastCheckinDate: string | null | undefined,
  todayDate: string
): boolean {
  return Boolean(lastCheckinDate && lastCheckinDate === todayDate);
}

export function validateGuildCreatePayload(
  raw: unknown
): ValidationResult<GuildCreateInput> {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { valid: false, error: 'Dữ liệu tạo Bang Hội không hợp lệ.' };
  }
  const body = raw as Record<string, unknown>;

  const syncCode = normalizeGuildSyncCode(body.syncCode);
  if (syncCode.length < 3 || syncCode.length > 32) {
    return { valid: false, error: 'Mã định danh người chơi (syncCode) không hợp lệ.' };
  }

  const playerName =
    typeof body.playerName === 'string' ? body.playerName.trim().slice(0, 32) : '';
  if (playerName.length < 1) {
    return { valid: false, error: 'Tên người chơi (playerName) không được bỏ trống.' };
  }

  const level = Number(body.level);
  const safeLevel =
    Number.isFinite(level) && level >= 1 && level <= 99 ? Math.floor(level) : 1;

  const nameCheck = validateGuildName(body.name);
  if (!nameCheck.valid || !nameCheck.data) {
    return { valid: false, error: nameCheck.error };
  }

  const mottoCheck = validateGuildMotto(body.motto);
  if (!mottoCheck.valid) {
    return { valid: false, error: mottoCheck.error };
  }

  return {
    valid: true,
    data: {
      syncCode,
      playerName,
      heroClass: normalizeHeroClassForServer(body.heroClass),
      level: safeLevel,
      name: nameCheck.data,
      motto: mottoCheck.data ?? '',
      emblem: normalizeGuildEmblem(body.emblem),
    },
  };
}

export function validateGuildJoinPayload(
  raw: unknown
): ValidationResult<GuildJoinInput> {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { valid: false, error: 'Dữ liệu gia nhập Bang Hội không hợp lệ.' };
  }
  const body = raw as Record<string, unknown>;

  const syncCode = normalizeGuildSyncCode(body.syncCode);
  if (syncCode.length < 3 || syncCode.length > 32) {
    return { valid: false, error: 'Mã định danh người chơi (syncCode) không hợp lệ.' };
  }

  const playerName =
    typeof body.playerName === 'string' ? body.playerName.trim().slice(0, 32) : '';
  if (playerName.length < 1) {
    return { valid: false, error: 'Tên người chơi (playerName) không được bỏ trống.' };
  }

  const level = Number(body.level);
  const safeLevel =
    Number.isFinite(level) && level >= 1 && level <= 99 ? Math.floor(level) : 1;

  const inviteCode = normalizeGuildInviteCode(body.inviteCode);
  if (inviteCode.length !== GUILD_INVITE_CODE_LENGTH) {
    return {
      valid: false,
      error: `Mã mời Bang Hội phải gồm đúng ${GUILD_INVITE_CODE_LENGTH} ký tự.`,
    };
  }

  return {
    valid: true,
    data: {
      syncCode,
      playerName,
      heroClass: normalizeHeroClassForServer(body.heroClass),
      level: safeLevel,
      inviteCode,
    },
  };
}

export function validateGuildContributePayload(
  raw: unknown
): ValidationResult<GuildContributeInput> {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { valid: false, error: 'Dữ liệu cống hiến Bang Hội không hợp lệ.' };
  }
  const body = raw as Record<string, unknown>;

  const syncCode = normalizeGuildSyncCode(body.syncCode);
  if (syncCode.length < 3 || syncCode.length > 32) {
    return { valid: false, error: 'Mã định danh người chơi (syncCode) không hợp lệ.' };
  }

  const isCheckin = Boolean(body.isCheckin);
  const rawPoints =
    body.points === undefined && isCheckin
      ? GUILD_CHECKIN_DEFAULT_POINTS
      : Number(body.points);

  if (
    !Number.isFinite(rawPoints) ||
    !Number.isInteger(rawPoints) ||
    rawPoints < GUILD_CONTRIBUTE_MIN_POINTS ||
    rawPoints > GUILD_CONTRIBUTE_MAX_POINTS
  ) {
    return {
      valid: false,
      error: `Điểm cống hiến (points) phải là số nguyên từ ${GUILD_CONTRIBUTE_MIN_POINTS} đến ${GUILD_CONTRIBUTE_MAX_POINTS}.`,
    };
  }

  return {
    valid: true,
    data: {
      syncCode,
      points: rawPoints,
      isCheckin,
    },
  };
}

// ============================================================================
// SUPABASE SERVICE ROLE CLIENT & ROW MAPPERS
// ============================================================================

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

function mapGuildRow(
  row: Record<string, unknown>,
  currentWeekKey: string
): StudyGuildRecord {
  const resolved = resolveWeeklyGuildPoints(
    Number(row.weekly_points) || 0,
    typeof row.week_key === 'string' ? row.week_key : null,
    currentWeekKey
  );
  return {
    id: String(row.id ?? ''),
    name: String(row.name ?? 'Bang Hội Học Tập'),
    motto: String(row.motto ?? ''),
    emblem: normalizeGuildEmblem(row.emblem),
    inviteCode: String(row.invite_code ?? ''),
    leaderSyncCode: String(row.leader_sync_code ?? ''),
    memberCount: Math.max(0, Number(row.member_count) || 0),
    maxMembers: Math.max(1, Number(row.max_members) || GUILD_MAX_MEMBERS),
    weeklyPoints: resolved.weeklyPoints,
    weekKey: resolved.weekKey,
    guildStreak: Math.max(0, Number(row.guild_streak) || 0),
    lastActiveDate:
      typeof row.last_active_date === 'string' ? row.last_active_date : null,
    buffPercent: computeGuildBuffPercent(resolved.weeklyPoints),
    createdAt: String(row.created_at ?? new Date().toISOString()),
    updatedAt: String(row.updated_at ?? new Date().toISOString()),
  };
}

function mapMemberRow(
  row: Record<string, unknown>,
  currentWeekKey: string
): StudyGuildMemberRecord {
  const storedWeek = typeof row.week_key === 'string' ? row.week_key : null;
  const weeklyContribution =
    storedWeek && storedWeek !== currentWeekKey
      ? 0
      : Math.max(0, Number(row.weekly_contribution) || 0);
  return {
    guildId: String(row.guild_id ?? ''),
    syncCode: String(row.sync_code ?? ''),
    playerName: String(row.player_name ?? 'Hiệp Sĩ Ẩn Danh'),
    heroClass: normalizeHeroClassForServer(row.hero_class),
    level: Math.max(1, Math.min(99, Number(row.level) || 1)),
    role: row.role === 'leader' ? 'leader' : 'member',
    weeklyContribution,
    weekKey: currentWeekKey,
    lastCheckinDate:
      typeof row.last_checkin_date === 'string' ? row.last_checkin_date : null,
    joinedAt: String(row.joined_at ?? new Date().toISOString()),
  };
}

/**
 * Nếu Bang đã bước sang week_key mới, tự động reset weekly_points & weekly_contribution trên DB.
 */
async function syncGuildWeeklyResetIfNeeded(
  supabase: SupabaseClient,
  guildRow: Record<string, unknown>,
  currentWeekKey: string
): Promise<Record<string, unknown>> {
  const storedWeek =
    typeof guildRow.week_key === 'string' ? guildRow.week_key : null;
  if (storedWeek === currentWeekKey) {
    return guildRow;
  }

  const guildId = String(guildRow.id ?? '');
  const nowIso = new Date().toISOString();

  await supabase
    .from('study_guilds')
    .update({
      weekly_points: 0,
      week_key: currentWeekKey,
      updated_at: nowIso,
    })
    .eq('id', guildId);

  await supabase
    .from('guild_members')
    .update({
      weekly_contribution: 0,
      week_key: currentWeekKey,
    })
    .eq('guild_id', guildId);

  return {
    ...guildRow,
    weekly_points: 0,
    week_key: currentWeekKey,
    updated_at: nowIso,
  };
}

// ============================================================================
// EXPRESS ROUTE HANDLERS
// ============================================================================

export async function handleListGuilds(req: Request, res: Response) {
  const currentWeekKey = getGuildWeekKey();
  const queryText = typeof req.query.q === 'string' ? req.query.q.trim() : '';

  const supabase = getServiceRoleSupabase();
  if (!supabase) {
    return res.json({
      guilds: [],
      weekKey: currentWeekKey,
      supabaseConfigured: false,
      warning:
        'Máy chủ chưa cấu hình Supabase (SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY).',
    });
  }

  try {
    let query = supabase
      .from('study_guilds')
      .select(
        'id, name, motto, emblem, invite_code, leader_sync_code, member_count, max_members, weekly_points, week_key, guild_streak, last_active_date, created_at, updated_at'
      )
      .order('weekly_points', { ascending: false })
      .order('guild_streak', { ascending: false })
      .limit(50);

    if (queryText.length > 0) {
      const safeTerm = queryText.replace(/[%_,()]/g, '').trim();
      if (safeTerm.length > 0) {
        query = query.or(
          `name.ilike.%${safeTerm}%,invite_code.ilike.%${safeTerm.toUpperCase()}%`
        );
      }
    }

    const { data, error } = await query;
    if (error) {
      console.error('[GET /api/guilds error]', error.message);
      return res.status(502).json({
        error: `Lỗi tải danh sách Bang Hội: ${error.message}`,
      });
    }

    const mapped = (data ?? [])
      .map((row) => mapGuildRow(row as Record<string, unknown>, currentWeekKey))
      .sort((a, b) => {
        if (b.weeklyPoints !== a.weeklyPoints) {
          return b.weeklyPoints - a.weeklyPoints;
        }
        if (b.guildStreak !== a.guildStreak) {
          return b.guildStreak - a.guildStreak;
        }
        return b.memberCount - a.memberCount;
      })
      .slice(0, GUILD_TOP_LIMIT);

    return res.json({
      guilds: mapped,
      weekKey: currentWeekKey,
      supabaseConfigured: true,
    });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Lỗi máy chủ khi tải Bang Hội.';
    console.error('[GET /api/guilds exception]', msg);
    return res.status(500).json({ error: 'Lỗi máy chủ khi tải danh sách Bang Hội.' });
  }
}

export async function handleGetMyGuild(req: Request, res: Response) {
  const syncCode = normalizeGuildSyncCode(req.query.syncCode);
  const currentWeekKey = getGuildWeekKey();
  const todayDate = getGuildTodayDate();

  if (syncCode.length < 3 || syncCode.length > 32) {
    return res
      .status(400)
      .json({ error: 'Thiếu hoặc sai mã người chơi (syncCode).' });
  }

  const supabase = getServiceRoleSupabase();
  if (!supabase) {
    return res.json({
      guild: null,
      members: [],
      myMember: null,
      buff: null,
      checkedInToday: false,
      weekKey: currentWeekKey,
      todayDate,
      supabaseConfigured: false,
      warning:
        'Máy chủ chưa cấu hình Supabase (SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY).',
    });
  }

  try {
    const { data: memberRow, error: memberErr } = await supabase
      .from('guild_members')
      .select(
        'guild_id, sync_code, player_name, hero_class, level, role, weekly_contribution, week_key, last_checkin_date, joined_at'
      )
      .eq('sync_code', syncCode)
      .maybeSingle();

    if (memberErr) {
      console.error('[GET /api/guilds/me member error]', memberErr.message);
      return res.status(502).json({
        error: `Lỗi truy vấn thành viên Bang Hội: ${memberErr.message}`,
      });
    }

    if (!memberRow) {
      return res.json({
        guild: null,
        members: [],
        myMember: null,
        buff: null,
        checkedInToday: false,
        weekKey: currentWeekKey,
        todayDate,
        supabaseConfigured: true,
      });
    }

    const { data: guildRow, error: guildErr } = await supabase
      .from('study_guilds')
      .select(
        'id, name, motto, emblem, invite_code, leader_sync_code, member_count, max_members, weekly_points, week_key, guild_streak, last_active_date, created_at, updated_at'
      )
      .eq('id', memberRow.guild_id)
      .maybeSingle();

    if (guildErr || !guildRow) {
      return res.json({
        guild: null,
        members: [],
        myMember: null,
        buff: null,
        checkedInToday: false,
        weekKey: currentWeekKey,
        todayDate,
        supabaseConfigured: true,
      });
    }

    const syncedGuildRow = await syncGuildWeeklyResetIfNeeded(
      supabase,
      guildRow as Record<string, unknown>,
      currentWeekKey
    );

    const { data: memberRows, error: membersErr } = await supabase
      .from('guild_members')
      .select(
        'guild_id, sync_code, player_name, hero_class, level, role, weekly_contribution, week_key, last_checkin_date, joined_at'
      )
      .eq('guild_id', syncedGuildRow.id)
      .order('weekly_contribution', { ascending: false })
      .order('joined_at', { ascending: true });

    if (membersErr) {
      console.error('[GET /api/guilds/me members error]', membersErr.message);
      return res.status(502).json({
        error: `Lỗi tải danh sách thành viên Bang Hội: ${membersErr.message}`,
      });
    }

    const guild = mapGuildRow(syncedGuildRow, currentWeekKey);
    const members = (memberRows ?? [])
      .map((r) => mapMemberRow(r as Record<string, unknown>, currentWeekKey))
      .sort((a, b) => {
        if (b.weeklyContribution !== a.weeklyContribution) {
          return b.weeklyContribution - a.weeklyContribution;
        }
        if (a.role !== b.role) return a.role === 'leader' ? -1 : 1;
        return a.joinedAt.localeCompare(b.joinedAt);
      });

    const myMember =
      members.find((m) => m.syncCode === syncCode) ??
      mapMemberRow(memberRow as Record<string, unknown>, currentWeekKey);
    const buff = computeGuildBuffStatus(guild.weeklyPoints);

    return res.json({
      guild,
      members,
      myMember,
      buff,
      checkedInToday: hasCheckedInToday(myMember.lastCheckinDate, todayDate),
      weekKey: currentWeekKey,
      todayDate,
      supabaseConfigured: true,
    });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Lỗi tải Bang Hội.';
    console.error('[GET /api/guilds/me exception]', msg);
    return res.status(500).json({ error: 'Lỗi máy chủ khi tải thông tin Bang Hội.' });
  }
}

export async function handleCreateGuild(req: Request, res: Response) {
  const check = validateGuildCreatePayload(req.body);
  if (!check.valid || !check.data) {
    return res.status(400).json({ error: check.error });
  }

  const supabase = getServiceRoleSupabase();
  if (!supabase) {
    return res.status(503).json({
      error:
        'Máy chủ chưa cấu hình Supabase (SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY) nên chưa thể lập Bang Hội.',
    });
  }

  try {
    const { syncCode, playerName, heroClass, level, name, motto, emblem } =
      check.data;
    const currentWeekKey = getGuildWeekKey();
    const todayDate = getGuildTodayDate();
    const nowIso = new Date().toISOString();

    // Kiểm tra người chơi chưa thuộc Bang nào
    const { data: existingMember, error: existingErr } = await supabase
      .from('guild_members')
      .select('guild_id')
      .eq('sync_code', syncCode)
      .maybeSingle();

    if (existingErr) {
      return res.status(502).json({
        error: `Lỗi kiểm tra trạng thái Bang Hội: ${existingErr.message}`,
      });
    }

    if (existingMember) {
      return res.status(409).json({
        error: 'Bạn đã ở trong một Bang Hội. Hãy rời Bang hiện tại trước khi lập Bang mới.',
      });
    }

    // Sinh invite_code 6 ký tự duy nhất (thử tối đa 5 lần tránh trùng)
    let inviteCode = generateGuildInviteCode();
    for (let attempt = 0; attempt < 5; attempt += 1) {
      const candidate = generateGuildInviteCode();
      const { data: dup } = await supabase
        .from('study_guilds')
        .select('id')
        .eq('invite_code', candidate)
        .maybeSingle();
      if (!dup) {
        inviteCode = candidate;
        break;
      }
    }

    const { data: createdGuild, error: createErr } = await supabase
      .from('study_guilds')
      .insert({
        name,
        motto,
        emblem,
        invite_code: inviteCode,
        leader_sync_code: syncCode,
        member_count: 1,
        max_members: GUILD_MAX_MEMBERS,
        weekly_points: 0,
        week_key: currentWeekKey,
        guild_streak: 1,
        last_active_date: todayDate,
        created_at: nowIso,
        updated_at: nowIso,
      })
      .select(
        'id, name, motto, emblem, invite_code, leader_sync_code, member_count, max_members, weekly_points, week_key, guild_streak, last_active_date, created_at, updated_at'
      )
      .single();

    if (createErr || !createdGuild) {
      console.error('[POST /api/guilds/create insert error]', createErr?.message);
      return res.status(502).json({
        error: `Không thể tạo Bang Hội: ${createErr?.message ?? 'Lỗi Supabase'}`,
      });
    }

    const { data: leaderRow, error: memberInsertErr } = await supabase
      .from('guild_members')
      .insert({
        guild_id: createdGuild.id,
        sync_code: syncCode,
        player_name: playerName,
        hero_class: heroClass,
        level,
        role: 'leader',
        weekly_contribution: 0,
        week_key: currentWeekKey,
        last_checkin_date: null,
        joined_at: nowIso,
      })
      .select(
        'guild_id, sync_code, player_name, hero_class, level, role, weekly_contribution, week_key, last_checkin_date, joined_at'
      )
      .single();

    if (memberInsertErr) {
      // Rollback guild vừa tạo nếu thêm leader thất bại
      await supabase.from('study_guilds').delete().eq('id', createdGuild.id);
      return res.status(502).json({
        error: `Không thể thêm Bang Chủ vào Bang Hội: ${memberInsertErr.message}`,
      });
    }

    const guild = mapGuildRow(
      createdGuild as Record<string, unknown>,
      currentWeekKey
    );
    const member = mapMemberRow(
      leaderRow as Record<string, unknown>,
      currentWeekKey
    );

    return res.status(201).json({
      ok: true,
      guild,
      members: [member],
      myMember: member,
      buff: computeGuildBuffStatus(guild.weeklyPoints),
      checkedInToday: false,
    });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Lỗi tạo Bang Hội.';
    console.error('[POST /api/guilds/create exception]', msg);
    return res.status(500).json({ error: 'Lỗi máy chủ khi lập Bang Hội.' });
  }
}

export async function handleJoinGuild(req: Request, res: Response) {
  const check = validateGuildJoinPayload(req.body);
  if (!check.valid || !check.data) {
    return res.status(400).json({ error: check.error });
  }

  const supabase = getServiceRoleSupabase();
  if (!supabase) {
    return res.status(503).json({
      error:
        'Máy chủ chưa cấu hình Supabase (SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY) nên chưa thể gia nhập Bang Hội.',
    });
  }

  try {
    const { syncCode, playerName, heroClass, level, inviteCode } = check.data;
    const currentWeekKey = getGuildWeekKey();
    const todayDate = getGuildTodayDate();
    const nowIso = new Date().toISOString();

    const { data: existingMember, error: existingErr } = await supabase
      .from('guild_members')
      .select('guild_id')
      .eq('sync_code', syncCode)
      .maybeSingle();

    if (existingErr) {
      return res.status(502).json({
        error: `Lỗi kiểm tra thành viên: ${existingErr.message}`,
      });
    }

    if (existingMember) {
      return res.status(409).json({
        error: 'Bạn đã ở trong một Bang Hội. Hãy rời Bang hiện tại trước khi gia nhập Bang khác.',
      });
    }

    const { data: guildRow, error: guildErr } = await supabase
      .from('study_guilds')
      .select(
        'id, name, motto, emblem, invite_code, leader_sync_code, member_count, max_members, weekly_points, week_key, guild_streak, last_active_date, created_at, updated_at'
      )
      .eq('invite_code', inviteCode)
      .maybeSingle();

    if (guildErr) {
      return res.status(502).json({
        error: `Lỗi tìm Bang Hội theo mã mời: ${guildErr.message}`,
      });
    }

    if (!guildRow) {
      return res.status(404).json({
        error: `Không tìm thấy Bang Hội nào có mã mời "${inviteCode}".`,
      });
    }

    const syncedGuildRow = await syncGuildWeeklyResetIfNeeded(
      supabase,
      guildRow as Record<string, unknown>,
      currentWeekKey
    );

    const maxMembers = Math.max(
      1,
      Number(syncedGuildRow.max_members) || GUILD_MAX_MEMBERS
    );

    const { count: currentCount } = await supabase
      .from('guild_members')
      .select('sync_code', { count: 'exact', head: true })
      .eq('guild_id', syncedGuildRow.id);

    const actualCount =
      typeof currentCount === 'number'
        ? currentCount
        : Math.max(0, Number(syncedGuildRow.member_count) || 0);

    if (actualCount >= maxMembers) {
      return res.status(409).json({
        error: `Bang Hội "${syncedGuildRow.name}" đã đủ tối đa ${maxMembers} thành viên.`,
      });
    }

    const { error: insertMemberErr } = await supabase
      .from('guild_members')
      .insert({
        guild_id: syncedGuildRow.id,
        sync_code: syncCode,
        player_name: playerName,
        hero_class: heroClass,
        level,
        role: 'member',
        weekly_contribution: 0,
        week_key: currentWeekKey,
        last_checkin_date: null,
        joined_at: nowIso,
      });

    if (insertMemberErr) {
      return res.status(502).json({
        error: `Không thể gia nhập Bang Hội: ${insertMemberErr.message}`,
      });
    }

    const nextMemberCount = actualCount + 1;
    await supabase
      .from('study_guilds')
      .update({
        member_count: nextMemberCount,
        updated_at: nowIso,
      })
      .eq('id', syncedGuildRow.id);

    const { data: allMemberRows } = await supabase
      .from('guild_members')
      .select(
        'guild_id, sync_code, player_name, hero_class, level, role, weekly_contribution, week_key, last_checkin_date, joined_at'
      )
      .eq('guild_id', syncedGuildRow.id)
      .order('weekly_contribution', { ascending: false });

    const updatedGuild = mapGuildRow(
      { ...syncedGuildRow, member_count: nextMemberCount, updated_at: nowIso },
      currentWeekKey
    );
    const members = (allMemberRows ?? []).map((r) =>
      mapMemberRow(r as Record<string, unknown>, currentWeekKey)
    );
    const myMember = members.find((m) => m.syncCode === syncCode) ?? null;

    return res.json({
      ok: true,
      guild: updatedGuild,
      members,
      myMember,
      buff: computeGuildBuffStatus(updatedGuild.weeklyPoints),
      checkedInToday: myMember
        ? hasCheckedInToday(myMember.lastCheckinDate, todayDate)
        : false,
    });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Lỗi gia nhập Bang Hội.';
    console.error('[POST /api/guilds/join exception]', msg);
    return res.status(500).json({ error: 'Lỗi máy chủ khi gia nhập Bang Hội.' });
  }
}

export async function handleLeaveGuild(req: Request, res: Response) {
  const syncCode = normalizeGuildSyncCode(req.body?.syncCode);
  if (syncCode.length < 3 || syncCode.length > 32) {
    return res
      .status(400)
      .json({ error: 'Mã người chơi (syncCode) không hợp lệ.' });
  }

  const supabase = getServiceRoleSupabase();
  if (!supabase) {
    return res.status(503).json({
      error:
        'Máy chủ chưa cấu hình Supabase (SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY) nên chưa thể rời Bang Hội.',
    });
  }

  try {
    const { data: memberRow, error: memberErr } = await supabase
      .from('guild_members')
      .select('guild_id, sync_code, role')
      .eq('sync_code', syncCode)
      .maybeSingle();

    if (memberErr) {
      return res.status(502).json({
        error: `Lỗi kiểm tra thành viên Bang Hội: ${memberErr.message}`,
      });
    }

    if (!memberRow) {
      return res.status(404).json({
        error: 'Bạn hiện không thuộc Bang Hội nào.',
      });
    }

    const guildId = String(memberRow.guild_id);
    const wasLeader = memberRow.role === 'leader';

    const { error: deleteErr } = await supabase
      .from('guild_members')
      .delete()
      .eq('guild_id', guildId)
      .eq('sync_code', syncCode);

    if (deleteErr) {
      return res.status(502).json({
        error: `Lỗi rời Bang Hội: ${deleteErr.message}`,
      });
    }

    const { data: remainingRows, error: remErr } = await supabase
      .from('guild_members')
      .select('sync_code, player_name, weekly_contribution, joined_at')
      .eq('guild_id', guildId)
      .order('weekly_contribution', { ascending: false })
      .order('joined_at', { ascending: true });

    if (remErr) {
      return res.status(502).json({
        error: `Lỗi cập nhật Bang Hội sau khi rời: ${remErr.message}`,
      });
    }

    const remaining = remainingRows ?? [];
    if (remaining.length === 0) {
      await supabase.from('study_guilds').delete().eq('id', guildId);
      return res.json({
        ok: true,
        guildDeleted: true,
        newLeaderSyncCode: null,
      });
    }

    const nowIso = new Date().toISOString();
    let newLeaderSyncCode: string | null = null;

    if (wasLeader) {
      const successor = remaining[0];
      newLeaderSyncCode = String(successor.sync_code);
      await supabase
        .from('guild_members')
        .update({ role: 'leader' })
        .eq('guild_id', guildId)
        .eq('sync_code', newLeaderSyncCode);

      await supabase
        .from('study_guilds')
        .update({
          leader_sync_code: newLeaderSyncCode,
          member_count: remaining.length,
          updated_at: nowIso,
        })
        .eq('id', guildId);
    } else {
      await supabase
        .from('study_guilds')
        .update({
          member_count: remaining.length,
          updated_at: nowIso,
        })
        .eq('id', guildId);
    }

    return res.json({
      ok: true,
      guildDeleted: false,
      newLeaderSyncCode,
      remainingMembers: remaining.length,
    });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Lỗi rời Bang Hội.';
    console.error('[POST /api/guilds/leave exception]', msg);
    return res.status(500).json({ error: 'Lỗi máy chủ khi rời Bang Hội.' });
  }
}

export async function handleContributeGuild(req: Request, res: Response) {
  const check = validateGuildContributePayload(req.body);
  if (!check.valid || !check.data) {
    return res.status(400).json({ error: check.error });
  }

  const supabase = getServiceRoleSupabase();
  if (!supabase) {
    return res.status(503).json({
      error:
        'Máy chủ chưa cấu hình Supabase (SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY).',
    });
  }

  try {
    const { syncCode, points, isCheckin } = check.data;
    const currentWeekKey = getGuildWeekKey();
    const todayDate = getGuildTodayDate();
    const nowIso = new Date().toISOString();

    const { data: memberRow, error: memberErr } = await supabase
      .from('guild_members')
      .select(
        'guild_id, sync_code, player_name, hero_class, level, role, weekly_contribution, week_key, last_checkin_date, joined_at'
      )
      .eq('sync_code', syncCode)
      .maybeSingle();

    if (memberErr) {
      return res.status(502).json({
        error: `Lỗi truy vấn thành viên Bang Hội: ${memberErr.message}`,
      });
    }

    if (!memberRow) {
      return res.status(404).json({
        error: 'Bạn hiện chưa tham gia Bang Hội nào.',
      });
    }

    if (
      isCheckin &&
      hasCheckedInToday(
        typeof memberRow.last_checkin_date === 'string'
          ? memberRow.last_checkin_date
          : null,
        todayDate
      )
    ) {
      return res.status(409).json({
        error: 'Hôm nay bạn đã Điểm Danh Bang Hội rồi! Hãy quay lại vào ngày mai.',
        alreadyCheckedIn: true,
      });
    }

    const { data: guildRow, error: guildErr } = await supabase
      .from('study_guilds')
      .select(
        'id, name, motto, emblem, invite_code, leader_sync_code, member_count, max_members, weekly_points, week_key, guild_streak, last_active_date, created_at, updated_at'
      )
      .eq('id', memberRow.guild_id)
      .maybeSingle();

    if (guildErr || !guildRow) {
      return res.status(404).json({ error: 'Không tìm thấy Bang Hội tương ứng.' });
    }

    const syncedGuildRow = await syncGuildWeeklyResetIfNeeded(
      supabase,
      guildRow as Record<string, unknown>,
      currentWeekKey
    );

    const prevMemberContrib =
      memberRow.week_key === currentWeekKey
        ? Math.max(0, Number(memberRow.weekly_contribution) || 0)
        : 0;
    const nextMemberContrib = prevMemberContrib + points;

    const prevGuildPoints = Math.max(
      0,
      Number(syncedGuildRow.weekly_points) || 0
    );
    const nextGuildPoints = prevGuildPoints + points;

    const streakResult = calculateNextGuildStreak(
      Number(syncedGuildRow.guild_streak) || 0,
      typeof syncedGuildRow.last_active_date === 'string'
        ? syncedGuildRow.last_active_date
        : null,
      todayDate
    );

    const memberUpdatePayload: Record<string, unknown> = {
      weekly_contribution: nextMemberContrib,
      week_key: currentWeekKey,
    };
    if (isCheckin) {
      memberUpdatePayload.last_checkin_date = todayDate;
    }

    const { error: updateMemberErr } = await supabase
      .from('guild_members')
      .update(memberUpdatePayload)
      .eq('guild_id', syncedGuildRow.id)
      .eq('sync_code', syncCode);

    if (updateMemberErr) {
      return res.status(502).json({
        error: `Lỗi cập nhật điểm cống hiến: ${updateMemberErr.message}`,
      });
    }

    const { error: updateGuildErr } = await supabase
      .from('study_guilds')
      .update({
        weekly_points: nextGuildPoints,
        week_key: currentWeekKey,
        guild_streak: streakResult.guildStreak,
        last_active_date: streakResult.lastActiveDate,
        updated_at: nowIso,
      })
      .eq('id', syncedGuildRow.id);

    if (updateGuildErr) {
      return res.status(502).json({
        error: `Lỗi cập nhật điểm Bang Hội: ${updateGuildErr.message}`,
      });
    }

    const updatedGuild = mapGuildRow(
      {
        ...syncedGuildRow,
        weekly_points: nextGuildPoints,
        week_key: currentWeekKey,
        guild_streak: streakResult.guildStreak,
        last_active_date: streakResult.lastActiveDate,
        updated_at: nowIso,
      },
      currentWeekKey
    );

    return res.json({
      ok: true,
      pointsAdded: points,
      isCheckin,
      weeklyContribution: nextMemberContrib,
      guild: updatedGuild,
      buff: computeGuildBuffStatus(updatedGuild.weeklyPoints),
      checkedInToday:
        isCheckin ||
        hasCheckedInToday(
          typeof memberRow.last_checkin_date === 'string'
            ? memberRow.last_checkin_date
            : null,
          todayDate
        ),
    });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Lỗi cống hiến Bang Hội.';
    console.error('[POST /api/guilds/contribute exception]', msg);
    return res.status(500).json({ error: 'Lỗi máy chủ khi cống hiến Bang Hội.' });
  }
}

export function registerStudyGuildRoutes(app: Express): void {
  app.get(
    '/api/guilds',
    validateRequest({ query: guildsListQuerySchema }),
    handleListGuilds
  );
  app.get(
    '/api/guilds/me',
    validateRequest({ query: guildMeQuerySchema }),
    handleGetMyGuild
  );
  app.post(
    '/api/guilds/create',
    validateRequest({ body: guildCreateSchema }),
    handleCreateGuild
  );
  app.post(
    '/api/guilds/join',
    validateRequest({ body: guildJoinSchema }),
    handleJoinGuild
  );
  app.post(
    '/api/guilds/leave',
    validateRequest({ body: guildLeaveSchema }),
    handleLeaveGuild
  );
  app.post(
    '/api/guilds/contribute',
    validateRequest({ body: guildContributeSchema }),
    handleContributeGuild
  );
}
