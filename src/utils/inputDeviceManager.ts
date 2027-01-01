/**
 * Input Device Manager, VID/PID Glyph Detection & Steam Input Anti-Flicker (Wave 41)
 * - Pure deterministic helpers + safe localStorage persistence & PubSub.
 * - Syncs with desktopRuntime save bundle via `lexiquest_input_prefs_v1`.
 */

export const INPUT_PREFS_STORAGE_KEY = 'lexiquest_input_prefs_v1';

export type GlyphFamily = 'xbox' | 'playstation' | 'nintendo';
export type GlyphOverride = 'auto' | GlyphFamily;
export type InputModality = 'kbm' | 'gamepad' | 'touch';
export type InputModalityEventType =
  | 'gamepad_button'
  | 'keyboard'
  | 'mouse_click'
  | 'mouse_move'
  | 'touch';

export type ActionGlyphId =
  | 'CONFIRM'
  | 'CANCEL'
  | 'TAB_PREV'
  | 'TAB_NEXT'
  | 'LIVE_MANA'
  | 'STANCE'
  | 'QUICK_TRAVEL'
  | 'OPT_1'
  | 'OPT_2'
  | 'OPT_3'
  | 'OPT_4';

export interface InputPreferences {
  glyphOverride: GlyphOverride;
  swapNintendoConfirmCancel: boolean;
}

export const DEFAULT_INPUT_PREFERENCES: InputPreferences = {
  glyphOverride: 'auto',
  swapNintendoConfirmCancel: false,
};

/**
 * Detects gamepad button glyph family from W3C `gamepad.id` string (VID/PID & model keywords).
 * Falls back safely to `'xbox'` when ID is missing or masked (e.g., Safari).
 */
export function detectGamepadGlyphFamily(gamepadId?: string | null): GlyphFamily {
  if (!gamepadId || typeof gamepadId !== 'string') {
    return 'xbox';
  }
  const id = gamepadId.toLowerCase();

  // Sony / PlayStation: VID 054c, DualSense/Edge (0ce6, 0df2), DualShock 4 (05c4, 09cc)
  if (
    /\b0?54c\b/.test(id) ||
    /vendor[:\s_-]*0?54c/.test(id) ||
    /\b0?(?:ce6|df2|5c4|9cc)\b/.test(id) ||
    /playstation|dualshock|dualsense|\bps4\b|\bps5\b|\bsony\b/.test(id)
  ) {
    return 'playstation';
  }

  // Nintendo: VID 057e, Switch Pro (2009), Joy-Con (2006, 2007)
  if (
    /\b0?57e\b/.test(id) ||
    /vendor[:\s_-]*0?57e/.test(id) ||
    /\b(?:2009|2006|2007)\b/.test(id) ||
    /nintendo|switch|joy-con|joycon|pro controller/.test(id)
  ) {
    return 'nintendo';
  }

  // Microsoft / Xbox: VID 045e or xbox/xinput
  if (
    /\b0?45e\b/.test(id) ||
    /vendor[:\s_-]*0?45e/.test(id) ||
    /xbox|xinput/.test(id)
  ) {
    return 'xbox';
  }

  return 'xbox';
}

/**
 * Resolves the active glyph family, prioritizing manual override over auto VID/PID detection.
 * Crucial for Safari where `gamepad.id` masks VID/PID behind generic labels.
 */
export function resolveGlyphFamily(
  gamepadId: string | null | undefined,
  override: GlyphOverride = 'auto'
): GlyphFamily {
  if (override === 'xbox' || override === 'playstation' || override === 'nintendo') {
    return override;
  }
  return detectGamepadGlyphFamily(gamepadId);
}

/**
 * Anti-flicker input modality resolver (Steam Input rule):
 * - `'gamepad_button'` (real button/analog rising edge) -> `'gamepad'`
 * - `'keyboard'` or `'mouse_click'` -> `'kbm'`
 * - `'touch'` -> `'touch'`
 * - `'mouse_move'` -> STRICTLY preserves `current` (no HUD flicker from desk nudge)
 */
export function resolveNextInputModality(
  current: InputModality,
  eventType: InputModalityEventType
): InputModality {
  switch (eventType) {
    case 'gamepad_button':
      return 'gamepad';
    case 'keyboard':
    case 'mouse_click':
      return 'kbm';
    case 'touch':
      return 'touch';
    case 'mouse_move':
    default:
      return current;
  }
}

export interface GetActionGlyphOptions {
  modality: InputModality;
  glyphFamily: GlyphFamily;
  swapNintendoConfirmCancel?: boolean;
}

const KBM_GLYPHS: Readonly<Record<ActionGlyphId, string>> = {
  CONFIRM: 'Enter',
  CANCEL: 'Esc',
  TAB_PREV: '[',
  TAB_NEXT: ']',
  LIVE_MANA: 'F',
  STANCE: 'Tab',
  QUICK_TRAVEL: 'M',
  OPT_1: '1',
  OPT_2: '2',
  OPT_3: '3',
  OPT_4: '4',
};

