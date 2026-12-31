import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  Clock,
  Coins,
  Flame,
  Gem,
  Ghost,
  Loader2,
  RotateCw,
  Search,
  Sparkles,
  Trophy,
  Volume2,
  X,
  XCircle,
  Zap,
} from 'lucide-react';
import { CHAPTERS } from '../data/gameData';
import { apiUrl } from '../utils/apiConfig';
import { getEffectiveVoiceVolume } from '../utils/audioMixer';
import type {
  BlitzCompletionPayload,
  BlitzRewardOutcome,
  BlitzWordResult,
  HeroSaveState,
  LexiconEntry,
} from '../types/game';
import { getLocalDateKey } from '../utils/dailyQuests';
import { playClick, playCrit, playDamage, playHit } from '../utils/sfx8bit';
import { sfx } from '../utils/sound';
import {
  formatNextReviewVi,
  isDueForReview,
  type SrsRating,
} from '../utils/srs';
import { getMasteryRank } from '../utils/stats';

export interface QuickBlitzRequest {
  id: number;
  wordKeys: string[];
  titleVi?: string;
}

interface LexiconViewProps {
  hero: HeroSaveState;
  onHuntShadowMimic: () => void;
  onReviewSrsWord: (wordKey: string, rating: SrsRating) => void;
  onCompleteBlitz: (payload: BlitzCompletionPayload) => BlitzRewardOutcome;
  quickBlitzRequest?: QuickBlitzRequest | null;
  onClearQuickBlitz?: () => void;
}

type BlitzMode = 'en_to_vi' | 'vi_to_en';
type BlitzPhase = 'idle' | 'insufficient' | 'playing' | 'summary';

interface BlitzQuestion {
  index: number;
  mode: BlitzMode;
  wordKey: string;
  entry: LexiconEntry;
  options: string[];
  correctIndex: number;
}

interface BlitzRunSnapshot {
  correctCount: number;
  wrongCount: number;
  combo: number;
  maxCombo: number;
  wordResults: BlitzWordResult[];
}

const BLITZ_DURATION_SEC = 60;
const BLITZ_MIN_WORDS = 4;
const BLITZ_COMBO_GEM_TARGET = 8;
const BLITZ_DAILY_LIMIT = 3;
const FOCUS_RING =
  'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-400';

const lexiconAudioCache = new Map<string, string>();

