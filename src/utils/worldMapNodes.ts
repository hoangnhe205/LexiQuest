import type { ChapterId } from '../types/game';

export const STAGES_PER_CHAPTER = 36;
export const TOTAL_CAMPAIGN_STAGES = STAGES_PER_CHAPTER * 3; // 108 ải

export type TrailNodeStatus = 'cleared' | 'current' | 'locked';

export type MilestoneNpcId = 'lyra' | 'aldric' | 'valerius';

export interface MilestoneBadgeInfo {
  stageNumber: number;
  npcId: MilestoneNpcId;
  npcNameVi: string;
  fullNameVi: string;
  unlockAreaVi: string;
  badgeLabelVi: string;
  accentColor: string;
}

export interface ChapterTrailNode {
  id: string;
  chapterId: ChapterId;
  stageNumber: number;
  x: number;
  y: number;
  status: TrailNodeStatus;
  isBoss: boolean;
  isElite: boolean;
  milestoneBadge: MilestoneBadgeInfo | null;
}

export interface ContinentRegionMeta {
  id: ChapterId;
  order: 1 | 2 | 3;
  nameVi: string;
  nameEn: string;
  cefrLevel: string;
  subtitleVi: string;
  terrainLabelVi: string;
  totalStages: number;
  /** Tọa độ tương đối trên SVG viewBox 900x420 */
  x: number;
  y: number;
  accentColor: string;
  unlockRequirementStageId: string | null;
}

export interface ContinentConnection {
  id: string;
  from: ChapterId;
  to: ChapterId;
  controlX: number;
  controlY: number;
}

export interface ContinentRegionProgress extends ContinentRegionMeta {
  clearedCount: number;
  completionPercent: number;
  unlocked: boolean;
  isCompleted: boolean;
  hasCurrentHero: boolean;
  currentStageNumber: number | null;
}

export const CONTINENT_VIEWBOX = {
  width: 900,
  height: 420,
} as const;

export const TRAIL_VIEWBOX = {
  width: 2660,
  height: 320,
} as const;

export const CONTINENT_REGIONS: readonly ContinentRegionMeta[] = [
  {
    id: 'meadow',
    order: 1,
    nameVi: 'Thảo Nguyên Khởi Nguyên',
    nameEn: 'Origin Meadow',
    cefrLevel: 'A1 – A2',
    subtitleVi: 'Đồng cỏ xanh, cây cổ thụ & 36 ải giao tiếp nền tảng',
    terrainLabelVi: 'Đồng cỏ & Cây cổ thụ',
    totalStages: STAGES_PER_CHAPTER,
    x: 170,
    y: 265,
    accentColor: '#10b981',
    unlockRequirementStageId: null,
  },
  {
    id: 'clockwork',
    order: 2,
    nameVi: 'Chợ Đồng Hồ Hoàng Hôn',
    nameEn: 'Sunset Clockwork Market',
    cefrLevel: 'A2 – B1',
    subtitleVi: 'Tháp đồng hồ, bánh răng đồng thau & 36 ải phrasal verbs',
    terrainLabelVi: 'Tháp đồng hồ & Bánh răng',
    totalStages: STAGES_PER_CHAPTER,
    x: 455,
    y: 165,
    accentColor: '#f59e0b',
    unlockRequirementStageId: 'meadow-stage-36',
  },
  {
    id: 'citadel',
    order: 3,
    nameVi: 'Thành Trì Hắc Diện',
    nameEn: 'Obsidian Citadel',
    cefrLevel: 'B1 – B2',
    subtitleVi: 'Pháo đài đá hắc diện, cổ ngữ học thuật & Rồng Hắc Diện',
    terrainLabelVi: 'Pháo đài đá hắc diện',
    totalStages: STAGES_PER_CHAPTER,
    x: 735,
    y: 235,
    accentColor: '#f43f5e',
    unlockRequirementStageId: 'clockwork-stage-36',
  },
] as const;

export const CONTINENT_CONNECTIONS: readonly ContinentConnection[] = [
  {
    id: 'meadow-to-clockwork',
    from: 'meadow',
    to: 'clockwork',
    controlX: 310,
    controlY: 145,
  },
  {
    id: 'clockwork-to-citadel',
    from: 'clockwork',
    to: 'citadel',
    controlX: 605,
    controlY: 120,
  },
] as const;

