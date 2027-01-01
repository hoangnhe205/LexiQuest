import React, { useState } from 'react';
import {
  FocusContext,
  useFocusable,
} from '@noriginmedia/norigin-spatial-navigation';
import {
  Brain,
  Flame,
  Heart,
  Shield,
  Swords,
  Ticket,
  Trophy,
  WifiOff,
  X,
} from 'lucide-react';
import { CHAPTERS, COMPANION_CATALOG } from '../data/gameData';
import type { HeroSaveState } from '../types/game';
import { useI18n } from '../contexts/I18nContext';
import { getHeroClassSpec } from '../utils/tacticalBuild';
import {
  COMPANIONS,
  countGoldMasteryWords,
  getCompanionStage,
  getEquippedTitle,
} from '../utils/companionsAndAchievements';
import { getNextRecommendedAction } from '../utils/onboardingFocus';
import {
  DAILY_LOOP_MILESTONES,
  type DailyLoopState,
} from '../utils/dailyLoopEngine';
import type { NotificationDisciplineResult } from '../utils/notificationDiscipline';
import {
  CHALLENGE_TIERS,
  createInitialParallelElo,
  type ParallelEloState,
} from '../utils/parallelElo';
import { computeHeroStats } from '../utils/stats';
import type { WorkbenchId } from '../utils/screenStack';
import {
  MAIN_WORKBENCH_IDS,
  WORKBENCH_CATALOG,
} from '../utils/workbenchCatalog';
import { playClick } from '../utils/sfx8bit';
import { CompanionSprite } from './CompanionSprite';
import { KnightIdleCanvas } from './KnightIdleCanvas';
import { GachaCompanionSprite } from './PixelSprites';
import { SpatialFocusItem } from './ui/SpatialFocusItem';
import { useOptionalInputModality } from '../context/SpatialNavProvider';

export interface TownHubViewProps {
  hero: HeroSaveState;
  isOnline?: boolean;
  activeLanguageBadge?: string;
  parallelElo?: ParallelEloState;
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
  parallelElo,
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
  const heroStats = computeHeroStats(hero);
  const effectiveElo = parallelElo ?? createInitialParallelElo();
  const activeTierConfig = CHALLENGE_TIERS[effectiveElo.selectedTier];
  const currentChapter =
    clearedCount < 36
      ? CHAPTERS[0]
      : clearedCount < 72
        ? CHAPTERS[1]
        : CHAPTERS[2];
  const campaignPct = Math.min(100, Math.round((clearedCount / 108) * 100));
  const equippedGachaCompanion = hero.equippedCompanion
    ? COMPANION_CATALOG.find((c) => c.id === hero.equippedCompanion) ?? null
    : null;
  const legacyCompanion =
    !equippedGachaCompanion && hero.companionId && hero.companionId in COMPANIONS
      ? COMPANIONS[hero.companionId]
      : null;
  const legacyCompanionStage = legacyCompanion
    ? getCompanionStage(countGoldMasteryWords(hero))
    : 1;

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
        className="max-w-7xl mx-auto px-3 sm:px-6 py-3 sm:py-3.5 space-y-3 sm:space-y-3.5 overflow-x-clip"
      >
      {/* Compact Hero Status Strip */}
      <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div className="min-w-0 space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="lq-font-display font-pixel text-base sm:text-xl text-amber-400">
              {t('town.title')}
            </h1>
            <span
              className="px-2 py-0.5 text-[10px] font-bold bg-[#181e30] border"
              style={{ color: activeClass.accentColor, borderColor: `${activeClass.accentColor}80` }}
            >
              {activeClass.icon} {lang === 'en' ? activeClass.titleEn : activeClass.nameVi} · Lv.{hero.level}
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

