import React, { useEffect, useMemo, useRef } from 'react';
import type {
  GearItem,
  HeroClassId,
  HeroSaveState,
  KnightAnimState,
} from '../types/game';
import { getEffectiveEquippedGear } from '../utils/guildVaultAndStories';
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
  applyFastBattleTiming,
  resolveCombatVfxSpec,
  type CombatVfxAction,
} from '../utils/weaponVfxCatalog';

export interface CombatStageEvent {
  seq: number;
  action: CombatVfxAction;
  weapon?: GearItem | null;
  helm?: GearItem | null;
  heroClass?: HeroClassId;
  companionId?: string | null;
}

export interface BattlePixelStageProps {
  hero: HeroSaveState;
  combatEvent?: CombatStageEvent | null;
  fastBattleMode?: boolean;
  enemyNameVi?: string;
  enemyEnraged?: boolean;
  enemyBroken?: boolean;
  className?: string;
}

const STAGE_W = 320;
const STAGE_H = 144;
const HERO_X = 76;
const TARGET_X = 244;
const GROUND_Y = 122;

interface ActiveFxEntry {
  fx: FxInstance;
  layer: 'back' | 'front';
}

interface PendingImpact {
  delay: number;
  fxId: PixelFxId;
  x: number;
  y: number;
  palette: string[];
  hitStopSec: number;
  shakeAmp: number;
  targetHero: boolean;
}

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

function drawArenaFloor(
  frame: ReturnType<typeof createPixelFrame>,
  enemyEnraged: boolean,
  enemyBroken: boolean,
  targetRecoil: number,
  targetFlash: number,
  timeSec: number
): void {
  const p = getFramePainter(frame);
  p.reset();
  p.place(0, 0);

  // Nền đá pixel mỏng ở đáy sân khấu (trong suốt phía trên để hòa cùng backdrop)
  const floorTop = hexToUint32('#3b4668');
  const floorMid = hexToUint32('#1e2438');
  const floorDark = hexToUint32('#121624');
  const mortar = hexToUint32('#0d101b');

  p.rect(0, GROUND_Y, STAGE_W, 2, floorTop, 0.9);
  p.rect(0, GROUND_Y + 2, STAGE_W, STAGE_H - GROUND_Y - 2, floorMid, 0.85);
  p.rect(0, GROUND_Y + 9, STAGE_W, STAGE_H - GROUND_Y - 9, floorDark, 0.9);

  for (let x = 8; x < STAGE_W; x += 24) {
    p.rect(x, GROUND_Y + 2, 1, STAGE_H - GROUND_Y - 2, mortar, 0.7);
  }
  p.rect(0, GROUND_Y + 11, STAGE_W, 1, mortar, 0.7);

  // Điểm mục tiêu quái vật phía bên phải (đồng bộ giật lùi + chớp trắng khi trúng đòn)
  const tx = Math.round(TARGET_X + targetRecoil);
  const ty = GROUND_Y - 26;
  const pulse = 0.6 + 0.3 * Math.sin(timeSec * 4.5);
  const ringColor =
    targetFlash > 0.15
      ? hexToUint32('#ffffff')
      : enemyBroken
        ? hexToUint32('#fbbf24')
        : enemyEnraged
          ? hexToUint32('#f43f5e')
          : hexToUint32('#38bdf8');

  // Bóng chân mục tiêu
  p.ellipse(tx, GROUND_Y + 1, 18, 4, hexToUint32('#090b12'), 0.65);
  // Vòng mục tiêu cổ ngữ dưới đất
  p.glowRing(tx, GROUND_Y - 1, 16, 4, ringColor, 0.35 * pulse);

  // Hình bóng lõi mục tiêu khi bị trúng đòn hoặc đang choáng/cuồng nộ
  if (targetFlash > 0.08) {
    const white = hexToUint32('#ffffff');
    p.ellipse(tx, ty, 15, 22, white, Math.min(1, targetFlash));
    p.glow(tx, ty, 24, white, targetFlash * 0.75);
  } else {
    p.glow(tx, ty, 18, ringColor, enemyEnraged ? 0.35 * pulse : 0.18 * pulse);
    // Dấu ngắm pixel tối giản ở tâm mục tiêu
    p.rect(tx - 1, ty - 8, 2, 4, ringColor, 0.45);
    p.rect(tx - 1, ty + 4, 2, 4, ringColor, 0.45);
    p.rect(tx - 8, ty - 1, 4, 2, ringColor, 0.45);
    p.rect(tx + 4, ty - 1, 4, 2, ringColor, 0.45);
  }
}

