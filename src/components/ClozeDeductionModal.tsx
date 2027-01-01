import React, { useEffect, useMemo, useState } from 'react';
import { Check, Lock, RotateCcw, Search, Sparkles, X } from 'lucide-react';
import {
  CLOZE_ENCOUNTERS,
  type ClozeEncounter,
  type ClozeLanguage,
} from '../data/clozeEncounters';
import {
  evaluateRuleOfThree,
  type RuleOfThreeResult,
} from '../utils/clozeDeductionEngine';
import {
  computeActiveAffixBonuses,
  type AffixOverrideStore,
} from '../utils/mechanicalAffixes';
import { useI18n } from '../contexts/I18nContext';
import { playClick, playDamage, playVictory } from '../utils/sfx8bit';

export interface ClozeSolvedPayload {
  encounter: ClozeEncounter;
  firstTry: boolean;
  goldEarned: number;
  xpEarned: number;
  bonusDailyPoints: number;
  affixLogs: string[];
}

export interface ClozeDeductionModalProps {
  onClose: () => void;
  equippedItems?: Array<{ id: string; rarity?: string | null } | null | undefined>;
  affixOverrides?: AffixOverrideStore;
  clearedIds?: readonly string[];
  initialEncounterId?: string;
  singleEncounterMode?: boolean;
  isLabyrinthEvent?: boolean;
  onSolved: (payload: ClozeSolvedPayload) => void;
}

