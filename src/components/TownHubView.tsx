import React, { useState } from 'react';
import {
  FocusContext,
  useFocusable,
} from '@noriginmedia/norigin-spatial-navigation';
import {
  Brain,
  Flame,
  Globe2,
  Swords,
  Ticket,
  WifiOff,
  X,
} from 'lucide-react';
import type { HeroSaveState } from '../types/game';
import { useI18n } from '../contexts/I18nContext';
import { getHeroClassSpec } from '../utils/tacticalBuild';
import { getEquippedTitle } from '../utils/companionsAndAchievements';
import { getNextRecommendedAction } from '../utils/onboardingFocus';
import {
  DAILY_LOOP_MILESTONES,
  type DailyLoopState,
} from '../utils/dailyLoopEngine';
import type { NotificationDisciplineResult } from '../utils/notificationDiscipline';
import type { WorkbenchId } from '../utils/screenStack';
import {
  MAIN_WORKBENCH_IDS,
  WORKBENCH_CATALOG,
} from '../utils/workbenchCatalog';
import { playClick } from '../utils/sfx8bit';
import { SpatialFocusItem } from './ui/SpatialFocusItem';
import { useOptionalInputModality } from '../context/SpatialNavProvider';

export interface TownHubViewProps {
  hero: HeroSaveState;
  isOnline?: boolean;
  activeLanguageBadge?: string;
  dailyLoopState: DailyLoopState;
  notifications: NotificationDisciplineResult;
  capturedWordsCount?: number;
  clarityBuffCharges?: number;
  onClaimDailyLoopMilestone: (threshold: 30 | 65 | 100) => void;
  onContinueCampaign: () => void;
  onOpenMemoryHub: () => void;
  onOpenCapturedWords?: () => void;
  onOpenWorkbench: (
    id: WorkbenchId,
    options?: { tab?: string; returnFocusKey?: string }
  ) => void;
  onHuntShadowMimic?: () => void;
}

/**
 * Diegetic 5-Pillar Town Hub (Wave 39):
 * - Priority Action Strip: 1-click Continue Campaign + 1-click FSRS Review + Daily Progress Bar (0..100)
 * - 5 Clear Town Pillars representing the 5 Workbenches (<= 1 notification signal per pillar)
 * - Zero cluttered duplicate cards or horizontal overflow on 375x812
 */