export const CHAPTER_1_MILESTONE_BADGES: Record<number, MilestoneBadgeInfo> = {
  3: {
    stageNumber: 3,
    npcId: 'lyra',
    npcNameVi: 'Lyra',
    fullNameVi: 'Huyền Sư Lyra',
    unlockAreaVi: 'Khu Công Xưởng & Đài Cổ Ngữ',
    badgeLabelVi: 'NPC Lyra',
    accentColor: '#a855f7',
  },
  8: {
    stageNumber: 8,
    npcId: 'aldric',
    npcNameVi: 'Aldric',
    fullNameVi: 'Đạo Sư Aldric',
    unlockAreaVi: 'Quảng Trường Học Giả',
    badgeLabelVi: 'NPC Aldric',
    accentColor: '#f59e0b',
  },
  36: {
    stageNumber: 36,
    npcId: 'valerius',
    npcNameVi: 'Valerius',
    fullNameVi: 'Tổng Tư Lệnh Valerius',
    unlockAreaVi: 'Thành Quách Viễn Chinh',
    badgeLabelVi: 'NPC Valerius',
    accentColor: '#10b981',
  },
};

export function getStageId(chapterId: ChapterId, stageNumber: number): string {
  return `${chapterId}-stage-${stageNumber}`;
}

export function parseStageId(
  stageId?: string | null
): { chapterId: ChapterId; stageNumber: number } | null {
  if (!stageId || typeof stageId !== 'string') return null;
  const match = /^(meadow|clockwork|citadel)-stage-(\d+)$/.exec(stageId.trim());
  if (!match) return null;
  const stageNumber = Number(match[2]);
  if (
    !Number.isInteger(stageNumber) ||
    stageNumber < 1 ||
    stageNumber > STAGES_PER_CHAPTER
  ) {
    return null;
  }
  return {
    chapterId: match[1] as ChapterId,
    stageNumber,
  };
}

export function isStageUnlockedByClearedSet(
  chapterId: ChapterId,
  stageNumber: number,
  clearedSet: ReadonlySet<string>
): boolean {
  if (stageNumber <= 1) {
    if (chapterId === 'meadow') return true;
    if (chapterId === 'clockwork') return clearedSet.has('meadow-stage-36');
    return clearedSet.has('clockwork-stage-36');
  }
  return clearedSet.has(getStageId(chapterId, stageNumber - 1));
}

/**
 * Xác định ải tiền tuyến hiện tại của Hiệp Sĩ trên toàn bộ 108 ải.
 */
export function resolveHeroCurrentStageId(
  clearedStageIds: readonly string[]
): string {
  const clearedSet = new Set(clearedStageIds);
  for (const region of CONTINENT_REGIONS) {
    for (let s = 1; s <= region.totalStages; s += 1) {
      const id = getStageId(region.id, s);
      if (
        !clearedSet.has(id) &&
        isStageUnlockedByClearedSet(region.id, s, clearedSet)
      ) {
        return id;
      }
    }
  }
  return getStageId('citadel', STAGES_PER_CHAPTER);
}

/**
 * Tính toán tiến độ (clearedCount/36, %, trạng thái mở khóa, vị trí Hiệp Sĩ)
 * cho cả 3 vùng đất trên Lục Địa Lexiconia.
 */
export function computeContinentRegionsProgress(
  clearedStageIds: readonly string[],
  currentStageId?: string | null
): ContinentRegionProgress[] {
  const clearedSet = new Set(clearedStageIds);
  const resolvedCurrent = currentStageId?.trim() || resolveHeroCurrentStageId(clearedStageIds);
  const parsedCurrent = parseStageId(resolvedCurrent);

  return CONTINENT_REGIONS.map((region) => {
    let clearedCount = 0;
    for (let s = 1; s <= region.totalStages; s += 1) {
      if (clearedSet.has(getStageId(region.id, s))) {
        clearedCount += 1;
      }
    }

    const unlocked =
      region.unlockRequirementStageId === null ||
      clearedSet.has(region.unlockRequirementStageId);
    const completionPercent = Math.round(
      (clearedCount / region.totalStages) * 100
    );
    const isCompleted = clearedCount >= region.totalStages;
    const hasCurrentHero = parsedCurrent?.chapterId === region.id;

    return {
      ...region,
      clearedCount,
      completionPercent,
      unlocked,
      isCompleted,
      hasCurrentHero,
      currentStageNumber: hasCurrentHero ? (parsedCurrent?.stageNumber ?? null) : null,
    };
  });
}

