import { describe, expect, it } from 'vitest';
import {
  GACHA_CATALOG_300,
  LEGENDARY_GACHA_ITEMS,
} from '../../data/gachaCatalog300';
import { INITIAL_HERO_STATE } from '../../data/gameData';
import {
  STORY_CHAPTERS,
  STORY_ENDINGS,
  type StoryChoice,
  type StoryScene,
} from '../../data/storyCampaign';
import type { GearItem, HeroSaveState } from '../../types/game';
import {
  inferHeroVisualElement,
  inferWeaponShape,
  resolveHeroVisualLoadout,
} from '../heroEquipmentVisuals';
import { translate } from '../i18n';
import {
  applyStoryChoice,
  createInitialStoryProgress,
  getAvailableStoryChoices,
  hasNewStoryChapterAvailable,
  isStoryChapterUnlocked,
  normalizeStoryProgress,
  resolveStoryEnding,
} from '../storyEngine';
import { getWeaponSlashAndGlowColors } from '../weaponVfxCatalog';

const HEX6_RE = /^#[0-9a-f]{6}$/i;

function makeGear(overrides: Partial<GearItem> = {}): GearItem {
  return {
    id: 'test_gear',
    nameVi: 'Kiếm Sắt Thử Nghiệm',
    slot: 'weapon',
    rarity: 'basic',
    upgradeLevel: 0,
    baseAtk: 10,
    baseHp: 0,
    baseDef: 0,
    perkLabelVi: '',
    perk: {},
    ...overrides,
  };
}

function makeHeroWithGear(items: GearItem[]): HeroSaveState {
  const equipped: HeroSaveState['equipped'] = {
    weapon: null,
    helm: null,
    armor: null,
    relic: null,
  };
  for (const item of items) {
    equipped[item.slot] = item.id;
  }
  return {
    ...INITIAL_HERO_STATE,
    inventory: [...items],
    equipped,
  };
}

