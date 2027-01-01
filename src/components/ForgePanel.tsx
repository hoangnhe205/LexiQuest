import { useMemo, useState } from 'react';
import {
  ArrowRightLeft,
  Check,
  Coins,
  Gem,
  Lock,
  RefreshCw,
  Sparkles,
  Unlock,
  X,
} from 'lucide-react';
import {
  AFFIX_META,
  EquipmentAffix,
  ForgeableEquipment,
  GEM_META,
  GemItem,
  GemTier,
  GemType,
  RarityTier,
} from '../types/forge';
import type { GearSlot, Rarity } from '../types/game';
import {
  ensureForgeFields,
  fuseThreeGems,
  getFuseCost,
  getReforgeCost,
  getUnsocketCost,
  rollReforgedAffixes,
} from '../utils/forgeSystem';
import {
  calculateAffixRerollCost,
  getItemAffix,
  getItemAffixRerollCount,
  isEligibleForMechanicalAffix,
  rerollItemAffix,
  type AffixOverrideStore,
} from '../utils/mechanicalAffixes';
import {
  playClick,
  playForgeSuccess,
  playGemSocket,
} from '../utils/sfx8bit';
import { GearPixelIcon } from './PixelSprites';

interface ForgePanelProps<T extends ForgeableEquipment> {
  equipments: T[];
  equippedIds?: string[];
  gems: GemItem[];
  gold: number;
  shards: number;
  goldDiscountRate?: number;
  onUpdateEquipment: (updated: T) => void;
  onUpdateGems: (nextGems: GemItem[]) => void;
  onSpendResources: (goldCost: number, shardCost: number) => void;
  affixOverrides?: AffixOverrideStore;
  onAffixOverridesChange?: (nextStore: AffixOverrideStore) => void;
  onClose?: () => void;
}

const SLOT_LABEL_VI: Record<string, string> = {
  weapon: 'Vũ khí',
  helm: 'Mũ / Kính',
  armor: 'Áo giáp',
  relic: 'Thánh vật',
};

const VALID_GEAR_SLOTS: GearSlot[] = ['weapon', 'helm', 'armor', 'relic'];

const RARITY_STYLE: Record<RarityTier, string> = {
  common: 'text-slate-200 border-[#47557a] bg-[#171d2f]',
  basic: 'text-slate-200 border-[#47557a] bg-[#171d2f]',
  intermediate: 'text-emerald-200 border-emerald-500/60 bg-emerald-950/35',
  rare: 'text-sky-200 border-sky-500/60 bg-sky-950/35',
  advanced: 'text-sky-200 border-sky-500/60 bg-sky-950/35',
  epic: 'text-purple-200 border-purple-500/60 bg-purple-950/35',
  legendary: 'text-amber-200 border-amber-400/70 bg-amber-950/35',
};

const RARITY_BADGE_STYLE: Record<RarityTier, string> = {
  common: 'text-slate-300 border-slate-500/60 bg-[#121624]',
  basic: 'text-slate-300 border-slate-500/60 bg-[#121624]',
  intermediate: 'text-emerald-300 border-emerald-400/60 bg-[#121624]',
  rare: 'text-sky-300 border-sky-400/60 bg-[#121624]',
  advanced: 'text-sky-300 border-sky-400/60 bg-[#121624]',
  epic: 'text-purple-300 border-purple-400/60 bg-[#121624]',
  legendary: 'text-amber-300 border-amber-400/70 bg-[#121624]',
};

const RARITY_LABEL: Record<RarityTier, string> = {
  common: 'Sơ Cấp',
  basic: 'Sơ Cấp',
  intermediate: 'Trung Cấp',
  rare: 'Cao Cấp',
  advanced: 'Cao Cấp',
  epic: 'Sử Thi',
  legendary: 'Huyền Thoại',
};

const FOCUS_RING =
  'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-400';

function toIconRarity(rarity?: RarityTier): Rarity {
  if (rarity === 'legendary') return 'legendary';
  if (rarity === 'epic') return 'epic';
  if (rarity === 'advanced' || rarity === 'rare') return 'advanced';
  if (rarity === 'intermediate') return 'intermediate';
  return 'basic';
}

function isGearSlot(slot: string): slot is GearSlot {
  return (VALID_GEAR_SLOTS as string[]).includes(slot);
}

