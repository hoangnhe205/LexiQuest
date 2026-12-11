import { describe, expect, it } from 'vitest';
import {
  computeDiamondWipeProgress,
  drawDiamondWipeFrame,
  getTransitionDurationMs,
} from '../../components/BattleTransitionOverlay';
import {
  createWeatherParticles,
  drawBattleWeatherLayer,
  resolveBattleWeather,
  stepWeatherParticles,
  type BattleWeatherType,
} from '../battleWeatherRenderer';
import {
  COMPANION_VISUAL_IDS,
  drawCompanionOnFrame,
  getCompanionPoseTransform,
  normalizeCompanionVisualId,
  type CompanionAnimState,
  type CompanionEvolutionStage,
} from '../companionPixelRenderer';
import {
  drawFloatingCombatTexts,
  getFloatingTextStyle,
  spawnFloatingText,
  stepFloatingTexts,
  type FloatingTextKind,
} from '../floatingCombatText';
import { clearPixelFrame, createPixelFrame } from '../pixelfxAdapter';
import { resolveCombatVfxSpec } from '../weaponVfxCatalog';

function countNonZeroPixels(frame: { color: Uint32Array }): number {
  let count = 0;
  for (let i = 0; i < frame.color.length; i += 1) {
    if (frame.color[i] !== 0) count += 1;
  }
  return count;
}

