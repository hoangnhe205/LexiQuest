import {
  STORY_CHAPTERS,
  STORY_ENDINGS,
  type StoryChoice,
  type StoryEndingDefinition,
  type StoryScene,
} from '../data/storyCampaign';
import type {
  StoryAffinityState,
  StoryEndingId,
  StoryNpcId,
  StoryProgressState,
} from '../types/game';

export const DEFAULT_STORY_AFFINITY: StoryAffinityState = {
  aldric: 20,
  lyra: 20,
  vex: 20,
};

export function clampAffinity(value: number): number {
  if (!Number.isFinite(value)) return 20;
  return Math.max(0, Math.min(100, Math.round(value)));
}

export function createInitialStoryProgress(): StoryProgressState {
  return {
    completedChapters: [],
    flags: {},
    affinity: { ...DEFAULT_STORY_AFFINITY },
    unlockedEndings: [],
  };
}

export function normalizeStoryProgress(
  raw?: Partial<StoryProgressState> | null
): StoryProgressState {
  const affinity: StoryAffinityState = {
    aldric:
      typeof raw?.affinity?.aldric === 'number'
        ? clampAffinity(raw.affinity.aldric)
        : DEFAULT_STORY_AFFINITY.aldric,
    lyra:
      typeof raw?.affinity?.lyra === 'number'
        ? clampAffinity(raw.affinity.lyra)
        : DEFAULT_STORY_AFFINITY.lyra,
    vex:
      typeof raw?.affinity?.vex === 'number'
        ? clampAffinity(raw.affinity.vex)
        : DEFAULT_STORY_AFFINITY.vex,
  };

  const completedChapters = Array.isArray(raw?.completedChapters)
    ? Array.from(
        new Set(
          raw.completedChapters.filter(
            (id): id is string => typeof id === 'string' && id.trim().length > 0
          )
        )
      )
    : [];

  const unlockedEndings = Array.isArray(raw?.unlockedEndings)
    ? Array.from(
        new Set(
          raw.unlockedEndings.filter(
            (id): id is string => typeof id === 'string' && id.trim().length > 0
          )
        )
      )
    : [];

  const flags: Record<string, boolean | string> = {};
  if (raw?.flags && typeof raw.flags === 'object') {
    for (const [k, v] of Object.entries(raw.flags)) {
      if (typeof v === 'boolean' || typeof v === 'string') {
        flags[k] = v;
      }
    }
  }

  return {
    completedChapters,
    flags,
    affinity,
    unlockedEndings,
    equippedTitle:
      typeof raw?.equippedTitle === 'string' && raw.equippedTitle.trim().length > 0
        ? raw.equippedTitle.trim()
        : undefined,
  };
}

/**
 * Lọc các lựa chọn hợp lệ theo điều kiện cờ `requiredFlag` và điểm thiện cảm `minAffinity`.
 */
export function getAvailableStoryChoices(
  scene: StoryScene,
  progress?: Partial<StoryProgressState> | null
): StoryChoice[] {
  const norm = normalizeStoryProgress(progress);

  return scene.choices.filter((choice) => {
    const cond = choice.condition;
    if (!cond) return true;

    if (cond.requiredFlag !== undefined) {
      if (typeof cond.requiredFlag === 'string') {
        if (!norm.flags[cond.requiredFlag]) return false;
      } else {
        if (norm.flags[cond.requiredFlag.key] !== cond.requiredFlag.value) {
          return false;
        }
      }
    }

    if (cond.minAffinity) {
      const current = norm.affinity[cond.minAffinity.npc] ?? 0;
      if (current < cond.minAffinity.value) return false;
    }

    return true;
  });
}

export interface AffinityChangeEntry {
  npc: StoryNpcId;
  delta: number;
  newValue: number;
}

export interface ApplyStoryChoiceResult {
  nextProgress: StoryProgressState;
  nextSceneId: string | null;
  affinityChanges: AffinityChangeEntry[];
  completedChapter: boolean;
  triggersEnding: boolean;
}

/**
 * Áp dụng lựa chọn rẽ nhánh: cập nhật `flags`, kẹp `affinity` trong `[0, 100]`,
 * đánh dấu hoàn thành chương nếu cần và trả về `nextSceneId` + biến động thiện cảm.
 */
