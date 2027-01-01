import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  DEFAULT_INPUT_PREFERENCES,
  INPUT_PREFS_STORAGE_KEY,
  detectGamepadGlyphFamily,
  getActionGlyph,
  loadInputPreferences,
  resolveGlyphFamily,
  resolveNextInputModality,
  saveInputPreferences,
} from '../inputDeviceManager';
import {
  diffGamepadSnapshot,
  readRightStickVector,
} from '../gamepadController';
import {
  exportHeroSaveBundle,
  parseAndValidateHeroSaveBundle,
} from '../desktopRuntime';
import {
  computeNextGridIndex,
  getRowIndexForItem,
  resolveGridColumnsForWidth,
} from '../virtualGridFocus';

function createMemoryStorage(): Storage {
  const store = new Map<string, string>();
  return {
    get length() {
      return store.size;
    },
    clear() {
      store.clear();
    },
    getItem(key: string) {
      return store.has(key) ? store.get(key)! : null;
    },
    key(index: number) {
      return Array.from(store.keys())[index] ?? null;
    },
    removeItem(key: string) {
      store.delete(key);
    },
    setItem(key: string, value: string) {
      store.set(key, String(value));
    },
  };
}

function makeButtons(pressedIndices: number[], total = 16): boolean[] {
  const arr = Array<boolean>(total).fill(false);
  for (const idx of pressedIndices) {
    arr[idx] = true;
  }
  return arr;
}

