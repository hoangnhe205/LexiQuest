import type {
  Challenge,
  ChapterId,
  EncounterKind,
  EncounterNode,
  SpriteType,
} from '../types/game';
import citadelPoolsRaw from './pools/citadel_pools.json';
import clockworkPoolsRaw from './pools/clockwork_pools.json';
import meadowPoolsRaw from './pools/meadow_pools.json';

interface PoolBundle {
  normalPool: Challenge[];
  heavyPool: Challenge[];
  parryPool: Challenge[];
  dodgePool: Challenge[];
}

const EXTERNAL_POOLS: Record<ChapterId, PoolBundle> = {
  meadow: meadowPoolsRaw as unknown as PoolBundle,
  clockwork: clockworkPoolsRaw as unknown as PoolBundle,
  citadel: citadelPoolsRaw as unknown as PoolBundle,
};

const CHAPTER_MONSTER_ROSTER: Record<
  ChapterId,
  {
    normal: Array<{ nameVi: string; subtitleEn: string; sprite: SpriteType }>;
    elite: Array<{ nameVi: string; subtitleEn: string; sprite: SpriteType }>;
    boss: { nameVi: string; subtitleEn: string; sprite: SpriteType };
    cefrByTier: [string, string, string];
  }
> = {
  meadow: {
    normal: [
      { nameVi: 'Slime Thảo Nguyên', subtitleEn: 'Meadow Slime', sprite: 'slime' },
      { nameVi: 'Goblin Dạo Chơi', subtitleEn: 'Wandering Goblin', sprite: 'goblin' },
      { nameVi: 'Sói Đồng Cỏ', subtitleEn: 'Grassland Wolf', sprite: 'wolf' },
    ],
    elite: [
      { nameVi: 'Vệ Binh Cổ Thụ', subtitleEn: 'Grove Guardian', sprite: 'guardian' },
      { nameVi: 'Thủ Lĩnh Sói Xám', subtitleEn: 'Alpha Direwolf', sprite: 'wolf' },
    ],
    boss: { nameVi: 'Vua Slime Thảo Nguyên', subtitleEn: 'Slime King', sprite: 'slime_king' },
    cefrByTier: ['A1', 'A1+', 'A2'],
  },
  clockwork: {
    normal: [
      { nameVi: 'Cú Máy Đồng Hồ', subtitleEn: 'Clockwork Owl', sprite: 'clock_owl' },
      { nameVi: 'Nhện Bánh Răng', subtitleEn: 'Gear Spider', sprite: 'clock_spider' },
      { nameVi: 'Golem Đồng Thau', subtitleEn: 'Brass Golem', sprite: 'golem' },
    ],
    elite: [
      { nameVi: 'Cai Ngục Thời Gian', subtitleEn: 'Time Warden', sprite: 'warden' },
      { nameVi: 'Golem Lõi Cót', subtitleEn: 'Mainspring Golem', sprite: 'golem' },
    ],
    boss: { nameVi: 'Chúa Tể Chronos', subtitleEn: 'Chronos Lord', sprite: 'chronos' },
    cefrByTier: ['A2', 'A2+', 'B1'],
  },
  citadel: {
    normal: [
      { nameVi: 'Oan Hồn Cổ Ngữ', subtitleEn: 'Lexicon Wraith', sprite: 'wraith' },
      { nameVi: 'Kỵ Sĩ Mực Đen', subtitleEn: 'Ink Knight', sprite: 'ink_knight' },
      { nameVi: 'Vệ Binh Bóng Tối', subtitleEn: 'Shadow Sentinel', sprite: 'shadow_sentinel' },
    ],
    elite: [
      { nameVi: 'Thủ Thư Hắc Ám', subtitleEn: 'Dark Librarian', sprite: 'librarian' },
      { nameVi: 'Kỵ Sĩ Hắc Diện', subtitleEn: 'Obsidian Knight', sprite: 'ink_knight' },
    ],
    boss: { nameVi: 'Rồng Hắc Diện Thạch', subtitleEn: 'Obsidian Dragon', sprite: 'obsidian_dragon' },
    cefrByTier: ['B1', 'B1+', 'B2'],
  },
};

function normalizePool(list: Challenge[], prefix: string): Challenge[] {
  return (list ?? []).map((item, idx) => ({
    ...item,
    id: item.id || `${prefix}-${idx + 1}`,
  }));
}

