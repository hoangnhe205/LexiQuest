import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Sparkles, Swords, X } from 'lucide-react';
import type { GearItem, HeroSaveState } from '../types/game';
import {
  drawKnightOnFrame,
  resolveKnightVisualLoadout,
} from '../utils/knightPixelRenderer';
import {
  clearPixelFrame,
  createPixelFrame,
  createPixelFx,
  getFramePainter,
  hexToUint32,
  presentFrameToCanvas,
  type FxInstance,
} from '../utils/pixelfxAdapter';
import { loadPixelFxModule, type PixelFxId } from '../utils/pixelfxRegistry';
import {
  getWeaponTypeElementLabelVi,
  resolveCombatVfxSpec,
  type CombatVfxAction,
} from '../utils/weaponVfxCatalog';

export interface WeaponVfxPreviewProps {
  weapon: GearItem;
  hero?: Pick<
    HeroSaveState,
    'equipped' | 'inventory' | 'borrowedGuildItem' | 'heroClass' | 'preferredAuraId'
  > | null;
  onClose?: () => void;
}

const PREVIEW_W = 192;
const PREVIEW_H = 112;
const KNIGHT_X = 56;
const TARGET_X = 148;
const GROUND_Y = 94;

function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  try {
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  } catch {
    return false;
  }
}

