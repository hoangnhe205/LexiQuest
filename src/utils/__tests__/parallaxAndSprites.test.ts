import { describe, expect, it, vi } from 'vitest';
import {
  computeParallaxLayerOffset,
  createCameraState,
  getCombatCameraTarget,
  PARALLAX_LAYER_DEPTHS,
  stepCameraState,
} from '../parallaxCamera';
import {
  renderParallaxBackground,
  resolveParallaxTheme,
  type ParallaxThemeId,
} from '../parallaxStageRenderer';
import {
  computeSpriteFrameRect,
  drawSpriteFrame,
  SpriteSheetCache,
  type SpriteSheetSpec,
} from '../spriteSheetEngine';
import { resolveCameraEventForStageAction } from '../../components/BattlePixelStage';

function createMockCanvas2dContext() {
  const fillRectCalls: Array<[number, number, number, number]> = [];
  const drawImageCalls: unknown[][] = [];
  const scaleCalls: Array<[number, number]> = [];

  const ctx = {
    imageSmoothingEnabled: true,
    globalAlpha: 1,
    fillStyle: '',
    save: vi.fn(),
    restore: vi.fn(),
    translate: vi.fn(),
    scale: vi.fn((x: number, y: number) => {
      scaleCalls.push([x, y]);
    }),
    fillRect: vi.fn((x: number, y: number, w: number, h: number) => {
      fillRectCalls.push([x, y, w, h]);
    }),
    clearRect: vi.fn(),
    drawImage: vi.fn((...args: unknown[]) => {
      drawImageCalls.push(args);
    }),
  } as unknown as CanvasRenderingContext2D;

  return { ctx, fillRectCalls, drawImageCalls, scaleCalls };
}

const SAMPLE_KNIGHT_SPEC: SpriteSheetSpec = {
  id: 'hero',
  src: '/sprites/hero/knight.png',
  frameWidth: 64,
  frameHeight: 64,
  anchorX: 0.5,
  anchorY: 1,
  scale: 1,
  animations: {
    idle: { row: 0, startCol: 0, frames: 4, fps: 8, loop: true },
    slash: { row: 1, startCol: 2, frames: 5, fps: 10, loop: false },
    hurt: { row: 2, startCol: 0, frames: 3, fps: 10, loop: false },
  },
};

