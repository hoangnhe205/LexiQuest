import type { Dispatch, SetStateAction } from 'react';
import { applyBlacksmithDiscount } from '../data/loreDiaries';
import type { GemItem } from '../types/forge';
import type { GearItem, GearSlot, HeroSaveState } from '../types/game';
import { ensureForgeFields } from '../utils/forgeSystem';
import { playClick, playForgeSuccess } from '../utils/sfx8bit';
import { getUpgradeCost } from '../utils/stats';

export interface ApplyLoadoutResult {
  applied: boolean;
  equippedCount: number;
  missingCount: number;
}

interface UseForgeActionsParams {
  hero: HeroSaveState;
  setHero: Dispatch<SetStateAction<HeroSaveState>>;
}

export function useForgeActions({ hero, setHero }: UseForgeActionsParams) {
  const handleEquipItem = (item: GearItem) => {
    playClick();
    setHero((prev) => {
      const hasItem = prev.inventory.some((g) => g.id === item.id);
      return {
        ...prev,
        inventory: hasItem
          ? prev.inventory
          : [...prev.inventory, ensureForgeFields({ ...item })],
        equipped: {
          ...prev.equipped,
          [item.slot]: item.id,
        },
      };
    });
  };

  const handleUpgradeItem = (itemId: string) => {
    setHero((prev) => {
      const target = prev.inventory.find((g) => g.id === itemId);
      if (!target || target.upgradeLevel >= 5) return prev;
      const rawCost = getUpgradeCost(target);
      const goldCost = applyBlacksmithDiscount(rawCost.gold, prev);
      if (prev.gold < goldCost || prev.runeShards < rawCost.shards) return prev;

      playForgeSuccess();
      return {
        ...prev,
        gold: prev.gold - goldCost,
        runeShards: prev.runeShards - rawCost.shards,
        inventory: prev.inventory.map((g) =>
          g.id === itemId ? { ...g, upgradeLevel: g.upgradeLevel + 1 } : g
        ),
      };
    });
  };

  const handleCraftBlueprint = (blueprint: GearItem) => {
    const rawGoldCost = blueprint.craftCostGold ?? 150;
    const shardCost = blueprint.craftCostShards ?? 5;
    setHero((prev) => {
      const goldCost = applyBlacksmithDiscount(rawGoldCost, prev);
      if (prev.gold < goldCost || prev.runeShards < shardCost) return prev;
      if (prev.inventory.some((g) => g.id === blueprint.id)) return prev;

      playForgeSuccess();
      const crafted = ensureForgeFields({ ...blueprint, upgradeLevel: 0 });
      return {
        ...prev,
        gold: prev.gold - goldCost,
        runeShards: prev.runeShards - shardCost,
        inventory: [...prev.inventory, crafted],
        equipped: {
          ...prev.equipped,
          [crafted.slot]: crafted.id,
        },
      };
    });
  };

  const handleSaveGearLoadout = (presetId: string, nameVi: string) => {
    playClick();
    setHero((prev) => ({
      ...prev,
      gearLoadouts: {
        ...(prev.gearLoadouts ?? {}),
        [presetId]: {
          nameVi,
          equipped: { ...prev.equipped },
        },
      },
    }));
  };

  const handleApplyGearLoadout = (presetId: string): ApplyLoadoutResult => {
    const preset = hero.gearLoadouts?.[presetId];
    if (!preset) {
      return { applied: false, equippedCount: 0, missingCount: 0 };
    }

    const slots: GearSlot[] = ['weapon', 'helm', 'armor', 'relic'];
    const inventoryById = new Map(hero.inventory.map((g) => [g.id, g]));
    const validatedEquipped: HeroSaveState['equipped'] = {
      weapon: null,
      helm: null,
      armor: null,
      relic: null,
    };

    let equippedCount = 0;
    let missingCount = 0;

    for (const slot of slots) {
      const savedId = preset.equipped?.[slot] ?? null;
      if (!savedId) {
        validatedEquipped[slot] = null;
        continue;
      }
      const found = inventoryById.get(savedId);
      if (found && found.slot === slot) {
        validatedEquipped[slot] = found.id;
        equippedCount += 1;
      } else {
        validatedEquipped[slot] = null;
        missingCount += 1;
      }
    }

    playForgeSuccess();
    setHero((prev) => ({
      ...prev,
      equipped: validatedEquipped,
    }));

    return { applied: true, equippedCount, missingCount };
  };

  const handleUpdateGearItem = (updatedItem: GearItem) => {
    setHero((prev) => ({
      ...prev,
      inventory: prev.inventory.map((g) =>
        g.id === updatedItem.id ? updatedItem : g
      ),
    }));
  };

  const handleUpdateGems = (nextGems: GemItem[]) => {
    setHero((prev) => ({ ...prev, gems: nextGems }));
  };

  const handleSpendForgeResources = (goldCost: number, shardCost: number) => {
    setHero((prev) => ({
      ...prev,
      gold: Math.max(0, prev.gold - goldCost),
      runeShards: Math.max(0, prev.runeShards - shardCost),
    }));
  };

  return {
    handleEquipItem,
    handleUpgradeItem,
    handleCraftBlueprint,
    handleSaveGearLoadout,
    handleApplyGearLoadout,
    handleUpdateGearItem,
    handleUpdateGems,
    handleSpendForgeResources,
  };
}
