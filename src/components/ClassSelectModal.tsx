import { Check, X } from 'lucide-react';
import type { HeroClassId, TacticalHeroClassId } from '../types/game';
import {
  HERO_CLASSES,
  HERO_CLASS_ORDER,
  normalizeHeroClassId,
} from '../utils/tacticalBuild';

interface ClassSelectModalProps {
  currentClass?: HeroClassId;
  onSelect: (classId: TacticalHeroClassId) => void;
  onClose?: () => void;
}

export function ClassSelectModal({
  currentClass,
  onSelect,
  onClose,
}: ClassSelectModalProps) {
  const activeClassId = normalizeHeroClassId(currentClass);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm">
      <div className="pixel-panel w-full max-w-4xl border-2 border-amber-400/80 bg-[#121624] p-5 sm:p-6 shadow-2xl space-y-5">
        <div className="flex items-start justify-between gap-4 border-b-2 border-[#343e5c] pb-3">
          <div>
            <p className="font-pixel text-[11px] uppercase tracking-widest text-amber-400">
              Đền Chức Nghiệp · Anh Hùng
            </p>
            <h2 className="mt-1 font-pixel text-base sm:text-lg text-white">
              Chọn Chức Nghiệp Chiến Đấu
            </h2>
            <p className="mt-1 text-xs sm:text-sm text-slate-300">
              Mỗi Chức Nghiệp mang nội tại chiến thuật riêng. Bạn có thể chuyển đổi miễn phí bất cứ lúc nào tại Thị Trấn hoặc Bản đồ.
            </p>
          </div>
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              className="pixel-btn px-3 py-1.5 bg-[#1c2236] hover:bg-[#262e47] border-[#343e5c] text-xs font-bold text-slate-200 inline-flex items-center gap-1 cursor-pointer"
            >
              <X className="w-4 h-4" aria-hidden="true" />
              <span>Đóng</span>
            </button>
          )}
        </div>

        <div className="grid gap-4 md:grid-cols-3">
          {HERO_CLASS_ORDER.map((id) => {
            const cls = HERO_CLASSES[id];
            const isSelected = activeClassId === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => onSelect(id)}
                className={`group flex flex-col justify-between border-2 p-4 text-left transition-all cursor-pointer ${
                  isSelected
                    ? 'border-amber-400 bg-[#1c2236] shadow-[0_0_18px_rgba(251,191,36,0.18)]'
                    : 'border-[#343e5c] bg-[#1c2236]/80 hover:border-slate-400 hover:bg-[#1c2236]'
                }`}
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <span
                      className="w-11 h-11 bg-[#121624] border-2 flex items-center justify-center text-2xl"
                      style={{ borderColor: cls.accentColor }}
                    >
                      {cls.icon}
                    </span>
                    {isSelected && (
                      <span className="inline-flex items-center gap-1 bg-emerald-950/80 border border-emerald-400 px-2 py-0.5 text-[11px] font-bold text-emerald-300">
                        <Check className="w-3 h-3" aria-hidden="true" />
                        Đang chọn
                      </span>
                    )}
                  </div>
                  <div>
                    <h3
                      className="font-pixel text-xs sm:text-sm"
                      style={{ color: cls.accentColor }}
                    >
                      {cls.nameVi}
                    </h3>
                    <p className="text-[11px] font-mono-num text-slate-400">
                      {cls.titleEn}
                    </p>
                  </div>
                  <ul className="space-y-1.5 text-xs leading-relaxed text-slate-200">
                    {cls.passiveBulletsVi.map((b, idx) => (
                      <li key={idx} className="flex items-start gap-1.5">
                        <span
                          className="font-bold shrink-0"
                          style={{ color: cls.accentColor }}
                        >
                          ▸
                        </span>
                        <span>{b}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div
                  className={`pixel-btn mt-5 w-full py-2 text-center text-xs font-bold ${
                    isSelected
                      ? 'bg-emerald-950/75 border-emerald-400 text-emerald-300'
                      : 'bg-amber-500 text-[#121624] group-hover:bg-amber-400'
                  }`}
                >
                  {isSelected ? 'Giữ chức nghiệp này' : 'Chọn miễn phí'}
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
