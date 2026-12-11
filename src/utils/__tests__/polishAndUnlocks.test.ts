import { describe, expect, it } from 'vitest';
import { INITIAL_HERO_STATE } from '../../data/gameData';
import type { HeroSaveState } from '../../types/game';
import {
  getBattleTransitionDelay,
  isTypingTarget,
  resolveBattleHotkeyAction,
} from '../battleHotkeys';
import {
  ALL_FEATURE_IDS,
  UNLOCK_MILESTONES,
  getClearedStagesCount,
  getFeatureUnlockMap,
  getPendingUnlockMilestones,
  getUnlockMilestoneById,
  normalizeSeenUnlockMilestones,
  type FeatureId,
} from '../featureUnlocks';
import {
  playUnlockArcane,
  playUnlockEmber,
  playUnlockSealShatter,
} from '../sfx8bit';

function makeHero(overrides: Partial<HeroSaveState> = {}): HeroSaveState {
  return {
    ...INITIAL_HERO_STATE,
    level: 1,
    clearedNodeIds: [],
    seenUnlockMilestones: [],
    fastBattleMode: false,
    showHotkeyHints: true,
    ...overrides,
  };
}

function makeClearedStages(count: number): string[] {
  return Array.from({ length: count }, (_, idx) => `meadow-stage-${idx + 1}`);
}