export const ClozeDeductionModal: React.FC<ClozeDeductionModalProps> = ({
  onClose,
  equippedItems = [],
  affixOverrides,
  clearedIds = [],
  initialEncounterId,
  singleEncounterMode = false,
  isLabyrinthEvent = false,
  onSolved,
}) => {
  const { lang, t } = useI18n();
  const [filterLang, setFilterLang] = useState<'all' | ClozeLanguage>('all');
  const [selectedId, setSelectedId] = useState<string | null>(
    () => initialEncounterId ?? null
  );
  const [activeSlot, setActiveSlot] = useState<0 | 1 | 2>(0);
  const [assigned, setAssigned] = useState<[string | null, string | null, string | null]>([
    null,
    null,
    null,
  ]);
  const [attempts, setAttempts] = useState(0);
  const [result, setResult] = useState<RuleOfThreeResult | null>(null);
  const [solvedInfo, setSolvedInfo] = useState<ClozeSolvedPayload | null>(null);

  const clearedSet = useMemo(() => new Set(clearedIds), [clearedIds]);

  const filteredEncounters = useMemo(() => {
    if (filterLang === 'all') return CLOZE_ENCOUNTERS;
    return CLOZE_ENCOUNTERS.filter((e) => e.language === filterLang);
  }, [filterLang]);

  const activeEncounter = useMemo(() => {
    if (!selectedId) return null;
    return CLOZE_ENCOUNTERS.find((e) => e.id === selectedId) ?? null;
  }, [selectedId]);

  const selectEncounter = (id: string) => {
    playClick();
    setSelectedId(id);
    setActiveSlot(0);
    setAssigned([null, null, null]);
    setAttempts(0);
    setResult(null);
    setSolvedInfo(null);
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
        return;
      }
      if (!activeEncounter || solvedInfo) return;
      if (e.key === 'Tab') {
        e.preventDefault();
        setActiveSlot((prev) => (((prev + 1) % 3) as 0 | 1 | 2));
        return;
      }
      if (e.key === 'Enter' && assigned.every(Boolean)) {
        e.preventDefault();
        handleSubmit();
        return;
      }
      const num = Number(e.key);
      if (num >= 1 && num <= activeEncounter.wordBank.length) {
        const picked = activeEncounter.wordBank[num - 1];
        if (picked) {
          handlePickWord(picked.word);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  const handlePickWord = (word: string) => {
    if (!activeEncounter || solvedInfo) return;
    playClick();
    setResult(null);
    setAssigned((prev) => {
      const next: [string | null, string | null, string | null] = [...prev];
      // Prevent duplicating the same word across two slots
      for (let i = 0; i < 3; i += 1) {
        if (next[i]?.toLowerCase() === word.toLowerCase()) {
          next[i] = null;
        }
      }
      next[activeSlot] = word;
      return next;
    });
    // Auto-advance cursor to next empty slot
    const nextEmpty = ([0, 1, 2] as const).find(
      (idx) => idx !== activeSlot && (!assigned[idx] || assigned[idx]?.toLowerCase() === word.toLowerCase())
    );
    if (nextEmpty !== undefined) {
      setActiveSlot(nextEmpty);
    }
  };

  const handleSlotClick = (slotIdx: 0 | 1 | 2) => {
    if (solvedInfo) return;
    playClick();
    setResult(null);
    if (activeSlot === slotIdx && assigned[slotIdx]) {
      setAssigned((prev) => {
        const next: [string | null, string | null, string | null] = [...prev];
        next[slotIdx] = null;
        return next;
      });
    } else {
      setActiveSlot(slotIdx);
    }
  };

  const handleReset = () => {
    if (solvedInfo) return;
    playClick();
    setAssigned([null, null, null]);
    setActiveSlot(0);
    setResult(null);
  };

  const handleSubmit = () => {
    if (!activeEncounter || solvedInfo) return;
    const evalRes = evaluateRuleOfThree(activeEncounter, assigned);
    setResult(evalRes);
    if (evalRes.status === 'incomplete') {
      playClick();
      return;
    }

    const nextAttempts = attempts + 1;
    setAttempts(nextAttempts);

    if (evalRes.status === 'solved') {
      playVictory();
      const firstTry = nextAttempts === 1;
      const affixBonus = computeActiveAffixBonuses(
        equippedItems,
        { type: 'cloze_solved', firstTry },
        affixOverrides
      );
      const goldEarned = Math.round(
        activeEncounter.rewardGold * (1 + affixBonus.extraGoldPct)
      );
      const xpEarned = activeEncounter.rewardXp;
      const payload: ClozeSolvedPayload = {
        encounter: activeEncounter,
        firstTry,
        goldEarned,
        xpEarned,
        bonusDailyPoints: affixBonus.extraDailyPoints,
        affixLogs: affixBonus.triggeredLogs,
      };
      setSolvedInfo(payload);
      onSolved(payload);
    } else {
      playDamage();
    }
  };

  const handleNextEncounter = () => {
    if (!activeEncounter) return;
    const idx = CLOZE_ENCOUNTERS.findIndex((e) => e.id === activeEncounter.id);
    const next = CLOZE_ENCOUNTERS[(idx + 1) % CLOZE_ENCOUNTERS.length];
    selectEncounter(next.id);
  };

  const borderClass =
    result?.borderTone === 'emerald'
      ? 'border-emerald-400 shadow-[0_0_24px_rgba(52,211,153,0.28)]'
      : result?.borderTone === 'amber'
        ? 'border-amber-400 shadow-[0_0_20px_rgba(251,191,36,0.25)]'
        : result?.borderTone === 'rose'
          ? 'border-rose-500 shadow-[0_0_20px_rgba(244,63,94,0.25)]'
          : 'border-cyan-400/70';

  const langBadge = (language: ClozeLanguage) => {
    if (language === 'ja') return 'JA · JLPT';
    if (language === 'zh') return 'ZH · HSK';
    return 'EN · CEFR';
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={t('cloze.title')}
      data-testid="cloze-deduction-modal"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/82 p-3 sm:p-4 backdrop-blur-sm"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="pixel-panel w-full max-w-4xl max-h-[92vh] overflow-y-auto bg-[#121624] border-2 border-amber-400/80 p-4 sm:p-6 space-y-5 shadow-[0_18px_50px_rgba(0,0,0,0.85)]">
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b-2 border-[#343e5c] pb-3">
          <div className="space-y-1 min-w-0">
            <h2 className="font-pixel text-sm sm:text-base text-amber-300 flex items-center gap-2">
              <Search className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span className="truncate">{t('cloze.title')}</span>
            </h2>
            <p className="text-xs text-slate-300">{t('cloze.subtitle')}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t('cloze.closeAria')}
            className="pixel-btn p-2 bg-[#1c2236] hover:bg-[#262e47] border-[#43507a] text-slate-200 cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        {/* Archive Browser */}
        {!activeEncounter ? (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              {(
                [
                  { id: 'all', label: t('cloze.filterAll') },
                  { id: 'en', label: t('cloze.filterEn') },
                  { id: 'ja', label: t('cloze.filterJa') },
                  { id: 'zh', label: t('cloze.filterZh') },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    playClick();
                    setFilterLang(tab.id);
                  }}
                  className={`px-3 py-1.5 text-xs font-bold border cursor-pointer ${
                    filterLang === tab.id
                      ? 'bg-amber-500 border-amber-200 text-[#121624]'
                      : 'bg-[#181e30] border-[#343e5c] text-slate-300 hover:border-amber-400/60'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {filteredEncounters.map((enc) => {
                const isCleared = clearedSet.has(enc.id);
                return (
                  <button
                    key={enc.id}
                    type="button"
                    data-testid={`cloze-card-${enc.id}`}
                    onClick={() => selectEncounter(enc.id)}
                    className={`p-3.5 text-left border-2 transition-colors cursor-pointer flex flex-col justify-between gap-2.5 ${
                      isCleared
                        ? 'bg-emerald-950/35 border-emerald-400/65 hover:border-emerald-300'
                        : 'bg-[#181e30] border-[#343e5c] hover:border-amber-400'
                    }`}
                  >
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between gap-2 text-[10px] font-mono-num font-bold">
                        <span className="px-2 py-0.5 bg-[#121624] border border-cyan-400/60 text-cyan-200">
                          {langBadge(enc.language)} · {enc.levelTag}
                        </span>
                        {isCleared && (
                          <span className="inline-flex items-center gap-1 text-emerald-300">
                            <Check className="w-3 h-3" /> OK
                          </span>
                        )}
                      </div>
                      <h3 className="text-xs sm:text-sm font-bold text-white leading-snug">
                        {lang === 'en' ? enc.titleEn : enc.titleVi}
                      </h3>
                    </div>
                    <div className="text-[11px] font-mono-num text-amber-300">
                      +{enc.rewardGold}G · +{enc.rewardXp} EXP
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        ) : (
          /* Active Puzzle */
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                {!singleEncounterMode && (
                  <button
                    type="button"
                    onClick={() => {
                      playClick();
                      setSelectedId(null);
                      setResult(null);
                      setSolvedInfo(null);
                    }}
                    className="pixel-btn px-2.5 py-1 bg-[#1c2236] border-[#43507a] text-slate-200 text-xs font-bold cursor-pointer"
                  >
                    {t('cloze.backListBtn')}
                  </button>
                )}
                <span className="px-2 py-0.5 text-[11px] font-mono-num font-bold bg-[#181e30] border border-cyan-400/60 text-cyan-200">
                  {langBadge(activeEncounter.language)} · {activeEncounter.levelTag}
                </span>
                <span className="text-sm font-bold text-white">
                  {lang === 'en' ? activeEncounter.titleEn : activeEncounter.titleVi}
                </span>
              </div>
              <span className="text-xs font-mono-num text-slate-400">
                #{attempts}
              </span>
            </div>

            {/* Passage with 3 Slots */}
            <div
              className={`p-4 sm:p-5 bg-[#181e30] border-2 transition-all duration-300 leading-loose text-sm sm:text-base text-slate-100 ${borderClass}`}
              style={
                activeEncounter.language !== 'en'
                  ? { fontFamily: '"Noto Sans JP", "Noto Sans SC", system-ui, sans-serif' }
                  : undefined
              }
            >
              {activeEncounter.segments.map((seg, idx) => {
                if (seg.type === 'text') {
                  return <span key={`txt-${idx}`}>{seg.value}</span>;
                }
                const sIdx = seg.slotIndex;
                const val = assigned[sIdx];
                const isSelected = activeSlot === sIdx && !solvedInfo;
                return (
                  <button
                    key={`slot-${sIdx}`}
                    type="button"
                    data-testid={`cloze-slot-${sIdx}`}
                    disabled={Boolean(solvedInfo)}
                    onClick={() => handleSlotClick(sIdx)}
                    className={`inline-flex items-center gap-1 mx-1 px-2.5 py-0.5 min-w-[78px] justify-center border-2 font-bold text-xs sm:text-sm align-middle transition-colors cursor-pointer ${
                      solvedInfo
                        ? 'bg-emerald-900/70 border-emerald-400 text-emerald-100'
                        : isSelected
                          ? 'bg-amber-500/25 border-amber-300 text-amber-200'
                          : val
                            ? 'bg-sky-950/70 border-sky-400 text-sky-100'
                            : 'bg-[#121624] border-dashed border-slate-400 text-slate-400'
                    }`}
                  >
                    <span className="text-[10px] font-mono-num opacity-75">
                      [{sIdx + 1}]
                    </span>
                    <span>{val || '_____'}</span>
                  </button>
                );
              })}
            </div>

            {/* Result Feedback Banner */}
            {result && (
              <div
                role="status"
                data-testid="cloze-feedback-banner"
                className={`p-3 border-2 text-xs sm:text-sm font-bold flex flex-wrap items-center justify-between gap-2 ${
                  result.status === 'solved'
                    ? 'bg-emerald-950/70 border-emerald-400 text-emerald-200'
                    : result.status === 'almost'
                      ? 'bg-amber-950/75 border-amber-400 text-amber-200'
                      : result.status === 'wrong'
                        ? 'bg-rose-950/75 border-rose-500 text-rose-200'
                        : 'bg-[#181e30] border-[#343e5c] text-slate-200'
                }`}
              >
                <span>{lang === 'en' ? result.messageEn : result.messageVi}</span>
                {solvedInfo?.firstTry && (
                  <span className="px-2 py-0.5 bg-amber-500 text-[#121624] text-[11px] font-bold">
                    ★ {t('cloze.firstTryBadge')}
                  </span>
                )}
              </div>
            )}

            {/* Controlled Word Bank (Hide once solved) */}
            {!solvedInfo ? (
              <div className="space-y-2.5">
                <div className="text-xs font-semibold text-slate-300">
                  {t('cloze.wordBankLabel')}
                </div>
                <div className="flex flex-wrap gap-2">
                  {activeEncounter.wordBank.map((item, idx) => {
                    const placedSlot = assigned.findIndex(
                      (w) => w?.toLowerCase() === item.word.toLowerCase()
                    );
                    const isUsed = placedSlot >= 0;
                    return (
                      <button
                        key={item.word}
                        type="button"
                        data-testid={`cloze-word-${idx}`}
                        onClick={() => handlePickWord(item.word)}
                        className={`pixel-btn px-3 py-2 text-xs sm:text-sm font-bold border-2 cursor-pointer flex items-center gap-1.5 ${
                          isUsed
                            ? 'bg-sky-950/70 border-sky-400/70 text-sky-200'
                            : 'bg-[#1c2236] hover:bg-[#283250] border-[#4b5b87] text-white'
                        }`}
                      >
                        <span className="text-[10px] font-mono-num text-amber-300">
                          {idx + 1}.
                        </span>
                        <span>{item.word}</span>
                        {item.readingHint && (
                          <span className="text-[11px] font-normal text-slate-300">
                            ({item.readingHint})
                          </span>
                        )}
                        {isUsed && (
                          <span className="text-[10px] font-mono-num text-sky-300">
                            [#{placedSlot + 1}]
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#2c3654]">
                  <button
                    type="button"
                    onClick={handleReset}
                    className="pixel-btn inline-flex items-center gap-1.5 px-3 py-2 bg-[#1c2236] border-[#43507a] text-slate-200 text-xs font-bold cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{t('cloze.resetBtn')}</span>
                  </button>

                  <button
                    type="button"
                    data-testid="cloze-submit-btn"
                    onClick={handleSubmit}
                    className="pixel-btn inline-flex items-center gap-2 px-5 py-2.5 bg-amber-500 hover:bg-amber-400 border-amber-200 text-[#121624] text-xs sm:text-sm font-bold cursor-pointer"
                  >
                    <Lock className="w-4 h-4" aria-hidden="true" />
                    <span>{t('cloze.submitBtn')}</span>
                  </button>
                </div>
              </div>
            ) : (
              /* Full Translated Reveal */
              <div
                data-testid="cloze-revealed-panel"
                className="p-4 bg-gradient-to-br from-emerald-950/60 via-[#15242c] to-[#121624] border-2 border-emerald-400 space-y-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-pixel text-xs text-emerald-300 flex items-center gap-1.5">
                    <Sparkles className="w-4 h-4" aria-hidden="true" />
                    {t('cloze.revealedTitle')}
                  </span>
                  <span className="text-xs font-mono-num font-bold text-amber-300">
                    {t('cloze.rewardSummary', {
                      gold: solvedInfo.goldEarned,
                      xp: solvedInfo.xpEarned,
                    })}
                  </span>
                </div>
                <p className="text-xs sm:text-sm text-white leading-relaxed">
                  {activeEncounter.resolvedTextVi}
                </p>
                <p className="text-xs text-sky-200 italic border-t border-emerald-400/30 pt-2">
                  {activeEncounter.resolvedTextEn}
                </p>
                {solvedInfo.affixLogs.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {solvedInfo.affixLogs.map((log, i) => (
                      <span
                        key={i}
                        className="px-2 py-0.5 text-[11px] font-bold bg-amber-950/80 border border-amber-400 text-amber-200"
                      >
                        {log}
                      </span>
                    ))}
                  </div>
                )}
                {isLabyrinthEvent && (
                  <div className="text-xs font-bold text-emerald-300">
                    🌿 {t('cloze.labyrinthBonus')}
                  </div>
                )}
                <div className="flex flex-wrap justify-end gap-2 pt-1">
                  {!singleEncounterMode && (
                    <button
                      type="button"
                      onClick={handleNextEncounter}
                      className="pixel-btn px-4 py-2 bg-emerald-500 hover:bg-emerald-400 text-[#121624] text-xs font-bold cursor-pointer"
                    >
                      {t('cloze.nextBtn')}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={onClose}
                    className="pixel-btn px-4 py-2 bg-[#1c2236] border-[#43507a] text-white text-xs font-bold cursor-pointer"
                  >
                    {singleEncounterMode ? 'OK' : t('cloze.closeAria')}
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

export default ClozeDeductionModal;
