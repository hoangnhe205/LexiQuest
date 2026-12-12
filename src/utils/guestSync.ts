import type {
  CompanionId,
  CursedWord,
  GearItem,
  HeroSaveState,
  LearningTelemetry,
  LexiconEntry,
} from '../types/game';
import {
  createDefaultLearningTelemetry,
  LEARNING_TELEMETRY_MAX_DAYS,
} from './learningAnalytics';

function maxNum(a: number | undefined, b: number | undefined, fallback = 0): number {
  const numA = typeof a === 'number' && Number.isFinite(a) ? a : fallback;
  const numB = typeof b === 'number' && Number.isFinite(b) ? b : fallback;
  return Math.max(numA, numB);
}

function unionStringArray(
  a?: readonly string[],
  b?: readonly string[]
): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const list of [a, b]) {
    if (!Array.isArray(list)) continue;
    for (const item of list) {
      if (typeof item !== 'string') continue;
      const trimmed = item.trim();
      if (!trimmed || seen.has(trimmed)) continue;
      seen.add(trimmed);
      out.push(trimmed);
    }
  }
  return out;
}

function mergeInventory(
  guestInv: readonly GearItem[],
  cloudInv: readonly GearItem[] | undefined
): GearItem[] {
  const map = new Map<string, GearItem>();
  for (const item of [...guestInv, ...(Array.isArray(cloudInv) ? cloudInv : [])]) {
    if (!item || typeof item !== 'object' || !item.id) continue;
    const existing = map.get(item.id);
    if (!existing) {
      map.set(item.id, item);
      continue;
    }
    const existingScore =
      (existing.upgradeLevel ?? 0) * 10 +
      (existing.sockets?.filter(Boolean).length ?? 0);
    const nextScore =
      (item.upgradeLevel ?? 0) * 10 + (item.sockets?.filter(Boolean).length ?? 0);
    if (nextScore > existingScore) {
      map.set(item.id, item);
    }
  }
  return Array.from(map.values());
}

function mergeLexicon(
  guestLex: Record<string, LexiconEntry>,
  cloudLex: Record<string, LexiconEntry> | undefined
): Record<string, LexiconEntry> {
  const merged: Record<string, LexiconEntry> = { ...(guestLex ?? {}) };
  if (!cloudLex || typeof cloudLex !== 'object') {
    return merged;
  }

  for (const [rawKey, cloudEntry] of Object.entries(cloudLex)) {
    if (!cloudEntry || typeof cloudEntry !== 'object') continue;
    const key = rawKey.toLowerCase();
    const existing = merged[key] ?? merged[rawKey];
    if (!existing) {
      merged[key] = cloudEntry;
      continue;
    }
    merged[key] = {
      ...existing,
      ...cloudEntry,
      correctCount: Math.max(existing.correctCount ?? 0, cloudEntry.correctCount ?? 0),
      wrongCount: Math.max(existing.wrongCount ?? 0, cloudEntry.wrongCount ?? 0),
      lastSeenAt: Math.max(existing.lastSeenAt ?? 0, cloudEntry.lastSeenAt ?? 0),
      srs:
        (cloudEntry.srs?.nextReviewAt ?? 0) >= (existing.srs?.nextReviewAt ?? 0)
          ? (cloudEntry.srs ?? existing.srs)
          : existing.srs,
    };
  }

  return merged;
}

function mergeCursedQueue(
  guestQueue: readonly CursedWord[],
  cloudQueue: readonly CursedWord[] | undefined
): CursedWord[] {
  const seenWords = new Set<string>();
  const out: CursedWord[] = [];
  for (const item of [
    ...guestQueue,
    ...(Array.isArray(cloudQueue) ? cloudQueue : []),
  ]) {
    if (!item || typeof item !== 'object') continue;
    const key = (item.word || item.id || '').trim().toLowerCase();
    if (!key || seenWords.has(key)) continue;
    seenWords.add(key);
    out.push(item);
  }
  return out;
}

/**
 * Safely merges local Guest hero state with a pulled Cloud hero state so no
 * progression is lost when transitioning from Guest Mode to Cloud Sync:
 * - Keeps the higher value for level, gold, xp, highestStageUnlocked, and key counters
 * - Deduplicates inventory, companions (ownedCompanions/unlockedCompanions),
 *   learnedWords/lexicon, and cursedQueue
 * - Preserves the current UI language (`guestHero.uiLanguage` first)
 */
