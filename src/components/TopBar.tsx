import React from 'react';
import { BarChart3, Cloud, Download, Flame, Sparkles, Ticket } from 'lucide-react';
import type { GameView } from '../types/game';

interface TopBarProps {
  activeView: GameView;
  onNavigate: (view: GameView) => void;
  onQuickBattle: () => void;
  onOpenCustomDungeon?: () => void;
  onOpenGachaAltar?: () => void;
  summonTickets?: number;
  onOpenLearningAnalytics?: () => void;
  onOpenCloudSync: () => void;
  streakCount: number;
  claimableQuests: number;
  townAlerts?: number;
  onOpenDailyQuests: () => void;
  sfxMuted?: boolean;
  onToggleSfxMute?: () => void;
  canInstallPwa?: boolean;
  onInstallPwa?: () => void;
}

const NAV_ITEMS: { view: GameView; label: string }[] = [
  { view: 'MAP', label: 'Bản đồ' },
  { view: 'DAILY_DUNGEON', label: 'Hầm Ngục' },
  { view: 'TOWN', label: 'Thị Trấn' },
  { view: 'FORGE', label: 'Trang bị' },
  { view: 'LEXICON', label: 'Sổ từ vựng' },
  { view: 'ANALYTICS', label: 'Thống kê' },
];

/** Icon loa 8-bit phong cách Pixel RPG (16x16 crisp edges) */
const PixelSpeakerIcon: React.FC<{ muted: boolean }> = ({ muted }) => (
  <svg
    viewBox="0 0 16 16"
    width="16"
    height="16"
    fill="currentColor"
    shapeRendering="crispEdges"
    aria-hidden="true"
    className="w-4 h-4 shrink-0"
  >
    {/* Speaker body */}
    <rect x="2" y="6" width="3" height="4" />
    <rect x="5" y="5" width="1" height="6" />
    <rect x="6" y="4" width="1" height="8" />
    <rect x="7" y="3" width="2" height="10" />
    {muted ? (
      <>
        {/* Pixel X mute mark */}
        <rect x="11" y="5" width="1" height="1" />
        <rect x="14" y="5" width="1" height="1" />
        <rect x="12" y="6" width="2" height="1" />
        <rect x="12" y="7" width="2" height="2" />
        <rect x="11" y="9" width="1" height="1" />
        <rect x="14" y="9" width="1" height="1" />
        <rect x="10" y="4" width="1" height="1" />
        <rect x="15" y="4" width="1" height="1" />
        <rect x="10" y="10" width="1" height="1" />
        <rect x="15" y="10" width="1" height="1" />
      </>
    ) : (
      <>
        {/* Pixel sound waves */}
        <rect x="11" y="6" width="1" height="4" />
        <rect x="13" y="4" width="1" height="2" />
        <rect x="14" y="6" width="1" height="4" />
        <rect x="13" y="10" width="1" height="2" />
      </>
    )}
  </svg>
);

