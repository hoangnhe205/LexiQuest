import { describe, expect, it } from 'vitest';
import { INITIAL_HERO_STATE } from '../../data/gameData';
import type { HeroSaveState } from '../../types/game';
import {
  applyCampfireAction,
  applyLabyrinthEventChoice,
  buildLabyrinthEncounter,
  buyMerchantOffer,
  calculateLabyrinthMetaRewards,
  computeLabyrinthModifiers,
  createLabyrinthRun,
  createMerchantOffers,
  generateLabyrinthFloor,
  getEffectiveLabyrinthMaxHp,
  getSelectableNodeIds,
  LABYRINTH_CURSES,
  LABYRINTH_EVENTS,
  LABYRINTH_FULL_CLEAR_REWARD,
  LABYRINTH_POTION_PRICE,
  LABYRINTH_PURIFY_PRICE,
  LABYRINTH_RELICS,
  LABYRINTH_ROWS_PER_FLOOR,
  markLabyrinthNodeCompleted,
} from '../labyrinthSystem';

function createHeroFixture(
  overrides: Partial<HeroSaveState> = {}
): HeroSaveState {
  return {
    ...INITIAL_HERO_STATE,
    level: 5,
    baseMaxHp: 160,
    baseAtk: 35,
    baseDef: 10,
    ...overrides,
  };
}

describe('labyrinthSystem — Kho nội dung & Bộ sinh bản đồ DAG phân nhánh', () => {
  it('có đủ 12 Di Vật, 4 Lời Nguyền và 10 Sự Kiện tiếng Anh với ID duy nhất', () => {
    expect(LABYRINTH_RELICS).toHaveLength(12);
    expect(new Set(LABYRINTH_RELICS.map((r) => r.id)).size).toBe(12);

    expect(LABYRINTH_CURSES).toHaveLength(4);
    expect(new Set(LABYRINTH_CURSES.map((c) => c.id)).size).toBe(4);

    expect(LABYRINTH_EVENTS).toHaveLength(10);
    expect(new Set(LABYRINTH_EVENTS.map((e) => e.id)).size).toBe(10);
    for (const ev of LABYRINTH_EVENTS) {
      expect(ev.storyEn.length).toBeGreaterThan(20);
      expect(ev.hintVi.length).toBeGreaterThan(10);
      expect(ev.choices.length).toBeGreaterThanOrEqual(2);
    }
  });

  it('generateLabyrinthFloor tạo đủ 5 hàng, đúng 1 Boss ở hàng cuối, đủ 4 loại phòng bắt buộc và không có ô cụt / ô cô lập / cạnh cắt chéo', () => {
    const seeds = [42, 1337, 20261210, 987654, 77777];
    const floors: Array<1 | 2 | 3> = [1, 2, 3];

    for (const seed of seeds) {
      for (const floor of floors) {
        const map = generateLabyrinthFloor(floor, seed);
        expect(map.floor).toBe(floor);

        // Kiểm tra đủ 5 hàng (row 0..4)
        const byRow = Array.from({ length: LABYRINTH_ROWS_PER_FLOOR }, (_, r) =>
          map.nodes.filter((n) => n.row === r)
        );
        expect(byRow[0]).toHaveLength(3);
        expect(byRow[0].every((n) => n.type === 'combat')).toBe(true);
        expect(byRow[4]).toHaveLength(1);
        expect(byRow[4][0].type).toBe('boss');
        expect(byRow[4][0].nextNodeIds).toEqual([]);

        // Đảm bảo có ít nhất 1 campfire, 1 event, 1 merchant, 1 elite ở hàng 1..3
        const middleTypes = new Set(
          map.nodes.filter((n) => n.row >= 1 && n.row <= 3).map((n) => n.type)
        );
        expect(middleTypes.has('campfire')).toBe(true);
        expect(middleTypes.has('event')).toBe(true);
        expect(middleTypes.has('merchant')).toBe(true);
        expect(middleTypes.has('elite')).toBe(true);

        // Không đường cụt ở hàng 0..3 & mọi cạnh trỏ đúng hàng kế tiếp
        for (let r = 0; r < LABYRINTH_ROWS_PER_FLOOR - 1; r += 1) {
          const currRow = byRow[r].sort((a, b) => a.col - b.col);
          const nextRow = byRow[r + 1];
          const nextIds = new Set(nextRow.map((n) => n.id));
          const incomingCount = new Map<string, number>();
          for (const n of nextRow) incomingCount.set(n.id, 0);

          for (const node of currRow) {
            expect(node.nextNodeIds.length).toBeGreaterThan(0);
            for (const targetId of node.nextNodeIds) {
              expect(nextIds.has(targetId)).toBe(true);
              incomingCount.set(targetId, (incomingCount.get(targetId) ?? 0) + 1);
            }
          }

          // Mọi ô hàng r + 1 đều đi tới được từ hàng r
          for (const [, count] of incomingCount) {
            expect(count).toBeGreaterThan(0);
          }

          // Không có cạnh cắt chéo giữa 2 ô kề nhau
          for (let i = 0; i < currRow.length - 1; i += 1) {
            const leftTargets = currRow[i].nextNodeIds.map(
              (id) => nextRow.find((n) => n.id === id)!.col
            );
            const rightTargets = currRow[i + 1].nextNodeIds.map(
              (id) => nextRow.find((n) => n.id === id)!.col
            );
            expect(Math.max(...leftTargets)).toBeLessThanOrEqual(
              Math.min(...rightTargets)
            );
          }
        }
      }
    }
  });

  it('getSelectableNodeIds chỉ mở Row 0 lúc bắt đầu và chỉ mở đúng nextNodeIds sau khi thắng ô hiện tại', () => {
    const hero = createHeroFixture();
    const run = createLabyrinthRun(hero, 2026);
    const floor1 = run.floors[1];
    const row0Ids = floor1.nodes.filter((n) => n.row === 0).map((n) => n.id);

    expect(getSelectableNodeIds(run)).toEqual(row0Ids);

    // Khi đang đứng trong ô chưa hoàn thành -> không được chọn ô khác
    const inProgress = {
      ...run,
      currentNodeId: row0Ids[0],
      currentNodeCompleted: false,
    };
    expect(getSelectableNodeIds(inProgress)).toEqual([]);

    // Khi đang chờ chọn Di Vật thưởng -> khóa chọn ô tiếp theo
    const waitingReward = {
      ...markLabyrinthNodeCompleted(run, row0Ids[0]),
      pendingRewardRelicIds: ['relic_ink_blade', 'relic_chrono_pocket'],
    };
    expect(getSelectableNodeIds(waitingReward)).toEqual([]);

    // Sau khi hoàn thành ô đầu tiên -> mở đúng nextNodeIds của ô đó
    const afterWin = markLabyrinthNodeCompleted(run, row0Ids[0]);
    const node0 = floor1.nodes.find((n) => n.id === row0Ids[0])!;
    expect(getSelectableNodeIds(afterWin)).toEqual(node0.nextNodeIds);
  });
});

