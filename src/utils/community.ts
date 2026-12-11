import { createClient } from '@supabase/supabase-js';
import type {
  EncounterNode,
  HeroClassId,
  ReadingChallenge,
  SpriteType,
} from '../types/game';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const supabaseKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;

const supabase =
  supabaseUrl && supabaseKey ? createClient(supabaseUrl, supabaseKey) : null;

export const PLAYER_NAME_STORAGE_KEY = 'lexiquest_tower_name';
const LOCAL_COMMUNITY_CODE_KEY = 'lexiquest_community_sync_code_v1';
const SYNC_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export function getOrCreateCommunitySyncCode(heroSyncCode?: string | null): string {
  if (heroSyncCode && heroSyncCode.trim().length >= 3) {
    return heroSyncCode.trim().toUpperCase();
  }
  try {
    const saved = localStorage.getItem(LOCAL_COMMUNITY_CODE_KEY);
    if (saved && saved.trim().length >= 6) {
      return saved.trim().toUpperCase();
    }
    let generated = '';
    for (let i = 0; i < 6; i += 1) {
      generated += SYNC_ALPHABET[Math.floor(Math.random() * SYNC_ALPHABET.length)];
    }
    localStorage.setItem(LOCAL_COMMUNITY_CODE_KEY, generated);
    return generated;
  } catch {
    return 'HERO99';
  }
}

export function getSavedPlayerName(): string {
  try {
    return localStorage.getItem(PLAYER_NAME_STORAGE_KEY) || '';
  } catch {
    return '';
  }
}

export function savePlayerName(name: string) {
  try {
    localStorage.setItem(PLAYER_NAME_STORAGE_KEY, name.trim().slice(0, 48));
  } catch {
    // ignore
  }
}

// ==========================================
// 1. WORLD BOSS HÀNG TUẦN
// ==========================================

export interface WorldBossInfo {
  weekKey: string;
  bossName: string;
  subtitleEn: string;
  sprite: SpriteType;
  maxHp: number;
  currentHp: number;
  defeatedCount: number;
}

export interface WorldBossContributor {
  player_name: string;
  total_damage: number;
  battles_count: number;
  hero_level: number;
}

const WEEKLY_BOSS_ROSTER: { name: string; subtitleEn: string; sprite: SpriteType }[] = [
  {
    name: 'Hắc Long Ngữ Nghĩa · Malakor',
    subtitleEn: 'Weekly World Boss · Semantic Dragon',
    sprite: 'obsidian_dragon',
  },
  {
    name: 'Thần Thời Không · Chronos Prime',
    subtitleEn: 'Weekly World Boss · Sovereign of Tenses',
    sprite: 'chronos',
  },
  {
    name: 'Vua Bóng Tối Cổ Ngữ · Umbra Rex',
    subtitleEn: 'Weekly World Boss · Arch-Mimic',
    sprite: 'shadow_sentinel',
  },
];

