import React from 'react';
import { Cloud, Flame } from 'lucide-react';
import type { GameView } from '../types/game';

interface TopBarProps {
  activeView: GameView;
  onNavigate: (view: GameView) => void;
  onQuickBattle: () => void;
  onOpenCloudSync: () => void;
  streakCount: number;
  claimableQuests: number;
  townAlerts?: number;
  onOpenDailyQuests: () => void;
}

const NAV_ITEMS: { view: GameView; label: string }[] = [
  { view: 'MAP', label: 'Bản đồ' },
  { view: 'DAILY_DUNGEON', label: 'Hầm Ngục' },
  { view: 'TOWN', label: 'Thị Trấn' },
  { view: 'FORGE', label: 'Trang bị' },
  { view: 'LEXICON', label: 'Sổ từ vựng' },
  { view: 'ANALYTICS', label: 'Thống kê' },
];

export const TopBar: React.FC<TopBarProps> = ({
  activeView,
  onNavigate,
  onQuickBattle,
  onOpenCloudSync,
  streakCount,
  claimableQuests,
  townAlerts = 0, // <-- Chỗ 2: thêm dòng này để nhận giá trị (mặc định là 0)
  onOpenDailyQuests,
}) => {
  return (
    <header className="sticky top-0 z-30 bg-[#121624]/95 backdrop-blur border-b-2 border-[#343e5c]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3 sm:gap-6">
        <button
          type="button"
          onClick={() => onNavigate('MAP')}
          className="font-pixel text-lg sm:text-xl tracking-wide text-amber-400 hover:text-amber-300 transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-amber-400"
        >
          LexiQuest
        </button>

        <nav
          aria-label="Điều hướng chính"
          className="flex items-center gap-4 sm:gap-6 overflow-x-auto"
        >
          {NAV_ITEMS.map((item) => {
            const isActive = activeView === item.view;
            // <-- Chỗ 3: hiện chấm đỏ ở nút "Thị Trấn" khi có Nhiệm vụ ngày HOẶC Thành tựu chờ nhận
            const showTownDot =
              item.view === 'TOWN' && (claimableQuests > 0 || townAlerts > 0);
            return (
              <button
                key={item.view}
                type="button"
                onClick={() => onNavigate(item.view)}
                className={`relative py-2 text-sm font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-amber-400 ${
                  isActive
                    ? 'text-white'
                    : 'text-slate-400 hover:text-slate-100'
                }`}
              >
                <span className="inline-flex items-center gap-1.5">
                  {item.label}
                  {showTownDot && (
                    <span className="w-2 h-2 rounded-full bg-rose-500 inline-block" />
                  )}
                </span>
                {isActive && (
                  <span
                    aria-hidden="true"
                    className="absolute left-0 right-0 -bottom-[2px] h-[2px] bg-amber-400"
                  />
                )}
              </button>
            );
          })}
        </nav>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onOpenDailyQuests}
            title="Nhiệm vụ ngày & Chuỗi lửa"
            className="pixel-btn relative inline-flex items-center gap-1 px-2.5 py-2 bg-[#1c2236] hover:bg-[#27304d] text-orange-300 text-xs font-bold whitespace-nowrap cursor-pointer"
          >
            <Flame className="w-4 h-4 text-orange-400" />
            <span>{streakCount}</span>
            {claimableQuests > 0 && (
              <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-rose-500 text-white text-[10px] flex items-center justify-center font-bold">
                {claimableQuests}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={onOpenCloudSync}
            title="Đồng bộ tiến độ Cloud"
            className="pixel-btn inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-2 bg-[#1c2236] hover:bg-[#27304d] text-sky-400 text-xs font-bold whitespace-nowrap cursor-pointer"
          >
            <Cloud className="w-4 h-4" />
            <span className="hidden md:inline">Cloud</span>
          </button>

          <button
            type="button"
            onClick={onQuickBattle}
            className="pixel-btn px-3.5 sm:px-4 py-2 bg-amber-500 hover:bg-amber-400 text-[#121624] text-xs sm:text-sm font-bold whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-white"
          >
            Vào trận
          </button>
        </div>
      </div>
    </header>
  );
};