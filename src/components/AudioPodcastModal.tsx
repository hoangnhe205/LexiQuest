import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  Headphones,
  ListMusic,
  Pause,
  Play,
  Radio,
  Repeat,
  Shuffle,
  SkipBack,
  SkipForward,
  Timer,
  Volume2,
  WifiOff,
  X,
} from 'lucide-react';
import type { HeroSaveState } from '../types/game';
import { apiUrl } from '../utils/apiConfig';
import { getEffectiveVoiceVolume } from '../utils/audioMixer';
import {
  buildPodcastPlaylist,
  isFallbackPlaylist,
  PODCAST_SOURCE_META,
  type PodcastSource,
  type PodcastTrack,
} from '../utils/podcastPlaylist';
import { playClick } from '../utils/sfx8bit';

interface AudioPodcastModalProps {
  hero: HeroSaveState;
  onClose: () => void;
}

type PlaybackPhase = 'idle' | 'speaking_word' | 'recalling' | 'showing_meaning' | 'speaking_example';
type PlaybackRate = 0.75 | 1.0 | 1.25;
type PauseSeconds = 1.5 | 2.5 | 4;
type SleepMinutes = 0 | 5 | 15 | 30;

const PLAYBACK_RATES: readonly PlaybackRate[] = [0.75, 1.0, 1.25];
const PAUSE_OPTIONS: readonly PauseSeconds[] = [1.5, 2.5, 4];
const SLEEP_OPTIONS: readonly SleepMinutes[] = [0, 5, 15, 30];

// Bộ nhớ đệm phía client để tái sử dụng âm thanh khi lặp bài (song song với TTS LRU Cache trên server)
const podcastClientAudioCache = new Map<string, string>();
const MAX_CLIENT_AUDIO_CACHE = 80;

function rememberClientAudio(key: string, base64: string): void {
  if (podcastClientAudioCache.has(key)) {
    podcastClientAudioCache.delete(key);
  }
  podcastClientAudioCache.set(key, base64);
  if (podcastClientAudioCache.size > MAX_CLIENT_AUDIO_CACHE) {
    const oldest = podcastClientAudioCache.keys().next().value;
    if (oldest !== undefined) {
      podcastClientAudioCache.delete(oldest);
    }
  }
}