export function getCurrentWeekInfo(): {
  weekKey: string;
  bossTemplate: { name: string; subtitleEn: string; sprite: SpriteType };
  resetCountdownVi: string;
} {
  const now = new Date();
  const d = new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()));
  const dayNum = d.getUTCDay() || 7; // Mon=1 .. Sun=7
  d.setUTCDate(d.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil(((d.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
  const weekKey = `${d.getUTCFullYear()}-W${String(weekNo).padStart(2, '0')}`;

  const bossTemplate = WEEKLY_BOSS_ROSTER[weekNo % WEEKLY_BOSS_ROSTER.length];

  // Đếm ngược tới 23:59 Chủ Nhật tuần này
  const endOfWeek = new Date(now);
  const daysToSun = (7 - (now.getDay() || 7));
  endOfWeek.setDate(now.getDate() + daysToSun);
  endOfWeek.setHours(23, 59, 59, 999);
  const diffMs = Math.max(0, endOfWeek.getTime() - now.getTime());
  const days = Math.floor(diffMs / 86400000);
  const hours = Math.floor((diffMs % 86400000) / 3600000);
  const resetCountdownVi =
    days > 0 ? `Còn ${days} ngày ${hours} giờ trước khi reset` : `Còn ${hours} giờ trước khi reset`;

  return { weekKey, bossTemplate, resetCountdownVi };
}

export async function fetchWorldBossData(): Promise<{
  boss: WorldBossInfo;
  contributors: WorldBossContributor[];
  error?: string;
}> {
  const { weekKey, bossTemplate } = getCurrentWeekInfo();
  const fallbackBoss: WorldBossInfo = {
    weekKey,
    bossName: bossTemplate.name,
    subtitleEn: bossTemplate.subtitleEn,
    sprite: bossTemplate.sprite,
    maxHp: 500000,
    currentHp: 500000,
    defeatedCount: 0,
  };

  if (!supabase) {
    return { boss: fallbackBoss, contributors: [], error: 'Chưa cấu hình Supabase.' };
  }

  const [stateRes, contribRes] = await Promise.all([
    supabase
      .from('world_boss_state')
      .select('week_key, boss_name, max_hp, current_hp, defeated_count')
      .eq('week_key', weekKey)
      .maybeSingle(),
    supabase
      .from('world_boss_contributions')
      .select('player_name, total_damage, battles_count, hero_level')
      .eq('week_key', weekKey)
      .order('total_damage', { ascending: false })
      .limit(15),
  ]);

  if (stateRes.error) {
    return {
      boss: fallbackBoss,
      contributors: [],
      error: `Chưa khởi tạo bảng World Boss trên Supabase (${stateRes.error.message}).`,
    };
  }

  const row = stateRes.data;
  const boss: WorldBossInfo = row
    ? {
        weekKey: row.week_key,
        bossName: row.boss_name || bossTemplate.name,
        subtitleEn: bossTemplate.subtitleEn,
        sprite: bossTemplate.sprite,
        maxHp: row.max_hp,
        currentHp: row.current_hp,
        defeatedCount: row.defeated_count,
      }
    : fallbackBoss;

  return {
    boss,
    contributors: (contribRes.data as WorldBossContributor[]) ?? [],
  };
}

export async function submitWorldBossDamage(
  rawPlayerName: string,
  damage: number,
  heroLevel: number
): Promise<{
  ok: boolean;
  message: string;
  currentHp?: number;
  defeatedCount?: number;
}> {
  if (!supabase) {
    return { ok: false, message: 'Chưa cấu hình Supabase.' };
  }
  const { weekKey, bossTemplate } = getCurrentWeekInfo();
  const playerName = (rawPlayerName.trim() || 'Hiệp Sĩ Ẩn Danh').slice(0, 48);
  const safeDmg = Math.max(50, Math.round(damage));

  const { data, error } = await supabase.rpc('deal_world_boss_damage', {
    p_week_key: weekKey,
    p_boss_name: bossTemplate.name,
    p_player_name: playerName,
    p_damage: safeDmg,
    p_hero_level: heroLevel,
  });

  if (error) {
    return { ok: false, message: `Không thể ghi nhận sát thương World Boss: ${error.message}` };
  }

  const row = Array.isArray(data) ? data[0] : data;
  return {
    ok: true,
    message: `Đã giáng ${safeDmg.toLocaleString('vi-VN')} sát thương lên ${bossTemplate.name}!`,
    currentHp: row?.current_hp,
    defeatedCount: row?.defeated_count,
  };
}

export function buildWorldBossEncounter(sourcePool: EncounterNode[]): EncounterNode {
  const { weekKey, bossTemplate } = getCurrentWeekInfo();
  const citadelPool = sourcePool.filter((n) => n.chapterId === 'citadel');
  const clockworkPool = sourcePool.filter((n) => n.chapterId === 'clockwork');
  const pool = [...citadelPool.slice(0, 4), ...clockworkPool.slice(0, 4)];
  const fallback = sourcePool[0];

  const normalPool = pool.flatMap((n) => n.normalPool).slice(0, 8);
  const heavyPool = pool.flatMap((n) => n.heavyPool).slice(0, 5);
  const parryPool = pool.flatMap((n) => n.parryPool).slice(0, 6);
  const dodgePool = pool.flatMap((n) => n.dodgePool).slice(0, 6);

  return {
    ...(fallback ?? sourcePool[0]),
    id: `world_boss_${weekKey}`,
    chapterId: 'citadel',
    nameVi: bossTemplate.name,
    subtitleEn: bossTemplate.subtitleEn,
    kind: 'boss',
    sprite: bossTemplate.sprite,
    cefrLevel: 'Boss Thế Giới · B1–B2',
    maxHp: 260,
    atk: 20,
    recommendedLevel: 3,
    rewardXp: 85,
    rewardGold: 75,
    rewardShards: 3,
    lootPoolIds: [],
    isRepeatable: true,
    isAiGenerated: true,
    normalPool: normalPool.length > 0 ? normalPool : fallback.normalPool,
    heavyPool: heavyPool.length > 0 ? heavyPool : fallback.heavyPool,
    parryPool: parryPool.length > 0 ? parryPool : fallback.parryPool,
    dodgePool: dodgePool.length > 0 ? dodgePool : fallback.dodgePool,
    parryTimeSec: 13,
    dodgeTimeSec: 9,
  };
}

// ==========================================
// 2. ĐẤU TRƯỜNG BÓNG MA (PVP KHÔNG ĐỒNG BỘ)
// ==========================================

export interface GhostFighter {
  player_name: string;
  hero_level: number;
  hero_class: HeroClassId | string;
  atk: number;
  max_hp: number;
  rating: number;
  wins: number;
  losses: number;
  avg_answer_ms: number;
  accuracy_pct: number;
  isBot?: boolean;
}

export interface ArenaRankInfo {
  labelVi: string;
  color: string;
  minRating: number;
}

export function getArenaRank(rating: number): ArenaRankInfo {
  if (rating >= 1600) return { labelVi: 'Cao Thủ', color: '#f43f5e', minRating: 1600 };
  if (rating >= 1300) return { labelVi: 'Vàng', color: '#fbbf24', minRating: 1300 };
  if (rating >= 1100) return { labelVi: 'Bạc', color: '#cbd5e1', minRating: 1100 };
  return { labelVi: 'Đồng', color: '#d97706', minRating: 0 };
}

export const FALLBACK_GHOSTS: GhostFighter[] = [
  {
    player_name: 'Bóng Ma Thảo Nguyên [AI]',
    hero_level: 2,
    hero_class: 'lore_scholar',
    atk: 34,
    max_hp: 155,
    rating: 960,
    wins: 3,
    losses: 4,
    avg_answer_ms: 6800,
    accuracy_pct: 60,
    isBot: true,
  },
  {
    player_name: 'Kiếm Khách Đồng Hồ [AI]',
    hero_level: 5,
    hero_class: 'reflex_blade',
    atk: 52,
    max_hp: 210,
    rating: 1150,
    wins: 9,
    losses: 5,
    avg_answer_ms: 5200,
    accuracy_pct: 78,
    isBot: true,
  },
  {
    player_name: 'Pháp Sư Hắc Diện [AI]',
    hero_level: 8,
    hero_class: 'wordweaver',
    atk: 74,
    max_hp: 270,
    rating: 1380,
    wins: 17,
    losses: 6,
    avg_answer_ms: 4100,
    accuracy_pct: 86,
    isBot: true,
  },
  {
    player_name: 'Đại Hiền Triết Lexi [AI]',
    hero_level: 12,
    hero_class: 'wordweaver',
    atk: 96,
    max_hp: 340,
    rating: 1650,
    wins: 31,
    losses: 4,
    avg_answer_ms: 3200,
    accuracy_pct: 94,
    isBot: true,
  },
];

export async function fetchGhostArenaBoard(): Promise<{
  fighters: GhostFighter[];
  error?: string;
}> {
  if (!supabase) {
    return { fighters: FALLBACK_GHOSTS, error: 'Chưa cấu hình Supabase (đang dùng đối thủ AI).' };
  }

  const { data, error } = await supabase
    .from('ghost_arena_fighters')
    .select(
      'player_name, hero_level, hero_class, atk, max_hp, rating, wins, losses, avg_answer_ms, accuracy_pct'
    )
    .order('rating', { ascending: false })
    .limit(20);

  if (error) {
    return {
      fighters: FALLBACK_GHOSTS,
      error: `Chưa khởi tạo bảng Đấu Trường trên Supabase (${error.message}).`,
    };
  }

  const realFighters = (data as GhostFighter[]) ?? [];
  const merged = [...realFighters];
  if (merged.length < 4) {
    for (const bot of FALLBACK_GHOSTS) {
      if (!merged.some((f) => f.player_name === bot.player_name)) {
        merged.push(bot);
      }
    }
  }
  merged.sort((a, b) => b.rating - a.rating);
  return { fighters: merged };
}

export async function syncGhostProfile(profile: GhostFighter): Promise<{
  ok: boolean;
  message: string;
}> {
  if (!supabase) {
    return { ok: false, message: 'Chưa cấu hình Supabase.' };
  }
  const cleanName = profile.player_name.trim().slice(0, 48);
  if (cleanName.length < 2) {
    return { ok: false, message: 'Tên Hiệp sĩ cần ít nhất 2 ký tự.' };
  }

  const { error } = await supabase.from('ghost_arena_fighters').upsert({
    player_name: cleanName,
    hero_level: profile.hero_level,
    hero_class: profile.hero_class,
    atk: profile.atk,
    max_hp: profile.max_hp,
    rating: profile.rating,
    wins: profile.wins,
    losses: profile.losses,
    avg_answer_ms: Math.round(profile.avg_answer_ms),
    accuracy_pct: Math.round(profile.accuracy_pct),
    updated_at: new Date().toISOString(),
  });

  if (error) {
    return { ok: false, message: `Lỗi lưu hồ sơ Bóng Ma: ${error.message}` };
  }
  return { ok: true, message: `Đã cập nhật Bóng Ma của ${cleanName}!` };
}

export function pickArenaQuestions(
  encounters: EncounterNode[],
  count = 5
): ReadingChallenge[] {
  const seen = new Set<string>();
  const readingPool: ReadingChallenge[] = [];

  for (const enc of encounters) {
    const all = [...enc.normalPool, ...enc.parryPool, ...enc.dodgePool];
    for (const ch of all) {
      if (ch.skill === 'reading' && !seen.has(ch.question)) {
        seen.add(ch.question);
        readingPool.push(ch);
      }
    }
  }

  for (let i = readingPool.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [readingPool[i], readingPool[j]] = [readingPool[j], readingPool[i]];
  }
  return readingPool.slice(0, count);
}

// ==========================================
// 3. WORKSHOP CHIA SẺ HẦM NGỤC (MÃ 6 KÝ TỰ)
// ==========================================

export interface WorkshopDungeonRecord {
  share_code: string;
  title_vi: string;
  topic_en: string;
  cefr_level: string;
  author_name: string;
  encounters_json: EncounterNode[];
  play_count: number;
  created_at: string;
}

function generateShareCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = '';
  for (let i = 0; i < 6; i++) {
    out += chars[Math.floor(Math.random() * chars.length)];
  }
  return out;
}

export async function publishDungeonToWorkshop(params: {
  titleVi: string;
  topicEn: string;
  cefrLevel: string;
  authorName: string;
  encounters: EncounterNode[];
}): Promise<{ ok: boolean; code?: string; message: string }> {
  if (!supabase) {
    return { ok: false, message: 'Chưa cấu hình Supabase trong .env.' };
  }

  const code = generateShareCode();
  const { error } = await supabase.from('shared_dungeons').insert({
    share_code: code,
    title_vi: params.titleVi.slice(0, 80),
    topic_en: params.topicEn.slice(0, 120),
    cefr_level: params.cefrLevel.slice(0, 20),
    author_name: (params.authorName.trim() || 'Hiệp Sĩ Ẩn Danh').slice(0, 48),
    encounters_json: params.encounters,
    play_count: 0,
  });

  if (error) {
    return { ok: false, message: `Lỗi đăng Workshop: ${error.message}` };
  }
  return { ok: true, code, message: `Đã xuất bản Workshop! Mã chia sẻ: ${code}` };
}

export async function fetchWorkshopDungeonByCode(rawCode: string): Promise<{
  ok: boolean;
  record?: WorkshopDungeonRecord;
  message: string;
}> {
  if (!supabase) {
    return { ok: false, message: 'Chưa cấu hình Supabase.' };
  }
  const code = rawCode.trim().toUpperCase();
  if (code.length !== 6) {
    return { ok: false, message: 'Mã Workshop phải gồm đúng 6 ký tự.' };
  }

  const { data, error } = await supabase
    .from('shared_dungeons')
    .select(
      'share_code, title_vi, topic_en, cefr_level, author_name, encounters_json, play_count, created_at'
    )
    .eq('share_code', code)
    .maybeSingle();

  if (error) {
    return { ok: false, message: `Lỗi tải mã Workshop: ${error.message}` };
  }
  if (!data) {
    return { ok: false, message: `Không tìm thấy Hầm Ngục với mã "${code}".` };
  }

  // Tăng lượt chơi không chặn luồng
  supabase
    .from('shared_dungeons')
    .update({ play_count: (data.play_count ?? 0) + 1 })
    .eq('share_code', code)
    .then(() => {});

  return {
    ok: true,
    record: data as WorkshopDungeonRecord,
    message: `Đã tải Hầm Ngục "${data.title_vi}" (Mã ${code})!`,
  };
}

export async function fetchRecentWorkshopDungeons(): Promise<WorkshopDungeonRecord[]> {
  if (!supabase) return [];
  const { data, error } = await supabase
    .from('shared_dungeons')
    .select(
      'share_code, title_vi, topic_en, cefr_level, author_name, encounters_json, play_count, created_at'
    )
    .order('created_at', { ascending: false })
    .limit(8);

  if (error || !data) return [];
  return data as WorkshopDungeonRecord[];
}