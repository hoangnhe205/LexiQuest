import { describe, expect, it } from 'vitest';
import {
  CUTSCENE_ORDER,
  CUTSCENES,
  getBossCutsceneId,
  getChapterEnterCutsceneId,
  getCutsceneById,
  getPostBossCutsceneId,
  getPreBossCutsceneId,
  type CutsceneId,
} from '../cutscenes';
import { ARTWORK } from '../gameData';

const EXPECTED_CUTSCENE_ORDER: CutsceneId[] = [
  'opening',
  'enter_meadow',
  'pre_boss_meadow',
  'post_boss_meadow',
  'secret_meadow',
  'enter_clockwork',
  'pre_boss_clockwork',
  'post_boss_clockwork',
  'secret_clockwork',
  'enter_citadel',
  'pre_boss_citadel',
  'secret_citadel',
  'ending_light',
  'ending_order',
  'ending_secret',
];

const ALL_CUTSCENE_IDS: CutsceneId[] = [
  ...EXPECTED_CUTSCENE_ORDER,
  'ending_true',
];

const VALID_BACKDROPS = new Set<string>([
  ARTWORK.meadowBackdrop,
  ARTWORK.clockworkBackdrop,
  ARTWORK.citadelBackdrop,
]);

const VALID_ROLES = new Set(['narrator', 'hero', 'boss']);
const VALID_EFFECTS = new Set(['none', 'shake', 'flash']);

describe('cutscenes data & helpers', () => {
  it('chứa đủ 15 cảnh phim theo thứ tự cốt truyện (gồm 3 cảnh ẩn + 3 kết cục) và giữ tương thích ngược ending_true', () => {
    expect(CUTSCENE_ORDER).toHaveLength(15);
    expect([...CUTSCENE_ORDER]).toEqual(EXPECTED_CUTSCENE_ORDER);
    expect(Object.keys(CUTSCENES)).toHaveLength(16);

    for (const id of ALL_CUTSCENE_IDS) {
      const scene = getCutsceneById(id);
      expect(scene).toBeDefined();
      expect(scene.id).toBe(id);
    }
  });

  it('mỗi cảnh phim có 3-6 frame hợp lệ, không rỗng textVi và dùng backdrop từ ARTWORK', () => {
    for (const id of ALL_CUTSCENE_IDS) {
      const scene = CUTSCENES[id];
      expect(scene.titleVi.trim().length).toBeGreaterThan(0);
      expect(scene.chapterLabel.trim().length).toBeGreaterThan(0);
      expect(VALID_BACKDROPS.has(scene.backdropUrl)).toBe(true);
      expect(scene.frames.length).toBeGreaterThanOrEqual(3);
      expect(scene.frames.length).toBeLessThanOrEqual(6);

      for (const frame of scene.frames) {
        expect(frame.speakerName.trim().length).toBeGreaterThan(0);
        expect(VALID_ROLES.has(frame.speakerRole)).toBe(true);
        expect(frame.textVi.trim().length).toBeGreaterThan(0);
        if (frame.effect !== undefined) {
          expect(VALID_EFFECTS.has(frame.effect)).toBe(true);
        }
      }
    }
  });

  it('3 cảnh ký ức ẩn được đánh dấu isSecret và có 3-4 frame sâu sắc', () => {
    const secretIds: CutsceneId[] = [
      'secret_meadow',
      'secret_clockwork',
      'secret_citadel',
    ];
    for (const id of secretIds) {
      const scene = getCutsceneById(id);
      expect(scene.isSecret).toBe(true);
      expect(scene.frames.length).toBeGreaterThanOrEqual(3);
      expect(scene.frames.length).toBeLessThanOrEqual(4);
    }
  });

  it('các cảnh kết cục (ending_light, ending_order, ending_secret, ending_true) đều được đánh dấu isEnding và có frame credit cuối cùng', () => {
    const endingIds: CutsceneId[] = [
      'ending_light',
      'ending_order',
      'ending_secret',
      'ending_true',
    ];
    for (const id of endingIds) {
      const ending = getCutsceneById(id);
      expect(ending.isEnding).toBe(true);
      const lastFrame = ending.frames[ending.frames.length - 1];
      expect(lastFrame.isCredits).toBe(true);
    }
  });

  it('xác định đúng mã cảnh pre-boss và post-boss cho cả 3 ải Boss', () => {
    expect(getPreBossCutsceneId('meadow-stage-36')).toBe('pre_boss_meadow');
    expect(getPreBossCutsceneId('clockwork-stage-36')).toBe('pre_boss_clockwork');
    expect(getPreBossCutsceneId('citadel-stage-36')).toBe('pre_boss_citadel');

    expect(getPostBossCutsceneId('meadow-stage-36')).toBe('post_boss_meadow');
    expect(getPostBossCutsceneId('clockwork-stage-36')).toBe('post_boss_clockwork');
    expect(getPostBossCutsceneId('citadel-stage-36')).toBe('ending_true');

    expect(getBossCutsceneId('meadow-stage-36', 'pre')).toBe('pre_boss_meadow');
    expect(getBossCutsceneId('meadow-stage-36', 'post')).toBe('post_boss_meadow');
    expect(getBossCutsceneId('clockwork-stage-36', 'pre')).toBe('pre_boss_clockwork');
    expect(getBossCutsceneId('clockwork-stage-36', 'post')).toBe('post_boss_clockwork');
    expect(getBossCutsceneId('citadel-stage-36', 'pre')).toBe('pre_boss_citadel');
    expect(getBossCutsceneId('citadel-stage-36', 'post')).toBe('ending_true');
  });

  it('trả về null cho các ải không phải Boss chiến dịch', () => {
    const nonBossIds = [
      'meadow-stage-1',
      'meadow-stage-35',
      'clockwork-stage-12',
      'citadel-stage-18',
      'tutorial',
      'tower_floor_10',
      'world_boss_weekly',
      'daily_dungeon_2026-12-10',
      '',
    ];

    for (const stageId of nonBossIds) {
      expect(getPreBossCutsceneId(stageId)).toBeNull();
      expect(getPostBossCutsceneId(stageId)).toBeNull();
      expect(getBossCutsceneId(stageId, 'pre')).toBeNull();
      expect(getBossCutsceneId(stageId, 'post')).toBeNull();
    }
  });

  it('xác định đúng cảnh vào chương cho cả 3 chương', () => {
    expect(getChapterEnterCutsceneId('meadow')).toBe('enter_meadow');
    expect(getChapterEnterCutsceneId('clockwork')).toBe('enter_clockwork');
    expect(getChapterEnterCutsceneId('citadel')).toBe('enter_citadel');
  });
});
