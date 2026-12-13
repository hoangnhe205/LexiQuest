import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { Express, Request, Response } from 'express';
import {
  communityActionSchema,
  communityStoriesQuerySchema,
  communityStoryCreateSchema,
  entityIdParamSchema,
  guildIdParamSchema,
  guildRaidAttackSchema,
  guildVaultBorrowSchema,
  guildVaultDonateSchema,
  guildVaultReturnSchema,
} from './apiSchemas';
import { getUtcPlus7DateKey, getUtcPlus7WeekKey } from './dailyDungeon';
import { validateRequest } from './validation';
import {
  calculateNextGuildStreak,
  computeGuildBuffPercent,
  normalizeGuildSyncCode,
  resolveWeeklyGuildPoints,
} from './studyGuilds';
import type { ValidationResult } from './communitySystems';
import {
  normalizeGearRarity,
  type GearItem,
  type GearSlot,
  type SpriteType,
} from '../types/game';

// ============================================================================
// HẰNG SỐ & KIỂU DỮ LIỆU ĐỢT 15 (KHO ĐỒ BANG, ĐỘT KÍCH BANG, CỐT TRUYỆN CỘNG ĐỒNG)
// ============================================================================

export const GUILD_VAULT_MAX_ITEMS = 30;
export const GUILD_VAULT_BORROW_HOURS = 24;
export const GUILD_VAULT_BORROW_MS = GUILD_VAULT_BORROW_HOURS * 60 * 60 * 1000;

export const GUILD_VAULT_ALLOWED_RARITIES = [
  'basic',
  'intermediate',
  'advanced',
  'epic',
] as const;

export type GuildVaultAllowedRarity =
  (typeof GUILD_VAULT_ALLOWED_RARITIES)[number];

export const GUILD_VAULT_DONATION_POINTS: Record<
  GuildVaultAllowedRarity,
  number
> = {
  basic: 10,
  intermediate: 15,
  advanced: 25,
  epic: 35,
};

export const GUILD_RAID_MAX_HP = 80000;
export const GUILD_RAID_MIN_DAMAGE = 1;
export const GUILD_RAID_MAX_DAMAGE = 12000;

export const COMMUNITY_STORY_LIST_LIMIT = 30;
export const COMMUNITY_STORY_TITLE_MIN = 4;
export const COMMUNITY_STORY_TITLE_MAX = 60;
export const COMMUNITY_STORY_MIN_FRAMES = 2;
export const COMMUNITY_STORY_MAX_FRAMES = 5;
export const COMMUNITY_STORY_MIN_QUESTIONS = 5;
export const COMMUNITY_STORY_MAX_QUESTIONS = 8;

export const COMMUNITY_STORY_CEFR_LEVELS = [
  'A1-A2',
  'A2-B1',
  'B1-B2',
] as const;

export type CommunityStoryCefrLevel =
  (typeof COMMUNITY_STORY_CEFR_LEVELS)[number];

export interface GuildVaultItemRecord {
  id: string;
  guildId: string;
  donorCode: string;
  donorName: string;
  rarity: GuildVaultAllowedRarity;
  item: GearItem;
  borrowerCode: string | null;
  borrowerName: string | null;
  borrowedUntil: string | null;
  borrowedUntilMs: number | null;
  createdAt: string;
}

export interface GuildRaidContributorRecord {
  syncCode: string;
  playerName: string;
  totalDamage: number;
  attacksCount: number;
  updatedAt: string;
}

export interface GuildRaidBossRecord {
  guildId: string;
  weekKey: string;
  bossName: string;
  bossSubtitle: string;
  bossSprite: SpriteType;
  maxHp: number;
  currentHp: number;
  contributors: GuildRaidContributorRecord[];
  updatedAt: string;
}

export interface CommunityStoryFramePayload {
  speaker: string;
  speakerRole?: 'narrator' | 'hero' | 'boss';
  textEn: string;
  textVi: string;
}

export interface CommunityStoryQuestionPayload {
  word: string;
  meaningVi: string;
  options: [string, string, string, string];
  correctIndex: number;
  exampleEn?: string;
}

export interface CommunityStoryCreateInput {
  authorCode: string;
  authorName: string;
  titleVi: string;
  cefrLevel: CommunityStoryCefrLevel;
  frames: CommunityStoryFramePayload[];
  bossName: string;
  questions: CommunityStoryQuestionPayload[];
}

export interface CommunityStoryRecord {
  id: string;
  authorCode: string;
  authorName: string;
  titleVi: string;
  cefrLevel: CommunityStoryCefrLevel;
  frames: CommunityStoryFramePayload[];
  bossName: string;
  questions: CommunityStoryQuestionPayload[];
  likesCount: number;
  playsCount: number;
  createdAt: string;
}

// ============================================================================
// HÀM TIỆN ÍCH THUẦN TÚY (KIỂM DUYỆT & ĐỘT KÍCH BANG)
// ============================================================================

const ALLOWED_SLOTS: readonly GearSlot[] = ['weapon', 'helm', 'armor', 'relic'];

export function getDonationPointsForRarity(rawRarity?: string | null): number | null {
  const normalized = normalizeGearRarity(rawRarity);
  if (normalized === 'legendary') return null;
  if (
    (GUILD_VAULT_ALLOWED_RARITIES as readonly string[]).includes(normalized)
  ) {
    return GUILD_VAULT_DONATION_POINTS[normalized as GuildVaultAllowedRarity];
  }
  return null;
}

export function validateGuildVaultDonatePayload(raw: unknown): ValidationResult<{
  syncCode: string;
  playerName: string;
  item: GearItem;
  rarity: GuildVaultAllowedRarity;
  points: number;
}> {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { valid: false, error: 'Dữ liệu quyên góp Kho Đồ Bang không hợp lệ.' };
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

  if (!body.item || typeof body.item !== 'object' || Array.isArray(body.item)) {
    return { valid: false, error: 'Thiếu thông tin trang bị (item) cần quyên góp.' };
  }
  const rawItem = body.item as Record<string, unknown>;
  const itemId = typeof rawItem.id === 'string' ? rawItem.id.trim().slice(0, 80) : '';
  const nameVi =
    typeof rawItem.nameVi === 'string' ? rawItem.nameVi.trim().slice(0, 80) : '';
  const slot = String(rawItem.slot ?? '').trim() as GearSlot;

  if (!itemId || !nameVi) {
    return { valid: false, error: 'Trang bị quyên góp thiếu mã hoặc tên hợp lệ.' };
  }
  if (!ALLOWED_SLOTS.includes(slot)) {
    return {
      valid: false,
      error: "Ô trang bị (slot) phải thuộc 'weapon', 'helm', 'armor' hoặc 'relic'.",
    };
  }

  const normalizedRarity = normalizeGearRarity(
    typeof rawItem.rarity === 'string' ? rawItem.rarity : undefined
  );
  const points = getDonationPointsForRarity(normalizedRarity);
  if (points === null) {
    return {
      valid: false,
      error:
        'Không thể quyên góp trang bị Huyền Thoại (legendary) vào Kho Đồ Bang. Chỉ nhận Basic, Intermediate, Advanced hoặc Epic.',
    };
  }

  const sanitizedItem: GearItem = {
    ...(rawItem as unknown as GearItem),
    id: itemId,
    nameVi,
    slot,
    rarity: normalizedRarity,
    upgradeLevel: Math.max(0, Math.min(20, Math.floor(Number(rawItem.upgradeLevel) || 0))),
    baseAtk: Math.max(0, Math.min(500, Math.round(Number(rawItem.baseAtk) || 0))),
    baseHp: Math.max(0, Math.min(2500, Math.round(Number(rawItem.baseHp) || 0))),
    baseDef: Math.max(0, Math.min(300, Math.round(Number(rawItem.baseDef) || 0))),
    perkLabelVi:
      typeof rawItem.perkLabelVi === 'string'
        ? rawItem.perkLabelVi.trim().slice(0, 140)
        : '',
    perk:
      rawItem.perk && typeof rawItem.perk === 'object' && !Array.isArray(rawItem.perk)
        ? (rawItem.perk as GearItem['perk'])
        : {},
  };

  return {
    valid: true,
    data: {
      syncCode,
      playerName,
      item: sanitizedItem,
      rarity: normalizedRarity as GuildVaultAllowedRarity,
      points,
    },
  };
}