describe('Đợt 26 — Giải mã Ngoại Trang 300 Vật Phẩm Gacha (heroEquipmentVisuals)', () => {
  it('1. resolveHeroVisualLoadout fallback an toàn khi Hiệp Sĩ chưa đeo món đồ nào', () => {
    const bareHero: HeroSaveState = {
      ...INITIAL_HERO_STATE,
      inventory: [],
      equipped: { weapon: null, helm: null, armor: null, relic: null },
    };
    const loadout = resolveHeroVisualLoadout(bareHero);

    expect(loadout.weaponShape).toBe('sword');
    expect(loadout.element).toBe('physical');
    expect(loadout.rarityTier).toBe('common');
    expect(loadout.hasAura).toBe(false);
    expect(loadout.auraStrength).toBe(0);
    expect(loadout.armorPrimary).toMatch(HEX6_RE);
    expect(loadout.slashTrailColor).toMatch(HEX6_RE);
    expect(loadout.weaponGlowColor).toMatch(HEX6_RE);

    const nullLoadout = resolveHeroVisualLoadout(null);
    expect(nullLoadout.weaponShape).toBe('sword');
    expect(nullLoadout.hasAura).toBe(false);
  });

  it('2. inferWeaponShape phân loại chính xác các chủng vũ khí: sword, greatsword, katana, staff, axe, dagger, bow, tome, lance', () => {
    expect(inferWeaponShape(makeGear({ nameVi: 'Kiếm Bút Gỗ Sồi' }))).toBe('sword');
    expect(inferWeaponShape(makeGear({ nameVi: 'Cự Kiếm Phá Giáp Cú Pháp' }))).toBe(
      'greatsword'
    );
    expect(inferWeaponShape(makeGear({ nameVi: 'Trường Đao Lam Ngọc' }))).toBe(
      'katana'
    );
    expect(inferWeaponShape(makeGear({ nameVi: 'Quyền Trượng Long Mực' }))).toBe(
      'staff'
    );
    expect(inferWeaponShape(makeGear({ nameVi: 'Rìu Chiến Bão Lửa' }))).toBe('axe');
    expect(inferWeaponShape(makeGear({ nameVi: 'Song Đao Hồi Âm Tím' }))).toBe(
      'dagger'
    );
    expect(inferWeaponShape(makeGear({ nameVi: 'Cung Tinh Vân' }))).toBe('bow');
    expect(inferWeaponShape(makeGear({ nameVi: 'Sách Phép Cổ Ngữ' }))).toBe('tome');
    expect(inferWeaponShape(makeGear({ nameVi: 'Thánh Thương Băng Hà' }))).toBe(
      'lance'
    );
  });

  it('3. inferHeroVisualElement nhận diện chuẩn 8 nguyên tố thị giác', () => {
    expect(inferHeroVisualElement(makeGear({ nameVi: 'Kiếm Sắt Non' }))).toBe(
      'physical'
    );
    expect(inferHeroVisualElement(makeGear({ nameVi: 'Kiếm Hỏa Long' }))).toBe(
      'fire'
    );
    expect(inferHeroVisualElement(makeGear({ nameVi: 'Thương Băng Hà' }))).toBe(
      'ice'
    );
    expect(inferHeroVisualElement(makeGear({ nameVi: 'Hắc Kiếm Lôi Ngữ' }))).toBe(
      'lightning'
    );
    expect(
      inferHeroVisualElement(makeGear({ nameVi: 'Song Đao Hồi Âm Tím' }))
    ).toBe('shadow');
    expect(
      inferHeroVisualElement(
        LEGENDARY_GACHA_ITEMS.find((i) => i.id === 'gacha_leg_wordbreaker')!
      )
    ).toBe('holy');
    expect(
      inferHeroVisualElement(makeGear({ nameVi: 'Trường Kiếm Thảo Nguyên' }))
    ).toBe('nature');
    expect(
      inferHeroVisualElement(makeGear({ nameVi: 'Trượng Tinh Vân Thời Không' }))
    ).toBe('arcane');
  });

  it('4. hasAura tắt với common/uncommon/rare và bật tăng dần sức mạnh với epic -> legendary -> mythic', () => {
    const basicLoadout = resolveHeroVisualLoadout(
      makeHeroWithGear([makeGear({ rarity: 'basic' })])
    );
    const interLoadout = resolveHeroVisualLoadout(
      makeHeroWithGear([makeGear({ rarity: 'intermediate' })])
    );
    const advLoadout = resolveHeroVisualLoadout(
      makeHeroWithGear([makeGear({ rarity: 'advanced' })])
    );
    const epicLoadout = resolveHeroVisualLoadout(
      makeHeroWithGear([makeGear({ rarity: 'epic', nameVi: 'Hắc Kiếm Lôi Ngữ' })])
    );
    const legLoadout = resolveHeroVisualLoadout(
      makeHeroWithGear([LEGENDARY_GACHA_ITEMS[0]])
    );
    const mythicLoadout = resolveHeroVisualLoadout(
      makeHeroWithGear(LEGENDARY_GACHA_ITEMS)
    );

    expect(basicLoadout.rarityTier).toBe('common');
    expect(basicLoadout.hasAura).toBe(false);
    expect(interLoadout.rarityTier).toBe('uncommon');
    expect(interLoadout.hasAura).toBe(false);
    expect(advLoadout.rarityTier).toBe('rare');
    expect(advLoadout.hasAura).toBe(false);

    expect(epicLoadout.rarityTier).toBe('epic');
    expect(epicLoadout.hasAura).toBe(true);
    expect(epicLoadout.auraStrength).toBe(1);

    expect(legLoadout.rarityTier).toBe('legendary');
    expect(legLoadout.hasAura).toBe(true);
    expect(legLoadout.auraStrength).toBeGreaterThan(epicLoadout.auraStrength);

    expect(mythicLoadout.rarityTier).toBe('mythic');
    expect(mythicLoadout.hasAura).toBe(true);
    expect(mythicLoadout.isCrownHelm).toBe(true);
    expect(mythicLoadout.auraStrength).toBeGreaterThan(legLoadout.auraStrength);
  });

  it('5. slashTrailColor và weaponGlowColor khớp 100% với weaponVfxCatalog trên toàn bộ 300 món Gacha', () => {
    expect(GACHA_CATALOG_300).toHaveLength(300);

    for (const item of GACHA_CATALOG_300) {
      const hero = makeHeroWithGear([item]);
      const loadout = resolveHeroVisualLoadout(hero);

      expect(loadout.armorPrimary).toMatch(HEX6_RE);
      expect(loadout.armorTrim).toMatch(HEX6_RE);
      expect(loadout.helmCrest).toMatch(HEX6_RE);
      expect(loadout.cloakColor).toMatch(HEX6_RE);
      expect(loadout.weaponBladeColor).toMatch(HEX6_RE);
      expect(loadout.weaponGlowColor).toMatch(HEX6_RE);
      expect(loadout.slashTrailColor).toMatch(HEX6_RE);
      expect(loadout.auraColor).toMatch(HEX6_RE);

      if (item.slot === 'weapon') {
        const expected = getWeaponSlashAndGlowColors(item);
        expect(loadout.slashTrailColor).toBe(expected.slashTrailColor);
        expect(loadout.weaponGlowColor).toBe(expected.weaponGlowColor);
      }
    }
  });
});

