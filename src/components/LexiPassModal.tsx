import React, { useMemo, useState } from 'react';
import {
  Award,
  Check,
  CheckCircle2,
  Clock,
  Coins,
  Crown,
  Droplets,
  Frame,
  Gift,
  ListChecks,
  Lock,
  Sparkles,
  Ticket,
  X,
} from 'lucide-react';
import type { HeroSaveState } from '../types/game';
import {
  AVATAR_FRAME_CATALOG,
  DAILY_PASS_QUESTS,
  LEXI_PASS_MAX_TIER,
  LEXI_PASS_MAX_XP,
  LEXI_PASS_TIERS,
  LEXI_PASS_XP_PER_TIER,
  WEEKLY_PASS_QUESTS,
  claimAllPassRewards,
  claimPassQuest,
  claimPassTierReward,
  countClaimableLexiPassItems,
  equipAvatarFrame,
  equipSeasonalTitle,
  getAvatarFrameById,
  getLexiPassTier,
  getSeasonCountdownVi,
  getSeasonThemeForKey,
  resolveTierCosmetics,
  syncLexiPassPeriod,
} from '../utils/lexiPass';
import { playClick, playGemSocket, playLevelUp } from '../utils/sfx8bit';
import { getHeroClassSpec } from '../utils/tacticalBuild';

interface LexiPassModalProps {
  hero: HeroSaveState;
  onUpdateHero: (nextHero: HeroSaveState) => void;
  onClose: () => void;
}

type PassTab = 'rewards' | 'quests' | 'cosmetics';

