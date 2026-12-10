import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  DEFAULT_SFX_MUTED,
  DEFAULT_SFX_VOLUME,
  SFX_MUTED_STORAGE_KEY,
  SFX_VOLUME_STORAGE_KEY,
  clampVolume,
  getVolume,
  isMuted,
  playClick,
  playCrit,
  playDamage,
  playDefeat,
  playForgeSuccess,
  playGemSocket,
  playHit,
  playLevelUp,
  playParry,
  playVictory,
  resetAudioContext,
  setMuted,
  setVolume,
  toggleMuted,
} from '../sfx8bit';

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

const ALL_PLAY_FUNCTIONS = [
  ['playClick', playClick],
  ['playHit', playHit],
  ['playCrit', playCrit],
  ['playParry', playParry],
  ['playDamage', playDamage],
  ['playVictory', playVictory],
  ['playDefeat', playDefeat],
  ['playLevelUp', playLevelUp],
  ['playForgeSuccess', playForgeSuccess],
  ['playGemSocket', playGemSocket],
] as const;

describe('sfx8bit', () => {
  beforeEach(() => {
    vi.stubGlobal('localStorage', createMemoryStorage());
    vi.stubGlobal('AudioContext', undefined);
    vi.stubGlobal('webkitAudioContext', undefined);
    resetAudioContext();
  });

  afterEach(() => {
    resetAudioContext();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('trả về giá trị mặc định chuẩn (muted = false, volume = 0.35) khi localStorage trống', () => {
    expect(isMuted()).toBe(DEFAULT_SFX_MUTED);
    expect(isMuted()).toBe(false);
    expect(getVolume()).toBe(DEFAULT_SFX_VOLUME);
    expect(getVolume()).toBe(0.35);
  });

  it('đọc/ghi trạng thái muted vào localStorage và hỗ trợ toggleMuted', () => {
    expect(setMuted(true)).toBe(true);
    expect(localStorage.getItem(SFX_MUTED_STORAGE_KEY)).toBe('true');
    expect(isMuted()).toBe(true);

    expect(toggleMuted()).toBe(false);
    expect(localStorage.getItem(SFX_MUTED_STORAGE_KEY)).toBe('false');
    expect(isMuted()).toBe(false);

    // Giá trị lỗi trong localStorage quay về mặc định false
    localStorage.setItem(SFX_MUTED_STORAGE_KEY, 'corrupted');
    expect(isMuted()).toBe(false);
  });

  it('đọc/ghi volume và luôn giới hạn (clamp) trong khoảng [0, 1]', () => {
    expect(clampVolume(-0.4)).toBe(0);
    expect(clampVolume(2.5)).toBe(1);
    expect(clampVolume(Number.NaN)).toBe(DEFAULT_SFX_VOLUME);
    expect(clampVolume(Number.POSITIVE_INFINITY)).toBe(DEFAULT_SFX_VOLUME);

    expect(setVolume(0.75)).toBe(0.75);
    expect(localStorage.getItem(SFX_VOLUME_STORAGE_KEY)).toBe('0.75');
    expect(getVolume()).toBe(0.75);

    expect(setVolume(-3)).toBe(0);
    expect(localStorage.getItem(SFX_VOLUME_STORAGE_KEY)).toBe('0');
    expect(getVolume()).toBe(0);

    expect(setVolume(9.9)).toBe(1);
    expect(localStorage.getItem(SFX_VOLUME_STORAGE_KEY)).toBe('1');
    expect(getVolume()).toBe(1);

    // Dữ liệu ngoài biên hoặc lỗi lưu trực tiếp trong localStorage vẫn được clamp an toàn
    localStorage.setItem(SFX_VOLUME_STORAGE_KEY, '4.2');
    expect(getVolume()).toBe(1);

    localStorage.setItem(SFX_VOLUME_STORAGE_KEY, '-1.5');
    expect(getVolume()).toBe(0);

    localStorage.setItem(SFX_VOLUME_STORAGE_KEY, 'not-a-number');
    expect(getVolume()).toBe(DEFAULT_SFX_VOLUME);
  });

  it('tất cả hàm play* chạy an toàn không ném ngoại lệ khi AudioContext không tồn tại', () => {
    setMuted(false);
    setVolume(0.5);

    for (const [, playFn] of ALL_PLAY_FUNCTIONS) {
      expect(() => playFn()).not.toThrow();
    }
  });

  it('tất cả hàm play* chạy an toàn và không khởi tạo âm thanh khi đang muted = true', () => {
    const audioCtorSpy = vi.fn();
    vi.stubGlobal('AudioContext', audioCtorSpy);

    setMuted(true);
    setVolume(0.6);

    for (const [, playFn] of ALL_PLAY_FUNCTIONS) {
      expect(() => playFn()).not.toThrow();
    }

    expect(audioCtorSpy).not.toHaveBeenCalled();
  });

  it('tự động gọi AudioContext.resume() khi suspended và tổng hợp node âm thanh khi không bị tắt tiếng', () => {
    const startSpy = vi.fn();
    const stopSpy = vi.fn();
    const resumeSpy = vi.fn().mockResolvedValue(undefined);
    const createOscillatorSpy = vi.fn(() => ({
      type: 'square' as OscillatorType,
      frequency: {
        setValueAtTime: vi.fn(),
        exponentialRampToValueAtTime: vi.fn(),
      },
      connect: vi.fn(),
      start: startSpy,
      stop: stopSpy,
    }));
    const createGainSpy = vi.fn(() => ({
      gain: {
        setValueAtTime: vi.fn(),
        linearRampToValueAtTime: vi.fn(),
        exponentialRampToValueAtTime: vi.fn(),
      },
      connect: vi.fn(),
    }));

    class MockAudioContext {
      state: AudioContextState = 'suspended';
      currentTime = 0;
      sampleRate = 44100;
      destination = {};
      resume = resumeSpy;
      close = vi.fn().mockResolvedValue(undefined);
      createOscillator = createOscillatorSpy;
      createGain = createGainSpy;
      createBuffer = vi.fn((_channels: number, length: number) => ({
        getChannelData: () => new Float32Array(length),
      }));
      createBufferSource = vi.fn(() => ({
        buffer: null,
        connect: vi.fn(),
        start: vi.fn(),
        stop: vi.fn(),
      }));
      createBiquadFilter = vi.fn(() => ({
        type: 'bandpass' as BiquadFilterType,
        frequency: { setValueAtTime: vi.fn() },
        connect: vi.fn(),
      }));
    }

    vi.stubGlobal('AudioContext', MockAudioContext);
    setMuted(false);
    setVolume(0.5);

    for (const [, playFn] of ALL_PLAY_FUNCTIONS) {
      expect(() => playFn()).not.toThrow();
    }

    expect(resumeSpy).toHaveBeenCalled();
    expect(createOscillatorSpy).toHaveBeenCalled();
    expect(startSpy).toHaveBeenCalled();
    expect(stopSpy).toHaveBeenCalled();
  });

  it('bọc try/catch an toàn khi AudioContext ném ngoại lệ trong runtime', () => {
    class BrokenAudioContext {
      constructor() {
        throw new Error('AudioContext blocked by browser policy');
      }
    }
    vi.stubGlobal('AudioContext', BrokenAudioContext);
    setMuted(false);

    for (const [, playFn] of ALL_PLAY_FUNCTIONS) {
      expect(() => playFn()).not.toThrow();
    }
  });
});
