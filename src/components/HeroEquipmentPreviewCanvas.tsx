import React, { useEffect, useMemo, useRef } from 'react';
import type { HeroSaveState } from '../types/game';
import { useI18n } from '../contexts/I18nContext';
import { drawHeroLayeredSprite } from '../utils/heroCanvasLayers';
import {
  resolveHeroVisualLoadout,
  type HeroVisualInput,
} from '../utils/heroEquipmentVisuals';

export interface HeroEquipmentPreviewCanvasProps {
  hero: HeroSaveState | HeroVisualInput;
  size?: number;
  showMeta?: boolean;
  className?: string;
}

const LOGICAL_SIZE = 64;

const RARITY_BADGE_COLORS: Record<string, string> = {
  common: 'border-slate-500/70 text-slate-300',
  uncommon: 'border-emerald-500/70 text-emerald-300',
  rare: 'border-sky-400/70 text-sky-300',
  epic: 'border-purple-400/80 text-purple-300',
  legendary: 'border-amber-400/90 text-amber-300',
  mythic: 'border-yellow-300 text-yellow-200 shadow-[0_0_8px_rgba(253,224,71,0.3)]',
};

export const HeroEquipmentPreviewCanvas: React.FC<HeroEquipmentPreviewCanvasProps> = ({
  hero,
  size = 128,
  showMeta = false,
  className = '',
}) => {
  const { t } = useI18n();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const loadout = useMemo(() => resolveHeroVisualLoadout(hero), [hero]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let lastTs = performance.now();
    let clock = 0;
    let unmounted = false;

    const reducedMotion =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const renderFrame = (timeSec: number) => {
      ctx.clearRect(0, 0, LOGICAL_SIZE, LOGICAL_SIZE);
      ctx.imageSmoothingEnabled = false;

      // Bệ đá pixel nhẹ dưới chân Hiệp Sĩ
      ctx.fillStyle = 'rgba(15, 23, 42, 0.72)';
      ctx.fillRect(14, LOGICAL_SIZE - 10, 36, 4);
      ctx.fillStyle = 'rgba(148, 163, 184, 0.25)';
      ctx.fillRect(16, LOGICAL_SIZE - 10, 32, 1);

      drawHeroLayeredSprite(ctx, {
        loadout,
        x: Math.round(LOGICAL_SIZE / 2) - 2,
        groundY: LOGICAL_SIZE - 9,
        scale: 1,
        anim: 'idle',
        timeSec,
        phase: 0,
      });
    };

    if (reducedMotion) {
      renderFrame(0.3);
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
    <div className={`inline-flex flex-col items-center gap-2 shrink-0 ${className}`}>
      <div
        className="relative bg-gradient-to-b from-[#111629] via-[#171f36] to-[#0f1322] border-2 flex items-center justify-center overflow-hidden"
        style={{
          width: `${size}px`,
          height: `${size}px`,
          borderColor: loadout.hasAura ? loadout.auraColor : '#3b4870',
        }}
      >
        <canvas
          ref={canvasRef}
          width={LOGICAL_SIZE}
          height={LOGICAL_SIZE}
          aria-label={t('visuals.previewAria')}
          className="block w-full h-full"
          style={{ imageRendering: 'pixelated' }}
        />
        {loadout.hasAura && (
          <span
            className="absolute top-1 right-1 px-1.5 py-0.5 text-[9px] font-mono-num font-bold uppercase bg-[#121624]/90 border"
            style={{
              color: loadout.auraColor,
              borderColor: `${loadout.auraColor}99`,
            }}
          >
            {t(`visuals.rarity.${loadout.rarityTier}`)}
          </span>
        )}
      </div>

      {showMeta && (
        <div className="flex flex-wrap items-center justify-center gap-1 max-w-[168px]">
          <span className="px-1.5 py-0.5 text-[10px] font-bold bg-[#121624] border border-[#343e5c] text-slate-200">
            {t(`visuals.weapon.${loadout.weaponShape}`)}
          </span>
          <span
            className="px-1.5 py-0.5 text-[10px] font-bold bg-[#121624] border"
            style={{
              color: loadout.slashTrailColor,
              borderColor: `${loadout.slashTrailColor}80`,
            }}
          >
            {t(`visuals.element.${loadout.element}`)}
          </span>
          <span
            className={`px-1.5 py-0.5 text-[10px] font-bold bg-[#121624] border ${
              RARITY_BADGE_COLORS[loadout.rarityTier] ?? RARITY_BADGE_COLORS.common
            }`}
          >
            {t(`visuals.rarity.${loadout.rarityTier}`)}
          </span>
        </div>
      )}
    </div>
  );
};

export default HeroEquipmentPreviewCanvas;
