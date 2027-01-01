import React, { useState } from 'react';
import { Crown, Film, ListChecks, Target, Trophy } from 'lucide-react';
import { useI18n } from '../../contexts/I18nContext';
import type { CutsceneId } from '../../data/cutscenes';
import type {
  CommunityStoryRecord,
  GoalTrackId,
  HeroSaveState,
  StoryProgressState,
} from '../../types/game';
import type { DailyQuestDef } from '../../utils/dailyQuests';
import { playClick } from '../../utils/sfx8bit';
import { StoryVNModal } from '../StoryVNModal';
import { CommunityStoryModal } from '../CommunityStoryModal';
import { MemoryLibraryModal } from '../MemoryLibraryModal';
import { AchievementsModal } from '../AchievementsModal';
import { LexiPassModal } from '../LexiPassModal';
import { GoalTrackModal } from '../GoalTrackModal';
import { DailyQuestsModal } from '../DailyQuestsModal';
import { WorkbenchShell } from './WorkbenchShell';

export interface ChronicleCodexWorkbenchProps {
  activeTab: string;
  onSelectTab: (tabId: string) => void;
  onClose: () => void;
  isInert: boolean;
  subSheetId: string | null;
  onOpenSubSheet: (id: string) => void;
  onCloseSubSheet: () => void;
  hero: HeroSaveState;
  onUpdateHero: (nextHero: HeroSaveState) => void;
  onUpdateStoryProgress: (nextProgress: StoryProgressState, bonusGold?: number) => void;
  onPlayCommunityStory: (story: CommunityStoryRecord) => void;
  onLikeCommunityStory: (storyId: string) => void;
  onReplayCutscene: (id: CutsceneId) => void;
  onClaimAchievement: (id: string) => void;
  onClaimAllAchievements: () => void;
  onToggleBadge: (id: string) => void;
  onSelectGoalTrack: (trackId: GoalTrackId) => void;
  onClaimGoalTrackDaily: () => void;
  onClaimGoalTrackMilestone: (day: number) => void;
  onClaimDailyQuest: (quest: DailyQuestDef) => void;
}

type ProgressSubTab = 'achievements' | 'lexipass' | 'goal_track' | 'daily_quests';

export const ChronicleCodexWorkbench: React.FC<ChronicleCodexWorkbenchProps> = ({
  activeTab,
  onSelectTab,
  onClose,
  isInert,
  subSheetId,
  onOpenSubSheet,
  onCloseSubSheet,
  hero,
  onUpdateHero,
  onUpdateStoryProgress,
  onPlayCommunityStory,
  onLikeCommunityStory,
  onReplayCutscene,
  onClaimAchievement,
  onClaimAllAchievements,
  onToggleBadge,
  onSelectGoalTrack,
  onClaimGoalTrackDaily,
  onClaimGoalTrackMilestone,
  onClaimDailyQuest,
}) => {
  const { lang } = useI18n();
  const [progressSubTab, setProgressSubTab] =
    useState<ProgressSubTab>('achievements');

  return (
    <>
      <WorkbenchShell
        workbenchId="chronicle"
        activeTab={activeTab}
        onSelectTab={onSelectTab}
        onClose={onClose}
        isInert={isInert}
      >
        {activeTab === 'story' && (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 px-2 py-2 bg-[#161c2e] border border-[#2f3958]">
              <span className="text-xs text-slate-300">
                {lang === 'en'
                  ? 'Interactive Visual Novel Chronicles'
                  : 'Biên Niên Sử Visual Novel tương tác NPC'}
              </span>
              <button
                type="button"
                data-testid="chronicle-open-community-stories"
                onClick={() => {
                  playClick();
                  onOpenSubSheet('community_stories');
                }}
                className="pixel-btn inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#222845] hover:bg-[#2c345a] border-violet-400/70 text-violet-200 text-xs font-bold cursor-pointer"
              >
                <Film className="w-3.5 h-3.5" aria-hidden="true" />
                {lang === 'en' ? 'Community Stories' : 'Cốt Truyện Cộng Đồng'}
              </button>
            </div>

            <div className="workbench-modal-host">
              <StoryVNModal
                hero={hero}
                onUpdateStoryProgress={onUpdateStoryProgress}
                onClose={onClose}
              />
            </div>
          </div>
        )}

        {activeTab === 'library' && (
          <div className="workbench-modal-host">
            <MemoryLibraryModal
              seenCutscenes={hero.seenCutscenes ?? []}
              collectedDiaryIds={hero.collectedDiaryIds ?? []}
              unlockedEndings={hero.unlockedEndings ?? []}
              clearedCommunityStoriesCount={
                new Set(hero.clearedCommunityStoryIds ?? []).size
              }
              onWatchCutscene={onReplayCutscene}
              onOpenCommunityStories={() => {
                onOpenSubSheet('community_stories');
              }}
              onClose={onClose}
            />
          </div>
        )}

        {activeTab === 'progress' && (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-1.5 px-2 py-2 bg-[#161c2e] border border-[#2f3958]">
              {(
                [
                  { id: 'achievements', labelVi: 'Thành Tựu', labelEn: 'Achievements', icon: Trophy },
                  { id: 'lexipass', labelVi: 'LexiPass', labelEn: 'LexiPass', icon: Crown },
                  { id: 'goal_track', labelVi: 'Lộ Trình 30 Ngày', labelEn: '30-Day Track', icon: Target },
                  { id: 'daily_quests', labelVi: 'Nhiệm Vụ Ngày', labelEn: 'Daily Quests', icon: ListChecks },
                ] as const
              ).map((item) => {
                const Icon = item.icon;
                const active = progressSubTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      playClick();
                      setProgressSubTab(item.id);
                    }}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 border text-xs font-bold cursor-pointer ${
                      active
                        ? 'bg-amber-950/75 border-amber-400 text-amber-200'
                        : 'bg-[#121624] border-[#343e5c] text-slate-300 hover:text-white'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" aria-hidden="true" />
                    {lang === 'en' ? item.labelEn : item.labelVi}
                  </button>
                );
              })}
            </div>

            <div className="workbench-modal-host">
              {progressSubTab === 'achievements' && (
                <AchievementsModal
                  hero={hero}
                  onClaimAchievement={onClaimAchievement}
                  onClaimAllAchievements={onClaimAllAchievements}
                  onToggleBadge={onToggleBadge}
                  onClose={onClose}
                />
              )}
              {progressSubTab === 'lexipass' && (
                <LexiPassModal
                  hero={hero}
                  onUpdateHero={onUpdateHero}
                  onClose={onClose}
                />
              )}
              {progressSubTab === 'goal_track' && (
                <GoalTrackModal
                  hero={hero}
                  onSelectTrack={onSelectGoalTrack}
                  onClaimDailyReward={onClaimGoalTrackDaily}
                  onClaimMilestone={onClaimGoalTrackMilestone}
                  onClose={onClose}
                />
              )}
              {progressSubTab === 'daily_quests' && (
                <DailyQuestsModal
                  hero={hero}
                  onClaimQuest={onClaimDailyQuest}
                  onClose={onClose}
                />
              )}
            </div>
          </div>
        )}
      </WorkbenchShell>

      {subSheetId === 'community_stories' && (
        <CommunityStoryModal
          hero={hero}
          onPlayStory={onPlayCommunityStory}
          onLikeStory={onLikeCommunityStory}
          onClose={onCloseSubSheet}
        />
      )}
    </>
  );
};
