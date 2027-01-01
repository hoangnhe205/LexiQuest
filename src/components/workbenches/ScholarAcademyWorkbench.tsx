import React, { useMemo, useState } from 'react';
import {
  Brain,
  BookMarked,
  Globe2,
  GraduationCap,
  Headphones,
  MessageSquare,
  Mic,
  Sparkles,
  Sprout,
  Star,
  BarChart3,
  FileText,
} from 'lucide-react';
import { useI18n } from '../../contexts/I18nContext';
import type {
  CefrExamResult,
  ChapterId,
  EncounterNode,
  HeroSaveState,
} from '../../types/game';
import type {
  ConceptLanguage,
  ConceptSource,
  FsrsMemoryStore,
} from '../../utils/fsrsMemoryHub';
import type { AffixOverrideStore } from '../../utils/mechanicalAffixes';
import type { WeaknessTargetAction } from '../../utils/learningAnalytics';
import type { ConstellationRecommendedAction } from '../../utils/masteryConstellation';
import type { SrsRating } from '../../utils/srs';
import type { BlitzCompletionPayload, BlitzRewardOutcome } from '../../types/game';
import type { QuickBlitzRequest } from '../LexiconView';
import type { CapturedWebWordItem } from '../CapturedWordsModal';
import type { DocDungeonKeyTerm } from '../../utils/docDungeon';
import type { FluencyBlitzSummary } from '../FluencyBlitzModal';
import type { ClozeSolvedPayload } from '../ClozeDeductionModal';
import type { RoleplayDuelCompletionPayload } from '../RoleplayDuelModal';
import type { RoleplayCompletionPayload } from '../RoleplayTavernModal';
import type { ShadowingCompletionPayload } from '../ShadowingCoachModal';
import type { ScrollDebugCompletionPayload } from '../ScrollDebuggerModal';
import {
  getVisibleSkillTools,
  type ActiveTargetLang,
  type SkillToolId,
} from '../../utils/workbenchCatalog';
import { computeHeroStats } from '../../utils/stats';
import { playClick } from '../../utils/sfx8bit';
import { MemoryHubModal } from '../MemoryHubModal';
import { ScholarEstateModal } from '../ScholarEstateModal';
import { LexiconView } from '../LexiconView';
import { CapturedWordsModal } from '../CapturedWordsModal';
import { FluencyBlitzModal } from '../FluencyBlitzModal';
import { LanguageWeaponLabModal } from '../LanguageWeaponLabModal';
import { ClozeDeductionModal } from '../ClozeDeductionModal';
import { ScrollDebuggerModal } from '../ScrollDebuggerModal';
import { CefrExamModal } from '../CefrExamModal';
import { ToneBladeModal } from '../ToneBladeModal';
import { CelestialBrushModal } from '../CelestialBrushModal';
import { RoleplayDuelModal } from '../RoleplayDuelModal';
import { RoleplayTavernModal } from '../RoleplayTavernModal';
import { ShadowingCoachModal } from '../ShadowingCoachModal';
import { AudioPodcastModal } from '../AudioPodcastModal';
import { DocDungeonModal } from '../DocDungeonModal';
import { CustomDungeonModal } from '../CustomDungeonModal';
import { AnalyticsView } from '../AnalyticsView';
import { MasteryConstellationModal } from '../MasteryConstellationModal';
import { LearningAnalyticsModal } from '../LearningAnalyticsModal';
import { getFsrsMemorySummary } from '../../utils/fsrsMemoryHub';
import { WorkbenchShell } from './WorkbenchShell';

export interface PracticeReviewPayload {
  word: string;
  meaningVi: string;
  meaningEn?: string;
  exampleEn?: string;
  phonetic?: string;
  language: ConceptLanguage;
  source: ConceptSource;
  isCorrect: boolean;
  responseMs?: number;
  usedHint?: boolean;
}