describe('Đợt 19: Sân Đấu Đỉnh Cao (4 Linh Thú, Thời Tiết Động, Chữ Nổi & Chuyển Cảnh Pixel)', () => {
  it('1. normalizeCompanionVisualId hỗ trợ đủ 4 mã chuẩn Đợt 19 và mã CompanionId hiện có', () => {
    expect(normalizeCompanionVisualId('ink_dragon')).toBe('ink_dragon');
    expect(normalizeCompanionVisualId('ink_drake')).toBe('ink_dragon');
    expect(normalizeCompanionVisualId('chronos_owl')).toBe('chronos_owl');
    expect(normalizeCompanionVisualId('chrono_owl')).toBe('chronos_owl');
    expect(normalizeCompanionVisualId('lexicon_fox')).toBe('lexicon_fox');
    expect(normalizeCompanionVisualId('lexi_fox')).toBe('lexicon_fox');
    expect(normalizeCompanionVisualId('ink_slime')).toBe('ink_slime');
    expect(normalizeCompanionVisualId('azure_slime')).toBe('ink_slime');
    expect(normalizeCompanionVisualId(null)).toBeNull();
  });

  it('2. getCompanionPoseTransform trả đúng đặc tính bay/đất và nhịp idle cho cả 4 Linh Thú', () => {
    const dragon0 = getCompanionPoseTransform('idle', 0, 0.2, 'ink_dragon');
    const dragon1 = getCompanionPoseTransform('idle', 0, 0.65, 'ink_dragon');
    expect(dragon0.isFlying).toBe(true);
    expect(dragon0.wingFlap).not.toBeCloseTo(dragon1.wingFlap, 3);

    const owl0 = getCompanionPoseTransform('idle', 0, 0.5, 'chronos_owl');
    const owl1 = getCompanionPoseTransform('idle', 0, 1.5, 'chronos_owl');
    expect(owl0.isFlying).toBe(true);
    expect(owl1.gearAngle).toBeGreaterThan(owl0.gearAngle);

    const fox = getCompanionPoseTransform('idle', 0, 0.4, 'lexicon_fox');
    expect(fox.isFlying).toBe(false);

    const slimeA = getCompanionPoseTransform('idle', 0, 0.1, 'ink_slime');
    const slimeB = getCompanionPoseTransform('idle', 0, 0.5, 'ink_slime');
    expect(slimeA.isFlying).toBe(false);
    expect(slimeA.scaleY).not.toBeCloseTo(slimeB.scaleY, 3);
  });

  it('3. getCompanionPoseTransform ở trạng thái cheer làm cả 4 Linh Thú bật nhảy ăn mừng và phát sáng', () => {
    for (const id of COMPANION_VISUAL_IDS) {
      const idle = getCompanionPoseTransform('idle', 0, 0.4, id);
      const cheer = getCompanionPoseTransform('cheer', 0.25, 0.4, id);
      expect(cheer.hopHeight).toBeGreaterThan(4);
      expect(cheer.offsetY).toBeLessThan(-3);
      expect(cheer.glowIntensity).toBeGreaterThan(idle.glowIntensity);
    }
  });

  it('4. getCompanionPoseTransform ở trạng thái ultimate đưa cả 4 Linh Thú lao lên trước Hiệp Sĩ', () => {
    for (const id of COMPANION_VISUAL_IDS) {
      const ultMid = getCompanionPoseTransform('ultimate', 0.5, 1.0, id);
      const ultEnd = getCompanionPoseTransform('ultimate', 1.0, 1.0, id);
      expect(ultMid.offsetX).toBeGreaterThan(35);
      expect(ultMid.glowIntensity).toBeGreaterThanOrEqual(0.9);
      expect(ultEnd.offsetX).toBeCloseTo(0, 2);

      // Đồng bộ với hiệu ứng pixelfx Tuyệt Chiêu riêng của từng Linh Thú
      const vfx = resolveCombatVfxSpec({ action: 'ultimate', companionId: id });
      expect(vfx.frontFxId).toBeTruthy();
      expect(vfx.palette).toHaveLength(6);
    }
  });

  it('5. drawCompanionOnFrame vẽ đủ 4 Linh Thú + 3 cấp tiến hóa (Lv.1..3) an toàn trên FrameBuffer 400x176', () => {
    const frame = createPixelFrame(400, 176);
    const states: CompanionAnimState[] = ['idle', 'cheer', 'ultimate'];
    const stages: CompanionEvolutionStage[] = [1, 2, 3];

    for (const id of COMPANION_VISUAL_IDS) {
      const countsByStage: number[] = [];
      for (const stage of stages) {
        clearPixelFrame(frame);
        drawCompanionOnFrame(frame, {
          heroX: 74,
          groundY: 165,
          companionId: id,
          evolutionStage: stage,
          state: 'idle',
          progress: 0,
          timeSec: 0.6,
        });
        countsByStage.push(countNonZeroPixels(frame));
      }
      expect(countsByStage[0]).toBeGreaterThan(50);
      // Lv.3 có thêm vương miện + hạt hào quang nên số pixel hiển thị nhiều hơn Lv.1
      expect(countsByStage[2]).toBeGreaterThan(countsByStage[0]);

      for (const state of states) {
        clearPixelFrame(frame);
        expect(() =>
          drawCompanionOnFrame(frame, {
            heroX: 74,
            groundY: 165,
            companionId: id,
            evolutionStage: 3,
            state,
            progress: 0.45,
            timeSec: 1.2,
          })
        ).not.toThrow();
        expect(countNonZeroPixels(frame)).toBeGreaterThan(50);
      }
    }

    // An toàn tuyệt đối trên jsdom khi frame rỗng/null
    expect(() =>
      drawCompanionOnFrame(null, {
        heroX: 74,
        groundY: 165,
        companionId: 'ink_dragon',
        state: 'idle',
        progress: 0,
        timeSec: 0,
      })
    ).not.toThrow();
  });

  it('6. resolveBattleWeather chọn đúng thời tiết cho Chương 1, 2, 3 và Boss/Raid/Mê Cung sâu', () => {
    expect(resolveBattleWeather({ chapterId: 1 })).toBe('meadow_fireflies');
    expect(resolveBattleWeather({ chapterId: 'meadow' })).toBe('meadow_fireflies');
    expect(resolveBattleWeather({ chapterId: 2 })).toBe('clockwork_drizzle');
    expect(resolveBattleWeather({ chapterId: 'clockwork' })).toBe('clockwork_drizzle');
    expect(resolveBattleWeather({ chapterId: 3 })).toBe('obsidian_embers');
    expect(resolveBattleWeather({ chapterId: 'citadel' })).toBe('obsidian_embers');

    expect(resolveBattleWeather({ chapterId: 1, isBoss: true })).toBe(
      'boss_aurora_storm'
    );
    expect(resolveBattleWeather({ chapterId: 2, mode: 'world_boss' })).toBe(
      'boss_aurora_storm'
    );
    expect(resolveBattleWeather({ chapterId: 3, mode: 'guild_raid' })).toBe(
      'boss_aurora_storm'
    );
    expect(
      resolveBattleWeather({ chapterId: 1, mode: 'labyrinth', floor: 3 })
    ).toBe('boss_aurora_storm');
  });

  it('7. createWeatherParticles sinh 28–48 hạt tất định chia 2 lớp back/front', () => {
    const weathers: BattleWeatherType[] = [
      'meadow_fireflies',
      'clockwork_drizzle',
      'obsidian_embers',
      'boss_aurora_storm',
    ];

    for (const w of weathers) {
      const a = createWeatherParticles(w, 400, 176, 1901);
      const b = createWeatherParticles(w, 400, 176, 1901);
      expect(a.length).toBeGreaterThanOrEqual(28);
      expect(a.length).toBeLessThanOrEqual(48);
      expect(a).toEqual(b);

      const hasBack = a.some((pt) => pt.layer === 'back');
      const hasFront = a.some((pt) => pt.layer === 'front');
      expect(hasBack).toBe(true);
      expect(hasFront).toBe(true);
    }
  });

  it('8. stepWeatherParticles luôn giữ mọi hạt trong khung hình 400x176 và đứng yên khi reducedMotion', () => {
    const weathers: BattleWeatherType[] = [
      'meadow_fireflies',
      'clockwork_drizzle',
      'obsidian_embers',
      'boss_aurora_storm',
    ];

    for (const w of weathers) {
      let particles = createWeatherParticles(w, 400, 176);
      for (let step = 0; step < 60; step += 1) {
        particles = stepWeatherParticles(particles, 0.1, 400, 176, false);
        for (const pt of particles) {
          expect(pt.x).toBeGreaterThanOrEqual(0);
          expect(pt.x).toBeLessThan(400);
          expect(pt.y).toBeGreaterThanOrEqual(0);
          expect(pt.y).toBeLessThan(176);
        }
      }

      const frozen = stepWeatherParticles(particles, 0.1, 400, 176, true);
      expect(frozen[0].x).toBeCloseTo(particles[0].x, 5);
      expect(frozen[0].y).toBeCloseTo(particles[0].y, 5);
    }
  });

  it('9. drawBattleWeatherLayer vẽ an toàn cả 2 lớp thời tiết (kèm chớp telegraph của Boss)', () => {
    const frame = createPixelFrame(400, 176);
    const weathers: BattleWeatherType[] = [
      'meadow_fireflies',
      'clockwork_drizzle',
      'obsidian_embers',
      'boss_aurora_storm',
    ];

    for (const w of weathers) {
      const particles = createWeatherParticles(w, 400, 176);
      clearPixelFrame(frame);
      drawBattleWeatherLayer(frame, {
        weather: w,
        particles,
        layer: 'back',
        timeSec: 0.8,
        bossTelegraph: w === 'boss_aurora_storm',
        reducedMotion: false,
      });
      drawBattleWeatherLayer(frame, {
        weather: w,
        particles,
        layer: 'front',
        timeSec: 0.8,
        bossTelegraph: false,
        reducedMotion: false,
      });
      expect(countNonZeroPixels(frame)).toBeGreaterThan(15);
    }

    expect(() =>
      drawBattleWeatherLayer(null, {
        weather: 'meadow_fireflies',
        particles: [],
        layer: 'back',
        timeSec: 0,
      })
    ).not.toThrow();
  });

  it('10. spawnFloatingText & stepFloatingTexts mô phỏng quỹ đạo parabol và mờ dần cuối vòng đời', () => {
    const item = spawnFloatingText({
      id: 10,
      text: '-82',
      kind: 'damage',
      x: 320,
      y: 110,
      vx: 10,
    });
    expect(item.vy).toBeLessThan(0);

    // Giai đoạn đầu: bật lên cao (y giảm)
    let list = stepFloatingTexts([item], 0.12);
    expect(list).toHaveLength(1);
    expect(list[0].y).toBeLessThan(110);
    expect(list[0].vy).toBeGreaterThan(item.vy);

    // Giai đoạn sau: trọng lực kéo xuống (vy > 0) và gần cuối ttl bắt đầu mờ dần
    let peakY = list[0].y;
    for (let i = 0; i < 6; i += 1) {
      list = stepFloatingTexts(list, 0.12);
      if (list[0]) {
        peakY = Math.min(peakY, list[0].y);
      }
    }
    expect(list).toHaveLength(1);
    expect(list[0].vy).toBeGreaterThan(0);
    expect(list[0].y).toBeGreaterThan(peakY);
    expect(list[0].alpha).toBeLessThan(1);
  });

  it('11. stepFloatingTexts tự động xóa mọi item khi age vượt quá ttl', () => {
    const shortItem = spawnFloatingText({
      id: 1,
      text: 'PARRY!',
      kind: 'parry',
      x: 80,
      y: 100,
      ttl: 0.4,
    });
    const longItem = spawnFloatingText({
      id: 2,
      text: 'CRIT! -185',
      kind: 'crit',
      x: 300,
      y: 95,
      ttl: 1.1,
    });

    let items = [shortItem, longItem];
    items = stepFloatingTexts(items, 0.22);
    items = stepFloatingTexts(items, 0.22);
    // Sau 0.44s: shortItem bị xóa, longItem vẫn tồn tại
    expect(items).toHaveLength(1);
    expect(items[0].id).toBe(2);

    for (let i = 0; i < 5; i += 1) {
      items = stepFloatingTexts(items, 0.2);
    }
    expect(items).toHaveLength(0);
  });

  it('12. getFloatingTextStyle phân biệt rõ ràng style cho crit, parry, dodge, break, heal, shield và damage', () => {
    const kinds: FloatingTextKind[] = [
      'damage',
      'hero_damage',
      'crit',
      'parry',
      'dodge',
      'break',
      'heal',
      'shield',
    ];
    const styles = Object.fromEntries(
      kinds.map((k) => [k, getFloatingTextStyle(k)])
    ) as Record<FloatingTextKind, ReturnType<typeof getFloatingTextStyle>>;

    // CRIT & BREAK có cỡ chữ lớn hơn sát thương thường và có nảy scale mạnh
    expect(styles.crit.baseScale).toBeGreaterThan(styles.damage.baseScale);
    expect(styles.crit.popScale).toBeGreaterThan(styles.crit.baseScale);
    expect(styles.break.baseScale).toBeGreaterThan(styles.damage.baseScale);

    // Màu sắc riêng biệt giữa các trạng thái
    const distinctColors = new Set([
      styles.damage.color,
      styles.hero_damage.color,
      styles.crit.color,
      styles.parry.color,
      styles.break.color,
      styles.heal.color,
      styles.shield.color,
    ]);
    expect(distinctColors.size).toBe(7);

    // Tất cả đều có viền tối 1px để sắc nét trên nền chiến đấu
    for (const k of kinds) {
      expect(styles[k].outlineColor).toBe('#0b0f1c');
    }
  });

  it('13. drawFloatingCombatTexts vẽ được chữ pixel có viền tối lên FrameBuffer và an toàn trên jsdom', () => {
    const frame = createPixelFrame(400, 176);
    const items = [
      spawnFloatingText({ id: 1, text: 'CRIT! -185', kind: 'crit', x: 310, y: 70 }),
      spawnFloatingText({ id: 2, text: 'PARRY!', kind: 'parry', x: 76, y: 90 }),
      spawnFloatingText({ id: 3, text: '+45 HP', kind: 'heal', x: 82, y: 110 }),
      spawnFloatingText({ id: 4, text: 'BREAK!', kind: 'break', x: 300, y: 50 }),
    ];

    clearPixelFrame(frame);
    drawFloatingCombatTexts(frame, items);
    expect(countNonZeroPixels(frame)).toBeGreaterThan(200);

    expect(() => drawFloatingCombatTexts(null, items)).not.toThrow();
  });

  it('14. getTransitionDurationMs trả 0 khi reducedMotion, 150 khi fastMode và 320 mặc định', () => {
    expect(getTransitionDurationMs(false, false)).toBe(320);
    expect(getTransitionDurationMs(true, false)).toBe(150);
    expect(getTransitionDurationMs(false, true)).toBe(0);
    expect(getTransitionDurationMs(true, true)).toBe(0);
  });

  it('15. computeDiamondWipeProgress & drawDiamondWipeFrame khép-mở mượt và không crash khi thiếu Canvas 2D', () => {
    const start = computeDiamondWipeProgress(10, 320);
    const mid = computeDiamondWipeProgress(160, 320);
    const open = computeDiamondWipeProgress(260, 320);
    const done = computeDiamondWipeProgress(320, 320);
    const skipped = computeDiamondWipeProgress(10, 0);

    expect(start.active).toBe(true);
    expect(start.phase).toBe('closing');
    expect(mid.coverage).toBe(1);
    expect(open.active).toBe(true);
    expect(open.phase).toBe('opening');
    expect(open.coverage).toBeGreaterThan(0);
    expect(open.coverage).toBeLessThan(1);
    expect(done.active).toBe(false);
    expect(done.phase).toBe('done');
    expect(skipped.active).toBe(false);

    expect(() => drawDiamondWipeFrame(null, 0.5, 'closing', 'violet')).not.toThrow();
    expect(() => drawDiamondWipeFrame(undefined, 0.5, 'opening', 'gold')).not.toThrow();
  });
});
