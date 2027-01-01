/**
 * XAG Accessibility Preferences Persistence & Document Attribute Applier (Wave 42)
 * - Synced in `desktopRuntime.ts` save bundle via `lexiquest_a11y_prefs_v1`.
 * - Pure helpers accept injectable storage/document for deterministic unit tests.
 */

export const A11Y_PREFS_STORAGE_KEY = 'lexiquest_a11y_prefs_v1';

export type A11yTextScale = '100' | '115' | '130';
export type A11yReducedMotion = 'system' | 'on' | 'off';

export interface A11yPreferences {
  textScale: A11yTextScale;
  highContrast: boolean;
  reducedMotion: A11yReducedMotion;
  highLegibilityFont: boolean;
}

export const DEFAULT_A11Y_PREFERENCES: A11yPreferences = {
  textScale: '100',
  highContrast: false,
  reducedMotion: 'system',
  highLegibilityFont: false,
};

export interface A11yStorageLike {
  getItem: (key: string) => string | null;
  setItem?: (key: string, value: string) => void;
}

export interface A11yRootElementLike {
  setAttribute: (name: string, value: string) => void;
  removeAttribute: (name: string) => void;
  style: {
    setProperty: (property: string, value: string) => void;
  };
}

export interface A11yDocumentLike {
  documentElement: A11yRootElementLike;
}

const TEXT_SCALE_MULTIPLIER: Record<A11yTextScale, string> = {
  '100': '1',
  '115': '1.15',
  '130': '1.3',
};

export function normalizeA11yPreferences(raw: unknown): A11yPreferences {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { ...DEFAULT_A11Y_PREFERENCES };
  }
  const obj = raw as Record<string, unknown>;
  const textScale: A11yTextScale =
    obj.textScale === '115' || obj.textScale === '130' || obj.textScale === '100'
      ? obj.textScale
      : '100';
  const reducedMotion: A11yReducedMotion =
    obj.reducedMotion === 'on' ||
    obj.reducedMotion === 'off' ||
    obj.reducedMotion === 'system'
      ? obj.reducedMotion
      : 'system';

  return {
    textScale,
    highContrast: obj.highContrast === true,
    reducedMotion,
    highLegibilityFont: obj.highLegibilityFont === true,
  };
}

export function resolveEffectiveReducedMotion(
  pref: A11yReducedMotion,
  systemPrefersReduced?: boolean
): boolean {
  if (pref === 'on') return true;
  if (pref === 'off') return false;
  if (typeof systemPrefersReduced === 'boolean') {
    return systemPrefersReduced;
  }
  try {
    if (
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function'
    ) {
      return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    }
  } catch {
    return false;
  }
  return false;
}

function resolveDefaultStorage(
  storage?: A11yStorageLike | null
): A11yStorageLike | null {
  if (storage !== undefined) return storage;
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage;
    }
  } catch {
    return null;
  }
  return null;
}

export function loadA11yPreferences(
  storage?: A11yStorageLike | null
): A11yPreferences {
  const target = resolveDefaultStorage(storage);
  if (!target) {
    return { ...DEFAULT_A11Y_PREFERENCES };
  }
  try {
    const raw = target.getItem(A11Y_PREFS_STORAGE_KEY);
    if (!raw) {
      return { ...DEFAULT_A11Y_PREFERENCES };
    }
    return normalizeA11yPreferences(JSON.parse(raw));
  } catch {
    return { ...DEFAULT_A11Y_PREFERENCES };
  }
}

export function saveA11yPreferences(
  prefs: A11yPreferences,
  storage?: A11yStorageLike | null
): A11yPreferences {
  const normalized = normalizeA11yPreferences(prefs);
  const target = resolveDefaultStorage(storage);
  if (target && typeof target.setItem === 'function') {
    try {
      target.setItem(A11Y_PREFS_STORAGE_KEY, JSON.stringify(normalized));
    } catch {
      // Ignore quota/storage errors cleanly.
    }
  }
  return normalized;
}

export function applyA11yPreferencesToDocument(
  prefs: A11yPreferences,
  doc?: A11yDocumentLike | null,
  systemPrefersReduced?: boolean
): void {
  const targetDoc =
    doc !== undefined
      ? doc
      : typeof document !== 'undefined'
        ? document
        : null;
  if (!targetDoc || !targetDoc.documentElement) {
    return;
  }

  const normalized = normalizeA11yPreferences(prefs);
  const root = targetDoc.documentElement;

  root.style.setProperty(
    '--lq-text-scale',
    TEXT_SCALE_MULTIPLIER[normalized.textScale]
  );
  root.setAttribute('data-text-scale', normalized.textScale);

  if (normalized.highContrast) {
    root.setAttribute('data-high-contrast', 'true');
  } else {
    root.removeAttribute('data-high-contrast');
  }

  if (resolveEffectiveReducedMotion(normalized.reducedMotion, systemPrefersReduced)) {
    root.setAttribute('data-reduced-motion', 'true');
  } else {
    root.removeAttribute('data-reduced-motion');
  }

  if (normalized.highLegibilityFont) {
    root.setAttribute('data-high-legibility', 'true');
  } else {
    root.removeAttribute('data-high-legibility');
  }
}
