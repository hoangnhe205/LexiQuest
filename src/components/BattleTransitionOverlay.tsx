import React, { useEffect, useRef, useState } from 'react';

export interface BattleTransitionOverlayProps {
  /** Tăng giá trị này mỗi khi vào/ra trận đấu để kích hoạt hiệu ứng Diamond Wipe */
  triggerKey: number;
  fastBattleMode?: boolean;
  /** Tông viền ô thoi (tím cổ ngữ hoặc vàng kim khi gặp Boss) */
  accentTone?: 'violet' | 'gold';
}

export interface DiamondWipePhaseState {
  active: boolean;
  /** Độ che phủ 0..1 (khép lại 0 -> 1 rồi mở ra 1 -> 0) */
  coverage: number;
  phase: 'closing' | 'opening' | 'done';
}

const CANVAS_W = 320;
const CANVAS_H = 180;
const TILE_SIZE = 20;
const COLS = Math.ceil(CANVAS_W / TILE_SIZE);
const ROWS = Math.ceil(CANVAS_H / TILE_SIZE);

function detectReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  try {
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  } catch {
    return false;
  }
}

/**
 * Hàm thuần tính tổng thời lượng chuyển cảnh pixel (ms):
 * - `0` khi `prefers-reduced-motion` bật (bỏ qua hoàn toàn).
 * - `150` khi `fastBattleMode === true`.
 * - `320` mặc định.
 */
export function getTransitionDurationMs(
  fastMode: boolean,
  reducedMotion: boolean
): number {
  if (reducedMotion) return 0;
  return fastMode ? 150 : 320;
}

/**
 * Hàm thuần tính tiến trình đóng/mở của Diamond Wipe theo thời gian trôi qua.
 */
export function computeDiamondWipeProgress(
  elapsedMs: number,
  durationMs: number
): DiamondWipePhaseState {
  if (durationMs <= 0 || elapsedMs < 0 || elapsedMs >= durationMs) {
    return { active: false, coverage: 0, phase: 'done' };
  }
  const u = elapsedMs / durationMs;
  if (u < 0.46) {
    const t = u / 0.46;
    const ease = 1 - (1 - t) * (1 - t);
    return { active: true, coverage: ease, phase: 'closing' };
  }
  if (u <= 0.54) {
    return { active: true, coverage: 1, phase: 'closing' };
  }
  const t = (u - 0.54) / 0.46;
  const ease = 1 - t * t;
  return { active: true, coverage: Math.max(0, ease), phase: 'opening' };
}

/**
 * Vẽ lưới ô thoi pixel đen `#0b0f1c` viền tím/vàng kiểu Diamond Wipe lên Canvas 2D.
 * An toàn 100% khi chạy trên môi trường thiếu CanvasRenderingContext2D (jsdom).
 */
export function drawDiamondWipeFrame(
  ctx: CanvasRenderingContext2D | null | undefined,
  coverage: number,
  phase: 'closing' | 'opening',
  accentTone: 'violet' | 'gold' = 'violet'
): void {
  if (!ctx || typeof ctx.clearRect !== 'function' || typeof ctx.fillRect !== 'function') {
    return;
  }

  ctx.clearRect(0, 0, CANVAS_W, CANVAS_H);
  if (coverage <= 0.005) return;

  const half = TILE_SIZE / 2;
  const maxRadius = TILE_SIZE + 2;
  const primaryRim = accentTone === 'gold' ? '#fbbf24' : '#8b5cf6';
  const secondaryRim = accentTone === 'gold' ? '#a855f7' : '#facc15';

  for (let row = 0; row < ROWS; row += 1) {
    for (let col = 0; col < COLS; col += 1) {
      // Độ trễ chéo nhẹ tạo làn sóng quét pixel mượt từ góc trên-trái sang dưới-phải
      const diagNorm = (col + row) / Math.max(1, COLS + ROWS - 2);
      const waveOffset = phase === 'closing' ? diagNorm * 0.28 : (1 - diagNorm) * 0.28;
      const localCov = Math.max(
        0,
        Math.min(1, (coverage * 1.28 - waveOffset) / 0.92)
      );
      if (localCov <= 0.01) continue;

      const cx = col * TILE_SIZE + half;
      const cy = row * TILE_SIZE + half;
      const radius = Math.round(localCov * maxRadius);
      if (radius <= 0) continue;

      // Vẽ hình thoi bậc pixel (stepped pixel diamond) bằng các thanh ngang 2px sắc nét
      const rimColor = (row + col) % 2 === 0 ? primaryRim : secondaryRim;
      for (let dy = -radius; dy <= radius; dy += 2) {
        const span = Math.max(0, radius - Math.abs(dy));
        if (span <= 0) continue;
        const y = Math.round(cy + dy);
        // Viền ngoài tím/vàng 2px
        ctx.fillStyle = rimColor;
        ctx.fillRect(Math.round(cx - span), y, span * 2, 2);
        // Lõi đen #0b0f1c bên trong
        const innerSpan = span - 2;
        if (innerSpan > 0) {
          ctx.fillStyle = '#0b0f1c';
          ctx.fillRect(Math.round(cx - innerSpan), y, innerSpan * 2, 2);
        }
      }
    }
  }
}

export const BattleTransitionOverlay: React.FC<BattleTransitionOverlayProps> = ({
  triggerKey,
  fastBattleMode = false,
  accentTone = 'violet',
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (triggerKey <= 0) {
      setVisible(false);
      return;
    }

    const durationMs = getTransitionDurationMs(
      fastBattleMode,
      detectReducedMotion()
    );
    if (durationMs <= 0) {
      setVisible(false);
      return;
    }

    setVisible(true);
    let rafId = 0;
    let cancelled = false;
    const startTs = performance.now();

    const step = (now: number) => {
      if (cancelled) return;
      const elapsed = now - startTs;
      const state = computeDiamondWipeProgress(elapsed, durationMs);
      const canvas = canvasRef.current;
      const ctx = canvas?.getContext?.('2d');

      if (!state.active || state.phase === 'done') {
        if (ctx && typeof ctx.clearRect === 'function') {
          ctx.clearRect(0, 0, CANVAS_W, CANVAS_H);
        }
        setVisible(false);
        return;
      }

      drawDiamondWipeFrame(ctx, state.coverage, state.phase, accentTone);
      rafId = window.requestAnimationFrame(step);
    };

    rafId = window.requestAnimationFrame(step);

    return () => {
      cancelled = true;
      window.cancelAnimationFrame(rafId);
    };
  }, [triggerKey, fastBattleMode, accentTone]);

  if (!visible) return null;

  return (
    <div
      aria-hidden="true"
      className="fixed inset-0 z-[90] pointer-events-none select-none overflow-hidden"
    >
      <canvas
        ref={canvasRef}
        width={CANVAS_W}
        height={CANVAS_H}
        className="block w-full h-full pointer-events-none"
        style={{ imageRendering: 'pixelated' }}
      />
    </div>
  );
};

export default BattleTransitionOverlay;
