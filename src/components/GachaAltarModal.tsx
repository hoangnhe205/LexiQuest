import React, { useEffect, useRef, useState } from 'react';
import {
  Check,
  Coins,
  Crown,
  FastForward,
  Gem,
  History,
  Lock,
  ScrollText,
  Shield,
  Sparkles,
  Star,
  Ticket,
  X,
} from 'lucide-react';
import { COMPANION_CATALOG, GEAR_CATALOG } from '../data/gameData';
import type { CompanionId, GearRarity, HeroSaveState } from '../types/game';
import {
  BASE_LEGENDARY_RATE,
  DUPLICATE_SHARDS_REWARD,
  EPIC_BASE_RATE,
  executeGachaPull,
  getLegendaryRate,
  HARD_PITY_MAX,
  RARE_BASE_RATE,
  SINGLE_PULL_GOLD_COST,
  SOFT_PITY_START,
  TEN_PULL_GOLD_COST,
  type GachaPullResultItem,
} from '../utils/gachaSystem';
import {
  playClick,
  playForgeSuccess,
  playGemSocket,
  playLevelUp,
} from '../utils/sfx8bit';
import { GachaCompanionSprite, GearPixelIcon } from './PixelSprites';

interface GachaAltarModalProps {
  hero: HeroSaveState;
  onApplyGachaState: (nextState: HeroSaveState) => void;
  onEquipCompanion: (companionId: CompanionId | null) => void;
  onClose: () => void;
}

type AltarTab = 'summon' | 'companions' | 'rates';
type PaymentPreference = 'auto' | 'gold';

const RARITY_UI: Record<
  GearRarity,
  {
    labelVi: string;
    textClass: string;
    borderClass: string;
    bgClass: string;
    flashColor: string;
    glowClass: string;
  }
