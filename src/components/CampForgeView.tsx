import React, { Suspense, lazy, useEffect, useMemo, useRef, useState } from 'react';
import { useVirtualizer } from '@tanstack/react-virtual';
import { computeNextGridIndex } from '../utils/virtualGridFocus';
import {
  Anvil,
  Bookmark,
  Check,
  Coins,
  Flame,
  Gem,
  GitBranch,
  Hammer,
  Layers,
  Lock,
  RotateCcw,
  Save,
  Shield,
  Sparkles,
  Swords,
  Zap,
} from 'lucide-react';
import { ARTWORK, GEAR_CATALOG } from '../data/gameData';
import {
  applyBlacksmithDiscount,
  BLACKSMITH_DISCOUNT_RATE,
  hasBlacksmithVoiceDiscount,
} from '../data/loreDiaries';
import type {
  GearItem,
  GearSlot,
  HeroSaveState,
  LegacyHeroClassId,
} from '../types/game';
import {
  canUnlockSkill,
  computeEquipStatDelta,
  computeHeroStats,
  getAvailableSkillPoints,
  getGearStats,
  getSpentSkillPoints,
  getTotalSkillPoints,
  getUpgradeCost,
  HERO_CLASSES,
  SKILL_TREE,
} from '../utils/stats';
import {
  computeActiveSetBonuses,
  getHeroClassSpec,
  resolveItemSetId,
  TACTICAL_SET_DEFINITIONS,
  toLegacyHeroClassId,
  type TacticalSetId,
} from '../utils/tacticalBuild';
import { playClick } from '../utils/sfx8bit';
import { GearPixelIcon, PixelImage } from './PixelSprites';
import { AFFIX_META, GEM_META, type GemItem } from '../types/forge';
import { ForgePanel } from './ForgePanel';
import { getItemAffix, type AffixOverrideStore } from '../utils/mechanicalAffixes';
import { getWeaponTypeElementLabelVi } from '../utils/weaponVfxCatalog';
import { HeroEquipmentPreviewCanvas } from './HeroEquipmentPreviewCanvas';

const WeaponVfxPreview = lazy(() => import('./WeaponVfxPreview'));

interface CampForgeViewProps {
  hero: HeroSaveState;
  onEquip: (item: GearItem) => void;
  onUpgrade: (itemId: string) => void;
  onCraft: (blueprint: GearItem) => void;
  onUnlockSkill: (skillId: string) => void;
  onResetSkills: () => void;
  onSaveLoadout: (presetId: string, nameVi: string) => void;
  onApplyLoadout: (
    presetId: string
  ) => { applied: boolean; equippedCount: number; missingCount: number };
  onUpdateGearItem: (updated: GearItem) => void;
  onUpdateGems: (nextGems: GemItem[]) => void;
  onSpendForgeResources: (goldCost: number, shardCost: number) => void;
  affixOverrides?: AffixOverrideStore;
  onAffixOverridesChange?: (nextStore: AffixOverrideStore) => void;
}

const DEFAULT_LOADOUT_PRESETS = [
  {
    id: 'boss',
    nameVi: 'Đánh Boss',
    hintVi: 'Tối ưu sát thương & chí mạng',
    accentBorder: 'border-rose-500/60',
    accentText: 'text-rose-300',
    icon: 'boss' as const,
  },
  {
    id: 'farm',
    nameVi: 'Farm Vàng',
    hintVi: 'Ưu tiên thưởng Vàng & EXP',
    accentBorder: 'border-amber-500/60',
    accentText: 'text-amber-300',
    icon: 'farm' as const,
  },
  {
    id: 'tower',
    nameVi: 'Leo Tháp',
    hintVi: 'Ưu tiên sinh tồn & Parry/Né',
    accentBorder: 'border-sky-500/60',
    accentText: 'text-sky-300',
    icon: 'tower' as const,
  },
] as const;

const GEAR_SLOTS: GearSlot[] = ['weapon', 'helm', 'armor', 'relic'];

const SLOT_LABELS: Record<GearSlot, string> = {
  weapon: 'Vũ khí (Viết)',
  helm: 'Mũ / Kính (Nghe)',
  armor: 'Áo giáp (Đọc)',
  relic: 'Thánh vật (Hỗ trợ)',
};

const RARITY_LABELS: Record<GearItem['rarity'], { text: string; color: string }> = {
  common: { text: 'Sơ Cấp', color: 'text-slate-300' },
  basic: { text: 'Sơ Cấp', color: 'text-slate-300' },
  intermediate: { text: 'Trung Cấp', color: 'text-emerald-400' },
  rare: { text: 'Cao Cấp', color: 'text-sky-400' },
  advanced: { text: 'Cao Cấp', color: 'text-sky-400' },
  epic: { text: 'Sử Thi', color: 'text-purple-400' },
  legendary: { text: 'Huyền Thoại', color: 'text-amber-300' },
};

const BRANCH_ORDER: LegacyHeroClassId[] = ['reflex_blade', 'wordweaver', 'lore_scholar'];

const FOCUS_RING =
  'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-400';

function formatScaledStats(scaled: { atk: number; hp: number; def: number }): string[] {
  const parts: string[] = [];
  if (scaled.atk > 0) parts.push(`+${scaled.atk} ATK`);
  if (scaled.hp > 0) parts.push(`+${scaled.hp} HP`);
  if (scaled.def > 0) parts.push(`+${scaled.def} DEF`);
  return parts;
}

function formatDeltaText(value: number, label: string): string {
  if (value > 0) return `+${value} ${label}`;
  if (value < 0) return `${value} ${label}`;
  return `0 ${label}`;
}

