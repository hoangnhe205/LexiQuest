import React from 'react';
import { Castle, Coins, Globe2, ScrollText, Search, Settings, Sparkles } from 'lucide-react';
import { useI18n } from '../contexts/I18nContext';
import type { NotificationDisciplineResult } from '../utils/notificationDiscipline';
import { playClick } from '../utils/sfx8bit';

export interface TopBarProps {
  heroLevel: number;
  gold: number;
  runeShards: number;
  hintScrolls: number;
  activeLanguageBadge: string;
  notifications: NotificationDisciplineResult;
  onGoTown: () => void;
  onOpenLanguageDrawer: () => void;
  onOpenQuickTravel: () => void;
  onOpenSystemDrawer: () => void;
}

/**
 * Minimalist 1-row TopBar (Wave 39):
 * - Zero hover dropdowns / mouse-enter menus.
 * - h-10 (40px) Mobile, h-12 (48px) Desktop.
 * - Left: Home/Town emblem + Hero Lv
 * - Center: Gold · Shards · Scrolls (tabular-nums)
 * - Right: Language Pack pill · Quick Travel (Ctrl+K) · System Gear (max 1 #FB7185 dot)
 */
export const TopBar: React.FC<TopBarProps> = ({
  heroLevel,
  gold,
  runeShards,
  hintScrolls,
  activeLanguageBadge,
  notifications,
  onGoTown,
  onOpenLanguageDrawer,
  onOpenQuickTravel,
  onOpenSystemDrawer,
}) => {
  const { lang, t } = useI18n();
  const hasSystemUrgentDot = notifications.urgentDotByWorkbench.system;

  return (
    <header
      data-testid="topbar-root"
      className="sticky top-0 z-30 h-10 md:h-12 w-full bg-[#121624]/95 border-b-2 border-[#343e5c] backdrop-blur-xs overflow-x-clip"
    >
      <div className="max-w-7xl h-full mx-auto px-2 sm:px-4 flex items-center justify-between gap-2">
        {/* Left: Brand / Town Home + Level */}
        <button
          type="button"
          data-testid="topbar-town-home"
          data-focus-key="topbar-town-home"
          onClick={() => {
            playClick();
            onGoTown();
          }}
          className="inline-flex items-center gap-1.5 px-2 h-8 hover:bg-[#1c243b] border border-transparent hover:border-[#3c4a72] text-left cursor-pointer shrink-0 transition-colors"
          title={t('topbar.homeTitle')}
        >
          <Castle className="w-4 h-4 text-amber-400 shrink-0" aria-hidden="true" />
          <span className="font-pixel text-[11px] sm:text-xs text-amber-300 tracking-wide">
            LexiQuest
          </span>
          <span className="hidden sm:inline-flex items-center px-1.5 py-0.5 text-[10px] font-mono-num font-bold bg-[#1a2238] border border-[#38466e] text-sky-300">
            Lv.{heroLevel}
          </span>
        </button>

        {/* Center: 3 Core Resources (tabular-nums) */}
        <div
          aria-label={t('topbar.resourcesAria')}
          className="hidden sm:flex items-center gap-2.5 md:gap-4 px-3 h-7 bg-[#171d31] border border-[#2f3a5c] text-[11px] md:text-xs font-mono-num font-bold shrink-0"
        >
          <span
            className="inline-flex items-center gap-1 text-amber-300"
            title={lang === 'en' ? 'Gold' : 'Vàng'}
          >
            <Coins className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>{gold.toLocaleString()}</span>
          </span>
          <span className="text-slate-600" aria-hidden="true">·</span>
          <span
            className="inline-flex items-center gap-1 text-sky-300"
            title={lang === 'en' ? 'Rune Shards' : 'Mảnh Cổ Ngữ'}
          >
            <Sparkles className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>{runeShards.toLocaleString()}</span>
          </span>
          <span className="text-slate-600" aria-hidden="true">·</span>
          <span
            className="inline-flex items-center gap-1 text-emerald-300"
            title={lang === 'en' ? 'Hint Scrolls' : 'Cuộn Gợi Ý'}
          >
            <ScrollText className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>{hintScrolls.toLocaleString()}</span>
          </span>
        </div>

        {/* Right: Language Pill · Quick Travel · System */}
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            data-testid="topbar-lang-pill"
            data-focus-key="topbar-lang-pill"
            onClick={() => {
              playClick();
              onOpenLanguageDrawer();
            }}
            title={t('topbar.langPackTitle')}
            className="inline-flex items-center gap-1 px-2 h-8 bg-[#18223a] hover:bg-[#233154] border border-cyan-400/70 text-cyan-200 text-[10px] sm:text-[11px] font-mono-num font-bold cursor-pointer whitespace-nowrap"
          >
            <Globe2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>{activeLanguageBadge}</span>
          </button>

          <button
            type="button"
            data-testid="topbar-quick-travel-btn"
            data-focus-key="topbar-quick-travel-btn"
            onClick={() => {
              playClick();
              onOpenQuickTravel();
            }}
            title={t('topbar.quickTravelTitle')}
            aria-label={t('topbar.quickTravelTitle')}
            className="inline-flex items-center gap-1.5 px-2 sm:px-2.5 h-8 bg-[#182036] hover:bg-[#232f4f] border border-[#3a4770] text-slate-200 hover:text-white text-[11px] font-bold cursor-pointer whitespace-nowrap"
          >
            <Search className="w-3.5 h-3.5 text-amber-300 shrink-0" aria-hidden="true" />
            <span className="hidden md:inline">{t('topbar.quickTravelLabel')}</span>
            <kbd className="hidden lg:inline px-1 py-0.2 bg-[#121624] border border-[#3a4770] text-[9px] font-mono-num text-slate-400">
              Ctrl+K
            </kbd>
          </button>

          <button
            type="button"
            data-testid="topbar-system-btn"
            data-focus-key="topbar-system-btn"
            onClick={() => {
              playClick();
              onOpenSystemDrawer();
            }}
            title={t('topbar.systemTitle')}
            aria-label={t('topbar.systemTitle')}
            className="relative inline-flex items-center justify-center w-8 h-8 bg-[#182036] hover:bg-[#232f4f] border border-[#3a4770] text-slate-200 hover:text-white cursor-pointer"
          >
            <Settings className="w-4 h-4 shrink-0" aria-hidden="true" />
            {hasSystemUrgentDot && (
              <span
                data-testid="topbar-system-urgent-dot"
                aria-label="urgent"
                className="absolute -top-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-[#FB7185] border border-[#121624]"
              />
            )}
          </button>
        </div>
      </div>
    </header>
  );
};
