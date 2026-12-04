import React, { useState } from 'react';
import {
  CheckCircle2,
  Coins,
  Flame,
  Heart,
  HelpCircle,
  ScrollText,
  ShoppingBag,
  Sparkles,
  Swords,
  XCircle,
} from 'lucide-react';
import type { HeroSaveState } from '../types/game';
import type { TowerMysteryEvent } from '../utils/endlessTower';
import { sfx } from '../utils/sound';

export interface TowerEventResolution {
  nextFloor: number;
  finalHp: number;
  goldDelta: number;
  shardsDelta: number;
  scrollsDelta: number;
  gainedAugmentId?: string;
}

interface TowerEventModalProps {
  hero: HeroSaveState;
  nextFloor: number;
  currentHp: number;
  maxHp: number;
  event: TowerMysteryEvent;
  onCompleteEvent: (result: TowerEventResolution) => void;
}

export const TowerEventModal: React.FC<TowerEventModalProps> = ({
  hero,
  nextFloor,
  currentHp,
  maxHp,
  event,
  onCompleteEvent,
}) => {
  const [hp, setHp] = useState(currentHp);
  const [goldDelta, setGoldDelta] = useState(0);
  const [shardsDelta, setShardsDelta] = useState(0);
  const [scrollsDelta, setScrollsDelta] = useState(0);
  const [gainedAugmentId, setGainedAugmentId] = useState<string | undefined>(undefined);

  // Riddle state
  const [pickedRiddleOption, setPickedRiddleOption] = useState<number | null>(null);
  // Shrine state
  const [shrineChosen, setShrineChosen] = useState(false);
  // Merchant purchased flags
  const [boughtIds, setBoughtIds] = useState<string[]>([]);
  const [statusLog, setStatusLog] = useState<string | null>(null);

  const availableGold = hero.gold + goldDelta;

  const handleRiddlePick = (idx: number) => {
    if (pickedRiddleOption !== null || !event.riddle) return;
    setPickedRiddleOption(idx);
    const isRight = idx === event.riddle.correctIndex;
    if (isRight) {
      sfx.lootDrop(hero.soundEnabled);
      const heal = Math.round(maxHp * 0.2);
      setHp((prev) => Math.min(maxHp, prev + heal));
      setGoldDelta((g) => g + 90);
      setShardsDelta((s) => s + 3);
      setScrollsDelta((c) => c + 1);
      setStatusLog(
        `Chính xác! Rương bật mở: +90 Vàng, +3 Mảnh Cổ Ngữ, +1 Cuộn Gợi Ý & hồi +${heal} HP.`
      );
    } else {
      sfx.monsterHit(hero.soundEnabled);
      setHp((prev) => Math.max(10, prev - 12));
      setStatusLog(
        'Sai đáp án! Bẫy cổ ngữ kích hoạt (-12 HP) và chiếc rương khóa chặt lại.'
      );
    }
  };

  const handleShrineSacrifice = () => {
    if (shrineChosen || !event.offeredAugment) return;
    sfx.augmentPick(hero.soundEnabled);
    const costHp = Math.max(10, Math.round(hp * 0.25));
    setHp((prev) => Math.max(10, prev - costHp));
    setGainedAugmentId(event.offeredAugment.id);
    setShrineChosen(true);
    setStatusLog(
      `Bạn hiến tế ${costHp} HP và nhận được Lõi "${event.offeredAugment.nameVi}"!`
    );
  };

  const handleShrineHeal = () => {
    if (shrineChosen) return;
    sfx.purify(hero.soundEnabled);
    const heal = Math.round(maxHp * 0.4);
    setHp((prev) => Math.min(maxHp, prev + heal));
    setShrineChosen(true);
    setStatusLog(`Ánh sáng cổ ngữ chữa lành +${heal} HP cho bạn!`);
  };

  const handleMerchantBuy = (dealId: 'potion' | 'scrolls' | 'augment') => {
    if (boughtIds.includes(dealId)) return;

    if (dealId === 'potion') {
      if (availableGold < 45) return;
      sfx.purify(hero.soundEnabled);
      const heal = Math.round(maxHp * 0.5);
      setGoldDelta((g) => g - 45);
      setHp((prev) => Math.min(maxHp, prev + heal));
      setBoughtIds((prev) => [...prev, dealId]);
      setStatusLog(`Đã uống Bình Hồi Máu (+${heal} HP)!`);
    } else if (dealId === 'scrolls') {
      if (availableGold < 40) return;
      sfx.lootDrop(hero.soundEnabled);
      setGoldDelta((g) => g - 40);
      setScrollsDelta((c) => c + 2);
      setBoughtIds((prev) => [...prev, dealId]);
      setStatusLog('Đã mua +2 Cuộn Gợi Ý!');
    } else if (dealId === 'augment' && event.offeredAugment) {
      if (availableGold < 85) return;
      sfx.augmentPick(hero.soundEnabled);
      setGoldDelta((g) => g - 85);
      setGainedAugmentId(event.offeredAugment.id);
      setBoughtIds((prev) => [...prev, dealId]);
      setStatusLog(`Đã mua Lõi Nâng Cấp "${event.offeredAugment.nameVi}"!`);
    }
  };

  const canProceed =
    event.kind === 'wandering_merchant' ||
    (event.kind === 'riddle_chest' && pickedRiddleOption !== null) ||
    (event.kind === 'sacrifice_shrine' && shrineChosen);

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="pixel-panel-elevated w-full max-w-2xl max-h-[92vh] overflow-y-auto p-6 space-y-5 bg-[#181e30]">
        {/* Header */}
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#343e5c] pb-4">
          <div className="flex items-center gap-3">
            {event.kind === 'riddle_chest' && (
              <HelpCircle className="w-7 h-7 text-amber-400 shrink-0" />
            )}
            {event.kind === 'sacrifice_shrine' && (
              <Flame className="w-7 h-7 text-rose-400 shrink-0" />
            )}
            {event.kind === 'wandering_merchant' && (
              <ShoppingBag className="w-7 h-7 text-emerald-400 shrink-0" />
            )}
            <div>
              <div className="text-[11px] font-mono-num text-amber-300 font-bold">
                PHÒNG SỰ KIỆN BÍ ẨN · TRƯỚC TẦNG {nextFloor}
              </div>
              <h2 className="font-pixel text-lg text-white">{event.titleVi}</h2>
              <p className="text-xs text-slate-400">{event.subtitleVi}</p>
            </div>
          </div>

          <div className="flex items-center gap-3 text-xs font-mono-num bg-[#121624] border border-[#343e5c] px-3 py-2">
            <span className="text-emerald-400 flex items-center gap-1 font-bold">
              <Heart className="w-3.5 h-3.5" />
              {hp}/{maxHp}
            </span>
            <span className="text-amber-400 flex items-center gap-1 font-bold">
              <Coins className="w-3.5 h-3.5" />
              {availableGold}V
            </span>
          </div>
        </div>

        {/* EVENT 1: RIDDLE CHEST */}
        {event.kind === 'riddle_chest' && event.riddle && (
          <div className="space-y-4">
            <div className="p-4 bg-[#121624] border border-amber-500/50 space-y-2">
              <div className="text-xs text-amber-300 font-semibold">
                Câu đố Thành ngữ trên ổ khóa:
              </div>
              <div className="font-pixel text-lg text-white">
                &ldquo;{event.riddle.idiomEn}&rdquo;
              </div>
              <p className="text-sm text-slate-200">{event.riddle.questionVi}</p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {event.riddle.options.map((opt, idx) => {
                let cls =
                  'bg-[#262e47] hover:bg-[#323d5e] border-[#414d70] text-slate-100';
                if (pickedRiddleOption !== null) {
                  if (idx === event.riddle!.correctIndex) {
                    cls = 'bg-emerald-950/70 border-emerald-400 text-emerald-100';
                  } else if (idx === pickedRiddleOption) {
                    cls = 'bg-rose-950/70 border-rose-400 text-rose-100';
                  } else {
                    cls = 'bg-[#1c2236] border-[#2c3654] text-slate-500';
                  }
                }
                return (
                  <button
                    key={opt}
                    type="button"
                    disabled={pickedRiddleOption !== null}
                    onClick={() => handleRiddlePick(idx)}
                    className={`text-left p-3.5 border-2 text-xs sm:text-sm font-medium cursor-pointer disabled:cursor-default ${cls}`}
                  >
                    <span className="font-mono-num text-amber-400 mr-2">
                      {String.fromCharCode(65 + idx)}.
                    </span>
                    {opt}
                  </button>
                );
              })}
            </div>

            {pickedRiddleOption !== null && (
              <div className="text-xs text-slate-300 bg-[#121624] border border-[#343e5c] p-3">
                <strong>Giải thích:</strong> {event.riddle.explanationVi}
              </div>
            )}
          </div>
        )}

        {/* EVENT 2: SACRIFICE SHRINE */}
        {event.kind === 'sacrifice_shrine' && event.offeredAugment && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <button
              type="button"
              disabled={shrineChosen}
              onClick={handleShrineSacrifice}
              className="p-4 bg-[#121624] border-2 border-rose-500/60 hover:border-rose-400 text-left space-y-2.5 cursor-pointer disabled:opacity-50 disabled:cursor-default"
            >
              <div className="flex items-center justify-between text-xs font-bold text-rose-300">
                <span className="flex items-center gap-1.5">
                  <Flame className="w-4 h-4" />
                  Hiến tế 25% HP (-{Math.max(10, Math.round(hp * 0.25))} HP)
                </span>
                <span className="uppercase font-mono-num text-[10px]">
                  {event.offeredAugment.rarity}
                </span>
              </div>
              <div className="font-semibold text-base text-white">
                Nhận ngay: {event.offeredAugment.nameVi}
              </div>
              <p className="text-xs text-slate-300 leading-relaxed">
                {event.offeredAugment.descriptionVi}
              </p>
            </button>

            <button
              type="button"
              disabled={shrineChosen}
              onClick={handleShrineHeal}
              className="p-4 bg-[#121624] border-2 border-emerald-500/60 hover:border-emerald-400 text-left space-y-2.5 cursor-pointer disabled:opacity-50 disabled:cursor-default"
            >
              <div className="flex items-center gap-1.5 text-xs font-bold text-emerald-300">
                <Heart className="w-4 h-4" />
                <span>Cầu nguyện an toàn</span>
              </div>
              <div className="font-semibold text-base text-white">
                Hồi phục +{Math.round(maxHp * 0.4)} HP (40% HP tối đa)
              </div>
              <p className="text-xs text-slate-300 leading-relaxed">
                Không đánh đổi máu. Hồi phục thể lực mạnh mẽ để chuẩn bị cho các tầng Boss phía trước.
              </p>
            </button>
          </div>
        )}

        {/* EVENT 3: WANDERING MERCHANT */}
        {event.kind === 'wandering_merchant' && (
          <div className="space-y-3">
            <div className="p-3.5 bg-[#121624] border border-[#343e5c] flex flex-wrap items-center justify-between gap-3">
              <div className="space-y-0.5">
                <div className="font-semibold text-sm text-emerald-300 flex items-center gap-1.5">
                  <Heart className="w-4 h-4" />
                  Bình Hồi Máu Cổ Ngữ (+50% HP tối đa)
                </div>
                <div className="text-xs text-slate-400">
                  Hồi ngay +{Math.round(maxHp * 0.5)} HP trong lượt leo Tháp này.
                </div>
              </div>
              <button
                type="button"
                disabled={boughtIds.includes('potion') || availableGold < 45}
                onClick={() => handleMerchantBuy('potion')}
                className="pixel-btn px-3.5 py-2 bg-emerald-500 hover:bg-emerald-400 text-[#121624] text-xs font-bold font-mono-num cursor-pointer disabled:opacity-45"
              >
                {boughtIds.includes('potion') ? 'Đã mua' : 'Mua (45 Vàng)'}
              </button>
            </div>

            <div className="p-3.5 bg-[#121624] border border-[#343e5c] flex flex-wrap items-center justify-between gap-3">
              <div className="space-y-0.5">
                <div className="font-semibold text-sm text-amber-300 flex items-center gap-1.5">
                  <ScrollText className="w-4 h-4" />
                  Gói +2 Cuộn Gợi Ý
                </div>
                <div className="text-xs text-slate-400">
                  Tích trữ Cuộn Gợi Ý giá ưu đãi ngay trong Tháp.
                </div>
              </div>
              <button
                type="button"
                disabled={boughtIds.includes('scrolls') || availableGold < 40}
                onClick={() => handleMerchantBuy('scrolls')}
                className="pixel-btn px-3.5 py-2 bg-amber-500 hover:bg-amber-400 text-[#121624] text-xs font-bold font-mono-num cursor-pointer disabled:opacity-45"
              >
                {boughtIds.includes('scrolls') ? 'Đã mua' : 'Mua (40 Vàng)'}
              </button>
            </div>

            {event.offeredAugment && (
              <div className="p-3.5 bg-[#121624] border border-sky-500/50 flex flex-wrap items-center justify-between gap-3">
                <div className="space-y-0.5 max-w-md">
                  <div className="font-semibold text-sm text-sky-300 flex items-center gap-1.5">
                    <Sparkles className="w-4 h-4" />
                    Lõi Nâng Cấp: {event.offeredAugment.nameVi}
                  </div>
                  <div className="text-xs text-slate-300">
                    {event.offeredAugment.descriptionVi}
                  </div>
                </div>
                <button
                  type="button"
                  disabled={boughtIds.includes('augment') || availableGold < 85}
                  onClick={() => handleMerchantBuy('augment')}
                  className="pixel-btn px-3.5 py-2 bg-sky-500 hover:bg-sky-400 text-[#121624] text-xs font-bold font-mono-num cursor-pointer disabled:opacity-45"
                >
                  {boughtIds.includes('augment') ? 'Đã mua' : 'Mua (85 Vàng)'}
                </button>
              </div>
            )}
          </div>
        )}

        {/* Status Log */}
        {statusLog && (
          <div className="p-3 bg-emerald-950/50 border border-emerald-500/60 text-emerald-200 text-xs sm:text-sm flex items-center gap-2">
            {statusLog.includes('Sai đáp án') ? (
              <XCircle className="w-4 h-4 text-rose-400 shrink-0" />
            ) : (
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
            )}
            <span>{statusLog}</span>
          </div>
        )}

        {/* Footer Continue Button */}
        <div className="flex justify-end pt-2 border-t border-[#2c3654]">
          <button
            type="button"
            disabled={!canProceed}
            onClick={() =>
              onCompleteEvent({
                nextFloor,
                finalHp: hp,
                goldDelta,
                shardsDelta,
                scrollsDelta,
                gainedAugmentId,
              })
            }
            className="pixel-btn inline-flex items-center gap-2 px-5 py-2.5 bg-amber-500 hover:bg-amber-400 text-[#121624] text-sm font-bold cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
          >
            <Swords className="w-4 h-4" />
            <span>Tiến lên Tầng {nextFloor}</span>
          </button>
        </div>
      </div>
    </div>
  );
};