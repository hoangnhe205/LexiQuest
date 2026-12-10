import React, { useMemo } from 'react';
import {
  AlertTriangle,
  Coins,
  Crown,
  Flame,
  Heart,
  ShieldAlert,
  Skull,
  Sparkles,
  Swords,
  Ticket,
  Trophy,
  X,
} from 'lucide-react';
import { ENCOUNTERS } from '../data/gameData';
import type { BossRushAugmentId, HeroSaveState } from '../types/game';
import {
  BOSS_RUSH_AUGMENTS,
  BOSS_RUSH_FULL_REWARD,
  buildBossRushEncounters,
  type BossRushRewardSummary,
} from '../utils/bossRush';
import { getLocalDateKey } from '../utils/dailyQuests';
import { MonsterSprite } from './PixelSprites';

export interface BossRushRunSummary {
  victory: boolean;
  bossesDefeated: number;
  totalTurns: number;
  pickedAugmentIds: BossRushAugmentId[];
  rewards: BossRushRewardSummary;
  isNewBestTurns: boolean;
}

interface BossRushModalProps {
  hero: HeroSaveState;
  summary: BossRushRunSummary | null;
  onStartRun: () => void;
  onClearSummary: () => void;
  onClose: () => void;
}

export const BossRushModal: React.FC<BossRushModalProps> = ({
  hero,
  summary,
  onStartRun,
  onClearSummary,
  onClose,
}) => {
  const awakenedBosses = useMemo(() => buildBossRushEncounters(ENCOUNTERS), []);
  const clearedChapter1 = hero.clearedNodeIds.includes('meadow-stage-36');
  const todayKey = getLocalDateKey();
  const claimedFullToday = hero.bossRushLastRewardDate === todayKey;

  const bestClears = hero.bossRushBestClears ?? 0;
  const bestTurns = hero.bossRushBestTurns ?? null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="boss-rush-title"
      className="fixed inset-0 z-50 bg-black/82 backdrop-blur-xs flex items-center justify-center p-4"
    >
      <div className="pixel-panel w-full max-w-3xl max-h-[92vh] overflow-y-auto p-5 sm:p-6 space-y-5 relative bg-[#1c2236] border-rose-500/80 shadow-[0_0_32px_rgba(244,63,94,0.22)]">
        <button
          type="button"
          onClick={onClose}
          aria-label="Đóng Boss Rush"
          className="absolute top-4 right-4 text-slate-400 hover:text-white cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>

        {/* === MODE B: RUN SUMMARY / HALL OF FAME === */}
        {summary ? (
          <div className="space-y-5">
            <div className="text-center space-y-2 pt-1">
              <div
                className={`inline-flex items-center gap-2 px-3 py-1 border font-pixel text-xs ${
                  summary.victory
                    ? 'bg-amber-950/60 border-amber-400 text-amber-300'
                    : 'bg-rose-950/60 border-rose-400 text-rose-300'
                }`}
              >
                {summary.victory ? (
                  <>
                    <Crown className="w-4 h-4" />
                    <span>VINH DANH TỬ CHIẾN THỨC TỈNH · 3/3 BOSS!</span>
                  </>
                ) : (
                  <>
                    <Skull className="w-4 h-4" />
                    <span>KẾT THÚC TỬ CHIẾN · ĐÃ HẠ {summary.bossesDefeated}/3 BOSS</span>
                  </>
                )}
              </div>

              <h2
                id="boss-rush-title"
                className="font-pixel text-lg sm:text-2xl text-white"
              >
                {summary.victory
                  ? 'Huyền Thoại Diệt Thần Lexiconia!'
                  : 'Dừng Bước Trước Uy Lực Thức Tỉnh'}
              </h2>
              <p className="text-xs sm:text-sm text-slate-300 max-w-xl mx-auto">
                {summary.victory
                  ? summary.rewards.isFullDailyReward
                    ? 'Bạn đã quét sạch cả 3 Boss Thức Tỉnh liên tiếp không tự hồi máu và mở khóa trọn vẹn Kho Báu Tử Chiến hôm nay!'
                    : 'Bạn đã chinh phục lại cả 3 Boss Thức Tỉnh (nhận 40% phần thưởng lặp lại trong ngày).'
                  : 'Mọi nỗ lực chiến đấu đều được ghi nhận! Nhận thưởng an ủi theo số Boss đã hạ và quay lại phục thù với đội hình mạnh hơn.'}
              </p>
            </div>

            {/* Run Stats */}
            <div className="grid grid-cols-3 gap-3 text-center font-mono-num bg-[#121624] border-2 border-[#343e5c] p-3.5">
              <div>
                <div className="text-[11px] text-slate-400 font-sans">Boss đã hạ</div>
                <div className="text-lg font-bold text-rose-300">
                  {summary.bossesDefeated}/3
                </div>
              </div>
              <div>
                <div className="text-[11px] text-slate-400 font-sans">Tổng số lượt</div>
                <div className="text-lg font-bold text-sky-300 flex items-center justify-center gap-1.5">
                  <span>{summary.totalTurns}</span>
                  {summary.isNewBestTurns && (
                    <span className="px-1.5 py-0.5 text-[10px] bg-amber-500 text-[#121624] font-pixel">
                      MỚI!
                    </span>
                  )}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-slate-400 font-sans">Tổng lần phá đảo</div>
                <div className="text-lg font-bold text-amber-300">
                  {bestClears} lần
                </div>
              </div>
            </div>

            {/* Rewards Box */}
            <div className="p-4 bg-[#121624] border-2 border-amber-400/70 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-pixel text-xs sm:text-sm text-amber-300">
                  {summary.victory ? 'PHẦN THƯỞNG VINH DANH' : 'PHẦN THƯỞNG AN ỦI'}
                </span>
                {summary.victory && (
                  <span className="text-[11px] font-mono-num text-emerald-300">
                    {summary.rewards.isFullDailyReward
                      ? 'Thưởng lớn lần đầu hôm nay (100%)'
                      : 'Thưởng lặp lại trong ngày (40%)'}
                  </span>
                )}
              </div>

              <div className="grid grid-cols-3 gap-3 text-center font-mono-num">
                <div className="p-2.5 bg-[#1c2236] border border-[#343e5c]">
                  <div className="text-[11px] text-slate-400 font-sans">Vàng</div>
                  <div className="text-base font-bold text-amber-400 flex items-center justify-center gap-1">
                    <Coins className="w-4 h-4" />+{summary.rewards.gold}
                  </div>
                </div>
                <div className="p-2.5 bg-[#1c2236] border border-[#343e5c]">
                  <div className="text-[11px] text-slate-400 font-sans">Mảnh Cổ Ngữ</div>
                  <div className="text-base font-bold text-sky-300 flex items-center justify-center gap-1">
                    <Sparkles className="w-4 h-4" />+{summary.rewards.runeShards}
                  </div>
                </div>
                <div className="p-2.5 bg-[#1c2236] border border-[#343e5c]">
                  <div className="text-[11px] text-slate-400 font-sans">Cuộn Triệu Hồi</div>
                  <div className="text-base font-bold text-yellow-300 flex items-center justify-center gap-1">
                    <Ticket className="w-4 h-4" />+{summary.rewards.summonTickets}
                  </div>
                </div>
              </div>
            </div>

            {/* Augments Picked */}
            {summary.pickedAugmentIds.length > 0 && (
              <div className="p-3.5 bg-[#121624] border border-[#343e5c] space-y-2">
                <div className="text-xs font-semibold text-slate-300">
                  Bùa Chú đã sử dụng trong lượt này:
                </div>
                <div className="flex flex-wrap gap-2">
                  {summary.pickedAugmentIds.map((id) => {
                    const aug = BOSS_RUSH_AUGMENTS.find((a) => a.id === id);
                    if (!aug) return null;
                    return (
                      <span
                        key={id}
                        className="px-2.5 py-1 text-xs font-semibold bg-[#1c2236] border"
                        style={{
                          color: aug.accentColor,
                          borderColor: aug.accentColor,
                        }}
                      >
                        {aug.nameVi}
                      </span>
                    );
                  })}
                </div>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-end gap-3 pt-1">
              <button
                type="button"
                onClick={onClearSummary}
                className="pixel-btn px-4 py-2.5 bg-[#262e47] hover:bg-[#323d5e] border-[#4b5b87] text-slate-200 text-xs sm:text-sm font-bold cursor-pointer"
              >
                Xem sảnh Boss Rush
              </button>
              <button
                type="button"
                onClick={onStartRun}
                className="pixel-btn inline-flex items-center gap-2 px-5 py-2.5 bg-rose-500 hover:bg-rose-400 text-white text-xs sm:text-sm font-bold cursor-pointer"
              >
                <Swords className="w-4 h-4" />
                <span>Khiêu Chiến Lại</span>
              </button>
            </div>
          </div>
        ) : (
          /* === MODE A: BOSS RUSH BRIEFING / LOBBY === */
          <div className="space-y-5">
            {/* Header */}
            <div className="flex flex-wrap items-start justify-between gap-3 pr-8">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 bg-rose-950/80 border-2 border-rose-400 flex items-center justify-center text-rose-300 shrink-0">
                  <Flame className="w-6 h-6" aria-hidden="true" />
                </div>
                <div>
                  <h2
                    id="boss-rush-title"
                    className="font-pixel text-sm sm:text-lg text-rose-300"
                  >
                    Boss Rush — Tử Chiến Thức Tỉnh
                  </h2>
                  <p className="text-xs text-slate-300">
                    Liên chiến 3 Boss cuối chương (+30% HP · +20% ATK), giữ nguyên thanh HP giữa các trận &amp; chọn Bùa Chú chiến thuật!
                  </p>
                </div>
              </div>
            </div>

            {/* High difficulty warning if Chapter 1 not cleared */}
            {!clearedChapter1 && (
              <div className="p-3.5 bg-amber-950/50 border-2 border-amber-400/80 flex items-start gap-2.5 text-xs text-amber-200">
                <AlertTriangle className="w-4 h-4 text-amber-300 shrink-0 mt-0.5" />
                <span>
                  <strong>Cảnh báo độ khó Endgame:</strong> Khuyến nghị hoàn thành Chương 1 (ải 36) và cường hóa trang bị trước khi vào Tử Chiến. Bạn vẫn có thể khiêu chiến ngay nếu tự tin!
                </span>
              </div>
            )}

            {/* Personal Records & Daily Reward Strip */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 bg-[#121624] border-2 border-[#343e5c] p-3.5 text-xs font-mono-num">
              <div className="flex items-center gap-2.5">
                <Trophy className="w-5 h-5 text-amber-400 shrink-0" />
                <div>
                  <div className="text-slate-400 font-sans text-[11px]">
                    Số lần phá đảo 3/3
                  </div>
                  <div className="text-sm font-bold text-amber-300">
                    {bestClears} lần
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-2.5">
                <Swords className="w-5 h-5 text-sky-400 shrink-0" />
                <div>
                  <div className="text-slate-400 font-sans text-[11px]">
                    Kỷ lục lượt nhanh nhất
                  </div>
                  <div className="text-sm font-bold text-sky-300">
                    {bestTurns ? `${bestTurns} lượt` : 'Chưa có'}
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-2.5">
                <Crown className="w-5 h-5 text-emerald-400 shrink-0" />
                <div>
                  <div className="text-slate-400 font-sans text-[11px]">
                    Thưởng lớn hôm nay
                  </div>
                  <div
                    className={`text-sm font-bold ${
                      claimedFullToday ? 'text-slate-300' : 'text-emerald-300'
                    }`}
                  >
                    {claimedFullToday ? 'Đã nhận (40% lặp lại)' : 'Sẵn sàng (100%)'}
                  </div>
                </div>
              </div>
            </div>

            {/* 3 Awakened Bosses Lineup */}
            <section className="space-y-2.5">
              <div className="flex items-center justify-between text-xs">
                <h3 className="font-pixel text-rose-300">
                  3 Boss Thức Tỉnh Liên Tiếp
                </h3>
                <span className="inline-flex items-center gap-1 text-[11px] text-rose-200 font-semibold">
                  <Heart className="w-3.5 h-3.5 text-rose-400" />
                  Không tự hồi đầy HP giữa trận
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                {awakenedBosses.map((boss, idx) => (
                  <div
                    key={boss.id}
                    className="p-3.5 bg-[#121624] border-2 border-rose-500/45 flex flex-col items-center text-center gap-2"
                  >
                    <span className="px-2 py-0.5 text-[10px] font-pixel bg-rose-950/70 border border-rose-400/70 text-rose-300">
                      TRẬN {idx + 1}/3 · {boss.cefrLevel}
                    </span>
                    <div className="py-1">
                      <MonsterSprite sprite={boss.sprite} size={74} />
                    </div>
                    <div className="font-pixel text-xs text-amber-300 leading-snug">
                      {boss.nameVi}
                    </div>
                    <div className="flex items-center justify-center gap-3 text-[11px] font-mono-num text-slate-300">
                      <span className="text-rose-300 font-bold">
                        HP {boss.maxHp}
                      </span>
                      <span className="text-slate-600">|</span>
                      <span className="text-amber-300 font-bold">
                        ATK {boss.atk}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </section>

            {/* 6 Augments Preview */}
            <section className="p-4 bg-[#121624] border-2 border-[#343e5c] space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="font-pixel text-amber-300">
                  Bể 6 Bùa Chú Chiến Thuật
                </span>
                <span className="text-[11px] text-slate-400">
                  Sau Boss 1 &amp; Boss 2: bốc ngẫu nhiên 3 Bùa Chú để chọn 1 (cộng dồn)
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                {BOSS_RUSH_AUGMENTS.map((aug) => (
                  <div
                    key={aug.id}
                    className="p-2.5 bg-[#1c2236] border border-[#343e5c] space-y-1"
                  >
                    <div
                      className="text-xs font-bold"
                      style={{ color: aug.accentColor }}
                    >
                      {aug.nameVi}
                    </div>
                    <p className="text-[11px] text-slate-300 leading-relaxed">
                      {aug.descriptionVi}
                    </p>
                  </div>
                ))}
              </div>
            </section>

            {/* Full Clear Reward Banner */}
            <div className="p-3.5 bg-gradient-to-r from-[#121624] via-rose-950/35 to-[#121624] border-2 border-amber-400/60 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="space-y-1">
                <div className="font-pixel text-xs text-amber-300 flex items-center gap-1.5">
                  <ShieldAlert className="w-4 h-4" />
                  <span>Kho Báu Hạ Sạch 3 Boss (1 lần/ngày · sau đó 40%)</span>
                </div>
                <div className="flex flex-wrap items-center gap-3 text-xs font-mono-num">
                  <span className="text-amber-400 font-bold">
                    +{BOSS_RUSH_FULL_REWARD.gold} Vàng
                  </span>
                  <span className="text-sky-300 font-bold">
                    +{BOSS_RUSH_FULL_REWARD.runeShards} Mảnh Cổ Ngữ
                  </span>
                  <span className="text-yellow-300 font-bold">
                    +{BOSS_RUSH_FULL_REWARD.summonTickets} Cuộn Triệu Hồi
                  </span>
                </div>
              </div>

              <button
                type="button"
                onClick={onStartRun}
                className="pixel-btn inline-flex items-center justify-center gap-2 px-5 py-3 bg-gradient-to-r from-rose-600 to-amber-500 hover:from-rose-500 hover:to-amber-400 text-white text-xs sm:text-sm font-bold whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Flame className="w-4 h-4" />
                <span>Bắt Đầu Tử Chiến!</span>
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
