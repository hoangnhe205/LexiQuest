import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  BarChart3,
  BookOpen,
  Calendar,
  CheckCircle2,
  Flame,
  Target,
  X,
  Zap,
} from 'lucide-react';
import type { HeroSaveState } from '../types/game';
import {
  buildActivityHeatmap,
  computeLearningOverview,
  getEffectiveLearningActivity,
  getTopWeakWords,
  type HeatmapDayCell,
} from '../utils/learningAnalytics';
import { playClick } from '../utils/sfx8bit';

interface LearningAnalyticsModalProps {
  hero: HeroSaveState;
  onQuickReviewWeakWords: (wordKeys: string[]) => void;
  onClose: () => void;
}

const WEEKDAY_ROWS: Array<{ rowIndex: number; label: string }> = [
  { rowIndex: 0, label: 'T2' },
  { rowIndex: 1, label: '' },
  { rowIndex: 2, label: 'T4' },
  { rowIndex: 3, label: '' },
  { rowIndex: 4, label: 'T6' },
  { rowIndex: 5, label: '' },
  { rowIndex: 6, label: 'CN' },
];

const HEATMAP_LEVEL_CLASSES: Record<0 | 1 | 2 | 3 | 4, string> = {
  0: 'bg-[#121624] border-[#2c3654]',
  1: 'bg-teal-950/95 border-teal-600/75',
  2: 'bg-teal-600/85 border-teal-300/80',
  3: 'bg-cyan-400/90 border-cyan-200 shadow-[0_0_6px_rgba(34,211,238,0.35)]',
  4: 'bg-violet-400 border-fuchsia-200 shadow-[0_0_8px_rgba(167,139,250,0.55)]',
};

