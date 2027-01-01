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
  drawHeroLayeredSprite,
  drawHeroSpritesheetOverlays,
  mapKnightAnimToLayerAnim,
} from '../utils/heroCanvasLayers';
import { resolveHeroVisualLoadout } from '../utils/heroEquipmentVisuals';
import {
  clampEvolutionStage,
  drawCompanionOnFrame,
  getCompanionPoseTransform,
  normalizeCompanionVisualId,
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
  getMonsterPoseTransform,
  MONSTER_HEIGHTS,
  type MonsterAnimState,
} from '../utils/monsterPixelRenderer';
import {
  createCameraState,
  getCombatCameraTarget,
  stepCameraState,
  type CameraState,
  type CombatCameraEventKind,
} from '../utils/parallaxCamera';
import {
  renderParallaxBackground,
  resolveParallaxTheme,
  type ParallaxThemeId,
} from '../utils/parallaxStageRenderer';
import {
  computeSpriteFrameRect,
  drawSpriteFrame,
  spriteSheetCache,
  type SpriteSheetSpec,
} from '../utils/spriteSheetEngine';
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
  /** Ghi đè chế độ đồ họa (mặc định đọc từ hero.graphicsMode ?? 'spritesheet') */
  graphicsMode?: 'procedural' | 'spritesheet';
  /** Ghi đè bật/tắt nền Parallax 4 lớp & Camera động (mặc định hero.parallaxEnabled ?? true) */
  parallaxEnabled?: boolean;
  /** Cắt khung camera nội bộ từ preset khung nhìn chiến đấu (vd: 400x176, 320x128, 352x176) */
  viewportCrop?: { x: number; y: number; w: number; h: number };
  /** Hệ số phóng nguyên bội (1 | 2) bảo đảm pixel sắc nét 1:1 / 2:1 */
  integerScale?: 1 | 2;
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

/** Ánh xạ sự kiện chiến đấu sân khấu sang mục tiêu camera lò xo (lia + zoom). */
export function resolveCameraEventForStageAction(
  action: StageAction
): CombatCameraEventKind {
  switch (action) {
    case 'normal':
      return 'hero_attack';
    case 'heavy':
    case 'skill_break':
    case 'voice_chant':
      return 'hero_heavy';
    case 'ultimate':
      return 'hero_ultimate';
    case 'parry':
    case 'enemy_parried':
      return 'parry';
    case 'enemy_attack':
    case 'enemy_heavy':
    case 'enemy_dodged':
      return 'enemy_attack';
    case 'enemy_boss_skill':
      return 'boss_skill';
    case 'heal':
    default:
      return 'idle';
  }
}

function resolveSpriteAnimName(
  spec: SpriteSheetSpec,
  candidates: readonly string[]
): string {
  for (const name of candidates) {
    if (spec.animations[name]) return name;
  }
  return 'idle';
}

/** Vẽ bóng tiếp đất 2 lớp phong cách pixel co giãn theo vị trí/nhảy của nhân vật. */
function drawTwoLayerGroundShadow(
  ctx: CanvasRenderingContext2D,
  cx: number,
  groundY: number,
  rx: number,
  ry: number,
  alpha = 1
): void {
  if (alpha <= 0.02 || rx <= 1 || ry <= 0.5) return;
  const x0 = Math.round(cx);
  const y0 = Math.round(groundY + 1);
  const outerRx = Math.max(4, Math.round(rx));
  const outerRy = Math.max(2, Math.round(ry));
  const innerRx = Math.max(2, Math.round(outerRx * 0.62));
  const innerRy = Math.max(1, Math.round(outerRy * 0.6));

  ctx.save();
  ctx.fillStyle = '#090d1a';
  ctx.globalAlpha = 0.34 * alpha;
  ctx.fillRect(x0 - outerRx, y0 - Math.floor(outerRy / 2), outerRx * 2, outerRy);
  ctx.fillRect(
    x0 - Math.max(2, outerRx - 2),
    y0 - Math.floor(outerRy / 2) - 1,
    Math.max(4, (outerRx - 2) * 2),
    outerRy + 2
  );

  ctx.globalAlpha = 0.56 * alpha;
  ctx.fillRect(x0 - innerRx, y0 - Math.floor(innerRy / 2), innerRx * 2, Math.max(1, innerRy));
  ctx.restore();
}

