// Dynamic 8-bit Chiptune Web Audio API BGM Synthesizer for LexiQuest RPG
// Zero external audio assets — pure square, triangle & pulse oscillators with GainNode ducking.
import {
  DEFAULT_AUDIO_MIXER_SETTINGS,
  getEffectiveChannelVolume,
  loadAudioMixerSettings,
  subscribeAudioMixer,
} from './audioMixer';

export type Bgm8BitTheme = 'town' | 'meadow' | 'clockwork' | 'citadel' | 'boss';

export type BgmIntensity = 'normal' | 'enrage';

export const BGM_ENABLED_STORAGE_KEY = 'lexiquest_bgm_enabled_v1';
export const BGM_VOLUME_STORAGE_KEY = 'lexiquest_bgm_volume_v1';

export const DEFAULT_BGM_ENABLED = true;
export const DEFAULT_BGM_VOLUME = 0.25;
export const BGM_URGENT_TEMPO_MULTIPLIER = 1.18;
export const BGM_ENRAGE_TEMPO_MULTIPLIER = 1.25;
export const BGM_DUCK_GAIN_FACTOR = 0.25; // Giảm còn 25% khi phát TTS / Voice Chant

export interface BossEnrageResolution {
  isEnraged: boolean;
  tempoMultiplier: number;
}

/**
 * Hàm thuần xác định trạng thái Boss Phase 2 Enrage (<= 30% HP và vẫn còn sống).
 */
export function resolveBossEnrageState(params: {
  isBoss: boolean;
  currentHp: number;
  maxHp: number;
}): BossEnrageResolution {
  const { isBoss, currentHp, maxHp } = params;
  if (
    isBoss === true &&
    typeof maxHp === 'number' &&
    Number.isFinite(maxHp) &&
    maxHp > 0 &&
    typeof currentHp === 'number' &&
    Number.isFinite(currentHp) &&
    currentHp > 0 &&
    currentHp / maxHp <= 0.3
  ) {
    return {
      isEnraged: true,
      tempoMultiplier: BGM_ENRAGE_TEMPO_MULTIPLIER,
    };
  }
  return {
    isEnraged: false,
    tempoMultiplier: 1.0,
  };
}

export interface BgmThemeConfig {
  id: Bgm8BitTheme;
  bpm: number;
  leadWave: 'square' | 'triangle' | 'pulse';
  harmonyWave: 'square' | 'triangle' | 'pulse';
  /** 16 bước (nốt móc đơn = 0.5 phách) tạo thành vòng lặp giai điệu 2 ô nhịp 4/4 */
  lead: number[];
  harmony: number[];
  bass: number[];
}