export const LexiPassModal: React.FC<LexiPassModalProps> = ({
  hero,
  onUpdateHero,
  onClose,
}) => {
  const [activeTab, setActiveTab] = useState<PassTab>('rewards');
  const [notice, setNotice] = useState<string | null>(null);

  const now = useMemo(() => new Date(), []);
  const passState = useMemo(
    () => syncLexiPassPeriod(hero.lexiPass, now),
    [hero.lexiPass, now]
  );
  const seasonTheme = useMemo(
    () => getSeasonThemeForKey(passState.seasonKey),
    [passState.seasonKey]
  );
  const currentTier = getLexiPassTier(passState.xp);
  const xpIntoCurrentTier =
    currentTier >= LEXI_PASS_MAX_TIER
      ? LEXI_PASS_XP_PER_TIER
      : passState.xp % LEXI_PASS_XP_PER_TIER;
  const xpPct = Math.min(
    100,
    Math.round((passState.xp / LEXI_PASS_MAX_XP) * 100)
  );
  const countdownVi = getSeasonCountdownVi(now);
  const alertCounts = useMemo(
    () => countClaimableLexiPassItems(hero, now),
    [hero, now]
  );
  const activeClassSpec = getHeroClassSpec(hero.heroClass);
  const unlockedFrames = useMemo(
    () => hero.unlockedAvatarFrames ?? [],
    [hero.unlockedAvatarFrames]
  );
  const equippedFrameMeta = getAvatarFrameById(hero.equippedAvatarFrame);
  const unlockedTitles = useMemo(
    () => passState.unlockedSeasonalTitles ?? [],
    [passState.unlockedSeasonalTitles]
  );

  const handleClaimTier = (tier: number) => {
    const res = claimPassTierReward(hero, tier, new Date());
    if (!res.ok) {
      setNotice(res.error ?? 'Không thể nhận phần thưởng bậc này.');
      return;
    }
    playLevelUp();
    onUpdateHero(res.nextState);
    const parts: string[] = [];
    if (res.goldGained > 0) parts.push(`+${res.goldGained} Vàng`);
    if (res.shardsGained > 0) parts.push(`+${res.shardsGained} Mảnh`);
    if (res.dewGained > 0) parts.push(`+${res.dewGained} Sương Cổ Ngữ`);
    if (res.ticketsGained > 0) parts.push(`+${res.ticketsGained} Cuộn Triệu Hồi`);
    if (res.unlockedFrameId) {
      const f = getAvatarFrameById(res.unlockedFrameId);
      parts.push(`Khung [${f?.nameVi ?? res.unlockedFrameId}]`);
    }
    if (res.unlockedTitle) parts.push(`Danh hiệu [${res.unlockedTitle}]`);
    setNotice(`Đã nhận thưởng Bậc ${tier}: ${parts.join(', ')}!`);
  };

  const handleClaimAllTiers = () => {
    const res = claimAllPassRewards(hero, new Date());
    if (!res.ok) {
      playClick();
      setNotice('Chưa có bậc thưởng mới nào sẵn sàng để nhận.');
      return;
    }
    playLevelUp();
    onUpdateHero(res.nextState);
    const parts: string[] = [];
    if (res.totalGold > 0) parts.push(`+${res.totalGold} Vàng`);
    if (res.totalShards > 0) parts.push(`+${res.totalShards} Mảnh`);
    if (res.totalDew > 0) parts.push(`+${res.totalDew} Sương`);
    if (res.totalTickets > 0) parts.push(`+${res.totalTickets} Cuộn Triệu Hồi`);
    if (res.unlockedFrames.length > 0) {
      parts.push(`${res.unlockedFrames.length} Khung Avatar`);
    }
    if (res.unlockedTitles.length > 0) {
      parts.push(`${res.unlockedTitles.length} Danh Hiệu Mùa`);
    }
    setNotice(
      `Đã nhận toàn bộ ${res.claimedTiers.length} bậc thưởng: ${parts.join(', ')}!`
    );
  };

  const handleClaimQuest = (questId: string) => {
    const res = claimPassQuest(hero, questId, new Date());
    if (!res.ok) {
      setNotice(res.error ?? 'Không thể nhận XP nhiệm vụ.');
      return;
    }
    playGemSocket();
    onUpdateHero(res.nextState);
    setNotice(`Hoàn thành nhiệm vụ mùa giải! Nhận +${res.xpGained} Pass XP.`);
  };

  const handleEquipFrame = (frameId: string | null) => {
    playClick();
    const next = equipAvatarFrame(hero, frameId);
    onUpdateHero(next);
    if (frameId === null) {
      setNotice('Đã tháo Khung Avatar Mùa Giải.');
    } else {
      const meta = getAvatarFrameById(frameId);
      setNotice(`Đã trang bị khung "${meta?.nameVi ?? frameId}"!`);
    }
  };

  const handleEquipTitle = (title: string | null) => {
    playClick();
    const next = equipSeasonalTitle(hero, title);
    onUpdateHero(next);
    setNotice(
      title ? `Đã đeo Danh Hiệu Mùa: ★ ${title}!` : 'Đã gỡ Danh Hiệu đang đeo.'
    );
  };

  const allFrameCatalogList = useMemo(
    () => Object.values(AVATAR_FRAME_CATALOG),
    []
  );

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="lexi-pass-modal-title"
      className="fixed inset-0 z-50 bg-black/80 backdrop-blur-xs flex items-center justify-center p-2.5 sm:p-4"
    >
      <div className="pixel-panel w-full max-w-5xl max-h-[92vh] overflow-y-auto bg-[#121624] border-2 border-amber-400/80 p-4 sm:p-6 space-y-5 relative">
        <button
          type="button"
          onClick={onClose}
          aria-label="Đóng Mùa Giải LexiPass"
          className="absolute top-3.5 right-3.5 p-1.5 text-slate-400 hover:text-white border border-transparent hover:border-[#343e5c] cursor-pointer z-10"
        >
          <X className="w-5 h-5" />
        </button>

        {/* Seasonal Banner */}
        <div
          className={`p-4 sm:p-5 border-2 bg-gradient-to-r ${seasonTheme.bannerGradientClass} space-y-4`}
          style={{ borderColor: `${seasonTheme.accentColor}99` }}
        >
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pr-8">
            <div className="flex items-start sm:items-center gap-3.5">
              <div
                className="w-12 h-12 bg-[#121624] border-2 flex items-center justify-center text-2xl shrink-0"
                style={{ borderColor: seasonTheme.accentColor }}
              >
                <span aria-hidden="true">{seasonTheme.icon}</span>
              </div>
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className="px-2 py-0.5 text-[10px] font-pixel uppercase bg-[#121624] border"
                    style={{
                      color: seasonTheme.accentColor,
                      borderColor: seasonTheme.accentColor,
                    }}
                  >
                    SEASONAL LEXIPASS · {passState.seasonKey}
                  </span>
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-mono-num bg-[#121624] border border-[#343e5c] text-slate-300">
                    <Clock className="w-3 h-3 text-amber-300" />
                    {countdownVi}
                  </span>
                </div>
                <h2
                  id="lexi-pass-modal-title"
                  className="font-pixel text-base sm:text-xl text-white"
                  style={{ color: seasonTheme.secondaryColor }}
                >
                  {seasonTheme.nameVi}
                </h2>
                <p className="text-xs text-slate-300">{seasonTheme.subtitleVi}</p>
              </div>
            </div>

            <div className="flex items-center gap-3 shrink-0">
              <div className="px-3.5 py-2 bg-[#121624] border-2 border-amber-400/75 text-center">
                <div className="text-[10px] text-slate-400 uppercase font-pixel">
                  Bậc Hiện Tại
                </div>
                <div className="font-pixel text-lg text-amber-300">
                  Bậc {currentTier} / {LEXI_PASS_MAX_TIER}
                </div>
              </div>
            </div>
          </div>

          {/* XP Progress Bar */}
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono-num">
              <span className="text-slate-200 font-semibold">
                Tổng Pass XP:{' '}
                <strong className="text-amber-300">
                  {passState.xp} / {LEXI_PASS_MAX_XP}
                </strong>
              </span>
              <span className="text-slate-300">
                {currentTier >= LEXI_PASS_MAX_TIER
                  ? 'Đã đạt tối đa Bậc 30!'
                  : `Bậc tiếp theo: ${xpIntoCurrentTier}/${LEXI_PASS_XP_PER_TIER} XP`}
              </span>
            </div>
            <div className="h-3.5 bg-[#121624] border border-[#343e5c] overflow-hidden">
              <div
                className="h-full transition-all duration-300"
                style={{
                  width: `${xpPct}%`,
                  background: `linear-gradient(90deg, ${seasonTheme.accentColor}, #fbbf24)`,
                }}
              />
            </div>
          </div>
        </div>

        {/* Notice Toast */}
        {notice && (
          <div
            role="status"
            className="p-3 bg-emerald-950/60 border border-emerald-400/70 text-emerald-200 text-xs sm:text-sm flex items-center justify-between gap-2"
          >
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-300 shrink-0" />
              <span>{notice}</span>
            </div>
            <button
              type="button"
              onClick={() => setNotice(null)}
              className="text-slate-400 hover:text-white cursor-pointer"
              aria-label="Ẩn thông báo"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Navigation Tabs + Claim All */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#343e5c] pb-3">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                playClick();
                setActiveTab('rewards');
              }}
              className={`pixel-btn relative px-3.5 py-2 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer ${
                activeTab === 'rewards'
                  ? 'bg-amber-500 text-[#121624] border-amber-300'
                  : 'bg-[#1c2236] text-slate-200 border-[#343e5c] hover:bg-[#262e47]'
              }`}
            >
              <Gift className="w-3.5 h-3.5" />
              <span>Phần Thưởng 30 Bậc</span>
              {alertCounts.claimableTiers > 0 && (
                <span className="px-1.5 py-0.5 text-[10px] rounded-full bg-rose-500 text-white font-mono-num leading-none">
                  {alertCounts.claimableTiers}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => {
                playClick();
                setActiveTab('quests');
              }}
              className={`pixel-btn relative px-3.5 py-2 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer ${
                activeTab === 'quests'
                  ? 'bg-amber-500 text-[#121624] border-amber-300'
                  : 'bg-[#1c2236] text-slate-200 border-[#343e5c] hover:bg-[#262e47]'
              }`}
            >
              <ListChecks className="w-3.5 h-3.5" />
              <span>Nhiệm Vụ Ngày &amp; Tuần</span>
              {alertCounts.claimableQuests > 0 && (
                <span className="px-1.5 py-0.5 text-[10px] rounded-full bg-rose-500 text-white font-mono-num leading-none">
                  {alertCounts.claimableQuests}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => {
                playClick();
                setActiveTab('cosmetics');
              }}
              className={`pixel-btn px-3.5 py-2 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer ${
                activeTab === 'cosmetics'
                  ? 'bg-amber-500 text-[#121624] border-amber-300'
                  : 'bg-[#1c2236] text-slate-200 border-[#343e5c] hover:bg-[#262e47]'
              }`}
            >
              <Frame className="w-3.5 h-3.5" />
              <span>Khung Avatar &amp; Danh Hiệu</span>
            </button>
          </div>

          {activeTab === 'rewards' && (
            <button
              type="button"
              disabled={alertCounts.claimableTiers === 0}
              onClick={handleClaimAllTiers}
              className="pixel-btn px-4 py-2 bg-emerald-500 hover:bg-emerald-400 disabled:opacity-45 disabled:cursor-not-allowed text-[#121624] font-pixel text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>
                Nhận Tất Cả{' '}
                {alertCounts.claimableTiers > 0
                  ? `(${alertCounts.claimableTiers})`
                  : ''}
              </span>
            </button>
          )}
        </div>

        {/* TAB 1: 30 REWARD TIERS */}
        {activeTab === 'rewards' && (
          <div className="space-y-3">
            <p className="text-xs text-slate-300">
              100% miễn phí cho mọi Học Giả! Mỗi bậc cần 100 Pass XP. Mốc bậc 5, 10, 15, 20, 25, 30 thưởng Cuộn Triệu Hồi; bậc 10/20/30 mở Khung Avatar Mùa; bậc 15/30 mở Danh Hiệu Mùa.
            </p>
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-2.5">
              {LEXI_PASS_TIERS.map((tierDef) => {
                const unlocked = currentTier >= tierDef.tier;
                const claimed = passState.claimedTiers.includes(tierDef.tier);
                const canClaim = unlocked && !claimed;
                const { avatarFrame, seasonalTitle } = resolveTierCosmetics(
                  tierDef,
                  passState.seasonKey
                );
                const isMajorMilestone =
                  tierDef.tier % 5 === 0 || Boolean(avatarFrame || seasonalTitle);

                return (
                  <div
                    key={tierDef.tier}
                    className={`p-3 border-2 flex flex-col justify-between gap-2.5 transition-colors ${
                      claimed
                        ? 'bg-[#161c2e] border-emerald-500/45 opacity-80'
                        : canClaim
                          ? 'bg-[#222942] border-amber-400 shadow-[0_0_14px_rgba(251,191,36,0.22)]'
                          : isMajorMilestone
                            ? 'bg-[#1c2236] border-purple-400/55'
                            : 'bg-[#181e30] border-[#2e3856]'
                    }`}
                  >
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between gap-1">
                        <span
                          className={`font-pixel text-[11px] ${
                            unlocked ? 'text-amber-300' : 'text-slate-400'
                          }`}
                        >
                          BẬC {tierDef.tier}
                        </span>
                        <span className="text-[10px] font-mono-num text-slate-400">
                          {tierDef.requiredXp} XP
                        </span>
                      </div>

                      <div className="space-y-1 text-[11px] font-mono-num">
                        {tierDef.gold > 0 && (
                          <div className="flex items-center gap-1 text-amber-300">
                            <Coins className="w-3 h-3 shrink-0" />
                            <span>+{tierDef.gold} Vàng</span>
                          </div>
                        )}
                        {tierDef.runeShards > 0 && (
                          <div className="flex items-center gap-1 text-sky-300">
                            <Sparkles className="w-3 h-3 shrink-0" />
                            <span>+{tierDef.runeShards} Mảnh</span>
                          </div>
                        )}
                        {tierDef.arcaneDew > 0 && (
                          <div className="flex items-center gap-1 text-cyan-300">
                            <Droplets className="w-3 h-3 shrink-0" />
                            <span>+{tierDef.arcaneDew} Sương</span>
                          </div>
                        )}
                        {tierDef.summonTickets > 0 && (
                          <div className="flex items-center gap-1 text-yellow-200 font-bold">
                            <Ticket className="w-3 h-3 shrink-0" />
                            <span>+{tierDef.summonTickets} Triệu Hồi</span>
                          </div>
                        )}
                      </div>

                      {avatarFrame && (
                        <div
                          className="px-1.5 py-1 text-[10px] font-bold bg-[#121624] border truncate"
                          style={{
                            color: avatarFrame.borderColor,
                            borderColor: avatarFrame.borderColor,
                          }}
                          title={avatarFrame.nameVi}
                        >
                          {avatarFrame.icon} {avatarFrame.nameVi}
                        </div>
                      )}

                      {seasonalTitle && (
                        <div className="px-1.5 py-1 text-[10px] font-bold bg-emerald-950/70 border border-emerald-400/60 text-emerald-200 truncate">
                          ★ {seasonalTitle}
                        </div>
                      )}
                    </div>

                    {claimed ? (
                      <div className="w-full py-1 text-center text-[10px] font-pixel text-emerald-300 bg-emerald-950/50 border border-emerald-500/40 inline-flex items-center justify-center gap-1">
                        <Check className="w-3 h-3" />
                        <span>ĐÃ NHẬN</span>
                      </div>
                    ) : canClaim ? (
                      <button
                        type="button"
                        onClick={() => handleClaimTier(tierDef.tier)}
                        className="pixel-btn w-full py-1.5 bg-amber-500 hover:bg-amber-400 text-[#121624] font-pixel text-[10px] font-bold cursor-pointer"
                      >
                        NHẬN NGAY
                      </button>
                    ) : (
                      <div className="w-full py-1 text-center text-[10px] font-mono-num text-slate-500 bg-[#121624] border border-[#2a3350] inline-flex items-center justify-center gap-1">
                        <Lock className="w-3 h-3" />
                        <span>Chưa mở</span>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* TAB 2: DAILY & WEEKLY QUESTS */}
        {activeTab === 'quests' && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {/* Daily Quests */}
            <div className="p-4 bg-[#1c2236] border-2 border-[#343e5c] space-y-3">
              <div className="flex items-center justify-between gap-2 border-b border-[#343e5c] pb-2">
                <h3 className="font-pixel text-xs sm:text-sm text-amber-300">
                  Nhiệm Vụ Ngày (Reset 00:00 UTC+7)
                </h3>
                <span className="text-[10px] font-mono-num text-slate-400">
                  {passState.dailyDateKey}
                </span>
              </div>
              <div className="space-y-2.5">
                {DAILY_PASS_QUESTS.map((quest) => {
                  const progress = Math.min(
                    quest.target,
                    passState.dailyProgress[quest.id] ?? 0
                  );
                  const claimed = passState.dailyClaimedIds.includes(quest.id);
                  const completed = progress >= quest.target;
                  const pct = Math.round((progress / quest.target) * 100);

                  return (
                    <div
                      key={quest.id}
                      className="p-3 bg-[#121624] border border-[#343e5c] space-y-2"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="text-xs sm:text-sm font-bold text-white">
                            {quest.titleVi}
                          </div>
                          <div className="text-[11px] text-slate-400">
                            {quest.descriptionVi}
                          </div>
                        </div>
                        <span className="px-2 py-0.5 text-[10px] font-mono-num font-bold bg-amber-500/20 border border-amber-400/60 text-amber-300 shrink-0">
                          +{quest.xpReward} XP
                        </span>
                      </div>

                      <div className="flex items-center justify-between gap-3">
                        <div className="flex-1 space-y-1">
                          <div className="h-2 bg-[#1c2236] overflow-hidden">
                            <div
                              className="h-full bg-amber-400 transition-all"
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                          <div className="text-[10px] font-mono-num text-slate-400">
                            Tiến độ: {progress}/{quest.target}
                          </div>
                        </div>

                        {claimed ? (
                          <span className="px-2.5 py-1 text-[10px] font-pixel text-emerald-300 bg-emerald-950/60 border border-emerald-500/50">
                            ✓ ĐÃ NHẬN
                          </span>
                        ) : completed ? (
                          <button
                            type="button"
                            onClick={() => handleClaimQuest(quest.id)}
                            className="pixel-btn px-3 py-1.5 bg-amber-500 hover:bg-amber-400 text-[#121624] font-pixel text-[10px] font-bold cursor-pointer shrink-0"
                          >
                            NHẬN +{quest.xpReward} XP
                          </button>
                        ) : (
                          <span className="px-2.5 py-1 text-[10px] font-mono-num text-slate-400 bg-[#1c2236] border border-[#2e3856]">
                            Đang làm
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Weekly Quests */}
            <div className="p-4 bg-[#1c2236] border-2 border-[#343e5c] space-y-3">
              <div className="flex items-center justify-between gap-2 border-b border-[#343e5c] pb-2">
                <h3 className="font-pixel text-xs sm:text-sm text-sky-300">
                  Nhiệm Vụ Tuần (Reset Thứ 2 UTC+7)
                </h3>
                <span className="text-[10px] font-mono-num text-slate-400">
                  {passState.weeklyKey}
                </span>
              </div>
              <div className="space-y-2.5">
                {WEEKLY_PASS_QUESTS.map((quest) => {
                  const progress = Math.min(
                    quest.target,
                    passState.weeklyProgress[quest.id] ?? 0
                  );
                  const claimed = passState.weeklyClaimedIds.includes(quest.id);
                  const completed = progress >= quest.target;
                  const pct = Math.round((progress / quest.target) * 100);

                  return (
                    <div
                      key={quest.id}
                      className="p-3 bg-[#121624] border border-[#343e5c] space-y-2"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="text-xs sm:text-sm font-bold text-white">
                            {quest.titleVi}
                          </div>
                          <div className="text-[11px] text-slate-400">
                            {quest.descriptionVi}
                          </div>
                        </div>
                        <span className="px-2 py-0.5 text-[10px] font-mono-num font-bold bg-sky-500/20 border border-sky-400/60 text-sky-300 shrink-0">
                          +{quest.xpReward} XP
                        </span>
                      </div>

                      <div className="flex items-center justify-between gap-3">
                        <div className="flex-1 space-y-1">
                          <div className="h-2 bg-[#1c2236] overflow-hidden">
                            <div
                              className="h-full bg-sky-400 transition-all"
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                          <div className="text-[10px] font-mono-num text-slate-400">
                            Tiến độ: {progress}/{quest.target}
                          </div>
                        </div>

                        {claimed ? (
                          <span className="px-2.5 py-1 text-[10px] font-pixel text-emerald-300 bg-emerald-950/60 border border-emerald-500/50">
                            ✓ ĐÃ NHẬN
                          </span>
                        ) : completed ? (
                          <button
                            type="button"
                            onClick={() => handleClaimQuest(quest.id)}
                            className="pixel-btn px-3 py-1.5 bg-sky-400 hover:bg-sky-300 text-[#121624] font-pixel text-[10px] font-bold cursor-pointer shrink-0"
                          >
                            NHẬN +{quest.xpReward} XP
                          </button>
                        ) : (
                          <span className="px-2.5 py-1 text-[10px] font-mono-num text-slate-400 bg-[#1c2236] border border-[#2e3856]">
                            Đang làm
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* TAB 3: AVATAR FRAMES & SEASONAL TITLES */}
        {activeTab === 'cosmetics' && (
          <div className="space-y-5">
            {/* Live Preview Card */}
            <div className="p-4 bg-[#1c2236] border-2 border-[#343e5c] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-center gap-4">
                <div
                  className={`w-16 h-16 bg-[#121624] flex items-center justify-center text-3xl shrink-0 ${
                    equippedFrameMeta
                      ? equippedFrameMeta.cssClass
                      : 'border-2 border-[#43507a]'
                  }`}
                >
                  <span aria-hidden="true">{activeClassSpec.icon}</span>
                </div>
                <div className="space-y-1">
                  <div className="font-pixel text-xs text-amber-300">
                    XEM TRƯỚC KHUNG AVATAR MÙA GIẢI
                  </div>
                  <div className="text-sm font-bold text-white">
                    {equippedFrameMeta
                      ? `${equippedFrameMeta.icon} ${equippedFrameMeta.nameVi}`
                      : 'Chưa trang bị Khung Avatar Mùa'}
                  </div>
                  <div className="text-xs text-slate-400">
                    Khung đã chọn sẽ hiển thị trên Thẻ Hiệp Sĩ tại Thị Trấn và đính kèm vào Bóng Ma PvP của bạn.
                  </div>
                </div>
              </div>

              {hero.equippedAvatarFrame && (
                <button
                  type="button"
                  onClick={() => handleEquipFrame(null)}
                  className="pixel-btn px-3 py-1.5 bg-[#121624] hover:bg-[#262e47] border-[#43507a] text-slate-300 text-xs font-bold cursor-pointer self-start sm:self-center"
                >
                  Tháo Khung
                </button>
              )}
            </div>

            {/* Avatar Frames Grid */}
            <div className="space-y-2.5">
              <h3 className="font-pixel text-xs sm:text-sm text-amber-300 flex items-center gap-2">
                <Crown className="w-4 h-4" />
                <span>
                  Bộ Sưu Tập Khung Avatar ({unlockedFrames.length}/
                  {allFrameCatalogList.length})
                </span>
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {allFrameCatalogList.map((frame) => {
                  const isOwned = unlockedFrames.includes(frame.id);
                  const isEquipped = hero.equippedAvatarFrame === frame.id;

                  return (
                    <div
                      key={frame.id}
                      className={`p-3 bg-[#1c2236] border-2 flex items-center justify-between gap-3 ${
                        isEquipped
                          ? 'border-amber-400 bg-[#232b45]'
                          : isOwned
                            ? 'border-[#3d4a70]'
                            : 'border-[#252e47] opacity-65'
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div
                          className={`w-11 h-11 bg-[#121624] flex items-center justify-center text-lg shrink-0 ${frame.cssClass}`}
                        >
                          <span aria-hidden="true">{frame.icon}</span>
                        </div>
                        <div className="min-w-0">
                          <div
                            className="text-xs font-bold truncate"
                            style={{ color: frame.borderColor }}
                          >
                            {frame.nameVi}
                          </div>
                          <div className="text-[10px] text-slate-400 truncate">
                            {frame.descriptionVi}
                          </div>
                        </div>
                      </div>

                      {isEquipped ? (
                        <span className="px-2 py-1 text-[10px] font-pixel bg-amber-500 text-[#121624] shrink-0">
                          ĐANG ĐEO
                        </span>
                      ) : isOwned ? (
                        <button
                          type="button"
                          onClick={() => handleEquipFrame(frame.id)}
                          className="pixel-btn px-2.5 py-1 bg-[#121624] hover:bg-[#262e47] border-amber-400/70 text-amber-300 text-[10px] font-bold cursor-pointer shrink-0"
                        >
                          Trang Bị
                        </button>
                      ) : (
                        <span className="px-2 py-1 text-[10px] font-mono-num text-slate-500 bg-[#121624] border border-[#2a3350] shrink-0">
                          Bậc {frame.tier}
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Seasonal Titles */}
            <div className="space-y-2.5">
              <h3 className="font-pixel text-xs sm:text-sm text-emerald-300 flex items-center gap-2">
                <Award className="w-4 h-4" />
                <span>Danh Hiệu Mùa Giải Đã Mở Khóa ({unlockedTitles.length})</span>
              </h3>
              {unlockedTitles.length === 0 ? (
                <div className="p-4 bg-[#1c2236] border border-[#343e5c] text-xs text-slate-400">
                  Đạt Bậc 15 ({seasonTheme.titles[15]}) hoặc Bậc 30 ({seasonTheme.titles[30]}) trong mùa giải để mở khóa Danh Hiệu Mùa vĩnh viễn!
                </div>
              ) : (
                <div className="flex flex-wrap gap-2">
                  {unlockedTitles.map((title) => {
                    const active = hero.activeTitle === title;
                    return (
                      <button
                        key={title}
                        type="button"
                        onClick={() => handleEquipTitle(active ? null : title)}
                        className={`pixel-btn px-3 py-1.5 text-xs font-pixel cursor-pointer ${
                          active
                            ? 'bg-emerald-500 text-[#121624] border-emerald-200'
                            : 'bg-[#1c2236] hover:bg-[#262e47] border-emerald-400/60 text-emerald-300'
                        }`}
                      >
                        ★ {title} {active ? '(Đang đeo)' : ''}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
