// 8-bit Web Audio API synthesizer & Chiptune BGM sequencer for LexiQuest
import {
  DEFAULT_AUDIO_MIXER_SETTINGS,
  getEffectiveChannelVolume,
  loadAudioMixerSettings,
} from './audioMixer';
import { bgm8bit } from './bgm8bit';
import { getVolume as getSfxVolume, isMuted as isSfxMuted } from './sfx8bit';

export type BgmTheme = 'meadow' | 'clockwork' | 'citadel' | 'tower';

let audioCtx: AudioContext | null = null;

function getCtx(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (!audioCtx) {
    const AudioContextCtor =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioContextCtor) return null;
    audioCtx = new AudioContextCtor();
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

function playTone(
  freq: number,
  duration: number,
  type: OscillatorType = 'square',
  volume = 0.08,
  delay = 0,
  endFreq?: number
) {
  try {
    const ctx = getCtx();
    if (!ctx || freq <= 0) return;

    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq !== undefined) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), now + duration);
    }

    gain.gain.setValueAtTime(Math.max(0.0001, volume), now);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start(now);
    osc.stop(now + duration + 0.015);
  } catch {
    // Ignore audio synthesis errors in unsupported environments
  }
}

function playSfxTone(
  enabled: boolean,
  freq: number,
  duration: number,
  type: OscillatorType = 'square',
  volume = 0.08,
  delay = 0,
  endFreq?: number
) {
  if (!enabled || isSfxMuted()) return;
  const mixerSfx = getEffectiveChannelVolume(loadAudioMixerSettings(), 'sfx');
  if (mixerSfx <= 0) return;
  const volScale =
    (getSfxVolume() / 0.35) * (mixerSfx / DEFAULT_AUDIO_MIXER_SETTINGS.sfxVolume);
  if (volScale <= 0) return;
  playTone(freq, duration, type, volume * volScale, delay, endFreq);
}

// --- Chiptune BGM Engine ---
interface BgmPattern {
  stepMs: number;
  leadType: OscillatorType;
  lead: number[];
  bass: number[];
}

const BGM_PATTERNS: Record<BgmTheme, BgmPattern> = {
  // Thảo Nguyên: giai điệu phiêu lưu vui tươi (C trưởng / A thứ)
  meadow: {
    stepMs: 220,
    leadType: 'triangle',
    lead: [
      523.25, 0, 659.25, 783.99, 659.25, 0, 587.33, 523.25,
      440.0, 0, 523.25, 659.25, 587.33, 0, 493.88, 0,
    ],
    bass: [
      130.81, 0, 196.0, 0, 146.83, 0, 196.0, 0,
      110.0, 0, 164.81, 0, 123.47, 0, 196.0, 0,
    ],
  },
  // Chợ Đồng Hồ: nhịp đồng hồ steampunk lách tách (D thứ)
  clockwork: {
    stepMs: 195,
    leadType: 'square',
    lead: [
      587.33, 698.46, 880.0, 698.46, 659.25, 0, 587.33, 523.25,
      587.33, 659.25, 698.46, 880.0, 987.77, 880.0, 698.46, 0,
    ],
    bass: [
      146.83, 220.0, 146.83, 220.0, 130.81, 196.0, 130.81, 196.0,
      116.54, 174.61, 116.54, 174.61, 110.0, 164.81, 110.0, 0,
    ],
  },
  // Thành Trì Hắc Diện Thạch: dồn dập kịch tính (E thứ)
  citadel: {
    stepMs: 175,
    leadType: 'sawtooth',
    lead: [
      659.25, 0, 783.99, 739.99, 659.25, 493.88, 587.33, 0,
      659.25, 783.99, 987.77, 880.0, 783.99, 739.99, 659.25, 0,
    ],
    bass: [
      82.41, 82.41, 164.81, 82.41, 98.0, 98.0, 146.83, 98.0,
      110.0, 110.0, 164.81, 110.0, 123.47, 123.47, 110.0, 98.0,
    ],
  },
  // Tháp Vô Tận: tốc độ cao roguelike (F# thứ)
  tower: {
    stepMs: 160,
    leadType: 'square',
    lead: [
      739.99, 880.0, 1108.73, 880.0, 987.77, 880.0, 739.99, 659.25,
      739.99, 880.0, 1108.73, 1318.51, 1108.73, 987.77, 880.0, 0,
    ],
    bass: [
      92.5, 185.0, 92.5, 185.0, 110.0, 220.0, 110.0, 220.0,
      123.47, 246.94, 123.47, 246.94, 138.59, 123.47, 110.0, 92.5,
    ],
  },
};

let bgmTimer: number | null = null;
let bgmStep = 0;
let bgmTheme: BgmTheme = 'meadow';
let bgmEnabled = false;
let bgmVolume = 0.35;
let bgmDucked = false;

function scheduleBgmLoop() {
  if (typeof window === 'undefined') return;
  if (bgmTimer !== null) {
    window.clearInterval(bgmTimer);
    bgmTimer = null;
  }
  if (!bgmEnabled || bgmVolume <= 0.01) return;

  const pattern = BGM_PATTERNS[bgmTheme];
  bgmTimer = window.setInterval(() => {
    if (!bgmEnabled || bgmVolume <= 0.01) return;
    const ctx = audioCtx;
    // Chỉ phát khi trình duyệt đã mở khóa AudioContext (sau lần click đầu tiên)
    if (!ctx || ctx.state !== 'running') return;

    const idx = bgmStep % pattern.lead.length;
    const mixerBgmScale =
      getEffectiveChannelVolume(loadAudioMixerSettings(), 'bgm') /
      DEFAULT_AUDIO_MIXER_SETTINGS.bgmVolume;
    if (mixerBgmScale <= 0.005) return;
    const duckMult = bgmDucked ? 0.15 : 1;
    const leadFreq = pattern.lead[idx];
    const bassFreq = pattern.bass[idx];

    if (leadFreq > 0) {
      playTone(
        leadFreq,
        (pattern.stepMs / 1000) * 0.85,
        pattern.leadType,
        0.024 * bgmVolume * mixerBgmScale * duckMult
      );
    }
    if (bassFreq > 0) {
      playTone(
        bassFreq,
        (pattern.stepMs / 1000) * 0.9,
        'triangle',
        0.03 * bgmVolume * mixerBgmScale * duckMult
      );
    }
    bgmStep += 1;
  }, pattern.stepMs);
}

