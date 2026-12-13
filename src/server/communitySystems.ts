import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { Express, Request, Response } from 'express';
import {
  communityActionSchema,
  communityDungeonCreateSchema,
  communityDungeonsQuerySchema,
  entityIdParamSchema,
  globalRaidAttackSchema,
  pvpOpponentsQuerySchema,
  pvpRegisterSchema,
  pvpResultSchema,
} from './apiSchemas';
import { getUtcPlus7WeekKey } from './dailyDungeon';
import { validateRequest } from './validation';

// ============================================================================
// HẰNG SỐ & KIỂU DỮ LIỆU CHUNG
// ============================================================================

export const PVP_DEFAULT_RATING = 1000;
export const PVP_WIN_DELTA = 25;
export const PVP_LOSS_DELTA = -12;
export const PVP_MIN_RATING = 800;
export const PVP_MIN_LEVEL = 1;
export const PVP_MAX_LEVEL = 99;
export const PVP_MAX_COMBAT_POWER = 5000;
export const PVP_MAX_OPPONENTS = 6;
export const PVP_LEADERBOARD_LIMIT = 15;
export const PVP_RESULT_COOLDOWN_MS = 3000;

export const COMMUNITY_DUNGEON_MIN_WORDS = 6;
export const COMMUNITY_DUNGEON_MAX_WORDS = 12;
export const COMMUNITY_DUNGEON_LIST_LIMIT = 30;

export const GLOBAL_RAID_MAX_HP = 250000;
export const GLOBAL_RAID_MIN_DAMAGE = 1;
export const GLOBAL_RAID_MAX_DAMAGE = 15000;
export const GLOBAL_RAID_TOP_CONTRIBUTORS_LIMIT = 10;

export type NormalizedHeroClass = 'duelist' | 'arcanist' | 'scholar';
export type CommunityDungeonDifficulty = 'easy' | 'medium' | 'hard';

export interface ValidationResult<T> {
  valid: boolean;
  error?: string;
  data?: T;
}

export interface PvpGhostSnapshot {
  setSummary?: string;
  activeSets?: string[];
  companionId?: string | null;
  companionNameVi?: string | null;
  atk?: number;
  maxHp?: number;
  def?: number;
  weaponNameVi?: string | null;
  equippedBadgeIds?: string[];
  auraId?: 'none' | 'meadow_bloom' | 'clockwork_chrono' | 'obsidian_storm' | 'mythic_gold';
  avatarFrameId?: string | null;
}

export interface PvpRegisterInput {
  syncCode: string;
  playerName: string;
  heroClass: NormalizedHeroClass;
  level: number;
  combatPower: number;
  snapshot: PvpGhostSnapshot;
}

export interface PvpGhostRecord {
  syncCode: string;
  playerName: string;
  heroClass: NormalizedHeroClass;
  level: number;
  combatPower: number;
  rating: number;
  wins: number;
  losses: number;
  snapshot: PvpGhostSnapshot;
  updatedAt: string;
  isNpc?: boolean;
}

export interface PvpResultInput {
  syncCode: string;
  opponentCode: string;
  won: boolean;
  turnsUsed: number;
}

export interface CommunityDungeonWordPayload {
  word: string;
  ipa: string;
  meaningVi: string;
  options: [string, string, string, string];
  correctIndex: number;
  exampleEn: string;
  exampleVi: string;
}

export interface CommunityDungeonCreateInput {
  authorName: string;
  dungeonTitle: string;
  bossName: string;
  difficulty: CommunityDungeonDifficulty;
  words: CommunityDungeonWordPayload[];
}

export interface CommunityDungeonItem {
  id: string;
  authorName: string;
  dungeonTitle: string;
  bossName: string;
  difficulty: CommunityDungeonDifficulty;
  words: CommunityDungeonWordPayload[];
  likesCount: number;
  playsCount: number;
  createdAt: string;
}

export interface GlobalRaidContributor {
  syncCode: string;
  playerName: string;
  totalDamage: number;
  attacksCount: number;
  updatedAt: string;
}

export interface GlobalRaidBossState {
  weekKey: string;
  bossName: string;
  bossSubtitle: string;
  bossSprite: 'obsidian_dragon' | 'chronos' | 'shadow_sentinel';
  maxHp: number;
  currentHp: number;
  participantsCount: number;
  topContributors: GlobalRaidContributor[];
  updatedAt: string;
}

export interface GlobalRaidAttackInput {
  playerName: string;
  syncCode: string;
  damageDealt: number;
}

// ============================================================================
// BỘ CHỐNG SPAM TRONG BỘ NHỚ (IN-MEMORY COOLDOWN)
// ============================================================================

const pvpResultCooldownMap = new Map<string, number>();
const dungeonActionCooldownMap = new Map<string, number>();
const raidWeekParticipantsCache = new Map<string, Set<string>>();

export function resetCommunityRateLimits(): void {
  pvpResultCooldownMap.clear();
  dungeonActionCooldownMap.clear();
  raidWeekParticipantsCache.clear();
}

function checkCooldown(
  store: Map<string, number>,
  key: string,
  cooldownMs: number,
  nowMs: number = Date.now()
): { allowed: boolean; retryAfterSec: number } {
  const prev = store.get(key);
  if (prev !== undefined && nowMs - prev < cooldownMs) {
    return {
      allowed: false,
      retryAfterSec: Math.max(1, Math.ceil((cooldownMs - (nowMs - prev)) / 1000)),
    };
  }
  store.set(key, nowMs);
  return { allowed: true, retryAfterSec: 0 };
}

// ============================================================================
// HÀM TIỆN ÍCH SUPABASE (SERVICE ROLE KEY)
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

function normalizeSyncCodeInput(raw: unknown): string {
  return String(raw ?? '')
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9_-]/g, '');
}

export function normalizeHeroClassForServer(raw: unknown): NormalizedHeroClass {
  switch (String(raw ?? '').trim().toLowerCase()) {
    case 'arcanist':
    case 'wordweaver':
      return 'arcanist';
    case 'scholar':
    case 'lore_scholar':
      return 'scholar';
    case 'duelist':
    case 'reflex_blade':
    default:
      return 'duelist';
  }
}

