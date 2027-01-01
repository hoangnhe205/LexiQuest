import React, { useState } from 'react';
import { Award, Brain, Globe2, Map, Skull, Users, WifiOff } from 'lucide-react';
import { useI18n } from '../../contexts/I18nContext';
import type { BorrowedGuildItemState, HeroSaveState } from '../../types/game';
import type { GuildChestTier } from '../../utils/social';
import { getHeroClassSpec, normalizeHeroClassId } from '../../utils/tacticalBuild';
import { playClick } from '../../utils/sfx8bit';
import { ClassroomArenaModal } from '../ClassroomArenaModal';
import { RealtimeRoomModal, type RealtimeMatchRewardPayload } from '../RealtimeRoomModal';
import { PvpArenaModal } from '../PvpArenaModal';
import { GhostArenaModal } from '../GhostArenaModal';
import { StudyGuildModal, type StudyGuildSyncPayload } from '../StudyGuildModal';
import { GlobalRaidModal } from '../GlobalRaidModal';
import { GuildModal } from '../GuildModal';
import { WorldBossModal } from '../WorldBossModal';
import { WorkbenchShell } from './WorkbenchShell';

export interface GuildArenaWorkbenchProps {
  activeTab: string;
  onSelectTab: (tabId: string) => void;
  onClose: () => void;
  isInert: boolean;
  subSheetId: string | null;
  onOpenSubSheet: (id: string) => void;
  onCloseSubSheet: () => void;
  isOnline: boolean;
  onJumpOfflineCampaign: () => void;
  onJumpOfflineMemory: () => void;
  hero: HeroSaveState;
  defaultPlayerName: string;
  incomingClassroomCode: string | null;
  onClearClassroomCode: () => void;
  incomingChallengeCode: string | null;
  onClearChallengeCode: () => void;
  incomingGuildCode: string | null;
  onClearGuildCode: () => void;
  lastWorldBossNotice: string | null;
  onStartWorldBossRaid: (playerName: string) => void;
  onArenaReward: (gold: number, xp: number) => void;
  onPvpMatchComplete: (payload: {
    won: boolean;
    newRating: number;
    goldReward: number;
    shardsReward: number;
  }) => void;
  onRealtimeMatchComplete: (payload: RealtimeMatchRewardPayload) => void;
  onGuildSync: (sync: StudyGuildSyncPayload) => void;
  onDonateGuildItem: (itemId: string) => void;
  onBorrowGuildItem: (borrowed: BorrowedGuildItemState) => void;
  onReturnGuildItem: () => void;
  onGuildRaidAttackSubmitted: (attackDate: string) => void;
  onClaimGuildRaidChest: (weekKey: string) => void;
  onRaidDamageSubmitted: (weekKey: string, damageDealt: number) => void;
  onClaimGlobalRaidChest: (weekKey: string) => void;
  onGuildChanged: (guildCode: string | null) => void;
  onClaimGuildChest: (weekKey: string, tier: GuildChestTier) => void;
  urgentTabId?: string | null;
}

