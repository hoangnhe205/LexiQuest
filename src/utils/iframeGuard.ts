/**
 * itch.io iframe Guards & Safe Fullscreen Helper (Wave 40)
 * Addresses cross-origin iframe keyboard focus, parent-page scroll trapping,
 * autoplay audio unlock on first gesture, iframe detection, and non-reparenting fullscreen.
 */

import { isTypingTarget } from './battleHotkeys';

const GAME_SCROLL_KEYS = new Set([
  ' ',
  'Spacebar',
  'ArrowUp',
  'ArrowDown',
  'ArrowLeft',
  'ArrowRight',
]);

export interface MinimalKeyEvent {
  key?: string;
  code?: string;
  target?: EventTarget | null;
  preventDefault?: () => void;
  stopPropagation?: () => void;
}

export interface MinimalEventTarget {
  addEventListener: (
    type: string,
    listener: (event: unknown) => void,
    options?: boolean | AddEventListenerOptions
  ) => void;
  removeEventListener: (
    type: string,
    listener: (event: unknown) => void,
    options?: boolean | EventListenerOptions
  ) => void;
}

export interface MinimalWindowTarget extends MinimalEventTarget {
  focus?: () => void;
}

export interface MinimalDocumentTarget extends MinimalEventTarget {}

export interface InstallIframeGuardsOptions {
  onUnlockAudio?: () => void;
  targetWindow?: MinimalWindowTarget | null;
  targetDocument?: MinimalDocumentTarget | null;
}

/**
 * Returns true for Space and Arrow keys ONLY when the user is not typing
 * inside INPUT, TEXTAREA, SELECT, or a contentEditable element.
 */
export function shouldPreventGameKeyScroll(event: {
  key?: string;
  code?: string;
  target?: EventTarget | null;
}): boolean {
  if (!event || typeof event !== 'object') return false;
  if (isTypingTarget(event.target ?? null)) {
    return false;
  }
  if (event.code === 'Space') {
    return true;
  }
  if (typeof event.key === 'string' && GAME_SCROLL_KEYS.has(event.key)) {
    return true;
  }
  return false;
}

/**
 * Safely checks whether the app is executing inside an iframe (including cross-origin itch.io).
 */
export function isRunningInIframe(
  win?: Pick<Window, 'self' | 'top'> | null
): boolean {
  const target =
    win !== undefined
      ? win
      : typeof window !== 'undefined'
        ? window
        : null;
  if (!target) return false;
  try {
    return target.self !== target.top;
  } catch {
    return true;
  }
}

type FullscreenDoc = Document & {
  webkitFullscreenElement?: Element | null;
  webkitExitFullscreen?: () => Promise<void> | void;
};

type FullscreenEl = HTMLElement & {
  webkitRequestFullscreen?: () => Promise<void> | void;
};

/**
 * Toggles fullscreen directly on `targetEl ?? document.documentElement` without
 * re-parenting DOM nodes. Returns safely on iOS Safari / restricted iframes.
 */
export async function toggleSafeFullscreen(
  targetEl?: HTMLElement | null
): Promise<{ ok: boolean; active: boolean; fallbackUsed: boolean }> {
  if (typeof document === 'undefined') {
    return { ok: false, active: false, fallbackUsed: true };
  }

  const doc = document as FullscreenDoc;
  const el = (targetEl ?? doc.documentElement) as FullscreenEl | null;
  const isActive = () =>
    Boolean(doc.fullscreenElement || doc.webkitFullscreenElement);

  try {
    if (isActive()) {
      if (typeof doc.exitFullscreen === 'function') {
        await doc.exitFullscreen();
        return { ok: true, active: isActive(), fallbackUsed: false };
      }
      if (typeof doc.webkitExitFullscreen === 'function') {
        await doc.webkitExitFullscreen();
        return { ok: true, active: isActive(), fallbackUsed: true };
      }
      return { ok: false, active: isActive(), fallbackUsed: true };
    }

    if (el && typeof el.requestFullscreen === 'function') {
      await el.requestFullscreen();
      return { ok: true, active: isActive(), fallbackUsed: false };
    }
    if (el && typeof el.webkitRequestFullscreen === 'function') {
      await el.webkitRequestFullscreen();
      return { ok: true, active: isActive(), fallbackUsed: true };
    }
    return { ok: false, active: isActive(), fallbackUsed: true };
  } catch {
    return { ok: false, active: isActive(), fallbackUsed: true };
  }
}

/**
 * Installs iframe-friendly focus, scroll-prevention, and one-shot audio unlock guards.
 * - Uses bubble-phase keydown with `preventDefault` + `stopPropagation` (NOT capture phase,
 *   NOT `stopImmediatePropagation`) so React handlers and `useBattleHotkeys` keep working.
 * - Fires `onUnlockAudio()` at most once across pointerdown / touchend / keydown.
 */
export function installIframeGuards(
  options: InstallIframeGuardsOptions = {}
): () => void {
  const win: MinimalWindowTarget | null =
    options.targetWindow !== undefined
      ? options.targetWindow
      : typeof window !== 'undefined'
        ? (window as unknown as MinimalWindowTarget)
        : null;
  const doc: MinimalDocumentTarget | null =
    options.targetDocument !== undefined
      ? options.targetDocument
      : typeof document !== 'undefined'
        ? (document as unknown as MinimalDocumentTarget)
        : null;

  if (!win && !doc) {
    return () => {};
  }

  let audioUnlocked = false;
  const unlockEvents = ['pointerdown', 'touchend', 'keydown'] as const;

  const removeUnlockListeners = () => {
    if (!win) return;
    for (const evt of unlockEvents) {
      win.removeEventListener(evt, handleFirstGesture, { capture: true });
    }
  };

  function handleFirstGesture() {
    if (audioUnlocked) return;
    audioUnlocked = true;
    removeUnlockListeners();
    try {
      options.onUnlockAudio?.();
    } catch {
      // Never break user interaction on audio unlock failure
    }
  }

  const handleMouseDown = () => {
    try {
      win?.focus?.();
    } catch {
      // Ignore cross-origin focus restrictions
    }
  };

  const handleKeyDown = (rawEvent: unknown) => {
    const e = rawEvent as MinimalKeyEvent;
    if (shouldPreventGameKeyScroll(e)) {
      e.preventDefault?.();
      e.stopPropagation?.();
    }
  };

  doc?.addEventListener('mousedown', handleMouseDown, { capture: true });
  win?.addEventListener('keydown', handleKeyDown);
  if (win && typeof options.onUnlockAudio === 'function') {
    for (const evt of unlockEvents) {
      win.addEventListener(evt, handleFirstGesture, { capture: true, once: true });
    }
  }

  return () => {
    doc?.removeEventListener('mousedown', handleMouseDown, { capture: true });
    win?.removeEventListener('keydown', handleKeyDown);
    removeUnlockListeners();
  };
}
