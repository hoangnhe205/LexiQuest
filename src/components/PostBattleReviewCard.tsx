import React, { useMemo, useState } from 'react';
import {
  Brain,
  CheckCircle2,
  Loader2,
  Sparkles,
  Sprout,
} from 'lucide-react';
import { apiUrl } from '../utils/apiConfig';
import {
  buildFallbackMistakeReview,
  deduplicateBattleMistakes,
  type BattleMistakeRecord,
  type PostBattleReviewResult,
} from '../utils/postBattleCoach';
import { playClick, playLevelUp } from '../utils/sfx8bit';

interface PostBattleReviewCardProps {
  mistakes: BattleMistakeRecord[];
  stageName: string;
  outcome: 'victory' | 'defeat';
  onAddMistakesToCursedQueue?: (mistakes: BattleMistakeRecord[]) => number;
}

export const PostBattleReviewCard: React.FC<PostBattleReviewCardProps> = ({
  mistakes,
  stageName,
  outcome,
  onAddMistakesToCursedQueue,
}) => {
  const dedupedMistakes = useMemo(
    () => deduplicateBattleMistakes(mistakes, 5),
    [mistakes]
  );

  const [loading, setLoading] = useState(false);
  const [review, setReview] = useState<PostBattleReviewResult | null>(null);
  const [addedToSrsCount, setAddedToSrsCount] = useState<number | null>(null);

  if (dedupedMistakes.length === 0) {
    return null;
  }

  const handleRequestReview = async () => {
    if (loading || review) return;
    playClick();
    setLoading(true);

    try {
      const res = await fetch(apiUrl('/api/battle/review-mistakes'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mistakes: dedupedMistakes,
          stageName,
          outcome,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.diagnosisVi) {
        setReview(buildFallbackMistakeReview(dedupedMistakes, outcome));
      } else {
        setReview(data as PostBattleReviewResult);
      }
      playLevelUp();
    } catch {
      setReview(buildFallbackMistakeReview(dedupedMistakes, outcome));
      playLevelUp();
    } finally {
      setLoading(false);
    }
  };

  const handleAddToSrs = () => {
    if (!onAddMistakesToCursedQueue || addedToSrsCount !== null) return;
    playClick();
    const added = onAddMistakesToCursedQueue(dedupedMistakes);
    setAddedToSrsCount(added);
  };

  return (
    <div className="pixel-panel p-4 bg-[#121624] border-2 border-sky-400/75 space-y-3 text-left">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
        <div className="flex items-center gap-2 min-w-0">
          <Brain className="w-4 h-4 text-sky-300 shrink-0" aria-hidden="true" />
          <div className="min-w-0">
            <div className="font-pixel text-xs text-sky-300">
              AI Chữa Bài Sau Trận (Post-Battle Coach)
            </div>
            <div className="text-[11px] text-slate-400 truncate">
              Ghi nhận {dedupedMistakes.length} lỗi tiêu biểu:{" "}
              {dedupedMistakes.map((m) => m.focusWord).join(', ')}
            </div>
          </div>
        </div>

        {!review && (
          <button
            type="button"
            disabled={loading}
            onClick={handleRequestReview}
            className="pixel-btn inline-flex items-center justify-center gap-1.5 px-3.5 py-2 bg-sky-500 hover:bg-sky-400 disabled:opacity-50 text-[#121624] text-xs font-bold whitespace-nowrap cursor-pointer shrink-0"
          >
            {loading ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                <span>Đang phân tích lỗi...</span>
              </>
            ) : (
              <>
                <Sparkles className="w-3.5 h-3.5" />
                <span>🧠 AI Chữa Nhanh {dedupedMistakes.length} Lỗi Vừa Mắc</span>
              </>
            )}
          </button>
        )}
      </div>

      {review && (
        <div className="space-y-3 pt-2 border-t border-[#2c3654]">
          <div className="p-2.5 bg-[#1c2236] border border-sky-400/40 text-xs sm:text-sm text-slate-200 leading-relaxed">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
              <strong className="text-sky-300">Chẩn đoán nhanh:</strong>
              {review.fallback && (
                <span className="px-1.5 py-0.5 text-[10px] font-bold bg-amber-950/70 border border-amber-400/50 text-amber-200">
                  Phân tích cục bộ
                </span>
              )}
            </div>
            <p>{review.diagnosisVi}</p>
          </div>

          <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
            {review.mistakeBreakdowns.map((item, idx) => (
              <div
                key={`${item.focusWord}-${idx}`}
                className="p-2.5 bg-[#1c2236] border border-[#343e5c] space-y-1 text-xs"
              >
                <div className="font-bold text-amber-300">
                  {idx + 1}. {item.focusWord}
                </div>
                <div className="text-slate-200">{item.whyWrongVi}</div>
                <div className="text-emerald-300">
                  <strong>Mẹo nhớ:</strong> {item.memoryTipVi}
                </div>
                <div className="text-[11px] text-slate-400 italic">
                  VD: &ldquo;{item.exampleEn}&rdquo;
                </div>
              </div>
            ))}
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pt-1">
            <p className="text-[11px] sm:text-xs text-amber-200">
              <strong>Hướng ôn tiếp:</strong> {review.nextFocusVi}
            </p>

            {onAddMistakesToCursedQueue && (
              <button
                type="button"
                disabled={addedToSrsCount !== null}
                onClick={handleAddToSrs}
                className={`pixel-btn inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-bold whitespace-nowrap cursor-pointer shrink-0 ${
                  addedToSrsCount !== null
                    ? 'bg-emerald-950/70 border-emerald-400 text-emerald-300'
                    : 'bg-emerald-500 hover:bg-emerald-400 text-[#121624]'
                }`}
              >
                {addedToSrsCount !== null ? (
                  <>
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>
                      {addedToSrsCount > 0
                        ? `Đã thêm ${addedToSrsCount} từ vào Hàng Chờ SRS`
                        : 'Các từ này đã có trong Hàng Chờ SRS'}
                    </span>
                  </>
                ) : (
                  <>
                    <Sprout className="w-3.5 h-3.5" />
                    <span>🌱 Đưa Từ Sai Vào Hàng Chờ Bị Nguyền / Vườn SRS</span>
                  </>
                )}
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