function formatSecondsMMSS(totalSec: number): string {
  const safe = Math.max(0, Math.floor(totalSec));
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function buildOrderArray(length: number, shuffled: boolean, keepIndex?: number): number[] {
  const arr = Array.from({ length }, (_, idx) => idx);
  if (!shuffled || length <= 1) return arr;
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  if (keepIndex !== undefined && keepIndex >= 0 && keepIndex < length) {
    const pos = arr.indexOf(keepIndex);
    if (pos > 0) {
      [arr[0], arr[pos]] = [arr[pos], arr[0]];
    }
  }
  return arr;
}

export const AudioPodcastModal: React.FC<AudioPodcastModalProps> = ({
  hero,
  onClose,
}) => {
  const [source, setSource] = useState<PodcastSource>(() => {
    if ((hero.cursedQueue?.length ?? 0) > 0) return 'cursed';
    if (Object.keys(hero.lexicon ?? {}).length > 0) return 'lexicon';
    return 'lexicon';
  });

  const tracks = useMemo(() => buildPodcastPlaylist(hero, source), [hero, source]);
  const usingFallback = useMemo(() => isFallbackPlaylist(tracks), [tracks]);

  const [shuffle, setShuffle] = useState(false);
  const [repeat, setRepeat] = useState(true);
  const [playbackRate, setPlaybackRate] = useState<PlaybackRate>(1.0);
  const [pauseSec, setPauseSec] = useState<PauseSeconds>(2.5);
  const [readExample, setReadExample] = useState(true);
  const [sleepMinutes, setSleepMinutes] = useState<SleepMinutes>(0);
  const [sleepRemainingSec, setSleepRemainingSec] = useState<number>(0);

  const [playOrder, setPlayOrder] = useState<number[]>(() =>
    buildOrderArray(tracks.length, false)
  );
  const [orderCursor, setOrderCursor] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [phase, setPhase] = useState<PlaybackPhase>('idle');
  const [meaningRevealed, setMeaningRevealed] = useState(false);
  const [audioEngineLabel, setAudioEngineLabel] = useState<'AI TTS' | 'Trình duyệt'>('AI TTS');
  const [statusNote, setStatusNote] = useState<string | null>(null);
  const [showQueue, setShowQueue] = useState(false);

  // Refs quản lý dọn dẹp tuyệt đối sạch (chống chồng tiếng)
  const runTokenRef = useRef(0);
  const abortControllerRef = useRef<AbortController | null>(null);
  const activeAudioRef = useRef<HTMLAudioElement | null>(null);
  const activeTimeoutRef = useRef<number | null>(null);

  // Refs đồng bộ cài đặt mới nhất cho vòng lặp async mà không cần dừng bài giữa chừng
  const playbackRateRef = useRef(playbackRate);
  const pauseSecRef = useRef(pauseSec);
  const readExampleRef = useRef(readExample);
  const repeatRef = useRef(repeat);
  const playOrderRef = useRef(playOrder);
  const tracksRef = useRef(tracks);
  const orderCursorRef = useRef(orderCursor);

  useEffect(() => {
    playbackRateRef.current = playbackRate;
    if (activeAudioRef.current) {
      activeAudioRef.current.playbackRate = playbackRate;
    }
  }, [playbackRate]);

  useEffect(() => {
    pauseSecRef.current = pauseSec;
  }, [pauseSec]);

  useEffect(() => {
    readExampleRef.current = readExample;
  }, [readExample]);

  useEffect(() => {
    repeatRef.current = repeat;
  }, [repeat]);

  useEffect(() => {
    playOrderRef.current = playOrder;
  }, [playOrder]);

  useEffect(() => {
    tracksRef.current = tracks;
  }, [tracks]);

  useEffect(() => {
    orderCursorRef.current = orderCursor;
  }, [orderCursor]);

  const currentTrackIndex = playOrder[orderCursor] ?? 0;
  const currentTrack: PodcastTrack | undefined = tracks[currentTrackIndex] ?? tracks[0];

  const stopAllPlaybackHardware = useCallback(() => {
    runTokenRef.current += 1;

    if (abortControllerRef.current) {
      try {
        abortControllerRef.current.abort();
      } catch {
        // ignore abort errors
      }
      abortControllerRef.current = null;
    }

    if (activeTimeoutRef.current !== null) {
      window.clearTimeout(activeTimeoutRef.current);
      activeTimeoutRef.current = null;
    }

    if (activeAudioRef.current) {
      try {
        activeAudioRef.current.onended = null;
        activeAudioRef.current.onerror = null;
        activeAudioRef.current.pause();
        activeAudioRef.current.src = '';
      } catch {
        // ignore audio stop errors
      }
      activeAudioRef.current = null;
    }

    try {
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    } catch {
      // ignore speechSynthesis errors
    }
  }, []);

  // Reset thứ tự phát khi đổi nguồn hoặc độ dài danh sách thay đổi
  useEffect(() => {
    stopAllPlaybackHardware();
    setIsPlaying(false);
    setPhase('idle');
    setMeaningRevealed(false);
    const nextOrder = buildOrderArray(tracks.length, shuffle);
    setPlayOrder(nextOrder);
    playOrderRef.current = nextOrder;
    setOrderCursor(0);
    orderCursorRef.current = 0;
  }, [tracks, shuffle, stopAllPlaybackHardware]);

  // Dọn dẹp tuyệt đối khi đóng modal / unmount
  useEffect(() => {
    return () => {
      stopAllPlaybackHardware();
      try {
        if (typeof navigator !== 'undefined' && 'mediaSession' in navigator) {
          navigator.mediaSession.playbackState = 'none';
          navigator.mediaSession.setActionHandler('play', null);
          navigator.mediaSession.setActionHandler('pause', null);
          navigator.mediaSession.setActionHandler('previoustrack', null);
          navigator.mediaSession.setActionHandler('nexttrack', null);
        }
      } catch {
        // ignore unsupported mediaSession cleanup
      }
    };
  }, [stopAllPlaybackHardware]);

  // Đóng bằng phím Escape
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        stopAllPlaybackHardware();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose, stopAllPlaybackHardware]);

  const waitWithToken = useCallback((ms: number, token: number): Promise<boolean> => {
    return new Promise((resolve) => {
      if (runTokenRef.current !== token) {
        resolve(false);
        return;
      }
      activeTimeoutRef.current = window.setTimeout(() => {
        activeTimeoutRef.current = null;
        resolve(runTokenRef.current === token);
      }, ms);
    });
  }, []);

  const speakWithSpeechSynthesis = useCallback(
    (text: string, token: number): Promise<boolean> => {
      return new Promise((resolve) => {
        if (runTokenRef.current !== token) {
          resolve(false);
          return;
        }
        if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
          resolve(true);
          return;
        }
        try {
          const voiceVolume = getEffectiveVoiceVolume();
          if (voiceVolume <= 0) {
            resolve(runTokenRef.current === token);
            return;
          }
          window.speechSynthesis.cancel();
          const utterance = new SpeechSynthesisUtterance(text);
          utterance.lang = 'en-US';
          utterance.rate = playbackRateRef.current;
          utterance.volume = voiceVolume;

          let settled = false;
          const finish = () => {
            if (settled) return;
            settled = true;
            if (activeTimeoutRef.current !== null) {
              window.clearTimeout(activeTimeoutRef.current);
              activeTimeoutRef.current = null;
            }
            resolve(runTokenRef.current === token);
          };

          utterance.onend = finish;
          utterance.onerror = finish;

          // Safety guard nếu trình duyệt không kích hoạt onend cho speechSynthesis
          const guardMs = Math.max(4500, Math.min(18000, text.length * 140));
          activeTimeoutRef.current = window.setTimeout(finish, guardMs);

          window.speechSynthesis.speak(utterance);
        } catch {
          resolve(runTokenRef.current === token);
        }
      });
    },
    []
  );

  const speakTextSmart = useCallback(
    async (text: string, token: number): Promise<boolean> => {
      const cleanText = text.trim();
      if (!cleanText || runTokenRef.current !== token) return false;

      const isOffline =
        typeof navigator !== 'undefined' && navigator.onLine === false;

      if (!isOffline) {
        try {
          const cacheKey = cleanText.toLowerCase();
          let base64 = podcastClientAudioCache.get(cacheKey);

          if (!base64) {
            const controller = new AbortController();
            abortControllerRef.current = controller;
            const fetchTimeout = window.setTimeout(() => controller.abort(), 5000);
            try {
              const res = await fetch(apiUrl('/api/audio/tts'), {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                signal: controller.signal,
                body: JSON.stringify({
                  text: cleanText,
                  voiceName: 'Kore',
                }),
              });

              if (res.status === 429 || res.status === 503 || !res.ok) {
                throw new Error(`TTS_FALLBACK_${res.status}`);
              }

              const data = (await res.json()) as { audioBase64?: string };
              if (!data?.audioBase64) {
                throw new Error('TTS_EMPTY');
              }
              base64 = data.audioBase64;
              rememberClientAudio(cacheKey, base64);
            } finally {
              window.clearTimeout(fetchTimeout);
              if (abortControllerRef.current === controller) {
                abortControllerRef.current = null;
              }
            }
          }

          if (runTokenRef.current !== token) return false;

          setAudioEngineLabel('AI TTS');
          setStatusNote(null);

          return await new Promise<boolean>((resolve) => {
            if (runTokenRef.current !== token) {
              resolve(false);
              return;
            }
            const voiceVolume = getEffectiveVoiceVolume();
            if (voiceVolume <= 0) {
              resolve(runTokenRef.current === token);
              return;
            }
            const audio = new Audio(`data:audio/wav;base64,${base64}`);
            audio.playbackRate = playbackRateRef.current;
            audio.volume = voiceVolume;
            activeAudioRef.current = audio;

            let settled = false;
            const done = (ok: boolean) => {
              if (settled) return;
              settled = true;
              if (activeAudioRef.current === audio) {
                activeAudioRef.current = null;
              }
              resolve(ok && runTokenRef.current === token);
            };

            audio.onended = () => done(true);
            audio.onerror = () => done(false);

            audio
              .play()
              .catch(() => {
                // Nếu autoplay bị chặn hoặc decode lỗi → rơi về speechSynthesis
                if (activeAudioRef.current === audio) {
                  activeAudioRef.current = null;
                }
                if (runTokenRef.current !== token) {
                  done(false);
                  return;
                }
                setAudioEngineLabel('Trình duyệt');
                void speakWithSpeechSynthesis(cleanText, token).then((ok) => {
                  settled = true;
                  resolve(ok);
                });
              });
          });
        } catch (err: unknown) {
          if (runTokenRef.current !== token) return false;
          const isAbort =
            err instanceof DOMException && err.name === 'AbortError';
          if (isAbort && runTokenRef.current !== token) {
            return false;
          }
          setAudioEngineLabel('Trình duyệt');
          setStatusNote(
            'Đang dùng giọng đọc Offline trình duyệt (en-US) vì máy chủ TTS bận hoặc mất mạng.'
          );
        }
      } else {
        setAudioEngineLabel('Trình duyệt');
        setStatusNote('Chế độ Offline PWA: đang đọc bằng giọng hệ thống (en-US).');
      }

      return speakWithSpeechSynthesis(cleanText, token);
    },
    [speakWithSpeechSynthesis]
  );

  const playFromCursor = useCallback(
    async (startCursor: number) => {
      stopAllPlaybackHardware();
      const token = runTokenRef.current;
      const list = tracksRef.current;
      if (list.length === 0) {
        setIsPlaying(false);
        setPhase('idle');
        return;
      }

      setIsPlaying(true);
      let cursor =
        ((startCursor % playOrderRef.current.length) +
          playOrderRef.current.length) %
        playOrderRef.current.length;

      while (runTokenRef.current === token) {
        const order = playOrderRef.current;
        const trackIdx = order[cursor] ?? 0;
        const track = tracksRef.current[trackIdx];
        if (!track) break;

        setOrderCursor(cursor);
        orderCursorRef.current = cursor;
        setMeaningRevealed(false);

        // Bước 1: Đọc từ tiếng Anh
        setPhase('speaking_word');
        const okWord = await speakTextSmart(track.word, token);
        if (!okWord || runTokenRef.current !== token) break;

        // Bước 2: Dừng pauseSec để người học tự nhớ nghĩa
        setPhase('recalling');
        const okRecall = await waitWithToken(
          Math.round(pauseSecRef.current * 1000),
          token
        );
        if (!okRecall || runTokenRef.current !== token) break;

        // Bước 3: Hiện sáng nghĩa tiếng Việt + IPA
        setMeaningRevealed(true);
        setPhase('showing_meaning');
        const okRevealPause = await waitWithToken(750, token);
        if (!okRevealPause || runTokenRef.current !== token) break;

        // Bước 4: Đọc câu ví dụ nếu đang bật
        if (readExampleRef.current && track.exampleEn.trim()) {
          setPhase('speaking_example');
          const okEx = await speakTextSmart(track.exampleEn, token);
          if (!okEx || runTokenRef.current !== token) break;
          const okBreath = await waitWithToken(1200, token);
          if (!okBreath || runTokenRef.current !== token) break;
        } else {
          const okHold = await waitWithToken(1600, token);
          if (!okHold || runTokenRef.current !== token) break;
        }

        // Bước 5: Chuyển sang từ tiếp theo
        const nextCursor = cursor + 1;
        if (nextCursor >= order.length) {
          if (repeatRef.current) {
            cursor = 0;
          } else {
            setIsPlaying(false);
            setPhase('idle');
            break;
          }
        } else {
          cursor = nextCursor;
        }
      }
    },
    [speakTextSmart, stopAllPlaybackHardware, waitWithToken]
  );

  const handleTogglePlay = useCallback(() => {
    playClick();
    if (isPlaying) {
      stopAllPlaybackHardware();
      setIsPlaying(false);
      setPhase('idle');
    } else {
      void playFromCursor(orderCursorRef.current);
    }
  }, [isPlaying, playFromCursor, stopAllPlaybackHardware]);

  const handleNext = useCallback(() => {
    playClick();
    const len = Math.max(1, playOrderRef.current.length);
    const nextCursor = (orderCursorRef.current + 1) % len;
    if (isPlaying) {
      void playFromCursor(nextCursor);
    } else {
      stopAllPlaybackHardware();
      setOrderCursor(nextCursor);
      orderCursorRef.current = nextCursor;
      setMeaningRevealed(false);
      setPhase('idle');
    }
  }, [isPlaying, playFromCursor, stopAllPlaybackHardware]);

  const handlePrev = useCallback(() => {
    playClick();
    const len = Math.max(1, playOrderRef.current.length);
    const prevCursor = (orderCursorRef.current - 1 + len) % len;
    if (isPlaying) {
      void playFromCursor(prevCursor);
    } else {
      stopAllPlaybackHardware();
      setOrderCursor(prevCursor);
      orderCursorRef.current = prevCursor;
      setMeaningRevealed(false);
      setPhase('idle');
    }
  }, [isPlaying, playFromCursor, stopAllPlaybackHardware]);

  const handleSelectTrack = (cursorIdx: number) => {
    playClick();
    if (isPlaying) {
      void playFromCursor(cursorIdx);
    } else {
      stopAllPlaybackHardware();
      setOrderCursor(cursorIdx);
      orderCursorRef.current = cursorIdx;
      setMeaningRevealed(false);
      setPhase('idle');
    }
  };

  const handleSelectSleep = (mins: SleepMinutes) => {
    playClick();
    setSleepMinutes(mins);
    setSleepRemainingSec(mins * 60);
  };

  // Đếm ngược hẹn giờ tắt
  useEffect(() => {
    if (sleepMinutes === 0 || !isPlaying) return;
    if (sleepRemainingSec <= 0) {
      stopAllPlaybackHardware();
      setIsPlaying(false);
      setPhase('idle');
      setSleepMinutes(0);
      setStatusNote('Hẹn giờ tắt đã kết thúc — trình phát đã tự động dừng.');
      return;
    }

    const timer = window.setInterval(() => {
      setSleepRemainingSec((prev) => {
        if (prev <= 1) {
          stopAllPlaybackHardware();
          setIsPlaying(false);
          setPhase('idle');
          setSleepMinutes(0);
          setStatusNote('Hẹn giờ tắt đã kết thúc — trình phát đã tự động dừng.');
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => window.clearInterval(timer);
  }, [sleepMinutes, isPlaying, sleepRemainingSec, stopAllPlaybackHardware]);

  // Tích hợp Media Session API cho màn hình khóa điện thoại (bọc try/catch an toàn)
  useEffect(() => {
    try {
      if (typeof navigator === 'undefined' || !('mediaSession' in navigator)) {
        return;
      }
      const ms = navigator.mediaSession;
      if (currentTrack && typeof MediaMetadata !== 'undefined') {
        ms.metadata = new MediaMetadata({
          title: `${currentTrack.word}${currentTrack.phonetic ? ` ${currentTrack.phonetic}` : ''}`,
          artist: currentTrack.meaningVi,
          album: `LexiQuest Audio Podcast · ${currentTrack.sourceLabelVi}`,
        });
      }
      ms.playbackState = isPlaying ? 'playing' : 'paused';

      ms.setActionHandler('play', () => {
        if (!isPlaying) {
          void playFromCursor(orderCursorRef.current);
        }
      });
      ms.setActionHandler('pause', () => {
        stopAllPlaybackHardware();
        setIsPlaying(false);
        setPhase('idle');
      });
      ms.setActionHandler('previoustrack', () => {
        handlePrev();
      });
      ms.setActionHandler('nexttrack', () => {
        handleNext();
      });
    } catch {
      // Bỏ qua an toàn trên các trình duyệt không hỗ trợ đầy đủ Media Session API
    }
  }, [
    currentTrack,
    isPlaying,
    playFromCursor,
    stopAllPlaybackHardware,
    handlePrev,
    handleNext,
  ]);

  const handleCloseModal = () => {
    playClick();
    stopAllPlaybackHardware();
    onClose();
  };

  const phaseLabelVi =
    phase === 'speaking_word'
      ? 'Đang phát âm từ tiếng Anh...'
      : phase === 'recalling'
        ? `Hãy tự nhớ nghĩa trong ${pauseSec}s...`
        : phase === 'showing_meaning'
          ? 'Kiểm tra nghĩa & phiên âm IPA!'
          : phase === 'speaking_example'
            ? 'Đang đọc câu ví dụ ngữ cảnh...'
            : 'Sẵn sàng phát · Bấm Play để nghe rảnh tay';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="audio-podcast-modal-title"
      className="fixed inset-0 z-50 bg-black/80 backdrop-blur-xs flex items-center justify-center p-2.5 sm:p-4"
    >
      <div className="pixel-panel w-full max-w-3xl max-h-[93vh] overflow-y-auto bg-[#121624] border-2 border-cyan-400/80 p-4 sm:p-6 space-y-4 relative shadow-[0_0_32px_rgba(34,211,238,0.18)]">
        {/* Close button */}
        <button
          type="button"
          onClick={handleCloseModal}
          aria-label="Đóng Chế độ Nghe Rảnh Tay"
          className="absolute top-3.5 right-3.5 p-1.5 bg-[#1c2236] border border-[#343e5c] hover:border-cyan-400 text-slate-300 hover:text-white cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>

        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 pr-10 border-b-2 border-[#2a3350] pb-3">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 bg-[#1c2236] border-2 border-cyan-400 flex items-center justify-center text-cyan-300 shrink-0">
              <Headphones className="w-6 h-6" aria-hidden="true" />
            </div>
            <div>
              <h2
                id="audio-podcast-modal-title"
                className="font-pixel text-sm sm:text-base text-cyan-300"
              >
                LEXI-FM · NGHE RẢNH TAY
              </h2>
              <p className="text-xs text-slate-400">
                Máy Cassette Pixel RPG · Luyện nghe &amp; tự nhớ nghĩa không cần nhìn màn hình
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 text-[11px] font-mono-num">
            <span
              className={`px-2 py-0.5 border font-bold inline-flex items-center gap-1 ${
                audioEngineLabel === 'AI TTS'
                  ? 'bg-emerald-950/70 border-emerald-400/60 text-emerald-300'
                  : 'bg-amber-950/70 border-amber-400/60 text-amber-300'
              }`}
            >
              {audioEngineLabel === 'AI TTS' ? (
                <Radio className="w-3 h-3" aria-hidden="true" />
              ) : (
                <WifiOff className="w-3 h-3" aria-hidden="true" />
              )}
              {audioEngineLabel}
            </span>
            {sleepMinutes > 0 && (
              <span className="px-2 py-0.5 bg-violet-950/70 border border-violet-400/60 text-violet-200 font-bold inline-flex items-center gap-1">
                <Timer className="w-3 h-3" aria-hidden="true" />
                {formatSecondsMMSS(sleepRemainingSec)}
              </span>
            )}
          </div>
        </div>

        {/* Source Selector */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          {PODCAST_SOURCE_META.map((opt) => {
            const active = source === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => {
                  playClick();
                  setSource(opt.id);
                }}
                title={opt.shortDescVi}
                className={`pixel-btn px-2.5 py-2 text-xs font-bold text-center cursor-pointer transition-colors ${
                  active
                    ? 'bg-cyan-500 text-[#121624] border-cyan-200'
                    : 'bg-[#1c2236] hover:bg-[#262e47] border-[#343e5c] text-slate-200'
                }`}
              >
                {opt.labelVi}
              </button>
            );
          })}
        </div>

        {usingFallback && (
          <div className="px-3 py-2 bg-amber-950/40 border border-amber-400/50 text-[11px] text-amber-200">
            Kho từ ở mục này đang trống — Lexi-FM tự động nạp <strong>10 từ mẫu CEFR</strong> để bạn nghe thử ngay!
          </div>
        )}

        {statusNote && (
          <div className="px-3 py-2 bg-[#1c2236] border border-sky-400/50 text-[11px] text-sky-200">
            {statusNote}
          </div>
        )}

        {/* Retro Pixel Cassette Deck Display */}
        <div className="p-4 sm:p-5 bg-[#1c2236] border-2 border-[#3f4c73] space-y-4">
          {/* Cassette Reels & Track Counter */}
          <div className="flex items-center justify-between gap-3 bg-[#121624] border border-[#2f3959] px-3.5 py-2.5">
            <div className="flex items-center gap-3">
              {/* Left Pixel Reel */}
              <div
                aria-hidden="true"
                className={`w-7 h-7 rounded-full border-2 border-cyan-400/80 flex items-center justify-center bg-[#1c2236] ${
                  isPlaying ? 'animate-spin' : ''
                }`}
                style={{ animationDuration: `${2.2 / playbackRate}s` }}
              >
                <span className="w-2 h-2 bg-amber-400 block" />
              </div>
              <div className="h-1.5 w-12 sm:w-20 bg-[#1c2236] border border-[#343e5c] overflow-hidden">
                <div
                  className="h-full bg-cyan-400 transition-all duration-300"
                  style={{
                    width: `${Math.round(((orderCursor + 1) / Math.max(1, tracks.length)) * 100)}%`,
                  }}
                />
              </div>
              {/* Right Pixel Reel */}
              <div
                aria-hidden="true"
                className={`w-7 h-7 rounded-full border-2 border-amber-400/80 flex items-center justify-center bg-[#1c2236] ${
                  isPlaying ? 'animate-spin' : ''
                }`}
                style={{ animationDuration: `${2.2 / playbackRate}s` }}
              >
                <span className="w-2 h-2 bg-cyan-400 block" />
              </div>
            </div>

            <div className="text-right font-mono-num">
              <div className="text-xs font-bold text-amber-300">
                TRACK {orderCursor + 1} / {tracks.length}
              </div>
              <div className="text-[10px] text-slate-400">
                {currentTrack?.sourceLabelVi ?? 'Lexi-FM'}
              </div>
            </div>
          </div>

          {/* Active Word & Meaning Display */}
          {currentTrack && (
            <div className="p-4 sm:p-5 bg-[#121624] border-2 border-[#343e5c] text-center space-y-3">
              <div className="inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-bold bg-[#1c2236] border border-cyan-400/50 text-cyan-200">
                <Volume2 className="w-3.5 h-3.5 text-cyan-300" aria-hidden="true" />
                <span>{phaseLabelVi}</span>
              </div>

              <div className="space-y-1">
                <div className="font-pixel text-xl sm:text-3xl text-white tracking-wide break-words">
                  {currentTrack.word}
                </div>
                {currentTrack.phonetic && (
                  <div
                    className={`font-mono-num text-xs sm:text-sm transition-colors duration-300 ${
                      meaningRevealed || !isPlaying
                        ? 'text-cyan-300'
                        : 'text-slate-500'
                    }`}
                  >
                    {currentTrack.phonetic}
                  </div>
                )}
              </div>

              {/* Meaning Reveal Box */}
              <div
                className={`p-3 border-2 transition-all duration-300 ${
                  meaningRevealed
                    ? 'bg-emerald-950/50 border-emerald-400 text-emerald-200 shadow-[0_0_16px_rgba(52,211,153,0.2)]'
                    : !isPlaying
                      ? 'bg-[#181e30] border-[#2f3959] text-slate-200'
                      : 'bg-[#171c2c] border-dashed border-amber-400/50 text-amber-200/80'
                }`}
              >
                {meaningRevealed || !isPlaying ? (
                  <div className="text-sm sm:text-base font-bold">
                    {currentTrack.meaningVi}
                  </div>
                ) : (
                  <div className="text-xs sm:text-sm italic">
                    Đang ẩn nghĩa ({pauseSec}s tự nhớ)...
                  </div>
                )}
              </div>

              {/* Example Sentence Box */}
              <div
                className={`p-3 bg-[#181e30] border text-left space-y-1 transition-colors ${
                  phase === 'speaking_example'
                    ? 'border-amber-400 text-white'
                    : 'border-[#2c3654] text-slate-300'
                }`}
              >
                <div className="text-[10px] font-pixel uppercase tracking-wider text-amber-300 flex items-center gap-1.5">
                  <BookOpen className="w-3 h-3" aria-hidden="true" />
                  <span>Câu ví dụ</span>
                </div>
                <p className="text-xs sm:text-sm leading-relaxed">
                  &ldquo;{currentTrack.exampleEn}&rdquo;
                </p>
                {currentTrack.exampleVi && (meaningRevealed || !isPlaying) && (
                  <p className="text-[11px] text-slate-400">
                    → {currentTrack.exampleVi}
                  </p>
                )}
              </div>
            </div>
          )}

          {/* Main Transport Controls */}
          <div className="flex flex-wrap items-center justify-center gap-2 sm:gap-3">
            <button
              type="button"
              onClick={() => {
                playClick();
                setShuffle((s) => !s);
              }}
              aria-pressed={shuffle}
              title="Trộn bài (Shuffle)"
              className={`pixel-btn p-2.5 cursor-pointer ${
                shuffle
                  ? 'bg-amber-500 text-[#121624] border-amber-200'
                  : 'bg-[#121624] hover:bg-[#262e47] border-[#343e5c] text-slate-300'
              }`}
            >
              <Shuffle className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={handlePrev}
              aria-label="Từ trước"
              className="pixel-btn p-2.5 bg-[#121624] hover:bg-[#262e47] border-[#343e5c] text-white cursor-pointer"
            >
              <SkipBack className="w-5 h-5" />
            </button>

            <button
              type="button"
              onClick={handleTogglePlay}
              aria-label={isPlaying ? 'Tạm dừng' : 'Phát Podcast'}
              className={`pixel-btn px-6 py-3 font-pixel text-xs sm:text-sm font-bold inline-flex items-center gap-2 cursor-pointer ${
                isPlaying
                  ? 'bg-rose-500 hover:bg-rose-400 text-white border-rose-200'
                  : 'bg-cyan-400 hover:bg-cyan-300 text-[#121624] border-cyan-100'
              }`}
            >
              {isPlaying ? (
                <>
                  <Pause className="w-4 h-4" />
                  <span>TẠM DỪNG</span>
                </>
              ) : (
                <>
                  <Play className="w-4 h-4" />
                  <span>PHÁT NGAY</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={handleNext}
              aria-label="Từ tiếp theo"
              className="pixel-btn p-2.5 bg-[#121624] hover:bg-[#262e47] border-[#343e5c] text-white cursor-pointer"
            >
              <SkipForward className="w-5 h-5" />
            </button>

            <button
              type="button"
              onClick={() => {
                playClick();
                setRepeat((r) => !r);
              }}
              aria-pressed={repeat}
              title="Lặp lại danh sách"
              className={`pixel-btn p-2.5 cursor-pointer ${
                repeat
                  ? 'bg-emerald-500 text-[#121624] border-emerald-200'
                  : 'bg-[#121624] hover:bg-[#262e47] border-[#343e5c] text-slate-300'
              }`}
            >
              <Repeat className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Settings Strip: Speed, Recall Pause, Read Example, Sleep Timer */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
          {/* Speed & Pause */}
          <div className="p-3 bg-[#1c2236] border border-[#343e5c] space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-slate-300 font-semibold">Tốc độ phát:</span>
              <div className="flex items-center gap-1">
                {PLAYBACK_RATES.map((rate) => (
                  <button
                    key={rate}
                    type="button"
                    onClick={() => {
                      playClick();
                      setPlaybackRate(rate);
                    }}
                    className={`px-2 py-1 font-mono-num font-bold border cursor-pointer ${
                      playbackRate === rate
                        ? 'bg-amber-500 text-[#121624] border-amber-300'
                        : 'bg-[#121624] text-slate-300 border-[#343e5c] hover:text-white'
                    }`}
                  >
                    {rate.toFixed(2).replace(/0$/, '')}x
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center justify-between gap-2">
              <span className="text-slate-300 font-semibold">Thời gian tự nhớ:</span>
              <div className="flex items-center gap-1">
                {PAUSE_OPTIONS.map((sec) => (
                  <button
                    key={sec}
                    type="button"
                    onClick={() => {
                      playClick();
                      setPauseSec(sec);
                    }}
                    className={`px-2 py-1 font-mono-num font-bold border cursor-pointer ${
                      pauseSec === sec
                        ? 'bg-cyan-500 text-[#121624] border-cyan-200'
                        : 'bg-[#121624] text-slate-300 border-[#343e5c] hover:text-white'
                    }`}
                  >
                    {sec}s
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Read Example & Sleep Timer */}
          <div className="p-3 bg-[#1c2236] border border-[#343e5c] space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-slate-300 font-semibold">Đọc cả câu ví dụ:</span>
              <button
                type="button"
                role="switch"
                aria-checked={readExample}
                onClick={() => {
                  playClick();
                  setReadExample((v) => !v);
                }}
                className={`px-3 py-1 font-bold border cursor-pointer ${
                  readExample
                    ? 'bg-emerald-500 text-[#121624] border-emerald-200'
                    : 'bg-[#121624] text-slate-400 border-[#343e5c]'
                }`}
              >
                {readExample ? 'BẬT' : 'TẮT'}
              </button>
            </div>

            <div className="flex items-center justify-between gap-2">
              <span className="text-slate-300 font-semibold">Hẹn giờ tắt:</span>
              <div className="flex items-center gap-1">
                {SLEEP_OPTIONS.map((mins) => (
                  <button
                    key={mins}
                    type="button"
                    onClick={() => handleSelectSleep(mins)}
                    className={`px-2 py-1 font-mono-num font-bold border cursor-pointer ${
                      sleepMinutes === mins
                        ? 'bg-violet-500 text-white border-violet-300'
                        : 'bg-[#121624] text-slate-300 border-[#343e5c] hover:text-white'
                    }`}
                  >
                    {mins === 0 ? 'Tắt' : `${mins}p`}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Collapsible Playlist Queue */}
        <div className="bg-[#1c2236] border border-[#343e5c]">
          <button
            type="button"
            onClick={() => {
              playClick();
              setShowQueue((q) => !q);
            }}
            className="w-full px-3.5 py-2.5 flex items-center justify-between text-xs font-bold text-slate-200 hover:text-white cursor-pointer"
          >
            <span className="inline-flex items-center gap-2">
              <ListMusic className="w-4 h-4 text-cyan-300" />
              <span>Danh Sách Phát ({tracks.length} từ)</span>
            </span>
            <span className="text-cyan-300">{showQueue ? 'Thu gọn ▲' : 'Mở rộng ▼'}</span>
          </button>

          {showQueue && (
            <div className="max-h-48 overflow-y-auto divide-y divide-[#293352] border-t border-[#343e5c]">
              {playOrder.map((trackIdx, cursorIdx) => {
                const item = tracks[trackIdx];
                if (!item) return null;
                const active = cursorIdx === orderCursor;
                return (
                  <button
                    key={`${item.id}_${cursorIdx}`}
                    type="button"
                    onClick={() => handleSelectTrack(cursorIdx)}
                    className={`w-full px-3.5 py-2 text-left flex items-center justify-between gap-2 text-xs cursor-pointer transition-colors ${
                      active
                        ? 'bg-cyan-950/60 text-cyan-200 font-bold'
                        : 'bg-[#121624] hover:bg-[#1a2138] text-slate-300'
                    }`}
                  >
                    <div className="min-w-0 flex items-center gap-2">
                      <span className="font-mono-num text-[10px] text-slate-500 w-5 shrink-0">
                        {cursorIdx + 1}.
                      </span>
                      <span className="truncate font-semibold text-white">
                        {item.word}
                      </span>
                      {item.phonetic && (
                        <span className="text-[10px] font-mono-num text-slate-400 hidden sm:inline">
                          {item.phonetic}
                        </span>
                      )}
                    </div>
                    <span className="text-[11px] text-slate-400 truncate max-w-[45%]">
                      {item.meaningVi}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