const XBOX_GLYPHS: Readonly<Record<ActionGlyphId, string>> = {
  CONFIRM: 'A',
  CANCEL: 'B',
  TAB_PREV: 'LB',
  TAB_NEXT: 'RB',
  LIVE_MANA: 'LT',
  STANCE: 'View',
  QUICK_TRAVEL: 'View',
  OPT_1: 'A',
  OPT_2: 'B',
  OPT_3: 'X',
  OPT_4: 'Y',
};

const PLAYSTATION_GLYPHS: Readonly<Record<ActionGlyphId, string>> = {
  CONFIRM: '✕',
  CANCEL: '○',
  TAB_PREV: 'L1',
  TAB_NEXT: 'R1',
  LIVE_MANA: 'L2',
  STANCE: 'Share',
  QUICK_TRAVEL: 'Share',
  OPT_1: '✕',
  OPT_2: '○',
  OPT_3: '□',
  OPT_4: '△',
};

const NINTENDO_GLYPHS_DEFAULT: Readonly<Record<ActionGlyphId, string>> = {
  CONFIRM: 'B',
  CANCEL: 'A',
  TAB_PREV: 'L',
  TAB_NEXT: 'R',
  LIVE_MANA: 'ZL',
  STANCE: '-',
  QUICK_TRAVEL: '-',
  OPT_1: 'B',
  OPT_2: 'A',
  OPT_3: 'Y',
  OPT_4: 'X',
};

const NINTENDO_GLYPHS_SWAPPED: Readonly<Record<ActionGlyphId, string>> = {
  CONFIRM: 'A',
  CANCEL: 'B',
  TAB_PREV: 'L',
  TAB_NEXT: 'R',
  LIVE_MANA: 'ZL',
  STANCE: '-',
  QUICK_TRAVEL: '-',
  OPT_1: 'A',
  OPT_2: 'B',
  OPT_3: 'Y',
  OPT_4: 'X',
};

/**
 * Returns the concise button glyph string for the requested action and active input device.
 * Automatically swaps B0/B1 labels when `swapNintendoConfirmCancel` is enabled on Nintendo.
 */
export function getActionGlyph(
  action: ActionGlyphId,
  options: GetActionGlyphOptions
): string {
  if (options.modality !== 'gamepad') {
    return KBM_GLYPHS[action];
  }
  switch (options.glyphFamily) {
    case 'playstation':
      return PLAYSTATION_GLYPHS[action];
    case 'nintendo':
      return options.swapNintendoConfirmCancel
        ? NINTENDO_GLYPHS_SWAPPED[action]
        : NINTENDO_GLYPHS_DEFAULT[action];
    case 'xbox':
    default:
      return XBOX_GLYPHS[action];
  }
}

export function normalizeInputPreferences(raw: unknown): InputPreferences {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { ...DEFAULT_INPUT_PREFERENCES };
  }
  const obj = raw as Record<string, unknown>;
  const glyphOverride: GlyphOverride =
    obj.glyphOverride === 'auto' ||
    obj.glyphOverride === 'xbox' ||
    obj.glyphOverride === 'playstation' ||
    obj.glyphOverride === 'nintendo'
      ? obj.glyphOverride
      : 'auto';
  const swapNintendoConfirmCancel =
    typeof obj.swapNintendoConfirmCancel === 'boolean'
      ? obj.swapNintendoConfirmCancel
      : false;
  return {
    glyphOverride,
    swapNintendoConfirmCancel,
  };
}

type InputPrefsListener = (prefs: InputPreferences) => void;
const listeners = new Set<InputPrefsListener>();

export function loadInputPreferences(storage?: Pick<Storage, 'getItem'> | null): InputPreferences {
  const target =
    storage !== undefined
      ? storage
      : typeof window !== 'undefined' && window.localStorage
        ? window.localStorage
        : typeof localStorage !== 'undefined'
          ? localStorage
          : null;

  if (!target || typeof target.getItem !== 'function') {
    return { ...DEFAULT_INPUT_PREFERENCES };
  }

  try {
    const raw = target.getItem(INPUT_PREFS_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_INPUT_PREFERENCES };
    return normalizeInputPreferences(JSON.parse(raw));
  } catch {
    return { ...DEFAULT_INPUT_PREFERENCES };
  }
}

export function saveInputPreferences(
  prefs: InputPreferences,
  storage?: Pick<Storage, 'setItem'> | null
): InputPreferences {
  const normalized = normalizeInputPreferences(prefs);
  const target =
    storage !== undefined
      ? storage
      : typeof window !== 'undefined' && window.localStorage
        ? window.localStorage
        : typeof localStorage !== 'undefined'
          ? localStorage
          : null;

  if (target && typeof target.setItem === 'function') {
    try {
      target.setItem(INPUT_PREFS_STORAGE_KEY, JSON.stringify(normalized));
    } catch {
      // Ignore quota or sandboxed storage errors
    }
  }

  for (const listener of listeners) {
    try {
      listener(normalized);
    } catch {
      // Keep notifying remaining listeners
    }
  }

  return normalized;
}

export function updateInputPreferences(
  patch: Partial<InputPreferences>
): InputPreferences {
  const current = loadInputPreferences();
  return saveInputPreferences({ ...current, ...patch });
}

export function subscribeInputPreferences(listener: InputPrefsListener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