export function validateGuildRaidAttackPayload(raw: unknown): ValidationResult<{
  syncCode: string;
  playerName: string;
  damageDealt: number;
}> {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { valid: false, error: 'Dữ liệu tấn công Boss Bang Hội không hợp lệ.' };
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

  const damageDealt = Number(body.damageDealt);
  if (
    !Number.isFinite(damageDealt) ||
    damageDealt < GUILD_RAID_MIN_DAMAGE ||
    damageDealt > GUILD_RAID_MAX_DAMAGE
  ) {
    return {
      valid: false,
      error: `Sát thương mỗi lượt Đột Kích Bang phải từ ${GUILD_RAID_MIN_DAMAGE} đến ${GUILD_RAID_MAX_DAMAGE}.`,
    };
  }

  return {
    valid: true,
    data: {
      syncCode,
      playerName,
      damageDealt: Math.round(damageDealt),
    },
  };
}

const GUILD_RAID_BOSS_ROSTER: Array<{
  bossName: string;
  bossSubtitle: string;
  bossSprite: SpriteType;
}> = [
  {
    bossName: 'Cự Long Cổ Ngữ Bang Hội · Ignis',
    bossSubtitle: 'Guild Raid Boss Tuần · Crimson Lexicon Wyrm',
    bossSprite: 'obsidian_dragon',
  },
  {
    bossName: 'Cỗ Máy Thẩm Phán · Chronos MK-IV',
    bossSubtitle: 'Guild Raid Boss Tuần · Warden of Guild Clocks',
    bossSprite: 'chronos',
  },
  {
    bossName: 'Hộ Vệ Hư Không · Umbra Sentinel',
    bossSubtitle: 'Guild Raid Boss Tuần · Shadow Citadel Keeper',
    bossSprite: 'shadow_sentinel',
  },
  {
    bossName: 'Vua Thạch Cổ Ngữ · Gelato Prime',
    bossSubtitle: 'Guild Raid Boss Tuần · Sovereign of Lost Verbs',
    bossSprite: 'slime_king',
  },
];

export function getGuildRaidBossMeta(weekKey: string): {
  bossName: string;
  bossSubtitle: string;
  bossSprite: SpriteType;
} {
  const match = /-W(\d{2})$/.exec(weekKey);
  const weekNum = match ? Number(match[1]) : 1;
  return GUILD_RAID_BOSS_ROSTER[weekNum % GUILD_RAID_BOSS_ROSTER.length];
}

export function normalizeGuildRaidContributors(
  raw: unknown
): GuildRaidContributorRecord[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((item): item is Record<string, unknown> =>
      Boolean(item && typeof item === 'object' && !Array.isArray(item))
    )
    .map((item) => ({
      syncCode: normalizeGuildSyncCode(item.syncCode ?? item.sync_code),
      playerName: String(item.playerName ?? item.player_name ?? 'Hiệp Sĩ').slice(0, 32),
      totalDamage: Math.max(
        0,
        Math.round(Number(item.totalDamage ?? item.total_damage) || 0)
      ),
      attacksCount: Math.max(
        1,
        Math.round(Number(item.attacksCount ?? item.attacks_count) || 1)
      ),
      updatedAt: String(
        item.updatedAt ?? item.updated_at ?? new Date().toISOString()
      ),
    }))
    .filter((c) => c.syncCode.length >= 3 && c.totalDamage > 0)
    .sort((a, b) => {
      if (b.totalDamage !== a.totalDamage) return b.totalDamage - a.totalDamage;
      if (b.attacksCount !== a.attacksCount) return b.attacksCount - a.attacksCount;
      return a.syncCode.localeCompare(b.syncCode);
    });
}

export function createInitialGuildRaidBoss(
  guildId: string,
  weekKey: string = getUtcPlus7WeekKey(),
  nowIso: string = new Date().toISOString()
): GuildRaidBossRecord {
  const meta = getGuildRaidBossMeta(weekKey);
  return {
    guildId,
    weekKey,
    bossName: meta.bossName,
    bossSubtitle: meta.bossSubtitle,
    bossSprite: meta.bossSprite,
    maxHp: GUILD_RAID_MAX_HP,
    currentHp: GUILD_RAID_MAX_HP,
    contributors: [],
    updatedAt: nowIso,
  };
}