function sanitizePvpSnapshot(raw: unknown): PvpGhostSnapshot {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return {};
  }
  const obj = raw as Record<string, unknown>;
  const activeSets = Array.isArray(obj.activeSets)
    ? obj.activeSets
        .map((s) => String(s ?? '').trim().slice(0, 48))
        .filter(Boolean)
        .slice(0, 4)
    : undefined;

  const snap: PvpGhostSnapshot = {};
  if (typeof obj.setSummary === 'string' && obj.setSummary.trim()) {
    snap.setSummary = obj.setSummary.trim().slice(0, 80);
  }
  if (activeSets && activeSets.length > 0) {
    snap.activeSets = activeSets;
  }
  if (typeof obj.companionId === 'string' && obj.companionId.trim()) {
    snap.companionId = obj.companionId.trim().slice(0, 32);
  }
  if (typeof obj.companionNameVi === 'string' && obj.companionNameVi.trim()) {
    snap.companionNameVi = obj.companionNameVi.trim().slice(0, 48);
  }
  if (typeof obj.weaponNameVi === 'string' && obj.weaponNameVi.trim()) {
    snap.weaponNameVi = obj.weaponNameVi.trim().slice(0, 64);
  }
  const atk = Number(obj.atk);
  if (Number.isFinite(atk) && atk > 0) {
    snap.atk = Math.min(2000, Math.round(atk));
  }
  const maxHp = Number(obj.maxHp);
  if (Number.isFinite(maxHp) && maxHp > 0) {
    snap.maxHp = Math.min(10000, Math.round(maxHp));
  }
  const def = Number(obj.def);
  if (Number.isFinite(def) && def >= 0) {
    snap.def = Math.min(1000, Math.round(def));
  }
  if (Array.isArray(obj.equippedBadgeIds)) {
    const badges = Array.from(
      new Set(
        obj.equippedBadgeIds
          .filter((b): b is string => typeof b === 'string' && b.trim().length > 0)
          .map((b) => b.trim().slice(0, 48))
      )
    ).slice(0, 3);
    if (badges.length > 0) {
      snap.equippedBadgeIds = badges;
    }
  }
  const allowedAuras = new Set([
    'none',
    'meadow_bloom',
    'clockwork_chrono',
    'obsidian_storm',
    'mythic_gold',
  ]);
  if (typeof obj.auraId === 'string' && allowedAuras.has(obj.auraId)) {
    snap.auraId = obj.auraId as PvpGhostSnapshot['auraId'];
  }
  if (
    typeof obj.avatarFrameId === 'string' &&
    /^[a-z0-9_]{3,48}$/.test(obj.avatarFrameId.trim())
  ) {
    snap.avatarFrameId = obj.avatarFrameId.trim();
  }
  return snap;
}

// ============================================================================
// 1. LOGIC THUẦN TÚY ASYNC PVP (ELO, KIỂM DUYỆT, BÓNG MA NPC)
// ============================================================================

/**
 * Tính điểm Elo mới sau trận PvP: thắng +25, thua -12, sàn tối thiểu 800.
 */
export function calculateNextPvpRating(currentRating: number, won: boolean): number {
  const safeBase = Number.isFinite(currentRating)
    ? Math.max(PVP_MIN_RATING, Math.round(currentRating))
    : PVP_DEFAULT_RATING;
  const delta = won ? PVP_WIN_DELTA : PVP_LOSS_DELTA;
  return Math.max(PVP_MIN_RATING, safeBase + delta);
}

/**
 * Kiểm duyệt payload đăng ký/cập nhật Bóng Ma PvP.
 */
export function validatePvpRegisterPayload(raw: unknown): ValidationResult<PvpRegisterInput> {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { valid: false, error: 'Dữ liệu đăng ký Bóng Ma không hợp lệ.' };
  }
  const body = raw as Record<string, unknown>;

  const syncCode = normalizeSyncCodeInput(body.syncCode);
  if (syncCode.length < 3 || syncCode.length > 32) {
    return {
      valid: false,
      error: 'Mã định danh (syncCode) phải dài từ 3 đến 32 ký tự chữ hoặc số.',
    };
  }

  const playerName = typeof body.playerName === 'string' ? body.playerName.trim() : '';
  if (playerName.length < 1 || playerName.length > 32) {
    return {
      valid: false,
      error: 'Tên Hiệp Sĩ (playerName) phải dài từ 1 đến 32 ký tự.',
    };
  }

  const level = Number(body.level);
  if (
    !Number.isFinite(level) ||
    !Number.isInteger(level) ||
    level < PVP_MIN_LEVEL ||
    level > PVP_MAX_LEVEL
  ) {
    return {
      valid: false,
      error: `Cấp độ (level) không hợp lệ (chỉ chấp nhận số nguyên ${PVP_MIN_LEVEL}–${PVP_MAX_LEVEL}).`,
    };
  }

  const combatPower = Number(body.combatPower);
  if (
    !Number.isFinite(combatPower) ||
    combatPower < 1 ||
    combatPower > PVP_MAX_COMBAT_POWER
  ) {
    return {
      valid: false,
      error: `Lực chiến (combatPower) không hợp lệ (chỉ chấp nhận từ 1 đến ${PVP_MAX_COMBAT_POWER}).`,
    };
  }

  return {
    valid: true,
    data: {
      syncCode,
      playerName,
      heroClass: normalizeHeroClassForServer(body.heroClass),
      level,
      combatPower: Math.round(combatPower),
      snapshot: sanitizePvpSnapshot(body.snapshot),
    },
  };
}

/**
 * Kiểm duyệt payload gửi kết quả trận PvP.
 */
export function validatePvpResultPayload(raw: unknown): ValidationResult<PvpResultInput> {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { valid: false, error: 'Dữ liệu kết quả PvP không hợp lệ.' };
  }
  const body = raw as Record<string, unknown>;

  const syncCode = normalizeSyncCodeInput(body.syncCode);
  if (syncCode.length < 3 || syncCode.length > 32) {
    return { valid: false, error: 'Mã người chơi (syncCode) không hợp lệ.' };
  }

  const opponentCode = normalizeSyncCodeInput(body.opponentCode);
  if (opponentCode.length < 3 || opponentCode.length > 32) {
    return { valid: false, error: 'Mã đối thủ (opponentCode) không hợp lệ.' };
  }

  if (syncCode === opponentCode) {
    return { valid: false, error: 'Không thể tự thách đấu Bóng Ma của chính mình.' };
  }

  if (typeof body.won !== 'boolean') {
    return { valid: false, error: 'Kết quả trận đấu (won) phải là boolean.' };
  }

  const turnsUsed = Number(body.turnsUsed);
  if (
    !Number.isFinite(turnsUsed) ||
    !Number.isInteger(turnsUsed) ||
    turnsUsed < 1 ||
    turnsUsed > 16
  ) {
    return {
      valid: false,
      error: 'Số hiệp thi đấu (turnsUsed) không hợp lệ (chỉ chấp nhận 1–16 hiệp).',
    };
  }

  return {
    valid: true,
    data: {
      syncCode,
      opponentCode,
      won: body.won,
      turnsUsed,
    },
  };
}

/**
 * Sinh 3 Bóng Ma NPC chuẩn theo mốc Elo để người chơi luôn tìm được trận đấu cân sức.
 */
