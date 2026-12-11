import React, { useEffect, useState } from 'react';
import { CheckCircle2, Flame, Shield, Sparkles, X } from 'lucide-react';
import type {
  UnlockEffectType,
  UnlockMilestoneDefinition,
} from '../utils/featureUnlocks';
import {
  playClick,
  playTypewriterBeep,
  playUnlockArcane,
  playUnlockEmber,
  playUnlockSealShatter,
} from '../utils/sfx8bit';
import { GuardianNpcPortrait } from './GuardianNpcPortrait';

export { GuardianNpcPortrait };

interface AreaUnlockCeremonyModalProps {
  milestone: UnlockMilestoneDefinition;
  queuePosition?: number;
  queueTotal?: number;
  isReplay?: boolean;
  onAccept: () => void;
}

function playCeremonySfx(effectType: UnlockEffectType): void {
  if (effectType === 'arcane_circle') {
    playUnlockArcane();
  } else if (effectType === 'scroll_ember') {
    playUnlockEmber();
  } else {
    playUnlockSealShatter();
  }
}

const ARCANE_STARS = [
  { x: '-62px', y: '-54px', color: '#fde047', delay: '0s' },
  { x: '66px', y: '-48px', color: '#d8b4fe', delay: '0.25s' },
  { x: '-72px', y: '24px', color: '#c084fc', delay: '0.5s' },
  { x: '70px', y: '34px', color: '#fbbf24', delay: '0.75s' },
  { x: '0px', y: '-68px', color: '#fef08a', delay: '1s' },
  { x: '18px', y: '62px', color: '#e879f9', delay: '1.25s' },
];

const SCROLL_EMBERS = [
  { left: '12%', drift: '-10px', color: '#fb923c', delay: '0s' },
  { left: '28%', drift: '12px', color: '#fde047', delay: '0.4s' },
  { left: '46%', drift: '-8px', color: '#f59e0b', delay: '0.8s' },
  { left: '66%', drift: '14px', color: '#fdba74', delay: '1.15s' },
  { left: '84%', drift: '-12px', color: '#fef08a', delay: '1.5s' },
];

const SEAL_SHARDS = [
  { x: '-68px', y: '-52px', rot: '-130deg', color: '#34d399', delay: '0s' },
  { x: '72px', y: '-44px', rot: '145deg', color: '#fbbf24', delay: '0.18s' },
  { x: '-76px', y: '38px', rot: '-95deg', color: '#6ee7b7', delay: '0.35s' },
  { x: '68px', y: '46px', rot: '110deg', color: '#fde047', delay: '0.52s' },
  { x: '8px', y: '-70px', rot: '180deg', color: '#10b981', delay: '0.7s' },
  { x: '-16px', y: '68px', rot: '-165deg', color: '#f59e0b', delay: '0.88s' },
];

