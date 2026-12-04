import React from 'react';
import {
  Award,
  Camera,
  Cloud,
  Coins,
  Compass,
  Flame,
  MessageSquare,
  ScrollText,
  Skull,
  Sparkles,
  Trophy,
} from 'lucide-react';
import type { HeroSaveState } from '../types/game';
import { getArenaRank, getCurrentWeekInfo } from '../utils/community';

interface TownHubViewProps {
  hero: HeroSaveState;
  claimableQuests: number;
  onOpenWorldBoss: () => void;
  onOpenGhostArena: () => void;
  onOpenTower: () => void;
  onOpenCustomDungeon: () => void;
  onOpenTavern: () => void;
  onOpenDailyQuests: () => void;
  onOpenCloudSync: () => void;
}

function getLocalArenaRating(): number {
  try {
    const raw = localStorage.getItem('lexiquest_arena_stats_v1');
    if (!raw) return 1000;
    const parsed = JSON.parse(raw);
    return typeof parsed.rating === 'number' ? parsed.rating : 1000;
  } catch {
    return 1000;
  }
}

export const TownHubView: React.FC<TownHubViewProps> = ({
  hero,
  claimableQuests,
  onOpenWorldBoss,
  onOpenGhostArena,
  onOpenTower,
  onOpenCustomDungeon,
  onOpenTavern,
  onOpenDailyQuests,
  onOpenCloudSync,
}) => {
  const { bossTemplate, resetCountdownVi } = getCurrentWeekInfo();
  const arenaRating = getLocalArenaRating();
  const arenaRank = getArenaRank(arenaRating);
  const bestFloor = hero.towerBestFloor ?? 0;
  const activeRunFloor = hero.towerCurrentFloor ?? 0;
  const activeAugCount = hero.towerRunAugments?.length ?? 0;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 space-y-6">
      {/* Header & Hero Resource Strip */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div className="space-y-1">
          <h1 className="font-pixel text-xl sm:text-2xl text-amber-400">
            Đại Sảnh Thị Trấn LexiQuest
          </h1>
          <p className="text-sm text-slate-400">
            Trung tâm hội tụ các hoạt động AI, Leo Tháp Roguelike, Boss Thế Giới và Đấu Trường cộng đồng.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 text-xs sm:text-sm font-mono-num bg-[#181e30] border border-[#343e5c] px-4 py-2.5">
          <span className="flex items-center gap-1.5 text-amber-400 font-bold">
            <Coins className="w-4 h-4" />
            {hero.gold} Vàng
          </span>
          <span className="text-slate-600">|</span>
          <span className="flex items-center gap-1.5 text-sky-400 font-bold">
            <Sparkles className="w-4 h-4" />
            {hero.runeShards} Mảnh
          </span>
          <span className="text-slate-600">|</span>
          <span className="flex items-center gap-1.5 text-emerald-300 font-bold">
            <ScrollText className="w-4 h-4" />
            {hero.hintScrolls} Cuộn
          </span>
        </div>
      </div>

      {/* Main Activity Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {/* 1. Hầm Ngục Tự Tạo AI & Quét Ảnh */}
        <button
          type="button"
          onClick={onOpenCustomDungeon}
          className="pixel-panel p-5 text-left flex flex-col justify-between gap-4 border-emerald-500/60 hover:border-emerald-400 transition-colors cursor-pointer group"
        >
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="w-11 h-11 bg-emerald-950/70 border border-emerald-400/60 flex items-center justify-center text-emerald-300">
                <Compass className="w-6 h-6" />
              </div>
              <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-bold bg-emerald-500/20 border border-emerald-400/60 text-emerald-300">
                <Camera className="w-3 h-3" />
                MỚI: Quét Ảnh Vở Học
              </span>
            </div>

            <div className="space-y-1">
              <h2 className="font-pixel text-base text-white group-hover:text-emerald-300 transition-colors">
                Hầm Ngục AI & Workshop
              </h2>
              <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                Chụp ảnh vở ghi chép/slide ôn thi hoặc nhập chủ đề để Gemini AI xây ngay Hầm Ngục 5 ải. Chia sẻ mã 6 ký tự cho bạn bè.
              </p>
            </div>
          </div>

          <div className="text-xs font-mono-num text-emerald-400 font-semibold border-t border-[#2c3654] pt-3">
            Tạo 5 ải tùy biến · Quét ảnh · Mã Workshop →
          </div>
        </button>

        {/* 2. Tháp Vô Tận Roguelike */}
        <button
          type="button"
          onClick={onOpenTower}
          className="pixel-panel p-5 text-left flex flex-col justify-between gap-4 border-amber-500/60 hover:border-amber-400 transition-colors cursor-pointer group"
        >
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="w-11 h-11 bg-amber-950/70 border border-amber-400/60 flex items-center justify-center text-amber-300">
                <Trophy className="w-6 h-6" />
              </div>
              <span className="px-2 py-0.5 text-[11px] font-mono-num font-bold bg-[#121624] border border-amber-400/50 text-amber-300">
                Kỷ lục: Tầng {bestFloor}
              </span>
            </div>

            <div className="space-y-1">
              <h2 className="font-pixel text-base text-white group-hover:text-amber-300 transition-colors">
                Tháp Vô Tận (Roguelike)
              </h2>
              <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                Leo tầng không giới hạn, chọn Lõi Nâng Cấp (Augments) sau mỗi tầng và ghi danh Top 15 toàn server.
              </p>
            </div>
          </div>

          <div className="text-xs font-mono-num text-amber-300 font-semibold border-t border-[#2c3654] pt-3">
            {activeRunFloor > 0
              ? `Đang leo dở Tầng ${activeRunFloor} (${activeAugCount} Lõi) →`
              : 'Bắt đầu lượt leo mới từ Tầng 1 →'}
          </div>
        </button>

        {/* 3. Boss Thế Giới Hàng Tuần */}
        <button
          type="button"
          onClick={onOpenWorldBoss}
          className="pixel-panel p-5 text-left flex flex-col justify-between gap-4 border-rose-500/60 hover:border-rose-400 transition-colors cursor-pointer group"
        >
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="w-11 h-11 bg-rose-950/70 border border-rose-400/60 flex items-center justify-center text-rose-300">
                <Skull className="w-6 h-6" />
              </div>
              <span className="px-2 py-0.5 text-[11px] font-mono-num font-bold bg-rose-500/20 border border-rose-400/50 text-rose-300">
                500.000 HP Chung
              </span>
            </div>

            <div className="space-y-1">
              <h2 className="font-pixel text-base text-white group-hover:text-rose-300 transition-colors">
                Boss Thế Giới Tuần Này
              </h2>
              <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                Hợp sức cùng toàn server hạ gục <strong className="text-rose-300">{bossTemplate.name}</strong> và đua Top 15 sát thương đóng góp.
              </p>
            </div>
          </div>

          <div className="text-xs font-mono-num text-rose-300 font-semibold border-t border-[#2c3654] pt-3">
            {resetCountdownVi} →
          </div>
        </button>

        {/* 4. Đấu Trường Bóng Ma PvP */}
        <button
          type="button"
          onClick={onOpenGhostArena}
          className="pixel-panel p-5 text-left flex flex-col justify-between gap-4 border-sky-500/60 hover:border-sky-400 transition-colors cursor-pointer group"
        >
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="w-11 h-11 bg-sky-950/70 border border-sky-400/60 flex items-center justify-center text-sky-300">
                <Award className="w-6 h-6" />
              </div>
              <span
                className="px-2 py-0.5 text-[11px] font-mono-num font-bold bg-[#121624] border"
                style={{ color: arenaRank.color, borderColor: arenaRank.color }}
              >
                {arenaRank.labelVi} · {arenaRating} Elo
              </span>
            </div>

            <div className="space-y-1">
              <h2 className="font-pixel text-base text-white group-hover:text-sky-300 transition-colors">
                Đấu Trường Bóng Ma (PvP)
              </h2>
              <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                Đấu tốc độ 5 câu tiếng Anh với bóng của người chơi khác để leo hạng Đồng, Bạc, Vàng, Cao Thủ.
              </p>
            </div>
          </div>

          <div className="text-xs font-mono-num text-sky-300 font-semibold border-t border-[#2c3654] pt-3">
            Vào sảnh ghép cặp PvP →
          </div>
        </button>

        {/* 5. Quán Rượu Giao Tiếp AI */}
        <button
          type="button"
          onClick={onOpenTavern}
          className="pixel-panel p-5 text-left flex flex-col justify-between gap-4 border-pink-500/50 hover:border-pink-400 transition-colors cursor-pointer group"
        >
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="w-11 h-11 bg-pink-950/60 border border-pink-400/60 flex items-center justify-center text-pink-300">
                <MessageSquare className="w-6 h-6" />
              </div>
              <span className="px-2 py-0.5 text-[11px] font-bold bg-[#121624] border border-pink-400/50 text-pink-300">
                Voice & Chat AI
              </span>
            </div>

            <div className="space-y-1">
              <h2 className="font-pixel text-base text-white group-hover:text-pink-300 transition-colors">
                Quán Rượu Giao Tiếp
              </h2>
              <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                Mặc cả tiếng Anh với Thương Nhân Barnaby để giảm giá tới 50%, hoặc trò chuyện cùng Thợ Rèn Torin nhận thưởng ẩn mỗi ngày.
              </p>
            </div>
          </div>

          <div className="text-xs font-mono-num text-pink-300 font-semibold border-t border-[#2c3654] pt-3">
            Ghé Quán Rượu trò chuyện →
          </div>
        </button>

        {/* 6. Nhiệm Vụ Ngày & Chuỗi Lửa */}
        <button
          type="button"
          onClick={onOpenDailyQuests}
          className="pixel-panel p-5 text-left flex flex-col justify-between gap-4 border-orange-500/60 hover:border-orange-400 transition-colors cursor-pointer group relative"
        >
          {claimableQuests > 0 && (
            <span className="absolute -top-2.5 -right-2.5 px-2.5 py-0.5 rounded-full bg-rose-500 text-white text-xs font-bold shadow-lg animate-bounce">
              {claimableQuests} thưởng chờ nhận!
            </span>
          )}

          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="w-11 h-11 bg-orange-950/70 border border-orange-400/60 flex items-center justify-center text-orange-300">
                <Flame className="w-6 h-6" />
              </div>
              <span className="px-2 py-0.5 text-[11px] font-mono-num font-bold bg-[#121624] border border-orange-400/50 text-orange-300">
                Chuỗi: {hero.telemetry.currentStreak}
              </span>
            </div>

            <div className="space-y-1">
              <h2 className="font-pixel text-base text-white group-hover:text-orange-300 transition-colors">
                Nhiệm Vụ Ngày & Chuỗi Lửa
              </h2>
              <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                Hoàn thành mục tiêu ôn SRS và chiến đấu mỗi ngày để nhận thêm Vàng, Mảnh Cổ Ngữ và Cuộn Gợi Ý miễn phí.
              </p>
            </div>
          </div>

          <div className="text-xs font-mono-num text-orange-300 font-semibold border-t border-[#2c3654] pt-3">
            {claimableQuests > 0
              ? `Mở nhận ngay ${claimableQuests} phần thưởng →`
              : 'Xem bảng nhiệm vụ hôm nay →'}
          </div>
        </button>
      </div>

      {/* Bottom Utility Bar: Cloud Sync */}
      <section className="pixel-panel p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-sky-500/40">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-sky-950/70 border border-sky-400/50 flex items-center justify-center text-sky-300 shrink-0">
            <Cloud className="w-5 h-5" />
          </div>
          <div>
            <div className="font-semibold text-sm text-white">
              Đồng Bộ Tiến Độ Đám Mây (Supabase Cloud Sync)
            </div>
            <div className="text-xs text-slate-400">
              Lưu nhân vật, trang bị, cây kỹ năng và sổ từ vựng để chơi tiếp trên điện thoại hoặc máy tính khác bằng mã cá nhân.
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={onOpenCloudSync}
          className="pixel-btn px-4 py-2.5 bg-[#262e47] hover:bg-[#323d5e] border-[#4b5b87] text-sky-300 text-xs sm:text-sm font-bold whitespace-nowrap shrink-0 cursor-pointer"
        >
          Mở Đồng Bộ Cloud
        </button>
      </section>
    </div>
  );
};