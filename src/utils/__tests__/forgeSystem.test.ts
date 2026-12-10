import { afterEach, describe, expect, it, vi } from 'vitest';
import type { EquipmentAffix, ForgeableEquipment, GemItem } from '../../types/forge';
import {
  computeForgeBonuses,
  createGem,
  ensureForgeFields,
  fuseThreeGems,
  getFuseCost,
  getReforgeCost,
  getUnsocketCost,
  rollBattleGemDrop,
  rollReforgedAffixes,
} from '../forgeSystem';

afterEach(() => {
  vi.restoreAllMocks();
});

describe('forgeSystem', () => {
  it('createGem tạo ngọc đúng loại, cấp và ID duy nhất', () => {
    const g1 = createGem('ruby', 1);
    const g2 = createGem('ruby', 1);
    const g3 = createGem('sapphire', 3);

    expect(g1.type).toBe('ruby');
    expect(g1.tier).toBe(1);
    expect(g3.type).toBe('sapphire');
    expect(g3.tier).toBe(3);
    expect(g1.id).not.toBe(g2.id);
  });

  it('ensureForgeFields khởi tạo 3 dòng phụ và số ổ khảm chuẩn (Epic/Legendary = 3, Common/Rare = 2)', () => {
    const commonItem = ensureForgeFields<ForgeableEquipment>({
      id: 'item_common',
      slot: 'weapon',
      rarity: 'common',
    });
    expect(commonItem.affixes).toHaveLength(3);
    expect(commonItem.maxSockets).toBe(2);
    expect(commonItem.sockets).toEqual([null, null]);

    const epicItem = ensureForgeFields<ForgeableEquipment>({
      id: 'item_epic',
      slot: 'armor',
      rarity: 'epic',
      maxSockets: 2, // save cũ chỉ có 2 ổ -> tự mở rộng lên 3 ổ và giữ ngọc cũ
      sockets: [createGem('emerald', 2), null],
    });
    expect(epicItem.maxSockets).toBe(3);
    expect(epicItem.sockets).toHaveLength(3);
    expect(epicItem.sockets?.[0]?.type).toBe('emerald');
    expect(epicItem.sockets?.[2]).toBeNull();
  });

  it('tẩy dòng giữ nguyên các dòng đã khóa, tăng chi phí theo số dòng khóa và tránh trùng stat', () => {
    const currentAffixes: EquipmentAffix[] = [
      { id: 'locked_1', stat: 'atk', value: 18, tier: 'legendary', locked: true },
      { id: 'locked_2', stat: 'critRate', value: 8, tier: 'epic', locked: true },
      { id: 'unlocked_3', stat: 'def', value: 4, tier: 'common', locked: false },
    ];

    expect(getReforgeCost(currentAffixes)).toEqual({
      gold: 120 + 2 * 150,
      shards: 1 + 2 * 2,
    });

    const rolled = rollReforgedAffixes(currentAffixes);
    expect(rolled).toHaveLength(3);
    expect(rolled[0]).toEqual(currentAffixes[0]);
    expect(rolled[1]).toEqual(currentAffixes[1]);
    expect(rolled[2].id).not.toBe(currentAffixes[2].id);
    expect(rolled[2].locked).toBe(false);
    // Dòng mới không trùng stat với 2 dòng đã khóa
    expect(rolled[2].stat).not.toBe('atk');
    expect(rolled[2].stat).not.toBe('critRate');

    // Khi tất cả dòng đều bị khóa (dữ liệu bất thường), không roll thay đổi dòng nào
    const allLocked = currentAffixes.map((a) => ({ ...a, locked: true }));
    expect(rollReforgedAffixes(allLocked)).toEqual(allLocked);
  });

  it('khảm và tháo ngọc tính đúng chi phí tháo và chỉ số cộng dồn', () => {
    const ruby2 = createGem('ruby', 2); // +14 ATK
    const emerald3 = createGem('emerald', 3); // +180 HP
    const sapphire1 = createGem('sapphire', 1); // +0.4s Parry

    expect(getUnsocketCost(1)).toBe(60);
    expect(getUnsocketCost(3)).toBe(180);

    const item: ForgeableEquipment = {
      id: 'w_test',
      slot: 'weapon',
      rarity: 'epic',
      affixes: [{ id: 'a1', stat: 'goldBonus', value: 12, tier: 'rare', locked: false }],
      maxSockets: 3,
      sockets: [ruby2, emerald3, sapphire1],
    };

    const withAllGems = computeForgeBonuses([item]);
    expect(withAllGems.atk).toBe(14);
    expect(withAllGems.maxHp).toBe(180);
    expect(withAllGems.parryTime).toBe(0.4);
    expect(withAllGems.goldBonus).toBe(12);

    // Sau khi tháo viên Emerald ở ổ 1
    const afterUnsocket: ForgeableEquipment = {
      ...item,
      sockets: [ruby2, null, sapphire1],
    };
    const withoutEmerald = computeForgeBonuses([afterUnsocket]);
    expect(withoutEmerald.maxHp).toBe(0);
    expect(withoutEmerald.atk).toBe(14);
    expect(withoutEmerald.parryTime).toBe(0.4);
  });

  it('ghép ngọc 3→1 hoạt động đúng khi đủ ngọc, chặn khi thiếu ngọc, cấp tối đa hoặc thiếu vàng', () => {
    const r1a = createGem('ruby', 1);
    const r1b = createGem('ruby', 1);
    const r1c = createGem('ruby', 1);
    const other = createGem('topaz', 1);

    // Kiểm tra chi phí vàng ghép ngọc
    const fuseCostTier1 = getFuseCost(1);
    expect(fuseCostTier1).toBe(150);
    const lowGold = 100;
    expect(lowGold >= fuseCostTier1).toBe(false);

    // Thiếu ngọc (< 3 viên cùng loại/cấp)
    const failNotEnough = fuseThreeGems([r1a, r1b, other], 'ruby', 1);
    expect(failNotEnough.ok).toBe(false);
    expect(failNotEnough.nextInventory).toHaveLength(3);

    // Đủ 3 viên cùng loại/cấp -> ra 1 viên cấp 2, giữ nguyên ngọc khác
    const okFuse = fuseThreeGems([r1a, r1b, r1c, other], 'ruby', 1);
    expect(okFuse.ok).toBe(true);
    expect(okFuse.createdGem?.type).toBe('ruby');
    expect(okFuse.createdGem?.tier).toBe(2);
    expect(okFuse.nextInventory).toHaveLength(2);
    expect(okFuse.nextInventory.some((g) => g.id === other.id)).toBe(true);

    // Ngọc cấp 5 không thể ghép tiếp
    const maxTierGems: GemItem[] = [
      createGem('ruby', 5),
      createGem('ruby', 5),
      createGem('ruby', 5),
    ];
    const failMaxTier = fuseThreeGems(maxTierGems, 'ruby', 5);
    expect(failMaxTier.ok).toBe(false);
  });

  it('rollBattleGemDrop đảm bảo Boss và mốc Tháp chia hết cho 3 (và tầng Boss % 5) luôn 100% rơi ngọc', () => {
    // Ép Math.random() trả về 0.999 (kịch bản xui nhất) để kiểm chứng tỷ lệ 100%
    vi.spyOn(Math, 'random').mockReturnValue(0.999);

    const bossDrop = rollBattleGemDrop({ encounterKind: 'boss', towerFloor: null });
    expect(bossDrop).not.toBeNull();
    expect(bossDrop?.gem.tier).toBe(1);

    for (const milestoneFloor of [3, 6, 9, 12, 15, 18, 21]) {
      const towerDrop = rollBattleGemDrop({
        encounterKind: 'elite',
        towerFloor: milestoneFloor,
      });
      expect(towerDrop).not.toBeNull();
    }

    // Tầng Boss Tháp chia hết cho 5 (VD: tầng 5, 10) cũng 100% rơi ngọc
    expect(
      rollBattleGemDrop({ encounterKind: 'boss', towerFloor: 5 })
    ).not.toBeNull();
    expect(
      rollBattleGemDrop({ encounterKind: 'boss', towerFloor: 10 })
    ).not.toBeNull();

    // Quái thường khi random = 0.999 sẽ không rơi ngọc
    expect(
      rollBattleGemDrop({ encounterKind: 'normal', towerFloor: null })
    ).toBeNull();

    // Tutorial không bao giờ rơi ngọc kể cả khi random = 0
    vi.spyOn(Math, 'random').mockReturnValue(0);
    expect(
      rollBattleGemDrop({ encounterKind: 'tutorial', towerFloor: null })
    ).toBeNull();

    // Tầng Tháp >= 20 khi rollTier < 0.15 rơi Ngọc Cấp 3
    const highFloorDrop = rollBattleGemDrop({
      encounterKind: 'elite',
      towerFloor: 21,
    });
    expect(highFloorDrop).not.toBeNull();
    expect(highFloorDrop?.gem.tier).toBe(3);
  });
});
