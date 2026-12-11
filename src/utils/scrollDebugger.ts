import {
  getScrollBugCount,
  type GrammarBugCategory,
  type GrammarScrollDefinition,
} from '../data/grammarScrolls';

export const SCROLL_DEBUG_MAX_SHIELDS = 3;
export const SCROLL_BASE_REWARD_GOLD = 65;
export const SCROLL_BASE_REWARD_SHARDS = 2;
export const SCROLL_FIRST_CLEAR_BONUS_GOLD = 30;

export type ScrollSessionStatus = 'playing' | 'won' | 'lost';

export interface ScrollDebugSession {
  scrollId: string;
  maxShields: number;
  shields: number;
  totalBugs: number;
  fixedBugIds: string[];
  mistakeCount: number;
  totalAttempts: number;
  activeBugSegmentId: string | null;
  categoryFixes: Partial<Record<GrammarBugCategory, number>>;
  status: ScrollSessionStatus;
}

export interface InspectSegmentResult {
  session: ScrollDebugSession;
  hitTrap: boolean;
  openedBugSegmentId: string | null;
  alreadyFixed: boolean;
}

export interface SubmitFixResult {
  session: ScrollDebugSession;
  correct: boolean;
  explanationVi: string;
  fixedText: string | null;
  category: GrammarBugCategory | null;
}

export function createScrollSession(
  scroll: GrammarScrollDefinition
): ScrollDebugSession {
  const totalBugs = getScrollBugCount(scroll);
  return {
    scrollId: scroll.id,
    maxShields: SCROLL_DEBUG_MAX_SHIELDS,
    shields: SCROLL_DEBUG_MAX_SHIELDS,
    totalBugs,
    fixedBugIds: [],
    mistakeCount: 0,
    totalAttempts: 0,
    activeBugSegmentId: null,
    categoryFixes: {},
    status: 'playing',
  };
}

export function inspectScrollSegment(
  session: ScrollDebugSession,
  scroll: GrammarScrollDefinition,
  segmentId: string
): InspectSegmentResult {
  if (session.status !== 'playing') {
    return {
      session,
      hitTrap: false,
      openedBugSegmentId: null,
      alreadyFixed: false,
    };
  }

  const segment = scroll.segments.find((seg) => seg.id === segmentId);
  if (!segment) {
    return {
      session,
      hitTrap: false,
      openedBugSegmentId: null,
      alreadyFixed: false,
    };
  }

  if (segment.bug) {
    if (session.fixedBugIds.includes(segment.id)) {
      return {
        session,
        hitTrap: false,
        openedBugSegmentId: null,
        alreadyFixed: true,
      };
    }

    return {
      session: {
        ...session,
        activeBugSegmentId: segment.id,
      },
      hitTrap: false,
      openedBugSegmentId: segment.id,
      alreadyFixed: false,
    };
  }

  // Bấm nhầm cụm từ đã đúng -> mất 1 Khiên
  const nextShields = Math.max(0, session.shields - 1);
  const nextStatus: ScrollSessionStatus = nextShields <= 0 ? 'lost' : 'playing';
  return {
    session: {
      ...session,
      shields: nextShields,
      mistakeCount: session.mistakeCount + 1,
      totalAttempts: session.totalAttempts + 1,
      activeBugSegmentId: null,
      status: nextStatus,
    },
    hitTrap: true,
    openedBugSegmentId: null,
    alreadyFixed: false,
  };
}

export function submitSegmentFix(
  session: ScrollDebugSession,
  scroll: GrammarScrollDefinition,
  segmentId: string,
  optionIndex: number
): SubmitFixResult {
  if (session.status !== 'playing') {
    return {
      session,
      correct: false,
      explanationVi: '',
      fixedText: null,
      category: null,
    };
  }

  const segment = scroll.segments.find((seg) => seg.id === segmentId);
  if (!segment || !segment.bug) {
    return {
      session,
      correct: false,
      explanationVi: '',
      fixedText: null,
      category: null,
    };
  }

  if (session.fixedBugIds.includes(segment.id)) {
    return {
      session,
      correct: true,
      explanationVi: segment.bug.explanationVi,
      fixedText: segment.bug.options[segment.bug.correctIndex],
      category: segment.bug.category,
    };
  }

  const isCorrect = optionIndex === segment.bug.correctIndex;
  const nextTotalAttempts = session.totalAttempts + 1;

  if (isCorrect) {
    const nextFixed = [...session.fixedBugIds, segment.id];
    const cat = segment.bug.category;
    const nextCategoryFixes = {
      ...session.categoryFixes,
      [cat]: (session.categoryFixes[cat] ?? 0) + 1,
    };
    const isWon = nextFixed.length >= session.totalBugs;

    return {
      session: {
        ...session,
        fixedBugIds: nextFixed,
        totalAttempts: nextTotalAttempts,
        activeBugSegmentId: null,
        categoryFixes: nextCategoryFixes,
        status: isWon ? 'won' : 'playing',
      },
      correct: true,
      explanationVi: segment.bug.explanationVi,
      fixedText: segment.bug.options[segment.bug.correctIndex],
      category: cat,
    };
  }

  const nextShields = Math.max(0, session.shields - 1);
  const nextStatus: ScrollSessionStatus = nextShields <= 0 ? 'lost' : 'playing';
  return {
    session: {
      ...session,
      shields: nextShields,
      mistakeCount: session.mistakeCount + 1,
      totalAttempts: nextTotalAttempts,
      activeBugSegmentId: nextStatus === 'lost' ? null : segment.id,
      status: nextStatus,
    },
    correct: false,
    explanationVi: segment.bug.explanationVi,
    fixedText: null,
    category: segment.bug.category,
  };
}

export function calculateScrollClearReward(
  scrollId: string,
  clearedScrollIds: readonly string[] = []
): {
  isFirstClear: boolean;
  goldGained: number;
  shardsGained: number;
} {
  const isFirstClear = !clearedScrollIds.includes(scrollId);
  return {
    isFirstClear,
    goldGained:
      SCROLL_BASE_REWARD_GOLD + (isFirstClear ? SCROLL_FIRST_CLEAR_BONUS_GOLD : 0),
    shardsGained: SCROLL_BASE_REWARD_SHARDS,
  };
}