export function buildNpcGhostsForRating(targetRating: number): PvpGhostRecord[] {
  const safeRating = Number.isFinite(targetRating)
    ? Math.max(PVP_MIN_RATING, Math.round(targetRating))
    : PVP_DEFAULT_RATING;

  const tierStep = Math.max(0, Math.floor((safeRating - 800) / 150));
  const baseLevel = Math.min(PVP_MAX_LEVEL, Math.max(2, 3 + tierStep * 2));
  const basePower = Math.min(
    PVP_MAX_COMBAT_POWER - 300,
    Math.max(420, 560 + tierStep * 220)
  );
  const nowIso = new Date().toISOString();

  const specs: Array<{
    code: string;
    name: string;
    heroClass: NormalizedHeroClass;
    ratingDelta: number;
    levelDelta: number;
    powerMult: number;
    setSummary: string;
    companionId: string;
    companionNameVi: string;
    wins: number;
    losses: number;
  }> = [
    {
      code: 'NPC_SCHOLAR_V1',
      name: 'Bóng Ma Học Giả · Lyra [NPC]',
      heroClass: 'scholar',
      ratingDelta: -45,
      levelDelta: -1,
      powerMult: 0.92,
      setSummary: 'Bộ Học Giả Thảo Nguyên (2/4)',
      companionId: 'azure_slime',
      companionNameVi: 'Slime Mực Xanh',
      wins: 6 + tierStep * 3,
      losses: 4 + tierStep,
    },
    {
      code: 'NPC_DUELIST_V1',
      name: 'Kiếm Sĩ Thời Không · Kael [NPC]',
      heroClass: 'duelist',
      ratingDelta: 15,
      levelDelta: 0,
      powerMult: 1.0,
      setSummary: 'Bộ Đồng Hồ Thời Không (2/4)',
      companionId: 'chrono_owl',
      companionNameVi: 'Cú Đồng Hồ Chronos',
      wins: 11 + tierStep * 4,
      losses: 5 + tierStep,
    },
    {
      code: 'NPC_ARCANIST_V1',
      name: 'Đại Pháp Sư Cổ Ngữ · Vex [NPC]',
      heroClass: 'arcanist',
      ratingDelta: 80,
      levelDelta: 2,
      powerMult: 1.12,
      setSummary: 'Bộ Long Ngữ Hắc Diện (4/4)',
      companionId: 'ink_drake',
      companionNameVi: 'Tiểu Long Mực',
      wins: 18 + tierStep * 5,
      losses: 4 + tierStep,
    },
  ];

  return specs.map((spec) => {
    const level = Math.max(1, Math.min(PVP_MAX_LEVEL, baseLevel + spec.levelDelta));
    const combatPower = Math.max(
      250,
      Math.min(PVP_MAX_COMBAT_POWER, Math.round(basePower * spec.powerMult))
    );
    const maxHp = Math.round(150 + combatPower * 0.24);
    const atk = Math.round(22 + combatPower * 0.055);
    const def = Math.round(6 + level * 2);

    return {
      syncCode: spec.code,
      playerName: spec.name,
      heroClass: spec.heroClass,
      level,
      combatPower,
      rating: Math.max(PVP_MIN_RATING, safeRating + spec.ratingDelta),
      wins: spec.wins,
      losses: spec.losses,
      snapshot: {
        setSummary: spec.setSummary,
        activeSets: [spec.setSummary],
        companionId: spec.companionId,
        companionNameVi: spec.companionNameVi,
        atk,
        maxHp,
        def,
      },
      updatedAt: nowIso,
      isNpc: true,
    };
  });
}

/**
 * Chọn tối đa 6 đối thủ có Elo gần nhất (loại trừ chính người gọi; tự bổ sung 3 NPC nếu thiếu người chơi thật).
 */
export function selectClosestPvpOpponents(
  realGhosts: PvpGhostRecord[],
  callerSyncCode: string,
  targetRating: number
): PvpGhostRecord[] {
  const normalizedCaller = normalizeSyncCodeInput(callerSyncCode);
  const filteredReal = realGhosts.filter(
    (g) => normalizeSyncCodeInput(g.syncCode) !== normalizedCaller
  );

  const pool: PvpGhostRecord[] = [...filteredReal];
  if (pool.length < 3) {
    const npcGhosts = buildNpcGhostsForRating(targetRating);
    for (const npc of npcGhosts) {
      if (!pool.some((item) => item.syncCode === npc.syncCode)) {
        pool.push(npc);
      }
    }
  }

  return pool
    .sort((a, b) => {
      const diffA = Math.abs(a.rating - targetRating);
      const diffB = Math.abs(b.rating - targetRating);
      if (diffA !== diffB) return diffA - diffB;
      return b.rating - a.rating;
    })
    .slice(0, PVP_MAX_OPPONENTS);
}

function mapPvpRowToRecord(row: Record<string, unknown>): PvpGhostRecord {
  return {
    syncCode: String(row.sync_code ?? ''),
    playerName: String(row.player_name ?? 'Hiệp Sĩ Ẩn Danh'),
    heroClass: normalizeHeroClassForServer(row.hero_class),
    level: Math.max(1, Math.min(PVP_MAX_LEVEL, Number(row.level) || 1)),
    combatPower: Math.max(
      1,
      Math.min(PVP_MAX_COMBAT_POWER, Number(row.combat_power) || 300)
    ),
    rating: Math.max(PVP_MIN_RATING, Number(row.rating) || PVP_DEFAULT_RATING),
    wins: Math.max(0, Number(row.wins) || 0),
    losses: Math.max(0, Number(row.losses) || 0),
    snapshot: sanitizePvpSnapshot(row.snapshot),
    updatedAt: String(row.updated_at ?? new Date().toISOString()),
    isNpc: false,
  };
}

// ============================================================================
// 2. LOGIC THUẦN TÚY CHỢ HẦM NGỤC CỘNG ĐỒNG (VALIDATION)
// ============================================================================

const ALLOWED_DIFFICULTIES: readonly CommunityDungeonDifficulty[] = [
  'easy',
  'medium',
  'hard',
];

/**
 * Kiểm duyệt payload chia sẻ Hầm Ngục Cộng Đồng lên Supabase.
 */