export const bgm = {
  play(theme: BgmTheme, enabled: boolean, volume = bgmVolume) {
    bgmTheme = theme;
    bgmEnabled = enabled;
    bgmVolume = Math.max(0, Math.min(1, volume));
    if (!enabled) {
      this.stop();
      return;
    }
    getCtx();
    scheduleBgmLoop();
  },

  setVolume(volume: number) {
    bgmVolume = Math.max(0, Math.min(1, volume));
    if (bgmVolume <= 0.01) {
      this.stop();
    } else if (bgmEnabled && bgmTimer === null) {
      scheduleBgmLoop();
    }
  },

  setEnabled(enabled: boolean) {
    bgmEnabled = enabled;
    if (enabled) {
      getCtx();
      scheduleBgmLoop();
    } else {
      this.stop();
    }
  },

  duck(isDucked: boolean) {
    bgmDucked = isDucked;
    bgm8bit.setDucked(isDucked);
  },

  stop() {
    if (bgmTimer !== null && typeof window !== 'undefined') {
      window.clearInterval(bgmTimer);
      bgmTimer = null;
    }
  },
};

export const sfx = {
  click(enabled: boolean) {
    playSfxTone(enabled, 540, 0.05, 'square', 0.04, 0, 720);
  },

  slash(enabled: boolean) {
    playSfxTone(enabled, 380, 0.09, 'sawtooth', 0.08, 0, 140);
    playSfxTone(enabled, 620, 0.08, 'square', 0.06, 0.05, 880);
  },

  heavyCharge(enabled: boolean) {
    playSfxTone(enabled, 220, 0.14, 'sawtooth', 0.07, 0, 440);
    playSfxTone(enabled, 330, 0.16, 'triangle', 0.08, 0.09, 660);
  },

  critSpell(enabled: boolean) {
    playSfxTone(enabled, 523.25, 0.09, 'square', 0.08, 0);
    playSfxTone(enabled, 659.25, 0.09, 'square', 0.08, 0.07);
    playSfxTone(enabled, 783.99, 0.12, 'square', 0.09, 0.14);
    playSfxTone(enabled, 1046.5, 0.22, 'triangle', 0.1, 0.22);
  },

  parry(enabled: boolean) {
    playSfxTone(enabled, 980, 0.07, 'triangle', 0.1, 0, 1480);
    playSfxTone(enabled, 740, 0.11, 'square', 0.07, 0.06, 1180);
  },

  dodge(enabled: boolean) {
    playSfxTone(enabled, 680, 0.08, 'sine', 0.08, 0, 1240);
    playSfxTone(enabled, 920, 0.12, 'triangle', 0.07, 0.06, 1520);
  },

  timerTick(enabled: boolean, urgent = false) {
    playSfxTone(enabled, urgent ? 880 : 620, 0.04, 'square', urgent ? 0.06 : 0.035);
  },

  monsterHit(enabled: boolean) {
    playSfxTone(enabled, 190, 0.16, 'sawtooth', 0.1, 0, 65);
    playSfxTone(enabled, 130, 0.12, 'square', 0.07, 0.06, 55);
  },

  heavyMonsterHit(enabled: boolean) {
    playSfxTone(enabled, 150, 0.24, 'sawtooth', 0.12, 0, 45);
    playSfxTone(enabled, 95, 0.22, 'square', 0.1, 0.07, 40);
  },

  lootDrop(enabled: boolean) {
    playSfxTone(enabled, 587.33, 0.1, 'square', 0.07, 0);
    playSfxTone(enabled, 783.99, 0.1, 'square', 0.07, 0.09);
    playSfxTone(enabled, 1174.66, 0.22, 'triangle', 0.09, 0.18);
  },

  levelUp(enabled: boolean) {
    const notes = [523.25, 659.25, 783.99, 1046.5, 1318.5];
    notes.forEach((n, i) => {
      playSfxTone(enabled, n, i === notes.length - 1 ? 0.32 : 0.1, 'square', 0.07, i * 0.085);
    });
  },

  purify(enabled: boolean) {
    playSfxTone(enabled, 440, 0.1, 'triangle', 0.08, 0, 660);
    playSfxTone(enabled, 660, 0.14, 'triangle', 0.08, 0.1, 990);
    playSfxTone(enabled, 880, 0.22, 'sine', 0.09, 0.2, 1320);
  },

  comboUp(enabled: boolean, streak: number) {
    const base = 480 + Math.min(streak, 8) * 65;
    playSfxTone(enabled, base, 0.07, 'triangle', 0.06, 0, base * 1.25);
  },

  augmentPick(enabled: boolean) {
    playSfxTone(enabled, 440, 0.08, 'triangle', 0.07, 0);
    playSfxTone(enabled, 659.25, 0.09, 'triangle', 0.08, 0.07);
    playSfxTone(enabled, 880, 0.18, 'sine', 0.09, 0.15);
  },

  skillUnlock(enabled: boolean) {
    playSfxTone(enabled, 587.33, 0.08, 'square', 0.06, 0);
    playSfxTone(enabled, 880, 0.15, 'triangle', 0.08, 0.08);
  },
};