export const WeaponVfxPreview: React.FC<WeaponVfxPreviewProps> = ({
  weapon,
  hero,
  onClose,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [action, setAction] = useState<'normal' | 'heavy'>('heavy');
  const [replaySeq, setReplaySeq] = useState(1);

  const loadout = useMemo(
    () =>
      resolveKnightVisualLoadout(hero ?? null, {
        weapon: weapon.slot === 'weapon' ? weapon : undefined,
        helm: weapon.slot === 'helm' ? weapon : undefined,
        armor: weapon.slot === 'armor' ? weapon : undefined,
      }),
    [hero, weapon]
  );

  const spec = useMemo(
    () =>
      resolveCombatVfxSpec({
        action,
        weapon,
        helm: weapon.slot === 'helm' ? weapon : undefined,
        heroClass: hero?.heroClass,
      }),
    [action, hero?.heroClass, weapon]
  );

  const typeLabel = useMemo(() => getWeaponTypeElementLabelVi(weapon), [weapon]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const frame = createPixelFrame(PREVIEW_W, PREVIEW_H);
    const rgbaScratch = new Uint8ClampedArray(PREVIEW_W * PREVIEW_H * 4);

    let rafId = 0;
    let lastTs = performance.now();
    let unmounted = false;
    let idleClock = 0;
    let anim: 'windup' | 'slash' | 'cast' | 'idle' = 'windup';
    let animTimer = 0;
    let targetFlash = 0;
    const activeFx: Array<{ fx: FxInstance; layer: 'back' | 'front' }> = [];

    const spawn = async (
      fxId: PixelFxId,
      layer: 'back' | 'front',
      x: number,
      y: number
    ) => {
      const mod = await loadPixelFxModule(fxId);
      if (!mod || unmounted) return;
      activeFx.push({
        fx: createPixelFx(mod, {
          x,
          y,
          palette: spec.palette,
          seed: (replaySeq * 29 + (layer === 'back' ? 5 : 17)) % 997,
        }),
        layer,
      });
    };

    if (spec.backFxId) {
      void spawn(spec.backFxId, 'back', KNIGHT_X, GROUND_Y);
    }
    void spawn(
      spec.frontFxId,
      'front',
      spec.projectile ? KNIGHT_X + 20 : TARGET_X - 28,
      GROUND_Y - 8
    );

    let impactPending = Boolean(spec.impactFxId);
    let impactDelay = spec.projectile ? 0.2 : 0.12;

    const tick = (now: number) => {
      if (unmounted) return;
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTs) / 1000));
      lastTs = now;
      idleClock += dt;

      if (anim === 'windup') {
        animTimer += dt;
        if (animTimer >= 0.1) {
          anim = spec.heroAnim === 'cast' ? 'cast' : 'slash';
          animTimer = 0;
        }
      } else if (anim !== 'idle') {
        animTimer += dt;
        if (animTimer >= 0.48) {
          anim = 'idle';
          animTimer = 0;
        }
      }

      if (impactPending && spec.impactFxId) {
        impactDelay -= dt;
        if (impactDelay <= 0) {
          impactPending = false;
          targetFlash = 0.9;
          void spawn(spec.impactFxId, 'front', TARGET_X, GROUND_Y - 18);
        }
      }

      targetFlash = Math.max(0, targetFlash - dt * 4);

      for (let i = activeFx.length - 1; i >= 0; i -= 1) {
        activeFx[i].fx.update(dt);
        if (activeFx[i].fx.done()) {
          activeFx.splice(i, 1);
        }
      }

      clearPixelFrame(frame);
      const p = getFramePainter(frame);
      p.reset();
      p.place(0, 0);
      p.rect(0, 0, PREVIEW_W, PREVIEW_H, hexToUint32('#0d1220'));
      p.rect(0, GROUND_Y, PREVIEW_W, 2, hexToUint32('#3d4a6e'));
      p.rect(0, GROUND_Y + 2, PREVIEW_W, PREVIEW_H - GROUND_Y - 2, hexToUint32('#1a2033'));

      // Hình nộm mục tiêu pixel bên phải
      const dummyColor =
        targetFlash > 0.2 ? hexToUint32('#ffffff') : hexToUint32('#5a4232');
      p.rect(TARGET_X - 6, GROUND_Y - 30, 12, 22, dummyColor);
      p.rect(TARGET_X - 2, GROUND_Y - 8, 4, 8, hexToUint32('#3b2c22'));
      p.rect(TARGET_X - 10, GROUND_Y - 24, 20, 3, dummyColor);

      for (const entry of activeFx) {
        if (entry.layer === 'back') {
          entry.fx.draw(frame, 'back');
          entry.fx.draw(frame, 'front');
        } else {
          entry.fx.draw(frame, 'back');
        }
      }

      drawKnightOnFrame(frame, {
        x: KNIGHT_X,
        groundY: GROUND_Y,
        anim,
        phase: anim === 'idle' ? idleClock : Math.min(1, animTimer / 0.48),
        loadout,
        scale: 1,
      });

      for (const entry of activeFx) {
        if (entry.layer === 'front') {
          entry.fx.draw(frame, 'front');
        }
      }

      presentFrameToCanvas(ctx, frame, rgbaScratch, null, 1.1);
      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => {
      unmounted = true;
      window.cancelAnimationFrame(rafId);
    };
  }, [loadout, replaySeq, spec]);

  const triggerPreview = (nextAction: 'normal' | 'heavy') => {
    setAction(nextAction);
    setReplaySeq((n) => n + 1);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Xem thử chiêu thức của ${weapon.nameVi}`}
      className="fixed inset-0 z-[70] bg-black/75 backdrop-blur-xs flex items-center justify-center p-3"
      onClick={onClose}
    >
      <div
        className="pixel-panel w-full max-w-md bg-[#121624] border-amber-400/80 p-4 space-y-3"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <div className="inline-flex items-center gap-1.5 text-[11px] font-bold text-amber-300">
              <Swords className="w-3.5 h-3.5 shrink-0" />
              <span>Thử Chiêu Vũ Khí · {typeLabel}</span>
            </div>
            <h3 className="font-pixel text-xs sm:text-sm text-white truncate mt-0.5">
              {weapon.nameVi}
            </h3>
          </div>
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Đóng khung thử chiêu"
              className="p-1.5 bg-[#1c2236] hover:bg-[#262e47] border border-[#343e5c] text-slate-300 hover:text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        <div className="border-2 border-[#343e5c] bg-[#0d1220] overflow-hidden">
          <canvas
            ref={canvasRef}
            width={PREVIEW_W}
            height={PREVIEW_H}
            className="block w-full h-auto"
            style={{ imageRendering: 'pixelated' }}
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-300">
          <span className="font-mono-num text-sky-300">
            FX: {spec.frontFxId}
            {spec.backFxId ? ` + ${spec.backFxId}` : ''}
          </span>
          <div className="flex items-center gap-1.5">
            {spec.palette.map((hexColor, idx) => (
              <span
                key={`${hexColor}-${idx}`}
                className="w-3 h-3 border border-white/25 inline-block"
                style={{ backgroundColor: hexColor }}
                title={hexColor}
              />
            ))}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => triggerPreview('normal')}
            className={`pixel-btn py-2 px-3 text-xs font-bold cursor-pointer flex items-center justify-center gap-1.5 ${
              action === 'normal'
                ? 'bg-sky-500 text-[#121624]'
                : 'bg-[#1c2236] border-[#343e5c] text-slate-200 hover:text-white'
            }`}
          >
            <Swords className="w-3.5 h-3.5" />
            <span>Đánh Thường</span>
          </button>
          <button
            type="button"
            onClick={() => triggerPreview('heavy')}
            className={`pixel-btn py-2 px-3 text-xs font-bold cursor-pointer flex items-center justify-center gap-1.5 ${
              action === 'heavy'
                ? 'bg-amber-500 text-[#121624]'
                : 'bg-[#1c2236] border-[#343e5c] text-slate-200 hover:text-white'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>Trọng Kích</span>
          </button>
        </div>
      </div>
    </div>
  );
};