function shuffleArray<T>(items: T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

const FALLBACK_BLITZ_DISTRACTORS: Array<{ word: string; meaningVi: string }> = [
  { word: 'journey', meaningVi: 'hành trình' },
  { word: 'discover', meaningVi: 'khám phá' },
  { word: 'ancient', meaningVi: 'cổ đại' },
  { word: 'courage', meaningVi: 'lòng dũng cảm' },
  { word: 'strategy', meaningVi: 'chiến lược' },
  { word: 'victory', meaningVi: 'chiến thắng' },
];

function buildBlitzQuestion(
  targetPool: Array<{ key: string; entry: LexiconEntry }>,
  distractorPool: Array<{ key: string; entry: LexiconEntry }>,
  questionIndex: number,
  lastWordKey: string | null,
  cursedWordSet: Set<string>,
  askedCounts: Record<string, number>
): BlitzQuestion | null {
  if (targetPool.length === 0) return null;

  const mode: BlitzMode = questionIndex % 2 === 0 ? 'en_to_vi' : 'vi_to_en';
  const eligibleTargets =
    targetPool.length > 1 && lastWordKey
      ? targetPool.filter((item) => item.key !== lastWordKey)
      : targetPool;

  const weighted = eligibleTargets.map((item) => {
    const { entry } = item;
    const rank = getMasteryRank(entry.correctCount, entry.wrongCount);
    const totalAttempts = entry.correctCount + entry.wrongCount;
    const wrongRate = totalAttempts > 0 ? entry.wrongCount / totalAttempts : 0;

    let weight = rank === 'gold' ? 4 : rank === 'silver' ? 14 : 22;
    if (cursedWordSet.has(item.key)) weight += 40;
    if (entry.wrongCount > 0) {
      weight += Math.min(35, entry.wrongCount * 8 + Math.round(wrongRate * 25));
    }
    const timesAsked = askedCounts[item.key] ?? 0;
    weight = Math.max(2, weight - timesAsked * 10);

    return { item, weight };
  });

  const totalWeight = weighted.reduce((sum, w) => sum + w.weight, 0);
  let pick = Math.random() * totalWeight;
  let chosen = weighted[0].item;
  for (const candidate of weighted) {
    pick -= candidate.weight;
    if (pick <= 0) {
      chosen = candidate.item;
      break;
    }
  }

  const getOptionText = (entry: LexiconEntry) =>
    mode === 'en_to_vi' ? entry.meaningVi : entry.word;

  const correctText = getOptionText(chosen.entry);
  const usedTexts = new Set<string>([correctText.trim().toLowerCase()]);
  const distractors: string[] = [];

  for (const candidate of shuffleArray(distractorPool)) {
    if (candidate.key === chosen.key) continue;
    const label = getOptionText(candidate.entry);
    const norm = label.trim().toLowerCase();
    if (!usedTexts.has(norm)) {
      usedTexts.add(norm);
      distractors.push(label);
    }
    if (distractors.length === 3) break;
  }

  // Fallback bổ sung từ kho từ dự phòng nếu tổng từ vựng hiện có quá ít (< 4)
  if (distractors.length < 3) {
    for (const fb of shuffleArray(FALLBACK_BLITZ_DISTRACTORS)) {
      const label = mode === 'en_to_vi' ? fb.meaningVi : fb.word;
      const norm = label.trim().toLowerCase();
      if (!usedTexts.has(norm)) {
        usedTexts.add(norm);
        distractors.push(label);
      }
      if (distractors.length === 3) break;
    }
  }

  const shuffledOptions = shuffleArray([correctText, ...distractors.slice(0, 3)]);
  const correctIndex = shuffledOptions.indexOf(correctText);

  return {
    index: questionIndex,
    mode,
    wordKey: chosen.key,
    entry: chosen.entry,
    options: shuffledOptions,
    correctIndex: correctIndex >= 0 ? correctIndex : 0,
  };
}

export const LexiconView: React.FC<LexiconViewProps> = ({
  hero,
  onHuntShadowMimic,
  onReviewSrsWord,
  onCompleteBlitz,
  quickBlitzRequest,
  onClearQuickBlitz,
}) => {
  const [filter, setFilter] = useState<'all' | 'due' | 'cursed' | 'gold'>('all');
  const [query, setQuery] = useState('');
  const [playingWord, setPlayingWord] = useState<string | null>(null);
  const [audioError, setAudioError] = useState<string | null>(null);

  // Flashcard SRS mode
  const [reviewing, setReviewing] = useState(false);
  const [showAnswer, setShowAnswer] = useState(false);

  // Flashcard Blitz 60s mode
  const [blitzPhase, setBlitzPhase] = useState<BlitzPhase>('idle');
  const [blitzTimeLeft, setBlitzTimeLeft] = useState<number>(BLITZ_DURATION_SEC);
  const [blitzQuestion, setBlitzQuestion] = useState<BlitzQuestion | null>(null);
  const [blitzSelectedIdx, setBlitzSelectedIdx] = useState<number | null>(null);
  const [blitzCorrectCount, setBlitzCorrectCount] = useState(0);
  const [blitzWrongCount, setBlitzWrongCount] = useState(0);
  const [blitzCombo, setBlitzCombo] = useState(0);
  const [blitzMaxCombo, setBlitzMaxCombo] = useState(0);
  const [blitzOutcome, setBlitzOutcome] = useState<BlitzRewardOutcome | null>(null);
  const [blitzFeedbackBanner, setBlitzFeedbackBanner] = useState<{
    correct: boolean;
    text: string;
  } | null>(null);
  const [blitzFocusLabel, setBlitzFocusLabel] = useState<string | null>(null);

  const activeAudioRef = useRef<HTMLAudioElement | null>(null);
  const blitzPoolRef = useRef<Array<{ key: string; entry: LexiconEntry }>>([]);
  const blitzDistractorPoolRef = useRef<Array<{ key: string; entry: LexiconEntry }>>([]);
  const blitzAskedCountsRef = useRef<Record<string, number>>({});
  const handledQuickBlitzIdRef = useRef<number | null>(null);
  const blitzSnapshotRef = useRef<BlitzRunSnapshot>({
    correctCount: 0,
    wrongCount: 0,
    combo: 0,
    maxCombo: 0,
    wordResults: [],
  });
  const blitzFinishedRef = useRef(false);
  const blitzAdvanceTimerRef = useRef<number | null>(null);
  const onCompleteBlitzRef = useRef(onCompleteBlitz);
  onCompleteBlitzRef.current = onCompleteBlitz;

  const lexiconEntriesList = useMemo(
    () =>
      Object.entries(hero.lexicon).map(([key, entry]) => ({
        key,
        entry,
      })),
    [hero.lexicon]
  );

  const totalWordCount = lexiconEntriesList.length;

  const todayKey = getLocalDateKey();
  const rewardedRunsToday =
    hero.blitzState && hero.blitzState.dateKey === todayKey
      ? Math.max(0, hero.blitzState.rewardedRunsToday)
      : 0;
  const remainingRewardRuns = Math.max(0, BLITZ_DAILY_LIMIT - rewardedRunsToday);

  const cursedWordSet = useMemo(
    () => new Set(hero.cursedQueue.map((c) => c.word.toLowerCase())),
    [hero.cursedQueue]
  );

  const dueEntries = useMemo(
    () =>
      Object.entries(hero.lexicon)
        .filter(([, entry]) => isDueForReview(entry.srs))
        .sort((a, b) => (a[1].srs?.nextReviewAt ?? 0) - (b[1].srs?.nextReviewAt ?? 0)),
    [hero.lexicon]
  );

  const entries = useMemo(() => {
    const all = Object.values(hero.lexicon).sort((a, b) => b.lastSeenAt - a.lastSeenAt);
    return all.filter((entry) => {
      if (filter === 'due' && !isDueForReview(entry.srs)) {
        return false;
      }
      if (filter === 'cursed' && !cursedWordSet.has(entry.word.toLowerCase())) {
        return false;
      }
      if (filter === 'gold' && getMasteryRank(entry.correctCount, entry.wrongCount) !== 'gold') {
        return false;
      }
      if (query.trim()) {
        const q = query.trim().toLowerCase();
        return (
          entry.word.toLowerCase().includes(q) ||
          entry.meaningVi.toLowerCase().includes(q) ||
          entry.monsterSourceVi.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [hero.lexicon, filter, query, cursedWordSet]);

  const stopActiveAudio = useCallback(() => {
    if (activeAudioRef.current) {
      activeAudioRef.current.pause();
      activeAudioRef.current = null;
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    setPlayingWord(null);
  }, []);

  const handlePronounce = useCallback(
    async (word: string, exampleEn = '') => {
      stopActiveAudio();
      setAudioError(null);
      setPlayingWord(word);
      const spokenText = exampleEn.trim() ? `${word}. ${exampleEn}` : word;
      try {
        let base64 = lexiconAudioCache.get(spokenText);
        if (!base64) {
          const controller = new AbortController();
          const timeoutId = window.setTimeout(() => controller.abort(), 3500);
          try {
            const res = await fetch(apiUrl('/api/audio/tts'), {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              signal: controller.signal,
              body: JSON.stringify({
                text: spokenText,
                voiceName: 'Kore',
                style: exampleEn.trim()
                  ? 'Clear English dictionary pronunciation followed by example sentence'
                  : 'Clear single English vocabulary word pronunciation',
              }),
            });
            const data = await res.json();
            if (!res.ok || !data.audioBase64) {
              throw new Error('fallback');
            }
            base64 = data.audioBase64 as string;
            lexiconAudioCache.set(spokenText, base64);
          } finally {
            window.clearTimeout(timeoutId);
          }
        }

        const voiceVolume = getEffectiveVoiceVolume();
        if (voiceVolume <= 0) {
          setPlayingWord(null);
          return;
        }
        const audio = new Audio(`data:audio/wav;base64,${base64}`);
        audio.volume = voiceVolume;
        activeAudioRef.current = audio;
        audio.onended = () => {
          if (activeAudioRef.current === audio) activeAudioRef.current = null;
          setPlayingWord(null);
        };
        audio.onerror = () => {
          if (activeAudioRef.current === audio) activeAudioRef.current = null;
          setPlayingWord(null);
        };
        await audio.play();
      } catch {
        // Fallback sang giọng đọc trình duyệt nếu API TTS bận hoặc lỗi
        if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
          const voiceVolume = getEffectiveVoiceVolume();
          if (voiceVolume <= 0) {
            setPlayingWord(null);
            return;
          }
          window.speechSynthesis.cancel();
          const u = new SpeechSynthesisUtterance(spokenText);
          u.lang = 'en-US';
          u.volume = voiceVolume;
          u.onend = () => setPlayingWord(null);
          u.onerror = () => setPlayingWord(null);
          window.speechSynthesis.speak(u);
        } else {
          setAudioError('Không thể phát âm từ vựng.');
          setPlayingWord(null);
        }
      }
    },
    [stopActiveAudio]
  );

  const finalizeBlitzRun = useCallback(
    (completedFullRun: boolean) => {
      if (blitzFinishedRef.current) return;
      blitzFinishedRef.current = true;

      if (blitzAdvanceTimerRef.current !== null) {
        window.clearTimeout(blitzAdvanceTimerRef.current);
        blitzAdvanceTimerRef.current = null;
      }
      stopActiveAudio();

      const snap = blitzSnapshotRef.current;
      if (completedFullRun) {
        const outcome = onCompleteBlitzRef.current({
          correctCount: snap.correctCount,
          wrongCount: snap.wrongCount,
          maxCombo: snap.maxCombo,
          wordResults: snap.wordResults,
          completedFullRun: true,
        });
        setBlitzOutcome(outcome);
        setBlitzPhase('summary');
      } else {
        if (snap.wordResults.length > 0) {
          onCompleteBlitzRef.current({
            correctCount: snap.correctCount,
            wrongCount: snap.wrongCount,
            maxCombo: snap.maxCombo,
            wordResults: snap.wordResults,
            completedFullRun: false,
          });
        }
        setBlitzPhase('idle');
      }
    },
    [stopActiveAudio]
  );

  const startBlitzWithPools = useCallback(
    (
      targetPool: Array<{ key: string; entry: LexiconEntry }>,
      distractorPool: Array<{ key: string; entry: LexiconEntry }>,
      focusLabel: string | null
    ) => {
      setReviewing(false);
      setAudioError(null);

      if (targetPool.length === 0) {
        setBlitzPhase('insufficient');
        return;
      }

      if (blitzAdvanceTimerRef.current !== null) {
        window.clearTimeout(blitzAdvanceTimerRef.current);
        blitzAdvanceTimerRef.current = null;
      }
      stopActiveAudio();

      blitzPoolRef.current = targetPool;
      blitzDistractorPoolRef.current = distractorPool;
      blitzAskedCountsRef.current = {};
      blitzSnapshotRef.current = {
        correctCount: 0,
        wrongCount: 0,
        combo: 0,
        maxCombo: 0,
        wordResults: [],
      };
      blitzFinishedRef.current = false;

      const firstQuestion = buildBlitzQuestion(
        targetPool,
        distractorPool,
        0,
        null,
        cursedWordSet,
        blitzAskedCountsRef.current
      );
      if (!firstQuestion) {
        setBlitzPhase('insufficient');
        return;
      }

      blitzAskedCountsRef.current[firstQuestion.wordKey] = 1;
      setBlitzFocusLabel(focusLabel);
      setBlitzQuestion(firstQuestion);
      setBlitzSelectedIdx(null);
      setBlitzFeedbackBanner(null);
      setBlitzCorrectCount(0);
      setBlitzWrongCount(0);
      setBlitzCombo(0);
      setBlitzMaxCombo(0);
      setBlitzOutcome(null);
      setBlitzTimeLeft(BLITZ_DURATION_SEC);
      setBlitzPhase('playing');
    },
    [cursedWordSet, stopActiveAudio]
  );

  const handleStartBlitz = () => {
    playClick();
    if (totalWordCount < BLITZ_MIN_WORDS) {
      setReviewing(false);
      setAudioError(null);
      setBlitzPhase('insufficient');
      return;
    }
    startBlitzWithPools(lexiconEntriesList, lexiconEntriesList, null);
  };

  const handleReplayCurrentBlitz = () => {
    playClick();
    if (blitzFocusLabel && blitzPoolRef.current.length > 0) {
      const refreshedTargetKeys = new Set(blitzPoolRef.current.map((item) => item.key));
      const refreshedTargets = lexiconEntriesList.filter((item) =>
        refreshedTargetKeys.has(item.key)
      );
      if (refreshedTargets.length > 0) {
        startBlitzWithPools(refreshedTargets, lexiconEntriesList, blitzFocusLabel);
        return;
      }
    }
    handleStartBlitz();
  };

  // Tự động kích hoạt Flashcard Blitz tập trung khi người chơi bấm "Ôn Nhanh 5 Từ Này" từ LearningAnalyticsModal
  useEffect(() => {
    if (!quickBlitzRequest || quickBlitzRequest.wordKeys.length === 0) return;
    if (handledQuickBlitzIdRef.current === quickBlitzRequest.id) return;
    handledQuickBlitzIdRef.current = quickBlitzRequest.id;

    const requestedSet = new Set(quickBlitzRequest.wordKeys.map((k) => k.toLowerCase()));
    const focusedPool = lexiconEntriesList.filter(
      (item) =>
        requestedSet.has(item.key.toLowerCase()) ||
        requestedSet.has(item.entry.word.toLowerCase())
    );

    if (focusedPool.length > 0) {
      startBlitzWithPools(
        focusedPool,
        lexiconEntriesList,
        quickBlitzRequest.titleVi ?? `Ôn Nhanh ${focusedPool.length} Từ Hay Sai`
      );
    }
    onClearQuickBlitz?.();
  }, [quickBlitzRequest, lexiconEntriesList, startBlitzWithPools, onClearQuickBlitz]);

  const handleSelectBlitzOption = useCallback(
    (optionIndex: number) => {
      if (
        blitzPhase !== 'playing' ||
        blitzFinishedRef.current ||
        !blitzQuestion ||
        blitzSelectedIdx !== null
      ) {
        return;
      }

      const isCorrect = optionIndex === blitzQuestion.correctIndex;
      setBlitzSelectedIdx(optionIndex);

      const snap = blitzSnapshotRef.current;
      const nextCorrect = snap.correctCount + (isCorrect ? 1 : 0);
      const nextWrong = snap.wrongCount + (isCorrect ? 0 : 1);
      const nextCombo = isCorrect ? snap.combo + 1 : 0;
      const nextMaxCombo = Math.max(snap.maxCombo, nextCombo);

      blitzSnapshotRef.current = {
        correctCount: nextCorrect,
        wrongCount: nextWrong,
        combo: nextCombo,
        maxCombo: nextMaxCombo,
        wordResults: [
          ...snap.wordResults,
          { wordKey: blitzQuestion.wordKey, correct: isCorrect },
        ],
      };

      setBlitzCorrectCount(nextCorrect);
      setBlitzWrongCount(nextWrong);
      setBlitzCombo(nextCombo);
      setBlitzMaxCombo(nextMaxCombo);

      if (isCorrect) {
        if (nextCombo >= 5) {
          playCrit();
        } else {
          playHit();
        }
        setBlitzFeedbackBanner({
          correct: true,
          text:
            nextCombo >= BLITZ_COMBO_GEM_TARGET
              ? `Chuẩn xác! Chuỗi x${nextCombo} — Đã mở cơ hội 35% rơi Ngọc!`
              : `Chuẩn xác! Chuỗi x${nextCombo}`,
        });
      } else {
        playDamage();
        setBlitzFeedbackBanner({
          correct: false,
          text: `Đáp án đúng: ${blitzQuestion.options[blitzQuestion.correctIndex]}`,
        });
      }

      const currentIndex = blitzQuestion.index;
      const currentWordKey = blitzQuestion.wordKey;

      blitzAdvanceTimerRef.current = window.setTimeout(() => {
        blitzAdvanceTimerRef.current = null;
        if (blitzFinishedRef.current) return;
        const nextQ = buildBlitzQuestion(
          blitzPoolRef.current,
          blitzDistractorPoolRef.current.length > 0
            ? blitzDistractorPoolRef.current
            : blitzPoolRef.current,
          currentIndex + 1,
          currentWordKey,
          cursedWordSet,
          blitzAskedCountsRef.current
        );
        if (nextQ) {
          blitzAskedCountsRef.current[nextQ.wordKey] =
            (blitzAskedCountsRef.current[nextQ.wordKey] ?? 0) + 1;
          setBlitzQuestion(nextQ);
          setBlitzSelectedIdx(null);
          setBlitzFeedbackBanner(null);
        }
      }, isCorrect ? 360 : 620);
    },
    [blitzPhase, blitzQuestion, blitzSelectedIdx, cursedWordSet, hero.soundEnabled]
  );

  // Countdown timer for Blitz 60s
  useEffect(() => {
    if (blitzPhase !== 'playing') return;

    const timer = window.setInterval(() => {
      setBlitzTimeLeft((prev) => {
        const next = prev - 1;
        if (next > 0 && next <= 5) {
          sfx.timerTick(hero.soundEnabled, next <= 3);
        }
        if (next <= 0) {
          window.clearInterval(timer);
          return 0;
        }
        return next;
      });
    }, 1000);

    return () => window.clearInterval(timer);
  }, [blitzPhase, hero.soundEnabled]);

  // Trigger completion once countdown hits 0
  useEffect(() => {
    if (blitzPhase === 'playing' && blitzTimeLeft <= 0) {
      finalizeBlitzRun(true);
    }
  }, [blitzPhase, blitzTimeLeft, finalizeBlitzRun]);

  // Keyboard shortcuts 1-4 during Blitz
  useEffect(() => {
    if (blitzPhase !== 'playing') return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) {
        return;
      }
      if (e.key >= '1' && e.key <= '4') {
        e.preventDefault();
        handleSelectBlitzOption(Number(e.key) - 1);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [blitzPhase, handleSelectBlitzOption]);

  // Cleanup timers and audio on unmount
  useEffect(() => {
    return () => {
      if (blitzAdvanceTimerRef.current !== null) {
        window.clearTimeout(blitzAdvanceTimerRef.current);
      }
      stopActiveAudio();
    };
  }, [stopActiveAudio]);

  const activeCard = dueEntries[0];

  const handleRateCard = (rating: SrsRating) => {
    if (!activeCard) return;
    if (rating === 'again') {
      playDamage();
    } else {
      playHit();
    }
    onReviewSrsWord(activeCard[0], rating);
    setShowAnswer(false);
    if (dueEntries.length <= 1) {
      setReviewing(false);
    }
  };

  const blitzTimePct = Math.max(0, Math.min(100, (blitzTimeLeft / BLITZ_DURATION_SEC) * 100));
  const blitzComboPct = Math.min(100, (blitzCombo / BLITZ_COMBO_GEM_TARGET) * 100);
  const blitzTotalAnswered = blitzCorrectCount + blitzWrongCount;
  const blitzAccuracy =
    blitzTotalAnswered > 0
      ? Math.round((blitzCorrectCount / blitzTotalAnswered) * 100)
      : 0;

  return (
    <div className="max-w-7xl mx-auto px-3 sm:px-6 pt-4 sm:pt-6 pb-20 sm:pb-8 space-y-5 sm:space-y-6">
      {/* Header & Action Buttons */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div className="space-y-1.5 min-w-0">
          <h1 className="font-pixel text-lg sm:text-2xl text-white leading-snug">
            Sổ Từ Vựng & SRS (Bestiary Lexicon)
          </h1>
          <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
            Ôn tập ngắt quãng (SM-2) hoặc thử sức với Flashcard Blitz 60 giây để kiếm Vàng, Mảnh Cổ Ngữ và cơ hội rơi Ngọc.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:flex sm:flex-wrap items-stretch sm:items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={handleStartBlitz}
            className={`pixel-btn min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-amber-500 hover:bg-amber-400 text-[#121624] text-xs sm:text-sm font-bold whitespace-nowrap cursor-pointer touch-manipulation ${FOCUS_RING}`}
          >
            <Zap className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Ôn tập tốc độ (60s)</span>
            <span className="px-1.5 py-0.5 text-[11px] font-mono-num bg-[#121624]/20 text-[#121624]">
              {remainingRewardRuns}/{BLITZ_DAILY_LIMIT}
            </span>
          </button>

          {dueEntries.length > 0 && (
            <button
              type="button"
              onClick={() => {
                if (blitzPhase === 'playing') {
                  finalizeBlitzRun(false);
                } else {
                  setBlitzPhase('idle');
                }
                setReviewing(true);
                setShowAnswer(false);
              }}
              className={`pixel-btn min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-sky-500 hover:bg-sky-400 text-[#121624] text-xs sm:text-sm font-bold whitespace-nowrap cursor-pointer touch-manipulation ${FOCUS_RING}`}
            >
              <Sparkles className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Ôn Flashcard SRS ({dueEntries.length} từ)</span>
            </button>
          )}

          {hero.cursedQueue.length > 0 && (
            <button
              type="button"
              onClick={onHuntShadowMimic}
              className={`pixel-btn min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-rose-500 hover:bg-rose-400 text-white text-xs sm:text-sm font-bold whitespace-nowrap cursor-pointer touch-manipulation ${FOCUS_RING}`}
            >
              <Ghost className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Ôn {hero.cursedQueue.length} từ sai (Quái Bóng Tối)</span>
            </button>
          )}
        </div>
      </div>

      {/* FLASHCARD BLITZ: INSUFFICIENT WORDS (< 4) */}
      {blitzPhase === 'insufficient' && (
        <section
          role="status"
          aria-live="polite"
          className="pixel-panel p-4 sm:p-5 bg-[#181e30] border-amber-500/70 space-y-3"
        >
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-3">
              <AlertTriangle
                className="w-5 h-5 text-amber-400 shrink-0 mt-0.5"
                aria-hidden="true"
              />
              <div className="space-y-1">
                <h2 className="font-pixel text-sm sm:text-base text-amber-300">
                  Cần tối thiểu {BLITZ_MIN_WORDS} từ vựng để mở Ôn Tập Tốc Độ
                </h2>
                <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                  Sổ Từ Vựng của bạn hiện có{' '}
                  <strong className="font-mono-num text-white">
                    {totalWordCount}/{BLITZ_MIN_WORDS}
                  </strong>{' '}
                  từ. Hãy ra Bản Đồ đánh vài trận chiến đầu tiên để thu thập thêm từ vựng rồi quay lại chinh phục thử thách 60 giây!
                </p>
              </div>
            </div>
            <button
              type="button"
              aria-label="Đóng thông báo"
              onClick={() => setBlitzPhase('idle')}
              className={`p-2 text-slate-400 hover:text-white cursor-pointer touch-manipulation ${FOCUS_RING}`}
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </section>
      )}

      {/* FLASHCARD BLITZ: PLAYING (60s) */}
      {blitzPhase === 'playing' && blitzQuestion && (
        <section
          aria-label="Mini-game Ôn Tập Tốc Độ 60 giây"
          className="pixel-panel p-4 sm:p-6 bg-[#181e30] border-amber-400/80 space-y-4 sm:space-y-5"
        >
          {/* Blitz Top Header */}
          <div className="flex flex-wrap items-center justify-between gap-2.5 border-b-2 border-[#343e5c] pb-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 font-pixel text-xs sm:text-sm text-amber-300">
                <Zap className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>FLASHCARD BLITZ 60S</span>
              </span>
              {blitzFocusLabel && (
                <span className="px-2 py-0.5 text-[11px] font-bold bg-rose-950/75 border border-rose-400/70 text-rose-200 whitespace-nowrap">
                  {blitzFocusLabel}
                </span>
              )}
              <span className="px-2 py-0.5 text-[11px] font-mono-num bg-[#121624] border border-[#343e5c] text-slate-300 whitespace-nowrap">
                {remainingRewardRuns > 0
                  ? `Còn ${remainingRewardRuns}/${BLITZ_DAILY_LIMIT} lượt thưởng hôm nay`
                  : 'Chế độ luyện tập (đã hết 3/3 lượt thưởng)'}
              </span>
            </div>

            <button
              type="button"
              onClick={() => finalizeBlitzRun(false)}
              className={`pixel-btn min-h-[38px] inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#262e47] hover:bg-[#323d5e] border-[#4b5b87] text-xs font-bold text-slate-200 cursor-pointer touch-manipulation ${FOCUS_RING}`}
            >
              <X className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Thoát</span>
            </button>
          </div>

          {/* 3-Cell HUD Strip: Timer | Score | Combo */}
          <div className="grid grid-cols-3 gap-2.5">
            <div
              className={`bg-[#121624] border-2 p-2.5 sm:p-3 space-y-1.5 ${
                blitzTimeLeft <= 10
                  ? 'border-rose-500/80'
                  : blitzTimeLeft <= 20
                    ? 'border-amber-400/70'
                    : 'border-[#343e5c]'
              }`}
            >
              <div className="flex items-center justify-between text-[11px] text-slate-400">
                <span className="inline-flex items-center gap-1">
                  <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Thời gian</span>
                </span>
                <span
                  className={`font-pixel text-sm sm:text-base font-mono-num ${
                    blitzTimeLeft <= 10
                      ? 'text-rose-400'
                      : blitzTimeLeft <= 20
                        ? 'text-amber-300'
                        : 'text-emerald-400'
                  }`}
                >
                  {blitzTimeLeft}s
                </span>
              </div>
              <div className="h-2 bg-[#1c2236] border border-[#2c3654] overflow-hidden">
                <div
                  className={`h-full transition-all duration-300 ${
                    blitzTimeLeft <= 10
                      ? 'bg-rose-500'
                      : blitzTimeLeft <= 20
                        ? 'bg-amber-400'
                        : 'bg-emerald-400'
                  }`}
                  style={{ width: `${blitzTimePct}%` }}
                />
              </div>
            </div>

            <div className="bg-[#121624] border-2 border-[#343e5c] p-2.5 sm:p-3 flex flex-col justify-between">
              <div className="text-[11px] text-slate-400">Đúng / Sai</div>
              <div className="font-mono-num text-sm sm:text-base font-bold flex items-baseline gap-1.5">
                <span className="text-emerald-400">{blitzCorrectCount}</span>
                <span className="text-slate-600">/</span>
                <span className="text-rose-400">{blitzWrongCount}</span>
              </div>
            </div>

            <div
              className={`bg-[#121624] border-2 p-2.5 sm:p-3 space-y-1.5 ${
                blitzCombo >= BLITZ_COMBO_GEM_TARGET
                  ? 'border-cyan-400/80 bg-cyan-950/25'
                  : blitzCombo >= 4
                    ? 'border-amber-400/70'
                    : 'border-[#343e5c]'
              }`}
            >
              <div className="flex items-center justify-between text-[11px] text-slate-400">
                <span className="inline-flex items-center gap-1">
                  <Flame
                    className={`w-3.5 h-3.5 ${
                      blitzCombo >= BLITZ_COMBO_GEM_TARGET
                        ? 'text-cyan-300'
                        : blitzCombo > 0
                          ? 'text-amber-400'
                          : 'text-slate-500'
                    }`}
                    aria-hidden="true"
                  />
                  <span>Combo</span>
                </span>
                <span
                  className={`font-pixel text-sm sm:text-base font-mono-num ${
                    blitzCombo >= BLITZ_COMBO_GEM_TARGET
                      ? 'text-cyan-300'
                      : blitzCombo > 0
                        ? 'text-amber-300'
                        : 'text-slate-400'
                  }`}
                >
                  x{blitzCombo}
                </span>
              </div>
              <div className="h-2 bg-[#1c2236] border border-[#2c3654] overflow-hidden">
                <div
                  className={`h-full transition-all duration-200 ${
                    blitzCombo >= BLITZ_COMBO_GEM_TARGET
                      ? 'bg-cyan-400'
                      : 'bg-amber-400'
                  }`}
                  style={{ width: `${blitzComboPct}%` }}
                />
              </div>
              <div className="text-[10px] font-mono-num text-slate-400 truncate">
                {blitzMaxCombo >= BLITZ_COMBO_GEM_TARGET
                  ? '✓ Đã mở 35% Ngọc C1'
                  : `Mốc Ngọc C1: ${Math.min(blitzCombo, BLITZ_COMBO_GEM_TARGET)}/${BLITZ_COMBO_GEM_TARGET}`}
              </div>
            </div>
          </div>

          {/* Prompt Card */}
          <div className="bg-[#121624] border-2 border-[#343e5c] p-4 sm:p-6 text-center space-y-3">
            <div className="flex flex-wrap items-center justify-center gap-2 text-[11px]">
              <span
                className={`px-2 py-0.5 font-mono-num font-bold border ${
                  blitzQuestion.mode === 'en_to_vi'
                    ? 'bg-sky-950/70 border-sky-400/60 text-sky-300'
                    : 'bg-amber-950/70 border-amber-400/60 text-amber-300'
                }`}
              >
                {blitzQuestion.mode === 'en_to_vi'
                  ? 'ANH → VIỆT · Chọn nghĩa tiếng Việt đúng'
                  : 'VIỆT → ANH · Chọn từ tiếng Anh đúng'}
              </span>
              <span className="text-slate-400 font-mono-num">
                Câu #{blitzQuestion.index + 1}
              </span>
            </div>

            {blitzQuestion.mode === 'en_to_vi' ? (
              <div className="space-y-1.5">
                <div className="flex items-center justify-center gap-3">
                  <h2 className="text-2xl sm:text-3xl font-bold text-white tracking-wide">
                    {blitzQuestion.entry.word}
                  </h2>
                  <button
                    type="button"
                    disabled={playingWord === blitzQuestion.entry.word}
                    onClick={() => handlePronounce(blitzQuestion.entry.word)}
                    aria-label={`Nghe phát âm ${blitzQuestion.entry.word}`}
                    className={`pixel-btn min-h-[44px] min-w-[44px] flex items-center justify-center bg-[#1c2236] hover:bg-[#262e47] border-[#4b5b87] text-sky-300 cursor-pointer touch-manipulation disabled:opacity-60 ${FOCUS_RING}`}
                  >
                    {playingWord === blitzQuestion.entry.word ? (
                      <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                    ) : (
                      <Volume2 className="w-4 h-4" aria-hidden="true" />
                    )}
                  </button>
                </div>
                {blitzQuestion.entry.phonetic && (
                  <div className="text-xs sm:text-sm font-mono-num text-slate-400">
                    {blitzQuestion.entry.phonetic}
                  </div>
                )}
              </div>
            ) : (
              <div className="space-y-1">
                <h2 className="text-xl sm:text-2xl font-bold text-emerald-300 leading-snug">
                  {blitzQuestion.entry.meaningVi}
                </h2>
                <div className="text-xs text-slate-400">
                  Chọn đúng từ tiếng Anh tương ứng bên dưới
                </div>
              </div>
            )}

            {/* Instant Feedback Line */}
            <div className="min-h-[24px] flex items-center justify-center">
              {blitzFeedbackBanner && (
                <div
                  role="status"
                  aria-live="polite"
                  className={`inline-flex items-center gap-1.5 text-xs sm:text-sm font-bold ${
                    blitzFeedbackBanner.correct ? 'text-emerald-300' : 'text-rose-300'
                  }`}
                >
                  {blitzFeedbackBanner.correct ? (
                    <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                  ) : (
                    <XCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
                  )}
                  <span>{blitzFeedbackBanner.text}</span>
                </div>
              )}
            </div>
          </div>

          {/* 4 Answer Options */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 sm:gap-3">
            {blitzQuestion.options.map((opt, idx) => {
              const isChosen = blitzSelectedIdx === idx;
              const isCorrectOption = idx === blitzQuestion.correctIndex;
              const revealed = blitzSelectedIdx !== null;

              let btnStyle =
                'bg-[#1c2236] hover:bg-[#262e47] border-[#343e5c] hover:border-amber-400/70 text-slate-100';
              if (revealed) {
                if (isCorrectOption) {
                  btnStyle =
                    'bg-emerald-950/75 border-emerald-400 text-emerald-100';
                } else if (isChosen) {
                  btnStyle = 'bg-rose-950/75 border-rose-400 text-rose-100';
                } else {
                  btnStyle =
                    'bg-[#121624] border-[#252d46] text-slate-500 opacity-60';
                }
              }

              return (
                <button
                  key={`${blitzQuestion.index}_${idx}_${opt}`}
                  type="button"
                  disabled={revealed}
                  onClick={() => handleSelectBlitzOption(idx)}
                  className={`pixel-btn min-h-[54px] sm:min-h-[58px] px-3.5 py-3 text-left text-sm sm:text-base font-semibold flex items-center justify-between gap-3 cursor-pointer touch-manipulation disabled:cursor-default ${FOCUS_RING} ${btnStyle}`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="w-7 h-7 shrink-0 bg-[#121624] border border-[#343e5c] font-mono-num text-xs font-bold text-amber-300 flex items-center justify-center">
                      {String.fromCharCode(65 + idx)}
                    </span>
                    <span className="leading-snug break-words">{opt}</span>
                  </div>
                  {revealed && isCorrectOption && (
                    <CheckCircle2
                      className="w-4 h-4 text-emerald-300 shrink-0"
                      aria-hidden="true"
                    />
                  )}
                  {revealed && isChosen && !isCorrectOption && (
                    <XCircle
                      className="w-4 h-4 text-rose-300 shrink-0"
                      aria-hidden="true"
                    />
                  )}
                </button>
              );
            })}
          </div>

          <div className="hidden sm:flex items-center justify-between text-[11px] font-mono-num text-slate-400 pt-1">
            <span>Phím tắt PC: bấm [1] – [4] để chọn nhanh đáp án A – D</span>
            <span>Chuỗi cao nhất lượt này: x{blitzMaxCombo}</span>
          </div>
        </section>
      )}

      {/* FLASHCARD BLITZ: SUMMARY */}
      {blitzPhase === 'summary' && blitzOutcome && (
        <section
          role="status"
          aria-live="polite"
          className="pixel-panel p-4 sm:p-6 bg-[#181e30] border-emerald-400/75 space-y-5"
        >
          <div className="flex flex-wrap items-start justify-between gap-3 border-b-2 border-[#343e5c] pb-3.5">
            <div className="space-y-1">
              <div className="inline-flex items-center gap-1.5 text-xs font-mono-num text-amber-300 font-bold">
                <Trophy className="w-4 h-4" aria-hidden="true" />
                <span>KẾT QUẢ ÔN TẬP TỐC ĐỘ (60S)</span>
              </div>
              <h2 className="font-pixel text-lg sm:text-xl text-white">
                Hoàn thành {blitzCorrectCount} câu đúng!
              </h2>
            </div>

            <span className="px-2.5 py-1 text-xs font-mono-num font-bold bg-[#121624] border-2 border-[#343e5c] text-slate-200 whitespace-nowrap">
              Thưởng hôm nay: {blitzOutcome.rewardedRunsToday}/{blitzOutcome.dailyLimit} lượt
            </span>
          </div>

          {/* 4 Stat Tiles */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 font-mono-num">
            <div className="bg-[#121624] border-2 border-[#343e5c] p-3 text-center space-y-1">
              <div className="text-[11px] text-slate-400 font-sans">Câu đúng</div>
              <div className="text-lg font-bold text-emerald-400">
                {blitzCorrectCount}
              </div>
            </div>
            <div className="bg-[#121624] border-2 border-[#343e5c] p-3 text-center space-y-1">
              <div className="text-[11px] text-slate-400 font-sans">Độ chính xác</div>
              <div className="text-lg font-bold text-sky-300">{blitzAccuracy}%</div>
            </div>
            <div className="bg-[#121624] border-2 border-[#343e5c] p-3 text-center space-y-1">
              <div className="text-[11px] text-slate-400 font-sans">Chuỗi tối đa</div>
              <div className="text-lg font-bold text-amber-300">x{blitzMaxCombo}</div>
            </div>
            <div className="bg-[#121624] border-2 border-[#343e5c] p-3 text-center space-y-1">
              <div className="text-[11px] text-slate-400 font-sans">Kỷ lục cá nhân</div>
              <div className="text-lg font-bold text-white">
                {hero.blitzState?.bestCorrect ?? blitzCorrectCount} câu
              </div>
            </div>
          </div>

          {/* Rewards Box */}
          <div className="bg-[#121624] border-2 border-[#343e5c] p-4 space-y-3">
            <div className="text-xs font-pixel text-slate-300">
              Phần thưởng & Cập nhật Sổ Từ Vựng
            </div>

            {blitzOutcome.rewardApplied ? (
              <div className="flex flex-wrap items-center gap-3 text-sm font-mono-num font-bold">
                <span className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#1c2236] border border-amber-500/50 text-amber-300">
                  <Coins className="w-4 h-4 text-amber-400" aria-hidden="true" />+
                  {blitzOutcome.goldGained} Vàng
                </span>
                <span className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#1c2236] border border-sky-500/50 text-sky-300">
                  <Sparkles className="w-4 h-4 text-sky-400" aria-hidden="true" />+
                  {blitzOutcome.shardsGained} Mảnh Cổ Ngữ
                </span>
              </div>
            ) : (
              <p className="text-xs sm:text-sm text-amber-200 leading-relaxed">
                {blitzCorrectCount === 0
                  ? 'Chưa có câu trả lời đúng nào trong lượt này nên chưa nhận thưởng.'
                  : `Bạn đã nhận đủ ${blitzOutcome.dailyLimit}/${blitzOutcome.dailyLimit} lượt thưởng đầy đủ hôm nay. Lịch sử đúng/sai trong Sổ Từ Vựng vẫn đã được cập nhật!`}
              </p>
            )}

            {blitzOutcome.droppedGemLabelVi ? (
              <div className="p-3 bg-cyan-950/55 border-2 border-cyan-400/75 flex flex-wrap items-center justify-between gap-2 text-xs sm:text-sm text-cyan-100 font-bold">
                <span className="inline-flex items-center gap-2">
                  <Gem className="w-4 h-4 text-cyan-300 shrink-0" aria-hidden="true" />
                  <span>
                    Thưởng chuỗi {blitzMaxCombo}+! Rơi Ngọc: {blitzOutcome.droppedGemLabelVi}
                  </span>
                </span>
                <span className="text-[11px] font-mono-num text-cyan-300">
                  Đã cất vào Lò Rèn
                </span>
              </div>
            ) : blitzOutcome.rewardApplied && blitzMaxCombo >= BLITZ_COMBO_GEM_TARGET ? (
              <p className="text-xs text-slate-300">
                Đạt chuỗi x{blitzMaxCombo} (đã kích hoạt 35% cơ hội rơi Ngọc Cấp 1) — chưa may mắn lần này, thử lại ở lượt sau nhé!
              </p>
            ) : blitzOutcome.rewardApplied ? (
              <p className="text-xs text-slate-400">
                Mẹo: Đạt chuỗi từ{' '}
                <strong className="font-mono-num text-cyan-300">
                  {BLITZ_COMBO_GEM_TARGET} câu đúng liên tiếp
                </strong>{' '}
                trở lên để có 35% cơ hội rơi thêm 1 viên Ngọc Cấp 1 ngẫu nhiên!
              </p>
            ) : null}
          </div>

          {/* Summary Actions */}
          <div className="grid grid-cols-1 sm:flex sm:items-center sm:justify-end gap-2.5">
            <button
              type="button"
              onClick={() => setBlitzPhase('idle')}
              className={`pixel-btn min-h-[44px] px-4 py-2.5 bg-[#262e47] hover:bg-[#323d5e] border-[#4b5b87] text-slate-100 text-xs sm:text-sm font-bold cursor-pointer touch-manipulation ${FOCUS_RING}`}
            >
              Về Sổ Từ Vựng
            </button>
            <button
              type="button"
              onClick={handleReplayCurrentBlitz}
              className={`pixel-btn min-h-[44px] inline-flex items-center justify-center gap-2 px-5 py-2.5 bg-amber-500 hover:bg-amber-400 text-[#121624] text-xs sm:text-sm font-bold cursor-pointer touch-manipulation ${FOCUS_RING}`}
            >
              <Zap className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{blitzFocusLabel ? 'Ôn lại nhóm từ này' : 'Chơi lại 60s'}</span>
            </button>
          </div>
        </section>
      )}

      {/* Flashcard SRS Panel */}
      {reviewing && activeCard && (
        <div className="pixel-panel p-4 sm:p-6 bg-[#181e30] border-sky-500/70 space-y-5 relative">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-mono-num text-sky-300 font-semibold">
              CHẾ ĐỘ ÔN FLASHCARD SRS · Còn {dueEntries.length} từ đến hạn
            </span>
            <button
              type="button"
              aria-label="Đóng ôn Flashcard SRS"
              onClick={() => setReviewing(false)}
              className={`p-1.5 text-slate-400 hover:text-white cursor-pointer touch-manipulation ${FOCUS_RING}`}
            >
              <X className="w-5 h-5" aria-hidden="true" />
            </button>
          </div>

          <div className="text-center py-3 space-y-3">
            <div className="flex items-center justify-center gap-3">
              <h2 className="text-2xl sm:text-3xl font-bold text-white">
                {activeCard[1].word}
              </h2>
              <button
                type="button"
                aria-label={`Nghe phát âm ${activeCard[1].word}`}
                onClick={() => handlePronounce(activeCard[1].word, activeCard[1].exampleEn)}
                className={`p-2.5 bg-[#121624] border border-[#343e5c] hover:border-sky-400 text-sky-400 cursor-pointer touch-manipulation ${FOCUS_RING}`}
              >
                <Volume2 className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
            {activeCard[1].phonetic && (
              <div className="text-sm font-mono-num text-slate-400">
                {activeCard[1].phonetic}
              </div>
            )}

            {showAnswer ? (
              <div className="max-w-xl mx-auto pt-3 space-y-3 border-t border-[#2c3654]">
                <div className="text-lg font-semibold text-emerald-300">
                  {activeCard[1].meaningVi}
                </div>
                <p className="text-sm text-slate-300 bg-[#121624] border border-[#2c3654] p-3">
                  &ldquo;{activeCard[1].exampleEn}&rdquo;
                </p>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => handleRateCard('again')}
                    className={`pixel-btn min-h-[42px] py-2 bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold cursor-pointer touch-manipulation ${FOCUS_RING}`}
                  >
                    Quên (10 phút)
                  </button>
                  <button
                    type="button"
                    onClick={() => handleRateCard('hard')}
                    className={`pixel-btn min-h-[42px] py-2 bg-amber-600 hover:bg-amber-500 text-white text-xs font-bold cursor-pointer touch-manipulation ${FOCUS_RING}`}
                  >
                    Khó (+5G)
                  </button>
                  <button
                    type="button"
                    onClick={() => handleRateCard('good')}
                    className={`pixel-btn min-h-[42px] py-2 bg-emerald-500 hover:bg-emerald-400 text-[#121624] text-xs font-bold cursor-pointer touch-manipulation ${FOCUS_RING}`}
                  >
                    Tốt (+5G, +8XP)
                  </button>
                  <button
                    type="button"
                    onClick={() => handleRateCard('easy')}
                    className={`pixel-btn min-h-[42px] py-2 bg-sky-500 hover:bg-sky-400 text-[#121624] text-xs font-bold cursor-pointer touch-manipulation ${FOCUS_RING}`}
                  >
                    Quá dễ (+5G, +8XP)
                  </button>
                </div>
              </div>
            ) : (
              <div className="pt-2">
                <button
                  type="button"
                  onClick={() => setShowAnswer(true)}
                  className={`pixel-btn min-h-[44px] inline-flex items-center gap-2 px-5 py-2.5 bg-amber-500 hover:bg-amber-400 text-[#121624] text-sm font-bold cursor-pointer touch-manipulation ${FOCUS_RING}`}
                >
                  <RotateCw className="w-4 h-4" aria-hidden="true" />
                  <span>Lật thẻ xem nghĩa</span>
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Filter & Search Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-1.5 p-1.5 bg-[#1c2236] border-2 border-[#343e5c]">
          <button
            type="button"
            onClick={() => setFilter('all')}
            className={`min-h-[36px] px-3 py-1.5 text-xs font-bold cursor-pointer touch-manipulation whitespace-nowrap ${FOCUS_RING} ${
              filter === 'all' ? 'bg-amber-500 text-[#121624]' : 'text-slate-300 hover:text-white'
            }`}
          >
            Tất cả ({totalWordCount})
          </button>
          <button
            type="button"
            onClick={() => setFilter('due')}
            className={`min-h-[36px] px-3 py-1.5 text-xs font-bold cursor-pointer touch-manipulation whitespace-nowrap ${FOCUS_RING} ${
              filter === 'due' ? 'bg-sky-500 text-[#121624]' : 'text-slate-300 hover:text-white'
            }`}
          >
            Đến hạn SRS ({dueEntries.length})
          </button>
          <button
            type="button"
            onClick={() => setFilter('cursed')}
            className={`min-h-[36px] px-3 py-1.5 text-xs font-bold cursor-pointer touch-manipulation whitespace-nowrap ${FOCUS_RING} ${
              filter === 'cursed' ? 'bg-rose-500 text-white' : 'text-slate-300 hover:text-white'
            }`}
          >
            Từ sai ({hero.cursedQueue.length})
          </button>
          <button
            type="button"
            onClick={() => setFilter('gold')}
            className={`min-h-[36px] px-3 py-1.5 text-xs font-bold cursor-pointer touch-manipulation whitespace-nowrap ${FOCUS_RING} ${
              filter === 'gold' ? 'bg-emerald-500 text-[#121624]' : 'text-slate-300 hover:text-white'
            }`}
          >
            Thông thạo Vàng
          </button>
        </div>

        <div className="relative w-full sm:w-72">
          <Search
            className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2"
            aria-hidden="true"
          />
          <input
            type="text"
            aria-label="Tìm kiếm từ vựng"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Tìm từ tiếng Anh, nghĩa hoặc quái..."
            className="w-full min-h-[42px] bg-[#1c2236] border-2 border-[#343e5c] focus:border-amber-400 focus:outline-none pl-9 pr-3 py-2 text-sm text-white placeholder:text-slate-500"
          />
        </div>
      </div>

      {audioError && (
        <div
          role="status"
          aria-live="polite"
          className="p-3 bg-rose-950/60 border-2 border-rose-500/60 text-rose-200 text-sm"
        >
          {audioError}
        </div>
      )}

      {entries.length === 0 ? (
        <div className="pixel-panel p-8 sm:p-10 text-center space-y-2">
          <BookOpen className="w-8 h-8 text-slate-500 mx-auto" aria-hidden="true" />
          <div className="font-semibold text-slate-200">
            Chưa có mục từ vựng nào khớp bộ lọc
          </div>
          <p className="text-sm text-slate-400">
            Hãy tham gia các trận chiến trên Bản đồ để thu thập từ vựng vào Sổ Quái Vật.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {entries.map((entry) => {
            const rank = getMasteryRank(entry.correctCount, entry.wrongCount);
            const isCursed = cursedWordSet.has(entry.word.toLowerCase());
            const isDue = isDueForReview(entry.srs);
            const chapterName =
              CHAPTERS.find((c) => c.id === entry.chapterId)?.nameEn ?? entry.chapterId;

            const rankLabel =
              rank === 'gold'
                ? 'Hạng Vàng'
                : rank === 'silver'
                  ? 'Hạng Bạc'
                  : 'Hạng Đồng';
            const rankColor =
              rank === 'gold'
                ? 'text-amber-400'
                : rank === 'silver'
                  ? 'text-sky-300'
                  : 'text-slate-400';

            return (
              <article
                key={entry.word}
                className={`pixel-panel p-4 sm:p-5 space-y-3 ${
                  isCursed ? 'border-rose-500/60' : isDue ? 'border-sky-500/40' : ''
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="space-y-0.5 min-w-0">
                    <div className="flex flex-wrap items-baseline gap-2">
                      <h2 className="text-lg font-bold text-white">{entry.word}</h2>
                      {entry.phonetic && (
                        <span className="text-xs font-mono-num text-slate-400">
                          {entry.phonetic}
                        </span>
                      )}
                    </div>
                    <div className="text-sm text-emerald-300 font-medium">
                      {entry.meaningVi}
                    </div>
                  </div>

                  <button
                    type="button"
                    disabled={playingWord === entry.word}
                    onClick={() => handlePronounce(entry.word, entry.exampleEn)}
                    aria-label={`Nghe phát âm ${entry.word}`}
                    className={`min-h-[40px] min-w-[40px] flex items-center justify-center bg-[#121624] border border-[#343e5c] hover:border-sky-400 text-sky-400 cursor-pointer touch-manipulation disabled:opacity-60 shrink-0 ${FOCUS_RING}`}
                  >
                    {playingWord === entry.word ? (
                      <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                    ) : (
                      <Volume2 className="w-4 h-4" aria-hidden="true" />
                    )}
                  </button>
                </div>

                <p className="text-sm text-slate-300 bg-[#121624] border border-[#2c3654] p-3">
                  &ldquo;{entry.exampleEn}&rdquo;
                </p>

                <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono-num text-slate-400">
                  <span>
                    {entry.monsterSourceVi} · {chapterName}
                  </span>
                  <div className="flex items-center gap-2">
                    <span className={isDue ? 'text-sky-300 font-semibold' : 'text-slate-400'}>
                      SRS: {formatNextReviewVi(entry.srs)}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className={isCursed ? 'text-rose-400 font-semibold' : rankColor}>
                      {isCursed ? 'Mảnh Nguyền' : rankLabel} ({entry.correctCount}/
                      {entry.correctCount + entry.wrongCount})
                    </span>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
};
