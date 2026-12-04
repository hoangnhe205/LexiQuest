import { createClient } from '@supabase/supabase-js';
import type { ReadingChallenge } from '../types/game';
import { getCurrentWeekInfo } from './community';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const supabaseKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;

const supabase =
  supabaseUrl && supabaseKey ? createClient(supabaseUrl, supabaseKey) : null;

function generateSixCharCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = '';
  for (let i = 0; i < 6; i++) {
    out += chars[Math.floor(Math.random() * chars.length)];
  }
  return out;
}

// ==========================================
// 1. KÈO THÁCH ĐẤU TRỰC TIẾP QUA LINK (PVP CHALLENGE)
// ==========================================

export interface PvpChallengeRecord {
  code: string;
  creator_name: string;
  creator_level: number;
  creator_score: number;
  creator_correct: number;
  creator_time_ms: number;
  questions_json: ReadingChallenge[];
  plays_count: number;
  best_challenger_name: string | null;
  best_challenger_score: number;
  created_at: string;
}

export async function createPvpChallenge(params: {
  creatorName: string;
  creatorLevel: number;
  creatorScore: number;
  creatorCorrect: number;
  creatorTimeMs: number;
  questions: ReadingChallenge[];
}): Promise<{ ok: boolean; code?: string; shareUrl?: string; message: string }> {
  if (!supabase) {
    return { ok: false, message: 'Chưa cấu hình Supabase trong .env.' };
  }

  const code = generateSixCharCode();
  const { error } = await supabase.from('pvp_challenges').insert({
    code,
    creator_name: (params.creatorName.trim() || 'Hiệp Sĩ Lexi').slice(0, 48),
    creator_level: params.creatorLevel,
    creator_score: Math.round(params.creatorScore),
    creator_correct: params.creatorCorrect,
    creator_time_ms: Math.max(1000, Math.round(params.creatorTimeMs)),
    questions_json: params.questions,
    plays_count: 0,
    best_challenger_score: 0,
  });

  if (error) {
    return { ok: false, message: `Lỗi tạo kèo thách đấu: ${error.message}` };
  }

  const origin =
    typeof window !== 'undefined' ? window.location.origin : 'https://lexiquest.app';
  const shareUrl = `${origin}/?challenge=${code}`;

  return {
    ok: true,
    code,
    shareUrl,
    message: `Đã tạo kèo thách đấu! Mã: ${code}`,
  };
}

export async function fetchPvpChallenge(rawCode: string): Promise<{
  ok: boolean;
  challenge?: PvpChallengeRecord;
  message: string;
}> {
  if (!supabase) {
    return { ok: false, message: 'Chưa cấu hình Supabase.' };
  }
  const code = rawCode.trim().toUpperCase();
  if (code.length !== 6) {
    return { ok: false, message: 'Mã Kèo Thách Đấu phải gồm đúng 6 ký tự.' };
  }

  const { data, error } = await supabase
    .from('pvp_challenges')
    .select(
      'code, creator_name, creator_level, creator_score, creator_correct, creator_time_ms, questions_json, plays_count, best_challenger_name, best_challenger_score, created_at'
    )
    .eq('code', code)
    .maybeSingle();

  if (error) {
    return { ok: false, message: `Lỗi tải kèo: ${error.message}` };
  }
  if (!data) {
    return { ok: false, message: `Không tìm thấy kèo thách đấu mã "${code}".` };
  }

  return {
    ok: true,
    challenge: data as PvpChallengeRecord,
    message: `Đã tải kèo của ${data.creator_name}!`,
  };
}

export async function recordPvpChallengeAttempt(
  challenge: PvpChallengeRecord,
  challengerName: string,
  score: number
): Promise<void> {
  if (!supabase) return;
  const isNewBest = score > (challenge.best_challenger_score ?? 0);
  await supabase
    .from('pvp_challenges')
    .update({
      plays_count: (challenge.plays_count ?? 0) + 1,
      ...(isNewBest
        ? {
            best_challenger_name: challengerName.trim().slice(0, 48),
            best_challenger_score: Math.round(score),
          }
        : {}),
    })
    .eq('code', challenge.code);
}

// ==========================================
// 2. BANG HỘI / LỚP HỌC (GUILDS)
// ==========================================

export interface GuildRecord {
  code: string;
  name: string;
  description: string;
  leader_name: string;
  week_key: string;
  weekly_xp: number;
  total_xp: number;
  member_count: number;
  created_at: string;
}