describe('Progressive Onboarding — getFeatureUnlockMap', () => {
  it('1. Mở đúng Mốc 0 (map, town, inventory, cloud_save) và khóa chặt Mốc 1–3 khi 0 ải & Lv.1', () => {
    const map = getFeatureUnlockMap(makeHero({ clearedNodeIds: [], level: 1 }));

    const tier0: FeatureId[] = ['map', 'town', 'inventory', 'cloud_save'];
    for (const id of tier0) {
      expect(map[id].unlocked).toBe(true);
      expect(map[id].milestoneId).toBe(0);
      expect(map[id].requiredLabel).toBe('');
    }

    const lockedIds: FeatureId[] = [
      'forge',
      'gacha',
      'custom_dungeon',
      'classes',
      'roleplay',
      'goal_track',
      'podcast',
      'achievements',
      'daily_dungeon',
      'tower',
      'boss_rush',
      'labyrinth',
      'pvp',
      'realtime_room',
      'guilds',
      'global_raid',
      'cefr_exam',
    ];
    for (const id of lockedIds) {
      expect(map[id].unlocked).toBe(false);
    }

    expect(map.forge.requiredLabel).toBe('Qua Ải 3');
    expect(map.forge.milestoneId).toBe(1);
    expect(map.classes.requiredLabel).toBe('Qua Ải 8');
    expect(map.classes.milestoneId).toBe(2);
    expect(map.pvp.requiredLabel).toBe('Qua Ch.1 / Lv.8');
    expect(map.pvp.milestoneId).toBe(3);
  });

  it('2. Mở đúng Mốc 1 (forge, gacha, custom_dungeon) khi vượt 3 ải và vẫn khóa Mốc 2–3', () => {
    const hero = makeHero({ clearedNodeIds: makeClearedStages(3), level: 2 });
    expect(getClearedStagesCount(hero)).toBe(3);

    const map = getFeatureUnlockMap(hero);
    expect(map.forge.unlocked).toBe(true);
    expect(map.gacha.unlocked).toBe(true);
    expect(map.custom_dungeon.unlocked).toBe(true);

    expect(map.classes.unlocked).toBe(false);
    expect(map.roleplay.unlocked).toBe(false);
    expect(map.goal_track.unlocked).toBe(false);
    expect(map.podcast.unlocked).toBe(false);
    expect(map.achievements.unlocked).toBe(false);
    expect(map.daily_dungeon.unlocked).toBe(false);
    expect(map.cefr_exam.unlocked).toBe(false);
  });

  it('3. Mở đúng Mốc 2 (classes, roleplay, goal_track, podcast, achievements) khi vượt 8 ải và vẫn khóa Mốc 3', () => {
    const hero = makeHero({ clearedNodeIds: makeClearedStages(8), level: 4 });
    const map = getFeatureUnlockMap(hero);

    const tier2: FeatureId[] = [
      'classes',
      'roleplay',
      'goal_track',
      'podcast',
      'achievements',
    ];
    for (const id of tier2) {
      expect(map[id].unlocked).toBe(true);
    }

    const tier3: FeatureId[] = [
      'daily_dungeon',
      'tower',
      'boss_rush',
      'labyrinth',
      'pvp',
      'realtime_room',
      'guilds',
      'global_raid',
      'cefr_exam',
    ];
    for (const id of tier3) {
      expect(map[id].unlocked).toBe(false);
    }
  });

  it('4. Mở toàn bộ Mốc 3 khi vượt đủ 36 ải', () => {
    const hero = makeHero({ clearedNodeIds: makeClearedStages(36), level: 6 });
    const map = getFeatureUnlockMap(hero);

    for (const id of ALL_FEATURE_IDS) {
      expect(map[id].unlocked).toBe(true);
    }
  });

  it('5. Mở toàn bộ Mốc 3 khi đạt Hero Level >= 8 hoặc hạ Boss Ch.1 (meadow-stage-36), và vẫn khóa các khu vực thấp hơn nếu chưa đạt', () => {
    const byLevel = getFeatureUnlockMap(makeHero({ clearedNodeIds: [], level: 8 }));
    expect(byLevel.daily_dungeon.unlocked).toBe(true);
    expect(byLevel.tower.unlocked).toBe(true);
    expect(byLevel.boss_rush.unlocked).toBe(true);
    expect(byLevel.labyrinth.unlocked).toBe(true);
    expect(byLevel.pvp.unlocked).toBe(true);
    expect(byLevel.realtime_room.unlocked).toBe(true);
    expect(byLevel.guilds.unlocked).toBe(true);
    expect(byLevel.global_raid.unlocked).toBe(true);
    expect(byLevel.cefr_exam.unlocked).toBe(true);
    // Mốc 1 & 2 vẫn khóa chặt vì mới qua 0 ải
    expect(byLevel.forge.unlocked).toBe(false);
    expect(byLevel.classes.unlocked).toBe(false);

    const byBoss = getFeatureUnlockMap(
      makeHero({ clearedNodeIds: ['meadow-stage-36'], level: 5 })
    );
    expect(byBoss.cefr_exam.unlocked).toBe(true);
    expect(byBoss.labyrinth.unlocked).toBe(true);
    expect(byBoss.forge.unlocked).toBe(false);
  });

  it('6. Không tính ải tutorial hoặc ID trùng lặp vào clearedStagesCount', () => {
    const count = getClearedStagesCount(
      makeHero({
        clearedNodeIds: [
          'tutorial',
          'tutorial-dummy',
          'meadow-stage-1',
          'meadow-stage-1',
          'meadow-stage-2',
        ],
      })
    );
    expect(count).toBe(2);
  });
});

