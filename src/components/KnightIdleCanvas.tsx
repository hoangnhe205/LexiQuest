import React, { useEffect, useMemo, useRef } from 'react';
import type { HeroSaveState } from '../types/game';
import {
  drawKnightOnFrame,
  resolveKnightVisualLoadout,
} from '../utils/knightPixelRenderer';
import {
  clearPixelFrame,
  createPixelFrame,
  presentFrameToCanvas,
} from '../utils/pixelfxAdapter';

export interface KnightIdleCanvasProps {
  hero: Pick<
    HeroSaveState,
    'equipped' | 'inventory' | 'borrowedGuildItem' | 'heroClass' | 'preferredAuraId'
  >;
  width?: number;
  height?: number;
  className?: string;
  ariaLabel?: string;
}

const LOGICAL_W = 64;
const LOGICAL_H = 64;

/**
 * Hiển thị Hiệp Sĩ Pixel 4 lớp đứng trạng thái `idle` (phản ánh đúng áo choàng,
 * thân giáp, mũ trụ/Vương Miện, vũ khí và Hào Quang hiện tại của người chơi).
 */
export const KnightIdleCanvas: React.FC<KnightIdleCanvasProps> = ({
  hero,
  width = 64,
  height = 64,
  className = '',
  ariaLabel = 'Hiệp Sĩ Pixel 4 lớp',
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const loadout = useMemo(() => resolveKnightVisualLoadout(hero), [hero]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const frame = createPixelFrame(LOGICAL_W, LOGICAL_H);
    const rgbaScratch = new Uint8ClampedArray(LOGICAL_W * LOGICAL_H * 4);

    let rafId = 0;
    let lastTs = performance.now();
    let clock = 0;
    let unmounted = false;

    const reducedMotion =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const renderFrame = (phase: number) => {
      clearPixelFrame(frame);
      drawKnightOnFrame(frame, {
        x: Math.round(LOGICAL_W / 2) - 2,
        groundY: LOGICAL_H - 8,
        anim: 'idle',
        phase,
        loadout,
        scale: 1,
      });
      presentFrameToCanvas(ctx, frame, rgbaScratch, null, 1.05);
    };

    if (reducedMotion) {
      renderFrame(0);
      return;
    }

    const tick = (now: number) => {
      if (unmounted) return;
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTs) / 1000));
      lastTs = now;
      clock += dt;
      renderFrame(clock);
      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => {
      unmounted = true;
      window.cancelAnimationFrame(rafId);
    };
  }, [loadout]);

  return (
    <canvas
      ref={canvasRef}
      width={LOGICAL_W}
      height={LOGICAL_H}
      aria-label={ariaLabel}
      className={`block ${className}`}
      style={{
        width: `${width}px`,
        height: `${height}px`,
        imageRendering: 'pixelated',
      }}
    />
  );
};

export default KnightIdleCanvas;
