import React, { useEffect, useMemo, useRef, useState } from 'react';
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
import {
  drawMonsterOnFrame,
  MONSTER_HEIGHTS,
  type MonsterAnimState,
} from '../utils/monsterPixelRenderer';
import {
  resolveMonsterAttackVfx,
  resolveMonsterVisualProfile,
  type MonsterAttackKind,
  type MonsterEnemyInput,
} from '../utils/monsterVfxCatalog';
import { loadPixelFxModule, type PixelFxId } from '../utils/pixelfxRegistry';
import {
  applyFastBattleTiming,
  resolveCombatVfxSpec,
  type CombatVfxAction,
} from '../utils/weaponVfxCatalog';

export type MonsterStageAction =
  | 'enemy_heavy'
  | 'enemy_boss_skill'
  | 'enemy_parried'
  | 'enemy_dodged';

export type StageAction = CombatVfxAction | MonsterStageAction;

export interface CombatStageEvent {
  seq: number;
  action: StageAction;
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
  /** Thông tin quái để chọn khuôn tạo hình pixel */
  enemy?: MonsterEnemyInput;
  /** Quái đang gồng chiêu / cửa sổ Parry-Dodge đang mở */
  monsterTelegraph?: boolean;
  /** Quái đang Choáng / bị Phá Điểm Yếu */
  monsterStunned?: boolean;
  /** Quái đã hết HP */
  monsterDefeated?: boolean;
  className?: string;
}

interface PendingSpawn {
  delay: number;
  fxId: PixelFxId;
  layer: 'back' | 'front';
  x: number;
  y: number;
  flip: boolean;
  palette: string[];
}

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
  /** Hiệp Sĩ chạy hoạt ảnh khi nổ (mặc định 'hurt' nếu targetHero) */
  heroReact?: KnightAnimState | 'dodge' | 'none';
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

interface StageLayout {
  w: number;
  h: number;
  /** Số CSS px trên mỗi pixel nội bộ của canvas */
  pc: number;
  heroX: number;
  targetX: number;
  groundY: number;
  /** Độ cao tâm quái vật so với mặt đất (pixel nội bộ) */
  targetMidH: number;
}

const DEFAULT_CSS_W = 880;
const DEFAULT_CSS_H = 305;

/**
 * Chuyển kích thước khu vực sân đấu (CSS px) thành layout pixel nội bộ.
 * Hiệp Sĩ ở góc dưới trái, quái vật ở góc dưới phải, cùng độ cao mặt đất.
 */
export function computeStageLayout(cssW: number, cssH: number): StageLayout {
  const safeW = Math.max(120, cssW);
  const safeH = Math.max(120, cssH);
  const pc = Math.min(3.2, Math.max(2.4, safeH / 100));
  const narrow = safeW < 640;
  const heroCssX = narrow ? 64 : 120;
  const targetCssX = safeW - (narrow ? 16 : 56) - 54;
  const groundCssY = safeH - 16;
  return {
    w: Math.max(60, Math.round(safeW / pc)),
    h: Math.max(60, Math.round(safeH / pc)),
    pc,
    heroX: Math.round(heroCssX / pc),
    targetX: Math.round(targetCssX / pc),
    groundY: Math.round(groundCssY / pc),
    targetMidH: Math.round(54 / pc),
  };
}
/** Vị trí X của quái: lùi vào trong khi quái to để không bị tràn mép phải. */
export function monsterXFor(
  targetX: number,
  scale: number,
  archetype: string
): number {
  const extra = archetype === 'dragon_boss' ? 12 : 0;
  return Math.round(targetX - (scale - 1) * 12 - extra);
}

interface MonsterAnimHolder {
  mAnim: MonsterAnimState;
  mQueued: MonsterAnimState | null;
  mTimer: number;
  mDuration: number;
}

function triggerMonsterHurt(st: MonsterAnimHolder): void {
  st.mAnim = 'hurt';
  st.mQueued = null;
  st.mTimer = 0;
  st.mDuration = 0.4;
}