describe('Lễ Mở Khóa, NPC Thủ Hộ & UNLOCK_MILESTONES', () => {
  it('7. UNLOCK_MILESTONES có đủ 3 mốc với NPC riêng (Lyra, Aldric, Valerius), effectType khác nhau và lời thoại không rỗng', () => {
    expect(UNLOCK_MILESTONES).toHaveLength(3);
    expect(UNLOCK_MILESTONES.map((m) => m.id)).toEqual([1, 2, 3]);

    const m1 = getUnlockMilestoneById(1);
    const m2 = getUnlockMilestoneById(2);
    const m3 = getUnlockMilestoneById(3);

    expect(m1.npc.nameVi).toContain('Lyra');
    expect(m2.npc.nameVi).toContain('Aldric');
    expect(m3.npc.nameVi).toContain('Valerius');

    expect(m1.effectType).toBe('arcane_circle');
    expect(m2.effectType).toBe('scroll_ember');
    expect(m3.effectType).toBe('seal_shatter');

    const uniqueEffects = new Set(UNLOCK_MILESTONES.map((m) => m.effectType));
    const uniqueNpcIds = new Set(UNLOCK_MILESTONES.map((m) => m.npc.id));
    expect(uniqueEffects.size).toBe(3);
    expect(uniqueNpcIds.size).toBe(3);

    for (const milestone of UNLOCK_MILESTONES) {
      expect(milestone.areaNameVi.trim().length).toBeGreaterThan(0);
      expect(milestone.npc.greetingVi.trim().length).toBeGreaterThan(20);
      expect(milestone.npc.guideTipVi.trim().length).toBeGreaterThan(10);
      expect(milestone.features.length).toBeGreaterThan(0);
      expect(milestone.featurePreviews.length).toBe(milestone.features.length);
    }
  });

  it('8. getPendingUnlockMilestones trả về đúng các mốc chưa xem theo thứ tự 1 -> 2 -> 3', () => {
    expect(
      getPendingUnlockMilestones(makeHero({ clearedNodeIds: [], level: 1 }))
    ).toEqual([]);

    expect(
      getPendingUnlockMilestones(
        makeHero({ clearedNodeIds: makeClearedStages(3), level: 2 })
      )
    ).toEqual([1]);

    expect(
      getPendingUnlockMilestones(
        makeHero({ clearedNodeIds: makeClearedStages(8), level: 4 })
      )
    ).toEqual([1, 2]);

    expect(
      getPendingUnlockMilestones(
        makeHero({ clearedNodeIds: makeClearedStages(36), level: 8 })
      )
    ).toEqual([1, 2, 3]);
  });

  it('9. getPendingUnlockMilestones không trả lại mốc đã có trong seenUnlockMilestones', () => {
    const heroSeen1 = makeHero({
      clearedNodeIds: makeClearedStages(8),
      level: 4,
      seenUnlockMilestones: [1],
    });
    expect(getPendingUnlockMilestones(heroSeen1)).toEqual([2]);

    const heroSeen1And3 = makeHero({
      clearedNodeIds: makeClearedStages(36),
      level: 8,
      seenUnlockMilestones: [3, 1],
    });
    expect(getPendingUnlockMilestones(heroSeen1And3)).toEqual([2]);

    const heroSeenAll = makeHero({
      clearedNodeIds: makeClearedStages(36),
      level: 8,
      seenUnlockMilestones: [1, 2, 3],
    });
    expect(getPendingUnlockMilestones(heroSeenAll)).toEqual([]);
    expect(normalizeSeenUnlockMilestones([3, 1, 1, 99, 'bad'])).toEqual([1, 3]);
  });

  it('10. Các hàm SFX mở khóa khu vực chạy an toàn khi không có AudioContext', () => {
    expect(() => playUnlockArcane()).not.toThrow();
    expect(() => playUnlockEmber()).not.toThrow();
    expect(() => playUnlockSealShatter()).not.toThrow();
  });
});