export function mergeGuestAndCloudHero(
  guestHero: HeroSaveState,
  cloudHero: Partial<HeroSaveState>
): HeroSaveState {
  const mergedClearedNodes = unionStringArray(
    guestHero.clearedNodeIds,
    cloudHero.clearedNodeIds
  );

  const guestLevel = guestHero.level ?? 1;
  const cloudLevel =
    typeof cloudHero.level === 'number' && Number.isFinite(cloudHero.level)
      ? cloudHero.level
      : 1;
  const guestXp = guestHero.xp ?? 0;
  const cloudXp =
    typeof cloudHero.xp === 'number' && Number.isFinite(cloudHero.xp)
      ? cloudHero.xp
      : 0;

  const mergedOwnedCompanions = unionStringArray(
    guestHero.ownedCompanions,
    cloudHero.ownedCompanions
  ) as CompanionId[];

  const mergedUnlockedCompanions = unionStringArray(
    [
      ...(guestHero.unlockedCompanions ?? []),
      ...(guestHero.ownedCompanions ?? []),
    ],
    [
      ...(cloudHero.unlockedCompanions ?? []),
      ...(cloudHero.ownedCompanions ?? []),
    ]
  ) as CompanionId[];

  const mergedLexicon = mergeLexicon(guestHero.lexicon, cloudHero.lexicon);

  const mergedLearnedWords = unionStringArray(
    [
      ...(guestHero.learnedWords ?? []),
      ...Object.keys(guestHero.lexicon ?? {}),
    ],
    [
      ...(cloudHero.learnedWords ?? []),
      ...Object.keys(cloudHero.lexicon ?? {}),
    ]
  );

  const guestStage =
    guestHero.highestStageUnlocked ?? guestHero.clearedNodeIds.length;
  const cloudStage =
    cloudHero.highestStageUnlocked ??
    (Array.isArray(cloudHero.clearedNodeIds)
      ? cloudHero.clearedNodeIds.length
      : 0);

  const mergedDailyActivity: Record<string, number> = {
    ...(guestHero.learningTelemetry?.dailyActivity ?? {}),
  };
  for (const [k, v] of Object.entries(
    cloudHero.learningTelemetry?.dailyActivity ?? {}
  )) {
    if (typeof v === 'number' && Number.isFinite(v) && v > 0) {
      mergedDailyActivity[k] = Math.max(mergedDailyActivity[k] ?? 0, Math.floor(v));
    }
  }
  const trimmedDailyKeys = Object.keys(mergedDailyActivity)
    .sort()
    .slice(-LEARNING_TELEMETRY_MAX_DAYS);
  const trimmedDailyActivity = Object.fromEntries(
    trimmedDailyKeys.map((k) => [k, mergedDailyActivity[k]])
  );
  const guestLt = guestHero.learningTelemetry;
  const cloudLt = cloudHero.learningTelemetry;
  const fallbackLt = createDefaultLearningTelemetry(guestHero);
  const mergedLearningTelemetry: LearningTelemetry = {
    skills: {
      listening: maxNum(
        guestLt?.skills?.listening,
        cloudLt?.skills?.listening,
        fallbackLt.skills.listening
      ),
      speaking: maxNum(
        guestLt?.skills?.speaking,
        cloudLt?.skills?.speaking,
        fallbackLt.skills.speaking
      ),
      reading: maxNum(
        guestLt?.skills?.reading,
        cloudLt?.skills?.reading,
        fallbackLt.skills.reading
      ),
      writing: maxNum(
        guestLt?.skills?.writing,
        cloudLt?.skills?.writing,
        fallbackLt.skills.writing
      ),
    },
    dailyActivity: trimmedDailyActivity,
    roleplaySessionsCompleted: maxNum(
      guestLt?.roleplaySessionsCompleted,
      cloudLt?.roleplaySessionsCompleted,
      0
    ),
    lastUpdatedAt:
      guestLt?.lastUpdatedAt ?? cloudLt?.lastUpdatedAt ?? undefined,
  };

  return {
    ...cloudHero,
    ...guestHero,
    level: Math.max(guestLevel, cloudLevel),
    xp: Math.max(guestXp, cloudXp),
    xpToNext:
      cloudLevel > guestLevel
        ? (cloudHero.xpToNext ?? guestHero.xpToNext)
        : guestHero.xpToNext,
    baseMaxHp: maxNum(guestHero.baseMaxHp, cloudHero.baseMaxHp, 100),
    baseAtk: maxNum(guestHero.baseAtk, cloudHero.baseAtk, 14),
    baseDef: maxNum(guestHero.baseDef, cloudHero.baseDef, 6),
    gold: maxNum(guestHero.gold, cloudHero.gold, 0),
    runeShards: maxNum(guestHero.runeShards, cloudHero.runeShards, 0),
    hintScrolls: maxNum(guestHero.hintScrolls, cloudHero.hintScrolls, 0),
    summonTickets: maxNum(guestHero.summonTickets, cloudHero.summonTickets, 0),
    tutorialCompleted: Boolean(
      guestHero.tutorialCompleted || cloudHero.tutorialCompleted
    ),
    highestStageUnlocked: Math.max(
      guestStage,
      cloudStage,
      mergedClearedNodes.length
    ),
    inventory: mergeInventory(guestHero.inventory, cloudHero.inventory),
    clearedNodeIds: mergedClearedNodes,
    lexicon: mergedLexicon,
    learnedWords: mergedLearnedWords,
    cursedQueue: mergeCursedQueue(guestHero.cursedQueue, cloudHero.cursedQueue),
    ownedCompanions: mergedOwnedCompanions,
    unlockedCompanions: mergedUnlockedCompanions,
    discoveredItemIds: unionStringArray(
      guestHero.discoveredItemIds,
      cloudHero.discoveredItemIds
    ),
    unlockedAchievementIds: unionStringArray(
      guestHero.unlockedAchievementIds,
      cloudHero.unlockedAchievementIds
    ),
    claimedAchievementIds: unionStringArray(
      guestHero.claimedAchievementIds,
      cloudHero.claimedAchievementIds
    ),
    seenCutscenes: unionStringArray(
      guestHero.seenCutscenes,
      cloudHero.seenCutscenes
    ) as HeroSaveState['seenCutscenes'],
    collectedDiaryIds: unionStringArray(
      guestHero.collectedDiaryIds,
      cloudHero.collectedDiaryIds
    ),
    unlockedEndings: unionStringArray(
      guestHero.unlockedEndings,
      cloudHero.unlockedEndings
    ) as HeroSaveState['unlockedEndings'],
    clearedRoleplayScenarioIds: unionStringArray(
      guestHero.clearedRoleplayScenarioIds,
      cloudHero.clearedRoleplayScenarioIds
    ),
    clearedCommunityStoryIds: unionStringArray(
      guestHero.clearedCommunityStoryIds,
      cloudHero.clearedCommunityStoryIds
    ),
    likedCommunityDungeonIds: unionStringArray(
      guestHero.likedCommunityDungeonIds,
      cloudHero.likedCommunityDungeonIds
    ),
    likedCommunityStoryIds: unionStringArray(
      guestHero.likedCommunityStoryIds,
      cloudHero.likedCommunityStoryIds
    ),
    unlockedAvatarFrames: unionStringArray(
      guestHero.unlockedAvatarFrames,
      cloudHero.unlockedAvatarFrames
    ),
    towerBestFloor: maxNum(guestHero.towerBestFloor, cloudHero.towerBestFloor, 0),
    pvpRating: maxNum(guestHero.pvpRating, cloudHero.pvpRating, 1000),
    pvpWins: maxNum(guestHero.pvpWins, cloudHero.pvpWins, 0),
    bossRushBestClears: maxNum(
      guestHero.bossRushBestClears,
      cloudHero.bossRushBestClears,
      0
    ),
    labyrinthClears: maxNum(
      guestHero.labyrinthClears,
      cloudHero.labyrinthClears,
      0
    ),
    labyrinthBestFloor: maxNum(
      guestHero.labyrinthBestFloor,
      cloudHero.labyrinthBestFloor,
      0
    ),
    unwrittenIslandsCleared: maxNum(
      guestHero.unwrittenIslandsCleared,
      cloudHero.unwrittenIslandsCleared,
      0
    ),
    roleplaySessionsCompleted: maxNum(
      guestHero.roleplaySessionsCompleted,
      cloudHero.roleplaySessionsCompleted,
      0
    ),
    realtimeWins: maxNum(guestHero.realtimeWins, cloudHero.realtimeWins, 0),
    cloudSyncCode: cloudHero.cloudSyncCode ?? guestHero.cloudSyncCode ?? null,
    cloudLastSyncedAt:
      cloudHero.cloudLastSyncedAt ?? guestHero.cloudLastSyncedAt ?? null,
    uiLanguage: guestHero.uiLanguage ?? cloudHero.uiLanguage,
    studyMode: guestHero.studyMode ?? cloudHero.studyMode,
    learningTelemetry: mergedLearningTelemetry,
  };
}
