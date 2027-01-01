import React, { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useVirtualizer } from '@tanstack/react-virtual';
import { useGamepadInterceptor } from '../context/SpatialNavProvider';
import {
  computeNextGridIndex,
  getRowIndexForItem,
  resolveGridColumnsForWidth,
  type GridNavDirection,
} from '../utils/virtualGridFocus';
import {
  ArrowRight,
  BookOpen,
  Check,
  Coins,
  Crown,
  FastForward,
  Gem,
  History,
  Layers,
  Lock,
  ScrollText,
  Shield,
  Sparkles,
  Star,
  Ticket,
  X,
} from 'lucide-react';
import { COMPANION_CATALOG } from '../data/gameData';
import {
  GACHA_CATALOG_300,
  GACHA_RARITY_META,
  GACHA_RARITY_ORDER,
  LEGENDARY_GACHA_ITEMS,
} from '../data/gachaCatalog300';
import {
  normalizeGearRarity,
  type CompanionId,
  type GachaRarity,
  type GearItem,
  type GearSlot,
  type HeroSaveState,
} from '../types/game';
import {
  ADVANCED_BASE_RATE,
  BASE_LEGENDARY_RATE,
  BASIC_BASE_RATE,
  computeEncyclopediaBonuses,
  DUPLICATE_SHARDS_REWARD,
  ENCYCLOPEDIA_MILESTONES,
  EPIC_BASE_RATE,
  executeGachaFusion,
  executeGachaPull,
  FUSABLE_RARITIES,
  FUSION_REQUIRED_COUNT,
  getFusionMaterialSummary,
  getLegendaryRate,
  HARD_PITY_MAX,
  INTERMEDIATE_BASE_RATE,
  normalizeDiscoveredItemIds,
  SINGLE_PULL_GOLD_COST,
  SOFT_PITY_START,
  SOFT_PITY_STEP,
  TEN_PULL_GOLD_COST,
  type GachaPullResultItem,
} from '../utils/gachaSystem';
import {
  playClick,
  playForgeSuccess,
  playGemSocket,
  playLevelUp,
} from '../utils/sfx8bit';
import { triggerHaptic } from '../utils/haptics';
import {
  evolveCompanion,
  getCompanionLevel,
  getCompanionLevelBadgeVi,
  getCompanionPassiveMultiplier,
  getCompanionUltimateConfig,
  getEvolutionCost,
  MAX_COMPANION_LEVEL,
} from '../utils/companionEvolution';
import { GachaCompanionSprite, GearPixelIcon } from './PixelSprites';
import { getItemAffix, type AffixOverrideStore } from '../utils/mechanicalAffixes';
import {
  getWeaponTypeElementLabelVi,
  isCrownOfLexiconiaItem,
} from '../utils/weaponVfxCatalog';
import { GACHA_RARITY_TOKENS } from '../utils/wcagDesignTokens';

const WeaponVfxPreview = lazy(() => import('./WeaponVfxPreview'));
const GachaBurstCanvas = lazy(() =>
  import('./WeaponVfxPreview').then((m) => ({ default: m.GachaBurstCanvas }))
);

export type GachaAltarTab = 'summon' | 'encyclopedia' | 'companions' | 'rates';

interface GachaAltarModalProps {
  hero: HeroSaveState;
  initialTab?: GachaAltarTab;
  onApplyGachaState: (nextState: HeroSaveState) => void;
  onEquipCompanion: (companionId: CompanionId | null) => void;
  affixOverrides?: AffixOverrideStore;
  onClose: () => void;
}

type PaymentPreference = 'auto' | 'gold';
type RarityFilter = 'all' | GachaRarity;
type SlotFilter = 'all' | GearSlot;

const RARITY_UI: Record<
  GachaRarity,
  {
    labelVi: string;
    hex: string;
    textClass: string;
    borderClass: string;
    bgClass: string;
    flashColor: string;
    glowClass: string;
  }
> = {
  basic: {
    labelVi: 'Sơ Cấp',
    hex: '#94a3b8',
    textClass: 'text-slate-300',
    borderClass: 'border-slate-400/70',
    bgClass: 'bg-slate-900/70',
    flashColor: 'rgba(148, 163, 184, 0.45)',
    glowClass: '',
  },
  intermediate: {
    labelVi: 'Trung Cấp',
    hex: '#10b981',
    textClass: 'text-emerald-300',
    borderClass: 'border-emerald-400/75',
    bgClass: 'bg-emerald-950/40',
    flashColor: 'rgba(16, 185, 129, 0.5)',
    glowClass: 'shadow-[0_0_14px_rgba(16,185,129,0.2)]',
  },
  advanced: {
    labelVi: 'Cao Cấp',
    hex: '#38bdf8',
    textClass: 'text-sky-300',
    borderClass: 'border-sky-400/80',
    bgClass: 'bg-sky-950/45',
    flashColor: 'rgba(56, 189, 248, 0.55)',
    glowClass: 'shadow-[0_0_16px_rgba(56,189,248,0.24)]',
  },
  epic: {
    labelVi: 'Sử Thi',
    hex: GACHA_RARITY_TOKENS.epic.hex,
    textClass: 'text-purple-300',
    borderClass: 'border-purple-400/85',
    bgClass: 'bg-purple-950/45',
    flashColor: 'rgba(192, 132, 252, 0.65)',
    glowClass: 'shadow-[0_0_18px_rgba(192,132,252,0.3)]',
  },
  legendary: {
    labelVi: 'Huyền Thoại',
    hex: '#f59e0b',
    textClass: 'text-amber-300',
    borderClass: 'border-amber-400',
    bgClass: 'bg-amber-950/50',
    flashColor: 'rgba(245, 158, 11, 0.85)',
    glowClass: 'shadow-[0_0_24px_rgba(245,158,11,0.45)]',
  },
};

const SLOT_LABELS: Record<GearSlot, string> = {
  weapon: 'Vũ khí',
  helm: 'Mũ',
  armor: 'Giáp',
  relic: 'Thánh vật',
};

function formatHistoryTime(ts: number): string {
  try {
    return new Date(ts).toLocaleString('vi-VN', {
      hour: '2-digit',
      minute: '2-digit',
      day: '2-digit',
      month: '2-digit',
    });
  } catch {
    return '';
  }
}

