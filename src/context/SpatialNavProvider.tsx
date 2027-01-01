import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  getCurrentFocusKey,
  init as initSpatialNav,
  navigateByDirection,
} from '@noriginmedia/norigin-spatial-navigation';
import {
  getActionGlyph,
  loadInputPreferences,
  resolveGlyphFamily,
  resolveNextInputModality,
  subscribeInputPreferences,
  updateInputPreferences,
  type ActionGlyphId,
  type GlyphFamily,
  type GlyphOverride,
  type InputModality,
  type InputPreferences,
} from '../utils/inputDeviceManager';
import {
  startGamepadPolling,
  type GamepadAction,
} from '../utils/gamepadController';
import { getWorkbenchDef } from '../utils/workbenchCatalog';
import { playClick } from '../utils/sfx8bit';
import { useOptionalScreenStack } from './ScreenStackContext';

export type GamepadInterceptorHandler = (action: GamepadAction) => boolean;

export interface InputModalityContextValue {
  modality: InputModality;
  glyphFamily: GlyphFamily;
  glyphOverride: GlyphOverride;
  swapNintendoConfirmCancel: boolean;
  isGamepadConnected: boolean;
  gamepadName: string | null;
  getGlyph: (action: ActionGlyphId) => string;
  setGlyphOverride: (override: GlyphOverride) => void;
  setSwapNintendoConfirmCancel: (swap: boolean) => void;
  registerInterceptor: (id: string, handler: GamepadInterceptorHandler) => () => void;
}

const InputModalityContext = createContext<InputModalityContextValue | null>(null);

let spatialNavInitialized = false;

function ensureSpatialNavInitialized(): void {
  if (spatialNavInitialized) return;
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  try {
    initSpatialNav({
      debug: false,
      visualDebug: false,
      throttle: 80,
      shouldFocusDOMNode: false,
      shouldUseNativeEvents: false,
    });
    spatialNavInitialized = true;
  } catch {
    // Gracefully skip on SSR/jsdom environments without full layout APIs
  }
}

