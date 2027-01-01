import React, { useEffect, useMemo, useState } from 'react';
import {
  Brain,
  Check,
  Flame,
  Sparkles,
  Sprout,
  Swords,
  X,
  Zap,
} from 'lucide-react';
import { useI18n } from '../contexts/I18nContext';
import { RubyText } from './ui/RubyText';
import {
  classifyMonsterFromFsrs,
  getFsrsMemorySummary,
  type FsrsMemoryStore,
  type MemoryConceptCard,
  type MonsterFsrsTier,
} from '../utils/fsrsMemoryHub';
import { playClick, playDamage, playVictory } from '../utils/sfx8bit';

export interface MemoryHubModalProps {
  store: FsrsMemoryStore;
  onHarvestDarkSeed: (conceptId: string, isCorrect: boolean) => void;
  onStartBountyHunt: () => void;
  onOpenFluencyBlitz: () => void;
  onClose: () => void;
}

type TierFilter = 'all' | 'bounty' | 'cursed' | 'fluency' | 'stable';

const FALLBACK_DISTRACTORS_VI = [
  'bền bỉ, kiên cường',
  'thực tế, thiết thực',
  'tỉ mỉ, cẩn trọng',
  'linh hoạt, đa năng',
  'rõ ràng, mạch lạc',
  'nhất thời, ngắn ngủi',
];

function buildDarkSeedOptions(
  target: MemoryConceptCard,
  allCards: MemoryConceptCard[]
): string[] {
  const options = [target.meaningVi];
  for (const c of allCards) {
    if (options.length >= 4) break;
    if (
      c.conceptId !== target.conceptId &&
      c.meaningVi &&
      !options.includes(c.meaningVi)
    ) {
      options.push(c.meaningVi);
    }
  }
  for (const fb of FALLBACK_DISTRACTORS_VI) {
    if (options.length >= 4) break;
    if (!options.includes(fb)) options.push(fb);
  }
  // Deterministic rotation based on conceptId length so options stay stable while rendering
  const shift = target.conceptId.length % options.length;
  return options.map((_, i) => options[(i + shift) % options.length]);
}

const TIER_BADGE_STYLE: Record<MonsterFsrsTier, { labelVi: string; labelEn: string; cls: string }> = {
  bounty: {
    labelVi: 'Hào Quang 1.5×',
    labelEn: 'Bounty 1.5×',
    cls: 'bg-amber-950/80 border-amber-400 text-amber-200',
  },
  cursed: {
    labelVi: 'Bị Nguyền',
    labelEn: 'Cursed',
    cls: 'bg-rose-950/80 border-rose-400 text-rose-200',
  },
  fluency: {
    labelVi: 'Trôi Chảy',
    labelEn: 'Fluency',
    cls: 'bg-emerald-950/80 border-emerald-400 text-emerald-200',
  },
  stable: {
    labelVi: 'Ổn Định',
    labelEn: 'Stable',
    cls: 'bg-sky-950/75 border-sky-400/70 text-sky-200',
  },
};

