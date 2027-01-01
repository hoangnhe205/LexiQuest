import React, { useState } from 'react';
import { CalendarClock, FileText, ListChecks, Sparkles, TowerControl } from 'lucide-react';
import { useI18n } from '../../contexts/I18nContext';
import type { ChapterId, EncounterNode, HeroSaveState, LabyrinthNode, LabyrinthRunState } from '../../types/game';
import type { AcademicCategoryFilter } from '../../data/globalAcademicDeck';
import type { AffixOverrideStore } from '../../utils/mechanicalAffixes';
import type { DocDungeonKeyTerm } from '../../utils/docDungeon';
import { computeHeroStats } from '../../utils/stats';
import { playClick } from '../../utils/sfx8bit';
import { WorldMapView } from '../WorldMapView';
import { DailyDungeonView } from '../DailyDungeonView';
import { EndlessTowerModal } from '../EndlessTowerModal';
import { BossRushModal, type BossRushRunSummary } from '../BossRushModal';
import { LabyrinthModal, type LabyrinthRunSummary } from '../LabyrinthModal';
import { CustomDungeonModal } from '../CustomDungeonModal';
import { DocDungeonModal } from '../DocDungeonModal';
import { DailyQuestsModal } from '../DailyQuestsModal';
import { ClozeDeductionModal, type ClozeSolvedPayload } from '../ClozeDeductionModal';
import type { DailyQuestDef } from '../../utils/dailyQuests';
import { WorkbenchShell } from './WorkbenchShell';

export interface AdventureAtlasWorkbenchProps {
  activeTab: string;
  onSelectTab: (tabId: string) => void;
  onClose: () => void;
  isInert: boolean;
  subSheetId: string | null;
  onOpenSubSheet: (id: string) => void;
  onCloseSubSheet: () => void;
  hero: HeroSaveState;
  selectedChapter: ChapterId;
  onSelectChapter: (ch: ChapterId) => void;
  onStartEncounter: (encounter: EncounterNode) => void;
  onToggleSound: () => void;
  onOpenForge: () => void;
  lastDailyDungeonNotice: string | null;
  onClearDailyDungeonNotice: () => void;
  onStartTowerFloor: (floor: number, resetRun?: boolean) => void;
  bossRushSummary: BossRushRunSummary | null;
  onStartBossRush: () => void;
  onClearBossRushSummary: () => void;
  labyrinthSummary: LabyrinthRunSummary | null;
  onStartNewLabyrinthRun: () => void;
  onUpdateLabyrinthRun: (nextRun: LabyrinthRunState) => void;
  onEnterLabyrinthCombat: (run: LabyrinthRunState, node: LabyrinthNode) => void;
  onAbandonLabyrinthRun: () => void;
  onClearLabyrinthSummary: () => void;
  hasActiveLabyrinthRun: boolean;
  customClearedIds: string[];
  hasCompletedStory: boolean;
  defaultAuthorName: string;
  onLikeCommunityDungeon: (dungeonId: string) => void;
  pendingSharedDungeonCode: string | null;
  onClearSharedDungeonCode: () => void;
  onSaveDocKeyTerms: (terms: DocDungeonKeyTerm[], sourceTitleVi: string) => number;
  onClaimDailyQuest: (quest: DailyQuestDef) => void;
  onStartAcademicArena: (cat: AcademicCategoryFilter) => void;
  affixOverrides: AffixOverrideStore;
  clozeClearedIds: string[];
  onClozeSolved: (payload: ClozeSolvedPayload, onLabSolved?: () => void) => void;
  urgentTabId?: string | null;
}