export const BattlePixelStage: React.FC<BattlePixelStageProps> = ({
  hero,
  combatEvent,
  fastBattleMode = false,
  enemyNameVi,
  enemyEnraged = false,
  enemyBroken = false,
  enemy,
  monsterTelegraph = false,
  monsterStunned = false,
  monsterDefeated = false,
  className = '',
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const [layout, setLayout] = useState<StageLayout>(() =>
    computeStageLayout(DEFAULT_CSS_W, DEFAULT_CSS_H)
  );
  const layoutRef = useRef<StageLayout>(layout);
  layoutRef.current = layout;

  // Theo dõi kích thước khu vực sân đấu để Hiệp Sĩ/quái luôn đứng đúng góc dưới
  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const apply = (w: number, h: number) => {
      const next = computeStageLayout(w, h);
      setLayout((prev) =>
        prev.w === next.w && prev.h === next.h && prev.pc === next.pc ? prev : next
      );
    };
    apply(el.clientWidth || DEFAULT_CSS_W, el.clientHeight || DEFAULT_CSS_H);
    if (typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver((entries) => {
      const rect = entries[0]?.contentRect;
      if (rect && rect.width > 0 && rect.height > 0) apply(rect.width, rect.height);
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const loadout = useMemo(() => resolveKnightVisualLoadout(hero), [hero]);
  const effectiveGear = useMemo(() => getEffectiveEquippedGear(hero), [hero]);

  const monsterProfile = useMemo(
    () => resolveMonsterVisualProfile(enemy ?? { name: enemyNameVi }),
    [enemy, enemyNameVi]
  );

  const stateRef = useRef({
    profile: monsterProfile,
    monsterTelegraph,
    monsterStunned,
    monsterDefeated,
    mAnim: 'idle' as MonsterAnimState,
    mQueued: null as MonsterAnimState | null,
    mTimer: 0,
    mDuration: 0.4,
    mTelegraphTimer: 0,
    mDefeatTimer: 0,
    heroSlide: 0,
    pendingSpawns: [] as PendingSpawn[],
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

  stateRef.current.profile = monsterProfile;
  stateRef.current.monsterTelegraph = monsterTelegraph;
  stateRef.current.monsterStunned = monsterStunned;
  stateRef.current.monsterDefeated = monsterDefeated;
  stateRef.current.loadout = loadout;
  stateRef.current.fastBattleMode = fastBattleMode;
  stateRef.current.enemyEnraged = enemyEnraged;
  stateRef.current.enemyBroken = enemyBroken;

  // Kích hoạt hoạt ảnh & hiệu ứng pixelfx mỗi khi combatEvent.seq thay đổi
  useEffect(() => {
    if (!combatEvent || combatEvent.seq === stateRef.current.lastSeq) return;
    stateRef.current.lastSeq = combatEvent.seq;

    let cancelled = false;

    const action = combatEvent.action;
    const isMonsterAction =
      action === 'enemy_attack' ||
      action === 'enemy_heavy' ||
      action === 'enemy_boss_skill' ||
      action === 'enemy_parried' ||
      action === 'enemy_dodged';

    if (isMonsterAction) {
      const st0 = stateRef.current;
      const reduced = prefersReducedMotion();
      const profile = st0.profile;
      const kind: MonsterAttackKind =
        action === 'enemy_boss_skill'
          ? 'boss_skill'
          : action === 'enemy_heavy' || action === 'enemy_dodged'
            ? 'heavy'
            : 'normal';
      const vfx = resolveMonsterAttackVfx(profile, kind);
      const timing0 = applyFastBattleTiming(1, vfx.hitStopSec, st0.fastBattleMode);
      const lay = layoutRef.current;
      const mHeight = MONSTER_HEIGHTS[profile.archetype] * profile.scale;
      const mX = monsterXFor(lay.targetX, profile.scale, profile.archetype);
      const mMidY = lay.groundY - mHeight * 0.5;
      const T0 = 0.24;

      // Quái: telegraph -> attack/cast
      st0.mAnim = 'telegraph';
      st0.mQueued = vfx.anim;
      st0.mTimer = 0;
      st0.mDuration = T0;

      const fromMonster =
        vfx.isProjectile === true ||
        /breath|beam|missiles/.test(vfx.frontFxId);
      const frontX = fromMonster ? mX - 22 : lay.heroX + 6;
      const frontY = fromMonster ? mMidY + 6 : lay.groundY - 12;

      if (vfx.backFxId) {
        st0.pendingSpawns.push({
          delay: T0 * 0.5,
          fxId: vfx.backFxId,
          layer: 'back',
          x: mX,
          y: lay.groundY,
          flip: false,
          palette: vfx.palette,
        });
      }
      st0.pendingSpawns.push({
        delay: T0,
        fxId: vfx.frontFxId,
        layer: 'front',
        x: frontX,
        y: frontY,
        flip: vfx.flip,
        palette: vfx.palette,
      });

      const impactDelay = T0 + (fromMonster ? 0.3 : 0.12);
      const hitStop = reduced ? 0 : timing0.hitStopSec;
      const shake = reduced ? 0 : vfx.shakeAmp;

      if (action === 'enemy_dodged') {
        st0.pendingImpacts.push({
          delay: impactDelay,
          fxId: 'impacts/hit-flash',
          x: lay.heroX - 14,
          y: lay.groundY - 6,
          palette: vfx.palette,
          hitStopSec: 0,
          shakeAmp: 0,
          targetHero: true,
          heroReact: 'dodge',
        });
      } else if (action === 'enemy_parried') {
        st0.pendingImpacts.push({
          delay: impactDelay,
          fxId: 'impacts/hit-flash',
          x: lay.heroX + 14,
          y: lay.groundY - 20,
          palette: vfx.palette,
          hitStopSec: hitStop,
          shakeAmp: shake * 0.6,
          targetHero: true,
          heroReact: 'parry',
        });
        // Phản công: Hiệp Sĩ chém ngược, Quái giật hurt
        const counterSpec = resolveCombatVfxSpec({
          action: 'normal',
          weapon:
            combatEvent.weapon !== undefined
              ? combatEvent.weapon
              : effectiveGear.weapon,
          helm:
            combatEvent.helm !== undefined ? combatEvent.helm : effectiveGear.helm,
          heroClass: combatEvent.heroClass ?? hero.heroClass,
          companionId: null,
        });
        st0.pendingSpawns.push({
          delay: impactDelay + 0.38,
          fxId: counterSpec.frontFxId,
          layer: 'front',
          x: counterSpec.projectile ? lay.heroX + 26 : mX - 30,
          y: lay.groundY - 10,
          flip: false,
          palette: counterSpec.palette,
        });
        st0.pendingImpacts.push({
          delay: impactDelay + 0.5,
          fxId: 'impacts/hit-flash',
          x: mX,
          y: mMidY,
          palette: counterSpec.palette,
          hitStopSec: reduced ? 0 : timing0.hitStopSec,
          shakeAmp: reduced ? 0 : 2,
          targetHero: false,
        });
      } else {
        st0.pendingImpacts.push({
          delay: impactDelay,
          fxId: vfx.impactFxId,
          x: lay.heroX,
          y: lay.groundY - 22,
          palette: vfx.palette,
          hitStopSec: hitStop,
          shakeAmp: shake,
          targetHero: true,
          heroReact: 'hurt',
        });
      }
      return () => {
        cancelled = true;
      };
    }

    const spec = resolveCombatVfxSpec({
      action: action as CombatVfxAction,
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

    const isSelfEffect = action === 'heal' || action === 'parry';
    const {
      heroX: HERO_X,
      targetX: layoutTargetX,
      groundY: GROUND_Y,
    } = layoutRef.current;
    const heroProfile = stateRef.current.profile;
    const TARGET_X = monsterXFor(
      layoutTargetX,
      heroProfile.scale,
      heroProfile.archetype
    );
    const targetMidH = Math.round(
      MONSTER_HEIGHTS[heroProfile.archetype] * heroProfile.scale * 0.5
    );
    const frontX = isSelfEffect
      ? HERO_X
      : spec.projectile
        ? HERO_X + 26
        : TARGET_X - 30;
    const frontY = isSelfEffect ? GROUND_Y : GROUND_Y - 10;

    // Điểm nổ trùng đúng tâm quái vật (cùng mặt đất với Hiệp Sĩ)
    const impactX = isSelfEffect ? HERO_X : TARGET_X;
    const impactY = action === 'heal' ? GROUND_Y : GROUND_Y - targetMidH;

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
    void spawnEffect(spec.frontFxId, 'front', frontX, frontY, false);

    if (spec.impactFxId) {
      st.pendingImpacts.push({
        delay: spec.projectile ? 0.18 : 0.11,
        fxId: spec.impactFxId,
        x: impactX,
        y: impactY,
        palette: spec.palette,
        hitStopSec: reducedMotion ? 0 : timing.hitStopSec,
        shakeAmp: reducedMotion ? 0 : spec.shakeAmp,
        targetHero: isSelfEffect,
      });
    } else if (!reducedMotion && spec.shakeAmp > 0) {
      st.shakeAmp = Math.max(st.shakeAmp, spec.shakeAmp);
      st.shakeLeft = Math.max(st.shakeLeft, 0.22);
    }
    if (!isSelfEffect && !spec.impactFxId) {
      triggerMonsterHurt(st);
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
    const frame = createPixelFrame(layout.w, layout.h);
    const rgbaScratch = new Uint8ClampedArray(layout.w * layout.h * 4);
    const { heroX: HERO_X, groundY: GROUND_Y } = layout;
    const layoutTargetX = layout.targetX;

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

        // Cập nhật trạng thái hoạt ảnh quái
        if (st.mAnim !== 'idle') {
          st.mTimer += dt;
          if (st.mTimer >= st.mDuration) {
            if (st.mQueued) {
              st.mAnim = st.mQueued;
              st.mQueued = null;
              st.mTimer = 0;
              st.mDuration = 0.46;
            } else {
              st.mAnim = 'idle';
              st.mTimer = 0;
            }
          }
        }
        if (st.monsterDefeated) {
          st.mDefeatTimer += dt;
        } else {
          st.mDefeatTimer = 0;
        }
        if (st.monsterTelegraph && st.mAnim === 'idle') {
          st.mTelegraphTimer += dt;
        } else if (!st.monsterTelegraph) {
          st.mTelegraphTimer = 0;
        }
        st.heroSlide *= Math.exp(-dt * 6);
        if (Math.abs(st.heroSlide) < 0.2) st.heroSlide = 0;

        // Sinh hiệu ứng trễ (chiêu quái, phản công)
        if (st.pendingSpawns.length > 0) {
          const waiting: PendingSpawn[] = [];
          for (const sp of st.pendingSpawns) {
            sp.delay -= dt;
            if (sp.delay <= 0) {
              void loadPixelFxModule(sp.fxId).then((mod) => {
                if (!mod || unmounted) return;
                const fx = createPixelFx(mod, {
                  x: sp.x,
                  y: sp.y,
                  flip: sp.flip,
                  palette: sp.palette,
                  seed: Math.floor(st.idleClock * 100 + sp.x) % 997,
                });
                stateRef.current.activeFx.push({ fx, layer: sp.layer });
              });
            } else {
              waiting.push(sp);
            }
          }
          st.pendingSpawns = waiting;
        }

        // Xử lý hàng đợi tác động (impactFx + hit-stop + screen shake + phản ứng hai bên)
        if (st.pendingImpacts.length > 0) {
          const remaining: PendingImpact[] = [];
          for (const imp of st.pendingImpacts) {
            imp.delay -= dt;
            if (imp.delay <= 0) {
              if (!imp.targetHero) {
                triggerMonsterHurt(st);
              } else if (imp.heroReact === 'dodge') {
                st.heroSlide = -10;
              } else if (imp.heroReact === 'parry') {
                st.anim = 'parry';
                st.queuedAnim = 'slash';
                st.animTimer = 0;
                st.animDuration = 0.36;
              } else if (imp.heroReact === 'hurt') {
                st.anim = 'hurt';
                st.queuedAnim = null;
                st.animTimer = 0;
                st.animDuration = 0.42;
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

      // Vẽ khung hình chuẩn 4 bước: Back FX -> Quái/Boss -> Hiệp Sĩ 4 lớp -> Front FX
      frame.ox = -sx;
      frame.oy = -sy;
      clearPixelFrame(frame);

      for (const entry of st.activeFx) {
        if (entry.layer === 'back') {
          entry.fx.draw(frame, 'back');
          entry.fx.draw(frame, 'front');
        } else {
          entry.fx.draw(frame, 'back');
        }
      }

      // Quái / Boss bên phải, cùng mặt đất
      const prof = st.profile;
      let mState: MonsterAnimState;
      let mProgress: number;
      if (st.monsterDefeated) {
        mState = 'defeat';
        mProgress = Math.min(1, st.mDefeatTimer / 1.1);
      } else if (st.mAnim !== 'idle') {
        mState = st.mAnim;
        mProgress = Math.min(1, st.mTimer / Math.max(0.01, st.mDuration));
      } else if (st.monsterStunned) {
        mState = 'stunned';
        mProgress = 0;
      } else if (st.monsterTelegraph) {
        mState = 'telegraph';
        mProgress = Math.min(1, st.mTelegraphTimer / 0.4);
      } else {
        mState = 'idle';
        mProgress = 0;
      }
      drawMonsterOnFrame(frame, {
        x: monsterXFor(layoutTargetX, prof.scale, prof.archetype),
        groundY: GROUND_Y,
        state: mState,
        progress: mProgress,
        timeSec: st.idleClock,
        profile: prof,
      });

      const animPhase =
        st.anim === 'idle'
          ? st.idleClock
          : Math.min(1, st.animTimer / Math.max(0.01, st.animDuration));

      drawKnightOnFrame(frame, {
        x: HERO_X + st.heroSlide,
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
      stateRef.current.pendingSpawns = [];
    };
  }, [layout]);

  return (
    <div
      ref={wrapRef}
      className={`absolute inset-0 w-full h-full pointer-events-none ${className}`}
    >
      <canvas
        ref={canvasRef}
        width={layout.w}
        height={layout.h}
        aria-label={`Sân khấu chiến đấu pixel của Hiệp Sĩ đối đầu ${enemyNameVi ?? 'Quái vật'}`}
        className="block absolute inset-0 w-full h-full pointer-events-none"
        style={{ imageRendering: 'pixelated' }}
      />
    </div>
  );
};

export default BattlePixelStage;
