import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Calendar,
  Check,
  Clock,
  Coins,
  Crown,
  Eye,
  Flame,
  Gem,
  Loader2,
  RefreshCw,
  Shield,
  Sparkles,
  Swords,
  Trophy,
  User,
  X,
} from 'lucide-react';
import { ENCOUNTERS } from '../data/gameData';
import { AFFIX_META, GEM_META, type GemItem } from '../types/forge';
import type { EncounterNode, GearSlot, HeroSaveState, Rarity } from '../types/game';
import { getSavedPlayerName, savePlayerName } from '../utils/community';
import {
  buildDailyDungeonEncounter,
  DAILY_DUNGEON_REWARD_GOLD,
  DAILY_DUNGEON_REWARD_SHARDS,
  fetchDailyDungeon,
  fetchWeeklyTowerLeaderboard,
  formatClearTimeMs,
  formatCountdownSec,
  getEffectivePlayerName,
  getOrCreatePlayerId,
  type DailyDungeonApiResponse,
  type DailyDungeonLeaderboardRow,
  type LoadoutGearSnapshot,
  type LoadoutSnapshot,
  type TowerWeeklyApiResponse,
  type TowerWeeklyLeaderboardRow,
} from '../utils/dailyDungeonClient';
import { resolveBadgesFromIds } from '../utils/achievements';
import { getHeroClassSpec } from '../utils/tacticalBuild';
import { GearPixelIcon } from './PixelSprites';

interface DailyDungeonViewProps {
  hero: HeroSaveState;
  lastNotice?: string | null;
  onClearNotice?: () => void;
  onStartDailyDungeon: (encounter: EncounterNode) => void;
}

type LeaderboardTab = 'daily' | 'tower';

interface InspectedPlayer {
  playerName: string;
  rank: number;
  subtitleVi: string;
  loadout: LoadoutSnapshot | null;
}

const SLOT_LABELS_VI: Record<GearSlot, string> = {
  weapon: 'Vũ khí',
  helm: 'Mũ',
  armor: 'Giáp',
  relic: 'Cổ vật',
};

const RARITY_META: Record<
  Rarity,
  { labelVi: string; borderClass: string; textClass: string }
> = {
  common: {
    labelVi: 'Sơ Cấp',
    borderClass: 'border-slate-500/60',
    textClass: 'text-slate-300',
  },
  basic: {
    labelVi: 'Sơ Cấp',
    borderClass: 'border-slate-500/60',
    textClass: 'text-slate-300',
  },
  intermediate: {
    labelVi: 'Trung Cấp',
    borderClass: 'border-emerald-400/70',
    textClass: 'text-emerald-300',
  },
  rare: {
    labelVi: 'Cao Cấp',
    borderClass: 'border-sky-400/70',
    textClass: 'text-sky-300',
  },
  advanced: {
    labelVi: 'Cao Cấp',
    borderClass: 'border-sky-400/70',
    textClass: 'text-sky-300',
  },
  epic: {
    labelVi: 'Sử Thi',
    borderClass: 'border-purple-400/80',
    textClass: 'text-purple-300',
  },
  legendary: {
    labelVi: 'Huyền Thoại',
    borderClass: 'border-amber-400 shadow-[0_0_12px_rgba(251,191,36,0.28)]',
    textClass: 'text-amber-300',
  },
};

function parseLoadoutSnapshot(
  raw: LoadoutSnapshot | Record<string, unknown> | null | undefined
): LoadoutSnapshot | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Partial<LoadoutSnapshot>;
  if (!Array.isArray(obj.equipped) && !obj.stats && !obj.heroLevel) {
    return null;
  }
  return {
    heroLevel: typeof obj.heroLevel === 'number' ? obj.heroLevel : 1,
    heroClass: obj.heroClass,
    stats: obj.stats,
    equipped: Array.isArray(obj.equipped) ? obj.equipped : [],
    equippedBadgeIds: Array.isArray(obj.equippedBadgeIds)
      ? obj.equippedBadgeIds.filter((id): id is string => typeof id === 'string').slice(0, 3)
      : [],
  };
}

function renderRankBadge(index: number) {
  if (index === 0) {
    return (
      <span
        className="inline-flex items-center justify-center w-8 h-8 bg-amber-500/20 border border-amber-400 text-amber-300 font-bold"
        aria-label="Hạng 1"
      >
        <Crown className="w-4 h-4" aria-hidden="true" />
      </span>
    );
  }
  if (index === 1) {
    return (
      <span className="inline-flex items-center justify-center w-8 h-8 bg-slate-400/15 border border-slate-300/70 text-slate-200 font-mono-num text-xs font-bold">
        #2
      </span>
    );
  }
  if (index === 2) {
    return (
      <span className="inline-flex items-center justify-center w-8 h-8 bg-orange-500/15 border border-orange-400/70 text-orange-300 font-mono-num text-xs font-bold">
        #3
      </span>
    );
  }
  return (
    <span className="inline-flex items-center justify-center w-8 h-8 bg-[#121624] border border-[#2c3654] text-slate-400 font-mono-num text-xs font-semibold">
      #{index + 1}
    </span>
  );
}

