import { describe, expect, it } from 'vitest';
import {
  applyBlacksmithDiscount,
  BLACKSMITH_DISCOUNT_RATE,
  canUnlockSecretEnding,
  ENDING_CHOICES,
  getDiariesByChapter,
  getStoryProgressStage,
  getTownNpcDialogue,
  getUnlockedSecretCutscenes,
  hasBlacksmithVoiceDiscount,
  hasCompletedMainStory,
  LORE_DIARIES,
  pickNextDiaryDrop,
  TOWN_NPC_DIALOGUES,
} from '../loreDiaries';
import { ENCOUNTERS, INITIAL_HERO_STATE } from '../gameData';
import { applyBattleRewardsToHero } from '../../hooks/useBattleRewards';
import type { BattleCompletionPayload } from '../../components/BattleArena';
import type { ChapterId, CursedWord, HeroSaveState } from '../../types/game';

function makeHero(overrides: Partial<HeroSaveState> = {}): HeroSaveState {
  return {
    ...INITIAL_HERO_STATE,
    ...overrides,
  };
}

const SAMPLE_CURSED_WORD: CursedWord = {
  id: 'cursed-test-1',
  word: 'silence',
  meaningVi: 'sự im lặng',
  chapterId: 'citadel',
  addedAt: 1000,
  challenge: {
    id: 'ch-test',
    skill: 'reading',
    focusWord: 'silence',
    focusMeaningVi: 'sự im lặng',
    exampleEn: 'Silence fell over the citadel.',
    passage: 'Silence fell over the citadel.',
    clueSubstring: 'Silence',
    question: 'What does silence mean?',
    options: ['sự im lặng', 'cơn bão', 'ngọn lửa', 'con đường'],
    correctIndex: 0,
    explanationVi: 'Silence nghĩa là sự im lặng.',
  },
};