describe('Phím Tắt Chiến Đấu PC — resolveBattleHotkeyAction', () => {
  const baseCtx = {
    isTyping: false,
    disabled: false,
    hasMultipleChoice: true,
    canUltimate: true,
  };

  it('11. Ánh xạ chính xác các phím số 1–4 sang chọn đáp án 0–3 khi đang ở pha trắc nghiệm', () => {
    expect(resolveBattleHotkeyAction('1', baseCtx)).toEqual({
      type: 'SELECT_CHOICE',
      index: 0,
    });
    expect(resolveBattleHotkeyAction('2', baseCtx)).toEqual({
      type: 'SELECT_CHOICE',
      index: 1,
    });
    expect(resolveBattleHotkeyAction('3', baseCtx)).toEqual({
      type: 'SELECT_CHOICE',
      index: 2,
    });
    expect(resolveBattleHotkeyAction('4', baseCtx)).toEqual({
      type: 'SELECT_CHOICE',
      index: 3,
    });
    expect(
      resolveBattleHotkeyAction('1', { ...baseCtx, hasMultipleChoice: false })
    ).toBeNull();
  });

  it('12. Ánh xạ chính xác phím Space sang REPLAY_TTS', () => {
    expect(resolveBattleHotkeyAction(' ', baseCtx)).toEqual({
      type: 'REPLAY_TTS',
    });
  });

  it('13. Ánh xạ chính xác các phím q/w/e/r/h (kể cả chữ hoa Q/W/E/R/H)', () => {
    expect(resolveBattleHotkeyAction('q', baseCtx)).toEqual({
      type: 'NORMAL_ATTACK',
    });
    expect(resolveBattleHotkeyAction('Q', baseCtx)).toEqual({
      type: 'NORMAL_ATTACK',
    });
    expect(resolveBattleHotkeyAction('w', baseCtx)).toEqual({
      type: 'HEAVY_ATTACK',
    });
    expect(resolveBattleHotkeyAction('e', baseCtx)).toEqual({
      type: 'VOICE_CHANT',
    });
    expect(resolveBattleHotkeyAction('r', baseCtx)).toEqual({
      type: 'COMPANION_ULTIMATE',
    });
    expect(resolveBattleHotkeyAction('H', baseCtx)).toEqual({
      type: 'USE_HINT',
    });
  });

  it('14. Chặn phím r khi canUltimate === false', () => {
    expect(
      resolveBattleHotkeyAction('r', { ...baseCtx, canUltimate: false })
    ).toBeNull();
    expect(
      resolveBattleHotkeyAction('R', { ...baseCtx, canUltimate: false })
    ).toBeNull();
  });

  it('15. Luôn trả về null khi isTyping === true hoặc disabled === true, và isTypingTarget nhận diện đúng ô nhập liệu', () => {
    const keys = ['1', '2', '3', '4', ' ', 'q', 'w', 'e', 'r', 'h'];
    for (const k of keys) {
      expect(
        resolveBattleHotkeyAction(k, { ...baseCtx, isTyping: true })
      ).toBeNull();
      expect(
        resolveBattleHotkeyAction(k, { ...baseCtx, disabled: true })
      ).toBeNull();
    }

    expect(isTypingTarget({ tagName: 'INPUT' } as unknown as EventTarget)).toBe(true);
    expect(isTypingTarget({ tagName: 'TEXTAREA' } as unknown as EventTarget)).toBe(true);
    expect(isTypingTarget({ tagName: 'SELECT' } as unknown as EventTarget)).toBe(true);
    expect(
      isTypingTarget({ tagName: 'DIV', isContentEditable: true } as unknown as EventTarget)
    ).toBe(true);
    expect(
      isTypingTarget({ tagName: 'BUTTON', isContentEditable: false } as unknown as EventTarget)
    ).toBe(false);
    expect(isTypingTarget(null)).toBe(false);
  });
});

describe('Chế Độ Đánh Nhanh — getBattleTransitionDelay', () => {
  it('16. Giữ nguyên baseMs khi fastMode === false, rút còn 45% khi fastMode === true và giữ ngưỡng tối thiểu 120ms', () => {
    expect(getBattleTransitionDelay(900, false)).toBe(900);
    expect(getBattleTransitionDelay(900, true)).toBe(405);
    expect(getBattleTransitionDelay(1050, true)).toBe(473);
    expect(getBattleTransitionDelay(380, true)).toBe(171);
    expect(getBattleTransitionDelay(200, true)).toBe(120);
    expect(getBattleTransitionDelay(100, true)).toBe(120);
    expect(getBattleTransitionDelay(0, true)).toBe(120);
  });
});
