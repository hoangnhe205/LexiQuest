import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Brush, Eye, EyeOff, RotateCcw, Volume2, X, Gamepad2 } from 'lucide-react';
import type HanziWriter from 'hanzi-writer';
import { useI18n } from '../contexts/I18nContext';
import {
  CELESTIAL_BRUSH_EFFECT_META,
  CELESTIAL_BRUSH_OFFLINE_CHARS,
  CELESTIAL_BRUSH_OFFLINE_MAP,
  type CelestialBrushCharEntry,
} from '../data/celestialBrushOfflineChars';
import {
  loadCharacterStrokeData,
  scoreCelestialBrushResult,
  type CelestialBrushScoreResult,
  type StrokeDataLoadSource,
} from '../utils/celestialBrushEngine';
import {
  recognizeBrushGesture,
  type StrokePoint,
} from '../utils/dollarQStrokeMatcher';
import { speakWithBrowserTts } from '../utils/speechTts';
import { playClick, playCrit, playDamage, playHit } from '../utils/sfx8bit';
import type { ConceptLanguage, ConceptSource } from '../utils/fsrsMemoryHub';

export interface CelestialBrushReviewPayload {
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

export interface CelestialBrushCompletePayload {
  char: string;
  entry?: CelestialBrushCharEntry;
  score: CelestialBrushScoreResult;
  loadSource: StrokeDataLoadSource;
}

export interface CelestialBrushModalProps {
  onClose: () => void;
  language?: 'ja' | 'zh';
  initialChar?: string;
  inBattle?: boolean;
  inkCurrent?: number;
  inkMax?: number;
  onSwitchToFallback?: () => void;
  onComplete?: (payload: CelestialBrushCompletePayload) => void;
  onRecordReview?: (payload: CelestialBrushReviewPayload) => void;
}

export const CelestialBrushModal: React.FC<CelestialBrushModalProps> = ({
  onClose,
  language = 'ja',
  initialChar = '明',
  inBattle = false,
  inkCurrent = 2,
  inkMax = 3,
  onSwitchToFallback,
  onComplete,
  onRecordReview,
}) => {
  const { lang, t } = useI18n();
  const [selectedChar, setSelectedChar] = useState(
    CELESTIAL_BRUSH_OFFLINE_MAP[initialChar] ? initialChar : '明'
  );
  const [customCharInput, setCustomCharInput] = useState('');
  const [showOutline, setShowOutline] = useState(true);
  const [usedOutlineHint, setUsedOutlineHint] = useState(false);
  const [loadSource, setLoadSource] = useState<StrokeDataLoadSource>('offline_builtin');
  const [loading, setLoading] = useState(false);
  const [mistakes, setMistakes] = useState(0);
  const [strokeProgress, setStrokeProgress] = useState<{ done: number; total: number }>({
    done: 0,
    total: CELESTIAL_BRUSH_OFFLINE_MAP[initialChar]?.strokeData.strokes.length ?? 1,
  });
  const [result, setResult] = useState<CelestialBrushScoreResult | null>(null);
  const [mode, setMode] = useState<'hanzi' | 'dollarq'>('hanzi');
  const [gestureFeedback, setGestureFeedback] = useState<string | null>(null);

  const writerHostRef = useRef<HTMLDivElement | null>(null);
  const writerInstanceRef = useRef<HanziWriter | null>(null);
  const startTimeRef = useRef<number>(Date.now());
  const usedHintRef = useRef<boolean>(false);

  // $Q fallback pad refs
  const padCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const padDrawingRef = useRef(false);
  const padPointsRef = useRef<StrokePoint[]>([]);

  const entry = CELESTIAL_BRUSH_OFFLINE_MAP[selectedChar];
  const effectMeta = CELESTIAL_BRUSH_EFFECT_META[entry?.effectType ?? 'cleave'];

  const getBoardSize = () => {
    if (typeof window === 'undefined') return 260;
    return window.innerWidth < 430 ? 228 : 268;
  };

  const startQuizOnWriter = useCallback(
    (writer: HanziWriter, charToQuiz: string, totalStrokes: number) => {
      startTimeRef.current = Date.now();
      setMistakes(0);
      setResult(null);
      setStrokeProgress({ done: 0, total: totalStrokes });

      void writer.quiz({
        leniency: 1.25,
        showHintAfterMisses: 2,
        highlightOnComplete: true,
        onMistake: (strokeData) => {
          playDamage();
          setMistakes(strokeData.totalMistakes);
        },
        onCorrectStroke: (strokeData) => {
          playHit();
          setStrokeProgress({
            done: strokeData.strokeNum + 1,
            total: totalStrokes,
          });
        },
        onComplete: (summary) => {
          const score = scoreCelestialBrushResult({
            char: charToQuiz,
            effectType: CELESTIAL_BRUSH_OFFLINE_MAP[charToQuiz]?.effectType ?? 'cleave',
            totalStrokes,
            mistakes: summary.totalMistakes,
            durationMs: Date.now() - startTimeRef.current,
            usedOutlineHint: usedHintRef.current,
          });
          setResult(score);
          if (score.perfectSeal) playCrit();
          else playHit();

          const meta = CELESTIAL_BRUSH_OFFLINE_MAP[charToQuiz];
          onRecordReview?.({
            word: charToQuiz,
            meaningVi: meta?.meaningVi ?? charToQuiz,
            meaningEn: meta?.meaningEn,
            phonetic: language === 'ja' ? meta?.jaReading : meta?.zhPinyin,
            language,
            source: 'celestial_brush',
            isCorrect: score.accuracy >= 60,
            responseMs: Math.max(1000, Date.now() - startTimeRef.current),
            usedHint: usedHintRef.current,
          });

          if (onComplete) {
            onComplete({
              char: charToQuiz,
              entry: meta,
              score,
              loadSource,
            });
          }
        },
      });
    },
    [language, loadSource, onComplete, onRecordReview]
  );

  // Dynamically import `hanzi-writer` inside useEffect (keeps main bundle clean)
  useEffect(() => {
    if (mode !== 'hanzi') return;
    let cancelled = false;
    const host = writerHostRef.current;
    if (!host) return;

    const initWriter = async () => {
      setLoading(true);
      host.innerHTML = '';
      try {
        const [{ default: HanziWriterLib }, loaded] = await Promise.all([
          import('hanzi-writer'),
          loadCharacterStrokeData(selectedChar),
        ]);
        if (cancelled || !writerHostRef.current) return;

        setLoadSource(loaded.source);
        const totalStrokes = loaded.data.strokes.length;
        const size = getBoardSize();
        usedHintRef.current = showOutline;
        setUsedOutlineHint(showOutline);

        const writer = HanziWriterLib.create(writerHostRef.current, loaded.char, {
          width: size,
          height: size,
          padding: 18,
          showOutline,
          showCharacter: false,
          strokeColor: '#f8fafc',
          outlineColor: '#475569',
          highlightColor: '#fbbf24',
          drawingColor: '#f59e0b',
          drawingWidth: 10,
          strokeAnimationSpeed: 1.2,
          delayBetweenStrokes: 260,
          charDataLoader: async (ch) => {
            const d = await loadCharacterStrokeData(ch);
            return d.data;
          },
        });

        writerInstanceRef.current = writer;
        startQuizOnWriter(writer, loaded.char, totalStrokes);
      } catch {
        if (!cancelled) {
          setMode('dollarq');
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    void initWriter();

    return () => {
      cancelled = true;
      writerInstanceRef.current?.cancelQuiz();
      writerInstanceRef.current = null;
      if (host) host.innerHTML = '';
    };
  }, [mode, selectedChar, showOutline, startQuizOnWriter]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const handleAnimate = () => {
    const writer = writerInstanceRef.current;
    if (!writer) return;
    playClick();
    usedHintRef.current = true;
    setUsedOutlineHint(true);
    writer.cancelQuiz();
    void writer.animateCharacter({
      onComplete: () => {
        startQuizOnWriter(writer, selectedChar, strokeProgress.total);
      },
    });
  };

  const handleToggleOutline = () => {
    playClick();
    setShowOutline((prev) => {
      const next = !prev;
      if (next) {
        usedHintRef.current = true;
        setUsedOutlineHint(true);
      }
      return next;
    });
  };

  const handleResetQuiz = () => {
    playClick();
    const writer = writerInstanceRef.current;
    if (writer) {
      writer.cancelQuiz();
      startQuizOnWriter(writer, selectedChar, strokeProgress.total);
    }
  };

  const handleLoadCustomChar = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = customCharInput.trim();
    if (!trimmed) return;
    const ch = Array.from(trimmed)[0];
    if (ch) {
      playClick();
      setSelectedChar(ch);
      setCustomCharInput('');
    }
  };

  const handlePadPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = padCanvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    padDrawingRef.current = true;
    const pt = { x: e.clientX - rect.left, y: e.clientY - rect.top };
    padPointsRef.current = [pt];
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.strokeStyle = '#fbbf24';
      ctx.lineWidth = 6;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(pt.x, pt.y);
    }
  };

  const handlePadPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!padDrawingRef.current || !padCanvasRef.current) return;
    const rect = padCanvasRef.current.getBoundingClientRect();
    const pt = { x: e.clientX - rect.left, y: e.clientY - rect.top };
    padPointsRef.current.push(pt);
    const ctx = padCanvasRef.current.getContext('2d');
    if (ctx) {
      ctx.lineTo(pt.x, pt.y);
      ctx.stroke();
    }
  };

