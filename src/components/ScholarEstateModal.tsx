import React, { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Coins,
  Compass,
  Droplets,
  Flame,
  Flower2,
  Lock,
  Plus,
  Sparkles,
  Sprout,
  Ticket,
  X,
  XCircle,
} from 'lucide-react';
import { COMPANION_CATALOG } from '../data/gameData';
import type {
  CompanionId,
  DispatchRouteId,
  GardenPlotSeed,
  GardenSeedMode,
  HeroSaveState,
} from '../types/game';
import {
  getCompanionLevel,
  getCompanionLevelBadgeVi,
  getCompanionPassiveMultiplier,
} from '../utils/companionEvolution';
import {
  DISPATCH_ROUTES,
  DISPATCH_ROUTES_BY_ID,
  MAX_BATTLE_ARCANE_DEW,
  MAX_GARDEN_PLOTS,
  acceleratePlotWithDew,
  buildGardenHarvestQuiz,
  calculateHarvestRewards,
  claimCompanionDispatch,
  countScholarEstateAlerts,
  formatRemainingDurationVi,
  getGardenSeedCandidates,
  getPlotGrowthPercent,
  getPlotStage,
  getPlotUnlockCost,
  normalizeScholarEstateState,
  plantWordSeed,
  previewCompanionDispatchRewards,
  resolveGardenHarvest,
  startCompanionDispatch,
  unlockGardenPlot,
  type GardenWordCandidate,
} from '../utils/scholarEstate';
import {
  playClick,
  playDamage,
  playGemSocket,
  playLevelUp,
  playVictory,
} from '../utils/sfx8bit';
import { GachaCompanionSprite } from './PixelSprites';

interface ScholarEstateModalProps {
  hero: HeroSaveState;
  onUpdateHero: (nextHero: HeroSaveState) => void;
  onOpenGachaAltar?: () => void;
  onClose: () => void;
}

type EstateTab = 'garden' | 'dispatch';
type SeedFilter = 'all' | 'cursed' | 'lexicon';

