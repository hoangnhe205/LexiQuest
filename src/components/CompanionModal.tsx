import React from 'react';
import { Check, Sparkles, Star, X } from 'lucide-react';
import type { HeroSaveState, LegacyCompanionId } from '../types/game';
import {
  COMPANION_LIST,
  COMPANION_STAGE_THRESHOLDS,
  countGoldMasteryWords,
  getCompanionStage,
} from '../utils/companionsAndAchievements';
import { CompanionSprite } from './CompanionSprite';

export { CompanionSprite };

interface CompanionModalProps {
  hero: HeroSaveState;
  onSelectCompanion: (id: LegacyCompanionId) => void;
  onClose: () => void;
}

export const CompanionModal: React.FC<CompanionModalProps> = ({
  hero,
  onSelectCompanion,
  onClose,
}) => {
  const goldWords = countGoldMasteryWords(hero);
  const currentStage = getCompanionStage(goldWords);
  const nextThreshold =
    currentStage === 1
      ? COMPANION_STAGE_THRESHOLDS[1]
      : currentStage === 2
        ? COMPANION_STAGE_THRESHOLDS[2]
        : COMPANION_STAGE_THRESHOLDS[2];
  const progressPct =
    currentStage === 3
      ? 100
      : Math.min(100, Math.round((goldWords / nextThreshold) * 100));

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
          <Sparkles className="w-6 h-6 text-emerald-400 shrink-0" />
          <div>
            <h2 className="font-pixel text-base sm:text-lg text-white">
              Linh Thú Đồng Hành (Tiến Hóa 3 Cấp)
            </h2>
            <p className="text-xs text-slate-400">
              Chọn 1 linh thú ra trận cùng Hiệp sĩ. Linh thú tự tiến hóa bằng số từ vựng đạt hạng Vàng trong Sổ từ vựng!
            </p>
          </div>
        </div>

        {/* Evolution Progress Bar */}
        <div className="p-4 bg-[#121624] border border-amber-500/40 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono-num">
            <span className="text-amber-300 font-bold flex items-center gap-1.5">
              <Star className="w-4 h-4 fill-amber-400 text-amber-400" />
              Cấp tiến hóa hiện tại: Cấp {currentStage}/3
            </span>
            <span className="text-slate-300">
              Từ vựng hạng Vàng:{' '}
              <strong className="text-emerald-400">{goldWords}</strong>
              {currentStage < 3
                ? ` / ${nextThreshold} để tiến hóa Cấp ${currentStage + 1}`
                : ' (Đã đạt cấp Thần Thú tối đa!)'}
            </span>
          </div>
          <div className="h-2.5 bg-[#1c2236] border border-[#343e5c] overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-emerald-500 to-amber-400 transition-all duration-300"
              style={{ width: `${progressPct}%` }}
            />
          </div>
          <div className="flex justify-between text-[11px] text-slate-500 font-mono-num">
            <span>Cấp 1: Sơ Sinh (0 từ Vàng)</span>
            <span>Cấp 2: Trưởng Thành (8 từ Vàng)</span>
            <span>Cấp 3: Thần Thú (20 từ Vàng)</span>
          </div>
        </div>

        {/* 3 Companions Grid */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {COMPANION_LIST.map((pet) => {
            const isSelected = hero.companionId === pet.id;
            const stageName = pet.stageNamesVi[currentStage - 1];
            const passiveText = pet.passiveByStageVi[currentStage - 1];

            return (
              <div
                key={pet.id}
                className={`p-4 bg-[#121624] border-2 flex flex-col justify-between gap-4 transition-colors ${
                  isSelected
                    ? 'border-amber-400 shadow-[0_0_20px_rgba(251,191,36,0.18)]'
                    : 'border-[#343e5c]'
                }`}
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className="text-[11px] font-bold px-2 py-0.5 bg-[#181e30] border"
                      style={{ color: pet.accentColor, borderColor: pet.accentColor }}
                    >
                      {pet.roleVi}
                    </span>
                    <span className="text-[11px] font-mono-num text-slate-400">
                      Cấp {currentStage}
                    </span>
                  </div>

                  <div className="flex flex-col items-center py-2 bg-[#181e30] border border-[#2c3654]">
                    <div className="animate-sprite-bob">
                      <CompanionSprite
                        companionId={pet.id}
                        stage={currentStage}
                        size={72}
                      />
                    </div>
                    <div className="font-pixel text-sm text-white mt-2">
                      {stageName}
                    </div>
                    <div className="text-[11px] text-slate-400">({pet.nameVi})</div>
                  </div>

                  <div className="space-y-2 text-xs">
                    <div className="p-2.5 bg-[#181e30] border border-[#2c3654]">
                      <div className="text-[11px] text-slate-400 font-semibold mb-0.5">
                        Nội tại hiện tại (Cấp {currentStage}):
                      </div>
                      <div style={{ color: pet.accentColor }} className="font-semibold">
                        {passiveText}
                      </div>
                    </div>

                    <div className="p-2.5 bg-[#181e30] border border-amber-500/30">
                      <div className="text-[11px] text-amber-300 font-semibold mb-0.5">
                        Kỹ năng kích hoạt: {pet.activeSkillNameVi}
                      </div>
                      <p className="text-slate-300 leading-relaxed">
                        {pet.activeSkillDescVi}
                      </p>
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  disabled={isSelected}
                  onClick={() => onSelectCompanion(pet.id)}
                  className={`pixel-btn w-full py-2.5 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer disabled:cursor-default ${
                    isSelected
                      ? 'bg-emerald-950/70 border-emerald-500/60 text-emerald-300'
                      : 'bg-amber-500 hover:bg-amber-400 text-[#121624]'
                  }`}
                >
                  {isSelected ? (
                    <>
                      <Check className="w-4 h-4" />
                      <span>Đang đồng hành</span>
                    </>
                  ) : (
                    <span>Chọn xuất trận cùng</span>
                  )}
                </button>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