export const LearningAnalyticsModal: React.FC<LearningAnalyticsModalProps> = ({
  hero,
  onQuickReviewWeakWords,
  onClose,
}) => {
  const effectiveActivity = useMemo(() => getEffectiveLearningActivity(hero), [hero]);
  const overview = useMemo(() => computeLearningOverview(hero), [hero]);
  const heatmap = useMemo(
    () => buildActivityHeatmap(effectiveActivity, 12),
    [effectiveActivity]
  );
  const topWeakWords = useMemo(() => getTopWeakWords(hero.lexicon, 5), [hero.lexicon]);

  const todayCell = useMemo(() => {
    for (const week of heatmap.weeks) {
      for (const cell of week) {
        if (cell.isToday) return cell;
      }
    }
    return null;
  }, [heatmap]);

  const [activeCell, setActiveCell] = useState<HeatmapDayCell | null>(todayCell);

  useEffect(() => {
    setActiveCell(todayCell);
  }, [todayCell]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const monthLabelByCol = useMemo(() => {
    const map = new Map<number, string>();
    for (const item of heatmap.monthLabels) {
      map.set(item.colIndex, item.label);
    }
    return map;
  }, [heatmap.monthLabels]);

  const handleQuickReview = () => {
    if (topWeakWords.length === 0) return;
    playClick();
    onQuickReviewWeakWords(topWeakWords.map((item) => item.key));
  };

  const quickReviewLabel =
    topWeakWords.length === 5 || topWeakWords.length === 0
      ? 'Ôn Nhanh 5 Từ Này'
      : `Ôn Nhanh ${topWeakWords.length} Từ Này`;

  const activeCellAccPct =
    activeCell && activeCell.correctCount + activeCell.wrongCount > 0
      ? Math.round(
          (activeCell.correctCount / (activeCell.correctCount + activeCell.wrongCount)) * 100
        )
      : null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="learning-analytics-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          onClose();
        }
      }}
      className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-2.5 sm:p-4 overflow-y-auto"
    >
      <div className="pixel-panel w-full max-w-3xl max-h-[92vh] overflow-y-auto bg-[#121624] border-2 border-[#343e5c] p-4 sm:p-6 space-y-5 relative my-auto">
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b-2 border-[#343e5c] pb-3.5">
          <div className="flex items-start gap-3 min-w-0">
            <div className="w-10 h-10 shrink-0 bg-[#1c2236] border-2 border-cyan-400/70 flex items-center justify-center text-cyan-300">
              <BarChart3 className="w-5 h-5" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <h2
                id="learning-analytics-title"
                className="font-pixel text-sm sm:text-lg text-white leading-snug"
              >
                Bảng Phân Tích Học Tập
              </h2>
              <p className="text-xs sm:text-sm text-slate-400 mt-0.5">
                Thống kê tiến độ từ vựng, biểu đồ nhiệt 12 tuần và danh sách từ cần ôn gấp.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng bảng phân tích học tập"
            className="pixel-btn p-2 bg-[#1c2236] hover:bg-[#262e47] border-[#343e5c] text-slate-300 hover:text-white shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-amber-400"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        {/* 1. Thẻ Tổng Quan */}
        <section aria-label="Thẻ tổng quan học tập" className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="pixel-panel bg-[#1c2236] p-3.5 sm:p-4 space-y-1.5 border-emerald-500/40">
            <div className="flex items-center justify-between text-xs text-slate-300">
              <span>Tổng từ đã thu thập</span>
              <BookOpen className="w-4 h-4 text-emerald-400 shrink-0" aria-hidden="true" />
            </div>
            <div className="font-pixel text-2xl text-emerald-300 font-mono-num">
              {overview.totalWords}
            </div>
            <div className="text-[11px] text-slate-400 font-mono-num">
              {overview.masteredWords} từ đạt Hạng Vàng
            </div>
          </div>

          <div className="pixel-panel bg-[#1c2236] p-3.5 sm:p-4 space-y-1.5 border-amber-500/40">
            <div className="flex items-center justify-between text-xs text-slate-300">
              <span>Chuỗi ngày học (Streak)</span>
              <Flame className="w-4 h-4 text-orange-400 shrink-0" aria-hidden="true" />
            </div>
            <div className="font-pixel text-2xl text-amber-300 font-mono-num">
              {overview.currentStreak} ngày
            </div>
            <div className="text-[11px] text-slate-400 font-mono-num">
              Kỷ lục dài nhất: {overview.longestStreak} ngày
            </div>
          </div>

          <div className="pixel-panel bg-[#1c2236] p-3.5 sm:p-4 space-y-1.5 border-cyan-500/40">
            <div className="flex items-center justify-between text-xs text-slate-300">
              <span>Tỷ lệ chính xác tổng</span>
              <Target className="w-4 h-4 text-cyan-400 shrink-0" aria-hidden="true" />
            </div>
            <div className="font-pixel text-2xl text-cyan-300 font-mono-num">
              {overview.accuracyPct}%
            </div>
            <div className="text-[11px] text-slate-400 font-mono-num">
              {overview.totalCorrect}/{overview.totalAttempts} lượt trả lời đúng
            </div>
          </div>
        </section>

        {/* 2. Biểu Đồ Nhiệt (Activity Heatmap 12 tuần) */}
        <section
          aria-label="Biểu đồ nhiệt hoạt động 12 tuần gần nhất"
          className="pixel-panel bg-[#1c2236] p-3.5 sm:p-5 space-y-3.5"
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Calendar className="w-4 h-4 text-cyan-300 shrink-0" aria-hidden="true" />
              <h3 className="font-pixel text-xs sm:text-sm text-cyan-200">
                Biểu Đồ Nhiệt · 12 Tuần Gần Nhất
              </h3>
            </div>
            <span className="text-[11px] font-mono-num text-slate-300 bg-[#121624] border border-[#343e5c] px-2.5 py-1 self-start sm:self-auto">
              {heatmap.totalStudiedInRange} lượt học · {heatmap.activeDaysInRange} ngày hoạt động
            </span>
          </div>

          <div className="overflow-x-auto pb-1">
            <div className="inline-block min-w-full sm:min-w-0">
              {/* Month labels row */}
              <div className="flex items-center gap-1.5 mb-1.5 pl-7">
                {heatmap.weeks.map((_, colIdx) => (
                  <div
                    key={colIdx}
                    className="w-4 sm:w-5 text-[10px] font-mono-num text-slate-400 text-left shrink-0"
                  >
                    {monthLabelByCol.get(colIdx) ?? ''}
                  </div>
                ))}
              </div>

              {/* Grid: 7 rows (Mon-Sun) x 12 columns (weeks) */}
              <div className="flex gap-1.5">
                {/* Weekday labels */}
                <div className="flex flex-col gap-1.5 pr-1 shrink-0">
                  {WEEKDAY_ROWS.map((row) => (
                    <div
                      key={row.rowIndex}
                      className="h-4 sm:h-5 w-5 text-[10px] font-mono-num text-slate-400 flex items-center justify-end"
                    >
                      {row.label}
                    </div>
                  ))}
                </div>

                {/* Week columns */}
                {heatmap.weeks.map((week, colIdx) => (
                  <div key={colIdx} className="flex flex-col gap-1.5 shrink-0">
                    {week.map((cell) => {
                      const isSelected = activeCell?.dateKey === cell.dateKey;
                      const tooltipText = cell.isFuture
                        ? `${cell.displayDateVi} (Chưa tới)`
                        : `${cell.displayDateVi}: ${cell.wordsStudied} lượt học`;

                      if (cell.isFuture) {
                        return (
                          <div
                            key={cell.dateKey}
                            title={tooltipText}
                            aria-hidden="true"
                            className="w-4 h-4 sm:w-5 sm:h-5 border border-[#1f263d]/50 bg-[#0d101b]/50"
                          />
                        );
                      }

                      return (
                        <button
                          key={cell.dateKey}
                          type="button"
                          title={tooltipText}
                          aria-label={tooltipText}
                          onMouseEnter={() => setActiveCell(cell)}
                          onFocus={() => setActiveCell(cell)}
                          onClick={() => setActiveCell(cell)}
                          className={`w-4 h-4 sm:w-5 sm:h-5 border transition-transform cursor-pointer focus-visible:outline-2 focus-visible:outline-amber-400 ${
                            HEATMAP_LEVEL_CLASSES[cell.level]
                          } ${
                            isSelected
                              ? 'scale-110 ring-2 ring-amber-400 ring-offset-1 ring-offset-[#1c2236] z-10'
                              : cell.isToday
                                ? 'ring-1 ring-amber-400/80 ring-offset-1 ring-offset-[#1c2236]'
                                : 'hover:scale-110'
                          }`}
                        />
                      );
                    })}
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Tooltip detail bar + Color legend */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pt-2 border-t border-[#2c3654]">
            <div
              role="status"
              aria-live="polite"
              className="text-xs text-slate-200 bg-[#121624] border border-[#2c3654] px-3 py-2 flex flex-wrap items-center gap-x-2 gap-y-1 min-h-[34px]"
            >
              {activeCell ? (
                <>
                  <span className="font-mono-num font-bold text-amber-300">
                    {activeCell.displayDateVi}
                  </span>
                  <span className="text-slate-500">·</span>
                  {activeCell.wordsStudied > 0 ? (
                    <>
                      <span className="font-mono-num font-semibold text-cyan-300">
                        {activeCell.wordsStudied} lượt học
                      </span>
                      {activeCellAccPct !== null && (
                        <>
                          <span className="text-slate-500">·</span>
                          <span className="font-mono-num text-emerald-300">
                            Đúng {activeCell.correctCount}/{activeCell.correctCount + activeCell.wrongCount} ({activeCellAccPct}%)
                          </span>
                        </>
                      )}
                    </>
                  ) : (
                    <span className="text-slate-400">Chưa có lượt học trong ngày này</span>
                  )}
                </>
              ) : (
                <span className="text-slate-400">
                  Di chuột hoặc chạm vào từng ô để xem chi tiết ngày học
                </span>
              )}
            </div>

            <div className="flex items-center gap-1.5 text-[11px] text-slate-400 shrink-0 self-end sm:self-auto">
              <span>Ít</span>
              {([0, 1, 2, 3, 4] as const).map((lvl) => (
                <span
                  key={lvl}
                  aria-hidden="true"
                  className={`w-3.5 h-3.5 border inline-block ${HEATMAP_LEVEL_CLASSES[lvl]}`}
                />
              ))}
              <span>Nhiều</span>
            </div>
          </div>
        </section>

        {/* 3. Top 5 Từ Hay Sai Nhất */}
        <section
          aria-label="Top 5 từ hay sai nhất"
          className="pixel-panel bg-[#1c2236] p-3.5 sm:p-5 space-y-3.5"
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" aria-hidden="true" />
              <h3 className="font-pixel text-xs sm:text-sm text-rose-300">
                Top 5 Từ Hay Sai Nhất
              </h3>
            </div>

            <button
              type="button"
              disabled={topWeakWords.length === 0}
              onClick={handleQuickReview}
              className="pixel-btn min-h-[40px] inline-flex items-center justify-center gap-2 px-4 py-2 bg-amber-500 hover:bg-amber-400 text-[#121624] text-xs sm:text-sm font-bold whitespace-nowrap cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed focus-visible:outline-2 focus-visible:outline-white"
            >
              <Zap className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{quickReviewLabel}</span>
            </button>
          </div>

          {topWeakWords.length === 0 ? (
            <div className="bg-[#121624] border border-emerald-500/40 p-4 flex items-start gap-3 text-xs sm:text-sm text-slate-300">
              <CheckCircle2
                className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5"
                aria-hidden="true"
              />
              <div>
                <div className="font-bold text-emerald-300">
                  Chưa có từ vựng nào bị trả lời sai!
                </div>
                <p className="text-slate-400 mt-0.5">
                  Mỗi khi bạn làm sai một từ trong Trận Đấu, Daily Dungeon, Hầm Ngục AI hoặc Flashcard Blitz, hệ thống sẽ tự động xếp hạng tại đây để bạn ôn nhanh.
                </p>
              </div>
            </div>
          ) : (
            <ul className="space-y-2.5">
              {topWeakWords.map((item, idx) => (
                <li
                  key={item.key}
                  className="bg-[#121624] border border-[#2c3654] hover:border-rose-400/60 transition-colors p-3 sm:p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
                >
                  <div className="flex items-start gap-3 min-w-0">
                    <span className="w-6 h-6 shrink-0 bg-[#1c2236] border border-rose-500/60 font-pixel text-[11px] text-rose-300 flex items-center justify-center mt-0.5">
                      #{idx + 1}
                    </span>
                    <div className="min-w-0 space-y-0.5">
                      <div className="flex flex-wrap items-baseline gap-2">
                        <span className="text-sm sm:text-base font-bold text-white break-words">
                          {item.entry.word}
                        </span>
                        {item.entry.phonetic && (
                          <span className="text-xs font-mono-num text-cyan-300/90">
                            {item.entry.phonetic}
                          </span>
                        )}
                      </div>
                      <div className="text-xs sm:text-sm text-emerald-300">
                        {item.entry.meaningVi}
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0 sm:justify-end pl-9 sm:pl-0">
                    <span className="px-2 py-0.5 text-xs font-mono-num font-bold bg-rose-950/70 border border-rose-500/60 text-rose-300 whitespace-nowrap">
                      Sai {item.entry.wrongCount} lần
                    </span>
                    <span className="px-2 py-0.5 text-xs font-mono-num bg-[#1c2236] border border-amber-500/40 text-amber-300 whitespace-nowrap">
                      {item.wrongRatePct}% sai ({item.entry.wrongCount}/{item.totalAttempts})
                    </span>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
};
