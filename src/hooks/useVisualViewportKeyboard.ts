import { useEffect, useState } from 'react';

export interface VisualViewportKeyboardState {
  isKeyboardOpen: boolean;
  keyboardHeight: number;
  visibleHeight: number;
  viewportWidth: number;
  viewportHeight: number;
}

function readViewportState(): VisualViewportKeyboardState {
  if (typeof window === 'undefined') {
    return {
      isKeyboardOpen: false,
      keyboardHeight: 0,
      visibleHeight: 720,
      viewportWidth: 1280,
      viewportHeight: 720,
    };
  }

  const winW = window.innerWidth || 1280;
  const winH = window.innerHeight || 720;
  const vv = window.visualViewport;

  if (!vv) {
    return {
      isKeyboardOpen: false,
      keyboardHeight: 0,
      visibleHeight: Math.round(winH),
      viewportWidth: Math.round(winW),
      viewportHeight: Math.round(winH),
    };
  }

  const isUnzoomed = Math.abs((vv.scale ?? 1) - 1) < 0.01;
  const keyboardHeight = isUnzoomed
    ? Math.max(0, Math.round(winH - vv.height - vv.offsetTop))
    : 0;
  const isKeyboardOpen = isUnzoomed && keyboardHeight > 120;

  return {
    isKeyboardOpen,
    keyboardHeight,
    visibleHeight: Math.round(vv.height),
    viewportWidth: Math.round(winW),
    viewportHeight: Math.round(winH),
  };
}

/**
 * Tracks mobile virtual keyboard open/height state via `window.visualViewport`.
 * Ignores pinch-to-zoom (`vv.scale !== 1`) and safely degrades in SSR/Vitest.
 */
export function useVisualViewportKeyboard(): VisualViewportKeyboardState {
  const [state, setState] = useState<VisualViewportKeyboardState>(() =>
    readViewportState()
  );

  useEffect(() => {
    if (typeof window === 'undefined') return;

    const update = () => {
      const next = readViewportState();
      setState((prev) =>
        prev.isKeyboardOpen === next.isKeyboardOpen &&
        prev.keyboardHeight === next.keyboardHeight &&
        prev.visibleHeight === next.visibleHeight &&
        prev.viewportWidth === next.viewportWidth &&
        prev.viewportHeight === next.viewportHeight
          ? prev
          : next
      );
    };

    update();
    window.addEventListener('resize', update);

    const vv = window.visualViewport;
    if (vv) {
      vv.addEventListener('resize', update);
      vv.addEventListener('scroll', update);
    }

    return () => {
      window.removeEventListener('resize', update);
      if (vv) {
        vv.removeEventListener('resize', update);
        vv.removeEventListener('scroll', update);
      }
    };
  }, []);

  return state;
}
