import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useReducer,
  useRef,
} from 'react';
import {
  createInitialScreenStackState,
  getStackDepth,
  isRootInert,
  isWorkbenchInert,
  screenStackReducer,
  type RootView,
  type ScreenStackAction,
  type ScreenStackState,
  type WorkbenchId,
} from '../utils/screenStack';

export interface ScreenStackContextValue {
  state: ScreenStackState;
  dispatch: React.Dispatch<ScreenStackAction>;
  depth: 1 | 2 | 3;
  rootInert: boolean;
  workbenchInert: boolean;
  setRoot: (root: RootView, clearOverlay?: boolean) => void;
  openWorkbench: (
    id: WorkbenchId,
    options?: {
      tab?: string;
      returnFocusKey?: string;
      params?: Record<string, string>;
    }
  ) => void;
  switchWorkbenchTab: (tab: string, params?: Record<string, string>) => void;
  closeWorkbench: () => void;
  openSubSheet: (
    id: string,
    options?: { title?: string; payload?: unknown; returnFocusKey?: string }
  ) => void;
  closeSubSheet: () => void;
  popTop: () => void;
}

const ScreenStackContext = createContext<ScreenStackContextValue | null>(null);

function resolveFocusKeyFromElement(el: Element | null): string | undefined {
  if (!el || typeof el.closest !== 'function') return undefined;
  const host = el.closest('[data-focus-key]');
  if (!host) return undefined;
  const key = host.getAttribute('data-focus-key');
  return key && key.trim().length > 0 ? key.trim() : undefined;
}

function focusByKey(key?: string): void {
  if (!key || typeof document === 'undefined') return;
  const target = document.querySelector<HTMLElement>(
    `[data-focus-key="${key.replace(/"/g, '\\"')}"]`
  );
  if (target && typeof target.focus === 'function') {
    target.focus({ preventScroll: true });
  }
}

export interface ScreenStackProviderProps {
  initialRoot?: RootView;
  /** Optional guard returning false while mandatory cutscenes/ceremonies block Escape. */
  canPopOnEscape?: () => boolean;
  children: React.ReactNode;
}