> = {
  common: {
    labelVi: 'Thường',
    textClass: 'text-slate-300',
    borderClass: 'border-slate-500/70',
    bgClass: 'bg-slate-900/70',
    flashColor: 'rgba(148, 163, 184, 0.45)',
    glowClass: '',
  },
  rare: {
    labelVi: 'Hiếm',
    textClass: 'text-sky-300',
    borderClass: 'border-sky-400/80',
    bgClass: 'bg-sky-950/45',
    flashColor: 'rgba(56, 189, 248, 0.55)',
    glowClass: 'shadow-[0_0_16px_rgba(56,189,248,0.22)]',
  },
  epic: {
    labelVi: 'Sử Thi',
    textClass: 'text-purple-300',
    borderClass: 'border-purple-400/85',
    bgClass: 'bg-purple-950/45',
    flashColor: 'rgba(192, 132, 252, 0.65)',
    glowClass: 'shadow-[0_0_18px_rgba(192,132,252,0.28)]',
  },
  legendary: {
    labelVi: 'Huyền Thoại',
    textClass: 'text-amber-300',
    borderClass: 'border-amber-400',
    bgClass: 'bg-amber-950/50',
    flashColor: 'rgba(251, 191, 36, 0.85)',
    glowClass: 'shadow-[0_0_24px_rgba(251,191,36,0.45)]',
  },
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
  onApplyGachaState,
  onEquipCompanion,
  onClose,
}) => {
  const [activeTab, setActiveTab] = useState<AltarTab>('summon');
  const [paymentPref, setPaymentPref] = useState<PaymentPreference>('auto');
  const [isAnimating, setIsAnimating] = useState(false);
  const [flashRarity, setFlashRarity] = useState<GearRarity | null>(null);
  const [shakeLegendary, setShakeLegendary] = useState(false);
  const [lastResults, setLastResults] = useState<GachaPullResultItem[]>([]);
  const [lastHighestRarity, setLastHighestRarity] = useState<GearRarity>('common');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const animTimerRef = useRef<number | null>(null);

  const tickets = hero.summonTickets ?? 0;
  const pityCount = hero.gachaPityCount ?? 0;
  const totalPulls = hero.gachaTotalPulls ?? 0;
  const ownedCompanions = hero.ownedCompanions ?? [];
  const equippedCompanion = hero.equippedCompanion ?? null;
  const history = hero.gachaHistory ?? [];

  const currentLegRate = getLegendaryRate(pityCount);
  const pityPercent = Math.min(100, Math.round((pityCount / HARD_PITY_MAX) * 100));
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
    return hero.gold >= (count === 10 ? TEN_PULL_GOLD_COST : SINGLE_PULL_GOLD_COST);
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

  const triggerPullSfx = (rarity: GearRarity) => {
    if (rarity === 'legendary') {
      playLevelUp();
      window.setTimeout(() => playForgeSuccess(), 220);
    } else if (rarity === 'epic') {
      playForgeSuccess();
    } else if (rarity === 'rare') {
      playGemSocket();
    } else {
      playClick();
    }
  };

  const handlePull = (count: 1 | 10) => {
    if (isAnimating) return;
    setErrorMsg(null);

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

    triggerPullSfx(outcome.highestRarity);

    const animMs =
      outcome.highestRarity === 'legendary'
        ? 1100
        : outcome.highestRarity === 'epic'
          ? 800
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

  const legendaryGearPool = GEAR_CATALOG.filter((g) => g.rarity === 'legendary');
  const epicGearPool = GEAR_CATALOG.filter((g) => g.rarity === 'epic');
  const rareGearPool = GEAR_CATALOG.filter((g) => g.rarity === 'rare');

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
              <div className="mx-auto w-20 h-20 border-2 border-amber-300 bg-[#1c2236] flex items-center justify-center shadow-[0_0_32px_rgba(251,191,36,0.65)]">
                <Sparkles
                  className={`w-10 h-10 ${RARITY_UI[flashRarity].textClass} animate-spin`}
                />
              </div>
              <div
                className={`font-pixel text-lg sm:text-2xl tracking-wider ${RARITY_UI[flashRarity].textClass}`}
              >
                {flashRarity === 'legendary'
                  ? '★ ÁNH SÁNG HUYỀN THOẠI! ★'
                  : flashRarity === 'epic'
                    ? '✦ SỬ THI GIÁNG LÂM! ✦'
                    : flashRarity === 'rare'
                      ? '◆ CỔ NGỮ HIẾM PHÁT SÁNG ◆'
                      : 'ĐANG TRIỆU HỒI CỔ NGỮ...'}
              </div>
              <p className="text-xs sm:text-sm text-slate-200">
                Đài Triệu Hồi Cổ Ngữ đang cộng hưởng...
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
                Đài Triệu Hồi Cổ Ngữ (Gacha)
              </h2>
              <p className="text-[11px] sm:text-xs text-slate-300 truncate">
                Triệu hồi Trang Bị Thần Thoại &amp; Linh Thú Cổ Ngữ · Tổng đã quay:{' '}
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

        {/* Navigation Tabs */}
        <div
          role="tablist"
          aria-label="Mục Đài Triệu Hồi"
          className="grid grid-cols-3 gap-2 px-4 sm:px-6 py-3 bg-[#171c2e] border-b-2 border-[#343e5c]"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'summon'}
            onClick={() => {
              playClick();
              setActiveTab('summon');
            }}
            className={`pixel-btn py-2 px-2 sm:px-4 text-xs sm:text-sm font-bold flex items-center justify-center gap-1.5 cursor-pointer ${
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
            aria-selected={activeTab === 'companions'}
            onClick={() => {
              playClick();
              setActiveTab('companions');
            }}
            className={`pixel-btn py-2 px-2 sm:px-4 text-xs sm:text-sm font-bold flex items-center justify-center gap-1.5 cursor-pointer ${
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
            className={`pixel-btn py-2 px-2 sm:px-4 text-xs sm:text-sm font-bold flex items-center justify-center gap-1.5 cursor-pointer ${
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
                      <span>BANNER THẦN THOẠI · BỘ KHỞI NGUYÊN &amp; LINH THÚ</span>
                    </div>
                    <h3 className="font-pixel text-base sm:text-xl text-white">
                      Triệu Hồi Thần Khí &amp; Linh Thú Cổ Ngữ
                    </h3>
                    <p className="text-xs sm:text-sm text-slate-300 max-w-2xl">
                      Cơ hội nhận 4 món Trang Bị <strong className="text-amber-300">Huyền Thoại</strong> (Bộ Thần Thoại Khởi Nguyên) và 4 <strong className="text-purple-300">Linh Thú Cổ Ngữ</strong> mang nội tại chiến đấu mạnh mẽ.
                    </p>
                  </div>

                  {/* Featured Legendary Previews */}
                  <div className="flex items-center gap-2 shrink-0">
                    <div className="p-2 bg-[#121624] border border-amber-400/70 flex flex-col items-center">
                      <GachaCompanionSprite companionId="ink_drake" size={40} />
                      <span className="text-[10px] text-amber-300 font-semibold mt-1">
                        Tiểu Long Mực
                      </span>
                    </div>
                    <div className="p-2 bg-[#121624] border border-amber-400/70 flex flex-col items-center">
                      <GachaCompanionSprite companionId="chrono_owl" size={40} />
                      <span className="text-[10px] text-amber-300 font-semibold mt-1">
                        Cú Chronos
                      </span>
                    </div>
                    <div className="p-2 bg-[#121624] border border-amber-400/70 flex flex-col items-center">
                      <GearPixelIcon slot="weapon" rarity="legendary" size={40} />
                      <span className="text-[10px] text-amber-300 font-semibold mt-1">
                        Thần Kiếm
                      </span>
                    </div>
                  </div>
                </div>

                {/* Pity Progress Bar */}
                <div className="p-3.5 bg-[#121624] border border-amber-400/45 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono-num">
                    <span className="text-amber-300 font-bold">
                      Bảo Hiểm Pity: {pityCount} / {HARD_PITY_MAX} — Chắc chắn Huyền Thoại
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
                      className="h-full bg-gradient-to-r from-sky-400 via-purple-400 to-amber-400 transition-all duration-300"
                      style={{ width: `${pityPercent}%` }}
                    />
                  </div>
                  <div className="flex flex-wrap justify-between gap-2 text-[11px] text-slate-400">
                    <span>
                      Soft Pity kích hoạt từ lượt {SOFT_PITY_START} (+7.5%/lượt)
                    </span>
                    <span>
                      Còn tối đa <strong className="text-amber-300">{pullsToHardPity}</strong> lượt chạm mốc chắc chắn Huyền Thoại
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

                <p className="text-[11px] text-slate-400">
                  ★ Triệu Hồi x10 giảm 10% giá Vàng ({TEN_PULL_GOLD_COST.toLocaleString('vi-VN')}V) &amp; <strong className="text-sky-300">đảm bảo ít nhất 1 vật phẩm Hiếm trở lên</strong>!
                </p>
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
                        Cao nhất: {RARITY_UI[lastHighestRarity].labelVi}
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
                            <span className={rStyle.textClass}>
                              {rStyle.labelVi}
                            </span>
                            {item.isDuplicate ? (
                              <span className="px-1.5 py-0.5 bg-amber-950/80 border border-amber-400/60 text-amber-200 font-mono-num">
                                TÁCH +{item.duplicateShards} Mảnh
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
                            <div className="text-[10px] text-slate-300 leading-tight line-clamp-2">
                              {item.subtitleVi}
                            </div>
                          </div>

                          <div className="text-[10px] text-center text-slate-400 border-t border-white/10 pt-1.5">
                            {item.rewardType === 'companion'
                              ? 'Linh Thú Cổ Ngữ'
                              : item.rewardType === 'gear'
                                ? 'Trang Bị'
                                : item.rewardType === 'gem'
                                  ? 'Ngọc Khảm Lò Rèn'
                                  : 'Tài Nguyên'}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </>
          )}

          {/* TAB 2: LINH THÚ CỔ NGỮ */}
          {activeTab === 'companions' && (
            <div className="space-y-4">
              <div className="p-3.5 bg-[#1c2236] border border-purple-400/50 text-xs sm:text-sm text-slate-200 flex flex-wrap items-center justify-between gap-2">
                <span>
                  Chọn 1 <strong className="text-purple-300">Linh Thú Cổ Ngữ</strong> đã sở hữu để xuất trận cùng Hiệp sĩ. Nội tại được kích hoạt tự động trong mọi trận đấu!
                </span>
                {equippedCompanion && (
                  <span className="font-mono-num text-xs px-2.5 py-1 bg-[#121624] border border-emerald-400/60 text-emerald-300 font-bold">
                    Đang xuất trận:{' '}
                    {COMPANION_CATALOG.find((c) => c.id === equippedCompanion)?.nameVi}
                  </span>
                )}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {COMPANION_CATALOG.map((pet) => {
                  const isOwned = ownedCompanions.includes(pet.id);
                  const isEquipped = equippedCompanion === pet.id;
                  const rStyle = RARITY_UI[pet.rarity];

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
                              <div className={isOwned ? 'animate-sprite-bob' : 'grayscale opacity-50'}>
                                <GachaCompanionSprite companionId={pet.id} size={52} />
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
                                  {rStyle.labelVi}
                                </span>
                              </div>
                              <div className="text-xs text-slate-400">
                                {pet.titleEn}
                              </div>
                              <div className="mt-1 text-[11px] font-semibold">
                                {isOwned ? (
                                  <span className="text-emerald-300 inline-flex items-center gap-1">
                                    <Check className="w-3.5 h-3.5" />
                                    Đã sở hữu
                                  </span>
                                ) : (
                                  <span className="text-slate-400 inline-flex items-center gap-1">
                                    <Lock className="w-3 h-3" />
                                    Chưa mở khóa (Triệu hồi tại Đài Gacha)
                                  </span>
                                )}
                              </div>
                            </div>
                          </div>
                        </div>

                        <div className="p-3 bg-[#121624] border border-[#2c3654] space-y-1.5">
                          <div className="text-[11px] font-semibold text-amber-300 flex items-center gap-1.5">
                            <Shield className="w-3.5 h-3.5" />
                            <span>Nội tại đồng hành:</span>
                          </div>
                          <p className="text-xs sm:text-sm text-slate-200 leading-relaxed">
                            {pet.perkLabelVi}
                          </p>
                        </div>
                      </div>

                      <div>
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

          {/* TAB 3: TỈ LỆ & LỊCH SỬ */}
          {activeTab === 'rates' && (
            <div className="space-y-5">
              {/* Transparent Drop Rates Table */}
              <div className="pixel-panel p-4 sm:p-5 bg-[#1c2236] space-y-4">
                <h3 className="font-pixel text-sm sm:text-base text-amber-300">
                  Bảng Tỉ Lệ Minh Bạch &amp; Cơ Chế Bảo Hiểm (Pity)
                </h3>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
                  <div className="p-3 bg-[#121624] border-2 border-amber-400/80 space-y-1">
                    <div className="flex items-center justify-between font-bold text-amber-300">
                      <span>Huyền Thoại</span>
                      <span className="font-mono-num">
                        {(BASE_LEGENDARY_RATE * 100).toFixed(1)}%
                      </span>
                    </div>
                    <p className="text-slate-300 leading-relaxed">
                      4 Trang Bị Thần Thoại ({legendaryGearPool.map((g) => g.nameVi).join(', ')}) &amp; 2 Linh Thú Huyền Thoại (Tiểu Long Mực, Cú Đồng Hồ Chronos).
                    </p>
                  </div>

                  <div className="p-3 bg-[#121624] border-2 border-purple-400/75 space-y-1">
                    <div className="flex items-center justify-between font-bold text-purple-300">
                      <span>Sử Thi</span>
                      <span className="font-mono-num">
                        {(EPIC_BASE_RATE * 100).toFixed(1)}%
                      </span>
                    </div>
                    <p className="text-slate-300 leading-relaxed">
                      {epicGearPool.length} Trang Bị Sử Thi, Linh Thú Hồ Ly Từ Điển, hoặc Ngọc Khảm Cấp 3.
                    </p>
                  </div>

                  <div className="p-3 bg-[#121624] border-2 border-sky-400/75 space-y-1">
                    <div className="flex items-center justify-between font-bold text-sky-300">
                      <span>Hiếm</span>
                      <span className="font-mono-num">
                        {(RARE_BASE_RATE * 100).toFixed(1)}%
                      </span>
                    </div>
                    <p className="text-slate-300 leading-relaxed">
                      {rareGearPool.length} Trang Bị Hiếm, Linh Thú Slime Mực Xanh, hoặc Ngọc Khảm Cấp 2.
                    </p>
                  </div>

                  <div className="p-3 bg-[#121624] border-2 border-slate-500/70 space-y-1">
                    <div className="flex items-center justify-between font-bold text-slate-300">
                      <span>Thường</span>
                      <span className="font-mono-num">
                        {(
                          (1 -
                            BASE_LEGENDARY_RATE -
                            EPIC_BASE_RATE -
                            RARE_BASE_RATE) *
                          100
                        ).toFixed(1)}
                        %
                      </span>
                    </div>
                    <p className="text-slate-300 leading-relaxed">
                      Ngọc Khảm Cấp 1, +2 Cuộn Gợi Ý, hoặc +3 Mảnh Cổ Ngữ.
                    </p>
                  </div>
                </div>

                <ul className="text-xs text-slate-300 space-y-1.5 list-disc pl-5">
                  <li>
                    <strong className="text-amber-300">Soft Pity:</strong> Từ lượt thứ{' '}
                    <span className="font-mono-num">{SOFT_PITY_START}</span> không ra Huyền Thoại, tỉ lệ Huyền Thoại tăng thêm{' '}
                    <span className="font-mono-num">+7.5%</span> mỗi lượt.
                  </li>
                  <li>
                    <strong className="text-amber-300">Hard Pity:</strong> Chạm mốc{' '}
                    <span className="font-mono-num">{HARD_PITY_MAX}</span> lượt chắc chắn{' '}
                    <span className="font-mono-num">100%</span> nhận vật phẩm Huyền Thoại và reset bộ đếm về 0.
                  </li>
                  <li>
                    <strong className="text-sky-300">Bảo hiểm x10:</strong> Khi Triệu Hồi x10, nếu 9 lượt đầu toàn Thường thì lượt thứ 10 chắc chắn nâng cấp lên tối thiểu{' '}
                    <strong>Hiếm</strong>.
                  </li>
                  <li>
                    <strong className="text-emerald-300">Chống trùng tự động:</strong> Trang bị hoặc Linh Thú trùng tự động tách thành Mảnh Cổ Ngữ: Hiếm{' '}
                    <span className="font-mono-num">+{DUPLICATE_SHARDS_REWARD.rare}</span>, Sử Thi{' '}
                    <span className="font-mono-num">+{DUPLICATE_SHARDS_REWARD.epic}</span>, Huyền Thoại{' '}
                    <span className="font-mono-num">+{DUPLICATE_SHARDS_REWARD.legendary}</span>.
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
                      const rStyle = RARITY_UI[entry.rarity];
                      return (
                        <div
                          key={entry.id}
                          className="px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs"
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <span
                              className={`px-1.5 py-0.5 text-[10px] font-bold border shrink-0 ${rStyle.borderClass} ${rStyle.textClass}`}
                            >
                              {rStyle.labelVi}
                            </span>
                            <span className="font-semibold text-white truncate">
                              {entry.nameVi}
                            </span>
                            {entry.isDuplicate && (
                              <span className="text-[10px] font-mono-num text-amber-300 shrink-0">
                                (Tách +{entry.duplicateShards ?? 0} Mảnh)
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
    </div>
  );
};
