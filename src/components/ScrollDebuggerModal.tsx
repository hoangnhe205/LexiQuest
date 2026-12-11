import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Bug,
  CheckCircle2,
  Coins,
  RefreshCw,
  ScrollText,
  Shield,
  ShieldOff,
  Skull,
  Sparkles,
  Trophy,
  X,
} from 'lucide-react';
import type { HeroSaveState } from '../types/game';
import {
  getScrollBugCount,
  getScrollsByTier,
  GRAMMAR_BUG_CATEGORY_LABELS,
  GRAMMAR_SCROLLS,
  GRAMMAR_TIER_META,
  GRAMMAR_TIER_ORDER,
  type GrammarBugCategory,
  type GrammarScrollDefinition,
  type GrammarScrollTier,
} from '../data/grammarScrolls';
import {
  calculateScrollClearReward,
  createScrollSession,
  inspectScrollSegment,
  SCROLL_BASE_REWARD_GOLD,
  SCROLL_BASE_REWARD_SHARDS,
  SCROLL_FIRST_CLEAR_BONUS_GOLD,
  submitSegmentFix,
  type ScrollDebugSession,
} from '../utils/scrollDebugger';
import {
  playClick,
  playCrit,
  playDamage,
  playDefeat,
  playVictory,
} from '../utils/sfx8bit';

export interface ScrollDebugCompletionPayload {
  scrollId: string;
  tier: GrammarScrollTier;
  fixedBugs: number;
  totalAttempts: number;
  categoryFixes: Partial<Record<GrammarBugCategory, number>>;
  goldGained: number;
  shardsGained: number;
  isFirstClear: boolean;
}

interface ScrollDebuggerModalProps {
  hero: HeroSaveState;
  onCompleteScroll: (payload: ScrollDebugCompletionPayload) => void;
  onClose: () => void;
}