export const BGM_THEMES: Record<Bgm8BitTheme, BgmThemeConfig> = {
  // Thị Trấn (105 BPM): ấm áp, êm dịu kiểu RPG cổ điển (F trưởng)
  town: {
    id: 'town',
    bpm: 105,
    leadWave: 'triangle',
    harmonyWave: 'pulse',
    lead: [
      523.25, 0, 587.33, 659.25, 698.46, 0, 659.25, 587.33,
      523.25, 0, 440.0, 523.25, 440.0, 0, 392.0, 0,
    ],
    harmony: [
      349.23, 0, 0, 440.0, 392.0, 0, 0, 349.23,
      329.63, 0, 0, 349.23, 293.66, 0, 261.63, 0,
    ],
    bass: [
      174.61, 0, 220.0, 0, 196.0, 0, 261.63, 0,
      164.81, 0, 220.0, 0, 146.83, 0, 196.0, 0,
    ],
  },
  // Thảo Nguyên (120 BPM): phiêu lưu tươi sáng (C trưởng)
  meadow: {
    id: 'meadow',
    bpm: 120,
    leadWave: 'pulse',
    harmonyWave: 'triangle',
    lead: [
      523.25, 659.25, 783.99, 0, 659.25, 587.33, 523.25, 0,
      440.0, 523.25, 659.25, 783.99, 659.25, 587.33, 493.88, 0,
    ],
    harmony: [
      329.63, 0, 392.0, 0, 349.23, 0, 329.63, 0,
      261.63, 0, 329.63, 0, 293.66, 0, 246.94, 0,
    ],
    bass: [
      130.81, 0, 196.0, 130.81, 146.83, 0, 196.0, 146.83,
      110.0, 0, 164.81, 110.0, 123.47, 0, 196.0, 0,
    ],
  },
  // Chợ Đồng Hồ (130 BPM): nhịp cơ khí lách tách steampunk (D thứ)
  clockwork: {
    id: 'clockwork',
    bpm: 130,
    leadWave: 'square',
    harmonyWave: 'pulse',
    lead: [
      587.33, 698.46, 880.0, 698.46, 659.25, 0, 587.33, 523.25,
      587.33, 659.25, 698.46, 880.0, 987.77, 880.0, 698.46, 659.25,
    ],
    harmony: [
      293.66, 349.23, 440.0, 349.23, 329.63, 0, 293.66, 0,
      293.66, 329.63, 349.23, 440.0, 466.16, 440.0, 349.23, 0,
    ],
    bass: [
      146.83, 220.0, 146.83, 220.0, 130.81, 196.0, 130.81, 196.0,
      116.54, 174.61, 116.54, 174.61, 110.0, 164.81, 110.0, 164.81,
    ],
  },
  // Thành Trì Hắc Diện Thạch (138 BPM): kịch tính, u tối (E thứ)
  citadel: {
    id: 'citadel',
    bpm: 138,
    leadWave: 'pulse',
    harmonyWave: 'square',
    lead: [
      659.25, 0, 783.99, 739.99, 659.25, 493.88, 587.33, 0,
      659.25, 783.99, 987.77, 880.0, 783.99, 739.99, 659.25, 493.88,
    ],
    harmony: [
      329.63, 0, 392.0, 369.99, 329.63, 0, 293.66, 0,
      329.63, 392.0, 493.88, 440.0, 392.0, 369.99, 329.63, 0,
    ],
    bass: [
      82.41, 82.41, 164.81, 82.41, 98.0, 98.0, 146.83, 98.0,
      110.0, 110.0, 164.81, 110.0, 123.47, 123.47, 110.0, 98.0,
    ],
  },
  // Boss / Đại Chiến (148 BPM): dồn dập tốc độ cao (F# thứ)
  boss: {
    id: 'boss',
    bpm: 148,
    leadWave: 'square',
    harmonyWave: 'pulse',
    lead: [
      739.99, 880.0, 1108.73, 880.0, 987.77, 880.0, 739.99, 659.25,
      739.99, 880.0, 1108.73, 1318.51, 1108.73, 987.77, 880.0, 739.99,
    ],
    harmony: [
      369.99, 440.0, 554.37, 440.0, 493.88, 440.0, 369.99, 329.63,
      369.99, 440.0, 554.37, 659.25, 554.37, 493.88, 440.0, 369.99,
    ],
    bass: [
      92.5, 185.0, 92.5, 185.0, 110.0, 220.0, 110.0, 220.0,
      123.47, 246.94, 123.47, 246.94, 138.59, 123.47, 110.0, 92.5,
    ],
  },
};

export interface BgmEngineState {
  enabled: boolean;
  volume: number;
  theme: Bgm8BitTheme;
  urgent: boolean;
  intensity: BgmIntensity;
  ducked: boolean;
  playing: boolean;
  effectiveBpm: number;
}

type BgmListener = (state: BgmEngineState) => void;
type AudioContextCtor = new () => AudioContext;

export interface Bgm8BitEngine {
  playTheme: (theme: Bgm8BitTheme) => void;
  stop: () => void;
  setUrgentMode: (urgent: boolean) => void;
  setBgmIntensity: (intensity: BgmIntensity) => void;
  setDucked: (ducked: boolean) => void;
  duck: (ducked: boolean) => void;
  isEnabled: () => boolean;
  setEnabled: (enabled: boolean) => boolean;
  toggleEnabled: () => boolean;
  getVolume: () => number;
  setVolume: (volume: number) => number;
  getTheme: () => Bgm8BitTheme;
  isUrgentMode: () => boolean;
  getIntensity: () => BgmIntensity;
  isDucked: () => boolean;
  getBaseBpm: (theme?: Bgm8BitTheme) => number;
  getEffectiveBpm: () => number;
  getStepDurationMs: () => number;
  getState: () => BgmEngineState;
  subscribe: (listener: BgmListener) => () => void;
  unlockAudio: () => void;
}

