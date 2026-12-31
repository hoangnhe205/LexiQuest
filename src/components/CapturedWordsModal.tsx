import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Check,
  Copy,
  ExternalLink,
  Globe,
  KeyRound,
  Loader2,
  RefreshCw,
  Sparkles,
  Swords,
  Volume2,
  X,
  Zap,
} from 'lucide-react';
import { useI18n } from '../contexts/I18nContext';
import type { HeroSaveState } from '../types/game';
import { apiUrl } from '../utils/apiConfig';
import { speakSingleWord } from '../utils/combatModes';
import { playClick, playDamage, playVictory } from '../utils/sfx8bit';

export const WEB_CATCHER_SYNC_STORAGE_KEY = 'lexiquest_web_catcher_code_v1';
const READABLE_SYNC_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const VALID_SYNC_REGEX = /^[A-Z0-9]{6}$/;

export interface CapturedWebWordItem {
  id: string;
  syncCode: string;
  word: string;
  contextSentence: string;
  sourceUrl: string;
  sourceTitle: string;
  meaningHint: string;
  status: 'pending' | 'mastered';
  createdAt: string;
}

interface CapturedWordsModalProps {
  hero: HeroSaveState;
  initialWords?: CapturedWebWordItem[];
  initialMasteredCount?: number;
  onSyncCodeChanged: (syncCode: string) => void;
  onQueueWordToSrs: (item: CapturedWebWordItem) => boolean;
  onMasterWordReward: (
    item: CapturedWebWordItem,
    reward: { gold: number; xp: number }
  ) => void;
  onCountsUpdated?: (
    pendingCount: number,
    masteredCount: number,
    words?: CapturedWebWordItem[]
  ) => void;
  onClose: () => void;
}

const FLASH_DISTRACTOR_POOL = [
  'resilient',
  'idempotent',
  'ephemeral',
  'mitigate',
  'throughput',
  'coherent',
  'pragmatic',
  'scalable',
  'ambiguous',
  'scrutinize',
  'ubiquitous',
  'bottleneck',
  'catalyst',
  'eloquent',
  'meticulous',
  'versatile',
  'immutable',
  'benchmark',
  'consolidate',
  'discrepancy',
  'endeavor',
  'fluctuate',
  'inevitable',
  'lucrative',
];

export function generateWebCatcherSyncCode(): string {
  let code = '';
  for (let i = 0; i < 6; i++) {
    const idx = Math.floor(Math.random() * READABLE_SYNC_ALPHABET.length);
    code += READABLE_SYNC_ALPHABET[idx];
  }
  return code;
}

export function getSavedWebCatcherSyncCode(
  cloudSyncCode?: string | null
): string {
  if (cloudSyncCode && VALID_SYNC_REGEX.test(cloudSyncCode.trim().toUpperCase())) {
    return cloudSyncCode.trim().toUpperCase();
  }
  try {
    const stored = localStorage.getItem(WEB_CATCHER_SYNC_STORAGE_KEY);
    if (stored && VALID_SYNC_REGEX.test(stored.trim().toUpperCase())) {
      return stored.trim().toUpperCase();
    }
  } catch {
    // ignore localStorage restrictions
  }
  return '';
}