describe('Đợt 21: Camera Động, Nền Parallax 4 Lớp & Hệ Thống Nạp Spritesheet PNG Thật', () => {
  it('1. getCombatCameraTarget lia dương khi Hero đánh, âm khi Quái đánh và phóng mạnh hơn ở đòn nặng / Tuyệt Chiêu', () => {
    const idle = getCombatCameraTarget('idle');
    const heroAtk = getCombatCameraTarget('hero_attack');
    const heroHeavy = getCombatCameraTarget('hero_heavy');
    const heroUlt = getCombatCameraTarget('hero_ultimate');
    const enemyAtk = getCombatCameraTarget('enemy_attack');
    const bossSkill = getCombatCameraTarget('boss_skill');
    const parry = getCombatCameraTarget('parry');

    expect(idle).toEqual({ targetX: 0, targetZoom: 1 });
    expect(heroAtk.targetX).toBeGreaterThan(0);
    expect(heroAtk.targetZoom).toBeGreaterThan(1);

    expect(heroHeavy.targetX).toBeGreaterThan(heroAtk.targetX);
    expect(heroHeavy.targetZoom).toBeGreaterThan(heroAtk.targetZoom);
    expect(heroUlt.targetX).toBeGreaterThanOrEqual(heroHeavy.targetX);
    expect(heroUlt.targetZoom).toBeGreaterThanOrEqual(heroHeavy.targetZoom);

    expect(enemyAtk.targetX).toBeLessThan(0);
    expect(enemyAtk.targetZoom).toBeGreaterThan(1);
    expect(bossSkill.targetX).toBeLessThanOrEqual(enemyAtk.targetX);
    expect(bossSkill.targetZoom).toBeGreaterThanOrEqual(enemyAtk.targetZoom);

    expect(parry.targetX).toBeGreaterThan(0);
    expect(parry.targetZoom).toBeGreaterThan(1);
  });

  it('2. stepCameraState tiệm cận mượt về mục tiêu theo dt', () => {
    const initial = {
      ...createCameraState(),
      ...getCombatCameraTarget('hero_heavy'),
    };
    const step1 = stepCameraState(initial, 0.05, false);
    const step2 = stepCameraState(step1, 0.05, false);

    expect(step1.x).toBeGreaterThan(0);
    expect(step1.x).toBeLessThan(initial.targetX);
    expect(step2.x).toBeGreaterThan(step1.x);
    expect(step2.zoom).toBeGreaterThan(step1.zoom);

    let settled = step2;
    for (let i = 0; i < 60; i += 1) {
      settled = stepCameraState(settled, 0.05, false);
    }
    expect(settled.x).toBeCloseTo(initial.targetX, 2);
    expect(settled.zoom).toBeCloseTo(initial.targetZoom, 3);
  });

  it('3. stepCameraState khóa cứng về { x: 0, y: 0, zoom: 1 } khi reducedMotion === true', () => {
    const moved = {
      x: 16,
      y: -3,
      zoom: 1.07,
      targetX: 20,
      targetZoom: 1.08,
    };
    const locked = stepCameraState(moved, 0.016, true);
    expect(locked.x).toBe(0);
    expect(locked.y).toBe(0);
    expect(locked.zoom).toBe(1);
    expect(locked.targetX).toBe(0);
    expect(locked.targetZoom).toBe(1);
  });

  it('4. computeParallaxLayerOffset tính đúng tỷ lệ trượt khác nhau giữa 4 lớp chiều sâu 0.08 / 0.25 / 0.55 / 1.0', () => {
    expect(PARALLAX_LAYER_DEPTHS).toEqual([0.08, 0.25, 0.55, 1.0]);
    expect(Object.is(computeParallaxLayerOffset(0, 0.55, 400), 0)).toBe(true);

    const offsets = PARALLAX_LAYER_DEPTHS.map((d) =>
      computeParallaxLayerOffset(20, d, 400)
    );
    expect(offsets[0]).toBeCloseTo(-1.6, 5);
    expect(offsets[1]).toBeCloseTo(-5.0, 5);
    expect(offsets[2]).toBeCloseTo(-11.0, 5);
    expect(offsets[3]).toBeCloseTo(-20.0, 5);

    expect(Math.abs(offsets[0])).toBeLessThan(Math.abs(offsets[1]));
    expect(Math.abs(offsets[1])).toBeLessThan(Math.abs(offsets[2]));
    expect(Math.abs(offsets[2])).toBeLessThan(Math.abs(offsets[3]));
  });

  it('5. computeParallaxLayerOffset cuốn vòng chính xác khi vượt quá wrapWidth', () => {
    const wrapped = computeParallaxLayerOffset(425, 1.0, 400);
    expect(wrapped).toBeCloseTo(-25, 5);
    const wrappedNeg = computeParallaxLayerOffset(-415, 1.0, 400);
    expect(wrappedNeg).toBeCloseTo(15, 5);
  });

  it('6. computeSpriteFrameRect lặp đúng vòng khung cho hoạt ảnh loop: true', () => {
    // idle: row 0, startCol 0, 4 frames, 8 fps (0.125s/frame)
    const f0 = computeSpriteFrameRect(SAMPLE_KNIGHT_SPEC, 'idle', 0);
    const f2 = computeSpriteFrameRect(SAMPLE_KNIGHT_SPEC, 'idle', 0.26);
    const fWrap = computeSpriteFrameRect(SAMPLE_KNIGHT_SPEC, 'idle', 0.63); // floor(5.04) % 4 = 1

    expect(f0).toEqual({ sx: 0, sy: 0, sw: 64, sh: 64, frameIndex: 0 });
    expect(f2).toEqual({ sx: 128, sy: 0, sw: 64, sh: 64, frameIndex: 2 });
    expect(fWrap).toEqual({ sx: 64, sy: 0, sw: 64, sh: 64, frameIndex: 1 });
  });

  it('7. computeSpriteFrameRect dừng chính xác ở khung cuối khi loop: false và tôn trọng startCol/row', () => {
    // slash: row 1, startCol 2, 5 frames, 10 fps
    const first = computeSpriteFrameRect(SAMPLE_KNIGHT_SPEC, 'slash', 0);
    const mid = computeSpriteFrameRect(SAMPLE_KNIGHT_SPEC, 'slash', 0.25); // frame 2 -> col 4
    const end = computeSpriteFrameRect(SAMPLE_KNIGHT_SPEC, 'slash', 5.0); // clamp frame 4 -> col 6

    expect(first).toEqual({ sx: 128, sy: 64, sw: 64, sh: 64, frameIndex: 0 });
    expect(mid).toEqual({ sx: 256, sy: 64, sw: 64, sh: 64, frameIndex: 2 });
    expect(end).toEqual({ sx: 384, sy: 64, sw: 64, sh: 64, frameIndex: 4 });
  });

  it('8. computeSpriteFrameRect tự động dự phòng về "idle" khi tên hoạt ảnh không tồn tại', () => {
    const fallback = computeSpriteFrameRect(
      SAMPLE_KNIGHT_SPEC,
      'nonexistent_anim_xyz',
      0.26
    );
    const idle = computeSpriteFrameRect(SAMPLE_KNIGHT_SPEC, 'idle', 0.26);
    expect(fallback).toEqual(idle);
  });

  it('9. SpriteSheetCache chạy an toàn trên jsdom và không gọi lặp lại sau khi thất bại', async () => {
    const cache = new SpriteSheetCache();
    const fetchSpy = vi.fn();
    vi.stubGlobal('fetch', fetchSpy);

    try {
      const r1 = await cache.loadManifest('/sprites/manifest.json');
      const r2 = await cache.loadManifest('/sprites/manifest.json');
      expect(r1).toBeNull();
      expect(r2).toBeNull();
      expect(cache.getManifestStatus()).toBe('failed');
      // Trên jsdom không có browser Image thực -> bỏ qua an toàn, không spam fetch
      expect(fetchSpy).toHaveBeenCalledTimes(0);
      expect(cache.requestImage('/sprites/hero/knight.png')).toBeNull();
      expect(cache.getBackgroundLayerImages('meadow_night')).toBeUndefined();
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('10. SpriteSheetCache ưu tiên bản thử cục bộ (Sprite Studio override) và dọn sạch khi clearOverride', () => {
    const cache = new SpriteSheetCache();
    const fakeImg = {} as CanvasImageSource;
    const listener = vi.fn();
    const unsub = cache.subscribe(listener);

    cache.setOverride('hero', SAMPLE_KNIGHT_SPEC, fakeImg);
    expect(listener).toHaveBeenCalledTimes(1);
    expect(cache.hasOverride('hero')).toBe(true);
    expect(cache.getOverrideIds()).toEqual(['hero']);

    const ready = cache.getReadySprite(['knight', 'hero']);
    expect(ready).not.toBeNull();
    expect(ready?.isOverride).toBe(true);
    expect(ready?.spec.id).toBe('hero');
    expect(ready?.image).toBe(fakeImg);

    cache.clearOverride('hero');
    expect(cache.getReadySprite(['hero'])).toBeNull();
    expect(listener).toHaveBeenCalledTimes(2);
    unsub();
  });

  it('11. drawSpriteFrame giữ imageSmoothingEnabled = false, hỗ trợ flipX và an toàn trên jsdom', () => {
    const { ctx, drawImageCalls, scaleCalls } = createMockCanvas2dContext();
    const fakeImg = {} as CanvasImageSource;
    const rect = computeSpriteFrameRect(SAMPLE_KNIGHT_SPEC, 'idle', 0);

    expect(drawSpriteFrame(null, fakeImg, rect, { x: 100, y: 150 })).toBe(false);

    const ok = drawSpriteFrame(ctx, fakeImg, rect, {
      x: 120,
      y: 165,
      scale: 1.5,
      flipX: true,
      hitFlash: 0,
    });
    expect(ok).toBe(true);
    expect(ctx.imageSmoothingEnabled).toBe(false);
    expect(scaleCalls).toContainEqual([-1, 1]);
    expect(drawImageCalls.length).toBe(1);
  });

  it('12. renderParallaxBackground chạy an toàn trên jsdom cho đủ 4 chủ đề và xử lý null context không throw', () => {
    expect(
      renderParallaxBackground(null, {
        theme: 'meadow_night',
        width: 400,
        height: 176,
      })
    ).toBe(false);

    const themes: ParallaxThemeId[] = [
      'meadow_night',
      'clockwork_dusk',
      'obsidian_citadel',
      'astral_raid',
    ];

    for (const theme of themes) {
      const { ctx, fillRectCalls } = createMockCanvas2dContext();
      const rendered = renderParallaxBackground(ctx, {
        theme,
        width: 400,
        height: 176,
        groundY: 165,
        cameraX: 14,
        cameraZoom: 1.05,
        timeSec: 1.8,
        reducedMotion: false,
      });
      expect(rendered).toBe(true);
      expect(ctx.imageSmoothingEnabled).toBe(false);
      expect(fillRectCalls.length).toBeGreaterThan(40);
    }
  });

  it('13. resolveParallaxTheme & resolveCameraEventForStageAction ánh xạ đúng chủ đề và hành động chiến đấu', () => {
    expect(resolveParallaxTheme({ chapterId: 'meadow' })).toBe('meadow_night');
    expect(resolveParallaxTheme({ chapterId: 2 })).toBe('clockwork_dusk');
    expect(resolveParallaxTheme({ chapterId: 'citadel' })).toBe('obsidian_citadel');
    expect(resolveParallaxTheme({ mode: 'world_boss' })).toBe('astral_raid');
    expect(resolveParallaxTheme({ mode: 'labyrinth', floor: 3 })).toBe('astral_raid');

    expect(resolveCameraEventForStageAction('normal')).toBe('hero_attack');
    expect(resolveCameraEventForStageAction('heavy')).toBe('hero_heavy');
    expect(resolveCameraEventForStageAction('ultimate')).toBe('hero_ultimate');
    expect(resolveCameraEventForStageAction('enemy_attack')).toBe('enemy_attack');
    expect(resolveCameraEventForStageAction('enemy_boss_skill')).toBe('boss_skill');
    expect(resolveCameraEventForStageAction('enemy_parried')).toBe('parry');
  });

  it('14. meadow_night vẽ trăng khuyết trong suốt, không còn ô vuông halo xám quanh mặt trăng', () => {
    const { ctx, fillRectCalls } = createMockCanvas2dContext();
    const rendered = renderParallaxBackground(ctx, {
      theme: 'meadow_night',
      width: 400,
      height: 176,
      groundY: 165,
      cameraX: 0,
      cameraZoom: 1,
      timeSec: 0,
      reducedMotion: true,
    });
    expect(rendered).toBe(true);
    // Không có hình chữ nhật/vuông halo đặc >= 24x24 trong vùng bầu trời phía trên
    const squareSkyBoxes = fillRectCalls.filter(
      ([_x, y, rw, rh]) => y >= 0 && y < 70 && rw >= 24 && rh >= 24 && rw === rh
    );
    expect(squareSkyBoxes).toEqual([]);
  });
});
