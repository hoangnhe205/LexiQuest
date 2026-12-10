import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Clock,
  RotateCcw,
  ShieldAlert,
  Sparkles,
  Zap,
} from 'lucide-react';
import {
  playClick,
  playCrit,
  playDamage,
  playGemSocket,
} from '../utils/sfx8bit';
import {
  verifySyntaxOrder,
  type SyntaxPuzzle,
} from '../utils/voiceAndSyntax';

export interface SyntaxWeaverResult {
  success: boolean;
  timedOut: boolean;
  assembledText: string;
}

export interface SyntaxWeaverMiniGameProps {
  puzzle: SyntaxPuzzle;
  enemyNameVi: string;
  enemyKind: 'elite' | 'boss';
  durationSec?: number;
  onResolve: (result: SyntaxWeaverResult) => void;
}

export const SyntaxWeaverMiniGame: React.FC<SyntaxWeaverMiniGameProps> = ({
  puzzle,
  enemyNameVi,
  enemyKind,
  durationSec = 12,
  onResolve,
}) => {
  const totalMs = Math.max(3, durationSec) * 1000;
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [timeLeftMs, setTimeLeftMs] = useState<number>(totalMs);
  const [status, setStatus] = useState<'active' | 'broken' | 'failed'>('active');

  const resolvedRef = useRef(false);
  const selectedIdsRef = useRef<string[]>([]);
  selectedIdsRef.current = selectedIds;
  const onResolveRef = useRef(onResolve);
  onResolveRef.current = onResolve;
  const finishTimerRef = useRef<number | null>(null);

  const chunkMap = useMemo(
    () => new Map(puzzle.chunks.map((chunk) => [chunk.id, chunk])),
    [puzzle.chunks]
  );

  useEffect(() => {
    return () => {
      if (finishTimerRef.current !== null) {
        window.clearTimeout(finishTimerRef.current);
      }
    };
  }, []);

  const finalize = (ids: string[], timedOut: boolean) => {
    if (resolvedRef.current) return;
    resolvedRef.current = true;

    const assembledText = ids
      .map((id) => chunkMap.get(id)?.text ?? '')
      .filter(Boolean)
      .join(' ');
    const success = !timedOut && verifySyntaxOrder(ids, puzzle);

    setStatus(success ? 'broken' : 'failed');

    if (success) {
      playGemSocket();
      playCrit();
    } else {
      playDamage();
    }

    finishTimerRef.current = window.setTimeout(() => {
      onResolveRef.current({
        success,
        timedOut,
        assembledText,
      });
    }, 380);
  };

  // Đếm ngược 12 giây (cập nhật mỗi 100ms)
  useEffect(() => {
    if (status !== 'active') return;
    const interval = window.setInterval(() => {
      setTimeLeftMs((prev) => Math.max(0, prev - 100));
    }, 100);

    return () => window.clearInterval(interval);
  }, [status]);

  // Hết giờ -> tự chấm thất bại
  useEffect(() => {
    if (timeLeftMs <= 0 && !resolvedRef.current) {
      finalize(selectedIdsRef.current, true);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [timeLeftMs]);

  const handlePickChunk = (id: string) => {
    if (status !== 'active' || resolvedRef.current) return;
    if (selectedIds.includes(id)) return;

    playClick();
    const nextIds = [...selectedIds, id];
    setSelectedIds(nextIds);

    // Tự chấm ngay khi ghép đủ toàn bộ mảnh
    if (nextIds.length === puzzle.chunks.length) {
      finalize(nextIds, false);
    }
  };

  const handleRemoveChunk = (id: string) => {
    if (status !== 'active' || resolvedRef.current) return;
    playClick();
    setSelectedIds((prev) => prev.filter((item) => item !== id));
  };

  const handleClearAll = () => {
    if (status !== 'active' || resolvedRef.current || selectedIds.length === 0) {
      return;
    }
    playClick();
    setSelectedIds([]);
  };

  const handleConfirm = () => {
    if (status !== 'active' || resolvedRef.current || selectedIds.length === 0) {
      return;
    }
    playClick();
    finalize(selectedIds, false);
  };

  const timerPct = Math.max(0, Math.min(100, (timeLeftMs / totalMs) * 100));
  const isUrgent = timeLeftMs <= 3500;
  const isWarning = timeLeftMs <= 6000 && !isUrgent;
  const bonusPct = enemyKind === 'boss' ? 18 : 22;

  return (
    <div
      className={`pixel-panel p-4 sm:p-5 space-y-4 bg-[#1c2236] border-2 transition-colors ${
        status === 'broken'
          ? 'border-emerald-400 shadow-[0_0_24px_rgba(16,185,129,0.35)]'
          : status === 'failed'
            ? 'border-rose-500 shadow-[0_0_24px_rgba(244,63,94,0.35)]'
            : 'border-amber-400/90 shadow-[0_0_20px_rgba(245,158,11,0.22)]'
      }`}
    >
      {/* Header & Alert Banner */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#343e5c] pb-3">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 bg-amber-500/20 border border-amber-400 text-amber-300 font-pixel text-[11px] uppercase">
              <ShieldAlert className="w-3.5 h-3.5 shrink-0" />
              GHÉP CỔ NGỮ · PHÁ GIÁP
            </span>
            <span className="text-xs font-semibold text-rose-300">
              {enemyNameVi} dựng Giáp Cổ Ngữ!
            </span>
          </div>
          <p className="text-xs text-slate-300">
            Ghép đúng trật tự câu trong {durationSec}s để vỡ giáp, gây{' '}
            <strong className="text-amber-300">+{bonusPct}% Max HP</strong> sát thương &amp;{' '}
            <strong className="text-emerald-300">Choáng 1 lượt</strong>.
          </p>
        </div>

        <div
          className={`flex items-center gap-1.5 px-3 py-1.5 bg-[#121624] border-2 font-mono-num font-bold text-sm sm:text-base shrink-0 ${
            isUrgent
              ? 'border-rose-500 text-rose-300 animate-pulse'
              : isWarning
                ? 'border-amber-400 text-amber-300'
                : 'border-sky-400 text-sky-300'
          }`}
        >
          <Clock className="w-4 h-4" />
          <span>{(timeLeftMs / 1000).toFixed(1)}s</span>
        </div>
      </div>

      {/* Countdown Bar */}
      <div className="space-y-1">
        <div className="h-3 bg-[#121624] border-2 border-[#343e5c] overflow-hidden">
          <div
            className={`h-full transition-transform duration-100 origin-left ${
              status === 'broken'
                ? 'bg-emerald-400'
                : status === 'failed' || isUrgent
                  ? 'bg-rose-500'
                  : isWarning
                    ? 'bg-amber-400'
                    : 'bg-sky-400'
            }`}
            style={{ transform: `scaleX(${timerPct / 100})` }}
          />
        </div>
      </div>

      {/* Vietnamese Meaning Hint */}
      <div className="p-3 bg-[#121624] border border-[#343e5c] flex items-start gap-2.5 text-xs sm:text-sm">
        <Sparkles className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
        <div>
          <span className="text-slate-400 font-semibold">Nghĩa gợi ý: </span>
          <span className="text-slate-100 font-medium">{puzzle.hintVi}</span>
        </div>
      </div>

      {/* Top Answer Tray */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between text-xs text-slate-400">
          <span>
            Khay đáp án đang ghép (bấm vào thẻ đã ghép để trả xuống):
          </span>
          <span className="font-mono-num text-amber-300 font-semibold">
            {selectedIds.length}/{puzzle.chunks.length} mảnh
          </span>
        </div>

        <div
          className={`min-h-[68px] p-3 bg-[#121624] border-2 border-dashed flex flex-wrap items-center gap-2 transition-colors ${
            status === 'broken'
              ? 'border-emerald-400 bg-emerald-950/30'
              : status === 'failed'
                ? 'border-rose-500 bg-rose-950/30'
                : 'border-[#4b5b87]'
          }`}
        >
          {selectedIds.length === 0 ? (
            <span className="text-xs sm:text-sm text-slate-500 italic">
              Chạm vào các thẻ mảnh cổ ngữ bên dưới theo đúng trật tự câu tiếng Anh...
            </span>
          ) : (
            selectedIds.map((id, idx) => {
              const chunk = chunkMap.get(id);
              if (!chunk) return null;
              return (
                <button
                  key={`${id}_${idx}`}
                  type="button"
                  disabled={status !== 'active'}
                  onClick={() => handleRemoveChunk(id)}
                  className={`pixel-btn px-3 py-1.5 text-xs sm:text-sm font-semibold cursor-pointer disabled:cursor-default ${
                    status === 'broken'
                      ? 'bg-emerald-500 text-[#121624] border-emerald-300'
                      : status === 'failed'
                        ? 'bg-rose-900/80 text-rose-100 border-rose-400'
                        : 'bg-sky-950/90 hover:bg-rose-950/80 border-sky-400 hover:border-rose-400 text-sky-100'
                  }`}
                >
                  <span className="font-mono-num text-[10px] opacity-70 mr-1.5">
                    {idx + 1}.
                  </span>
                  {chunk.text}
                </button>
              );
            })
          )}
        </div>
      </div>

      {/* Bottom Available Chunks */}
      <div className="space-y-1.5">
        <div className="text-xs text-slate-400">Các mảnh cổ ngữ:</div>
        <div className="flex flex-wrap gap-2">
          {puzzle.chunks.map((chunk) => {
            const isUsed = selectedIds.includes(chunk.id);
            return (
              <button
                key={chunk.id}
                type="button"
                disabled={isUsed || status !== 'active'}
                onClick={() => handlePickChunk(chunk.id)}
                className={`pixel-btn px-3.5 py-2 text-xs sm:text-sm font-semibold transition-all ${
                  isUsed
                    ? 'bg-[#121624] border-[#232b44] text-slate-600 opacity-45 cursor-default'
                    : 'bg-[#262e47] hover:bg-[#323d5e] border-[#4b5b87] hover:border-amber-400 text-white cursor-pointer'
                }`}
              >
                {chunk.text}
              </button>
            );
          })}
        </div>
      </div>

      {/* Status banner on instant resolve */}
      {status === 'broken' && (
        <div className="p-2.5 bg-emerald-950/70 border border-emerald-400 text-emerald-200 font-pixel text-xs text-center">
          CỔ NGỮ ĐỒNG ĐIỆU · GIÁP ĐÃ VỠ TAN!
        </div>
      )}
      {status === 'failed' && (
        <div className="p-2.5 bg-rose-950/70 border border-rose-400 text-rose-200 font-pixel text-xs text-center">
          GIÁP CỔ NGỮ PHẢN ĐÒN!
        </div>
      )}

      {/* Action Buttons */}
      <div className="flex flex-wrap items-center justify-between gap-3 pt-1 border-t border-[#343e5c]">
        <button
          type="button"
          disabled={status !== 'active' || selectedIds.length === 0}
          onClick={handleClearAll}
          className="pixel-btn inline-flex items-center gap-1.5 px-3.5 py-2 bg-[#121624] hover:bg-[#262e47] border-[#343e5c] text-slate-300 hover:text-white text-xs sm:text-sm font-semibold cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          <span>Xóa hết</span>
        </button>

        <button
          type="button"
          disabled={status !== 'active' || selectedIds.length === 0}
          onClick={handleConfirm}
          className="pixel-btn inline-flex items-center gap-2 px-4 sm:px-5 py-2.5 bg-amber-500 hover:bg-amber-400 text-[#121624] text-xs sm:text-sm font-bold cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
        >
          <Zap className="w-4 h-4" />
          <span>Kích Hoạt Phá Giáp</span>
        </button>
      </div>
    </div>
  );
};
