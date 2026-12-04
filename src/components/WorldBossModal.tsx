import React, { useEffect, useState } from 'react';
import { decoratePlayerName } from '../utils/companionsAndAchievements';
import {
  AlertTriangle,
  Clock,
  Crown,
  Flame,
  Loader2,
  RefreshCw,
  Skull,
  Swords,
  X,
} from 'lucide-react';
import type { HeroSaveState } from '../types/game';
import {
  fetchWorldBossData,
  getCurrentWeekInfo,
  getSavedPlayerName,
  savePlayerName,
  type WorldBossContributor,
  type WorldBossInfo,
} from '../utils/community';
import { MonsterSprite } from './PixelSprites';

interface WorldBossModalProps {
  hero: HeroSaveState;
  lastRaidNotice?: string | null;
  onStartWorldBossRaid: (playerName: string) => void;
  onClose: () => void;
}

export const WorldBossModal: React.FC<WorldBossModalProps> = ({
  hero,
  lastRaidNotice,
  onStartWorldBossRaid,
  onClose,
}) => {
  const { resetCountdownVi } = getCurrentWeekInfo();
  const [playerName, setPlayerName] = useState(() => getSavedPlayerName());
  const [boss, setBoss] = useState<WorldBossInfo | null>(null);
  const [contributors, setContributors] = useState<WorldBossContributor[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadData = async () => {
    setLoading(true);
    setError(null);
    const res = await fetchWorldBossData();
    setBoss(res.boss);
    setContributors(res.contributors);
    if (res.error) setError(res.error);
    setLoading(false);
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleLaunchRaid = () => {
  const clean = playerName.trim() || `HiệpSĩ_Lv${hero.level}`;
  savePlayerName(clean);
  onStartWorldBossRaid(decoratePlayerName(clean, hero));
  };

  const hpPct = boss
    ? Math.max(0, Math.min(100, (boss.currentHp / boss.maxHp) * 100))
    : 100;

  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="pixel-panel w-full max-w-2xl max-h-[92vh] overflow-y-auto p-6 space-y-5 relative bg-[#181e30]">
        <button
          type="button"
          onClick={onClose}
          aria-label="Đóng"
          className="absolute top-4 right-4 text-slate-400 hover:text-white cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="flex items-center gap-3 pr-6">
          <Skull className="w-6 h-6 text-rose-400 shrink-0" />
          <div>
            <h2 className="font-pixel text-base sm:text-lg text-white">
              Boss Thế Giới Hàng Tuần (Toàn Server)
            </h2>
            <p className="text-xs text-slate-400 flex items-center gap-2">
              <Clock className="w-3.5 h-3.5 text-amber-400" />
              <span>{resetCountdownVi} · Mỗi trận đột kích đều trừ thẳng vào máu chung</span>
            </p>
          </div>
        </div>

        {lastRaidNotice && (
          <div className="p-3 bg-emerald-950/60 border border-emerald-500/60 text-emerald-200 text-xs sm:text-sm font-semibold">
            {lastRaidNotice}
          </div>
        )}

        {error && (
          <div className="p-3 bg-rose-950/60 border border-rose-500/60 text-rose-200 text-xs flex items-start gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        {/* Boss Arena Status Card */}
        <div className="p-4 sm:p-5 bg-[#121624] border-2 border-rose-500/60 space-y-4">
          {loading || !boss ? (
            <div className="py-8 text-center text-xs text-slate-400 flex items-center justify-center gap-2">
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>Đang kết nối chiến trường Boss Thế Giới...</span>
            </div>
          ) : (
            <>
              <div className="flex flex-col sm:flex-row items-center gap-5">
                <div className="shrink-0 animate-sprite-bob">
                  <MonsterSprite sprite={boss.sprite} size={96} />
                </div>

                <div className="flex-1 w-full space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <div className="text-[11px] font-mono-num text-rose-400">
                        TUẦN {boss.weekKey} · ĐÃ BỊ HẠ GỤC {boss.defeatedCount} LẦN
                      </div>
                      <h3 className="font-pixel text-base sm:text-lg text-white">
                        {boss.bossName}
                      </h3>
                    </div>
                    <button
                      type="button"
                      onClick={loadData}
                      title="Làm mới máu Boss"
                      className="text-slate-400 hover:text-white cursor-pointer"
                    >
                      <RefreshCw className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="space-y-1">
                    <div className="flex items-center justify-between text-xs font-mono-num">
                      <span className="text-rose-300 font-bold">HP Chung Toàn Server</span>
                      <span className="text-white font-bold">
                        {boss.currentHp.toLocaleString('vi-VN')} /{' '}
                        {boss.maxHp.toLocaleString('vi-VN')} ({hpPct.toFixed(1)}%)
                      </span>
                    </div>
                    <div className="h-4 bg-[#1c2236] border border-rose-500/50 overflow-hidden">
                      <div
                        className="h-full bg-gradient-to-r from-rose-600 via-rose-500 to-amber-500 transition-transform duration-300 origin-left"
                        style={{ transform: `scaleX(${hpPct / 100})` }}
                      />
                    </div>
                  </div>
                </div>
              </div>

              {/* Player Name & Launch Raid */}
              <div className="pt-3 border-t border-[#2c3654] flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
                <input
                  type="text"
                  value={playerName}
                  onChange={(e) => setPlayerName(e.target.value)}
                  placeholder="Tên Hiệp sĩ ghi danh sát thương..."
                  className="flex-1 bg-[#181e30] border border-[#343e5c] focus:border-rose-400 focus:outline-none px-3 py-2 text-sm text-white placeholder:text-slate-500"
                />
                <button
                  type="button"
                  onClick={handleLaunchRaid}
                  className="pixel-btn inline-flex items-center justify-center gap-2 px-5 py-2.5 bg-rose-500 hover:bg-rose-400 text-white text-sm font-bold whitespace-nowrap cursor-pointer"
                >
                  <Swords className="w-4 h-4" />
                  <span>Đột kích Boss Thế Giới</span>
                </button>
              </div>
            </>
          )}
        </div>

        {/* Top Contributors */}
        <div className="space-y-2">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-amber-300">
            <Flame className="w-4 h-4" />
            <span>Top 15 Đóng Góp Sát Thương Tuần Này</span>
          </div>

          <div className="bg-[#121624] border border-[#2c3654] divide-y divide-[#232b44]">
            {loading ? (
              <div className="p-5 text-center text-xs text-slate-400">
                Đang tải bảng đóng góp...
              </div>
            ) : contributors.length === 0 ? (
              <div className="p-5 text-center text-xs text-slate-400">
                Chưa có ai đột kích tuần này. Hãy là người đầu tiên khai hỏa!
              </div>
            ) : (
              contributors.map((row, idx) => (
                <div
                  key={row.player_name}
                  className="px-4 py-2.5 flex items-center justify-between text-xs font-mono-num"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span
                      className={`w-6 font-bold ${
                        idx === 0
                          ? 'text-amber-400'
                          : idx === 1
                            ? 'text-slate-200'
                            : idx === 2
                              ? 'text-orange-400'
                              : 'text-slate-500'
                      }`}
                    >
                      {idx === 0 ? <Crown className="w-4 h-4 inline" /> : `#${idx + 1}`}
                    </span>
                    <span className="text-white font-semibold truncate">
                      {row.player_name}
                    </span>
                    <span className="text-slate-500">
                      Lv.{row.hero_level} · {row.battles_count} trận
                    </span>
                  </div>
                  <span className="text-rose-300 font-bold whitespace-nowrap">
                    {row.total_damage.toLocaleString('vi-VN')} DMG
                  </span>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
};