function pickSlice(pool: Challenge[], start: number, count: number, stageTag: string): Challenge[] {
  if (pool.length === 0) return [];
  const out: Challenge[] = [];
  for (let i = 0; i < count; i++) {
    const base = pool[(start + i) % pool.length];
    out.push({
      ...base,
      id: `${stageTag}-${base.id}-${i}`,
    });
  }
  return out;
}

export function buildExpandedChapter(
  chapterId: ChapterId,
  baseEncounters: EncounterNode[],
  totalStages = 36,
  previousChapterLastId?: string
): EncounterNode[] {
  const ext = EXTERNAL_POOLS[chapterId];
  const roster = CHAPTER_MONSTER_ROSTER[chapterId];

  // Gộp toàn bộ câu hỏi gốc + câu hỏi từ file *_pools.json
  const mergedNormal = normalizePool(
    [...baseEncounters.flatMap((e) => e.normalPool), ...ext.normalPool],
    `${chapterId}-norm`
  );
  const mergedHeavy = normalizePool(
    [...baseEncounters.flatMap((e) => e.heavyPool), ...ext.heavyPool],
    `${chapterId}-heavy`
  );
  const mergedParry = normalizePool(
    [...baseEncounters.flatMap((e) => e.parryPool), ...ext.parryPool],
    `${chapterId}-parry`
  );
  const mergedDodge = normalizePool(
    [...baseEncounters.flatMap((e) => e.dodgePool), ...ext.dodgePool],
    `${chapterId}-dodge`
  );

  const chapterOrder = chapterId === 'meadow' ? 0 : chapterId === 'clockwork' ? 1 : 2;
  const allLootIds = Array.from(new Set(baseEncounters.flatMap((e) => e.lootPoolIds)));

  const stages: EncounterNode[] = [];

  for (let s = 1; s <= totalStages; s++) {
    const isBoss = s === totalStages;
    const isElite = !isBoss && s % 6 === 0;
    const kind: EncounterKind = isBoss ? 'boss' : isElite ? 'elite' : 'normal';

    const monster = isBoss
      ? roster.boss
      : isElite
        ? roster.elite[(Math.floor(s / 6) - 1) % roster.elite.length]
        : roster.normal[(s - 1) % roster.normal.length];

    const tierIdx = s <= 12 ? 0 : s <= 24 ? 1 : 2;
    const cefrLevel = roster.cefrByTier[tierIdx];

    // Tăng máu quái mạnh (khoảng 2.5x - 3x) để đánh đủ lâu với 18 câu/màn
    const baseHp = 210 + chapterOrder * 180 + (s - 1) * 14;
    const maxHp = Math.round(baseHp * (isBoss ? 1.85 : isElite ? 1.35 : 1));
    const atk = Math.round((13 + chapterOrder * 7 + Math.floor(s * 0.55)) * (isBoss ? 1.35 : isElite ? 1.15 : 1));
    const recommendedLevel = 1 + chapterOrder * 6 + Math.floor((s - 1) / 5);

    const id = `${chapterId}-stage-${s}`;
    const unlockRequirementId =
      s === 1 ? previousChapterLastId : `${chapterId}-stage-${s - 1}`;

    // Mỗi màn 18 câu hỏi: 5 Thường + 5 Trọng Kích + 4 Parry + 4 Né
    stages.push({
      id,
      chapterId,
      stageNumber: s,
      nameVi: isBoss ? monster.nameVi : `${monster.nameVi} (Ải ${s})`,
      subtitleEn: monster.subtitleEn,
      kind,
      sprite: monster.sprite,
      cefrLevel,
      maxHp,
      atk,
      recommendedLevel,
      rewardXp: Math.round((38 + chapterOrder * 25 + s * 3) * (isBoss ? 2.2 : isElite ? 1.5 : 1)),
      rewardGold: Math.round((28 + chapterOrder * 18 + s * 2) * (isBoss ? 2.2 : isElite ? 1.5 : 1)),
      rewardShards: isBoss ? 6 + chapterOrder * 2 : isElite ? 3 : 1,
      lootPoolIds: allLootIds,
      isRepeatable: true,
      unlockRequirementId,
      normalPool: pickSlice(mergedNormal, (s - 1) * 5, 5, id),
      heavyPool: pickSlice(mergedHeavy, (s - 1) * 5, 5, id),
      parryPool: pickSlice(mergedParry, (s - 1) * 4, 4, id),
      dodgePool: pickSlice(mergedDodge, (s - 1) * 4, 4, id),
      parryTimeSec: isBoss ? 13 : 15,
      dodgeTimeSec: isBoss ? 9 : 10,
    });
  }

  return stages;
}