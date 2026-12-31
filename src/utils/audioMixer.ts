export const AUDIO_MIXER_STORAGE_KEY = 'lexiquest_audio_mixer_v1';

export type AudioChannel = 'bgm' | 'sfx' | 'voice';

export interface AudioMixerSettings {
  bgmVolume: number;
  sfxVolume: number;
  voiceVolume: number;
  muted: boolean;
}

export const DEFAULT_AUDIO_MIXER_SETTINGS: Readonly<AudioMixerSettings> = {
  bgmVolume: 0.5,
  sfxVolume: 0.8,
  voiceVolume: 1.0,
  muted: false,
};

type AudioMixerListener = (settings: AudioMixerSettings) => void;

const listeners = new Set<AudioMixerListener>();

function getSafeStorage(explicit?: Storage | null): Storage | null {
  if (explicit !== undefined) return explicit;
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

export function clampVolume(value: number, fallback = 0): number {
  const safeFallback =
    typeof fallback === 'number' && Number.isFinite(fallback)
      ? Math.max(0, Math.min(1, fallback))
      : 0;
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    return safeFallback;
  }
  return Math.max(0, Math.min(1, value));
}

export function normalizeAudioMixerSettings(raw: unknown): AudioMixerSettings {
  if (!raw || typeof raw !== 'object') {
    return { ...DEFAULT_AUDIO_MIXER_SETTINGS };
  }
  const obj = raw as Partial<Record<keyof AudioMixerSettings, unknown>>;
  return {
    bgmVolume: clampVolume(
      typeof obj.bgmVolume === 'number' ? obj.bgmVolume : Number(obj.bgmVolume),
      DEFAULT_AUDIO_MIXER_SETTINGS.bgmVolume
    ),
    sfxVolume: clampVolume(
      typeof obj.sfxVolume === 'number' ? obj.sfxVolume : Number(obj.sfxVolume),
      DEFAULT_AUDIO_MIXER_SETTINGS.sfxVolume
    ),
    voiceVolume: clampVolume(
      typeof obj.voiceVolume === 'number' ? obj.voiceVolume : Number(obj.voiceVolume),
      DEFAULT_AUDIO_MIXER_SETTINGS.voiceVolume
    ),
    muted: Boolean(obj.muted),
  };
}

export function loadAudioMixerSettings(
  storage?: Storage | null
): AudioMixerSettings {
  const target = getSafeStorage(storage);
  if (!target) {
    return { ...DEFAULT_AUDIO_MIXER_SETTINGS };
  }
  try {
    const raw = target.getItem(AUDIO_MIXER_STORAGE_KEY);
    if (!raw) {
      return { ...DEFAULT_AUDIO_MIXER_SETTINGS };
    }
    const parsed: unknown = JSON.parse(raw);
    return normalizeAudioMixerSettings(parsed);
  } catch {
    return { ...DEFAULT_AUDIO_MIXER_SETTINGS };
  }
}

function notifyListeners(settings: AudioMixerSettings): void {
  const snapshot: AudioMixerSettings = { ...settings };
  for (const listener of listeners) {
    try {
      listener(snapshot);
    } catch {
      // Ignore subscriber errors
    }
  }
}

export function saveAudioMixerSettings(
  settings: AudioMixerSettings,
  storage?: Storage | null
): AudioMixerSettings {
  const normalized = normalizeAudioMixerSettings(settings);
  const target = getSafeStorage(storage);
  if (target) {
    try {
      target.setItem(AUDIO_MIXER_STORAGE_KEY, JSON.stringify(normalized));
    } catch {
      // Ignore quota / security errors
    }
  }
  notifyListeners(normalized);
  return normalized;
}

export function updateAudioMixerSettings(
  patch: Partial<AudioMixerSettings>,
  storage?: Storage | null
): AudioMixerSettings {
  const current = loadAudioMixerSettings(storage);
  return saveAudioMixerSettings({ ...current, ...patch }, storage);
}

export function getEffectiveChannelVolume(
  settings: AudioMixerSettings,
  channel: AudioChannel
): number {
  if (settings.muted) return 0;
  switch (channel) {
    case 'bgm':
      return clampVolume(settings.bgmVolume, DEFAULT_AUDIO_MIXER_SETTINGS.bgmVolume);
    case 'sfx':
      return clampVolume(settings.sfxVolume, DEFAULT_AUDIO_MIXER_SETTINGS.sfxVolume);
    case 'voice':
      return clampVolume(settings.voiceVolume, DEFAULT_AUDIO_MIXER_SETTINGS.voiceVolume);
    default:
      return 0;
  }
}

export function getEffectiveVoiceVolume(): number {
  return getEffectiveChannelVolume(loadAudioMixerSettings(), 'voice');
}

export function subscribeAudioMixer(listener: AudioMixerListener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