export const AdventureAtlasWorkbench: React.FC<AdventureAtlasWorkbenchProps> = ({
  activeTab,
  onSelectTab,
  onClose,
  isInert,
  subSheetId,
  onOpenSubSheet,
  onCloseSubSheet,
  hero,
  selectedChapter,
  onSelectChapter,
  onStartEncounter,
  onToggleSound,
  onOpenForge,
  lastDailyDungeonNotice,
  onClearDailyDungeonNotice,
  onStartTowerFloor,
  bossRushSummary,
  onStartBossRush,
  onClearBossRushSummary,
  labyrinthSummary,
  onStartNewLabyrinthRun,
  onUpdateLabyrinthRun,
  onEnterLabyrinthCombat,
  onAbandonLabyrinthRun,
  onClearLabyrinthSummary,
  hasActiveLabyrinthRun,
  customClearedIds,
  hasCompletedStory,
  defaultAuthorName,
  onLikeCommunityDungeon,
  pendingSharedDungeonCode,
  onClearSharedDungeonCode,
  onSaveDocKeyTerms,
  onClaimDailyQuest,
  onStartAcademicArena,
  affixOverrides,
  clozeClearedIds,
  onClozeSolved,
  urgentTabId,
}) => {
  const { lang, t } = useI18n();
  const [dailyOrTower, setDailyOrTower] = useState<'daily' | 'tower'>('daily');
  const [labClozeCtx, setLabClozeCtx] = useState<{
    encounterId: string;
    onSolved: () => void;
  } | null>(null);

  const heroStats = {
    level: hero.level,
    clearedStagesCount: new Set(hero.clearedNodeIds).size,
    clearedChapter1Boss: hero.clearedNodeIds.includes('meadow-stage-36'),
  };

  return (
    <>
      <WorkbenchShell
        workbenchId="atlas"
        activeTab={activeTab}
        onSelectTab={onSelectTab}
        onClose={onClose}
        isInert={isInert}
        heroStats={heroStats}
        urgentTabId={urgentTabId}
      >
        {activeTab === 'campaign' && (
          <div className="space-y-3">
            {/* Compact contextual sub-actions inside Campaign tab */}
            <div className="flex flex-wrap items-center gap-2 px-2 py-2 bg-[#161c2e] border border-[#2f3958]">
              <button
                type="button"
                data-testid="atlas-open-custom-dungeon"
                onClick={() => {
                  playClick();
                  onOpenSubSheet('custom_dungeon');
                }}
                className="pixel-btn inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#1d2842] hover:bg-[#273659] border-emerald-400/70 text-emerald-200 text-xs font-bold cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                {t('menu.aiDungeon')}
              </button>
              <button
                type="button"
                data-testid="atlas-open-doc-dungeon"
                onClick={() => {
                  playClick();
                  onOpenSubSheet('doc_dungeon');
                }}
                className="pixel-btn inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#1d2842] hover:bg-[#273659] border-amber-400/70 text-amber-200 text-xs font-bold cursor-pointer"
              >
                <FileText className="w-3.5 h-3.5" aria-hidden="true" />
                {t('menu.docDungeon')}
              </button>
              <button
                type="button"
                onClick={() => {
                  playClick();
                  onStartAcademicArena('all');
                }}
                className="pixel-btn inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#1d2842] hover:bg-[#273659] border-sky-400/70 text-sky-200 text-xs font-bold cursor-pointer"
              >
                🎓 {lang === 'en' ? 'Academic Arena' : 'Đấu Trường Học Thuật'}
              </button>
            </div>

            <WorldMapView
              hero={hero}
              selectedChapter={selectedChapter}
              onSelectChapter={onSelectChapter}
              onStartEncounter={onStartEncounter}
              onToggleSound={onToggleSound}
              onNavigateForge={onOpenForge}
              onOpenDailyDungeon={() => onSelectTab('daily_tower')}
              onOpenCustomDungeon={() => onOpenSubSheet('custom_dungeon')}
            />
          </div>
        )}

        {activeTab === 'daily_tower' && (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 px-2 py-2 bg-[#161c2e] border border-[#2f3958]">
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    playClick();
                    setDailyOrTower('daily');
                  }}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 border text-xs font-bold cursor-pointer ${
                    dailyOrTower === 'daily'
                      ? 'bg-cyan-950/80 border-cyan-400 text-cyan-200'
                      : 'bg-[#121624] border-[#343e5c] text-slate-300 hover:text-white'
                  }`}
                >
                  <CalendarClock className="w-3.5 h-3.5" aria-hidden="true" />
                  Daily Dungeon
                </button>
                <button
                  type="button"
                  onClick={() => {
                    playClick();
                    setDailyOrTower('tower');
                  }}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 border text-xs font-bold cursor-pointer ${
                    dailyOrTower === 'tower'
                      ? 'bg-violet-950/80 border-violet-400 text-violet-200'
                      : 'bg-[#121624] border-[#343e5c] text-slate-300 hover:text-white'
                  }`}
                >
                  <TowerControl className="w-3.5 h-3.5" aria-hidden="true" />
                  {t('menu.tower')}
                </button>
              </div>
              <button
                type="button"
                onClick={() => {
                  playClick();
                  onOpenSubSheet('daily_quests');
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#1d2842] hover:bg-[#273659] border border-amber-400/70 text-amber-200 text-xs font-bold cursor-pointer"
              >
                <ListChecks className="w-3.5 h-3.5" aria-hidden="true" />
                {lang === 'en' ? 'Daily Quests' : 'Nhiệm Vụ Ngày'}
              </button>
            </div>

            {dailyOrTower === 'daily' ? (
              <DailyDungeonView
                hero={hero}
                lastNotice={lastDailyDungeonNotice}
                onClearNotice={onClearDailyDungeonNotice}
                onStartDailyDungeon={(encounter) => {
                  onClearDailyDungeonNotice();
                  onStartEncounter(encounter);
                }}
              />
            ) : (
              <div className="workbench-modal-host">
                <EndlessTowerModal
                  hero={hero}
                  onStartFloor={onStartTowerFloor}
                  onClose={() => onSelectTab('campaign')}
                />
              </div>
            )}
          </div>
        )}

        {activeTab === 'boss_rush' && (
          <div className="space-y-3">
            {!heroStats.clearedChapter1Boss && hero.level < 8 && (
              <div className="px-3 py-2 bg-amber-950/40 border border-amber-400/50 text-amber-200 text-xs">
                {lang === 'en'
                  ? 'Preview Mode — Recommended after Lv.8 or clearing Chapter 1 Boss.'
                  : 'Chế độ Xem trước — Gợi ý tham gia từ Lv.8+ hoặc sau khi hạ Boss Chương 1.'}
              </div>
            )}
            <div className="workbench-modal-host">
              <BossRushModal
                hero={hero}
                summary={bossRushSummary}
                onStartRun={onStartBossRush}
                onClearSummary={onClearBossRushSummary}
                onClose={onClose}
              />
            </div>
          </div>
        )}

        {activeTab === 'labyrinth' && (
          <div className="space-y-3">
            {!hasActiveLabyrinthRun && !heroStats.clearedChapter1Boss && hero.level < 8 && (
              <div className="px-3 py-2 bg-amber-950/40 border border-amber-400/50 text-amber-200 text-xs">
                {lang === 'en'
                  ? 'Preview Mode — Recommended after Lv.8 or clearing Chapter 1 Boss.'
                  : 'Chế độ Xem trước — Gợi ý tham gia từ Lv.8+ hoặc sau khi hạ Boss Chương 1.'}
              </div>
            )}
            <div className="workbench-modal-host">
              <LabyrinthModal
                hero={hero}
                summary={labyrinthSummary}
                onStartNewRun={onStartNewLabyrinthRun}
                onUpdateRun={onUpdateLabyrinthRun}
                onEnterCombatNode={onEnterLabyrinthCombat}
                onAbandonRun={onAbandonLabyrinthRun}
                onClearSummary={() => {
                  onClearLabyrinthSummary();
                }}
                onOpenLabyrinthCloze={(seed, onSolvedCallback) => {
                  const ids = [
                    'cloze-en-01',
                    'cloze-en-02',
                    'cloze-en-03',
                    'cloze-en-04',
                    'cloze-en-05',
                    'cloze-en-06',
                    'cloze-en-07',
                    'cloze-en-08',
                  ];
                  const pickedId = ids[Math.abs(Math.floor(seed)) % ids.length];
                  setLabClozeCtx({
                    encounterId: pickedId,
                    onSolved: onSolvedCallback,
                  });
                  onOpenSubSheet('labyrinth_cloze');
                }}
                onClose={onClose}
              />
            </div>
          </div>
        )}
      </WorkbenchShell>

      {/* Layer-3 SubSheets (rendered outside inert WorkbenchShell) */}
      {subSheetId === 'custom_dungeon' && (
        <CustomDungeonModal
          clearedStageIds={customClearedIds}
          hasCompletedStory={hasCompletedStory}
          unwrittenIslandsCleared={hero.unwrittenIslandsCleared ?? 0}
          defaultAuthorName={defaultAuthorName}
          likedCommunityDungeonIds={hero.likedCommunityDungeonIds ?? []}
          onLikeCommunityDungeon={onLikeCommunityDungeon}
          onStartEncounter={onStartEncounter}
          onClose={onCloseSubSheet}
        />
      )}

      {subSheetId === 'doc_dungeon' && (
        <DocDungeonModal
          initialShareCode={pendingSharedDungeonCode}
          defaultAuthorName={defaultAuthorName}
          onStartEncounter={onStartEncounter}
          onSaveKeyTermsToLexicon={onSaveDocKeyTerms}
          onClose={() => {
            onClearSharedDungeonCode();
            onCloseSubSheet();
          }}
        />
      )}

      {subSheetId === 'daily_quests' && (
        <DailyQuestsModal
          hero={hero}
          onClaimQuest={onClaimDailyQuest}
          onClose={onCloseSubSheet}
        />
      )}

      {subSheetId === 'labyrinth_cloze' && (
        <ClozeDeductionModal
          equippedItems={Object.values(computeHeroStats(hero).equippedItems)}
          affixOverrides={affixOverrides}
          clearedIds={clozeClearedIds}
          initialEncounterId={labClozeCtx?.encounterId}
          singleEncounterMode={Boolean(labClozeCtx)}
          isLabyrinthEvent={Boolean(labClozeCtx)}
          onSolved={(payload) => onClozeSolved(payload, labClozeCtx?.onSolved)}
          onClose={() => {
            setLabClozeCtx(null);
            onCloseSubSheet();
          }}
        />
      )}
    </>
  );
};
