import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Award,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Coins,
  Loader2,
  Mic,
  RefreshCw,
  Sparkles,
  Square,
  Volume2,
  X,
} from 'lucide-react';
import type { HeroSaveState } from '../types/game';
import { apiUrl } from '../utils/apiConfig';
import { getEffectiveVoiceVolume } from '../utils/audioMixer';
import {
  getDrillsByCategory,
  SHADOWING_CATEGORY_META,
  SHADOWING_CATEGORY_ORDER,
  type ShadowingDrill,
} from '../data/shadowingDrills';
import type {
  PronunciationAnalysisResult,
  PronunciationIssueType,
  ShadowingFocusCategory,
} from '../server/pronunciationCoach';
import {
  MAX_RECORDING_SECONDS,
  useAudioRecorder,
} from '../hooks/useAudioRecorder';
import { getLocalDateKey } from '../utils/dailyQuests';
import { playClick, playCrit, playVictory } from '../utils/sfx8bit';

export const SHADOWING_PASS_SCORE = 75;
export const SHADOWING_REWARD_GOLD = 40;
export const SHADOWING_REWARD_SHARDS = 2;
export const SHADOWING_DAILY_REWARD_LIMIT = 5;

export interface ShadowingCompletionPayload {
  drillId: string;
  category: ShadowingFocusCategory;
  overallScore: number;
  passed: boolean;
  dateKey: string;
  goldGained: number;
  shardsGained: number;
  rewardClaimed: boolean;
}

interface ShadowingCoachModalProps {
  hero: HeroSaveState;
  onCompleteAnalysis: (payload: ShadowingCompletionPayload) => void;
  onClose: () => void;
}

const ISSUE_TYPE_STYLE: Record<
  PronunciationIssueType,
  { labelVi: string; badgeClass: string; borderClass: string }
> = {
  ending_sound: {
    labelVi: 'Âm cuối',
    badgeClass: 'bg-sky-500/20 border-sky-400/70 text-sky-200',
    borderClass: 'border-sky-400/60',
  },
  word_stress: {
    labelVi: 'Trọng âm',
    badgeClass: 'bg-purple-500/20 border-purple-400/70 text-purple-200',
    borderClass: 'border-purple-400/60',
  },
  vowel: {
    labelVi: 'Nguyên âm',
    badgeClass: 'bg-amber-500/20 border-amber-400/70 text-amber-200',
    borderClass: 'border-amber-400/60',
  },
  intonation: {
    labelVi: 'Ngữ điệu',
    badgeClass: 'bg-emerald-500/20 border-emerald-400/70 text-emerald-200',
    borderClass: 'border-emerald-400/60',
  },
  omission: {
    labelVi: 'Nuốt từ',
    badgeClass: 'bg-rose-500/20 border-rose-400/70 text-rose-200',
    borderClass: 'border-rose-400/60',
  },
};

const clientTtsCache = new Map<string, string>();

function formatTimer(sec: number): string {
  const safe = Math.max(0, Math.min(MAX_RECORDING_SECONDS, Math.floor(sec)));
  return `00:${String(safe).padStart(2, '0')}`;
}