function getSafeStorage(): Storage | null {
  try {
    if (typeof globalThis === 'undefined' || !('localStorage' in globalThis)) {
      return null;
    }
    const s = globalThis.localStorage;
    if (!s || typeof s.getItem !== 'function' || typeof s.setItem !== 'function') {
      return null;
    }
    return s;
  } catch {
    return null;
  }
}

function clampBgmVolume(value: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    return DEFAULT_BGM_VOLUME;
  }
  return Math.max(0, Math.min(1, value));
}

function getAudioContextCtor(): AudioContextCtor | null {
  try {
    const scope = (typeof window !== 'undefined' ? window : globalThis) as unknown as {
      AudioContext?: AudioContextCtor;
      webkitAudioContext?: AudioContextCtor;
    };
    return scope?.AudioContext || scope?.webkitAudioContext || null;
  } catch {
    return null;
  }
}

function createPulseWave(ctx: AudioContext): PeriodicWave | null {
  try {
    if (typeof ctx.createPeriodicWave !== 'function') return null;
    // 25% duty cycle pulse wave harmonics (âm sắc NES/GameBoy cổ điển)
    const harmonics = 12;
    const real = new Float32Array(harmonics + 1);
    const imag = new Float32Array(harmonics + 1);
    const duty = 0.25;
    for (let n = 1; n <= harmonics; n += 1) {
      imag[n] = (2 / (n * Math.PI)) * Math.sin(n * Math.PI * duty);
    }
    return ctx.createPeriodicWave(real, imag, { disableNormalization: false });
  } catch {
    return null;
  }
}

