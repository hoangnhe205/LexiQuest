// 8-bit Chiptune Web Audio API Synthesizer for LexiQuest RPG
// Zero external audio assets — pure procedural oscillator & noise synthesis.
import {
  DEFAULT_AUDIO_MIXER_SETTINGS,
  getEffectiveChannelVolume,
  loadAudioMixerSettings,
} from './audioMixer';

export const SFX_MUTED_STORAGE_KEY = 'lexiquest_sfx_muted_v1';
export const SFX_VOLUME_STORAGE_KEY = 'lexiquest_sfx_volume_v1';

export const DEFAULT_SFX_MUTED = false;
export const DEFAULT_SFX_VOLUME = 0.35;

export interface SfxState {
  muted: boolean;
  volume: number;
}

type SfxListener = (state: SfxState) => void;

type AudioContextConstructor = new () => AudioContext;

let audioCtx: AudioContext | null = null;
let unlockListenersAttached = false;
let fallbackMuted = DEFAULT_SFX_MUTED;
let fallbackVolume = DEFAULT_SFX_VOLUME;
const listeners = new Set<SfxListener>();

function getSafeStorage(): Storage | null {
  try {
    if (typeof globalThis === 'undefined' || !('localStorage' in globalThis)) {
      return null;
    }
    const storage = globalThis.localStorage;
    if (
      !storage ||
      typeof storage.getItem !== 'function' ||
      typeof storage.setItem !== 'function'
    ) {
      return null;
    }
    return storage;
  } catch {
    return null;
  }
}

export function clampVolume(value: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    return DEFAULT_SFX_VOLUME;
  }
  return Math.min(1, Math.max(0, value));
}

export function isMuted(): boolean {
  const storage = getSafeStorage();
  if (storage) {
    try {
      const raw = storage.getItem(SFX_MUTED_STORAGE_KEY);
      if (raw === 'true' || raw === '1') return true;
      if (raw === 'false' || raw === '0') return false;
      return DEFAULT_SFX_MUTED;
    } catch {
      return fallbackMuted;
    }
  }
  return fallbackMuted;
}

export function getVolume(): number {
  const storage = getSafeStorage();
  if (storage) {
    try {
      const raw = storage.getItem(SFX_VOLUME_STORAGE_KEY);
      if (raw === null || raw.trim() === '') return DEFAULT_SFX_VOLUME;
      const parsed = Number(raw);
      if (!Number.isFinite(parsed)) return DEFAULT_SFX_VOLUME;
      return clampVolume(parsed);
    } catch {
      return fallbackVolume;
    }
  }
  return fallbackVolume;
}

function notifyListeners(): void {
  const snapshot: SfxState = {
    muted: isMuted(),
    volume: getVolume(),
  };
  for (const listener of listeners) {
    try {
      listener(snapshot);
    } catch {
      // Ignore subscriber errors
    }
  }
}

export function setMuted(muted: boolean): boolean {
  const normalized = Boolean(muted);
  fallbackMuted = normalized;
  const storage = getSafeStorage();
  if (storage) {
    try {
      storage.setItem(SFX_MUTED_STORAGE_KEY, String(normalized));
    } catch {
      // Ignore storage quota or security errors
    }
  }
  notifyListeners();
  return normalized;
}

export function toggleMuted(): boolean {
  return setMuted(!isMuted());
}

export function setVolume(volume: number): number {
  const clamped = clampVolume(volume);
  fallbackVolume = clamped;
  const storage = getSafeStorage();
  if (storage) {
    try {
      storage.setItem(SFX_VOLUME_STORAGE_KEY, String(clamped));
    } catch {
      // Ignore storage quota or security errors
    }
  }
  notifyListeners();
  return clamped;
}