export function validateCommunityDungeonPayload(
  raw: unknown
): ValidationResult<CommunityDungeonCreateInput> {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { valid: false, error: 'Dữ liệu hầm ngục chia sẻ không hợp lệ.' };
  }
  const body = raw as Record<string, unknown>;

  const authorName =
    typeof body.authorName === 'string' ? body.authorName.trim() : '';
  if (authorName.length < 1 || authorName.length > 32) {
    return {
      valid: false,
      error: 'Tên tác giả (authorName) phải dài từ 1 đến 32 ký tự.',
    };
  }

  const dungeonTitle =
    typeof body.dungeonTitle === 'string' ? body.dungeonTitle.trim() : '';
  if (dungeonTitle.length < 2 || dungeonTitle.length > 80) {
    return {
      valid: false,
      error: 'Tiêu đề Hầm Ngục (dungeonTitle) không được rỗng và tối đa 80 ký tự.',
    };
  }

  const bossName = typeof body.bossName === 'string' ? body.bossName.trim() : '';
  if (bossName.length < 2 || bossName.length > 80) {
    return {
      valid: false,
      error: 'Tên Boss Hầm Ngục (bossName) không được rỗng và tối đa 80 ký tự.',
    };
  }

  if (
    typeof body.difficulty !== 'string' ||
    !ALLOWED_DIFFICULTIES.includes(body.difficulty as CommunityDungeonDifficulty)
  ) {
    return {
      valid: false,
      error: "Độ khó (difficulty) phải là 'easy', 'medium' hoặc 'hard'.",
    };
  }
  const difficulty = body.difficulty as CommunityDungeonDifficulty;

  if (!Array.isArray(body.words)) {
    return { valid: false, error: 'Danh sách từ vựng (words) phải là một mảng.' };
  }

  if (
    body.words.length < COMMUNITY_DUNGEON_MIN_WORDS ||
    body.words.length > COMMUNITY_DUNGEON_MAX_WORDS
  ) {
    return {
      valid: false,
      error: `Hầm Ngục Cộng Đồng phải có từ ${COMMUNITY_DUNGEON_MIN_WORDS} đến ${COMMUNITY_DUNGEON_MAX_WORDS} từ vựng.`,
    };
  }

  const sanitizedWords: CommunityDungeonWordPayload[] = [];
  for (let i = 0; i < body.words.length; i += 1) {
    const item = body.words[i];
    if (!item || typeof item !== 'object' || Array.isArray(item)) {
      return {
        valid: false,
        error: `Từ vựng thứ ${i + 1} có cấu trúc không hợp lệ.`,
      };
    }
    const w = item as Record<string, unknown>;
    const word = typeof w.word === 'string' ? w.word.trim() : '';
    const meaningVi = typeof w.meaningVi === 'string' ? w.meaningVi.trim() : '';

    if (word.length < 1 || word.length > 60) {
      return {
        valid: false,
        error: `Từ vựng thứ ${i + 1} bị thiếu trường word hợp lệ.`,
      };
    }
    if (meaningVi.length < 1 || meaningVi.length > 160) {
      return {
        valid: false,
        error: `Từ "${word}" bị thiếu nghĩa tiếng Việt (meaningVi).`,
      };
    }

    if (!Array.isArray(w.options) || w.options.length !== 4) {
      return {
        valid: false,
        error: `Từ "${word}" phải có đúng 4 phương án trả lời (options[4]).`,
      };
    }

    const cleanOptions = w.options.map((opt) =>
      typeof opt === 'string' ? opt.trim().slice(0, 120) : ''
    );
    if (cleanOptions.some((opt) => opt.length === 0)) {
      return {
        valid: false,
        error: `Từ "${word}" chứa phương án trả lời bị rỗng.`,
      };
    }

    const correctIndex = Number(w.correctIndex);
    if (
      !Number.isInteger(correctIndex) ||
      correctIndex < 0 ||
      correctIndex > 3
    ) {
      return {
        valid: false,
        error: `Từ "${word}" có chỉ số đáp án đúng (correctIndex) không hợp lệ (phải từ 0 đến 3).`,
      };
    }

    const ipa = typeof w.ipa === 'string' ? w.ipa.trim().slice(0, 48) : '';
    const exampleEn =
      typeof w.exampleEn === 'string' && w.exampleEn.trim().length > 0
        ? w.exampleEn.trim().slice(0, 240)
        : `We practice the word "${word}" in this LexiQuest dungeon.`;
    const exampleVi =
      typeof w.exampleVi === 'string' && w.exampleVi.trim().length > 0
        ? w.exampleVi.trim().slice(0, 240)
        : `Chúng ta luyện tập từ "${word}" (${meaningVi}) trong hầm ngục này.`;

    sanitizedWords.push({
      word,
      ipa,
      meaningVi,
      options: [
        cleanOptions[0],
        cleanOptions[1],
        cleanOptions[2],
        cleanOptions[3],
      ],
      correctIndex,
      exampleEn,
      exampleVi,
    });
  }

  return {
    valid: true,
    data: {
      authorName,
      dungeonTitle,
      bossName,
      difficulty,
      words: sanitizedWords,
    },
  };
}

function mapCommunityDungeonRow(row: Record<string, unknown>): CommunityDungeonItem {
  const rawDifficulty = String(row.difficulty ?? 'medium');
  const difficulty: CommunityDungeonDifficulty = ALLOWED_DIFFICULTIES.includes(
    rawDifficulty as CommunityDungeonDifficulty
  )
    ? (rawDifficulty as CommunityDungeonDifficulty)
    : 'medium';

  const rawWords = Array.isArray(row.words)
    ? (row.words as CommunityDungeonWordPayload[])
    : [];

  return {
    id: String(row.id ?? ''),
    authorName: String(row.author_name ?? 'Hiệp Sĩ Ẩn Danh'),
    dungeonTitle: String(row.dungeon_title ?? 'Hầm Ngục Cộng Đồng'),
    bossName: String(row.boss_name ?? 'Hộ Vệ Cổ Ngữ'),
    difficulty,
    words: rawWords,
    likesCount: Math.max(0, Number(row.likes_count) || 0),
    playsCount: Math.max(0, Number(row.plays_count) || 0),
    createdAt: String(row.created_at ?? new Date().toISOString()),
  };
}

// ============================================================================
// 3. LOGIC THUẦN TÚY GLOBAL RAID WORLD BOSS
// ============================================================================

const WEEKLY_RAID_BOSS_ROSTER: Array<{
  bossName: string;
  bossSubtitle: string;
  bossSprite: 'obsidian_dragon' | 'chronos' | 'shadow_sentinel';
}> = [
  {
    bossName: 'Hắc Long Ngữ Nghĩa · Malakor',
    bossSubtitle: 'World Boss Tuần · Semantic Obsidian Dragon',
    bossSprite: 'obsidian_dragon',
  },
  {
    bossName: 'Thần Thời Không · Chronos Prime',
    bossSubtitle: 'World Boss Tuần · Sovereign of Tenses',
    bossSprite: 'chronos',
  },
  {
    bossName: 'Vua Bóng Tối Cổ Ngữ · Umbra Rex',
    bossSubtitle: 'World Boss Tuần · Arch-Mimic of Silence',
    bossSprite: 'shadow_sentinel',
  },
];

export function getWeeklyRaidBossMeta(weekKey: string): {
  bossName: string;
  bossSubtitle: string;
  bossSprite: 'obsidian_dragon' | 'chronos' | 'shadow_sentinel';
} {
  const match = /-W(\d{2})$/.exec(weekKey);
  const weekNum = match ? Number(match[1]) : 1;
  return WEEKLY_RAID_BOSS_ROSTER[weekNum % WEEKLY_RAID_BOSS_ROSTER.length];
}

export function createInitialGlobalRaidBossState(
  weekKey: string = getUtcPlus7WeekKey(),
  nowIso: string = new Date().toISOString()
): GlobalRaidBossState {
  const meta = getWeeklyRaidBossMeta(weekKey);
  return {
    weekKey,
    bossName: meta.bossName,
    bossSubtitle: meta.bossSubtitle,
    bossSprite: meta.bossSprite,
    maxHp: GLOBAL_RAID_MAX_HP,
    currentHp: GLOBAL_RAID_MAX_HP,
    participantsCount: 0,
    topContributors: [],
    updatedAt: nowIso,
  };
}

/**
 * Kiểm duyệt payload gửi sát thương Global Raid World Boss.
 */
