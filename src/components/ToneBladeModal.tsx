import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Mic, MicOff, Volume2, X, Swords, Ear, Sparkles, Gamepad2 } from 'lucide-react';
import { useI18n } from '../contexts/I18nContext';
import {
  getMinimalPairsByLanguage,
  type MinimalPairEntry,
  type MinimalPairOption,
} from '../data/minimalPairsData';
import {
  applyMandarinTone3Sandhi,
  extractNormalizedPitchContour,
  scoreToneContourAttempt,
  type BladeTechniqueId,
  type PitchSample,
  type ToneAttemptScore,
} from '../utils/toneContourEngine';
import { startPitchMicCapture } from '../utils/pitchMicCapture';
import { speakWithBrowserTts } from '../utils/speechTts';
import { startGamepadPolling } from '../utils/gamepadController';
import { playClick, playCrit, playDamage, playHit } from '../utils/sfx8bit';
import type { ConceptLanguage, ConceptSource } from '../utils/fsrsMemoryHub';
import { useOptionalInputModality } from '../context/SpatialNavProvider';
import {
  mapRightStickToMandarinTone,
  type StickPoint,
} from '../utils/gamepadFallbacks';
import {
  TONE_CONTOUR_TOKENS,
  resolveToneContourToken,
  type ToneContourToken,
} from '../utils/wcagDesignTokens';
import { RubyText } from './ui/RubyText';

export interface ToneBladeReviewPayload {
  word: string;
  meaningVi: string;
  meaningEn?: string;
  phonetic?: string;
  language: ConceptLanguage;
  source: ConceptSource;
  isCorrect: boolean;
  responseMs?: number;
  usedHint?: boolean;
}

export interface ToneBladeCompletePayload {
  mode: 'mic' | 'minimal_pair' | 'analog';
  language: 'zh' | 'ja';
  option: MinimalPairOption;
  score: ToneAttemptScore;
  minimalPairStreak: number;
}

export interface ToneBladeModalProps {
  onClose: () => void;
  defaultLanguage?: 'zh' | 'ja' | 'all';
  defaultTab?: 'mic' | 'minimal' | 'analog';
  inBattle?: boolean;
  onComplete?: (payload: ToneBladeCompletePayload) => void;
  onRecordReview?: (payload: ToneBladeReviewPayload) => void;
}

function getTechniqueLabel(
  technique: BladeTechniqueId,
  lang: 'vi' | 'en'
): string {
  switch (technique) {
    case 'rising_break':
      return lang === 'en' ? 'Rising Break (+Armor Break)' : 'Hất Kiếm Phá Giáp (Phá Khóa)';
    case 'dipping_parry':
      return lang === 'en' ? 'Dipping Parry (+Shield)' : 'Uốn Kiếm Đỡ Đòn (+Khiên)';
    case 'overhead_cleave':
      return lang === 'en' ? 'Overhead Cleave (High DMG)' : 'Bổ Dọc Trảm Sát (ST Cao)';
    case 'level_thrust':
    default:
      return lang === 'en' ? 'Level Thrust (Precision)' : 'Kiếm Xuyên Ngang (Chuẩn Xác)';
  }
}

const MiniContourSvg: React.FC<{
  points: readonly number[];
  token: ToneContourToken;
}> = ({ points, token }) => {
  const width = 120;
  const height = 40;
  const padX = 6;
  const padY = 5;
  const coords = points.map((val, idx) => {
    const x =
      points.length > 1
        ? padX + (idx / (points.length - 1)) * (width - padX * 2)
        : width / 2;
    const clamped = Math.max(1, Math.min(5, val));
    const y = height - padY - ((clamped - 1) / 4) * (height - padY * 2);
    return { x, y };
  });
  const dashAttr =
    token.lineDash.length > 0 ? token.lineDash.join(' ') : undefined;
  const toPolyline = (offsetY: number) =>
    coords.map((p) => `${p.x.toFixed(1)},${(p.y + offsetY).toFixed(1)}`).join(' ');
  const last = coords[coords.length - 1];

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      className="w-full h-10 bg-[#0d121f] border border-[#28324d]"
      aria-hidden="true"
    >
      <line x1="0" y1="20" x2={width} y2="20" stroke="#1e293b" strokeDasharray="3 3" />
      {token.doubleStroke ? (
        <>
          <polyline
            fill="none"
            stroke={token.hex}
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            points={toPolyline(-2.2)}
          />
          <polyline
            fill="none"
            stroke={token.hex}
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            points={toPolyline(2.2)}
          />
        </>
      ) : (
        <polyline
          fill="none"
          stroke={token.hex}
          strokeWidth="2.75"
          strokeDasharray={dashAttr}
          strokeLinecap="round"
          strokeLinejoin="round"
          points={toPolyline(0)}
        />
      )}
      {last && (
        <circle
          cx={last.x.toFixed(1)}
          cy={last.y.toFixed(1)}
          r="3.2"
          fill={token.hex}
        />
      )}
    </svg>
  );
};

