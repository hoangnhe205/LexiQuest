import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useGamepadInterceptor } from '../context/SpatialNavProvider';
import {
  AlertTriangle,
  Check,
  Coins,
  Compass,
  Crown,
  Eye,
  EyeOff,
  Flame,
  Heart,
  HelpCircle,
  LogOut,
  Shield,
  ShoppingBag,
  Skull,
  Sparkles,
  Swords,
  Ticket,
  Trophy,
  X,
} from 'lucide-react';
import type {
  HeroSaveState,
  LabyrinthNode,
  LabyrinthNodeType,
  LabyrinthRunState,
} from '../types/game';
import {
  applyCampfireAction,
  applyLabyrinthEventChoice,
  buyMerchantOffer,
  createMerchantOffers,
  getEffectiveLabyrinthMaxHp,
  getLabyrinthCurseById,
  getLabyrinthEventById,
  getLabyrinthRelicById,
  getSelectableNodeIds,
  LABYRINTH_FULL_CLEAR_REWARD,
  LABYRINTH_SKIP_RELIC_GOLD,
  LABYRINTH_TOTAL_FLOORS,
  markLabyrinthNodeCompleted,
  pickLabyrinthEvent,
  type LabyrinthMetaRewardSummary,
} from '../utils/labyrinthSystem';
import { getLocalDateKey } from '../utils/dailyQuests';
import {
  playClick,
  playForgeSuccess,
  playGemSocket,
  playLevelUp,
} from '../utils/sfx8bit';

export interface LabyrinthRunSummary {
  clearedAll: boolean;
  abandoned?: boolean;
  rewards: LabyrinthMetaRewardSummary;
  relicsCount: number;
  cursesCount: number;
}

interface LabyrinthModalProps {
  hero: HeroSaveState;
  summary: LabyrinthRunSummary | null;
  onStartNewRun: () => void;
  onUpdateRun: (nextRun: LabyrinthRunState) => void;
  onEnterCombatNode: (runWithCurrentNode: LabyrinthRunState, node: LabyrinthNode) => void;
  onAbandonRun: () => void;
  onClearSummary: () => void;
  onOpenLabyrinthCloze?: (seed: number, onSolved: () => void) => void;
  onClose: () => void;
}

const NODE_TYPE_META: Record<
  LabyrinthNodeType,
  {
    labelVi: string;
    shortVi: string;
    color: string;
    bgClass: string;
    borderClass: string;
    icon: React.ComponentType<{ className?: string }>;
  }
> = {
  combat: {
    labelVi: 'Chiến Đấu',
    shortVi: 'Quái',
    color: '#e2e8f0',
    bgClass: 'bg-slate-900/90',
    borderClass: 'border-slate-400/75',
    icon: Swords,
  },
  elite: {
    labelVi: 'Tinh Anh',
    shortVi: 'Tinh Anh',
    color: '#fb7185',
    bgClass: 'bg-rose-950/75',
    borderClass: 'border-rose-400/80',
    icon: Skull,
  },
  event: {
    labelVi: 'Sự Kiện',
    shortVi: 'Sự Kiện',
    color: '#38bdf8',
    bgClass: 'bg-sky-950/75',
    borderClass: 'border-sky-400/80',
    icon: HelpCircle,
  },
  campfire: {
    labelVi: 'Lửa Trại',
    shortVi: 'Lửa Trại',
    color: '#fb923c',
    bgClass: 'bg-orange-950/75',
    borderClass: 'border-orange-400/80',
    icon: Flame,
  },
  merchant: {
    labelVi: 'Thương Nhân',
    shortVi: 'Cửa Hàng',
    color: '#fbbf24',
    bgClass: 'bg-amber-950/75',
    borderClass: 'border-amber-400/80',
    icon: ShoppingBag,
  },
  boss: {
    labelVi: 'Đại Boss Tầng',
    shortVi: 'BOSS',
    color: '#f59e0b',
    bgClass: 'bg-gradient-to-br from-rose-950 to-amber-950',
    borderClass: 'border-amber-400',
    icon: Crown,
  },
};

const FLOOR_TITLES: Record<1 | 2 | 3, { nameVi: string; cefr: string }> = {
  1: { nameVi: 'Tầng 1 · Hành Lang Thảo Nguyên', cefr: 'A1–A2' },
  2: { nameVi: 'Tầng 2 · Xưởng Bánh Răng Cổ', cefr: 'A2–B1' },
  3: { nameVi: 'Tầng 3 · Hầm Ngục Hắc Diện', cefr: 'B1–B2' },
};

function getNodeCoordPct(node: LabyrinthNode): { x: number; y: number } {
  const xMap: Record<number, number> = { 0: 18, 1: 50, 2: 82 };
  const yMap: Record<number, number> = { 0: 88, 1: 69, 2: 50, 3: 31, 4: 12 };
  return {
    x: xMap[node.col] ?? 50,
    y: yMap[node.row] ?? 50,
  };
}