export const GuildArenaWorkbench: React.FC<GuildArenaWorkbenchProps> = ({
  activeTab,
  onSelectTab,
  onClose,
  isInert,
  subSheetId,
  onOpenSubSheet,
  onCloseSubSheet,
  isOnline,
  onJumpOfflineCampaign,
  onJumpOfflineMemory,
  hero,
  defaultPlayerName,
  incomingClassroomCode,
  onClearClassroomCode,
  incomingChallengeCode,
  onClearChallengeCode,
  incomingGuildCode,
  onClearGuildCode,
  lastWorldBossNotice,
  onStartWorldBossRaid,
  onArenaReward,
  onPvpMatchComplete,
  onRealtimeMatchComplete,
  onGuildSync,
  onDonateGuildItem,
  onBorrowGuildItem,
  onReturnGuildItem,
  onGuildRaidAttackSubmitted,
  onClaimGuildRaidChest,
  onRaidDamageSubmitted,
  onClaimGlobalRaidChest,
  onGuildChanged,
  onClaimGuildChest,
  urgentTabId,
}) => {
  const { lang } = useI18n();
  const [guildSubTab, setGuildSubTab] = useState<'guild' | 'raid'>('guild');
  const knightClass = normalizeHeroClassId(hero.heroClass);

  return (
    <>
      <WorkbenchShell
        workbenchId="hall"
        activeTab={activeTab}
        onSelectTab={onSelectTab}
        onClose={onClose}
        isInert={isInert}
        urgentTabId={urgentTabId}
      >
        {!isOnline ? (
          <div
            data-testid="hall-offline-card"
            className="pixel-panel max-w-xl mx-auto my-8 p-6 bg-[#171d31] border-2 border-amber-400/75 text-center space-y-4"
          >
            <div className="w-14 h-14 mx-auto bg-amber-950/80 border-2 border-amber-400 flex items-center justify-center">
              <WifiOff className="w-7 h-7 text-amber-300" aria-hidden="true" />
            </div>
            <div className="space-y-1.5">
              <h3 className="font-pixel text-sm sm:text-base text-amber-300">
                {lang === 'en'
                  ? 'Community Hall Requires Internet'
                  : 'Sảnh Cộng Đồng Cần Kết Nối Mạng'}
              </h3>
              <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                {lang === 'en'
                  ? 'Classroom Live, 1v1 Realtime, Async PvP, and Study Guilds are paused while offline. Your local Campaign and FSRS-6 Memory Hub continue to work seamlessly.'
                  : 'Lớp Học Trực Tiếp, 1v1 Realtime, Async PvP và Bang Hội tạm nghỉ khi ngoại tuyến. Bạn vẫn có thể đánh Chiến Dịch và ôn FSRS-6 bình thường.'}
              </p>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => {
                  playClick();
                  onJumpOfflineCampaign();
                }}
                className="pixel-btn inline-flex items-center gap-1.5 px-4 py-2 bg-amber-500 hover:bg-amber-400 text-[#121624] text-xs font-bold cursor-pointer"
              >
                <Map className="w-4 h-4" aria-hidden="true" />
                {lang === 'en' ? 'Play Campaign' : 'Vào Chiến Dịch'}
              </button>
              <button
                type="button"
                onClick={() => {
                  playClick();
                  onJumpOfflineMemory();
                }}
                className="pixel-btn inline-flex items-center gap-1.5 px-4 py-2 bg-cyan-950/80 hover:bg-cyan-900 border-cyan-400 text-cyan-200 text-xs font-bold cursor-pointer"
              >
                <Brain className="w-4 h-4" aria-hidden="true" />
                {lang === 'en' ? 'Review FSRS-6' : 'Ôn FSRS-6'}
              </button>
            </div>
          </div>
        ) : (
          <>
            {activeTab === 'classroom' && (
              <div className="workbench-modal-host">
                <ClassroomArenaModal
                  initialRoomCode={incomingClassroomCode}
                  defaultPlayerName={defaultPlayerName}
                  defaultKnightClass={knightClass}
                  defaultSyncCode={hero.cloudSyncCode ?? null}
                  onClose={() => {
                    onClearClassroomCode();
                    onClose();
                  }}
                />
              </div>
            )}

            {activeTab === 'realtime' && (
              <div className="workbench-modal-host">
                <RealtimeRoomModal
                  hero={hero}
                  onMatchComplete={onRealtimeMatchComplete}
                  onClose={onClose}
                />
              </div>
            )}

            {activeTab === 'pvp' && (
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 px-2 py-2 bg-[#161c2e] border border-[#2f3958]">
                  <span className="text-xs text-slate-300">
                    {getHeroClassSpec(hero.heroClass).icon} Rating:{' '}
                    <strong className="font-mono-num text-sky-300">
                      {hero.pvpRating ?? 1000}
                    </strong>
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      playClick();
                      onOpenSubSheet('ghost_arena');
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#1d2842] hover:bg-[#273659] border border-sky-400/70 text-sky-200 text-xs font-bold cursor-pointer"
                  >
                    <Award className="w-3.5 h-3.5" aria-hidden="true" />
                    {lang === 'en' ? 'Ghost Challenge Link' : 'Thách Đấu Bóng Ma'}
                  </button>
                </div>

                <div className="workbench-modal-host">
                  <PvpArenaModal
                    hero={hero}
                    onMatchComplete={onPvpMatchComplete}
                    onClose={onClose}
                  />
                </div>
              </div>
            )}

            {activeTab === 'guild_raid' && (
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 px-2 py-2 bg-[#161c2e] border border-[#2f3958]">
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        playClick();
                        setGuildSubTab('guild');
                      }}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 border text-xs font-bold cursor-pointer ${
                        guildSubTab === 'guild'
                          ? 'bg-indigo-950/80 border-indigo-400 text-indigo-200'
                          : 'bg-[#121624] border-[#343e5c] text-slate-300 hover:text-white'
                      }`}
                    >
                      <Users className="w-3.5 h-3.5" aria-hidden="true" />
                      {lang === 'en' ? 'Study Guild' : 'Bang Hội Học Tập'}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        playClick();
                        setGuildSubTab('raid');
                      }}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 border text-xs font-bold cursor-pointer ${
                        guildSubTab === 'raid'
                          ? 'bg-rose-950/80 border-rose-400 text-rose-200'
                          : 'bg-[#121624] border-[#343e5c] text-slate-300 hover:text-white'
                      }`}
                    >
                      <Globe2 className="w-3.5 h-3.5" aria-hidden="true" />
                      Global Raid
                    </button>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        playClick();
                        onOpenSubSheet('legacy_guild');
                      }}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-[#1d2842] hover:bg-[#273659] border border-slate-500/70 text-slate-200 text-xs font-bold cursor-pointer"
                    >
                      {lang === 'en' ? 'Guild Code' : 'Mã Bang'}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        playClick();
                        onOpenSubSheet('world_boss');
                      }}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-[#2a1925] hover:bg-[#382132] border border-rose-400/70 text-rose-200 text-xs font-bold cursor-pointer"
                    >
                      <Skull className="w-3.5 h-3.5" aria-hidden="true" />
                      World Boss
                    </button>
                  </div>
                </div>

                <div className="workbench-modal-host">
                  {guildSubTab === 'guild' ? (
                    <StudyGuildModal
                      hero={hero}
                      onGuildSync={onGuildSync}
                      onDonateGuildItem={onDonateGuildItem}
                      onBorrowGuildItem={onBorrowGuildItem}
                      onReturnGuildItem={onReturnGuildItem}
                      onGuildRaidAttackSubmitted={onGuildRaidAttackSubmitted}
                      onClaimGuildRaidChest={onClaimGuildRaidChest}
                      onClose={onClose}
                    />
                  ) : (
                    <GlobalRaidModal
                      hero={hero}
                      onRaidDamageSubmitted={onRaidDamageSubmitted}
                      onClaimWeeklyChest={onClaimGlobalRaidChest}
                      onClose={onClose}
                    />
                  )}
                </div>
              </div>
            )}
          </>
        )}
      </WorkbenchShell>

      {/* Layer-3 SubSheets */}
      {isOnline && subSheetId === 'ghost_arena' && (
        <GhostArenaModal
          hero={hero}
          initialChallengeCode={incomingChallengeCode}
          onClearInitialChallenge={onClearChallengeCode}
          onArenaReward={onArenaReward}
          onClose={onCloseSubSheet}
        />
      )}

      {isOnline && subSheetId === 'legacy_guild' && (
        <GuildModal
          hero={hero}
          initialJoinCode={incomingGuildCode}
          onGuildChanged={onGuildChanged}
          onClaimGuildChest={onClaimGuildChest}
          onClearInitialCode={onClearGuildCode}
          onClose={onCloseSubSheet}
        />
      )}

      {isOnline && subSheetId === 'world_boss' && (
        <WorldBossModal
          hero={hero}
          lastRaidNotice={lastWorldBossNotice}
          onStartWorldBossRaid={onStartWorldBossRaid}
          onClose={onCloseSubSheet}
        />
      )}
    </>
  );
};