export const ScrollDebuggerModal: React.FC<ScrollDebuggerModalProps> = ({
  hero,
  onCompleteScroll,
  onClose,
}) => {
  const [selectedTier, setSelectedTier] = useState<GrammarScrollTier>('communication');
  const [activeScroll, setActiveScroll] = useState<GrammarScrollDefinition | null>(null);
  const [session, setSession] = useState<ScrollDebugSession | null>(null);
  const [trapFlashSegmentId, setTrapFlashSegmentId] = useState<string | null>(null);
  const [feedbackBanner, setFeedbackBanner] = useState<{
    kind: 'success' | 'error' | 'info';
    message: string;
  } | null>(null);
  const [rewardOutcome, setRewardOutcome] = useState<{
    goldGained: number;
    shardsGained: number;
    isFirstClear: boolean;
  } | null>(null);

  const trapTimerRef = useRef<number | null>(null);
  const clearedIds = useMemo(
    () => hero.grammarDebugStats?.clearedScrollIds ?? [],
    [hero.grammarDebugStats?.clearedScrollIds]
  );
  const clearedSet = useMemo(() => new Set(clearedIds), [clearedIds]);
  const tierScrolls = useMemo(() => getScrollsByTier(selectedTier), [selectedTier]);

  useEffect(() => {
    return () => {
      if (trapTimerRef.current !== null) {
        window.clearTimeout(trapTimerRef.current);
      }
    };
  }, []);

  const startScroll = (scroll: GrammarScrollDefinition) => {
    playClick();
    setActiveScroll(scroll);
    setSession(createScrollSession(scroll));
    setTrapFlashSegmentId(null);
    setRewardOutcome(null);
    setFeedbackBanner({
      kind: 'info',
      message: `Hãy đọc kỹ Cuộn Sớ và bấm trực tiếp vào các cụm từ sai ngữ pháp để thanh tẩy ${scroll.monsterNameVi}!`,
    });
  };

  const startNextUncleared = () => {
    const unclearedInTier = tierScrolls.find((s) => !clearedSet.has(s.id));
    const anyUncleared = GRAMMAR_SCROLLS.find((s) => !clearedSet.has(s.id));
    const target = unclearedInTier ?? anyUncleared ?? tierScrolls[0];
    if (target) {
      setSelectedTier(target.tier);
      startScroll(target);
    }
  };

  const handleSegmentClick = (segmentId: string) => {
    if (!activeScroll || !session || session.status !== 'playing') return;

    const outcome = inspectScrollSegment(session, activeScroll, segmentId);
    setSession(outcome.session);

    if (outcome.alreadyFixed) {
      return;
    }

    if (outcome.hitTrap) {
      playDamage();
      setTrapFlashSegmentId(segmentId);
      if (trapTimerRef.current !== null) {
        window.clearTimeout(trapTimerRef.current);
      }
      trapTimerRef.current = window.setTimeout(() => {
        setTrapFlashSegmentId(null);
      }, 450);

      if (outcome.session.status === 'lost') {
        playDefeat();
        setFeedbackBanner({
          kind: 'error',
          message:
            'Bấm nhầm cụm từ đã đúng ngữ pháp! Khiên của bạn đã vỡ — Cuộn Sớ Nguyền tạm thời thắng thế.',
        });
      } else {
        setFeedbackBanner({
          kind: 'error',
          message: `Bẫy chữ đúng! Cụm từ đó hoàn toàn chuẩn ngữ pháp (-1 Khiên · còn ${outcome.session.shields}/${outcome.session.maxShields} Khiên).`,
        });
      }
      return;
    }

    if (outcome.openedBugSegmentId) {
      playClick();
      setFeedbackBanner({
        kind: 'info',
        message: 'Phát hiện Lỗi Ngữ Pháp! Chọn 1 trong 3 câu thần chú sửa lỗi bên dưới.',
      });
    }
  };

  const handleSelectFixOption = (optionIndex: number) => {
    if (!activeScroll || !session || !session.activeBugSegmentId) return;

    const outcome = submitSegmentFix(
      session,
      activeScroll,
      session.activeBugSegmentId,
      optionIndex
    );
    setSession(outcome.session);

    if (outcome.correct) {
      if (outcome.session.status === 'won') {
        playVictory();
        const reward = calculateScrollClearReward(activeScroll.id, clearedIds);
        setRewardOutcome(reward);
        setFeedbackBanner({
          kind: 'success',
          message: `Thanh tẩy hoàn tất! ${outcome.explanationVi}`,
        });
        onCompleteScroll({
          scrollId: activeScroll.id,
          tier: activeScroll.tier,
          fixedBugs: outcome.session.fixedBugIds.length,
          totalAttempts: outcome.session.totalAttempts,
          categoryFixes: outcome.session.categoryFixes,
          goldGained: reward.goldGained,
          shardsGained: reward.shardsGained,
          isFirstClear: reward.isFirstClear,
        });
      } else {
        playCrit();
        setFeedbackBanner({
          kind: 'success',
          message: `Sửa chuẩn xác! ${outcome.explanationVi}`,
        });
      }
    } else {
      playDamage();
      if (outcome.session.status === 'lost') {
        playDefeat();
        setFeedbackBanner({
          kind: 'error',
          message: `Chọn sai phương án và hết Khiên! Gợi ý: ${outcome.explanationVi}`,
        });
      } else {
        setFeedbackBanner({
          kind: 'error',
          message: `Chưa đúng lắm (-1 Khiên · còn ${outcome.session.shields}/${outcome.session.maxShields}). Hãy đọc kỹ cấu trúc câu rồi chọn lại!`,
        });
      }
    }
  };

  const activeBugSegment =
    activeScroll && session?.activeBugSegmentId
      ? activeScroll.segments.find((s) => s.id === session.activeBugSegmentId) ?? null
      : null;

  const remainingBugs = session
    ? Math.max(0, session.totalBugs - session.fixedBugIds.length)
    : 0;
  const monsterHpPct =
    session && session.totalBugs > 0
      ? Math.round((remainingBugs / session.totalBugs) * 100)
      : 0;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-2.5 sm:p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Thợ Săn Lỗi Ngữ Pháp Scroll Debugger"
    >
      <div className="pixel-panel w-full max-w-4xl bg-[#121624] border-2 border-emerald-400/80 max-h-[92vh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-4 sm:px-6 py-3.5 bg-[#1c2236] border-b-2 border-[#343e5c] flex items-start sm:items-center justify-between gap-3">
          <div className="min-w-0 space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <Bug className="w-5 h-5 text-emerald-400 shrink-0" aria-hidden="true" />
              <h2 className="font-pixel text-sm sm:text-base text-emerald-300 truncate">
                Thợ Săn Lỗi Ngữ Pháp — Scroll Debugger
              </h2>
            </div>
            <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono-num text-slate-300">
              <span className="px-2 py-0.5 bg-[#121624] border border-emerald-400/60 text-emerald-300">
                Đã thanh tẩy: {clearedSet.size}/{GRAMMAR_SCROLLS.length} Cuộn Sớ
              </span>
              <span className="px-2 py-0.5 bg-[#121624] border border-amber-400/60 text-amber-300">
                Thưởng: +{SCROLL_BASE_REWARD_GOLD}V · +{SCROLL_BASE_REWARD_SHARDS} Mảnh (+{SCROLL_FIRST_CLEAR_BONUS_GOLD}V lần đầu)
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              playClick();
              onClose();
            }}
            className="pixel-btn px-2.5 py-1.5 bg-[#121624] hover:bg-[#262e47] border-[#343e5c] text-slate-200 text-xs font-bold inline-flex items-center gap-1 shrink-0 cursor-pointer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
            <span>Đóng</span>
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4">
          {!activeScroll || !session ? (
            /* Scroll Library Selection View */
            <>
              {/* Tier Selector */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                {GRAMMAR_TIER_ORDER.map((tierId) => {
                  const meta = GRAMMAR_TIER_META[tierId];
                  const active = tierId === selectedTier;
                  const scrollsInTier = getScrollsByTier(tierId);
                  const clearedInTier = scrollsInTier.filter((s) =>
                    clearedSet.has(s.id)
                  ).length;

                  return (
                    <button
                      key={tierId}
                      type="button"
                      onClick={() => {
                        playClick();
                        setSelectedTier(tierId);
                      }}
                      className={`pixel-btn p-3 text-left transition-colors cursor-pointer ${
                        active
                          ? 'bg-[#262e47] text-white'
                          : 'bg-[#1c2236] hover:bg-[#232b42] border-[#343e5c] text-slate-300'
                      }`}
                      style={{ borderColor: active ? meta.accentColor : undefined }}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className="font-pixel text-[11px]"
                          style={{ color: active ? meta.accentColor : '#cbd5e1' }}
                        >
                          {meta.cefrTag}
                        </span>
                        <span className="text-[10px] font-mono-num text-emerald-300">
                          {clearedInTier}/{scrollsInTier.length} sạch
                        </span>
                      </div>
                      <div className="text-xs sm:text-sm font-bold mt-1">
                        {meta.labelVi}
                      </div>
                    </button>
                  );
                })}
              </div>

              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-3.5 py-2.5 bg-[#181e30] border border-[#2c3654]">
                <p className="text-xs text-slate-300">
                  {GRAMMAR_TIER_META[selectedTier].descriptionVi}
                </p>
                <button
                  type="button"
                  onClick={startNextUncleared}
                  className="pixel-btn px-3.5 py-2 bg-emerald-500 hover:bg-emerald-400 border-emerald-200 text-[#121624] text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer"
                >
                  ⚡ Săn Cuộn Chưa Thanh Tẩy →
                </button>
              </div>

              {/* Scroll Cards */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {tierScrolls.map((scroll, idx) => {
                  const isCleared = clearedSet.has(scroll.id);
                  const bugCount = getScrollBugCount(scroll);
                  return (
                    <button
                      key={scroll.id}
                      type="button"
                      onClick={() => startScroll(scroll)}
                      className={`pixel-panel p-4 text-left flex flex-col justify-between gap-3 transition-colors cursor-pointer group ${
                        isCleared
                          ? 'border-emerald-400/60 bg-[#152229] hover:border-emerald-300'
                          : 'border-[#3a466b] bg-[#1c2236] hover:border-amber-400/80'
                      }`}
                    >
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-1.5 text-[11px] font-mono-num text-amber-300 font-bold">
                            <ScrollText className="w-3.5 h-3.5" />
                            Cuộn #{idx + 1} · {bugCount} Lỗi Nguyền
                          </span>
                          {isCleared ? (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-bold bg-emerald-950/80 border border-emerald-400 text-emerald-300">
                              <CheckCircle2 className="w-3 h-3" />
                              Đã Thanh Tẩy
                            </span>
                          ) : (
                            <span className="px-2 py-0.5 text-[10px] font-bold bg-amber-950/70 border border-amber-400/70 text-amber-300">
                              +30V Lần Đầu
                            </span>
                          )}
                        </div>
                        <h3 className="font-pixel text-xs sm:text-sm text-white group-hover:text-amber-300 transition-colors">
                          {scroll.titleVi}
                        </h3>
                        <p className="text-xs text-rose-300 flex items-center gap-1.5">
                          <Skull className="w-3.5 h-3.5 shrink-0" />
                          <span>Quái Sớ Nguyền: {scroll.monsterNameVi}</span>
                        </p>
                      </div>

                      <div className="flex items-center justify-between text-xs font-mono-num border-t border-[#2c3654] pt-2.5 text-slate-300">
                        <span>{scroll.segments.length} cụm câu</span>
                        <span className="text-emerald-300 font-bold">
                          {isCleared ? 'Luyện lại →' : 'Bắt đầu săn lỗi →'}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </>
          ) : (
            /* Active Scroll Debugging Arena */
            <div className="space-y-4">
              {/* Top Battle Bar: Back + Monster HP + Hero Shields */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => {
                    playClick();
                    setActiveScroll(null);
                    setSession(null);
                    setFeedbackBanner(null);
                    setRewardOutcome(null);
                  }}
                  className="pixel-btn px-3 py-1.5 bg-[#1c2236] hover:bg-[#262e47] border-[#343e5c] text-slate-200 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>Chọn Cuộn Khác</span>
                </button>

                <span className="text-xs font-pixel text-amber-300">
                  {activeScroll.titleVi}
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {/* Monster HP (Remaining Bugs) */}
                <div className="pixel-panel p-3.5 bg-[#1b192d] border-rose-400/70 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <Skull className="w-4 h-4 text-rose-400 shrink-0" />
                      <span className="font-pixel text-xs text-rose-200 truncate">
                        {activeScroll.monsterNameVi}
                      </span>
                    </div>
                    <span className="font-mono-num text-xs font-bold text-rose-300 shrink-0">
                      Còn {remainingBugs}/{session.totalBugs} lỗi
                    </span>
                  </div>
                  <div className="h-3 bg-[#121624] border border-rose-500/60 overflow-hidden">
                    <div
                      className="h-full bg-gradient-to-r from-rose-600 to-rose-400 transition-all duration-300"
                      style={{ width: `${monsterHpPct}%` }}
                    />
                  </div>
                </div>

                {/* Hero Shields */}
                <div className="pixel-panel p-3.5 bg-[#162033] border-sky-400/70 flex items-center justify-between gap-3">
                  <div>
                    <div className="font-pixel text-xs text-sky-300">
                      Khiên Thanh Tẩy Hero
                    </div>
                    <div className="text-[11px] text-slate-400">
                      Bấm nhầm chữ đúng hoặc chọn sai trừ 1 Khiên
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    {Array.from({ length: session.maxShields }, (_, i) => {
                      const alive = i < session.shields;
                      return (
                        <div
                          key={i}
                          className={`w-9 h-9 border-2 flex items-center justify-center transition-all ${
                            alive
                              ? 'bg-sky-950/80 border-sky-400 text-sky-300 shadow-[0_0_10px_rgba(56,189,248,0.28)]'
                              : 'bg-[#121624] border-slate-700 text-slate-600'
                          }`}
                        >
                          {alive ? (
                            <Shield className="w-4 h-4" />
                          ) : (
                            <ShieldOff className="w-4 h-4" />
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Ancient Scroll Text Surface */}
              <div className="pixel-panel p-4 sm:p-6 bg-gradient-to-b from-[#1f1c2e] via-[#1b1f33] to-[#171b2d] border-2 border-amber-400/70 space-y-3">
                <div className="flex items-center justify-between gap-2 border-b border-amber-400/30 pb-2">
                  <span className="font-pixel text-[11px] uppercase tracking-wider text-amber-300 flex items-center gap-1.5">
                    <ScrollText className="w-4 h-4" />
                    Cuộn Sớ Cổ Ngữ (Bấm vào cụm từ nghi ngờ có lỗi)
                  </span>
                  <span className="text-[11px] font-mono-num text-emerald-300">
                    Đã sửa: {session.fixedBugIds.length}/{session.totalBugs}
                  </span>
                </div>

                <div className="leading-loose text-sm sm:text-base text-slate-100 flex flex-wrap items-baseline gap-x-1.5 gap-y-2">
                  {activeScroll.segments.map((seg) => {
                    const isFixed = session.fixedBugIds.includes(seg.id);
                    const isSelectedBug = session.activeBugSegmentId === seg.id;
                    const isTrapFlashing = trapFlashSegmentId === seg.id;
                    const displayText =
                      isFixed && seg.bug
                        ? seg.bug.options[seg.bug.correctIndex]
                        : seg.text;

                    return (
                      <button
                        key={seg.id}
                        type="button"
                        disabled={session.status !== 'playing' || isFixed}
                        onClick={() => handleSegmentClick(seg.id)}
                        style={
                          isTrapFlashing
                            ? { animation: 'hit-shake 0.35s ease' }
                            : undefined
                        }
                        className={`px-2 py-0.5 rounded border text-left transition-all cursor-pointer disabled:cursor-default ${
                          isFixed
                            ? 'bg-emerald-950/80 border-emerald-400 text-emerald-300 font-semibold shadow-[0_0_10px_rgba(16,185,129,0.28)]'
                            : isTrapFlashing
                              ? 'bg-rose-950/90 border-rose-400 text-rose-200'
                              : isSelectedBug
                                ? 'bg-amber-500/25 border-amber-300 text-amber-200 ring-1 ring-amber-300'
                                : 'bg-[#121624]/75 border-[#343e5c] hover:border-amber-400/80 hover:bg-[#232b45] text-slate-100'
                        }`}
                      >
                        {displayText}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Active Bug Fix Option Drawer */}
              {activeBugSegment && activeBugSegment.bug && session.status === 'playing' && (
                <div className="pixel-panel p-4 bg-[#1c2236] border-2 border-amber-400 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="text-xs sm:text-sm font-bold text-amber-300 flex items-center gap-2">
                      <Sparkles className="w-4 h-4 shrink-0" />
                      <span>
                        Chọn phương án sửa chuẩn cho cụm: &ldquo;{activeBugSegment.text}&rdquo;
                      </span>
                    </div>
                    <span className="px-2 py-0.5 text-[10px] font-bold bg-[#121624] border border-sky-400/60 text-sky-300">
                      Loại lỗi: {GRAMMAR_BUG_CATEGORY_LABELS[activeBugSegment.bug.category]}
                    </span>
                  </div>

                  <div className="grid grid-cols-1 gap-2">
                    {activeBugSegment.bug.options.map((opt, idx) => (
                      <button
                        key={opt}
                        type="button"
                        onClick={() => handleSelectFixOption(idx)}
                        className="pixel-btn w-full text-left px-3.5 py-2.5 bg-[#121624] hover:bg-[#262e47] border-[#3f4d75] hover:border-emerald-400 text-sm text-slate-100 flex items-center gap-2.5 cursor-pointer"
                      >
                        <span className="w-6 h-6 bg-[#1c2236] border border-amber-400/60 text-amber-300 font-mono-num text-xs font-bold flex items-center justify-center shrink-0">
                          {idx + 1}
                        </span>
                        <span>{opt}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Feedback Banner */}
              {feedbackBanner && (
                <div
                  className={`p-3.5 border text-xs sm:text-sm flex items-start gap-2.5 ${
                    feedbackBanner.kind === 'success'
                      ? 'bg-emerald-950/60 border-emerald-400/70 text-emerald-200'
                      : feedbackBanner.kind === 'error'
                        ? 'bg-rose-950/60 border-rose-400/70 text-rose-200'
                        : 'bg-[#181f33] border-sky-400/50 text-sky-200'
                  }`}
                >
                  {feedbackBanner.kind === 'success' ? (
                    <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                  ) : feedbackBanner.kind === 'error' ? (
                    <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                  ) : (
                    <Sparkles className="w-4 h-4 shrink-0 mt-0.5" />
                  )}
                  <span>{feedbackBanner.message}</span>
                </div>
              )}

              {/* Victory / Defeat Result Panel */}
              {session.status === 'won' && (
                <div className="pixel-panel p-4 sm:p-5 bg-emerald-950/45 border-2 border-emerald-400 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="space-y-1">
                    <div className="font-pixel text-sm text-emerald-300 flex items-center gap-2">
                      <Trophy className="w-5 h-5 text-amber-300" />
                      <span>THANH TẨY CUỘN SỚ THÀNH CÔNG!</span>
                    </div>
                    {rewardOutcome && (
                      <div className="flex flex-wrap items-center gap-2 text-xs font-mono-num text-amber-200">
                        <span className="inline-flex items-center gap-1 font-bold">
                          <Coins className="w-3.5 h-3.5 text-amber-400" />+
                          {rewardOutcome.goldGained} Vàng
                        </span>
                        <span>·</span>
                        <span className="font-bold text-sky-300">
                          +{rewardOutcome.shardsGained} Mảnh Cổ Ngữ
                        </span>
                        {rewardOutcome.isFirstClear && (
                          <span className="px-2 py-0.5 bg-amber-500 text-[#121624] font-bold text-[10px]">
                            Thưởng Lần Đầu (+{SCROLL_FIRST_CLEAR_BONUS_GOLD}V)
                          </span>
                        )}
                      </div>
                    )}
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={startNextUncleared}
                      className="pixel-btn px-4 py-2 bg-emerald-500 hover:bg-emerald-400 border-emerald-200 text-[#121624] text-xs font-bold cursor-pointer"
                    >
                      Săn Cuộn Tiếp Theo →
                    </button>
                  </div>
                </div>
              )}

              {session.status === 'lost' && (
                <div className="pixel-panel p-4 sm:p-5 bg-rose-950/45 border-2 border-rose-400 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="space-y-1">
                    <div className="font-pixel text-sm text-rose-300 flex items-center gap-2">
                      <ShieldOff className="w-5 h-5" />
                      <span>KHIÊN ĐÃ VỠ — THỬ LẠI NHÉ!</span>
                    </div>
                    <p className="text-xs text-slate-300">
                      Bạn đã sửa được {session.fixedBugIds.length}/{session.totalBugs} lỗi. Hãy đọc chậm từng cụm câu và thử thanh tẩy lại Cuộn Sớ này.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => startScroll(activeScroll)}
                    className="pixel-btn px-4 py-2 bg-amber-500 hover:bg-amber-400 border-amber-200 text-[#121624] text-xs font-bold inline-flex items-center gap-1.5 shrink-0 cursor-pointer"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    <span>Thử Lại Cuộn Này</span>
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