export function subscribeSfxState(listener: SfxListener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function getAudioContextCtor(): AudioContextConstructor | null {
  try {
    const scope = (typeof window !== 'undefined' ? window : globalThis) as unknown as {
      AudioContext?: AudioContextConstructor;
      webkitAudioContext?: AudioContextConstructor;
    };
    return scope?.AudioContext || scope?.webkitAudioContext || null;
  } catch {
    return null;
  }
}

export function unlockAudioContext(): void {
  try {
    const Ctor = getAudioContextCtor();
    if (!Ctor) return;
    if (!audioCtx || audioCtx.state === 'closed') {
      audioCtx = new Ctor();
    }
    if (audioCtx.state === 'suspended' && typeof audioCtx.resume === 'function') {
      const res = audioCtx.resume();
      if (res && typeof res.catch === 'function') {
        res.catch(() => {});
      }
    }
  } catch {
    // Never throw in restricted environments
  }
}

function attachAutoplayUnlock(): void {
  if (unlockListenersAttached) return;
  try {
    if (typeof window === 'undefined' || typeof window.addEventListener !== 'function') {
      return;
    }
    unlockListenersAttached = true;
    const handleFirstInteraction = () => {
      unlockAudioContext();
    };
    window.addEventListener('pointerdown', handleFirstInteraction, {
      once: true,
      passive: true,
    });
    window.addEventListener('keydown', handleFirstInteraction, {
      once: true,
      passive: true,
    });
    window.addEventListener('touchstart', handleFirstInteraction, {
      once: true,
      passive: true,
    });
  } catch {
    // Ignore listener attachment errors
  }
}

function getPlayableContext(): { ctx: AudioContext; masterVolume: number } | null {
  if (isMuted()) return null;
  const mixerSfx = getEffectiveChannelVolume(loadAudioMixerSettings(), 'sfx');
  if (mixerSfx <= 0) return null;
  const rawVolume = getVolume();
  if (rawVolume <= 0) return null;
  const masterVolume = Math.min(
    1,
    rawVolume * (mixerSfx / DEFAULT_AUDIO_MIXER_SETTINGS.sfxVolume)
  );
  if (masterVolume <= 0) return null;

  try {
    attachAutoplayUnlock();
    const Ctor = getAudioContextCtor();
    if (!Ctor) return null;

    if (!audioCtx || audioCtx.state === 'closed') {
      audioCtx = new Ctor();
    }
    if (audioCtx.state === 'suspended' && typeof audioCtx.resume === 'function') {
      const res = audioCtx.resume();
      if (res && typeof res.catch === 'function') {
        res.catch(() => {});
      }
    }
    return { ctx: audioCtx, masterVolume };
  } catch {
    return null;
  }
}

export function resetAudioContext(): void {
  try {
    if (audioCtx && typeof audioCtx.close === 'function' && audioCtx.state !== 'closed') {
      const res = audioCtx.close();
      if (res && typeof res.catch === 'function') {
        res.catch(() => {});
      }
    }
  } catch {
    // Ignore close errors
  }
  audioCtx = null;
}

interface ToneOptions {
  freq: number;
  endFreq?: number;
  duration: number;
  delay?: number;
  type?: OscillatorType;
  gain?: number;
}

function scheduleTone(
  ctx: AudioContext,
  masterVolume: number,
  {
    freq,
    endFreq,
    duration,
    delay = 0,
    type = 'square',
    gain = 0.25,
  }: ToneOptions
): void {
  try {
    if (freq <= 0 || duration <= 0) return;
    const startTime = (ctx.currentTime ?? 0) + delay;
    const osc = ctx.createOscillator();
    const gainNode = ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, startTime);
    if (endFreq !== undefined) {
      osc.frequency.exponentialRampToValueAtTime(
        Math.max(24, endFreq),
        startTime + duration
      );
    }

    const peakGain = Math.max(0.0002, gain * masterVolume);
    gainNode.gain.setValueAtTime(0.0001, startTime);
    gainNode.gain.linearRampToValueAtTime(peakGain, startTime + Math.min(0.008, duration * 0.2));
    gainNode.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

    osc.connect(gainNode);
    gainNode.connect(ctx.destination);

    osc.start(startTime);
    osc.stop(startTime + duration + 0.02);
  } catch {
    // Safe fallback if mock or browser audio node fails
  }
}

interface NoiseOptions {
  duration: number;
  delay?: number;
  gain?: number;
  filterType?: BiquadFilterType;
  filterFreq?: number;
}

function scheduleNoiseBurst(
  ctx: AudioContext,
  masterVolume: number,
  {
    duration,
    delay = 0,
    gain = 0.16,
    filterType = 'bandpass',
    filterFreq = 1400,
  }: NoiseOptions
): void {
  try {
    if (
      typeof ctx.createBuffer !== 'function' ||
      typeof ctx.createBufferSource !== 'function'
    ) {
      return;
    }
    const sampleRate = ctx.sampleRate || 44100;
    const frameCount = Math.max(1, Math.floor(sampleRate * duration));
    const buffer = ctx.createBuffer(1, frameCount, sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < frameCount; i += 1) {
      data[i] = Math.random() * 2 - 1;
    }

    const source = ctx.createBufferSource();
    source.buffer = buffer;

    const gainNode = ctx.createGain();
    const startTime = (ctx.currentTime ?? 0) + delay;
    const peakGain = Math.max(0.0002, gain * masterVolume);
    gainNode.gain.setValueAtTime(peakGain, startTime);
    gainNode.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

    if (typeof ctx.createBiquadFilter === 'function') {
      const filter = ctx.createBiquadFilter();
      filter.type = filterType;
      filter.frequency.setValueAtTime(filterFreq, startTime);
      source.connect(filter);
      filter.connect(gainNode);
    } else {
      source.connect(gainNode);
    }

    gainNode.connect(ctx.destination);
    source.start(startTime);
    source.stop(startTime + duration + 0.015);
  } catch {
    // Safe fallback if noise pipeline unsupported
  }
}

