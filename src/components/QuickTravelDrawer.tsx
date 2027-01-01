import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  FocusContext,
  useFocusable,
} from '@noriginmedia/norigin-spatial-navigation';
import { Search, X } from 'lucide-react';
import { useI18n } from '../contexts/I18nContext';
import { useOptionalInputModality } from '../context/SpatialNavProvider';
import type { WorkbenchId } from '../utils/screenStack';
import { playClick } from '../utils/sfx8bit';
import { SpatialFocusItem } from './ui/SpatialFocusItem';
import {
  MAIN_WORKBENCH_IDS,
  WORKBENCH_CATALOG,
  searchQuickTravelEntries,
  type ActiveTargetLang,
  type QuickTravelEntry,
} from '../utils/workbenchCatalog';

export interface QuickTravelDrawerProps {
  activeTargetLang: ActiveTargetLang;
  onSelectEntry: (entry: QuickTravelEntry) => void;
  onClose: () => void;
}

export const QuickTravelDrawer: React.FC<QuickTravelDrawerProps> = ({
  activeTargetLang,
  onSelectEntry,
  onClose,
}) => {
  const { lang, t } = useI18n();
  const inputCtx = useOptionalInputModality();
  const [query, setQuery] = useState('');
  const inputRef = useRef<HTMLInputElement | null>(null);
  const { ref: qtFocusRef, focusKey: qtFocusKey } = useFocusable({
    focusKey: 'QUICK_TRAVEL_DRAWER',
    isFocusBoundary: true,
    saveLastFocusedChild: true,
    autoRestoreFocus: true,
  });

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  const allMatches = useMemo(
    () => searchQuickTravelEntries(query, activeTargetLang, lang),
    [query, activeTargetLang, lang]
  );

  const groupedByMain = useMemo(() => {
    const map: Record<WorkbenchId, QuickTravelEntry[]> = {
      atlas: [],
      armory: [],
      academy: [],
      hall: [],
      chronicle: [],
      system: [],
    };
    for (const item of allMatches) {
      map[item.workbenchId].push(item);
    }
    return map;
  }, [allMatches]);

  const handleChoose = (entry: QuickTravelEntry) => {
    playClick();
    onSelectEntry(entry);
  };

  const closeHint =
    inputCtx?.modality === 'gamepad' ? inputCtx.getGlyph('CANCEL') : 'Esc';

  return (
    <FocusContext.Provider value={qtFocusKey}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label={t('quickTravel.title')}
        data-testid="quick-travel-drawer"
        className="fixed inset-0 z-50 bg-black/80 backdrop-blur-xs flex items-start justify-center p-2 sm:p-5 pt-8 sm:pt-14 overflow-y-auto"
        onClick={(e) => {
          if (e.target === e.currentTarget) {
            playClick();
            onClose();
          }
        }}
      >
        <div
          ref={qtFocusRef}
          className="pixel-panel w-full max-w-6xl bg-[#141a2c] border-2 border-amber-400/80 shadow-2xl overflow-hidden"
        >
        {/* Search Header */}
        <div className="flex items-center gap-2.5 px-3 sm:px-4 py-3 bg-[#192138] border-b border-[#343e5c]">
          <Search className="w-4 h-4 text-amber-300 shrink-0" aria-hidden="true" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && allMatches.length > 0) {
                e.preventDefault();
                handleChoose(allMatches[0]);
              }
            }}
            data-testid="quick-travel-search"
            placeholder={t('quickTravel.placeholder')}
            className="flex-1 min-w-0 bg-transparent text-sm text-white placeholder:text-slate-400 focus:outline-none"
          />
          <span className="hidden sm:inline text-[10px] font-mono-num text-slate-400 px-1.5 py-0.5 bg-[#121624] border border-[#343e5c]">
            {closeHint}
          </span>
          <button
            type="button"
            onClick={() => {
              playClick();
              onClose();
            }}
            aria-label={t('workbench.closeAria')}
            className="p-1 text-slate-400 hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        {/* Content: 5 Category Columns + Compact System Row */}
        <div className="p-3 sm:p-4 max-h-[72vh] overflow-y-auto space-y-4">
          {allMatches.length === 0 ? (
            <div className="py-10 text-center text-sm text-slate-400">
              {t('quickTravel.empty')}
            </div>
          ) : (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
                {MAIN_WORKBENCH_IDS.map((wbId) => {
                  const def = WORKBENCH_CATALOG[wbId];
                  const items = groupedByMain[wbId];
                  if (items.length === 0 && query.trim().length > 0) {
                    return null;
                  }
                  return (
                    <div
                      key={wbId}
                      className="bg-[#111626] border border-[#2b3554] p-2.5 space-y-1.5"
                    >
                      <div
                        className="font-pixel text-[11px] flex items-center gap-1.5 px-1 pb-1 border-b border-[#252e48]"
                        style={{ color: def.accentColor }}
                      >
                        <span aria-hidden="true">{def.icon}</span>
                        <span className="truncate">
                          {lang === 'en' ? def.titleEn : def.titleVi}
                        </span>
                      </div>
                      <div className="space-y-1">
                        {items.map((entry) => (
                          <SpatialFocusItem
                            key={entry.id}
                            focusKey={`qt-item-${entry.id}`}
                            testId={`quick-travel-item-${entry.id.replace(/:/g, '-')}`}
                            onClick={() => handleChoose(entry)}
                            onActivate={() => handleChoose(entry)}
                            className="w-full text-left px-2 py-1.5 bg-[#182036] hover:bg-[#232f50] border border-transparent hover:border-amber-400/70 transition-colors cursor-pointer space-y-0.5"
                          >
                            <div className="text-xs font-bold text-slate-100 flex items-center gap-1.5 truncate">
                              <span aria-hidden="true">{entry.icon}</span>
                              <span className="truncate">{entry.label}</span>
                            </div>
                            <p className="text-[10px] text-slate-400 line-clamp-1">
                              {entry.desc}
                            </p>
                          </SpatialFocusItem>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>

              {groupedByMain.system.length > 0 && (
                <div className="bg-[#111626] border border-[#2b3554] p-2.5 space-y-2">
                  <div className="font-pixel text-[11px] text-slate-300 flex items-center gap-1.5 px-1">
                    <span aria-hidden="true">⚙️</span>
                    <span>
                      {lang === 'en'
                        ? WORKBENCH_CATALOG.system.titleEn
                        : WORKBENCH_CATALOG.system.titleVi}
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {groupedByMain.system.map((entry) => (
                      <SpatialFocusItem
                        key={entry.id}
                        focusKey={`qt-sys-${entry.id}`}
                        testId={`quick-travel-item-${entry.id.replace(/:/g, '-')}`}
                        onClick={() => handleChoose(entry)}
                        onActivate={() => handleChoose(entry)}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1.5 bg-[#182036] hover:bg-[#232f50] border border-[#343e5c] hover:border-amber-400/70 text-xs font-bold text-slate-200 cursor-pointer"
                      >
                        <span aria-hidden="true">{entry.icon}</span>
                        <span>{entry.label}</span>
                      </SpatialFocusItem>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}
        </div>

        {/* Footer Hint */}
        <div className="px-3 sm:px-4 py-2 bg-[#111626] border-t border-[#2b3554] flex flex-wrap items-center justify-between gap-2 text-[10px] font-mono-num text-slate-400">
          <span>
            {lang === 'en'
              ? `Filtered for ${activeTargetLang.toUpperCase()} pack · Accent-insensitive search`
              : `Đang lọc theo gói ${activeTargetLang.toUpperCase()} · Tìm không dấu VI/EN`}
          </span>
          <span>Ctrl+K / M · Enter · {closeHint}</span>
        </div>
        </div>
      </div>
    </FocusContext.Provider>
  );
};