export interface GuildMemberRecord {
  guild_code: string;
  player_name: string;
  hero_level: number;
  week_key: string;
  weekly_xp: number;
  total_xp: number;
  updated_at: string;
}

export interface GuildChestTier {
  id: string;
  labelVi: string;
  targetXp: number;
  rewardGold: number;
  rewardShards: number;
}

export const GUILD_CHEST_TIERS: GuildChestTier[] = [
  {
    id: 'chest_1',
    labelVi: 'Rương Đồng Bang Hội',
    targetXp: 300,
    rewardGold: 80,
    rewardShards: 2,
  },
  {
    id: 'chest_2',
    labelVi: 'Rương Bạc Bang Hội',
    targetXp: 1000,
    rewardGold: 180,
    rewardShards: 4,
  },
  {
    id: 'chest_3',
    labelVi: 'Rương Vàng Bang Hội',
    targetXp: 2500,
    rewardGold: 350,
    rewardShards: 8,
  },
];

export async function createGuild(params: {
  name: string;
  description: string;
  playerName: string;
  heroLevel: number;
}): Promise<{ ok: boolean; code?: string; message: string }> {
  if (!supabase) {
    return { ok: false, message: 'Chưa cấu hình Supabase.' };
  }
  const cleanGuildName = params.name.trim().slice(0, 32);
  const cleanPlayer = params.playerName.trim().slice(0, 28);
  if (cleanGuildName.length < 2) {
    return { ok: false, message: 'Tên Bang Hội / Lớp Học cần tối thiểu 2 ký tự.' };
  }
  if (cleanPlayer.length < 2) {
    return { ok: false, message: 'Tên Hiệp sĩ của bạn cần tối thiểu 2 ký tự.' };
  }

  const { weekKey } = getCurrentWeekInfo();
  const code = generateSixCharCode();

  const { error: gErr } = await supabase.from('guilds').insert({
    code,
    name: cleanGuildName,
    description: params.description.trim().slice(0, 120),
    leader_name: cleanPlayer,
    week_key: weekKey,
    weekly_xp: 0,
    total_xp: 0,
    member_count: 1,
  });

  if (gErr) {
    return { ok: false, message: `Không thể lập Bang Hội: ${gErr.message}` };
  }

  await supabase.from('guild_members').upsert({
    guild_code: code,
    player_name: cleanPlayer,
    hero_level: params.heroLevel,
    week_key: weekKey,
    weekly_xp: 0,
    total_xp: 0,
    updated_at: new Date().toISOString(),
  });

  return {
    ok: true,
    code,
    message: `Đã lập Bang Hội "${cleanGuildName}" (Mã mời: ${code})!`,
  };
}

export async function joinGuild(params: {
  code: string;
  playerName: string;
  heroLevel: number;
}): Promise<{ ok: boolean; code?: string; message: string }> {
  if (!supabase) {
    return { ok: false, message: 'Chưa cấu hình Supabase.' };
  }
  const code = params.code.trim().toUpperCase();
  const cleanPlayer = params.playerName.trim().slice(0, 28);
  if (code.length !== 6) {
    return { ok: false, message: 'Mã mời Bang Hội gồm đúng 6 ký tự.' };
  }
  if (cleanPlayer.length < 2) {
    return { ok: false, message: 'Hãy nhập tên Hiệp sĩ (tối thiểu 2 ký tự) trước khi vào Bang.' };
  }

  const { data: guild, error } = await supabase
    .from('guilds')
    .select('code, name')
    .eq('code', code)
    .maybeSingle();

  if (error) {
    return { ok: false, message: `Lỗi tìm Bang Hội: ${error.message}` };
  }
  if (!guild) {
    return { ok: false, message: `Không tìm thấy Bang Hội với mã "${code}".` };
  }

  const { weekKey } = getCurrentWeekInfo();
  const { error: mErr } = await supabase.from('guild_members').upsert({
    guild_code: code,
    player_name: cleanPlayer,
    hero_level: params.heroLevel,
    week_key: weekKey,
    weekly_xp: 0,
    total_xp: 0,
    updated_at: new Date().toISOString(),
  });

  if (mErr) {
    return { ok: false, message: `Không thể gia nhập Bang Hội: ${mErr.message}` };
  }

  const { count } = await supabase
    .from('guild_members')
    .select('*', { count: 'exact', head: true })
    .eq('guild_code', code);

  if (typeof count === 'number') {
    await supabase.from('guilds').update({ member_count: count }).eq('code', code);
  }

  return {
    ok: true,
    code,
    message: `Đã gia nhập Bang Hội "${guild.name}"!`,
  };
}

