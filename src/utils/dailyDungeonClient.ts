import type { BattleTurnRecord } from '../components/BattleArena';
import type { EquipmentAffix, GemItem } from '../types/forge';
import type {
  Challenge,
  DailyDungeonModifierInfo,
  EncounterNode,
  GearSetId,
  GearSlot,
  HeroClassId,
  HeroSaveState,
  Rarity,
  SpriteType,
} from '../types/game';
import { apiUrl } from './apiConfig';
import { getSavedPlayerName } from './community';
import { computeHeroStats } from './stats';

const PLAYER_ID_STORAGE_KEY = 'lexiquest_player_id_v1';

export const DAILY_DUNGEON_REWARD_GOLD = 150;
export const DAILY_DUNGEON_REWARD_SHARDS = 4;
export const DAILY_DUNGEON_REWARD_XP = 120;

export interface LoadoutGearSnapshot {
  id: string;
  nameVi: string;
  slot: GearSlot;
  rarity: Rarity;
  upgradeLevel: number;
  setId?: GearSetId;
  perkLabelVi: string;
  affixes?: EquipmentAffix[];
  sockets?: (GemItem | null)[];
}

export interface LoadoutSnapshot {
  heroLevel: number;
  heroClass?: HeroClassId;
  stats?: {
    maxHp: number;
    atk: number;
    def: number;
  };
  equipped: LoadoutGearSnapshot[];
  equippedBadgeIds?: string[];
}

export interface DailyDungeonLeaderboardRow {
  player_id: string;
  player_name: string;
  run_date: string;
  score: number;
  max_combo: number;
  clear_time_ms: number;
  loadout_snapshot?: LoadoutSnapshot | Record<string, unknown> | null;
  updated_at: string;
}

export interface TowerWeeklyLeaderboardRow {
  player_id: string;
  player_name: string;
  week_key: string;
  highest_floor: number;
  hero_level: number;
  loadout_snapshot?: LoadoutSnapshot | Record<string, unknown> | null;
  updated_at: string;
}

export interface DailyDungeonApiResponse {
  runDate: string;
  seed: number;
  modifier: DailyDungeonModifierInfo;
  monsterIndices: number[];
  vocabIndices: number[];
  msUntilReset: number;
  secondsUntilReset: number;
  resetAtIso: string;
  leaderboard: DailyDungeonLeaderboardRow[];
  supabaseConfigured: boolean;
  warning?: string;
}

export interface TowerWeeklyApiResponse {
  weekKey: string;
  leaderboard: TowerWeeklyLeaderboardRow[];
  supabaseConfigured: boolean;
  warning?: string;
}