  const handlePadPointerUp = () => {
    if (!padDrawingRef.current) return;
    padDrawingRef.current = false;
    const pts = padPointsRef.current;
    if (pts.length < 3) return;
    const recognized = recognizeBrushGesture(pts);
    playHit();
    setGestureFeedback(
      `${lang === 'en' ? recognized.template.labelEn : recognized.template.labelVi} · ${recognized.result.score}%`
    );
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={t('celestialBrush.title')}
      data-testid="celestial-brush-modal"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/82 p-2 sm:p-4 backdrop-blur-sm overflow-x-clip"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      {/* Sumi-e Scroll Container */}
      <div className="pixel-panel w-full max-w-2xl bg-gradient-to-b from-[#17161d] via-[#12131b] to-[#1a1816] border-2 border-amber-400/80 p-3.5 sm:p-5 space-y-3.5 max-h-[92vh] overflow-y-auto shadow-[0_20px_56px_rgba(0,0,0,0.9)]">
        {/* Header */}
        <div className="flex items-start justify-between gap-2 border-b border-amber-400/35 pb-3">
          <div className="space-y-1 min-w-0">
            <h2 className="font-pixel text-xs sm:text-base text-amber-300 flex items-center gap-2">
              <Brush className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span className="truncate">{t('celestialBrush.title')}</span>
            </h2>
            <p className="text-[11px] sm:text-xs text-stone-300">
              {t('celestialBrush.subtitle')}
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <span
              data-testid="brush-ink-bottles"
              className="px-2 py-1 text-[11px] font-mono-num font-bold bg-[#0f0e13] border border-amber-400/60 text-amber-200"
            >
              🖋️ {inBattle ? `${inkCurrent}/${inkMax}` : '∞'}
            </span>
            <button
              type="button"
              onClick={onClose}
              aria-label={t('celestialBrush.closeAria')}
              className="pixel-btn p-2 bg-[#211f28] hover:bg-[#2d2a37] border-stone-500 text-stone-200 cursor-pointer"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* 20 Offline Characters Picker */}
        <div className="space-y-2">
          <div className="flex flex-wrap gap-1.5">
            {CELESTIAL_BRUSH_OFFLINE_CHARS.map((ch) => (
              <button
                key={ch.char}
                type="button"
                data-testid={`brush-char-${ch.char}`}
                onClick={() => {
                  playClick();
                  setSelectedChar(ch.char);
                }}
                className={`w-8 h-8 sm:w-9 sm:h-9 text-base font-bold border transition-colors cursor-pointer ${
                  selectedChar === ch.char
                    ? 'bg-amber-400 text-[#12131b] border-amber-100'
                    : 'bg-[#1c1b23] text-stone-200 border-stone-600 hover:border-amber-400'
                }`}
                title={`${ch.char} · ${ch.meaningVi}`}
              >
                {ch.char}
              </button>
            ))}
          </div>