export const TownHubView: React.FC<TownHubViewProps> = ({
  hero,
  isOnline = true,
  activeLanguageBadge = 'EN',
  dailyLoopState,
  notifications,
  capturedWordsCount = 0,
  clarityBuffCharges = 0,
  onClaimDailyLoopMilestone,
  onContinueCampaign,
  onOpenMemoryHub,
  onOpenCapturedWords,
  onOpenWorkbench,
  onHuntShadowMimic,
}) => {
  const { lang, t } = useI18n();
  const inputCtx = useOptionalInputModality();
  const [dismissedNextStep, setDismissedNextStep] = useState(false);
  const { ref: townRef, focusKey: townFocusKey } = useFocusable({
    focusKey: 'TOWN_HUB',
    isFocusBoundary: true,
    saveLastFocusedChild: true,
    autoRestoreFocus: true,
  });

  const activeClass = getHeroClassSpec(hero.heroClass);
  const equippedTitle = getEquippedTitle(hero);
  const recommendedAction = getNextRecommendedAction(hero);
  const clearedCount = new Set(hero.clearedNodeIds).size;
  const summonTickets = hero.summonTickets ?? 0;

  const progressPct = notifications.dailyRing.progress;
  const ringRadius = 20;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringDashOffset = ringCircumference * (1 - progressPct / 100);

  const handleRunRecommended = () => {
    playClick();
    if (recommendedAction.id === 'purify_cursed') {
      onHuntShadowMimic?.();
      return;
    }
    if (recommendedAction.id === 'open_gacha') {
      onOpenWorkbench('armory', { tab: 'gacha', returnFocusKey: 'town-pillar-armory' });
      return;
    }
    onContinueCampaign();
  };

  return (
    <FocusContext.Provider value={townFocusKey}>
      <div
        ref={townRef}
        data-testid="town-hub-view"
        className="max-w-7xl mx-auto px-3 sm:px-6 py-4 sm:py-6 space-y-5 overflow-x-clip"
      >
      {/* Compact Hero Status Strip */}
      <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
        <div className="min-w-0 space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="lq-font-display font-pixel text-base sm:text-xl text-amber-400">
              {t('town.title')}
            </h1>
            <span
              className="px-2 py-0.5 text-[10px] font-bold bg-[#181e30] border"
              style={{ color: activeClass.accentColor, borderColor: `${activeClass.accentColor}80` }}
            >
              {activeClass.icon} {activeClass.nameVi} · Lv.{hero.level}
            </span>
            {equippedTitle && (
              <span
                className="hidden sm:inline px-2 py-0.5 text-[10px] font-pixel bg-[#181e30] border"
                style={{
                  color: equippedTitle.titleColor,
                  borderColor: equippedTitle.titleColor,
                }}
              >
                [{equippedTitle.titleVi}]
              </span>
            )}
          </div>
          <p className="text-xs text-slate-400">
            {t('town.subtitle')}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono-num shrink-0">
          {hero.telemetry.currentStreak > 0 && (
            <span className="inline-flex items-center gap-1 px-2 py-1 bg-orange-950/70 border border-orange-400/60 text-orange-200 font-bold">
              <Flame className="w-3.5 h-3.5" aria-hidden="true" />
              {hero.telemetry.currentStreak}d
            </span>
          )}
          <span className="inline-flex items-center gap-1 px-2 py-1 bg-[#172236] border border-cyan-400/60 text-cyan-200 font-bold">
            <Globe2 className="w-3.5 h-3.5" aria-hidden="true" />
            {activeLanguageBadge}
          </span>
          {capturedWordsCount > 0 && onOpenCapturedWords && (
            <button
              type="button"
              data-testid="town-open-captured-words"
              onClick={() => {
                playClick();
                onOpenCapturedWords();
              }}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-violet-950/80 hover:bg-violet-900 border border-violet-400/80 text-violet-200 font-bold cursor-pointer"
            >
              <span>Web Loot</span>
              <span
                data-testid="town-captured-words-badge"
                className="px-1.5 py-0.2 bg-violet-500 text-white text-[10px]"
              >
                {capturedWordsCount}
              </span>
            </button>
          )}
        </div>
      </header>

      {/* Priority Action Strip: 1-Click Fight + 1-Click FSRS Review + Amber Daily Progress (0..100) */}
      <section
        aria-label={t('town.priorityStripAria')}
        className="grid grid-cols-1 lg:grid-cols-12 gap-3"
      >
        {/* 2 Primary CTAs */}
        <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-3">
          <SpatialFocusItem
            focusKey="town-quick-fight-btn"
            testId="town-quick-fight-btn"
            data-focus-key="town-quick-fight-btn"
            onClick={() => {
              playClick();
              onContinueCampaign();
            }}
            onActivate={() => {
              playClick();
              onContinueCampaign();
            }}
            className="lq-panel-9slice-gold p-4 text-left bg-gradient-to-br from-amber-500/25 via-[#1f2438] to-[#151a2c] hover:brightness-110 flex flex-col justify-between gap-2 cursor-pointer transition-all"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="font-pixel text-xs sm:text-sm text-amber-300 inline-flex items-center gap-2">
                <Swords className="w-4 h-4 shrink-0" aria-hidden="true" />
                {t('town.continueBattleTitle')}
              </span>
              <span className="px-1.5 py-0.5 text-[10px] font-mono-num bg-[#121624] border border-amber-400/60 text-amber-200">
                {clearedCount}/108
              </span>
            </div>
            <p className="text-xs text-slate-300">
              {t('town.continueBattleDesc', { pack: activeLanguageBadge })}
            </p>
          </SpatialFocusItem>

          <SpatialFocusItem
            focusKey="town-open-memory-hub"
            testId="town-open-memory-hub"
            data-focus-key="town-open-memory-hub"
            onClick={() => {
              playClick();
              onOpenMemoryHub();
            }}
            onActivate={() => {
              playClick();
              onOpenMemoryHub();
            }}
            className="pixel-panel p-4 text-left bg-gradient-to-br from-teal-500/20 via-[#152433] to-[#121828] border-2 border-teal-400/80 hover:border-teal-200 flex flex-col justify-between gap-2 cursor-pointer transition-colors"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="font-pixel text-xs sm:text-sm text-teal-200 inline-flex items-center gap-2">
                <Brain className="w-4 h-4 shrink-0" aria-hidden="true" />
                {t('town.reviewFsrsTitle')}
              </span>
              {notifications.learningPill.visible ? (
                <span
                  data-testid="town-learning-pill"
                  className="px-2 py-0.5 rounded-full text-[10px] font-mono-num font-bold bg-teal-400 text-[#0a2220]"
                >
                  {t('town.learningPillCount', {
                    count: notifications.learningPill.count,
                  })}
                </span>
              ) : (
                clarityBuffCharges > 0 && (
                  <span className="px-1.5 py-0.5 text-[10px] font-mono-num bg-[#121624] border border-amber-400/60 text-amber-200">
                    +{clarityBuffCharges} Buff
                  </span>
                )
              )}
            </div>
            <p className="text-xs text-slate-300">
              {t('town.reviewFsrsDesc')}
            </p>
          </SpatialFocusItem>
        </div>

        {/* Tier-2 Single Amber Daily Ring & 0..100 Bar */}
        <div
          data-testid="town-daily-loop-bar"
          className="lg:col-span-5 pixel-panel p-3.5 sm:p-4 bg-[#161c2e] border-2 border-amber-400/70 flex flex-col justify-between gap-2.5"
        >
          <div className="flex items-center gap-3">
            <div className="relative w-12 h-12 shrink-0 flex items-center justify-center">
              <svg className="w-12 h-12 -rotate-90" viewBox="0 0 48 48" aria-hidden="true">
                <circle
                  cx="24"
                  cy="24"
                  r={ringRadius}
                  fill="none"
                  stroke="#2a3350"
                  strokeWidth="4"
                />
                <circle
                  cx="24"
                  cy="24"
                  r={ringRadius}
                  fill="none"
                  stroke="#f59e0b"
                  strokeWidth="4"
                  strokeLinecap="round"
                  strokeDasharray={ringCircumference}
                  strokeDashoffset={ringDashOffset}
                />
              </svg>
              <span className="absolute text-[10px] font-mono-num font-bold text-amber-300">
                {progressPct}
              </span>
            </div>

            <div className="min-w-0 flex-1 space-y-1">
              <div className="flex items-center justify-between gap-2">
                <span className="font-pixel text-xs text-amber-300 truncate">
                  {t('dailyLoop.title')}
                </span>
                <span className="text-[10px] font-mono-num text-slate-300 shrink-0">
                  {progressPct}/100
                </span>
              </div>
              <div className="h-2 bg-[#121624] border border-[#2f3a5c] overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-amber-500 to-yellow-300 transition-all duration-300"
                  style={{ width: `${progressPct}%` }}
                />
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {DAILY_LOOP_MILESTONES.map((m) => {
              const claimed = dailyLoopState.claimedMilestones.includes(m.threshold);
              const canClaim = !claimed && dailyLoopState.points >= m.threshold;
              return (
                <button
                  key={m.threshold}
                  type="button"
                  data-testid={`daily-loop-chest-${m.threshold}`}
                  disabled={!canClaim}
                  onClick={() => onClaimDailyLoopMilestone(m.threshold)}
                  className={`flex-1 min-w-[78px] px-2 py-1 border text-[10px] font-mono-num font-bold transition-colors ${
                    claimed
                      ? 'bg-emerald-950/70 border-emerald-400/70 text-emerald-300 cursor-default'
                      : canClaim
                        ? 'bg-amber-500 border-amber-200 text-[#121624] cursor-pointer hover:bg-amber-400'
                        : 'bg-[#121624] border-[#343e5c] text-slate-400 cursor-not-allowed'
                  }`}
                >
                  🎁 {m.threshold}
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* Optional First-3-Minute Guidance Strip */}
      {recommendedAction.showInTownBanner && !dismissedNextStep && (
        <section
          aria-label={t('town.nextStepLabel')}
          className={`pixel-panel px-3.5 py-2.5 border flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 ${recommendedAction.accentClass}`}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="text-lg shrink-0" aria-hidden="true">
              {recommendedAction.icon}
            </span>
            <div className="min-w-0">
              <div className="text-xs font-bold text-white truncate">
                {lang === 'en' ? recommendedAction.titleEn : recommendedAction.titleVi}
              </div>
              <p className="text-[11px] text-slate-300 truncate">
                {lang === 'en'
                  ? recommendedAction.descriptionEn
                  : recommendedAction.descriptionVi}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
            <button
              type="button"
              onClick={handleRunRecommended}
              className="pixel-btn px-3 py-1.5 bg-amber-500 hover:bg-amber-400 text-[#121624] text-xs font-bold whitespace-nowrap cursor-pointer"
            >
              {lang === 'en' ? recommendedAction.ctaEn : recommendedAction.ctaVi}
            </button>
            <button
              type="button"
              onClick={() => setDismissedNextStep(true)}
              aria-label={t('town.nextStepDismissAria')}
              className="p-1 bg-[#121624] border border-[#343e5c] text-slate-400 hover:text-white cursor-pointer"
            >
              <X className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>
        </section>
      )}

      {/* 5 Town Pillars Grid (Diegetic Hub) */}
      <section aria-label={t('town.pillarsAria')} className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="lq-font-display font-pixel text-xs sm:text-sm text-slate-200">
            {t('town.pillarsTitle')}
          </h2>
          <span className="text-[11px] text-slate-400 font-mono-num">
            {inputCtx?.modality === 'gamepad'
              ? `[D-Pad] · [${inputCtx.getGlyph('CONFIRM')}] · [${inputCtx.getGlyph('QUICK_TRAVEL')}]`
              : t('town.pillarsHint')}
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          {MAIN_WORKBENCH_IDS.map((wbId) => {
            const def = WORKBENCH_CATALOG[wbId];
            const hasUrgent = notifications.urgentDotByWorkbench[wbId];
            const showTealPill =
              wbId === 'academy' &&
              !hasUrgent &&
              notifications.learningPill.visible;
            const showTickets =
              wbId === 'armory' && !hasUrgent && summonTickets > 0;
            const showOffline =
              wbId === 'hall' && !hasUrgent && !isOnline;
            const showAmberRewards =
              wbId === 'chronicle' &&
              !hasUrgent &&
              notifications.dailyRing.hasUnclaimedRewards;

            const openPillar = () => {
              playClick();
              const defaultTab =
                hasUrgent && notifications.urgentDot.targetWorkbench === wbId
                  ? notifications.urgentDot.targetTab ?? undefined
                  : undefined;
              onOpenWorkbench(wbId, {
                tab: defaultTab,
                returnFocusKey: `town-pillar-${wbId}`,
              });
            };

            return (
              <SpatialFocusItem
                key={wbId}
                focusKey={`town-pillar-${wbId}`}
                testId={`town-pillar-${wbId}`}
                data-focus-key={`town-pillar-${wbId}`}
                onClick={openPillar}
                onActivate={openPillar}
                className={`relative lq-panel-9slice p-4 text-left flex flex-col justify-between gap-3 min-h-[122px] hover:bg-[#232b44] cursor-pointer transition-colors ${def.borderClass}`}
              >
                {/* Strict max 1 notification signal per pillar */}
                <div className="flex items-start justify-between gap-2">
                  <span className="text-2xl" aria-hidden="true">
                    {def.icon}
                  </span>

                  {hasUrgent && (
                    <span
                      data-testid={`pillar-urgent-dot-${wbId}`}
                      aria-label="urgent"
                      className="w-3 h-3 rounded-full bg-[#FB7185] border-2 border-[#121624] shrink-0"
                    />
                  )}

                  {showTealPill && (
                    <span className="px-1.5 py-0.5 rounded-full text-[10px] font-mono-num font-bold bg-teal-400/90 text-[#0a2220] shrink-0">
                      {notifications.learningPill.count}
                    </span>
                  )}

                  {showTickets && (
                    <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 text-[10px] font-mono-num font-bold bg-[#121624] border border-amber-400/60 text-amber-300 shrink-0">
                      <Ticket className="w-3 h-3" aria-hidden="true" />
                      {summonTickets}
                    </span>
                  )}

                  {showOffline && (
                    <span className="inline-flex items-center gap-1 px-1.5 py-0.5 text-[10px] font-bold bg-amber-950/80 border border-amber-400/60 text-amber-200 shrink-0">
                      <WifiOff className="w-3 h-3" aria-hidden="true" />
                      {t('offline.badge')}
                    </span>
                  )}

                  {showAmberRewards && (
                    <span className="px-1.5 py-0.5 rounded-full text-[10px] font-mono-num font-bold bg-amber-400 text-[#121624] shrink-0">
                      {notifications.dailyRing.claimableRewardsCount}
                    </span>
                  )}
                </div>

                <div className="space-y-1 min-w-0">
                  <h3
                    className="lq-font-display font-pixel text-xs sm:text-[13px] truncate"
                    style={{ color: def.accentColor }}
                  >
                    {lang === 'en' ? def.pillarTitleEn : def.pillarTitleVi}
                  </h3>
                  <p className="text-[11px] text-slate-300 line-clamp-2 leading-snug">
                    {lang === 'en' ? def.pillarDescEn : def.pillarDescVi}
                  </p>
                </div>
              </SpatialFocusItem>
            );
          })}
        </div>
      </section>
      </div>
    </FocusContext.Provider>
  );
};