export function applyStoryChoice(
  progress: Partial<StoryProgressState> | null | undefined,
  choice: StoryChoice,
  chapterId?: string
): ApplyStoryChoiceResult {
  const prev = normalizeStoryProgress(progress);
  const nextAffinity: StoryAffinityState = { ...prev.affinity };
  const affinityChanges: AffinityChangeEntry[] = [];

  if (choice.affinityDelta) {
    const npcs: StoryNpcId[] = ['aldric', 'lyra', 'vex'];
    for (const npc of npcs) {
      const rawDelta = choice.affinityDelta[npc];
      if (typeof rawDelta === 'number' && rawDelta !== 0) {
        const nextVal = clampAffinity(nextAffinity[npc] + rawDelta);
        const actualDelta = nextVal - nextAffinity[npc];
        nextAffinity[npc] = nextVal;
        affinityChanges.push({
          npc,
          delta: actualDelta !== 0 ? actualDelta : rawDelta,
          newValue: nextVal,
        });
      }
    }
  }

  const nextFlags: Record<string, boolean | string> = {
    ...prev.flags,
    ...(choice.setFlags ?? {}),
  };

  const completedChapter = Boolean(choice.completesChapter);
  const completedChapters = [...prev.completedChapters];
  if (completedChapter && chapterId && !completedChapters.includes(chapterId)) {
    completedChapters.push(chapterId);
  }

  return {
    nextProgress: {
      ...prev,
      affinity: nextAffinity,
      flags: nextFlags,
      completedChapters,
    },
    nextSceneId: choice.nextSceneId,
    affinityChanges,
    completedChapter,
    triggersEnding: Boolean(choice.triggersEnding),
  };
}

export interface ResolvedStoryEnding extends StoryEndingDefinition {
  endingId: StoryEndingId;
}

/**
 * Tính chính xác 1 trong 3 kết cục dựa trên cờ lựa chọn then chốt + chỉ số thiện cảm cao nhất.
 * Luôn trả về kết cục hợp lệ (không bao giờ trả `undefined`).
 */
export function resolveStoryEnding(
  progress?: Partial<StoryProgressState> | null
): ResolvedStoryEnding {
  const norm = normalizeStoryProgress(progress);
  const { affinity, flags } = norm;

  const scores: Record<StoryEndingId, number> = {
    sovereign_of_dawn: affinity.aldric,
    keeper_of_lexicon: affinity.lyra,
    shadow_diplomat: affinity.vex,
  };

  // Cờ rẽ nhánh ở Chương 1–3
  if (flags.oath_dawn) scores.sovereign_of_dawn += 18;
  if (flags.archive_secret_unlocked) scores.keeper_of_lexicon += 15;
  if (flags.pact_archive) scores.keeper_of_lexicon += 18;
  if (flags.vex_ledger_trusted) scores.shadow_diplomat += 14;
  if (flags.pact_shadow) scores.shadow_diplomat += 20;

  // Cờ chọn phe ở cuối Chương 3
  if (flags.faction_choice === 'dawn') scores.sovereign_of_dawn += 25;
  if (flags.faction_choice === 'lexicon') scores.keeper_of_lexicon += 25;
  if (flags.faction_choice === 'shadow') scores.shadow_diplomat += 25;

  // Cờ phán quyết cuối Chương 4 (trọng số quyết định)
  if (flags.verdict_choice === 'dawn') scores.sovereign_of_dawn += 45;
  if (flags.verdict_choice === 'lexicon') scores.keeper_of_lexicon += 45;
  if (flags.verdict_choice === 'shadow') scores.shadow_diplomat += 45;

  const order: StoryEndingId[] = [
    'sovereign_of_dawn',
    'keeper_of_lexicon',
    'shadow_diplomat',
  ];

  let bestId: StoryEndingId = order[0];
  let bestScore = scores[bestId];

  for (const candidate of order.slice(1)) {
    if (scores[candidate] > bestScore) {
      bestId = candidate;
      bestScore = scores[candidate];
    }
  }

  return STORY_ENDINGS[bestId];
}

export function isStoryChapterUnlocked(
  chapterIndex: number,
  progress?: Partial<StoryProgressState> | null
): boolean {
  if (chapterIndex <= 0) return true;
  const norm = normalizeStoryProgress(progress);
  const prevChapter = STORY_CHAPTERS[chapterIndex - 1];
  if (!prevChapter) return false;
  return norm.completedChapters.includes(prevChapter.id);
}

export function hasNewStoryChapterAvailable(
  progress?: Partial<StoryProgressState> | null
): boolean {
  const norm = normalizeStoryProgress(progress);
  return STORY_CHAPTERS.some(
    (ch, idx) =>
      isStoryChapterUnlocked(idx, norm) && !norm.completedChapters.includes(ch.id)
  );
}