describe('labyrinthSystem — Lửa Trại (Campfire) & Thương Nhân (Merchant)', () => {
  it('applyCampfireAction("rest") hồi 40% Max HP và không vượt quá Max HP hiệu lực', () => {
    const baseRun = createLabyrinthRun(createHeroFixture(), 1001);
    const maxHp = getEffectiveLabyrinthMaxHp(baseRun);
    const hurtRun = {
      ...baseRun,
      currentHp: Math.floor(maxHp * 0.4),
    };

    const rested = applyCampfireAction(hurtRun, 'rest');
    expect(rested.ok).toBe(true);
    expect(rested.nextRun.currentHp).toBe(
      Math.min(maxHp, hurtRun.currentHp + Math.round(maxHp * 0.4))
    );

    const nearFullRun = { ...baseRun, currentHp: maxHp - 5 };
    const capped = applyCampfireAction(nearFullRun, 'rest');
    expect(capped.ok).toBe(true);
    expect(capped.nextRun.currentHp).toBe(maxHp);
  });

  it('applyCampfireAction("upgrade") nâng cấp Di Vật lên +1 và chặn nâng cấp lần thứ 2', () => {
    const baseRun = createLabyrinthRun(createHeroFixture(), 1002);
    const runWithRelic = {
      ...baseRun,
      relics: [{ id: 'relic_obsidian_plate', upgraded: false }],
    };
    const beforeMaxHp = getEffectiveLabyrinthMaxHp(runWithRelic);

    const upgraded = applyCampfireAction(
      runWithRelic,
      'upgrade',
      'relic_obsidian_plate'
    );
    expect(upgraded.ok).toBe(true);
    expect(upgraded.nextRun.relics[0].upgraded).toBe(true);
    // Giáp Đá Hắc Diện tăng từ +20 lên +40 Max HP khi lên +1
    expect(getEffectiveLabyrinthMaxHp(upgraded.nextRun)).toBe(beforeMaxHp + 20);

    const secondAttempt = applyCampfireAction(
      upgraded.nextRun,
      'upgrade',
      'relic_obsidian_plate'
    );
    expect(secondAttempt.ok).toBe(false);
    expect(secondAttempt.nextRun).toBe(upgraded.nextRun);
  });

  it('applyCampfireAction("purify") gỡ đúng 1 Lời Nguyền và từ chối khi không có Lời Nguyền', () => {
    const baseRun = createLabyrinthRun(createHeroFixture(), 1003);
    const cursedRun = {
      ...baseRun,
      curses: ['curse_heavy_tome', 'curse_rusted_clock'],
    };

    const purified = applyCampfireAction(
      cursedRun,
      'purify',
      'curse_heavy_tome'
    );
    expect(purified.ok).toBe(true);
    expect(purified.nextRun.curses).toEqual(['curse_rusted_clock']);

    const cleanAttempt = applyCampfireAction(baseRun, 'purify');
    expect(cleanAttempt.ok).toBe(false);
  });

  it('buyMerchantOffer trừ đúng Vàng Mê Cung cho Di Vật / Bình Máu / Gỡ Nguyền và từ chối khi thiếu tiền', () => {
    const baseRun = createLabyrinthRun(createHeroFixture(), 2025);
    const offers = createMerchantOffers(baseRun, 2025);
    expect(offers).toHaveLength(5); // 3 Di Vật + Bình Máu + Gỡ Lời Nguyền

    const runInShop = {
      ...baseRun,
      currentHp: 50,
      labyrinthGold: 120,
      curses: ['curse_dull_blade'],
      merchantOffers: offers,
    };

    // Mua Bình Máu (45V)
    const buyPotion = buyMerchantOffer(runInShop, 'offer_potion');
    expect(buyPotion.ok).toBe(true);
    expect(buyPotion.nextRun.labyrinthGold).toBe(120 - LABYRINTH_POTION_PRICE);
    expect(buyPotion.nextRun.currentHp).toBeGreaterThan(50);

    // Mua Gỡ Lời Nguyền (55V -> còn 20V)
    const buyPurify = buyMerchantOffer(buyPotion.nextRun, 'offer_purify');
    expect(buyPurify.ok).toBe(true);
    expect(buyPurify.nextRun.labyrinthGold).toBe(
      120 - LABYRINTH_POTION_PRICE - LABYRINTH_PURIFY_PRICE
    );
    expect(buyPurify.nextRun.curses).toEqual([]);

    // Cố mua Di Vật khi chỉ còn 20V -> bị từ chối & giữ nguyên state
    const firstRelicOffer = offers[0];
    const buyFail = buyMerchantOffer(buyPurify.nextRun, firstRelicOffer.id);
    expect(buyFail.ok).toBe(false);
    expect(buyFail.nextRun).toBe(buyPurify.nextRun);
  });
});

