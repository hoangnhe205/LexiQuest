import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  AUDIO_MIXER_STORAGE_KEY,
  DEFAULT_AUDIO_MIXER_SETTINGS,
  clampVolume,
  getEffectiveChannelVolume,
  loadAudioMixerSettings,
  saveAudioMixerSettings,
  subscribeAudioMixer,
  updateAudioMixerSettings,
} from '../audioMixer';
import {
  DEFAULT_GAMEPAD_DEADZONE,
  diffGamepadSnapshot,
  startGamepadPolling,
} from '../gamepadController';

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

describe('Batch 33 — audioMixer (3-Channel BGM / SFX / Voice)', () => {
  beforeEach(() => {
    vi.stubGlobal('localStorage', createMemoryStorage());
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('1. clampVolume clamps numbers strictly to [0, 1] and handles invalid inputs via fallback', () => {
    expect(clampVolume(-0.25)).toBe(0);
    expect(clampVolume(0)).toBe(0);
    expect(clampVolume(0.65)).toBe(0.65);
    expect(clampVolume(1)).toBe(1);
    expect(clampVolume(2.5)).toBe(1);
    expect(clampVolume(Number.NaN, 0.5)).toBe(0.5);
    expect(clampVolume(Number.POSITIVE_INFINITY, 0.8)).toBe(0.8);
  });

  it('2. loadAudioMixerSettings returns defaults (0.5 / 0.8 / 1.0 / unmuted) when storage is empty', () => {
    expect(loadAudioMixerSettings()).toEqual(DEFAULT_AUDIO_MIXER_SETTINGS);
    expect(DEFAULT_AUDIO_MIXER_SETTINGS).toEqual({
      bgmVolume: 0.5,
      sfxVolume: 0.8,
      voiceVolume: 1.0,
      muted: false,
    });
  });

  it('3. saveAudioMixerSettings and loadAudioMixerSettings round-trip normalized values', () => {
    const saved = saveAudioMixerSettings({
      bgmVolume: 0.3,
      sfxVolume: 1.4,
      voiceVolume: -0.2,
      muted: false,
    });
    expect(saved).toEqual({
      bgmVolume: 0.3,
      sfxVolume: 1,
      voiceVolume: 0,
      muted: false,
    });
    expect(localStorage.getItem(AUDIO_MIXER_STORAGE_KEY)).toBeTruthy();
    expect(loadAudioMixerSettings()).toEqual(saved);
  });

  it('4. loadAudioMixerSettings recovers safely from corrupted JSON or partial objects', () => {
    localStorage.setItem(AUDIO_MIXER_STORAGE_KEY, '{not-valid-json!!!');
    expect(loadAudioMixerSettings()).toEqual(DEFAULT_AUDIO_MIXER_SETTINGS);

    localStorage.setItem(
      AUDIO_MIXER_STORAGE_KEY,
      JSON.stringify({ bgmVolume: 0.25, sfxVolume: 'bad', muted: true })
    );
    expect(loadAudioMixerSettings()).toEqual({
      bgmVolume: 0.25,
      sfxVolume: DEFAULT_AUDIO_MIXER_SETTINGS.sfxVolume,
      voiceVolume: DEFAULT_AUDIO_MIXER_SETTINGS.voiceVolume,
      muted: true,
    });
  });

  it('5. getEffectiveChannelVolume returns 0 when muted and channel value when unmuted', () => {
    const unmuted = { bgmVolume: 0.4, sfxVolume: 0.75, voiceVolume: 0.9, muted: false };
    expect(getEffectiveChannelVolume(unmuted, 'bgm')).toBe(0.4);
    expect(getEffectiveChannelVolume(unmuted, 'sfx')).toBe(0.75);
    expect(getEffectiveChannelVolume(unmuted, 'voice')).toBe(0.9);

    const muted = { ...unmuted, muted: true };
    expect(getEffectiveChannelVolume(muted, 'bgm')).toBe(0);
    expect(getEffectiveChannelVolume(muted, 'sfx')).toBe(0);
    expect(getEffectiveChannelVolume(muted, 'voice')).toBe(0);
  });

  it('6. subscribeAudioMixer notifies subscribers on update and stops after unsubscribe', () => {
    const listener = vi.fn();
    const unsub = subscribeAudioMixer(listener);

    updateAudioMixerSettings({ bgmVolume: 0.2 });
    expect(listener).toHaveBeenCalledTimes(1);
    expect(listener).toHaveBeenLastCalledWith({
      ...DEFAULT_AUDIO_MIXER_SETTINGS,
      bgmVolume: 0.2,
    });

    unsub();
    updateAudioMixerSettings({ voiceVolume: 0.6 });
    expect(listener).toHaveBeenCalledTimes(1);
  });
});

describe('Batch 33 — gamepadController (Standard Gamepad API)', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('7. diffGamepadSnapshot maps A/B/X/Y (0..3) to OPTION_1..OPTION_4', () => {
    expect(diffGamepadSnapshot(makeButtons([]), makeButtons([0]))).toEqual(['OPTION_1']);
    expect(diffGamepadSnapshot(makeButtons([]), makeButtons([1]))).toEqual(['OPTION_2']);
    expect(diffGamepadSnapshot(makeButtons([]), makeButtons([2]))).toEqual(['OPTION_3']);
    expect(diffGamepadSnapshot(makeButtons([]), makeButtons([3]))).toEqual(['OPTION_4']);
  });

  it('8. diffGamepadSnapshot maps LB/RB/Start (4, 5, 9) correctly', () => {
    expect(diffGamepadSnapshot(makeButtons([]), makeButtons([4]))).toEqual(['AUDIO_REPLAY']);
    expect(diffGamepadSnapshot(makeButtons([]), makeButtons([5]))).toEqual(['TOGGLE_READING']);
    expect(diffGamepadSnapshot(makeButtons([]), makeButtons([9]))).toEqual(['CANCEL']);
  });

  it('9. diffGamepadSnapshot maps D-pad (12..15) to NAV directions', () => {
    expect(diffGamepadSnapshot(makeButtons([]), makeButtons([12]))).toEqual(['NAV_UP']);
    expect(diffGamepadSnapshot(makeButtons([]), makeButtons([13]))).toEqual(['NAV_DOWN']);
    expect(diffGamepadSnapshot(makeButtons([]), makeButtons([14]))).toEqual(['NAV_LEFT']);
    expect(diffGamepadSnapshot(makeButtons([]), makeButtons([15]))).toEqual(['NAV_RIGHT']);
  });

  it('10. diffGamepadSnapshot emits strictly on rising edge (no spam when holding buttons)', () => {
    const heldA = makeButtons([0]);
    expect(diffGamepadSnapshot(heldA, heldA)).toEqual([]);
    expect(diffGamepadSnapshot(makeButtons([0, 4]), makeButtons([0, 4]))).toEqual([]);
    // Holding A while newly pressing B should only emit OPTION_2
    expect(diffGamepadSnapshot(makeButtons([0]), makeButtons([0, 1]))).toEqual(['OPTION_2']);
  });

  it('11. diffGamepadSnapshot supports { pressed } GamepadButton objects', () => {
    const prev = Array.from({ length: 16 }, () => ({ pressed: false, value: 0 }));
    const next = Array.from({ length: 16 }, (_, i) => ({
      pressed: i === 2,
      value: i === 2 ? 1 : 0,
    }));
    expect(diffGamepadSnapshot(prev, next)).toEqual(['OPTION_3']);
  });

  it('12. diffGamepadSnapshot ignores left analog stick movement inside deadzone (< 0.45)', () => {
    expect(DEFAULT_GAMEPAD_DEADZONE).toBe(0.45);
    expect(diffGamepadSnapshot([], [], [0.44, -0.44], 0.45, [0, 0])).toEqual([]);
    expect(diffGamepadSnapshot([], [], [0.1, 0.2], 0.45, [0, 0])).toEqual([]);
  });

  it('13. diffGamepadSnapshot emits analog navigation at or beyond deadzone (>= 0.45) and does not repeat while held', () => {
    expect(diffGamepadSnapshot([], [], [0.45, 0], 0.45, [0, 0])).toEqual(['NAV_RIGHT']);
    expect(diffGamepadSnapshot([], [], [-0.8, 0], 0.45, [0, 0])).toEqual(['NAV_LEFT']);
    expect(diffGamepadSnapshot([], [], [0, -0.6], 0.45, [0, 0])).toEqual(['NAV_UP']);
    expect(diffGamepadSnapshot([], [], [0, 0.9], 0.45, [0, 0])).toEqual(['NAV_DOWN']);
    // Holding stick past deadzone does not emit again
    expect(diffGamepadSnapshot([], [], [0.85, 0], 0.45, [0.7, 0])).toEqual([]);
  });

  it('14. startGamepadPolling does not start requestAnimationFrame when no gamepad is connected', () => {
    const rafSpy = vi.fn().mockReturnValue(1);
    const addListenerSpy = vi.fn();
    const removeListenerSpy = vi.fn();

    vi.stubGlobal('window', {
      requestAnimationFrame: rafSpy,
      cancelAnimationFrame: vi.fn(),
      addEventListener: addListenerSpy,
      removeEventListener: removeListenerSpy,
    });
    vi.stubGlobal('navigator', {
      getGamepads: () => [null, null, null, null],
    });

    const stop = startGamepadPolling({
      onAction: vi.fn(),
      onConnectionChange: vi.fn(),
    });

    expect(rafSpy).not.toHaveBeenCalled();
    expect(addListenerSpy).toHaveBeenCalledWith('gamepadconnected', expect.any(Function));
    expect(addListenerSpy).toHaveBeenCalledWith('gamepaddisconnected', expect.any(Function));

    stop();
    expect(removeListenerSpy).toHaveBeenCalledWith('gamepadconnected', expect.any(Function));
    expect(removeListenerSpy).toHaveBeenCalledWith('gamepaddisconnected', expect.any(Function));
  });
});
