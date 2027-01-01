/**
 * Pure 3-layer Screen Stack state machine for LexiQuest Wave 39 navigation.
 *
 * Layer 1: root ('landing' | 'town' | 'battle')
 * Layer 2: activeWorkbench (at most 1 of the 5 main Workbenches + 1 System Drawer)
 * Layer 3: subSheet (at most 1 modal/drawer sheet; opening a new one replaces the old one)
 */

export type RootView = 'landing' | 'town' | 'battle';

export type WorkbenchId =
  | 'atlas'
  | 'armory'
  | 'academy'
  | 'hall'
  | 'chronicle'
  | 'system';

export interface ActiveWorkbenchState {
  id: WorkbenchId;
  tab: string;
  returnFocusKey?: string;
  params?: Record<string, string>;
}

export interface ActiveSubSheetState {
  id: string;
  title?: string;
  payload?: unknown;
  returnFocusKey?: string;
}

export interface ScreenStackState {
  root: RootView;
  activeWorkbench: ActiveWorkbenchState | null;
  subSheet: ActiveSubSheetState | null;
}

export type ScreenStackAction =
  | { type: 'SET_ROOT'; root: RootView; clearOverlay?: boolean }
  | {
      type: 'OPEN_WORKBENCH';
      id: WorkbenchId;
      tab?: string;
      returnFocusKey?: string;
      params?: Record<string, string>;
    }
  | {
      type: 'SWITCH_WORKBENCH_TAB';
      tab: string;
      params?: Record<string, string>;
    }
  | { type: 'CLOSE_WORKBENCH' }
  | {
      type: 'OPEN_SUBSHEET';
      id: string;
      title?: string;
      payload?: unknown;
      returnFocusKey?: string;
    }
  | { type: 'CLOSE_SUBSHEET' }
  | { type: 'POP_TOP' };

export const DEFAULT_WORKBENCH_TABS: Readonly<Record<WorkbenchId, string>> = {
  atlas: 'campaign',
  armory: 'hero',
  academy: 'memory',
  hall: 'classroom',
  chronicle: 'story',
  system: 'language',
};

export function createInitialScreenStackState(
  root: RootView = 'landing'
): ScreenStackState {
  return {
    root,
    activeWorkbench: null,
    subSheet: null,
  };
}

export function screenStackReducer(
  state: ScreenStackState,
  action: ScreenStackAction
): ScreenStackState {
  switch (action.type) {
    case 'SET_ROOT': {
      const clearOverlay = action.clearOverlay !== false;
      if (
        state.root === action.root &&
        (!clearOverlay || (state.activeWorkbench === null && state.subSheet === null))
      ) {
        return state;
      }
      return {
        root: action.root,
        activeWorkbench: clearOverlay ? null : state.activeWorkbench,
        subSheet: clearOverlay ? null : state.subSheet,
      };
    }

    case 'OPEN_WORKBENCH': {
      const nextTab = action.tab?.trim() || DEFAULT_WORKBENCH_TABS[action.id];
      const returnFocusKey =
        action.returnFocusKey ??
        (state.activeWorkbench?.id === action.id
          ? state.activeWorkbench.returnFocusKey
          : undefined);
      return {
        ...state,
        activeWorkbench: {
          id: action.id,
          tab: nextTab,
          ...(returnFocusKey ? { returnFocusKey } : {}),
          ...(action.params ? { params: { ...action.params } } : {}),
        },
        // Always clear any stale Layer-3 subSheet when switching/opening a workbench
        subSheet: null,
      };
    }

    case 'SWITCH_WORKBENCH_TAB': {
      if (!state.activeWorkbench) {
        return state;
      }
      const nextTab = action.tab.trim();
      if (!nextTab) {
        return state;
      }
      return {
        ...state,
        activeWorkbench: {
          ...state.activeWorkbench,
          tab: nextTab,
          params: action.params ? { ...action.params } : undefined,
        },
        subSheet: null,
      };
    }

    case 'CLOSE_WORKBENCH': {
      if (state.activeWorkbench === null && state.subSheet === null) {
        return state;
      }
      return {
        ...state,
        activeWorkbench: null,
        subSheet: null,
      };
    }

    case 'OPEN_SUBSHEET': {
      // Strictly replace any active subSheet — never stack two subSheets.
      return {
        ...state,
        subSheet: {
          id: action.id,
          ...(action.title !== undefined ? { title: action.title } : {}),
          ...(action.payload !== undefined ? { payload: action.payload } : {}),
          ...(action.returnFocusKey
            ? { returnFocusKey: action.returnFocusKey }
            : {}),
        },
      };
    }

    case 'CLOSE_SUBSHEET': {
      if (state.subSheet === null) {
        return state;
      }
      return {
        ...state,
        subSheet: null,
      };
    }

    case 'POP_TOP': {
      if (state.subSheet !== null) {
        return {
          ...state,
          subSheet: null,
        };
      }
      if (state.activeWorkbench !== null) {
        return {
          ...state,
          activeWorkbench: null,
        };
      }
      return state;
    }

    default:
      return state;
  }
}

export function getStackDepth(state: ScreenStackState): 1 | 2 | 3 {
  if (state.subSheet !== null) return 3;
  if (state.activeWorkbench !== null) return 2;
  return 1;
}

export function isRootInert(state: ScreenStackState): boolean {
  return state.activeWorkbench !== null || state.subSheet !== null;
}

export function isWorkbenchInert(state: ScreenStackState): boolean {
  return state.subSheet !== null;
}