export const GachaAltarModal: React.FC<GachaAltarModalProps> = ({
  hero,
  initialTab = 'summon',
  onApplyGachaState,
  onEquipCompanion,
  affixOverrides,
  onClose,
}) => {
  const [activeTab, setActiveTab] = useState<GachaAltarTab>(initialTab);
  const [paymentPref, setPaymentPref] = useState<PaymentPreference>('auto');
  const [isAnimating, setIsAnimating] = useState(false);
  const [flashRarity, setFlashRarity] = useState<GachaRarity | null>(null);
  const [shakeLegendary, setShakeLegendary] = useState(false);
  const [lastResults, setLastResults] = useState<GachaPullResultItem[]>([]);
  const [lastHighestRarity, setLastHighestRarity] =
    useState<GachaRarity>('basic');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [fusionNotice, setFusionNotice] = useState<{
    item: GachaPullResultItem;
    sourceLabel: string;
  } | null>(null);
  const [evolutionNotice, setEvolutionNotice] = useState<string | null>(null);
  const [rarityFilter, setRarityFilter] = useState<RarityFilter>('all');
  const [slotFilter, setSlotFilter] = useState<SlotFilter>('all');
  const [onlyDiscovered, setOnlyDiscovered] = useState(false);
  const [previewWeapon, setPreviewWeapon] = useState<GearItem | null>(null);
  const [gachaBurstKey, setGachaBurstKey] = useState(0);
  const animTimerRef = useRef<number | null>(null);
  // Wave 41: Virtualized 300-item grid & Data-Driven Roving Focus
  const encScrollRef = useRef<HTMLDivElement | null>(null);
  const itemRefs = useRef<Map<number, HTMLDivElement | null>>(new Map());
  const pendingFocusIndexRef = useRef<number | null>(null);
  const [gridColumns, setGridColumns] = useState<number>(() =>
    typeof window !== 'undefined' ? resolveGridColumnsForWidth(window.innerWidth) : 4
  );
  const [focusedItemIndex, setFocusedItemIndex] = useState<number>(0);

  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);

  const tickets = hero.summonTickets ?? 0;
  const pityCount = hero.gachaPityCount ?? 0;
  const totalPulls = hero.gachaTotalPulls ?? 0;
  const ownedCompanions = hero.ownedCompanions ?? [];
  const equippedCompanion = hero.equippedCompanion ?? null;
  const history = hero.gachaHistory ?? [];

  const discoveredIds = useMemo(
    () => normalizeDiscoveredItemIds(hero.discoveredItemIds, hero.inventory),
    [hero.discoveredItemIds, hero.inventory]
  );
  const discoveredSet = useMemo(() => new Set(discoveredIds), [discoveredIds]);
  const encyclopediaSummary = useMemo(
    () => computeEncyclopediaBonuses(discoveredIds),
    [discoveredIds]
  );

  const fusionSummaries = useMemo(
    () => FUSABLE_RARITIES.map((tier) => getFusionMaterialSummary(hero, tier)),
    [hero]
  );
  const anyFusionReady = fusionSummaries.some((s) => s.canFuse);

  const discoveredByRarity = useMemo(() => {
    const counts: Record<GachaRarity, number> = {
      basic: 0,
      intermediate: 0,
      advanced: 0,
      epic: 0,
      legendary: 0,
    };
    for (const item of GACHA_CATALOG_300) {
      if (discoveredSet.has(item.id)) {
        counts[item.rarity] += 1;
      }
    }
    return counts;
  }, [discoveredSet]);

  const filteredCatalog = useMemo(() => {
    return GACHA_CATALOG_300.filter((item) => {
      if (rarityFilter !== 'all' && item.rarity !== rarityFilter) return false;
      if (slotFilter !== 'all' && item.slot !== slotFilter) return false;
      if (onlyDiscovered && !discoveredSet.has(item.id)) return false;
      return true;
    });
  }, [rarityFilter, slotFilter, onlyDiscovered, discoveredSet]);

  const totalRows = Math.ceil(filteredCatalog.length / Math.max(1, gridColumns));
  const rowVirtualizer = useVirtualizer({
    count: totalRows,
    getScrollElement: () => encScrollRef.current,
    estimateSize: () => 214,
    overscan: 3,
  });

  const virtualRows = rowVirtualizer.getVirtualItems();

  useEffect(() => {
    if (activeTab !== 'encyclopedia') return;
    const el = encScrollRef.current;
    if (!el) return;
    const updateCols = (width: number) => {
      if (width > 0) {
        setGridColumns(resolveGridColumnsForWidth(width));
      }
    };
    updateCols(el.clientWidth || (typeof window !== 'undefined' ? window.innerWidth : 900));
    if (typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (entry) updateCols(entry.contentRect.width);
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, [activeTab, filteredCatalog.length]);

  useEffect(() => {
    setFocusedItemIndex((prev) =>
      filteredCatalog.length === 0 ? 0 : Math.min(prev, filteredCatalog.length - 1)
    );
  }, [filteredCatalog.length]);

  // Apply DOM focus after virtualized row mounts (prevents dropped focus when scrolling to #300)
  useEffect(() => {
    if (activeTab !== 'encyclopedia') return;
    const targetIdx = pendingFocusIndexRef.current;
    if (targetIdx === null) return;
    const node = itemRefs.current.get(targetIdx);
    if (node) {
      node.focus({ preventScroll: true });
      pendingFocusIndexRef.current = null;
    }
  }, [activeTab, focusedItemIndex, virtualRows]);

  const moveGridFocus = useCallback(
    (direction: GridNavDirection) => {
      if (filteredCatalog.length === 0) return;
      const nextIdx = computeNextGridIndex({
        currentIndex: focusedItemIndex,
        totalItems: filteredCatalog.length,
        columns: gridColumns,
        direction,
      });
      setFocusedItemIndex(nextIdx);
      pendingFocusIndexRef.current = nextIdx;
      const nextRow = getRowIndexForItem(nextIdx, gridColumns);
      rowVirtualizer.scrollToIndex(nextRow, { align: 'auto' });
      const immediate = itemRefs.current.get(nextIdx);
      if (immediate) {
        requestAnimationFrame(() => {
          itemRefs.current.get(nextIdx)?.focus({ preventScroll: true });
          pendingFocusIndexRef.current = null;
        });
      }
    },
    [filteredCatalog.length, focusedItemIndex, gridColumns, rowVirtualizer]
  );

  useGamepadInterceptor(
    'gacha-virtual-grid',
    activeTab === 'encyclopedia' && filteredCatalog.length > 0 && !previewWeapon,
    (action) => {
      if (action === 'NAV_LEFT') {
        moveGridFocus('left');
        return true;
      }
      if (action === 'NAV_RIGHT') {
        moveGridFocus('right');
        return true;
      }
      if (action === 'NAV_UP') {
        moveGridFocus('up');
        return true;
      }
      if (action === 'NAV_DOWN') {
        moveGridFocus('down');
        return true;
      }
      if (action === 'OPTION_1' || action === 'CONFIRM') {
        const current = filteredCatalog[focusedItemIndex];
        if (current && (current.slot === 'weapon' || isCrownOfLexiconiaItem(current))) {
          playClick();
          setPreviewWeapon(current);
          return true;
        }
      }
      return false;
    }
  );

  const currentLegRate = getLegendaryRate(pityCount);
  const pityPercent = Math.min(
    100,
    Math.round((pityCount / HARD_PITY_MAX) * 100)
  );
  const isSoftPityActive = pityCount >= SOFT_PITY_START - 1;
  const pullsToHardPity = Math.max(1, HARD_PITY_MAX - pityCount);

  useEffect(() => {
    return () => {
      if (animTimerRef.current !== null) {
        window.clearTimeout(animTimerRef.current);
      }
    };
  }, []);

  const resolvePaymentMethod = (count: 1 | 10): 'ticket' | 'gold' => {
    if (paymentPref === 'gold') return 'gold';
    return tickets >= count ? 'ticket' : 'gold';
  };

  const canAfford = (count: 1 | 10): boolean => {
    const method = resolvePaymentMethod(count);
    if (method === 'ticket') return tickets >= count;
    return (
      hero.gold >= (count === 10 ? TEN_PULL_GOLD_COST : SINGLE_PULL_GOLD_COST)
    );
  };

  const finishAnimationNow = () => {
    if (animTimerRef.current !== null) {
      window.clearTimeout(animTimerRef.current);
      animTimerRef.current = null;
    }
    setIsAnimating(false);
    setFlashRarity(null);
    setShakeLegendary(false);
  };

  const triggerPullSfx = (rarity: GachaRarity) => {
    if (rarity === 'legendary') {
      playLevelUp();
      window.setTimeout(() => playForgeSuccess(), 220);
    } else if (rarity === 'epic') {
      playForgeSuccess();
    } else if (rarity === 'advanced' || rarity === 'intermediate') {
      playGemSocket();
    } else {
      playClick();
    }
  };

  const handlePull = (count: 1 | 10) => {
    if (isAnimating) return;
    setErrorMsg(null);
    setFusionNotice(null);

    const payment = resolvePaymentMethod(count);
    const outcome = executeGachaPull(hero, count, payment);

    if (!outcome.ok) {
      setErrorMsg(outcome.error ?? 'Không đủ tài nguyên để triệu hồi.');
      return;
    }

    onApplyGachaState(outcome.nextState);
    setLastResults(outcome.results);
    setLastHighestRarity(outcome.highestRarity);
    setFlashRarity(outcome.highestRarity);
    setIsAnimating(true);

    if (outcome.highestRarity === 'legendary') {
      setShakeLegendary(true);
    }
    if (
      outcome.highestRarity === 'legendary' ||
      outcome.highestRarity === 'epic'
    ) {
      setGachaBurstKey((k) => k + 1);
      triggerHaptic('gacha_epic', hero.hapticsEnabled ?? true);
    }

    triggerPullSfx(outcome.highestRarity);

    const animMs =
      outcome.highestRarity === 'legendary'
        ? 1450
        : outcome.highestRarity === 'epic'
          ? 1100
          : 550;

    if (animTimerRef.current !== null) {
      window.clearTimeout(animTimerRef.current);
    }
    animTimerRef.current = window.setTimeout(() => {
      setIsAnimating(false);
      setFlashRarity(null);
      setShakeLegendary(false);
      animTimerRef.current = null;
    }, animMs);
  };

  const handleFusion = (sourceRarity: GachaRarity) => {
    setErrorMsg(null);
    const outcome = executeGachaFusion(hero, sourceRarity);
    if (!outcome.ok || !outcome.resultItem) {
      setErrorMsg(outcome.error ?? 'Không đủ vật phẩm để Hợp Thành 5→1.');
      return;
    }

    onApplyGachaState(outcome.nextState);
    triggerPullSfx(outcome.resultItem.rarity);
    if (
      outcome.resultItem.rarity === 'epic' ||
      outcome.resultItem.rarity === 'legendary'
    ) {
      triggerHaptic('gacha_epic', hero.hapticsEnabled ?? true);
    }
    setFusionNotice({
      item: outcome.resultItem,
      sourceLabel: GACHA_RARITY_META[sourceRarity].labelVi,
    });
  };

  const handleEvolveCompanion = (companionId: CompanionId, nameVi: string) => {
    setErrorMsg(null);
    setEvolutionNotice(null);
    const outcome = evolveCompanion(hero, companionId);
    if (!outcome.ok) {
      setErrorMsg(outcome.error ?? 'Không thể tiến hóa Linh Thú lúc này.');
      return;
    }

    onApplyGachaState(outcome.nextState);
    if (outcome.newLevel >= MAX_COMPANION_LEVEL) {
      playLevelUp();
      window.setTimeout(() => playForgeSuccess(), 180);
    } else {
      playForgeSuccess();
    }
    const badge = getCompanionLevelBadgeVi(outcome.newLevel);
    setEvolutionNotice(
      `★ ${nameVi} đã tiến hóa lên ${badge}! Nội tại tăng lên ${Math.round(
        getCompanionPassiveMultiplier(outcome.newLevel) * 100
      )}%${
        outcome.newLevel >= MAX_COMPANION_LEVEL
          ? ' & giảm mốc Chiêu Cuối xuống 80 Nộ!'
          : '!'
      }`
    );
  };

  const singleMethod = resolvePaymentMethod(1);
  const tenMethod = resolvePaymentMethod(10);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="gacha-altar-title"
      className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-2 sm:p-4"
    >
      <div
        className={`pixel-panel relative w-full max-w-5xl max-h-[94vh] flex flex-col bg-[#121624] border-amber-400/70 overflow-hidden ${
          shakeLegendary ? 'animate-screen-shake-heavy' : ''
        }`}
      >
        {/* 8-bit Summon Flash Overlay */}
        {isAnimating && flashRarity && (
          <div
            className="absolute inset-0 z-30 flex flex-col items-center justify-center p-6 text-center backdrop-blur-[2px]"
            style={{
              background: `radial-gradient(circle at center, ${RARITY_UI[flashRarity].flashColor} 0%, rgba(18, 22, 36, 0.92) 72%)`,
            }}
          >
            <div className="animate-combo-pop space-y-4 max-w-md">
              {flashRarity === 'legendary' || flashRarity === 'epic' ? (
                <Suspense
                  fallback={
                    <div className="mx-auto w-20 h-20 border-2 border-amber-300 bg-[#1c2236] flex items-center justify-center shadow-[0_0_32px_rgba(251,191,36,0.65)]">
                      <Sparkles
                        className={`w-10 h-10 ${RARITY_UI[flashRarity].textClass} animate-spin`}
                      />
                    </div>
                  }
                >
                  <GachaBurstCanvas
                    rarity={flashRarity}
                    burstKey={gachaBurstKey}
                  />
                </Suspense>
              ) : (
                <div className="mx-auto w-20 h-20 border-2 border-amber-300 bg-[#1c2236] flex items-center justify-center shadow-[0_0_32px_rgba(251,191,36,0.65)]">
                  <Sparkles
                    className={`w-10 h-10 ${RARITY_UI[flashRarity].textClass} animate-spin`}
                  />
                </div>
              )}
              <div
                className={`font-pixel text-lg sm:text-2xl tracking-wider ${RARITY_UI[flashRarity].textClass}`}
              >
                {flashRarity === 'legendary'
                  ? '★ ÁNH SÁNG HUYỀN THOẠI! ★'
                  : flashRarity === 'epic'
                    ? '✦ SỬ THI GIÁNG LÂM! ✦'
                    : flashRarity === 'advanced'
                      ? '◆ CAO CẤP PHÁT SÁNG ◆'
                      : flashRarity === 'intermediate'
                        ? '◇ TRUNG CẤP HIỆN HÌNH ◇'
                        : 'ĐANG TRIỆU HỒI CỔ NGỮ...'}
              </div>
              <p className="text-xs sm:text-sm text-slate-200">
                Đài Triệu Hồi 300 Cổ Vật đang cộng hưởng...
              </p>
              <button
                type="button"
                onClick={() => {
                  playClick();
                  finishAnimationNow();
                }}
                className="pixel-btn inline-flex items-center gap-1.5 px-4 py-2 bg-[#1c2236] hover:bg-[#262e47] border-amber-400/70 text-amber-200 text-xs font-bold cursor-pointer"
              >
                <FastForward className="w-3.5 h-3.5" />
                <span>Bỏ qua hiệu ứng</span>
              </button>
            </div>
          </div>
        )}

        {/* Modal Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 sm:px-6 py-4 bg-[#1c2236] border-b-2 border-[#343e5c]">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 bg-amber-950/70 border-2 border-amber-400 flex items-center justify-center text-amber-300 shrink-0">
              <Sparkles className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2
                id="gacha-altar-title"
                className="font-pixel text-sm sm:text-lg text-amber-300 truncate"
              >
                Đài Triệu Hồi 300 Cổ Vật (Gacha)
              </h2>
              <p className="text-[11px] sm:text-xs text-slate-300 truncate">
                Kho 300 vật phẩm 5 bậc · Bách Khoa:{' '}
                <span className="font-mono-num text-emerald-300 font-bold">
                  {encyclopediaSummary.discoveredCount}/300
                </span>{' '}
                · Tổng quay:{' '}
                <span className="font-mono-num text-amber-300 font-bold">
                  {totalPulls}
                </span>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            <div className="flex flex-wrap items-center gap-2 text-xs font-mono-num bg-[#121624] border border-[#343e5c] px-2.5 py-1.5">
              <span className="inline-flex items-center gap-1 text-amber-300 font-bold">
                <Ticket className="w-3.5 h-3.5" />
                {tickets} Cuộn
              </span>
              <span className="text-slate-600">|</span>
              <span className="inline-flex items-center gap-1 text-yellow-400 font-bold">
                <Coins className="w-3.5 h-3.5" />
                {hero.gold.toLocaleString('vi-VN')}V
              </span>
              <span className="hidden sm:inline text-slate-600">|</span>
              <span className="hidden sm:inline-flex items-center gap-1 text-sky-300 font-bold">
                <Sparkles className="w-3.5 h-3.5" />
                {hero.runeShards} Mảnh
              </span>
            </div>

            <button
              type="button"
              onClick={() => {
                playClick();
                onClose();
              }}
              aria-label="Đóng Đài Triệu Hồi"
              className="p-2 bg-[#121624] hover:bg-[#262e47] border border-[#343e5c] text-slate-300 hover:text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Navigation Tabs (4 tabs) */}
        <div
          role="tablist"
          aria-label="Mục Đài Triệu Hồi"
          className="grid grid-cols-2 sm:grid-cols-4 gap-2 px-4 sm:px-6 py-3 bg-[#171c2e] border-b-2 border-[#343e5c]"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'summon'}
            onClick={() => {
              playClick();
              setActiveTab('summon');
            }}
            className={`pixel-btn py-2 px-2 sm:px-3 text-xs sm:text-sm font-bold flex items-center justify-center gap-1.5 cursor-pointer ${
              activeTab === 'summon'
                ? 'bg-amber-500 text-[#121624]'
                : 'bg-[#1c2236] border-[#343e5c] text-slate-300 hover:text-white'
            }`}
          >
            <Sparkles className="w-4 h-4 shrink-0" />
            <span className="truncate">Đài Triệu Hồi</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'encyclopedia'}
            onClick={() => {
              playClick();
              setActiveTab('encyclopedia');
            }}
            className={`pixel-btn relative py-2 px-2 sm:px-3 text-xs sm:text-sm font-bold flex items-center justify-center gap-1.5 cursor-pointer ${
              activeTab === 'encyclopedia'
                ? 'bg-emerald-500 text-[#121624]'
                : 'bg-[#1c2236] border-[#343e5c] text-slate-300 hover:text-white'
            }`}
          >
            <BookOpen className="w-4 h-4 shrink-0" />
            <span className="truncate">
              Bách Khoa ({encyclopediaSummary.discoveredCount}/300)
            </span>
            {anyFusionReady && (
              <span
                title="Đủ nguyên liệu Hợp Thành 5→1"
                className="w-2 h-2 rounded-full bg-amber-400 shrink-0"
              />
            )}
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'companions'}
            onClick={() => {
              playClick();
              setActiveTab('companions');
            }}
            className={`pixel-btn py-2 px-2 sm:px-3 text-xs sm:text-sm font-bold flex items-center justify-center gap-1.5 cursor-pointer ${
              activeTab === 'companions'
                ? 'bg-purple-500 text-white'
                : 'bg-[#1c2236] border-[#343e5c] text-slate-300 hover:text-white'
            }`}
          >
            <Crown className="w-4 h-4 shrink-0" />
            <span className="truncate">
              Linh Thú ({ownedCompanions.length}/{COMPANION_CATALOG.length})
            </span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'rates'}
            onClick={() => {
              playClick();
              setActiveTab('rates');
            }}
            className={`pixel-btn py-2 px-2 sm:px-3 text-xs sm:text-sm font-bold flex items-center justify-center gap-1.5 cursor-pointer ${
              activeTab === 'rates'
                ? 'bg-sky-500 text-[#121624]'
                : 'bg-[#1c2236] border-[#343e5c] text-slate-300 hover:text-white'
            }`}
          >
            <History className="w-4 h-4 shrink-0" />
            <span className="truncate">Tỉ Lệ &amp; Lịch Sử</span>
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-5">
          {/* TAB 1: ĐÀI TRIỆU HỒI */}
          {activeTab === 'summon' && (
            <>
              {/* Banner Showcase & Pity Meter */}
              <div className="pixel-panel p-4 sm:p-5 bg-gradient-to-br from-[#1c2236] via-[#1a1f36] to-[#261c2e] border-amber-400/75 space-y-4">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                  <div className="space-y-1.5">
                    <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 text-[11px] font-bold bg-amber-500/20 border border-amber-400/70 text-amber-300">
                      <Star className="w-3.5 h-3.5 fill-amber-300" />
                      <span>KHO 300 CỔ VẬT · 5 BẬC PHẨM CHẤT</span>
                    </div>
                    <h3 className="font-pixel text-base sm:text-xl text-white">
                      Triệu Hồi Thánh Khí Lexiconia
                    </h3>
                    <p className="text-xs sm:text-sm text-slate-300 max-w-2xl">
                      Sưu tầm đủ <strong className="text-emerald-300">300 vật phẩm</strong> để nhận chỉ số vĩnh viễn và săn 2 bảo vật{' '}
                      <strong className="text-amber-300">Huyền Thoại Độc Nhất</strong>:{' '}
                      <span className="text-amber-200">Thánh Kiếm Phá Ngữ</span> &amp;{' '}
                      <span className="text-amber-200">Vương Miện Toàn Tri</span>.
                    </p>
                  </div>

                  {/* Featured 2 Legendary Previews */}
                  <div className="flex items-center gap-2.5 shrink-0">
                    {LEGENDARY_GACHA_ITEMS.map((leg) => (
                      <div
                        key={leg.id}
                        className="p-2.5 bg-[#121624] border-2 border-amber-400/80 flex flex-col items-center text-center max-w-[140px]"
                      >
                        <GearPixelIcon
                          slot={leg.slot}
                          rarity="legendary"
                          size={40}
                        />
                        <span className="text-[10px] text-amber-300 font-bold mt-1 leading-tight line-clamp-2">
                          {leg.nameVi}
                        </span>
                        <span className="text-[9px] font-mono-num text-slate-400 mt-0.5">
                          ATK {leg.baseAtk} · HP {leg.baseHp}
                        </span>
                        <span className="text-[9px] text-sky-300 font-semibold mt-0.5">
                          {leg.slot === 'weapon'
                            ? getWeaponTypeElementLabelVi(leg)
                            : 'Vương Miện · Thánh Ngữ'}
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            playClick();
                            setPreviewWeapon(leg);
                          }}
                          className="mt-1.5 px-2 py-0.5 text-[10px] font-bold bg-[#1c2236] hover:bg-[#262e47] border border-amber-400/70 text-amber-200 cursor-pointer"
                        >
                          ⚔️ Thử Chiêu
                        </button>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Pity Progress Bar */}
                <div className="p-3.5 bg-[#121624] border border-amber-400/45 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono-num">
                    <span className="text-amber-300 font-bold">
                      Bảo Hiểm Pity: {pityCount} / {HARD_PITY_MAX} — Chắc chắn 1 trong 2 Huyền Thoại
                    </span>
                    <span className="text-slate-300">
                      Tỉ lệ Huyền Thoại lượt kế:{' '}
                      <strong
                        className={
                          isSoftPityActive ? 'text-amber-300' : 'text-emerald-300'
                        }
                      >
                        {(currentLegRate * 100).toFixed(1)}%
                      </strong>
                      {isSoftPityActive && (
                        <span className="ml-1.5 px-1.5 py-0.5 text-[10px] bg-amber-500/20 border border-amber-400/60 text-amber-200">
                          SOFT PITY!
                        </span>
                      )}
                    </span>
                  </div>
                  <div className="h-3 bg-[#1c2236] border border-[#343e5c] overflow-hidden">
                    <div
                      className="h-full bg-gradient-to-r from-emerald-400 via-sky-400 via-purple-400 to-amber-400 transition-all duration-300"
                      style={{ width: `${pityPercent}%` }}
                    />
                  </div>
                  <div className="flex flex-wrap justify-between gap-2 text-[11px] text-slate-400">
                    <span>
                      Soft Pity kích hoạt từ lượt {SOFT_PITY_START} (+
                      {(SOFT_PITY_STEP * 100).toFixed(1)}%/lượt)
                    </span>
                    <span>
                      Còn tối đa{' '}
                      <strong className="text-amber-300">{pullsToHardPity}</strong>{' '}
                      lượt chạm Hard Pity {HARD_PITY_MAX}
                    </span>
                  </div>
                </div>

                {/* Payment Preference & Pull Controls */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
                  <div className="flex items-center gap-2 text-xs">
                    <span className="text-slate-400">Thanh toán:</span>
                    <button
                      type="button"
                      onClick={() => {
                        playClick();
                        setPaymentPref('auto');
                      }}
                      className={`px-2.5 py-1 border font-semibold cursor-pointer ${
                        paymentPref === 'auto'
                          ? 'bg-amber-500/20 border-amber-400 text-amber-200'
                          : 'bg-[#121624] border-[#343e5c] text-slate-400 hover:text-white'
                      }`}
                    >
                      Ưu tiên Cuộn
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        playClick();
                        setPaymentPref('gold');
                      }}
                      className={`px-2.5 py-1 border font-semibold cursor-pointer ${
                        paymentPref === 'gold'
                          ? 'bg-yellow-500/20 border-yellow-400 text-yellow-200'
                          : 'bg-[#121624] border-[#343e5c] text-slate-400 hover:text-white'
                      }`}
                    >
                      Trả bằng Vàng
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 w-full sm:w-auto">
                    <button
                      type="button"
                      disabled={isAnimating || !canAfford(1)}
                      onClick={() => handlePull(1)}
                      className="pixel-btn px-5 py-3 bg-[#262e47] hover:bg-[#323d5e] border-sky-400/70 text-white text-xs sm:text-sm font-bold flex items-center justify-center gap-2 cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
                    >
                      <Sparkles className="w-4 h-4 text-sky-300 shrink-0" />
                      <span>Triệu Hồi x1</span>
                      <span className="font-mono-num text-[11px] px-1.5 py-0.5 bg-[#121624] border border-sky-400/50 text-sky-200">
                        {singleMethod === 'ticket'
                          ? '1 Cuộn'
                          : `${SINGLE_PULL_GOLD_COST}V`}
                      </span>
                    </button>

                    <button
                      type="button"
                      disabled={isAnimating || !canAfford(10)}
                      onClick={() => handlePull(10)}
                      className="pixel-btn px-5 py-3 bg-gradient-to-r from-amber-500 to-yellow-400 hover:from-amber-400 hover:to-yellow-300 border-amber-200 text-[#121624] text-xs sm:text-sm font-bold flex items-center justify-center gap-2 cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
                    >
                      <Crown className="w-4 h-4 shrink-0" />
                      <span>Triệu Hồi x10</span>
                      <span className="font-mono-num text-[11px] px-1.5 py-0.5 bg-[#121624]/85 text-amber-300">
                        {tenMethod === 'ticket'
                          ? '10 Cuộn'
                          : `${TEN_PULL_GOLD_COST.toLocaleString('vi-VN')}V`}
                      </span>
                    </button>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-400">
                  <span>
                    ★ Triệu Hồi x10 giảm 10% giá Vàng ({TEN_PULL_GOLD_COST.toLocaleString('vi-VN')}V) &amp;{' '}
                    <strong className="text-sky-300">
                      cam kết tối thiểu 1 món Cao Cấp (Advanced) trở lên
                    </strong>
                    !
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      playClick();
                      setActiveTab('encyclopedia');
                    }}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-[#121624] hover:bg-[#262e47] border border-emerald-400/60 text-emerald-300 font-bold cursor-pointer"
                  >
                    <Layers className="w-3.5 h-3.5" />
                    <span>Hợp Thành 5→1 &amp; Bách Khoa</span>
                  </button>
                </div>
              </div>

              {errorMsg && (
                <div
                  role="alert"
                  className="p-3 bg-rose-950/60 border-2 border-rose-500/70 text-rose-200 text-xs sm:text-sm font-semibold"
                >
                  {errorMsg}
                </div>
              )}

              {/* Pull Results Grid */}
              {lastResults.length > 0 && (
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h4 className="font-pixel text-xs sm:text-sm text-white flex items-center gap-2">
                      <span>Kết Quả Triệu Hồi ({lastResults.length} vật phẩm)</span>
                      <span
                        className={`px-2 py-0.5 text-[11px] border bg-[#1c2236] ${RARITY_UI[lastHighestRarity].borderClass} ${RARITY_UI[lastHighestRarity].textClass}`}
                      >
                        Cao nhất: {GACHA_RARITY_TOKENS[lastHighestRarity].shape}{' '}
                        {RARITY_UI[lastHighestRarity].labelVi}
                      </span>
                    </h4>
                  </div>

                  <div
                    className={`grid gap-3 ${
                      lastResults.length === 1
                        ? 'grid-cols-1 max-w-sm mx-auto'
                        : 'grid-cols-2 sm:grid-cols-3 md:grid-cols-5'
                    }`}
                  >
                    {lastResults.map((item) => {
                      const rStyle = RARITY_UI[item.rarity];
                      return (
                        <div
                          key={item.id}
                          className={`p-3 border-2 flex flex-col justify-between gap-2.5 transition-transform ${rStyle.borderClass} ${rStyle.bgClass} ${rStyle.glowClass}`}
                        >
                          <div className="flex items-center justify-between gap-1 text-[10px] font-bold">
                            <span style={{ color: rStyle.hex }}>
                              {GACHA_RARITY_TOKENS[item.rarity].shape} {rStyle.labelVi}
                            </span>
                            {item.isDuplicate ? (
                              <span className="px-1.5 py-0.5 bg-amber-950/80 border border-amber-400/60 text-amber-200 font-mono-num">
                                +1 Phôi · +{item.duplicateShards}M
                              </span>
                            ) : (
                              <span className="px-1.5 py-0.5 bg-emerald-950/80 border border-emerald-400/60 text-emerald-300">
                                MỚI
                              </span>
                            )}
                          </div>

                          <div className="flex flex-col items-center text-center gap-1.5 py-1">
                            <div className="w-12 h-12 bg-[#121624] border border-[#343e5c] flex items-center justify-center">
                              {item.rewardType === 'gear' && item.gear ? (
                                <GearPixelIcon
                                  slot={item.gear.slot}
                                  rarity={item.gear.rarity}
                                  size={38}
                                />
                              ) : item.rewardType === 'companion' &&
                                item.companion ? (
                                <GachaCompanionSprite
                                  companionId={item.companion.id}
                                  size={40}
                                />
                              ) : item.rewardType === 'gem' ? (
                                <Gem className="w-6 h-6 text-cyan-300" />
                              ) : item.rewardType === 'scrolls' ? (
                                <ScrollText className="w-6 h-6 text-emerald-300" />
                              ) : (
                                <Sparkles className="w-6 h-6 text-sky-300" />
                              )}
                            </div>

                            <div className="font-semibold text-xs text-white leading-snug">
                              {item.nameVi}
                            </div>
                            {item.gear && (
                              <div className="text-[10px] font-mono-num text-slate-300">
                                ATK {item.gear.baseAtk} · HP {item.gear.baseHp} · DEF{' '}
                                {item.gear.baseDef}
                              </div>
                            )}
                            <div className="text-[10px] text-slate-400 leading-tight line-clamp-2">
                              {item.subtitleVi}
                            </div>
                            {item.gear && (() => {
                              const mechAffix = getItemAffix(item.gear, affixOverrides);
                              return mechAffix ? (
                                <div
                                  title={mechAffix.shortDescVi}
                                  className="text-[9px] font-bold px-1.5 py-0.5 bg-[#121624] border inline-block"
                                  style={{
                                    color: mechAffix.accentColor,
                                    borderColor: `${mechAffix.accentColor}80`,
                                  }}
                                >
                                  {mechAffix.icon} {mechAffix.nameVi}
                                </div>
                              ) : null;
                            })()}
                          </div>

                          <div className="text-[10px] text-center text-slate-400 border-t border-white/10 pt-1.5 space-y-1">
                            <div>
                              {item.gear
                                ? item.gear.slot === 'weapon'
                                  ? getWeaponTypeElementLabelVi(item.gear)
                                  : SLOT_LABELS[item.gear.slot]
                                : 'Trang Bị'}
                            </div>
                            {item.gear &&
                              (item.gear.slot === 'weapon' ||
                                isCrownOfLexiconiaItem(item.gear)) && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    playClick();
                                    setPreviewWeapon(item.gear ?? null);
                                  }}
                                  className="w-full px-1.5 py-0.5 text-[10px] font-bold bg-[#1c2236] hover:bg-[#262e47] border border-amber-400/60 text-amber-200 cursor-pointer"
                                >
                                  ⚔️ Thử Chiêu
                                </button>
                              )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </>
          )}

          {/* TAB 2: BÁCH KHOA VẬT PHẨM (X/300) + HỢP THÀNH 5→1 */}
          {activeTab === 'encyclopedia' && (
            <div className="space-y-5">
              {/* Collection Progress & Permanent Milestones */}
              <div className="pixel-panel p-4 sm:p-5 bg-[#1c2236] border-emerald-400/60 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h3 className="font-pixel text-sm sm:text-base text-emerald-300">
                      Bách Khoa Vật Phẩm ({encyclopediaSummary.discoveredCount}/
                      {encyclopediaSummary.totalCount})
                    </h3>
                    <p className="text-xs text-slate-300 mt-0.5">
                      Mỗi vật phẩm mới mở khóa vĩnh viễn trong Bách Khoa — đạt mốc để cộng chỉ số toàn diện cho Hiệp sĩ!
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 text-xs font-mono-num bg-[#121624] border border-emerald-400/45 px-3 py-1.5">
                    <span className="text-rose-300 font-bold">
                      +{encyclopediaSummary.bonusAtk} ATK
                    </span>
                    <span className="text-slate-600">·</span>
                    <span className="text-emerald-300 font-bold">
                      +{encyclopediaSummary.bonusHp} HP
                    </span>
                    <span className="text-slate-600">·</span>
                    <span className="text-sky-300 font-bold">
                      +{encyclopediaSummary.bonusDef} DEF
                    </span>
                    {encyclopediaSummary.extraGoldPercent > 0 && (
                      <>
                        <span className="text-slate-600">·</span>
                        <span className="text-amber-300 font-bold">
                          +{Math.round(encyclopediaSummary.extraGoldPercent * 100)}% Vàng
                        </span>
                      </>
                    )}
                    {encyclopediaSummary.critRateBonus > 0 && (
                      <>
                        <span className="text-slate-600">·</span>
                        <span className="text-purple-300 font-bold">
                          +{Math.round(encyclopediaSummary.critRateBonus * 100)}% Crit
                        </span>
                      </>
                    )}
                  </div>
                </div>

                {/* Progress Bar */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs font-mono-num">
                    <span className="text-slate-300">
                      Tiến độ sưu tầm:{' '}
                      <strong className="text-emerald-300">
                        {encyclopediaSummary.progressPercent}%
                      </strong>
                    </span>
                    {encyclopediaSummary.nextMilestone ? (
                      <span className="text-slate-400">
                        Mốc tiếp theo:{' '}
                        <strong className="text-amber-300">
                          {encyclopediaSummary.nextMilestone.threshold}/300
                        </strong>{' '}
                        ({encyclopediaSummary.nextMilestone.descriptionVi})
                      </span>
                    ) : (
                      <span className="text-amber-300 font-bold">
                        ★ Đã chinh phục toàn bộ 300/300 Cổ Vật!
                      </span>
                    )}
                  </div>
                  <div className="h-3.5 bg-[#121624] border border-[#343e5c] overflow-hidden">
                    <div
                      className="h-full bg-gradient-to-r from-emerald-500 via-sky-400 to-amber-400 transition-all duration-300"
                      style={{ width: `${encyclopediaSummary.progressPercent}%` }}
                    />
                  </div>
                </div>

                {/* 5 Milestone Badges */}
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                  {ENCYCLOPEDIA_MILESTONES.map((m) => {
                    const unlocked =
                      encyclopediaSummary.discoveredCount >= m.threshold;
                    return (
                      <div
                        key={m.threshold}
                        className={`p-2.5 border text-[11px] space-y-1 ${
                          unlocked
                            ? 'bg-emerald-950/45 border-emerald-400/80 text-emerald-100'
                            : 'bg-[#121624] border-[#343e5c] text-slate-400'
                        }`}
                      >
                        <div className="flex items-center justify-between font-mono-num font-bold">
                          <span className={unlocked ? 'text-emerald-300' : 'text-slate-300'}>
                            {m.threshold} món
                          </span>
                          {unlocked ? (
                            <Check className="w-3.5 h-3.5 text-emerald-400" />
                          ) : (
                            <Lock className="w-3 h-3 text-slate-500" />
                          )}
                        </div>
                        <div className="text-[10px] leading-snug">
                          {m.descriptionVi}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Hợp Thành 5→1 Panel */}
              <div className="pixel-panel p-4 sm:p-5 bg-[#1c2236] border-purple-400/65 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Layers className="w-4 h-4 text-purple-300 shrink-0" />
                    <h3 className="font-pixel text-xs sm:text-sm text-purple-200">
                      Hợp Thành 5→1 (Đổi 5 món trùng/dư → 1 món bậc kế tiếp)
                    </h3>
                  </div>
                  <span className="text-[11px] text-slate-400">
                    Tối đa nâng lên bậc <strong className="text-purple-300">Sử Thi (Epic)</strong> · Không dùng đồ đang mặc
                  </span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  {fusionSummaries.map((summary) => {
                    const srcUi = RARITY_UI[summary.sourceRarity];
                    const dstUi = summary.targetRarity
                      ? RARITY_UI[summary.targetRarity]
                      : null;

                    return (
                      <div
                        key={summary.sourceRarity}
                        className="p-3 bg-[#121624] border border-[#343e5c] flex flex-col justify-between gap-3"
                      >
                        <div className="space-y-1.5">
                          <div className="flex items-center justify-between gap-2 text-xs font-bold">
                            <span className="inline-flex items-center gap-1.5">
                              <span style={{ color: srcUi.hex }}>
                                5 {srcUi.labelVi}
                              </span>
                              <ArrowRight className="w-3.5 h-3.5 text-slate-400" />
                              {dstUi && (
                                <span style={{ color: dstUi.hex }}>
                                  1 {dstUi.labelVi}
                                </span>
                              )}
                            </span>
                            <span
                              className={`font-mono-num px-1.5 py-0.5 text-[10px] border ${
                                summary.canFuse
                                  ? 'border-emerald-400 text-emerald-300 bg-emerald-950/50'
                                  : 'border-[#343e5c] text-slate-400 bg-[#1c2236]'
                              }`}
                            >
                              {summary.totalAvailable}/{FUSION_REQUIRED_COUNT}
                            </span>
                          </div>
                          <div className="text-[11px] text-slate-400 font-mono-num">
                            Phôi trùng: {summary.duplicateCount} · Dư trong túi:{' '}
                            {summary.surplusInventoryCount}
                          </div>
                        </div>

                        <button
                          type="button"
                          disabled={!summary.canFuse}
                          onClick={() => handleFusion(summary.sourceRarity)}
                          className="pixel-btn w-full py-2 px-3 bg-purple-600 hover:bg-purple-500 border-purple-300/70 text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                        >
                          <Layers className="w-3.5 h-3.5" />
                          <span>Hợp Thành 5→1</span>
                        </button>
                      </div>
                    );
                  })}
                </div>

                {errorMsg && (
                  <div
                    role="alert"
                    className="p-2.5 bg-rose-950/60 border border-rose-500/70 text-rose-200 text-xs font-semibold"
                  >
                    {errorMsg}
                  </div>
                )}

                {fusionNotice && (
                  <div
                    className={`p-3 border-2 flex flex-wrap items-center justify-between gap-3 ${RARITY_UI[fusionNotice.item.rarity].borderClass} ${RARITY_UI[fusionNotice.item.rarity].bgClass}`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      {fusionNotice.item.gear && (
                        <div className="w-11 h-11 bg-[#121624] border border-[#343e5c] flex items-center justify-center shrink-0">
                          <GearPixelIcon
                            slot={fusionNotice.item.gear.slot}
                            rarity={fusionNotice.item.gear.rarity}
                            size={34}
                          />
                        </div>
                      )}
                      <div className="min-w-0">
                        <div className="text-[11px] text-emerald-300 font-bold">
                          ★ Hợp Thành 5 {fusionNotice.sourceLabel} thành công!
                        </div>
                        <div className="text-sm font-bold text-white truncate">
                          {fusionNotice.item.nameVi}{' '}
                          <span
                            className="text-xs"
                            style={{ color: RARITY_UI[fusionNotice.item.rarity].hex }}
                          >
                            ({RARITY_UI[fusionNotice.item.rarity].labelVi})
                          </span>
                        </div>
                        <div className="text-[11px] text-slate-300">
                          {fusionNotice.item.subtitleVi}
                        </div>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setFusionNotice(null)}
                      className="px-2 py-1 text-xs bg-[#121624] border border-[#343e5c] text-slate-300 hover:text-white cursor-pointer"
                    >
                      Ẩn
                    </button>
                  </div>
                )}
              </div>

              {/* 5-Tier Rarity & Slot Filters */}
              <div className="space-y-2.5">
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      playClick();
                      setRarityFilter('all');
                    }}
                    className={`px-3 py-1.5 text-xs font-bold border cursor-pointer ${
                      rarityFilter === 'all'
                        ? 'bg-amber-500 text-[#121624] border-amber-300'
                        : 'bg-[#1c2236] border-[#343e5c] text-slate-300 hover:text-white'
                    }`}
                  >
                    Tất cả ({encyclopediaSummary.discoveredCount}/300)
                  </button>

                  {GACHA_RARITY_ORDER.map((rarity) => {
                    const meta = GACHA_RARITY_META[rarity];
                    const active = rarityFilter === rarity;
                    return (
                      <button
                        key={rarity}
                        type="button"
                        onClick={() => {
                          playClick();
                          setRarityFilter(rarity);
                        }}
                        style={
                          active
                            ? {
                                backgroundColor: meta.color,
                                borderColor: meta.color,
                                color: '#121624',
                              }
                            : { borderColor: `${meta.color}80`, color: meta.color }
                        }
                        className={`px-3 py-1.5 text-xs font-bold border cursor-pointer transition-colors ${
                          active ? '' : 'bg-[#1c2236] hover:bg-[#262e47]'
                        }`}
                      >
                        {GACHA_RARITY_TOKENS[rarity].shape} {meta.labelVi} ({discoveredByRarity[rarity]}/
                        {meta.targetCount})
                      </button>
                    );
                  })}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {(['all', 'weapon', 'helm', 'armor', 'relic'] as SlotFilter[]).map(
                      (slot) => (
                        <button
                          key={slot}
                          type="button"
                          onClick={() => {
                            playClick();
                            setSlotFilter(slot);
                          }}
                          className={`px-2.5 py-1 border font-semibold cursor-pointer ${
                            slotFilter === slot
                              ? 'bg-sky-500/20 border-sky-400 text-sky-200'
                              : 'bg-[#121624] border-[#343e5c] text-slate-400 hover:text-white'
                          }`}
                        >
                          {slot === 'all' ? 'Mọi loại' : SLOT_LABELS[slot]}
                        </button>
                      )
                    )}
                  </div>

                  <label className="inline-flex items-center gap-2 text-slate-300 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={onlyDiscovered}
                      onChange={(e) => setOnlyDiscovered(e.target.checked)}
                      className="accent-emerald-400 cursor-pointer"
                    />
                    <span>Chỉ hiện món đã mở khóa</span>
                  </label>
                </div>
              </div>

              {/* 300-Item Virtualized Encyclopedia Grid (@tanstack/react-virtual + Roving Focus) */}
              {filteredCatalog.length > 0 && (
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono-num text-slate-400">
                    <span>
                      Virtualized · {gridColumns} cols · {totalRows} rows (overscan 3)
                    </span>
                    <span
                      data-testid="gacha-grid-focus-status"
                      className="px-2 py-0.5 bg-[#121624] border border-amber-400/50 text-amber-200 font-bold"
                    >
                      #{String(filteredCatalog[focusedItemIndex]?.catalogIndex ?? 1).padStart(3, '0')} / {filteredCatalog.length}
                    </span>
                  </div>

                  <div
                    ref={encScrollRef}
                    role="grid"
                    aria-label="Bách Khoa 300 Cổ Vật"
                    data-testid="gacha-virtual-grid-container"
                    onKeyDown={(e) => {
                      if (e.key === 'ArrowLeft') {
                        e.preventDefault();
                        moveGridFocus('left');
                      } else if (e.key === 'ArrowRight') {
                        e.preventDefault();
                        moveGridFocus('right');
                      } else if (e.key === 'ArrowUp') {
                        e.preventDefault();
                        moveGridFocus('up');
                      } else if (e.key === 'ArrowDown') {
                        e.preventDefault();
                        moveGridFocus('down');
                      } else if (e.key === 'Home') {
                        e.preventDefault();
                        moveGridFocus('home');
                      } else if (e.key === 'End') {
                        e.preventDefault();
                        moveGridFocus('end');
                      } else if (e.key === 'Enter') {
                        const current = filteredCatalog[focusedItemIndex];
                        if (
                          current &&
                          (current.slot === 'weapon' || isCrownOfLexiconiaItem(current))
                        ) {
                          e.preventDefault();
                          playClick();
                          setPreviewWeapon(current);
                        }
                      }
                    }}
                    className="h-[460px] sm:h-[520px] overflow-y-auto overflow-x-hidden border-2 border-[#2c3654] bg-[#0e121f] p-2"
                  >
                    <div
                      style={{
                        height: `${rowVirtualizer.getTotalSize()}px`,
                        width: '100%',
                        position: 'relative',
                      }}
                    >
                      {virtualRows.map((virtualRow) => {
                        const rowStart = virtualRow.index * gridColumns;
                        const rowItems = filteredCatalog.slice(
                          rowStart,
                          rowStart + gridColumns
                        );
                        return (
                          <div
                            key={virtualRow.key}
                            data-index={virtualRow.index}
                            ref={rowVirtualizer.measureElement}
                            role="row"
                            style={{
                              position: 'absolute',
                              top: 0,
                              left: 0,
                              width: '100%',
                              transform: `translateY(${virtualRow.start}px)`,
                              gridTemplateColumns: `repeat(${gridColumns}, minmax(0, 1fr))`,
                            }}
                            className="grid gap-2.5 pb-2.5"
                          >
                            {rowItems.map((item, offset) => {
                              const globalIdx = rowStart + offset;
                              const isUnlocked = discoveredSet.has(item.id);
                              const isFocused = globalIdx === focusedItemIndex;
                              const ui = RARITY_UI[item.rarity];
                              return (
                                <div
                                  key={item.id}
                                  ref={(el) => {
                                    if (el) {
                                      itemRefs.current.set(globalIdx, el);
                                    } else {
                                      itemRefs.current.delete(globalIdx);
                                    }
                                  }}
                                  role="gridcell"
                                  tabIndex={isFocused ? 0 : -1}
                                  data-virtual-item="true"
                                  data-testid={`gacha-catalog-item-${item.catalogIndex}`}
                                  data-item-index={globalIdx}
                                  data-force-focus={isFocused ? 'true' : undefined}
                                  onFocus={() => setFocusedItemIndex(globalIdx)}
                                  onClick={() => setFocusedItemIndex(globalIdx)}
                                  style={{
                                    borderColor: isUnlocked ? ui.hex : '#2a324d',
                                  }}
                                  className={`p-2.5 border-2 flex flex-col justify-between gap-2 min-w-0 outline-none focus:outline-2 focus:outline-amber-400 ${
                                    isFocused ? 'lq-spatial-focused ' : ''
                                  }${
                                    isUnlocked
                                      ? `${ui.bgClass}`
                                      : 'bg-[#141826] opacity-75'
                                  }`}
                                >
                                  <div className="flex items-center justify-between gap-1 text-[10px] font-mono-num">
                                    <span className="text-slate-400">
                                      #{String(item.catalogIndex).padStart(3, '0')}
                                    </span>
                                    <span
                                      className="font-bold truncate"
                                      style={{ color: ui.hex }}
                                    >
                                      {GACHA_RARITY_TOKENS[item.rarity].shape} {ui.labelVi}
                                    </span>
                                  </div>

                                  <div className="flex items-center gap-2 min-w-0">
                                    <div
                                      className={`w-10 h-10 bg-[#121624] border border-[#343e5c] flex items-center justify-center shrink-0 ${
                                        isUnlocked ? '' : 'grayscale opacity-45'
                                      }`}
                                    >
                                      <GearPixelIcon
                                        slot={item.slot}
                                        rarity={item.rarity}
                                        size={32}
                                      />
                                    </div>
                                    <div className="min-w-0">
                                      <div className="text-xs font-bold text-white leading-tight line-clamp-2">
                                        {isUnlocked ? item.nameVi : '??? (Chưa mở khóa)'}
                                      </div>
                                      <div className="text-[10px] text-slate-400 truncate">
                                        {item.slot === 'weapon'
                                          ? getWeaponTypeElementLabelVi(item)
                                          : SLOT_LABELS[item.slot]}
                                      </div>
                                    </div>
                                  </div>

                                  <div className="text-[10px] font-mono-num text-slate-300 border-t border-white/10 pt-1.5 flex items-center justify-between gap-1">
                                    <span>ATK {item.baseAtk}</span>
                                    <span>HP {item.baseHp}</span>
                                    <span>DEF {item.baseDef}</span>
                                  </div>

                                  {isUnlocked && item.perkLabelVi && (
                                    <div className="text-[10px] text-slate-300 leading-tight line-clamp-2">
                                      {item.perkLabelVi}
                                    </div>
                                  )}
                                  {isUnlocked && (() => {
                                    const mechAffix = getItemAffix(item, affixOverrides);
                                    return mechAffix ? (
                                      <div
                                        title={mechAffix.shortDescVi}
                                        className="text-[9px] font-bold px-1.5 py-0.5 bg-[#121624] border inline-flex items-center gap-1 max-w-full"
                                        style={{
                                          color: mechAffix.accentColor,
                                          borderColor: `${mechAffix.accentColor}80`,
                                        }}
                                      >
                                        <span>{mechAffix.icon}</span>
                                        <span className="truncate">{mechAffix.nameVi}</span>
                                      </div>
                                    ) : null;
                                  })()}

                                  {(item.slot === 'weapon' ||
                                    isCrownOfLexiconiaItem(item)) && (
                                    <button
                                      type="button"
                                      tabIndex={-1}
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        playClick();
                                        setPreviewWeapon(item);
                                      }}
                                      className="w-full py-1 px-2 text-[10px] font-bold bg-[#1c2236] hover:bg-[#262e47] border border-amber-400/55 text-amber-200 cursor-pointer"
                                    >
                                      ⚔️ Thử Chiêu
                                    </button>
                                  )}
                                </div>
                              );
                            })}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>
              )}

              {filteredCatalog.length === 0 && (
                <div className="p-6 text-center bg-[#1c2236] border border-[#343e5c] text-xs sm:text-sm text-slate-400">
                  Không có vật phẩm nào khớp bộ lọc hiện tại.
                </div>
              )}
            </div>
          )}

          {/* TAB 3: LINH THÚ CỔ NGỮ */}
          {activeTab === 'companions' && (
            <div className="space-y-4">
              <div className="p-3.5 bg-[#1c2236] border border-purple-400/50 text-xs sm:text-sm text-slate-200 flex flex-wrap items-center justify-between gap-2">
                <span>
                  Chọn 1 <strong className="text-purple-300">Linh Thú Cổ Ngữ</strong> đã sở hữu để xuất trận, tiến hóa lên <strong className="text-amber-300">Tinh Anh (Lv.2)</strong> / <strong className="text-yellow-300">Thức Tỉnh (Lv.3)</strong> và kích hoạt Chiêu Cuối trong chiến đấu!
                </span>
                {equippedCompanion && (
                  <span className="font-mono-num text-xs px-2.5 py-1 bg-[#121624] border border-emerald-400/60 text-emerald-300 font-bold">
                    Đang xuất trận:{' '}
                    {
                      COMPANION_CATALOG.find((c) => c.id === equippedCompanion)
                        ?.nameVi
                    }{' '}
                    ({getCompanionLevelBadgeVi(Math.max(1, getCompanionLevel(hero, equippedCompanion)))})
                  </span>
                )}
              </div>

              {errorMsg && (
                <div
                  role="alert"
                  className="p-3 bg-rose-950/60 border-2 border-rose-500/70 text-rose-200 text-xs sm:text-sm font-semibold"
                >
                  {errorMsg}
                </div>
              )}

              {evolutionNotice && (
                <div
                  role="status"
                  className="p-3 bg-emerald-950/60 border-2 border-emerald-400 text-emerald-200 text-xs sm:text-sm font-bold flex items-center justify-between gap-2"
                >
                  <span>{evolutionNotice}</span>
                  <button
                    type="button"
                    onClick={() => setEvolutionNotice(null)}
                    className="px-2 py-0.5 text-xs bg-[#121624] border border-emerald-400/60 text-emerald-200 cursor-pointer"
                  >
                    Ẩn
                  </button>
                </div>
              )}

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {COMPANION_CATALOG.map((pet) => {
                  const isOwned = ownedCompanions.includes(pet.id);
                  const isEquipped = equippedCompanion === pet.id;
                  const normalizedRarity = normalizeGearRarity(pet.rarity);
                  const rStyle = RARITY_UI[normalizedRarity];
                  const petLevel = isOwned ? Math.max(1, getCompanionLevel(hero, pet.id)) : 1;
                  const levelBadge = getCompanionLevelBadgeVi(petLevel);
                  const passiveMult = getCompanionPassiveMultiplier(petLevel);
                  const evoCost = isOwned ? getEvolutionCost(petLevel) : null;
                  const ultimate = getCompanionUltimateConfig(pet.id, petLevel);
                  const canAffordEvo = Boolean(
                    evoCost &&
                      hero.gold >= evoCost.gold &&
                      hero.runeShards >= evoCost.runeShards
                  );

                  return (
                    <div
                      key={pet.id}
                      className={`pixel-panel p-4 flex flex-col justify-between gap-4 border-2 ${
                        isEquipped
                          ? 'border-emerald-400 bg-emerald-950/20 shadow-[0_0_20px_rgba(16,185,129,0.2)]'
                          : isOwned
                            ? `${rStyle.borderClass} bg-[#1c2236]`
                            : 'border-[#343e5c] bg-[#161b2c] opacity-85'
                      }`}
                    >
                      <div className="space-y-3">
                        <div className="flex items-start justify-between gap-3">
                          <div className="flex items-center gap-3">
                            <div
                              className={`w-16 h-16 bg-[#121624] border-2 flex items-center justify-center shrink-0 ${
                                isOwned ? rStyle.borderClass : 'border-[#343e5c]'
                              }`}
                            >
                              <div
                                className={
                                  isOwned
                                    ? 'animate-sprite-bob'
                                    : 'grayscale opacity-50'
                                }
                              >
                                <GachaCompanionSprite
                                  companionId={pet.id}
                                  size={52}
                                />
                              </div>
                            </div>
                            <div>
                              <div className="flex flex-wrap items-center gap-1.5">
                                <h3 className="font-pixel text-sm sm:text-base text-white">
                                  {pet.nameVi}
                                </h3>
                                <span
                                  className={`px-2 py-0.5 text-[10px] font-bold border bg-[#121624] ${rStyle.borderClass} ${rStyle.textClass}`}
                                >
                                  {GACHA_RARITY_TOKENS[normalizeGearRarity(pet.rarity)].shape} {rStyle.labelVi}
                                </span>
                                {isOwned && (
                                  <span
                                    className={`px-2 py-0.5 text-[10px] font-mono-num font-bold border ${
                                      petLevel >= 3
                                        ? 'bg-amber-500/20 border-amber-400 text-amber-200'
                                        : petLevel === 2
                                          ? 'bg-sky-500/20 border-sky-400 text-sky-200'
                                          : 'bg-[#121624] border-[#43507a] text-slate-200'
                                    }`}
                                  >
                                    {levelBadge}
                                  </span>
                                )}
                              </div>
                              <div className="text-xs text-slate-400">
                                {pet.titleEn}
                              </div>
                              <div className="mt-1 text-[11px] font-semibold">
                                {isOwned ? (
                                  <span className="text-emerald-300 inline-flex items-center gap-1">
                                    <Check className="w-3.5 h-3.5" />
                                    Đã sở hữu · Hệ số nội tại{' '}
                                    <strong className="font-mono-num text-amber-300">
                                      {passiveMult}x
                                    </strong>
                                  </span>
                                ) : (
                                  <span className="text-slate-400 inline-flex items-center gap-1">
                                    <Lock className="w-3 h-3" />
                                    Chưa mở khóa
                                  </span>
                                )}
                              </div>
                            </div>
                          </div>
                        </div>

                        <div className="p-3 bg-[#121624] border border-[#2c3654] space-y-1.5">
                          <div className="flex items-center justify-between gap-2 text-[11px] font-semibold text-amber-300">
                            <span className="inline-flex items-center gap-1.5">
                              <Shield className="w-3.5 h-3.5" />
                              <span>Nội tại đồng hành:</span>
                            </span>
                            {isOwned && petLevel > 1 && (
                              <span className="font-mono-num text-emerald-300">
                                +{Math.round((passiveMult - 1) * 100)}% hiệu lực
                              </span>
                            )}
                          </div>
                          <p className="text-xs sm:text-sm text-slate-200 leading-relaxed">
                            {pet.perkLabelVi}
                          </p>
                        </div>

                        {/* Chi tiết Chiêu Cuối */}
                        <div className="p-3 bg-[#121624] border border-amber-400/45 space-y-1.5">
                          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                            <span className="font-bold text-yellow-300 inline-flex items-center gap-1.5">
                              <Sparkles className="w-3.5 h-3.5" />
                              <span>Chiêu Cuối: {ultimate.nameVi}</span>
                            </span>
                            <span className="font-mono-num px-1.5 py-0.5 bg-amber-950/70 border border-amber-400/60 text-amber-200 font-bold">
                              {ultimate.rageCost} Nộ
                            </span>
                          </div>
                          <p className="text-xs text-slate-300 leading-relaxed">
                            {ultimate.descriptionVi}
                          </p>
                        </div>
                      </div>

                      <div className="space-y-2">
                        {/* Nút Tiến Hóa */}
                        {isOwned && (
                          evoCost ? (
                            <button
                              type="button"
                              disabled={!canAffordEvo}
                              onClick={() =>
                                handleEvolveCompanion(pet.id, pet.nameVi)
                              }
                              className="pixel-btn w-full py-2.5 px-3 bg-gradient-to-r from-amber-500 to-yellow-400 hover:from-amber-400 hover:to-yellow-300 border-amber-200 text-[#121624] text-xs font-bold flex flex-wrap items-center justify-center gap-1.5 cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
                            >
                              <Star className="w-3.5 h-3.5 shrink-0" />
                              <span>
                                Tiến Hóa → Lv.{evoCost.toLevel} ({evoCost.tierNameVi})
                              </span>
                              <span className="font-mono-num px-1.5 py-0.5 bg-[#121624]/85 text-amber-300 text-[10px]">
                                {evoCost.gold}V + {evoCost.runeShards} Mảnh
                              </span>
                            </button>
                          ) : (
                            <div className="w-full py-2 px-3 bg-amber-950/45 border border-amber-400/75 text-amber-200 text-xs font-bold text-center">
                              ★ Đã Thức Tỉnh Tối Đa (Lv.3 · 1.5x Nội Tại · 80 Nộ)
                            </div>
                          )
                        )}

                        {!isOwned ? (
                          <button
                            type="button"
                            onClick={() => {
                              playClick();
                              setActiveTab('summon');
                            }}
                            className="pixel-btn w-full py-2.5 bg-[#262e47] hover:bg-[#323d5e] border-[#4b5b87] text-amber-300 text-xs font-bold cursor-pointer"
                          >
                            Chưa mở khóa · Đi Triệu Hồi →
                          </button>
                        ) : isEquipped ? (
                          <button
                            type="button"
                            onClick={() => {
                              playClick();
                              onEquipCompanion(null);
                            }}
                            className="pixel-btn w-full py-2.5 bg-rose-950/70 hover:bg-rose-900/80 border-rose-400/70 text-rose-200 text-xs font-bold cursor-pointer"
                          >
                            Thu Hồi Linh Thú
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => {
                              playGemSocket();
                              onEquipCompanion(pet.id);
                            }}
                            className="pixel-btn w-full py-2.5 bg-emerald-500 hover:bg-emerald-400 text-[#121624] text-xs font-bold cursor-pointer"
                          >
                            Xuất Trận Cùng {pet.nameVi}
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* TAB 4: TỈ LỆ & LỊCH SỬ */}
          {activeTab === 'rates' && (
            <div className="space-y-5">
              {/* Transparent 5-Tier Drop Rates Table */}
              <div className="pixel-panel p-4 sm:p-5 bg-[#1c2236] space-y-4">
                <h3 className="font-pixel text-sm sm:text-base text-amber-300">
                  Bảng Tỉ Lệ 5 Bậc Minh Bạch &amp; Bảo Hiểm (Pity)
                </h3>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 text-xs">
                  {(
                    [
                      {
                        rarity: 'legendary' as GachaRarity,
                        rate: BASE_LEGENDARY_RATE,
                        desc: '2 món độc nhất: Thánh Kiếm Phá Ngữ & Vương Miện Toàn Tri (ATK 55–68).',
                      },
                      {
                        rarity: 'epic' as GachaRarity,
                        rate: EPIC_BASE_RATE,
                        desc: '20 vật phẩm Sử Thi mang nội tại chiến đấu mạnh (ATK 30–42).',
                      },
                      {
                        rarity: 'advanced' as GachaRarity,
                        rate: ADVANCED_BASE_RATE,
                        desc: '50 vật phẩm Cao Cấp tinh luyện (ATK 19–28, HP 45–68).',
                      },
                      {
                        rarity: 'intermediate' as GachaRarity,
                        rate: INTERMEDIATE_BASE_RATE,
                        desc: '70 vật phẩm Trung Cấp cân bằng (ATK 11–18, HP 25–42).',
                      },
                      {
                        rarity: 'basic' as GachaRarity,
                        rate: BASIC_BASE_RATE,
                        desc: '158 vật phẩm Sơ Cấp khởi đầu (ATK 4–10, dùng Hợp Thành 5→1).',
                      },
                    ] as const
                  ).map((row) => {
                    const ui = RARITY_UI[row.rarity];
                    return (
                      <div
                        key={row.rarity}
                        style={{ borderColor: ui.hex }}
                        className="p-3 bg-[#121624] border-2 space-y-1.5"
                      >
                        <div
                          className="flex items-center justify-between font-bold"
                          style={{ color: ui.hex }}
                        >
                          <span>{ui.labelVi}</span>
                          <span className="font-mono-num">
                            {(row.rate * 100).toFixed(1)}%
                          </span>
                        </div>
                        <p className="text-slate-300 leading-relaxed text-[11px]">
                          {row.desc}
                        </p>
                      </div>
                    );
                  })}
                </div>

                <ul className="text-xs text-slate-300 space-y-1.5 list-disc pl-5">
                  <li>
                    <strong className="text-amber-300">Soft Pity:</strong> Từ lượt thứ{' '}
                    <span className="font-mono-num">{SOFT_PITY_START}</span> không ra Huyền Thoại, tỉ lệ Huyền Thoại tăng thêm{' '}
                    <span className="font-mono-num">
                      +{(SOFT_PITY_STEP * 100).toFixed(1)}%
                    </span>{' '}
                    mỗi lượt.
                  </li>
                  <li>
                    <strong className="text-amber-300">Hard Pity:</strong> Chạm mốc{' '}
                    <span className="font-mono-num">{HARD_PITY_MAX}</span> lượt chắc chắn{' '}
                    <span className="font-mono-num">100%</span> nổ 1 trong 2 bảo vật Huyền Thoại và reset bộ đếm về 0.
                  </li>
                  <li>
                    <strong className="text-sky-300">Bảo hiểm x10:</strong> Khi Triệu Hồi x10, nếu 9 lượt đầu chỉ ra Sơ Cấp/Trung Cấp thì lượt thứ 10 chắc chắn tối thiểu bậc{' '}
                    <strong>Cao Cấp (Advanced)</strong>.
                  </li>
                  <li>
                    <strong className="text-purple-300">Hợp Thành 5→1 &amp; Chống trùng:</strong>{' '}
                    Vật phẩm trùng tích lũy thành <strong>Phôi Hợp Thành</strong> để nâng bậc (tối đa lên Sử Thi) và tặng thêm Mảnh Cổ Ngữ (Sơ Cấp{' '}
                    +{DUPLICATE_SHARDS_REWARD.basic} / Trung Cấp +
                    {DUPLICATE_SHARDS_REWARD.intermediate} / Cao Cấp +
                    {DUPLICATE_SHARDS_REWARD.advanced} / Sử Thi +
                    {DUPLICATE_SHARDS_REWARD.epic} / Huyền Thoại +
                    {DUPLICATE_SHARDS_REWARD.legendary}).
                  </li>
                </ul>
              </div>

              {/* 50 Recent Pulls History */}
              <div className="pixel-panel p-4 sm:p-5 bg-[#1c2236] space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-pixel text-sm sm:text-base text-white">
                    Lịch Sử Triệu Hồi (50 lượt gần nhất)
                  </h3>
                  <span className="text-xs font-mono-num text-slate-400">
                    Đang lưu: {history.length}/50
                  </span>
                </div>

                {history.length === 0 ? (
                  <div className="p-6 text-center bg-[#121624] border border-[#343e5c] text-xs sm:text-sm text-slate-400">
                    Chưa có lịch sử triệu hồi. Hãy thử vận may tại tab Đài Triệu Hồi!
                  </div>
                ) : (
                  <div className="max-h-72 overflow-y-auto divide-y divide-[#2c3654] bg-[#121624] border border-[#343e5c]">
                    {history.map((entry) => {
                      const normalized = normalizeGearRarity(entry.rarity);
                      const rStyle = RARITY_UI[normalized];
                      return (
                        <div
                          key={entry.id}
                          className="px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs"
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <span
                              style={{
                                borderColor: rStyle.hex,
                                color: rStyle.hex,
                              }}
                              className="px-1.5 py-0.5 text-[10px] font-bold border shrink-0"
                            >
                              {GACHA_RARITY_TOKENS[normalized].shape} {rStyle.labelVi}
                            </span>
                            <span className="font-semibold text-white truncate">
                              {entry.nameVi}
                            </span>
                            {entry.isDuplicate && (
                              <span className="text-[10px] font-mono-num text-amber-300 shrink-0">
                                (+1 Phôi · +{entry.duplicateShards ?? 0} Mảnh)
                              </span>
                            )}
                          </div>
                          <span className="text-[11px] font-mono-num text-slate-400 shrink-0">
                            {formatHistoryTime(entry.timestamp)}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>

      {previewWeapon && (
        <Suspense fallback={null}>
          <WeaponVfxPreview
            weapon={previewWeapon}
            hero={hero}
            onClose={() => setPreviewWeapon(null)}
          />
        </Suspense>
      )}
    </div>
  );
};