export function getOrCreatePlayerId(): string {
  try {
    const existing = localStorage.getItem(PLAYER_ID_STORAGE_KEY);
    if (existing && existing.trim().length >= 4) {
      return existing.trim();
    }
    const rand =
      typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
        ? crypto.randomUUID().replace(/-/g, '').slice(0, 14)
        : `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
    const generated = `hero_${rand}`;
    localStorage.setItem(PLAYER_ID_STORAGE_KEY, generated);
    return generated;
  } catch {
    return `hero_${Date.now().toString(36)}`;
  }
}

export function getEffectivePlayerName(heroLevel: number): string {
  const saved = getSavedPlayerName().trim();
  if (saved.length >= 1) {
    return saved.slice(0, 24);
  }
  return `HiệpSĩ_Lv${heroLevel}`.slice(0, 24);
}

export function buildLoadoutSnapshot(hero: HeroSaveState): LoadoutSnapshot {
  const stats = computeHeroStats(hero);
  const slots: GearSlot[] = ['weapon', 'helm', 'armor', 'relic'];
  const equipped: LoadoutGearSnapshot[] = [];

  for (const slot of slots) {
    const itemId = hero.equipped[slot];
    if (!itemId) continue;
    const item = hero.inventory.find((g) => g.id === itemId);
    if (!item) continue;
    equipped.push({
      id: item.id,
      nameVi: item.nameVi,
      slot: item.slot,
      rarity: item.rarity,
      upgradeLevel: item.upgradeLevel,
      setId: item.setId,
      perkLabelVi: item.perkLabelVi,
      affixes: item.affixes ?? [],
      sockets: item.sockets ?? [],
    });
  }

  return {
    heroLevel: hero.level,
    heroClass: hero.heroClass,
    stats: {
      maxHp: stats.maxHp,
      atk: stats.atk,
      def: stats.def,
    },
    equipped,
    equippedBadgeIds: (hero.equippedBadgeIds ?? []).slice(0, 3),
  };
}

const DAILY_BOSS_SPRITES: SpriteType[] = [
  'slime_king',
  'chronos',
  'obsidian_dragon',
  'warden',
  'shadow_sentinel',
  'librarian',
];

const DAILY_DUNGEON_TITLES = [
  'Thủ Vệ Hầm Ngục Nhật Thực',
  'Chúa Tể Mê Cung Cổ Ngữ',
  'Bóng Ma Đồng Hồ Thử Thách',
  'Hộ Vệ Thánh Tích Ngày Mới',
  'Kỵ Sĩ Hắc Diện Hầm Ngục',
  'Hiền Triết Lưu Đày',
];

export function buildDailyDungeonEncounter(
  config: DailyDungeonApiResponse,
  sourcePool: EncounterNode[]
): EncounterNode {
  const validPool = sourcePool.filter((n) => n.normalPool.length > 0);
  const fallback = validPool[0] ?? sourcePool[0];

  const pickedEncounters = config.monsterIndices
    .map((idx) => validPool[idx % validPool.length])
    .filter((n): n is EncounterNode => Boolean(n));

  const vocabEncounters = config.vocabIndices
    .map((idx) => validPool[idx % validPool.length])
    .filter((n): n is EncounterNode => Boolean(n));

  const combined = [...pickedEncounters, ...vocabEncounters];

  const dedupeChallenges = (list: Challenge[]): Challenge[] => {
    const seen = new Set<string>();
    const out: Challenge[] = [];
    for (const ch of list) {
      if (!seen.has(ch.id)) {
        seen.add(ch.id);
        out.push(ch);
      }
    }
    return out;
  };

  const normalPool = dedupeChallenges(combined.flatMap((n) => n.normalPool)).slice(0, 10);
  const heavyPool = dedupeChallenges(combined.flatMap((n) => n.heavyPool)).slice(0, 6);
  const parryPool = dedupeChallenges(combined.flatMap((n) => n.parryPool)).slice(0, 8);
  const dodgePool = dedupeChallenges(combined.flatMap((n) => n.dodgePool)).slice(0, 8);

  const sprite = DAILY_BOSS_SPRITES[config.seed % DAILY_BOSS_SPRITES.length];
  const bossTitle =
    DAILY_DUNGEON_TITLES[(config.seed >>> 3) % DAILY_DUNGEON_TITLES.length];
  const primaryTemplate = pickedEncounters[0] ?? fallback;

  const baseHp = 210;
  const baseAtk = 18;
  const scaledHp = Math.round(baseHp * config.modifier.enemyHpMult);
  const scaledAtk = Math.round(baseAtk * config.modifier.enemyAtkMult);

  return {
    ...primaryTemplate,
    id: `daily_dungeon_${config.runDate}`,
    chapterId: primaryTemplate.chapterId,
    nameVi: bossTitle,
    subtitleEn: `Daily Dungeon · ${config.runDate} · ${config.modifier.nameVi}`,
    kind: 'boss',
    sprite,
    cefrLevel: 'Hầm Ngục Ngày · A2–B2',
    maxHp: scaledHp,
    atk: scaledAtk,
    recommendedLevel: 3,
    rewardXp: DAILY_DUNGEON_REWARD_XP,
    rewardGold: DAILY_DUNGEON_REWARD_GOLD,
    rewardShards: DAILY_DUNGEON_REWARD_SHARDS,
    lootPoolIds: [],
    isRepeatable: true,
    isAiGenerated: true,
    normalPool: normalPool.length > 0 ? normalPool : fallback.normalPool,
    heavyPool: heavyPool.length > 0 ? heavyPool : fallback.heavyPool,
    parryPool: parryPool.length > 0 ? parryPool : fallback.parryPool,
    dodgePool: dodgePool.length > 0 ? dodgePool : fallback.dodgePool,
    parryTimeSec: Math.max(7, 14 + config.modifier.parryTimeDeltaSec),
    dodgeTimeSec: Math.max(6, 10 + config.modifier.dodgeTimeDeltaSec),
    dailyRunDate: config.runDate,
    dailyModifier: config.modifier,
  };
}

export function calculateDailyDungeonScore(params: {
  turnResults: BattleTurnRecord[];
  maxCombo: number;
  clearTimeMs: number;
  modifier?: DailyDungeonModifierInfo;
}): number {
  const totalTurns = Math.max(1, params.turnResults.length);
  const correctTurns = params.turnResults.filter((t) => t.correct);
  const accuracy = correctTurns.length / totalTurns;

  let masteryBonus = 0;
  for (const t of correctTurns) {
    if (t.actionType === 'heavy_attack') {
      masteryBonus += 600 + (t.writingEval?.score ?? 0) * 6;
    } else if (t.actionType === 'parry' || t.actionType === 'dodge') {
      masteryBonus += 500;
    } else {
      masteryBonus += 300;
    }
  }

  const baseScore = 10000;
  const accuracyScore = Math.round(accuracy * 9000);
  const comboScore = Math.min(10000, params.maxCombo * 850);
  const clampedTime = Math.max(8000, params.clearTimeMs);
  const speedRatio = Math.max(0, 1 - (clampedTime - 8000) / 240000);
  const speedScore = Math.round(speedRatio * 8000);

  const rawTotal = baseScore + accuracyScore + masteryBonus + comboScore + speedScore;
  const modMult = 1 + (params.modifier?.scoreBonusPct ?? 0);
  return Math.max(0, Math.min(50000, Math.round(rawTotal * modMult)));
}

export function formatClearTimeMs(ms: number): string {
  const safeMs = Math.max(0, Math.round(ms));
  const totalSec = safeMs / 1000;
  if (totalSec < 60) {
    return `${totalSec.toFixed(1)}s`;
  }
  const mins = Math.floor(totalSec / 60);
  const remSec = totalSec - mins * 60;
  return `${String(mins).padStart(2, '0')}:${remSec.toFixed(1).padStart(4, '0')}`;
}

export function formatCountdownSec(totalSec: number): string {
  const safe = Math.max(0, Math.floor(totalSec));
  const hrs = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;
  return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export async function fetchDailyDungeon(): Promise<DailyDungeonApiResponse> {
  const res = await fetch(apiUrl('/api/daily-dungeon'));
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error || 'Không thể tải dữ liệu Hầm Ngục Ngày.');
  }
  return data as DailyDungeonApiResponse;
}

export async function submitDailyDungeonScore(payload: {
  playerId: string;
  playerName: string;
  runDate: string;
  score: number;
  maxCombo: number;
  clearTimeMs: number;
  loadoutSnapshot: LoadoutSnapshot;
}): Promise<{ ok: boolean; updated?: boolean; message: string; status: number }> {
  try {
    const res = await fetch(apiUrl('/api/daily-dungeon/submit'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      return {
        ok: false,
        status: res.status,
        message: data.error || `Không thể gửi điểm (HTTP ${res.status}).`,
      };
    }
    return {
      ok: true,
      updated: Boolean(data.updated),
      status: res.status,
      message: String(data.message || 'Đã gửi điểm Hầm Ngục Ngày!'),
    };
  } catch {
    return {
      ok: false,
      status: 0,
      message: 'Lỗi kết nối máy chủ khi gửi điểm Hầm Ngục Ngày.',
    };
  }
}

export async function fetchWeeklyTowerLeaderboard(): Promise<TowerWeeklyApiResponse> {
  const res = await fetch(apiUrl('/api/leaderboard/tower'));
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error || 'Không thể tải Bảng Xếp Hạng Tháp Tuần.');
  }
  return data as TowerWeeklyApiResponse;
}

export async function submitWeeklyTowerRecord(payload: {
  playerId: string;
  playerName: string;
  highestFloor: number;
  heroLevel: number;
  loadoutSnapshot: LoadoutSnapshot;
}): Promise<{ ok: boolean; updated?: boolean; message: string; status: number }> {
  try {
    const res = await fetch(apiUrl('/api/leaderboard/tower'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      return {
        ok: false,
        status: res.status,
        message: data.error || `Không thể cập nhật BXH Tháp (HTTP ${res.status}).`,
      };
    }
    return {
      ok: true,
      updated: Boolean(data.updated),
      status: res.status,
      message: String(data.message || 'Đã cập nhật kỷ lục Tháp Vô Tận!'),
    };
  } catch {
    return {
      ok: false,
      status: 0,
      message: 'Lỗi kết nối khi gửi kỷ lục Tháp Vô Tận.',
    };
  }
}
