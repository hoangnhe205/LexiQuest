import React from 'react';
import {
  BookOpen,
  CheckCircle2,
  Crown,
  Feather,
  Lock,
  Sparkles,
  Sun,
} from 'lucide-react';
import {
  canUnlockSecretEnding,
  ENDING_CHOICES,
  LORE_DIARIES,
} from '../data/loreDiaries';
import type { EndingId, HeroSaveState } from '../types/game';
import { playClick } from '../utils/sfx8bit';

interface EndingChoiceModalProps {
  hero: HeroSaveState;
  onSelectEnding: (endingId: EndingId) => void;
}

export const EndingChoiceModal: React.FC<EndingChoiceModalProps> = ({
  hero,
  onSelectEnding,
}) => {
  const secretUnlocked = canUnlockSecretEnding(hero);
  const collectedDiaryCount = new Set(hero.collectedDiaryIds ?? []).size;
  const totalDiaries = LORE_DIARIES.length;
  const cursedWordCount = hero.cursedQueue?.length ?? 0;
  const unlockedSet = new Set<EndingId>(hero.unlockedEndings ?? []);

  const handleChoose = (endingId: EndingId) => {
    if (endingId === 'secret' && !secretUnlocked) return;
    playClick();
    onSelectEnding(endingId);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="ending-choice-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/88 p-4 backdrop-blur-sm overflow-y-auto"
    >
      <div className="pixel-panel-elevated w-full max-w-4xl my-auto border-amber-400/80 bg-[#121624] overflow-hidden shadow-[0_0_48px_rgba(245,158,11,0.2)]">
        {/* Header */}
        <div className="px-5 sm:px-6 py-5 bg-gradient-to-r from-[#171c30] via-[#1f1935] to-[#261c18] border-b-2 border-[#343e5c] text-center space-y-2">
          <div className="inline-flex items-center gap-2 px-3 py-1 bg-amber-500/15 border border-amber-400/60 text-amber-300 font-pixel text-[10px] sm:text-xs">
            <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
            <span>PHÁN QUYẾT CUỐI CÙNG · ĐỈNH THÀNH TRÌ HẮC DIỆN</span>
            <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
          </div>

          <h2
            id="ending-choice-title"
            className="font-pixel text-lg sm:text-2xl text-white"
          >
            Số Phận Của Bản Giao Ước Câm Lặng
          </h2>
          <p className="text-xs sm:text-sm text-slate-300 max-w-2xl mx-auto leading-relaxed">
            Rồng Cổ Ngữ Malakor đã quỳ gối trước mũi bút của bạn. Lõi cổ thư hắc diện đang rung chuyển — bạn sẽ định đoạt tương lai của ngôn ngữ Lexiconia theo con đường nào?
          </p>
        </div>

        {/* 3 Ending Cards */}
        <div className="p-4 sm:p-6 grid grid-cols-1 md:grid-cols-3 gap-4 bg-[#161b2c]">
          {/* Choice 1: Light */}
          <button
            type="button"
            onClick={() => handleChoose('light')}
            className="pixel-panel p-4 text-left flex flex-col justify-between gap-4 border-amber-400/70 hover:border-yellow-300 bg-[#121624] hover:bg-[#1a2034] transition-colors cursor-pointer group"
          >
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="w-11 h-11 bg-amber-950/75 border-2 border-amber-400 flex items-center justify-center text-amber-300">
                  <Sun className="w-6 h-6" aria-hidden="true" />
                </div>
                {unlockedSet.has('light') ? (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-bold bg-emerald-950/80 border border-emerald-400/70 text-emerald-300">
                    <CheckCircle2 className="w-3 h-3" aria-hidden="true" />
                    Đã mở
                  </span>
                ) : (
                  <span className="px-2 py-0.5 text-[10px] font-pixel bg-amber-500/20 border border-amber-400/60 text-amber-300">
                    ÁNH SÁNG
                  </span>
                )}
              </div>

              <div className="space-y-1">
                <div className="text-[11px] font-mono-num text-amber-300/90">
                  {ENDING_CHOICES.light.endingNameVi}
                </div>
                <h3 className="font-pixel text-xs sm:text-sm text-white group-hover:text-amber-300 transition-colors leading-snug">
                  {ENDING_CHOICES.light.choiceTitleVi}
                </h3>
              </div>

              <p className="text-xs text-slate-300 leading-relaxed">
                {ENDING_CHOICES.light.summaryVi}
              </p>
            </div>

            <div className="pt-3 border-t border-[#2c3654] space-y-2">
              <div className="text-[11px] text-slate-400">
                Danh hiệu:{' '}
                <strong className="text-amber-300">
                  {ENDING_CHOICES.light.heroTitleVi}
                </strong>
              </div>
              <div className="pixel-btn w-full py-2 px-3 bg-amber-500 group-hover:bg-amber-400 text-[#121624] font-pixel text-[11px] font-bold text-center">
                Chọn Kết Cục Ánh Sáng →
              </div>
            </div>
          </button>

          {/* Choice 2: Order */}
          <button
            type="button"
            onClick={() => handleChoose('order')}
            className="pixel-panel p-4 text-left flex flex-col justify-between gap-4 border-indigo-400/70 hover:border-indigo-300 bg-[#121624] hover:bg-[#1a2034] transition-colors cursor-pointer group"
          >
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="w-11 h-11 bg-indigo-950/75 border-2 border-indigo-400 flex items-center justify-center text-indigo-300">
                  <Crown className="w-6 h-6" aria-hidden="true" />
                </div>
                {unlockedSet.has('order') ? (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-bold bg-emerald-950/80 border border-emerald-400/70 text-emerald-300">
                    <CheckCircle2 className="w-3 h-3" aria-hidden="true" />
                    Đã mở
                  </span>
                ) : (
                  <span className="px-2 py-0.5 text-[10px] font-pixel bg-indigo-500/20 border border-indigo-400/60 text-indigo-300">
                    TRẬT TỰ
                  </span>
                )}
              </div>

              <div className="space-y-1">
                <div className="text-[11px] font-mono-num text-indigo-300/90">
                  {ENDING_CHOICES.order.endingNameVi}
                </div>
                <h3 className="font-pixel text-xs sm:text-sm text-white group-hover:text-indigo-300 transition-colors leading-snug">
                  {ENDING_CHOICES.order.choiceTitleVi}
                </h3>
              </div>

              <p className="text-xs text-slate-300 leading-relaxed">
                {ENDING_CHOICES.order.summaryVi}
              </p>
            </div>

            <div className="pt-3 border-t border-[#2c3654] space-y-2">
              <div className="text-[11px] text-slate-400">
                Danh hiệu:{' '}
                <strong className="text-indigo-300">
                  {ENDING_CHOICES.order.heroTitleVi}
                </strong>
              </div>
              <div className="pixel-btn w-full py-2 px-3 bg-indigo-500 group-hover:bg-indigo-400 text-white font-pixel text-[11px] font-bold text-center">
                Chọn Kết Cục Trật Tự →
              </div>
            </div>
          </button>

          {/* Choice 3: Secret True Ending */}
          <button
            type="button"
            disabled={!secretUnlocked}
            onClick={() => handleChoose('secret')}
            className={`pixel-panel p-4 text-left flex flex-col justify-between gap-4 transition-colors ${
              secretUnlocked
                ? 'border-emerald-400 bg-gradient-to-b from-emerald-950/45 via-[#121624] to-[#121624] hover:border-emerald-300 shadow-[0_0_24px_rgba(52,211,153,0.25)] cursor-pointer group'
                : 'border-[#343e5c] bg-[#0f1320] opacity-85 cursor-not-allowed'
            }`}
          >
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div
                  className={`w-11 h-11 border-2 flex items-center justify-center ${
                    secretUnlocked
                      ? 'bg-emerald-950/80 border-emerald-400 text-emerald-300'
                      : 'bg-[#171d2f] border-[#343e5c] text-slate-500'
                  }`}
                >
                  {secretUnlocked ? (
                    <Feather className="w-6 h-6" aria-hidden="true" />
                  ) : (
                    <Lock className="w-5 h-5" aria-hidden="true" />
                  )}
                </div>
                {unlockedSet.has('secret') ? (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-bold bg-emerald-950/80 border border-emerald-400/70 text-emerald-300">
                    <CheckCircle2 className="w-3 h-3" aria-hidden="true" />
                    Đã mở
                  </span>
                ) : (
                  <span
                    className={`px-2 py-0.5 text-[10px] font-pixel border ${
                      secretUnlocked
                        ? 'bg-emerald-500/20 border-emerald-400 text-emerald-300'
                        : 'bg-[#171d2f] border-[#343e5c] text-slate-400'
                    }`}
                  >
                    {secretUnlocked ? 'ĐỦ ĐIỀU KIỆN' : 'ĐANG KHÓA'}
                  </span>
                )}
              </div>

              <div className="space-y-1">
                <div
                  className={`text-[11px] font-mono-num ${
                    secretUnlocked ? 'text-emerald-300' : 'text-slate-400'
                  }`}
                >
                  {ENDING_CHOICES.secret.endingNameVi} · True Secret
                </div>
                <h3
                  className={`font-pixel text-xs sm:text-sm leading-snug ${
                    secretUnlocked
                      ? 'text-white group-hover:text-emerald-300'
                      : 'text-slate-400'
                  }`}
                >
                  {ENDING_CHOICES.secret.choiceTitleVi}
                </h3>
              </div>

              <p className="text-xs text-slate-300 leading-relaxed">
                {ENDING_CHOICES.secret.summaryVi}
              </p>

              {/* Progress Box */}
              <div
                className={`p-2.5 border text-[11px] font-mono-num flex flex-wrap items-center gap-x-2 gap-y-1 ${
                  secretUnlocked
                    ? 'bg-emerald-950/50 border-emerald-400/60 text-emerald-200'
                    : 'bg-[#121624] border-[#343e5c] text-slate-300'
                }`}
              >
                <BookOpen className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>
                  Nhật ký:{' '}
                  <strong
                    className={
                      collectedDiaryCount >= totalDiaries
                        ? 'text-emerald-300'
                        : 'text-amber-300'
                    }
                  >
                    {collectedDiaryCount}/{totalDiaries}
                  </strong>{' '}
                  · Từ bị nguyền:{' '}
                  <strong
                    className={
                      cursedWordCount === 0 ? 'text-emerald-300' : 'text-rose-400'
                    }
                  >
                    {cursedWordCount}
                  </strong>
                </span>
              </div>
            </div>

            <div className="pt-3 border-t border-[#2c3654] space-y-2">
              <div className="text-[11px] text-slate-400">
                Danh hiệu:{' '}
                <strong
                  className={
                    secretUnlocked ? 'text-emerald-300' : 'text-slate-500'
                  }
                >
                  {ENDING_CHOICES.secret.heroTitleVi}
                </strong>
              </div>
              {secretUnlocked ? (
                <div className="pixel-btn w-full py-2 px-3 bg-emerald-400 group-hover:bg-emerald-300 text-[#121624] font-pixel text-[11px] font-bold text-center">
                  Khắc Lại Giao Ước →
                </div>
              ) : (
                <div className="w-full py-2 px-3 bg-[#171d2f] border border-[#2c3654] text-slate-500 font-pixel text-[11px] text-center">
                  Cần 9/9 Nhật ký &amp; 0 Từ bị nguyền
                </div>
              )}
            </div>
          </button>
        </div>

        {/* Footer */}
        <div className="px-5 py-3 bg-[#121624] border-t-2 border-[#343e5c] text-center text-xs text-slate-400">
          Bạn luôn có thể khiêu chiến lại Rồng Cổ Ngữ Malakor ở Chương 3 để mở khóa đầy đủ cả 3 kết cục và xem lại trong Thư Viện Ký Ức.
        </div>
      </div>
    </div>
  );
};
