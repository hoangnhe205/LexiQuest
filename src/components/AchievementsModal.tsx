import React, { useState } from 'react';
import { Award, Check, Coins, Crown, Gift, Sparkles, X } from 'lucide-react';
import type { HeroSaveState } from '../types/game';
import {
  ACHIEVEMENTS,
  getEquippedTitle,
  type AchievementCategory,
  type AchievementDefinition,
} from '../utils/companionsAndAchievements';

interface AchievementsModalProps {
  hero: HeroSaveState;
  onClaimAchievement: (ach: AchievementDefinition) => void;
  onEquipTitle: (achievementId: string | null) => void;
  onClose: () => void;
}

const CATEGORY_TABS: { id: 'all' | AchievementCategory; label: string }[] = [
  { id: 'all', label: 'Tất cả (16)' },
  { id: 'combat', label: 'Chiến đấu' },
  { id: 'vocab', label: 'Học thuật' },
  { id: 'challenge', label: 'Tháp & PvP' },
  { id: 'collection', label: 'Sưu tầm' },
];

export const AchievementsModal: React.FC<AchievementsModalProps> = ({
  hero,
  onClaimAchievement,
  onEquipTitle,
  onClose,
}) => {
  const [filter, setFilter] = useState<'all' | AchievementCategory>('all');
  const claimedIds = hero.claimedAchievementIds ?? [];
  const equippedTitle = getEquippedTitle(hero);

  const visibleList = ACHIEVEMENTS.filter(
    (a) => filter === 'all' || a.category === filter
  );

  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="pixel-panel w-full max-w-4xl max-h-[92vh] overflow-y-auto p-6 space-y-5 relative bg-[#181e30]">
        <button
          type="button"
          onClick={onClose}
          aria-label="Đóng"
          className="absolute top-4 right-4 text-slate-400 hover:text-white cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="flex items-center gap-3 pr-6">
          <Award className="w-6 h-6 text-amber-400 shrink-0" />
          <div>
            <h2 className="font-pixel text-base sm:text-lg text-white">
              Thành Tựu & Danh Hiệu ({claimedIds.length}/{ACHIEVEMENTS.length})
            </h2>
            <p className="text-xs text-slate-400">
              Hoàn thành các mốc cày cuốc để nhận Vàng, Mảnh Cổ Ngữ và Danh Hiệu màu gắn cạnh tên trên BXH!
            </p>
          </div>
        </div>

        {/* Equipped Title Preview Bar */}
        <div className="p-3.5 bg-[#121624] border border-amber-500/40 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-2">
            <Crown className="w-4 h-4 text-amber-400 shrink-0" />
            <span className="text-slate-300">Danh hiệu đang đeo:</span>
            {equippedTitle ? (
              <span
                className="font-pixel px-2.5 py-1 bg-[#181e30] border font-bold"
                style={{
                  color: equippedTitle.titleColor,
                  borderColor: equippedTitle.titleColor,
                }}
              >
                [{equippedTitle.titleVi}]
              </span>
            ) : (
              <span className="text-slate-500">Chưa đeo danh hiệu</span>
            )}
          </div>

          {equippedTitle && (
            <button
              type="button"
              onClick={() => onEquipTitle(null)}
              className="text-slate-400 hover:text-rose-300 underline cursor-pointer"
            >
              Tháo danh hiệu
            </button>
          )}
        </div>

        {/* Category Filter Tabs */}
        <div className="flex flex-wrap gap-1.5">
          {CATEGORY_TABS.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id)}
              className={`px-3 py-1.5 text-xs font-bold border cursor-pointer ${
                filter === tab.id
                  ? 'bg-amber-500 border-amber-400 text-[#121624]'
                  : 'bg-[#121624] border-[#343e5c] text-slate-300 hover:text-white'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Achievement Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          {visibleList.map((ach) => {
            const { current, target } = ach.getProgress(hero);
            const pct = Math.min(100, Math.round((current / target) * 100));
            const isCompleted = current >= target;
            const isClaimed = claimedIds.includes(ach.id);
            const isEquipped = hero.equippedTitleId === ach.id;

            return (
              <div
                key={ach.id}
                className={`p-4 bg-[#121624] border-2 flex flex-col justify-between gap-3 ${
                  isCompleted && !isClaimed
                    ? 'border-amber-400 bg-amber-950/20'
                    : isClaimed
                      ? 'border-emerald-500/45'
                      : 'border-[#343e5c]'
                }`}
              >
                <div className="space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="font-semibold text-sm text-white">
                        {ach.nameVi}
                      </div>
                      <p className="text-xs text-slate-400 mt-0.5">
                        {ach.descriptionVi}
                      </p>
                    </div>
                    <span
                      className="text-[11px] font-bold px-2 py-0.5 bg-[#181e30] border whitespace-nowrap shrink-0"
                      style={{
                        color: ach.titleColor,
                        borderColor: ach.titleColor,
                      }}
                    >
                      [{ach.titleVi}]
                    </span>
                  </div>

                  {/* Progress Bar */}
                  <div className="space-y-1">
                    <div className="flex justify-between text-[11px] font-mono-num text-slate-400">
                      <span>Tiến độ</span>
                      <span className={isCompleted ? 'text-emerald-400 font-bold' : ''}>
                        {Math.min(current, target)} / {target}
                      </span>
                    </div>
                    <div className="h-2 bg-[#1c2236] border border-[#2c3654] overflow-hidden">
                      <div
                        className={`h-full transition-all duration-300 ${
                          isCompleted ? 'bg-emerald-400' : 'bg-sky-500'
                        }`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#232b44]">
                  <div className="flex items-center gap-3 text-xs font-mono-num">
                    <span className="text-amber-400 flex items-center gap-1">
                      <Coins className="w-3.5 h-3.5" />+{ach.rewardGold}V
                    </span>
                    <span className="text-sky-400 flex items-center gap-1">
                      <Sparkles className="w-3.5 h-3.5" />+{ach.rewardShards}M
                    </span>
                  </div>

                  {!isClaimed ? (
                    <button
                      type="button"
                      disabled={!isCompleted}
                      onClick={() => onClaimAchievement(ach)}
                      className={`pixel-btn inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                        isCompleted
                          ? 'bg-amber-500 hover:bg-amber-400 text-[#121624]'
                          : 'bg-[#1c2236] border-[#343e5c] text-slate-500'
                      }`}
                    >
                      <Gift className="w-3.5 h-3.5" />
                      <span>{isCompleted ? 'Nhận thưởng' : 'Chưa đạt'}</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={isEquipped}
                      onClick={() => onEquipTitle(ach.id)}
                      className={`pixel-btn inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold cursor-pointer disabled:cursor-default ${
                        isEquipped
                          ? 'bg-emerald-950/70 border-emerald-500/60 text-emerald-300'
                          : 'bg-[#262e47] hover:bg-[#323d5e] border-[#4b5b87] text-white'
                      }`}
                    >
                      {isEquipped && <Check className="w-3.5 h-3.5" />}
                      <span>{isEquipped ? 'Đang đeo' : 'Đeo Danh Hiệu'}</span>
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};