export interface ScholarAcademyWorkbenchProps {
  activeTab: string;
  onSelectTab: (tabId: string) => void;
  onClose: () => void;
  isInert: boolean;
  subSheetId: string | null;
  onOpenSubSheet: (id: string) => void;
  onCloseSubSheet: () => void;
  onOpenLanguagePacks: () => void;
  activeTargetLang: ActiveTargetLang;
  activeLanguageBadge: string;
  hero: HeroSaveState;
  onUpdateHero: (nextHero: HeroSaveState) => void;
  onOpenGachaFromEstate: () => void;
  fsrsStore: FsrsMemoryStore;
  onHarvestDarkSeed: (conceptId: string, isCorrect: boolean) => void;
  onStartBountyHunt: () => void;
  onRecordPracticeReview: (payload: PracticeReviewPayload) => void;
  onCompleteFluencyBlitz: (summary: FluencyBlitzSummary) => void;
  isGamepadConnected: boolean;
  affixOverrides: AffixOverrideStore;
  clozeClearedIds: string[];
  onClozeSolved: (payload: ClozeSolvedPayload) => void;
  onCompleteScrollDebug: (payload: ScrollDebugCompletionPayload) => void;
  onSaveCefrResult: (result: CefrExamResult) => void;
  onSelectRecommendedChapter: (chId: ChapterId) => void;
  onCompleteRoleplayDuel: (payload: RoleplayDuelCompletionPayload) => void;
  onCompleteRoleplaySession: (payload: RoleplayCompletionPayload) => void;
  onCompleteShadowingAnalysis: (payload: ShadowingCompletionPayload) => void;
  onHuntShadowMimic: () => void;
  onReviewSrsWord: (wordKey: string, rating: SrsRating) => void;
  onCompleteBlitz: (payload: BlitzCompletionPayload) => BlitzRewardOutcome;
  quickBlitzRequest: QuickBlitzRequest | null;
  onClearQuickBlitz: () => void;
  onQuickReviewWeakWords: (wordKeys: string[]) => void;
  capturedWordsList: CapturedWebWordItem[];
  capturedWordsPendingCount: number;
  capturedWordsMasteredCount: number;
  onCapturedSyncCodeChanged: (code: string) => void;
  onQueueCapturedWordToSrs: (item: CapturedWebWordItem) => boolean;
  onMasterCapturedWordReward: (
    item: CapturedWebWordItem,
    reward: { xp: number; gold: number }
  ) => void;
  onCapturedCountsUpdated: (
    pending: number,
    mastered: number,
    updatedWords?: CapturedWebWordItem[]
  ) => void;
  onResetSave: () => void;
  onPatchWeaknessAction: (action: WeaknessTargetAction) => void;
  onMasteryRecommendedAction: (action: ConstellationRecommendedAction) => void;
  customClearedIds: string[];
  hasCompletedStory: boolean;
  defaultAuthorName: string;
  onLikeCommunityDungeon: (dungeonId: string) => void;
  onStartEncounter: (encounter: EncounterNode) => void;
  pendingSharedDungeonCode: string | null;
  onClearSharedDungeonCode: () => void;
  onSaveDocKeyTerms: (terms: DocDungeonKeyTerm[], sourceTitleVi: string) => number;
}

type MemorySubTab = 'fsrs' | 'estate' | 'lexicon' | 'web_loot';