export const DailyDungeonView: React.FC<DailyDungeonViewProps> = ({
  hero,
  lastNotice,
  onClearNotice,
  onStartDailyDungeon,
}) => {
  const myPlayerId = useMemo(() => getOrCreatePlayerId(), []);
  const [playerNameInput, setPlayerNameInput] = useState<string>(
    () => getSavedPlayerName() || getEffectivePlayerName(hero.level)
  );
  const [nameSavedToast, setNameSavedToast] = useState(false);

  const [activeTab, setActiveTab] = useState<LeaderboardTab>('daily');
  const [dailyData, setDailyData] = useState<DailyDungeonApiResponse | null>(null);
  const [towerData, setTowerData] = useState<TowerWeeklyApiResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [secondsLeft, setSecondsLeft] = useState<number>(0);

  const [inspected, setInspected] = useState<InspectedPlayer | null>(null);
  const closeModalBtnRef = useRef<HTMLButtonElement | null>(null);

  const loadAll = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const [dailyRes, towerRes] = await Promise.all([
        fetchDailyDungeon(),
        fetchWeeklyTowerLeaderboard(),
      ]);
      setDailyData(dailyRes);
      setTowerData(towerRes);
      setSecondsLeft(dailyRes.secondsUntilReset);
    } catch (err: unknown) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Không thể tải dữ liệu Hầm Ngục Ngày.'
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  // Đồng hồ đếm ngược live tới 00:00 (UTC+7)
  useEffect(() => {
    if (!dailyData) return;
    const interval = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          loadAll();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(interval);
  }, [dailyData, loadAll]);

  // Đóng modal Soi đồ bằng phím Escape & quản lý focus
  useEffect(() => {
    if (!inspected) return;
    closeModalBtnRef.current?.focus();
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setInspected(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [inspected]);

  const handleSaveName = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = playerNameInput.trim().slice(0, 24);
    if (!trimmed) return;
    savePlayerName(trimmed);
    setPlayerNameInput(trimmed);
    setNameSavedToast(true);
    window.setTimeout(() => setNameSavedToast(false), 2000);
  };

  const handleChallengeClick = () => {
    if (!dailyData) return;
    const trimmed = playerNameInput.trim().slice(0, 24);
    if (trimmed) {
      savePlayerName(trimmed);
    }
    const encounter = buildDailyDungeonEncounter(dailyData, ENCOUNTERS);
    onStartDailyDungeon(encounter);
  };

  const alreadyRewardedToday = Boolean(
    dailyData && hero.dailyDungeonState?.lastRewardedDate === dailyData.runDate
  );

  const personalBestToday =
    dailyData && hero.dailyDungeonState?.bestScoreDate === dailyData.runDate
      ? {
          score: hero.dailyDungeonState.bestScore ?? 0,
          clearTimeMs: hero.dailyDungeonState.bestClearTimeMs ?? 0,
        }
      : null;

  const openInspectDaily = (row: DailyDungeonLeaderboardRow, rank: number) => {
    setInspected({
      playerName: row.player_name,
      rank,
      subtitleVi: `Hầm Ngục ${row.run_date} · ${row.score.toLocaleString('vi-VN')} điểm · ${formatClearTimeMs(row.clear_time_ms)}`,
      loadout: parseLoadoutSnapshot(row.loadout_snapshot),
    });
  };

  const openInspectTower = (row: TowerWeeklyLeaderboardRow, rank: number) => {
    setInspected({
      playerName: row.player_name,
      rank,
      subtitleVi: `Tháp Vô Tận ${row.week_key} · Tầng ${row.highest_floor} · Lv.${row.hero_level}`,
      loadout: parseLoadoutSnapshot(row.loadout_snapshot),
    });
  };

  return (
    <div className="max-w-7xl mx-auto px-3 sm:px-6 py-5 sm:py-6 space-y-5 sm:space-y-6">
      {/* Header & Player Name Bar */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="font-pixel text-lg sm:text-2xl text-amber-400">
              Hầm Ngục Ngày &amp; Bảng Xếp Hạng
            </h1>
            {dailyData && (
              <span className="px-2 py-0.5 text-[11px] font-mono-num font-bold bg-[#1c2236] border border-amber-400/50 text-amber-300">
                UTC+7 · {dailyData.runDate}
              </span>
            )}
          </div>
          <p className="text-xs sm:text-sm text-slate-300">
            Cùng một hạt giống quái và hiệu ứng môi trường cho toàn server mỗi ngày. Đua Top 20 điểm số và soi trang bị các cao thủ!
          </p>
        </div>

        {/* Display Name Form */}
        <form
          onSubmit={handleSaveName}
          className="flex items-center gap-2 bg-[#1c2236] border-2 border-[#343e5c] p-2 w-full lg:w-auto"
        >
          <User className="w-4 h-4 text-sky-400 shrink-0 ml-1" aria-hidden="true" />
          <label htmlFor="daily-player-name" className="sr-only">
            Tên hiển thị trên Bảng Xếp Hạng
          </label>
          <input
            id="daily-player-name"
            type="text"
            maxLength={24}
            value={playerNameInput}
            onChange={(e) => setPlayerNameInput(e.target.value)}
            placeholder="Tên Hiệp sĩ (1-24 ký tự)"
            className="flex-1 lg:w-48 min-w-0 bg-[#121624] border border-[#343e5c] focus:border-amber-400 focus-visible:outline-2 focus-visible:outline-amber-400 px-2.5 py-2 text-xs sm:text-sm text-white"
          />
          <button
            type="submit"
            disabled={!playerNameInput.trim()}
            className="pixel-btn min-h-[40px] px-3 py-1.5 bg-[#262e47] hover:bg-[#323d5e] border-[#4b5b87] text-sky-300 text-xs font-bold whitespace-nowrap cursor-pointer disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-amber-400"
          >
            {nameSavedToast ? (
              <span className="inline-flex items-center gap-1 text-emerald-300">
                <Check className="w-3.5 h-3.5" aria-hidden="true" />
                Đã lưu
              </span>
            ) : (
              'Đổi tên'
            )}
          </button>
        </form>
      </div>

      {/* Submission Notice Banner */}
      {lastNotice && (
        <div
          role="status"
          className="pixel-panel p-3.5 sm:p-4 border-sky-400/70 bg-sky-950/35 flex items-start justify-between gap-3 text-xs sm:text-sm text-sky-100"
        >
          <div className="flex items-start gap-2.5">
            <Sparkles className="w-4 h-4 text-sky-300 shrink-0 mt-0.5" aria-hidden="true" />
            <span>{lastNotice}</span>
          </div>
          {onClearNotice && (
            <button
              type="button"
              onClick={onClearNotice}
              aria-label="Đóng thông báo"
              className="text-slate-300 hover:text-white p-1 cursor-pointer focus-visible:outline-2 focus-visible:outline-amber-400"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          )}
        </div>
      )}

      {/* Error State */}
      {errorMsg && (
        <div
          role="alert"
          className="pixel-panel p-4 border-rose-500/70 bg-rose-950/40 flex flex-wrap items-center justify-between gap-3 text-xs sm:text-sm text-rose-200"
        >
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" aria-hidden="true" />
            <span>{errorMsg}</span>
          </div>
          <button
            type="button"
            onClick={loadAll}
            className="pixel-btn min-h-[40px] px-3 py-1.5 bg-rose-500 hover:bg-rose-400 text-white text-xs font-bold cursor-pointer focus-visible:outline-2 focus-visible:outline-white"
          >
            Thử tải lại
          </button>
        </div>
      )}

      {/* TODAY'S DAILY DUNGEON CARD */}
      <section
        aria-label="Thông tin Hầm Ngục Hôm Nay"
        className="pixel-panel p-4 sm:p-6 space-y-5 border-amber-500/60"
      >
        {loading && !dailyData ? (
          <div className="py-10 flex items-center justify-center gap-2.5 text-slate-300 text-sm">
            <Loader2 className="w-5 h-5 animate-spin text-amber-400" aria-hidden="true" />
            <span>Đang khởi tạo hạt giống Hầm Ngục hôm nay...</span>
          </div>
        ) : dailyData ? (
          <>
            <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
              {/* Left: Title + Date + Seed */}
              <div className="space-y-2">
                <div className="flex flex-wrap items-center gap-2 text-xs font-mono-num">
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-[#121624] border border-amber-400/50 text-amber-300 font-bold">
                    <Calendar className="w-3.5 h-3.5" aria-hidden="true" />
                    Ngày {dailyData.runDate}
                  </span>
                  <span className="px-2.5 py-1 bg-[#121624] border border-[#343e5c] text-slate-300">
                    Seed #{dailyData.seed}
                  </span>
                  <span className="px-2.5 py-1 bg-[#121624] border border-[#343e5c] text-sky-300">
                    {dailyData.monsterIndices.length} Quái · {dailyData.vocabIndices.length} Bộ từ
                  </span>
                </div>

                <h2 className="font-pixel text-base sm:text-xl text-white">
                  Hầm Ngục Hôm Nay
                </h2>
                <p className="text-xs sm:text-sm text-slate-300 max-w-2xl">
                  Vượt thử thách để ghi danh lên Bảng Xếp Hạng ngày. Bạn có thể đánh lại không giới hạn để phá kỷ lục điểm &amp; thời gian!
                </p>
              </div>

              {/* Right: Live Countdown to 00:00 UTC+7 */}
              <div className="bg-[#121624] border-2 border-[#343e5c] px-4 py-3 flex items-center justify-between lg:flex-col lg:items-end gap-1 shrink-0">
                <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  <Clock className="w-3.5 h-3.5 text-amber-400" aria-hidden="true" />
                  Làm mới sau (00:00)
                </span>
                <span
                  className="font-mono-num text-xl sm:text-2xl font-bold text-amber-400 tracking-wider"
                  aria-live="off"
                >
                  {formatCountdownSec(secondsLeft)}
                </span>
              </div>
            </div>

            {/* Environmental Modifier + Rewards Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Modifier Card */}
              <div
                className="p-4 bg-[#121624] border-2 space-y-2"
                style={{ borderColor: dailyData.modifier.accentColor }}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-slate-300">
                    <Flame
                      className="w-4 h-4 shrink-0"
                      style={{ color: dailyData.modifier.accentColor }}
                      aria-hidden="true"
                    />
                    Hiệu Ứng Môi Trường
                  </span>
                  <span
                    className="px-2 py-0.5 text-[11px] font-mono-num font-bold bg-[#1c2236] border"
                    style={{
                      color: dailyData.modifier.accentColor,
                      borderColor: dailyData.modifier.accentColor,
                    }}
                  >
                    {dailyData.modifier.shortTagVi}
                  </span>
                </div>
                <div
                  className="font-pixel text-sm sm:text-base"
                  style={{ color: dailyData.modifier.accentColor }}
                >
                  {dailyData.modifier.nameVi}
                </div>
                <p className="text-xs sm:text-sm text-slate-200 leading-relaxed">
                  {dailyData.modifier.descriptionVi}
                </p>
              </div>

              {/* Daily Reward & Personal Best Card */}
              <div className="p-4 bg-[#121624] border-2 border-[#343e5c] flex flex-col justify-between gap-3">
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-bold uppercase tracking-wide text-slate-300">
                      Phần Thưởng 1 Lần / Ngày
                    </span>
                    <span
                      className={`px-2 py-0.5 text-[11px] font-bold border ${
                        alreadyRewardedToday
                          ? 'bg-emerald-950/60 border-emerald-500/60 text-emerald-300'
                          : 'bg-amber-500/15 border-amber-400/60 text-amber-300'
                      }`}
                    >
                      {alreadyRewardedToday ? 'Đã nhận hôm nay' : 'Chưa nhận'}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-4 text-xs sm:text-sm font-mono-num">
                    <span className="inline-flex items-center gap-1.5 text-amber-400 font-bold">
                      <Coins className="w-4 h-4" aria-hidden="true" />+
                      {DAILY_DUNGEON_REWARD_GOLD} Vàng
                    </span>
                    <span className="inline-flex items-center gap-1.5 text-sky-400 font-bold">
                      <Sparkles className="w-4 h-4" aria-hidden="true" />+
                      {DAILY_DUNGEON_REWARD_SHARDS} Mảnh Cổ Ngữ
                    </span>
                  </div>

                  {personalBestToday ? (
                    <div className="text-xs text-slate-300 font-mono-num pt-1 border-t border-[#262e47]">
                      Kỷ lục hôm nay của bạn:{' '}
                      <strong className="text-amber-300">
                        {personalBestToday.score.toLocaleString('vi-VN')} điểm
                      </strong>{' '}
                      · {formatClearTimeMs(personalBestToday.clearTimeMs)}
                    </div>
                  ) : (
                    <div className="text-xs text-slate-400 pt-1 border-t border-[#262e47]">
                      Hoàn thành lượt đầu để nhận thưởng Vàng + Mảnh Cổ Ngữ và ghi tên lên BXH.
                    </div>
                  )}
                </div>

                <button
                  type="button"
                  onClick={handleChallengeClick}
                  className="pixel-btn w-full min-h-[46px] px-5 py-3 bg-amber-500 hover:bg-amber-400 text-[#121624] font-pixel text-xs sm:text-sm font-bold flex items-center justify-center gap-2 cursor-pointer focus-visible:outline-2 focus-visible:outline-white"
                >
                  <Swords className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>
                    {alreadyRewardedToday
                      ? 'Khiêu Chiến Lại (Phá Kỷ Lục)'
                      : 'Khiêu Chiến Hầm Ngục Ngày'}
                  </span>
                </button>
              </div>
            </div>
          </>
        ) : null}
      </section>

      {/* LEADERBOARD SECTION (2 TABS) */}
      <section aria-label="Bảng Xếp Hạng" className="pixel-panel p-4 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#343e5c] pb-4">
          <div
            role="tablist"
            aria-label="Chọn bảng xếp hạng"
            className="grid grid-cols-2 sm:inline-flex gap-1.5 p-1 bg-[#121624] border border-[#343e5c] w-full sm:w-auto"
          >
            <button
              type="button"
              role="tab"
              id="tab-daily"
              aria-selected={activeTab === 'daily'}
              aria-controls="panel-daily"
              onClick={() => setActiveTab('daily')}
              className={`min-h-[44px] px-3 sm:px-4 py-2 text-xs sm:text-sm font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-amber-400 ${
                activeTab === 'daily'
                  ? 'bg-amber-500 text-[#121624]'
                  : 'text-slate-300 hover:text-white hover:bg-[#1c2236]'
              }`}
            >
              <Flame className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Hầm Ngục Ngày</span>
            </button>
            <button
              type="button"
              role="tab"
              id="tab-tower"
              aria-selected={activeTab === 'tower'}
              aria-controls="panel-tower"
              onClick={() => setActiveTab('tower')}
              className={`min-h-[44px] px-3 sm:px-4 py-2 text-xs sm:text-sm font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-amber-400 ${
                activeTab === 'tower'
                  ? 'bg-amber-500 text-[#121624]'
                  : 'text-slate-300 hover:text-white hover:bg-[#1c2236]'
              }`}
            >
              <Trophy className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Tháp Vô Tận Tuần</span>
            </button>
          </div>

          <div className="flex items-center justify-between sm:justify-end gap-3">
            <span className="text-xs font-mono-num text-slate-400">
              {activeTab === 'daily'
                ? `Top 20 · ${dailyData?.runDate ?? '--'}`
                : `Top 20 · Tuần ${towerData?.weekKey ?? '--'}`}
            </span>
            <button
              type="button"
              onClick={loadAll}
              disabled={loading}
              className="pixel-btn min-h-[40px] inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#262e47] hover:bg-[#323d5e] border-[#4b5b87] text-slate-200 text-xs font-semibold cursor-pointer disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-amber-400"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`}
                aria-hidden="true"
              />
              <span>Làm mới</span>
            </button>
          </div>
        </div>

        {/* Supabase / Server Warning if any */}
        {activeTab === 'daily' && dailyData?.warning && (
          <div className="p-3 bg-amber-950/40 border border-amber-500/50 text-xs text-amber-200 flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" aria-hidden="true" />
            <span>{dailyData.warning}</span>
          </div>
        )}
        {activeTab === 'tower' && towerData?.warning && (
          <div className="p-3 bg-amber-950/40 border border-amber-500/50 text-xs text-amber-200 flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" aria-hidden="true" />
            <span>{towerData.warning}</span>
          </div>
        )}

        {/* TAB 1: DAILY DUNGEON LEADERBOARD */}
        {activeTab === 'daily' && (
          <div
            id="panel-daily"
            role="tabpanel"
            aria-labelledby="tab-daily"
            className="space-y-2"
          >
            {/* Desktop Column Header */}
            <div className="hidden md:grid md:grid-cols-[64px_1fr_130px_110px_110px_110px] items-center gap-3 px-4 py-2 text-[11px] font-bold uppercase tracking-wider text-slate-400 bg-[#121624] border border-[#2c3654]">
              <span>Hạng</span>
              <span>Hiệp sĩ</span>
              <span className="text-right">Điểm số</span>
              <span className="text-right">Max Combo</span>
              <span className="text-right">Thời gian</span>
              <span className="text-right">Trang bị</span>
            </div>

            {loading ? (
              <div className="p-8 text-center text-slate-400 text-xs sm:text-sm flex items-center justify-center gap-2 bg-[#121624] border border-[#2c3654]">
                <Loader2 className="w-4 h-4 animate-spin text-amber-400" aria-hidden="true" />
                <span>Đang tải bảng xếp hạng Hầm Ngục Ngày...</span>
              </div>
            ) : !dailyData || dailyData.leaderboard.length === 0 ? (
              <div className="p-8 text-center bg-[#121624] border border-[#2c3654] space-y-2">
                <p className="text-sm text-slate-300 font-semibold">
                  Chưa có Hiệp sĩ nào chinh phục Hầm Ngục hôm nay.
                </p>
                <p className="text-xs text-slate-400">
                  Hãy bấm &ldquo;Khiêu Chiến Hầm Ngục Ngày&rdquo; ở trên để trở thành người mở bát Top 1!
                </p>
              </div>
            ) : (
              <div className="space-y-2">
                {dailyData.leaderboard.map((row, idx) => {
                  const isMe = row.player_id === myPlayerId;
                  const rowBadges = resolveBadgesFromIds(
                    parseLoadoutSnapshot(row.loadout_snapshot)?.equippedBadgeIds
                  );
                  return (
                    <div
                      key={`${row.player_id}-${row.run_date}`}
                      className={`p-3 md:px-4 md:py-3 border transition-colors ${
                        isMe
                          ? 'bg-amber-950/25 border-amber-400/70'
                          : 'bg-[#121624] border-[#2c3654] hover:border-[#414d70]'
                      }`}
                    >
                      {/* Mobile Card Layout (< md) & Desktop Grid (md+) */}
                      <div className="flex flex-col md:grid md:grid-cols-[64px_1fr_130px_110px_110px_110px] md:items-center gap-2.5 md:gap-3">
                        {/* Mobile Top Row: Rank + Name + Inspect */}
                        <div className="flex items-center justify-between gap-2 md:contents">
                          <div className="flex items-center gap-2.5 min-w-0 md:contents">
                            <div className="shrink-0">{renderRankBadge(idx)}</div>
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5 min-w-0">
                                <span className="font-semibold text-sm text-white truncate">
                                  {row.player_name}
                                </span>
                                {isMe && (
                                  <span className="px-1.5 py-0.5 text-[10px] font-bold bg-amber-500 text-[#121624] shrink-0">
                                    Bạn
                                  </span>
                                )}
                                {rowBadges.map((badge) => (
                                  <span
                                    key={badge.id}
                                    title={badge.titleVi}
                                    className="inline-flex items-center gap-0.5 px-1.5 py-0.5 text-[10px] font-bold bg-[#1c2236] border shrink-0"
                                    style={{
                                      color: badge.badgeColor,
                                      borderColor: badge.badgeColor,
                                    }}
                                  >
                                    <span aria-hidden="true">{badge.badgeIcon}</span>
                                  </span>
                                ))}
                              </div>
                            </div>
                          </div>

                          {/* Mobile Inspect Button */}
                          <button
                            type="button"
                            onClick={() => openInspectDaily(row, idx + 1)}
                            className="md:hidden pixel-btn min-h-[38px] inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#262e47] hover:bg-[#323d5e] border-[#4b5b87] text-sky-300 text-xs font-bold shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-amber-400"
                          >
                            <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Soi đồ</span>
                          </button>
                        </div>

                        {/* Stats Row (Mobile 3-col strip / Desktop 3 aligned cells) */}
                        <div className="grid grid-cols-3 gap-2 pt-2 border-t border-[#232b44] md:border-0 md:pt-0 md:contents font-mono-num text-xs sm:text-sm">
                          <div className="bg-[#1c2236] md:bg-transparent px-2 py-1.5 md:p-0 md:text-right">
                            <div className="text-[10px] text-slate-400 font-sans md:hidden">
                              Điểm
                            </div>
                            <span className="font-bold text-amber-400">
                              {row.score.toLocaleString('vi-VN')}
                            </span>
                          </div>

                          <div className="bg-[#1c2236] md:bg-transparent px-2 py-1.5 md:p-0 md:text-right">
                            <div className="text-[10px] text-slate-400 font-sans md:hidden">
                              Combo
                            </div>
                            <span className="font-semibold text-sky-300">
                              x{row.max_combo}
                            </span>
                          </div>

                          <div className="bg-[#1c2236] md:bg-transparent px-2 py-1.5 md:p-0 md:text-right">
                            <div className="text-[10px] text-slate-400 font-sans md:hidden">
                              Thời gian
                            </div>
                            <span className="font-semibold text-emerald-300">
                              {formatClearTimeMs(row.clear_time_ms)}
                            </span>
                          </div>
                        </div>

                        {/* Desktop Inspect Button */}
                        <div className="hidden md:flex justify-end">
                          <button
                            type="button"
                            onClick={() => openInspectDaily(row, idx + 1)}
                            className="pixel-btn min-h-[36px] inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#262e47] hover:bg-[#323d5e] border-[#4b5b87] text-sky-300 text-xs font-bold whitespace-nowrap cursor-pointer focus-visible:outline-2 focus-visible:outline-amber-400"
                          >
                            <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Soi đồ</span>
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* TAB 2: WEEKLY ENDLESS TOWER LEADERBOARD */}
        {activeTab === 'tower' && (
          <div
            id="panel-tower"
            role="tabpanel"
            aria-labelledby="tab-tower"
            className="space-y-2"
          >
            {/* Desktop Column Header */}
            <div className="hidden md:grid md:grid-cols-[64px_1fr_140px_110px_110px] items-center gap-3 px-4 py-2 text-[11px] font-bold uppercase tracking-wider text-slate-400 bg-[#121624] border border-[#2c3654]">
              <span>Hạng</span>
              <span>Hiệp sĩ</span>
              <span className="text-right">Tầng cao nhất</span>
              <span className="text-right">Cấp độ</span>
              <span className="text-right">Trang bị</span>
            </div>

            {loading ? (
              <div className="p-8 text-center text-slate-400 text-xs sm:text-sm flex items-center justify-center gap-2 bg-[#121624] border border-[#2c3654]">
                <Loader2 className="w-4 h-4 animate-spin text-amber-400" aria-hidden="true" />
                <span>Đang tải bảng xếp hạng Tháp Vô Tận Tuần...</span>
              </div>
            ) : !towerData || towerData.leaderboard.length === 0 ? (
              <div className="p-8 text-center bg-[#121624] border border-[#2c3654] space-y-2">
                <p className="text-sm text-slate-300 font-semibold">
                  Chưa có kỷ lục Tháp Vô Tận nào trong tuần {towerData?.weekKey ?? 'này'}.
                </p>
                <p className="text-xs text-slate-400">
                  Vào Thị Trấn → Tháp Vô Tận để leo tầng — hệ thống sẽ tự động ghi danh kỷ lục tuần của bạn!
                </p>
              </div>
            ) : (
              <div className="space-y-2">
                {towerData.leaderboard.map((row, idx) => {
                  const isMe = row.player_id === myPlayerId;
                  const rowBadges = resolveBadgesFromIds(
                    parseLoadoutSnapshot(row.loadout_snapshot)?.equippedBadgeIds
                  );
                  return (
                    <div
                      key={`${row.player_id}-${row.week_key}`}
                      className={`p-3 md:px-4 md:py-3 border transition-colors ${
                        isMe
                          ? 'bg-amber-950/25 border-amber-400/70'
                          : 'bg-[#121624] border-[#2c3654] hover:border-[#414d70]'
                      }`}
                    >
                      <div className="flex flex-col md:grid md:grid-cols-[64px_1fr_140px_110px_110px] md:items-center gap-2.5 md:gap-3">
                        <div className="flex items-center justify-between gap-2 md:contents">
                          <div className="flex items-center gap-2.5 min-w-0 md:contents">
                            <div className="shrink-0">{renderRankBadge(idx)}</div>
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5 min-w-0">
                                <span className="font-semibold text-sm text-white truncate">
                                  {row.player_name}
                                </span>
                                {isMe && (
                                  <span className="px-1.5 py-0.5 text-[10px] font-bold bg-amber-500 text-[#121624] shrink-0">
                                    Bạn
                                  </span>
                                )}
                                {rowBadges.map((badge) => (
                                  <span
                                    key={badge.id}
                                    title={badge.titleVi}
                                    className="inline-flex items-center gap-0.5 px-1.5 py-0.5 text-[10px] font-bold bg-[#1c2236] border shrink-0"
                                    style={{
                                      color: badge.badgeColor,
                                      borderColor: badge.badgeColor,
                                    }}
                                  >
                                    <span aria-hidden="true">{badge.badgeIcon}</span>
                                  </span>
                                ))}
                              </div>
                            </div>
                          </div>

                          <button
                            type="button"
                            onClick={() => openInspectTower(row, idx + 1)}
                            className="md:hidden pixel-btn min-h-[38px] inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#262e47] hover:bg-[#323d5e] border-[#4b5b87] text-sky-300 text-xs font-bold shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-amber-400"
                          >
                            <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Soi đồ</span>
                          </button>
                        </div>

                        <div className="grid grid-cols-2 gap-2 pt-2 border-t border-[#232b44] md:border-0 md:pt-0 md:contents font-mono-num text-xs sm:text-sm">
                          <div className="bg-[#1c2236] md:bg-transparent px-2.5 py-1.5 md:p-0 md:text-right">
                            <div className="text-[10px] text-slate-400 font-sans md:hidden">
                              Tầng cao nhất
                            </div>
                            <span className="font-bold text-amber-400">
                              Tầng {row.highest_floor}
                            </span>
                          </div>

                          <div className="bg-[#1c2236] md:bg-transparent px-2.5 py-1.5 md:p-0 md:text-right">
                            <div className="text-[10px] text-slate-400 font-sans md:hidden">
                              Cấp độ
                            </div>
                            <span className="font-semibold text-slate-200">
                              Lv.{row.hero_level}
                            </span>
                          </div>
                        </div>

                        <div className="hidden md:flex justify-end">
                          <button
                            type="button"
                            onClick={() => openInspectTower(row, idx + 1)}
                            className="pixel-btn min-h-[36px] inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#262e47] hover:bg-[#323d5e] border-[#4b5b87] text-sky-300 text-xs font-bold whitespace-nowrap cursor-pointer focus-visible:outline-2 focus-visible:outline-amber-400"
                          >
                            <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Soi đồ</span>
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </section>

      {/* LOADOUT INSPECT MODAL ("Soi đồ") */}
      {inspected && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="inspect-loadout-title"
          className="fixed inset-0 z-50 bg-[#090c14]/85 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4"
          onClick={() => setInspected(null)}
        >
          <div
            className="pixel-panel-elevated w-full max-w-xl max-h-[90vh] overflow-y-auto p-4 sm:p-6 space-y-4 relative"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3 border-b border-[#343e5c] pb-3">
              <div className="space-y-1 min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="px-2 py-0.5 text-[11px] font-mono-num font-bold bg-amber-500 text-[#121624]">
                    Top #{inspected.rank}
                  </span>
                  <h3
                    id="inspect-loadout-title"
                    className="font-pixel text-sm sm:text-base text-white truncate"
                  >
                    Trang Bị · {inspected.playerName}
                  </h3>
                </div>
                <p className="text-xs text-slate-300 font-mono-num">
                  {inspected.subtitleVi}
                </p>
              </div>
              <button
                ref={closeModalBtnRef}
                type="button"
                onClick={() => setInspected(null)}
                aria-label="Đóng cửa sổ soi đồ"
                className="min-w-[40px] min-h-[40px] flex items-center justify-center bg-[#121624] border border-[#343e5c] hover:border-amber-400 text-slate-300 hover:text-white cursor-pointer shrink-0 focus-visible:outline-2 focus-visible:outline-amber-400"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            {!inspected.loadout || inspected.loadout.equipped.length === 0 ? (
              <div className="p-6 text-center bg-[#121624] border border-[#343e5c] text-xs sm:text-sm text-slate-400">
                Người chơi này chưa có ảnh chụp trang bị hoặc đang mặc đồ khởi đầu cơ bản.
              </div>
            ) : (
              <div className="space-y-4">
                {/* Summary Stats Strip */}
                <div className="flex flex-wrap items-center justify-between gap-2 p-3 bg-[#121624] border border-[#343e5c] text-xs font-mono-num">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-amber-300 font-bold">
                      Lv.{inspected.loadout.heroLevel}
                    </span>
                    {inspected.loadout.heroClass && (() => {
                      const cls = getHeroClassSpec(inspected.loadout.heroClass);
                      return (
                        <span
                          className="px-2 py-0.5 bg-[#1c2236] border border-[#343e5c] font-sans font-semibold"
                          style={{ color: cls.accentColor }}
                        >
                          {cls.icon} {cls.nameVi}
                        </span>
                      );
                    })()}
                  </div>
                  {inspected.loadout.stats && (
                    <div className="flex items-center gap-3">
                      <span className="text-emerald-400">
                        HP {inspected.loadout.stats.maxHp}
                      </span>
                      <span className="text-rose-400">
                        ATK {inspected.loadout.stats.atk}
                      </span>
                      <span className="text-sky-400">
                        DEF {inspected.loadout.stats.def}
                      </span>
                    </div>
                  )}
                </div>

                {/* Equipped Badges in Loadout Inspect */}
                {(() => {
                  const badges = resolveBadgesFromIds(inspected.loadout?.equippedBadgeIds);
                  if (badges.length === 0) return null;
                  return (
                    <div className="flex flex-wrap items-center gap-1.5 p-2.5 bg-[#121624] border border-amber-400/40">
                      <span className="text-[11px] font-bold text-amber-300 mr-1">
                        Huy hiệu:
                      </span>
                      {badges.map((badge) => (
                        <span
                          key={badge.id}
                          className="inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-bold bg-[#1c2236] border"
                          style={{
                            color: badge.badgeColor,
                            borderColor: badge.badgeColor,
                          }}
                        >
                          <span aria-hidden="true">{badge.badgeIcon}</span>
                          <span>{badge.titleVi}</span>
                        </span>
                      ))}
                    </div>
                  );
                })()}

                {/* Equipped Gear Items & Socketed Gems */}
                <div className="space-y-3">
                  {inspected.loadout.equipped.map((item: LoadoutGearSnapshot) => {
                    const rarityInfo = RARITY_META[item.rarity] ?? RARITY_META.common;
                    const socketedGems = (item.sockets ?? []).filter(
                      (g): g is GemItem => Boolean(g)
                    );

                    return (
                      <div
                        key={`${item.slot}-${item.id}`}
                        className={`p-3.5 bg-[#121624] border-2 space-y-2.5 ${rarityInfo.borderClass}`}
                      >
                        <div className="flex items-start gap-3">
                          <div className="p-1.5 bg-[#1c2236] border border-[#343e5c] shrink-0">
                            <GearPixelIcon
                              slot={item.slot}
                              rarity={item.rarity}
                              size={36}
                            />
                          </div>
                          <div className="min-w-0 flex-1 space-y-0.5">
                            <div className="flex flex-wrap items-center justify-between gap-1.5">
                              <span className="font-semibold text-sm text-white">
                                {item.nameVi}
                                {item.upgradeLevel > 0 && (
                                  <span className="ml-1.5 font-mono-num text-amber-400">
                                    +{item.upgradeLevel}
                                  </span>
                                )}
                              </span>
                              <span
                                className={`text-[11px] font-semibold ${rarityInfo.textClass}`}
                              >
                                {SLOT_LABELS_VI[item.slot]} · {rarityInfo.labelVi}
                              </span>
                            </div>
                            <p className="text-xs text-slate-300">
                              {item.perkLabelVi}
                            </p>
                          </div>
                        </div>

                        {/* Affixes */}
                        {item.affixes && item.affixes.length > 0 && (
                          <div className="flex flex-wrap gap-1.5 pt-1 border-t border-[#232b44]">
                            {item.affixes.map((aff) => {
                              const meta = AFFIX_META[aff.stat];
                              return (
                                <span
                                  key={aff.id}
                                  className="px-2 py-0.5 text-[11px] font-mono-num bg-[#1c2236] border border-[#343e5c] text-slate-200"
                                >
                                  +{aff.value}
                                  {meta?.suffix ?? ''} {meta?.label ?? aff.stat}
                                </span>
                              );
                            })}
                          </div>
                        )}

                        {/* Socketed Gems */}
                        <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-[#232b44]">
                          <span className="inline-flex items-center gap-1 text-[11px] text-slate-400 mr-1">
                            <Gem className="w-3.5 h-3.5 text-cyan-400" aria-hidden="true" />
                            Ngọc khảm:
                          </span>
                          {socketedGems.length === 0 ? (
                            <span className="text-[11px] text-slate-500">Chưa khảm</span>
                          ) : (
                            socketedGems.map((gem) => {
                              const meta = GEM_META[gem.type];
                              const statMeta = meta ? AFFIX_META[meta.stat] : null;
                              const val = meta?.tierValues[gem.tier];
                              return (
                                <span
                                  key={gem.id}
                                  className={`px-2 py-0.5 text-[11px] font-semibold border ${
                                    meta?.colorClass ??
                                    'text-cyan-300 border-cyan-500/50 bg-cyan-500/10'
                                  }`}
                                >
                                  {meta?.name ?? gem.type} Cấp {gem.tier}
                                  {val !== undefined && statMeta
                                    ? ` (+${val}${statMeta.suffix} ${statMeta.label})`
                                    : ''}
                                </span>
                              );
                            })
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            <div className="flex justify-end pt-2">
              <button
                type="button"
                onClick={() => setInspected(null)}
                className="pixel-btn min-h-[42px] px-5 py-2 bg-amber-500 hover:bg-amber-400 text-[#121624] text-xs sm:text-sm font-bold cursor-pointer focus-visible:outline-2 focus-visible:outline-white"
              >
                <span className="inline-flex items-center gap-1.5">
                  <Shield className="w-4 h-4" aria-hidden="true" />
                  Đóng
                </span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
