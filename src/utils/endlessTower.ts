import { createClient } from '@supabase/supabase-js';
import type { EncounterNode, SpriteType } from '../types/game';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const supabaseKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;

const supabase =
  supabaseUrl && supabaseKey ? createClient(supabaseUrl, supabaseKey) : null;

export interface LeaderboardEntry {
  player_name: string;
  best_floor: number;
  hero_level: number;
  updated_at: string;
}

const TOWER_SPRITES: SpriteType[] = [
  'slime',
  'goblin',
  'wolf',
  'clock_owl',
  'golem',
  'wraith',
  'ink_knight',
  'shadow_sentinel',
  'obsidian_dragon',
];

export function buildTowerEncounter(
  floor: number,
  sourcePool: EncounterNode[]
): EncounterNode {
  const validPool = sourcePool.filter((n) => n.normalPool.length > 0);
  const template = validPool[(floor - 1) % validPool.length];
  const isBossFloor = floor % 5 === 0;
  const sprite = isBossFloor
    ? 'obsidian_dragon'
    : TOWER_SPRITES[(floor - 1) % TOWER_SPRITES.length];

  const hpScale = 1 + (floor - 1) * 0.18 + (isBossFloor ? 0.35 : 0);
  const atkScale = 1 + (floor - 1) * 0.12 + (isBossFloor ? 0.2 : 0);

  return {
    ...template,
    id: `tower_floor_${floor}`,
    stageNumber: floor,
    nameVi: isBossFloor
      ? `Chúa Tể Tầng ${floor}`
      : `Hộ Vệ Tháp · Tầng ${floor}`,
    subtitleEn: `Endless Tower · Floor ${floor}`,
    kind: isBossFloor ? 'boss' : 'elite',
    sprite,
    maxHp: Math.round(110 * hpScale),
    atk: Math.round(14 * atkScale),
    recommendedLevel: Math.max(1, floor),
    rewardXp: 35 + floor * 12,
    rewardGold: 25 + floor * 10,
    rewardShards: isBossFloor ? 3 : 1,
    isRepeatable: true,
    parryTimeSec: Math.max(8, 15 - Math.floor(floor / 4)),
    dodgeTimeSec: Math.max(6, 10 - Math.floor(floor / 6)),
  };
}

export async function fetchTowerLeaderboard(): Promise<LeaderboardEntry[]> {
  if (!supabase) return [];
  const { data, error } = await supabase
    .from('tower_leaderboard')
    .select('player_name, best_floor, hero_level, updated_at')
    .order('best_floor', { ascending: false })
    .order('hero_level', { ascending: false })
    .limit(15);

  if (error || !data) return [];
  return data as LeaderboardEntry[];
}

export async function submitTowerScore(
  rawName: string,
  bestFloor: number,
  heroLevel: number
): Promise<{ ok: boolean; message: string }> {
  if (!supabase) {
    return { ok: false, message: 'Chưa cấu hình Supabase trong .env' };
  }
  const playerName = rawName.trim().slice(0, 24);
  if (playerName.length < 2) {
    return { ok: false, message: 'Tên hiển thị cần tối thiểu 2 ký tự.' };
  }
  if (bestFloor <= 0) {
    return { ok: false, message: 'Bạn cần vượt ít nhất Tầng 1 để ghi danh.' };
  }

  const { error } = await supabase.from('tower_leaderboard').upsert({
    player_name: playerName,
    best_floor: bestFloor,
    hero_level: heroLevel,
    updated_at: new Date().toISOString(),
  });

  if (error) {
    return { ok: false, message: `Lỗi gửi điểm: ${error.message}` };
  }
  return { ok: true, message: `Đã ghi danh ${playerName} (Tầng ${bestFloor})!` };
}