import React from 'react';
import { Check, Sparkles, Star, X } from 'lucide-react';
import type { HeroSaveState, LegacyCompanionId } from '../types/game';
import {
  COMPANION_LIST,
  COMPANION_STAGE_THRESHOLDS,
  countGoldMasteryWords,
  getCompanionStage,
  type CompanionStage,
} from '../utils/companionsAndAchievements';

export const CompanionSprite: React.FC<{
  companionId: LegacyCompanionId;
  stage: CompanionStage;
  size?: number;
}> = ({ companionId, stage, size = 64 }) => {
  const crownGlow = stage === 3;
  const auraColor =
    companionId === 'rune_owl'
      ? '#10b981'
      : companionId === 'echo_cat'
        ? '#38bdf8'
        : '#f43f5e';

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 16 16"
      className="pixel-art shrink-0"
      aria-hidden="true"
    >
      {/* Aura cho cấp 2 & 3 */}
      {stage >= 2 && (
        <rect
          x="1"
          y="1"
          width="14"
          height="14"
          rx="2"
          fill={auraColor}
          opacity={stage === 3 ? 0.24 : 0.12}
        />
      )}

      {/* Vương miện / Hào quang cấp 3 */}
      {crownGlow && (
        <>
          <rect x="5" y="1" width="1" height="2" fill="#fbbf24" />
          <rect x="7" y="0" width="2" height="3" fill="#fde047" />
          <rect x="10" y="1" width="1" height="2" fill="#fbbf24" />
        </>
      )}

      {companionId === 'rune_owl' && (
        <>
          {/* Tai cú */}
          <rect x="4" y="3" width="2" height="2" fill="#059669" />
          <rect x="10" y="3" width="2" height="2" fill="#059669" />
          {/* Thân cú */}
          <rect x="4" y="4" width="8" height="9" fill="#10b981" />
          <rect x="5" y="8" width="6" height="4" fill="#d1fae5" />
          {/* Cánh */}
          <rect x="2" y="6" width="2" height="5" fill={stage >= 2 ? '#34d399' : '#047857'} />
          <rect x="12" y="6" width="2" height="5" fill={stage >= 2 ? '#34d399' : '#047857'} />
          {/* Mắt kính trí tuệ */}
          <rect x="5" y="5" width="2" height="2" fill="#fef08a" />
          <rect x="9" y="5" width="2" height="2" fill="#fef08a" />
          <rect x="6" y="6" width="1" height="1" fill="#0f172a" />
          <rect x="10" y="6" width="1" height="1" fill="#0f172a" />
          {/* Mỏ & Chân */}
          <rect x="7" y="7" width="2" height="1" fill="#f59e0b" />
          <rect x="5" y="13" width="2" height="2" fill="#f59e0b" />
          <rect x="9" y="13" width="2" height="2" fill="#f59e0b" />
        </>
      )}

      {companionId === 'echo_cat' && (
        <>
          {/* Tai mèo */}
          <rect x="3" y="3" width="2" height="3" fill="#0284c7" />
          <rect x="11" y="3" width="2" height="3" fill="#0284c7" />
          <rect x="4" y="4" width="1" height="1" fill="#f9a8d4" />
          <rect x="11" y="4" width="1" height="1" fill="#f9a8d4" />
          {/* Đầu & thân */}
          <rect x="3" y="5" width="10" height="8" fill="#38bdf8" />
          <rect x="5" y="9" width="6" height="4" fill="#e0f2fe" />
          {/* Mắt & mũi */}
          <rect x="5" y="7" width="2" height="2" fill="#0f172a" />
          <rect x="9" y="7" width="2" height="2" fill="#0f172a" />
          <rect x="5" y="7" width="1" height="1" fill="#ffffff" />
          <rect x="9" y="7" width="1" height="1" fill="#ffffff" />
          <rect x="7" y="9" width="2" height="1" fill="#fb7185" />
          {/* Tai nghe âm thanh cấp 2+ */}
          {stage >= 2 && (
            <>
              <rect x="2" y="6" width="1" height="4" fill="#fbbf24" />
              <rect x="13" y="6" width="1" height="4" fill="#fbbf24" />
            </>
          )}
          {/* Đuôi */}
          <rect x="13" y="10" width="2" height="2" fill="#0ea5e9" />
          <rect x="14" y="8" width="1" height="2" fill="#7dd3fc" />
        </>
      )}

      {companionId === 'ink_dragon' && (
        <>
          {/* Sừng rồng */}
          <rect x="4" y="2" width="1" height="2" fill="#fbbf24" />
          <rect x="11" y="2" width="1" height="2" fill="#fbbf24" />
          {/* Cánh rồng */}
          <rect x="1" y="6" width="3" height="4" fill={stage >= 2 ? '#fb7185' : '#9f1239'} />
          <rect x="12" y="6" width="3" height="4" fill={stage >= 2 ? '#fb7185' : '#9f1239'} />
          {/* Thân rồng */}
          <rect x="4" y="4" width="8" height="9" fill="#e11d48" />
          <rect x="6" y="8" width="4" height="5" fill="#fecdd3" />
          {/* Mắt rực lửa */}
          <rect x="5" y="6" width="2" height="2" fill="#fde047" />
          <rect x="9" y="6" width="2" height="2" fill="#fde047" />
          <rect x="6" y="6" width="1" height="1" fill="#0f172a" />
          <rect x="10" y="6" width="1" height="1" fill="#0f172a" />
          {/* Chân & Đuôi lửa */}
          <rect x="4" y="13" width="2" height="2" fill="#881337" />
          <rect x="10" y="13" width="2" height="2" fill="#881337" />
          <rect x="12" y="12" width="3" height="2" fill="#f97316" />
        </>
      )}
    </svg>
  );
};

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