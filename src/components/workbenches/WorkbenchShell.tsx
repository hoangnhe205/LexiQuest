import React, { useEffect, useMemo } from 'react';
import {
  FocusContext,
  useFocusable,
} from '@noriginmedia/norigin-spatial-navigation';
import { Lock, X } from 'lucide-react';
import { useI18n } from '../../contexts/I18nContext';
import { useInertRef } from '../../context/ScreenStackContext';
import { useOptionalInputModality } from '../../context/SpatialNavProvider';
import { isTypingTarget } from '../../utils/battleHotkeys';
import type { WorkbenchId } from '../../utils/screenStack';
import { playClick } from '../../utils/sfx8bit';
import { SpatialFocusItem } from '../ui/SpatialFocusItem';
import {
  getTabUnlockState,
  getWorkbenchDef,
  type TabUnlockHeroStats,
} from '../../utils/workbenchCatalog';

export interface WorkbenchShellProps {
  workbenchId: WorkbenchId;
  activeTab: string;
  onSelectTab: (tabId: string) => void;
  onClose: () => void;
  isInert?: boolean;
  variant?: 'modal' | 'drawer';
  headerExtra?: React.ReactNode;
  heroStats?: TabUnlockHeroStats;
  urgentTabId?: string | null;
  children: React.ReactNode;
}

/**
 * Shared chrome for the 5 Unified Workbenches and the System Quick Drawer.
 * - Intentionally omits `role="dialog"` so embedded modals that declare `role="dialog"`
 *   never trigger duplicate dialog strict-mode violations.
 * - Supports `[` / `]` keyboard tab switching and Gamepad `LB` / `RB` tab switching.
 * - Applies native `inert` when a Layer-3 SubSheet is open above this Workbench.
 */