describe('Wave 41 — inputDeviceManager (VID/PID, anti-flicker, glyphs, persistence)', () => {
  beforeEach(() => {
    vi.stubGlobal('localStorage', createMemoryStorage());
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('1. detectGamepadGlyphFamily detects Sony PlayStation VID 054c and PIDs (DualSense/DS4)', () => {
    expect(detectGamepadGlyphFamily('DualSense Wireless Controller (STANDARD GAMEPAD Vendor: 054c Product: 0ce6)')).toBe('playstation');
    expect(detectGamepadGlyphFamily('Sony DualSense Edge (054c-0df2)')).toBe('playstation');
    expect(detectGamepadGlyphFamily('Wireless Controller (Vendor: 054c Product: 05c4)')).toBe('playstation');
    expect(detectGamepadGlyphFamily('DualShock 4 Controller 09cc')).toBe('playstation');
  });

  it('2. detectGamepadGlyphFamily detects Nintendo VID 057e (Switch Pro / Joy-Con)', () => {
    expect(detectGamepadGlyphFamily('Pro Controller (STANDARD GAMEPAD Vendor: 057e Product: 2009)')).toBe('nintendo');
    expect(detectGamepadGlyphFamily('Nintendo Switch Joy-Con (L) (057e-2006)')).toBe('nintendo');
    expect(detectGamepadGlyphFamily('Joy-Con (R) (Vendor: 057e Product: 2007)')).toBe('nintendo');
  });

  it('3. detectGamepadGlyphFamily detects Xbox VID 045e and falls back safely for Safari masked IDs', () => {
    expect(detectGamepadGlyphFamily('Xbox Wireless Controller (STANDARD GAMEPAD Vendor: 045e Product: 0b13)')).toBe('xbox');
    expect(detectGamepadGlyphFamily('XInput STANDARD GAMEPAD')).toBe('xbox');
    expect(detectGamepadGlyphFamily('Extended Gamepad')).toBe('xbox');
    expect(detectGamepadGlyphFamily('')).toBe('xbox');
    expect(detectGamepadGlyphFamily(null)).toBe('xbox');
  });

  it('4. resolveGlyphFamily prioritizes manual override over auto detection', () => {
    expect(resolveGlyphFamily('Extended Gamepad', 'playstation')).toBe('playstation');
    expect(resolveGlyphFamily('DualSense (054c:0ce6)', 'nintendo')).toBe('nintendo');
    expect(resolveGlyphFamily('Pro Controller (057e:2009)', 'auto')).toBe('nintendo');
  });

  it('5. resolveNextInputModality prevents Steam Input flicker on mouse_move', () => {
    expect(resolveNextInputModality('gamepad', 'mouse_move')).toBe('gamepad');
    expect(resolveNextInputModality('kbm', 'mouse_move')).toBe('kbm');
    expect(resolveNextInputModality('touch', 'mouse_move')).toBe('touch');
  });

  it('6. resolveNextInputModality transitions cleanly on real button/key/click/touch events', () => {
    expect(resolveNextInputModality('kbm', 'gamepad_button')).toBe('gamepad');
    expect(resolveNextInputModality('gamepad', 'keyboard')).toBe('kbm');
    expect(resolveNextInputModality('gamepad', 'mouse_click')).toBe('kbm');
    expect(resolveNextInputModality('gamepad', 'touch')).toBe('touch');
  });

  it('7. getActionGlyph returns accurate labels for KBM, Xbox, and PlayStation', () => {
    expect(getActionGlyph('CONFIRM', { modality: 'kbm', glyphFamily: 'xbox' })).toBe('Enter');
    expect(getActionGlyph('QUICK_TRAVEL', { modality: 'kbm', glyphFamily: 'playstation' })).toBe('M');
    expect(getActionGlyph('OPT_1', { modality: 'gamepad', glyphFamily: 'xbox' })).toBe('A');
    expect(getActionGlyph('TAB_NEXT', { modality: 'gamepad', glyphFamily: 'xbox' })).toBe('RB');
    expect(getActionGlyph('OPT_1', { modality: 'gamepad', glyphFamily: 'playstation' })).toBe('✕');
    expect(getActionGlyph('OPT_2', { modality: 'gamepad', glyphFamily: 'playstation' })).toBe('○');
    expect(getActionGlyph('OPT_3', { modality: 'gamepad', glyphFamily: 'playstation' })).toBe('□');
    expect(getActionGlyph('OPT_4', { modality: 'gamepad', glyphFamily: 'playstation' })).toBe('△');
    expect(getActionGlyph('TAB_PREV', { modality: 'gamepad', glyphFamily: 'playstation' })).toBe('L1');
  });

  it('8. getActionGlyph swaps Nintendo CONFIRM/CANCEL and OPT_1/OPT_2 when swapNintendoConfirmCancel is enabled', () => {
    expect(
      getActionGlyph('CONFIRM', {
        modality: 'gamepad',
        glyphFamily: 'nintendo',
        swapNintendoConfirmCancel: false,
      })
    ).toBe('B');
    expect(
      getActionGlyph('CANCEL', {
        modality: 'gamepad',
        glyphFamily: 'nintendo',
        swapNintendoConfirmCancel: false,
      })
    ).toBe('A');
    expect(
      getActionGlyph('CONFIRM', {
        modality: 'gamepad',
        glyphFamily: 'nintendo',
        swapNintendoConfirmCancel: true,
      })
    ).toBe('A');
    expect(
      getActionGlyph('CANCEL', {
        modality: 'gamepad',
        glyphFamily: 'nintendo',
        swapNintendoConfirmCancel: true,
      })
    ).toBe('B');
  });

  it('9. save/load input prefs syncs cleanly with desktopRuntime save bundle export & validation', () => {
    expect(loadInputPreferences()).toEqual(DEFAULT_INPUT_PREFERENCES);
    saveInputPreferences({ glyphOverride: 'nintendo', swapNintendoConfirmCancel: true });
    expect(loadInputPreferences()).toEqual({
      glyphOverride: 'nintendo',
      swapNintendoConfirmCancel: true,
    });

    const bundle = exportHeroSaveBundle(localStorage);
    expect(bundle.payload[INPUT_PREFS_STORAGE_KEY]).toBeTruthy();

    const parsed = parseAndValidateHeroSaveBundle(JSON.stringify(bundle));
    expect(parsed.ok).toBe(true);

    // Corrupted input prefs JSON must be rejected
    const badBundle = {
      ...bundle,
      payload: { ...bundle.payload, [INPUT_PREFS_STORAGE_KEY]: '{invalid-json' },
    };
    const badParsed = parseAndValidateHeroSaveBundle(JSON.stringify(badBundle));
    expect(badParsed.ok).toBe(false);
  });

  it('10. diffGamepadSnapshot supports swapConfirmCancel and readRightStickVector filters deadzone', () => {
    expect(
      diffGamepadSnapshot(makeButtons([]), makeButtons([0]), [], 0.45, [], {
        swapConfirmCancel: true,
      })
    ).toEqual(['OPTION_2']);
    expect(
      diffGamepadSnapshot(makeButtons([]), makeButtons([1]), [], 0.45, [], {
        swapConfirmCancel: true,
      })
    ).toEqual(['OPTION_1']);
    expect(
      diffGamepadSnapshot(makeButtons([]), makeButtons([8]), [], 0.45, [], {
        emitQuickTravelOnSelect: true,
      })
    ).toEqual(['QUICK_TRAVEL']);

    expect(readRightStickVector([0, 0, 0.1, 0.1]).active).toBe(false);
    expect(readRightStickVector([0, 0, 0.8, -0.6])).toEqual({
      x: 0.8,
      y: -0.6,
      active: true,
    });
  });
});

describe('Wave 41 — virtualGridFocus (300-Item Grid & XAG 112 No Wrap-Around)', () => {
  it('11. left and right edges strictly do NOT wrap around (XAG 112)', () => {
    // Left edge of row 1 (index 5 in 5-col grid)
    expect(computeNextGridIndex({ currentIndex: 5, totalItems: 300, columns: 5, direction: 'left' })).toBe(5);
    // Right edge of row 0 (index 4 in 5-col grid)
    expect(computeNextGridIndex({ currentIndex: 4, totalItems: 300, columns: 5, direction: 'right' })).toBe(4);
    // Last item of 300-item grid
    expect(computeNextGridIndex({ currentIndex: 299, totalItems: 300, columns: 5, direction: 'right' })).toBe(299);
  });

  it('12. top and bottom edges strictly do NOT wrap around', () => {
    expect(computeNextGridIndex({ currentIndex: 2, totalItems: 300, columns: 5, direction: 'up' })).toBe(2);
    expect(computeNextGridIndex({ currentIndex: 297, totalItems: 300, columns: 5, direction: 'down' })).toBe(297);
  });

  it('13. handles partial final row cleanly (clamps down to last element and stops right)', () => {
    // 298 items in 5-col grid: row 59 has indices 295, 296, 297
    expect(computeNextGridIndex({ currentIndex: 294, totalItems: 298, columns: 5, direction: 'down' })).toBe(297);
    expect(computeNextGridIndex({ currentIndex: 297, totalItems: 298, columns: 5, direction: 'right' })).toBe(297);
    expect(computeNextGridIndex({ currentIndex: 297, totalItems: 298, columns: 5, direction: 'up' })).toBe(292);
  });

  it('14. navigates normally across interior cells, home/end, and calculates row indices accurately', () => {
    expect(computeNextGridIndex({ currentIndex: 12, totalItems: 300, columns: 5, direction: 'up' })).toBe(7);
    expect(computeNextGridIndex({ currentIndex: 12, totalItems: 300, columns: 5, direction: 'down' })).toBe(17);
    expect(computeNextGridIndex({ currentIndex: 12, totalItems: 300, columns: 5, direction: 'left' })).toBe(11);
    expect(computeNextGridIndex({ currentIndex: 12, totalItems: 300, columns: 5, direction: 'right' })).toBe(13);
    expect(computeNextGridIndex({ currentIndex: 120, totalItems: 300, columns: 5, direction: 'home' })).toBe(0);
    expect(computeNextGridIndex({ currentIndex: 12, totalItems: 300, columns: 5, direction: 'end' })).toBe(299);
    expect(getRowIndexForItem(299, 5)).toBe(59);
    expect(getRowIndexForItem(0, 4)).toBe(0);
    expect(resolveGridColumnsForWidth(375)).toBe(2);
    expect(resolveGridColumnsForWidth(1280)).toBe(5);
  });
});