function clickCurrentFocusedElement(): boolean {
  if (typeof document === 'undefined') return false;
  try {
    const key = getCurrentFocusKey();
    if (key && key !== 'SN:ROOT') {
      const escaped = key.replace(/"/g, '\\"');
      const byAttr = document.querySelector<HTMLElement>(
        `[data-focus-key="${escaped}"], [data-spatial-key="${escaped}"]`
      );
      if (byAttr && typeof byAttr.click === 'function') {
        byAttr.click();
        return true;
      }
    }
  } catch {
    // Fallback to document.activeElement
  }

  const active = document.activeElement as HTMLElement | null;
  if (active && active !== document.body && typeof active.click === 'function') {
    active.click();
    return true;
  }
  return false;
}

export interface SpatialNavProviderProps {
  children: React.ReactNode;
}

export const SpatialNavProvider: React.FC<SpatialNavProviderProps> = ({
  children,
}) => {
  const stack = useOptionalScreenStack();
  const stackRef = useRef(stack);
  stackRef.current = stack;

  const [prefs, setPrefs] = useState<InputPreferences>(() => loadInputPreferences());
  const prefsRef = useRef(prefs);
  prefsRef.current = prefs;

  const [modality, setModality] = useState<InputModality>('kbm');
  const [isGamepadConnected, setIsGamepadConnected] = useState(false);
  const [gamepadName, setGamepadName] = useState<string | null>(null);

  const interceptorsRef = useRef<Array<{ id: string; handler: GamepadInterceptorHandler }>>([]);

  useEffect(() => {
    ensureSpatialNavInitialized();
  }, []);

  useEffect(() => {
    return subscribeInputPreferences((next) => {
      setPrefs(next);
    });
  }, []);

  // Keep DOM attribute synced for XAG 113 multi-signal focus styling
  useEffect(() => {
    if (typeof document === 'undefined') return;
    document.documentElement.dataset.inputModality = modality;
    if (modality === 'gamepad') {
      document.documentElement.dataset.navVisual = 'active';
    }
  }, [modality]);

  // Steam Input anti-flicker listeners (ignores mouse_move completely!)
  useEffect(() => {
    if (typeof window === 'undefined') return;

    const handleKeyDown = (event: KeyboardEvent) => {
      setModality((prev) => resolveNextInputModality(prev, 'keyboard'));
      if (
        event.key === 'Tab' ||
        event.key === 'ArrowUp' ||
        event.key === 'ArrowDown' ||
        event.key === 'ArrowLeft' ||
        event.key === 'ArrowRight'
      ) {
        document.documentElement.dataset.navVisual = 'active';
      }
    };

    const handlePointerDown = (event: PointerEvent) => {
      const nextEventType = event.pointerType === 'touch' ? 'touch' : 'mouse_click';
      setModality((prev) => resolveNextInputModality(prev, nextEventType));
      delete document.documentElement.dataset.navVisual;
    };

    const handleMouseMove = () => {
      setModality((prev) => resolveNextInputModality(prev, 'mouse_move'));
    };

    window.addEventListener('keydown', handleKeyDown, { passive: true, capture: true });
    window.addEventListener('pointerdown', handlePointerDown, { passive: true, capture: true });
    window.addEventListener('mousemove', handleMouseMove, { passive: true });
    return () => {
      window.removeEventListener('keydown', handleKeyDown, true);
      window.removeEventListener('pointerdown', handlePointerDown, true);
      window.removeEventListener('mousemove', handleMouseMove);
    };
  }, []);

  const registerInterceptor = useCallback(
    (id: string, handler: GamepadInterceptorHandler) => {
      interceptorsRef.current = [
        ...interceptorsRef.current.filter((item) => item.id !== id),
        { id, handler },
      ];
      return () => {
        interceptorsRef.current = interceptorsRef.current.filter(
          (item) => item.id !== id
        );
      };
    },
    []
  );

  // Centralized Gamepad Bridge -> Spatial Navigation & ScreenStack
  useEffect(() => {
    return startGamepadPolling({
      swapConfirmCancel: () => prefsRef.current.swapNintendoConfirmCancel,
      onAnyInput: (pad) => {
        setModality((prev) => resolveNextInputModality(prev, 'gamepad_button'));
        setIsGamepadConnected(true);
        setGamepadName(pad.id || 'Gamepad');
      },
      onConnectionChange: (info) => {
        setIsGamepadConnected(info.connected);
        setGamepadName(info.name);
      },
      onAction: (action) => {
        // 1. Give top-most specialized view interceptor first priority
        const list = interceptorsRef.current;
        for (let i = list.length - 1; i >= 0; i -= 1) {
          if (list[i].handler(action)) {
            return;
          }
        }

        const currentStack = stackRef.current;
        const inDirectBattle =
          currentStack?.state.root === 'battle' &&
          !currentStack.state.activeWorkbench &&
          !currentStack.state.subSheet;

        // 2. Let BattleArena own all combat actions when no overlay is open
        if (inDirectBattle) {
          return;
        }

        // 3. Global Spatial Nav + ScreenStack bridge
        switch (action) {
          case 'NAV_UP':
            try {
              void navigateByDirection('up');
            } catch {
              // ignore layout failures
            }
            return;
          case 'NAV_DOWN':
            try {
              void navigateByDirection('down');
            } catch {
              // ignore layout failures
            }
            return;
          case 'NAV_LEFT':
            try {
              void navigateByDirection('left');
            } catch {
              // ignore layout failures
            }
            return;
          case 'NAV_RIGHT':
            try {
              void navigateByDirection('right');
            } catch {
              // ignore layout failures
            }
            return;
          case 'OPTION_1':
          case 'CONFIRM':
            clickCurrentFocusedElement();
            return;
          case 'OPTION_2':
          case 'CANCEL':
            if (
              currentStack &&
              (currentStack.state.subSheet || currentStack.state.activeWorkbench)
            ) {
              playClick();
              currentStack.popTop();
            }
            return;
          case 'AUDIO_REPLAY':
          case 'TAB_PREV':
          case 'TOGGLE_READING':
          case 'TAB_NEXT': {
            if (
              !currentStack ||
              !currentStack.state.activeWorkbench ||
              currentStack.workbenchInert
            ) {
              return;
            }
            const wbDef = getWorkbenchDef(currentStack.state.activeWorkbench.id);
            const tabIds = wbDef.tabs.map((tab) => tab.id);
            if (tabIds.length <= 1) return;
            const idx = Math.max(0, tabIds.indexOf(currentStack.state.activeWorkbench.tab));
            const delta = action === 'TOGGLE_READING' || action === 'TAB_NEXT' ? 1 : -1;
            const nextIdx = (idx + delta + tabIds.length) % tabIds.length;
            const nextTab = tabIds[nextIdx];
            if (nextTab && nextTab !== currentStack.state.activeWorkbench.tab) {
              playClick();
              currentStack.switchWorkbenchTab(nextTab);
            }
            return;
          }
          case 'CYCLE_STANCE':
          case 'QUICK_TRAVEL':
            if (!currentStack) return;
            playClick();
            if (currentStack.state.subSheet?.id === 'quick_travel') {
              currentStack.closeSubSheet();
            } else {
              currentStack.openSubSheet('quick_travel');
            }
            return;
          default:
            return;
        }
      },
    });
  }, []);

  const glyphFamily = useMemo(
    () => resolveGlyphFamily(gamepadName, prefs.glyphOverride),
    [gamepadName, prefs.glyphOverride]
  );

  const getGlyph = useCallback(
    (action: ActionGlyphId) =>
      getActionGlyph(action, {
        modality,
        glyphFamily,
        swapNintendoConfirmCancel: prefs.swapNintendoConfirmCancel,
      }),
    [modality, glyphFamily, prefs.swapNintendoConfirmCancel]
  );

  const setGlyphOverride = useCallback((glyphOverride: GlyphOverride) => {
    updateInputPreferences({ glyphOverride });
  }, []);

  const setSwapNintendoConfirmCancel = useCallback((swap: boolean) => {
    updateInputPreferences({ swapNintendoConfirmCancel: swap });
  }, []);

  const value = useMemo<InputModalityContextValue>(
    () => ({
      modality,
      glyphFamily,
      glyphOverride: prefs.glyphOverride,
      swapNintendoConfirmCancel: prefs.swapNintendoConfirmCancel,
      isGamepadConnected,
      gamepadName,
      getGlyph,
      setGlyphOverride,
      setSwapNintendoConfirmCancel,
      registerInterceptor,
    }),
    [
      modality,
      glyphFamily,
      prefs.glyphOverride,
      prefs.swapNintendoConfirmCancel,
      isGamepadConnected,
      gamepadName,
      getGlyph,
      setGlyphOverride,
      setSwapNintendoConfirmCancel,
      registerInterceptor,
    ]
  );

  return (
    <InputModalityContext.Provider value={value}>
      {children}
    </InputModalityContext.Provider>
  );
};

export function useInputModality(): InputModalityContextValue {
  const ctx = useContext(InputModalityContext);
  if (!ctx) {
    throw new Error('useInputModality must be used within a SpatialNavProvider.');
  }
  return ctx;
}

export function useOptionalInputModality(): InputModalityContextValue | null {
  return useContext(InputModalityContext);
}

/**
 * Registers a scoped gamepad action interceptor that runs before global spatial navigation.
 * Returning `true` from `handler` consumes the action so global navigation does not also fire.
 */
export function useGamepadInterceptor(
  id: string,
  active: boolean,
  handler: GamepadInterceptorHandler
): void {
  const ctx = useOptionalInputModality();
  const handlerRef = useRef(handler);
  handlerRef.current = handler;

  useEffect(() => {
    if (!ctx || !active) return;
    return ctx.registerInterceptor(id, (action) => handlerRef.current(action));
  }, [ctx, id, active]);
}