function runSafeSound(fn: (ctx: AudioContext, masterVolume: number) => void): void {
  try {
    const playable = getPlayableContext();
    if (!playable) return;
    fn(playable.ctx, playable.masterVolume);
  } catch {
    // Never propagate audio errors to app logic
  }
}

/** Bấm nút UI ngắn gọn kiểu 8-bit */
export function playClick(): void {
  runSafeSound((ctx, vol) => {
    scheduleTone(ctx, vol, {
      type: 'square',
      freq: 660,
      endFreq: 880,
      duration: 0.045,
      gain: 0.16,
    });
  });
}

/** Tiếng bíp 8-bit nhẹ cho hiệu ứng chữ chạy (Typewriter) trong cảnh phim */
export function playTypewriterBeep(
  role: 'narrator' | 'hero' | 'boss' = 'narrator'
): void {
  runSafeSound((ctx, vol) => {
    if (role === 'boss') {
      scheduleTone(ctx, vol, {
        type: 'sawtooth',
        freq: 195 + Math.random() * 25,
        duration: 0.028,
        gain: 0.075,
      });
      return;
    }
    if (role === 'hero') {
      scheduleTone(ctx, vol, {
        type: 'square',
        freq: 620 + Math.random() * 45,
        duration: 0.022,
        gain: 0.06,
      });
      return;
    }
    scheduleTone(ctx, vol, {
      type: 'triangle',
      freq: 490 + Math.random() * 35,
      duration: 0.024,
      gain: 0.07,
    });
  });
}

/** Đòn chém thường trúng mục tiêu */
export function playHit(): void {
  runSafeSound((ctx, vol) => {
    scheduleNoiseBurst(ctx, vol, {
      duration: 0.055,
      gain: 0.18,
      filterType: 'bandpass',
      filterFreq: 1900,
    });
    scheduleTone(ctx, vol, {
      type: 'sawtooth',
      freq: 420,
      endFreq: 145,
      duration: 0.09,
      gain: 0.24,
    });
    scheduleTone(ctx, vol, {
      type: 'square',
      freq: 620,
      endFreq: 880,
      delay: 0.04,
      duration: 0.075,
      gain: 0.18,
    });
  });
}

/** Đòn Chí Mạng / Trọng Kích uy lực */
export function playCrit(): void {
  runSafeSound((ctx, vol) => {
    scheduleNoiseBurst(ctx, vol, {
      duration: 0.09,
      gain: 0.24,
      filterType: 'bandpass',
      filterFreq: 1200,
    });
    scheduleTone(ctx, vol, {
      type: 'sawtooth',
      freq: 220,
      endFreq: 95,
      duration: 0.12,
      gain: 0.28,
    });
    const chord = [523.25, 659.25, 783.99, 1046.5];
    chord.forEach((freq, idx) => {
      scheduleTone(ctx, vol, {
        type: idx === chord.length - 1 ? 'triangle' : 'square',
        freq,
        delay: 0.03 + idx * 0.055,
        duration: idx === chord.length - 1 ? 0.24 : 0.09,
        gain: idx === chord.length - 1 ? 0.3 : 0.22,
      });
    });
  });
}

/** Đỡ đòn / Né thành công — tiếng kim loại vang sắc */
export function playParry(): void {
  runSafeSound((ctx, vol) => {
    scheduleNoiseBurst(ctx, vol, {
      duration: 0.05,
      gain: 0.2,
      filterType: 'highpass',
      filterFreq: 3200,
    });
    scheduleTone(ctx, vol, {
      type: 'triangle',
      freq: 1174.66,
      endFreq: 1760,
      duration: 0.08,
      gain: 0.28,
    });
    scheduleTone(ctx, vol, {
      type: 'square',
      freq: 1567.98,
      endFreq: 2093.0,
      delay: 0.045,
      duration: 0.13,
      gain: 0.18,
    });
  });
}

