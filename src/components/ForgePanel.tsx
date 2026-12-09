import { useMemo, useState } from 'react';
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
import {
  ensureForgeFields,
  fuseThreeGems,
  getFuseCost,
  getReforgeCost,
  getUnsocketCost,
  rollReforgedAffixes,
} from '../utils/forgeSystem';

interface ForgePanelProps<T extends ForgeableEquipment> {
  equipments: T[];
  gems: GemItem[];
  gold: number;
  shards: number;
  onUpdateEquipment: (updated: T) => void;
  onUpdateGems: (nextGems: GemItem[]) => void;
  onSpendResources: (goldCost: number, shardCost: number) => void;
  onClose?: () => void;
}

const RARITY_STYLE: Record<RarityTier, string> = {
  common: 'text-slate-300 border-slate-600/60 bg-slate-800/60',
  rare: 'text-sky-300 border-sky-500/50 bg-sky-950/50',
  epic: 'text-purple-300 border-purple-500/50 bg-purple-950/50',
  legendary: 'text-amber-300 border-amber-400/60 bg-amber-950/50',
};

const RARITY_LABEL: Record<RarityTier, string> = {
  common: 'Thường',
  rare: 'Hiếm',
  epic: 'Sử Thi',
  legendary: 'Truyền Thuyết',
};