export const WorkbenchShell: React.FC<WorkbenchShellProps> = ({
  workbenchId,
  activeTab,
  onSelectTab,
  onClose,
  isInert = false,
  variant = 'modal',
  headerExtra,
  heroStats,
  urgentTabId = null,
  children,
}) => {
  const { lang, t } = useI18n();
  const inputCtx = useOptionalInputModality();
  const def = getWorkbenchDef(workbenchId);
  const inertRef = useInertRef<HTMLDivElement>(isInert);
  const tabIds = useMemo(() => def.tabs.map((tab) => tab.id), [def.tabs]);
  const { ref: wbFocusRef, focusKey: wbFocusKey } = useFocusable({
    focusKey: `WORKBENCH_${workbenchId.toUpperCase()}`,
    isFocusBoundary: true,
    saveLastFocusedChild: true,
    autoRestoreFocus: true,
    focusable: !isInert,
  });

  // Keyboard `[` / `]` rapid tab cycling when active & not inert
  useEffect(() => {
    if (isInert || tabIds.length <= 1) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.ctrlKey || event.metaKey || event.altKey) return;
      if (isTypingTarget(event.target)) return;
      if (event.key !== '[' && event.key !== ']') return;

      const idx = Math.max(0, tabIds.indexOf(activeTab));
      const delta = event.key === ']' ? 1 : -1;
      const nextIdx = (idx + delta + tabIds.length) % tabIds.length;
      const nextTab = tabIds[nextIdx];
      if (nextTab && nextTab !== activeTab) {
        event.preventDefault();
        playClick();
        onSelectTab(nextTab);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeTab, isInert, onSelectTab, tabIds]);

  const title = lang === 'en' ? def.titleEn : def.titleVi;
  const isDrawer = variant === 'drawer';
  const closeHint =
    inputCtx?.modality === 'gamepad' ? inputCtx.getGlyph('CANCEL') : 'Esc';
  const tabHint =
    inputCtx?.modality === 'gamepad'
      ? `${inputCtx.getGlyph('TAB_PREV')} / ${inputCtx.getGlyph('TAB_NEXT')}`
      : '[ / ] · LB / RB';

  return (
    <FocusContext.Provider value={wbFocusKey}>
      <div
        ref={inertRef}
        data-testid={`workbench-${workbenchId}`}
        data-workbench-inert={isInert ? 'true' : 'false'}
        className={
          isDrawer
            ? 'fixed inset-0 z-40 flex justify-end bg-black/70 backdrop-blur-xs overflow-hidden'
            : 'fixed inset-0 z-40 flex items-stretch md:items-center justify-center md:p-3 lg:p-4 bg-black/75 backdrop-blur-xs overflow-hidden'
        }
        onClick={(e) => {
          if (e.target === e.currentTarget && !isInert) {
            playClick();
            onClose();
          }
        }}
      >
        <section
          ref={wbFocusRef}
          aria-label={title}
        className={
          isDrawer
            ? 'relative flex flex-col w-full max-w-2xl h-full bg-[#121624] border-l-2 border-[#3a4569] shadow-2xl overflow-hidden'
            : 'relative flex flex-col w-full md:max-w-[1260px] h-full md:h-[min(92vh,880px)] bg-[#121624] md:lq-panel-9slice shadow-2xl overflow-hidden'
        }
      >
        {/* Workbench Header */}
        <header className="shrink-0 flex items-center justify-between gap-2 px-3 sm:px-4 h-12 bg-[#161c2e] border-b border-[#343e5c]">
          <div className="flex items-center gap-2 min-w-0">
            <span className="text-base sm:text-lg shrink-0" aria-hidden="true">
              {def.icon}
            </span>
            <h2
              className="lq-font-display font-pixel text-xs sm:text-sm truncate"
              style={{ color: def.accentColor }}
            >
              {title}
            </h2>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {headerExtra}
            <button
              type="button"
              data-testid="workbench-close-btn"
              onClick={() => {
                playClick();
                onClose();
              }}
              aria-label={t('workbench.closeAria')}
              className="pixel-btn inline-flex items-center gap-1.5 px-2.5 h-8 bg-[#1e2640] hover:bg-[#2a3457] border border-[#43507a] text-slate-200 hover:text-white text-[11px] font-bold cursor-pointer"
            >
              <X className="w-3.5 h-3.5" aria-hidden="true" />
              <span className="hidden sm:inline font-mono-num">{closeHint}</span>
            </button>
          </div>
        </header>

        {/* Horizontal Tab Bar (<= 4 tabs, touch-friendly, zero horizontal page overflow) */}
        <nav
          role="tablist"
          aria-label={`${title} tabs`}
          className="shrink-0 flex items-center gap-1 px-2 sm:px-3 py-1.5 bg-[#14192a] border-b border-[#2c3552] overflow-x-auto"
        >
          {def.tabs.map((tab) => {
            const active = activeTab === tab.id;
            const unlock = heroStats
              ? getTabUnlockState(tab.id, heroStats)
              : null;
            const showEndgameHint = unlock && !unlock.unlocked;
            const hasUrgent = urgentTabId === tab.id;
            const label =
              lang === 'en'
                ? tab.shortLabelEn ?? tab.labelEn
                : tab.shortLabelVi ?? tab.labelVi;
            const fullLabel = lang === 'en' ? tab.labelEn : tab.labelVi;

            return (
              <SpatialFocusItem
                key={tab.id}
                focusKey={`wb-${workbenchId}-tab-${tab.id}`}
                role="tab"
                aria-selected={active}
                testId={`workbench-tab-${tab.id}`}
                title={fullLabel}
                onClick={() => {
                  if (tab.id !== activeTab) {
                    playClick();
                    onSelectTab(tab.id);
                  }
                }}
                onActivate={() => {
                  if (tab.id !== activeTab) {
                    playClick();
                    onSelectTab(tab.id);
                  }
                }}
                className={`relative shrink-0 inline-flex items-center gap-1.5 px-2.5 sm:px-3 min-h-[38px] border text-[11px] sm:text-xs font-bold whitespace-nowrap cursor-pointer transition-colors ${
                  active
                    ? 'bg-[#232d4a] border-amber-400/90 text-amber-200'
                    : 'bg-[#192036] border-[#2e3857] text-slate-300 hover:bg-[#212944] hover:text-white'
                }`}
              >
                <span aria-hidden="true">{tab.icon}</span>
                <span className="hidden sm:inline">{fullLabel}</span>
                <span className="sm:hidden">{label}</span>
                {showEndgameHint && (
                  <span className="hidden md:inline-flex items-center gap-0.5 px-1 py-0.5 text-[9px] font-mono-num bg-[#121624] border border-amber-400/50 text-amber-300">
                    <Lock className="w-2.5 h-2.5" aria-hidden="true" />
                    {lang === 'en' ? unlock.badgeEn : unlock.badgeVi}
                  </span>
                )}
                {hasUrgent && (
                  <span
                    aria-label="urgent"
                    className="w-2 h-2 rounded-full bg-[#FB7185] shrink-0"
                  />
                )}
              </SpatialFocusItem>
            );
          })}

          <span className="hidden lg:inline-flex ml-auto text-[10px] font-mono-num text-slate-500 px-2 whitespace-nowrap">
            {tabHint}
          </span>
        </nav>

        {/* Independent Scroll Content Area */}
        <div
          data-testid={`workbench-content-${workbenchId}`}
          className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden p-2 sm:p-4 pb-8"
        >
          {children}
        </div>
        </section>
      </div>
    </FocusContext.Provider>
  );
};