export function ForgePanel<T extends ForgeableEquipment>({
  equipments,
  equippedIds = [],
  gems,
  gold,
  shards,
  goldDiscountRate = 0,
  onUpdateEquipment,
  onUpdateGems,
  onSpendResources,
  affixOverrides,
  onAffixOverridesChange,
  onClose,
}: ForgePanelProps<T>) {
  const discountGold = (rawGold: number) =>
    rawGold <= 0
      ? 0
      : goldDiscountRate > 0
        ? Math.max(1, Math.round(rawGold * (1 - goldDiscountRate)))
        : rawGold;
  const normalizedList = useMemo(
    () => equipments.map((e) => ensureForgeFields(e)),
    [equipments]
  );
  const [selectedId, setSelectedId] = useState<string>(normalizedList[0]?.id ?? '');
  const [activeTab, setActiveTab] = useState<'reforge' | 'socket' | 'mechanical'>('reforge');
  const [pendingAffixes, setPendingAffixes] = useState<EquipmentAffix[] | null>(null);
  const [selectedSocketIdx, setSelectedSocketIdx] = useState<number>(0);
  const [notice, setNotice] = useState<string>('');

  const activeItem = useMemo(
    () => normalizedList.find((e) => e.id === selectedId) ?? normalizedList[0] ?? null,
    [normalizedList, selectedId]
  );

  // Gom nhóm ngọc để hiển thị số lượng và nút Ghép 3->1
  const gemGroups = useMemo(() => {
    const map = new Map<
      string,
      { type: GemType; tier: GemTier; count: number; sample: GemItem }
    >();
    for (const gem of gems) {
      const key = `${gem.type}_${gem.tier}`;
      const existing = map.get(key);
      if (existing) {
        existing.count += 1;
      } else {
        map.set(key, { type: gem.type, tier: gem.tier, count: 1, sample: gem });
      }
    }
    return Array.from(map.values()).sort(
      (a, b) => b.tier - a.tier || a.type.localeCompare(b.type)
    );
  }, [gems]);

  if (!activeItem) {
    return (
      <div className="pixel-panel p-6 text-center text-sm text-slate-300">
        Chưa có trang bị nào trong kho để rèn.
      </div>
    );
  }

  const affixes = activeItem.affixes ?? [];
  const sockets = activeItem.sockets ?? [];
  const safeSocketIdx = Math.min(selectedSocketIdx, Math.max(0, sockets.length - 1));
  const currentSelectedSocketGem = sockets[safeSocketIdx] ?? null;
  const swapSocketCost = currentSelectedSocketGem
    ? discountGold(getUnsocketCost(currentSelectedSocketGem.tier))
    : 0;
  const lockedCount = affixes.filter((a) => a.locked).length;
  const hasUnlockedAffix = lockedCount < affixes.length;
  const rawReforgeCost = getReforgeCost(affixes);
  const reforgeCost = {
    gold: discountGold(rawReforgeCost.gold),
    shards: rawReforgeCost.shards,
  };
  const enoughGoldReforge = gold >= reforgeCost.gold;
  const enoughShardsReforge = shards >= reforgeCost.shards;
  const canAffordReforge = hasUnlockedAffix && enoughGoldReforge && enoughShardsReforge;

  const handleToggleLock = (affixId: string) => {
    if (pendingAffixes) {
      setNotice('Hãy chọn Giữ dòng cũ hoặc Áp dụng dòng mới trước khi thay đổi khóa.');
      return;
    }
    const target = affixes.find((a) => a.id === affixId);
    if (!target) return;

    // Không cho khóa toàn bộ 100% dòng
    if (!target.locked && lockedCount >= affixes.length - 1) {
      setNotice('Phải để trống ít nhất 1 dòng không khóa để thực hiện Tẩy Dòng.');
      return;
    }

    const updated: T = {
      ...activeItem,
      affixes: affixes.map((a) =>
        a.id === affixId ? { ...a, locked: !a.locked } : a
      ),
    };
    onUpdateEquipment(updated);
    playClick();
    setNotice('');
  };

  const handleReforge = () => {
    if (pendingAffixes) return;
    if (!hasUnlockedAffix) {
      setNotice('Phải mở khóa ít nhất 1 dòng trước khi Tẩy Dòng.');
      return;
    }
    if (!canAffordReforge) {
      setNotice('Không đủ Vàng hoặc Mảnh Cổ Ngữ để tẩy dòng.');
      return;
    }
    onSpendResources(reforgeCost.gold, reforgeCost.shards);
    setPendingAffixes(rollReforgedAffixes(affixes));
    playForgeSuccess();
    setNotice('Đã tẩy dòng mới! Hãy so sánh và chọn Giữ dòng cũ hoặc Áp dụng.');
  };

  const handleAcceptPending = () => {
    if (!pendingAffixes) return;
    onUpdateEquipment({ ...activeItem, affixes: pendingAffixes });
    setPendingAffixes(null);
    playForgeSuccess();
    setNotice('Đã áp dụng bộ dòng phụ mới cho trang bị!');
  };

  const handleDiscardPending = () => {
    setPendingAffixes(null);
    playClick();
    setNotice('Đã giữ nguyên dòng phụ ban đầu.');
  };

  const handleSocketGem = (gem: GemItem) => {
    if (safeSocketIdx < 0 || safeSocketIdx >= sockets.length) return;
    if (!gems.some((g) => g.id === gem.id)) return;

    const currentInSlot = sockets[safeSocketIdx];
    const swapCost = currentInSlot
      ? discountGold(getUnsocketCost(currentInSlot.tier))
      : 0;
    if (swapCost > 0 && gold < swapCost) {
      setNotice(
        `Cần ${swapCost} Vàng để tháo ${GEM_META[currentInSlot!.type].name} Cấp ${currentInSlot!.tier} khi thay ngọc ở Ổ #${safeSocketIdx + 1}.`
      );
      return;
    }

    const nextSockets = [...sockets];
    nextSockets[safeSocketIdx] = gem;

    const remainingGems = gems.filter((g) => g.id !== gem.id);
    if (currentInSlot) {
      remainingGems.push(currentInSlot);
      onSpendResources(swapCost, 0);
    }

    onUpdateEquipment({ ...activeItem, sockets: nextSockets });
    onUpdateGems(remainingGems);
    playGemSocket();
    setNotice(
      currentInSlot
        ? `Đã thay ${GEM_META[gem.type].name} Cấp ${gem.tier} vào Ổ #${safeSocketIdx + 1} (thu hồi ${GEM_META[currentInSlot.type].name} Cấp ${currentInSlot.tier}, phí ${swapCost}V).`
        : `Đã khảm ${GEM_META[gem.type].name} Cấp ${gem.tier} vào Ổ #${safeSocketIdx + 1}.`
    );
  };

  const handleUnsocketGem = (slotIdx: number) => {
    const current = sockets[slotIdx];
    if (!current) return;
    const cost = discountGold(getUnsocketCost(current.tier));
    if (gold < cost) {
      setNotice(
        `Cần ${cost} Vàng để tháo ${GEM_META[current.type].name} Cấp ${current.tier}.`
      );
      return;
    }

    const nextSockets = [...sockets];
    nextSockets[slotIdx] = null;
    onSpendResources(cost, 0);
    onUpdateEquipment({ ...activeItem, sockets: nextSockets });
    onUpdateGems([...gems, current]);
    playClick();
    setNotice(
      `Đã tháo ${GEM_META[current.type].name} Cấp ${current.tier} về túi đồ.`
    );
  };

  const handleFuseGem = (type: GemType, tier: GemTier) => {
    const cost = discountGold(getFuseCost(tier));
    if (gold < cost) {
      setNotice(
        `Cần ${cost} Vàng để ghép 3 viên ${GEM_META[type].name} Cấp ${tier}.`
      );
      return;
    }
    const result = fuseThreeGems(gems, type, tier);
    if (!result.ok) {
      setNotice(result.error ?? 'Không thể ghép ngọc.');
      return;
    }
    onSpendResources(cost, 0);
    onUpdateGems(result.nextInventory);
    playForgeSuccess();
    setNotice(`Ghép thành công 1 viên ${GEM_META[type].name} Cấp ${tier + 1}!`);
  };

  const activeMechanicalAffix = getItemAffix(activeItem, affixOverrides);
  const mechanicalEligible = isEligibleForMechanicalAffix(activeItem.rarity);
  const mechanicalRerollCount = getItemAffixRerollCount(activeItem.id, affixOverrides);
  const mechanicalRerollCost = discountGold(
    calculateAffixRerollCost(mechanicalRerollCount)
  );
  const canRerollMechanical =
    mechanicalEligible &&
    Boolean(onAffixOverridesChange) &&
    gold >= mechanicalRerollCost;

  const handleRerollMechanicalAffix = () => {
    if (!mechanicalEligible) {
      setNotice('Chỉ trang bị từ Bậc 3 trở lên mới có Ấn Cơ Chế.');
      return;
    }
    if (!affixOverrides || !onAffixOverridesChange) return;
    if (gold < mechanicalRerollCost) {
      setNotice(`Cần ${mechanicalRerollCost} Vàng để tẩy Ấn Cơ Chế.`);
      return;
    }
    const res = rerollItemAffix(affixOverrides, activeItem);
    if (!res.ok || !res.nextAffix) {
      setNotice(res.error ?? 'Không thể tẩy Ấn Cơ Chế.');
      return;
    }
    onSpendResources(mechanicalRerollCost, 0);
    onAffixOverridesChange(res.nextStore);
    playForgeSuccess();
    setNotice(
      `🔥 Đã tẩy Ấn Cơ Chế: ${res.previousAffix?.nameVi ?? '—'} → ${res.nextAffix.icon} ${res.nextAffix.nameVi} (${res.nextAffix.shortDescVi})`
    );
  };

  return (
    <section
      className={`pixel-panel p-3.5 sm:p-5 space-y-4 sm:space-y-5 text-slate-100 ${
        onClose ? 'mx-auto w-full max-w-5xl' : 'w-full'
      }`}
    >
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b-2 border-[#343e5c] pb-3.5">
        <div className="space-y-1 min-w-0">
          <h2 className="font-pixel text-base sm:text-lg text-amber-400 tracking-wide">
            Lò Rèn: Tẩy Dòng & Khảm Ngọc
          </h2>
          <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
            Tinh luyện dòng phụ bằng Mảnh Cổ Ngữ và khảm ngọc cường hóa chỉ số chiến đấu.
            {goldDiscountRate > 0 && (
              <span className="ml-2 inline-block px-1.5 py-0.5 text-[11px] font-bold bg-amber-500/20 border border-amber-400/60 text-amber-300">
                -{Math.round(goldDiscountRate * 100)}% Vàng Ông Thợ Rèn
              </span>
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <span className="inline-flex items-center gap-1.5 bg-[#121624] border-2 border-amber-500/50 px-2.5 py-1.5 text-xs font-mono-num font-bold text-amber-300">
            <Coins className="w-3.5 h-3.5 text-amber-400 shrink-0" aria-hidden="true" />
            <span>{gold.toLocaleString()}V</span>
          </span>
          <span className="inline-flex items-center gap-1.5 bg-[#121624] border-2 border-sky-500/50 px-2.5 py-1.5 text-xs font-mono-num font-bold text-sky-300">
            <Sparkles className="w-3.5 h-3.5 text-sky-400 shrink-0" aria-hidden="true" />
            <span>{shards} Mảnh</span>
          </span>
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Đóng Lò Rèn"
              className={`pixel-btn inline-flex items-center gap-1.5 min-h-[38px] px-3 py-1.5 bg-[#262e47] hover:bg-[#323d5e] border-[#4b5b87] text-xs font-bold text-slate-200 cursor-pointer touch-manipulation ${FOCUS_RING}`}
            >
              <X className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Đóng</span>
            </button>
          )}
        </div>
      </div>

      {/* Equipment Selector Strip */}
      <div className="space-y-2">
        <div className="flex items-center justify-between gap-2 text-xs text-slate-400">
          <span className="font-semibold text-slate-300">
            Chọn trang bị ({normalizedList.length})
          </span>
          <span className="sm:hidden text-[11px] text-slate-400">
            Vuốt ngang để chọn →
          </span>
        </div>

        <div className="flex gap-2.5 overflow-x-auto snap-x snap-mandatory pb-2 -mx-0.5 px-0.5">
          {normalizedList.map((item) => {
            const isSelected = item.id === activeItem.id;
            const isEquipped = equippedIds.includes(item.id);
            const itemSockets = item.sockets ?? [];
            return (
              <button
                key={item.id}
                type="button"
                aria-pressed={isSelected}
                onClick={() => {
                  if (item.id === activeItem.id) return;
                  if (pendingAffixes) {
                    setNotice(
                      'Hãy chọn Giữ dòng cũ hoặc Áp dụng dòng mới trước khi chuyển sang trang bị khác.'
                    );
                    return;
                  }
                  setSelectedId(item.id);
                  setSelectedSocketIdx(0);
                  setNotice('');
                }}
                className={`snap-start shrink-0 min-w-[164px] sm:min-w-[200px] max-w-[215px] sm:max-w-[240px] min-h-[60px] p-2.5 border-2 text-left transition-colors cursor-pointer touch-manipulation flex items-center gap-2.5 ${FOCUS_RING} ${
                  isSelected
                    ? 'border-amber-400 bg-amber-950/35 text-amber-100 shadow-[inset_0_1px_0_rgba(251,191,36,0.2)]'
                    : 'border-[#343e5c] bg-[#121624] text-slate-200 hover:border-[#4e5d88]'
                }`}
              >
                {isGearSlot(item.slot) && (
                  <div className="w-10 h-10 bg-[#1c2236] border border-[#343e5c] flex items-center justify-center shrink-0">
                    <GearPixelIcon
                      slot={item.slot}
                      rarity={toIconRarity(item.rarity)}
                      size={30}
                    />
                  </div>
                )}
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="text-xs sm:text-sm font-bold text-white truncate">
                    {item.nameVi ?? item.name}
                  </div>
                  <div className="flex items-center justify-between gap-2 text-[11px]">
                    <span className="text-slate-400 truncate">
                      {SLOT_LABEL_VI[item.slot] ?? item.slot}
                    </span>
                    <div className="flex items-center gap-1 shrink-0">
                      {isEquipped && (
                        <span className="px-1.5 py-0.5 text-[10px] font-bold bg-emerald-950/80 text-emerald-300 border border-emerald-500/50 whitespace-nowrap">
                          Mặc
                        </span>
                      )}
                      {itemSockets.length > 0 && (
                        <span
                          className="inline-flex items-center gap-0.5 text-[10px] font-mono-num text-cyan-300"
                          title={`Ổ khảm: ${itemSockets.filter(Boolean).length}/${itemSockets.length}`}
                        >
                          {itemSockets.map((s, idx) => (
                            <span
                              key={idx}
                              className={s ? 'text-cyan-300' : 'text-slate-600'}
                              aria-hidden="true"
                            >
                              ◆
                            </span>
                          ))}
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Sub-tab Switcher */}
      <div
        role="tablist"
        aria-label="Chức năng Lò Rèn"
        className="grid grid-cols-3 gap-2 bg-[#121624] border-2 border-[#343e5c] p-1.5"
      >
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'reforge'}
          onClick={() => setActiveTab('reforge')}
          className={`pixel-btn min-h-[44px] px-2 sm:px-3 py-2 text-[11px] sm:text-sm font-bold flex items-center justify-center gap-1.5 cursor-pointer touch-manipulation ${FOCUS_RING} ${
            activeTab === 'reforge'
              ? 'bg-amber-500 text-[#121624]'
              : 'bg-[#1c2236] border-[#343e5c] text-slate-200 hover:text-white'
          }`}
        >
          <RefreshCw className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span className="sm:hidden truncate">1. Dòng</span>
          <span className="hidden sm:inline truncate">1. Tẩy Dòng Phụ</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'socket'}
          onClick={() => setActiveTab('socket')}
          className={`pixel-btn min-h-[44px] px-2 sm:px-3 py-2 text-[11px] sm:text-sm font-bold flex items-center justify-center gap-1.5 cursor-pointer touch-manipulation ${FOCUS_RING} ${
            activeTab === 'socket'
              ? 'bg-cyan-500 text-[#121624]'
              : 'bg-[#1c2236] border-[#343e5c] text-slate-200 hover:text-white'
          }`}
        >
          <Gem className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span className="sm:hidden truncate">2. Ngọc</span>
          <span className="hidden sm:inline truncate">2. Khảm & Ghép</span>
          <span
            className={`px-1.5 py-0.5 text-[11px] font-mono-num shrink-0 ${
              activeTab === 'socket'
                ? 'bg-[#121624]/20 text-[#121624]'
                : 'bg-[#121624] border border-cyan-500/50 text-cyan-300'
            }`}
          >
            {gems.length}
          </span>
        </button>
        <button
          type="button"
          role="tab"
          data-testid="forge-tab-mechanical"
          aria-selected={activeTab === 'mechanical'}
          onClick={() => setActiveTab('mechanical')}
          className={`pixel-btn min-h-[44px] px-2 sm:px-3 py-2 text-[11px] sm:text-sm font-bold flex items-center justify-center gap-1.5 cursor-pointer touch-manipulation ${FOCUS_RING} ${
            activeTab === 'mechanical'
              ? 'bg-orange-500 text-[#121624]'
              : 'bg-[#1c2236] border-[#343e5c] text-slate-200 hover:text-white'
          }`}
        >
          <Sparkles className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span className="sm:hidden truncate">3. 🔥 Ấn</span>
          <span className="hidden sm:inline truncate">3. 🔥 Tẩy Ấn Cơ Chế</span>
        </button>
      </div>

      {/* Inline Status Notice */}
      {notice && (
        <div
          role="status"
          aria-live="polite"
          className="border-2 border-sky-500/60 bg-sky-950/40 px-3.5 py-2.5 text-xs sm:text-sm text-sky-100 leading-relaxed"
        >
          {notice}
        </div>
      )}

      {/* TAB 1: TẨY DÒNG PHỤ */}
      {activeTab === 'reforge' && (
        <div className="space-y-4">
          <div
            className={`grid gap-4 ${
              pendingAffixes ? 'grid-cols-1 md:grid-cols-2' : 'grid-cols-1'
            }`}
          >
            {/* Current Affixes */}
            <div className="bg-[#121624] border-2 border-[#343e5c] p-3.5 sm:p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#252d46] pb-2.5">
                <h3 className="font-pixel text-xs sm:text-sm text-white">
                  Dòng hiện tại
                </h3>
                <span className="text-[11px] sm:text-xs text-slate-400">
                  Khóa tối đa{' '}
                  <strong className="font-mono-num text-amber-300">
                    {Math.max(0, affixes.length - 1)}
                  </strong>{' '}
                  dòng đẹp
                </span>
              </div>

              <div className="space-y-2.5">
                {affixes.map((affix) => {
                  const meta = AFFIX_META[affix.stat];
                  return (
                    <div
                      key={affix.id}
                      className={`min-h-[54px] border-2 px-3 py-2.5 flex items-center justify-between gap-3 ${RARITY_STYLE[affix.tier]}`}
                    >
                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="text-xs sm:text-sm font-bold leading-snug break-words">
                          <span className="font-mono-num">
                            +{affix.value}
                            {meta.suffix}
                          </span>{' '}
                          <span>{meta.label}</span>
                        </div>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span
                            className={`inline-block px-1.5 py-0.5 text-[10px] font-semibold border whitespace-nowrap ${RARITY_BADGE_STYLE[affix.tier]}`}
                          >
                            {RARITY_LABEL[affix.tier]}
                          </span>
                          {affix.locked && (
                            <span className="text-[11px] font-semibold text-amber-300 whitespace-nowrap">
                              · Cố định
                            </span>
                          )}
                        </div>
                      </div>

                      <button
                        type="button"
                        aria-pressed={affix.locked}
                        aria-label={
                          affix.locked
                            ? `Mở khóa dòng ${meta.label}`
                            : `Khóa dòng ${meta.label}`
                        }
                        onClick={() => handleToggleLock(affix.id)}
                        className={`pixel-btn shrink-0 min-h-[42px] sm:min-h-[38px] min-w-[82px] sm:min-w-[92px] px-2.5 sm:px-3 py-2 text-[11px] sm:text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer touch-manipulation ${FOCUS_RING} ${
                          affix.locked
                            ? 'border-amber-400 bg-amber-500/25 text-amber-200 hover:bg-amber-500/35'
                            : 'border-[#4b5b87] bg-[#262e47] text-slate-200 hover:bg-[#323d5e]'
                        }`}
                      >
                        {affix.locked ? (
                          <Lock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                        ) : (
                          <Unlock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                        )}
                        <span>{affix.locked ? 'Đã khóa' : 'Khóa'}</span>
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Mobile directional divider between Old & New affixes */}
            {pendingAffixes && (
              <div className="md:hidden flex items-center justify-center gap-2 text-[11px] font-pixel text-amber-300">
                <span className="h-[2px] flex-1 bg-amber-500/35" aria-hidden="true" />
                <span>↓ KẾT QUẢ MỚI ↓</span>
                <span className="h-[2px] flex-1 bg-amber-500/35" aria-hidden="true" />
              </div>
            )}

            {/* Pending Reforge Comparison */}
            {pendingAffixes && (
              <div className="bg-[#121624] border-2 border-amber-400/70 p-3.5 sm:p-4 space-y-3 shadow-[inset_0_0_24px_rgba(245,158,11,0.08)]">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-amber-500/30 pb-2.5">
                  <h3 className="font-pixel text-xs sm:text-sm text-amber-300">
                    Kết quả vừa tẩy
                  </h3>
                  <span className="px-2 py-0.5 text-[10px] font-bold bg-amber-950/80 border border-amber-400/60 text-amber-200 whitespace-nowrap">
                    Chưa lưu
                  </span>
                </div>

                <div className="space-y-2.5">
                  {pendingAffixes.map((affix) => {
                    const meta = AFFIX_META[affix.stat];
                    return (
                      <div
                        key={affix.id}
                        className={`min-h-[54px] border-2 px-3 py-2.5 flex items-center justify-between gap-3 ${RARITY_STYLE[affix.tier]}`}
                      >
                        <div className="min-w-0 space-y-1">
                          <div className="text-sm font-bold leading-snug">
                            <span className="font-mono-num">
                              +{affix.value}
                              {meta.suffix}
                            </span>{' '}
                            <span>{meta.label}</span>
                          </div>
                          <span
                            className={`inline-block px-1.5 py-0.5 text-[10px] font-semibold border whitespace-nowrap ${RARITY_BADGE_STYLE[affix.tier]}`}
                          >
                            {RARITY_LABEL[affix.tier]}
                          </span>
                        </div>

                        {affix.locked ? (
                          <span className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-bold bg-amber-950/70 border border-amber-400/60 text-amber-300 shrink-0 whitespace-nowrap">
                            <Lock className="w-3 h-3" aria-hidden="true" />
                            <span>Giữ nguyên</span>
                          </span>
                        ) : (
                          <span className="px-2 py-1 text-[11px] font-bold bg-emerald-950/70 border border-emerald-500/50 text-emerald-300 shrink-0 whitespace-nowrap">
                            Mới
                          </span>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {/* Reforge Action Bar */}
          <div className="bg-[#121624] border-2 border-[#343e5c] p-3.5 sm:p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3.5">
            <div className="space-y-1">
              <div className="text-[11px] text-slate-400 uppercase tracking-wider font-semibold">
                Chi phí 1 lần tẩy ({lockedCount} dòng khóa)
              </div>
              <div className="flex flex-wrap items-center gap-3 text-xs sm:text-sm font-mono-num font-bold">
                <span
                  className={`inline-flex items-center gap-1 ${
                    enoughGoldReforge ? 'text-amber-300' : 'text-rose-400'
                  }`}
                >
                  <Coins className="w-3.5 h-3.5" aria-hidden="true" />
                  {reforgeCost.gold} Vàng
                </span>
                <span className="text-slate-600">+</span>
                <span
                  className={`inline-flex items-center gap-1 ${
                    enoughShardsReforge ? 'text-sky-300' : 'text-rose-400'
                  }`}
                >
                  <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                  {reforgeCost.shards} Mảnh Cổ Ngữ
                </span>
              </div>
            </div>

            <div className="w-full sm:w-auto">
              {pendingAffixes ? (
                <div className="grid grid-cols-2 sm:flex gap-2.5">
                  <button
                    type="button"
                    onClick={handleDiscardPending}
                    className={`pixel-btn min-h-[44px] px-4 py-2.5 bg-[#262e47] hover:bg-[#323d5e] border-[#4b5b87] text-xs sm:text-sm font-bold text-slate-100 inline-flex items-center justify-center gap-1.5 cursor-pointer touch-manipulation ${FOCUS_RING}`}
                  >
                    <X className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>Giữ dòng cũ</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleAcceptPending}
                    className={`pixel-btn min-h-[44px] px-4 py-2.5 bg-emerald-500 hover:bg-emerald-400 text-[#121624] text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer touch-manipulation ${FOCUS_RING}`}
                  >
                    <Check className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>Áp dụng mới</span>
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  disabled={!canAffordReforge}
                  onClick={handleReforge}
                  className={`pixel-btn w-full sm:w-auto min-h-[44px] px-6 py-2.5 bg-amber-500 hover:bg-amber-400 text-[#121624] text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-2 cursor-pointer touch-manipulation disabled:cursor-not-allowed disabled:opacity-40 ${FOCUS_RING}`}
                >
                  <RefreshCw className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>Tẩy Dòng Ngay</span>
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: KHẢM & GHÉP NGỌC */}
      {activeTab === 'socket' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
          {/* Left: Equipment Sockets */}
          <div className="lg:col-span-5 bg-[#121624] border-2 border-[#343e5c] p-3.5 sm:p-4 space-y-3">
            <div className="border-b border-[#252d46] pb-2.5 space-y-0.5">
              <h3 className="font-pixel text-xs sm:text-sm text-white truncate">
                Ổ khảm · {activeItem.nameVi ?? activeItem.name}
              </h3>
              <p className="text-[11px] text-slate-400">
                Chọn 1 ổ khảm bên dưới, sau đó bấm Khảm hoặc Thay ở Túi Ngọc.
              </p>
            </div>

            <div className="space-y-2.5">
              {sockets.map((gem, idx) => {
                const isSelected = safeSocketIdx === idx;
                const unsocketCost = gem
                  ? discountGold(getUnsocketCost(gem.tier))
                  : 0;
                const canAffordUnsocket = gold >= unsocketCost;
                const gemMeta = gem ? GEM_META[gem.type] : null;
                const gemStatMeta = gemMeta ? AFFIX_META[gemMeta.stat] : null;

                return (
                  <div
                    key={idx}
                    className={`border-2 p-3 transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 ${
                      isSelected
                        ? 'border-cyan-400 bg-cyan-950/30'
                        : 'border-[#343e5c] bg-[#171d2f] hover:border-[#4e5d88]'
                    }`}
                  >
                    <button
                      type="button"
                      aria-pressed={isSelected}
                      onClick={() => setSelectedSocketIdx(idx)}
                      className={`text-left flex-1 min-w-0 cursor-pointer touch-manipulation py-0.5 ${FOCUS_RING}`}
                    >
                      <div className="flex items-center gap-2 text-[11px] font-mono-num">
                        <span className="text-slate-400 font-semibold">
                          Ổ Khảm #{idx + 1}
                        </span>
                        {isSelected && (
                          <span className="px-1.5 py-0.5 text-[10px] font-sans font-bold bg-cyan-500/20 border border-cyan-400/70 text-cyan-200 whitespace-nowrap">
                            Đang chọn
                          </span>
                        )}
                      </div>

                      {gem && gemMeta && gemStatMeta ? (
                        <div className="mt-1 space-y-0.5">
                          <div className="text-sm font-bold text-white flex items-center gap-1.5">
                            <span
                              className={`inline-block w-2 h-2 shrink-0 border ${gemMeta.colorClass}`}
                              aria-hidden="true"
                            />
                            <span className="truncate">
                              {gemMeta.name} Cấp {gem.tier}
                            </span>
                          </div>
                          <div className="text-xs font-mono-num text-emerald-300">
                            +{gemMeta.tierValues[gem.tier]}
                            {gemStatMeta.suffix} {gemStatMeta.label}
                          </div>
                        </div>
                      ) : (
                        <div className="mt-1 text-xs sm:text-sm italic text-slate-400">
                          Ổ trống — Chọn ngọc để khảm
                        </div>
                      )}
                    </button>

                    {gem && (
                      <button
                        type="button"
                        onClick={() => handleUnsocketGem(idx)}
                        className={`pixel-btn shrink-0 w-full sm:w-auto min-h-[40px] px-3 py-2 text-xs font-bold font-mono-num cursor-pointer touch-manipulation ${FOCUS_RING} ${
                          canAffordUnsocket
                            ? 'border-rose-500/60 bg-rose-950/60 text-rose-200 hover:bg-rose-900/70'
                            : 'border-[#343e5c] bg-[#1c2236] text-slate-500'
                        }`}
                      >
                        Tháo ({unsocketCost}V)
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Right: Gem Inventory & 3->1 Fusion */}
          <div className="lg:col-span-7 bg-[#121624] border-2 border-[#343e5c] p-3.5 sm:p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#252d46] pb-2.5">
              <h3 className="font-pixel text-xs sm:text-sm text-white">
                Túi Ngọc ({gems.length})
              </h3>
              <span className="text-[11px] sm:text-xs font-mono-num text-cyan-300">
                Đích: Ổ #{safeSocketIdx + 1}
                {swapSocketCost > 0 ? ` · Phí thay ${swapSocketCost}V` : ' · Trống'}
              </span>
            </div>

            {gemGroups.length === 0 ? (
              <div className="p-6 text-center bg-[#171d2f] border-2 border-[#2a334e] text-xs sm:text-sm text-slate-300 leading-relaxed">
                Chưa có ngọc trong túi. Hãy vượt ải Boss, Tinh Anh hoặc leo Tháp Vô Tận để nhận ngọc!
              </div>
            ) : (
              <div className="space-y-2.5 lg:max-h-[460px] lg:overflow-y-auto lg:pr-1">
                {gemGroups.map((group) => {
                  const meta = GEM_META[group.type];
                  const statMeta = AFFIX_META[meta.stat];
                  const canFuse = group.count >= 3 && group.tier < 5;
                  const fuseCost = discountGold(getFuseCost(group.tier));
                  const canAffordSwap = gold >= swapSocketCost;
                  const canAffordFuse = gold >= fuseCost;

                  return (
                    <div
                      key={`${group.type}_${group.tier}`}
                      className={`border-2 p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${meta.colorClass}`}
                    >
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-bold text-white">
                            {meta.name} Cấp {group.tier}
                          </span>
                          <span className="px-1.5 py-0.5 text-[11px] font-mono-num font-bold bg-[#121624]/80 border border-current/40 whitespace-nowrap">
                            ×{group.count}
                          </span>
                        </div>
                        <div className="text-xs font-mono-num text-slate-200">
                          +{meta.tierValues[group.tier]}
                          {statMeta.suffix} {statMeta.label}
                        </div>
                      </div>

                      <div
                        className={`grid gap-2 w-full sm:w-auto sm:flex sm:items-center shrink-0 ${
                          canFuse ? 'grid-cols-2' : 'grid-cols-1'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => handleSocketGem(group.sample)}
                          className={`pixel-btn min-h-[44px] sm:min-h-[38px] px-2.5 sm:px-3 py-2 text-[11px] sm:text-xs font-bold inline-flex items-center justify-center gap-1 cursor-pointer touch-manipulation whitespace-nowrap ${FOCUS_RING} ${
                            canAffordSwap
                              ? 'bg-cyan-500 hover:bg-cyan-400 text-[#121624]'
                              : 'bg-[#262e47] border-[#343e5c] text-slate-400'
                          }`}
                        >
                          {swapSocketCost > 0 ? (
                            <>
                              <ArrowRightLeft
                                className="w-3.5 h-3.5 shrink-0"
                                aria-hidden="true"
                              />
                              <span className="font-mono-num">
                                Thay ({swapSocketCost}V)
                              </span>
                            </>
                          ) : (
                            <>
                              <Gem className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                              <span>Khảm</span>
                            </>
                          )}
                        </button>

                        {canFuse && (
                          <button
                            type="button"
                            onClick={() => handleFuseGem(group.type, group.tier)}
                            className={`pixel-btn min-h-[44px] sm:min-h-[38px] px-2.5 sm:px-3 py-2 text-[11px] sm:text-xs font-bold font-mono-num inline-flex items-center justify-center gap-1 cursor-pointer touch-manipulation whitespace-nowrap ${FOCUS_RING} ${
                              canAffordFuse
                                ? 'bg-amber-500 hover:bg-amber-400 text-[#121624]'
                                : 'bg-[#262e47] border-[#343e5c] text-slate-400'
                            }`}
                          >
                            <span>Ghép 3→1 ({fuseCost}V)</span>
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}
      {/* TAB 3: TẨY ẤN CƠ CHẾ (HARD GOLD SINK) */}
      {activeTab === 'mechanical' && (
        <div
          data-testid="forge-mechanical-panel"
          className="bg-[#121624] border-2 border-orange-500/60 p-4 sm:p-5 space-y-4"
        >
          <div className="space-y-1">
            <h3 className="font-pixel text-xs sm:text-sm text-orange-300">
              🔥 Tẩy Ấn Cơ Chế · {activeItem.nameVi ?? activeItem.name}
            </h3>
            <p className="text-xs text-slate-300 leading-relaxed">
              Ấn Cơ Chế tương tác trực tiếp với Thanh Nhịp Tập Trung, Khóa Chiêu, 3 Thế Đứng, Quái Hào Quang FSRS và Parallel Elo. Chi phí Vàng tăng lũy tiến sau mỗi lần tẩy trên cùng món đồ.
            </p>
          </div>

          {!mechanicalEligible || !activeMechanicalAffix ? (
            <div className="p-4 bg-[#181e30] border border-[#343e5c] text-xs sm:text-sm text-slate-300">
              Chỉ trang bị từ <strong>Bậc 3 trở lên</strong> (Cao Cấp / Sử Thi / Huyền Thoại) mới sở hữu Ấn Cơ Chế. Hãy chọn món bậc cao hơn ở thanh trang bị phía trên!
            </div>
          ) : (
            <div className="space-y-4">
              <div
                className="p-4 bg-[#181e30] border-2 space-y-1.5"
                style={{ borderColor: activeMechanicalAffix.accentColor }}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span
                    className="font-bold text-sm sm:text-base"
                    style={{ color: activeMechanicalAffix.accentColor }}
                  >
                    {activeMechanicalAffix.icon} {activeMechanicalAffix.nameVi}
                  </span>
                  <span className="px-2 py-0.5 text-[10px] font-mono-num uppercase font-bold bg-[#121624] border border-[#343e5c] text-slate-300">
                    {activeMechanicalAffix.group} · Đã tẩy {mechanicalRerollCount} lần
                  </span>
                </div>
                <p className="text-xs sm:text-sm text-slate-100 leading-relaxed">
                  {activeMechanicalAffix.shortDescVi}
                </p>
              </div>

              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
                <div className="text-xs sm:text-sm font-mono-num font-bold text-amber-300 flex items-center gap-1.5">
                  <Coins className="w-4 h-4 text-amber-400 shrink-0" aria-hidden="true" />
                  <span>
                    Chi phí tẩy kế tiếp: {mechanicalRerollCost.toLocaleString()} Vàng
                  </span>
                </div>
                <button
                  type="button"
                  data-testid="forge-reroll-affix-btn"
                  disabled={!canRerollMechanical}
                  onClick={handleRerollMechanicalAffix}
                  className={`pixel-btn min-h-[44px] px-5 py-2.5 bg-orange-500 hover:bg-orange-400 text-[#121624] font-bold text-xs sm:text-sm inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${FOCUS_RING}`}
                >
                  <RefreshCw className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>🔥 Tẩy Ấn Cơ Chế ({mechanicalRerollCost.toLocaleString()}V)</span>
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