export const ScholarEstateModal: React.FC<ScholarEstateModalProps> = ({
  hero,
  onUpdateHero,
  onOpenGachaAltar,
  onClose,
}) => {
  const [activeTab, setActiveTab] = useState<EstateTab>('garden');
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [notice, setNotice] = useState<{
    type: 'success' | 'error' | 'info';
    text: string;
  } | null>(null);

  // Garden sub-state: Planting picker & Harvest quiz
  const [plantingPlotIndex, setPlantingPlotIndex] = useState<number | null>(null);
  const [seedMode, setSeedMode] = useState<GardenSeedMode>('quick');
  const [seedFilter, setSeedFilter] = useState<SeedFilter>('all');
  const [harvestPlotIndex, setHarvestPlotIndex] = useState<number | null>(null);
  const [quizFeedback, setQuizFeedback] = useState<{
    pickedIndex: number;
    correct: boolean;
    message: string;
  } | null>(null);

  // Dispatch sub-state: Selected route per companion
  const [selectedRoutes, setSelectedRoutes] = useState<
    Partial<Record<CompanionId, DispatchRouteId>>
  >({});

  // Tick every 1 second for live countdown timers
  useEffect(() => {
    const timer = window.setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    return () => window.clearInterval(timer);
  }, []);

  const estate = useMemo(
    () => normalizeScholarEstateState(hero.scholarEstate),
    [hero.scholarEstate]
  );
  const alerts = useMemo(
    () => countScholarEstateAlerts(hero, nowMs),
    [hero, nowMs]
  );
  const allCandidates = useMemo(() => getGardenSeedCandidates(hero), [hero]);
  const filteredCandidates = useMemo(() => {
    if (seedFilter === 'cursed') {
      return allCandidates.filter((c) => c.sourceType === 'cursed');
    }
    if (seedFilter === 'lexicon') {
      return allCandidates.filter((c) => c.sourceType !== 'cursed');
    }
    return allCandidates;
  }, [allCandidates, seedFilter]);

  const cursedCandidatesCount = useMemo(
    () => allCandidates.filter((c) => c.isCursedSource).length,
    [allCandidates]
  );

  const harvestingPlot: GardenPlotSeed | null =
    harvestPlotIndex !== null ? (estate.plots[harvestPlotIndex] ?? null) : null;
  const harvestQuiz = useMemo(() => {
    if (!harvestingPlot) return null;
    return buildGardenHarvestQuiz(harvestingPlot, hero);
  }, [harvestingPlot, hero]);

  const ownedCompanionDefs = useMemo(() => {
    const ownedSet = new Set(hero.ownedCompanions ?? []);
    return COMPANION_CATALOG.filter((c) => ownedSet.has(c.id));
  }, [hero.ownedCompanions]);

  const handleUnlockPlot = (plotIndex: number) => {
    const res = unlockGardenPlot(hero, plotIndex);
    if (!res.ok) {
      playClick();
      setNotice({
        type: 'error',
        text: res.error ?? 'Không thể mở khóa ô đất.',
      });
      return;
    }
    playLevelUp();
    onUpdateHero(res.nextState);
    setNotice({
      type: 'success',
      text: `Đã mở khóa Ô đất số ${plotIndex + 1} (-${res.costGold} Vàng)!`,
    });
  };

  const handlePlantSeed = (candidate: GardenWordCandidate) => {
    if (plantingPlotIndex === null) return;
    const res = plantWordSeed(hero, plantingPlotIndex, candidate, seedMode, Date.now());
    if (!res.ok) {
      setNotice({ type: 'error', text: res.error ?? 'Không thể gieo hạt.' });
      return;
    }
    playGemSocket();
    onUpdateHero(res.nextState);
    setNotice({
      type: 'success',
      text: `Đã gieo hạt "${candidate.word}" vào Ô #${plantingPlotIndex + 1} (${
        seedMode === 'deep' ? '60 phút · +35% thưởng' : '15 phút'
      }${candidate.isCursedSource ? ' · Từ Bị Nguyền x1.5' : ''})!`,
    });
    setPlantingPlotIndex(null);
  };

  const handleUseArcaneDew = (plotIndex: number) => {
    const res = acceleratePlotWithDew(hero, plotIndex, Date.now());
    if (!res.ok) {
      playClick();
      setNotice({ type: 'error', text: res.error ?? 'Không thể dùng Sương Cổ Ngữ.' });
      return;
    }
    playGemSocket();
    onUpdateHero(res.nextState);
    setNowMs(Date.now());
    setNotice({
      type: 'success',
      text: `Đã tưới 1 Sương Cổ Ngữ! Ô #${plotIndex + 1} đã nở hoa sẵn sàng thu hoạch!`,
    });
  };

  const handleOpenHarvestQuiz = (plotIndex: number) => {
    playClick();
    setPlantingPlotIndex(null);
    setQuizFeedback(null);
    setHarvestPlotIndex(plotIndex);
  };

  const handleAnswerHarvestQuiz = (optionIdx: number) => {
    if (harvestPlotIndex === null || !harvestQuiz || quizFeedback) return;
    const isCorrect = optionIdx === harvestQuiz.correctIndex;
    const res = resolveGardenHarvest(hero, harvestPlotIndex, isCorrect, Date.now());
    if (!res.ok) {
      setNotice({ type: 'error', text: res.error ?? 'Không thể thu hoạch.' });
      return;
    }

    onUpdateHero(res.nextState);
    if (isCorrect && res.rewards) {
      playVictory();
      const purifyText = res.rewards.purifiedCursed
        ? ' · Đã thanh tẩy khỏi hàng Từ Bị Nguyền!'
        : '';
      const msg = `Chính xác! Thu hoạch thành công: +${res.rewards.gold} Vàng, +${res.rewards.runeShards} Mảnh, +${res.rewards.passXp} Pass XP${purifyText}`;
      setQuizFeedback({ pickedIndex: optionIdx, correct: true, message: msg });
      setNotice({ type: 'success', text: msg });
    } else {
      playDamage();
      const correctAns = harvestQuiz.options[harvestQuiz.correctIndex];
      const msg = `Chưa đúng! Nghĩa đúng là "${correctAns}". Hạt giống vẫn được giữ nguyên và sẽ chín lại sau 5 phút để bạn ôn tập!`;
      setQuizFeedback({ pickedIndex: optionIdx, correct: false, message: msg });
      setNotice({ type: 'info', text: msg });
    }
  };

  const handleStartDispatch = (companionId: CompanionId) => {
    const routeId = selectedRoutes[companionId] ?? 'ink_woods';
    const res = startCompanionDispatch(hero, companionId, routeId, Date.now());
    if (!res.ok) {
      playClick();
      setNotice({ type: 'error', text: res.error ?? 'Không thể cử Linh Thú đi.' });
      return;
    }
    playGemSocket();
    onUpdateHero(res.nextState);
    const route = DISPATCH_ROUTES_BY_ID[routeId];
    const pet = COMPANION_CATALOG.find((c) => c.id === companionId);
    setNotice({
      type: 'success',
      text: `Đã cử ${pet?.nameVi ?? companionId} tiến vào ${route.nameVi} (${route.durationLabelVi})!`,
    });
  };

  const handleClaimDispatch = (companionId: CompanionId) => {
    const res = claimCompanionDispatch(hero, companionId, Date.now());
    if (!res.ok || !res.rewards) {
      playClick();
      setNotice({
        type: 'error',
        text: res.error ?? 'Chưa thể nhận chiến lợi phẩm.',
      });
      return;
    }
    playLevelUp();
    onUpdateHero(res.nextState);
    const parts = [
      `+${res.rewards.gold} Vàng`,
      `+${res.rewards.runeShards} Mảnh`,
      `+${res.rewards.arcaneDew} Sương Cổ Ngữ`,
    ];
    if (res.rewards.summonTickets > 0) {
      parts.push(`+${res.rewards.summonTickets} Cuộn Triệu Hồi`);
    }
    setNotice({
      type: 'success',
      text: `Thu hồi thám hiểm (Hệ số Lv.${res.rewards.companionLevel} · ${res.rewards.multiplier}x): ${parts.join(', ')}!`,
    });
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="scholar-estate-modal-title"
      className="fixed inset-0 z-50 bg-black/80 backdrop-blur-xs flex items-center justify-center p-2.5 sm:p-4"
    >
      <div className="pixel-panel w-full max-w-5xl max-h-[92vh] overflow-y-auto bg-[#121624] border-2 border-emerald-400/80 p-4 sm:p-6 space-y-5 relative">
        <button
          type="button"
          onClick={onClose}
          aria-label="Đóng Dinh Thự Học Giả"
          className="absolute top-3.5 right-3.5 p-1.5 text-slate-400 hover:text-white border border-transparent hover:border-[#343e5c] cursor-pointer z-10"
        >
          <X className="w-5 h-5" />
        </button>

        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 pr-8">
          <div className="flex items-start sm:items-center gap-3.5">
            <div className="w-12 h-12 bg-emerald-950/80 border-2 border-emerald-400 flex items-center justify-center text-emerald-300 shrink-0">
              <Sprout className="w-6 h-6" />
            </div>
            <div>
              <h2
                id="scholar-estate-modal-title"
                className="font-pixel text-base sm:text-xl text-emerald-300"
              >
                Dinh Thự Học Giả (Vườn SRS &amp; Thám Hiểm)
              </h2>
              <p className="text-xs text-slate-300">
                Gieo hạt từ vựng theo chu kỳ SRS nhận Vàng, Mảnh &amp; Pass XP · Cử Linh Thú dự bị đi thám hiểm thu tài nguyên thụ động!
              </p>
            </div>
          </div>

          {/* Resource Counters */}
          <div className="flex flex-wrap items-center gap-2 text-xs font-mono-num">
            <span
              title={`Thắng Chiến dịch / Mê Cung / Daily Dungeon tự động nhận +1 Sương Cổ Ngữ (tối đa tích trữ ${MAX_BATTLE_ARCANE_DEW} từ trận đấu)`}
              className="px-2.5 py-1.5 bg-[#1c2236] border border-cyan-400/60 text-cyan-300 font-bold inline-flex items-center gap-1.5"
            >
              <Droplets className="w-3.5 h-3.5" />
              <span>Sương Cổ Ngữ: {estate.arcaneDew}</span>
            </span>
            <span className="px-2.5 py-1.5 bg-[#1c2236] border border-amber-400/60 text-amber-300 font-bold inline-flex items-center gap-1.5">
              <Coins className="w-3.5 h-3.5" />
              <span>{hero.gold} Vàng</span>
            </span>
          </div>
        </div>

        {/* Notice */}
        {notice && (
          <div
            role="status"
            className={`p-3 border text-xs sm:text-sm flex items-center justify-between gap-2 ${
              notice.type === 'success'
                ? 'bg-emerald-950/60 border-emerald-400/70 text-emerald-200'
                : notice.type === 'error'
                  ? 'bg-rose-950/60 border-rose-400/70 text-rose-200'
                  : 'bg-amber-950/60 border-amber-400/70 text-amber-200'
            }`}
          >
            <div className="flex items-center gap-2">
              {notice.type === 'error' ? (
                <XCircle className="w-4 h-4 text-rose-300 shrink-0" />
              ) : (
                <CheckCircle2 className="w-4 h-4 text-emerald-300 shrink-0" />
              )}
              <span>{notice.text}</span>
            </div>
            <button
              type="button"
              onClick={() => setNotice(null)}
              className="text-slate-400 hover:text-white cursor-pointer"
              aria-label="Ẩn thông báo"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Tabs */}
        <div className="flex flex-wrap items-center gap-2 border-b border-[#343e5c] pb-3">
          <button
            type="button"
            onClick={() => {
              playClick();
              setActiveTab('garden');
            }}
            className={`pixel-btn px-3.5 py-2 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer ${
              activeTab === 'garden'
                ? 'bg-emerald-500 text-[#121624] border-emerald-300'
                : 'bg-[#1c2236] text-slate-200 border-[#343e5c] hover:bg-[#262e47]'
            }`}
          >
            <Flower2 className="w-3.5 h-3.5" />
            <span>Vườn Hạt Từ Vựng ({estate.unlockedPlots}/6 Ô)</span>
            {alerts.readyPlots > 0 && (
              <span className="px-1.5 py-0.5 text-[10px] rounded-full bg-rose-500 text-white font-mono-num leading-none">
                {alerts.readyPlots}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => {
              playClick();
              setActiveTab('dispatch');
            }}
            className={`pixel-btn px-3.5 py-2 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer ${
              activeTab === 'dispatch'
                ? 'bg-amber-500 text-[#121624] border-amber-300'
                : 'bg-[#1c2236] text-slate-200 border-[#343e5c] hover:bg-[#262e47]'
            }`}
          >
            <Compass className="w-3.5 h-3.5" />
            <span>
              Thám Hiểm Linh Thú Dự Bị ({ownedCompanionDefs.length}/4)
            </span>
            {alerts.readyDispatches > 0 && (
              <span className="px-1.5 py-0.5 text-[10px] rounded-full bg-rose-500 text-white font-mono-num leading-none">
                {alerts.readyDispatches}
              </span>
            )}
          </button>
        </div>

        {/* TAB 1: SRS GARDEN (6 PLOTS) */}
        {activeTab === 'garden' && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-300 bg-[#1c2236] border border-[#343e5c] px-3.5 py-2.5">
              <span>
                💧 Thắng Chiến dịch, Mê Cung hoặc Daily Dungeon tự động nhận{' '}
                <strong className="text-cyan-300">+1 Sương Cổ Ngữ</strong> (tối đa tích trữ {MAX_BATTLE_ARCANE_DEW}). Dùng 1 Sương để làm chín ngay 1 ô đất!
              </span>
              <span className="font-mono-num text-emerald-300 font-bold">
                Đã thu hoạch: {estate.totalHarvests} lần
              </span>
            </div>

            {/* 6-Plot Pixel Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
              {Array.from({ length: MAX_GARDEN_PLOTS }, (_, plotIdx) => {
                const isLocked = plotIdx >= estate.unlockedPlots;
                const unlockCost = getPlotUnlockCost(plotIdx);
                const canUnlockNext = plotIdx === estate.unlockedPlots;
                const plot = estate.plots[plotIdx] ?? null;

                if (isLocked) {
                  return (
                    <div
                      key={plotIdx}
                      className="p-4 bg-[#151a2b] border-2 border-dashed border-[#2f3959] flex flex-col items-center justify-between gap-3 text-center min-h-[175px]"
                    >
                      <div className="space-y-1.5 mt-2">
                        <Lock className="w-6 h-6 text-slate-500 mx-auto" />
                        <div className="font-pixel text-xs text-slate-300">
                          Ô Đất #{plotIdx + 1} (Đang Khóa)
                        </div>
                        <p className="text-[11px] text-slate-400">
                          Mở thêm ô đất để gieo nhiều hạt từ vựng cùng lúc.
                        </p>
                      </div>
                      <button
                        type="button"
                        disabled={!canUnlockNext || !unlockCost || hero.gold < unlockCost}
                        onClick={() => handleUnlockPlot(plotIdx)}
                        className="pixel-btn w-full py-2 bg-amber-500 hover:bg-amber-400 disabled:opacity-45 disabled:cursor-not-allowed text-[#121624] font-pixel text-[11px] font-bold cursor-pointer"
                      >
                        {canUnlockNext && unlockCost
                          ? `Mở Ô #${plotIdx + 1} (${unlockCost} Vàng)`
                          : `Mở Ô #${plotIdx} Trước`}
                      </button>
                    </div>
                  );
                }

                if (!plot) {
                  return (
                    <div
                      key={plotIdx}
                      className="p-4 bg-[#1c2236] border-2 border-[#343e5c] hover:border-emerald-400/70 flex flex-col items-center justify-between gap-3 text-center min-h-[175px] transition-colors"
                    >
                      <div className="w-full flex items-center justify-between text-[10px] font-mono-num text-slate-400">
                        <span>Ô ĐẤT #{plotIdx + 1}</span>
                        <span className="text-emerald-300">Trống</span>
                      </div>
                      <div className="space-y-1">
                        <div className="text-2xl" aria-hidden="true">
                          🪴
                        </div>
                        <div className="text-xs text-slate-300">
                          Sẵn sàng gieo 1 Hạt Từ Vựng
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          playClick();
                          setHarvestPlotIndex(null);
                          setPlantingPlotIndex(plotIdx);
                        }}
                        className="pixel-btn w-full py-2 bg-emerald-500 hover:bg-emerald-400 text-[#121624] font-pixel text-[11px] font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Gieo Hạt</span>
                      </button>
                    </div>
                  );
                }

                const stage = getPlotStage(plot, nowMs);
                const growthPct = getPlotGrowthPercent(plot, nowMs);
                const remainingMs = Math.max(0, plot.readyAt - nowMs);
                const rewardPreview = calculateHarvestRewards(plot);
                const isBloom = stage === 'bloom';

                return (
                  <div
                    key={plotIdx}
                    className={`p-4 border-2 flex flex-col justify-between gap-3 min-h-[175px] transition-all ${
                      isBloom
                        ? 'bg-gradient-to-b from-[#1a2b2c] to-[#1c2236] border-emerald-400 shadow-[0_0_18px_rgba(52,211,153,0.28)]'
                        : 'bg-[#1c2236] border-[#3d4a70]'
                    }`}
                  >
                    <div className="space-y-2">
                      <div className="flex items-center justify-between gap-1 text-[10px] font-mono-num">
                        <span className="text-slate-400">Ô ĐẤT #{plotIdx + 1}</span>
                        <div className="flex items-center gap-1">
                          {plot.isCursedSource && (
                            <span className="px-1.5 py-0.5 bg-rose-950/80 border border-rose-400/70 text-rose-300 font-bold">
                              NGUYỀN x1.5
                            </span>
                          )}
                          <span className="px-1.5 py-0.5 bg-[#121624] border border-[#343e5c] text-slate-300">
                            {plot.mode === 'deep' ? '60p +35%' : '15p'}
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center gap-2.5">
                        <div className="w-10 h-10 bg-[#121624] border border-[#343e5c] flex items-center justify-center text-xl shrink-0">
                          <span aria-hidden="true">
                            {stage === 'bloom'
                              ? '🌸'
                              : stage === 'sprout'
                                ? '🌿'
                                : '🌱'}
                          </span>
                        </div>
                        <div className="min-w-0">
                          <div className="font-bold text-sm text-white truncate">
                            {plot.word}
                          </div>
                          <div className="text-[11px] text-slate-400 truncate">
                            {stage === 'bloom'
                              ? 'Đã nở hoa · Nhấn để ôn nghĩa!'
                              : stage === 'sprout'
                                ? 'Đang nảy mầm...'
                                : 'Hạt giống đang ủ...'}
                          </div>
                        </div>
                      </div>

                      {/* Growth Bar */}
                      <div className="space-y-1">
                        <div className="h-2 bg-[#121624] border border-[#2d3652] overflow-hidden">
                          <div
                            className={`h-full transition-all duration-300 ${
                              isBloom ? 'bg-emerald-400' : 'bg-sky-400'
                            }`}
                            style={{ width: `${growthPct}%` }}
                          />
                        </div>
                        <div className="flex items-center justify-between text-[10px] font-mono-num text-slate-400">
                          <span className="inline-flex items-center gap-1">
                            <Clock className="w-3 h-3" />
                            {formatRemainingDurationVi(remainingMs)}
                          </span>
                          <span className="text-amber-300">
                            +{rewardPreview.gold}V · +{rewardPreview.runeShards}M · +{rewardPreview.passXp}XP
                          </span>
                        </div>
                      </div>
                    </div>

                    {isBloom ? (
                      <button
                        type="button"
                        onClick={() => handleOpenHarvestQuiz(plotIdx)}
                        className="pixel-btn w-full py-2 bg-emerald-400 hover:bg-emerald-300 text-[#121624] font-pixel text-[11px] font-bold cursor-pointer animate-pulse"
                      >
                        🌸 Thu Hoạch &amp; Ôn Tập
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled={estate.arcaneDew < 1}
                        onClick={() => handleUseArcaneDew(plotIdx)}
                        className="pixel-btn w-full py-1.5 bg-[#121624] hover:bg-[#262e47] disabled:opacity-45 disabled:cursor-not-allowed border-cyan-400/70 text-cyan-300 text-[11px] font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <Droplets className="w-3.5 h-3.5" />
                        <span>Dùng 1 Sương Cổ Ngữ (Chín Ngay)</span>
                      </button>
                    )}
                  </div>
                );
              })}
            </div>

            {/* Inline Seed Picker Drawer */}
            {plantingPlotIndex !== null && (
              <div className="p-4 bg-[#1c2236] border-2 border-emerald-400/80 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="font-pixel text-xs sm:text-sm text-emerald-300">
                      Chọn Hạt Từ Vựng Gieo Vào Ô #{plantingPlotIndex + 1}
                    </h3>
                    <p className="text-[11px] text-slate-400">
                      Ưu tiên Từ Bị Nguyền để nhận x1.5 thưởng và thanh tẩy khỏi hàng nguyền khi thu hoạch đúng!
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setPlantingPlotIndex(null)}
                    className="px-2.5 py-1 bg-[#121624] border border-[#343e5c] text-xs text-slate-300 hover:text-white cursor-pointer"
                  >
                    Đóng bảng chọn
                  </button>
                </div>

                {/* Mode Selector + Filter */}
                <div className="flex flex-wrap items-center justify-between gap-2.5 pt-1">
                  <div className="flex items-center gap-2">
                    <span className="text-[11px] text-slate-400 font-semibold">
                      Chu kỳ chín:
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        playClick();
                        setSeedMode('quick');
                      }}
                      className={`px-2.5 py-1 text-xs font-bold border cursor-pointer ${
                        seedMode === 'quick'
                          ? 'bg-sky-500 text-[#121624] border-sky-300'
                          : 'bg-[#121624] text-slate-300 border-[#343e5c]'
                      }`}
                    >
                      ⚡ Nhanh (15 phút)
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        playClick();
                        setSeedMode('deep');
                      }}
                      className={`px-2.5 py-1 text-xs font-bold border cursor-pointer ${
                        seedMode === 'deep'
                          ? 'bg-amber-500 text-[#121624] border-amber-300'
                          : 'bg-[#121624] text-slate-300 border-[#343e5c]'
                      }`}
                    >
                      🌟 Sâu (60 phút · +35% Thưởng)
                    </button>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setSeedFilter('all')}
                      className={`px-2 py-1 text-[11px] border cursor-pointer ${
                        seedFilter === 'all'
                          ? 'bg-[#262e47] border-emerald-400 text-emerald-200'
                          : 'bg-[#121624] border-[#343e5c] text-slate-400'
                      }`}
                    >
                      Tất cả ({allCandidates.length})
                    </button>
                    <button
                      type="button"
                      onClick={() => setSeedFilter('cursed')}
                      className={`px-2 py-1 text-[11px] border cursor-pointer ${
                        seedFilter === 'cursed'
                          ? 'bg-rose-950/70 border-rose-400 text-rose-200'
                          : 'bg-[#121624] border-[#343e5c] text-slate-400'
                      }`}
                    >
                      🔥 Từ Bị Nguyền x1.5 ({cursedCandidatesCount})
                    </button>
                    <button
                      type="button"
                      onClick={() => setSeedFilter('lexicon')}
                      className={`px-2 py-1 text-[11px] border cursor-pointer ${
                        seedFilter === 'lexicon'
                          ? 'bg-[#262e47] border-sky-400 text-sky-200'
                          : 'bg-[#121624] border-[#343e5c] text-slate-400'
                      }`}
                    >
                      📖 Từ Điển / CEFR
                    </button>
                  </div>
                </div>

                {/* Candidate Word Grid */}
                {filteredCandidates.length === 0 ? (
                  <div className="p-4 bg-[#121624] border border-[#343e5c] text-xs text-slate-400 text-center">
                    Không có từ phù hợp trong bộ lọc này. Hãy chuyển sang &quot;Tất cả&quot; hoặc &quot;Từ Điển / CEFR&quot;!
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 max-h-56 overflow-y-auto pr-1">
                    {filteredCandidates.slice(0, 24).map((cand) => (
                      <button
                        key={`${cand.sourceType}-${cand.word}`}
                        type="button"
                        onClick={() => handlePlantSeed(cand)}
                        className={`p-2.5 text-left border flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                          cand.isCursedSource
                            ? 'bg-rose-950/35 border-rose-400/60 hover:bg-rose-950/60'
                            : 'bg-[#121624] border-[#343e5c] hover:border-emerald-400/70 hover:bg-[#192035]'
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span className="font-bold text-xs text-white truncate">
                              {cand.word}
                            </span>
                            {cand.isCursedSource ? (
                              <span className="px-1 py-0.5 text-[9px] font-bold bg-rose-500/25 border border-rose-400 text-rose-200 shrink-0">
                                x1.5
                              </span>
                            ) : cand.cefrTag ? (
                              <span className="px-1 py-0.5 text-[9px] font-mono-num bg-[#1c2236] border border-[#343e5c] text-sky-300 shrink-0">
                                {cand.cefrTag}
                              </span>
                            ) : null}
                          </div>
                          {cand.phonetic && (
                            <div className="text-[10px] text-slate-400 truncate">
                              {cand.phonetic}
                            </div>
                          )}
                        </div>
                        <span className="text-[10px] font-pixel text-emerald-300 shrink-0">
                          GIEO →
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Inline Harvest Review Quiz */}
            {harvestPlotIndex !== null && harvestingPlot && harvestQuiz && (
              <div className="p-4 sm:p-5 bg-[#1c2236] border-2 border-amber-400 space-y-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-pixel text-xs text-amber-300">
                        🌸 ÔN TẬP THU HOẠCH — Ô #{harvestPlotIndex + 1}
                      </span>
                      {harvestingPlot.isCursedSource && (
                        <span className="px-2 py-0.5 text-[10px] font-bold bg-rose-950 border border-rose-400 text-rose-200">
                          <Flame className="w-3 h-3 inline mr-0.5" />
                          Từ Bị Nguyền · Thưởng x1.5
                        </span>
                      )}
                    </div>
                    <div className="text-lg sm:text-xl font-bold text-white">
                      {harvestQuiz.word}{' '}
                      {harvestQuiz.phonetic && (
                        <span className="text-xs font-normal text-sky-300 ml-1">
                          {harvestQuiz.phonetic}
                        </span>
                      )}
                    </div>
                    {harvestQuiz.exampleEn && (
                      <p className="text-xs text-slate-300 italic">
                        &ldquo;{harvestQuiz.exampleEn}&rdquo;
                      </p>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      setHarvestPlotIndex(null);
                      setQuizFeedback(null);
                    }}
                    className="p-1 text-slate-400 hover:text-white cursor-pointer"
                    aria-label="Đóng câu hỏi thu hoạch"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <div className="text-xs font-semibold text-slate-200">
                  Chọn nghĩa tiếng Việt chính xác của từ trên để thu hoạch:
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {harvestQuiz.options.map((opt, idx) => {
                    let cls =
                      'bg-[#121624] hover:bg-[#262e47] border-[#343e5c] hover:border-amber-400 text-slate-100';
                    if (quizFeedback) {
                      if (idx === harvestQuiz.correctIndex) {
                        cls =
                          'bg-emerald-900/70 border-emerald-400 text-emerald-100';
                      } else if (idx === quizFeedback.pickedIndex) {
                        cls = 'bg-rose-900/70 border-rose-400 text-rose-100';
                      } else {
                        cls = 'bg-[#141929] border-[#262f4a] text-slate-500';
                      }
                    }

                    return (
                      <button
                        key={`${harvestQuiz.word}-${idx}`}
                        type="button"
                        disabled={Boolean(quizFeedback)}
                        onClick={() => handleAnswerHarvestQuiz(idx)}
                        className={`p-3 border-2 text-left text-xs sm:text-sm font-medium transition-colors cursor-pointer disabled:cursor-default flex items-start gap-2 ${cls}`}
                      >
                        <span className="font-pixel text-[11px] text-amber-300 shrink-0 mt-0.5">
                          {String.fromCharCode(65 + idx)}.
                        </span>
                        <span>{opt}</span>
                      </button>
                    );
                  })}
                </div>

                {quizFeedback && (
                  <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                    <span
                      className={`text-xs font-semibold ${
                        quizFeedback.correct ? 'text-emerald-300' : 'text-amber-200'
                      }`}
                    >
                      {quizFeedback.message}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        playClick();
                        setHarvestPlotIndex(null);
                        setQuizFeedback(null);
                      }}
                      className="pixel-btn px-4 py-1.5 bg-amber-500 hover:bg-amber-400 text-[#121624] font-pixel text-xs font-bold cursor-pointer"
                    >
                      Xong
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* TAB 2: COMPANION DISPATCH */}
        {activeTab === 'dispatch' && (
          <div className="space-y-4">
            <div className="p-3.5 bg-[#1c2236] border border-[#343e5c] text-xs text-slate-300 flex flex-wrap items-center justify-between gap-2">
              <span>
                🐾 Cử các Linh Thú <strong>dự bị (không xuất trận)</strong> đi thám hiểm tự động. Cấp Tiến Hóa càng cao thưởng càng lớn (
                <strong className="text-amber-300">Lv.1: 1.0x · Lv.2: 1.25x · Lv.3: 1.5x</strong>)!
              </span>
              <span className="font-mono-num text-amber-300 font-bold">
                Hoàn thành: {estate.totalDispatchesClaimed} chuyến
              </span>
            </div>

            {ownedCompanionDefs.length === 0 ? (
              <div className="p-6 bg-[#1c2236] border-2 border-[#343e5c] text-center space-y-3">
                <div className="text-3xl" aria-hidden="true">
                  🐾
                </div>
                <div className="font-pixel text-sm text-amber-300">
                  Bạn chưa sở hữu Linh Thú Cổ Ngữ nào
                </div>
                <p className="text-xs text-slate-300 max-w-md mx-auto">
                  Hãy ghé Đài Triệu Hồi (Gacha) dùng Cuộn Triệu Hồi để chiêu mộ 4 Linh Thú Cổ Ngữ. Các Linh Thú dự bị có thể đi thám hiểm mang về Vàng, Mảnh, Sương Cổ Ngữ &amp; Cuộn Triệu Hồi!
                </p>
                {onOpenGachaAltar && (
                  <button
                    type="button"
                    onClick={() => {
                      playClick();
                      onClose();
                      onOpenGachaAltar();
                    }}
                    className="pixel-btn px-4 py-2 bg-amber-500 hover:bg-amber-400 text-[#121624] font-pixel text-xs font-bold cursor-pointer"
                  >
                    Mở Đài Triệu Hồi →
                  </button>
                )}
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {ownedCompanionDefs.map((pet) => {
                  const isEquipped = hero.equippedCompanion === pet.id;
                  const level = Math.max(1, getCompanionLevel(hero, pet.id));
                  const mult = getCompanionPassiveMultiplier(level);
                  const activeDispatch = estate.activeDispatches[pet.id];
                  const selectedRouteId = selectedRoutes[pet.id] ?? 'ink_woods';
                  const preview = previewCompanionDispatchRewards(
                    hero,
                    pet.id,
                    activeDispatch?.routeId ?? selectedRouteId
                  );

                  const isDispatchComplete =
                    activeDispatch && nowMs >= activeDispatch.endsAt;
                  const dispatchRemainingMs = activeDispatch
                    ? Math.max(0, activeDispatch.endsAt - nowMs)
                    : 0;
                  const dispatchPct = activeDispatch
                    ? Math.min(
                        100,
                        Math.round(
                          ((nowMs - activeDispatch.startedAt) /
                            Math.max(
                              1,
                              activeDispatch.endsAt - activeDispatch.startedAt
                            )) *
                            100
                        )
                      )
                    : 0;

                  return (
                    <div
                      key={pet.id}
                      className={`p-4 bg-[#1c2236] border-2 space-y-3 flex flex-col justify-between ${
                        isDispatchComplete
                          ? 'border-amber-400 shadow-[0_0_16px_rgba(251,191,36,0.22)]'
                          : isEquipped
                            ? 'border-[#343e5c] opacity-85'
                            : 'border-[#3d4a70]'
                      }`}
                    >
                      <div className="space-y-3">
                        {/* Companion Header */}
                        <div className="flex items-start justify-between gap-3">
                          <div className="flex items-center gap-3">
                            <div
                              className="w-12 h-12 bg-[#121624] border-2 flex items-center justify-center shrink-0"
                              style={{ borderColor: pet.accentColor }}
                            >
                              <GachaCompanionSprite
                                companionId={pet.id}
                                size={40}
                              />
                            </div>
                            <div>
                              <div className="font-bold text-sm text-white">
                                {pet.nameVi}
                              </div>
                              <div className="flex flex-wrap items-center gap-1.5 mt-0.5">
                                <span
                                  className="px-1.5 py-0.5 text-[10px] font-mono-num font-bold bg-[#121624] border"
                                  style={{
                                    color: pet.accentColor,
                                    borderColor: pet.accentColor,
                                  }}
                                >
                                  {getCompanionLevelBadgeVi(level)}
                                </span>
                                <span className="px-1.5 py-0.5 text-[10px] font-mono-num bg-emerald-950/70 border border-emerald-400/50 text-emerald-300">
                                  Thưởng {mult}x
                                </span>
                              </div>
                            </div>
                          </div>

                          {isEquipped && (
                            <span className="px-2 py-0.5 text-[10px] font-bold bg-amber-950/80 border border-amber-400/60 text-amber-200 text-right">
                              Đang Xuất Trận
                            </span>
                          )}
                        </div>

                        {isEquipped ? (
                          <div className="p-3 bg-[#121624] border border-amber-400/40 text-xs text-amber-200">
                            Đang Xuất Trận — Đổi ở Đài Triệu Hồi để cử đi thám hiểm.
                          </div>
                        ) : activeDispatch ? (
                          <div className="p-3 bg-[#121624] border border-[#343e5c] space-y-2">
                            <div className="flex items-center justify-between text-xs">
                              <span className="font-bold text-white">
                                {DISPATCH_ROUTES_BY_ID[activeDispatch.routeId].icon}{' '}
                                {DISPATCH_ROUTES_BY_ID[activeDispatch.routeId].nameVi}
                              </span>
                              <span
                                className={`font-mono-num font-bold ${
                                  isDispatchComplete
                                    ? 'text-emerald-300'
                                    : 'text-sky-300'
                                }`}
                              >
                                {formatRemainingDurationVi(dispatchRemainingMs)}
                              </span>
                            </div>
                            <div className="h-2.5 bg-[#1c2236] overflow-hidden">
                              <div
                                className={`h-full transition-all ${
                                  isDispatchComplete
                                    ? 'bg-emerald-400'
                                    : 'bg-amber-400'
                                }`}
                                style={{ width: `${dispatchPct}%` }}
                              />
                            </div>
                            <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono-num text-slate-300">
                              <span className="text-amber-300">+{preview.gold}V</span>
                              <span className="text-sky-300">
                                +{preview.runeShards} Mảnh
                              </span>
                              <span className="text-cyan-300">
                                +{preview.arcaneDew} Sương
                              </span>
                              {preview.summonTickets > 0 && (
                                <span className="text-yellow-200 font-bold">
                                  +{preview.summonTickets} Triệu Hồi
                                </span>
                              )}
                            </div>
                          </div>
                        ) : (
                          <div className="space-y-2">
                            <div className="text-[11px] text-slate-400 font-semibold">
                              Chọn tuyến thám hiểm:
                            </div>
                            <div className="space-y-1.5">
                              {DISPATCH_ROUTES.map((route) => {
                                const picked = selectedRouteId === route.id;
                                const rPreview = previewCompanionDispatchRewards(
                                  hero,
                                  pet.id,
                                  route.id
                                );
                                return (
                                  <button
                                    key={route.id}
                                    type="button"
                                    onClick={() => {
                                      playClick();
                                      setSelectedRoutes((prev) => ({
                                        ...prev,
                                        [pet.id]: route.id,
                                      }));
                                    }}
                                    className={`w-full p-2 text-left border transition-colors cursor-pointer ${
                                      picked
                                        ? 'bg-[#252f4d] border-amber-400'
                                        : 'bg-[#121624] border-[#343e5c] hover:border-slate-400'
                                    }`}
                                  >
                                    <div className="flex items-center justify-between gap-2 text-xs">
                                      <span className="font-bold text-white">
                                        {route.icon} {route.nameVi}
                                      </span>
                                      <span className="font-mono-num text-[10px] text-sky-300">
                                        {route.durationLabelVi}
                                      </span>
                                    </div>
                                    <div className="flex flex-wrap items-center gap-2 text-[10px] font-mono-num text-slate-300 mt-1">
                                      <span className="text-amber-300 inline-flex items-center gap-0.5">
                                        <Coins className="w-3 h-3" />+{rPreview.gold}
                                      </span>
                                      <span className="text-sky-300 inline-flex items-center gap-0.5">
                                        <Sparkles className="w-3 h-3" />+{rPreview.runeShards}
                                      </span>
                                      <span className="text-cyan-300 inline-flex items-center gap-0.5">
                                        <Droplets className="w-3 h-3" />+{rPreview.arcaneDew}
                                      </span>
                                      {rPreview.summonTickets > 0 && (
                                        <span className="text-yellow-200 font-bold inline-flex items-center gap-0.5">
                                          <Ticket className="w-3 h-3" />+{rPreview.summonTickets} Cuộn
                                        </span>
                                      )}
                                    </div>
                                  </button>
                                );
                              })}
                            </div>
                          </div>
                        )}
                      </div>

                      {/* Action Footer */}
                      {!isEquipped && (
                        <div className="pt-1">
                          {activeDispatch ? (
                            <button
                              type="button"
                              disabled={!isDispatchComplete}
                              onClick={() => handleClaimDispatch(pet.id)}
                              className="pixel-btn w-full py-2 bg-amber-500 hover:bg-amber-400 disabled:opacity-45 disabled:cursor-not-allowed text-[#121624] font-pixel text-xs font-bold cursor-pointer"
                            >
                              {isDispatchComplete
                                ? '🎁 Nhận Chiến Lợi Phẩm'
                                : 'Đang Thám Hiểm...'}
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => handleStartDispatch(pet.id)}
                              className="pixel-btn w-full py-2 bg-emerald-500 hover:bg-emerald-400 text-[#121624] font-pixel text-xs font-bold cursor-pointer"
                            >
                              Cử Đi Thám Hiểm →
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
