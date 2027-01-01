import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Check, Clock, Flame, Trophy, X, Zap } from 'lucide-react';
import { useI18n } from '../contexts/I18nContext';
import type { MemoryConceptCard } from '../utils/fsrsMemoryHub';
import {
  GAMEPAD_FACE_BADGES,
  startGamepadPolling,
  type GamepadAction,
} from '../utils/gamepadController';
import { playClick, playDamage, playVictory } from '../utils/sfx8bit';

const BLITZ_DURATION_SEC = 45;
const BLITZ_MAX_QUESTIONS = 15;
const MIN_FLUENCY_DECK_SIZE = 8;

const WARMUP_STARTER_DECK: Array<{ word: string; meaningVi: string }> = [
  { word: 'resilient', meaningVi: 'bền bỉ, kiên cường' },
  { word: 'pragmatic', meaningVi: 'thực tế, thiết thực' },
  { word: 'eloquent', meaningVi: 'hùng biện, lưu loát' },
  { word: 'catalyst', meaningVi: 'chất xúc tác' },
  { word: 'versatile', meaningVi: 'linh hoạt, đa năng' },
  { word: 'meticulous', meaningVi: 'tỉ mỉ, cẩn trọng' },
  { word: 'coherent', meaningVi: 'mạch lạc, chặt chẽ' },
  { word: 'mitigate', meaningVi: 'giảm thiểu, làm dịu' },
  { word: 'benchmark', meaningVi: 'thước đo, chuẩn đánh giá' },
  { word: 'endeavor', meaningVi: 'nỗ lực, phấn đấu' },
  { word: 'fluctuate', meaningVi: 'dao động, biến động' },
  { word: 'scrutinize', meaningVi: 'xem xét kỹ lưỡng' },
];

export interface FluencyBlitzSummary {
  correctCount: number;
  totalAnswered: number;
  maxCombo: number;
  elapsedMs: number;
  wpm: number;
  avgReactionMs: number;
  isWarmupMode: boolean;
}

interface BlitzQuestionItem {
  word: string;
  correctMeaning: string;
  options: string[];
  correctIndex: number;
}

interface FluencyBlitzModalProps {
  fluencyConcepts: MemoryConceptCard[];
  isGamepadConnected?: boolean;
  onCompleteSession: (summary: FluencyBlitzSummary) => void;
  onClose: () => void;
}

