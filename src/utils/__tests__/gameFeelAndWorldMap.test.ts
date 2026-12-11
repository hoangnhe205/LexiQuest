import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  BGM_ENRAGE_TEMPO_MULTIPLIER,
  BGM_THEMES,
  createBgmEngine,
  resolveBossEnrageState,
} from '../bgm8bit';
import {
  HAPTIC_PATTERNS,
  triggerHaptic,
  type HapticKind,
} from '../haptics';
import {
  buildChapterTrailNodes,
  buildTrailSvgPath,
  computeContinentRegionsProgress,
  CONTINENT_REGIONS,
  getStageId,
  resolveHeroCurrentStageId,
  STAGES_PER_CHAPTER,
  TOTAL_CAMPAIGN_STAGES,
} from '../worldMapNodes';

describe('Wave 20: Game Feel, Boss Enrage BGM, Haptics & Interactive World Map', () => {
  describe('resolveBossEnrageState & Boss Phase 2 Enrage BGM', () => {
    it('1. Kích hoạt isEnraged: true và tempoMultiplier: 1.25 khi Boss có 0 < hp/maxHp <= 0.30', () => {
      const at30 = resolveBossEnrageState({
        isBoss: true,
        currentHp: 300,
        maxHp: 1000,
      });
      expect(at30).toEqual({
        isEnraged: true,
        tempoMultiplier: 1.25,
      });

      const at10 = resolveBossEnrageState({
        isBoss: true,
        currentHp: 45,
        maxHp: 500,
      });
      expect(at10).toEqual({
        isEnraged: true,
        tempoMultiplier: BGM_ENRAGE_TEMPO_MULTIPLIER,
      });
    });

    it('2. Trả về isEnraged: false và tempoMultiplier: 1.0 với quái thường dù HP <= 30%', () => {
      const res = resolveBossEnrageState({
        isBoss: false,
        currentHp: 10,
        maxHp: 100,
      });
      expect(res).toEqual({
        isEnraged: false,
        tempoMultiplier: 1.0,
      });
    });

    it('3. Trả về isEnraged: false khi Boss > 30% HP, đã bị hạ (0 HP) hoặc maxHp <= 0', () => {
      expect(
        resolveBossEnrageState({ isBoss: true, currentHp: 301, maxHp: 1000 })
      ).toEqual({ isEnraged: false, tempoMultiplier: 1.0 });

      expect(
        resolveBossEnrageState({ isBoss: true, currentHp: 0, maxHp: 1000 })
      ).toEqual({ isEnraged: false, tempoMultiplier: 1.0 });

      expect(
        resolveBossEnrageState({ isBoss: true, currentHp: -5, maxHp: 1000 })
      ).toEqual({ isEnraged: false, tempoMultiplier: 1.0 });

      expect(
        resolveBossEnrageState({ isBoss: true, currentHp: 10, maxHp: 0 })
      ).toEqual({ isEnraged: false, tempoMultiplier: 1.0 });
    });

    it('4. setBgmIntensity("enrage") rút ngắn chu kỳ bước nốt 1.25x và tự reset về "normal" khi stop() hoặc sang nhạc Thị Trấn', () => {
      const engine = createBgmEngine();
      engine.playTheme('boss');
      const normalBpm = engine.getEffectiveBpm();
      const normalStepMs = engine.getStepDurationMs();
      expect(normalBpm).toBe(BGM_THEMES.boss.bpm);
      expect(engine.getIntensity()).toBe('normal');

      engine.setBgmIntensity('enrage');
      expect(engine.getIntensity()).toBe('enrage');
      expect(engine.getEffectiveBpm()).toBeCloseTo(
        BGM_THEMES.boss.bpm * 1.25,
        2
      );
      expect(engine.getStepDurationMs()).toBeLessThan(normalStepMs);

      // Chuyển sang bản nhạc Thị Trấn phải tự trả về normal
      engine.playTheme('town');
      expect(engine.getIntensity()).toBe('normal');
      expect(engine.getEffectiveBpm()).toBe(BGM_THEMES.town.bpm);

      // Enrage rồi stop() cũng phải tự trả về normal
      engine.playTheme('boss');
      engine.setBgmIntensity('enrage');
      expect(engine.getIntensity()).toBe('enrage');
      engine.stop();
      expect(engine.getIntensity()).toBe('normal');
    });
  });

  describe('Mobile Haptics (triggerHaptic & HAPTIC_PATTERNS)', () => {
    afterEach(() => {
      vi.unstubAllGlobals();
      vi.restoreAllMocks();
    });

    it('5. Gọi đúng mảng nhịp trong HAPTIC_PATTERNS cho tất cả các sự kiện khi được bật', () => {
      const vibrateSpy = vi.fn().mockReturnValue(true);
      vi.stubGlobal('navigator', { vibrate: vibrateSpy });
      vi.stubGlobal('window', {
        matchMedia: vi.fn().mockReturnValue({ matches: false }),
      });

      const allKinds: HapticKind[] = [
        'tap',
        'hit',
        'crit',
        'parry',
        'break',
        'hurt',
        'boss_enrage',
        'gacha_epic',
      ];

      for (const kind of allKinds) {
        vibrateSpy.mockClear();
        const ok = triggerHaptic(kind, true);
        expect(ok).toBe(true);
        expect(vibrateSpy).toHaveBeenCalledTimes(1);
        expect(vibrateSpy).toHaveBeenCalledWith(HAPTIC_PATTERNS[kind]);
      }
    });

    it('6. Không gọi navigator.vibrate khi enabled === false', () => {
      const vibrateSpy = vi.fn().mockReturnValue(true);
      vi.stubGlobal('navigator', { vibrate: vibrateSpy });
      vi.stubGlobal('window', {
        matchMedia: vi.fn().mockReturnValue({ matches: false }),
      });

      expect(triggerHaptic('crit', false)).toBe(false);
      expect(triggerHaptic('boss_enrage', false)).toBe(false);
      expect(vibrateSpy).not.toHaveBeenCalled();
    });

    it('7. Không gọi navigator.vibrate khi prefers-reduced-motion đang bật', () => {
      const vibrateSpy = vi.fn().mockReturnValue(true);
      vi.stubGlobal('navigator', { vibrate: vibrateSpy });
      vi.stubGlobal('window', {
        matchMedia: vi.fn().mockImplementation((query: string) => ({
          matches: query.includes('prefers-reduced-motion'),
          media: query,
        })),
      });

      expect(triggerHaptic('hit', true)).toBe(false);
      expect(vibrateSpy).not.toHaveBeenCalled();
    });

    it('8. Không throw lỗi khi navigator.vibrate không tồn tại hoặc throw exception', () => {
      vi.stubGlobal('navigator', {});
      expect(() => triggerHaptic('hit', true)).not.toThrow();
      expect(triggerHaptic('hit', true)).toBe(false);

      vi.stubGlobal('navigator', {
        vibrate: () => {
          throw new Error('Blocked by browser policy');
        },
      });
      expect(() => triggerHaptic('gacha_epic', true)).not.toThrow();
      expect(triggerHaptic('gacha_epic', true)).toBe(false);
    });
  });

  describe('Bản Đồ Thế Giới Lục Địa (buildChapterTrailNodes & CONTINENT_REGIONS)', () => {
    it('9. Sinh đủ 36 nút cho mỗi chương (tổng 108 ải) với tọa độ đường mòn ngoằn ngoèo hợp lệ', () => {
      expect(CONTINENT_REGIONS).toHaveLength(3);
      expect(TOTAL_CAMPAIGN_STAGES).toBe(108);

      const meadowNodes = buildChapterTrailNodes('meadow', []);
      const clockworkNodes = buildChapterTrailNodes('clockwork', []);
      const citadelNodes = buildChapterTrailNodes('citadel', []);

      expect(meadowNodes).toHaveLength(STAGES_PER_CHAPTER);
      expect(clockworkNodes).toHaveLength(STAGES_PER_CHAPTER);
      expect(citadelNodes).toHaveLength(STAGES_PER_CHAPTER);
      expect(
        meadowNodes.length + clockworkNodes.length + citadelNodes.length
      ).toBe(108);

      // Tọa độ X tăng dần đều, tọa độ Y dao động tạo đường mòn ngoằn ngoèo
      for (let i = 1; i < meadowNodes.length; i += 1) {
        expect(meadowNodes[i].x).toBeGreaterThan(meadowNodes[i - 1].x);
      }
      const uniqueY = new Set(meadowNodes.map((n) => n.y));
      expect(uniqueY.size).toBeGreaterThan(10);

      // Chuỗi SVG path sinh ra hợp lệ
      const pathD = buildTrailSvgPath(meadowNodes);
      expect(pathD.startsWith('M ')).toBe(true);
      expect(pathD).toContain('Q ');
    });

    it('10. Gán đúng trạng thái cleared / current / locked cho từng nút trong chương', () => {
      const cleared = [
        'meadow-stage-1',
        'meadow-stage-2',
        'meadow-stage-3',
      ];
      const nodes = buildChapterTrailNodes(
        'meadow',
        cleared,
        'meadow-stage-4'
      );

      expect(nodes[0].status).toBe('cleared');
      expect(nodes[1].status).toBe('cleared');
      expect(nodes[2].status).toBe('cleared');
      expect(nodes[3].status).toBe('current');
      expect(nodes[4].status).toBe('locked');
      expect(nodes[35].status).toBe('locked');
    });

    it('11. Đánh dấu chính xác Quái Tinh Anh (mỗi 6 ải) và Boss (Ải 36)', () => {
      const nodes = buildChapterTrailNodes('clockwork', []);
      const eliteStages = nodes
        .filter((n) => n.isElite)
        .map((n) => n.stageNumber);
      const bossStages = nodes
        .filter((n) => n.isBoss)
        .map((n) => n.stageNumber);

      expect(eliteStages).toEqual([6, 12, 18, 24, 30]);
      expect(bossStages).toEqual([36]);
      expect(nodes[35].isElite).toBe(false);
    });

    it('12. Gắn đúng milestoneBadge NPC tại Ải 3 (Lyra), Ải 8 (Aldric) và Ải 36 (Valerius)', () => {
      const nodes = buildChapterTrailNodes('meadow', []);

      expect(nodes[2].stageNumber).toBe(3);
      expect(nodes[2].milestoneBadge?.npcId).toBe('lyra');
      expect(nodes[2].milestoneBadge?.npcNameVi).toBe('Lyra');

      expect(nodes[7].stageNumber).toBe(8);
      expect(nodes[7].milestoneBadge?.npcId).toBe('aldric');
      expect(nodes[7].milestoneBadge?.npcNameVi).toBe('Aldric');

      expect(nodes[35].stageNumber).toBe(36);
      expect(nodes[35].milestoneBadge?.npcId).toBe('valerius');
      expect(nodes[35].milestoneBadge?.npcNameVi).toBe('Valerius');

      // Các ải khác không có milestoneBadge
      expect(nodes[0].milestoneBadge).toBeNull();
      expect(nodes[11].milestoneBadge).toBeNull();
    });

    it('13. Tính đúng tiến độ hoàn thành và trạng thái mở khóa 3 vùng đất trong CONTINENT_REGIONS', () => {
      const allMeadow = Array.from({ length: 36 }, (_, i) =>
        getStageId('meadow', i + 1)
      );
      const halfClockwork = Array.from({ length: 18 }, (_, i) =>
        getStageId('clockwork', i + 1)
      );
      const cleared = [...allMeadow, ...halfClockwork];

      expect(resolveHeroCurrentStageId(cleared)).toBe('clockwork-stage-19');

      const progress = computeContinentRegionsProgress(cleared);
      const [meadow, clockwork, citadel] = progress;

      expect(meadow.nameVi).toBe('Thảo Nguyên Khởi Nguyên');
      expect(meadow.clearedCount).toBe(36);
      expect(meadow.completionPercent).toBe(100);
      expect(meadow.unlocked).toBe(true);
      expect(meadow.isCompleted).toBe(true);
      expect(meadow.hasCurrentHero).toBe(false);

      expect(clockwork.nameVi).toBe('Chợ Đồng Hồ Hoàng Hôn');
      expect(clockwork.clearedCount).toBe(18);
      expect(clockwork.completionPercent).toBe(50);
      expect(clockwork.unlocked).toBe(true);
      expect(clockwork.isCompleted).toBe(false);
      expect(clockwork.hasCurrentHero).toBe(true);
      expect(clockwork.currentStageNumber).toBe(19);

      expect(citadel.nameVi).toBe('Thành Trì Hắc Diện');
      expect(citadel.clearedCount).toBe(0);
      expect(citadel.completionPercent).toBe(0);
      expect(citadel.unlocked).toBe(false);
      expect(citadel.isCompleted).toBe(false);
      expect(citadel.hasCurrentHero).toBe(false);
    });

    it('14. Chương 2 và 3 khóa toàn bộ 36 ải khi chưa hạ Boss chương trước', () => {
      const clockworkNodes = buildChapterTrailNodes('clockwork', [
        'meadow-stage-1',
        'meadow-stage-2',
      ]);
      expect(clockworkNodes.every((n) => n.status === 'locked')).toBe(true);

      const allMeadow = Array.from({ length: 36 }, (_, i) =>
        getStageId('meadow', i + 1)
      );
      const unlockedClockwork = buildChapterTrailNodes('clockwork', allMeadow);
      expect(unlockedClockwork[0].status).toBe('current');
      expect(unlockedClockwork[1].status).toBe('locked');
    });
  });
});