describe('loreDiaries & endings system', () => {
  it('có đủ đúng 9 Mảnh Nhật Ký chia đều 3 mảnh/chương, không rỗng excerptEn và excerptVi', () => {
    expect(LORE_DIARIES).toHaveLength(9);

    const uniqueIds = new Set(LORE_DIARIES.map((d) => d.id));
    expect(uniqueIds.size).toBe(9);

    const chapters: ChapterId[] = ['meadow', 'clockwork', 'citadel'];
    for (const chapterId of chapters) {
      const entries = getDiariesByChapter(chapterId);
      expect(entries).toHaveLength(3);
      expect(entries.map((e) => e.order)).toEqual([1, 2, 3]);

      for (const entry of entries) {
        expect(entry.titleVi.trim().length).toBeGreaterThan(0);
        expect(entry.authorVi.trim().length).toBeGreaterThan(0);
        expect(entry.excerptEn.trim().length).toBeGreaterThan(40);
        expect(entry.excerptVi.trim().length).toBeGreaterThan(40);
        expect(entry.hiddenCutsceneId).toBe(`secret_${chapterId}`);
      }
    }
  });

  it('pickNextDiaryDrop trả về đúng mảnh chưa nhặt theo thứ tự và trả về null khi đủ 3/3', () => {
    const first = pickNextDiaryDrop('meadow', []);
    expect(first?.id).toBe('diary_meadow_1');
    expect(first?.order).toBe(1);

    const second = pickNextDiaryDrop('meadow', ['diary_meadow_1']);
    expect(second?.id).toBe('diary_meadow_2');
    expect(second?.order).toBe(2);

    const third = pickNextDiaryDrop('meadow', [
      'diary_meadow_1',
      'diary_meadow_2',
    ]);
    expect(third?.id).toBe('diary_meadow_3');
    expect(third?.order).toBe(3);

    const done = pickNextDiaryDrop('meadow', [
      'diary_meadow_1',
      'diary_meadow_2',
      'diary_meadow_3',
    ]);
    expect(done).toBeNull();
  });

  it('pickNextDiaryDrop hoạt động độc lập giữa các chương', () => {
    const meadowAll = getDiariesByChapter('meadow').map((d) => d.id);
    const nextClockwork = pickNextDiaryDrop('clockwork', meadowAll);
    expect(nextClockwork?.id).toBe('diary_clockwork_1');

    const nextCitadel = pickNextDiaryDrop('citadel', [
      ...meadowAll,
      'diary_clockwork_1',
    ]);
    expect(nextCitadel?.id).toBe('diary_citadel_1');
  });

  it('getUnlockedSecretCutscenes chỉ mở khóa cảnh ẩn khi gom đủ cả 3 mảnh của chương đó', () => {
    expect(getUnlockedSecretCutscenes([])).toEqual([]);
    expect(
      getUnlockedSecretCutscenes(['diary_meadow_1', 'diary_meadow_2'])
    ).toEqual([]);

    expect(
      getUnlockedSecretCutscenes([
        'diary_meadow_1',
        'diary_meadow_2',
        'diary_meadow_3',
        'diary_clockwork_1',
      ])
    ).toEqual(['secret_meadow']);

    expect(getUnlockedSecretCutscenes(LORE_DIARIES.map((d) => d.id))).toEqual([
      'secret_meadow',
      'secret_clockwork',
      'secret_citadel',
    ]);
  });

  it('canUnlockSecretEnding chỉ trả về true khi đủ 9/9 nhật ký VÀ cursedQueue rỗng', () => {
    const allDiaryIds = LORE_DIARIES.map((d) => d.id);

    // Chưa đủ 9 mảnh, không có từ bị nguyền -> false
    expect(
      canUnlockSecretEnding(
        makeHero({
          collectedDiaryIds: allDiaryIds.slice(0, 8),
          cursedQueue: [],
        })
      )
    ).toBe(false);

    // Đủ 9 mảnh nhưng vẫn còn từ bị nguyền -> false
    expect(
      canUnlockSecretEnding(
        makeHero({
          collectedDiaryIds: allDiaryIds,
          cursedQueue: [SAMPLE_CURSED_WORD],
        })
      )
    ).toBe(false);

    // Trùng ID nhưng không đủ 9 mảnh duy nhất -> false
    expect(
      canUnlockSecretEnding(
        makeHero({
          collectedDiaryIds: Array(9).fill('diary_meadow_1'),
          cursedQueue: [],
        })
      )
    ).toBe(false);

    // Đủ 9/9 mảnh duy nhất VÀ cursedQueue rỗng -> true
    expect(
      canUnlockSecretEnding(
        makeHero({
          collectedDiaryIds: allDiaryIds,
          cursedQueue: [],
        })
      )
    ).toBe(true);
  });

  it('hasBlacksmithVoiceDiscount trả về false trước khi qua Ch.2 và true sau khi qua Ch.2', () => {
    const stage0Hero = makeHero({ clearedNodeIds: [] });
    const stage1Hero = makeHero({ clearedNodeIds: ['meadow-stage-36'] });
    const stage2Hero = makeHero({
      clearedNodeIds: ['meadow-stage-36', 'clockwork-stage-36'],
    });
    const stage3Hero = makeHero({
      clearedNodeIds: [
        'meadow-stage-36',
        'clockwork-stage-36',
        'citadel-stage-36',
      ],
    });

    expect(getStoryProgressStage(stage0Hero)).toBe(0);
    expect(getStoryProgressStage(stage1Hero)).toBe(1);
    expect(getStoryProgressStage(stage2Hero)).toBe(2);
    expect(getStoryProgressStage(stage3Hero)).toBe(3);

    expect(hasBlacksmithVoiceDiscount(stage0Hero)).toBe(false);
    expect(hasBlacksmithVoiceDiscount(stage1Hero)).toBe(false);
    expect(hasBlacksmithVoiceDiscount(stage2Hero)).toBe(true);
    expect(hasBlacksmithVoiceDiscount(stage3Hero)).toBe(true);
  });

  it('tuyến thoại NPC đủ 4 giai đoạn (0..3), Ông Thợ Rèn stage 0 bị câm và giảm đúng 15% Vàng khi đã mở khóa', () => {
    for (const npcId of ['blacksmith', 'archivist'] as const) {
      const npc = TOWN_NPC_DIALOGUES[npcId];
      expect(npc.nameVi.trim().length).toBeGreaterThan(0);
      for (const stage of [0, 1, 2, 3] as const) {
        expect(npc.stages[stage].lineVi.trim().length).toBeGreaterThan(0);
      }
    }

    const mutedLine = getTownNpcDialogue('blacksmith', makeHero()).lineVi;
    expect(mutedLine).toContain('...');

    const stage2Hero = makeHero({ clearedNodeIds: ['clockwork-stage-36'] });
    expect(BLACKSMITH_DISCOUNT_RATE).toBe(0.15);
    expect(applyBlacksmithDiscount(200, makeHero())).toBe(200);
    expect(applyBlacksmithDiscount(200, stage2Hero)).toBe(170);
    expect(applyBlacksmithDiscount(0, stage2Hero)).toBe(0);
  });

  it('applyBattleRewardsToHero rơi nhật ký khi thắng Tinh Anh/Boss, tự mở cảnh ẩn khi đủ 3/3 và tăng bộ đếm Biển Vô Tự khi thắng Hầm Ngục AI', () => {
    const meadowElite = ENCOUNTERS.find(
      (e) => e.chapterId === 'meadow' && e.kind === 'elite'
    )!;
    expect(meadowElite).toBeDefined();

    // Đã có 2 mảnh chương meadow, thắng thêm 1 ải Tinh Anh -> nhặt mảnh 3 và tự mở khóa secret_meadow
    const prevHero = makeHero({
      collectedDiaryIds: ['diary_meadow_1', 'diary_meadow_2'],
      seenCutscenes: ['opening'],
    });
    const elitePayload: BattleCompletionPayload = {
      victory: true,
      encounter: meadowElite,
      xpGained: 50,
      goldGained: 40,
      shardsGained: 1,
      droppedItem: null,
      purifiedWordIds: [],
      turnResults: [],
    };
    const eliteRes = applyBattleRewardsToHero(prevHero, elitePayload, null);
    expect(eliteRes.diaryDrop?.diary.id).toBe('diary_meadow_3');
    expect(eliteRes.diaryDrop?.unlockedSecretCutsceneId).toBe('secret_meadow');
    expect(eliteRes.nextHero.collectedDiaryIds).toEqual([
      'diary_meadow_1',
      'diary_meadow_2',
      'diary_meadow_3',
    ]);
    expect(eliteRes.nextHero.seenCutscenes).toContain('secret_meadow');

    // Thắng Hầm Ngục AI -> tăng unwrittenIslandsCleared lên +1
    const customPayload: BattleCompletionPayload = {
      victory: true,
      encounter: {
        ...meadowElite,
        id: 'custom_dungeon_deck_1',
        kind: 'boss',
        isAiGenerated: true,
      },
      xpGained: 100,
      goldGained: 80,
      shardsGained: 3,
      droppedItem: null,
      purifiedWordIds: [],
      turnResults: [],
    };
    const customRes = applyBattleRewardsToHero(
      makeHero({ unwrittenIslandsCleared: 2 }),
      customPayload,
      null
    );
    expect(customRes.nextHero.unwrittenIslandsCleared).toBe(3);
    expect(customRes.diaryDrop).toBeNull();
  });

  it('hasCompletedMainStory và ENDING_CHOICES ánh xạ đúng 3 kết cục và danh hiệu', () => {
    expect(hasCompletedMainStory(makeHero())).toBe(false);
    expect(
      hasCompletedMainStory(makeHero({ unlockedEndings: ['light'] }))
    ).toBe(true);
    expect(
      hasCompletedMainStory(makeHero({ clearedNodeIds: ['citadel-stage-36'] }))
    ).toBe(true);

    expect(ENDING_CHOICES.light.cutsceneId).toBe('ending_light');
    expect(ENDING_CHOICES.order.cutsceneId).toBe('ending_order');
    expect(ENDING_CHOICES.secret.cutsceneId).toBe('ending_secret');
  });
});