describe('Đợt 26 — Engine Cốt Truyện Visual Novel & Đa Kết Cục (storyEngine & storyCampaign)', () => {
  it('6. normalizeStoryProgress tương thích ngược save cũ và kẹp thiện cảm trong [0, 100]', () => {
    const empty = normalizeStoryProgress(undefined);
    expect(empty.completedChapters).toEqual([]);
    expect(empty.affinity).toEqual({ aldric: 20, lyra: 20, vex: 20 });
    expect(empty.unlockedEndings).toEqual([]);

    const clamped = normalizeStoryProgress({
      affinity: { aldric: 180, lyra: -40, vex: 55.6 },
      completedChapters: ['ch1_oath_of_gate', 'ch1_oath_of_gate'],
    });
    expect(clamped.affinity).toEqual({ aldric: 100, lyra: 0, vex: 56 });
    expect(clamped.completedChapters).toEqual(['ch1_oath_of_gate']);
  });

  it('7. getAvailableStoryChoices lọc chính xác điều kiện requiredFlag và minAffinity', () => {
    const sampleScene: StoryScene = {
      id: 'test_scene',
      location: 'archive',
      locationLabelEn: 'Archive',
      locationLabelVi: 'Thư Viện',
      speaker: 'lyra',
      speakerNameEn: 'Lyra',
      speakerNameVi: 'Lyra',
      expression: 'neutral',
      textEn: 'Choose carefully.',
      textVi: 'Hãy chọn cẩn thận.',
      choices: [
        {
          id: 'always',
          labelEn: 'Always visible',
          labelVi: 'Luôn hiện',
          tone: 'diplomacy',
          nextSceneId: null,
        },
        {
          id: 'flag_gated',
          labelEn: 'Flag gated',
          labelVi: 'Cần cờ',
          tone: 'scholarly',
          nextSceneId: null,
          condition: { requiredFlag: 'archive_secret_unlocked' },
        },
        {
          id: 'affinity_gated',
          labelEn: 'Affinity gated',
          labelVi: 'Cần thiện cảm',
          tone: 'bold',
          nextSceneId: null,
          condition: { minAffinity: { npc: 'vex', value: 40 } },
        },
      ],
    };

    const baseProgress = createInitialStoryProgress();
    expect(getAvailableStoryChoices(sampleScene, baseProgress).map((c) => c.id)).toEqual([
      'always',
    ]);

    const withFlag = {
      ...baseProgress,
      flags: { archive_secret_unlocked: true },
    };
    expect(getAvailableStoryChoices(sampleScene, withFlag).map((c) => c.id)).toEqual([
      'always',
      'flag_gated',
    ]);

    const withBoth = {
      ...withFlag,
      affinity: { ...baseProgress.affinity, vex: 45 },
    };
    expect(getAvailableStoryChoices(sampleScene, withBoth).map((c) => c.id)).toEqual([
      'always',
      'flag_gated',
      'affinity_gated',
    ]);
  });

  it('8. applyStoryChoice cập nhật flags, kẹp affinity [0, 100], ghi nhận hoàn thành chương và không mutate state cũ', () => {
    const initial = createInitialStoryProgress();
    const choice: StoryChoice = {
      id: 'c_test',
      labelEn: 'Test choice',
      labelVi: 'Lựa chọn thử',
      tone: 'idiom_check',
      nextSceneId: 'next_1',
      affinityDelta: { lyra: 95, aldric: -50 },
      setFlags: { archive_secret_unlocked: true, faction_choice: 'lexicon' },
      completesChapter: true,
    };

    const result = applyStoryChoice(initial, choice, 'ch2_forbidden_archive');

    expect(initial.affinity.lyra).toBe(20);
    expect(initial.completedChapters).toEqual([]);
    expect(result.nextSceneId).toBe('next_1');
    expect(result.completedChapter).toBe(true);
    expect(result.nextProgress.affinity.lyra).toBe(100);
    expect(result.nextProgress.affinity.aldric).toBe(0);
    expect(result.nextProgress.flags.archive_secret_unlocked).toBe(true);
    expect(result.nextProgress.flags.faction_choice).toBe('lexicon');
    expect(result.nextProgress.completedChapters).toEqual(['ch2_forbidden_archive']);
    expect(result.affinityChanges).toHaveLength(2);
  });

  it('9. resolveStoryEnding trả về chính xác cả 3 kết cục riêng biệt theo nhánh thiện cảm/cờ và không bao giờ undefined', () => {
    const dawnEnding = resolveStoryEnding({
      affinity: { aldric: 80, lyra: 25, vex: 20 },
      flags: { oath_dawn: true, faction_choice: 'dawn', verdict_choice: 'dawn' },
    });
    expect(dawnEnding.endingId).toBe('sovereign_of_dawn');
    expect(dawnEnding.rewardGold).toBeGreaterThan(0);
    expect(dawnEnding.rewardCloakTheme).toBe('dawn_gold');

    const lexiconEnding = resolveStoryEnding({
      affinity: { aldric: 25, lyra: 85, vex: 20 },
      flags: {
        archive_secret_unlocked: true,
        pact_archive: true,
        faction_choice: 'lexicon',
        verdict_choice: 'lexicon',
      },
    });
    expect(lexiconEnding.endingId).toBe('keeper_of_lexicon');
    expect(lexiconEnding.rewardCloakTheme).toBe('arcane_violet');

    const shadowEnding = resolveStoryEnding({
      affinity: { aldric: 20, lyra: 20, vex: 90 },
      flags: {
        pact_shadow: true,
        faction_choice: 'shadow',
        verdict_choice: 'shadow',
      },
    });
    expect(shadowEnding.endingId).toBe('shadow_diplomat');
    expect(shadowEnding.rewardCloakTheme).toBe('shadow_crimson');

    const fallbackEnding = resolveStoryEnding(undefined);
    expect(fallbackEnding).toBeDefined();
    expect(Object.keys(STORY_ENDINGS)).toContain(fallbackEnding.endingId);
  });

  it('10. Kiểm tra toàn vẹn đồ thị storyCampaign.ts: 4 chương, >= 18 cảnh, song ngữ đầy đủ, mọi nextSceneId đều hợp lệ (không nhánh cụt)', () => {
    expect(STORY_CHAPTERS).toHaveLength(4);

    let totalScenes = 0;
    for (const chapter of STORY_CHAPTERS) {
      expect(chapter.scenes.length).toBeGreaterThanOrEqual(4);
      totalScenes += chapter.scenes.length;

      const sceneIds = new Set(chapter.scenes.map((s) => s.id));
      expect(sceneIds.has(chapter.startSceneId)).toBe(true);

      for (const scene of chapter.scenes) {
        expect(scene.textEn.trim().length).toBeGreaterThan(10);
        expect(scene.textVi.trim().length).toBeGreaterThan(10);
        expect(scene.choices.length).toBeGreaterThanOrEqual(2);

        // Bảo đảm luôn có ít nhất 1 lựa chọn không khóa điều kiện để không bao giờ kẹt
        const unconditionalCount = scene.choices.filter((c) => !c.condition).length;
        expect(unconditionalCount).toBeGreaterThanOrEqual(1);

        for (const choice of scene.choices) {
          expect(choice.labelEn.trim().length).toBeGreaterThan(0);
          expect(choice.labelVi.trim().length).toBeGreaterThan(0);
          if (choice.nextSceneId !== null) {
            expect(sceneIds.has(choice.nextSceneId)).toBe(true);
          } else {
            expect(choice.completesChapter).toBe(true);
          }
        }
      }
    }

    expect(totalScenes).toBeGreaterThanOrEqual(18);
  });

  it('11. Chương 2 chứa thử thách Idiom Check mở khóa archive_secret_unlocked dẫn vào Mật Thất Cổ Ngữ', () => {
    const ch2 = STORY_CHAPTERS[1];
    const nuanceScene = ch2.scenes.find((s) => s.id === 'ch2_s2')!;
    const idiomChoice = nuanceScene.choices.find((c) => c.tone === 'idiom_check')!;
    expect(idiomChoice).toBeDefined();
    expect(idiomChoice.setFlags?.archive_secret_unlocked).toBe(true);
    expect(idiomChoice.nextSceneId).toBe('ch2_s3_secret');
  });

  it('12. Chương 4 kết thúc kích hoạt Ending hợp lệ trên mọi lựa chọn phán quyết', () => {
    const ch4 = STORY_CHAPTERS[3];
    const finalScene = ch4.scenes.find((s) => s.id === 'ch4_s5')!;
    expect(finalScene.choices).toHaveLength(3);
    for (const choice of finalScene.choices) {
      expect(choice.nextSceneId).toBeNull();
      expect(choice.completesChapter).toBe(true);
      expect(choice.triggersEnding).toBe(true);
    }
  });

  it('13. Mở khóa tuần tự 4 chương và hasNewStoryChapterAvailable báo hiệu đúng', () => {
    const p0 = createInitialStoryProgress();
    expect(isStoryChapterUnlocked(0, p0)).toBe(true);
    expect(isStoryChapterUnlocked(1, p0)).toBe(false);
    expect(hasNewStoryChapterAvailable(p0)).toBe(true);

    const pAll = {
      ...p0,
      completedChapters: STORY_CHAPTERS.map((c) => c.id),
    };
    expect(isStoryChapterUnlocked(3, pAll)).toBe(true);
    expect(hasNewStoryChapterAvailable(pAll)).toBe(false);
  });

  it('14. Đồng bộ đầy đủ khóa i18n VI & EN cho Ngoại Trang và Biên Niên Sử Visual Novel', () => {
    const keys = [
      'town.storyChroniclesTitle',
      'town.storyChroniclesCta',
      'visuals.weapon.greatsword',
      'visuals.weapon.tome',
      'visuals.element.arcane',
      'visuals.rarity.mythic',
      'storyVN.title',
      'storyVN.listenEn',
      'storyVN.tone.idiom_check',
      'storyVN.equipTitle',
    ];
    for (const key of keys) {
      const viText = translate('vi', key);
      const enText = translate('en', key);
      expect(viText).not.toBe(key);
      expect(enText).not.toBe(key);
      expect(viText.length).toBeGreaterThan(1);
      expect(enText.length).toBeGreaterThan(1);
    }
  });
});