export function validateGlobalRaidAttackPayload(
  raw: unknown
): ValidationResult<GlobalRaidAttackInput> {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { valid: false, error: 'Dữ liệu tấn công World Boss không hợp lệ.' };
  }
  const body = raw as Record<string, unknown>;

  const playerName =
    typeof body.playerName === 'string' ? body.playerName.trim() : '';
  if (playerName.length < 1 || playerName.length > 32) {
    return {
      valid: false,
      error: 'Tên Hiệp Sĩ (playerName) phải dài từ 1 đến 32 ký tự.',
    };
  }

  const syncCode = normalizeSyncCodeInput(body.syncCode);
  if (syncCode.length < 3 || syncCode.length > 32) {
    return {
      valid: false,
      error: 'Mã định danh (syncCode) phải dài từ 3 đến 32 ký tự.',
    };
  }

  const damageDealt = Number(body.damageDealt);
  if (
    !Number.isFinite(damageDealt) ||
    damageDealt < GLOBAL_RAID_MIN_DAMAGE ||
    damageDealt > GLOBAL_RAID_MAX_DAMAGE
  ) {
    return {
      valid: false,
      error: `Sát thương mỗi lượt Raid phải nằm trong khoảng ${GLOBAL_RAID_MIN_DAMAGE}–${GLOBAL_RAID_MAX_DAMAGE}.`,
    };
  }

  return {
    valid: true,
    data: {
      playerName,
      syncCode,
      damageDealt: Math.round(damageDealt),
    },
  };
}

function normalizeTopContributors(raw: unknown): GlobalRaidContributor[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((item): item is Record<string, unknown> =>
      Boolean(item && typeof item === 'object' && !Array.isArray(item))
    )
    .map((item) => ({
      syncCode: normalizeSyncCodeInput(item.syncCode ?? item.sync_code),
      playerName: String(item.playerName ?? item.player_name ?? 'Hiệp Sĩ').slice(0, 32),
      totalDamage: Math.max(0, Math.round(Number(item.totalDamage ?? item.total_damage) || 0)),
      attacksCount: Math.max(1, Math.round(Number(item.attacksCount ?? item.attacks_count) || 1)),
      updatedAt: String(item.updatedAt ?? item.updated_at ?? new Date().toISOString()),
    }))
    .filter((c) => c.syncCode.length >= 3 && c.totalDamage > 0);
}

/**
 * Áp dụng 1 lượt đánh World Boss:
 * - Trừ `currentHp = Math.max(0, currentHp - damageDealt)` (không bao giờ âm)
 * - Cộng dồn sát thương nếu cùng `syncCode`, sắp xếp giảm dần và giữ đúng Top 10
 * - Cập nhật `participantsCount` khi có người chơi mới tham chiến
 */
export function applyGlobalRaidAttack(
  state: GlobalRaidBossState,
  attack: GlobalRaidAttackInput,
  options?: {
    knownParticipant?: boolean;
    nowIso?: string;
  }
): {
  nextState: GlobalRaidBossState;
  playerTotalDamage: number;
  isNewParticipant: boolean;
} {
  const nowIso = options?.nowIso ?? new Date().toISOString();
  const safeDamage = Math.max(
    GLOBAL_RAID_MIN_DAMAGE,
    Math.min(GLOBAL_RAID_MAX_DAMAGE, Math.round(attack.damageDealt))
  );

  const nextCurrentHp = Math.max(0, Math.round(state.currentHp) - safeDamage);
  const normalizedCode = normalizeSyncCodeInput(attack.syncCode);

  const contributors = normalizeTopContributors(state.topContributors).map((c) => ({
    ...c,
  }));

  const existingIdx = contributors.findIndex((c) => c.syncCode === normalizedCode);
  let playerTotalDamage = safeDamage;
  let isNewParticipant = false;

  if (existingIdx >= 0) {
    const existing = contributors[existingIdx];
    playerTotalDamage = existing.totalDamage + safeDamage;
    contributors[existingIdx] = {
      ...existing,
      playerName: attack.playerName,
      totalDamage: playerTotalDamage,
      attacksCount: existing.attacksCount + 1,
      updatedAt: nowIso,
    };
  } else {
    isNewParticipant = !options?.knownParticipant;
    contributors.push({
      syncCode: normalizedCode,
      playerName: attack.playerName,
      totalDamage: safeDamage,
      attacksCount: 1,
      updatedAt: nowIso,
    });
  }

  contributors.sort((a, b) => {
    if (b.totalDamage !== a.totalDamage) return b.totalDamage - a.totalDamage;
    if (b.attacksCount !== a.attacksCount) return b.attacksCount - a.attacksCount;
    return a.syncCode.localeCompare(b.syncCode);
  });

  const top10 = contributors.slice(0, GLOBAL_RAID_TOP_CONTRIBUTORS_LIMIT);
  const nextParticipantsCount = Math.max(
    top10.length,
    Math.max(0, Math.round(state.participantsCount)) + (isNewParticipant ? 1 : 0)
  );

  return {
    nextState: {
      ...state,
      currentHp: nextCurrentHp,
      participantsCount: nextParticipantsCount,
      topContributors: top10,
      updatedAt: nowIso,
    },
    playerTotalDamage,
    isNewParticipant,
  };
}

function mapGlobalRaidRow(row: Record<string, unknown>): GlobalRaidBossState {
  const weekKey = String(row.week_key ?? getUtcPlus7WeekKey());
  const meta = getWeeklyRaidBossMeta(weekKey);
  const maxHp = Math.max(1, Math.round(Number(row.max_hp) || GLOBAL_RAID_MAX_HP));
  const rawCurrent = Number(row.current_hp);
  const currentHp = Number.isFinite(rawCurrent)
    ? Math.max(0, Math.min(maxHp, Math.round(rawCurrent)))
    : maxHp;

  return {
    weekKey,
    bossName: String(row.boss_name || meta.bossName),
    bossSubtitle: meta.bossSubtitle,
    bossSprite: meta.bossSprite,
    maxHp,
    currentHp,
    participantsCount: Math.max(0, Math.round(Number(row.participants_count) || 0)),
    topContributors: normalizeTopContributors(row.top_contributors).slice(
      0,
      GLOBAL_RAID_TOP_CONTRIBUTORS_LIMIT
    ),
    updatedAt: String(row.updated_at ?? new Date().toISOString()),
  };
}

// ============================================================================
// EXPRESS ROUTE HANDLERS
// ============================================================================