export const LabyrinthModal: React.FC<LabyrinthModalProps> = ({
  hero,
  summary,
  onStartNewRun,
  onUpdateRun,
  onEnterCombatNode,
  onAbandonRun,
  onClearSummary,
  onOpenLabyrinthCloze,
  onClose,
}) => {
  const run = hero.activeLabyrinthRun ?? null;
  const [inspectBadge, setInspectBadge] = useState<{
    title: string;
    detail: string;
    kind: 'relic' | 'curse';
  } | null>(null);
  const [showEventHintVi, setShowEventHintVi] = useState(true);
  const [roomFeedback, setRoomFeedback] = useState<string | null>(null);
  const [roomError, setRoomError] = useState<string | null>(null);
  const [campfireUpgradePickerOpen, setCampfireUpgradePickerOpen] =
    useState(false);
  const [campfirePurifyPickerOpen, setCampfirePurifyPickerOpen] =
    useState(false);
  const [confirmAbandon, setConfirmAbandon] = useState(false);
  const [focusedDagNodeId, setFocusedDagNodeId] = useState<string | null>(null);
  const dagNodeRefs = useRef<Map<string, HTMLButtonElement | null>>(new Map());

  const todayKey = getLocalDateKey();
  const claimedFullToday = hero.labyrinthLastRewardDate === todayKey;

  const effectiveMaxHp = useMemo(
    () => (run ? getEffectiveLabyrinthMaxHp(run) : 100),
    [run]
  );

  const selectableNodeIds = useMemo(
    () => (run ? getSelectableNodeIds(run) : []),
    [run]
  );
  const selectableSet = useMemo(
    () => new Set(selectableNodeIds),
    [selectableNodeIds]
  );

  const currentFloorMap = run ? run.floors[run.floor] : null;
  const activeNode = useMemo(() => {
    if (!run || !currentFloorMap || !run.currentNodeId) return null;
    return currentFloorMap.nodes.find((n) => n.id === run.currentNodeId) ?? null;
  }, [run, currentFloorMap]);

  const activeRoomMode:
    | 'map'
    | 'reward'
    | 'event'
    | 'campfire'
    | 'merchant' = useMemo(() => {
    if (!run) return 'map';
    if (run.pendingRewardRelicIds && run.pendingRewardRelicIds.length > 0) {
      return 'reward';
    }
    if (!run.currentNodeCompleted && activeNode) {
      if (activeNode.type === 'event') return 'event';
      if (activeNode.type === 'campfire') return 'campfire';
      if (activeNode.type === 'merchant') return 'merchant';
    }
    return 'map';
  }, [run, activeNode]);

  const activeEvent = useMemo(() => {
    if (!run || !run.activeEventId) return null;
    return getLabyrinthEventById(run.activeEventId) ?? null;
  }, [run]);

  // Wave 41: Declarative DAG map focus initialization & scroll-into-center
  useEffect(() => {
    if (activeRoomMode !== 'map' || !currentFloorMap) return;
    if (
      focusedDagNodeId &&
      currentFloorMap.nodes.some((n) => n.id === focusedDagNodeId)
    ) {
      return;
    }
    const firstSelectable = selectableNodeIds[0];
    if (firstSelectable) {
      setFocusedDagNodeId(firstSelectable);
    } else if (run?.currentNodeId) {
      setFocusedDagNodeId(run.currentNodeId);
    } else if (currentFloorMap.nodes[0]) {
      setFocusedDagNodeId(currentFloorMap.nodes[0].id);
    }
  }, [activeRoomMode, currentFloorMap, focusedDagNodeId, selectableNodeIds, run?.currentNodeId]);

  useEffect(() => {
    if (activeRoomMode !== 'map' || !focusedDagNodeId) return;
    const el = dagNodeRefs.current.get(focusedDagNodeId);
    if (el && typeof el.scrollIntoView === 'function') {
      el.scrollIntoView({ block: 'center', inline: 'center', behavior: 'smooth' });
    }
  }, [activeRoomMode, focusedDagNodeId]);

  const moveDagFocus = useCallback(
    (dir: 'left' | 'right' | 'up' | 'down') => {
      if (!currentFloorMap || currentFloorMap.nodes.length === 0) return false;
      const nodes = currentFloorMap.nodes;
      const current =
        nodes.find((n) => n.id === focusedDagNodeId) ??
        nodes.find((n) => selectableSet.has(n.id)) ??
        nodes[0];
      if (!current) return false;

      if (dir === 'left' || dir === 'right') {
        const sameRow = nodes
          .filter((n) => n.row === current.row)
          .sort((a, b) => a.col - b.col);
        const idx = sameRow.findIndex((n) => n.id === current.id);
        const nextIdx = dir === 'left' ? idx - 1 : idx + 1;
        if (nextIdx >= 0 && nextIdx < sameRow.length) {
          setFocusedDagNodeId(sameRow[nextIdx].id);
          playClick();
        }
        return true;
      }

      // Vertical: row 0 is bottom (88%), row 4 Boss is top (12%)
      const deltaRow = dir === 'up' ? 1 : -1;
      let targetRow = current.row + deltaRow;
      while (targetRow >= 0 && targetRow <= 4) {
        const candidates = nodes
          .filter((n) => n.row === targetRow)
          .sort((a, b) => Math.abs(a.col - current.col) - Math.abs(b.col - current.col));
        if (candidates.length > 0) {
          setFocusedDagNodeId(candidates[0].id);
          playClick();
          return true;
        }
        targetRow += deltaRow;
      }
      return true;
    },
    [currentFloorMap, focusedDagNodeId, selectableSet]
  );

  const handleSelectMapNode = (node: LabyrinthNode) => {
    if (!run || !selectableSet.has(node.id)) return;
    playClick();
    setRoomFeedback(null);
    setRoomError(null);
    setCampfireUpgradePickerOpen(false);
    setCampfirePurifyPickerOpen(false);

    if (node.type === 'combat' || node.type === 'elite' || node.type === 'boss') {
      const preparedRun: LabyrinthRunState = {
        ...run,
        currentNodeId: node.id,
        currentNodeCompleted: false,
        activeEventId: null,
        merchantOffers: null,
      };
      onEnterCombatNode(preparedRun, node);
      return;
    }

    if (node.type === 'event') {
      const pickedEvent = pickLabyrinthEvent(
        run,
        run.seed + run.floor * 101 + node.row * 17 + node.col * 7
      );
      onUpdateRun({
        ...run,
        currentNodeId: node.id,
        currentNodeCompleted: false,
        activeEventId: pickedEvent.id,
        merchantOffers: null,
      });
      return;
    }

    if (node.type === 'campfire') {
      onUpdateRun({
        ...run,
        currentNodeId: node.id,
        currentNodeCompleted: false,
        activeEventId: null,
        merchantOffers: null,
      });
      return;
    }

    if (node.type === 'merchant') {
      const offers = createMerchantOffers(
        run,
        run.seed + run.floor * 211 + node.row * 29 + node.col * 11
      );
      onUpdateRun({
        ...run,
        currentNodeId: node.id,
        currentNodeCompleted: false,
        activeEventId: null,
        merchantOffers: offers,
      });
    }
  };

  useGamepadInterceptor(
    'labyrinth-dag-map',
    Boolean(run && !summary && activeRoomMode === 'map'),
    (action) => {
      if (action === 'NAV_LEFT') return moveDagFocus('left');
      if (action === 'NAV_RIGHT') return moveDagFocus('right');
      if (action === 'NAV_UP') return moveDagFocus('up');
      if (action === 'NAV_DOWN') return moveDagFocus('down');
      if (action === 'OPTION_1' || action === 'CONFIRM') {
        const target = currentFloorMap?.nodes.find((n) => n.id === focusedDagNodeId);
        if (target && selectableSet.has(target.id)) {
          handleSelectMapNode(target);
          return true;
        }
      }
      return false;
    }
  );

  useEffect(() => {
    if (!run || summary || activeRoomMode !== 'map') return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        moveDagFocus('left');
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        moveDagFocus('right');
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        moveDagFocus('up');
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        moveDagFocus('down');
      } else if (e.key === 'Enter' && focusedDagNodeId) {
        const target = currentFloorMap?.nodes.find((n) => n.id === focusedDagNodeId);
        if (target && selectableSet.has(target.id)) {
          e.preventDefault();
          handleSelectMapNode(target);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [run, summary, activeRoomMode, focusedDagNodeId, currentFloorMap, selectableSet, moveDagFocus]);

  const handleEventChoice = (choiceId: string) => {
    if (!run || !activeEvent) return;
    setRoomError(null);
    const res = applyLabyrinthEventChoice(
      run,
      activeEvent.id,
      choiceId,
      run.seed + run.clearedRoomsCount * 73 + run.floor * 19
    );
    if (!res.ok) {
      setRoomError(res.error ?? 'Không thể thực hiện lựa chọn này.');
      return;
    }
    if (res.gainedRelicNameVi) {
      playForgeSuccess();
    } else {
      playGemSocket();
    }
    setRoomFeedback(res.outcomeVi);
    onUpdateRun(res.nextRun);
  };

  const handleCampfirePick = (
    action: 'rest' | 'upgrade' | 'purify',
    targetId?: string
  ) => {
    if (!run) return;
    setRoomError(null);
    const res = applyCampfireAction(run, action, targetId);
    if (!res.ok) {
      setRoomError(res.error ?? 'Không thể thực hiện hành động Lửa Trại.');
      return;
    }
    if (action === 'upgrade') {
      playForgeSuccess();
    } else {
      playGemSocket();
    }
    setCampfireUpgradePickerOpen(false);
    setCampfirePurifyPickerOpen(false);
    setRoomFeedback(res.summaryVi ?? 'Đã hoàn tất hành động bên Lửa Trại.');
    onUpdateRun(res.nextRun);
  };

  const handleBuyMerchant = (offerId: string) => {
    if (!run) return;
    setRoomError(null);
    const res = buyMerchantOffer(run, offerId);
    if (!res.ok) {
      setRoomError(res.error ?? 'Không thể mua vật phẩm này.');
      return;
    }
    playGemSocket();
    setRoomFeedback(res.summaryVi ?? 'Giao dịch thành công!');
    onUpdateRun(res.nextRun);
  };

  const handleLeaveMerchant = () => {
    if (!run || !run.currentNodeId) return;
    playClick();
    setRoomError(null);
    setRoomFeedback(null);
    const completed = markLabyrinthNodeCompleted(
      { ...run, merchantOffers: null },
      run.currentNodeId
    );
    onUpdateRun(completed);
  };

  const handlePickRewardRelic = (relicId: string) => {
    if (!run) return;
    const prevMaxHp = getEffectiveLabyrinthMaxHp(run);
    const alreadyOwned = run.relics.some((r) => r.id === relicId);
    const nextRelics = alreadyOwned
      ? run.relics.map((r) =>
          r.id === relicId ? { ...r, upgraded: true } : r
        )
      : [...run.relics, { id: relicId, upgraded: false }];

    let nextRun: LabyrinthRunState = {
      ...run,
      relics: nextRelics,
      pendingRewardRelicIds: null,
    };
    const nextMaxHp = getEffectiveLabyrinthMaxHp(nextRun);
    if (nextMaxHp > prevMaxHp) {
      nextRun = {
        ...nextRun,
        currentHp: Math.min(nextMaxHp, nextRun.currentHp + (nextMaxHp - prevMaxHp)),
      };
    }

    playForgeSuccess();
    const def = getLabyrinthRelicById(relicId);
    setRoomFeedback(
      alreadyOwned
        ? `★ Đã nâng cấp Di Vật "${def?.nameVi ?? relicId}" lên +1!`
        : `★ Đã nhận Di Vật "${def?.nameVi ?? relicId}"!`
    );
    onUpdateRun(nextRun);
  };

  const handleSkipRewardRelic = () => {
    if (!run) return;
    playClick();
    setRoomFeedback(
      `Bạn đã bỏ qua Di Vật và nhận +${LABYRINTH_SKIP_RELIC_GOLD} Vàng Mê Cung!`
    );
    onUpdateRun({
      ...run,
      labyrinthGold: run.labyrinthGold + LABYRINTH_SKIP_RELIC_GOLD,
      pendingRewardRelicIds: null,
    });
  };

  const hpPct = run
    ? Math.max(0, Math.min(100, Math.round((run.currentHp / effectiveMaxHp) * 100)))
    : 0;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="labyrinth-modal-title"
      className="fixed inset-0 z-50 bg-black/82 backdrop-blur-sm flex items-center justify-center p-2 sm:p-4"
    >
      <div className="pixel-panel w-full max-w-5xl max-h-[94vh] flex flex-col bg-[#121624] border-emerald-400/75 overflow-hidden">
        {/* Header */}
        <div className="px-4 sm:px-6 py-3.5 bg-[#1c2236] border-b-2 border-[#343e5c] flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 bg-emerald-950/75 border-2 border-emerald-400 flex items-center justify-center text-emerald-300 shrink-0">
              <Compass className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2
                id="labyrinth-modal-title"
                className="font-pixel text-sm sm:text-lg text-emerald-300 truncate"
              >
                Mê Cung Cổ Ngữ (Roguelike 3 Tầng)
              </h2>
              <p className="text-[11px] sm:text-xs text-slate-300 truncate">
                {run
                  ? `${FLOOR_TITLES[run.floor].nameVi} (${FLOOR_TITLES[run.floor].cefr}) · Đã vượt ${run.clearedRoomsCount} phòng`
                  : `Phá đảo: ${hero.labyrinthClears ?? 0} lần · Kỷ lục: Tầng ${hero.labyrinthBestFloor ?? 0}/${LABYRINTH_TOTAL_FLOORS}`}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {run && !summary && (
              <>
                <button
                  type="button"
                  onClick={() => {
                    playClick();
                    onClose();
                  }}
                  className="pixel-btn px-3 py-1.5 bg-[#121624] hover:bg-[#262e47] border-sky-400/70 text-sky-300 text-xs font-bold cursor-pointer"
                >
                  Tạm Lưu &amp; Thoát
                </button>
                <button
                  type="button"
                  onClick={() => {
                    playClick();
                    setConfirmAbandon(true);
                  }}
                  className="pixel-btn inline-flex items-center gap-1 px-2.5 py-1.5 bg-rose-950/70 hover:bg-rose-900/80 border-rose-400/70 text-rose-200 text-xs font-bold cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Bỏ Cuộc</span>
                </button>
              </>
            )}
            <button
              type="button"
              onClick={() => {
                playClick();
                if (summary) onClearSummary();
                onClose();
              }}
              aria-label="Đóng Mê Cung Cổ Ngữ"
              className="p-2 bg-[#121624] hover:bg-[#262e47] border border-[#343e5c] text-slate-300 hover:text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Confirm Abandon Banner */}
        {confirmAbandon && run && !summary && (
          <div className="px-4 sm:px-6 py-3 bg-rose-950/80 border-b-2 border-rose-500 flex flex-wrap items-center justify-between gap-3 text-xs">
            <span className="text-rose-100 font-semibold">
              Xác nhận bỏ cuộc lượt chạy Mê Cung hiện tại? Bạn vẫn sẽ nhận phần thưởng an ủi theo {run.clearedRoomsCount} phòng đã vượt qua.
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setConfirmAbandon(false);
                  onAbandonRun();
                }}
                className="pixel-btn px-3 py-1.5 bg-rose-500 hover:bg-rose-400 text-white font-bold cursor-pointer"
              >
                Xác nhận Bỏ Cuộc
              </button>
              <button
                type="button"
                onClick={() => setConfirmAbandon(false)}
                className="pixel-btn px-3 py-1.5 bg-[#121624] border-[#43507a] text-slate-200 font-bold cursor-pointer"
              >
                Tiếp tục chơi
              </button>
            </div>
          </div>
        )}

        {/* Run Status Strip (HP, Labyrinth Gold, Relics, Curses) */}
        {run && !summary && (
          <div className="px-4 sm:px-6 py-3 bg-[#171c2e] border-b-2 border-[#343e5c] space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
              <div className="flex flex-wrap items-center gap-3">
                <span className="px-2.5 py-1 font-pixel text-[11px] bg-emerald-950/75 border border-emerald-400 text-emerald-300">
                  Tầng {run.floor}/{LABYRINTH_TOTAL_FLOORS}
                </span>

                <div className="flex items-center gap-2 min-w-[165px]">
                  <Heart className="w-4 h-4 text-rose-400 shrink-0" />
                  <div className="flex-1 space-y-0.5">
                    <div className="flex justify-between font-mono-num text-[11px] font-bold">
                      <span className="text-rose-200">
                        HP {run.currentHp}/{effectiveMaxHp}
                      </span>
                      <span className="text-slate-400">{hpPct}%</span>
                    </div>
                    <div className="h-2 bg-[#121624] border border-[#343e5c] overflow-hidden">
                      <div
                        className={`h-full transition-all duration-300 ${
                          hpPct > 40 ? 'bg-emerald-500' : 'bg-rose-500'
                        }`}
                        style={{ width: `${hpPct}%` }}
                      />
                    </div>
                  </div>
                </div>

                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-[#121624] border border-amber-400/60 text-amber-300 font-mono-num font-bold">
                  <Coins className="w-3.5 h-3.5" />
                  {run.labyrinthGold} Vàng Mê Cung
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono-num text-slate-300">
                <span>
                  Di Vật: <strong className="text-amber-300">{run.relics.length}</strong>
                </span>
                <span>·</span>
                <span>
                  Lời Nguyền:{' '}
                  <strong className={run.curses.length > 0 ? 'text-rose-400' : 'text-emerald-300'}>
                    {run.curses.length}
                  </strong>
                </span>
              </div>
            </div>

            {/* Relics & Curses Badges Row */}
            {(run.relics.length > 0 || run.curses.length > 0) && (
              <div className="flex flex-wrap items-center gap-1.5">
                {run.relics.map((owned) => {
                  const def = getLabyrinthRelicById(owned.id);
                  if (!def) return null;
                  const detail = owned.upgraded
                    ? def.upgradedDescriptionVi
                    : def.descriptionVi;
                  return (
                    <button
                      key={owned.id}
                      type="button"
                      title={`${def.nameVi}${owned.upgraded ? ' +1' : ''}: ${detail}`}
                      onClick={() =>
                        setInspectBadge({
                          title: `${def.icon} ${def.nameVi}${owned.upgraded ? ' (+1)' : ''}`,
                          detail,
                          kind: 'relic',
                        })
                      }
                      className={`inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-semibold border cursor-pointer transition-colors ${
                        owned.upgraded
                          ? 'bg-amber-950/75 border-amber-400 text-amber-200'
                          : def.rarity === 'rare'
                            ? 'bg-purple-950/60 border-purple-400/70 text-purple-200'
                            : 'bg-[#121624] border-sky-400/50 text-sky-200'
                      }`}
                    >
                      <span aria-hidden="true">{def.icon}</span>
                      <span>{def.nameVi}</span>
                      {owned.upgraded && (
                        <span className="font-mono-num text-[10px] text-yellow-300 font-bold">
                          +1
                        </span>
                      )}
                    </button>
                  );
                })}

                {run.curses.map((curseId, idx) => {
                  const curse = getLabyrinthCurseById(curseId);
                  if (!curse) return null;
                  return (
                    <button
                      key={`${curseId}_${idx}`}
                      type="button"
                      title={`${curse.nameVi}: ${curse.descriptionVi}`}
                      onClick={() =>
                        setInspectBadge({
                          title: `${curse.icon} Lời Nguyền: ${curse.nameVi}`,
                          detail: curse.descriptionVi,
                          kind: 'curse',
                        })
                      }
                      className="inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-semibold bg-rose-950/80 border border-rose-500/80 text-rose-200 cursor-pointer"
                    >
                      <span aria-hidden="true">{curse.icon}</span>
                      <span>{curse.nameVi}</span>
                    </button>
                  );
                })}
              </div>
            )}

            {inspectBadge && (
              <div
                className={`px-3 py-1.5 border text-xs flex items-center justify-between gap-2 ${
                  inspectBadge.kind === 'curse'
                    ? 'bg-rose-950/60 border-rose-400/70 text-rose-100'
                    : 'bg-[#121624] border-amber-400/60 text-amber-100'
                }`}
              >
                <span>
                  <strong>{inspectBadge.title}:</strong> {inspectBadge.detail}
                </span>
                <button
                  type="button"
                  onClick={() => setInspectBadge(null)}
                  className="text-[11px] underline text-slate-300 hover:text-white shrink-0 cursor-pointer"
                >
                  Ẩn
                </button>
              </div>
            )}
          </div>
        )}

        {/* Main Scrollable Content */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-5">
          {/* VIEW A: RUN SUMMARY SCREEN */}
          {summary ? (
            <div className="max-w-2xl mx-auto space-y-5">
              <div
                className={`pixel-panel p-6 border-2 text-center space-y-4 ${
                  summary.clearedAll
                    ? 'bg-gradient-to-b from-emerald-950/45 to-[#1c2236] border-amber-400'
                    : 'bg-gradient-to-b from-rose-950/40 to-[#1c2236] border-rose-500/75'
                }`}
              >
                <div className="mx-auto w-16 h-16 bg-[#121624] border-2 border-amber-400 flex items-center justify-center">
                  {summary.clearedAll ? (
                    <Trophy className="w-8 h-8 text-amber-300" />
                  ) : (
                    <Skull className="w-8 h-8 text-rose-400" />
                  )}
                </div>

                <div className="space-y-1">
                  <div className="font-pixel text-xs text-amber-300 uppercase">
                    {summary.clearedAll
                      ? summary.rewards.isFullDailyReward
                        ? '★ PHÁ ĐẢO MÊ CUNG · THƯỞNG LỚN NGÀY! ★'
                        : '★ PHÁ ĐẢO MÊ CUNG CỔ NGỮ (45% LẦN LẶP) ★'
                      : summary.abandoned
                        ? 'TẠM DỪNG HÀNH TRÌNH MÊ CUNG'
                        : 'HIỆP SĨ NGÃ XUỐNG TRONG MÊ CUNG'}
                  </div>
                  <h3 className="font-pixel text-lg sm:text-xl text-white">
                    {summary.clearedAll
                      ? 'Chinh Phục Trọn Vẹn 3/3 Tầng!'
                      : `Dừng bước tại Tầng ${summary.rewards.reachedFloor}/${LABYRINTH_TOTAL_FLOORS}`}
                  </h3>
                  <p className="text-xs sm:text-sm text-slate-300">
                    Đã vượt qua{' '}
                    <strong className="font-mono-num text-emerald-300">
                      {summary.rewards.roomsCleared} phòng
                    </strong>{' '}
                    · Thu thập{' '}
                    <strong className="font-mono-num text-amber-300">
                      {summary.relicsCount} Di Vật
                    </strong>
                    .
                  </p>
                </div>

                <div className="grid grid-cols-3 gap-3 bg-[#121624] border border-[#343e5c] p-4 font-mono-num">
                  <div>
                    <div className="text-[11px] font-sans text-slate-400">Vàng</div>
                    <div className="text-base sm:text-lg font-bold text-amber-400 flex items-center justify-center gap-1">
                      <Coins className="w-4 h-4" />+{summary.rewards.gold}
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] font-sans text-slate-400">
                      Mảnh Cổ Ngữ
                    </div>
                    <div className="text-base sm:text-lg font-bold text-sky-300 flex items-center justify-center gap-1">
                      <Sparkles className="w-4 h-4" />+{summary.rewards.runeShards}
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] font-sans text-slate-400">
                      Cuộn Triệu Hồi
                    </div>
                    <div className="text-base sm:text-lg font-bold text-purple-300 flex items-center justify-center gap-1">
                      <Ticket className="w-4 h-4" />+{summary.rewards.summonTickets}
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => {
                      playLevelUp();
                      onClearSummary();
                      onStartNewRun();
                    }}
                    className="pixel-btn px-5 py-2.5 bg-emerald-500 hover:bg-emerald-400 text-[#121624] text-sm font-bold cursor-pointer"
                  >
                    Bắt Đầu Lượt Chạy Mới →
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      playClick();
                      onClearSummary();
                      onClose();
                    }}
                    className="pixel-btn px-5 py-2.5 bg-[#262e47] hover:bg-[#323d5e] border-[#4b5b87] text-white text-sm font-bold cursor-pointer"
                  >
                    Đóng
                  </button>
                </div>
              </div>
            </div>
          ) : !run ? (
            /* VIEW B: LOBBY / START NEW RUN */
            <div className="space-y-5">
              <div className="pixel-panel p-5 bg-gradient-to-br from-[#1c2236] via-[#15282c] to-[#1c2236] border-emerald-400/75 space-y-4">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                  <div className="space-y-2">
                    <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 text-[11px] font-bold bg-emerald-500/20 border border-emerald-400 text-emerald-200">
                      <Compass className="w-3.5 h-3.5" />
                      <span>ROGUELIKE PHÂN NHÁNH · 3 TẦNG · LƯU TIẾN ĐỘ TỰ ĐỘNG</span>
                    </div>
                    <h3 className="font-pixel text-base sm:text-xl text-white">
                      Chinh Phục Mê Cung Cổ Ngữ
                    </h3>
                    <p className="text-xs sm:text-sm text-slate-300 max-w-2xl leading-relaxed">
                      Tự chọn đường đi trên bản đồ phân nhánh 5 hàng mỗi tầng, thu thập{' '}
                      <strong className="text-amber-300">12 Di Vật Cổ Ngữ</strong>, rèn nâng cấp{' '}
                      <strong className="text-yellow-300">+1</strong> tại Lửa Trại, giải mã Sự Kiện tiếng Anh và hạ Boss Tầng 3! HP được giữ nguyên giữa các trận.
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      playLevelUp();
                      onStartNewRun();
                    }}
                    className="pixel-btn px-6 py-3.5 bg-gradient-to-r from-emerald-500 to-teal-400 hover:from-emerald-400 hover:to-teal-300 border-emerald-200 text-[#121624] text-sm font-bold whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    Khởi Hành Vào Mê Cung →
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs bg-[#121624] border border-[#343e5c] p-3.5">
                  <div>
                    <div className="text-slate-400">Thưởng Phá Đảo (Lần đầu/ngày)</div>
                    <div className="font-mono-num font-bold text-amber-300 mt-0.5">
                      +{LABYRINTH_FULL_CLEAR_REWARD.gold}V · +
                      {LABYRINTH_FULL_CLEAR_REWARD.runeShards} Mảnh · +
                      {LABYRINTH_FULL_CLEAR_REWARD.summonTickets} Cuộn
                    </div>
                  </div>
                  <div>
                    <div className="text-slate-400">Trạng thái thưởng ngày</div>
                    <div
                      className={`font-bold mt-0.5 ${
                        claimedFullToday ? 'text-sky-300' : 'text-emerald-300'
                      }`}
                    >
                      {claimedFullToday
                        ? 'Đã nhận mốc lớn hôm nay (Lần sau 45%)'
                        : 'Sẵn sàng nhận 100% thưởng lớn hôm nay!'}
                    </div>
                  </div>
                  <div>
                    <div className="text-slate-400">Thành tích của bạn</div>
                    <div className="font-mono-num font-bold text-white mt-0.5">
                      {hero.labyrinthClears ?? 0} lần phá đảo · Cao nhất Tầng{' '}
                      {hero.labyrinthBestFloor ?? 0}/3
                    </div>
                  </div>
                </div>
              </div>

              {/* 6 Room Types Legend */}
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5 text-xs">
                {(
                  [
                    'combat',
                    'elite',
                    'event',
                    'campfire',
                    'merchant',
                    'boss',
                  ] as LabyrinthNodeType[]
                ).map((t) => {
                  const meta = NODE_TYPE_META[t];
                  const Icon = meta.icon;
                  return (
                    <div
                      key={t}
                      className={`p-3 border ${meta.bgClass} ${meta.borderClass} space-y-1`}
                    >
                      <div
                        className="flex items-center gap-1.5 font-bold"
                        style={{ color: meta.color }}
                      >
                        <Icon className="w-4 h-4 shrink-0" />
                        <span>{meta.labelVi}</span>
                      </div>
                      <p className="text-[11px] text-slate-300 leading-snug">
                        {t === 'combat'
                          ? 'Đấu quái nhận Vàng Mê Cung & chọn 1/3 Di Vật.'
                          : t === 'elite'
                            ? 'Quái mạnh, thưởng nhiều Vàng & Di Vật xịn.'
                            : t === 'event'
                              ? 'Sự kiện RPG tiếng Anh với lựa chọn rủi ro/lợi ích.'
                              : t === 'campfire'
                                ? 'Hồi 40% HP, rèn Di Vật +1 hoặc gỡ Nguyền.'
                                : t === 'merchant'
                                  ? 'Mua 3 Di Vật, Bình Máu hoặc Gỡ Nguyền.'
                                  : 'Đại Boss cuối tầng mở lối lên tầng kế tiếp.'}
                      </p>
                    </div>
                  );
                })}
              </div>
            </div>
          ) : (
            /* VIEW C: ACTIVE RUN (MAP OR ROOM INTERACTION) */
            <div className="space-y-4">
              {roomFeedback && (
                <div
                  role="status"
                  className="p-3 bg-emerald-950/60 border-2 border-emerald-400/80 text-emerald-200 text-xs sm:text-sm font-semibold flex items-center justify-between gap-2"
                >
                  <span>{roomFeedback}</span>
                  <button
                    type="button"
                    onClick={() => setRoomFeedback(null)}
                    className="px-2 py-0.5 text-xs bg-[#121624] border border-emerald-400/60 text-emerald-200 cursor-pointer shrink-0"
                  >
                    Ẩn
                  </button>
                </div>
              )}

              {roomError && (
                <div
                  role="alert"
                  className="p-3 bg-rose-950/60 border-2 border-rose-500/80 text-rose-200 text-xs sm:text-sm font-semibold flex items-center gap-2"
                >
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  <span>{roomError}</span>
                </div>
              )}

              {/* SUBVIEW 1: POST-COMBAT RELIC REWARD PICKER */}
              {activeRoomMode === 'reward' && run.pendingRewardRelicIds && (
                <div className="pixel-panel p-5 bg-[#1c2236] border-amber-400 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <div className="font-pixel text-sm sm:text-base text-amber-300">
                        CHIẾN LỢI PHẨM MÊ CUNG · CHỌN 1 DI VẬT
                      </div>
                      <p className="text-xs text-slate-300 mt-0.5">
                        Chọn 1 trong 3 Di Vật bên dưới để mang theo suốt lượt chạy, hoặc bỏ qua để lấy Vàng Mê Cung.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={handleSkipRewardRelic}
                      className="pixel-btn px-3.5 py-2 bg-[#121624] hover:bg-[#262e47] border-amber-400/60 text-amber-300 text-xs font-bold cursor-pointer"
                    >
                      Bỏ qua (+{LABYRINTH_SKIP_RELIC_GOLD} Vàng Mê Cung)
                    </button>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    {run.pendingRewardRelicIds.map((relicId) => {
                      const relic = getLabyrinthRelicById(relicId);
                      if (!relic) return null;
                      const alreadyOwned = run.relics.some(
                        (r) => r.id === relic.id
                      );
                      return (
                        <button
                          key={relic.id}
                          type="button"
                          onClick={() => handlePickRewardRelic(relic.id)}
                          className={`pixel-panel p-4 text-left flex flex-col justify-between gap-3 border-2 transition-all cursor-pointer hover:-translate-y-0.5 ${
                            relic.rarity === 'rare'
                              ? 'bg-purple-950/35 border-purple-400 hover:border-amber-300'
                              : 'bg-[#121624] border-sky-400/70 hover:border-amber-300'
                          }`}
                        >
                          <div className="space-y-2">
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-2xl" aria-hidden="true">
                                {relic.icon}
                              </span>
                              <span
                                className={`px-2 py-0.5 text-[10px] font-bold border ${
                                  relic.rarity === 'rare'
                                    ? 'bg-purple-950/80 border-purple-400 text-purple-200'
                                    : 'bg-sky-950/80 border-sky-400 text-sky-200'
                                }`}
                              >
                                {alreadyOwned
                                  ? 'Nâng +1'
                                  : relic.rarity === 'rare'
                                    ? 'Hiếm'
                                    : 'Thường'}
                              </span>
                            </div>
                            <h4 className="font-pixel text-xs sm:text-sm text-white">
                              {relic.nameVi}
                            </h4>
                            <p className="text-xs text-slate-200 leading-relaxed">
                              {alreadyOwned
                                ? relic.upgradedDescriptionVi
                                : relic.descriptionVi}
                            </p>
                          </div>
                          <span className="text-xs font-bold text-amber-300 pt-2 border-t border-white/10">
                            {alreadyOwned
                              ? 'Nâng cấp lên +1 →'
                              : 'Chọn Di Vật này →'}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* SUBVIEW 2: ENGLISH EVENT ROOM */}
              {activeRoomMode === 'event' && activeEvent && (
                <div className="pixel-panel p-5 bg-[#1c2236] border-sky-400 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#343e5c] pb-3">
                    <div>
                      <div className="text-[11px] font-mono-num text-sky-300 uppercase">
                        SỰ KIỆN MÊ CUNG · {activeEvent.titleEn}
                      </div>
                      <h3 className="font-pixel text-sm sm:text-base text-white">
                        {activeEvent.titleVi}
                      </h3>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        playClick();
                        setShowEventHintVi((v) => !v);
                      }}
                      className="pixel-btn inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#121624] border-[#43507a] text-sky-200 text-xs font-bold cursor-pointer"
                    >
                      {showEventHintVi ? (
                        <Eye className="w-3.5 h-3.5 text-emerald-300" />
                      ) : (
                        <EyeOff className="w-3.5 h-3.5 text-slate-400" />
                      )}
                      <span>
                        {showEventHintVi ? 'Ẩn gợi ý VI' : 'Hiện gợi ý VI'}
                      </span>
                    </button>
                  </div>

                  <div className="p-4 bg-[#121624] border-2 border-sky-400/50 space-y-2.5">
                    <p className="text-sm sm:text-base text-white leading-relaxed font-medium">
                      &ldquo;{activeEvent.storyEn}&rdquo;
                    </p>
                    {showEventHintVi && (
                      <p className="text-xs text-slate-300 italic border-t border-[#2c3654] pt-2">
                        Gợi ý: {activeEvent.hintVi}
                      </p>
                    )}
                  </div>

                  <div className="space-y-2.5">
                    {onOpenLabyrinthCloze && (
                      <button
                        type="button"
                        data-testid="labyrinth-open-cloze-event"
                        onClick={() => {
                          playClick();
                          const seed =
                            run.seed + run.floor * 31 + run.clearedRoomsCount * 17;
                          onOpenLabyrinthCloze(seed, () => {
                            const healAmt = Math.max(
                              1,
                              Math.round(effectiveMaxHp * 0.15)
                            );
                            const updated: LabyrinthRunState = {
                              ...run,
                              currentHp: Math.min(
                                effectiveMaxHp,
                                run.currentHp + healAmt
                              ),
                              labyrinthGold: run.labyrinthGold + 35,
                            };
                            const completed = run.currentNodeId
                              ? markLabyrinthNodeCompleted(updated, run.currentNodeId)
                              : updated;
                            setRoomFeedback(
                              `🔍 Giải mã cổ thư thành công! +${healAmt} HP & +35 Vàng Mê Cung.`
                            );
                            onUpdateRun(completed);
                          });
                        }}
                        className="w-full text-left p-3.5 bg-gradient-to-r from-[#1f2014] to-[#17232c] hover:border-amber-300 border-2 border-amber-400/80 transition-colors cursor-pointer space-y-1"
                      >
                        <div className="text-sm font-bold text-amber-300">
                          🔍 Giải Mã Cổ Thư Mê Cung (Cloze Khóa Bộ Ba)
                        </div>
                        <div className="text-xs text-slate-200">
                          Khóa đúng cả 3 ô trống để hồi +15% HP, nhận +35 Vàng Mê Cung &amp; vượt phòng Sự Kiện!
                        </div>
                      </button>
                    )}
                    {activeEvent.choices.map((ch) => {
                      const needGold =
                        ch.goldDelta && ch.goldDelta < 0
                          ? Math.abs(ch.goldDelta)
                          : 0;
                      const cannotAfford = needGold > run.labyrinthGold;
                      return (
                        <button
                          key={ch.id}
                          type="button"
                          disabled={cannotAfford}
                          onClick={() => handleEventChoice(ch.id)}
                          className="w-full text-left p-3.5 bg-[#121624] hover:bg-[#232b45] border-2 border-[#3a4569] hover:border-amber-400 transition-colors cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed space-y-1"
                        >
                          <div className="text-sm font-bold text-white">
                            ▸ {ch.labelEn}
                          </div>
                          <div className="text-xs text-amber-200">
                            {ch.labelVi}
                            {cannotAfford && (
                              <span className="ml-2 text-rose-400 font-bold">
                                (Thiếu Vàng Mê Cung)
                              </span>
                            )}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* SUBVIEW 3: CAMPFIRE ROOM */}
              {activeRoomMode === 'campfire' && (
                <div className="pixel-panel p-5 bg-[#1c2236] border-orange-400 space-y-4">
                  <div className="space-y-1 border-b border-[#343e5c] pb-3">
                    <div className="flex items-center gap-2 font-pixel text-sm sm:text-base text-orange-300">
                      <Flame className="w-5 h-5" />
                      <span>LỬA TRẠI CỔ NGỮ (CHỌN 1 HÀNH ĐỘNG)</span>
                    </div>
                    <p className="text-xs text-slate-300">
                      Ngọn lửa ấm áp giữa Mê Cung giúp bạn phục hồi sinh lực, rèn Di Vật lên +1 hoặc thanh tẩy 1 Lời Nguyền.
                    </p>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    {/* Rest */}
                    <button
                      type="button"
                      onClick={() => handleCampfirePick('rest')}
                      className="pixel-panel p-4 text-left bg-[#121624] hover:bg-emerald-950/35 border-2 border-emerald-400/75 flex flex-col justify-between gap-3 cursor-pointer"
                    >
                      <div className="space-y-2">
                        <Heart className="w-6 h-6 text-emerald-400" />
                        <h4 className="font-pixel text-xs sm:text-sm text-emerald-300">
                          Nghỉ Ngơi (+40% HP)
                        </h4>
                        <p className="text-xs text-slate-300">
                          Hồi ngay{' '}
                          <strong className="font-mono-num text-emerald-300">
                            +{Math.max(1, Math.round(effectiveMaxHp * 0.4))} HP
                          </strong>{' '}
                          (tối đa {effectiveMaxHp} HP).
                        </p>
                      </div>
                      <span className="text-xs font-bold text-emerald-300">
                        Chọn Nghỉ Ngơi →
                      </span>
                    </button>

                    {/* Upgrade Relic */}
                    <button
                      type="button"
                      disabled={run.relics.every((r) => r.upgraded)}
                      onClick={() => {
                        playClick();
                        setCampfirePurifyPickerOpen(false);
                        setCampfireUpgradePickerOpen((v) => !v);
                      }}
                      className="pixel-panel p-4 text-left bg-[#121624] hover:bg-amber-950/35 border-2 border-amber-400/75 flex flex-col justify-between gap-3 cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
                    >
                      <div className="space-y-2">
                        <Sparkles className="w-6 h-6 text-amber-400" />
                        <h4 className="font-pixel text-xs sm:text-sm text-amber-300">
                          Rèn Di Vật (+1)
                        </h4>
                        <p className="text-xs text-slate-300">
                          Chọn 1 Di Vật chưa nâng cấp để rèn lên bậc <strong className="text-yellow-300">+1</strong> tăng mạnh hiệu lực.
                        </p>
                      </div>
                      <span className="text-xs font-bold text-amber-300">
                        {run.relics.some((r) => !r.upgraded)
                          ? 'Chọn Di Vật để rèn →'
                          : 'Chưa có Di Vật có thể nâng'}
                      </span>
                    </button>

                    {/* Purify Curse */}
                    <button
                      type="button"
                      disabled={run.curses.length === 0}
                      onClick={() => {
                        playClick();
                        setCampfireUpgradePickerOpen(false);
                        if (run.curses.length === 1) {
                          handleCampfirePick('purify', run.curses[0]);
                        } else {
                          setCampfirePurifyPickerOpen((v) => !v);
                        }
                      }}
                      className="pixel-panel p-4 text-left bg-[#121624] hover:bg-sky-950/35 border-2 border-sky-400/75 flex flex-col justify-between gap-3 cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
                    >
                      <div className="space-y-2">
                        <Shield className="w-6 h-6 text-sky-400" />
                        <h4 className="font-pixel text-xs sm:text-sm text-sky-300">
                          Thanh Tẩy Lời Nguyền
                        </h4>
                        <p className="text-xs text-slate-300">
                          Xóa vĩnh viễn 1 Lời Nguyền đang cản trở bạn trong lượt chạy này.
                        </p>
                      </div>
                      <span className="text-xs font-bold text-sky-300">
                        {run.curses.length > 0
                          ? `Gỡ 1/${run.curses.length} Lời Nguyền →`
                          : 'Không có Lời Nguyền nào'}
                      </span>
                    </button>
                  </div>

                  {/* Upgrade Relic Sub-picker */}
                  {campfireUpgradePickerOpen && (
                    <div className="p-4 bg-[#121624] border border-amber-400/60 space-y-3">
                      <div className="text-xs font-bold text-amber-300">
                        Chọn Di Vật muốn rèn lên +1:
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        {run.relics
                          .filter((r) => !r.upgraded)
                          .map((owned) => {
                            const def = getLabyrinthRelicById(owned.id);
                            if (!def) return null;
                            return (
                              <button
                                key={owned.id}
                                type="button"
                                onClick={() =>
                                  handleCampfirePick('upgrade', owned.id)
                                }
                                className="p-3 bg-[#1c2236] hover:bg-[#262e47] border border-amber-400/70 text-left space-y-1 cursor-pointer"
                              >
                                <div className="text-xs font-bold text-white">
                                  {def.icon} {def.nameVi} →{' '}
                                  <span className="text-yellow-300">+1</span>
                                </div>
                                <div className="text-[11px] text-slate-400 line-through">
                                  {def.descriptionVi}
                                </div>
                                <div className="text-[11px] text-emerald-300 font-semibold">
                                  {def.upgradedDescriptionVi}
                                </div>
                              </button>
                            );
                          })}
                      </div>
                    </div>
                  )}

                  {/* Purify Curse Sub-picker */}
                  {campfirePurifyPickerOpen && run.curses.length > 1 && (
                    <div className="p-4 bg-[#121624] border border-sky-400/60 space-y-3">
                      <div className="text-xs font-bold text-sky-300">
                        Chọn Lời Nguyền muốn thanh tẩy:
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        {run.curses.map((curseId, idx) => {
                          const curse = getLabyrinthCurseById(curseId);
                          if (!curse) return null;
                          return (
                            <button
                              key={`${curseId}_${idx}`}
                              type="button"
                              onClick={() =>
                                handleCampfirePick('purify', curseId)
                              }
                              className="p-3 bg-rose-950/40 hover:bg-rose-950/70 border border-rose-400/70 text-left space-y-1 cursor-pointer"
                            >
                              <div className="text-xs font-bold text-rose-200">
                                {curse.icon} {curse.nameVi}
                              </div>
                              <div className="text-[11px] text-slate-300">
                                {curse.descriptionVi}
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* SUBVIEW 4: MERCHANT ROOM */}
              {activeRoomMode === 'merchant' && run.merchantOffers && (
                <div className="pixel-panel p-5 bg-[#1c2236] border-amber-400 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#343e5c] pb-3">
                    <div>
                      <div className="flex items-center gap-2 font-pixel text-sm sm:text-base text-amber-300">
                        <ShoppingBag className="w-5 h-5" />
                        <span>THƯƠNG NHÂN MÊ CUNG</span>
                      </div>
                      <p className="text-xs text-slate-300">
                        Dùng Vàng Mê Cung để mua Di Vật, Bình Máu hoặc Gỡ Lời Nguyền trước khi bước tiếp.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={handleLeaveMerchant}
                      className="pixel-btn px-4 py-2 bg-emerald-500 hover:bg-emerald-400 text-[#121624] text-xs font-bold cursor-pointer"
                    >
                      Rời Cửa Hàng &amp; Tiếp Tục →
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                    {run.merchantOffers.map((offer) => {
                      const relic = offer.relicId
                        ? getLabyrinthRelicById(offer.relicId)
                        : null;
                      const cantPurify =
                        offer.kind === 'purify' && run.curses.length === 0;
                      const cantAfford = run.labyrinthGold < offer.price;
                      return (
                        <div
                          key={offer.id}
                          className={`p-3.5 border-2 flex flex-col justify-between gap-3 ${
                            offer.purchased
                              ? 'bg-[#121624]/60 border-[#2c3654] opacity-55'
                              : 'bg-[#121624] border-amber-400/50'
                          }`}
                        >
                          <div className="space-y-1.5">
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-sm font-bold text-white">
                                {relic
                                  ? `${relic.icon} `
                                  : offer.kind === 'potion'
                                    ? '🧪 '
                                    : '✨ '}
                                {offer.nameVi}
                              </span>
                              <span className="font-mono-num text-xs font-bold px-2 py-0.5 bg-amber-950/70 border border-amber-400/60 text-amber-300">
                                {offer.price}V
                              </span>
                            </div>
                            <p className="text-xs text-slate-300 leading-relaxed">
                              {offer.descriptionVi}
                            </p>
                          </div>

                          <button
                            type="button"
                            disabled={offer.purchased || cantAfford || cantPurify}
                            onClick={() => handleBuyMerchant(offer.id)}
                            className="pixel-btn w-full py-2 px-3 bg-amber-500 hover:bg-amber-400 text-[#121624] text-xs font-bold cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                          >
                            {offer.purchased
                              ? 'Đã mua'
                              : cantPurify
                                ? 'Không có Lời Nguyền'
                                : cantAfford
                                  ? `Thiếu ${offer.price - run.labyrinthGold}V`
                                  : `Mua (${offer.price} Vàng Mê Cung)`}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* SUBVIEW 5: BRANCHING DAG MAP */}
              {activeRoomMode === 'map' && currentFloorMap && (
                <div className="pixel-panel p-4 sm:p-5 bg-[#161b2d] border-emerald-400/60 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <div className="font-pixel text-xs sm:text-sm text-emerald-300">
                        BẢN ĐỒ PHÂN NHÁNH · {FLOOR_TITLES[run.floor].nameVi}
                      </div>
                      <p className="text-xs text-slate-400">
                        Chọn 1 phòng phát sáng để tiến lên từ Hàng 1 đến Boss Tầng {run.floor}.
                      </p>
                    </div>
                    <span className="text-[11px] font-mono-num px-2.5 py-1 bg-[#121624] border border-emerald-400/50 text-emerald-300">
                      {selectableNodeIds.length} lối đi khả dụng
                    </span>
                  </div>

                  {/* Interactive SVG + Node Layer */}
                  <div className="relative w-full h-[470px] sm:h-[500px] bg-[#121624] border-2 border-[#2d3756] overflow-hidden">
                    {/* Subtle Row Labels */}
                    {[4, 3, 2, 1, 0].map((r) => {
                      const yPct = [88, 69, 50, 31, 12][r];
                      return (
                        <div
                          key={r}
                          style={{ top: `${yPct}%` }}
                          className="absolute left-2 -translate-y-1/2 text-[10px] font-mono-num text-slate-600 pointer-events-none select-none hidden sm:block"
                        >
                          {r === 4 ? 'BOSS' : `H.${r + 1}`}
                        </div>
                      );
                    })}

                    {/* SVG Edge Connections */}
                    <svg
                      viewBox="0 0 100 100"
                      preserveAspectRatio="none"
                      className="absolute inset-0 w-full h-full pointer-events-none"
                      aria-hidden="true"
                    >
                      {currentFloorMap.nodes.map((node) => {
                        const from = getNodeCoordPct(node);
                        return node.nextNodeIds.map((targetId) => {
                          const target = currentFloorMap.nodes.find(
                            (n) => n.id === targetId
                          );
                          if (!target) return null;
                          const to = getNodeCoordPct(target);
                          const isVisitedEdge =
                            node.completed && target.completed;
                          const isActiveChoiceEdge =
                            run.currentNodeId === node.id &&
                            selectableSet.has(target.id);

                          return (
                            <line
                              key={`${node.id}-${target.id}`}
                              x1={from.x}
                              y1={from.y}
                              x2={to.x}
                              y2={to.y}
                              stroke={
                                isVisitedEdge
                                  ? '#34d399'
                                  : isActiveChoiceEdge
                                    ? '#fbbf24'
                                    : '#334155'
                              }
                              strokeWidth={
                                isVisitedEdge || isActiveChoiceEdge ? '0.9' : '0.45'
                              }
                              strokeDasharray={
                                isActiveChoiceEdge ? '2 1.2' : undefined
                              }
                              strokeOpacity={
                                isVisitedEdge || isActiveChoiceEdge ? 0.95 : 0.6
                              }
                            />
                          );
                        });
                      })}
                    </svg>

                    {/* Nodes */}
                    {currentFloorMap.nodes.map((node) => {
                      const pos = getNodeCoordPct(node);
                      const meta = NODE_TYPE_META[node.type];
                      const Icon = meta.icon;
                      const isSelectable = selectableSet.has(node.id);
                      const isCurrent = run.currentNodeId === node.id;
                      const isCompleted = node.completed;
                      const activeRow = activeNode ? activeNode.row : -1;
                      const isSkipped =
                        !isCompleted &&
                        !isSelectable &&
                        node.row <= activeRow;
                      const isDagFocused = focusedDagNodeId === node.id;

                      return (
                        <button
                          key={node.id}
                          ref={(el) => {
                            dagNodeRefs.current.set(node.id, el);
                          }}
                          type="button"
                          disabled={!isSelectable}
                          data-dag-node-id={node.id}
                          data-force-focus={isDagFocused ? 'true' : undefined}
                          onFocus={() => setFocusedDagNodeId(node.id)}
                          onClick={() => handleSelectMapNode(node)}
                          style={{
                            left: `${pos.x}%`,
                            top: `${pos.y}%`,
                          }}
                          title={`${meta.labelVi} (Hàng ${node.row + 1})`}
                          className={`absolute -translate-x-1/2 -translate-y-1/2 w-[92px] sm:w-[122px] px-2 py-2 border-2 flex flex-col items-center justify-center gap-1 transition-all ${
                            isDagFocused ? 'lq-spatial-focused ' : ''
                          }${
                            isSelectable
                              ? 'bg-[#1c2838] border-emerald-400 shadow-[0_0_18px_rgba(52,211,153,0.45)] animate-pulse cursor-pointer hover:scale-105 hover:border-amber-300 z-20'
                              : isCompleted
                                ? 'bg-emerald-950/75 border-emerald-500/80 z-10 cursor-default'
                                : isSkipped
                                  ? 'bg-[#131726] border-[#262f49] opacity-35 cursor-not-allowed z-0'
                                  : `${meta.bgClass} ${meta.borderClass} opacity-80 cursor-not-allowed z-10`
                          }`}
                        >
                          <div className="flex items-center gap-1">
                            {isCompleted ? (
                              <Check className="w-4 h-4 text-emerald-300 shrink-0" />
                            ) : (
                              <span style={{ color: meta.color }}>
                                <Icon className="w-4 h-4 shrink-0" />
                              </span>
                            )}
                            <span
                              className="text-[11px] sm:text-xs font-bold truncate"
                              style={{
                                color: isCompleted ? '#6ee7b7' : meta.color,
                              }}
                            >
                              {meta.shortVi}
                            </span>
                          </div>
                          {isCurrent && (
                            <span className="text-[9px] font-mono-num px-1.5 bg-emerald-500 text-[#121624] font-bold leading-tight">
                              ĐANG ĐỨNG
                            </span>
                          )}
                          {isSelectable && !isCurrent && (
                            <span className="text-[9px] font-mono-num px-1.5 bg-amber-400 text-[#121624] font-bold leading-tight">
                              CHỌN
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