/** Nhân vật trúng đòn — tiếng trầm đục */
export function playDamage(): void {
  runSafeSound((ctx, vol) => {
    scheduleNoiseBurst(ctx, vol, {
      duration: 0.11,
      gain: 0.22,
      filterType: 'lowpass',
      filterFreq: 480,
    });
    scheduleTone(ctx, vol, {
      type: 'sawtooth',
      freq: 185,
      endFreq: 58,
      duration: 0.18,
      gain: 0.3,
    });
    scheduleTone(ctx, vol, {
      type: 'square',
      freq: 125,
      endFreq: 48,
      delay: 0.05,
      duration: 0.15,
      gain: 0.22,
    });
  });
}

/** Nhạc chiến thắng 4 nốt đi lên (C5 - E5 - G5 - C6) */
export function playVictory(): void {
  runSafeSound((ctx, vol) => {
    const notes = [
      { freq: 523.25, delay: 0, duration: 0.11 },
      { freq: 659.25, delay: 0.1, duration: 0.11 },
      { freq: 783.99, delay: 0.2, duration: 0.12 },
      { freq: 1046.5, delay: 0.31, duration: 0.34 },
    ];
    for (const note of notes) {
      scheduleTone(ctx, vol, {
        type: 'square',
        freq: note.freq,
        delay: note.delay,
        duration: note.duration,
        gain: 0.22,
      });
    }
    // Bass harmony on the root & final cadence
    scheduleTone(ctx, vol, {
      type: 'triangle',
      freq: 261.63,
      delay: 0,
      duration: 0.28,
      gain: 0.2,
    });
    scheduleTone(ctx, vol, {
      type: 'triangle',
      freq: 523.25,
      delay: 0.31,
      duration: 0.34,
      gain: 0.22,
    });
  });
}

/** Nhạc thất bại 3 nốt đi xuống (G4 - Eb4 - C4) */
export function playDefeat(): void {
  runSafeSound((ctx, vol) => {
    scheduleTone(ctx, vol, {
      type: 'square',
      freq: 392.0,
      delay: 0,
      duration: 0.16,
      gain: 0.22,
    });
    scheduleTone(ctx, vol, {
      type: 'square',
      freq: 311.13,
      delay: 0.17,
      duration: 0.18,
      gain: 0.22,
    });
    scheduleTone(ctx, vol, {
      type: 'sawtooth',
      freq: 261.63,
      endFreq: 220.0,
      delay: 0.36,
      duration: 0.36,
      gain: 0.24,
    });
  });
}

/** Arpeggio 8-bit khi lên cấp */
export function playLevelUp(): void {
  runSafeSound((ctx, vol) => {
    const arpeggio = [523.25, 659.25, 783.99, 987.77, 1046.5, 1318.51];
    arpeggio.forEach((freq, idx) => {
      const isLast = idx === arpeggio.length - 1;
      scheduleTone(ctx, vol, {
        type: isLast ? 'triangle' : 'square',
        freq,
        delay: idx * 0.068,
        duration: isLast ? 0.36 : 0.095,
        gain: isLast ? 0.28 : 0.2,
      });
    });
  });
}

/** Tiếng búa rèn vang kim loại + âm lấp lánh hoàn tất Lò Rèn */
export function playForgeSuccess(): void {
  runSafeSound((ctx, vol) => {
    // Anvil hammer strike
    scheduleNoiseBurst(ctx, vol, {
      duration: 0.06,
      gain: 0.24,
      filterType: 'highpass',
      filterFreq: 2600,
    });
    scheduleTone(ctx, vol, {
      type: 'triangle',
      freq: 1046.5,
      endFreq: 783.99,
      duration: 0.12,
      gain: 0.28,
    });
    scheduleTone(ctx, vol, {
      type: 'square',
      freq: 1567.98,
      endFreq: 1396.91,
      delay: 0.015,
      duration: 0.09,
      gain: 0.16,
    });

    // Sparkle chime
    const sparkles = [880, 1108.73, 1318.51, 1760];
    sparkles.forEach((freq, idx) => {
      scheduleTone(ctx, vol, {
        type: idx % 2 === 0 ? 'triangle' : 'sine',
        freq,
        delay: 0.13 + idx * 0.06,
        duration: idx === sparkles.length - 1 ? 0.24 : 0.09,
        gain: 0.22,
      });
    });
  });
}

/** Tiếng khảm ngọc pha lê trong trẻo */
export function playGemSocket(): void {
  runSafeSound((ctx, vol) => {
    scheduleTone(ctx, vol, {
      type: 'sine',
      freq: 880,
      endFreq: 1318.51,
      duration: 0.09,
      gain: 0.24,
    });
    scheduleTone(ctx, vol, {
      type: 'triangle',
      freq: 1318.51,
      delay: 0.065,
      duration: 0.12,
      gain: 0.24,
    });
    scheduleTone(ctx, vol, {
      type: 'sine',
      freq: 1760,
      delay: 0.13,
      duration: 0.14,
      gain: 0.22,
    });
    scheduleTone(ctx, vol, {
      type: 'triangle',
      freq: 2349.32,
      delay: 0.19,
      duration: 0.22,
      gain: 0.18,
    });
  });
}

