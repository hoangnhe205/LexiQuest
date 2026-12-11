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
  clampEvolutionStage,
  drawCompanionOnFrame,
  resolveCompanionEvolutionStage,
  type CompanionAnimState,
  type CompanionEvolutionStage,
} from '../utils/companionPixelRenderer';
import {
  createWeatherParticles,
  drawBattleWeatherLayer,
  resolveBattleWeather,
  stepWeatherParticles,
  type BattleWeatherType,
  type WeatherParticle,
} from '../utils/battleWeatherRenderer';
import {
  drawFloatingCombatTexts,
  spawnFloatingText,
  stepFloatingTexts,
  type FloatingCombatTextItem,
  type FloatingTextStageEvent,
} from '../utils/floatingCombatText';
import {
  clearPixelFrame,
  createPixelFrame,
  createPixelFx,
  getFramePainter,
  hexToUint32,
  presentFrameToCanvas,
  type FrameBuffer,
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
  /** Mã Linh Thú đang trang bị (ưu tiên truyền từ BattleArena, mặc định đọc từ hero) */
  equippedCompanion?: string | null;
  /** Cấp tiến hóa Linh Thú (1 | 2 | 3) để hiển thị hạt tinh anh & vương miện cổ ngữ */
  companionEvolutionStage?: CompanionEvolutionStage;
  /** Loại thời tiết chủ động (tự suy luận theo chương/Boss nếu bỏ trống) */
  weatherType?: BattleWeatherType;
  /** Chế độ trận đấu hỗ trợ suy luận thời tiết (vd: 'world_boss', 'guild_raid', 'labyrinth_deep') */
  battleMode?: string;
  /** Hàng đợi sự kiện chữ nổi sát thương / trạng thái từ BattleArena */
  floatingTextEvents?: readonly FloatingTextStageEvent[];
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
/** Độ phân giải dọc mục tiêu chuẩn 16-bit/32-bit (~400x176 trên desktop) để khử lỗi lệch cỡ pixel (Mixels). */
export const TARGET_STAGE_INTERNAL_HEIGHT = 176;

export interface StageAtmosphereTheme {
  chapterKey: 'meadow' | 'clockwork' | 'citadel';
  particleCount: number;
  colors: readonly [string, string, string];
  motion: 'firefly' | 'dust' | 'ember';
  rimColor: string;
}

const ATMOSPHERE_THEMES: Record<
  StageAtmosphereTheme['chapterKey'],
  StageAtmosphereTheme
> = {
  meadow: {
    chapterKey: 'meadow',
    particleCount: 12,
    colors: ['#bef264', '#fde047', '#fef08a'],
    motion: 'firefly',
    rimColor: '#e4fca8',
  },
  clockwork: {
    chapterKey: 'clockwork',
    particleCount: 12,
    colors: ['#d97706', '#fbbf24', '#fde68a'],
    motion: 'dust',
    rimColor: '#fde68a',
  },
  citadel: {
    chapterKey: 'citadel',
    particleCount: 13,
    colors: ['#f43f5e', '#fb7185', '#c084fc'],
    motion: 'ember',
    rimColor: '#e9b8ff',
  },
};

/** Chọn bảng hạt ánh sáng môi trường & màu ánh sáng viền (rim light) theo chương sân đấu. */
export function resolveStageAtmosphere(
  chapterId?: number | string
): StageAtmosphereTheme {
  if (chapterId === 2 || chapterId === 'clockwork') {
    return ATMOSPHERE_THEMES.clockwork;
  }
  if (chapterId === 3 || chapterId === 'citadel') {
    return ATMOSPHERE_THEMES.citadel;
  }
  return ATMOSPHERE_THEMES.meadow;
}

/**
 * Vẽ 10–14 hạt sáng pixel siêu nhẹ bay lơ lửng theo chương (đom đóm Chương 1,
 * bụi vàng đồng Chương 2, tàn lửa tím đỏ Chương 3) giúp hòa trộn nhân vật vào nền tối.
 */
export function drawAmbientAtmosphere(
  frame: FrameBuffer,
  groundY: number,
  timeSec: number,
  theme: StageAtmosphereTheme,
  reducedMotion = false
): void {
  const p = getFramePainter(frame);
  const w = frame.w;
  const minY = Math.max(18, Math.round(frame.h * 0.28));
  const maxY = Math.max(minY + 12, groundY - 4);
  const spanY = maxY - minY;
  const cols = theme.colors.map(hexToUint32);
  const t = reducedMotion ? 0.5 : timeSec;

  p.reset();
  p.place(0, 0);

  for (let i = 0; i < theme.particleCount; i += 1) {
    // Hạt giống tất định theo chỉ số i để tránh cấp phát mảng mỗi frame
    const seedA = ((i * 73 + 19) % 100) / 100;
    const seedB = ((i * 41 + 11) % 100) / 100;
    const speed = 0.45 + (i % 4) * 0.18;
    const col = cols[i % cols.length];

    let px: number;
    let py: number;
    let alpha: number;

    if (theme.motion === 'firefly') {
      px = ((seedA * w + Math.sin(t * speed + i * 1.7) * 14 + t * (2.5 + (i % 3))) % w + w) % w;
      py = minY + seedB * spanY + Math.cos(t * (speed * 1.4) + i * 2.3) * 6;
      const blink = 0.35 + 0.65 * Math.pow(0.5 + 0.5 * Math.sin(t * (1.8 + (i % 3) * 0.6) + i * 1.9), 2);
      alpha = 0.42 + 0.45 * blink;
    } else if (theme.motion === 'dust') {
      px = ((seedA * w + t * (4.5 + (i % 3) * 1.6)) % w + w) % w;
      py =
        minY +
        ((seedB * spanY + t * (2.0 + (i % 2)) + Math.sin(t * 1.2 + i) * 4) % spanY);
      const shimmer = 0.5 + 0.5 * Math.sin(t * 2.4 + i * 1.5);
      alpha = 0.3 + 0.42 * shimmer;
    } else {
      // Citadel rising embers
      px =
        ((seedA * w + Math.sin(t * (1.4 + speed * 0.4) + i * 2.1) * 9 + t * 1.5) % w + w) %
        w;
      const rise = (seedB * spanY + t * (8 + (i % 4) * 3.2)) % spanY;
      py = maxY - rise;
      const lifeFade = Math.sin((rise / Math.max(1, spanY)) * Math.PI);
      alpha = 0.25 + 0.65 * lifeFade;
    }

    const rx = Math.round(px);
    const ry = Math.round(py);
    p.blend(rx, ry, col, alpha);
    p.light(rx, ry, col, alpha * 0.55);
    if (i % 3 === 0) {
      p.glow(rx, ry, 2.8, col, alpha * 0.16);
    }
  }
}

/**
 * Chuyển kích thước khu vực sân đấu (CSS px) thành layout pixel nội bộ mịn chuẩn 16-bit/32-bit
 * (~400..508 x 176 trên desktop, pixel vuông 1:1 chống Mixels).
 * Giữ tỷ lệ phần trăm giữa Hiệp Sĩ bên trái và Quái bên phải để pixelfx đánh trúng tâm mục tiêu.
 */
export function computeStageLayout(cssW: number, cssH: number): StageLayout {
  const safeW = Math.max(120, cssW);
  const safeH = Math.max(120, cssH);
  const pc = Math.min(2.15, Math.max(1.45, safeH / TARGET_STAGE_INTERNAL_HEIGHT));
  const w = Math.max(160, Math.round(safeW / pc));
  const h = Math.max(110, Math.round(safeH / pc));
  const narrow = safeW < 640;
  const heroRatio = narrow ? 0.19 : 0.165;
  const targetRatio = narrow ? 0.81 : 0.845;
  const groundRatio = 0.94;
  return {
    w,
    h,
    pc,
    heroX: Math.round(w * heroRatio),
    targetX: Math.round(w * targetRatio),
    groundY: Math.round(h * groundRatio),
    targetMidH: Math.round(h * 0.17),
  };
}
/** Vị trí X của quái: lùi vào trong khi quái to để không bị tràn mép phải. */
export function monsterXFor(
  targetX: number,
  scale: number,
  archetype: string
): number {
  const extra = archetype === 'dragon_boss' ? 18 : 0;
  return Math.round(targetX - (scale - 1) * 14 - extra);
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
  equippedCompanion,
  companionEvolutionStage,
  weatherType,
  battleMode,
  floatingTextEvents,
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

  const atmosphere = useMemo(
    () => resolveStageAtmosphere(enemy?.chapterId),
    [enemy?.chapterId]
  );

  const resolvedCompanionId =
    equippedCompanion !== undefined
      ? equippedCompanion
      : hero.equippedCompanion ?? hero.companionId ?? null;

  const resolvedEvolutionStage: CompanionEvolutionStage = useMemo(() => {
    if (companionEvolutionStage !== undefined) {
      return clampEvolutionStage(companionEvolutionStage);
    }
    return resolveCompanionEvolutionStage(hero, resolvedCompanionId);
  }, [companionEvolutionStage, hero, resolvedCompanionId]);

  const resolvedWeather: BattleWeatherType = useMemo(
    () =>
      weatherType ??
      resolveBattleWeather({
        chapterId: enemy?.chapterId,
        isBoss: enemy?.isBoss || enemy?.kind === 'boss',
        mode: battleMode,
      }),
    [weatherType, enemy?.chapterId, enemy?.isBoss, enemy?.kind, battleMode]
  );

  const stateRef = useRef({
    profile: monsterProfile,
    atmosphere,
    weather: resolvedWeather,
    weatherParticles: createWeatherParticles(resolvedWeather, layout.w, layout.h) as WeatherParticle[],
    companionId: resolvedCompanionId,
    companionEvolutionStage: resolvedEvolutionStage,
    cAnim: 'idle' as CompanionAnimState,
    cTimer: 0,
    cDuration: 0.65,
    floatingTexts: [] as FloatingCombatTextItem[],
    lastFloatingSeq: -1,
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
  stateRef.current.atmosphere = atmosphere;
  stateRef.current.companionId = resolvedCompanionId;
  stateRef.current.companionEvolutionStage = resolvedEvolutionStage;
  stateRef.current.monsterTelegraph = monsterTelegraph;
  stateRef.current.monsterStunned = monsterStunned;
  stateRef.current.monsterDefeated = monsterDefeated;
  stateRef.current.loadout = loadout;
  stateRef.current.fastBattleMode = fastBattleMode;
  stateRef.current.enemyEnraged = enemyEnraged;
  stateRef.current.enemyBroken = enemyBroken;

  // Khởi tạo lại hệ hạt thời tiết tất định khi đổi thời tiết hoặc kích thước khung
  useEffect(() => {
    stateRef.current.weather = resolvedWeather;
    stateRef.current.weatherParticles = createWeatherParticles(
      resolvedWeather,
      layout.w,
      layout.h
    );
  }, [resolvedWeather, layout.w, layout.h]);

  // Nạp các sự kiện chữ nổi sát thương/trạng thái mới từ BattleArena
  useEffect(() => {
    if (!floatingTextEvents || floatingTextEvents.length === 0) return;
    const st = stateRef.current;
    const lay = layoutRef.current;
    const prof = st.profile;
    const mX = monsterXFor(lay.targetX, prof.scale, prof.archetype);
    const mHeight = MONSTER_HEIGHTS[prof.archetype] * prof.scale;

    for (const ev of floatingTextEvents) {
      if (ev.seq <= st.lastFloatingSeq) continue;
      st.lastFloatingSeq = ev.seq;

      const spawnX = ev.target === 'hero' ? lay.heroX + st.heroSlide : mX;
      const spawnY =
        ev.target === 'hero'
          ? Math.max(24, lay.groundY - 52)
          : Math.max(20, lay.groundY - mHeight - 10);

      st.floatingTexts.push(
        spawnFloatingText({
          id: ev.seq,
          text: ev.text,
          kind: ev.kind,
          x: spawnX,
          y: spawnY,
        })
      );

      // Linh Thú nhảy ăn mừng khi nổ CRIT, PARRY hoặc BREAK
      if (
        (ev.kind === 'crit' || ev.kind === 'parry' || ev.kind === 'break') &&
        st.cAnim !== 'ultimate'
      ) {
        st.cAnim = 'cheer';
        st.cTimer = 0;
        st.cDuration = 0.68;
      }
    }

    if (st.floatingTexts.length > 16) {
      st.floatingTexts = st.floatingTexts.slice(-16);
    }
  }, [floatingTextEvents]);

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
        st0.cAnim = 'cheer';
        st0.cTimer = 0;
        st0.cDuration = 0.7;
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
    if (action === 'ultimate') {
      st.cAnim = 'ultimate';
      st.cTimer = 0;
      st.cDuration = 0.95;
    } else if (action === 'parry' || action === 'skill_break') {
      st.cAnim = 'cheer';
      st.cTimer = 0;
      st.cDuration = 0.68;
    }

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

        // Cập nhật trạng thái hoạt ảnh Linh Thú
        if (st.cAnim !== 'idle') {
          st.cTimer += dt;
          if (st.cTimer >= st.cDuration) {
            st.cAnim = 'idle';
            st.cTimer = 0;
          }
        }

        // Cập nhật hạt thời tiết động & chữ nổi parabol
        st.weatherParticles = stepWeatherParticles(
          st.weatherParticles,
          dt,
          layout.w,
          layout.h,
          reducedMotion
        );
        if (st.floatingTexts.length > 0) {
          st.floatingTexts = stepFloatingTexts(st.floatingTexts, dt);
        }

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

      // Vẽ khung hình chuẩn Đợt 19:
      // Thời tiết nền xa -> Back FX -> Quái/Boss -> Linh Thú (sau) -> Hiệp Sĩ 4 lớp
      // -> Linh Thú (khi lao lên Ultimate) -> Front FX -> Thời tiết tiền cảnh -> Chữ nổi trên cùng
      frame.ox = -sx;
      frame.oy = -sy;
      clearPixelFrame(frame);

      // Xác định trạng thái quái trước để truyền telegraph cho bão cực quang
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

      // 1. Lớp thời tiết động xa nền (đom đóm / mưa đồng hồ / tàn lửa / bão cực quang)
      drawBattleWeatherLayer(frame, {
        weather: st.weather,
        particles: st.weatherParticles,
        layer: 'back',
        timeSec: st.idleClock,
        bossTelegraph: mState === 'telegraph' || st.monsterTelegraph,
        reducedMotion,
      });

      // 2. Back FX
      for (const entry of st.activeFx) {
        if (entry.layer === 'back') {
          entry.fx.draw(frame, 'back');
          entry.fx.draw(frame, 'front');
        } else {
          entry.fx.draw(frame, 'back');
        }
      }

      // 3. Quái / Boss bên phải, cùng mặt đất (có bóng tiếp đất 2 lớp + rim light theo chương)
      drawMonsterOnFrame(frame, {
        x: monsterXFor(layoutTargetX, prof.scale, prof.archetype),
        groundY: GROUND_Y,
        state: mState,
        progress: mProgress,
        timeSec: st.idleClock,
        profile: prof,
        rimColor: st.atmosphere.rimColor,
      });

      const cProgress =
        st.cAnim === 'idle'
          ? 0
          : Math.min(1, st.cTimer / Math.max(0.01, st.cDuration));

      // 4. Linh Thú phía sau Hiệp Sĩ (trạng thái idle / cheer)
      if (st.companionId && st.cAnim !== 'ultimate') {
        drawCompanionOnFrame(frame, {
          heroX: HERO_X + st.heroSlide,
          groundY: GROUND_Y,
          companionId: st.companionId,
          evolutionStage: st.companionEvolutionStage,
          state: st.cAnim,
          progress: cProgress,
          timeSec: st.idleClock,
          rimColor: st.atmosphere.rimColor,
        });
      }

      // 5. Hiệp Sĩ 4 lớp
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
        rimColor: st.atmosphere.rimColor,
      });

      // 6. Linh Thú lao vọt lên trước Hiệp Sĩ khi thi triển Tuyệt Chiêu
      if (st.companionId && st.cAnim === 'ultimate') {
        drawCompanionOnFrame(frame, {
          heroX: HERO_X + st.heroSlide,
          groundY: GROUND_Y,
          companionId: st.companionId,
          evolutionStage: st.companionEvolutionStage,
          state: 'ultimate',
          progress: cProgress,
          timeSec: st.idleClock,
          rimColor: st.atmosphere.rimColor,
        });
      }

      // 7. Front FX
      for (const entry of st.activeFx) {
        if (entry.layer === 'front') {
          entry.fx.draw(frame, 'front');
        }
      }

      // 8. Lớp thời tiết gần camera (tiền cảnh tạo chiều sâu)
      drawBattleWeatherLayer(frame, {
        weather: st.weather,
        particles: st.weatherParticles,
        layer: 'front',
        timeSec: st.idleClock,
        bossTelegraph: mState === 'telegraph' || st.monsterTelegraph,
        reducedMotion,
      });

      // 9. Lớp trên cùng: Số sát thương & trạng thái nổi font pixel sắc nét
      drawFloatingCombatTexts(frame, st.floatingTexts);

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