export function ForgePanel<T extends ForgeableEquipment>({
  equipments,
  gems,
  gold,
  shards,
  onUpdateEquipment,
  onUpdateGems,
  onSpendResources,
  onClose,
}: ForgePanelProps<T>) {
  const normalizedList = useMemo(() => equipments.map((e) => ensureForgeFields(e)), [equipments]);
  const [selectedId, setSelectedId] = useState<string>(normalizedList[0]?.id ?? '');
  const [activeTab, setActiveTab] = useState<'reforge' | 'socket'>('reforge');
  const [pendingAffixes, setPendingAffixes] = useState<EquipmentAffix[] | null>(null);
  const [selectedSocketIdx, setSelectedSocketIdx] = useState<number>(0);
  const [notice, setNotice] = useState<string>('');

  const activeItem = useMemo(
    () => normalizedList.find((e) => e.id === selectedId) ?? normalizedList[0] ?? null,
    [normalizedList, selectedId]
  );

  // Gom nhóm ngọc để hiển thị số lượng và nút Ghép 3->1
  const gemGroups = useMemo(() => {
    const map = new Map<string, { type: GemType; tier: GemTier; count: number; sample: GemItem }>();
    for (const gem of gems) {
      const key = `${gem.type}_${gem.tier}`;
      const existing = map.get(key);
      if (existing) {
        existing.count += 1;
      } else {
        map.set(key, { type: gem.type, tier: gem.tier, count: 1, sample: gem });
      }
    }
    return Array.from(map.values()).sort((a, b) => b.tier - a.tier || a.type.localeCompare(b.type));
  }, [gems]);

  if (!activeItem) {
    return (
      <div className="rounded-xl border border-slate-700 bg-[#121624] p-6 text-center text-slate-300">
        Chưa có trang bị nào trong kho để rèn.
      </div>
    );
  }

  const affixes = activeItem.affixes ?? [];
  const sockets = activeItem.sockets ?? [];
  const lockedCount = affixes.filter((a) => a.locked).length;
  const reforgeCost = getReforgeCost(affixes);
  const canAffordReforge = gold >= reforgeCost.gold && shards >= reforgeCost.shards;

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
      affixes: affixes.map((a) => (a.id === affixId ? { ...a, locked: !a.locked } : a)),
    };
    onUpdateEquipment(updated);
    setNotice('');
  };

  const handleReforge = () => {
    if (!canAffordReforge) {
      setNotice('Không đủ Vàng hoặc Mảnh Linh Thạch để tẩy dòng.');
      return;
    }
    onSpendResources(reforgeCost.gold, reforgeCost.shards);
    setPendingAffixes(rollReforgedAffixes(affixes));
    setNotice('Đã tẩy dòng mới! Hãy so sánh và chọn giữ cũ hoặc áp dụng.');
  };

  const handleAcceptPending = () => {
    if (!pendingAffixes) return;
    onUpdateEquipment({ ...activeItem, affixes: pendingAffixes });
    setPendingAffixes(null);
    setNotice('Đã áp dụng bộ dòng phụ mới cho trang bị!');
  };

  const handleDiscardPending = () => {
    setPendingAffixes(null);
    setNotice('Đã giữ nguyên dòng phụ ban đầu.');
  };

  const handleSocketGem = (gem: GemItem) => {
    const currentInSlot = sockets[selectedSocketIdx];
    const nextSockets = [...sockets];
    nextSockets[selectedSocketIdx] = gem;

    const remainingGems = gems.filter((g) => g.id !== gem.id);
    if (currentInSlot) {
      remainingGems.push(currentInSlot);
    }

    onUpdateEquipment({ ...activeItem, sockets: nextSockets });
    onUpdateGems(remainingGems);
    setNotice(`Đã khảm ${GEM_META[gem.type].name} Cấp ${gem.tier} vào Ổ #${selectedSocketIdx + 1}.`);
  };

  const handleUnsocketGem = (slotIdx: number) => {
    const current = sockets[slotIdx];
    if (!current) return;
    const cost = getUnsocketCost(current.tier);
    if (gold < cost) {
      setNotice(`Cần ${cost} Vàng để tháo ${GEM_META[current.type].name} Cấp ${current.tier}.`);
      return;
    }

    const nextSockets = [...sockets];
    nextSockets[slotIdx] = null;
    onSpendResources(cost, 0);
    onUpdateEquipment({ ...activeItem, sockets: nextSockets });
    onUpdateGems([...gems, current]);
    setNotice(`Đã tháo ${GEM_META[current.type].name} Cấp ${current.tier} về túi đồ.`);
  };

  const handleFuseGem = (type: GemType, tier: GemTier) => {
    const cost = getFuseCost(tier);
    if (gold < cost) {
      setNotice(`Cần ${cost} Vàng để ghép 3 viên ${GEM_META[type].name} Cấp ${tier}.`);
      return;
    }
    const result = fuseThreeGems(gems, type, tier);
    if (!result.ok) {
      setNotice(result.error ?? 'Không thể ghép ngọc.');
      return;
    }
    onSpendResources(cost, 0);
    onUpdateGems(result.nextInventory);
    setNotice(`Ghép thành công 1 viên ${GEM_META[type].name} Cấp ${tier + 1}!`);
  };

  return (
    <div className="mx-auto w-full max-w-4xl rounded-2xl border border-slate-700/80 bg-[#121624] p-4 text-slate-100 shadow-2xl sm:p-6">
      {/* Header */}
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-3">
        <div>
          <h2 className="text-lg font-bold tracking-wide text-amber-400 sm:text-xl">
            LÒ RÈN: TẨY DÒNG & KHẢM NGỌC
          </h2>
          <p className="text-xs text-slate-400">
            Tinh luyện dòng phụ bằng Mảnh Linh Thạch và khảm ngọc cường hóa chỉ số chiến đấu
          </p>
        </div>
        <div className="flex items-center gap-3 text-sm font-semibold">
          <span className="rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 py-1 text-amber-300">
            Vàng: {gold.toLocaleString()}
          </span>
          <span className="rounded-lg border border-cyan-500/40 bg-cyan-500/10 px-3 py-1 text-cyan-300">
            Linh Thạch: {shards}
          </span>
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-slate-700 bg-slate-800 px-3 py-1 text-slate-300 hover:bg-slate-700"
            >
              Đóng
            </button>
          )}
        </div>
      </div>

      {/* Chọn trang bị */}
      <div className="mb-4 flex gap-2 overflow-x-auto pb-1">
        {normalizedList.map((item) => {
          const isSelected = item.id === activeItem.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setSelectedId(item.id);
                setPendingAffixes(null);
                setSelectedSocketIdx(0);
                setNotice('');
              }}
              className={`shrink-0 rounded-xl border px-3 py-2 text-left text-xs transition sm:text-sm ${
                isSelected
                  ? 'border-amber-400 bg-amber-500/15 text-amber-200'
                  : 'border-slate-700 bg-slate-900/70 text-slate-300 hover:border-slate-500'
              }`}
            >
              <div className="font-semibold">{item.nameVi ?? item.name}</div>
              <div className="text-[11px] text-slate-400">{item.slot}</div>
            </button>
          );
        })}
      </div>

      {/* Chuyển Tab */}
      <div className="mb-4 grid grid-cols-2 gap-2 rounded-xl bg-slate-900/80 p-1">
        <button
          type="button"
          onClick={() => setActiveTab('reforge')}
          className={`rounded-lg py-2 text-sm font-semibold transition ${
            activeTab === 'reforge'
              ? 'bg-amber-500 text-slate-950'
              : 'text-slate-300 hover:bg-slate-800'
          }`}
        >
          1. Tẩy Dòng Phụ
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('socket')}
          className={`rounded-lg py-2 text-sm font-semibold transition ${
            activeTab === 'socket'
              ? 'bg-cyan-500 text-slate-950'
              : 'text-slate-300 hover:bg-slate-800'
          }`}
        >
          2. Khảm & Ghép Ngọc ({gems.length})
        </button>
      </div>

      {notice && (
        <div className="mb-4 rounded-lg border border-indigo-500/40 bg-indigo-950/40 px-3 py-2 text-xs text-indigo-200 sm:text-sm">
          {notice}
        </div>
      )}

      {/* TAB 1: TẨY DÒNG */}
      {activeTab === 'reforge' && (
        <div className="space-y-4">
          <div className={`grid gap-4 ${pendingAffixes ? 'md:grid-cols-2' : 'grid-cols-1'}`}>
            {/* Cột dòng hiện tại */}
            <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-4">
              <div className="mb-3 flex items-center justify-between">
                <h3 className="text-sm font-bold text-slate-200">Dòng hiện tại</h3>
                <span className="text-xs text-slate-400">
                  Bấm khóa để giữ dòng đẹp (tối đa {affixes.length - 1})
                </span>
              </div>
              <div className="space-y-2">
                {affixes.map((affix) => {
                  const meta = AFFIX_META[affix.stat];
                  return (
                    <div
                      key={affix.id}
                      className={`flex items-center justify-between rounded-lg border px-3 py-2 text-sm ${RARITY_STYLE[affix.tier]}`}
                    >
                      <div>
                        <span className="font-semibold">
                          +{affix.value}
                          {meta.suffix} {meta.label}
                        </span>
                        <span className="ml-2 text-xs opacity-75">[{RARITY_LABEL[affix.tier]}]</span>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleToggleLock(affix.id)}
                        className={`rounded-md border px-2 py-1 text-xs font-medium transition ${
                          affix.locked
                            ? 'border-amber-400 bg-amber-500/20 text-amber-200'
                            : 'border-slate-600 bg-slate-800/80 text-slate-300 hover:border-slate-400'
                        }`}
                      >
                        {affix.locked ? 'Đã khóa' : 'Khóa'}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Cột kết quả vừa tẩy để so sánh */}
            {pendingAffixes && (
              <div className="rounded-xl border border-amber-500/50 bg-amber-950/20 p-4">
                <h3 className="mb-3 text-sm font-bold text-amber-300">Kết quả vừa tẩy (Chưa lưu)</h3>
                <div className="space-y-2">
                  {pendingAffixes.map((affix) => {
                    const meta = AFFIX_META[affix.stat];
                    return (
                      <div
                        key={affix.id}
                        className={`flex items-center justify-between rounded-lg border px-3 py-2 text-sm ${RARITY_STYLE[affix.tier]}`}
                      >
                        <div>
                          <span className="font-semibold">
                            +{affix.value}
                            {meta.suffix} {meta.label}
                          </span>
                          <span className="ml-2 text-xs opacity-75">[{RARITY_LABEL[affix.tier]}]</span>
                        </div>
                        {affix.locked && (
                          <span className="text-xs font-semibold text-amber-300">Giữ nguyên</span>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {/* Thanh hành động Tẩy Dòng */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-800 bg-slate-900/70 p-3">
            <div className="text-xs text-slate-300 sm:text-sm">
              Chi phí 1 lần tẩy:{' '}
              <span className="font-bold text-amber-300">{reforgeCost.gold} Vàng</span> +{' '}
              <span className="font-bold text-cyan-300">{reforgeCost.shards} Linh Thạch</span>
            </div>
            <div className="flex flex-wrap gap-2">
              {pendingAffixes ? (
                <>
                  <button
                    type="button"
                    onClick={handleDiscardPending}
                    className="rounded-lg border border-slate-600 bg-slate-800 px-4 py-2 text-sm font-semibold text-slate-200 hover:bg-slate-700"
                  >
                    Giữ dòng cũ
                  </button>
                  <button
                    type="button"
                    onClick={handleAcceptPending}
                    className="rounded-lg bg-emerald-500 px-4 py-2 text-sm font-bold text-slate-950 hover:bg-emerald-400"
                  >
                    Áp dụng dòng mới
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  disabled={!canAffordReforge}
                  onClick={handleReforge}
                  className="rounded-lg bg-amber-500 px-5 py-2 text-sm font-bold text-slate-950 transition hover:bg-amber-400 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  Tẩy Dòng Ngay
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: KHẢM & GHÉP NGỌC */}
      {activeTab === 'socket' && (
        <div className="grid gap-4 md:grid-cols-2">
          {/* Cột trái: Ổ khảm trên trang bị */}
          <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-4">
            <h3 className="mb-3 text-sm font-bold text-slate-200">
              Ổ khảm trên {activeItem.nameVi ?? activeItem.name}
            </h3>
            <div className="space-y-2.5">
              {sockets.map((gem, idx) => {
                const isSelected = selectedSocketIdx === idx;
                return (
                  <div
                    key={idx}
                    onClick={() => setSelectedSocketIdx(idx)}
                    className={`flex cursor-pointer items-center justify-between rounded-xl border p-3 transition ${
                      isSelected
                        ? 'border-cyan-400 bg-cyan-950/30'
                        : 'border-slate-700 bg-slate-900 hover:border-slate-500'
                    }`}
                  >
                    <div>
                      <div className="text-xs text-slate-400">Ổ Khảm #{idx + 1}</div>
                      {gem ? (
                        <div className="mt-0.5 text-sm font-semibold text-slate-100">
                          {GEM_META[gem.type].name} Cấp {gem.tier}{' '}
                          <span className="text-xs text-emerald-300">
                            (+{GEM_META[gem.type].tierValues[gem.tier]}
                            {AFFIX_META[GEM_META[gem.type].stat].suffix}{' '}
                            {AFFIX_META[GEM_META[gem.type].stat].label})
                          </span>
                        </div>
                      ) : (
                        <div className="mt-0.5 text-sm italic text-slate-500">
                          Trống — Chọn ngọc bên phải để khảm
                        </div>
                      )}
                    </div>
                    {gem && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleUnsocketGem(idx);
                        }}
                        className="rounded-lg border border-rose-500/40 bg-rose-500/10 px-2.5 py-1 text-xs font-semibold text-rose-300 hover:bg-rose-500/20"
                      >
                        Tháo ({getUnsocketCost(gem.tier)}V)
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Cột phải: Túi Ngọc & Ghép 3->1 */}
          <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-4">
            <h3 className="mb-3 text-sm font-bold text-slate-200">
              Túi Ngọc (Bấm Khảm vào Ổ #{selectedSocketIdx + 1})
            </h3>
            {gemGroups.length === 0 ? (
              <p className="text-sm text-slate-400">
                Chưa có ngọc trong túi. Hãy vượt ải hoặc leo Tháp Vô Tận để nhận ngọc.
              </p>
            ) : (
              <div className="max-h-72 space-y-2 overflow-y-auto pr-1">
                {gemGroups.map((group) => {
                  const meta = GEM_META[group.type];
                  const statMeta = AFFIX_META[meta.stat];
                  const canFuse = group.count >= 3 && group.tier < 5;
                  return (
                    <div
                      key={`${group.type}_${group.tier}`}
                      className={`flex flex-wrap items-center justify-between gap-2 rounded-xl border p-2.5 ${meta.colorClass}`}
                    >
                      <div>
                        <div className="text-sm font-bold">
                          {meta.name} Cấp {group.tier} ×{group.count}
                        </div>
                        <div className="text-xs opacity-90">
                          +{meta.tierValues[group.tier]}
                          {statMeta.suffix} {statMeta.label}
                        </div>
                      </div>
                      <div className="flex gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleSocketGem(group.sample)}
                          className="rounded-lg bg-cyan-500 px-2.5 py-1 text-xs font-bold text-slate-950 hover:bg-cyan-400"
                        >
                          Khảm
                        </button>
                        {canFuse && (
                          <button
                            type="button"
                            onClick={() => handleFuseGem(group.type, group.tier)}
                            className="rounded-lg bg-amber-500 px-2.5 py-1 text-xs font-bold text-slate-950 hover:bg-amber-400"
                          >
                            Ghép 3→1 ({getFuseCost(group.tier)}V)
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
    </div>
  );
}