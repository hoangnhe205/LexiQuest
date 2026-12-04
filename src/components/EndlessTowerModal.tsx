import React, { useEffect, useState } from 'react';
import { decoratePlayerName } from '../utils/companionsAndAchievements';
import { Crown, Loader2, RotateCcw, Sparkles, Swords, Trophy, X } from 'lucide-react';
import type { HeroSaveState } from '../types/game';
import {
  fetchTowerLeaderboard,
  submitTowerScore,
  TOWER_AUGMENTS,
  type LeaderboardEntry,
} from '../utils/endlessTower';

interface EndlessTowerModalProps {
  hero: HeroSaveState;
  onStartFloor: (floor: number, resetRun?: boolean) => void;
  onClose: () => void;
}

const PLAYER_NAME_KEY = 'lexiquest_tower_name';

export const EndlessTowerModal: React.FC<EndlessTowerModalProps> = ({
  hero,
  onStartFloor,
  onClose,
}) => {
  const bestFloor = hero.towerBestFloor ?? 0;
  const activeRunFloor = hero.towerCurrentFloor ?? 0;
  const activeAugmentIds = hero.towerRunAugments ?? [];
  const activeAugments = activeAugmentIds
    .map((id) => TOWER_AUGMENTS.find((a) => a.id === id))
    .filter((a): a is NonNullable<typeof a> => Boolean(a));

  const nextRunFloor = activeRunFloor > 0 ? activeRunFloor + 1 : 1;

  const [playerName, setPlayerName] = useState(
    () => localStorage.getItem(PLAYER_NAME_KEY) || ''
  );
  const [board, setBoard] = useState<LeaderboardEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [status, setStatus] = useState<{ ok: boolean; text: string } | null>(null);

  const loadBoard = async () => {
    setLoading(true);
    const list = await fetchTowerLeaderboard();
    setBoard(list);
    setLoading(false);
  };

  useEffect(() => {
    loadBoard();
  }, []);

  const handleSubmit = async () => {
    setSubmitting(true);
    setStatus(null);
    const decorated = decoratePlayerName(playerName, hero);
    const res = await submitTowerScore(decorated, bestFloor, hero.level);
    if (res.ok) {
      localStorage.setItem(PLAYER_NAME_KEY, playerName.trim());
      await loadBoard();
    }
    setStatus({ ok: res.ok, text: res.message });
    setSubmitting(false);
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="pixel-panel w-full max-w-xl max-h-[90vh] overflow-y-auto p-6 space-y-5 relative bg-[#181e30]">
        <button
          type="button"
          onClick={onClose}
          aria-label="Đóng"
          className="absolute top-4 right-4 text-slate-400 hover:text-white cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="flex items-center gap-3 pr-6">
          <Trophy className="w-6 h-6 text-amber-400" />
          <div>
            <h2 className="font-pixel text-base text-white">
              Tháp Vô Tận · Roguelike & BXH
            </h2>
            <p className="text-xs text-slate-400">
              Qua mỗi tầng chọn 1 trong 3 Lõi Nâng Cấp · Cứ 5 tầng gặp Boss · Thua sẽ reset Lõi
            </p>
          </div>
        </div>

        {/* Play & Active Run Card */}
        <div className="p-4 bg-[#121624] border border-amber-500/50 space-y-3.5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="text-xs text-slate-400">
                Kỷ lục cao nhất ·{' '}
                <strong className="text-amber-300 font-mono-num">
                  Tầng {bestFloor}
                </strong>
              </div>
              <div className="font-pixel text-base text-white">
                {activeRunFloor > 0
                  ? `Đang leo dở · Đã qua Tầng ${activeRunFloor}`
                  : 'Sẵn sàng lượt leo mới'}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => onStartFloor(nextRunFloor, activeRunFloor === 0)}
                className="pixel-btn inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-amber-500 hover:bg-amber-400 text-[#121624] text-xs sm:text-sm font-bold cursor-pointer"
              >
                <Swords className="w-4 h-4" />
                <span>
                  {activeRunFloor > 0
                    ? `Tiếp tục Tầng ${nextRunFloor}`
                    : 'Leo từ Tầng 1 (Tích Lõi)'}
                </span>
              </button>

              {activeRunFloor > 0 && (
                <button
                  type="button"
                  onClick={() => onStartFloor(1, true)}
                  className="pixel-btn inline-flex items-center gap-1.5 px-3 py-2.5 bg-[#262e47] hover:bg-[#323d5e] border-[#4b5b87] text-slate-200 text-xs font-semibold cursor-pointer"
                  title="Bắt đầu lại từ Tầng 1 với bộ Lõi mới"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Leo lại T1</span>
                </button>
              )}

              {activeRunFloor === 0 && bestFloor >= 1 && (
                <button
                  type="button"
                  onClick={() => onStartFloor(bestFloor + 1, true)}
                  className="pixel-btn inline-flex items-center gap-1.5 px-3.5 py-2.5 bg-[#262e47] hover:bg-[#323d5e] border-[#4b5b87] text-sky-200 text-xs font-semibold cursor-pointer"
                >
                  <span>Nhảy Tầng {bestFloor + 1}</span>
                </button>
              )}
            </div>
          </div>

          {activeAugments.length > 0 && (
            <div className="border-t border-[#2c3654] pt-3 space-y-1.5">
              <div className="flex items-center gap-1.5 text-[11px] font-semibold text-amber-300">
                <Sparkles className="w-3.5 h-3.5" />
                <span>Lõi Nâng Cấp đang kích hoạt ({activeAugments.length}):</span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {activeAugments.map((aug) => (
                  <span
                    key={aug.id}
                    title={aug.descriptionVi}
                    className={`px-2 py-1 text-[11px] font-semibold border ${
                      aug.rarity === 'epic'
                        ? 'bg-rose-950/60 border-rose-400/60 text-rose-200'
                        : aug.rarity === 'rare'
                          ? 'bg-sky-950/60 border-sky-400/60 text-sky-200'
                          : 'bg-[#1c2236] border-[#414d70] text-slate-200'
                    }`}
                  >
                    {aug.nameVi}
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Submit Score */}
        <div className="space-y-2">
          <label className="block text-xs font-semibold text-slate-300">
            Ghi danh lên Bảng Xếp Hạng (Top 15)
          </label>
          <div className="flex gap-2">
            <input
              type="text"
              value={playerName}
              onChange={(e) => setPlayerName(e.target.value)}
              placeholder="Nhập tên Hiệp sĩ của bạn..."
              className="flex-1 bg-[#121624] border border-[#343e5c] focus:border-amber-400 focus:outline-none px-3 py-2 text-sm text-white"
            />
            <button
              type="button"
              disabled={submitting || bestFloor <= 0 || !playerName.trim()}
              onClick={handleSubmit}
              className="pixel-btn px-4 py-2 bg-emerald-500 hover:bg-emerald-400 text-[#121624] text-xs font-bold cursor-pointer disabled:opacity-40"
            >
              {submitting ? 'Đang gửi...' : 'Gửi kỷ lục'}
            </button>
          </div>

          {status && (
            <div
              className={`p-2.5 text-xs border ${
                status.ok
                  ? 'bg-emerald-950/60 border-emerald-500/60 text-emerald-200'
                  : 'bg-rose-950/60 border-rose-500/60 text-rose-200'
              }`}
            >
              {status.text}
            </div>
          )}
        </div>

        {/* Leaderboard */}
        <div className="space-y-2">
          <div className="text-xs font-semibold text-slate-300">
            Top 15 Hiệp Sĩ Leo Tháp
          </div>
          <div className="bg-[#121624] border border-[#2c3654] divide-y divide-[#232b44]">
            {loading ? (
              <div className="p-6 text-center text-slate-400 text-xs flex items-center justify-center gap-2">
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Đang tải bảng xếp hạng...</span>
              </div>
            ) : board.length === 0 ? (
              <div className="p-6 text-center text-slate-400 text-xs">
                Chưa có ai ghi danh. Hãy là người đầu tiên chinh phục Tầng 1!
              </div>
            ) : (
              board.map((row, idx) => (
                <div
                  key={row.player_name}
                  className="px-4 py-2.5 flex items-center justify-between text-xs font-mono-num"
                >
                  <div className="flex items-center gap-3">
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
                      {idx === 0 ? (
                        <Crown className="w-4 h-4 inline" />
                      ) : (
                        `#${idx + 1}`
                      )}
                    </span>
                    <span className="text-white font-semibold">{row.player_name}</span>
                    <span className="text-slate-500">Lv.{row.hero_level}</span>
                  </div>
                  <span className="text-amber-300 font-bold">
                    Tầng {row.best_floor}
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