/** Lễ mở khóa Mốc 1 (Vòng Trận Cổ Ngữ — Huyền Sư Lyra): arpeggio huyền bí lấp lánh */
export function playUnlockArcane(): void {
  runSafeSound((ctx, vol) => {
    const notes = [440, 554.37, 659.25, 880, 1108.73, 1318.51, 1760];
    notes.forEach((freq, idx) => {
      const isLast = idx === notes.length - 1;
      scheduleTone(ctx, vol, {
        type: idx % 2 === 0 ? 'triangle' : 'sine',
        freq,
        delay: idx * 0.065,
        duration: isLast ? 0.42 : 0.14,
        gain: isLast ? 0.26 : 0.19,
      });
    });
    // Arcane low harmonic drone
    scheduleTone(ctx, vol, {
      type: 'sine',
      freq: 220,
      endFreq: 440,
      delay: 0.05,
      duration: 0.52,
      gain: 0.16,
    });
  });
}

/** Lễ mở khóa Mốc 2 (Cuộn Thư Cổ & Đốm Lửa Ấm — Đạo Sư Aldric): tiếng bung thư + hòa âm ấm áp */
export function playUnlockEmber(): void {
  runSafeSound((ctx, vol) => {
    // Scroll unfurl soft swoosh
    scheduleNoiseBurst(ctx, vol, {
      duration: 0.18,
      delay: 0,
      gain: 0.13,
      filterType: 'bandpass',
      filterFreq: 950,
    });
    // Warm rising scholar fanfare (D major / pentatonic warmth)
    const warmNotes = [293.66, 369.99, 440.0, 587.33, 739.99, 880.0];
    warmNotes.forEach((freq, idx) => {
      const isLast = idx === warmNotes.length - 1;
      scheduleTone(ctx, vol, {
        type: isLast ? 'triangle' : 'square',
        freq,
        delay: 0.08 + idx * 0.075,
        duration: isLast ? 0.44 : 0.13,
        gain: isLast ? 0.24 : 0.16,
      });
    });
    // Subtle ember crackle
    scheduleNoiseBurst(ctx, vol, {
      duration: 0.06,
      delay: 0.34,
      gain: 0.1,
      filterType: 'highpass',
      filterFreq: 2800,
    });
  });
}

/** Lễ mở khóa Mốc 3 (Phong Ấn Nứt Vỡ — Tổng Chỉ Huy Valerius): tiếng nứt phá ấn + kèn hiệu hùng tráng */
export function playUnlockSealShatter(): void {
  runSafeSound((ctx, vol) => {
    // Seal crack & shatter burst
    scheduleNoiseBurst(ctx, vol, {
      duration: 0.14,
      delay: 0,
      gain: 0.26,
      filterType: 'highpass',
      filterFreq: 2100,
    });
    scheduleTone(ctx, vol, {
      type: 'sawtooth',
      freq: 240,
      endFreq: 72,
      delay: 0,
      duration: 0.16,
      gain: 0.24,
    });
    // Crystalline shards + heroic brass-like 8-bit cadence
    const cadence = [
      { freq: 523.25, delay: 0.14, duration: 0.11, type: 'square' as OscillatorType },
      { freq: 659.25, delay: 0.23, duration: 0.11, type: 'square' as OscillatorType },
      { freq: 783.99, delay: 0.32, duration: 0.13, type: 'square' as OscillatorType },
      { freq: 1046.5, delay: 0.43, duration: 0.45, type: 'triangle' as OscillatorType },
      { freq: 1567.98, delay: 0.45, duration: 0.4, type: 'sine' as OscillatorType },
    ];
    for (const note of cadence) {
      scheduleTone(ctx, vol, {
        type: note.type,
        freq: note.freq,
        delay: note.delay,
        duration: note.duration,
        gain: 0.24,
      });
    }
  });
}

export const sfx8bit = {
  isMuted,
  setMuted,
  toggleMuted,
  getVolume,
  setVolume,
  subscribeSfxState,
  unlockAudioContext,
  resetAudioContext,
  playClick,
  playTypewriterBeep,
  playHit,
  playCrit,
  playParry,
  playDamage,
  playVictory,
  playDefeat,
  playLevelUp,
  playForgeSuccess,
  playGemSocket,
  playUnlockArcane,
  playUnlockEmber,
  playUnlockSealShatter,
};
