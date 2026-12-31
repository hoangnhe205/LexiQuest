import type { SpeechLocale } from '../types/languagePack';
import { getEffectiveVoiceVolume } from './audioMixer';

/**
 * Selects the best matching SpeechSynthesisVoice for a target locale.
 * Matches exact locale (e.g. `ja-jp`) first, then language prefix (e.g. `ja`).
 */
export function pickVoiceForLocale(
  voices: readonly SpeechSynthesisVoice[],
  locale: SpeechLocale
): SpeechSynthesisVoice | undefined {
  if (!Array.isArray(voices) || voices.length === 0) return undefined;
  const targetLower = locale.toLowerCase();
  const prefix = targetLower.split('-')[0];

  return (
    voices.find((v) => v.lang.toLowerCase() === targetLower) ??
    voices.find((v) => v.lang.toLowerCase().startsWith(targetLower)) ??
    voices.find((v) => v.lang.toLowerCase().startsWith(`${prefix}-`)) ??
    voices.find((v) => v.lang.toLowerCase().startsWith(prefix))
  );
}

export interface BrowserTtsOptions {
  locale?: SpeechLocale;
  rate?: number;
  onStart?: () => void;
  onEnd?: () => void;
  onError?: () => void;
}

/**
 * Speaks text using the browser Web Speech API with locale-aware voice selection.
 * Returns `true` if speech synthesis was invoked, `false` if unavailable.
 */
export function speakWithBrowserTts(
  text: string,
  options: BrowserTtsOptions = {}
): boolean {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    options.onError?.();
    return false;
  }

  const clean = String(text ?? '').trim();
  if (!clean) {
    options.onError?.();
    return false;
  }

  const locale: SpeechLocale = options.locale ?? 'en-US';
  const voiceVolume = getEffectiveVoiceVolume();
  if (voiceVolume <= 0) {
    options.onEnd?.();
    return false;
  }

  try {
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(clean);
    utterance.lang = locale;
    utterance.rate = typeof options.rate === 'number' ? options.rate : 1.0;
    utterance.volume = voiceVolume;

    const voices = window.speechSynthesis.getVoices();
    const matchedVoice = pickVoiceForLocale(voices, locale);
    if (matchedVoice) {
      utterance.voice = matchedVoice;
    }

    if (options.onStart) utterance.onstart = options.onStart;
    if (options.onEnd) utterance.onend = options.onEnd;
    if (options.onError) utterance.onerror = options.onError;

    window.speechSynthesis.speak(utterance);
    return true;
  } catch {
    options.onError?.();
    return false;
  }
}