export const MemoryHubModal: React.FC<MemoryHubModalProps> = ({
  store,
  onHarvestDarkSeed,
  onStartBountyHunt,
  onOpenFluencyBlitz,
  onClose,
}) => {
  const { lang, t } = useI18n();
  const [tierFilter, setTierFilter] = useState<TierFilter>('all');
  const [seedFeedback, setSeedFeedback] = useState<{
    ok: boolean;
    message: string;
  } | null>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        playClick();
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const summary = useMemo(() => getFsrsMemorySummary(store), [store]);
  const allCards = useMemo(() => Object.values(store.cards), [store.cards]);

  const classifiedRows = useMemo(() => {
    return allCards
      .map((concept) => ({
        concept,
        info: classifyMonsterFromFsrs(concept),
      }))
      .sort((a, b) => {
        if (Boolean(a.concept.isDarkSeed) !== Boolean(b.concept.isDarkSeed)) {
          return a.concept.isDarkSeed ? -1 : 1;
        }
        return a.info.retrievability - b.info.retrievability;
      });
  }, [allCards]);

  const filteredRows = useMemo(() => {
    if (tierFilter === 'all') return classifiedRows;
    if (tierFilter === 'cursed') {
      return classifiedRows.filter(
        (r) => r.info.tier === 'cursed' || Boolean(r.concept.isDarkSeed)
      );
    }
    return classifiedRows.filter((r) => r.info.tier === tierFilter);
  }, [classifiedRows, tierFilter]);

  const activeDarkSeed = summary.darkSeedConcepts[0] ?? null;
  const darkSeedOptions = useMemo(
    () => (activeDarkSeed ? buildDarkSeedOptions(activeDarkSeed, allCards) : []),
    [activeDarkSeed, allCards]
  );

  const handleAnswerDarkSeed = (picked: string) => {
    if (!activeDarkSeed) return;
    const isCorrect = picked === activeDarkSeed.meaningVi;
    onHarvestDarkSeed(activeDarkSeed.conceptId, isCorrect);
    if (isCorrect) {
      playVictory();
      setSeedFeedback({ ok: true, message: t('memoryHub.darkSeedSuccess') });
    } else {
      playDamage();
      setSeedFeedback({ ok: false, message: t('memoryHub.darkSeedRetry') });
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={t('memoryHub.title')}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-3 sm:p-6 backdrop-blur-xs"
    >
      <div className="pixel-panel w-full max-w-5xl max-h-[92vh] flex flex-col bg-[#121624] border-2 border-cyan-400/80 shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 sm:px-6 py-4 bg-[#181e30] border-b-2 border-[#343e5c]">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 bg-cyan-950/80 border border-cyan-400 flex items-center justify-center text-cyan-300 shrink-0">
              <Brain className="w-5 h-5" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <h2 className="font-pixel text-sm sm:text-base text-cyan-300 truncate">
                {t('memoryHub.title')}
              </h2>
              <p className="text-[11px] sm:text-xs text-slate-300 truncate">
                {t('memoryHub.subtitle')}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <span
              data-testid="memory-hub-clarity-badge"
              title={t('town.clarityBuffHint')}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-mono-num font-bold bg-amber-950/75 border border-amber-400 text-amber-200"
            >
              <Sparkles className="w-3.5 h-3.5 text-amber-300" aria-hidden="true" />
              {t('town.clarityBuff', { count: summary.clarityBuffCharges })}
            </span>
            <button
              type="button"
              onClick={() => {
                playClick();
                onClose();
              }}
              aria-label={t('memoryHub.closeAria')}
              className="p-2 bg-[#121624] hover:bg-[#262e47] border border-[#343e5c] text-slate-300 hover:text-white cursor-pointer"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-5">
          {/* 5 KPI Cards */}
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
            <div className="p-3 bg-[#181e30] border border-[#343e5c]">
              <div className="text-[10px] text-slate-400 uppercase font-semibold">
                {t('memoryHub.kpiTotal')}
              </div>
              <div className="font-mono-num text-xl font-bold text-white mt-1">
                {summary.total}
              </div>
            </div>
            <div className="p-3 bg-amber-950/35 border border-amber-400/70">
              <div className="text-[10px] text-amber-300 uppercase font-semibold">
                {t('memoryHub.kpiBounty')}
              </div>
              <div className="font-mono-num text-xl font-bold text-amber-200 mt-1">
                {summary.bountyCount}
              </div>
            </div>
            <div className="p-3 bg-rose-950/35 border border-rose-400/70">
              <div className="text-[10px] text-rose-300 uppercase font-semibold">
                {t('memoryHub.kpiCursed')}
              </div>
              <div className="font-mono-num text-xl font-bold text-rose-200 mt-1">
                {summary.cursedCount}{' '}
                <span className="text-xs text-amber-300">
                  ({summary.darkSeedCount}🌱)
                </span>
              </div>
            </div>
            <div className="p-3 bg-emerald-950/35 border border-emerald-400/70">
              <div className="text-[10px] text-emerald-300 uppercase font-semibold">
                {t('memoryHub.kpiFluency')}
              </div>
              <div className="font-mono-num text-xl font-bold text-emerald-200 mt-1">
                {summary.fluencyCount}
              </div>
            </div>
            <div className="p-3 bg-sky-950/35 border border-sky-400/70 col-span-2 sm:col-span-1">
              <div className="text-[10px] text-sky-300 uppercase font-semibold">
                {t('memoryHub.kpiAvgR')}
              </div>
              <div className="font-mono-num text-xl font-bold text-sky-200 mt-1">
                {Math.round(summary.avgRetrievability * 100)}%
              </div>
            </div>
          </div>

          {/* Primary Actions */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <button
              type="button"
              data-testid="memory-hub-bounty-hunt"
              onClick={() => {
                playClick();
                onStartBountyHunt();
              }}
              className="pixel-btn min-h-[48px] px-4 py-3 bg-amber-500 hover:bg-amber-400 text-[#121624] font-bold text-xs sm:text-sm inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              <Swords className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{t('memoryHub.bountyHuntBtn')}</span>
            </button>
            <button
              type="button"
              data-testid="memory-hub-open-fluency"
              onClick={() => {
                playClick();
                onOpenFluencyBlitz();
              }}
              className="pixel-btn min-h-[48px] px-4 py-3 bg-emerald-500 hover:bg-emerald-400 text-[#121624] font-bold text-xs sm:text-sm inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              <Zap className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{t('memoryHub.fluencyBtn')}</span>
            </button>
          </div>

          {/* Inline Dark Seed Purification Drill */}
          {activeDarkSeed && (
            <div
              data-testid="memory-hub-dark-seed-card"
              className="pixel-panel p-4 bg-gradient-to-r from-[#231227] via-[#1c1a30] to-[#121624] border-2 border-purple-400/80 space-y-3"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Sprout className="w-4 h-4 text-purple-300 shrink-0" aria-hidden="true" />
                  <h3 className="font-pixel text-xs sm:text-sm text-purple-200">
                    {t('memoryHub.darkSeedTitle')} ({summary.darkSeedCount})
                  </h3>
                </div>
                <span className="px-2 py-0.5 text-[10px] font-mono-num font-bold bg-[#121624] border border-purple-400/60 text-purple-200 uppercase">
                  {activeDarkSeed.language}
                  {activeDarkSeed.lastFailedSkill
                    ? ` · ${activeDarkSeed.lastFailedSkill}`
                    : ''}
                </span>
              </div>
              <p className="text-xs text-slate-300">{t('memoryHub.darkSeedDesc')}</p>

              <div className="p-3 bg-[#121624] border border-[#343e5c] text-center">
                <div className="font-pixel text-lg sm:text-xl text-amber-300">
                  <RubyText
                    baseText={activeDarkSeed.word}
                    reading={activeDarkSeed.phonetic}
                    showReading={
                      Boolean(activeDarkSeed.phonetic) &&
                      (activeDarkSeed.language === 'ja' ||
                        activeDarkSeed.language === 'zh')
                    }
                    lang={
                      activeDarkSeed.language === 'ja'
                        ? 'ja'
                        : activeDarkSeed.language === 'zh'
                          ? 'zh'
                          : 'en'
                    }
                    rtClassName="text-amber-200 font-mono-num"
                  />
                </div>
                {activeDarkSeed.exampleEn && (
                  <p className="text-xs text-slate-400 italic mt-1">
                    &ldquo;{activeDarkSeed.exampleEn}&rdquo;
                  </p>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {darkSeedOptions.map((opt, idx) => (
                  <button
                    key={`${opt}-${idx}`}
                    type="button"
                    onClick={() => handleAnswerDarkSeed(opt)}
                    className="pixel-btn min-h-[42px] px-3 py-2 bg-[#1c2236] hover:bg-purple-900/50 border-[#43507a] hover:border-purple-400 text-slate-100 text-xs sm:text-sm font-semibold text-left cursor-pointer"
                  >
                    <span className="font-mono-num text-purple-300 mr-2">
                      [{idx + 1}]
                    </span>
                    {opt}
                  </button>
                ))}
              </div>
            </div>
          )}

          {seedFeedback && (
            <div
              role="status"
              className={`px-3.5 py-2.5 border text-xs sm:text-sm font-semibold flex items-center gap-2 ${
                seedFeedback.ok
                  ? 'bg-emerald-950/60 border-emerald-400 text-emerald-200'
                  : 'bg-rose-950/60 border-rose-400 text-rose-200'
              }`}
            >
              {seedFeedback.ok ? (
                <Check className="w-4 h-4 shrink-0" aria-hidden="true" />
              ) : (
                <Flame className="w-4 h-4 shrink-0" aria-hidden="true" />
              )}
              <span>{seedFeedback.message}</span>
            </div>
          )}

          {/* Tier Filters & List */}
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  ['all', 'memoryHub.filterAll'],
                  ['bounty', 'memoryHub.filterBounty'],
                  ['cursed', 'memoryHub.filterCursed'],
                  ['fluency', 'memoryHub.filterFluency'],
                  ['stable', 'memoryHub.filterStable'],
                ] as const
              ).map(([id, labelKey]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => {
                    playClick();
                    setTierFilter(id);
                  }}
                  className={`px-3 py-1.5 border text-xs font-bold cursor-pointer ${
                    tierFilter === id
                      ? 'bg-cyan-500 text-[#121624] border-cyan-300'
                      : 'bg-[#181e30] text-slate-300 border-[#343e5c] hover:text-white'
                  }`}
                >
                  {t(labelKey)}
                </button>
              ))}
            </div>

            {filteredRows.length === 0 ? (
              <div className="p-6 text-center bg-[#181e30] border border-[#343e5c] text-xs sm:text-sm text-slate-300">
                {t('memoryHub.emptyList')}
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 max-h-[320px] overflow-y-auto pr-1">
                {filteredRows.slice(0, 80).map(({ concept, info }) => {
                  const badge = TIER_BADGE_STYLE[info.tier];
                  return (
                    <div
                      key={concept.conceptId}
                      className="p-3 bg-[#181e30] border border-[#343e5c] flex flex-col gap-1.5"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="font-bold text-sm text-white truncate">
                              {concept.word}
                            </span>
                            <span className="px-1.5 py-0.5 text-[10px] font-mono-num bg-[#121624] border border-[#343e5c] text-slate-300 uppercase">
                              {concept.language}
                            </span>
                            {concept.isDarkSeed && (
                              <span className="px-1.5 py-0.5 text-[10px] font-bold bg-purple-950/80 border border-purple-400 text-purple-200">
                                🌱 Seed
                              </span>
                            )}
                          </div>
                          <div className="text-xs text-slate-300 truncate">
                            {concept.meaningVi}
                          </div>
                        </div>
                        <span
                          className={`px-2 py-0.5 text-[10px] font-bold border whitespace-nowrap shrink-0 ${badge.cls}`}
                        >
                          {lang === 'en' ? badge.labelEn : badge.labelVi}
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center justify-between gap-2 text-[10px] font-mono-num text-slate-400 border-t border-[#252d46] pt-1.5">
                        <span>R: {Math.round(info.retrievability * 100)}%</span>
                        <span>S: {info.stabilityDays}d</span>
                        <span>D: {info.difficulty}</span>
                        <span>{concept.source}</span>
                        {concept.lastFailedSkill && (
                          <span className="text-rose-300">
                            ✕ {concept.lastFailedSkill}
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
