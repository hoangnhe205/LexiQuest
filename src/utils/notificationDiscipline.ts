import type { WorkbenchId } from './screenStack';

export type UrgentAlertKind =
  | 'unfinished_maze'
  | 'room_invite'
  | 'save_or_pwa_alert';

export interface NotificationDisciplineInput {
  dueCount?: number;
  darkSeedCount?: number;
  srsGardenReadyCount?: number;
  dailyLoopPoints?: number;
  claimableDailyQuests?: number;
  claimableAchievements?: number;
  claimableGoalTrackRewards?: number;
  lexiPassAlerts?: number;
  hasUnfinishedMaze?: boolean;
  hasRoomInvite?: boolean;
  hasSaveOrPwaAlert?: boolean;
}

export interface LearningPillNotification {
  visible: boolean;
  count: number;
  dueCount: number;
  seedAndGardenCount: number;
  colorTone: 'teal';
  targetWorkbench: 'academy';
  targetTab: 'memory';
}

export interface DailyRingNotification {
  progress: number; // 0..100
  claimableRewardsCount: number;
  hasUnclaimedRewards: boolean;
  colorTone: 'amber';
}

export interface UrgentDotNotification {
  visible: boolean;
  kind: UrgentAlertKind | null;
  colorHex: '#FB7185';
  targetWorkbench: WorkbenchId | null;
  targetTab: string | null;
}

export interface NotificationDisciplineResult {
  learningPill: LearningPillNotification;
  dailyRing: DailyRingNotification;
  urgentDot: UrgentDotNotification;
  urgentDotByWorkbench: Record<WorkbenchId, boolean>;
  activeUrgentDotCount: 0 | 1;
}

function toSafeNonNegInt(value: number | undefined): number {
  if (typeof value !== 'number' || !Number.isFinite(value) || value <= 0) {
    return 0;
  }
  return Math.floor(value);
}

/**
 * Enforces strict 3-tier notification discipline across LexiQuest:
 * 1. `learningPill` (soft teal, counted): FSRS due + Dark Seeds + SRS Garden ready.
 * 2. `dailyRing` (single amber 0..100 ring): daily loop points + claimable rewards.
 * 3. `urgentDot` (#FB7185, STRICTLY MAX 1 dot at a time):
 *    priority: `unfinished_maze` > `room_invite` > `save_or_pwa_alert`.
 */
export function computeNotificationDiscipline(
  input: NotificationDisciplineInput
): NotificationDisciplineResult {
  const dueCount = toSafeNonNegInt(input.dueCount);
  const darkSeedCount = toSafeNonNegInt(input.darkSeedCount);
  const srsGardenReadyCount = toSafeNonNegInt(input.srsGardenReadyCount);
  const seedAndGardenCount = darkSeedCount + srsGardenReadyCount;
  const totalLearning = dueCount + seedAndGardenCount;

  const rawPoints =
    typeof input.dailyLoopPoints === 'number' &&
    Number.isFinite(input.dailyLoopPoints)
      ? Math.round(input.dailyLoopPoints)
      : 0;
  const progress = Math.max(0, Math.min(100, rawPoints));
  const claimableRewardsCount =
    toSafeNonNegInt(input.claimableDailyQuests) +
    toSafeNonNegInt(input.claimableAchievements) +
    toSafeNonNegInt(input.claimableGoalTrackRewards) +
    toSafeNonNegInt(input.lexiPassAlerts);

  let urgentKind: UrgentAlertKind | null = null;
  let targetWorkbench: WorkbenchId | null = null;
  let targetTab: string | null = null;

  if (input.hasUnfinishedMaze) {
    urgentKind = 'unfinished_maze';
    targetWorkbench = 'atlas';
    targetTab = 'labyrinth';
  } else if (input.hasRoomInvite) {
    urgentKind = 'room_invite';
    targetWorkbench = 'hall';
    targetTab = 'classroom';
  } else if (input.hasSaveOrPwaAlert) {
    urgentKind = 'save_or_pwa_alert';
    targetWorkbench = 'system';
    targetTab = 'cloud_save';
  }

  const urgentDotByWorkbench: Record<WorkbenchId, boolean> = {
    atlas: urgentKind === 'unfinished_maze',
    armory: false,
    academy: false,
    hall: urgentKind === 'room_invite',
    chronicle: false,
    system: urgentKind === 'save_or_pwa_alert',
  };

  return {
    learningPill: {
      visible: totalLearning > 0,
      count: totalLearning,
      dueCount,
      seedAndGardenCount,
      colorTone: 'teal',
      targetWorkbench: 'academy',
      targetTab: 'memory',
    },
    dailyRing: {
      progress,
      claimableRewardsCount,
      hasUnclaimedRewards: claimableRewardsCount > 0,
      colorTone: 'amber',
    },
    urgentDot: {
      visible: urgentKind !== null,
      kind: urgentKind,
      colorHex: '#FB7185',
      targetWorkbench,
      targetTab,
    },
    urgentDotByWorkbench,
    activeUrgentDotCount: urgentKind !== null ? 1 : 0,
  };
}