export const BattlePixelStage: React.FC<BattlePixelStageProps> = ({
  hero,
  combatEvent,
  fastBattleMode = false,
  enemyNameVi,
  enemyEnraged = false,
  enemyBroken = false,
  className = '',
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const loadout = useMemo(() => resolveKnightVisualLoadout(hero), [hero]);
  const effectiveGear = useMemo(() => getEffectiveEquippedGear(hero), [hero]);

  const stateRef = useRef({
    loadout,
    fastBattleMode,
    enemyEnraged,
    enemyBroken,
    anim: 'idle' as KnightAnimState,
    queuedAnim: null as KnightAnimState | null,
    animTimer: 0,
    animDuration: 0.45,
    idleClock: 0,
    hitStopLeft: 0,
    shakeLeft: 0,
    shakeAmp: 0,
    targetRecoil: 0,
    targetFlash: 0,
    activeFx: [] as ActiveFxEntry[],
    pendingImpacts: [] as PendingImpact[],
    lastSeq: -1,
  });

  stateRef.current.loadout = loadout;
  stateRef.current.fastBattleMode = fastBattleMode;
  stateRef.current.enemyEnraged = enemyEnraged;
  stateRef.current.enemyBroken = enemyBroken;

  // Kích hoạt hoạt ảnh & hiệu ứng pixelfx mỗi khi combatEvent.seq thay đổi
  useEffect(() => {
    if (!combatEvent || combatEvent.seq === stateRef.current.lastSeq) return;
    stateRef.current.lastSeq = combatEvent.seq;

    let cancelled = false;

    const spec = resolveCombatVfxSpec({
      action: combatEvent.action,
      weapon:
        combatEvent.weapon !== undefined
          ? combatEvent.weapon
          : effectiveGear.weapon,
      helm:
        combatEvent.helm !== undefined ? combatEvent.helm : effectiveGear.helm,
      heroClass: combatEvent.heroClass ?? hero.heroClass,
      companionId:
        combatEvent.companionId !== undefined
          ? combatEvent.companionId
          : hero.equippedCompanion ?? hero.companionId ?? null,
    });

    const reducedMotion = prefersReducedMotion();
    const timing = applyFastBattleTiming(
      1,
      spec.hitStopSec,
      stateRef.current.fastBattleMode
    );

    const st = stateRef.current;
    if (spec.heroAnim === 'slash' || spec.heroAnim === 'cast') {
      st.anim = 'windup';
      st.queuedAnim = spec.heroAnim;
      st.animTimer = 0;
      st.animDuration = 0.1;
    } else {
      st.anim = spec.heroAnim;
      st.queuedAnim = null;
      st.animTimer = 0;
      st.animDuration = spec.heroAnim === 'hurt' ? 0.42 : 0.48;
    }

    const isEnemyHit = combatEvent.action === 'enemy_attack';
    const isSelfEffect =
      combatEvent.action === 'heal' || combatEvent.action === 'parry';
    const frontX = isEnemyHit
      ? HERO_X
      : isSelfEffect
        ? HERO_X
        : spec.projectile
          ? HERO_X + 26
          : TARGET_X - 42;
    const frontY = isEnemyHit
      ? GROUND_Y - 12
      : isSelfEffect
        ? GROUND_Y
        : GROUND_Y - 8;

    const impactX = isEnemyHit || isSelfEffect ? HERO_X : TARGET_X;
    const impactY =
      combatEvent.action === 'heal' ? GROUND_Y : GROUND_Y - 22;

    const spawnEffect = async (
      fxId: PixelFxId,
      layer: 'back' | 'front',
      x: number,
      y: number,
      flip = false
    ) => {
      const mod = await loadPixelFxModule(fxId);
      if (!mod || cancelled) return;
      const fx = createPixelFx(mod, {
        x,
        y,
        flip,
        palette: spec.palette,
        seed: (combatEvent.seq * 31 + (layer === 'back' ? 7 : 13)) % 997,
      });
      stateRef.current.activeFx.push({ fx, layer });
    };

    if (spec.backFxId) {
      void spawnEffect(spec.backFxId, 'back', HERO_X, GROUND_Y, false);
    }
    void spawnEffect(spec.frontFxId, 'front', frontX, frontY, isEnemyHit);

    if (spec.impactFxId) {
      st.pendingImpacts.push({
        delay: spec.projectile ? 0.18 : 0.11,
        fxId: spec.impactFxId,
        x: impactX,
        y: impactY,
        palette: spec.palette,
        hitStopSec: reducedMotion ? 0 : timing.hitStopSec,
        shakeAmp: reducedMotion ? 0 : spec.shakeAmp,
        targetHero: isEnemyHit || isSelfEffect,
      });
    } else if (!reducedMotion && spec.shakeAmp > 0) {
      st.shakeAmp = Math.max(st.shakeAmp, spec.shakeAmp);
      st.shakeLeft = Math.max(st.shakeLeft, 0.22);
    }

    return () => {
      cancelled = true;
    };
  }, [combatEvent, effectiveGear.helm, effectiveGear.weapon, hero.companionId, hero.equippedCompanion, hero.heroClass]);

  // Vòng lặp requestAnimationFrame mượt mà & tự dọn sạch khi unmount
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const frame = createPixelFrame(STAGE_W, STAGE_H);
    const rgbaScratch = new Uint8ClampedArray(STAGE_W * STAGE_H * 4);

    let rafId = 0;
    let lastTs = performance.now();
    let unmounted = false;

    const tick = (now: number) => {
      if (unmounted) return;
      const rawDt = Math.min(0.05, Math.max(0.001, (now - lastTs) / 1000));
      lastTs = now;

      const st = stateRef.current;
      const { dt } = applyFastBattleTiming(rawDt, 0, st.fastBattleMode);
      const reducedMotion = prefersReducedMotion();

      // Hit-Stop: khựng khung hình có chủ đích khi đòn mạnh chạm mục tiêu
      if (st.hitStopLeft > 0) {
        st.hitStopLeft = Math.max(0, st.hitStopLeft - rawDt);
      } else {
        st.idleClock += dt;

        // Cập nhật trạng thái hoạt ảnh Hiệp Sĩ
        if (st.anim !== 'idle') {
          st.animTimer += dt;
          if (st.animTimer >= st.animDuration) {
            if (st.queuedAnim) {
              st.anim = st.queuedAnim;
              st.queuedAnim = null;
              st.animTimer = 0;
              st.animDuration = 0.46;
            } else {
              st.anim = 'idle';
              st.animTimer = 0;
            }
          }
        }

        // Xử lý hàng đợi tác động (impactFx + hit-stop + screen shake + enemy flash)
        if (st.pendingImpacts.length > 0) {
          const remaining: PendingImpact[] = [];
          for (const imp of st.pendingImpacts) {
            imp.delay -= dt;
            if (imp.delay <= 0) {
              if (!imp.targetHero) {
                st.targetRecoil = 11;
                st.targetFlash = 0.95;
              }
              if (imp.hitStopSec > 0) {
                st.hitStopLeft = Math.max(st.hitStopLeft, imp.hitStopSec);
              }
              if (imp.shakeAmp > 0) {
                st.shakeAmp = Math.max(st.shakeAmp, imp.shakeAmp);
                st.shakeLeft = Math.max(st.shakeLeft, 0.24);
              }
              void loadPixelFxModule(imp.fxId).then((mod) => {
                if (!mod || unmounted) return;
                const fx = createPixelFx(mod, {
                  x: imp.x,
                  y: imp.y,
                  palette: imp.palette,
                  seed: Math.floor(st.idleClock * 100) % 997,
                });
                stateRef.current.activeFx.push({ fx, layer: 'front' });
              });
            } else {
              remaining.push(imp);
            }
          }
          st.pendingImpacts = remaining;
        }

        // Cập nhật toàn bộ hiệu ứng pixelfx đang chạy
        const liveFx: ActiveFxEntry[] = [];
        for (const entry of st.activeFx) {
          entry.fx.update(dt);
          if (!entry.fx.done()) {
            liveFx.push(entry);
          }
        }
        st.activeFx = liveFx;

        // Giảm dần giật lùi & chớp trắng mục tiêu
        st.targetRecoil *= Math.exp(-dt * 12);
        if (Math.abs(st.targetRecoil) < 0.2) st.targetRecoil = 0;
        st.targetFlash = Math.max(0, st.targetFlash - dt * 4.5);
      }

      // Screen Shake [sx, sy] (tắt khi prefers-reduced-motion)
      let sx = 0;
      let sy = 0;
      if (!reducedMotion && st.shakeLeft > 0) {
        st.shakeLeft = Math.max(0, st.shakeLeft - rawDt);
        const decay = st.shakeLeft / 0.24;
        const amp = st.shakeAmp * Math.min(1, decay);
        sx = Math.round(Math.sin(now * 0.085) * amp);
        sy = Math.round(Math.cos(now * 0.11) * amp * 0.65);
      } else {
        st.shakeAmp = 0;
      }

      // Vẽ khung hình chuẩn 3 bước: Back FX -> Hiệp Sĩ 4 lớp -> Front FX
      frame.ox = -sx;
      frame.oy = -sy;
      clearPixelFrame(frame);

      drawArenaFloor(
        frame,
        st.enemyEnraged,
        st.enemyBroken,
        st.targetRecoil,
        st.targetFlash,
        st.idleClock
      );

      for (const entry of st.activeFx) {
        if (entry.layer === 'back') {
          entry.fx.draw(frame, 'back');
          entry.fx.draw(frame, 'front');
        } else {
          entry.fx.draw(frame, 'back');
        }
      }

      const animPhase =
        st.anim === 'idle'
          ? st.idleClock
          : Math.min(1, st.animTimer / Math.max(0.01, st.animDuration));

      drawKnightOnFrame(frame, {
        x: HERO_X,
        groundY: GROUND_Y,
        anim: st.anim,
        phase: animPhase,
        loadout: st.loadout,
        scale: 1,
      });

      for (const entry of st.activeFx) {
        if (entry.layer === 'front') {
          entry.fx.draw(frame, 'front');
        }
      }

      presentFrameToCanvas(ctx, frame, rgbaScratch, null, 1.05);
      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);

    return () => {
      unmounted = true;
      window.cancelAnimationFrame(rafId);
      stateRef.current.activeFx = [];
      stateRef.current.pendingImpacts = [];
    };
  }, []);

  return (
    <div
      className={`relative w-full overflow-hidden border border-sky-400/35 bg-[#0c101d]/65 ${className}`}
    >
      <canvas
        ref={canvasRef}
        width={STAGE_W}
        height={STAGE_H}
        aria-label={`Sân khấu chiến đấu pixel của Hiệp Sĩ đối đầu ${enemyNameVi ?? 'Quái vật'}`}
        className="block w-full h-auto max-h-[180px] object-contain"
        style={{ imageRendering: 'pixelated' }}
      />
    </div>
  );
};

export default BattlePixelStage;