describe('labyrinthSystem — Cộng dồn Modifiers, Sự kiện, Encounter & Meta Rewards', () => {
  it('computeLabyrinthModifiers cộng dồn chính xác Di Vật (thường & +1) và Lời Nguyền', () => {
    const baseRun = createLabyrinthRun(createHeroFixture(), 3030);
    const moddedRun = {
      ...baseRun,
      relics: [
        { id: 'relic_ink_blade', upgraded: true }, // +0.24 ATK
        { id: 'relic_chrono_pocket', upgraded: false }, // +2s Parry/Dodge
        { id: 'relic_obsidian_plate', upgraded: true }, // +0.26 DMG reduction, +40 Max HP
        { id: 'relic_vanguard_buckler', upgraded: false }, // +0.18 start shield
        { id: 'relic_revive_rune', upgraded: true }, // 0.55 revive
      ],
      curses: [
        'curse_heavy_tome', // -12 start HP
        'curse_rusted_clock', // -1.5s Parry/Dodge
        'curse_fragile_ink', // -0.15 DMG reduction (+15% dmg taken)
        'curse_dull_blade', // -0.10 ATK
      ],
      reviveUsed: false,
    };

    const mods = computeLabyrinthModifiers(moddedRun);
    expect(mods.atkPercent).toBeCloseTo(0.24 - 0.1, 4);
    expect(mods.extraParryDodgeSec).toBeCloseTo(2 - 1.5, 2);
    expect(mods.damageReductionPercent).toBeCloseTo(0.26 - 0.15, 4);
    expect(mods.maxHpBonus).toBe(40);
    expect(mods.startShieldPercent).toBeCloseTo(0.18, 4);
    expect(mods.startHpLoss).toBe(12);
    expect(mods.reviveOncePercent).toBeCloseTo(0.55, 4);

    // Sau khi đã dùng Hồi Sinh Cổ Ngữ, reviveOncePercent phải về 0
    const afterRevive = computeLabyrinthModifiers({
      ...moddedRun,
      reviveUsed: true,
    });
    expect(afterRevive.reviveOncePercent).toBe(0);
  });

  it('applyLabyrinthEventChoice xử lý đúng nhận Di Vật, dính Lời Nguyền và chặn khi thiếu Vàng Mê Cung', () => {
    const baseRun = createLabyrinthRun(createHeroFixture(), 4040);

    // Chọn đọc Cổ Thư Phong Ấn -> +1 Di Vật, +1 Lời Nguyền
    const tomeRes = applyLabyrinthEventChoice(
      baseRun,
      'event_cursed_tome',
      'read_tome',
      4040
    );
    expect(tomeRes.ok).toBe(true);
    expect(tomeRes.nextRun.relics).toHaveLength(1);
    expect(tomeRes.nextRun.curses).toHaveLength(1);

    // Không đủ 30V để ném xuống Đài Phun Nước -> từ chối
    const poorRun = { ...baseRun, labyrinthGold: 10 };
    const failCoin = applyLabyrinthEventChoice(
      poorRun,
      'event_whispering_fountain',
      'toss_coin',
      4040
    );
    expect(failCoin.ok).toBe(false);
    expect(failCoin.nextRun).toBe(poorRun);
  });

  it('buildLabyrinthEncounter lấy đúng quái theo tầng CEFR (meadow / clockwork / citadel)', () => {
    const f1Combat = buildLabyrinthEncounter(1, 'combat', 111);
    const f2Elite = buildLabyrinthEncounter(2, 'elite', 222);
    const f3Boss = buildLabyrinthEncounter(3, 'boss', 333);

    expect(f1Combat.chapterId).toBe('meadow');
    expect(f1Combat.kind).toBe('normal');
    expect(f1Combat.id.startsWith('labyrinth_f1_combat_')).toBe(true);

    expect(f2Elite.chapterId).toBe('clockwork');
    expect(f2Elite.kind).toBe('elite');

    expect(f3Boss.chapterId).toBe('citadel');
    expect(f3Boss.kind).toBe('boss');
  });

  it('calculateLabyrinthMetaRewards trao 100% thưởng lớn lần đầu/ngày, 45% lần lặp và thưởng an ủi khi thua', () => {
    const run = {
      ...createLabyrinthRun(createHeroFixture(), 5050),
      floor: 3 as const,
      clearedRoomsCount: 15,
    };

    const firstClear = calculateLabyrinthMetaRewards(
      run,
      true,
      '2026-12-10',
      null
    );
    expect(firstClear.isFullDailyReward).toBe(true);
    expect(firstClear.gold).toBe(LABYRINTH_FULL_CLEAR_REWARD.gold);
    expect(firstClear.runeShards).toBe(LABYRINTH_FULL_CLEAR_REWARD.runeShards);
    expect(firstClear.summonTickets).toBe(
      LABYRINTH_FULL_CLEAR_REWARD.summonTickets
    );

    const repeatClear = calculateLabyrinthMetaRewards(
      run,
      true,
      '2026-12-10',
      '2026-12-10'
    );
    expect(repeatClear.isFullDailyReward).toBe(false);
    expect(repeatClear.gold).toBe(Math.round(250 * 0.45));
    expect(repeatClear.runeShards).toBe(Math.round(12 * 0.45));
    expect(repeatClear.summonTickets).toBe(1);

    const defeated = calculateLabyrinthMetaRewards(
      { ...run, floor: 2, clearedRoomsCount: 6 },
      false,
      '2026-12-10',
      null
    );
    expect(defeated.clearedAll).toBe(false);
    expect(defeated.gold).toBeGreaterThan(0);
    expect(defeated.runeShards).toBeGreaterThan(0);
    expect(defeated.summonTickets).toBe(0);
  });
});