          <form onSubmit={handleLoadCustomChar} className="flex items-center gap-2">
            <input
              type="text"
              value={customCharInput}
              onChange={(e) => setCustomCharInput(e.target.value)}
              placeholder={t('celestialBrush.customCharPlaceholder')}
              maxLength={2}
              className="flex-1 min-w-0 px-2.5 py-1.5 text-xs bg-[#0e0d12] border border-stone-600 text-stone-100 focus:outline-none focus:border-amber-400"
            />
            <button
              type="submit"
              className="pixel-btn px-3 py-1.5 bg-[#26232e] hover:bg-[#343040] border-amber-400/60 text-amber-200 text-xs font-bold cursor-pointer whitespace-nowrap"
            >
              {t('celestialBrush.loadCharBtn')}
            </button>
          </form>
        </div>

        {/* Character Info + Effect Strip */}
        <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 bg-[#1c1a22] border border-stone-600/80 text-xs">
          <div className="flex flex-wrap items-center gap-2 min-w-0">
            <span className="text-xl font-bold text-amber-200">{selectedChar}</span>
            {entry && (
              <>
                <span className="font-mono-num text-stone-300">
                  {language === 'ja' ? entry.jaReading : entry.zhPinyin}
                </span>
                <span className="text-stone-400">·</span>
                <span className="text-stone-200">
                  {lang === 'en' ? entry.meaningEn : entry.meaningVi}
                </span>
              </>
            )}
          </div>
          <div className="flex items-center gap-1.5">
            <span
              className="px-2 py-0.5 text-[10px] font-bold border bg-[#111017]"
              style={{ color: effectMeta.color, borderColor: `${effectMeta.color}99` }}
            >
              {effectMeta.icon} {lang === 'en' ? effectMeta.labelEn : effectMeta.labelVi}
            </span>
            <button
              type="button"
              onClick={() =>
                speakWithBrowserTts(selectedChar, {
                  locale: language === 'ja' ? 'ja-JP' : 'zh-CN',
                  rate: 0.85,
                })
              }
              className="p-1 bg-[#14131a] border border-stone-500 text-sky-300 hover:border-sky-300 cursor-pointer"
              aria-label={t('celestialBrush.listenBtn')}
            >
              <Volume2 className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Board Area */}
        <div className="flex flex-col items-center gap-3">
          {mode === 'hanzi' ? (
            <div className="relative flex items-center justify-center p-2 bg-[#1f1c18] border-2 border-amber-400/70 shadow-inner">
              <div
                ref={writerHostRef}
                data-testid="celestial-brush-board"
                style={{ touchAction: 'none' }}
                className="select-none cursor-crosshair bg-[linear-gradient(to_right,rgba(251,191,36,0.12)_1px,transparent_1px),linear-gradient(to_bottom,rgba(251,191,36,0.12)_1px,transparent_1px)] bg-[length:50%_50%]"
              />
              {loading && (
                <div className="absolute inset-0 flex items-center justify-center bg-[#12131b]/80 text-amber-200 text-xs font-pixel">
                  {t('celestialBrush.loadingChar')}
                </div>
              )}
            </div>
          ) : (
            <div className="space-y-2 flex flex-col items-center">
              <canvas
                ref={padCanvasRef}
                width={260}
                height={200}
                onPointerDown={handlePadPointerDown}
                onPointerMove={handlePadPointerMove}
                onPointerUp={handlePadPointerUp}
                onPointerLeave={handlePadPointerUp}
                style={{ touchAction: 'none' }}
                className="bg-[#18161a] border-2 border-amber-400/70 cursor-crosshair"
              />
              <div className="text-xs text-amber-200 font-mono-num">
                {gestureFeedback ?? t('celestialBrush.dollarQHint')}
              </div>
            </div>
          )}