export const CampForgeView: React.FC<CampForgeViewProps> = ({
  hero,
  onEquip,
  onUpgrade,
  onCraft,
  onUnlockSkill,
  onResetSkills,
  onSaveLoadout,
  onApplyLoadout,
  onUpdateGearItem,
  onUpdateGems,
  onSpendForgeResources,
  affixOverrides,
  onAffixOverridesChange,
}) => {
  const [activeTab, setActiveTab] = useState<'gear' | 'reforge' | 'skills'>('gear');
  const [slotFilter, setSlotFilter] = useState<'all' | GearSlot>('all');
  const [previewWeapon, setPreviewWeapon] = useState<GearItem | null>(null);
  const [feedbackMsg, setFeedbackMsg] = useState<string | null>(null);
  const feedbackTimerRef = useRef<number | null>(null);
  const invScrollRef = useRef<HTMLDivElement | null>(null);
  const invItemRefs = useRef<Map<number, HTMLDivElement | null>>(new Map());
  const [focusedInvIndex, setFocusedInvIndex] = useState(0);

  const stats = useMemo(() => computeHeroStats(hero), [hero]);
  const tacticalClass = useMemo(
    () => getHeroClassSpec(hero.heroClass),
    [hero.heroClass]
  );
  const tacticalSets = useMemo(() => computeActiveSetBonuses(hero), [hero]);
  const effectiveMaxHp = Math.round(
    stats.maxHp * (1 + tacticalSets.totals.hpPercent)
  );
  const effectiveAtk = Math.round(
    stats.atk * (1 + tacticalSets.totals.atkPercent)
  );
  const equippedSetGroups = useMemo(() => {
    const order: TacticalSetId[] = ['scholar', 'clockwork', 'obsidian', 'mythic'];
    return order
      .filter((id) => tacticalSets.counts[id] > 0)
      .map((id) => ({
        def: TACTICAL_SET_DEFINITIONS[id],
        equippedCount: tacticalSets.counts[id],
      }));
  }, [tacticalSets]);
  const equippedIds = useMemo(
    () => Object.values(hero.equipped).filter((id): id is string => Boolean(id)),
    [hero.equipped]
  );
  const availableSkillPoints = getAvailableSkillPoints(hero);
  const spentSkillPoints = getSpentSkillPoints(hero);
  const totalSkillPoints = getTotalSkillPoints(hero);
  const gemCount = hero.gems?.length ?? 0;
  const hasBlacksmithDiscount = hasBlacksmithVoiceDiscount(hero);

  const inventoryById = useMemo(
    () => new Map(hero.inventory.map((item) => [item.id, item])),
    [hero.inventory]
  );

  const filteredInventory = useMemo(
    () =>
      hero.inventory.filter(
        (item) => slotFilter === 'all' || item.slot === slotFilter
      ),
    [hero.inventory, slotFilter]
  );

  const inventoryVirtualizer = useVirtualizer({
    count: filteredInventory.length,
    getScrollElement: () => invScrollRef.current,
    estimateSize: () => 162,
    overscan: 3,
  });
  const virtualInvRows = inventoryVirtualizer.getVirtualItems();

  useEffect(() => {
    setFocusedInvIndex((prev) =>
      filteredInventory.length === 0 ? 0 : Math.min(prev, filteredInventory.length - 1)
    );
  }, [filteredInventory.length]);

  const craftableBlueprints = GEAR_CATALOG.filter(
    (g) =>
      g.craftCostGold !== undefined &&
      !hero.inventory.some((owned) => owned.id === g.id)
  );

  const notify = (msg: string) => {
    setFeedbackMsg(msg);
    if (feedbackTimerRef.current !== null) {
      window.clearTimeout(feedbackTimerRef.current);
    }
    feedbackTimerRef.current = window.setTimeout(() => {
      setFeedbackMsg(null);
      feedbackTimerRef.current = null;
    }, 2600);
  };

  return (
    <div className="max-w-7xl mx-auto px-3 sm:px-6 pt-4 sm:pt-6 pb-20 sm:pb-8 space-y-5 sm:space-y-6">
      {/* Page Header & Resource HUD */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div className="space-y-1.5 min-w-0">
          <h1 className="font-pixel text-lg sm:text-2xl text-white leading-snug">
            Trang Bị, Lò Rèn & Kỹ Năng
          </h1>
          <p className="text-xs sm:text-sm text-slate-300 leading-relaxed max-w-2xl">
            Mặc đủ 2 hoặc 4 món cùng bộ để kích hoạt Set Bonus, tẩy dòng & khảm ngọc cường hóa, và cộng điểm vào Cây Kỹ Năng.
          </p>
          {hasBlacksmithDiscount && (
            <div className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-amber-950/70 border border-amber-400/70 text-amber-300 text-[11px] sm:text-xs font-semibold">
              <Hammer className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>
                Giọng Nói Ông Thợ Rèn Borin: Đang giảm 15% chi phí Vàng tại Lò Rèn!
              </span>
            </div>
          )}
        </div>

        <div className="grid grid-cols-3 sm:flex sm:flex-wrap items-center gap-2 text-xs sm:text-sm font-mono-num shrink-0">
          <div className="flex items-center justify-center sm:justify-start gap-1.5 bg-[#1c2236] border-2 border-[#343e5c] px-2.5 py-2 text-amber-300 font-bold whitespace-nowrap">
            <Coins className="w-4 h-4 text-amber-400 shrink-0" aria-hidden="true" />
            <span>{hero.gold.toLocaleString()}V</span>
          </div>
          <div className="flex items-center justify-center sm:justify-start gap-1.5 bg-[#1c2236] border-2 border-[#343e5c] px-2.5 py-2 text-sky-300 font-bold whitespace-nowrap">
            <Sparkles className="w-4 h-4 text-sky-400 shrink-0" aria-hidden="true" />
            <span>{hero.runeShards} Mảnh</span>
          </div>
          <div className="flex items-center justify-center sm:justify-start gap-1.5 bg-[#1c2236] border-2 border-[#343e5c] px-2.5 py-2 text-cyan-300 font-bold whitespace-nowrap">
            <Gem className="w-4 h-4 text-cyan-400 shrink-0" aria-hidden="true" />
            <span>{gemCount} Ngọc</span>
          </div>
        </div>
      </div>

      {/* Main View Switcher */}
      <div
        role="tablist"
        aria-label="Khu vực Trại & Lò Rèn"
        className="grid grid-cols-3 sm:flex sm:flex-wrap items-stretch gap-2 border-b-2 border-[#343e5c] pb-3.5"
      >
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'gear'}
          onClick={() => {
            playClick();
            setActiveTab('gear');
          }}
          className={`pixel-btn min-h-[48px] sm:min-h-[42px] px-2 sm:px-4 py-2 text-[11px] sm:text-sm font-bold flex flex-col sm:flex-row items-center justify-center gap-1 sm:gap-2 cursor-pointer touch-manipulation ${FOCUS_RING} ${
            activeTab === 'gear'
              ? 'bg-amber-500 text-[#121624]'
              : 'bg-[#1c2236] border-[#343e5c] text-slate-200 hover:text-white'
          }`}
        >
          <Anvil className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span className="sm:hidden leading-tight">Trang Bị</span>
          <span className="hidden sm:inline whitespace-nowrap">Trang Bị & Lò Rèn</span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'reforge'}
          onClick={() => {
            playClick();
            setActiveTab('reforge');
          }}
          className={`pixel-btn min-h-[48px] sm:min-h-[42px] px-2 sm:px-4 py-2 text-[11px] sm:text-sm font-bold flex flex-col sm:flex-row items-center justify-center gap-1 sm:gap-2 cursor-pointer touch-manipulation ${FOCUS_RING} ${
            activeTab === 'reforge'
              ? 'bg-cyan-500 text-[#121624]'
              : 'bg-[#1c2236] border-[#343e5c] text-slate-200 hover:text-white'
          }`}
        >
          <div className="flex items-center gap-1.5">
            <Sparkles className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span className="hidden sm:inline whitespace-nowrap">
              Tẩy Dòng & Khảm Ngọc
            </span>
            {gemCount > 0 && (
              <span
                className={`px-1.5 py-0.5 text-[10px] sm:text-[11px] font-mono-num shrink-0 ${
                  activeTab === 'reforge'
                    ? 'bg-[#121624]/20 text-[#121624]'
                    : 'bg-cyan-950 text-cyan-300 border border-cyan-400/50'
                }`}
              >
                {gemCount}
              </span>
            )}
          </div>
          <span className="sm:hidden leading-tight">Tẩy & Ngọc</span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'skills'}
          onClick={() => {
            playClick();
            setActiveTab('skills');
          }}
          className={`pixel-btn min-h-[48px] sm:min-h-[42px] px-2 sm:px-4 py-2 text-[11px] sm:text-sm font-bold flex flex-col sm:flex-row items-center justify-center gap-1 sm:gap-2 cursor-pointer touch-manipulation ${FOCUS_RING} ${
            activeTab === 'skills'
              ? 'bg-emerald-500 text-[#121624]'
              : 'bg-[#1c2236] border-[#343e5c] text-slate-200 hover:text-white'
          }`}
        >
          <div className="flex items-center gap-1.5">
            <GitBranch className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span className="hidden sm:inline whitespace-nowrap">
              Cây Kỹ Năng 3 Nhánh
            </span>
            {availableSkillPoints > 0 && (
              <span className="px-1.5 py-0.5 text-[10px] sm:text-[11px] font-mono-num bg-rose-500 text-white shrink-0">
                +{availableSkillPoints}
              </span>
            )}
          </div>
          <span className="sm:hidden leading-tight">Kỹ Năng</span>
        </button>
      </div>

      {feedbackMsg && (
        <div
          role="status"
          aria-live="polite"
          className="p-3.5 bg-emerald-950/60 border-2 border-emerald-500/60 text-emerald-100 text-xs sm:text-sm font-medium"
        >
          {feedbackMsg}
        </div>
      )}

      {/* Keep ForgePanel mounted so pending affix rolls are never lost across tab switches */}
      <div className={activeTab === 'reforge' ? '' : 'hidden'}>
        <ForgePanel
          equipments={hero.inventory}
          equippedIds={equippedIds}
          gems={hero.gems ?? []}
          gold={hero.gold}
          shards={hero.runeShards}
          goldDiscountRate={hasBlacksmithDiscount ? BLACKSMITH_DISCOUNT_RATE : 0}
          onUpdateEquipment={onUpdateGearItem}
          onUpdateGems={onUpdateGems}
          onSpendResources={onSpendForgeResources}
          affixOverrides={affixOverrides}
          onAffixOverridesChange={onAffixOverridesChange}
        />
      </div>

      {activeTab === 'reforge' ? null : activeTab === 'skills' ? (
        <section className="space-y-5">
          <div className="pixel-panel p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1.5 min-w-0">
              <div className="font-pixel text-sm sm:text-base text-white flex flex-wrap items-center gap-x-2 gap-y-1">
                <span>
                  Điểm Kỹ Năng khả dụng:{' '}
                  <span className="text-emerald-400 font-mono-num">
                    {availableSkillPoints}
                  </span>
                </span>
                <span className="text-xs text-slate-400 font-sans font-normal">
                  (Đã dùng {spentSkillPoints}/{totalSkillPoints} · Lên cấp +1 điểm)
                </span>
              </div>
              <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                Bạn có thể cộng điểm tự do vào cả 3 nhánh để lai tạo lối chơi. Cần ít nhất 1 bậc ở tầng trên để mở tầng dưới.
              </p>
            </div>

            <button
              type="button"
              disabled={spentSkillPoints === 0}
              onClick={() => {
                onResetSkills();
                notify('Đã hoàn lại toàn bộ điểm kỹ năng miễn phí!');
              }}
              className={`pixel-btn w-full sm:w-auto min-h-[44px] inline-flex items-center justify-center gap-1.5 px-4 py-2.5 bg-[#262e47] hover:bg-[#323d5e] border-[#4b5b87] text-slate-100 text-xs font-bold shrink-0 cursor-pointer touch-manipulation disabled:opacity-40 disabled:cursor-not-allowed ${FOCUS_RING}`}
            >
              <RotateCcw className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>Tẩy điểm miễn phí</span>
            </button>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 sm:gap-5">
            {BRANCH_ORDER.map((branchId) => {
              const cls = HERO_CLASSES[branchId];
              const isSelectedClass = toLegacyHeroClassId(hero.heroClass) === branchId;
              const nodes = SKILL_TREE.filter((s) => s.branch === branchId).sort(
                (a, b) => a.tier - b.tier
              );

              return (
                <div
                  key={branchId}
                  className="pixel-panel p-4 sm:p-5 space-y-4 flex flex-col"
                  style={{
                    borderColor: isSelectedClass ? cls.accentColor : undefined,
                  }}
                >
                  <div className="border-b-2 border-[#343e5c] pb-3 space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <h2
                        className="font-pixel text-sm sm:text-base"
                        style={{ color: cls.accentColor }}
                      >
                        {cls.nameVi}
                      </h2>
                      {isSelectedClass && (
                        <span className="text-[11px] font-semibold px-2 py-0.5 bg-[#121624] border border-amber-400/60 text-amber-300 whitespace-nowrap">
                          Hệ phái chính
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-slate-400">{cls.titleEn}</p>
                  </div>

                  <div className="space-y-3 flex-1">
                    {nodes.map((node) => {
                      const rank = hero.unlockedSkills?.[node.id] ?? 0;
                      const isMaxed = rank >= node.maxRank;
                      const unlockable = canUnlockSkill(hero, node.id);
                      const reqMet =
                        !node.requiresId ||
                        (hero.unlockedSkills?.[node.requiresId] ?? 0) >= 1;

                      return (
                        <div
                          key={node.id}
                          className={`p-3.5 bg-[#121624] border-2 space-y-3 transition-colors ${
                            isMaxed
                              ? 'border-emerald-400/80'
                              : rank > 0
                                ? 'border-amber-400/70'
                                : reqMet
                                  ? 'border-[#343e5c]'
                                  : 'border-[#232b44] opacity-70'
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <div className="text-[11px] font-mono-num text-slate-400">
                                Tầng {node.tier}
                              </div>
                              <div className="font-semibold text-sm text-white">
                                {node.nameVi}
                              </div>
                            </div>
                            <span
                              className={`text-xs font-mono-num font-bold px-2 py-0.5 border shrink-0 ${
                                isMaxed
                                  ? 'bg-emerald-950/70 border-emerald-400/70 text-emerald-300'
                                  : 'bg-[#1c2236] border-[#343e5c] text-amber-300'
                              }`}
                            >
                              {rank}/{node.maxRank}
                            </span>
                          </div>

                          <p className="text-xs text-slate-300 leading-relaxed">
                            {node.descriptionVi}
                          </p>

                          <button
                            type="button"
                            disabled={!unlockable}
                            onClick={() => {
                              onUnlockSkill(node.id);
                              notify(
                                `Đã nâng cấp kỹ năng: ${node.nameVi} (${rank + 1}/${node.maxRank})`
                              );
                            }}
                            className={`pixel-btn w-full min-h-[42px] py-2 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer touch-manipulation disabled:cursor-not-allowed ${FOCUS_RING} ${
                              isMaxed
                                ? 'bg-emerald-950/60 border-emerald-500/50 text-emerald-300'
                                : unlockable
                                  ? 'bg-amber-500 hover:bg-amber-400 text-[#121624]'
                                  : 'bg-[#1c2236] border-[#2c3654] text-slate-400'
                            }`}
                          >
                            {isMaxed ? (
                              <>
                                <Check className="w-3.5 h-3.5" aria-hidden="true" />
                                <span>Đã tối đa</span>
                              </>
                            ) : !reqMet ? (
                              <>
                                <Lock className="w-3.5 h-3.5" aria-hidden="true" />
                                <span>Cần nâng Tầng {node.tier - 1}</span>
                              </>
                            ) : availableSkillPoints <= 0 ? (
                              <span>Hết điểm kỹ năng</span>
                            ) : (
                              <span>Nâng bậc (+1)</span>
                            )}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      ) : (
        <div className="space-y-5 sm:space-y-6">
          {/* 3 Loadout Presets Bar */}
          <section className="pixel-panel p-3.5 sm:p-5 space-y-3.5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1.5">
              <div className="flex items-center gap-2">
                <Bookmark
                  className="w-4 h-4 text-amber-400 shrink-0"
                  aria-hidden="true"
                />
                <h2 className="font-pixel text-xs sm:text-sm text-white">
                  Bộ Lưu Cấu Hình (3 Loadout Presets)
                </h2>
              </div>
              <p className="text-[11px] sm:text-xs text-slate-400">
                Lưu bộ trang bị đang mặc để chuyển nhanh 1 chạm trước khi vào trận.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {DEFAULT_LOADOUT_PRESETS.map((preset) => {
                const saved = hero.gearLoadouts?.[preset.id];
                const resolvedItems = saved
                  ? GEAR_SLOTS.map((slot) => {
                      const id = saved.equipped?.[slot];
                      if (!id) return null;
                      const found = inventoryById.get(id);
                      return found && found.slot === slot ? found : null;
                    })
                  : [];
                const validCount = resolvedItems.filter(Boolean).length;
                const savedIdCount = saved
                  ? GEAR_SLOTS.filter((slot) => Boolean(saved.equipped?.[slot])).length
                  : 0;
                const hasMissingItems = savedIdCount > validCount;

                const isCurrentlyActive =
                  Boolean(saved) &&
                  GEAR_SLOTS.every((slot) => {
                    const savedId = saved?.equipped?.[slot] ?? null;
                    const validId =
                      savedId && inventoryById.get(savedId)?.slot === slot
                        ? savedId
                        : null;
                    return (hero.equipped[slot] ?? null) === validId;
                  });

                return (
                  <div
                    key={preset.id}
                    className={`bg-[#121624] border-2 p-3 flex flex-col justify-between gap-3 ${
                      isCurrentlyActive
                        ? 'border-emerald-400/80 shadow-[inset_0_0_18px_rgba(16,185,129,0.08)]'
                        : saved
                          ? preset.accentBorder
                          : 'border-[#343e5c]'
                    }`}
                  >
                    <div className="space-y-1.5 min-w-0">
                      <div className="flex items-center justify-between gap-2">
                        <div
                          className={`flex items-center gap-1.5 font-pixel text-xs sm:text-sm min-w-0 ${preset.accentText}`}
                        >
                          {preset.icon === 'boss' ? (
                            <Swords className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                          ) : preset.icon === 'farm' ? (
                            <Coins className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                          ) : (
                            <Flame className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                          )}
                          <span className="truncate">
                            {saved?.nameVi ?? preset.nameVi}
                          </span>
                        </div>

                        {isCurrentlyActive ? (
                          <span className="px-1.5 py-0.5 text-[10px] font-bold bg-emerald-950/80 border border-emerald-400/70 text-emerald-300 whitespace-nowrap shrink-0">
                            Đang mặc
                          </span>
                        ) : saved ? (
                          <span className="px-1.5 py-0.5 text-[10px] font-mono-num font-bold bg-[#1c2236] border border-[#343e5c] text-slate-200 whitespace-nowrap shrink-0">
                            {validCount}/4 món
                          </span>
                        ) : (
                          <span className="px-1.5 py-0.5 text-[10px] font-semibold bg-[#1c2236] border border-[#2c3654] text-slate-400 whitespace-nowrap shrink-0">
                            Trống
                          </span>
                        )}
                      </div>

                      {saved ? (
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-1">
                            {GEAR_SLOTS.map((slot, idx) => {
                              const found = resolvedItems[idx];
                              return (
                                <span
                                  key={slot}
                                  className={`px-1.5 py-0.5 text-[10px] border truncate max-w-full ${
                                    found
                                      ? 'bg-[#1c2236] border-[#343e5c] text-slate-200'
                                      : 'bg-[#171d2f] border-[#252d46] text-slate-500'
                                  }`}
                                >
                                  {found ? found.nameVi : 'Trống'}
                                </span>
                              );
                            })}
                          </div>
                          {hasMissingItems && (
                            <div className="text-[10px] text-amber-300">
                              * Một số món đã rời hành trang sẽ tự bỏ qua khi mặc.
                            </div>
                          )}
                        </div>
                      ) : (
                        <p className="text-[11px] text-slate-400 leading-relaxed">
                          {preset.hintVi}. Bấm &ldquo;Lưu bộ&rdquo; để ghi nhớ 4 ô đồ đang mặc.
                        </p>
                      )}
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          onSaveLoadout(preset.id, preset.nameVi);
                          notify(`Đã lưu trang bị đang mặc vào bộ "${preset.nameVi}"!`);
                        }}
                        className={`pixel-btn min-h-[42px] sm:min-h-[36px] px-2 py-2 bg-[#262e47] hover:bg-[#323d5e] border-[#4b5b87] text-slate-100 text-[11px] sm:text-xs font-bold inline-flex items-center justify-center gap-1 cursor-pointer touch-manipulation whitespace-nowrap ${FOCUS_RING}`}
                      >
                        <Save className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                        <span>Lưu bộ</span>
                      </button>

                      <button
                        type="button"
                        disabled={!saved}
                        onClick={() => {
                          const res = onApplyLoadout(preset.id);
                          if (!res.applied) return;
                          notify(
                            res.missingCount > 0
                              ? `Đã mặc bộ "${preset.nameVi}" (${res.equippedCount} món, bỏ qua ${res.missingCount} món không còn trong kho).`
                              : `Đã chuyển nhanh sang bộ "${preset.nameVi}" (${res.equippedCount} món)!`
                          );
                        }}
                        className={`pixel-btn min-h-[42px] sm:min-h-[36px] px-2 py-2 text-[11px] sm:text-xs font-bold inline-flex items-center justify-center gap-1 cursor-pointer touch-manipulation whitespace-nowrap disabled:opacity-40 disabled:cursor-not-allowed ${FOCUS_RING} ${
                          isCurrentlyActive
                            ? 'bg-emerald-950/70 border-emerald-500/60 text-emerald-300'
                            : 'bg-amber-500 hover:bg-amber-400 text-[#121624]'
                        }`}
                      >
                        <Zap className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                        <span>Mặc nhanh</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 sm:gap-6 items-start">
          {/* Left Column: Hero Loadout, Set Bonus & Active Learning Perks */}
          <aside className="lg:col-span-5 pixel-panel p-4 sm:p-5 space-y-5">
            {/* Hero Summary Header */}
            <div className="flex items-start gap-3.5 sm:gap-4">
              <HeroEquipmentPreviewCanvas hero={hero} size={120} showMeta />
              <div className="space-y-2 min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <div className="font-pixel text-sm sm:text-base text-white truncate">
                    Hiệp Sĩ · Cấp {hero.level}
                  </div>
                  {hero.storyProgress?.equippedTitle && (
                    <span className="px-2 py-0.5 text-[10px] font-pixel bg-amber-950/75 border border-amber-400/80 text-amber-200 whitespace-nowrap">
                      ✦ {hero.storyProgress.equippedTitle}
                    </span>
                  )}
                  <span
                    className="px-2 py-0.5 text-[11px] font-bold bg-[#121624] border whitespace-nowrap"
                    style={{
                      color: tacticalClass.accentColor,
                      borderColor: tacticalClass.accentColor,
                    }}
                  >
                    {tacticalClass.icon} {tacticalClass.nameVi}
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-1.5 text-[11px] sm:text-xs font-mono-num">
                  <span className="bg-[#121624] border border-[#343e5c] px-2 py-1 text-emerald-400 font-bold flex items-center justify-center gap-1 whitespace-nowrap">
                    <Shield className="w-3 h-3 shrink-0" aria-hidden="true" />
                    {effectiveMaxHp}
                  </span>
                  <span className="bg-[#121624] border border-[#343e5c] px-2 py-1 text-rose-400 font-bold flex items-center justify-center gap-1 whitespace-nowrap">
                    <Swords className="w-3 h-3 shrink-0" aria-hidden="true" />
                    {effectiveAtk}
                  </span>
                  <span className="bg-[#121624] border border-[#343e5c] px-2 py-1 text-sky-400 font-bold text-center whitespace-nowrap">
                    DEF {stats.def}
                  </span>
                </div>
                {tacticalSets.activeTiers.length > 0 && (
                  <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                    {tacticalSets.activeTiers.map((tier) => (
                      <span
                        key={`${tier.setId}-${tier.piecesRequired}`}
                        title={tier.labelVi}
                        className="px-2 py-0.5 text-[10px] font-mono-num font-bold bg-[#121624] border"
                        style={{
                          color: tier.accentColor,
                          borderColor: tier.accentColor,
                        }}
                      >
                        ★ {tier.setNameVi} ({tier.piecesRequired}/4)
                      </span>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* 4 Equipped Slots */}
            <div className="space-y-2.5 border-t-2 border-[#343e5c] pt-4">
              <h2 className="font-pixel text-xs text-slate-300">
                4 Ô Trang bị đang mặc
              </h2>
              {(['weapon', 'helm', 'armor', 'relic'] as GearSlot[]).map((slot) => {
                const item = stats.equippedItems[slot];
                const scaled = item ? getGearStats(item) : null;
                const setId = item ? resolveItemSetId(item) : null;
                const setDef = setId ? TACTICAL_SET_DEFINITIONS[setId] : null;
                const hasForgeExtras =
                  Boolean(item?.affixes?.length) ||
                  Boolean(item?.sockets?.some(Boolean));

                return (
                  <div
                    key={slot}
                    className="bg-[#121624] border-2 border-[#343e5c] p-3 space-y-2.5"
                  >
                    <div className="flex items-start justify-between gap-2.5">
                      <div className="flex items-start gap-3 min-w-0 flex-1">
                        <div className="w-10 h-10 bg-[#1c2236] border border-[#343e5c] flex items-center justify-center shrink-0">
                          {item ? (
                            <GearPixelIcon slot={slot} rarity={item.rarity} size={32} />
                          ) : (
                            <span className="text-xs text-slate-500">—</span>
                          )}
                        </div>
                        <div className="min-w-0 flex-1 space-y-0.5">
                          <div className="flex flex-wrap items-center gap-x-1.5 text-[11px] text-slate-400">
                            <span>{SLOT_LABELS[slot]}</span>
                            {item && slot === 'weapon' && (
                              <span className="px-1.5 py-0.5 text-[10px] font-bold bg-[#1c2236] border border-sky-400/50 text-sky-300">
                                {getWeaponTypeElementLabelVi(item)}
                              </span>
                            )}
                            {setDef && (
                              <span
                                className="font-semibold"
                                style={{ color: setDef.accentColor }}
                              >
                                · {setDef.nameVi}
                              </span>
                            )}
                          </div>
                          {item ? (
                            <>
                              <div className="text-sm font-bold text-white leading-snug">
                                {item.nameVi}{' '}
                                {item.upgradeLevel > 0 && (
                                  <span className="text-amber-400 font-mono-num">
                                    +{item.upgradeLevel}
                                  </span>
                                )}
                              </div>
                              <div className="text-xs text-slate-300 leading-relaxed">
                                {item.perkLabelVi}
                              </div>
                              {(() => {
                                const mechAffix = getItemAffix(item, affixOverrides);
                                return mechAffix ? (
                                  <div
                                    title={mechAffix.shortDescVi}
                                    className="inline-flex items-center gap-1 px-1.5 py-0.5 text-[10px] font-bold bg-[#1c2236] border mt-1"
                                    style={{
                                      color: mechAffix.accentColor,
                                      borderColor: `${mechAffix.accentColor}80`,
                                    }}
                                  >
                                    <span>{mechAffix.icon}</span>
                                    <span>{mechAffix.nameVi}</span>
                                  </div>
                                ) : null;
                              })()}
                            </>
                          ) : (
                            <div className="text-xs text-slate-400">Chưa trang bị</div>
                          )}
                        </div>
                      </div>

                      {scaled && (
                        <div className="text-[11px] font-mono-num text-slate-300 text-right shrink-0 space-y-1">
                          {scaled.atk > 0 && <div>+{scaled.atk} ATK</div>}
                          {scaled.hp > 0 && <div>+{scaled.hp} HP</div>}
                          {scaled.def > 0 && <div>+{scaled.def} DEF</div>}
                          {item && slot === 'weapon' && (
                            <button
                              type="button"
                              onClick={() => {
                                playClick();
                                setPreviewWeapon(item);
                              }}
                              className="mt-1 px-2 py-0.5 text-[10px] font-sans font-bold bg-[#1c2236] hover:bg-[#262e47] border border-amber-400/60 text-amber-300 cursor-pointer whitespace-nowrap"
                            >
                              ⚔️ Thử Chiêu
                            </button>
                          )}
                        </div>
                      )}
                    </div>

                    {item && hasForgeExtras && (
                      <div className="pt-2 border-t border-[#252d46] flex flex-wrap items-center gap-1.5 text-[11px]">
                        {item.affixes?.map((aff) => (
                          <span
                            key={aff.id}
                            className="px-1.5 py-0.5 bg-[#1c2236] border border-[#343e5c] text-slate-200 font-mono-num whitespace-nowrap"
                          >
                            +{aff.value}
                            {AFFIX_META[aff.stat].suffix} {AFFIX_META[aff.stat].label}
                          </span>
                        ))}
                        {item.sockets
                          ?.filter((g): g is GemItem => g !== null)
                          .map((gem) => (
                            <span
                              key={gem.id}
                              className={`px-1.5 py-0.5 border font-semibold whitespace-nowrap ${GEM_META[gem.type].colorClass}`}
                            >
                              ◆ {GEM_META[gem.type].name} C{gem.tier}
                            </span>
                          ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            {/* Active Gear Set Bonus Panel */}
            <div className="border-t-2 border-[#343e5c] pt-4 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 font-pixel text-xs text-slate-200">
                  <Layers className="w-3.5 h-3.5 text-amber-400 shrink-0" aria-hidden="true" />
                  <span>Hiệu ứng Bộ Trang Bị (Set Bonus 2/4)</span>
                </div>
                {tacticalSets.activeTiers.length > 0 && (
                  <span className="px-2 py-0.5 text-[10px] font-mono-num font-bold bg-emerald-950/80 border border-emerald-400/70 text-emerald-300">
                    {tacticalSets.activeTiers.length} mốc kích hoạt
                  </span>
                )}
              </div>

              {equippedSetGroups.length === 0 ? (
                <p className="text-xs text-slate-400 leading-relaxed">
                  Mặc ít nhất 2 món cùng bộ (Học Giả, Đồng Hồ, Hắc Diện hoặc Thần Thoại) để kích hoạt Set Bonus 2/4 và 4/4.
                </p>
              ) : (
                <div className="space-y-2.5">
                  {equippedSetGroups.map(({ def, equippedCount }) => (
                    <div
                      key={def.id}
                      className="p-3 bg-[#121624] border-2 space-y-1.5"
                      style={{
                        borderColor:
                          equippedCount >= 2 ? def.accentColor : '#343e5c',
                      }}
                    >
                      <div className="flex items-center justify-between gap-2 text-xs font-bold">
                        <span style={{ color: def.accentColor }}>{def.nameVi}</span>
                        <span className="font-mono-num text-slate-200 whitespace-nowrap">
                          {equippedCount}/4 món
                        </span>
                      </div>
                      {def.tiers.map((tier) => {
                        const unlocked = equippedCount >= tier.piecesRequired;
                        return (
                          <div
                            key={tier.piecesRequired}
                            className={`text-xs leading-relaxed ${
                              unlocked ? 'text-emerald-300 font-medium' : 'text-slate-400'
                            }`}
                          >
                            {unlocked ? '✓ ' : '○ '}
                            {tier.labelVi}
                          </div>
                        );
                      })}
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Active Learning Perks Summary */}
            <div className="border-t-2 border-[#343e5c] pt-4 space-y-2.5">
              <h2 className="font-pixel text-xs text-slate-300">
                Tổng hợp Nội tại (Đồ + Dòng + Ngọc + Set + Kỹ năng)
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-2 text-xs">
                <div className="bg-[#121624] border border-[#2a334e] px-3 py-2 flex items-center justify-between gap-2">
                  <span className="text-slate-300">Nghe chậm 0.75x miễn phí</span>
                  <strong
                    className={`whitespace-nowrap ${
                      stats.perks.slowAudioFree ? 'text-sky-400' : 'text-slate-500'
                    }`}
                  >
                    {stats.perks.slowAudioFree ? 'Đã mở' : 'Chưa mở'}
                  </strong>
                </div>

                <div className="bg-[#121624] border border-[#2a334e] px-3 py-2 flex items-center justify-between gap-2">
                  <span className="text-slate-300">Soi manh mối Đọc hiểu</span>
                  <strong
                    className={`whitespace-nowrap ${
                      stats.perks.highlightReadingClue
                        ? 'text-emerald-400'
                        : 'text-slate-500'
                    }`}
                  >
                    {stats.perks.highlightReadingClue ? 'Đã mở' : 'Chưa mở'}
                  </strong>
                </div>

                <div className="bg-[#121624] border border-[#2a334e] px-3 py-2 flex items-center justify-between gap-2">
                  <span className="text-slate-300">DMG Viết / Nghe / Đọc</span>
                  <strong className="font-mono-num text-amber-300 whitespace-nowrap">
                    +{Math.round(stats.perks.writingCritBonus * 100)}% / +
                    {Math.round(stats.perks.listeningDmgBonus * 100)}% / +
                    {Math.round(stats.perks.readingDmgBonus * 100)}%
                  </strong>
                </div>

                <div className="bg-[#121624] border border-[#2a334e] px-3 py-2 flex items-center justify-between gap-2">
                  <span className="text-slate-300">Chí mạng (Tỉ lệ / DMG)</span>
                  <strong className="font-mono-num text-rose-300 whitespace-nowrap">
                    +{Math.round(stats.perks.critRateBonus * 100)}% / +
                    {Math.round(stats.perks.critDamageBonus * 100)}%
                  </strong>
                </div>

                <div className="bg-[#121624] border border-[#2a334e] px-3 py-2 flex items-center justify-between gap-2">
                  <span className="text-slate-300">Phản xạ Parry / Né đòn</span>
                  <strong className="font-mono-num text-sky-300 whitespace-nowrap">
                    +{stats.perks.parryTimeBonusSec}s / +{stats.perks.dodgeTimeBonusSec}s
                  </strong>
                </div>

                <div className="bg-[#121624] border border-[#2a334e] px-3 py-2 flex items-center justify-between gap-2">
                  <span className="text-slate-300">Thưởng Vàng / EXP</span>
                  <strong className="font-mono-num text-amber-300 whitespace-nowrap">
                    +{Math.round(stats.perks.extraGoldPercent * 100)}% / +
                    {Math.round(stats.perks.extraXpPercent * 100)}%
                  </strong>
                </div>

                <div className="bg-[#121624] border border-[#2a334e] px-3 py-2 flex items-center justify-between gap-2">
                  <span className="text-slate-300">Khiên giảm DMG khi sai</span>
                  <strong className="font-mono-num text-amber-400 whitespace-nowrap">
                    -{Math.round(stats.perks.mistakeShieldPercent * 100)}%
                  </strong>
                </div>

                {stats.perks.comboHeal > 0 && (
                  <div className="bg-[#121624] border border-[#2a334e] px-3 py-2 flex items-center justify-between gap-2">
                    <span className="text-slate-300">Hồi máu chuỗi 2 đúng</span>
                    <strong className="font-mono-num text-emerald-400 whitespace-nowrap">
                      +{stats.perks.comboHeal} HP
                    </strong>
                  </div>
                )}
              </div>
            </div>
          </aside>

          {/* Right Column: Inventory + Forge Upgrade + Epic Crafting */}
          <div className="lg:col-span-7 space-y-5 sm:space-y-6">
            {/* Inventory Section */}
            <section className="pixel-panel p-4 sm:p-5 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <h2 className="font-pixel text-sm sm:text-base text-white">
                  Hành trang ({hero.inventory.length})
                </h2>

                <div
                  role="group"
                  aria-label="Lọc trang bị theo loại"
                  className="grid grid-cols-3 sm:flex sm:flex-wrap items-center gap-1.5 p-1.5 bg-[#121624] border-2 border-[#343e5c]"
                >
                  {(['all', 'weapon', 'helm', 'armor', 'relic'] as const).map((tab) => (
                    <button
                      key={tab}
                      type="button"
                      aria-pressed={slotFilter === tab}
                      onClick={() => setSlotFilter(tab)}
                      className={`min-h-[38px] sm:min-h-[34px] px-2.5 py-1.5 text-xs font-bold cursor-pointer touch-manipulation transition-colors whitespace-nowrap ${FOCUS_RING} ${
                        slotFilter === tab
                          ? 'bg-amber-500 text-[#121624]'
                          : 'bg-[#1c2236] text-slate-300 hover:text-white'
                      }`}
                    >
                      {tab === 'all'
                        ? 'Tất cả'
                        : tab === 'weapon'
                          ? 'Vũ khí'
                          : tab === 'helm'
                            ? 'Mũ'
                            : tab === 'armor'
                              ? 'Giáp'
                              : 'Thánh vật'}
                    </button>
                  ))}
                </div>
              </div>

              {filteredInventory.length === 0 ? (
                <div className="p-6 sm:p-8 text-center text-xs sm:text-sm text-slate-300 bg-[#121624] border-2 border-[#343e5c] leading-relaxed">
                  Chưa có trang bị thuộc loại này. Hãy farm quái thường hoặc đánh Tinh Anh để nhặt thêm đồ!
                </div>
              ) : (
                <div
                  ref={invScrollRef}
                  data-testid="forge-inventory-virtual-container"
                  onKeyDown={(e) => {
                    let dir: 'up' | 'down' | 'home' | 'end' | null = null;
                    if (e.key === 'ArrowUp') dir = 'up';
                    else if (e.key === 'ArrowDown') dir = 'down';
                    else if (e.key === 'Home') dir = 'home';
                    else if (e.key === 'End') dir = 'end';
                    if (!dir) return;
                    e.preventDefault();
                    const nextIdx = computeNextGridIndex({
                      currentIndex: focusedInvIndex,
                      totalItems: filteredInventory.length,
                      columns: 1,
                      direction: dir,
                    });
                    setFocusedInvIndex(nextIdx);
                    inventoryVirtualizer.scrollToIndex(nextIdx, { align: 'auto' });
                    requestAnimationFrame(() => {
                      invItemRefs.current.get(nextIdx)?.focus({ preventScroll: true });
                    });
                  }}
                  className="max-h-[540px] overflow-y-auto overflow-x-hidden pr-1"
                >
                  <div
                    style={{
                      height: `${inventoryVirtualizer.getTotalSize()}px`,
                      width: '100%',
                      position: 'relative',
                    }}
                  >
                  {virtualInvRows.map((vRow) => {
                    const itemIdx = vRow.index;
                    const item = filteredInventory[itemIdx];
                    if (!item) return null;
                    const isFocusedInv = itemIdx === focusedInvIndex;
                    const isEquipped = hero.equipped[item.slot] === item.id;
                    const scaled = getGearStats(item);
                    const statTokens = formatScaledStats(scaled);
                    const statDelta = isEquipped
                      ? null
                      : computeEquipStatDelta(hero, item, stats);
                    const rawCost = getUpgradeCost(item);
                    const cost = {
                      gold: applyBlacksmithDiscount(rawCost.gold, hasBlacksmithDiscount),
                      shards: rawCost.shards,
                    };
                    const canUpgrade =
                      item.upgradeLevel < 5 &&
                      hero.gold >= cost.gold &&
                      hero.runeShards >= cost.shards;
                    const rarityInfo = RARITY_LABELS[item.rarity];
                    const setId = resolveItemSetId(item);
                    const setDef = setId ? TACTICAL_SET_DEFINITIONS[setId] : null;
                    const hasForgeExtras =
                      Boolean(item.affixes?.length) ||
                      Boolean(item.sockets?.some(Boolean));

                    return (
                      <div
                        key={item.id}
                        data-index={vRow.index}
                        ref={(el) => {
                          inventoryVirtualizer.measureElement(el);
                          if (el) invItemRefs.current.set(itemIdx, el);
                          else invItemRefs.current.delete(itemIdx);
                        }}
                        style={{
                          position: 'absolute',
                          top: 0,
                          left: 0,
                          width: '100%',
                          transform: `translateY(${vRow.start}px)`,
                        }}
                        className="pb-3"
                      >
                      <div
                        tabIndex={isFocusedInv ? 0 : -1}
                        onFocus={() => setFocusedInvIndex(itemIdx)}
                        className={`p-3.5 sm:p-4 bg-[#121624] border-2 flex flex-col sm:flex-row sm:items-center justify-between gap-3.5 sm:gap-4 outline-none focus:border-amber-300 ${
                          isEquipped ? 'border-amber-500/80' : 'border-[#343e5c]'
                        }`}
                      >
                        <div className="flex items-start gap-3 min-w-0 flex-1">
                          <div className="p-1.5 bg-[#1c2236] border border-[#343e5c] shrink-0">
                            <GearPixelIcon
                              slot={item.slot}
                              rarity={item.rarity}
                              size={36}
                            />
                          </div>
                          <div className="space-y-1.5 min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[11px] sm:text-xs">
                              <span className={`font-bold ${rarityInfo.color}`}>
                                {rarityInfo.text}
                              </span>
                              <span className="text-slate-600" aria-hidden="true">
                                ·
                              </span>
                              <span className="text-slate-400">
                                {SLOT_LABELS[item.slot]}
                              </span>
                              {item.slot === 'weapon' && (
                                <span className="px-1.5 py-0.5 text-[10px] font-bold bg-[#1c2236] border border-sky-400/50 text-sky-300">
                                  {getWeaponTypeElementLabelVi(item)}
                                </span>
                              )}
                              {setDef && (
                                <>
                                  <span className="text-slate-600" aria-hidden="true">
                                    ·
                                  </span>
                                  <span
                                    className="font-semibold"
                                    style={{ color: setDef.accentColor }}
                                  >
                                    {setDef.nameVi}
                                  </span>
                                </>
                              )}
                            </div>

                            <div className="font-bold text-sm sm:text-base text-white leading-snug">
                              {item.nameVi}{' '}
                              {item.upgradeLevel > 0 && (
                                <span className="text-amber-400 font-mono-num">
                                  +{item.upgradeLevel}
                                </span>
                              )}
                            </div>

                            <div className="text-xs text-slate-300 leading-relaxed">
                              {item.perkLabelVi}
                            </div>
                            {(() => {
                              const mechAffix = getItemAffix(item, affixOverrides);
                              return mechAffix ? (
                                <div
                                  title={mechAffix.shortDescVi}
                                  className="inline-flex items-center gap-1 px-1.5 py-0.5 text-[10px] font-bold bg-[#1c2236] border"
                                  style={{
                                    color: mechAffix.accentColor,
                                    borderColor: `${mechAffix.accentColor}80`,
                                  }}
                                >
                                  <span>{mechAffix.icon}</span>
                                  <span>{mechAffix.nameVi}: {mechAffix.shortDescVi}</span>
                                </div>
                              ) : null;
                            })()}

                            {statTokens.length > 0 && (
                              <div className="text-xs font-mono-num text-slate-300">
                                {statTokens.join(' · ')}
                              </div>
                            )}

                            {statDelta && (
                              <div className="mt-1 px-2.5 py-1.5 bg-[#171d2f] border border-[#2c3654] flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11px] font-mono-num">
                                <span className="font-sans text-slate-400 font-semibold">
                                  Nếu thay:
                                </span>
                                <span
                                  className={
                                    statDelta.atk > 0
                                      ? 'text-emerald-300 font-bold'
                                      : statDelta.atk < 0
                                        ? 'text-rose-300 font-bold'
                                        : 'text-slate-500'
                                  }
                                >
                                  {formatDeltaText(statDelta.atk, 'ATK')}
                                </span>
                                <span
                                  className={
                                    statDelta.hp > 0
                                      ? 'text-emerald-300 font-bold'
                                      : statDelta.hp < 0
                                        ? 'text-rose-300 font-bold'
                                        : 'text-slate-500'
                                  }
                                >
                                  {formatDeltaText(statDelta.hp, 'HP')}
                                </span>
                                <span
                                  className={
                                    statDelta.def > 0
                                      ? 'text-emerald-300 font-bold'
                                      : statDelta.def < 0
                                        ? 'text-rose-300 font-bold'
                                        : 'text-slate-500'
                                  }
                                >
                                  {formatDeltaText(statDelta.def, 'DEF')}
                                </span>
                              </div>
                            )}

                            {hasForgeExtras && (
                              <div className="pt-1 flex flex-wrap items-center gap-1.5 text-[11px]">
                                {item.affixes?.map((aff) => (
                                  <span
                                    key={aff.id}
                                    className="px-1.5 py-0.5 bg-[#1c2236] border border-[#343e5c] text-slate-200 font-mono-num whitespace-nowrap"
                                  >
                                    +{aff.value}
                                    {AFFIX_META[aff.stat].suffix}{' '}
                                    {AFFIX_META[aff.stat].label}
                                  </span>
                                ))}
                                {item.sockets
                                  ?.filter((g): g is GemItem => g !== null)
                                  .map((gem) => (
                                    <span
                                      key={gem.id}
                                      className={`px-1.5 py-0.5 border font-semibold whitespace-nowrap ${GEM_META[gem.type].colorClass}`}
                                    >
                                      ◆ {GEM_META[gem.type].name} C{gem.tier}
                                    </span>
                                  ))}
                              </div>
                            )}
                          </div>
                        </div>

                        <div className="grid grid-cols-2 sm:flex sm:flex-col items-stretch gap-2 w-full sm:w-44 shrink-0">
                          <button
                            type="button"
                            disabled={isEquipped}
                            onClick={() => {
                              onEquip(item);
                              notify(`Đã trang bị ${item.nameVi}.`);
                            }}
                            className={`pixel-btn min-h-[44px] sm:min-h-[38px] px-2 sm:px-3 py-2 text-[11px] sm:text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer touch-manipulation disabled:cursor-default ${FOCUS_RING} ${
                              isEquipped
                                ? 'bg-emerald-950/60 border-emerald-500/60 text-emerald-300'
                                : 'bg-amber-500 hover:bg-amber-400 text-[#121624]'
                            }`}
                          >
                            {isEquipped && (
                              <Check className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                            )}
                            <span>{isEquipped ? 'Đang mặc' : 'Trang bị'}</span>
                          </button>

                          <button
                            type="button"
                            disabled={!canUpgrade}
                            onClick={() => {
                              onUpgrade(item.id);
                              notify(
                                `Cường hóa thành công ${item.nameVi} lên +${item.upgradeLevel + 1}!`
                              );
                            }}
                            className={`pixel-btn min-h-[44px] sm:min-h-[38px] px-2 sm:px-3 py-2 bg-[#262e47] hover:bg-[#323d5e] border-[#4b5b87] text-slate-100 text-[11px] sm:text-xs font-bold flex items-center justify-center gap-1 cursor-pointer touch-manipulation disabled:opacity-45 disabled:cursor-not-allowed ${FOCUS_RING}`}
                          >
                            <Hammer
                              className="w-3.5 h-3.5 text-sky-400 shrink-0"
                              aria-hidden="true"
                            />
                            <span className="font-mono-num whitespace-nowrap">
                              {item.upgradeLevel >= 5
                                ? 'Tối đa (+5)'
                                : `Rèn +1 (${cost.gold}V·${cost.shards}M)`}
                            </span>
                          </button>

                          {item.slot === 'weapon' && (
                            <button
                              type="button"
                              onClick={() => {
                                playClick();
                                setPreviewWeapon(item);
                              }}
                              className={`col-span-2 pixel-btn min-h-[36px] px-2.5 py-1.5 bg-[#1c2236] hover:bg-[#262e47] border-amber-400/65 text-amber-200 text-[11px] font-bold flex items-center justify-center gap-1 cursor-pointer touch-manipulation ${FOCUS_RING}`}
                            >
                              <span>⚔️ Thử Chiêu</span>
                            </button>
                          )}
                        </div>
                      </div>
                      </div>
                    );
                  })}
                  </div>
                </div>
              )}
            </section>

            {/* Epic Forge Blueprints */}
            {craftableBlueprints.length > 0 && (
              <section className="pixel-panel p-4 sm:p-5 space-y-4">
                <div className="flex items-center gap-2 text-amber-400">
                  <Anvil className="w-5 h-5 shrink-0" aria-hidden="true" />
                  <h2 className="font-pixel text-sm sm:text-base text-white">
                    Bản vẽ Chế tác Sử Thi (Long Ngữ Hắc Diện)
                  </h2>
                </div>

                <div className="space-y-3">
                  {craftableBlueprints.map((bp) => {
                    const rawGoldCost = bp.craftCostGold ?? 150;
                    const goldCost = applyBlacksmithDiscount(
                      rawGoldCost,
                      hasBlacksmithDiscount
                    );
                    const shardCost = bp.craftCostShards ?? 5;
                    const canCraft =
                      hero.gold >= goldCost && hero.runeShards >= shardCost;
                    const bpStats = formatScaledStats({
                      atk: bp.baseAtk,
                      hp: bp.baseHp,
                      def: bp.baseDef,
                    });

                    return (
                      <div
                        key={bp.id}
                        className="p-3.5 sm:p-4 bg-[#121624] border-2 border-amber-500/45 flex flex-col sm:flex-row sm:items-center justify-between gap-3.5 sm:gap-4"
                      >
                        <div className="flex items-start gap-3 min-w-0 flex-1">
                          <div className="p-1.5 bg-[#1c2236] border border-amber-500/45 shrink-0">
                            <GearPixelIcon slot={bp.slot} rarity="epic" size={36} />
                          </div>
                          <div className="space-y-1 min-w-0">
                            <div className="text-[11px] sm:text-xs text-amber-400 font-bold">
                              Bản vẽ Sử Thi · {SLOT_LABELS[bp.slot]}
                            </div>
                            <div className="font-bold text-sm sm:text-base text-white">
                              {bp.nameVi}
                            </div>
                            <div className="text-xs text-slate-300 leading-relaxed">
                              {bp.perkLabelVi}
                            </div>
                            {bpStats.length > 0 && (
                              <div className="text-xs font-mono-num text-slate-300">
                                {bpStats.join(' · ')}
                              </div>
                            )}
                          </div>
                        </div>

                        <button
                          type="button"
                          disabled={!canCraft}
                          onClick={() => {
                            onCraft(bp);
                            notify(`Đã rèn thành công trang bị Sử Thi: ${bp.nameVi}!`);
                          }}
                          className={`pixel-btn w-full sm:w-auto min-h-[44px] sm:min-h-[40px] px-4 py-2.5 bg-amber-500 hover:bg-amber-400 text-[#121624] text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer touch-manipulation disabled:opacity-45 disabled:cursor-not-allowed font-mono-num ${FOCUS_RING}`}
                        >
                          Chế tác ({goldCost}V · {shardCost}M)
                        </button>
                      </div>
                    );
                  })}
                </div>
              </section>
            )}
          </div>
          </div>
        </div>
      )}

      {previewWeapon && (
        <Suspense fallback={null}>
          <WeaponVfxPreview
            weapon={previewWeapon}
            hero={hero}
            onClose={() => setPreviewWeapon(null)}
          />
        </Suspense>
      )}
    </div>
  );
};