/** Blit FrameBuffer trong suốt lên canvas đích qua offscreen canvas tái sử dụng (giữ trong suốt + theo tọa độ camera). */
function blitFrameOverCanvas(
  destCtx: CanvasRenderingContext2D,
  frame: FrameBuffer,
  rgbaScratch: Uint8ClampedArray,
  blitCanvas: HTMLCanvasElement | null,
  blitCtx: CanvasRenderingContext2D | null,
  lightK = 1.05
): void {
  if (!blitCanvas || !blitCtx) return;
  if (presentFrameToCanvas(blitCtx, frame, rgbaScratch, null, lightK)) {
    destCtx.imageSmoothingEnabled = false;
    destCtx.drawImage(blitCanvas, 0, 0);
  }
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
  graphicsMode,
  parallaxEnabled,
  viewportCrop,
  integerScale,
  className = '',
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const cropW = viewportCrop?.w;
  const cropH = viewportCrop?.h;
  const computeFixedCropLayout = (cw: number, ch: number, scale: 1 | 2): StageLayout => {
    const w = Math.max(160, Math.round(cw));
    const h = Math.max(110, Math.round(ch));
    const narrow = w <= 360;
    const heroRatio = narrow ? 0.19 : 0.175;
    const targetRatio = narrow ? 0.81 : 0.835;
    return {
      w,
      h,
      pc: scale,
      heroX: Math.round(w * heroRatio),
      targetX: Math.round(w * targetRatio),
      groundY: Math.round(h * 0.93),
      targetMidH: Math.round(h * 0.18),
    };
  };
  const [layout, setLayout] = useState<StageLayout>(() =>
    cropW && cropH
      ? computeFixedCropLayout(cropW, cropH, integerScale ?? 1)
      : computeStageLayout(DEFAULT_CSS_W, DEFAULT_CSS_H)
  );
  const layoutRef = useRef<StageLayout>(layout);
  layoutRef.current = layout;

  // Theo dõi kích thước khu vực sân đấu (hoặc khóa chặt theo preset viewportCrop)
  useEffect(() => {
    if (cropW && cropH) {
      const next = computeFixedCropLayout(cropW, cropH, integerScale ?? 1);
      setLayout((prev) =>
        prev.w === next.w && prev.h === next.h && prev.pc === next.pc ? prev : next
      );
      return;
    }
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
  }, [cropW, cropH, integerScale]);
  const loadout = useMemo(() => resolveKnightVisualLoadout(hero), [hero]);
  const visualLoadout = useMemo(() => resolveHeroVisualLoadout(hero), [hero]);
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

  const resolvedGraphicsMode: 'procedural' | 'spritesheet' =
    graphicsMode ?? hero.graphicsMode ?? 'spritesheet';
  const resolvedParallaxEnabled: boolean =
    parallaxEnabled ?? hero.parallaxEnabled ?? true;

  const resolvedParallaxTheme: ParallaxThemeId = useMemo(
    () =>
      resolveParallaxTheme({
        chapterId: enemy?.chapterId,
        isBoss: enemy?.isBoss || enemy?.kind === 'boss',
        mode: battleMode,
      }),
    [enemy?.chapterId, enemy?.isBoss, enemy?.kind, battleMode]
  );

  // Nạp manifest.json đúng 1 lần duy nhất khi bật chế độ PNG Spritesheet hoặc Parallax
  useEffect(() => {
    if (resolvedGraphicsMode === 'spritesheet' || resolvedParallaxEnabled) {
      void spriteSheetCache.loadManifest();
    }
  }, [resolvedGraphicsMode, resolvedParallaxEnabled]);

  const stateRef = useRef({
    profile: monsterProfile,
    enemySpriteKey: enemy?.sprite ?? null,
    atmosphere,
    weather: resolvedWeather,
    weatherParticles: createWeatherParticles(resolvedWeather, layout.w, layout.h) as WeatherParticle[],
    graphicsMode: resolvedGraphicsMode,
    parallaxEnabled: resolvedParallaxEnabled,
    parallaxTheme: resolvedParallaxTheme,
    camera: createCameraState() as CameraState,
    cameraHoldLeft: 0,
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
    visualLoadout,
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
  stateRef.current.enemySpriteKey = enemy?.sprite ?? null;
  stateRef.current.atmosphere = atmosphere;
  stateRef.current.graphicsMode = resolvedGraphicsMode;
  stateRef.current.parallaxEnabled = resolvedParallaxEnabled;
  stateRef.current.parallaxTheme = resolvedParallaxTheme;
  stateRef.current.companionId = resolvedCompanionId;
  stateRef.current.companionEvolutionStage = resolvedEvolutionStage;
  stateRef.current.monsterTelegraph = monsterTelegraph;
  stateRef.current.monsterStunned = monsterStunned;
  stateRef.current.monsterDefeated = monsterDefeated;
  stateRef.current.loadout = loadout;
  stateRef.current.visualLoadout = visualLoadout;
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
    // Kích hoạt camera lia & phóng theo sự kiện chiến đấu
    {
      const camEvent = resolveCameraEventForStageAction(action);
      const camTarget = getCombatCameraTarget(camEvent);
      stateRef.current.camera.targetX = camTarget.targetX;
      stateRef.current.camera.targetZoom = camTarget.targetZoom;
      const baseHold =
        camEvent === 'hero_ultimate' || camEvent === 'boss_skill'
          ? 0.72
          : camEvent === 'hero_heavy'
            ? 0.56
            : camEvent === 'idle'
              ? 0
              : 0.44;
      stateRef.current.cameraHoldLeft = stateRef.current.fastBattleMode
        ? baseHold * 0.65
        : baseHold;
    }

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
    const blitCanvas =
      typeof document !== 'undefined' && typeof document.createElement === 'function'
        ? document.createElement('canvas')
        : null;
    if (blitCanvas) {
      blitCanvas.width = layout.w;
      blitCanvas.height = layout.h;
    }
    const blitCtx = blitCanvas ? blitCanvas.getContext('2d') : null;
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

        // Cập nhật camera động (hết thời gian giữ -> mượt mà lùi về idle)
        if (st.cameraHoldLeft > 0) {
          st.cameraHoldLeft = Math.max(0, st.cameraHoldLeft - dt);
          if (st.cameraHoldLeft === 0) {
            const idleCam = getCombatCameraTarget('idle');
            st.camera.targetX = idleCam.targetX;
            st.camera.targetZoom = idleCam.targetZoom;
          }
        }
        st.camera = stepCameraState(
          st.camera,
          dt,
          reducedMotion || !st.parallaxEnabled
        );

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

      // Pipeline 7 lớp Đợt 21 trên Canvas 400x176:
      // 1. Nền Parallax 4 lớp theo CameraState
      // 2. Hạt thời tiết lớp xa (back)
      // 3. Bóng tiếp đất 2 lớp co giãn theo nhân vật
      // 4. Lớp back của pixelfx (offscreen buffer giữ trong suốt theo tọa độ camera)
      // 5. Linh Thú + Hiệp Sĩ + Quái (ưu tiên PNG Spritesheet nếu sẵn sàng, tự dự phòng code Đợt 18/19)
      // 6. Lớp front + ánh sáng light của pixelfx
      // 7. Hạt thời tiết lớp gần (front) + Số sát thương nổi (floatingCombatText)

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

      const mX = monsterXFor(layoutTargetX, prof.scale, prof.archetype);
      const heroDrawX = HERO_X + st.heroSlide;
      const cProgress =
        st.cAnim === 'idle'
          ? 0
          : Math.min(1, st.cTimer / Math.max(0.01, st.cDuration));
      const animPhase =
        st.anim === 'idle'
          ? st.idleClock
          : Math.min(1, st.animTimer / Math.max(0.01, st.animDuration));

      if (ctx) {
        ctx.imageSmoothingEnabled = false;
        const camX = st.parallaxEnabled && !reducedMotion ? st.camera.x : 0;
        const camY = st.parallaxEnabled && !reducedMotion ? st.camera.y : 0;
        const camZoom =
          st.parallaxEnabled && !reducedMotion ? st.camera.zoom : 1;
        const zoomCx = layout.w * 0.5;
        const zoomCy = GROUND_Y * 0.72;

        // LỚP 1: Nền Parallax 4 lớp (hoặc nền trong suốt khi tắt Parallax)
        if (st.parallaxEnabled) {
          const bgLayerImages =
            st.graphicsMode === 'spritesheet'
              ? spriteSheetCache.getBackgroundLayerImages(st.parallaxTheme)
              : undefined;
          renderParallaxBackground(ctx, {
            theme: st.parallaxTheme,
            width: layout.w,
            height: layout.h,
            groundY: GROUND_Y,
            cameraX: camX - sx,
            cameraZoom: camZoom,
            timeSec: st.idleClock,
            reducedMotion,
            layerImages: bgLayerImages,
          });
        } else if (typeof ctx.clearRect === 'function') {
          ctx.clearRect(0, 0, layout.w, layout.h);
        }

        // LỚP 2: Hạt thời tiết lớp xa
        frame.ox = 0;
        frame.oy = 0;
        clearPixelFrame(frame);
        drawBattleWeatherLayer(frame, {
          weather: st.weather,
          particles: st.weatherParticles,
          layer: 'back',
          timeSec: st.idleClock,
          bossTelegraph: mState === 'telegraph' || st.monsterTelegraph,
          reducedMotion,
        });
        blitFrameOverCanvas(ctx, frame, rgbaScratch, blitCanvas, blitCtx, 1.05);

        // Khởi tạo ma trận biến đổi theo Camera Chiến Đấu cho các lớp 3..6
        ctx.save();
        ctx.imageSmoothingEnabled = false;
        if (camZoom > 1.0005 && typeof ctx.translate === 'function' && typeof ctx.scale === 'function') {
          ctx.translate(zoomCx, zoomCy);
          ctx.scale(camZoom, camZoom);
          ctx.translate(-zoomCx, -zoomCy);
        }
        if (typeof ctx.translate === 'function') {
          ctx.translate(Math.round(-camX + sx), Math.round(camY + sy));
        }

        // Kiểm tra spritesheet PNG sẵn sàng (ưu tiên bản thử Sprite Studio -> manifest.json)
        const useSpritesheet = st.graphicsMode === 'spritesheet';
        const heroSprite = useSpritesheet
          ? spriteSheetCache.getReadySprite(['hero', 'knight', 'hero_knight'])
          : null;
        const monsterSprite = useSpritesheet
          ? spriteSheetCache.getReadySprite([
              st.enemySpriteKey,
              prof.archetype,
              'monster',
            ])
          : null;
        const normalizedCompId = normalizeCompanionVisualId(st.companionId);
        const companionSprite =
          useSpritesheet && st.companionId
            ? spriteSheetCache.getReadySprite([
                normalizedCompId,
                st.companionId,
                'companion',
              ])
            : null;

        // LỚP 3: Bóng tiếp đất 2 lớp co giãn theo vị trí từng nhân vật
        const mPose = getMonsterPoseTransform(
          mState,
          mProgress,
          st.idleClock,
          prof.archetype
        );
        const mShadowScale = Math.max(0.5, (1 - Math.max(0, -mPose.offsetY) / 40) * prof.scale);
        drawTwoLayerGroundShadow(
          ctx,
          mX + mPose.offsetX,
          GROUND_Y,
          15 * mShadowScale,
          3.6 * Math.min(1.3, prof.scale),
          mPose.alpha * (monsterSprite ? 1 : 0.45)
        );

        if (st.companionId) {
          const cPose = getCompanionPoseTransform(
            st.cAnim,
            cProgress,
            st.idleClock,
            st.companionId
          );
          const compBaseX = heroDrawX - 24 + cPose.offsetX;
          const compShrink = Math.max(0.55, 1 - cPose.hopHeight * 0.03);
          drawTwoLayerGroundShadow(
            ctx,
            compBaseX,
            GROUND_Y,
            8 * compShrink,
            2.4 * compShrink,
            companionSprite ? 0.95 : 0.42
          );
        }

        const heroHopScale = st.anim === 'slash' ? 1.08 : st.anim === 'hurt' ? 0.92 : 1;
        drawTwoLayerGroundShadow(
          ctx,
          heroDrawX,
          GROUND_Y,
          13 * heroHopScale,
          3.2,
          1
        );

        // LỚP 4: Lớp `back` của pixelfx (vẽ qua offscreen buffer giữ trong suốt)
        let hasBackFx = false;
        clearPixelFrame(frame);
        for (const entry of st.activeFx) {
          if (entry.layer === 'back') {
            entry.fx.draw(frame, 'back');
            entry.fx.draw(frame, 'front');
            hasBackFx = true;
          } else {
            entry.fx.draw(frame, 'back');
            hasBackFx = true;
          }
        }
        if (hasBackFx) {
          blitFrameOverCanvas(ctx, frame, rgbaScratch, blitCanvas, blitCtx, 1.05);
        }

        // LỚP 5: Linh Thú + Hiệp Sĩ + Quái (PNG Spritesheet hoặc tự động dự phòng đồ họa code Đợt 18/19)
        const flushProceduralBuffer = () => {
          blitFrameOverCanvas(ctx, frame, rgbaScratch, blitCanvas, blitCtx, 1.02);
          clearPixelFrame(frame);
        };

        clearPixelFrame(frame);
        let proceduralDirty = false;

        // 5a. Quái / Boss
        if (monsterSprite) {
          const animCandidates =
            mState === 'attack'
              ? ['attack', 'slash', 'idle']
              : mState === 'cast'
                ? ['cast', 'attack', 'slash', 'idle']
                : mState === 'hurt' || mState === 'stunned' || mState === 'defeat'
                  ? ['hurt', 'idle']
                  : ['idle'];
          const clipName = resolveSpriteAnimName(monsterSprite.spec, animCandidates);
          const clipElapsed = mState === 'idle' ? st.idleClock : st.mTimer;
          const rect = computeSpriteFrameRect(
            monsterSprite.spec,
            clipName,
            clipElapsed
          );
          drawSpriteFrame(ctx, monsterSprite.image, rect, {
            x: mX + mPose.offsetX,
            y: GROUND_Y + mPose.offsetY,
            scale: (monsterSprite.spec.scale ?? 1) * prof.scale,
            anchorX: monsterSprite.spec.anchorX ?? 0.5,
            anchorY: monsterSprite.spec.anchorY ?? 1,
            offsetY: monsterSprite.spec.offsetY ?? 0,
            flipX: true,
            alpha: mPose.alpha,
            hitFlash: mPose.hitFlashAlpha,
          });
        } else {
          drawMonsterOnFrame(frame, {
            x: mX,
            groundY: GROUND_Y,
            state: mState,
            progress: mProgress,
            timeSec: st.idleClock,
            profile: prof,
            rimColor: st.atmosphere.rimColor,
          });
          proceduralDirty = true;
        }

        // 5b. Linh Thú phía sau Hiệp Sĩ (idle / cheer)
        if (st.companionId && st.cAnim !== 'ultimate') {
          if (companionSprite) {
            if (proceduralDirty) {
              flushProceduralBuffer();
              proceduralDirty = false;
            }
            const cPose = getCompanionPoseTransform(
              st.cAnim,
              cProgress,
              st.idleClock,
              st.companionId
            );
            const clipName = resolveSpriteAnimName(
              companionSprite.spec,
              st.cAnim === 'cheer' ? ['cheer', 'slash', 'idle'] : ['idle']
            );
            const rect = computeSpriteFrameRect(
              companionSprite.spec,
              clipName,
              st.cAnim === 'idle' ? st.idleClock : st.cTimer
            );
            drawSpriteFrame(ctx, companionSprite.image, rect, {
              x: heroDrawX - 24 + cPose.offsetX,
              y: GROUND_Y + cPose.offsetY,
              scale: companionSprite.spec.scale ?? 0.85,
              anchorX: companionSprite.spec.anchorX ?? 0.5,
              anchorY: companionSprite.spec.anchorY ?? 1,
              offsetY: companionSprite.spec.offsetY ?? 0,
              flipX: false,
            });
          } else {
            drawCompanionOnFrame(frame, {
              heroX: heroDrawX,
              groundY: GROUND_Y,
              companionId: st.companionId,
              evolutionStage: st.companionEvolutionStage,
              state: st.cAnim,
              progress: cProgress,
              timeSec: st.idleClock,
              rimColor: st.atmosphere.rimColor,
            });
            proceduralDirty = true;
          }
        }

        // 5c. Hiệp Sĩ (vẽ 4 lớp ngoại trang thật từ 300 món Gacha hoặc giữ PNG spritesheet + phủ Hào Quang & Vệt Chém)
        if (proceduralDirty) {
          flushProceduralBuffer();
          proceduralDirty = false;
        }
        const layerAnim = mapKnightAnimToLayerAnim(st.anim);

        if (heroSprite) {
          const heroAnimCandidates =
            st.anim === 'slash' || st.anim === 'windup'
              ? ['slash', 'attack', 'idle']
              : st.anim === 'cast'
                ? ['cast', 'slash', 'idle']
                : st.anim === 'parry'
                  ? ['parry', 'slash', 'idle']
                  : st.anim === 'hurt'
                    ? ['hurt', 'idle']
                    : ['idle'];
          const clipName = resolveSpriteAnimName(
            heroSprite.spec,
            heroAnimCandidates
          );
          const clipElapsed = st.anim === 'idle' ? st.idleClock : st.animTimer;
          const rect = computeSpriteFrameRect(
            heroSprite.spec,
            clipName,
            clipElapsed
          );
          const heroLungeX =
            st.anim === 'slash'
              ? Math.sin(Math.min(1, animPhase) * Math.PI) * 14
              : st.anim === 'hurt'
                ? -Math.sin(Math.min(1, animPhase) * Math.PI) * 6
                : 0;
          const heroHitFlash =
            st.anim === 'hurt' ? Math.max(0, 1 - animPhase * 2.2) : 0;

          const overlayOptions = {
            loadout: st.visualLoadout,
            x: heroDrawX + heroLungeX,
            groundY: GROUND_Y,
            scale: 1,
            anim: layerAnim,
            timeSec: st.idleClock,
            phase: animPhase,
          };

          drawHeroSpritesheetOverlays(ctx, overlayOptions, 'back');

          drawSpriteFrame(ctx, heroSprite.image, rect, {
            x: heroDrawX + heroLungeX,
            y: GROUND_Y,
            scale: heroSprite.spec.scale ?? 1,
            anchorX: heroSprite.spec.anchorX ?? 0.5,
            anchorY: heroSprite.spec.anchorY ?? 1,
            offsetY: heroSprite.spec.offsetY ?? 0,
            flipX: false,
            hitFlash: heroHitFlash,
          });

          drawHeroSpritesheetOverlays(ctx, overlayOptions, 'front');
        } else {
          drawHeroLayeredSprite(ctx, {
            loadout: st.visualLoadout,
            x: heroDrawX,
            groundY: GROUND_Y,
            scale: 1,
            anim: layerAnim,
            timeSec: st.idleClock,
            phase: animPhase,
          });
        }

        // 5d. Linh Thú lao vọt lên trước Hiệp Sĩ khi thi triển Tuyệt Chiêu
        if (st.companionId && st.cAnim === 'ultimate') {
          if (companionSprite) {
            if (proceduralDirty) {
              flushProceduralBuffer();
              proceduralDirty = false;
            }
            const cPose = getCompanionPoseTransform(
              'ultimate',
              cProgress,
              st.idleClock,
              st.companionId
            );
            const clipName = resolveSpriteAnimName(companionSprite.spec, [
              'ultimate',
              'slash',
              'attack',
              'idle',
            ]);
            const rect = computeSpriteFrameRect(
              companionSprite.spec,
              clipName,
              st.cTimer
            );
            drawSpriteFrame(ctx, companionSprite.image, rect, {
              x: heroDrawX - 24 + cPose.offsetX,
              y: GROUND_Y + cPose.offsetY,
              scale: (companionSprite.spec.scale ?? 0.85) * 1.1,
              anchorX: companionSprite.spec.anchorX ?? 0.5,
              anchorY: companionSprite.spec.anchorY ?? 1,
              offsetY: companionSprite.spec.offsetY ?? 0,
              flipX: false,
              hitFlash: cPose.glowIntensity * 0.35,
            });
          } else {
            drawCompanionOnFrame(frame, {
              heroX: heroDrawX,
              groundY: GROUND_Y,
              companionId: st.companionId,
              evolutionStage: st.companionEvolutionStage,
              state: 'ultimate',
              progress: cProgress,
              timeSec: st.idleClock,
              rimColor: st.atmosphere.rimColor,
            });
            proceduralDirty = true;
          }
        }

        if (proceduralDirty) {
          flushProceduralBuffer();
        }

        // LỚP 6: Lớp `front` + ánh sáng `light` của pixelfx
        let hasFrontFx = false;
        clearPixelFrame(frame);
        for (const entry of st.activeFx) {
          if (entry.layer === 'front') {
            entry.fx.draw(frame, 'front');
            hasFrontFx = true;
          }
        }
        if (hasFrontFx) {
          blitFrameOverCanvas(ctx, frame, rgbaScratch, blitCanvas, blitCtx, 1.08);
        }

        ctx.restore();

        // LỚP 7: Hạt thời tiết lớp gần (front) + Số sát thương nổi sắc nét (floatingCombatText)
        clearPixelFrame(frame);
        drawBattleWeatherLayer(frame, {
          weather: st.weather,
          particles: st.weatherParticles,
          layer: 'front',
          timeSec: st.idleClock,
          bossTelegraph: mState === 'telegraph' || st.monsterTelegraph,
          reducedMotion,
        });
        drawFloatingCombatTexts(frame, st.floatingTexts);
        blitFrameOverCanvas(ctx, frame, rgbaScratch, blitCanvas, blitCtx, 1.05);
      }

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
        data-testid="battle-stage-canvas"
        data-canvas-crop={cropW && cropH ? `${layout.w}x${layout.h}` : undefined}
        data-canvas-scale={integerScale ?? undefined}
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
