import { createClient } from '@supabase/supabase-js';
import type {
  EncounterNode,
  SpriteType,
  TowerAugmentDefinition,
} from '../types/game';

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

export const TOWER_AUGMENTS: TowerAugmentDefinition[] = [
  {
    id: 'aug_first_listen',
    nameVi: 'Thính Giác Tuyệt Đối',
    rarity: 'rare',
    tagVi: 'Nghe Hiểu',
    descriptionVi: 'Trả lời câu Nghe chỉ sau 1 lần phát (không bấm nghe lại) gây +50% sát thương.',
    effects: { firstListenDmgBonus: 0.5 },
  },
  {
    id: 'aug_connector_vamp',
    nameVi: 'Huyết Mạch Liên Từ',
    rarity: 'epic',
    tagVi: 'Viết · Hồi Máu',
    descriptionVi: 'Câu Trọng Kích có từ nối (because, although, however, while, therefore, unless) hồi ngay 15% HP tối đa.',
    effects: { connectorHealPercent: 0.15 },
  },
  {
    id: 'aug_parry_counter',
    nameVi: 'Phản Kích Chớp Nhoáng',
    rarity: 'rare',
    tagVi: 'Parry',
    descriptionVi: 'Parry thành công tăng +35% sát thương phản đòn và thêm +2 giây cửa sổ Parry.',
    effects: { parryCounterBonus: 0.35, parryTimeBonusSec: 2 },
  },
  {
    id: 'aug_combo_fury',
    nameVi: 'Lửa Liên Hoàn',
    rarity: 'epic',
    tagVi: 'Combo',
    descriptionVi: 'Mỗi tầng Combo đúng liên tiếp tăng thêm +12% sát thương (tối đa +60%).',
    effects: { comboDmgPerStack: 0.12 },
  },
  {
    id: 'aug_glass_cannon',
    nameVi: 'Lưỡi Gươm Pha Lê',
    rarity: 'epic',
    tagVi: 'Rủi Ro Cao',
    descriptionVi: '+35% ATK toàn diện trong Tháp, nhưng nhận thêm +20% sát thương nếu trả lời sai.',
    effects: { bonusAtkPercent: 0.35, mistakeShieldDelta: -0.2 },
  },
  {
    id: 'aug_iron_bastion',
    nameVi: 'Pháo Đài Cổ Ngữ',
    rarity: 'common',
    tagVi: 'Phòng Thủ',
    descriptionVi: '+45 HP tối đa và giảm 20% sát thương nhận khi đỡ/né trượt.',
    effects: { bonusHp: 45, mistakeShieldDelta: 0.2 },
  },
  {
    id: 'aug_time_dilation',
    nameVi: 'Ngưng Đọng Thời Gian',
    rarity: 'common',
    tagVi: 'Phản Xạ',
    descriptionVi: 'Tăng +3 giây thời gian Parry và +2 giây thời gian Né đòn (Dodge).',
    effects: { parryTimeBonusSec: 3, dodgeTimeBonusSec: 2 },
  },
  {
    id: 'aug_writing_overdrive',
    nameVi: 'Bút Lực Siêu Việt',
    rarity: 'rare',
    tagVi: 'Trọng Kích',
    descriptionVi: '+30% sát thương Viết câu; đạt từ 80 điểm AI chấm trở lên lập tức nổ Chí Mạng.',
    effects: { writingCritBonus: 0.3, writingAutoCritThreshold: 80 },
  },
  {
    id: 'aug_voice_resonance',
    nameVi: 'Cộng Hưởng Khẩu Ngữ',
    rarity: 'rare',
    tagVi: 'Tuyệt Kỹ Nói',
    descriptionVi: '+40% sát thương Tuyệt Kỹ Nói và hồi 15 HP sau khi vượt mỗi tầng Tháp.',
    effects: { speakingDmgBonus: 0.4, floorClearHeal: 15 },
  },
];

export interface AggregatedTowerAugments {
  bonusHp: number;
  bonusAtkPercent: number;
  firstListenDmgBonus: number;
  connectorHealPercent: number;
  parryCounterBonus: number;
  parryTimeBonusSec: number;
  dodgeTimeBonusSec: number;
  comboDmgPerStack: number;
  mistakeShieldDelta: number;
  writingAutoCritThreshold: number;
  writingCritBonus: number;
  extraGoldPercent: number;
  floorClearHeal: number;
  speakingDmgBonus: number;
}

export function getTowerAugmentEffects(augmentIds: string[] = []): AggregatedTowerAugments {
  const agg: AggregatedTowerAugments = {
    bonusHp: 0,
    bonusAtkPercent: 0,
    firstListenDmgBonus: 0,
    connectorHealPercent: 0,
    parryCounterBonus: 0,
    parryTimeBonusSec: 0,
    dodgeTimeBonusSec: 0,
    comboDmgPerStack: 0,
    mistakeShieldDelta: 0,
    writingAutoCritThreshold: 85,
    writingCritBonus: 0,
    extraGoldPercent: 0,
    floorClearHeal: 0,
    speakingDmgBonus: 0,
  };

  for (const id of augmentIds) {
    const found = TOWER_AUGMENTS.find((a) => a.id === id);
    if (!found) continue;
    const e = found.effects;
    if (e.bonusHp) agg.bonusHp += e.bonusHp;
    if (e.bonusAtkPercent) agg.bonusAtkPercent += e.bonusAtkPercent;
    if (e.firstListenDmgBonus) agg.firstListenDmgBonus += e.firstListenDmgBonus;
    if (e.connectorHealPercent) agg.connectorHealPercent += e.connectorHealPercent;
    if (e.parryCounterBonus) agg.parryCounterBonus += e.parryCounterBonus;
    if (e.parryTimeBonusSec) agg.parryTimeBonusSec += e.parryTimeBonusSec;
    if (e.dodgeTimeBonusSec) agg.dodgeTimeBonusSec += e.dodgeTimeBonusSec;
    if (e.comboDmgPerStack) agg.comboDmgPerStack += e.comboDmgPerStack;
    if (e.mistakeShieldDelta) agg.mistakeShieldDelta += e.mistakeShieldDelta;
    if (e.writingAutoCritThreshold) {
      agg.writingAutoCritThreshold = Math.min(
        agg.writingAutoCritThreshold,
        e.writingAutoCritThreshold
      );
    }
    if (e.writingCritBonus) agg.writingCritBonus += e.writingCritBonus;
    if (e.extraGoldPercent) agg.extraGoldPercent += e.extraGoldPercent;
    if (e.floorClearHeal) agg.floorClearHeal += e.floorClearHeal;
    if (e.speakingDmgBonus) agg.speakingDmgBonus += e.speakingDmgBonus;
  }
  return agg;
}

export function rollTowerAugmentChoices(
  ownedIds: string[] = [],
  count = 3
): TowerAugmentDefinition[] {
  const pool = TOWER_AUGMENTS.filter((a) => !ownedIds.includes(a.id));
  const source = pool.length >= count ? [...pool] : [...TOWER_AUGMENTS];
  for (let i = source.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [source[i], source[j]] = [source[j], source[i]];
  }
  return source.slice(0, count);
}

export function hasEnglishConnector(sentence: string): boolean {
  return /\b(because|although|though|however|while|whereas|therefore|unless|despite|since|moreover|furthermore|so that)\b/i.test(
    sentence
  );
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