/**
 * Hàm thuần sinh danh sách 36 nút tọa độ theo đường mòn ngoằn ngoèo mượt mà cho một Chương.
 * Đánh dấu rõ status ('cleared' | 'current' | 'locked'), isBoss, isElite và milestoneBadge.
 */
export function buildChapterTrailNodes(
  chapterId: ChapterId,
  clearedStageIds: readonly string[],
  currentStageId?: string | null
): ChapterTrailNode[] {
  const clearedSet = new Set(clearedStageIds);

  // Tìm ải tiên phong (đã mở nhưng chưa vượt) trong chương này
  let frontierStageId: string | null = null;
  for (let s = 1; s <= STAGES_PER_CHAPTER; s += 1) {
    const id = getStageId(chapterId, s);
    if (
      !clearedSet.has(id) &&
      isStageUnlockedByClearedSet(chapterId, s, clearedSet)
    ) {
      frontierStageId = id;
      break;
    }
  }

  const parsedPassedCurrent = parseStageId(currentStageId);
  const effectiveCurrentId =
    parsedPassedCurrent &&
    parsedPassedCurrent.chapterId === chapterId &&
    !clearedSet.has(currentStageId!.trim())
      ? currentStageId!.trim()
      : !currentStageId
        ? frontierStageId
        : null;

  const startX = 85;
  const stepX = 71;
  const centerY = 165;
  const amplitudeY = 76;
  // Lệch pha nhẹ giữa các chương để đường mòn mỗi vùng đất có dáng địa hình riêng
  const phaseOffset =
    chapterId === 'meadow' ? 0 : chapterId === 'clockwork' ? 1.05 : 2.1;

  const nodes: ChapterTrailNode[] = [];

  for (let stageNumber = 1; stageNumber <= STAGES_PER_CHAPTER; stageNumber += 1) {
    const id = getStageId(chapterId, stageNumber);
    const index = stageNumber - 1;
    const isBoss = stageNumber === STAGES_PER_CHAPTER;
    const isElite = !isBoss && stageNumber % 6 === 0;

    let status: TrailNodeStatus;
    if (clearedSet.has(id)) {
      status = 'cleared';
    } else if (effectiveCurrentId && id === effectiveCurrentId) {
      status = 'current';
    } else {
      status = 'locked';
    }

    const x = Math.round(startX + index * stepX);
    const wave =
      Math.sin(index * 0.62 + phaseOffset) * amplitudeY +
      Math.cos(index * 0.27 + phaseOffset) * 14;
    const y = Math.round(Math.max(66, Math.min(258, centerY + wave)));

    const milestoneBadge =
      chapterId === 'meadow'
        ? (CHAPTER_1_MILESTONE_BADGES[stageNumber] ?? null)
        : null;

    nodes.push({
      id,
      chapterId,
      stageNumber,
      x,
      y,
      status,
      isBoss,
      isElite,
      milestoneBadge,
    });
  }

  return nodes;
}

/**
 * Tạo chuỗi path SVG đường cong mượt nối liền các nút trên con đường chương.
 */
export function buildTrailSvgPath(nodes: readonly ChapterTrailNode[]): string {
  if (nodes.length === 0) return '';
  if (nodes.length === 1) return `M ${nodes[0].x} ${nodes[0].y}`;

  const parts: string[] = [`M ${nodes[0].x} ${nodes[0].y}`];
  for (let i = 0; i < nodes.length - 1; i += 1) {
    const curr = nodes[i];
    const next = nodes[i + 1];
    const midX = Number(((curr.x + next.x) / 2).toFixed(1));
    const midY = Number(((curr.y + next.y) / 2).toFixed(1));
    parts.push(`Q ${curr.x} ${curr.y}, ${midX} ${midY}`);
  }
  const last = nodes[nodes.length - 1];
  parts.push(`L ${last.x} ${last.y}`);
  return parts.join(' ');
}