          {/* Status row */}
          <div className="flex flex-wrap items-center justify-center gap-3 text-[11px] font-mono-num text-stone-300">
            <span>
              {t('celestialBrush.strokeCounter', {
                done: strokeProgress.done,
                total: strokeProgress.total,
              })}
            </span>
            <span>·</span>
            <span className={mistakes > 0 ? 'text-rose-300' : 'text-emerald-300'}>
              {t('celestialBrush.mistakesCounter', { count: mistakes })}
            </span>
            <span>·</span>
            <span className="text-amber-300">{loadSource}</span>
          </div>

          {/* Controls */}
          <div className="flex flex-wrap items-center justify-center gap-2">
            <button
              type="button"
              data-testid="brush-animate-btn"
              onClick={handleAnimate}
              className="pixel-btn inline-flex items-center gap-1.5 px-3 py-1.5 bg-amber-500/20 hover:bg-amber-500/30 border-amber-400/80 text-amber-200 text-xs font-bold cursor-pointer"
            >
              <Eye className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{t('celestialBrush.animateBtn')}</span>
            </button>
            <button
              type="button"
              onClick={handleToggleOutline}
              className="pixel-btn inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#201e27] hover:bg-[#2c2a36] border-stone-500 text-stone-200 text-xs font-bold cursor-pointer"
            >
              {showOutline ? (
                <Eye className="w-3.5 h-3.5" aria-hidden="true" />
              ) : (
                <EyeOff className="w-3.5 h-3.5" aria-hidden="true" />
              )}
              <span>
                {showOutline
                  ? t('celestialBrush.outlineOn')
                  : t('celestialBrush.outlineOff')}
              </span>
            </button>
            <button
              type="button"
              onClick={handleResetQuiz}
              className="pixel-btn inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#201e27] hover:bg-[#2c2a36] border-stone-500 text-stone-200 text-xs font-bold cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{t('celestialBrush.resetBtn')}</span>
            </button>
            <button
              type="button"
              onClick={() => setMode((m) => (m === 'hanzi' ? 'dollarq' : 'hanzi'))}
              className="pixel-btn px-2.5 py-1.5 bg-[#1b1a22] hover:bg-[#262430] border-sky-400/60 text-sky-200 text-[11px] font-bold cursor-pointer"
            >
              {mode === 'hanzi' ? '$Q Pad' : 'Hanzi Quiz'}
            </button>
            {onSwitchToFallback && (
              <button
                type="button"
                onClick={onSwitchToFallback}
                className="pixel-btn inline-flex items-center gap-1 px-2.5 py-1.5 bg-[#1b1a22] hover:bg-[#262430] border-teal-400/60 text-teal-200 text-[11px] font-bold cursor-pointer"
              >
                <Gamepad2 className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{t('celestialBrush.gamepadFallbackBtn')}</span>
              </button>
            )}
          </div>
        </div>

        {/* Completion Banner */}
        {result && (
          <div
            data-testid="celestial-brush-result"
            className={`p-3 border-2 text-xs space-y-1 ${
              result.perfectSeal
                ? 'bg-emerald-950/65 border-emerald-400 text-emerald-100'
                : 'bg-amber-950/55 border-amber-400 text-amber-100'
            }`}
          >
            <div className="font-pixel text-xs">
              {result.perfectSeal
                ? t('celestialBrush.perfectBanner', { grade: result.grade })
                : t('celestialBrush.completeBanner', {
                    grade: result.grade,
                    acc: result.accuracy,
                  })}
            </div>
            <div className="text-stone-200">
              {effectMeta.icon}{' '}
              {lang === 'en' ? effectMeta.labelEn : effectMeta.labelVi} ·{' '}
              {result.damageMultiplier.toFixed(2)}× DMG
              {result.extraLockBreaks > 0 ? ` · +${result.extraLockBreaks} 🔓` : ''}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default CelestialBrushModal;