export async function handlePvpRegister(req: Request, res: Response) {
  const check = validatePvpRegisterPayload(req.body);
  if (!check.valid || !check.data) {
    return res.status(400).json({ error: check.error });
  }

  const supabase = getServiceRoleSupabase();
  if (!supabase) {
    return res.status(503).json({
      error:
        'Máy chủ chưa cấu hình Supabase (SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY) nên chưa thể đăng ký Bóng Ma PvP.',
    });
  }

  try {
    const { syncCode, playerName, heroClass, level, combatPower, snapshot } =
      check.data;

    const { data: existing, error: fetchErr } = await supabase
      .from('pvp_ghosts')
      .select('rating, wins, losses')
      .eq('sync_code', syncCode)
      .maybeSingle();

    if (fetchErr) {
      console.error('[POST /api/pvp/register select error]', fetchErr.message);
      return res.status(502).json({
        error: `Lỗi truy vấn bảng pvp_ghosts: ${fetchErr.message}`,
      });
    }

    const rating = existing
      ? Math.max(PVP_MIN_RATING, Number(existing.rating) || PVP_DEFAULT_RATING)
      : PVP_DEFAULT_RATING;
    const wins = existing ? Math.max(0, Number(existing.wins) || 0) : 0;
    const losses = existing ? Math.max(0, Number(existing.losses) || 0) : 0;
    const updatedAt = new Date().toISOString();

    const { error: upsertErr } = await supabase.from('pvp_ghosts').upsert(
      {
        sync_code: syncCode,
        player_name: playerName,
        hero_class: heroClass,
        level,
        combat_power: combatPower,
        rating,
        wins,
        losses,
        snapshot,
        updated_at: updatedAt,
      },
      { onConflict: 'sync_code' }
    );

    if (upsertErr) {
      console.error('[POST /api/pvp/register upsert error]', upsertErr.message);
      return res.status(502).json({
        error: `Lỗi lưu Bóng Ma PvP lên Supabase: ${upsertErr.message}`,
      });
    }

    const profile: PvpGhostRecord = {
      syncCode,
      playerName,
      heroClass,
      level,
      combatPower,
      rating,
      wins,
      losses,
      snapshot,
      updatedAt,
      isNpc: false,
    };

    return res.json({ ok: true, profile });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Lỗi đăng ký Bóng Ma PvP.';
    console.error('[POST /api/pvp/register error]', msg);
    return res.status(500).json({ error: 'Lỗi máy chủ khi đăng ký Bóng Ma PvP.' });
  }
}

export async function handleGetPvpOpponents(req: Request, res: Response) {
  const callerSyncCode = normalizeSyncCodeInput(req.query.syncCode);
  const rawRating = Number(req.query.rating);
  const targetRating = Number.isFinite(rawRating)
    ? Math.max(PVP_MIN_RATING, Math.round(rawRating))
    : PVP_DEFAULT_RATING;

  const supabase = getServiceRoleSupabase();
  if (!supabase) {
    const npcOpponents = selectClosestPvpOpponents([], callerSyncCode, targetRating);
    return res.json({
      opponents: npcOpponents,
      leaderboard: [...npcOpponents].sort((a, b) => b.rating - a.rating),
      supabaseConfigured: false,
      warning:
        'Máy chủ chưa cấu hình Supabase nên đang ghép trận với Bóng Ma NPC chuẩn theo mốc Elo.',
    });
  }

  try {
    const [allRes, topRes] = await Promise.all([
      supabase
        .from('pvp_ghosts')
        .select(
          'sync_code, player_name, hero_class, level, combat_power, rating, wins, losses, snapshot, updated_at'
        )
        .limit(80),
      supabase
        .from('pvp_ghosts')
        .select(
          'sync_code, player_name, hero_class, level, combat_power, rating, wins, losses, snapshot, updated_at'
        )
        .order('rating', { ascending: false })
        .order('wins', { ascending: false })
        .limit(PVP_LEADERBOARD_LIMIT),
    ]);

    if (allRes.error) {
      console.error('[GET /api/pvp/opponents supabase error]', allRes.error.message);
      const npcOpponents = selectClosestPvpOpponents([], callerSyncCode, targetRating);
      return res.json({
        opponents: npcOpponents,
        leaderboard: [...npcOpponents].sort((a, b) => b.rating - a.rating),
        supabaseConfigured: true,
        warning: `Chưa khởi tạo bảng pvp_ghosts trên Supabase (${allRes.error.message}). Đang hiển thị Bóng Ma NPC.`,
      });
    }

    const realGhosts = (allRes.data ?? []).map((row) =>
      mapPvpRowToRecord(row as Record<string, unknown>)
    );
    const opponents = selectClosestPvpOpponents(
      realGhosts,
      callerSyncCode,
      targetRating
    );

    const leaderboardReal = (topRes.data ?? []).map((row) =>
      mapPvpRowToRecord(row as Record<string, unknown>)
    );
    const leaderboard =
      leaderboardReal.length >= 3
        ? leaderboardReal
        : [...leaderboardReal, ...buildNpcGhostsForRating(targetRating)]
            .sort((a, b) => b.rating - a.rating)
            .slice(0, PVP_LEADERBOARD_LIMIT);

    return res.json({
      opponents,
      leaderboard,
      supabaseConfigured: true,
    });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Lỗi tải danh sách đối thủ PvP.';
    console.error('[GET /api/pvp/opponents error]', msg);
    return res.status(500).json({ error: 'Không thể tải danh sách đối thủ PvP.' });
  }
}

export async function handlePvpResult(req: Request, res: Response) {
  const check = validatePvpResultPayload(req.body);
  if (!check.valid || !check.data) {
    return res.status(400).json({ error: check.error });
  }

  const { syncCode, won } = check.data;

  const limit = checkCooldown(
    pvpResultCooldownMap,
    syncCode,
    PVP_RESULT_COOLDOWN_MS
  );
  if (!limit.allowed) {
    return res.status(429).json({
      error: `Bạn gửi kết quả PvP quá nhanh. Vui lòng chờ ${limit.retryAfterSec} giây.`,
    });
  }

  const supabase = getServiceRoleSupabase();
  if (!supabase) {
    return res.status(503).json({
      error:
        'Máy chủ chưa cấu hình SUPABASE_SERVICE_ROLE_KEY nên chưa thể cập nhật Elo PvP lên máy chủ.',
    });
  }

  try {
    const { data: existing, error: fetchErr } = await supabase
      .from('pvp_ghosts')
      .select(
        'sync_code, player_name, hero_class, level, combat_power, rating, wins, losses, snapshot'
      )
      .eq('sync_code', syncCode)
      .maybeSingle();

    if (fetchErr) {
      console.error('[POST /api/pvp/result select error]', fetchErr.message);
      return res.status(502).json({
        error: `Lỗi truy vấn Supabase: ${fetchErr.message}`,
      });
    }

    const previousRating = existing
      ? Math.max(PVP_MIN_RATING, Number(existing.rating) || PVP_DEFAULT_RATING)
      : PVP_DEFAULT_RATING;
    const newRating = calculateNextPvpRating(previousRating, won);
    const prevWins = existing ? Math.max(0, Number(existing.wins) || 0) : 0;
    const prevLosses = existing ? Math.max(0, Number(existing.losses) || 0) : 0;
    const nextWins = won ? prevWins + 1 : prevWins;
    const nextLosses = won ? prevLosses : prevLosses + 1;
    const updatedAt = new Date().toISOString();

    const { error: upsertErr } = await supabase.from('pvp_ghosts').upsert(
      {
        sync_code: syncCode,
        player_name: existing?.player_name || `HiệpSĩ_${syncCode.slice(0, 4)}`,
        hero_class: normalizeHeroClassForServer(existing?.hero_class),
        level: Math.max(1, Math.min(PVP_MAX_LEVEL, Number(existing?.level) || 1)),
        combat_power: Math.max(
          1,
          Math.min(PVP_MAX_COMBAT_POWER, Number(existing?.combat_power) || 400)
        ),
        rating: newRating,
        wins: nextWins,
        losses: nextLosses,
        snapshot: sanitizePvpSnapshot(existing?.snapshot),
        updated_at: updatedAt,
      },
      { onConflict: 'sync_code' }
    );

    if (upsertErr) {
      console.error('[POST /api/pvp/result upsert error]', upsertErr.message);
      return res.status(502).json({
        error: `Lỗi cập nhật điểm Elo PvP: ${upsertErr.message}`,
      });
    }

    return res.json({
      ok: true,
      previousRating,
      newRating,
      ratingDelta: newRating - previousRating,
      wins: nextWins,
      losses: nextLosses,
    });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Lỗi cập nhật kết quả PvP.';
    console.error('[POST /api/pvp/result error]', msg);
    return res.status(500).json({ error: 'Lỗi máy chủ khi cập nhật kết quả PvP.' });
  }
}