export const ScholarAcademyWorkbench: React.FC<ScholarAcademyWorkbenchProps> = ({
  activeTab,
  onSelectTab,
  onClose,
  isInert,
  subSheetId,
  onOpenSubSheet,
  onCloseSubSheet,
  onOpenLanguagePacks,
  activeTargetLang,
  activeLanguageBadge,
  hero,
  onUpdateHero,
  onOpenGachaFromEstate,
  fsrsStore,
  onHarvestDarkSeed,
  onStartBountyHunt,
  onRecordPracticeReview,
  onCompleteFluencyBlitz,
  isGamepadConnected,
  affixOverrides,
  clozeClearedIds,
  onClozeSolved,
  onCompleteScrollDebug,
  onSaveCefrResult,
  onSelectRecommendedChapter,
  onCompleteRoleplayDuel,
  onCompleteRoleplaySession,
  onCompleteShadowingAnalysis,
  onHuntShadowMimic,
  onReviewSrsWord,
  onCompleteBlitz,
  quickBlitzRequest,
  onClearQuickBlitz,
  onQuickReviewWeakWords,
  capturedWordsList,
  capturedWordsPendingCount,
  capturedWordsMasteredCount,
  onCapturedSyncCodeChanged,
  onQueueCapturedWordToSrs,
  onMasterCapturedWordReward,
  onCapturedCountsUpdated,
  onResetSave,
  onPatchWeaknessAction,
  onMasteryRecommendedAction,
  customClearedIds,
  hasCompletedStory,
  defaultAuthorName,
  onLikeCommunityDungeon,
  onStartEncounter,
  pendingSharedDungeonCode,
  onClearSharedDungeonCode,
  onSaveDocKeyTerms,
}) => {
  const { lang, t } = useI18n();
  const [memorySubTab, setMemorySubTab] = useState<MemorySubTab>(() =>
    quickBlitzRequest ? 'lexicon' : 'fsrs'
  );

  const visibleSkillTools = useMemo(
    () => getVisibleSkillTools(activeTargetLang),
    [activeTargetLang]
  );
  const fsrsSummary = useMemo(() => getFsrsMemorySummary(fsrsStore), [fsrsStore]);

  const handleOpenSkillTool = (toolId: SkillToolId) => {
    playClick();
    onOpenSubSheet(toolId);
  };

  const langHeaderPill = (
    <button
      type="button"
      data-testid="academy-switch-lang-pack"
      onClick={() => {
        playClick();
        onOpenLanguagePacks();
      }}
      className="inline-flex items-center gap-1.5 px-2.5 h-8 bg-[#1a243d] hover:bg-[#243254] border border-cyan-400/70 text-cyan-200 text-[11px] font-bold cursor-pointer whitespace-nowrap"
    >
      <Globe2 className="w-3.5 h-3.5" aria-hidden="true" />
      <span className="font-mono-num">{activeLanguageBadge}</span>
      <span className="hidden md:inline">
        · {lang === 'en' ? 'Switch Pack' : 'Chuyển gói'}
      </span>
    </button>
  );

  return (
    <>
      <WorkbenchShell
        workbenchId="academy"
        activeTab={activeTab}
        onSelectTab={onSelectTab}
        onClose={onClose}
        isInert={isInert}
        headerExtra={langHeaderPill}
      >
        {activeTab === 'memory' && (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-1.5 px-2 py-2 bg-[#161c2e] border border-[#2f3958]">
              <button
                type="button"
                data-testid="academy-memory-subtab-fsrs"
                onClick={() => {
                  playClick();
                  setMemorySubTab('fsrs');
                }}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 border text-xs font-bold cursor-pointer ${
                  memorySubTab === 'fsrs'
                    ? 'bg-cyan-950/80 border-cyan-400 text-cyan-200'
                    : 'bg-[#121624] border-[#343e5c] text-slate-300 hover:text-white'
                }`}
              >
                <Brain className="w-3.5 h-3.5" aria-hidden="true" />
                FSRS-6 ({fsrsSummary.bountyCount + fsrsSummary.darkSeedCount})
              </button>
              <button
                type="button"
                data-testid="academy-memory-subtab-estate"
                onClick={() => {
                  playClick();
                  setMemorySubTab('estate');
                }}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 border text-xs font-bold cursor-pointer ${
                  memorySubTab === 'estate'
                    ? 'bg-emerald-950/80 border-emerald-400 text-emerald-200'
                    : 'bg-[#121624] border-[#343e5c] text-slate-300 hover:text-white'
                }`}
              >
                <Sprout className="w-3.5 h-3.5" aria-hidden="true" />
                {lang === 'en' ? 'SRS Garden' : 'Vườn SRS'}
              </button>
              <button
                type="button"
                data-testid="academy-memory-subtab-lexicon"
                onClick={() => {
                  playClick();
                  setMemorySubTab('lexicon');
                }}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 border text-xs font-bold cursor-pointer ${
                  memorySubTab === 'lexicon'
                    ? 'bg-amber-950/80 border-amber-400 text-amber-200'
                    : 'bg-[#121624] border-[#343e5c] text-slate-300 hover:text-white'
                }`}
              >
                <BookMarked className="w-3.5 h-3.5" aria-hidden="true" />
                {lang === 'en' ? 'Lexicon' : 'Sổ Từ Vựng'}
              </button>
              <button
                type="button"
                data-testid="academy-memory-subtab-webloot"
                onClick={() => {
                  playClick();
                  setMemorySubTab('web_loot');
                }}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 border text-xs font-bold cursor-pointer ${
                  memorySubTab === 'web_loot'
                    ? 'bg-violet-950/80 border-violet-400 text-violet-200'
                    : 'bg-[#121624] border-[#343e5c] text-slate-300 hover:text-white'
                }`}
              >
                <Globe2 className="w-3.5 h-3.5" aria-hidden="true" />
                {lang === 'en' ? 'Web Loot' : 'Từ Bắt Web'}
                {capturedWordsPendingCount > 0 && (
                  <span
                    data-testid="academy-captured-words-badge"
                    className="px-1.5 py-0.5 text-[10px] font-mono-num bg-violet-500 text-white"
                  >
                    {capturedWordsPendingCount}
                  </span>
                )}
              </button>
            </div>

            {memorySubTab === 'fsrs' && (
              <div className="workbench-modal-host">
                <MemoryHubModal
                  store={fsrsStore}
                  onHarvestDarkSeed={onHarvestDarkSeed}
                  onStartBountyHunt={onStartBountyHunt}
                  onOpenFluencyBlitz={() => onOpenSubSheet('fluency_blitz')}
                  onClose={onClose}
                />
              </div>
            )}

            {memorySubTab === 'estate' && (
              <div className="workbench-modal-host">
                <ScholarEstateModal
                  hero={hero}
                  onUpdateHero={onUpdateHero}
                  onOpenGachaAltar={onOpenGachaFromEstate}
                  onClose={() => setMemorySubTab('fsrs')}
                />
              </div>
            )}

            {memorySubTab === 'lexicon' && (
              <LexiconView
                hero={hero}
                onHuntShadowMimic={onHuntShadowMimic}
                onReviewSrsWord={onReviewSrsWord}
                onCompleteBlitz={onCompleteBlitz}
                quickBlitzRequest={quickBlitzRequest}
                onClearQuickBlitz={onClearQuickBlitz}
              />
            )}

            {memorySubTab === 'web_loot' && (
              <div className="workbench-modal-host">
                <CapturedWordsModal
                  hero={hero}
                  initialWords={capturedWordsList}
                  initialMasteredCount={capturedWordsMasteredCount}
                  onSyncCodeChanged={onCapturedSyncCodeChanged}
                  onQueueWordToSrs={onQueueCapturedWordToSrs}
                  onMasterWordReward={onMasterCapturedWordReward}
                  onCountsUpdated={onCapturedCountsUpdated}
                  onClose={() => setMemorySubTab('fsrs')}
                />
              </div>
            )}
          </div>
        )}

        {activeTab === 'skills' && (
          <div className="space-y-4">
            <div className="pixel-panel px-3 py-2.5 bg-[#161c2e] border-cyan-400/50 flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="text-slate-200">
                {lang === 'en' ? (
                  <>
                    Showing drills filtered for{' '}
                    <strong className="text-cyan-300">{activeTargetLang.toUpperCase()}</strong>{' '}
                    pack.
                  </>
                ) : (
                  <>
                    Đang lọc công cụ rèn kỹ năng cho gói{' '}
                    <strong className="text-cyan-300">{activeTargetLang.toUpperCase()}</strong>.
                  </>
                )}
              </div>
              <button
                type="button"
                data-testid="skills-switch-lang-btn"
                onClick={() => {
                  playClick();
                  onOpenLanguagePacks();
                }}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-[#1e2a47] hover:bg-[#283960] border border-cyan-400/70 text-cyan-200 font-bold cursor-pointer"
              >
                <Globe2 className="w-3.5 h-3.5" aria-hidden="true" />
                {t('workbench.switchLangPack')}
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {visibleSkillTools.map((tool) => (
                <button
                  key={tool.id}
                  type="button"
                  data-testid={`skill-tool-${tool.id}`}
                  onClick={() => handleOpenSkillTool(tool.id)}
                  className={`pixel-panel p-4 text-left flex flex-col justify-between gap-2.5 bg-[#151c30] border-2 cursor-pointer transition-colors ${tool.accentClass}`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-pixel text-xs sm:text-sm flex items-center gap-2">
                      <span aria-hidden="true">{tool.icon}</span>
                      {lang === 'en' ? tool.labelEn : tool.labelVi}
                    </span>
                    <span className="px-1.5 py-0.5 text-[10px] font-mono-num font-bold bg-[#121624] border border-[#343e5c] text-slate-300 shrink-0">
                      {tool.badge}
                    </span>
                  </div>
                  <p className="text-xs text-slate-300 leading-relaxed">
                    {lang === 'en' ? tool.descEn : tool.descVi}
                  </p>
                </button>
              ))}
            </div>
          </div>
        )}

        {activeTab === 'ai_studio' && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {[
              {
                id: 'roleplay_duel',
                testId: 'academy-open-roleplay-duel',
                icon: MessageSquare,
                titleVi: 'AI Đấu Khẩu Nhập Vai',
                titleEn: 'AI Roleplay Duel',
                descVi: 'Phản xạ nói/viết 5 lượt cùng NPC AI chấm rubric.',
                descEn: '5-turn spoken/written duel graded by AI rubric.',
                badge: 'AI',
                border: 'border-amber-400/75 hover:border-amber-300 text-amber-300',
              },
              {
                id: 'roleplay_tavern',
                testId: 'academy-open-roleplay-tavern',
                icon: MessageSquare,
                titleVi: 'Quán Trọ Nhập Vai AI',
                titleEn: 'AI Roleplay Tavern',
                descVi: '3 kịch bản giao tiếp đời sống & nhận Cuộn Triệu Hồi.',
                descEn: '3 situational NPC scenarios with summon ticket rewards.',
                badge: '3 SCENES',
                border: 'border-orange-400/75 hover:border-orange-300 text-orange-300',
              },
              {
                id: 'shadowing_coach',
                testId: 'academy-open-shadowing-coach',
                icon: Mic,
                titleVi: 'Phòng Shadowing AI',
                titleEn: 'AI Shadowing Coach',
                descVi: 'Thu âm & phân tích phát âm chi tiết từng âm tiết.',
                descEn: 'Record voice and get phoneme-level coaching feedback.',
                badge: 'MIC',
                border: 'border-sky-400/75 hover:border-sky-300 text-sky-300',
              },
              {
                id: 'audio_podcast',
                testId: 'academy-open-audio-podcast',
                icon: Headphones,
                titleVi: 'Nghe Rảnh Tay (Podcast)',
                titleEn: 'Hands-Free Podcast',
                descVi: 'Cassette ôn từ vựng lặp lại khi đang di chuyển.',
                descEn: 'Cassette audio playlist for hands-free vocabulary review.',
                badge: 'FM',
                border: 'border-cyan-400/75 hover:border-cyan-300 text-cyan-300',
              },
              {
                id: 'doc_dungeon',
                testId: 'academy-open-doc-dungeon',
                icon: FileText,
                titleVi: 'Hầm Ngục Tài Liệu',
                titleEn: 'Document Dungeon',
                descVi: 'Dán bài báo/IT/TOEIC dựng ải Boss AI & chia sẻ mã.',
                descEn: 'Paste any article/notes to spawn a shareable AI Boss.',
                badge: 'DOC AI',
                border: 'border-emerald-400/75 hover:border-emerald-300 text-emerald-300',
              },
              {
                id: 'custom_dungeon',
                testId: 'academy-open-custom-dungeon',
                icon: Sparkles,
                titleVi: 'Hầm Ngục AI Tự Tạo',
                titleEn: 'Custom AI Dungeon',
                descVi: 'Triệu hồi ải học theo chủ đề tùy ý bằng Gemini.',
                descEn: 'Generate custom themed encounters via Gemini AI.',
                badge: 'GEMINI',
                border: 'border-violet-400/75 hover:border-violet-300 text-violet-300',
              },
            ].map((card) => {
              const Icon = card.icon;
              return (
                <button
                  key={card.id}
                  type="button"
                  data-testid={card.testId}
                  onClick={() => {
                    playClick();
                    onOpenSubSheet(card.id);
                  }}
                  className={`pixel-panel p-4 text-left flex flex-col justify-between gap-2.5 bg-[#151c30] border-2 cursor-pointer ${card.border}`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-pixel text-xs sm:text-sm inline-flex items-center gap-2">
                      <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                      {lang === 'en' ? card.titleEn : card.titleVi}
                    </span>
                    <span className="px-1.5 py-0.5 text-[10px] font-mono-num font-bold bg-[#121624] border border-[#343e5c] text-slate-300">
                      {card.badge}
                    </span>
                  </div>
                  <p className="text-xs text-slate-300 leading-relaxed">
                    {lang === 'en' ? card.descEn : card.descVi}
                  </p>
                </button>
              );
            })}
          </div>
        )}

        {activeTab === 'analytics' && (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-2 px-2 py-2 bg-[#161c2e] border border-[#2f3958]">
              <button
                type="button"
                onClick={() => {
                  playClick();
                  onOpenSubSheet('mastery_constellation');
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#1d2842] hover:bg-[#273659] border border-indigo-400/70 text-indigo-200 text-xs font-bold cursor-pointer"
              >
                <Star className="w-3.5 h-3.5" aria-hidden="true" />
                {lang === 'en' ? 'Constellation' : 'Tinh Tú Tri Thức'}
              </button>
              <button
                type="button"
                onClick={() => {
                  playClick();
                  onOpenSubSheet('learning_analytics');
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#1d2842] hover:bg-[#273659] border border-cyan-400/70 text-cyan-200 text-xs font-bold cursor-pointer"
              >
                <BarChart3 className="w-3.5 h-3.5" aria-hidden="true" />
                {lang === 'en' ? 'Weak Word Coach' : 'Phân Tích Từ Hay Sai'}
              </button>
              <button
                type="button"
                onClick={() => {
                  playClick();
                  onOpenSubSheet('cefr_exam');
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#1d2842] hover:bg-[#273659] border border-amber-400/70 text-amber-200 text-xs font-bold cursor-pointer"
              >
                <GraduationCap className="w-3.5 h-3.5" aria-hidden="true" />
                CEFR Exam
              </button>
            </div>

            <AnalyticsView
              hero={hero}
              onHuntShadowMimic={onHuntShadowMimic}
              onResetSave={onResetSave}
              onPatchWeaknessAction={onPatchWeaknessAction}
            />
          </div>
        )}
      </WorkbenchShell>

      {/* Layer-3 SubSheets (outside inert WorkbenchShell) */}
      {subSheetId === 'fluency_blitz' && (
        <FluencyBlitzModal
          fluencyConcepts={fsrsSummary.fluencyConcepts}
          isGamepadConnected={isGamepadConnected}
          onCompleteSession={onCompleteFluencyBlitz}
          onClose={onCloseSubSheet}
        />
      )}

      {subSheetId === 'morpheme_forge' && (
        <LanguageWeaponLabModal
          initialTab="morpheme"
          onRecordPracticeReview={onRecordPracticeReview}
          onClose={onCloseSubSheet}
        />
      )}

      {subSheetId === 'radical_fusion' && (
        <LanguageWeaponLabModal
          initialTab="radical"
          onRecordPracticeReview={onRecordPracticeReview}
          onClose={onCloseSubSheet}
        />
      )}

      {subSheetId === 'cloze_deduction' && (
        <ClozeDeductionModal
          equippedItems={Object.values(computeHeroStats(hero).equippedItems)}
          affixOverrides={affixOverrides}
          clearedIds={clozeClearedIds}
          onSolved={onClozeSolved}
          onClose={onCloseSubSheet}
        />
      )}

      {subSheetId === 'scroll_debugger' && (
        <ScrollDebuggerModal
          hero={hero}
          onCompleteScroll={onCompleteScrollDebug}
          onClose={onCloseSubSheet}
        />
      )}

      {subSheetId === 'cefr_exam' && (
        <CefrExamModal
          hero={hero}
          onSaveResult={onSaveCefrResult}
          onSelectRecommendedChapter={onSelectRecommendedChapter}
          onClose={onCloseSubSheet}
        />
      )}

      {subSheetId === 'tone_blade' && (
        <ToneBladeModal
          defaultLanguage={activeTargetLang === 'zh' ? 'zh' : 'ja'}
          defaultTab="minimal"
          onRecordReview={onRecordPracticeReview}
          onClose={onCloseSubSheet}
        />
      )}

      {subSheetId === 'celestial_brush' && (
        <CelestialBrushModal
          language={activeTargetLang === 'zh' ? 'zh' : 'ja'}
          onRecordReview={onRecordPracticeReview}
          onSwitchToFallback={() => onOpenSubSheet('tone_blade')}
          onClose={onCloseSubSheet}
        />
      )}

      {subSheetId === 'roleplay_duel' && (
        <RoleplayDuelModal
          hero={hero}
          onCompleteDuel={onCompleteRoleplayDuel}
          onClose={onCloseSubSheet}
        />
      )}

      {subSheetId === 'roleplay_tavern' && (
        <RoleplayTavernModal
          hero={hero}
          onCompleteSession={onCompleteRoleplaySession}
          onClose={onCloseSubSheet}
        />
      )}

      {subSheetId === 'shadowing_coach' && (
        <ShadowingCoachModal
          hero={hero}
          onCompleteAnalysis={onCompleteShadowingAnalysis}
          onClose={onCloseSubSheet}
        />
      )}

      {subSheetId === 'audio_podcast' && (
        <AudioPodcastModal hero={hero} onClose={onCloseSubSheet} />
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

      {subSheetId === 'mastery_constellation' && (
        <MasteryConstellationModal
          hero={hero}
          onTriggerRecommendedAction={onMasteryRecommendedAction}
          onClose={onCloseSubSheet}
        />
      )}

      {subSheetId === 'learning_analytics' && (
        <LearningAnalyticsModal
          hero={hero}
          onQuickReviewWeakWords={(wordKeys) => {
            onCloseSubSheet();
            onSelectTab('memory');
            setMemorySubTab('lexicon');
            onQuickReviewWeakWords(wordKeys);
          }}
          onClose={onCloseSubSheet}
        />
      )}
    </>
  );
};