export const AreaUnlockCeremonyModal: React.FC<AreaUnlockCeremonyModalProps> = ({
  milestone,
  queuePosition = 1,
  queueTotal = 1,
  isReplay = false,
  onAccept,
}) => {
  const fullGreeting = milestone.npc.greetingVi;
  const [typedLen, setTypedLen] = useState(0);
  const [effectKey, setEffectKey] = useState(0);

  // Phát âm thanh 8-bit riêng + chạy typewriter khi đổi mốc
  useEffect(() => {
    setTypedLen(0);
    setEffectKey((k) => k + 1);
    playCeremonySfx(milestone.effectType);

    const prefersReduced =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (prefersReduced) {
      setTypedLen(fullGreeting.length);
      return;
    }

    let index = 0;
    const timer = window.setInterval(() => {
      index += 2;
      if (index >= fullGreeting.length) {
        setTypedLen(fullGreeting.length);
        window.clearInterval(timer);
        return;
      }
      setTypedLen(index);
      if (index % 10 === 0) {
        playTypewriterBeep('narrator');
      }
    }, 24);

    return () => window.clearInterval(timer);
  }, [milestone.id, milestone.effectType, fullGreeting]);

  const isTypingDone = typedLen >= fullGreeting.length;
  const displayedGreeting = fullGreeting.slice(0, typedLen);

  const effectBadgeLabel =
    milestone.effectType === 'arcane_circle'
      ? 'VÒNG TRẬN CỔ NGỮ KHAI MỞ'
      : milestone.effectType === 'scroll_ember'
        ? 'CUỘN THƯ HỌC GIẢ KHAI ẤN'
        : 'PHONG ẤN VIỄN CHINH NỨT VỠ';

  const headerBorderStyle = {
    borderColor: milestone.accentColor,
  };

  const handleAcceptClick = () => {
    playClick();
    onAccept();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="area-unlock-title"
      className="fixed inset-0 z-[70] bg-[#070a12]/90 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5 overflow-y-auto"
    >
      <div
        key={`${milestone.id}-${effectKey}`}
        className={`pixel-panel relative w-full max-w-2xl bg-[#121624] border-2 overflow-hidden shadow-[0_18px_48px_rgba(0,0,0,0.88)] my-auto ${
          milestone.effectType === 'seal_shatter' ? 'ceremony-seal-shake' : ''
        }`}
        style={headerBorderStyle}
      >
        {/* Effect 3 bright flash overlay */}
        {milestone.effectType === 'seal_shatter' && (
          <div
            aria-hidden="true"
            className="ceremony-seal-flash pointer-events-none absolute inset-0 z-30 bg-gradient-to-br from-emerald-300/75 via-amber-200/60 to-transparent"
          />
        )}

        {/* Top Ceremony Stage Visual */}
        <div
          className={`relative px-4 sm:px-6 pt-5 pb-4 border-b-2 border-[#2c3654] overflow-hidden ${
            milestone.effectType === 'arcane_circle'
              ? 'bg-gradient-to-b from-[#1f1338] via-[#17162d] to-[#121624]'
              : milestone.effectType === 'scroll_ember'
                ? 'bg-gradient-to-b from-[#2b1a12] via-[#1d1826] to-[#121624]'
                : 'bg-gradient-to-b from-[#0e2a26] via-[#132030] to-[#121624]'
          }`}
        >
          {/* Close button only in replay mode */}
          {isReplay && (
            <button
              type="button"
              onClick={handleAcceptClick}
              aria-label="Đóng cửa sổ xem lại"
              className="absolute top-3 right-3 z-20 pixel-btn px-2 py-1 bg-[#1c2236] hover:bg-[#262e47] border-[#343e5c] text-slate-300 hover:text-white cursor-pointer"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          )}

          {/* Effect-specific animated layers */}
          {milestone.effectType === 'arcane_circle' && (
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 flex items-center justify-center overflow-hidden"
            >
              <div className="ceremony-arcane-ring w-44 h-44 rounded-full border-2 border-dashed border-purple-400/55 shadow-[0_0_28px_rgba(192,132,252,0.35)]" />
              <div className="ceremony-arcane-ring-inner absolute w-32 h-32 border-2 border-amber-300/45 rotate-45" />
              {ARCANE_STARS.map((star, idx) => (
                <span
                  key={idx}
                  className="ceremony-star-particle absolute left-1/2 top-1/2 w-2 h-2"
                  style={
                    {
                      backgroundColor: star.color,
                      boxShadow: `0 0 8px ${star.color}`,
                      animationDelay: star.delay,
                      '--burst-x': star.x,
                      '--burst-y': star.y,
                    } as React.CSSProperties
                  }
                />
              ))}
            </div>
          )}

          {milestone.effectType === 'scroll_ember' && (
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 overflow-hidden"
            >
              <div className="ceremony-scroll-unfurl mx-auto mt-3 h-2 w-4/5 bg-gradient-to-r from-amber-600/0 via-amber-400/65 to-amber-600/0" />
              {SCROLL_EMBERS.map((ember, idx) => (
                <span
                  key={idx}
                  className="ceremony-ember-spark absolute bottom-2 w-1.5 h-1.5"
                  style={
                    {
                      left: ember.left,
                      backgroundColor: ember.color,
                      boxShadow: `0 0 8px ${ember.color}`,
                      animationDelay: ember.delay,
                      '--drift-x': ember.drift,
                    } as React.CSSProperties
                  }
                />
              ))}
            </div>
          )}

          {milestone.effectType === 'seal_shatter' && (
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 flex items-center justify-center overflow-hidden"
            >
              <div className="w-44 h-44 border-2 border-emerald-400/45 rotate-45 shadow-[0_0_32px_rgba(52,211,153,0.32)]" />
              {SEAL_SHARDS.map((shard, idx) => (
                <span
                  key={idx}
                  className="ceremony-seal-shard absolute left-1/2 top-1/2 w-2.5 h-2.5"
                  style={
                    {
                      backgroundColor: shard.color,
                      boxShadow: `0 0 10px ${shard.color}`,
                      animationDelay: shard.delay,
                      '--shard-x': shard.x,
                      '--shard-y': shard.y,
                      '--shard-rot': shard.rot,
                    } as React.CSSProperties
                  }
                />
              ))}
            </div>
          )}

          {/* Header Content */}
          <div className="relative z-10 flex flex-col items-center text-center space-y-2.5">
            <div className="flex flex-wrap items-center justify-center gap-2">
              <span
                className="inline-flex items-center gap-1.5 px-2.5 py-0.5 text-[10px] font-pixel uppercase tracking-wider bg-[#121624]/90 border"
                style={{
                  color: milestone.accentColor,
                  borderColor: milestone.accentColor,
                }}
              >
                {milestone.effectType === 'arcane_circle' ? (
                  <Sparkles className="w-3 h-3" aria-hidden="true" />
                ) : milestone.effectType === 'scroll_ember' ? (
                  <Flame className="w-3 h-3" aria-hidden="true" />
                ) : (
                  <Shield className="w-3 h-3" aria-hidden="true" />
                )}
                <span>{effectBadgeLabel}</span>
              </span>
              {!isReplay && queueTotal > 1 && (
                <span className="px-2 py-0.5 text-[10px] font-mono-num font-bold bg-[#1c2236] border border-[#43507a] text-amber-200">
                  Khu vực {queuePosition}/{queueTotal}
                </span>
              )}
              {isReplay && (
                <span className="px-2 py-0.5 text-[10px] font-mono-num font-bold bg-[#1c2236] border border-[#43507a] text-slate-300">
                  Xem lại hướng dẫn
                </span>
              )}
            </div>

            <h2
              id="area-unlock-title"
              className="font-pixel text-base sm:text-xl text-white drop-shadow-[0_2px_8px_rgba(0,0,0,0.9)]"
            >
              {milestone.areaNameVi}
            </h2>
            <p className="text-xs font-mono-num text-slate-300">
              {milestone.areaSubtitleVi} · Điều kiện đạt được: {milestone.requiredLabel}
            </p>
          </div>
        </div>

        {/* Body: Guardian NPC Dialogue + Unlocked Features List */}
        <div className="p-4 sm:p-6 space-y-4">
          {/* Guardian NPC Typewriter Box */}
          <div
            onClick={() => {
              if (!isTypingDone) setTypedLen(fullGreeting.length);
            }}
            className={`p-3.5 sm:p-4 bg-[#181e30] border-2 flex flex-col sm:flex-row items-start gap-3.5 ${
              milestone.effectType === 'scroll_ember' ? 'ceremony-scroll-unfurl' : ''
            } ${!isTypingDone ? 'cursor-pointer' : ''}`}
            style={{ borderColor: `${milestone.npc.accentColor}99` }}
          >
            <div className="flex items-center gap-3 sm:block shrink-0">
              <div
                className="p-1 bg-[#121624] border-2 shadow-lg"
                style={{ borderColor: milestone.npc.accentColor }}
              >
                <GuardianNpcPortrait npcId={milestone.npc.id} size={64} />
              </div>
              <div className="sm:hidden">
                <div
                  className="font-pixel text-xs font-bold"
                  style={{ color: milestone.npc.accentColor }}
                >
                  {milestone.npc.nameVi}
                </div>
                <div className="text-[11px] text-slate-400">
                  {milestone.npc.roleVi}
                </div>
              </div>
            </div>

            <div className="min-w-0 flex-1 space-y-1.5">
              <div className="hidden sm:flex flex-wrap items-center gap-2">
                <span
                  className="font-pixel text-xs sm:text-sm"
                  style={{ color: milestone.npc.accentColor }}
                >
                  {milestone.npc.nameVi}
                </span>
                <span className="text-xs text-slate-400">
                  · {milestone.npc.roleVi}
                </span>
              </div>
              <p className="text-xs sm:text-sm text-slate-100 leading-relaxed min-h-[3.5rem]">
                &ldquo;{displayedGreeting}
                {!isTypingDone && (
                  <span
                    aria-hidden="true"
                    className="animate-cutscene-cursor inline-block w-1.5 h-3.5 ml-0.5 align-middle bg-amber-300"
                  />
                )}
                &rdquo;
              </p>
              <p className="text-[11px] text-amber-200/90 pt-1 border-t border-[#2c3654]">
                {milestone.npc.guideTipVi}
              </p>
            </div>
          </div>

          {/* Unlocked Features Grid */}
          <div className="space-y-2">
            <div className="flex items-center justify-between text-[11px] font-pixel uppercase tracking-wider text-slate-300">
              <span>
                Tính năng mở khóa ({milestone.featurePreviews.length})
              </span>
              <span className="font-mono-num text-emerald-300">
                ĐÃ SẴN SÀNG
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-52 overflow-y-auto pr-0.5">
              {milestone.featurePreviews.map((feat) => (
                <div
                  key={feat.id}
                  className="p-2.5 bg-[#161c2e] border border-[#343e5c] flex items-start gap-2"
                >
                  <CheckCircle2
                    className="w-4 h-4 shrink-0 mt-0.5"
                    style={{ color: milestone.accentColor }}
                    aria-hidden="true"
                  />
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-white">
                      {feat.labelVi}
                    </div>
                    <div className="text-[11px] text-slate-400 leading-snug">
                      {feat.shortDescVi}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Action Footer */}
          <div className="flex flex-col sm:flex-row items-center justify-between gap-2.5 pt-2 border-t border-[#2c3654]">
            <button
              type="button"
              onClick={() => {
                setEffectKey((k) => k + 1);
                setTypedLen(0);
                playCeremonySfx(milestone.effectType);
              }}
              className="pixel-btn w-full sm:w-auto px-3.5 py-2 bg-[#1c2236] hover:bg-[#262e47] border-[#43507a] text-slate-200 text-xs font-bold cursor-pointer"
            >
              Phát lại hiệu ứng
            </button>

            <button
              type="button"
              onClick={handleAcceptClick}
              className="pixel-btn w-full sm:w-auto px-5 py-2.5 bg-amber-500 hover:bg-amber-400 text-[#121624] font-pixel text-xs sm:text-sm font-bold cursor-pointer"
            >
              {isReplay
                ? 'Đã Hiểu, Đóng'
                : queuePosition < queueTotal
                  ? 'Tiếp Nhận Khu Vực (Còn tiếp) →'
                  : 'Tiếp Nhận Khu Vực'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