export async function handleGetCommunityDungeons(req: Request, res: Response) {
  const sortParam = String(req.query.sort ?? 'likes').toLowerCase();
  const sortBy = sortParam === 'recent' ? 'recent' : 'likes';
  const rawSearch = String(req.query.q ?? '').trim().slice(0, 80);

  const supabase = getServiceRoleSupabase();
  if (!supabase) {
    return res.json({
      dungeons: [],
      supabaseConfigured: false,
      warning:
        'Máy chủ chưa cấu hình Supabase nên Chợ Hầm Ngục Cộng Đồng hiện chưa có dữ liệu.',
    });
  }

  try {
    let query = supabase
      .from('community_dungeons')
      .select(
        'id, author_name, dungeon_title, boss_name, difficulty, words, likes_count, plays_count, created_at'
      );

    if (rawSearch.length > 0) {
      // Loại bỏ ký tự đặc biệt của filter PostgREST (.or) để an toàn
      const safeToken = rawSearch.replace(/[%_,()]/g, '').trim();
      if (safeToken.length > 0) {
        query = query.or(
          `dungeon_title.ilike.%${safeToken}%,boss_name.ilike.%${safeToken}%,author_name.ilike.%${safeToken}%`
        );
      }
    }

    if (sortBy === 'recent') {
      query = query.order('created_at', { ascending: false });
    } else {
      query = query
        .order('likes_count', { ascending: false })
        .order('created_at', { ascending: false });
    }

    const { data, error } = await query.limit(COMMUNITY_DUNGEON_LIST_LIMIT);

    if (error) {
      console.error('[GET /api/community-dungeons supabase error]', error.message);
      return res.json({
        dungeons: [],
        supabaseConfigured: true,
        warning: `Chưa khởi tạo bảng community_dungeons trên Supabase (${error.message}).`,
      });
    }

    const dungeons = (data ?? []).map((row) =>
      mapCommunityDungeonRow(row as Record<string, unknown>)
    );

    return res.json({
      dungeons,
      supabaseConfigured: true,
    });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Lỗi tải Chợ Hầm Ngục Cộng Đồng.';
    console.error('[GET /api/community-dungeons error]', msg);
    return res.status(500).json({ error: 'Không thể tải Chợ Hầm Ngục Cộng Đồng.' });
  }
}

export async function handleCreateCommunityDungeon(req: Request, res: Response) {
  const check = validateCommunityDungeonPayload(req.body);
  if (!check.valid || !check.data) {
    return res.status(400).json({ error: check.error });
  }

  const supabase = getServiceRoleSupabase();
  if (!supabase) {
    return res.status(503).json({
      error:
        'Máy chủ chưa cấu hình SUPABASE_SERVICE_ROLE_KEY nên chưa thể chia sẻ Hầm Ngục lên Chợ Cộng Đồng.',
    });
  }

  try {
    const { authorName, dungeonTitle, bossName, difficulty, words } = check.data;
    const { data, error } = await supabase
      .from('community_dungeons')
      .insert({
        author_name: authorName,
        dungeon_title: dungeonTitle,
        boss_name: bossName,
        difficulty,
        words,
        likes_count: 0,
        plays_count: 0,
      })
      .select(
        'id, author_name, dungeon_title, boss_name, difficulty, words, likes_count, plays_count, created_at'
      )
      .single();

    if (error || !data) {
      console.error('[POST /api/community-dungeons insert error]', error?.message);
      return res.status(502).json({
        error: `Lỗi lưu Hầm Ngục Cộng Đồng lên Supabase: ${error?.message ?? 'Không rõ nguyên nhân'}`,
      });
    }

    return res.status(201).json({
      ok: true,
      dungeon: mapCommunityDungeonRow(data as Record<string, unknown>),
    });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Lỗi chia sẻ Hầm Ngục.';
    console.error('[POST /api/community-dungeons error]', msg);
    return res.status(500).json({ error: 'Lỗi máy chủ khi chia sẻ Hầm Ngục.' });
  }
}

export async function handleCommunityDungeonAction(req: Request, res: Response) {
  const id = String(req.params.id ?? '').trim();
  const actionType = req.body?.type;

  if (!id || id.length > 64) {
    return res.status(400).json({ error: 'Mã Hầm Ngục (id) không hợp lệ.' });
  }

  if (actionType !== 'like' && actionType !== 'play') {
    return res.status(400).json({
      error: "Hành động (type) phải là 'like' hoặc 'play'.",
    });
  }

  const ip = req.ip || req.socket?.remoteAddress || 'unknown';
  const cooldownKey = `${ip}::${id}::${actionType}`;
  const limit = checkCooldown(dungeonActionCooldownMap, cooldownKey, 1500);
  if (!limit.allowed) {
    return res.status(429).json({
      error: `Thao tác quá nhanh. Vui lòng thử lại sau ${limit.retryAfterSec} giây.`,
    });
  }

  const supabase = getServiceRoleSupabase();
  if (!supabase) {
    return res.status(503).json({
      error:
        'Máy chủ chưa cấu hình SUPABASE_SERVICE_ROLE_KEY nên chưa thể cập nhật tương tác Hầm Ngục.',
    });
  }

  try {
    const { data: existing, error: fetchErr } = await supabase
      .from('community_dungeons')
      .select('id, likes_count, plays_count')
      .eq('id', id)
      .maybeSingle();

    if (fetchErr) {
      console.error('[POST /api/community-dungeons/:id/action select error]', fetchErr.message);
      return res.status(502).json({ error: `Lỗi truy vấn Supabase: ${fetchErr.message}` });
    }

    if (!existing) {
      return res.status(404).json({ error: 'Không tìm thấy Hầm Ngục cộng đồng này.' });
    }

    const nextLikes =
      Math.max(0, Number(existing.likes_count) || 0) + (actionType === 'like' ? 1 : 0);
    const nextPlays =
      Math.max(0, Number(existing.plays_count) || 0) + (actionType === 'play' ? 1 : 0);

    const { error: updateErr } = await supabase
      .from('community_dungeons')
      .update({
        likes_count: nextLikes,
        plays_count: nextPlays,
      })
      .eq('id', id);

    if (updateErr) {
      console.error('[POST /api/community-dungeons/:id/action update error]', updateErr.message);
      return res.status(502).json({ error: `Lỗi cập nhật tương tác: ${updateErr.message}` });
    }

    return res.json({
      ok: true,
      id,
      likesCount: nextLikes,
      playsCount: nextPlays,
    });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Lỗi cập nhật tương tác Hầm Ngục.';
    console.error('[POST /api/community-dungeons/:id/action error]', msg);
    return res.status(500).json({ error: 'Lỗi máy chủ khi cập nhật tương tác Hầm Ngục.' });
  }
}