function escapeRegExp(raw: string): string {
  return raw.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function buildClozeSentence(word: string, contextSentence: string): string {
  const cleanContext = contextSentence.trim();
  const cleanWord = word.trim();
  if (!cleanContext) {
    return `In real-world English reading, mastering [ _____ ] helps unlock deeper comprehension.`;
  }
  const regex = new RegExp(`\\b${escapeRegExp(cleanWord)}\\b`, 'gi');
  if (regex.test(cleanContext)) {
    return cleanContext.replace(regex, '[ _____ ]');
  }
  const looseRegex = new RegExp(escapeRegExp(cleanWord), 'gi');
  if (looseRegex.test(cleanContext)) {
    return cleanContext.replace(looseRegex, '[ _____ ]');
  }
  return `${cleanContext} → Target term: [ _____ ]`;
}

function buildFlashOptions(targetWord: string): string[] {
  const cleanTarget = targetWord.trim();
  const lowerTarget = cleanTarget.toLowerCase();
  const candidates = FLASH_DISTRACTOR_POOL.filter(
    (d) => d.toLowerCase() !== lowerTarget
  );

  // Ưu tiên từ nhiễu có độ dài gần tương đương để câu hỏi có tính thử thách
  candidates.sort(
    (a, b) =>
      Math.abs(a.length - cleanTarget.length) -
      Math.abs(b.length - cleanTarget.length)
  );

  const poolSlice = candidates.slice(0, 9);
  for (let i = poolSlice.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [poolSlice[i], poolSlice[j]] = [poolSlice[j], poolSlice[i]];
  }

  const options = [cleanTarget, ...poolSlice.slice(0, 3)];
  for (let i = options.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [options[i], options[j]] = [options[j], options[i]];
  }
  return options;
}

function extractReadableSource(item: CapturedWebWordItem, fallbackLabel: string): string {
  if (item.sourceTitle && item.sourceTitle.trim()) {
    return item.sourceTitle.trim();
  }
  if (item.sourceUrl && item.sourceUrl.trim()) {
    try {
      const parsed = new URL(item.sourceUrl);
      return parsed.hostname.replace(/^www\./i, '');
    } catch {
      return item.sourceUrl.slice(0, 48);
    }
  }
  return fallbackLabel;
}

function isSafeHttpUrl(url: string): boolean {
  return /^https?:\/\//i.test(url.trim());
}

export const CapturedWordsModal: React.FC<CapturedWordsModalProps> = ({
  hero,
  initialWords = [],
  initialMasteredCount = 0,
  onSyncCodeChanged,
  onQueueWordToSrs,
  onMasterWordReward,
  onCountsUpdated,
  onClose,
}) => {
  const { t } = useI18n();

  const initialCode = useMemo(() => {
    const existing = getSavedWebCatcherSyncCode(hero.cloudSyncCode);
    if (existing) return existing;
    const generated = generateWebCatcherSyncCode();
    try {
      localStorage.setItem(WEB_CATCHER_SYNC_STORAGE_KEY, generated);
    } catch {
      // ignore
    }
    return generated;
  }, [hero.cloudSyncCode]);

  const [activeCode, setActiveCode] = useState<string>(initialCode);
  const [codeInput, setCodeInput] = useState<string>(initialCode);
  const [copied, setCopied] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [rewardBanner, setRewardBanner] = useState<string | null>(null);

  const [words, setWords] = useState<CapturedWebWordItem[]>(() => initialWords);
  const [masteredCount, setMasteredCount] = useState(
    () => initialMasteredCount
  );
  const [queuedIds, setQueuedIds] = useState<Set<string>>(() => new Set());

  // Mini Flash-Battle state
  const [flashTarget, setFlashTarget] = useState<CapturedWebWordItem | null>(
    null
  );
  const [flashOptions, setFlashOptions] = useState<string[]>([]);
  const [flashWrongPick, setFlashWrongPick] = useState<string | null>(null);
  const [flashSubmitting, setFlashSubmitting] = useState(false);

  useEffect(() => {
    if (!hero.cloudSyncCode && VALID_SYNC_REGEX.test(initialCode)) {
      onSyncCodeChanged(initialCode);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const cursedWordsLowerSet = useMemo(
    () =>
      new Set(
        hero.cursedQueue.map((entry) => entry.word.trim().toLowerCase())
      ),
    [hero.cursedQueue]
  );

  const fetchCapturedWords = useCallback(
    async (codeToFetch: string) => {
      if (!VALID_SYNC_REGEX.test(codeToFetch)) return;
      setLoading(true);
      setErrorMsg(null);
      try {
        const res = await fetch(
          apiUrl(`/api/captured-words/${encodeURIComponent(codeToFetch)}`)
        );
        const contentType = res.headers.get('content-type') || '';
        if (!res.ok || !contentType.includes('application/json')) {
          return;
        }
        const data = await res.json();
        if (!Array.isArray(data?.words)) {
          return;
        }
        const nextWords = data.words as CapturedWebWordItem[];
        const nextPending =
          typeof data?.pendingCount === 'number'
            ? data.pendingCount
            : nextWords.length;
        const nextMastered =
          typeof data?.masteredCount === 'number' ? data.masteredCount : 0;

        setWords(nextWords);
        setMasteredCount(nextMastered);
        onCountsUpdated?.(nextPending, nextMastered, nextWords);
      } catch {
        // Hỗ trợ chạy mượt khi dev offline / bản tĩnh
      } finally {
        setLoading(false);
      }
    },
    [onCountsUpdated]
  );

  useEffect(() => {
    void fetchCapturedWords(activeCode);
  }, [activeCode, fetchCapturedWords]);

  const handleApplyCode = (e: React.FormEvent) => {
    e.preventDefault();
    playClick();
    const cleaned = codeInput.trim().toUpperCase();
    if (!VALID_SYNC_REGEX.test(cleaned)) {
      setErrorMsg(t('webLoot.invalidCode'));
      return;
    }
    setErrorMsg(null);
    setActiveCode(cleaned);
    setWords([]);
    setMasteredCount(0);
    setFlashTarget(null);
    try {
      localStorage.setItem(WEB_CATCHER_SYNC_STORAGE_KEY, cleaned);
    } catch {
      // ignore
    }
    onSyncCodeChanged(cleaned);
  };

  const handleGenerateNewCode = () => {
    playClick();
    const fresh = generateWebCatcherSyncCode();
    setCodeInput(fresh);
    setActiveCode(fresh);
    setWords([]);
    setMasteredCount(0);
    setErrorMsg(null);
    setFlashTarget(null);
    try {
      localStorage.setItem(WEB_CATCHER_SYNC_STORAGE_KEY, fresh);
    } catch {
      // ignore
    }
    onSyncCodeChanged(fresh);
  };

  const handleCopySyncCode = async () => {
    playClick();
    try {
      await navigator.clipboard.writeText(activeCode);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore clipboard errors
    }
  };

  const handleQueueToSrs = (item: CapturedWebWordItem) => {
    playClick();
    onQueueWordToSrs(item);
    setQueuedIds((prev) => {
      const next = new Set(prev);
      next.add(item.id);
      return next;
    });
  };

  const handleStartFlashBattle = (item: CapturedWebWordItem) => {
    playClick();
    setRewardBanner(null);
    setFlashWrongPick(null);
    setFlashTarget(item);
    setFlashOptions(buildFlashOptions(item.word));
  };

  const handlePickFlashOption = async (picked: string) => {
    if (!flashTarget || flashSubmitting) return;

    const isRight =
      picked.trim().toLowerCase() === flashTarget.word.trim().toLowerCase();

    if (!isRight) {
      playDamage();
      setFlashWrongPick(picked);
      return;
    }

    setFlashSubmitting(true);
    playVictory();

    const goldReward = 30;
    const xpReward = 35;

    try {
      await fetch(
        apiUrl(
          `/api/captured-words/${encodeURIComponent(flashTarget.id)}/master`
        ),
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ syncCode: activeCode }),
        }
      );
    } catch {
      // Vẫn thưởng cho người chơi kể cả khi mạng chập chờn
    }

    onMasterWordReward(flashTarget, { gold: goldReward, xp: xpReward });

    const remaining = words.filter((w) => w.id !== flashTarget.id);
    const nextMastered = masteredCount + 1;
    setWords(remaining);
    setMasteredCount(nextMastered);
    onCountsUpdated?.(remaining.length, nextMastered, remaining);

    setRewardBanner(
      t('webLoot.flashVictory', {
        word: flashTarget.word,
        gold: goldReward,
        xp: xpReward,
      })
    );
    setFlashTarget(null);
    setFlashWrongPick(null);
    setFlashSubmitting(false);
  };

  const renderHighlightedContext = (sentence: string, word: string) => {
    const cleanSentence = sentence.trim();
    if (!cleanSentence) return null;
    const regex = new RegExp(`(${escapeRegExp(word.trim())})`, 'gi');
    const parts = cleanSentence.split(regex);
    return parts.map((part, idx) =>
      part.toLowerCase() === word.trim().toLowerCase() ? (
        <mark
          key={idx}
          className="bg-amber-400/25 text-amber-200 border-b border-amber-400 px-1 font-semibold"
        >
          {part}
        </mark>
      ) : (
        <span key={idx}>{part}</span>
      )
    );
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="captured-words-modal-title"
      className="fixed inset-0 z-50 bg-black/80 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4"
    >
      <div className="pixel-panel w-full max-w-3xl max-h-[92vh] overflow-y-auto bg-[#0b0f19] border-2 border-amber-400/85 p-4 sm:p-6 space-y-5 relative shadow-[0_0_32px_rgba(245,158,11,0.2)]">
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b-2 border-[#26314f] pb-3.5">
          <div className="flex items-start gap-3 min-w-0">
            <div className="w-11 h-11 bg-amber-950/80 border-2 border-amber-400 flex items-center justify-center text-amber-300 shrink-0">
              <Globe className="w-6 h-6" aria-hidden="true" />
            </div>
            <div className="space-y-1 min-w-0">
              <h2
                id="captured-words-modal-title"
                className="font-pixel text-sm sm:text-base text-amber-300"
              >
                {t('webLoot.title')}
              </h2>
              <p className="text-xs text-slate-300 leading-relaxed">
                {t('webLoot.subtitle')}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label={t('webLoot.closeAria')}
            className="pixel-btn p-2 bg-[#161d30] hover:bg-[#222d48] border-[#344063] text-slate-300 hover:text-white cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        {/* Sync Code Pairing Strip */}
        <section className="p-3.5 sm:p-4 bg-[#121829] border-2 border-[#2d395c] space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-bold text-amber-300">
              <KeyRound className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{t('webLoot.syncCodeLabel')}</span>
            </div>

            <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono-num">
              <span className="px-2 py-0.5 bg-[#0b0f19] border border-amber-400/60 text-amber-200 font-bold">
                {t('webLoot.pendingStat', { count: words.length })}
              </span>
              <span className="px-2 py-0.5 bg-[#0b0f19] border border-emerald-400/60 text-emerald-300 font-bold">
                {t('webLoot.masteredStat', { count: masteredCount })}
              </span>
            </div>
          </div>

          <form
            onSubmit={handleApplyCode}
            className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2"
          >
            <input
              type="text"
              maxLength={6}
              data-testid="captured-words-sync-input"
              value={codeInput}
              onChange={(e) =>
                setCodeInput(
                  e.target.value
                    .toUpperCase()
                    .replace(/[^A-Z0-9]/g, '')
                    .slice(0, 6)
                )
              }
              placeholder={t('webLoot.syncPlaceholder')}
              className="w-full sm:w-40 bg-[#0b0f19] border-2 border-amber-400/70 focus:border-amber-300 focus:outline-none px-3 py-2 font-pixel text-sm tracking-[0.22em] text-amber-300 uppercase text-center"
            />

            <div className="flex flex-wrap items-center gap-2 flex-1">
              <button
                type="submit"
                className="pixel-btn px-3 py-2 bg-amber-500 hover:bg-amber-400 text-[#0b0f19] text-xs font-bold cursor-pointer"
              >
                {t('webLoot.applyCodeBtn')}
              </button>

              <button
                type="button"
                onClick={() => void handleCopySyncCode()}
                data-testid="captured-words-copy-btn"
                className="pixel-btn inline-flex items-center gap-1.5 px-3 py-2 bg-[#1a233a] hover:bg-[#253152] border-sky-400/60 text-sky-200 text-xs font-bold cursor-pointer"
              >
                {copied ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-400" />
                    <span className="text-emerald-300">
                      {t('webLoot.copiedBtn')}
                    </span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    <span>{t('webLoot.copyCodeBtn')}</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={handleGenerateNewCode}
                className="pixel-btn px-3 py-2 bg-[#1a233a] hover:bg-[#253152] border-[#3a4870] text-slate-200 text-xs font-bold cursor-pointer"
              >
                {t('webLoot.generateCodeBtn')}
              </button>

              <button
                type="button"
                disabled={loading}
                onClick={() => {
                  playClick();
                  void fetchCapturedWords(activeCode);
                }}
                className="pixel-btn inline-flex items-center gap-1.5 px-3 py-2 bg-[#1a233a] hover:bg-[#253152] border-emerald-400/60 text-emerald-200 text-xs font-bold cursor-pointer disabled:opacity-50 ml-auto"
              >
                <RefreshCw
                  className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`}
                />
                <span>{t('webLoot.refreshBtn')}</span>
              </button>
            </div>
          </form>

          {errorMsg && (
            <div className="text-xs text-rose-300 bg-rose-950/50 border border-rose-500/60 px-3 py-2">
              {errorMsg}
            </div>
          )}
        </section>

        {/* Reward Toast Banner */}
        {rewardBanner && (
          <div
            role="status"
            data-testid="captured-words-reward-banner"
            className="p-3 bg-emerald-950/65 border-2 border-emerald-400 text-emerald-200 text-xs sm:text-sm font-bold flex items-center gap-2"
          >
            <Sparkles className="w-4 h-4 text-amber-300 shrink-0" />
            <span>{rewardBanner}</span>
          </div>
        )}

        {/* Active Mini Flash-Battle Card */}
        {flashTarget && (
          <section
            data-testid="captured-words-flash-battle"
            className="p-4 bg-gradient-to-b from-[#171d33] to-[#0f1424] border-2 border-amber-400 space-y-3.5 shadow-[0_0_24px_rgba(245,158,11,0.18)]"
          >
            <div className="flex items-center justify-between gap-2 border-b border-[#2e3a5e] pb-2.5">
              <div className="flex items-center gap-2">
                <Zap className="w-4 h-4 text-amber-400 shrink-0" />
                <span className="font-pixel text-xs sm:text-sm text-amber-300">
                  {t('webLoot.flashTitle')}
                </span>
                <span className="px-2 py-0.5 text-[10px] font-mono-num font-bold bg-emerald-950/80 border border-emerald-400/70 text-emerald-300">
                  +30 Gold · +35 EXP
                </span>
              </div>
              <button
                type="button"
                onClick={() => {
                  playClick();
                  setFlashTarget(null);
                  setFlashWrongPick(null);
                }}
                className="text-xs text-slate-400 hover:text-white underline cursor-pointer"
              >
                {t('webLoot.flashCancel')}
              </button>
            </div>

            <p className="text-xs text-slate-300">
              {t('webLoot.flashInstruction')}
            </p>

            <div className="p-3.5 bg-[#0b0f19] border border-sky-400/50 text-sm text-white leading-relaxed font-medium">
              &ldquo;
              {buildClozeSentence(
                flashTarget.word,
                flashTarget.contextSentence
              )}
              &rdquo;
            </div>

            {flashTarget.meaningHint && (
              <div className="text-xs text-amber-200">
                <span className="text-slate-400">
                  {t('webLoot.flashHintLabel')}{' '}
                </span>
                <strong>{flashTarget.meaningHint}</strong>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {flashOptions.map((opt, idx) => {
                const isWrongClicked = flashWrongPick === opt;
                return (
                  <button
                    key={`${opt}_${idx}`}
                    type="button"
                    disabled={flashSubmitting}
                    onClick={() => void handlePickFlashOption(opt)}
                    className={`text-left px-3.5 py-2.5 border-2 text-xs sm:text-sm font-bold transition-colors cursor-pointer ${
                      isWrongClicked
                        ? 'bg-rose-950/70 border-rose-500 text-rose-200'
                        : 'bg-[#131a2e] hover:bg-[#1d2744] border-[#35446e] hover:border-amber-400 text-white'
                    }`}
                  >
                    <span className="font-mono-num text-amber-400 mr-2">
                      {String.fromCharCode(65 + idx)}.
                    </span>
                    {opt}
                  </button>
                );
              })}
            </div>

            {flashWrongPick && (
              <p className="text-xs text-rose-300">{t('webLoot.flashWrong')}</p>
            )}
          </section>
        )}

        {/* Pending Captured Words List */}
        {loading && words.length === 0 ? (
          <div className="py-10 flex flex-col items-center justify-center gap-2 text-slate-400 text-xs">
            <Loader2 className="w-6 h-6 animate-spin text-amber-400" />
            <span>Loading Web Loot...</span>
          </div>
        ) : words.length === 0 ? (
          <div
            data-testid="captured-words-empty"
            className="p-6 bg-[#121829] border-2 border-dashed border-[#313e63] text-center space-y-2.5"
          >
            <div className="font-pixel text-xs sm:text-sm text-amber-300">
              {t('webLoot.emptyTitle')}
            </div>
            <p className="text-xs text-slate-300 max-w-xl mx-auto leading-relaxed">
              {t('webLoot.emptyGuide', { code: activeCode })}
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {words.map((item) => {
              const alreadyInSrs =
                queuedIds.has(item.id) ||
                cursedWordsLowerSet.has(item.word.trim().toLowerCase());
              const sourceLabel = extractReadableSource(
                item,
                t('webLoot.sourceFallback')
              );

              return (
                <article
                  key={item.id}
                  data-testid={`captured-word-card-${item.word.toLowerCase()}`}
                  className="p-4 bg-[#121829] border-2 border-[#2c3859] hover:border-amber-400/65 transition-colors space-y-3"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-pixel text-sm sm:text-base text-amber-300">
                        {item.word}
                      </span>
                      <button
                        type="button"
                        onClick={() => speakSingleWord(item.word)}
                        title="Listen"
                        className="p-1 bg-[#0b0f19] border border-[#344269] text-sky-300 hover:text-white cursor-pointer"
                      >
                        <Volume2 className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                      {item.meaningHint && (
                        <span className="px-2 py-0.5 text-xs font-semibold bg-emerald-950/70 border border-emerald-400/60 text-emerald-200">
                          {item.meaningHint}
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-1.5 text-[11px] text-slate-400 max-w-full truncate">
                      {item.sourceUrl && isSafeHttpUrl(item.sourceUrl) ? (
                        <a
                          href={item.sourceUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-sky-300 hover:text-sky-200 underline truncate max-w-[240px]"
                        >
                          <span className="truncate">{sourceLabel}</span>
                          <ExternalLink className="w-3 h-3 shrink-0" />
                        </a>
                      ) : (
                        <span className="truncate max-w-[240px]">
                          {sourceLabel}
                        </span>
                      )}
                    </div>
                  </div>

                  {item.contextSentence && (
                    <div className="p-3 bg-[#0b0f19] border border-[#25304d] text-xs sm:text-sm text-slate-200 leading-relaxed">
                      <span className="text-[11px] uppercase tracking-wider text-slate-400 font-bold mr-1.5">
                        {t('webLoot.contextLabel')}
                      </span>
                      &ldquo;
                      {renderHighlightedContext(
                        item.contextSentence,
                        item.word
                      )}
                      &rdquo;
                    </div>
                  )}

                  <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
                    <button
                      type="button"
                      disabled={alreadyInSrs}
                      onClick={() => handleQueueToSrs(item)}
                      className={`pixel-btn inline-flex items-center gap-1.5 px-3 py-2 text-xs font-bold cursor-pointer ${
                        alreadyInSrs
                          ? 'bg-emerald-950/60 border-emerald-500/60 text-emerald-300 cursor-default'
                          : 'bg-[#1b243b] hover:bg-[#253252] border-violet-400/70 text-violet-200'
                      }`}
                    >
                      <Swords className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>
                        {alreadyInSrs
                          ? t('webLoot.addedSrsBtn')
                          : t('webLoot.addSrsBtn')}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleStartFlashBattle(item)}
                      className="pixel-btn inline-flex items-center gap-1.5 px-3.5 py-2 bg-amber-500 hover:bg-amber-400 text-[#0b0f19] text-xs font-bold cursor-pointer"
                    >
                      <Zap className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>{t('webLoot.flashBattleBtn')}</span>
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