export const TopBar: React.FC<TopBarProps> = ({
  activeView,
  onNavigate,
  onQuickBattle,
  onOpenCustomDungeon,
  onOpenGachaAltar,
  summonTickets = 0,
  onOpenLearningAnalytics,
  onOpenCloudSync,
  streakCount,
  claimableQuests,
  townAlerts = 0,
  onOpenDailyQuests,
  sfxMuted = false,
  onToggleSfxMute,
  canInstallPwa = false,
  onInstallPwa,
}) => {
  return (
    <header className="sticky top-0 z-30 bg-[#121624]/95 backdrop-blur border-b-2 border-[#343e5c]">
      <div className="max-w-7xl mx-auto px-3 sm:px-6 h-16 flex items-center justify-between gap-2 sm:gap-5">
        <button
          type="button"
          onClick={() => onNavigate('MAP')}
          className="font-pixel text-base sm:text-xl tracking-wide text-amber-400 hover:text-amber-300 transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-amber-400"
        >
          LexiQuest
        </button>

        <nav
          aria-label="Điều hướng chính"
          className="flex items-center gap-3.5 sm:gap-6 overflow-x-auto"
        >
          {NAV_ITEMS.map((item) => {
            const isActive = activeView === item.view;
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

        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          {canInstallPwa && onInstallPwa && (
            <button
              type="button"
              onClick={onInstallPwa}
              title="Cài ứng dụng LexiQuest PWA lên thiết bị"
              className="pixel-btn font-pixel inline-flex items-center gap-1.5 px-2.5 py-2 bg-[#1c2236] hover:bg-[#262e47] border-amber-400/70 text-amber-300 text-[11px] font-bold whitespace-nowrap cursor-pointer focus-visible:outline-2 focus-visible:outline-amber-400"
            >
              <Download className="w-3.5 h-3.5 text-amber-400 shrink-0" aria-hidden="true" />
              <span className="hidden sm:inline">Cài App</span>
            </button>
          )}

          {onToggleSfxMute && (
            <button
              type="button"
              onClick={onToggleSfxMute}
              aria-pressed={!sfxMuted}
              aria-label={sfxMuted ? 'Bật âm thanh 8-bit' : 'Tắt âm thanh 8-bit'}
              title={sfxMuted ? 'Bật âm thanh 8-bit (SFX)' : 'Tắt âm thanh 8-bit (SFX)'}
              className={`pixel-btn inline-flex items-center justify-center gap-1 px-2.5 py-2 text-xs font-bold whitespace-nowrap cursor-pointer focus-visible:outline-2 focus-visible:outline-amber-400 ${
                sfxMuted
                  ? 'bg-[#121624] hover:bg-[#1c2236] border-[#343e5c] text-slate-500'
                  : 'bg-[#1c2236] hover:bg-[#27304d] border-sky-400/60 text-sky-300'
              }`}
            >
              <PixelSpeakerIcon muted={sfxMuted} />
              <span className="hidden xl:inline font-pixel text-[10px]">
                {sfxMuted ? 'TẮT' : '8-BIT'}
              </span>
            </button>
          )}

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

          {onOpenGachaAltar && (
            <button
              type="button"
              onClick={onOpenGachaAltar}
              title="Mở Đài Triệu Hồi Cổ Ngữ (Gacha)"
              className="pixel-btn relative inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-2 bg-[#1c2236] hover:bg-[#27304d] border-amber-400/75 text-amber-300 text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-amber-400"
            >
              <Ticket className="w-4 h-4 text-amber-400 shrink-0" aria-hidden="true" />
              <span className="hidden lg:inline">Triệu Hồi</span>
              <span className="font-mono-num px-1 py-0.5 text-[10px] bg-amber-500/20 border border-amber-400/60 text-amber-200 leading-none">
                {summonTickets}
              </span>
            </button>
          )}

          {onOpenLearningAnalytics && (
            <button
              type="button"
              onClick={onOpenLearningAnalytics}
              title="Mở Bảng Phân Tích Học Tập (Heatmap & Từ Hay Sai)"
              className="pixel-btn inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-2 bg-[#1c2236] hover:bg-[#27304d] border-cyan-400/60 text-cyan-300 text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-amber-400"
            >
              <BarChart3 className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span className="hidden sm:inline">Phân tích</span>
            </button>
          )}

          <button
            type="button"
            onClick={onOpenCloudSync}
            title="Cloud Save đa thiết bị (Supabase)"
            className="pixel-btn inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-2 bg-[#1c2236] hover:bg-[#27304d] text-sky-400 text-xs font-bold whitespace-nowrap cursor-pointer"
          >
            <Cloud className="w-4 h-4" />
            <span className="hidden md:inline">Cloud Save</span>
          </button>

          {onOpenCustomDungeon && (
            <button
              type="button"
              onClick={onOpenCustomDungeon}
              title="Triệu hồi Hầm Ngục Tự Tạo bằng Gemini AI"
              className="pixel-btn inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-2 bg-emerald-500 hover:bg-emerald-400 text-[#121624] text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-white"
            >
              <Sparkles className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>Hầm Ngục AI</span>
            </button>
          )}

          <button
            type="button"
            onClick={onQuickBattle}
            className="pixel-btn px-3 sm:px-4 py-2 bg-amber-500 hover:bg-amber-400 text-[#121624] text-xs sm:text-sm font-bold whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-white"
          >
            Vào trận
          </button>
        </div>
      </div>
    </header>
  );
};
