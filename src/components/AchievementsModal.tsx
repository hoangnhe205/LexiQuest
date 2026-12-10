import React, { useMemo, useState } from 'react';
import {
  Award,
  Check,
  Coins,
  Gift,
  Lock,
  Pin,
  Sparkles,
  Ticket,
  X,
} from 'lucide-react';
import type { HeroSaveState } from '../types/game';
import {
  ACHIEVEMENT_CATEGORIES,
  ACHIEVEMENTS_CATALOG,
  evaluateAchievements,
  getEquippedBadges,
  MAX_EQUIPPED_BADGES,
  type AchievementCategory,
} from '../utils/achievements';
import { playClick } from '../utils/sfx8bit';

interface AchievementsModalProps {
  hero: HeroSaveState;
  onClaimAchievement: (achievementId: string) => void;
  onClaimAllAchievements: () => void;
  onToggleBadge: (achievementId: string) => void;
  onClose: () => void;
}

export const AchievementsModal: React.FC<AchievementsModalProps> = ({
  hero,
  onClaimAchievement,
  onClaimAllAchievements,
  onToggleBadge,
  onClose,
}) => {
  const [filter, setFilter] = useState<'all' | AchievementCategory>('all');
  const [badgeLimitNotice, setBadgeLimitNotice] = useState<string | null>(null);

  const evaluation = useMemo(() => evaluateAchievements(hero), [hero]);
  const unlockedCount = evaluation.unlockedIds.length;
  const totalCount = ACHIEVEMENTS_CATALOG.length;
  const overallPct = Math.round((unlockedCount / Math.max(1, totalCount)) * 100);
  const claimableCount = evaluation.claimableIds.length;

  const equippedBadges = useMemo(() => getEquippedBadges(hero), [hero]);
  const equippedBadgeIds = useMemo(
    () => new Set(equippedBadges.map((b) => b.id)),
    [equippedBadges]
  );

  const visibleList = useMemo(() => {
    const filtered = ACHIEVEMENTS_CATALOG.filter(
      (ach) => filter === 'all' || ach.category === filter
    );
    // Ưu tiên hiển thị các mốc có thể nhận thưởng lên đầu để người chơi đỡ phải cuộn tìm
    return [...filtered].sort((a, b) => {
      const pa = evaluation.progressById[a.id];
      const pb = evaluation.progressById[b.id];
      const aClaimable = pa?.unlocked && !pa?.claimed ? 1 : 0;
      const bClaimable = pb?.unlocked && !pb?.claimed ? 1 : 0;
      return bClaimable - aClaimable;
    });
  }, [filter, evaluation.progressById]);

  const handlePinClick = (achievementId: string, isCurrentlyPinned: boolean) => {
    if (!isCurrentlyPinned && equippedBadges.length >= MAX_EQUIPPED_BADGES) {
      playClick();
      setBadgeLimitNotice(
        `Bạn chỉ có thể ghim tối đa ${MAX_EQUIPPED_BADGES} Huy Hiệu cùng lúc. Hãy tháo bớt 1 huy hiệu trước nhé!`
      );
      return;
    }
    setBadgeLimitNotice(null);
    onToggleBadge(achievementId);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="achievements-modal-title"
      className="fixed inset-0 z-50 bg-black/80 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4"
    >
      <div className="pixel-panel w-full max-w-5xl max-h-[92vh] overflow-y-auto p-4 sm:p-6 space-y-5 relative bg-[#121624] border-2 border-amber-400/80">
        <button
          type="button"
          onClick={() => {
            playClick();
            onClose();
          }}
          aria-label="Đóng bảng Thành Tựu"
          className="absolute top-3.5 right-3.5 p-1.5 bg-[#1c2236] border border-[#343e5c] hover:border-amber-400 text-slate-300 hover:text-white cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>

        {/* Header + Claim All Button */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pr-9 border-b-2 border-[#2a3350] pb-4">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 bg-amber-950/70 border-2 border-amber-400 flex items-center justify-center text-amber-300 shrink-0">
              <Award className="w-6 h-6" aria-hidden="true" />
            </div>
            <div>
              <h2
                id="achievements-modal-title"
                className="font-pixel text-sm sm:text-lg text-amber-300"
              >
                THÀNH TỰU &amp; HUY HIỆU ({unlockedCount} / {totalCount})
              </h2>
              <p className="text-xs text-slate-400">
                Hoàn thành 25 mốc vinh quang để nhận Vàng, Mảnh Cổ Ngữ, Cuộn Triệu Hồi và ghim Huy Hiệu lên PvP &amp; BXH!
              </p>
            </div>
          </div>

          <button
            type="button"
            disabled={claimableCount === 0}
            onClick={onClaimAllAchievements}
            className={`pixel-btn relative px-4 py-2.5 text-xs font-pixel font-bold inline-flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
              claimableCount > 0
                ? 'bg-amber-500 hover:bg-amber-400 text-[#121624] border-amber-200'
                : 'bg-[#1c2236] border-[#343e5c] text-slate-400'
            }`}
          >
            <Gift className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Nhận Tất Cả Thưởng</span>
            {claimableCount > 0 && (
              <span className="px-1.5 py-0.5 text-[10px] font-mono-num bg-rose-600 text-white border border-rose-200 leading-none">
                {claimableCount}
              </span>
            )}
          </button>
        </div>

        {/* Overall Progress Bar + Equipped Badges Preview */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
          <div className="p-3.5 bg-[#1c2236] border border-[#343e5c] space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="font-bold text-slate-200">Tiến độ toàn hành trình</span>
              <span className="font-mono-num font-bold text-amber-300">
                {unlockedCount} / {totalCount} ({overallPct}%)
              </span>
            </div>
            <div className="h-3 bg-[#121624] border border-[#343e5c] overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-amber-500 to-emerald-400 transition-all duration-300"
                style={{ width: `${overallPct}%` }}
              />
            </div>
          </div>

          <div className="p-3.5 bg-[#1c2236] border border-amber-400/40 space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="font-bold text-amber-200 inline-flex items-center gap-1.5">
                <Pin className="w-3.5 h-3.5 text-amber-400" aria-hidden="true" />
                Huy Hiệu Đang Ghim ({equippedBadges.length}/{MAX_EQUIPPED_BADGES})
              </span>
              <span className="text-[11px] text-slate-400">
                Hiển thị ở Thị Trấn, PvP &amp; BXH
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {Array.from({ length: MAX_EQUIPPED_BADGES }, (_, slotIdx) => {
                const badge = equippedBadges[slotIdx];
                if (!badge) {
                  return (
                    <span
                      key={`empty_${slotIdx}`}
                      className="px-2.5 py-1 text-[11px] bg-[#121624] border border-dashed border-[#343e5c] text-slate-500"
                    >
                      [Ô trống #{slotIdx + 1}]
                    </span>
                  );
                }
                return (
                  <button
                    key={badge.id}
                    type="button"
                    onClick={() => handlePinClick(badge.id, true)}
                    title={`Bấm để tháo huy hiệu "${badge.titleVi}"`}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-bold bg-[#121624] border hover:opacity-85 cursor-pointer"
                    style={{
                      color: badge.badgeColor,
                      borderColor: badge.badgeColor,
                    }}
                  >
                    <span aria-hidden="true">{badge.badgeIcon}</span>
                    <span>{badge.titleVi}</span>
                    <X className="w-3 h-3 opacity-70" />
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {badgeLimitNotice && (
          <div
            role="status"
            className="px-3.5 py-2 bg-amber-950/50 border border-amber-400/70 text-xs text-amber-200"
          >
            {badgeLimitNotice}
          </div>
        )}

        {/* 5 Category Filter Tabs */}
        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => {
              playClick();
              setFilter('all');
            }}
            className={`pixel-btn px-3 py-1.5 text-xs font-bold cursor-pointer ${
              filter === 'all'
                ? 'bg-amber-500 border-amber-300 text-[#121624]'
                : 'bg-[#1c2236] border-[#343e5c] text-slate-300 hover:text-white'
            }`}
          >
            Tất cả ({totalCount})
          </button>

          {ACHIEVEMENT_CATEGORIES.map((cat) => {
            const catItems = ACHIEVEMENTS_CATALOG.filter(
              (a) => a.category === cat.id
            );
            const catUnlocked = catItems.filter(
              (a) => evaluation.progressById[a.id]?.unlocked
            ).length;
            const catClaimable = catItems.filter(
              (a) =>
                evaluation.progressById[a.id]?.unlocked &&
                !evaluation.progressById[a.id]?.claimed
            ).length;

            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => {
                  playClick();
                  setFilter(cat.id);
                }}
                className={`pixel-btn relative px-3 py-1.5 text-xs font-bold cursor-pointer inline-flex items-center gap-1.5 ${
                  filter === cat.id
                    ? 'bg-amber-500 border-amber-300 text-[#121624]'
                    : 'bg-[#1c2236] border-[#343e5c] text-slate-300 hover:text-white'
                }`}
              >
                <span>
                  {cat.labelVi} ({catUnlocked}/{catItems.length})
                </span>
                {catClaimable > 0 && (
                  <span className="w-2 h-2 rounded-full bg-rose-500 shrink-0" />
                )}
              </button>
            );
          })}
        </div>

        {/* Achievement Cards Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          {visibleList.map((ach) => {
            const entry = evaluation.progressById[ach.id];
            const current = entry?.current ?? 0;
            const target = entry?.target ?? 1;
            const isUnlocked = entry?.unlocked ?? false;
            const isClaimed = entry?.claimed ?? false;
            const isPinned = equippedBadgeIds.has(ach.id);
            const pct = Math.min(100, Math.round((current / Math.max(1, target)) * 100));

            return (
              <div
                key={ach.id}
                className={`p-4 bg-[#1c2236] border-2 flex flex-col justify-between gap-3 transition-colors ${
                  isUnlocked && !isClaimed
                    ? 'border-amber-400 bg-amber-950/20 shadow-[0_0_16px_rgba(251,191,36,0.14)]'
                    : isUnlocked
                      ? 'border-emerald-500/50'
                      : 'border-[#343e5c]'
                }`}
              >
                <div className="space-y-2.5">
                  <div className="flex items-start gap-3">
                    <div
                      className="w-10 h-10 bg-[#121624] border-2 flex items-center justify-center text-lg shrink-0"
                      style={{
                        borderColor: isUnlocked ? ach.badgeColor : '#343e5c',
                        opacity: isUnlocked ? 1 : 0.55,
                      }}
                    >
                      <span aria-hidden="true">{ach.badgeIcon}</span>
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="flex items-start justify-between gap-2">
                        <h3 className="font-bold text-sm text-white leading-snug">
                          {ach.titleVi}
                        </h3>
                        {isUnlocked ? (
                          <span
                            className="px-2 py-0.5 text-[10px] font-bold bg-[#121624] border whitespace-nowrap shrink-0"
                            style={{
                              color: ach.badgeColor,
                              borderColor: ach.badgeColor,
                            }}
                          >
                            {isClaimed ? 'Đã nhận' : 'Mới mở!'}
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-1.5 py-0.5 text-[10px] bg-[#121624] border border-[#343e5c] text-slate-400 shrink-0">
                            <Lock className="w-3 h-3" aria-hidden="true" />
                            Khóa
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-slate-300 mt-0.5 leading-relaxed">
                        {ach.descriptionVi}
                      </p>
                    </div>
                  </div>

                  {/* Progress Bar */}
                  <div className="space-y-1">
                    <div className="flex justify-between text-[11px] font-mono-num text-slate-400">
                      <span>Tiến độ</span>
                      <span className={isUnlocked ? 'text-emerald-300 font-bold' : ''}>
                        {Math.min(current, target)} / {target}
                      </span>
                    </div>
                    <div className="h-2 bg-[#121624] border border-[#2c3654] overflow-hidden">
                      <div
                        className={`h-full transition-all duration-300 ${
                          isUnlocked ? 'bg-emerald-400' : 'bg-sky-500'
                        }`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                </div>

                {/* Reward + Actions */}
                <div className="flex flex-wrap items-center justify-between gap-2 pt-2.5 border-t border-[#2c3654]">
                  <div className="flex flex-wrap items-center gap-2.5 text-xs font-mono-num">
                    {ach.reward.gold ? (
                      <span className="text-amber-300 inline-flex items-center gap-1 font-bold">
                        <Coins className="w-3.5 h-3.5" aria-hidden="true" />+
                        {ach.reward.gold}V
                      </span>
                    ) : null}
                    {ach.reward.runeShards ? (
                      <span className="text-sky-300 inline-flex items-center gap-1 font-bold">
                        <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />+
                        {ach.reward.runeShards}M
                      </span>
                    ) : null}
                    {ach.reward.summonTickets ? (
                      <span className="text-yellow-300 inline-flex items-center gap-1 font-bold">
                        <Ticket className="w-3.5 h-3.5" aria-hidden="true" />+
                        {ach.reward.summonTickets}
                      </span>
                    ) : null}
                  </div>

                  <div className="flex items-center gap-1.5">
                    {isUnlocked && (
                      <button
                        type="button"
                        onClick={() => handlePinClick(ach.id, isPinned)}
                        className={`pixel-btn inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-bold cursor-pointer ${
                          isPinned
                            ? 'bg-emerald-950/80 border-emerald-400 text-emerald-300'
                            : 'bg-[#121624] hover:bg-[#262e47] border-[#4b5b87] text-slate-200'
                        }`}
                      >
                        {isPinned ? (
                          <>
                            <Check className="w-3 h-3" aria-hidden="true" />
                            <span>Đang Ghim</span>
                          </>
                        ) : (
                          <>
                            <Pin className="w-3 h-3" aria-hidden="true" />
                            <span>
                              Ghim Huy Hiệu ({equippedBadges.length}/{MAX_EQUIPPED_BADGES})
                            </span>
                          </>
                        )}
                      </button>
                    )}

                    {!isClaimed ? (
                      <button
                        type="button"
                        disabled={!isUnlocked}
                        onClick={() => onClaimAchievement(ach.id)}
                        className={`pixel-btn inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-bold cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                          isUnlocked
                            ? 'bg-amber-500 hover:bg-amber-400 text-[#121624]'
                            : 'bg-[#121624] border-[#343e5c] text-slate-500'
                        }`}
                      >
                        <Gift className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>{isUnlocked ? 'Nhận thưởng' : 'Chưa đạt'}</span>
                      </button>
                    ) : (
                      <span className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-bold text-emerald-300 bg-emerald-950/40 border border-emerald-500/40">
                        <Check className="w-3 h-3" aria-hidden="true" />
                        Đã nhận
                      </span>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