export const ScreenStackProvider: React.FC<ScreenStackProviderProps> = ({
  initialRoot = 'landing',
  canPopOnEscape,
  children,
}) => {
  const [state, dispatch] = useReducer(
    screenStackReducer,
    initialRoot,
    createInitialScreenStackState
  );

  const stateRef = useRef(state);
  stateRef.current = state;

  const canPopRef = useRef(canPopOnEscape);
  canPopRef.current = canPopOnEscape;

  const isComposingRef = useRef(false);
  const prevSubSheetRef = useRef(state.subSheet);
  const prevWorkbenchRef = useRef(state.activeWorkbench);

  // Track IME composition globally so Escape never cancels active Vietnamese/CJK input composition
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const onCompositionStart = () => {
      isComposingRef.current = true;
    };
    const onCompositionEnd = () => {
      isComposingRef.current = false;
    };
    window.addEventListener('compositionstart', onCompositionStart, true);
    window.addEventListener('compositionend', onCompositionEnd, true);
    return () => {
      window.removeEventListener('compositionstart', onCompositionStart, true);
      window.removeEventListener('compositionend', onCompositionEnd, true);
    };
  }, []);

  // Capture-phase Escape handler: strictly pops ONE layer and stops embedded modal listeners from double-popping
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      if (event.isComposing || event.keyCode === 229 || isComposingRef.current) {
        return;
      }
      if (canPopRef.current && !canPopRef.current()) {
        return;
      }
      const current = stateRef.current;
      if (current.subSheet !== null || current.activeWorkbench !== null) {
        event.preventDefault();
        event.stopPropagation();
        dispatch({ type: 'POP_TOP' });
      }
    };
    window.addEventListener('keydown', handleKeyDown, true);
    return () => window.removeEventListener('keydown', handleKeyDown, true);
  }, []);

  // Auto-restore focus using data-focus-key when closing top layer
  useEffect(() => {
    const prevSub = prevSubSheetRef.current;
    const prevWb = prevWorkbenchRef.current;
    prevSubSheetRef.current = state.subSheet;
    prevWorkbenchRef.current = state.activeWorkbench;

    if (prevSub && !state.subSheet && state.activeWorkbench) {
      const key = prevSub.returnFocusKey;
      if (key) {
        requestAnimationFrame(() => focusByKey(key));
      }
      return;
    }

    if (prevWb && !state.activeWorkbench) {
      const key = prevSub?.returnFocusKey ?? prevWb.returnFocusKey;
      if (key) {
        requestAnimationFrame(() => focusByKey(key));
      }
    }
  }, [state.subSheet, state.activeWorkbench]);

  const setRoot = useCallback((root: RootView, clearOverlay = true) => {
    dispatch({ type: 'SET_ROOT', root, clearOverlay });
  }, []);

  const openWorkbench = useCallback(
    (
      id: WorkbenchId,
      options?: {
        tab?: string;
        returnFocusKey?: string;
        params?: Record<string, string>;
      }
    ) => {
      const fallbackKey =
        options?.returnFocusKey ??
        (typeof document !== 'undefined'
          ? resolveFocusKeyFromElement(document.activeElement)
          : undefined);
      dispatch({
        type: 'OPEN_WORKBENCH',
        id,
        tab: options?.tab,
        returnFocusKey: fallbackKey,
        params: options?.params,
      });
    },
    []
  );

  const switchWorkbenchTab = useCallback(
    (tab: string, params?: Record<string, string>) => {
      dispatch({ type: 'SWITCH_WORKBENCH_TAB', tab, params });
    },
    []
  );

  const closeWorkbench = useCallback(() => {
    dispatch({ type: 'CLOSE_WORKBENCH' });
  }, []);

  const openSubSheet = useCallback(
    (
      id: string,
      options?: { title?: string; payload?: unknown; returnFocusKey?: string }
    ) => {
      const fallbackKey =
        options?.returnFocusKey ??
        (typeof document !== 'undefined'
          ? resolveFocusKeyFromElement(document.activeElement)
          : undefined);
      dispatch({
        type: 'OPEN_SUBSHEET',
        id,
        title: options?.title,
        payload: options?.payload,
        returnFocusKey: fallbackKey,
      });
    },
    []
  );

  const closeSubSheet = useCallback(() => {
    dispatch({ type: 'CLOSE_SUBSHEET' });
  }, []);

  const popTop = useCallback(() => {
    dispatch({ type: 'POP_TOP' });
  }, []);

  const value = useMemo<ScreenStackContextValue>(
    () => ({
      state,
      dispatch,
      depth: getStackDepth(state),
      rootInert: isRootInert(state),
      workbenchInert: isWorkbenchInert(state),
      setRoot,
      openWorkbench,
      switchWorkbenchTab,
      closeWorkbench,
      openSubSheet,
      closeSubSheet,
      popTop,
    }),
    [
      state,
      setRoot,
      openWorkbench,
      switchWorkbenchTab,
      closeWorkbench,
      openSubSheet,
      closeSubSheet,
      popTop,
    ]
  );

  return (
    <ScreenStackContext.Provider value={value}>
      {children}
    </ScreenStackContext.Provider>
  );
};

export function useScreenStack(): ScreenStackContextValue {
  const ctx = useContext(ScreenStackContext);
  if (!ctx) {
    throw new Error('useScreenStack must be used within a ScreenStackProvider.');
  }
  return ctx;
}

export function useOptionalScreenStack(): ScreenStackContextValue | null {
  return useContext(ScreenStackContext);
}

/**
 * React 18/19-safe helper that applies the native `inert` property + attribute cleanly via ref.
 */
export function useInertRef<T extends HTMLElement = HTMLDivElement>(
  isInert: boolean
): React.RefObject<T | null> {
  const ref = useRef<T | null>(null);

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    if ('inert' in el) {
      (el as HTMLElement & { inert: boolean }).inert = isInert;
    }
    if (isInert) {
      el.setAttribute('inert', '');
    } else {
      el.removeAttribute('inert');
    }
  }, [isInert]);

  return ref;
}
