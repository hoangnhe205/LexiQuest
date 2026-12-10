import React, { useState } from 'react';
import {
  Check,
  CheckCircle2,
  Coins,
  Crown,
  Gift,
  RefreshCw,
  Sparkles,
  Target,
  Ticket,
  X,
} from 'lucide-react';
import type { GoalTrackId, HeroSaveState } from '../types/game';
import {
  GOAL_TRACK_DAILY_REWARD_GOLD,
  GOAL_TRACK_DAILY_TARGETS,
  GOAL_TRACK_LIST,
  GOAL_TRACK_MILESTONE_REWARD,
  GOAL_TRACK_MILESTONES,
  GOAL_TRACK_TOTAL_DAYS,
  GOAL_TRACKS,
  getGoalTrackDailySummary,
} from '../utils/goalTrack';
import { playClick, playLevelUp, playVictory } from '../utils/sfx8bit';

interface GoalTrackModalProps {
  hero: HeroSaveState;
  onSelectTrack: (trackId: GoalTrackId) => void;
  onClaimDailyReward: () => void;
  onClaimMilestone: (milestoneDay: number) => void;
  onClose: () => void;
}

export const GoalTrackModal: React.FC<GoalTrackModalProps> = ({
  hero,
  onSelectTrack,
  onClaimDailyReward,
  onClaimMilestone,
  onClose,
}) => {
  const [choosingTrack, setChoosingTrack] = useState<boolean>(!hero.goalTrack);
  const [notice, setNotice] = useState<string | null>(null);

  const trackState = hero.goalTrack ?? null;
  const activeDef = trackState ? GOAL_TRACKS[trackState.trackId] : null;
  const dailySummary = trackState ? getGoalTrackDailySummary(trackState) : null;

  const completedCount = dailySummary?.synced.completedDays.length ?? 0;
  const dp = dailySummary?.synced.dailyProgress;

  const handlePickTrack = (trackId: GoalTrackId) => {
    playLevelUp();
    onSelectTrack(trackId);
    setChoosingTrack(false);
    setNotice(`Đã kích hoạt lộ trình: ${GOAL_TRACKS[trackId].titleVi}!`);
  };

  const handleClaimDaily = () => {
    playVictory();
    onClaimDailyReward();
    setNotice(
      `Tuyệt vời! Bạn đã nhận +${GOAL_TRACK_DAILY_REWARD_GOLD} Vàng và hoàn thành Ngày ${Math.min(
        GOAL_TRACK_TOTAL_DAYS,
        completedCount + 1
      )}/30!`
    );
  };

  const handleClaimMilestone = (day: number) => {
    playLevelUp();
    onClaimMilestone(day);
    setNotice(
      `Đã mở Rương Mốc Ngày ${day}: +${GOAL_TRACK_MILESTONE_REWARD.summonTickets} Cuộn Triệu Hồi & +${GOAL_TRACK_MILESTONE_REWARD.runeShards} Mảnh Cổ Ngữ!`
    );
  };

  const missions = dp
    ? [
        {
          id: 'battles',
          labelVi: 'Chiến thắng trận đấu bất kỳ',
          current: dp.battlesWon,
          target: GOAL_TRACK_DAILY_TARGETS.battlesWon,
          hintVi: 'Thắng 2 trận trên Bản đồ, Hầm Ngục, Tháp hoặc Boss Rush.',
        },
        {
          id: 'write_voice',
          labelVi: 'Thực hiện Trọng Kích Viết hoặc Hô Chú Ngữ',
          current: dp.writingOrVoiceCount,
          target: GOAL_TRACK_DAILY_TARGETS.writingOrVoiceCount,
          hintVi: 'Tung ít nhất 1 chiêu Viết câu AI hoặc Hô Chú Ngữ (Voice Chant).',
        },
        {
          id: 'review_ai',
          labelVi: 'Hoàn thành Flashcard Blitz hoặc Hầm Ngục AI',
          current: dp.reviewOrAiDungeonCount,
          target: GOAL_TRACK_DAILY_TARGETS.reviewOrAiDungeonCount,
          hintVi: 'Chơi 1 lượt Flashcard Blitz trong Sổ từ vựng hoặc thắng Hầm Ngục AI.',
        },
      ]
    : [];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="goal-track-title"
      className="fixed inset-0 z-50 bg-black/80 backdrop-blur-xs flex items-center justify-center p-4"
    >
      <div className="pixel-panel w-full max-w-3xl max-h-[92vh] overflow-y-auto p-5 sm:p-6 space-y-5 relative bg-[#1c2236] border-emerald-400/70">
        <button
          type="button"
          onClick={onClose}
          aria-label="Đóng Lộ Trình 30 Ngày"
          className="absolute top-4 right-4 text-slate-400 hover:text-white cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>

        {/* Header */}
        <div className="flex flex-wrap items-start justify-between gap-3 pr-8">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 bg-[#121624] border-2 border-emerald-400/70 flex items-center justify-center text-emerald-300 shrink-0">
              <Target className="w-6 h-6" aria-hidden="true" />
            </div>
            <div>
              <h2
                id="goal-track-title"
                className="font-pixel text-sm sm:text-base text-emerald-300"
              >
                Lộ Trình Mục Tiêu 30 Ngày
              </h2>
              <p className="text-xs text-slate-300">
                {activeDef && !choosingTrack
                  ? `${activeDef.titleVi} · Đã hoàn thành ${completedCount}/${GOAL_TRACK_TOTAL_DAYS} ngày`
                  : 'Chọn 1 mục tiêu tiếng Anh để nhận nhiệm vụ hằng ngày & rương mốc tuần.'}
              </p>
            </div>
          </div>

          {trackState && (
            <button
              type="button"
              onClick={() => {
                playClick();
                setChoosingTrack((prev) => !prev);
              }}
              className="pixel-btn inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#121624] hover:bg-[#262e47] border-[#4b5b87] text-slate-200 text-xs font-bold cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>{choosingTrack ? 'Quay lại lộ trình' : 'Đổi mục tiêu'}</span>
            </button>
          )}
        </div>

        {notice && (
          <div className="p-3 bg-emerald-950/60 border-2 border-emerald-400/70 text-emerald-200 text-xs font-semibold">
            {notice}
          </div>
        )}

        {/* Track Selection View */}
        {choosingTrack || !trackState || !activeDef || !dailySummary ? (
          <div className="space-y-4">
            <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
              Chọn 1 trong 3 lộ trình bên dưới. Bạn luôn có thể đổi mục tiêu bất cứ lúc nào mà vẫn giữ nguyên số ngày đã tích lũy!
            </p>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {GOAL_TRACK_LIST.map((track) => {
                const isCurrent = trackState?.trackId === track.id;
                return (
                  <div
                    key={track.id}
                    className={`p-4 bg-[#121624] border-2 flex flex-col justify-between gap-4 ${
                      isCurrent ? 'border-amber-400' : 'border-[#343e5c]'
                    }`}
                  >
                    <div className="space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className="px-2 py-0.5 text-[10px] font-mono-num font-bold bg-[#1c2236] border"
                          style={{
                            color: track.accentColor,
                            borderColor: track.accentColor,
                          }}
                        >
                          {track.cefrBadge}
                        </span>
                        {isCurrent && (
                          <span className="text-[10px] font-pixel text-amber-300">
                            ĐANG CHỌN
                          </span>
                        )}
                      </div>

                      <h3
                        className="font-pixel text-xs sm:text-sm leading-snug"
                        style={{ color: track.accentColor }}
                      >
                        {track.titleVi}
                      </h3>

                      <p className="text-xs text-slate-300 leading-relaxed">
                        {track.summaryVi}
                      </p>

                      <ul className="space-y-1 text-[11px] text-slate-400">
                        {track.focusTipsVi.map((tip, i) => (
                          <li key={i} className="flex items-start gap-1.5">
                            <span className="text-emerald-400">•</span>
                            <span>{tip}</span>
                          </li>
                        ))}
                      </ul>
                    </div>

                    <button
                      type="button"
                      onClick={() => handlePickTrack(track.id)}
                      className="pixel-btn w-full py-2 px-3 bg-emerald-500 hover:bg-emerald-400 text-[#121624] text-xs font-bold cursor-pointer"
                    >
                      {isCurrent ? 'Giữ lộ trình này' : 'Chọn lộ trình này'}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        ) : (
          <div className="space-y-5">
            {/* Active Track Info Banner */}
            <div
              className="p-4 bg-[#121624] border-2 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              style={{ borderColor: activeDef.accentColor }}
            >
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className="font-pixel text-xs sm:text-sm"
                    style={{ color: activeDef.accentColor }}
                  >
                    {activeDef.titleVi}
                  </span>
                  <span className="px-2 py-0.5 text-[10px] font-mono-num bg-[#1c2236] border border-[#343e5c] text-slate-300">
                    Bắt đầu: {dailySummary.synced.startedAt}
                  </span>
                </div>
                <p className="text-xs text-slate-300">{activeDef.summaryVi}</p>
              </div>
              <div className="text-left sm:text-right font-mono-num shrink-0">
                <div className="font-pixel text-lg text-emerald-400">
                  {completedCount}/{GOAL_TRACK_TOTAL_DAYS}
                </div>
                <div className="text-[11px] text-slate-400">Ngày hoàn thành</div>
              </div>
            </div>

            {/* Today's 3 Missions */}
            <section className="p-4 bg-[#121624] border-2 border-[#343e5c] space-y-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="font-pixel text-xs sm:text-sm text-amber-300">
                  Nhiệm Vụ Hôm Nay ({dailySummary.tasksCompleted}/3) ·{' '}
                  {dailySummary.synced.dailyProgress.date}
                </h3>
                <button
                  type="button"
                  disabled={!dailySummary.canClaimToday}
                  onClick={handleClaimDaily}
                  className={`pixel-btn inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${
                    dailySummary.synced.dailyProgress.claimed
                      ? 'bg-emerald-950/60 border-emerald-500/60 text-emerald-300'
                      : dailySummary.canClaimToday
                        ? 'bg-amber-500 hover:bg-amber-400 text-[#121624]'
                        : 'bg-[#262e47] border-[#4b5b87] text-slate-300'
                  }`}
                >
                  {dailySummary.synced.dailyProgress.claimed ? (
                    <>
                      <CheckCircle2 className="w-4 h-4" />
                      <span>Đã nhận hôm nay</span>
                    </>
                  ) : (
                    <>
                      <Coins className="w-4 h-4" />
                      <span>
                        Nhận Thưởng Hôm Nay (+{GOAL_TRACK_DAILY_REWARD_GOLD} Vàng)
                      </span>
                    </>
                  )}
                </button>
              </div>

              <div className="space-y-2.5">
                {missions.map((m) => {
                  const capped = Math.min(m.current, m.target);
                  const pct = Math.round((capped / m.target) * 100);
                  const done = capped >= m.target;
                  return (
                    <div
                      key={m.id}
                      className={`p-3 bg-[#1c2236] border ${
                        done ? 'border-emerald-400/70' : 'border-[#343e5c]'
                      } space-y-1.5`}
                    >
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span
                          className={`font-semibold flex items-center gap-1.5 ${
                            done ? 'text-emerald-300' : 'text-white'
                          }`}
                        >
                          {done && <Check className="w-3.5 h-3.5 shrink-0" />}
                          <span>{m.labelVi}</span>
                        </span>
                        <span className="font-mono-num font-bold text-amber-300">
                          {capped}/{m.target}
                        </span>
                      </div>
                      <div className="h-2 bg-[#121624] border border-[#343e5c] overflow-hidden">
                        <div
                          className={`h-full transition-all ${
                            done ? 'bg-emerald-400' : 'bg-sky-400'
                          }`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                      <p className="text-[11px] text-slate-400">{m.hintVi}</p>
                    </div>
                  );
                })}
              </div>
            </section>

            {/* 30-Day Progress Grid */}
            <section className="p-4 bg-[#121624] border-2 border-[#343e5c] space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="font-pixel text-xs sm:text-sm text-white">
                  Bản Đồ 30 Ngày Chinh Phục
                </h3>
                <span className="text-[11px] text-slate-400">
                  Mốc rương đặc biệt tại Ngày 7 · 14 · 21 · 30
                </span>
              </div>

              <div className="grid grid-cols-5 sm:grid-cols-10 gap-2">
                {Array.from({ length: GOAL_TRACK_TOTAL_DAYS }, (_, idx) => {
                  const dayNum = idx + 1;
                  const isDone = dayNum <= completedCount;
                  const isMilestone = (
                    GOAL_TRACK_MILESTONES as readonly number[]
                  ).includes(dayNum);
                  return (
                    <div
                      key={dayNum}
                      title={
                        isDone
                          ? `Ngày ${dayNum}: Đã hoàn thành (${dailySummary.synced.completedDays[idx]})`
                          : isMilestone
                            ? `Mốc Ngày ${dayNum}: +1 Cuộn Triệu Hồi & +5 Mảnh Cổ Ngữ`
                            : `Ngày ${dayNum}: Chưa hoàn thành`
                      }
                      className={`h-11 flex flex-col items-center justify-center border-2 font-mono-num text-xs font-bold relative ${
                        isDone
                          ? 'bg-emerald-500/25 border-emerald-400 text-emerald-200'
                          : isMilestone
                            ? 'bg-amber-950/40 border-amber-400/70 text-amber-300'
                            : 'bg-[#1c2236] border-[#343e5c] text-slate-400'
                      }`}
                    >
                      <span>{dayNum}</span>
                      {isDone ? (
                        <Check className="w-3 h-3 text-emerald-300" />
                      ) : isMilestone ? (
                        <Crown className="w-3 h-3 text-amber-400" />
                      ) : null}
                    </div>
                  );
                })}
              </div>
            </section>

            {/* Weekly Milestones (7, 14, 21, 30) */}
            <section className="p-4 bg-[#121624] border-2 border-[#343e5c] space-y-3">
              <div className="flex items-center gap-2 font-pixel text-xs sm:text-sm text-amber-300">
                <Gift className="w-4 h-4" />
                <span>Phần Thưởng Mốc Tuần (+1 Cuộn Triệu Hồi &amp; +5 Mảnh Cổ Ngữ)</span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                {GOAL_TRACK_MILESTONES.map((day) => {
                  const unlocked = completedCount >= day;
                  const claimed =
                    dailySummary.synced.claimedMilestones.includes(day);
                  const canClaim = unlocked && !claimed;

                  return (
                    <div
                      key={day}
                      className={`p-3 bg-[#1c2236] border-2 flex flex-col justify-between gap-3 ${
                        claimed
                          ? 'border-emerald-500/60'
                          : canClaim
                            ? 'border-amber-400 shadow-[0_0_16px_rgba(251,191,36,0.2)]'
                            : 'border-[#343e5c]'
                      }`}
                    >
                      <div className="space-y-1">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-pixel text-amber-300">
                            Ngày {day}
                          </span>
                          <span className="font-mono-num text-[11px] text-slate-400">
                            {Math.min(completedCount, day)}/{day}
                          </span>
                        </div>
                        <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono-num text-slate-200 pt-1">
                          <span className="inline-flex items-center gap-1 text-yellow-300">
                            <Ticket className="w-3.5 h-3.5" />+
                            {GOAL_TRACK_MILESTONE_REWARD.summonTickets} Cuộn
                          </span>
                          <span className="inline-flex items-center gap-1 text-sky-300">
                            <Sparkles className="w-3.5 h-3.5" />+
                            {GOAL_TRACK_MILESTONE_REWARD.runeShards} Mảnh
                          </span>
                        </div>
                      </div>

                      <button
                        type="button"
                        disabled={!canClaim}
                        onClick={() => handleClaimMilestone(day)}
                        className={`pixel-btn w-full py-1.5 px-2 text-xs font-bold cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${
                          claimed
                            ? 'bg-emerald-950/70 border-emerald-500/60 text-emerald-300'
                            : canClaim
                              ? 'bg-amber-500 hover:bg-amber-400 text-[#121624]'
                              : 'bg-[#121624] border-[#343e5c] text-slate-400'
                        }`}
                      >
                        {claimed
                          ? 'Đã nhận mốc'
                          : canClaim
                            ? 'Nhận Mốc Tuần'
                            : `Còn ${day - completedCount} ngày`}
                      </button>
                    </div>
                  );
                })}
              </div>
            </section>
          </div>
        )}
      </div>
    </div>
  );
};