export function createBgmEngine(): Bgm8BitEngine {
  let audioCtx: AudioContext | null = null;
  let masterGain: GainNode | null = null;
  let pulseWave: PeriodicWave | null = null;
  let timerId: ReturnType<typeof setInterval> | null = null;
  let stepIndex = 0;
  let currentTheme: Bgm8BitTheme = 'town';
  let urgentMode = false;
  let intensity: BgmIntensity = 'normal';
  let ducked = false;
  let wantPlaying = false;
  let userUnlocked = false;
  let unlockAttached = false;

  const listeners = new Set<BgmListener>();

  // Đọc cấu hình từ localStorage nếu có
  const readStoredEnabled = (): boolean => {
    const storage = getSafeStorage();
    if (!storage) return DEFAULT_BGM_ENABLED;
    try {
      const raw = storage.getItem(BGM_ENABLED_STORAGE_KEY);
      if (raw === 'false' || raw === '0') return false;
      if (raw === 'true' || raw === '1') return true;
      return DEFAULT_BGM_ENABLED;
    } catch {
      return DEFAULT_BGM_ENABLED;
    }
  };

  const readStoredVolume = (): number => {
    const storage = getSafeStorage();
    if (!storage) return DEFAULT_BGM_VOLUME;
    try {
      const raw = storage.getItem(BGM_VOLUME_STORAGE_KEY);
      if (raw === null || raw.trim() === '') return DEFAULT_BGM_VOLUME;
      return clampBgmVolume(Number(raw));
    } catch {
      return DEFAULT_BGM_VOLUME;
    }
  };

  let enabled = readStoredEnabled();
  let volume = readStoredVolume();

  const getBaseBpm = (theme: Bgm8BitTheme = currentTheme): number => {
    return BGM_THEMES[theme]?.bpm ?? BGM_THEMES.town.bpm;
  };

  const getEffectiveBpm = (): number => {
    const base = getBaseBpm(currentTheme);
    const multiplier =
      intensity === 'enrage'
        ? BGM_ENRAGE_TEMPO_MULTIPLIER
        : urgentMode
          ? BGM_URGENT_TEMPO_MULTIPLIER
          : 1.0;
    return Number((base * multiplier).toFixed(2));
  };

  const getStepDurationMs = (): number => {
    // Mỗi bước là 1 nốt móc đơn (1/2 phách)
    const bpm = Math.max(40, getEffectiveBpm());
    return Math.max(60, Math.round((60000 / bpm) / 2));
  };

  const getMixerBgmScale = (): number => {
    const effective = getEffectiveChannelVolume(loadAudioMixerSettings(), 'bgm');
    return effective / DEFAULT_AUDIO_MIXER_SETTINGS.bgmVolume;
  };

  const computeMasterGainValue = (): number => {
    const mixerScale = getMixerBgmScale();
    if (!enabled || !wantPlaying || volume <= 0.005 || mixerScale <= 0.005) {
      return 0.0001;
    }
    // Giữ mức âm lượng êm tai (~0.24 ở volume 1.0) để không bao giờ át SFX & TTS
    const baseGain = volume * 0.24 * mixerScale;
    return Math.max(0.0001, ducked ? baseGain * BGM_DUCK_GAIN_FACTOR : baseGain);
  };

  const syncMasterGain = () => {
    try {
      if (!audioCtx || !masterGain) return;
      const now = audioCtx.currentTime ?? 0;
      const target = computeMasterGainValue();
      if (typeof masterGain.gain.setTargetAtTime === 'function') {
        masterGain.gain.setTargetAtTime(target, now, 0.06);
      } else {
        masterGain.gain.setValueAtTime(target, now);
      }
    } catch {
      // Safe no-op in mocked environments
    }
  };

  const ensureAudioContext = (): boolean => {
    if (!userUnlocked) return false;
    try {
      const Ctor = getAudioContextCtor();
      if (!Ctor) return false;

      if (!audioCtx || audioCtx.state === 'closed') {
        audioCtx = new Ctor();
        masterGain = audioCtx.createGain();
        masterGain.gain.setValueAtTime(computeMasterGainValue(), audioCtx.currentTime ?? 0);
        masterGain.connect(audioCtx.destination);
        pulseWave = createPulseWave(audioCtx);
      }
      if (audioCtx.state === 'suspended' && typeof audioCtx.resume === 'function') {
        const res = audioCtx.resume();
        if (res && typeof res.catch === 'function') {
          res.catch(() => {});
        }
      }
      syncMasterGain();
      return true;
    } catch {
      return false;
    }
  };

  const scheduleNote = (
    freq: number,
    durationSec: number,
    wave: 'square' | 'triangle' | 'pulse',
    noteGain: number,
    delaySec = 0
  ) => {
    try {
      if (!audioCtx || !masterGain || freq <= 0 || durationSec <= 0) return;
      if (audioCtx.state !== 'running') return;

      const startTime = (audioCtx.currentTime ?? 0) + delaySec;
      const osc = audioCtx.createOscillator();
      const env = audioCtx.createGain();

      if (wave === 'pulse' && pulseWave && typeof osc.setPeriodicWave === 'function') {
        osc.setPeriodicWave(pulseWave);
      } else {
        osc.type = wave === 'pulse' ? 'square' : wave;
      }

      osc.frequency.setValueAtTime(freq, startTime);

      const peak = Math.max(0.0002, noteGain);
      env.gain.setValueAtTime(0.0001, startTime);
      env.gain.linearRampToValueAtTime(peak, startTime + Math.min(0.012, durationSec * 0.25));
      env.gain.exponentialRampToValueAtTime(0.0001, startTime + durationSec);

      osc.connect(env);
      env.connect(masterGain);

      osc.start(startTime);
      osc.stop(startTime + durationSec + 0.02);
    } catch {
      // Never throw on Web Audio failure
    }
  };

  const clearTimer = () => {
    if (timerId !== null) {
      clearInterval(timerId);
      timerId = null;
    }
  };

  const restartSequencer = () => {
    clearTimer();
    if (!enabled || !wantPlaying || volume <= 0.005 || getMixerBgmScale() <= 0.005) return;
    if (typeof setInterval !== 'function') return;

    const stepMs = getStepDurationMs();
    const stepSec = stepMs / 1000;

    timerId = setInterval(() => {
      if (!enabled || !wantPlaying || volume <= 0.005 || getMixerBgmScale() <= 0.005) return;
      if (!audioCtx || audioCtx.state !== 'running') return;

      const cfg = BGM_THEMES[currentTheme] ?? BGM_THEMES.town;
      const idx = stepIndex % cfg.lead.length;

      const leadFreq = cfg.lead[idx];
      const harmFreq = cfg.harmony[idx];
      const bassFreq = cfg.bass[idx];

      if (leadFreq > 0) {
        scheduleNote(leadFreq, stepSec * 0.82, cfg.leadWave, 0.28);
      }
      if (harmFreq > 0) {
        scheduleNote(harmFreq, stepSec * 0.72, cfg.harmonyWave, 0.14);
      }
      if (bassFreq > 0) {
        if (intensity === 'enrage') {
          // Boss Phase 2 Enrage: Bass arpeggio dồn dập (gốc -> quãng 5 -> quãng 8) + lớp nhịp 8-bit dồn
          const subStep = stepSec * 0.34;
          scheduleNote(bassFreq, subStep, 'triangle', 0.38, 0);
          scheduleNote(bassFreq * 1.5, subStep, 'square', 0.22, stepSec * 0.33);
          scheduleNote(bassFreq * 2.0, subStep, 'triangle', 0.28, stepSec * 0.66);
        } else if (urgentMode) {
          // Chế độ căng thẳng (<30% HP): Bass arpeggio nhanh (gốc -> quãng 5)
          const halfStep = stepSec * 0.45;
          scheduleNote(bassFreq, halfStep, 'triangle', 0.34, 0);
          scheduleNote(bassFreq * 1.5, halfStep, 'triangle', 0.26, stepSec * 0.48);
        } else {
          scheduleNote(bassFreq, stepSec * 0.88, 'triangle', 0.32);
        }
      }

      if (intensity === 'enrage') {
        // Lớp nhịp trống 8-bit dồn khi Boss cuồng nộ (kick trầm ở phách chẵn, hi-hat/snare pulse ở phách lẻ)
        const isDownbeat = idx % 2 === 0;
        if (isDownbeat) {
          scheduleNote(68, Math.min(0.065, stepSec * 0.42), 'triangle', 0.28, 0);
        } else {
          scheduleNote(880, Math.min(0.032, stepSec * 0.24), 'square', 0.08, 0);
        }
      }

      stepIndex += 1;
    }, stepMs);
  };

  const getState = (): BgmEngineState => ({
    enabled,
    volume,
    theme: currentTheme,
    urgent: urgentMode,
    intensity,
    ducked,
    playing: wantPlaying && enabled && volume > 0.005,
    effectiveBpm: getEffectiveBpm(),
  });

  const notify = () => {
    const snap = getState();
    for (const listener of listeners) {
      try {
        listener(snap);
      } catch {
        // Ignore subscriber errors
      }
    }
  };

  const unlockAudio = () => {
    userUnlocked = true;
    if (enabled && wantPlaying) {
      ensureAudioContext();
      if (timerId === null) {
        restartSequencer();
      }
    }
  };

  const attachAutoplayUnlock = () => {
    if (unlockAttached) return;
    try {
      if (typeof window === 'undefined' || typeof window.addEventListener !== 'function') {
        return;
      }
      unlockAttached = true;
      const onFirstInteraction = () => {
        unlockAudio();
      };
      window.addEventListener('click', onFirstInteraction, { once: true, passive: true });
      window.addEventListener('pointerdown', onFirstInteraction, {
        once: true,
        passive: true,
      });
      window.addEventListener('keydown', onFirstInteraction, {
        once: true,
        passive: true,
      });
    } catch {
      // Safe fallback
    }
  };

  const playTheme = (theme: Bgm8BitTheme) => {
    try {
      const safeTheme: Bgm8BitTheme = BGM_THEMES[theme] ? theme : 'town';
      const themeChanged = safeTheme !== currentTheme;
      currentTheme = safeTheme;
      wantPlaying = true;
      // Tự trả về cường độ normal ngay khi đổi sang bản nhạc Thị Trấn
      if (safeTheme === 'town' && intensity !== 'normal') {
        intensity = 'normal';
      }
      if (themeChanged) {
        stepIndex = 0;
      }

      attachAutoplayUnlock();
      if (enabled && volume > 0.005) {
        ensureAudioContext();
        if (themeChanged || timerId === null) {
          restartSequencer();
        }
        syncMasterGain();
      } else {
        clearTimer();
      }
      notify();
    } catch {
      // Never throw in unsupported environments
    }
  };

  const stop = () => {
    try {
      wantPlaying = false;
      intensity = 'normal';
      clearTimer();
      syncMasterGain();
      notify();
    } catch {
      // Never throw
    }
  };

  const setUrgentMode = (urgent: boolean) => {
    try {
      const normalized = Boolean(urgent);
      if (normalized === urgentMode) return;
      urgentMode = normalized;
      if (wantPlaying && enabled && volume > 0.005) {
        restartSequencer();
      }
      notify();
    } catch {
      // Never throw
    }
  };

  const setBgmIntensity = (nextIntensity: BgmIntensity) => {
    try {
      const normalized: BgmIntensity = nextIntensity === 'enrage' ? 'enrage' : 'normal';
      if (normalized === intensity) return;
      intensity = normalized;
      if (wantPlaying && enabled && volume > 0.005) {
        restartSequencer();
      }
      notify();
    } catch {
      // Never throw
    }
  };

  const setDucked = (isDucked: boolean) => {
    try {
      const normalized = Boolean(isDucked);
      if (normalized === ducked) return;
      ducked = normalized;
      syncMasterGain();
      notify();
    } catch {
      // Never throw
    }
  };

  const setEnabled = (nextEnabled: boolean): boolean => {
    try {
      enabled = Boolean(nextEnabled);
      const storage = getSafeStorage();
      if (storage) {
        try {
          storage.setItem(BGM_ENABLED_STORAGE_KEY, String(enabled));
        } catch {
          // Ignore storage quota errors
        }
      }
      if (enabled) {
        attachAutoplayUnlock();
        if (wantPlaying) {
          ensureAudioContext();
          restartSequencer();
        }
      } else {
        clearTimer();
      }
      syncMasterGain();
      notify();
    } catch {
      // Never throw
    }
    return enabled;
  };

  const toggleEnabled = (): boolean => {
    userUnlocked = true;
    return setEnabled(!enabled);
  };

  const setVolume = (nextVolume: number): number => {
    try {
      volume = clampBgmVolume(nextVolume);
      const storage = getSafeStorage();
      if (storage) {
        try {
          storage.setItem(BGM_VOLUME_STORAGE_KEY, String(volume));
        } catch {
          // Ignore storage quota errors
        }
      }
      if (volume <= 0.005) {
        clearTimer();
      } else if (enabled && wantPlaying && timerId === null) {
        ensureAudioContext();
        restartSequencer();
      }
      syncMasterGain();
      notify();
    } catch {
      // Never throw
    }
    return volume;
  };

  const subscribe = (listener: BgmListener): (() => void) => {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  };

  subscribeAudioMixer(() => {
    const mixerScale = getMixerBgmScale();
    if (mixerScale <= 0.005) {
      clearTimer();
    } else if (enabled && wantPlaying && volume > 0.005 && timerId === null) {
      ensureAudioContext();
      restartSequencer();
    }
    syncMasterGain();
    notify();
  });

  return {
    playTheme,
    stop,
    setUrgentMode,
    setBgmIntensity,
    setDucked,
    duck: setDucked,
    isEnabled: () => enabled,
    setEnabled,
    toggleEnabled,
    getVolume: () => volume,
    setVolume,
    getTheme: () => currentTheme,
    isUrgentMode: () => urgentMode,
    getIntensity: () => intensity,
    isDucked: () => ducked,
    getBaseBpm,
    getEffectiveBpm,
    getStepDurationMs,
    getState,
    subscribe,
    unlockAudio,
  };
}

export const bgm8bit = createBgmEngine();

export function setBgmIntensity(intensity: BgmIntensity): void {
  bgm8bit.setBgmIntensity(intensity);
}