export function applyGuildRaidAttackState(
  state: GuildRaidBossRecord,
  attack: { syncCode: string; playerName: string; damageDealt: number },
  nowIso: string = new Date().toISOString()
): {
  nextState: GuildRaidBossRecord;
  playerTotalDamage: number;
} {
  const safeDamage = Math.max(
    GUILD_RAID_MIN_DAMAGE,
    Math.min(GUILD_RAID_MAX_DAMAGE, Math.round(attack.damageDealt))
  );
  const nextCurrentHp = Math.max(0, Math.round(state.currentHp) - safeDamage);
  const normalizedCode = normalizeGuildSyncCode(attack.syncCode);

  const contributors = normalizeGuildRaidContributors(state.contributors).map(
    (c) => ({ ...c })
  );
  const idx = contributors.findIndex((c) => c.syncCode === normalizedCode);
  let playerTotalDamage = safeDamage;

  if (idx >= 0) {
    const existing = contributors[idx];
    playerTotalDamage = existing.totalDamage + safeDamage;
    contributors[idx] = {
      ...existing,
      playerName: attack.playerName.trim().slice(0, 32) || existing.playerName,
      totalDamage: playerTotalDamage,
      attacksCount: existing.attacksCount + 1,
      updatedAt: nowIso,
    };
  } else {
    contributors.push({
      syncCode: normalizedCode,
      playerName: attack.playerName.trim().slice(0, 32) || 'Hiệp Sĩ',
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

  return {
    nextState: {
      ...state,
      currentHp: nextCurrentHp,
      contributors,
      updatedAt: nowIso,
    },
    playerTotalDamage,
  };
}

export function validateCommunityStoryPayload(
  raw: unknown
): ValidationResult<CommunityStoryCreateInput> {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { valid: false, error: 'Dữ liệu cốt truyện cộng đồng không hợp lệ.' };
  }
  const body = raw as Record<string, unknown>;

  const authorCode = normalizeGuildSyncCode(body.authorCode);
  if (authorCode.length < 3 || authorCode.length > 32) {
    return { valid: false, error: 'Mã tác giả (authorCode) không hợp lệ.' };
  }

  const authorName =
    typeof body.authorName === 'string' ? body.authorName.trim().slice(0, 32) : '';
  if (authorName.length < 1) {
    return { valid: false, error: 'Tên tác giả (authorName) không được bỏ trống.' };
  }

  const titleVi =
    typeof body.titleVi === 'string' ? body.titleVi.replace(/\s+/g, ' ').trim() : '';
  if (
    titleVi.length < COMMUNITY_STORY_TITLE_MIN ||
    titleVi.length > COMMUNITY_STORY_TITLE_MAX
  ) {
    return {
      valid: false,
      error: `Tiêu đề cốt truyện phải dài từ ${COMMUNITY_STORY_TITLE_MIN} đến ${COMMUNITY_STORY_TITLE_MAX} ký tự.`,
    };
  }

  const rawCefr = typeof body.cefrLevel === 'string' ? body.cefrLevel.trim() : '';
  const cefrLevel: CommunityStoryCefrLevel = (
    COMMUNITY_STORY_CEFR_LEVELS as readonly string[]
  ).includes(rawCefr)
    ? (rawCefr as CommunityStoryCefrLevel)
    : 'A2-B1';

  const bossName =
    typeof body.bossName === 'string' ? body.bossName.replace(/\s+/g, ' ').trim() : '';
  if (bossName.length < 2 || bossName.length > 60) {
    return {
      valid: false,
      error: 'Tên Boss cốt truyện phải dài từ 2 đến 60 ký tự.',
    };
  }

  if (
    !Array.isArray(body.frames) ||
    body.frames.length < COMMUNITY_STORY_MIN_FRAMES ||
    body.frames.length > COMMUNITY_STORY_MAX_FRAMES
  ) {
    return {
      valid: false,
      error: `Cốt truyện phải có từ ${COMMUNITY_STORY_MIN_FRAMES} đến ${COMMUNITY_STORY_MAX_FRAMES} khung thoại.`,
    };
  }

  const sanitizedFrames: CommunityStoryFramePayload[] = [];
  for (let i = 0; i < body.frames.length; i += 1) {
    const f = body.frames[i];
    if (!f || typeof f !== 'object' || Array.isArray(f)) {
      return { valid: false, error: `Khung thoại #${i + 1} không hợp lệ.` };
    }
    const obj = f as Record<string, unknown>;
    const speaker =
      typeof obj.speaker === 'string' ? obj.speaker.trim().slice(0, 48) : '';
    const textEn =
      typeof obj.textEn === 'string' ? obj.textEn.trim().slice(0, 260) : '';
    const textVi =
      typeof obj.textVi === 'string' ? obj.textVi.trim().slice(0, 260) : '';
    if (!speaker || !textEn || !textVi) {
      return {
        valid: false,
        error: `Khung thoại #${i + 1} phải điền đủ nhân vật (speaker), câu tiếng Anh (textEn) và bản dịch tiếng Việt (textVi).`,
      };
    }
    const roleRaw = String(obj.speakerRole ?? '').trim();
    const speakerRole: 'narrator' | 'hero' | 'boss' =
      roleRaw === 'hero' || roleRaw === 'boss' || roleRaw === 'narrator'
        ? roleRaw
        : i === body.frames.length - 1
          ? 'boss'
          : i === 0
            ? 'narrator'
            : 'hero';
    sanitizedFrames.push({ speaker, speakerRole, textEn, textVi });
  }

  if (
    !Array.isArray(body.questions) ||
    body.questions.length < COMMUNITY_STORY_MIN_QUESTIONS ||
    body.questions.length > COMMUNITY_STORY_MAX_QUESTIONS
  ) {
    return {
      valid: false,
      error: `Cốt truyện phải có từ ${COMMUNITY_STORY_MIN_QUESTIONS} đến ${COMMUNITY_STORY_MAX_QUESTIONS} câu hỏi.`,
    };
  }

  const sanitizedQuestions: CommunityStoryQuestionPayload[] = [];
  for (let i = 0; i < body.questions.length; i += 1) {
    const q = body.questions[i];
    if (!q || typeof q !== 'object' || Array.isArray(q)) {
      return { valid: false, error: `Câu hỏi #${i + 1} không hợp lệ.` };
    }
    const obj = q as Record<string, unknown>;
    const word = typeof obj.word === 'string' ? obj.word.trim().slice(0, 60) : '';
    const meaningVi =
      typeof obj.meaningVi === 'string' ? obj.meaningVi.trim().slice(0, 140) : '';
    if (!word || !meaningVi) {
      return {
        valid: false,
        error: `Câu hỏi #${i + 1} thiếu từ tiếng Anh (word) hoặc nghĩa tiếng Việt (meaningVi).`,
      };
    }
    if (!Array.isArray(obj.options) || obj.options.length !== 4) {
      return {
        valid: false,
        error: `Câu hỏi #${i + 1} ("${word}") phải có đủ 4 đáp án (options[4]).`,
      };
    }
    const cleanOptions = obj.options.map((opt) =>
      typeof opt === 'string' ? opt.trim().slice(0, 120) : ''
    );
    if (cleanOptions.some((o) => o.length === 0)) {
      return {
        valid: false,
        error: `Câu hỏi #${i + 1} ("${word}") có đáp án đang để trống.`,
      };
    }
    const correctIndex = Number(obj.correctIndex);
    if (
      !Number.isInteger(correctIndex) ||
      correctIndex < 0 ||
      correctIndex > 3
    ) {
      return {
        valid: false,
        error: `Câu hỏi #${i + 1} ("${word}") có đáp án đúng (correctIndex) không hợp lệ (0–3).`,
      };
    }
    const exampleEn =
      typeof obj.exampleEn === 'string' && obj.exampleEn.trim().length > 0
        ? obj.exampleEn.trim().slice(0, 220)
        : `In "${titleVi}", the hero must master the word "${word}".`;

    sanitizedQuestions.push({
      word,
      meaningVi,
      options: [
        cleanOptions[0],
        cleanOptions[1],
        cleanOptions[2],
        cleanOptions[3],
      ],
      correctIndex,
      exampleEn,
    });
  }

  return {
    valid: true,
    data: {
      authorCode,
      authorName,
      titleVi,
      cefrLevel,
      frames: sanitizedFrames,
      bossName,
      questions: sanitizedQuestions,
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

function mapVaultItemRow(row: Record<string, unknown>): GuildVaultItemRecord {
  const rawItem =
    row.item_data && typeof row.item_data === 'object'
      ? (row.item_data as GearItem)
      : ({
          id: String(row.id ?? 'vault_item'),
          nameVi: 'Trang Bị Bang Hội',
          slot: 'weapon',
          rarity: 'basic',
          upgradeLevel: 0,
          baseAtk: 10,
          baseHp: 20,
          baseDef: 2,
          perkLabelVi: '',
          perk: {},
        } as GearItem);

  const normalizedRarity = normalizeGearRarity(
    typeof row.rarity === 'string' ? row.rarity : rawItem.rarity
  );
  const safeRarity: GuildVaultAllowedRarity = (
    GUILD_VAULT_ALLOWED_RARITIES as readonly string[]
  ).includes(normalizedRarity)
    ? (normalizedRarity as GuildVaultAllowedRarity)
    : 'basic';

  const borrowedUntil =
    typeof row.borrowed_until === 'string' && row.borrowed_until.length > 0
      ? row.borrowed_until
      : null;
  const borrowedUntilMs = borrowedUntil ? Date.parse(borrowedUntil) : null;

  return {
    id: String(row.id ?? ''),
    guildId: String(row.guild_id ?? ''),
    donorCode: String(row.donor_code ?? ''),
    donorName: String(row.donor_name ?? 'Thành Viên Bang'),
    rarity: safeRarity,
    item: {
      ...rawItem,
      rarity: safeRarity,
    },
    borrowerCode:
      typeof row.borrower_code === 'string' && row.borrower_code.length > 0
        ? row.borrower_code
        : null,
    borrowerName:
      typeof row.borrower_name === 'string' && row.borrower_name.length > 0
        ? row.borrower_name
        : null,
    borrowedUntil,
    borrowedUntilMs:
      borrowedUntilMs !== null && Number.isFinite(borrowedUntilMs)
        ? borrowedUntilMs
        : null,
    createdAt: String(row.created_at ?? new Date().toISOString()),
  };
}

function mapGuildRaidRow(
  row: Record<string, unknown>,
  guildId: string,
  weekKey: string
): GuildRaidBossRecord {
  const meta = getGuildRaidBossMeta(weekKey);
  const maxHp = Math.max(1, Math.round(Number(row.max_hp) || GUILD_RAID_MAX_HP));
  const rawCurrent = Number(row.current_hp);
  const currentHp = Number.isFinite(rawCurrent)
    ? Math.max(0, Math.min(maxHp, Math.round(rawCurrent)))
    : maxHp;

  return {
    guildId: String(row.guild_id ?? guildId),
    weekKey: String(row.week_key ?? weekKey),
    bossName: String(row.boss_name || meta.bossName),
    bossSubtitle: meta.bossSubtitle,
    bossSprite: meta.bossSprite,
    maxHp,
    currentHp,
    contributors: normalizeGuildRaidContributors(row.contributors),
    updatedAt: String(row.updated_at ?? new Date().toISOString()),
  };
}

function mapCommunityStoryRow(row: Record<string, unknown>): CommunityStoryRecord {
  const rawCefr = String(row.cefr_level ?? 'A2-B1');
  const cefrLevel: CommunityStoryCefrLevel = (
    COMMUNITY_STORY_CEFR_LEVELS as readonly string[]
  ).includes(rawCefr)
    ? (rawCefr as CommunityStoryCefrLevel)
    : 'A2-B1';

  return {
    id: String(row.id ?? ''),
    authorCode: String(row.author_code ?? ''),
    authorName: String(row.author_name ?? 'Hiệp Sĩ Ẩn Danh'),
    titleVi: String(row.title_vi ?? 'Cốt Truyện Cộng Đồng'),
    cefrLevel,
    frames: Array.isArray(row.frames)
      ? (row.frames as CommunityStoryFramePayload[])
      : [],
    bossName: String(row.boss_name ?? 'Hộ Vệ Cổ Ngữ'),
    questions: Array.isArray(row.questions)
      ? (row.questions as CommunityStoryQuestionPayload[])
      : [],
    likesCount: Math.max(0, Number(row.likes_count) || 0),
    playsCount: Math.max(0, Number(row.plays_count) || 0),
    createdAt: String(row.created_at ?? new Date().toISOString()),
  };
}

async function releaseExpiredVaultBorrows(
  supabase: SupabaseClient,
  guildId: string,
  nowIso: string = new Date().toISOString()
): Promise<void> {
  await supabase
    .from('guild_vault_items')
    .update({
      borrower_code: null,
      borrower_name: null,
      borrowed_until: null,
    })
    .eq('guild_id', guildId)
    .not('borrowed_until', 'is', null)
    .lt('borrowed_until', nowIso);
}

async function verifyGuildMembership(
  supabase: SupabaseClient,
  guildId: string,
  syncCode: string
): Promise<{ isMember: boolean; memberRow?: Record<string, unknown>; error?: string }> {
  const { data, error } = await supabase
    .from('guild_members')
    .select('guild_id, sync_code, player_name, weekly_contribution, week_key')
    .eq('guild_id', guildId)
    .eq('sync_code', syncCode)
    .maybeSingle();

  if (error) {
    return { isMember: false, error: error.message };
  }
  if (!data) {
    return { isMember: false };
  }
  return { isMember: true, memberRow: data as Record<string, unknown> };
}

async function fetchOrCreateGuildRaidBoss(
  supabase: SupabaseClient,
  guildId: string,
  weekKey: string
): Promise<{ raid: GuildRaidBossRecord | null; errorMessage?: string }> {
  const { data: existing, error: fetchErr } = await supabase
    .from('guild_raid_bosses')
    .select('guild_id, week_key, boss_name, max_hp, current_hp, contributors, updated_at')
    .eq('guild_id', guildId)
    .eq('week_key', weekKey)
    .maybeSingle();

  if (fetchErr) {
    return { raid: null, errorMessage: fetchErr.message };
  }

  if (existing) {
    return { raid: mapGuildRaidRow(existing as Record<string, unknown>, guildId, weekKey) };
  }

  const initial = createInitialGuildRaidBoss(guildId, weekKey);
  const { data: inserted, error: insertErr } = await supabase
    .from('guild_raid_bosses')
    .upsert(
      {
        guild_id: initial.guildId,
        week_key: initial.weekKey,
        boss_name: initial.bossName,
        max_hp: initial.maxHp,
        current_hp: initial.currentHp,
        contributors: [],
        updated_at: initial.updatedAt,
      },
      { onConflict: 'guild_id,week_key' }
    )
    .select('guild_id, week_key, boss_name, max_hp, current_hp, contributors, updated_at')
    .single();

  if (insertErr || !inserted) {
    return { raid: initial, errorMessage: insertErr?.message };
  }

  return { raid: mapGuildRaidRow(inserted as Record<string, unknown>, guildId, weekKey) };
}

// ============================================================================
// 1. EXPRESS HANDLERS — KHO ĐỒ BANG HỘI (GUILD VAULT)
// ============================================================================

export async function handleGetGuildVault(req: Request, res: Response) {
  const guildId = String(req.params.guildId ?? '').trim();
  if (!guildId || guildId.length > 64) {
    return res.status(400).json({ error: 'Mã Bang Hội (guildId) không hợp lệ.' });
  }

  const supabase = getServiceRoleSupabase();
  if (!supabase) {
    return res.json({
      items: [],
      maxItems: GUILD_VAULT_MAX_ITEMS,
      supabaseConfigured: false,
      warning:
        'Máy chủ chưa cấu hình Supabase (SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY).',
    });
  }

  try {
    const nowIso = new Date().toISOString();
    await releaseExpiredVaultBorrows(supabase, guildId, nowIso);

    const { data, error } = await supabase
      .from('guild_vault_items')
      .select(
        'id, guild_id, donor_code, donor_name, item_data, rarity, borrower_code, borrower_name, borrowed_until, created_at'
      )
      .eq('guild_id', guildId)
      .order('created_at', { ascending: false })
      .limit(GUILD_VAULT_MAX_ITEMS);

    if (error) {
      console.error('[GET /api/guilds/:guildId/vault error]', error.message);
      return res.json({
        items: [],
        maxItems: GUILD_VAULT_MAX_ITEMS,
        supabaseConfigured: true,
        warning: `Chưa khởi tạo bảng guild_vault_items trên Supabase (${error.message}).`,
      });
    }

    const items = (data ?? []).map((row) =>
      mapVaultItemRow(row as Record<string, unknown>)
    );

    return res.json({
      items,
      maxItems: GUILD_VAULT_MAX_ITEMS,
      supabaseConfigured: true,
    });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Lỗi tải Kho Đồ Bang Hội.';
    console.error('[GET /api/guilds/:guildId/vault exception]', msg);
    return res.status(500).json({ error: 'Lỗi máy chủ khi tải Kho Đồ Bang Hội.' });
  }
}

export async function handleDonateGuildVault(req: Request, res: Response) {
  const guildId = String(req.params.guildId ?? '').trim();
  if (!guildId || guildId.length > 64) {
    return res.status(400).json({ error: 'Mã Bang Hội (guildId) không hợp lệ.' });
  }

  const check = validateGuildVaultDonatePayload(req.body);
  if (!check.valid || !check.data) {
    return res.status(400).json({ error: check.error });
  }

  const supabase = getServiceRoleSupabase();
  if (!supabase) {
    return res.status(503).json({
      error:
        'Máy chủ chưa cấu hình Supabase (SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY) nên chưa thể quyên góp vào Kho Đồ Bang.',
    });
  }

  try {
    const { syncCode, playerName, item, rarity, points } = check.data;
    const membership = await verifyGuildMembership(supabase, guildId, syncCode);
    if (membership.error) {
      return res.status(502).json({
        error: `Lỗi kiểm tra thành viên Bang Hội: ${membership.error}`,
      });
    }
    if (!membership.isMember || !membership.memberRow) {
      return res.status(403).json({
        error: 'Bạn không phải thành viên của Bang Hội này nên không thể quyên góp.',
      });
    }

    const { count, error: countErr } = await supabase
      .from('guild_vault_items')
      .select('id', { count: 'exact', head: true })
      .eq('guild_id', guildId);

    if (countErr) {
      return res.status(502).json({
        error: `Lỗi kiểm tra sức chứa Kho Đồ Bang: ${countErr.message}`,
      });
    }

    if ((count ?? 0) >= GUILD_VAULT_MAX_ITEMS) {
      return res.status(409).json({
        error: `Kho Đồ Bang đã đầy (${GUILD_VAULT_MAX_ITEMS}/${GUILD_VAULT_MAX_ITEMS} vật phẩm).`,
      });
    }

    const { data: inserted, error: insertErr } = await supabase
      .from('guild_vault_items')
      .insert({
        guild_id: guildId,
        donor_code: syncCode,
        donor_name: playerName,
        item_data: item,
        rarity,
        borrower_code: null,
        borrower_name: null,
        borrowed_until: null,
      })
      .select(
        'id, guild_id, donor_code, donor_name, item_data, rarity, borrower_code, borrower_name, borrowed_until, created_at'
      )
      .single();

    if (insertErr || !inserted) {
      return res.status(502).json({
        error: `Lỗi lưu vật phẩm vào Kho Đồ Bang: ${insertErr?.message ?? 'Không rõ nguyên nhân'}`,
      });
    }

    // Cộng điểm cống hiến tuần cho người quyên góp & Bang Hội
    const currentWeekKey = getUtcPlus7WeekKey();
    const todayDate = getUtcPlus7DateKey();
    const nowIso = new Date().toISOString();

    const prevMemberContrib =
      membership.memberRow.week_key === currentWeekKey
        ? Math.max(0, Number(membership.memberRow.weekly_contribution) || 0)
        : 0;
    const nextMemberContrib = prevMemberContrib + points;

    await supabase
      .from('guild_members')
      .update({
        weekly_contribution: nextMemberContrib,
        week_key: currentWeekKey,
      })
      .eq('guild_id', guildId)
      .eq('sync_code', syncCode);

    let nextGuildPoints = points;
    const { data: guildRow } = await supabase
      .from('study_guilds')
      .select('id, weekly_points, week_key, guild_streak, last_active_date')
      .eq('id', guildId)
      .maybeSingle();

    if (guildRow) {
      const resolved = resolveWeeklyGuildPoints(
        Number(guildRow.weekly_points) || 0,
        typeof guildRow.week_key === 'string' ? guildRow.week_key : null,
        currentWeekKey
      );
      nextGuildPoints = resolved.weeklyPoints + points;
      const streak = calculateNextGuildStreak(
        Number(guildRow.guild_streak) || 0,
        typeof guildRow.last_active_date === 'string'
          ? guildRow.last_active_date
          : null,
        todayDate
      );
      await supabase
        .from('study_guilds')
        .update({
          weekly_points: nextGuildPoints,
          week_key: currentWeekKey,
          guild_streak: streak.guildStreak,
          last_active_date: streak.lastActiveDate,
          updated_at: nowIso,
        })
        .eq('id', guildId);
    }

    return res.status(201).json({
      ok: true,
      vaultItem: mapVaultItemRow(inserted as Record<string, unknown>),
      pointsAdded: points,
      weeklyContribution: nextMemberContrib,
      guildWeeklyPoints: nextGuildPoints,
      buffPercent: computeGuildBuffPercent(nextGuildPoints),
    });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Lỗi quyên góp Kho Đồ Bang.';
    console.error('[POST /api/guilds/:guildId/vault/donate exception]', msg);
    return res.status(500).json({ error: 'Lỗi máy chủ khi quyên góp Kho Đồ Bang.' });
  }
}

export async function handleBorrowGuildVault(req: Request, res: Response) {
  const guildId = String(req.params.guildId ?? '').trim();
  if (!guildId || guildId.length > 64) {
    return res.status(400).json({ error: 'Mã Bang Hội (guildId) không hợp lệ.' });
  }

  const syncCode = normalizeGuildSyncCode(req.body?.syncCode);
  const playerName =
    typeof req.body?.playerName === 'string'
      ? req.body.playerName.trim().slice(0, 32)
      : '';
  const vaultItemId = String(req.body?.vaultItemId ?? '').trim();

  if (syncCode.length < 3 || syncCode.length > 32) {
    return res.status(400).json({ error: 'Mã người chơi (syncCode) không hợp lệ.' });
  }
  if (!playerName) {
    return res.status(400).json({ error: 'Tên người chơi (playerName) không được bỏ trống.' });
  }
  if (!vaultItemId || vaultItemId.length > 64) {
    return res.status(400).json({ error: 'Mã vật phẩm (vaultItemId) không hợp lệ.' });
  }

  const supabase = getServiceRoleSupabase();
  if (!supabase) {
    return res.status(503).json({
      error:
        'Máy chủ chưa cấu hình Supabase (SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY) nên chưa thể mượn đồ từ Kho Bang.',
    });
  }

  try {
    const nowMs = Date.now();
    const nowIso = new Date(nowMs).toISOString();
    await releaseExpiredVaultBorrows(supabase, guildId, nowIso);

    const membership = await verifyGuildMembership(supabase, guildId, syncCode);
    if (membership.error) {
      return res.status(502).json({
        error: `Lỗi kiểm tra thành viên Bang Hội: ${membership.error}`,
      });
    }
    if (!membership.isMember) {
      return res.status(403).json({
        error: 'Bạn phải là thành viên của Bang Hội này mới có thể mượn trang bị.',
      });
    }

    // Kiểm tra người chơi chưa mượn món nào còn hạn
    const { data: activeBorrow, error: activeBorrowErr } = await supabase
      .from('guild_vault_items')
      .select('id, borrowed_until')
      .eq('guild_id', guildId)
      .eq('borrower_code', syncCode)
      .gt('borrowed_until', nowIso)
      .maybeSingle();

    if (activeBorrowErr) {
      return res.status(502).json({
        error: `Lỗi kiểm tra trạng thái mượn đồ: ${activeBorrowErr.message}`,
      });
    }

    if (activeBorrow) {
      return res.status(409).json({
        error:
          'Bạn đang mượn một món trang bị khác trong Kho Bang. Hãy trả món hiện tại trước khi mượn món mới!',
      });
    }

    const { data: targetRow, error: targetErr } = await supabase
      .from('guild_vault_items')
      .select(
        'id, guild_id, donor_code, donor_name, item_data, rarity, borrower_code, borrower_name, borrowed_until, created_at'
      )
      .eq('guild_id', guildId)
      .eq('id', vaultItemId)
      .maybeSingle();

    if (targetErr) {
      return res.status(502).json({
        error: `Lỗi truy vấn vật phẩm Kho Bang: ${targetErr.message}`,
      });
    }
    if (!targetRow) {
      return res.status(404).json({ error: 'Không tìm thấy vật phẩm này trong Kho Bang.' });
    }

    if (normalizeGuildSyncCode(targetRow.donor_code) === syncCode) {
      return res.status(400).json({
        error: 'Bạn không thể mượn lại trang bị do chính mình đã quyên góp.',
      });
    }

    const isStillBorrowed =
      Boolean(targetRow.borrower_code) &&
      typeof targetRow.borrowed_until === 'string' &&
      Date.parse(targetRow.borrowed_until) > nowMs;

    if (isStillBorrowed) {
      return res.status(409).json({
        error: `Vật phẩm này hiện đang được ${String(targetRow.borrower_name || 'đồng đội')} mượn.`,
      });
    }

    const expiresAtMs = nowMs + GUILD_VAULT_BORROW_MS;
    const expiresAtIso = new Date(expiresAtMs).toISOString();

    const { data: updated, error: updateErr } = await supabase
      .from('guild_vault_items')
      .update({
        borrower_code: syncCode,
        borrower_name: playerName,
        borrowed_until: expiresAtIso,
      })
      .eq('guild_id', guildId)
      .eq('id', vaultItemId)
      .is('borrower_code', null)
      .select(
        'id, guild_id, donor_code, donor_name, item_data, rarity, borrower_code, borrower_name, borrowed_until, created_at'
      )
      .maybeSingle();

    if (updateErr) {
      return res.status(502).json({
        error: `Lỗi cập nhật trạng thái mượn đồ: ${updateErr.message}`,
      });
    }
    if (!updated) {
      return res.status(409).json({
        error: 'Vật phẩm vừa được thành viên khác mượn ngay trước bạn.',
      });
    }

    return res.json({
      ok: true,
      vaultItem: mapVaultItemRow(updated as Record<string, unknown>),
      expiresAt: expiresAtMs,
    });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Lỗi mượn đồ Kho Bang.';
    console.error('[POST /api/guilds/:guildId/vault/borrow exception]', msg);
    return res.status(500).json({ error: 'Lỗi máy chủ khi mượn đồ Kho Bang.' });
  }
}

export async function handleReturnGuildVault(req: Request, res: Response) {
  const guildId = String(req.params.guildId ?? '').trim();
  const syncCode = normalizeGuildSyncCode(req.body?.syncCode);
  const vaultItemId = String(req.body?.vaultItemId ?? '').trim();

  if (!guildId || guildId.length > 64) {
    return res.status(400).json({ error: 'Mã Bang Hội (guildId) không hợp lệ.' });
  }
  if (syncCode.length < 3 || syncCode.length > 32) {
    return res.status(400).json({ error: 'Mã người chơi (syncCode) không hợp lệ.' });
  }
  if (!vaultItemId || vaultItemId.length > 64) {
    return res.status(400).json({ error: 'Mã vật phẩm (vaultItemId) không hợp lệ.' });
  }

  const supabase = getServiceRoleSupabase();
  if (!supabase) {
    return res.status(503).json({
      error:
        'Máy chủ chưa cấu hình Supabase (SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY).',
    });
  }

  try {
    const { data: existing, error: fetchErr } = await supabase
      .from('guild_vault_items')
      .select('id, borrower_code')
      .eq('guild_id', guildId)
      .eq('id', vaultItemId)
      .maybeSingle();

    if (fetchErr) {
      return res.status(502).json({
        error: `Lỗi kiểm tra vật phẩm cần trả: ${fetchErr.message}`,
      });
    }
    if (!existing) {
      return res.status(404).json({ error: 'Không tìm thấy vật phẩm trong Kho Bang.' });
    }
    if (
      existing.borrower_code &&
      normalizeGuildSyncCode(existing.borrower_code) !== syncCode
    ) {
      return res.status(403).json({
        error: 'Bạn không phải người đang mượn vật phẩm này.',
      });
    }

    const { error: updateErr } = await supabase
      .from('guild_vault_items')
      .update({
        borrower_code: null,
        borrower_name: null,
        borrowed_until: null,
      })
      .eq('guild_id', guildId)
      .eq('id', vaultItemId);

    if (updateErr) {
      return res.status(502).json({
        error: `Lỗi trả vật phẩm về Kho Bang: ${updateErr.message}`,
      });
    }

    return res.json({
      ok: true,
      vaultItemId,
    });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Lỗi trả đồ Kho Bang.';
    console.error('[POST /api/guilds/:guildId/vault/return exception]', msg);
    return res.status(500).json({ error: 'Lỗi máy chủ khi trả đồ Kho Bang.' });
  }
}

// ============================================================================
// 2. EXPRESS HANDLERS — ĐỘT KÍCH BOSS BANG HỘI (GUILD RAID BOSS)
// ============================================================================

export async function handleGetGuildRaid(req: Request, res: Response) {
  const guildId = String(req.params.guildId ?? '').trim();
  if (!guildId || guildId.length > 64) {
    return res.status(400).json({ error: 'Mã Bang Hội (guildId) không hợp lệ.' });
  }

  const weekKey = getUtcPlus7WeekKey();
  const fallback = createInitialGuildRaidBoss(guildId, weekKey);
  const supabase = getServiceRoleSupabase();

  if (!supabase) {
    return res.json({
      raid: fallback,
      supabaseConfigured: false,
      warning:
        'Máy chủ chưa cấu hình Supabase nên đang hiển thị Boss Đột Kích Bang mặc định.',
    });
  }

  try {
    const { raid, errorMessage } = await fetchOrCreateGuildRaidBoss(
      supabase,
      guildId,
      weekKey
    );

    if (!raid) {
      console.error('[GET /api/guilds/:guildId/raid error]', errorMessage);
      return res.json({
        raid: fallback,
        supabaseConfigured: true,
        warning: `Chưa khởi tạo bảng guild_raid_bosses trên Supabase (${errorMessage}).`,
      });
    }

    return res.json({
      raid,
      supabaseConfigured: true,
    });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Lỗi tải Đột Kích Boss Bang.';
    console.error('[GET /api/guilds/:guildId/raid exception]', msg);
    return res.status(500).json({ error: 'Lỗi máy chủ khi tải Đột Kích Boss Bang.' });
  }
}

export async function handleAttackGuildRaid(req: Request, res: Response) {
  const guildId = String(req.params.guildId ?? '').trim();
  if (!guildId || guildId.length > 64) {
    return res.status(400).json({ error: 'Mã Bang Hội (guildId) không hợp lệ.' });
  }

  const check = validateGuildRaidAttackPayload(req.body);
  if (!check.valid || !check.data) {
    return res.status(400).json({ error: check.error });
  }

  const supabase = getServiceRoleSupabase();
  if (!supabase) {
    return res.status(503).json({
      error:
        'Máy chủ chưa cấu hình SUPABASE_SERVICE_ROLE_KEY nên chưa thể ghi nhận sát thương Boss Bang.',
    });
  }

  try {
    const { syncCode, playerName, damageDealt } = check.data;
    const membership = await verifyGuildMembership(supabase, guildId, syncCode);
    if (membership.error) {
      return res.status(502).json({
        error: `Lỗi kiểm tra thành viên Bang Hội: ${membership.error}`,
      });
    }
    if (!membership.isMember) {
      return res.status(403).json({
        error: 'Chỉ thành viên thuộc Bang Hội này mới được tấn công Boss Bang.',
      });
    }

    const weekKey = getUtcPlus7WeekKey();
    const { raid, errorMessage } = await fetchOrCreateGuildRaidBoss(
      supabase,
      guildId,
      weekKey
    );
    if (!raid) {
      return res.status(502).json({
        error: `Lỗi truy vấn bảng guild_raid_bosses: ${errorMessage ?? 'Không rõ nguyên nhân'}`,
      });
    }

    const { nextState, playerTotalDamage } = applyGuildRaidAttackState(raid, {
      syncCode,
      playerName,
      damageDealt,
    });

    const { error: updateErr } = await supabase
      .from('guild_raid_bosses')
      .update({
        current_hp: nextState.currentHp,
        contributors: nextState.contributors,
        updated_at: nextState.updatedAt,
      })
      .eq('guild_id', guildId)
      .eq('week_key', weekKey);

    if (updateErr) {
      return res.status(502).json({
        error: `Lỗi cập nhật sát thương Boss Bang: ${updateErr.message}`,
      });
    }

    return res.json({
      ok: true,
      damageDealt,
      playerTotalDamage,
      raid: nextState,
    });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Lỗi tấn công Boss Bang Hội.';
    console.error('[POST /api/guilds/:guildId/raid/attack exception]', msg);
    return res.status(500).json({ error: 'Lỗi máy chủ khi tấn công Boss Bang Hội.' });
  }
}

// ============================================================================
// 3. EXPRESS HANDLERS — TRÌNH TẠO CỐT TRUYỆN CỘNG ĐỒNG (COMMUNITY STORIES)
// ============================================================================

export async function handleListCommunityStories(req: Request, res: Response) {
  const sortParam = String(req.query.sort ?? 'likes').toLowerCase();
  const sortBy = sortParam === 'recent' ? 'recent' : 'likes';
  const rawCefr = String(req.query.cefr ?? '').trim();
  const rawSearch = String(req.query.q ?? '').trim().slice(0, 80);

  const supabase = getServiceRoleSupabase();
  if (!supabase) {
    return res.json({
      stories: [],
      supabaseConfigured: false,
      warning:
        'Máy chủ chưa cấu hình Supabase nên danh sách Cốt Truyện Cộng Đồng hiện đang trống.',
    });
  }

  try {
    let query = supabase
      .from('community_stories')
      .select(
        'id, author_code, author_name, title_vi, cefr_level, frames, boss_name, questions, likes_count, plays_count, created_at'
      );

    if (
      rawCefr &&
      rawCefr.toLowerCase() !== 'all' &&
      (COMMUNITY_STORY_CEFR_LEVELS as readonly string[]).includes(rawCefr)
    ) {
      query = query.eq('cefr_level', rawCefr);
    }

    if (rawSearch.length > 0) {
      const safeToken = rawSearch.replace(/[%_,()]/g, '').trim();
      if (safeToken.length > 0) {
        query = query.or(
          `title_vi.ilike.%${safeToken}%,boss_name.ilike.%${safeToken}%,author_name.ilike.%${safeToken}%`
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

    const { data, error } = await query.limit(COMMUNITY_STORY_LIST_LIMIT);

    if (error) {
      console.error('[GET /api/community-stories error]', error.message);
      return res.json({
        stories: [],
        supabaseConfigured: true,
        warning: `Chưa khởi tạo bảng community_stories trên Supabase (${error.message}).`,
      });
    }

    const stories = (data ?? []).map((row) =>
      mapCommunityStoryRow(row as Record<string, unknown>)
    );

    return res.json({
      stories,
      supabaseConfigured: true,
    });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Lỗi tải Cốt Truyện Cộng Đồng.';
    console.error('[GET /api/community-stories exception]', msg);
    return res.status(500).json({ error: 'Lỗi máy chủ khi tải Cốt Truyện Cộng Đồng.' });
  }
}

export async function handleCreateCommunityStory(req: Request, res: Response) {
  const check = validateCommunityStoryPayload(req.body);
  if (!check.valid || !check.data) {
    return res.status(400).json({ error: check.error });
  }

  const supabase = getServiceRoleSupabase();
  if (!supabase) {
    return res.status(503).json({
      error:
        'Máy chủ chưa cấu hình SUPABASE_SERVICE_ROLE_KEY nên chưa thể xuất bản Cốt Truyện Cộng Đồng.',
    });
  }

  try {
    const {
      authorCode,
      authorName,
      titleVi,
      cefrLevel,
      frames,
      bossName,
      questions,
    } = check.data;

    const { data, error } = await supabase
      .from('community_stories')
      .insert({
        author_code: authorCode,
        author_name: authorName,
        title_vi: titleVi,
        cefr_level: cefrLevel,
        frames,
        boss_name: bossName,
        questions,
        likes_count: 0,
        plays_count: 0,
      })
      .select(
        'id, author_code, author_name, title_vi, cefr_level, frames, boss_name, questions, likes_count, plays_count, created_at'
      )
      .single();

    if (error || !data) {
      return res.status(502).json({
        error: `Lỗi lưu Cốt Truyện lên Supabase: ${error?.message ?? 'Không rõ nguyên nhân'}`,
      });
    }

    return res.status(201).json({
      ok: true,
      story: mapCommunityStoryRow(data as Record<string, unknown>),
    });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Lỗi xuất bản Cốt Truyện.';
    console.error('[POST /api/community-stories exception]', msg);
    return res.status(500).json({ error: 'Lỗi máy chủ khi xuất bản Cốt Truyện.' });
  }
}

export async function handleCommunityStoryAction(req: Request, res: Response) {
  const id = String(req.params.id ?? '').trim();
  const actionType = req.body?.type;

  if (!id || id.length > 64) {
    return res.status(400).json({ error: 'Mã Cốt Truyện (id) không hợp lệ.' });
  }
  if (actionType !== 'like' && actionType !== 'play') {
    return res.status(400).json({
      error: "Hành động (type) phải là 'like' hoặc 'play'.",
    });
  }

  const supabase = getServiceRoleSupabase();
  if (!supabase) {
    return res.status(503).json({
      error:
        'Máy chủ chưa cấu hình SUPABASE_SERVICE_ROLE_KEY nên chưa thể cập nhật tương tác Cốt Truyện.',
    });
  }

  try {
    const { data: existing, error: fetchErr } = await supabase
      .from('community_stories')
      .select('id, likes_count, plays_count')
      .eq('id', id)
      .maybeSingle();

    if (fetchErr) {
      return res.status(502).json({
        error: `Lỗi truy vấn Cốt Truyện: ${fetchErr.message}`,
      });
    }
    if (!existing) {
      return res.status(404).json({ error: 'Không tìm thấy Cốt Truyện cộng đồng này.' });
    }

    const nextLikes =
      Math.max(0, Number(existing.likes_count) || 0) + (actionType === 'like' ? 1 : 0);
    const nextPlays =
      Math.max(0, Number(existing.plays_count) || 0) + (actionType === 'play' ? 1 : 0);

    const { error: updateErr } = await supabase
      .from('community_stories')
      .update({
        likes_count: nextLikes,
        plays_count: nextPlays,
      })
      .eq('id', id);

    if (updateErr) {
      return res.status(502).json({
        error: `Lỗi cập nhật tương tác Cốt Truyện: ${updateErr.message}`,
      });
    }

    return res.json({
      ok: true,
      id,
      likesCount: nextLikes,
      playsCount: nextPlays,
    });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Lỗi tương tác Cốt Truyện.';
    console.error('[POST /api/community-stories/:id/action exception]', msg);
    return res.status(500).json({ error: 'Lỗi máy chủ khi cập nhật tương tác Cốt Truyện.' });
  }
}

// ============================================================================
// ĐĂNG KÝ TOÀN BỘ ROUTE ĐỢT 15 (PHÍA TRÊN SPA FALLBACK)
// ============================================================================

export function registerGuildVaultAndStoryRoutes(app: Express): void {
  // Kho Đồ Bang Hội (Guild Vault)
  app.get(
    '/api/guilds/:guildId/vault',
    validateRequest({ params: guildIdParamSchema }),
    handleGetGuildVault
  );
  app.post(
    '/api/guilds/:guildId/vault/donate',
    validateRequest({
      params: guildIdParamSchema,
      body: guildVaultDonateSchema,
    }),
    handleDonateGuildVault
  );
  app.post(
    '/api/guilds/:guildId/vault/borrow',
    validateRequest({
      params: guildIdParamSchema,
      body: guildVaultBorrowSchema,
    }),
    handleBorrowGuildVault
  );
  app.post(
    '/api/guilds/:guildId/vault/return',
    validateRequest({
      params: guildIdParamSchema,
      body: guildVaultReturnSchema,
    }),
    handleReturnGuildVault
  );

  // Đột Kích Boss Bang Hội (Guild Raid Boss)
  app.get(
    '/api/guilds/:guildId/raid',
    validateRequest({ params: guildIdParamSchema }),
    handleGetGuildRaid
  );
  app.post(
    '/api/guilds/:guildId/raid/attack',
    validateRequest({
      params: guildIdParamSchema,
      body: guildRaidAttackSchema,
    }),
    handleAttackGuildRaid
  );

  // Trình Tạo Cốt Truyện Cộng Đồng (Community Stories)
  app.get(
    '/api/community-stories',
    validateRequest({ query: communityStoriesQuerySchema }),
    handleListCommunityStories
  );
  app.post(
    '/api/community-stories',
    validateRequest({ body: communityStoryCreateSchema }),
    handleCreateCommunityStory
  );
  app.post(
    '/api/community-stories/:id/action',
    validateRequest({
      params: entityIdParamSchema,
      body: communityActionSchema,
    }),
    handleCommunityStoryAction
  );
}
