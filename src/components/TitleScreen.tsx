import React from 'react';
import {
  BookOpen,
  Download,
  GraduationCap,
  ShieldAlert,
  Sparkles,
  Swords,
} from 'lucide-react';
import { useI18n } from '../contexts/I18nContext';
import { ARTWORK, CHAPTERS, ENCOUNTERS } from '../data/gameData';
import { PixelImage } from './PixelSprites';

interface TitleScreenProps {
  hasProgress: boolean;
  tutorialCompleted: boolean;
  heroLevel: number;
  clearedCount: number;
  totalStages?: number;
  canInstallPwa?: boolean;
  onInstallPwa?: () => void;
  onStartTutorial: () => void;
  onStartMap: () => void;
  onResetAndStart: () => void;
  onOpenClassroom?: () => void;
}

export const TitleScreen: React.FC<TitleScreenProps> = ({
  hasProgress,
  tutorialCompleted,
  heroLevel,
  clearedCount,
  totalStages,
  canInstallPwa = false,
  onInstallPwa,
  onStartTutorial,
  onStartMap,
  onResetAndStart,
  onOpenClassroom,
}) => {
  const { lang, setLang, t } = useI18n();
  const effectiveTotalStages = totalStages ?? ENCOUNTERS.length;
  const regionsCount = CHAPTERS.length;

  return (
    <div className="min-h-screen bg-[#121624] text-slate-100 flex flex-col justify-between overflow-x-clip">
      {/* Top Bar: Brand Badge + Quick VI/EN Toggle & Install PWA */}
      <header className="w-full max-w-6xl mx-auto px-4 sm:px-6 pt-3 sm:pt-4 flex items-center justify-between gap-2">
        <span className="font-pixel text-xs sm:text-sm text-amber-400 tracking-wide truncate">
          {t('landing.brandBadge')}
        </span>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            data-testid="landing-lang-toggle"
            onClick={() => setLang(lang === 'vi' ? 'en' : 'vi')}
            title={t('topbar.langSwitchTitle')}
            aria-label={t('topbar.langSwitchTitle')}
            className="pixel-btn inline-flex items-center gap-1 px-2.5 py-1.5 bg-[#1c2236] hover:bg-[#27304d] border-amber-400/60 text-[11px] font-pixel font-bold whitespace-nowrap cursor-pointer focus-visible:outline-2 focus-visible:outline-amber-400"
          >
            <span className={lang === 'vi' ? 'text-amber-300' : 'text-slate-500'}>
              VI
            </span>
            <span className="text-slate-600">/</span>
            <span className={lang === 'en' ? 'text-cyan-300' : 'text-slate-500'}>
              EN
            </span>
          </button>

          {canInstallPwa && onInstallPwa && (
            <button
              type="button"
              onClick={onInstallPwa}
              title={t('topbar.installAppTitle')}
              className="pixel-btn font-pixel inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 bg-[#1c2236] hover:bg-[#262e47] border-amber-400/70 text-amber-300 text-[11px] font-bold whitespace-nowrap shadow-lg cursor-pointer focus-visible:outline-2 focus-visible:outline-amber-400"
            >
              <Download
                className="w-3.5 h-3.5 text-amber-400 shrink-0"
                aria-hidden="true"
              />
              <span>{t('topbar.installApp')}</span>
            </button>
          )}
        </div>
      </header>

      <main className="flex-1 flex items-center justify-center px-4 sm:px-6 py-5 sm:py-8">
        <div className="max-w-6xl w-full grid grid-cols-1 lg:grid-cols-12 gap-6 sm:gap-8 items-stretch">
          {/* Left Hero Story & Primary CTA */}
          <div className="lg:col-span-7 flex flex-col justify-center space-y-5">
            <div className="text-xs font-medium text-amber-400 tracking-wide">
              {t('landing.subtitle')}
            </div>

            <h1
              className="font-pixel text-2xl sm:text-4xl lg:text-[42px] text-white leading-tight"
              style={{ textWrap: 'balance' }}
            >
              {t('landing.heroHeadline')}
            </h1>

            <p className="text-slate-300 text-sm sm:text-base leading-relaxed max-w-2xl">
              {t('landing.heroDesc')}
            </p>

            {/* 4 Core v2.0 Feature Highlights */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
              <div className="pixel-panel p-3.5 sm:p-4 space-y-1">
                <div className="flex items-center gap-2 text-emerald-400 font-semibold text-sm">
                  <Swords className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>{t('landing.card1Title')}</span>
                </div>
                <p className="text-xs text-slate-400 leading-relaxed">
                  {t('landing.card1Desc')}
                </p>
              </div>

              <div className="pixel-panel p-3.5 sm:p-4 space-y-1">
                <div className="flex items-center gap-2 text-sky-400 font-semibold text-sm">
                  <ShieldAlert className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>{t('landing.card2Title')}</span>
                </div>
                <p className="text-xs text-slate-400 leading-relaxed">
                  {t('landing.card2Desc')}
                </p>
              </div>

              <div className="pixel-panel p-3.5 sm:p-4 space-y-1">
                <div className="flex items-center gap-2 text-amber-400 font-semibold text-sm">
                  <Sparkles className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>{t('landing.card3Title')}</span>
                </div>
                <p className="text-xs text-slate-400 leading-relaxed">
                  {t('landing.card3Desc')}
                </p>
              </div>

              <div className="pixel-panel p-3.5 sm:p-4 space-y-1">
                <div className="flex items-center gap-2 text-violet-300 font-semibold text-sm">
                  <BookOpen className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>{t('landing.card4Title')}</span>
                </div>
                <p className="text-xs text-slate-400 leading-relaxed">
                  {t('landing.card4Desc')}
                </p>
              </div>
            </div>

            {/* Primary Action Zone */}
            <div className="flex flex-wrap items-center gap-3 sm:gap-4 pt-1">
              {!tutorialCompleted ? (
                <>
                  <button
                    type="button"
                    onClick={onStartTutorial}
                    className="pixel-btn inline-flex items-center gap-2.5 px-5 sm:px-6 py-3 bg-amber-500 hover:bg-amber-400 text-[#121624] font-bold text-sm sm:text-base cursor-pointer focus-visible:outline-2 focus-visible:outline-white"
                  >
                    <GraduationCap className="w-5 h-5 shrink-0" aria-hidden="true" />
                    <span>{t('landing.startTutorial')}</span>
                  </button>
                  <button
                    type="button"
                    data-testid="landing-enter-map"
                    onClick={onStartMap}
                    className="pixel-btn px-4 sm:px-5 py-3 bg-[#262e47] hover:bg-[#323d5e] border-[#4b5b87] text-white text-sm font-semibold cursor-pointer"
                  >
                    {t('landing.enterMapDirect')}
                  </button>
                </>
              ) : (
                <>
                  <button
                    type="button"
                    data-testid="landing-enter-map"
                    onClick={onStartMap}
                    className="pixel-btn inline-flex items-center gap-2.5 px-5 sm:px-6 py-3 bg-amber-500 hover:bg-amber-400 text-[#121624] font-bold text-sm sm:text-base cursor-pointer focus-visible:outline-2 focus-visible:outline-white"
                  >
                    <Swords className="w-5 h-5 shrink-0" aria-hidden="true" />
                    <span>
                      {hasProgress
                        ? t('landing.continueJourney', { level: heroLevel })
                        : t('landing.enterBattleMap')}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={onStartTutorial}
                    className="px-3.5 py-2.5 text-sm font-medium text-amber-300 hover:text-amber-200 transition-colors cursor-pointer"
                  >
                    {t('landing.replayTutorial')}
                  </button>
                  {hasProgress && (
                    <button
                      type="button"
                      onClick={onResetAndStart}
                      className="px-3 py-2.5 text-sm font-medium text-slate-400 hover:text-slate-100 transition-colors cursor-pointer"
                    >
                      {t('landing.resetJourney')}
                    </button>
                  )}
                </>
              )}
            </div>

            {onOpenClassroom && (
              <div>
                <button
                  type="button"
                  data-testid="landing-open-classroom"
                  onClick={onOpenClassroom}
                  className="pixel-btn px-4 py-2.5 bg-[#1c2236] hover:bg-[#262e47] border-cyan-400/70 text-cyan-200 text-sm font-bold cursor-pointer"
                >
                  {t('landing.classroomBtn')}
                </button>
              </div>
            )}

            {hasProgress && (
              <p className="text-xs text-slate-400 font-mono-num">
                {t('landing.progressSummary', {
                  level: heroLevel,
                  cleared: clearedCount,
                  total: effectiveTotalStages,
                })}
              </p>
            )}
          </div>

          {/* Right Pixel-Art Showcase Stage */}
          <div className="lg:col-span-5 flex flex-col">
            <div className="pixel-panel relative overflow-hidden flex-1 min-h-[340px] flex flex-col justify-end">
              <PixelImage
                src={ARTWORK.citadelBackdrop}
                alt={t('landing.backdropAlt')}
                className="absolute inset-0 w-full h-full object-cover"
                fallbackLabel="Obsidian Citadel"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#121624] via-[#121624]/55 to-transparent" />

              <div className="relative z-10 p-4 sm:p-6 space-y-5">
                <div className="flex items-end justify-between gap-2 sm:gap-4">
                  <div className="space-y-2 min-w-0">
                    <div className="w-20 h-20 sm:w-28 sm:h-28 border-2 border-sky-400/70 bg-[#121624] overflow-hidden shadow-[0_6px_0_rgba(7,9,16,0.85)] animate-sprite-bob">
                      <PixelImage
                        src={ARTWORK.heroPortrait}
                        alt={t('landing.heroTitle')}
                        className="w-full h-full object-cover"
                        fallbackLabel="HERO"
                      />
                    </div>
                    <div className="text-[11px] sm:text-xs font-pixel text-sky-300 truncate">
                      {t('landing.heroTitle')}
                    </div>
                  </div>

                  <div className="font-pixel text-amber-400 text-xs sm:text-sm pb-8 sm:pb-10 shrink-0">
                    VS
                  </div>

                  <div className="space-y-2 text-right min-w-0">
                    <div className="w-20 h-20 sm:w-28 sm:h-28 ml-auto border-2 border-amber-500/70 bg-[#121624] overflow-hidden shadow-[0_6px_0_rgba(7,9,16,0.85)] animate-sprite-bob">
                      <PixelImage
                        src={ARTWORK.bossDragon}
                        alt={t('landing.bossTitle')}
                        className="w-full h-full object-cover"
                        fallbackLabel="BOSS"
                      />
                    </div>
                    <div className="text-[11px] sm:text-xs font-pixel text-amber-400 truncate">
                      {t('landing.bossTitle')}
                    </div>
                  </div>
                </div>

                <div className="border-t border-slate-700/80 pt-3.5 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-300 font-mono-num">
                  <span>
                    {t('landing.showcaseSummary', {
                      regions: regionsCount,
                      stages: effectiveTotalStages,
                    })}
                  </span>
                  <span className="text-amber-300">{t('landing.showcaseBadge')}</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </main>

      <footer className="border-t border-[#262e47] py-3.5 px-4 sm:px-6 text-center text-xs text-slate-500">
        {t('landing.footer')}
      </footer>
    </div>
  );
};