export const ToneBladeModal: React.FC<ToneBladeModalProps> = ({
  onClose,
  defaultLanguage = 'all',
  defaultTab = 'minimal',
  inBattle = false,
  onComplete,
  onRecordReview,
}) => {
  const { lang, t } = useI18n();
  const inputCtx = useOptionalInputModality();
  const [tab, setTab] = useState<'mic' | 'minimal' | 'analog'>(defaultTab);
  const [analogHistory, setAnalogHistory] = useState<StickPoint[]>([]);
  const [analogScore, setAnalogScore] = useState<ToneAttemptScore | null>(null);
  const [analogSymbol, setAnalogSymbol] = useState<string | null>(null);
  const analogBufferRef = useRef<StickPoint[]>([]);
  const [langFilter, setLangFilter] = useState<'zh' | 'ja' | 'all'>(defaultLanguage);
  const [pairIdx, setPairIdx] = useState(0);
  const [targetSide, setTargetSide] = useState<0 | 1>(() => (Math.random() < 0.5 ? 0 : 1));
  const [micActive, setMicActive] = useState(false);
  const [micNotice, setMicNotice] = useState<string | null>(null);
  const [liveSampleCount, setLiveSampleCount] = useState(0);
  const [micScore, setMicScore] = useState<ToneAttemptScore | null>(null);
  const [observedContour, setObservedContour] = useState<number[]>([]);

  // Minimal Pairs state
  const [pairResult, setPairResult] = useState<{
    picked: 0 | 1;
    correct: boolean;
  } | null>(null);
  const [streak, setStreak] = useState(0);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const micStopRef = useRef<(() => void) | null>(null);
  const samplesRef = useRef<PitchSample[]>([]);
  const promptStartedAtRef = useRef<number>(Date.now());

  const pairs = useMemo<MinimalPairEntry[]>(
    () => getMinimalPairsByLanguage(langFilter),
    [langFilter]
  );
  const activePair = pairs[pairIdx % pairs.length];
  const activeTargetOption = activePair.options[targetSide];

  const sandhiInfo = useMemo(() => {
    if (activePair.language !== 'zh' || !activeTargetOption.originalTones) {
      return null;
    }
    const res = applyMandarinTone3Sandhi(activeTargetOption.originalTones);
    return res.sandhiApplied ? res : null;
  }, [activePair.language, activeTargetOption.originalTones]);

  const stopMic = useCallback(() => {
    if (micStopRef.current) {
      micStopRef.current();
      micStopRef.current = null;
    }
    setMicActive(false);
  }, []);

  useEffect(() => {
    return () => {
      stopMic();
    };
  }, [stopMic]);

  const playTargetAudio = useCallback(
    (option: MinimalPairOption = activeTargetOption) => {
      speakWithBrowserTts(option.audioText, {
        locale: activePair.language === 'ja' ? 'ja-JP' : 'zh-CN',
        rate: 0.9,
      });
    },
    [activePair.language, activeTargetOption]
  );

  // Draw target contour + live glowing pitch blade trail on canvas
  const drawBladeCanvas = useCallback(
    (observed: readonly number[]) => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const w = canvas.width;
      const h = canvas.height;
      ctx.clearRect(0, 0, w, h);

      // Background grid
      ctx.fillStyle = '#0a0f1c';
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.12)';
      ctx.lineWidth = 1;
      for (let level = 1; level <= 5; level += 1) {
        const y = h - 20 - ((level - 1) / 4) * (h - 40);
        ctx.beginPath();
        ctx.moveTo(16, y);
        ctx.lineTo(w - 16, y);
        ctx.stroke();
        ctx.fillStyle = 'rgba(148, 163, 184, 0.55)';
        ctx.font = '10px monospace';
        ctx.fillText(String(level), 4, y + 3);
      }

      const mapPts = (pts: readonly number[]) =>
        pts.map((val, idx) => {
          const x =
            pts.length > 1 ? 26 + (idx / (pts.length - 1)) * (w - 48) : w / 2;
          const clamped = Math.max(1, Math.min(5, val));
          const y = h - 20 - ((clamped - 1) / 4) * (h - 40);
          return { x, y };
        });

      // Target guide curve (dual-coded color + lineDash / doubleStroke)
      const targetToken = resolveToneContourToken({
        toneCode: activeTargetOption.toneCode,
        pitchPattern: activeTargetOption.pitchPattern,
      });
      const targetPts = mapPts(activeTargetOption.contourPreview);
      if (targetPts.length > 1) {
        const strokePolyline = (offsetY: number, widthPx: number) => {
          ctx.beginPath();
          ctx.moveTo(targetPts[0].x, targetPts[0].y + offsetY);
          for (let i = 1; i < targetPts.length; i += 1) {
            ctx.lineTo(targetPts[i].x, targetPts[i].y + offsetY);
          }
          ctx.lineWidth = widthPx;
          ctx.stroke();
        };

        ctx.save();
        ctx.strokeStyle = targetToken.hex;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.setLineDash([...targetToken.lineDash]);
        if (targetToken.doubleStroke) {
          strokePolyline(-2.5, 2.5);
          strokePolyline(2.5, 2.5);
        } else {
          strokePolyline(0, 3);
        }
        ctx.restore();
      }

      // Live glowing sword slash trail
      const livePts = mapPts(observed);
      if (livePts.length > 1) {
        ctx.save();
        ctx.shadowColor = '#2dd4bf';
        ctx.shadowBlur = 12;
        ctx.strokeStyle = '#5eead4';
        ctx.lineWidth = 4;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.beginPath();
        ctx.moveTo(livePts[0].x, livePts[0].y);
        for (let i = 1; i < livePts.length; i += 1) {
          ctx.lineTo(livePts[i].x, livePts[i].y);
        }
        ctx.stroke();
        const tip = livePts[livePts.length - 1];
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(tip.x, tip.y, 4.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    },
    [
      activeTargetOption.contourPreview,
      activeTargetOption.pitchPattern,
      activeTargetOption.toneCode,
    ]
  );

  useEffect(() => {
    if (tab === 'mic') {
      drawBladeCanvas(observedContour);
    }
  }, [tab, observedContour, drawBladeCanvas]);

  const handleFinishMicCapture = useCallback(() => {
    stopMic();
    const contour = extractNormalizedPitchContour(samplesRef.current);
    setObservedContour(contour);
    if (contour.length < 3) {
      setMicNotice(
        lang === 'en'
          ? 'Pitch was too short or noisy — try holding the syllable for ~0.6s or use Minimal Pairs.'
          : 'Âm thu quá ngắn hoặc nhiễu — hãy giữ âm khoảng 0.6 giây hoặc chuyển sang Cặp Tối Thiểu.'
      );
      return;
    }

    const score = scoreToneContourAttempt(
      {
        language: activePair.language,
        expectedTone: activeTargetOption.toneCode,
        originalTones: activeTargetOption.originalTones,
        expectedPitchPattern: activeTargetOption.pitchPattern,
        moraCount: activeTargetOption.moraCount,
        targetContour: activeTargetOption.contourPreview,
      },
      contour
    );
    setMicScore(score);
    if (score.matched) {
      playCrit();
    } else {
      playDamage();
    }

    onRecordReview?.({
      word: activeTargetOption.native,
      meaningVi: activeTargetOption.meaningVi,
      meaningEn: activeTargetOption.meaningEn,
      phonetic: activeTargetOption.reading,
      language: activePair.language,
      source: 'tone_blade',
      isCorrect: score.matched,
      responseMs: Math.max(800, Date.now() - promptStartedAtRef.current),
    });

    if (inBattle && onComplete) {
      onComplete({
        mode: 'mic',
        language: activePair.language,
        option: activeTargetOption,
        score,
        minimalPairStreak: streak,
      });
    }
  }, [
    activePair.language,
    activeTargetOption,
    inBattle,
    lang,
    onComplete,
    onRecordReview,
    stopMic,
    streak,
  ]);

  const handleStartMic = async () => {
    playClick();
    setMicNotice(null);
    setMicScore(null);
    setObservedContour([]);
    setLiveSampleCount(0);
    samplesRef.current = [];
    promptStartedAtRef.current = Date.now();

    const startRes = await startPitchMicCapture({
      onFrame: (frame) => {
        samplesRef.current.push(frame);
        if (samplesRef.current.length > 160) {
          samplesRef.current.shift();
        }
        setLiveSampleCount(samplesRef.current.length);
        const partial = extractNormalizedPitchContour(samplesRef.current);
        if (partial.length >= 3) {
          setObservedContour(partial);
        }
      },
      onError: (err) => {
        stopMic();
        setMicNotice(lang === 'en' ? err.messageEn : err.messageVi);
        setTab('minimal');
      },
    });

    if (!startRes.ok) {
      setMicNotice(lang === 'en' ? startRes.messageEn : startRes.messageVi);
      setTab('minimal');
      return;
    }

    micStopRef.current = startRes.stop;
    setMicActive(true);
  };

  const handlePickMinimalPair = useCallback(
    (choice: 0 | 1) => {
      if (pairResult) return;
      const correct = choice === targetSide;
      const nextStreak = correct ? streak + 1 : 0;
      setPairResult({ picked: choice, correct });
      setStreak(nextStreak);
      if (correct) playHit();
      else playDamage();

      onRecordReview?.({
        word: activeTargetOption.native,
        meaningVi: activeTargetOption.meaningVi,
        meaningEn: activeTargetOption.meaningEn,
        phonetic: activeTargetOption.reading,
        language: activePair.language,
        source: 'tone_blade',
        isCorrect: correct,
        responseMs: Math.max(600, Date.now() - promptStartedAtRef.current),
      });

      if (inBattle && onComplete) {
        const syntheticScore = scoreToneContourAttempt(
          {
            language: activePair.language,
            expectedTone: activeTargetOption.toneCode,
            originalTones: activeTargetOption.originalTones,
            expectedPitchPattern: activeTargetOption.pitchPattern,
            moraCount: activeTargetOption.moraCount,
            targetContour: activeTargetOption.contourPreview,
          },
          correct
            ? activeTargetOption.contourPreview
            : activePair.options[choice].contourPreview
        );
        onComplete({
          mode: 'minimal_pair',
          language: activePair.language,
          option: activeTargetOption,
          score: {
            ...syntheticScore,
            matched: correct,
            accuracy: correct ? 92 : 30,
          },
          minimalPairStreak: nextStreak,
        });
      }
    },
    [
      activePair,
      activeTargetOption,
      inBattle,
      onComplete,
      onRecordReview,
      pairResult,
      streak,
      targetSide,
    ]
  );

  const handleNextPair = useCallback(() => {
    playClick();
    stopMic();
    setPairIdx((i) => (i + 1) % pairs.length);
    setTargetSide(Math.random() < 0.5 ? 0 : 1);
    setPairResult(null);
    setMicScore(null);
    setObservedContour([]);
    setLiveSampleCount(0);
    promptStartedAtRef.current = Date.now();
  }, [pairs.length, stopMic]);

  // Keyboard shortcuts: 1/2 select Minimal Pair, Space replay audio, Esc close
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        stopMic();
        onClose();
        return;
      }
      if (e.key === ' ') {
        e.preventDefault();
        playTargetAudio();
        return;
      }
      if (tab === 'minimal' && !pairResult) {
        if (e.key === '1') handlePickMinimalPair(0);
        if (e.key === '2') handlePickMinimalPair(1);
      } else if (tab === 'minimal' && pairResult && e.key === 'Enter') {
        handleNextPair();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleNextPair, handlePickMinimalPair, onClose, playTargetAudio, pairResult, stopMic, tab]);

  const evaluateAnalogGesture = useCallback(
    (points: readonly StickPoint[]) => {
      const mapped = mapRightStickToMandarinTone(points);
      setAnalogSymbol(`${mapped.gestureSymbol} T${mapped.tone}`);
      setObservedContour(mapped.contour);

      const score = scoreToneContourAttempt(
        {
          language: 'zh',
          expectedTone: activeTargetOption.toneCode ?? 1,
          originalTones: activeTargetOption.originalTones,
          targetContour: activeTargetOption.contourPreview,
        },
        mapped.contour
      );
      setAnalogScore(score);
      if (score.matched) playCrit();
      else playDamage();

      onRecordReview?.({
        word: activeTargetOption.native,
        meaningVi: activeTargetOption.meaningVi,
        meaningEn: activeTargetOption.meaningEn,
        phonetic: activeTargetOption.reading,
        language: activePair.language,
        source: 'tone_blade',
        isCorrect: score.matched,
        responseMs: Math.max(600, Date.now() - promptStartedAtRef.current),
      });
      if (inBattle && onComplete) {
        onComplete({
          mode: 'analog',
          language: activePair.language,
          option: activeTargetOption,
          score,
          minimalPairStreak: streak,
        });
      }
    },
    [activePair.language, activeTargetOption, inBattle, onComplete, onRecordReview, streak]
  );

  // Gamepad polling (A/B for Minimal Pairs, LB replay, Start close, Right-Stick contour for Analog tab)
  useEffect(() => {
    return startGamepadPolling({
      onAction: (action) => {
        if (action === 'CANCEL') {
          stopMic();
          onClose();
        } else if (action === 'AUDIO_REPLAY') {
          playTargetAudio();
        } else if (tab === 'minimal' && !pairResult) {
          if (action === 'OPTION_1') handlePickMinimalPair(0);
          if (action === 'OPTION_2') handlePickMinimalPair(1);
        } else if (tab === 'minimal' && pairResult && action === 'OPTION_1') {
          handleNextPair();
        }
      },
      onRightStick: (vec) => {
        if (tab !== 'analog') return;
        if (vec.active) {
          analogBufferRef.current.push({ x: vec.x, y: vec.y });
          if (analogBufferRef.current.length > 48) {
            analogBufferRef.current.shift();
          }
          setAnalogHistory([...analogBufferRef.current]);
        } else if (analogBufferRef.current.length >= 2) {
          const snapshot = [...analogBufferRef.current];
          analogBufferRef.current = [];
          evaluateAnalogGesture(snapshot);
        }
      },
    });
  }, [evaluateAnalogGesture, handleNextPair, handlePickMinimalPair, onClose, playTargetAudio, pairResult, stopMic, tab]);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={t('toneBlade.title')}
      data-testid="tone-blade-modal"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-2 sm:p-4 backdrop-blur-sm overflow-x-clip"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          stopMic();
          onClose();
        }
      }}
    >
      <div className="pixel-panel w-full max-w-2xl bg-[#101625] border-2 border-teal-400/80 p-3.5 sm:p-5 space-y-4 max-h-[92vh] overflow-y-auto shadow-[0_18px_50px_rgba(0,0,0,0.85)]">
        {/* Header */}
        <div className="flex items-start justify-between gap-2 border-b-2 border-[#2a3654] pb-3">
          <div className="space-y-1 min-w-0">
            <h2 className="font-pixel text-xs sm:text-base text-teal-300 flex items-center gap-2">
              <Swords className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span className="truncate">{t('toneBlade.title')}</span>
            </h2>
            <p className="text-[11px] sm:text-xs text-slate-300">
              {t('toneBlade.subtitle')}
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              stopMic();
              onClose();
            }}
            aria-label={t('toneBlade.closeAria')}
            className="pixel-btn p-2 bg-[#1a2236] hover:bg-[#242e48] border-[#43507a] text-slate-200 cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        {/* Tab & Language Switcher */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              data-testid="tone-tab-mic"
              onClick={() => {
                playClick();
                setTab('mic');
              }}
              className={`pixel-btn px-3 py-1.5 text-xs font-bold flex items-center gap-1.5 cursor-pointer ${
                tab === 'mic'
                  ? 'bg-teal-500 text-[#0b1320] border-teal-200'
                  : 'bg-[#172034] text-slate-300 border-[#344266] hover:border-teal-400/70'
              }`}
            >
              <Mic className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{t('toneBlade.tabMic')}</span>
            </button>
            <button
              type="button"
              data-testid="tone-tab-minimal"
              onClick={() => {
                playClick();
                stopMic();
                setTab('minimal');
              }}
              className={`pixel-btn px-3 py-1.5 text-xs font-bold flex items-center gap-1.5 cursor-pointer ${
                tab === 'minimal'
                  ? 'bg-amber-400 text-[#121624] border-amber-100'
                  : 'bg-[#172034] text-slate-300 border-[#344266] hover:border-amber-400/70'
              }`}
            >
              <Ear className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{t('toneBlade.tabMinimal')}</span>
            </button>
            <button
              type="button"
              data-testid="tone-tab-analog"
              onClick={() => {
                playClick();
                stopMic();
                setTab('analog');
                setAnalogScore(null);
                setAnalogSymbol(null);
              }}
              className={`pixel-btn px-3 py-1.5 text-xs font-bold flex items-center gap-1.5 cursor-pointer ${
                tab === 'analog'
                  ? 'bg-violet-400 text-[#121624] border-violet-100'
                  : 'bg-[#172034] text-slate-300 border-[#344266] hover:border-violet-400/70'
              }`}
            >
              <Gamepad2 className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{t('fallback.analogTab')}</span>
            </button>
          </div>

          <div className="flex items-center gap-1">
            {(['all', 'zh', 'ja'] as const).map((code) => (
              <button
                key={code}
                type="button"
                onClick={() => {
                  stopMic();
                  setLangFilter(code);
                  setPairIdx(0);
                  setPairResult(null);
                  setMicScore(null);
                  setObservedContour([]);
                }}
                className={`px-2 py-1 text-[10px] font-mono-num font-bold border cursor-pointer ${
                  langFilter === code
                    ? 'bg-sky-500/30 border-sky-300 text-sky-200'
                    : 'bg-[#141c2e] border-[#2e3b5c] text-slate-400 hover:text-white'
                }`}
              >
                {code === 'all' ? 'ZH+JA' : code.toUpperCase()}
              </button>
            ))}
          </div>
        </div>

        {/* Mic fallback notice */}
        {micNotice && (
          <div
            role="status"
            className="px-3 py-2 bg-amber-950/60 border border-amber-400/70 text-amber-200 text-xs"
          >
            {micNotice}
          </div>
        )}

        {/* Active Word Header */}
        <div className="bg-[#151e32] border border-[#304063] p-3 flex flex-wrap items-center justify-between gap-2">
          <div className="space-y-0.5 min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="px-1.5 py-0.5 text-[10px] font-mono-num font-bold bg-[#0d1322] border border-teal-400/60 text-teal-300">
                {activePair.language.toUpperCase()} · {activePair.levelTag}
              </span>
              {tab === 'mic' && (
                <RubyText
                  baseText={activeTargetOption.native}
                  reading={activeTargetOption.reading}
                  showReading
                  lang={activePair.language}
                  className="text-lg sm:text-2xl font-bold text-white"
                  rtClassName="text-amber-300 font-mono-num"
                />
              )}
              <span className="text-xs font-mono-num text-amber-300">
                {tab === 'mic'
                  ? activeTargetOption.toneOrPitchPattern
                  : t('toneBlade.listenPrompt')}
              </span>
            </div>
            {tab === 'mic' && (
              <p className="text-xs text-slate-300">
                {lang === 'en' ? activeTargetOption.meaningEn : activeTargetOption.meaningVi}
              </p>
            )}
          </div>

          <div className="flex items-center gap-2">
            {streak > 0 && (
              <span className="px-2 py-1 text-[10px] font-mono-num font-bold bg-emerald-950/70 border border-emerald-400/70 text-emerald-300">
                🔥 {streak}
              </span>
            )}
            <button
              type="button"
              data-testid="tone-play-audio"
              onClick={() => playTargetAudio()}
              className="pixel-btn inline-flex items-center gap-1.5 px-3 py-1.5 bg-sky-500/20 hover:bg-sky-500/30 border-sky-400/80 text-sky-200 text-xs font-bold cursor-pointer"
            >
              <Volume2 className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{t('toneBlade.playAudio')}</span>
            </button>
          </div>
        </div>

        {/* Sandhi Note */}
        {(sandhiInfo || activePair.sandhiNoteVi) && tab === 'mic' && (
          <div className="px-3 py-2 bg-violet-950/50 border border-violet-400/70 text-violet-200 text-xs flex items-start gap-2">
            <Sparkles className="w-4 h-4 shrink-0 mt-0.5 text-violet-300" aria-hidden="true" />
            <span>
              {lang === 'en'
                ? activePair.sandhiNoteEn ?? sandhiInfo?.explanationEn
                : activePair.sandhiNoteVi ?? sandhiInfo?.explanationVi}
            </span>
          </div>
        )}

        {/* TAB 1: Microphone Tone-Contour Blade */}
        {tab === 'mic' && (
          <div className="space-y-3">
            <canvas
              ref={canvasRef}
              width={560}
              height={160}
              className="w-full h-36 sm:h-40 border-2 border-teal-400/60 bg-[#0a0f1c] block"
              aria-label="Tone contour pitch blade trail"
            />
            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-400">
              <span>{t('toneBlade.targetLegend')}</span>
              <span className="font-mono-num text-teal-300">
                {micActive ? `LIVE · ${liveSampleCount} frames` : t('toneBlade.chaoHint')}
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-2 text-[10px] font-mono-num bg-[#0d121f] border border-[#28324d] px-2.5 py-1.5">
              {Object.values(TONE_CONTOUR_TOKENS).map((tok) => (
                <span
                  key={tok.id}
                  style={{ color: tok.hex }}
                  className="inline-flex items-center gap-1 font-bold"
                >
                  <span aria-hidden="true">{tok.symbol}</span>
                  <span>
                    {tok.mandarinLabel}/{tok.japanesePattern}
                  </span>
                </span>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {!micActive ? (
                <button
                  type="button"
                  data-testid="tone-mic-start"
                  onClick={() => void handleStartMic()}
                  className="pixel-btn inline-flex items-center gap-1.5 px-4 py-2 bg-teal-500 hover:bg-teal-400 text-[#0b1320] text-xs sm:text-sm font-bold cursor-pointer"
                >
                  <Mic className="w-4 h-4" aria-hidden="true" />
                  <span>{t('toneBlade.startMicBtn')}</span>
                </button>
              ) : (
                <button
                  type="button"
                  data-testid="tone-mic-stop"
                  onClick={handleFinishMicCapture}
                  className="pixel-btn inline-flex items-center gap-1.5 px-4 py-2 bg-rose-500 hover:bg-rose-400 text-white text-xs sm:text-sm font-bold animate-pulse cursor-pointer"
                >
                  <MicOff className="w-4 h-4" aria-hidden="true" />
                  <span>{t('toneBlade.stopAndSlashBtn')}</span>
                </button>
              )}

              <button
                type="button"
                onClick={handleNextPair}
                className="pixel-btn px-3 py-2 bg-[#1a2236] hover:bg-[#242e48] border-[#43507a] text-slate-200 text-xs font-bold cursor-pointer"
              >
                {t('toneBlade.nextPairBtn')}
              </button>
            </div>

            {micScore && (
              <div
                className={`p-3 border-2 text-xs space-y-1 ${
                  micScore.matched
                    ? 'bg-emerald-950/60 border-emerald-400 text-emerald-100'
                    : 'bg-rose-950/60 border-rose-400 text-rose-100'
                }`}
              >
                <div className="font-pixel text-xs">
                  {micScore.matched ? '⚔️ ' : '💨 '}
                  {getTechniqueLabel(micScore.bladeTechnique, lang)} ({micScore.accuracy}%)
                </div>
                <div className="text-slate-200">{micScore.detectedLabel}</div>
                {micScore.sandhiNoteVi && (
                  <div className="text-violet-200">
                    {lang === 'en' ? micScore.sandhiNoteEn : micScore.sandhiNoteVi}
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* TAB 3: Analog Tone Contour (Right-Stick Gesture Fallback) */}
        {tab === 'analog' && (
          <div data-testid="tone-analog-panel" className="space-y-3">
            <div className="p-3 bg-[#151e32] border-2 border-violet-400/70 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="font-bold text-violet-200 inline-flex items-center gap-1.5">
                  <Gamepad2 className="w-4 h-4" aria-hidden="true" />
                  {t('fallback.analogTitle')}
                </span>
                <span className="font-mono-num text-amber-300">
                  {analogSymbol ?? `${analogHistory.length} pts`}
                </span>
              </div>
              <p className="text-[11px] text-slate-300">
                {t('fallback.analogDesc')}
              </p>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1">
                {(
                  [
                    {
                      tone: 1,
                      symbol: '→',
                      label: lang === 'en' ? 'Tone 1 (55)' : 'Thanh 1 (55)',
                      pts: [
                        { x: 0.4, y: 0 },
                        { x: 0.85, y: 0 },
                      ],
                    },
                    {
                      tone: 2,
                      symbol: '↗',
                      label: lang === 'en' ? 'Tone 2 (35)' : 'Thanh 2 (35)',
                      pts: [
                        { x: 0.3, y: 0.25 },
                        { x: 0.7, y: -0.7 },
                      ],
                    },
                    {
                      tone: 3,
                      symbol: '↘↗',
                      label: lang === 'en' ? 'Tone 3 (214)' : 'Thanh 3 (214)',
                      pts: [
                        { x: 0.2, y: 0.0 },
                        { x: 0.5, y: 0.75 },
                        { x: 0.8, y: -0.55 },
                      ],
                    },
                    {
                      tone: 4,
                      symbol: '↘',
                      label: lang === 'en' ? 'Tone 4 (51)' : 'Thanh 4 (51)',
                      pts: [
                        { x: 0.25, y: -0.7 },
                        { x: 0.85, y: 0.7 },
                      ],
                    },
                  ] as const
                ).map((g) => (
                  <button
                    key={g.tone}
                    type="button"
                    data-testid={`analog-gesture-t${g.tone}`}
                    onClick={() => evaluateAnalogGesture(g.pts)}
                    className="pixel-btn p-2.5 bg-[#1a243d] hover:bg-[#243254] border-violet-400/60 hover:border-amber-300 text-white text-xs font-bold flex flex-col items-center gap-1 cursor-pointer"
                  >
                    <span className="text-lg text-violet-300">{g.symbol}</span>
                    <span>{g.label}</span>
                  </button>
                ))}
              </div>
            </div>

            {analogScore && (
              <div
                data-testid="analog-tone-result"
                className={`p-3 border-2 text-xs space-y-1 ${
                  analogScore.matched
                    ? 'bg-emerald-950/60 border-emerald-400 text-emerald-100'
                    : 'bg-rose-950/60 border-rose-400 text-rose-100'
                }`}
              >
                <div className="font-pixel text-xs">
                  {analogScore.matched ? '⚔️ ' : '💨 '}
                  {getTechniqueLabel(analogScore.bladeTechnique, lang)} ({analogScore.accuracy}%)
                </div>
                <div className="text-slate-200">{analogScore.detectedLabel}</div>
              </div>
            )}
          </div>
        )}

        {/* TAB 2: Minimal Pairs (Keys 1/2, Gamepad A/B or swapped) */}
        {tab === 'minimal' && (
          <div className="space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {activePair.options.map((opt, idx) => {
                const choice = idx as 0 | 1;
                const isPicked = pairResult?.picked === choice;
                const isAnswer = choice === targetSide;
                const contourToken = resolveToneContourToken({
                  toneCode: opt.toneCode,
                  pitchPattern: opt.pitchPattern,
                });
                const borderClass = pairResult
                  ? isAnswer
                    ? 'border-emerald-400 bg-emerald-950/45'
                    : isPicked
                      ? 'border-rose-400 bg-rose-950/45'
                      : 'border-[#2c3856] bg-[#131a2c] opacity-65'
                  : 'border-[#334266] bg-[#141d31] hover:border-amber-300 cursor-pointer';

                return (
                  <button
                    key={`${activePair.id}-${idx}`}
                    type="button"
                    data-testid={`minimal-pair-option-${idx}`}
                    disabled={Boolean(pairResult)}
                    onClick={() => handlePickMinimalPair(choice)}
                    className={`p-3.5 text-left border-2 transition-colors space-y-2 ${borderClass}`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <RubyText
                        baseText={opt.native}
                        reading={opt.reading}
                        showReading
                        lang={activePair.language}
                        className="text-xl sm:text-2xl font-bold text-white"
                        rtClassName="text-cyan-300 font-mono-num"
                      />
                      <span className="px-1.5 py-0.5 text-[10px] font-mono-num font-bold bg-[#0d121f] border border-amber-400/60 text-amber-300">
                        [{idx + 1} / {inputCtx ? inputCtx.getGlyph(idx === 0 ? 'OPT_1' : 'OPT_2') : idx === 0 ? 'A' : 'B'}]
                      </span>
                    </div>
                    <div
                      className="text-xs font-mono-num flex items-center gap-1.5"
                      style={{ color: contourToken.hex }}
                    >
                      <span aria-hidden="true">{contourToken.symbol}</span>
                      <span>{opt.toneOrPitchPattern}</span>
                    </div>
                    <MiniContourSvg
                      points={opt.contourPreview}
                      token={contourToken}
                    />
                    <div className="text-xs text-slate-300">
                      {lang === 'en' ? opt.meaningEn : opt.meaningVi}
                    </div>
                  </button>
                );
              })}
            </div>

            {pairResult && (
              <div
                data-testid="minimal-pair-feedback"
                className={`p-3 border-2 flex flex-wrap items-center justify-between gap-2 text-xs ${
                  pairResult.correct
                    ? 'bg-emerald-950/60 border-emerald-400 text-emerald-100'
                    : 'bg-rose-950/60 border-rose-400 text-rose-100'
                }`}
              >
                <div className="space-y-0.5">
                  <div className="font-bold">
                    {pairResult.correct
                      ? t('toneBlade.pairCorrect')
                      : t('toneBlade.pairWrong', {
                          word: activeTargetOption.native,
                          reading: activeTargetOption.reading,
                        })}
                  </div>
                  {(activePair.sandhiNoteVi || activePair.sandhiNoteEn) && (
                    <div className="text-violet-200">
                      {lang === 'en' ? activePair.sandhiNoteEn : activePair.sandhiNoteVi}
                    </div>
                  )}
                </div>
                <button
                  type="button"
                  data-testid="minimal-pair-next"
                  onClick={handleNextPair}
                  className="pixel-btn px-3 py-1.5 bg-amber-400 hover:bg-amber-300 text-[#121624] font-bold cursor-pointer"
                >
                  {t('toneBlade.nextPairBtn')}
                </button>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2 text-[10px] text-slate-400">
              <span>{t('toneBlade.gamepadHint')}</span>
              <span className="font-mono-num">
                {(pairIdx % pairs.length) + 1} / {pairs.length}
              </span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default ToneBladeModal;
