import { HERO_CLASSES } from '../utils/stats';
import type { HeroClassId } from '../types/game';

interface ClassSelectModalProps {
  currentClass?: HeroClassId;
  onSelect: (classId: HeroClassId) => void;
  onClose?: () => void;
}

const CLASS_ORDER: HeroClassId[] = ['reflex_blade', 'wordweaver', 'lore_scholar'];

const CLASS_ICONS: Record<HeroClassId, string> = {
  reflex_blade: '⚔️',
  wordweaver: '🪄',
  lore_scholar: '📜',
};

export function ClassSelectModal({
  currentClass,
  onSelect,
  onClose,
}: ClassSelectModalProps) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
      <div className="w-full max-w-3xl rounded-2xl border border-slate-700 bg-[#181d2f] p-6 shadow-2xl">
        <div className="mb-6 flex items-start justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-widest text-amber-400">
              Hệ Phái Anh Hùng
            </p>
            <h2 className="mt-1 text-2xl font-bold text-white">
              Chọn Con Đường Tu Luyện
            </h2>
            <p className="mt-1 text-sm text-slate-400">
              Mỗi hệ phái cường hóa một kỹ năng tiếng Anh riêng. Bạn có thể đổi lại bất cứ lúc nào ngoài Bản đồ.
            </p>
          </div>
          {onClose && (
            <button
              onClick={onClose}
              className="rounded-lg border border-slate-700 px-3 py-1.5 text-sm text-slate-300 hover:bg-slate-800"
            >
              Đóng
            </button>
          )}
        </div>

        <div className="grid gap-4 md:grid-cols-3">
          {CLASS_ORDER.map((id) => {
            const cls = HERO_CLASSES[id];
            const isSelected = currentClass === id;
            return (
              <button
                key={id}
                onClick={() => onSelect(id)}
                className={`group flex flex-col justify-between rounded-xl border p-4 text-left transition-all ${
                  isSelected
                    ? 'border-amber-400 bg-amber-500/10 ring-1 ring-amber-400/50'
                    : 'border-slate-700/80 bg-[#121624] hover:border-slate-500 hover:bg-slate-800/60'
                }`}
              >
                <div>
                  <div className="mb-3 flex items-center justify-between">
                    <span className="text-3xl">{CLASS_ICONS[id]}</span>
                    {isSelected && (
                      <span className="rounded-full bg-amber-400/20 px-2.5 py-0.5 text-xs font-semibold text-amber-300">
                        Đang chọn
                      </span>
                    )}
                  </div>
                  <h3
                    className="text-lg font-bold"
                    style={{ color: cls.accentColor }}
                  >
                    {cls.nameVi}
                  </h3>
                  <p className="text-xs font-medium text-slate-400">
                    {cls.titleEn}
                  </p>
                  <p className="mt-3 text-sm leading-relaxed text-slate-300">
                    {cls.descriptionVi}
                  </p>
                </div>

                <div className="mt-5 w-full rounded-lg bg-slate-800/80 py-2 text-center text-sm font-semibold text-white group-hover:bg-slate-700">
                  {isSelected ? 'Giữ hệ phái này' : 'Chọn hệ phái'}
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}