export const ShadowingCoachModal: React.FC<ShadowingCoachModalProps> = ({
  hero,
  onCompleteAnalysis,
  onClose,
}) => {
  const [category, setCategory] = useState<ShadowingFocusCategory>('ending_sounds');
  const drills = useMemo(() => getDrillsByCategory(category), [category]);
  const [drillIndex, setDrillIndex] = useState(0);

  const activeDrill: ShadowingDrill = drills[drillIndex] ?? drills[0];
  const categoryMeta = SHADOWING_CATEGORY_META[category];

  const [ttsRate, setTtsRate] = useState<0.8 | 1.0>(1.0);
  const [ttsLoading, setTtsLoading] = useState(false);
  const [ttsPlaying, setTtsPlaying] = useState(false);
  const [ttsStatusNote, setTtsStatusNote] = useState<string | null>(null);

  const [analyzing, setAnalyzing] = useState(false);
  const [analysisError, setAnalysisError] = useState<string | null>(null);
  const [result, setResult] = useState<PronunciationAnalysisResult | null>(null);
  const [lastRewardNotice, setLastRewardNotice] = useState<string | null>(null);

  const audioElemRef = useRef<HTMLAudioElement | null>(null);

  const {
    isSupported,
    isRecording,
    durationSec,
    audioBase64,
    mimeType,
    audioPreviewUrl,
    error: recorderError,
    startRecording,
    stopRecording,
    clearRecording,
  } = useAudioRecorder();

  const todayKey = getLocalDateKey();
  const stats = hero.pronunciationStats;
  const rewardsClaimedToday =
    stats?.lastRewardDate === todayKey ? (stats?.rewardsClaimedToday ?? 0) : 0;
  const remainingDailyRewards = Math.max(
    0,
    SHADOWING_DAILY_REWARD_LIMIT - rewardsClaimedToday
  );
  const avgScore =
    stats && stats.sessionsCompleted > 0
      ? Math.round(stats.totalScore / stats.sessionsCompleted)
      : 0;

  const stopSampleAudio = () => {
    if (audioElemRef.current) {
      try {
        audioElemRef.current.pause();
        audioElemRef.current.currentTime = 0;
      } catch {
        // ignore
      }
      audioElemRef.current = null;
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // ignore
      }
    }
    setTtsPlaying(false);
  };

  useEffect(() => {
    return () => {
      stopSampleAudio();
    };
  }, []);

  const handleSelectCategory = (nextCat: ShadowingFocusCategory) => {
    playClick();
    stopSampleAudio();
    clearRecording();
    setCategory(nextCat);
    setDrillIndex(0);
    setResult(null);
    setAnalysisError(null);
    setLastRewardNotice(null);
  };

  const handleSelectDrill = (nextIdx: number) => {
    playClick();
    stopSampleAudio();
    clearRecording();
    const bounded = ((nextIdx % drills.length) + drills.length) % drills.length;
    setDrillIndex(bounded);
    setResult(null);
    setAnalysisError(null);
    setLastRewardNotice(null);
  };

  const speakWithBrowserFallback = (text: string, rate: 0.8 | 1.0) => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      setTtsStatusNote('Trình duyệt không hỗ trợ đọc giọng mẫu cục bộ.');
      return;
    }
    try {
      const voiceVolume = getEffectiveVoiceVolume();
      if (voiceVolume <= 0) {
        setTtsPlaying(false);
        return;
      }
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(text);
      utter.lang = 'en-US';
      utter.rate = rate;
      utter.volume = voiceVolume;
      utter.onstart = () => setTtsPlaying(true);
      utter.onend = () => setTtsPlaying(false);
      utter.onerror = () => setTtsPlaying(false);
      setTtsStatusNote(`Đang phát bằng giọng trình duyệt (${rate}x)`);
      window.speechSynthesis.speak(utter);
    } catch {
      setTtsPlaying(false);
    }
  };

  const handlePlaySample = async (rate: 0.8 | 1.0) => {
    playClick();
    stopSampleAudio();
    setTtsRate(rate);
    setTtsStatusNote(null);

    const text = activeDrill.sentenceEn;
    const cacheKey = `${text}::Kore`;
    const cachedBase64 = clientTtsCache.get(cacheKey);

    const playAudioBase64 = (b64: string, mime = 'audio/wav') => {
      const voiceVolume = getEffectiveVoiceVolume();
      if (voiceVolume <= 0) {
        setTtsPlaying(false);
        return;
      }
      const audio = new Audio(`data:${mime};base64,${b64}`);
      audio.playbackRate = rate;
      audio.volume = voiceVolume;
      audioElemRef.current = audio;
      setTtsPlaying(true);
      audio.onended = () => {
        setTtsPlaying(false);
        audioElemRef.current = null;
      };
      audio.onerror = () => {
        setTtsPlaying(false);
        audioElemRef.current = null;
        speakWithBrowserFallback(text, rate);
      };
      audio.play().catch(() => {
        setTtsPlaying(false);
        speakWithBrowserFallback(text, rate);
      });
    };

    if (cachedBase64) {
      playAudioBase64(cachedBase64, 'audio/wav');
      return;
    }

    setTtsLoading(true);
    try {
      const res = await fetch(apiUrl('/api/audio/tts'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text, voiceName: 'Kore' }),
      });
      if (!res.ok) {
        throw new Error('TTS unavailable');
      }
      const data = await res.json();
      if (data?.audioBase64) {
        clientTtsCache.set(cacheKey, data.audioBase64);
        playAudioBase64(data.audioBase64, data.mimeType || 'audio/wav');
      } else {
        speakWithBrowserFallback(text, rate);
      }
    } catch {
      speakWithBrowserFallback(text, rate);
    } finally {
      setTtsLoading(false);
    }
  };

  const handleToggleRecord = async () => {
    playClick();
    stopSampleAudio();
    setAnalysisError(null);
    setLastRewardNotice(null);
    if (isRecording) {
      stopRecording();
    } else {
      setResult(null);
      await startRecording();
    }
  };

  const handleAnalyze = async () => {
    if (!audioBase64 || analyzing) return;
    playClick();
    setAnalyzing(true);
    setAnalysisError(null);
    setLastRewardNotice(null);

    try {
      const res = await fetch(apiUrl('/api/pronunciation/analyze'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          targetSentence: activeDrill.sentenceEn,
          audioBase64,
          mimeType,
          focusCategory: category,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setAnalysisError(
          data?.error || 'Không thể phân tích phát âm lúc này. Vui lòng thử lại.'
        );
        return;
      }

      const parsedResult = data as PronunciationAnalysisResult;
      setResult(parsedResult);

      const passed = parsedResult.overallScore >= SHADOWING_PASS_SCORE;
      const canClaimReward = passed && remainingDailyRewards > 0;
      const goldGained = canClaimReward ? SHADOWING_REWARD_GOLD : 0;
      const shardsGained = canClaimReward ? SHADOWING_REWARD_SHARDS : 0;

      if (passed) {
        playVictory();
        setLastRewardNotice(
          canClaimReward
            ? `Đạt ${parsedResult.overallScore}/100! Thưởng +${goldGained} Vàng, +${shardsGained} Mảnh Cổ Ngữ!`
            : `Đạt ${parsedResult.overallScore}/100! Bạn đã nhận đủ ${SHADOWING_DAILY_REWARD_LIMIT}/${SHADOWING_DAILY_REWARD_LIMIT} lượt thưởng hôm nay.`
        );
      } else {
        playCrit();
      }

      onCompleteAnalysis({
        drillId: activeDrill.id,
        category,
        overallScore: parsedResult.overallScore,
        passed,
        dateKey: todayKey,
        goldGained,
        shardsGained,
        rewardClaimed: canClaimReward,
      });
    } catch {
      setAnalysisError(
        'Lỗi kết nối tới máy chủ AI. Hãy kiểm tra mạng và thử soi lại nhé.'
      );
    } finally {
      setAnalyzing(false);
    }
  };

  const renderScoreBar = (label: string, value: number, barColorClass: string) => (
    <div className="space-y-1">
      <div className="flex items-center justify-between text-xs">
        <span className="text-slate-300 font-semibold">{label}</span>
        <span className="font-mono-num font-bold text-white">{value}/100</span>
      </div>
      <div className="h-2.5 bg-[#121624] border border-[#343e5c] overflow-hidden">
        <div
          className={`h-full transition-all duration-500 ${barColorClass}`}
          style={{ width: `${Math.max(2, Math.min(100, value))}%` }}
        />
      </div>
    </div>
  );

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-2.5 sm:p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Phòng Luyện Shadowing và Soi Phát Âm AI"
    >
      <div className="pixel-panel w-full max-w-4xl bg-[#121624] border-2 border-sky-400/80 max-h-[92vh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-4 sm:px-6 py-3.5 bg-[#1c2236] border-b-2 border-[#343e5c] flex items-start sm:items-center justify-between gap-3">
          <div className="min-w-0 space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <Mic className="w-5 h-5 text-sky-400 shrink-0" aria-hidden="true" />
              <h2 className="font-pixel text-sm sm:text-base text-amber-300 truncate">
                Phòng Luyện Shadowing &amp; Soi Phát Âm AI
              </h2>
            </div>
            <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono-num text-slate-300">
              <span className="px-2 py-0.5 bg-[#121624] border border-amber-400/60 text-amber-300">
                Thưởng ≥75đ: +{SHADOWING_REWARD_GOLD}V · +{SHADOWING_REWARD_SHARDS} Mảnh ({rewardsClaimedToday}/{SHADOWING_DAILY_REWARD_LIMIT} hôm nay)
              </span>
              {stats && stats.sessionsCompleted > 0 && (
                <span className="px-2 py-0.5 bg-[#121624] border border-sky-400/50 text-sky-300">
                  TB: {avgScore}đ · Cao nhất: {stats.bestScore}đ ({stats.sessionsCompleted} lượt)
                </span>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              playClick();
              stopSampleAudio();
              clearRecording();
              onClose();
            }}
            className="pixel-btn px-2.5 py-1.5 bg-[#121624] hover:bg-[#262e47] border-[#343e5c] text-slate-200 text-xs font-bold inline-flex items-center gap-1 shrink-0 cursor-pointer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
            <span>Đóng</span>
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4">
          {/* Category Tabs */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            {SHADOWING_CATEGORY_ORDER.map((catId) => {
              const meta = SHADOWING_CATEGORY_META[catId];
              const active = catId === category;
              return (
                <button
                  key={catId}
                  type="button"
                  onClick={() => handleSelectCategory(catId)}
                  className={`pixel-btn p-3 text-left transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#262e47] text-white'
                      : 'bg-[#1c2236] hover:bg-[#232b42] border-[#343e5c] text-slate-300'
                  }`}
                  style={{
                    borderColor: active ? meta.accentColor : undefined,
                  }}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className="font-pixel text-[11px] uppercase"
                      style={{ color: active ? meta.accentColor : '#cbd5e1' }}
                    >
                      {meta.shortTag}
                    </span>
                    <span className="text-[10px] font-mono-num text-slate-400">6 câu</span>
                  </div>
                  <div className="text-xs font-bold mt-1 truncate">{meta.labelVi}</div>
                </button>
              );
            })}
          </div>

          <p className="text-xs text-slate-300 bg-[#181e30] border border-[#2c3654] px-3.5 py-2">
            <strong style={{ color: categoryMeta.accentColor }}>Mục tiêu chuyên đề:</strong>{' '}
            {categoryMeta.descriptionVi}
          </p>

          {/* Drill Card */}
          <div className="pixel-panel p-4 sm:p-5 bg-[#1c2236] border-[#3d4a70] space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#2e3856] pb-3">
              <div className="flex items-center gap-2">
                <span className="px-2 py-0.5 text-[11px] font-pixel bg-amber-500 text-[#121624] font-bold">
                  {activeDrill.cefr}
                </span>
                <span className="text-xs font-mono-num text-slate-300">
                  Câu {drillIndex + 1} / {drills.length}
                </span>
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => handleSelectDrill(drillIndex - 1)}
                  className="pixel-btn p-1.5 bg-[#121624] hover:bg-[#262e47] border-[#343e5c] text-slate-200 cursor-pointer"
                  aria-label="Câu trước"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                {drills.map((d, idx) => (
                  <button
                    key={d.id}
                    type="button"
                    onClick={() => handleSelectDrill(idx)}
                    className={`w-7 h-7 text-xs font-mono-num font-bold border cursor-pointer ${
                      idx === drillIndex
                        ? 'bg-sky-500 text-[#121624] border-sky-200'
                        : 'bg-[#121624] text-slate-300 border-[#343e5c] hover:border-sky-400/60'
                    }`}
                  >
                    {idx + 1}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => handleSelectDrill(drillIndex + 1)}
                  className="pixel-btn p-1.5 bg-[#121624] hover:bg-[#262e47] border-[#343e5c] text-slate-200 cursor-pointer"
                  aria-label="Câu tiếp theo"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Target Sentence + IPA + Meaning */}
            <div className="space-y-2.5">
              <p className="text-lg sm:text-xl font-bold text-white leading-snug">
                &ldquo;{activeDrill.sentenceEn}&rdquo;
              </p>
              <p className="text-xs sm:text-sm font-mono-num text-sky-300 break-words">
                {activeDrill.ipaHint}
              </p>
              <p className="text-xs sm:text-sm text-slate-300">{activeDrill.meaningVi}</p>

              <div className="flex flex-wrap items-center gap-1.5 pt-1">
                <span className="text-[11px] text-slate-400 font-semibold">
                  Từ trọng tâm:
                </span>
                {activeDrill.focusWords.map((word) => (
                  <span
                    key={word}
                    className="px-2 py-0.5 text-xs font-bold bg-[#121624] border border-amber-400/60 text-amber-300"
                  >
                    {word}
                  </span>
                ))}
              </div>
            </div>

            {/* Listen Sample Controls */}
            <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[#2e3856]">
              <button
                type="button"
                disabled={ttsLoading}
                onClick={() => handlePlaySample(0.8)}
                className={`pixel-btn px-3 py-2 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer ${
                  ttsPlaying && ttsRate === 0.8
                    ? 'bg-sky-500 text-[#121624] border-sky-200'
                    : 'bg-[#121624] hover:bg-[#262e47] border-sky-400/60 text-sky-300'
                }`}
              >
                {ttsLoading && ttsRate === 0.8 ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Volume2 className="w-3.5 h-3.5" />
                )}
                <span>Nghe Mẫu Chậm (0.8x)</span>
              </button>

              <button
                type="button"
                disabled={ttsLoading}
                onClick={() => handlePlaySample(1.0)}
                className={`pixel-btn px-3 py-2 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer ${
                  ttsPlaying && ttsRate === 1.0
                    ? 'bg-emerald-500 text-[#121624] border-emerald-200'
                    : 'bg-[#121624] hover:bg-[#262e47] border-emerald-400/60 text-emerald-300'
                }`}
              >
                {ttsLoading && ttsRate === 1.0 ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Volume2 className="w-3.5 h-3.5" />
                )}
                <span>Nghe Mẫu Chuẩn (1.0x)</span>
              </button>

              {ttsStatusNote && (
                <span className="text-[11px] text-slate-400">{ttsStatusNote}</span>
              )}
            </div>
          </div>

          {/* Recorder & AI Analyze Studio */}
          <div className="pixel-panel p-4 sm:p-5 bg-[#171d2f] border-[#343e5c] space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  disabled={!isSupported || analyzing}
                  onClick={handleToggleRecord}
                  className={`pixel-btn px-4 py-2.5 text-xs sm:text-sm font-bold inline-flex items-center gap-2 cursor-pointer disabled:opacity-50 ${
                    isRecording
                      ? 'bg-rose-500 hover:bg-rose-400 border-rose-200 text-white'
                      : 'bg-sky-500 hover:bg-sky-400 border-sky-200 text-[#121624]'
                  }`}
                >
                  {isRecording ? (
                    <>
                      <Square className="w-4 h-4 fill-current" />
                      <span>Dừng Thu Âm</span>
                    </>
                  ) : (
                    <>
                      <Mic className="w-4 h-4" />
                      <span>{audioBase64 ? 'Thu Lại' : 'Bắt Đầu Thu Âm'}</span>
                    </>
                  )}
                </button>

                {/* Live Timer + Waveform */}
                <div className="flex items-center gap-2.5 px-3 py-1.5 bg-[#121624] border border-[#343e5c]">
                  <span
                    className={`w-2.5 h-2.5 rounded-full ${
                      isRecording ? 'bg-rose-500 animate-ping' : 'bg-slate-600'
                    }`}
                  />
                  <span className="font-mono-num text-xs font-bold text-white">
                    {formatTimer(durationSec)} / 00:{MAX_RECORDING_SECONDS}
                  </span>
                  <div
                    className="flex items-end gap-0.5 h-4"
                    aria-hidden="true"
                  >
                    {[10, 16, 12, 18, 9, 15, 11].map((h, i) => (
                      <span
                        key={i}
                        className={`w-1 transition-all ${
                          isRecording
                            ? 'bg-rose-400 animate-pulse'
                            : audioBase64
                              ? 'bg-emerald-400'
                              : 'bg-slate-600'
                        }`}
                        style={{
                          height: isRecording ? `${h}px` : '4px',
                          animationDelay: `${i * 90}ms`,
                        }}
                      />
                    ))}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2">
                {audioBase64 && !isRecording && (
                  <button
                    type="button"
                    disabled={analyzing}
                    onClick={() => {
                      playClick();
                      clearRecording();
                      setResult(null);
                      setAnalysisError(null);
                    }}
                    className="pixel-btn px-3 py-2 bg-[#1c2236] hover:bg-[#262e47] border-[#343e5c] text-slate-300 text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    <span>Xóa bản thu</span>
                  </button>
                )}

                <button
                  type="button"
                  disabled={!audioBase64 || isRecording || analyzing}
                  onClick={handleAnalyze}
                  className="pixel-btn px-4 py-2.5 bg-amber-500 hover:bg-amber-400 disabled:bg-[#262e47] disabled:text-slate-500 border-amber-200 disabled:border-[#343e5c] text-[#121624] text-xs sm:text-sm font-bold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  {analyzing ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>AI Đang Soi Phát Âm...</span>
                    </>
                  ) : (
                    <>
                      <Sparkles className="w-4 h-4" />
                      <span>Soi Phát Âm Bằng AI</span>
                    </>
                  )}
                </button>
              </div>
            </div>

            {!isSupported && (
              <div className="p-3 bg-rose-950/60 border border-rose-500/60 text-xs text-rose-200 flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>
                  Trình duyệt hiện không hỗ trợ MediaRecorder/Micro. Vui lòng dùng Chrome, Edge hoặc Safari phiên bản mới hơn.
                </span>
              </div>
            )}

            {recorderError && (
              <div className="p-3 bg-rose-950/60 border border-rose-500/60 text-xs text-rose-200 flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>{recorderError}</span>
              </div>
            )}

            {audioPreviewUrl && !isRecording && (
              <div className="p-3 bg-[#121624] border border-[#343e5c] flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <span className="text-xs font-semibold text-emerald-300">
                  Bản thu của bạn ({durationSec}s) — Nghe lại để tự kiểm tra:
                </span>
                <audio
                  controls
                  src={audioPreviewUrl}
                  className="h-9 w-full sm:w-72"
                />
              </div>
            )}

            {analysisError && (
              <div className="p-3 bg-rose-950/60 border border-rose-500/60 text-xs text-rose-200 flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>{analysisError}</span>
              </div>
            )}
          </div>

          {/* AI Pronunciation Diagnosis Result */}
          {result && (
            <div className="pixel-panel p-4 sm:p-5 bg-[#1c2236] border-amber-400/75 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#343e5c] pb-3">
                <div className="flex items-center gap-3">
                  <div
                    className={`w-14 h-14 border-2 flex flex-col items-center justify-center font-mono-num shrink-0 ${
                      result.overallScore >= SHADOWING_PASS_SCORE
                        ? 'bg-emerald-950/80 border-emerald-400 text-emerald-300'
                        : 'bg-amber-950/80 border-amber-400 text-amber-300'
                    }`}
                  >
                    <span className="text-xl font-bold leading-none">
                      {result.overallScore}
                    </span>
                    <span className="text-[10px]">/100</span>
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <Award className="w-4 h-4 text-amber-400" />
                      <h3 className="font-pixel text-xs sm:text-sm text-white">
                        {result.overallScore >= 88
                          ? 'Phát Âm Rất Chuẩn Xác!'
                          : result.overallScore >= SHADOWING_PASS_SCORE
                            ? 'Đạt Chuẩn Shadowing!'
                            : 'Cần Rèn Thêm Một Chút'}
                      </h3>
                    </div>
                    <p className="text-xs text-slate-300 mt-1">{result.praiseVi}</p>
                  </div>
                </div>

                {lastRewardNotice && (
                  <div className="px-3 py-2 bg-emerald-950/70 border border-emerald-400/70 text-emerald-200 text-xs font-bold flex items-center gap-1.5">
                    <Coins className="w-4 h-4 text-amber-300 shrink-0" />
                    <span>{lastRewardNotice}</span>
                  </div>
                )}
              </div>

              {/* 3 Score Bars */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {renderScoreBar('Chính xác (Accuracy)', result.accuracyScore, 'bg-sky-400')}
                {renderScoreBar('Trôi chảy (Fluency)', result.fluencyScore, 'bg-emerald-400')}
                {renderScoreBar('Ngữ điệu (Intonation)', result.intonationScore, 'bg-amber-400')}
              </div>

              {/* Transcript Heard */}
              <div className="p-3 bg-[#121624] border border-[#343e5c] space-y-1">
                <div className="text-[11px] font-pixel uppercase text-slate-400">
                  Bản AI Nghe Được Từ Giọng Bạn
                </div>
                <p className="text-sm text-sky-200 italic">
                  &ldquo;{result.transcriptHeard}&rdquo;
                </p>
              </div>

              {/* Issue Tags */}
              <div className="space-y-2">
                <div className="text-xs font-pixel uppercase text-amber-300">
                  Điểm Cần Chỉnh Sửa Chi Tiết ({result.issueTags.length})
                </div>
                {result.issueTags.length === 0 ? (
                  <div className="p-3 bg-emerald-950/40 border border-emerald-400/50 text-xs text-emerald-200 flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                    <span>
                      Không phát hiện lỗi phát âm đáng kể nào trong lượt đọc này!
                    </span>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {result.issueTags.map((tag, idx) => {
                      const style = ISSUE_TYPE_STYLE[tag.issueType];
                      return (
                        <div
                          key={`${tag.word}-${idx}`}
                          className={`p-3 bg-[#121624] border ${style.borderClass} space-y-1.5`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-bold text-sm text-white">
                              &ldquo;{tag.word}&rdquo;
                            </span>
                            <span
                              className={`px-2 py-0.5 text-[10px] font-bold border ${style.badgeClass}`}
                            >
                              {style.labelVi}
                            </span>
                          </div>
                          <p className="text-xs text-slate-300 leading-relaxed">
                            {tag.tipVi}
                          </p>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Drill Advice */}
              <div className="p-3 bg-[#151c30] border border-indigo-400/50 text-xs text-indigo-100 leading-relaxed">
                <strong className="text-indigo-300">Lời khuyên luyện tập:</strong>{' '}
                {result.drillAdviceVi}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
