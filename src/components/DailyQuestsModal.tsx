import React from 'react';
import { CheckCircle2, Flame, Gift, X } from 'lucide-react';
import type { HeroSaveState } from '../types/game';
import {
  DAILY_QUESTS,
  ensureDailyState,
  getQuestProgress,
  type DailyQuestDef,
} from '../utils/dailyQuests';

interface DailyQuestsModalProps {
  hero: HeroSaveState;
  onClaimQuest: (quest: DailyQuestDef) => void;
  onClose: () => void;
}

export const DailyQuestsModal: React.FC<DailyQuestsModalProps> = ({
  hero,
  onClaimQuest,
  onClose,
}) => {
  const daily = ensureDailyState(hero);

  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="pixel-panel w-full max-w-lg p-6 space-y-5 relative bg-[#181e30]">
        <button
          type="button"
          onClick={onClose}
          aria-label="Đóng"
          className="absolute top-4 right-4 text-slate-400 hover:text-white cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>

        {/* Header + Streak */}
        <div className="flex items-center justify-between gap-4 pr-6">
          <div className="flex items-center gap-3">
            <Gift className="w-6 h-6 text-amber-400" />
            <div>
              <h2 className="font-pixel text-base text-white">Nhiệm Vụ Ngày</h2>
              <p className="text-xs text-slate-400">
                Làm mới vào 00:00 mỗi ngày · {daily.dateKey}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 px-3 py-1.5 bg-orange-950/60 border border-orange-500/60 text-orange-300 font-mono-num text-sm font-bold">
            <Flame className="w-4 h-4 text-orange-400" />
            <span>{daily.streak} ngày</span>
          </div>
        </div>

        {/* Quest List */}
        <div className="space-y-3">
          {DAILY_QUESTS.map((q) => {
            const progress = Math.min(q.target, getQuestProgress(hero, q.id));
            const isDone = progress >= q.target;
            const isClaimed = daily.claimedIds.includes(q.id);
            const pct = Math.round((progress / q.target) * 100);

            const rewards: string[] = [];
            if (q.rewardGold > 0) rewards.push(`+${q.rewardGold} Vàng`);
            if (q.rewardShards > 0) rewards.push(`+${q.rewardShards} Mảnh`);
            if (q.rewardScrolls > 0) rewards.push(`+${q.rewardScrolls} Cuộn Gợi Ý`);

            return (
              <div
                key={q.id}
                className={`p-4 bg-[#121624] border space-y-2.5 ${
                  isClaimed
                    ? 'border-emerald-500/40 opacity-75'
                    : isDone
                      ? 'border-amber-400/80'
                      : 'border-[#2c3654]'
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="text-sm font-bold text-white">{q.titleVi}</div>
                    <div className="text-xs text-slate-400">{q.descVi}</div>
                    <div className="text-xs text-amber-300 font-mono-num mt-1">
                      Thưởng: {rewards.join(' · ')}
                    </div>
                  </div>

                  {isClaimed ? (
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-400 shrink-0">
                      <CheckCircle2 className="w-4 h-4" />
                      Đã nhận
                    </span>
                  ) : (
                    <button
                      type="button"
                      disabled={!isDone}
                      onClick={() => onClaimQuest(q)}
                      className="pixel-btn px-3 py-1.5 bg-amber-500 hover:bg-amber-400 text-[#121624] text-xs font-bold shrink-0 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                    >
                      Nhận thưởng
                    </button>
                  )}
                </div>

                <div className="space-y-1">
                  <div className="flex justify-between text-[11px] font-mono-num text-slate-400">
                    <span>Tiến độ</span>
                    <span>
                      {progress}/{q.target}
                    </span>
                  </div>
                  <div className="h-2 bg-[#1c2236] overflow-hidden">
                    <div
                      className={`h-full transition-all ${
                        isClaimed ? 'bg-emerald-500' : 'bg-amber-400'
                      }`}
                      style={{ width: `${pct}%` }}
                    />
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