export async function leaveGuild(code: string, playerName: string): Promise<void> {
  if (!supabase || !code || !playerName.trim()) return;
  await supabase
    .from('guild_members')
    .delete()
    .eq('guild_code', code)
    .eq('player_name', playerName.trim());

  const { count } = await supabase
    .from('guild_members')
    .select('*', { count: 'exact', head: true })
    .eq('guild_code', code);

  if (typeof count === 'number') {
    await supabase
      .from('guilds')
      .update({ member_count: Math.max(0, count) })
      .eq('code', code);
  }
}

export async function fetchGuildDetail(code: string): Promise<{
  guild: GuildRecord | null;
  members: GuildMemberRecord[];
  error?: string;
}> {
  if (!supabase) {
    return { guild: null, members: [], error: 'Chưa cấu hình Supabase.' };
  }

  const { weekKey } = getCurrentWeekInfo();
  const [gRes, mRes] = await Promise.all([
    supabase
      .from('guilds')
      .select(
        'code, name, description, leader_name, week_key, weekly_xp, total_xp, member_count, created_at'
      )
      .eq('code', code)
      .maybeSingle(),
    supabase
      .from('guild_members')
      .select(
        'guild_code, player_name, hero_level, week_key, weekly_xp, total_xp, updated_at'
      )
      .eq('guild_code', code)
      .order('weekly_xp', { ascending: false })
      .limit(30),
  ]);

  if (gRes.error) {
    return {
      guild: null,
      members: [],
      error: `Chưa khởi tạo bảng Bang Hội trên Supabase (${gRes.error.message}).`,
    };
  }
  if (!gRes.data) {
    return { guild: null, members: [] };
  }

  const rawGuild = gRes.data as GuildRecord;
  const normalizedGuild: GuildRecord = {
    ...rawGuild,
    weekly_xp: rawGuild.week_key === weekKey ? rawGuild.weekly_xp : 0,
  };

  const normalizedMembers = ((mRes.data as GuildMemberRecord[]) ?? [])
    .map((m) => ({
      ...m,
      weekly_xp: m.week_key === weekKey ? m.weekly_xp : 0,
    }))
    .sort((a, b) => b.weekly_xp - a.weekly_xp || b.total_xp - a.total_xp);

  return { guild: normalizedGuild, members: normalizedMembers };
}

export async function fetchGuildLeaderboard(): Promise<{
  guilds: GuildRecord[];
  error?: string;
}> {
  if (!supabase) return { guilds: [], error: 'Chưa cấu hình Supabase.' };

  const { weekKey } = getCurrentWeekInfo();
  const { data, error } = await supabase
    .from('guilds')
    .select(
      'code, name, description, leader_name, week_key, weekly_xp, total_xp, member_count, created_at'
    )
    .order('weekly_xp', { ascending: false })
    .order('total_xp', { ascending: false })
    .limit(15);

  if (error) {
    return {
      guilds: [],
      error: `Chưa khởi tạo bảng Bang Hội trên Supabase (${error.message}).`,
    };
  }

  const list = ((data as GuildRecord[]) ?? [])
    .map((g) => ({
      ...g,
      weekly_xp: g.week_key === weekKey ? g.weekly_xp : 0,
    }))
    .sort((a, b) => b.weekly_xp - a.weekly_xp || b.total_xp - a.total_xp);

  return { guilds: list };
}

export async function contributeGuildXp(
  guildCode: string,
  playerName: string,
  heroLevel: number,
  xpEarned: number
): Promise<void> {
  if (!supabase || !guildCode || xpEarned <= 0) return;
  const { weekKey } = getCurrentWeekInfo();
  const cleanPlayer = (playerName.trim() || `HiệpSĩ_Lv${heroLevel}`).slice(0, 28);

  await supabase.rpc('contribute_guild_xp', {
    p_guild_code: guildCode,
    p_player_name: cleanPlayer,
    p_hero_level: heroLevel,
    p_xp: Math.round(xpEarned),
    p_week_key: weekKey,
  });
}