export interface GachaBurstCanvasProps {
  rarity: 'epic' | 'legendary';
  burstKey: number;
}

const BURST_W = 220;
const BURST_H = 132;

/**
 * Hiệu ứng canvas `pickups/chest-open` + `ui/confetti` khi quay Gacha nổ Sử Thi hoặc Huyền Thoại.
 * Tự động tôn trọng `prefers-reduced-motion`.
 */
export const GachaBurstCanvas: React.FC<GachaBurstCanvasProps> = ({
  rarity,
  burstKey,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (prefersReducedMotion()) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const frame = createPixelFrame(BURST_W, BURST_H);
    const rgbaScratch = new Uint8ClampedArray(BURST_W * BURST_H * 4);

    let rafId = 0;
    let lastTs = performance.now();
    let unmounted = false;
    const instances: FxInstance[] = [];

    const palette =
      rarity === 'legendary'
        ? ['#2a1704', '#6b3c0a', '#b87414', '#f2b622', '#ffe57a', '#fffce8']
        : ['#1b0c36', '#451b7a', '#7b38c8', '#b85ff0', '#e1a8ff', '#fff0ff'];

    void Promise.all([
      loadPixelFxModule('pickups/chest-open'),
      loadPixelFxModule('ui/confetti'),
    ]).then(([chestMod, confettiMod]) => {
      if (unmounted) return;
      if (chestMod) {
        instances.push(
          createPixelFx(chestMod, {
            x: BURST_W / 2,
            y: BURST_H - 18,
            palette,
            seed: (burstKey * 19 + 3) % 997,
          })
        );
      }
      if (confettiMod) {
        instances.push(
          createPixelFx(confettiMod, {
            x: BURST_W / 2,
            y: BURST_H - 12,
            seed: (burstKey * 37 + 11) % 997,
          })
        );
      }
    });

    const tick = (now: number) => {
      if (unmounted) return;
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTs) / 1000));
      lastTs = now;

      clearPixelFrame(frame);
      for (const fx of instances) {
        fx.update(dt * 1.45);
        if (!fx.done()) {
          fx.draw(frame, 'back');
          fx.draw(frame, 'front');
        }
      }

      presentFrameToCanvas(ctx, frame, rgbaScratch, null, 1.15);
      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => {
      unmounted = true;
      window.cancelAnimationFrame(rafId);
    };
  }, [burstKey, rarity]);

  if (prefersReducedMotion()) {
    return null;
  }

  return (
    <canvas
      ref={canvasRef}
      width={BURST_W}
      height={BURST_H}
      aria-hidden="true"
      className="mx-auto block w-[220px] sm:w-[280px] h-auto"
      style={{ imageRendering: 'pixelated' }}
    />
  );
};

export type { CombatVfxAction };
export default WeaponVfxPreview;