      {/* Compact RPG Town Hero Banner */}
      <section
        data-testid="town-hero-banner"
        aria-label={t('town.heroBannerAria')}
        className="relative overflow-hidden lq-panel-9slice p-3 sm:p-4"
      >
        <img
          src={currentChapter.backdropUrl}
          alt=""
          aria-hidden="true"
          className="absolute inset-0 w-full h-full object-cover pixel-art opacity-45 pointer-events-none select-none"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-r from-[#0b0f1d]/95 via-[#121624]/82 to-[#0f1629]/92 pointer-events-none"
        />

        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-3">
          {/* Left cluster: Hero Avatar + Companion */}
          <div className="flex items-center gap-2.5 shrink-0 min-w-0">
            <div className="w-16 h-16 sm:w-[72px] sm:h-[72px] bg-[#0d1322]/90 border-2 border-amber-400/65 flex items-center justify-center shrink-0 overflow-hidden">
              <KnightIdleCanvas
                hero={hero}
                width={64}
                height={64}
                ariaLabel={
                  lang === 'en'
                    ? 'Town Hero Avatar'
                    : 'Ảnh đại diện Chiến Binh Thị Trấn'
                }
              />
            </div>

            <button
              type="button"
              data-testid="town-hero-companion-btn"
              onClick={() => {
                playClick();
                onOpenWorkbench('armory', {
                  tab: 'companions',
                  returnFocusKey: 'town-hero-companion-btn',
                });
              }}
              className="flex items-center gap-2 px-2.5 py-2 bg-[#0d1322]/85 hover:bg-[#18223a]/95 border border-[#3a4a73] hover:border-amber-400/70 cursor-pointer transition-colors min-w-0 max-w-[180px]"
            >
              {equippedGachaCompanion ? (
                <GachaCompanionSprite
                  companionId={equippedGachaCompanion.id}
                  size={36}
                />
              ) : legacyCompanion ? (
                <CompanionSprite
                  companionId={legacyCompanion.id}
                  stage={legacyCompanionStage}
                  size={36}
                />
              ) : (
                <span className="opacity-65 shrink-0">
                  <CompanionSprite companionId="rune_owl" stage={1} size={34} />
                </span>
              )}
              <div className="min-w-0 text-left">
                <div className="text-[9px] uppercase tracking-wider text-slate-400 leading-none mb-1">
                  {t('town.heroCompanionLabel')}
                </div>
                <div className="text-[11px] font-bold text-slate-100 truncate">
                  {equippedGachaCompanion
                    ? lang === 'en'
                      ? equippedGachaCompanion.titleEn
                      : equippedGachaCompanion.nameVi
                    : legacyCompanion
                      ? lang === 'en'
                        ? t(`town.legacyCompanion.${legacyCompanion.id}`)
                        : legacyCompanion.stageNamesVi[legacyCompanionStage - 1]
                      : t('town.heroCompanionEmpty')}
                </div>
              </div>
            </button>
          </div>

          {/* Center cluster: Active Chapter, Stats & Objective */}
          <div className="flex-1 min-w-0 space-y-1.5">
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
              <span
                className="px-2 py-0.5 text-[10px] font-bold bg-[#0d1322]/90 border truncate max-w-full"
                style={{
                  color: currentChapter.accentColor,
                  borderColor: `${currentChapter.accentColor}80`,
                }}
              >
                {lang === 'en' ? currentChapter.nameEn : currentChapter.nameVi} · {currentChapter.cefrLevel}
              </span>
              <span className="inline-flex items-center gap-2 text-[10px] font-mono-num text-slate-200">
                <span className="inline-flex items-center gap-0.5 text-rose-300">
                  <Swords className="w-3 h-3" aria-hidden="true" />
                  {heroStats.atk}
                </span>
                <span className="inline-flex items-center gap-0.5 text-emerald-300">
                  <Heart className="w-3 h-3" aria-hidden="true" />
                  {heroStats.maxHp}
                </span>
                <span className="inline-flex items-center gap-0.5 text-sky-300">
                  <Shield className="w-3 h-3" aria-hidden="true" />
                  {heroStats.def}
                </span>
              </span>
            </div>

            <div className="text-xs text-slate-100 truncate">
              <span className="text-amber-300 font-bold mr-1">
                {t('town.heroObjectiveLabel')}:
              </span>
              <span>
                {lang === 'en'
                  ? recommendedAction.titleEn
                  : recommendedAction.titleVi}
              </span>
            </div>

            <div className="flex items-center gap-2">
              <span className="text-[10px] text-slate-300 font-mono-num shrink-0">
                {t('town.heroCampaignProgress')}
              </span>
              <div className="flex-1 h-1.5 bg-[#0b0f19] border border-[#2f3a5c] overflow-hidden min-w-[60px]">
                <div
                  className="h-full bg-gradient-to-r from-amber-500 to-emerald-400 transition-all duration-300"
                  style={{ width: `${campaignPct}%` }}
                />
              </div>
              <span className="text-[10px] font-mono-num font-bold text-amber-200 shrink-0">
                {clearedCount}/108
              </span>
            </div>
          </div>

          {/* Right cluster: Parallel Elo Challenge Tier */}
          <button
            type="button"
            data-testid="town-hero-elo-btn"
            onClick={() => {
              playClick();
              onOpenWorkbench('armory', {
                tab: 'hero',
                returnFocusKey: 'town-hero-elo-btn',
              });
            }}
            className="shrink-0 flex md:flex-col items-center md:items-end justify-between gap-1.5 px-3 py-2 bg-[#0d1322]/90 hover:bg-[#17223a]/95 border border-sky-400/55 hover:border-sky-300 text-left md:text-right cursor-pointer transition-colors"
          >
            <div className="flex items-center gap-1.5 text-[10px] uppercase tracking-wider text-slate-300">
              <Trophy className="w-3.5 h-3.5 text-amber-300 shrink-0" aria-hidden="true" />
              <span>{t('town.heroEloLabel')}</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-sm sm:text-base font-mono-num font-bold text-sky-300 leading-none">
                {effectiveElo.effectiveRating}
              </span>
              <span className="px-1.5 py-0.5 text-[10px] font-bold bg-[#162038] border border-amber-400/60 text-amber-200 whitespace-nowrap">
                {lang === 'en' ? activeTierConfig.labelEn : activeTierConfig.labelVi} ·{' '}
                {activeTierConfig.bonusPct > 0
                  ? `+${activeTierConfig.bonusPct}%`
                  : `${activeTierConfig.rewardMultiplier.toFixed(1)}×`}
              </span>
            </div>
          </button>
        </div>
      </section>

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
            className="lq-panel-9slice-gold p-3 sm:p-3.5 text-left bg-gradient-to-br from-amber-500/25 via-[#1f2438] to-[#151a2c] hover:brightness-110 flex flex-col justify-between gap-1.5 cursor-pointer transition-all"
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
            {recommendedAction.id === 'campaign_next' &&
              recommendedAction.showInTownBanner && (
                <p className="text-[11px] text-amber-200/90 truncate pt-1 border-t border-amber-400/25">
                  {lang === 'en'
                    ? recommendedAction.descriptionEn
                    : recommendedAction.descriptionVi}
                </p>
              )}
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
            className="pixel-panel p-3 sm:p-3.5 text-left bg-gradient-to-br from-teal-500/20 via-[#152433] to-[#121828] border-2 border-teal-400/80 hover:border-teal-200 flex flex-col justify-between gap-1.5 cursor-pointer transition-colors"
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
          className="lg:col-span-5 pixel-panel p-3 bg-[#161c2e] border-2 border-amber-400/70 flex flex-col justify-between gap-2"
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

      {/* Optional First-3-Minute Guidance Strip (only for non-campaign actions to avoid duplicate CTA) */}
      {recommendedAction.showInTownBanner &&
        recommendedAction.id !== 'campaign_next' &&
        !dismissedNextStep && (
        <section
          aria-label={t('town.nextStepLabel')}
          className={`pixel-panel px-3 py-2 border flex flex-col sm:flex-row sm:items-center justify-between gap-2 ${recommendedAction.accentClass}`}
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
      <section aria-label={t('town.pillarsAria')} className="space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <h2 className="lq-font-display font-pixel text-xs sm:text-sm text-slate-200">
            {t('town.pillarsTitle')}
          </h2>
          <span
            data-testid="town-pillars-hint"
            className="hidden md:inline text-[11px] text-slate-400 font-mono-num"
          >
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
                className={`relative lq-panel-9slice p-3.5 text-left flex flex-col justify-between gap-2.5 min-h-[124px] hover:bg-[#232b44] cursor-pointer transition-colors ${def.borderClass}`}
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