async function fetchOrCreateCurrentRaidBoss(
  supabase: SupabaseClient,
  weekKey: string
): Promise<{ boss: GlobalRaidBossState | null; errorMessage?: string }> {
  const { data: existing, error: fetchErr } = await supabase
    .from('global_raid_boss')
    .select(
      'week_key, boss_name, max_hp, current_hp, participants_count, top_contributors, updated_at'
    )
    .eq('week_key', weekKey)
    .maybeSingle();

  if (fetchErr) {
    return { boss: null, errorMessage: fetchErr.message };
  }

  if (existing) {
    return { boss: mapGlobalRaidRow(existing as Record<string, unknown>) };
  }

  const initial = createInitialGlobalRaidBossState(weekKey);
  const { data: inserted, error: insertErr } = await supabase
    .from('global_raid_boss')
    .upsert(
      {
        week_key: initial.weekKey,
        boss_name: initial.bossName,
        max_hp: initial.maxHp,
        current_hp: initial.currentHp,
        participants_count: 0,
        top_contributors: [],
        updated_at: initial.updatedAt,
      },
      { onConflict: 'week_key' }
    )
    .select(
      'week_key, boss_name, max_hp, current_hp, participants_count, top_contributors, updated_at'
    )
    .single();

  if (insertErr || !inserted) {
    return {
      boss: initial,
      errorMessage: insertErr?.message,
    };
  }

  return { boss: mapGlobalRaidRow(inserted as Record<string, unknown>) };
}

export async function handleGetGlobalRaid(_req: Request, res: Response) {
  const weekKey = getUtcPlus7WeekKey();
  const fallback = createInitialGlobalRaidBossState(weekKey);
  const supabase = getServiceRoleSupabase();

  if (!supabase) {
    return res.json({
      boss: fallback,
      supabaseConfigured: false,
      warning:
        'Máy chủ chưa cấu hình Supabase nên đang hiển thị trạng thái World Boss mặc định.',
    });
  }

  try {
    const { boss, errorMessage } = await fetchOrCreateCurrentRaidBoss(
      supabase,
      weekKey
    );

    if (!boss) {
      console.error('[GET /api/global-raid supabase error]', errorMessage);
      return res.json({
        boss: fallback,
        supabaseConfigured: true,
        warning: `Chưa khởi tạo bảng global_raid_boss trên Supabase (${errorMessage}).`,
      });
    }

    return res.json({
      boss,
      supabaseConfigured: true,
    });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Lỗi tải World Boss Toàn Server.';
    console.error('[GET /api/global-raid error]', msg);
    return res.status(500).json({ error: 'Không thể tải dữ liệu World Boss Toàn Server.' });
  }
}

export async function handleGlobalRaidAttack(req: Request, res: Response) {
  const check = validateGlobalRaidAttackPayload(req.body);
  if (!check.valid || !check.data) {
    return res.status(400).json({ error: check.error });
  }

  const supabase = getServiceRoleSupabase();
  if (!supabase) {
    return res.status(503).json({
      error:
        'Máy chủ chưa cấu hình SUPABASE_SERVICE_ROLE_KEY nên chưa thể ghi nhận sát thương World Boss.',
    });
  }

  try {
    const weekKey = getUtcPlus7WeekKey();
    const { boss, errorMessage } = await fetchOrCreateCurrentRaidBoss(
      supabase,
      weekKey
    );

    if (!boss) {
      return res.status(502).json({
        error: `Lỗi truy vấn bảng global_raid_boss: ${errorMessage ?? 'Không rõ nguyên nhân'}`,
      });
    }

    let knownSet = raidWeekParticipantsCache.get(weekKey);
    if (!knownSet) {
      knownSet = new Set(boss.topContributors.map((c) => c.syncCode));
      raidWeekParticipantsCache.set(weekKey, knownSet);
    }

    const attack = check.data;
    const knownParticipant = knownSet.has(attack.syncCode);
    const { nextState, playerTotalDamage } = applyGlobalRaidAttack(boss, attack, {
      knownParticipant,
    });
    knownSet.add(attack.syncCode);

    const { error: updateErr } = await supabase
      .from('global_raid_boss')
      .update({
        current_hp: nextState.currentHp,
        participants_count: nextState.participantsCount,
        top_contributors: nextState.topContributors,
        updated_at: nextState.updatedAt,
      })
      .eq('week_key', weekKey);

    if (updateErr) {
      console.error('[POST /api/global-raid/attack update error]', updateErr.message);
      return res.status(502).json({
        error: `Lỗi cập nhật sát thương World Boss: ${updateErr.message}`,
      });
    }

    return res.json({
      ok: true,
      damageDealt: attack.damageDealt,
      playerTotalDamage,
      boss: nextState,
    });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Lỗi tấn công World Boss.';
    console.error('[POST /api/global-raid/attack error]', msg);
    return res.status(500).json({ error: 'Lỗi máy chủ khi ghi nhận sát thương World Boss.' });
  }
}

// ============================================================================
// ĐĂNG KÝ TOÀN BỘ ROUTE CỘNG ĐỒNG (PHÍA TRÊN SPA FALLBACK)
// ============================================================================

export function registerCommunitySystemRoutes(app: Express): void {
  // Async PvP (public.pvp_ghosts)
  app.post(
    '/api/pvp/register',
    validateRequest({ body: pvpRegisterSchema }),
    handlePvpRegister
  );
  app.get(
    '/api/pvp/opponents',
    validateRequest({ query: pvpOpponentsQuerySchema }),
    handleGetPvpOpponents
  );
  app.post(
    '/api/pvp/result',
    validateRequest({ body: pvpResultSchema }),
    handlePvpResult
  );

  // Chợ Hầm Ngục Cộng Đồng (public.community_dungeons)
  app.get(
    '/api/community-dungeons',
    validateRequest({ query: communityDungeonsQuerySchema }),
    handleGetCommunityDungeons
  );
  app.post(
    '/api/community-dungeons',
    validateRequest({ body: communityDungeonCreateSchema }),
    handleCreateCommunityDungeon
  );
  app.post(
    '/api/community-dungeons/:id/action',
    validateRequest({
      params: entityIdParamSchema,
      body: communityActionSchema,
    }),
    handleCommunityDungeonAction
  );

  // Global Raid World Boss (public.global_raid_boss)
  app.get('/api/global-raid', handleGetGlobalRaid);
  app.post(
    '/api/global-raid/attack',
    validateRequest({ body: globalRaidAttackSchema }),
    handleGlobalRaidAttack
  );
}