function buildBlitzQuestions(
  deck: Array<{ word: string; meaningVi: string }>
): BlitzQuestionItem[] {
  const pool = [...deck];
  for (let i = pool.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  const allMeanings = Array.from(
    new Set([
      ...deck.map((d) => d.meaningVi),
      ...WARMUP_STARTER_DECK.map((d) => d.meaningVi),
    ])
  );
  const selected = pool.slice(0, Math.min(BLITZ_MAX_QUESTIONS, pool.length));
  return selected.map((item) => {
    const distractors = allMeanings.filter((m) => m !== item.meaningVi);
    for (let i = distractors.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      [distractors[i], distractors[j]] = [distractors[j], distractors[i]];
    }
    const opts = [item.meaningVi, ...distractors.slice(0, 3)];
    for (let i = opts.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      [opts[i], opts[j]] = [opts[j], opts[i]];
    }
    return {
      word: item.word,
      correctMeaning: item.meaningVi,
      options: opts,
      correctIndex: opts.indexOf(item.meaningVi),
    };
  });
}

export const FluencyBlitzModal: React.FC<FluencyBlitzModalProps> = ({
  fluencyConcepts,
  isGamepadConnected = false,
  onCompleteSession,
  onClose,
}) => {
  const { t } = useI18n();
  const isWarmupMode = fluencyConcepts.length < MIN_FLUENCY_DECK_SIZE;
  const activeDeck = useMemo(
    () =>
      isWarmupMode
        ? WARMUP_STARTER_DECK
        : fluencyConcepts.map((c) => ({ word: c.word, meaningVi: c.meaningVi })),
    [isWarmupMode, fluencyConcepts]
  );

  const [phase, setPhase] = useState<'ready' | 'playing' | 'summary'>('ready');
  const [questions, setQuestions] = useState<BlitzQuestionItem[]>([]);
  const [qIndex, setQIndex] = useState(0);
  const [timeLeftSec, setTimeLeftSec] = useState(BLITZ_DURATION_SEC);
  const [correctCount, setCorrectCount] = useState(0);
  const [combo, setCombo] = useState(0);
  const [maxCombo, setMaxCombo] = useState(0);
  const [reactionTimes, setReactionTimes] = useState<number[]>([]);
  const [flashTone, setFlashTone] = useState<'hit' | 'miss' | null>(null);
  const [summary, setSummary] = useState<FluencyBlitzSummary | null>(null);

  const sessionStartRef = useRef<number>(0);
  const questionStartRef = useRef<number>(0);
  const completedRef = useRef(false);

  const finishSession = useCallback(
    (
      finalCorrect: number,
      finalTotal: number,
      finalMaxCombo: number,
      finalReactions: number[]
    ) => {
      if (completedRef.current) return;
      completedRef.current = true;
      const elapsedMs = Math.max(1000, Date.now() - sessionStartRef.current);
      const elapsedSec = Math.max(1, elapsedMs / 1000);
      const wpm = Math.round((finalCorrect / elapsedSec) * 60);
      const avgReactionMs =
        finalReactions.length > 0
          ? Math.round(
              finalReactions.reduce((sum, ms) => sum + ms, 0) /
                finalReactions.length
            )
          : 0;
      const result: FluencyBlitzSummary = {
        correctCount: finalCorrect,
        totalAnswered: finalTotal,
        maxCombo: finalMaxCombo,
        elapsedMs,
        wpm,
        avgReactionMs,
        isWarmupMode,
      };
      setSummary(result);
      setPhase('summary');
      playVictory();
      onCompleteSession(result);
    },
    [isWarmupMode, onCompleteSession]
  );

  const startSession = useCallback(() => {
    playClick();
    completedRef.current = false;
    setQuestions(buildBlitzQuestions(activeDeck));
    setQIndex(0);
    setTimeLeftSec(BLITZ_DURATION_SEC);
    setCorrectCount(0);
    setCombo(0);
    setMaxCombo(0);
    setReactionTimes([]);
    setFlashTone(null);
    setSummary(null);
    sessionStartRef.current = Date.now();
    questionStartRef.current = Date.now();
    setPhase('playing');
  }, [activeDeck]);

  const currentQuestion = questions[qIndex] ?? null;

  const handlePickOption = useCallback(
    (optIndex: number) => {
      if (phase !== 'playing' || !currentQuestion) return;
      if (optIndex < 0 || optIndex >= currentQuestion.options.length) return;

      const rt = Math.max(100, Date.now() - questionStartRef.current);
      const isCorrect = optIndex === currentQuestion.correctIndex;
      const nextReactions = [...reactionTimes, rt];
      const nextCorrect = correctCount + (isCorrect ? 1 : 0);
      const nextCombo = isCorrect ? combo + 1 : 0;
      const nextMaxCombo = Math.max(maxCombo, nextCombo);
      const nextTotal = qIndex + 1;

      setReactionTimes(nextReactions);
      setCorrectCount(nextCorrect);
      setCombo(nextCombo);
      setMaxCombo(nextMaxCombo);
      setFlashTone(isCorrect ? 'hit' : 'miss');
      if (isCorrect) {
        playClick();
      } else {
        playDamage();
      }

      if (nextTotal >= questions.length) {
        finishSession(nextCorrect, nextTotal, nextMaxCombo, nextReactions);
        return;
      }

      setQIndex(nextTotal);
      questionStartRef.current = Date.now();
    },
    [
      phase,
      currentQuestion,
      reactionTimes,
      correctCount,
      combo,
      maxCombo,
      qIndex,
      questions.length,
      finishSession,
    ]
  );

  // Countdown timer
  useEffect(() => {
    if (phase !== 'playing') return;
    const id = window.setInterval(() => {
      setTimeLeftSec((prev) => {
        if (prev <= 1) {
          finishSession(correctCount, qIndex, maxCombo, reactionTimes);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [phase, correctCount, qIndex, maxCombo, reactionTimes, finishSession]);

  // Clear flash tone quickly
  useEffect(() => {
    if (!flashTone) return;
    const id = window.setTimeout(() => setFlashTone(null), 180);
    return () => window.clearTimeout(id);
  }, [flashTone]);

  // Keyboard 1-4 & Escape
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        playClick();
        onClose();
        return;
      }
      if (phase === 'playing') {
        if (e.key === '1') handlePickOption(0);
        else if (e.key === '2') handlePickOption(1);
        else if (e.key === '3') handlePickOption(2);
        else if (e.key === '4') handlePickOption(3);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [phase, handlePickOption, onClose]);

  // Gamepad A/B/X/Y support
  useEffect(() => {
    const mapOption: Partial<Record<GamepadAction, number>> = {
      OPTION_1: 0,
      OPTION_2: 1,
      OPTION_3: 2,
      OPTION_4: 3,
    };
    return startGamepadPolling({
      onAction: (action) => {
        if (action === 'CANCEL') {
          onClose();
          return;
        }
        if (phase === 'playing' && action in mapOption) {
          handlePickOption(mapOption[action]!);
        } else if (phase === 'ready' && action === 'OPTION_1') {
          startSession();
        }
      },
    });
  }, [phase, handlePickOption, startSession, onClose]);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={t('fluencyBlitz.title')}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-3 sm:p-6 backdrop-blur-xs"
    >
      <div className="pixel-panel w-full max-w-2xl bg-[#121624] border-2 border-emerald-400/80 shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between gap-3 px-4 sm:px-6 py-4 bg-[#181e30] border-b-2 border-[#343e5c]">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 bg-emerald-950/80 border border-emerald-400 flex items-center justify-center text-emerald-300 shrink-0">
              <Zap className="w-5 h-5" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <h2 className="font-pixel text-sm sm:text-base text-emerald-300 truncate">
                {t('fluencyBlitz.title')}
              </h2>
              <p className="text-[11px] text-slate-300 truncate">
                {t('fluencyBlitz.subtitle')}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              playClick();
              onClose();
            }}
            aria-label={t('fluencyBlitz.closeBtn')}
            className="p-2 bg-[#121624] hover:bg-[#262e47] border border-[#343e5c] text-slate-300 hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 sm:p-6 space-y-5">
          {phase === 'ready' && (
            <div className="text-center space-y-4 py-4">
              <span
                data-testid="fluency-blitz-mode-badge"
                className={`inline-block px-3 py-1 text-xs font-bold border ${
                  isWarmupMode
                    ? 'bg-amber-950/75 border-amber-400 text-amber-200'
                    : 'bg-emerald-950/75 border-emerald-400 text-emerald-200'
                }`}
              >
                {isWarmupMode
                  ? t('fluencyBlitz.warmupBadge')
                  : t('fluencyBlitz.masteryBadge')}
              </span>
              {isWarmupMode && (
                <p className="text-xs sm:text-sm text-slate-300 max-w-md mx-auto">
                  {t('fluencyBlitz.warmupDesc')}
                </p>
              )}
              <div className="text-xs font-mono-num text-slate-400">
                {BLITZ_DURATION_SEC}s · {Math.min(BLITZ_MAX_QUESTIONS, activeDeck.length)} từ · +20đ Daily Loop
              </div>
              <button
                type="button"
                data-testid="fluency-blitz-start-btn"
                onClick={startSession}
                className="pixel-btn min-h-[48px] px-6 py-3 bg-emerald-500 hover:bg-emerald-400 text-[#121624] font-bold text-sm inline-flex items-center gap-2 cursor-pointer"
              >
                <Zap className="w-4 h-4" aria-hidden="true" />
                <span>{t('fluencyBlitz.startBtn')}</span>
              </button>
            </div>
          )}

          {phase === 'playing' && currentQuestion && (
            <div className="space-y-4">
              {/* Top Stats Strip */}
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono-num">
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-[#181e30] border border-sky-400/70 text-sky-200 font-bold">
                  <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                  {timeLeftSec}s
                </span>
                <span className="px-2.5 py-1 bg-[#181e30] border border-[#343e5c] text-slate-200 font-bold">
                  {qIndex + 1}/{questions.length}
                </span>
                <span className="inline-flex items-center gap-1 px-2.5 py-1 bg-amber-950/75 border border-amber-400/70 text-amber-200 font-bold">
                  <Flame className="w-3.5 h-3.5" aria-hidden="true" />
                  Combo {combo}
                </span>
              </div>

              {/* Word Card */}
              <div
                className={`p-6 bg-[#181e30] border-2 text-center transition-colors ${
                  flashTone === 'hit'
                    ? 'border-emerald-400'
                    : flashTone === 'miss'
                      ? 'border-rose-400'
                      : 'border-[#343e5c]'
                }`}
              >
                <div className="font-pixel text-2xl sm:text-3xl text-amber-300">
                  {currentQuestion.word}
                </div>
              </div>

              {/* 4 Options */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {currentQuestion.options.map((opt, idx) => (
                  <button
                    key={`${opt}-${idx}`}
                    type="button"
                    data-testid={`fluency-option-${idx}`}
                    onClick={() => handlePickOption(idx)}
                    className="pixel-btn min-h-[52px] px-4 py-3 bg-[#1c2236] hover:bg-[#262e47] border-[#43507a] hover:border-emerald-400 text-left text-xs sm:text-sm font-semibold text-white flex items-center justify-between gap-2 cursor-pointer"
                  >
                    <span>
                      <kbd className="font-mono-num text-emerald-300 mr-2">
                        [{idx + 1}]
                      </kbd>
                      {opt}
                    </span>
                    {isGamepadConnected && (
                      <span className="px-1.5 py-0.5 text-[10px] font-mono-num font-bold bg-emerald-950/85 border border-emerald-400/80 text-emerald-200">
                        [{GAMEPAD_FACE_BADGES[idx]}]
                      </span>
                    )}
                  </button>
                ))}
              </div>
            </div>
          )}

          {phase === 'summary' && summary && (
            <div className="space-y-4 text-center">
              <div className="flex items-center justify-center gap-2 text-amber-300 font-pixel text-base">
                <Trophy className="w-5 h-5" aria-hidden="true" />
                <span>{t('fluencyBlitz.summaryTitle')}</span>
              </div>

              <div className="grid grid-cols-3 gap-2.5">
                <div className="p-3 bg-[#181e30] border border-emerald-400/70">
                  <div className="text-[10px] text-emerald-300 font-semibold uppercase">
                    {t('fluencyBlitz.wpmLabel')}
                  </div>
                  <div className="font-mono-num text-2xl font-bold text-white mt-1">
                    {summary.wpm}
                  </div>
                </div>
                <div className="p-3 bg-[#181e30] border border-sky-400/70">
                  <div className="text-[10px] text-sky-300 font-semibold uppercase">
                    {t('fluencyBlitz.avgMsLabel')}
                  </div>
                  <div className="font-mono-num text-2xl font-bold text-white mt-1">
                    {summary.avgReactionMs}ms
                  </div>
                </div>
                <div className="p-3 bg-[#181e30] border border-amber-400/70">
                  <div className="text-[10px] text-amber-300 font-semibold uppercase">
                    {t('fluencyBlitz.accuracyLabel')}
                  </div>
                  <div className="font-mono-num text-2xl font-bold text-white mt-1">
                    {summary.totalAnswered > 0
                      ? Math.round(
                          (summary.correctCount / summary.totalAnswered) * 100
                        )
                      : 0}
                    %
                  </div>
                </div>
              </div>

              <div className="px-3.5 py-2.5 bg-emerald-950/60 border border-emerald-400 text-emerald-200 text-xs sm:text-sm font-semibold inline-flex items-center gap-2">
                <Check className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>{t('fluencyBlitz.dailyRewardNote')}</span>
              </div>

              <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
                <button
                  type="button"
                  onClick={startSession}
                  className="pixel-btn px-5 py-2.5 bg-emerald-500 hover:bg-emerald-400 text-[#121624] font-bold text-xs sm:text-sm cursor-pointer"
                >
                  {t('fluencyBlitz.replayBtn')}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    playClick();
                    onClose();
                  }}
                  className="pixel-btn px-5 py-2.5 bg-[#262e47] hover:bg-[#323d5e] border-[#4b5b87] text-slate-100 font-bold text-xs sm:text-sm cursor-pointer"
                >
                  {t('fluencyBlitz.closeBtn')}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
