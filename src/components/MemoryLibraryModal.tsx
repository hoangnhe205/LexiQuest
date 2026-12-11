import React, { useState } from 'react';
import { BookOpen, Film, Lock, Play, Sparkles, X } from 'lucide-react';
import {
  CUTSCENE_ORDER,
  CUTSCENES,
  type CutsceneId,
} from '../data/cutscenes';
import { CHAPTERS } from '../data/gameData';
import {
  ENDING_CHOICES,
  getDiariesByChapter,
  getUnlockedSecretCutscenes,
  LORE_DIARIES,
} from '../data/loreDiaries';
import type { EndingId } from '../types/game';
import { playClick } from '../utils/sfx8bit';
import { PixelImage } from './PixelSprites';

interface MemoryLibraryModalProps {
  seenCutscenes: CutsceneId[];
  collectedDiaryIds?: string[];
  unlockedEndings?: EndingId[];
  clearedCommunityStoriesCount?: number;
  onWatchCutscene: (id: CutsceneId) => void;
  onOpenCommunityStories?: () => void;
  onClose: () => void;
}

const LOCKED_HINTS: Partial<Record<CutsceneId, string>> = {
  secret_meadow: 'Thu thập đủ 3/3 Mảnh Nhật Ký Chương I để mở khóa.',
  secret_clockwork: 'Thu thập đủ 3/3 Mảnh Nhật Ký Chương II để mở khóa.',
  secret_citadel: 'Thu thập đủ 3/3 Mảnh Nhật Ký Chương III để mở khóa.',
  ending_light: 'Hạ Malakor và chọn Phá Vỡ Phong Ấn — Ánh Sáng.',
  ending_order: 'Hạ Malakor và chọn Tiếp Quản Ngai Vàng — Trật Tự.',
  ending_secret:
    'Thu thập 9/9 Nhật Ký, thanh tẩy hết Từ Bị Nguyền và Khắc Lại Giao Ước.',
};

export const MemoryLibraryModal: React.FC<MemoryLibraryModalProps> = ({
  seenCutscenes,
  collectedDiaryIds = [],
  unlockedEndings = [],
  clearedCommunityStoriesCount = 0,
  onWatchCutscene,
  onOpenCommunityStories,
  onClose,
}) => {
  const [activeTab, setActiveTab] = useState<'cutscenes' | 'diaries'>(
    'cutscenes'
  );

  const diarySet = new Set<string>(collectedDiaryIds);
  const collectedDiaryCount = LORE_DIARIES.filter((d) =>
    diarySet.has(d.id)
  ).length;

  const unlockedSecretCutscenes = getUnlockedSecretCutscenes(collectedDiaryIds);
  const unlockedEndingCutscenes: CutsceneId[] = unlockedEndings.map(
    (id) => ENDING_CHOICES[id].cutsceneId
  );

  const unlockedCutsceneSet = new Set<CutsceneId>([
    ...seenCutscenes,
    ...unlockedSecretCutscenes,
    ...unlockedEndingCutscenes,
  ]);

  const displayCutscenes: CutsceneId[] = unlockedCutsceneSet.has('ending_true')
    ? [...CUTSCENE_ORDER, 'ending_true']
    : [...CUTSCENE_ORDER];

  const unlockedCount = displayCutscenes.filter((id) =>
    unlockedCutsceneSet.has(id)
  ).length;
  const totalCount = displayCutscenes.length;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Thư Viện Ký Ức"
      className="fixed inset-0 z-40 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
    >
      <div className="pixel-panel-elevated w-full max-w-4xl max-h-[88vh] flex flex-col overflow-hidden border-violet-400/70">
        {/* Header */}
        <div className="px-5 py-4 bg-[#121624] border-b-2 border-[#343e5c] space-y-3">
          <div className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 bg-violet-950/80 border-2 border-violet-400/70 flex items-center justify-center text-violet-300 shrink-0">
                <Film className="w-5 h-5" aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="font-pixel text-base sm:text-lg text-amber-300">
                    Thư Viện Ký Ức
                  </h2>
                  <span className="px-2 py-0.5 text-[11px] font-mono-num font-bold bg-violet-500/20 border border-violet-400/60 text-violet-200">
                    {unlockedCount}/{totalCount} cảnh phim
                  </span>
                  <span className="px-2 py-0.5 text-[11px] font-mono-num font-bold bg-amber-500/15 border border-amber-400/60 text-amber-200">
                    {collectedDiaryCount}/{LORE_DIARIES.length} nhật ký
                  </span>
                </div>
                <p className="text-xs text-slate-400">
                  Xem lại cảnh phim cốt truyện, ký ức ẩn, đa kết cục và đọc 9 Mảnh Nhật Ký Thất Lạc song ngữ.
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Đóng Thư Viện Ký Ức"
              className="p-2 border border-[#343e5c] bg-[#1c2236] hover:border-slate-300 text-slate-300 hover:text-white cursor-pointer shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Tabs */}
          <div
            role="tablist"
            aria-label="Mục Thư Viện Ký Ức"
            className="grid grid-cols-2 gap-2"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'cutscenes'}
              onClick={() => {
                playClick();
                setActiveTab('cutscenes');
              }}
              className={`pixel-btn py-2 px-3 text-xs sm:text-sm font-bold flex items-center justify-center gap-2 cursor-pointer ${
                activeTab === 'cutscenes'
                  ? 'bg-violet-500 border-violet-300 text-white'
                  : 'bg-[#1c2236] border-[#343e5c] text-slate-300 hover:text-white'
              }`}
            >
              <Film className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>
                Cảnh Phim ({unlockedCount}/{totalCount})
              </span>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'diaries'}
              onClick={() => {
                playClick();
                setActiveTab('diaries');
              }}
              className={`pixel-btn py-2 px-3 text-xs sm:text-sm font-bold flex items-center justify-center gap-2 cursor-pointer ${
                activeTab === 'diaries'
                  ? 'bg-amber-500 border-amber-300 text-[#121624]'
                  : 'bg-[#1c2236] border-[#343e5c] text-slate-300 hover:text-white'
              }`}
            >
              <BookOpen className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>
                Nhật Ký Thất Lạc ({collectedDiaryCount}/{LORE_DIARIES.length})
              </span>
            </button>
          </div>

          {onOpenCommunityStories && (
            <div className="p-2.5 bg-gradient-to-r from-[#1c2236] via-[#261f3d] to-[#1c2236] border border-violet-400/70 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
              <div className="flex items-center gap-2.5 min-w-0">
                <Sparkles className="w-4 h-4 text-amber-300 shrink-0" aria-hidden="true" />
                <div className="min-w-0">
                  <div className="text-xs font-pixel text-amber-300 truncate">
                    CỐT TRUYỆN CỘNG ĐỒNG ({clearedCommunityStoriesCount} đã vượt)
                  </div>
                  <div className="text-[11px] text-slate-300 truncate">
                    Khám phá nhiệm vụ Cutscene + Boss do người chơi sáng tác hoặc tự viết cốt truyện song ngữ!
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  playClick();
                  onOpenCommunityStories();
                }}
                className="pixel-btn px-3 py-1.5 bg-amber-500 hover:bg-amber-400 text-[#121624] font-pixel text-[11px] font-bold whitespace-nowrap shrink-0 cursor-pointer"
              >
                Mở Cốt Truyện Cộng Đồng →
              </button>
            </div>
          )}
        </div>

        {/* Body */}
        {activeTab === 'cutscenes' ? (
          <div className="p-4 sm:p-5 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 gap-3.5 bg-[#161b2c]">
            {displayCutscenes.map((id, index) => {
              const scene = CUTSCENES[id];
              const isUnlocked = unlockedCutsceneSet.has(id);

              return (
                <article
                  key={id}
                  className={`pixel-panel overflow-hidden flex flex-col justify-between transition-colors ${
                    isUnlocked
                      ? scene.isSecret
                        ? 'border-emerald-400/70 hover:border-amber-400/80'
                        : scene.isEnding
                          ? 'border-amber-400/75 hover:border-yellow-300'
                          : 'border-violet-400/60 hover:border-amber-400/80'
                      : 'border-[#2c3654] opacity-75'
                  }`}
                >
                  {/* Thumbnail / Locked Preview */}
                  <div className="relative h-28 bg-[#121624] border-b border-[#2c3654] overflow-hidden">
                    {isUnlocked ? (
                      <>
                        <PixelImage
                          src={scene.backdropUrl}
                          alt={scene.titleVi}
                          fallbackLabel={scene.titleVi}
                          className="w-full h-full object-cover"
                        />
                        <div className="absolute inset-0 bg-gradient-to-t from-[#121624] via-[#121624]/35 to-transparent" />
                        {scene.isEnding && (
                          <span className="absolute top-2 right-2 inline-flex items-center gap-1 px-2 py-0.5 bg-amber-500/90 text-[#121624] font-pixel text-[10px] font-bold">
                            <Sparkles className="w-3 h-3" aria-hidden="true" />
                            <span>{scene.endingBadgeVi ?? 'ENDING'}</span>
                          </span>
                        )}
                        {scene.isSecret && (
                          <span className="absolute top-2 right-2 inline-flex items-center gap-1 px-2 py-0.5 bg-emerald-500/90 text-[#121624] font-pixel text-[10px] font-bold">
                            <BookOpen className="w-3 h-3" aria-hidden="true" />
                            <span>KÝ ỨC ẨN</span>
                          </span>
                        )}
                      </>
                    ) : (
                      <div className="w-full h-full flex flex-col items-center justify-center gap-1.5 bg-[#0e121e] text-slate-500">
                        <Lock className="w-6 h-6 text-slate-500" aria-hidden="true" />
                        <span className="font-pixel text-xs tracking-widest text-slate-400">
                          {scene.isSecret
                            ? 'KÝ ỨC ẨN · ???'
                            : scene.isEnding
                              ? 'KẾT CỤC · ???'
                              : '???'}
                        </span>
                      </div>
                    )}

                    <span className="absolute top-2 left-2 px-2 py-0.5 bg-[#121624]/90 border border-[#343e5c] font-mono-num text-[10px] text-slate-300">
                      Cảnh #{index + 1}
                    </span>
                  </div>

                  {/* Details + Action */}
                  <div className="p-3.5 flex items-center justify-between gap-3">
                    <div className="min-w-0 space-y-0.5">
                      <div className="text-[11px] font-mono-num text-violet-300/90 truncate">
                        {isUnlocked
                          ? scene.chapterLabel
                          : scene.isSecret
                            ? 'Ký Ức Ẩn · Chưa mở khóa'
                            : scene.isEnding
                              ? 'Đa Kết Cục · Chưa mở khóa'
                              : 'Chưa mở khóa'}
                      </div>
                      <h3 className="font-pixel text-xs sm:text-sm text-white truncate">
                        {isUnlocked ? scene.titleVi : '???'}
                      </h3>
                      <div className="text-[11px] text-slate-400">
                        {isUnlocked
                          ? `${scene.frames.length} khung thoại`
                          : LOCKED_HINTS[id] ??
                            'Tiến sâu hơn trong chiến dịch để mở ký ức này.'}
                      </div>
                    </div>

                    {isUnlocked ? (
                      <button
                        type="button"
                        onClick={() => onWatchCutscene(id)}
                        className="pixel-btn inline-flex items-center gap-1.5 px-3 py-2 bg-amber-500 hover:bg-amber-400 text-[#121624] font-pixel text-[11px] font-bold whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        <Play className="w-3.5 h-3.5 fill-current" aria-hidden="true" />
                        <span>Xem lại</span>
                      </button>
                    ) : (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-[#121624] border border-[#2c3654] text-slate-500 font-pixel text-[11px] whitespace-nowrap shrink-0">
                        <Lock className="w-3 h-3" aria-hidden="true" />
                        <span>???</span>
                      </span>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        ) : (
          <div className="p-4 sm:p-5 overflow-y-auto space-y-5 bg-[#161b2c]">
            {CHAPTERS.map((chapter) => {
              const entries = getDiariesByChapter(chapter.id);
              const collectedInChapter = entries.filter((e) =>
                diarySet.has(e.id)
              ).length;
              const secretSceneId = entries[0]?.hiddenCutsceneId;
              const secretUnlocked = collectedInChapter === entries.length;

              return (
                <section
                  key={chapter.id}
                  className="pixel-panel p-4 space-y-3 bg-[#121624] border-[#343e5c]"
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-[#2c3654] pb-3">
                    <div className="space-y-0.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3
                          className="font-pixel text-xs sm:text-sm"
                          style={{ color: chapter.accentColor }}
                        >
                          {chapter.nameVi}
                        </h3>
                        <span className="px-2 py-0.5 text-[11px] font-mono-num font-bold bg-[#1c2236] border border-[#343e5c] text-slate-200">
                          {collectedInChapter}/3 mảnh
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-400">
                        Hạ quái Tinh Anh hoặc Boss chương này để thu thập đủ 3 mảnh và mở khóa Ký Ức Ẩn.
                      </p>
                    </div>

                    {secretUnlocked && secretSceneId && (
                      <button
                        type="button"
                        onClick={() => onWatchCutscene(secretSceneId)}
                        className="pixel-btn inline-flex items-center justify-center gap-1.5 px-3 py-2 bg-emerald-500 hover:bg-emerald-400 text-[#121624] font-pixel text-[11px] font-bold whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        <Play className="w-3.5 h-3.5 fill-current" aria-hidden="true" />
                        <span>Xem Ký Ức Ẩn</span>
                      </button>
                    )}
                  </div>

                  <div className="space-y-3">
                    {entries.map((entry) => {
                      const isCollected = diarySet.has(entry.id);
                      if (!isCollected) {
                        return (
                          <div
                            key={entry.id}
                            className="p-3.5 bg-[#0f1320] border border-[#252d46] flex items-center justify-between gap-3 text-slate-500"
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              <Lock className="w-4 h-4 shrink-0" aria-hidden="true" />
                              <div className="min-w-0">
                                <div className="font-pixel text-xs text-slate-400">
                                  Mảnh #{entry.order} · ???
                                </div>
                                <div className="text-[11px] text-slate-500">
                                  Chưa nhặt được. Đánh thắng ải Tinh Anh hoặc Boss ở {chapter.nameVi}.
                                </div>
                              </div>
                            </div>
                            <span className="font-pixel text-[11px] text-slate-600 shrink-0">
                              ???
                            </span>
                          </div>
                        );
                      }

                      return (
                        <article
                          key={entry.id}
                          className="p-4 bg-[#171d2f] border-2 border-amber-400/50 space-y-2.5"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div>
                              <h4 className="font-pixel text-xs sm:text-sm text-amber-300">
                                Mảnh #{entry.order}: {entry.titleVi}
                              </h4>
                              <div className="text-[11px] text-slate-400">
                                {entry.authorVi}
                              </div>
                            </div>
                            <span className="px-2 py-0.5 text-[10px] font-mono-num bg-amber-500/15 border border-amber-400/50 text-amber-200">
                              Song ngữ EN · VI
                            </span>
                          </div>

                          <blockquote className="p-3 bg-[#121624] border-l-2 border-sky-400/70 text-xs sm:text-sm italic text-sky-100 leading-relaxed">
                            &ldquo;{entry.excerptEn}&rdquo;
                          </blockquote>

                          <p className="text-xs sm:text-sm text-slate-200 leading-relaxed">
                            {entry.excerptVi}
                          </p>
                        </article>
                      );
                    })}
                  </div>
                </section>
              );
            })}
          </div>
        )}

        {/* Footer */}
        <div className="px-5 py-3 bg-[#121624] border-t-2 border-[#343e5c] flex items-center justify-between gap-3 text-xs text-slate-400">
          <span>
            Mẹo: Gom đủ 9/9 Mảnh Nhật Ký và thanh tẩy hết Từ Bị Nguyền để mở Kết Cục Ẩn khi hạ Malakor.
          </span>
          <button
            type="button"
            onClick={onClose}
            className="pixel-btn px-4 py-2 bg-[#262e47] hover:bg-[#323d5e] border-[#4b5b87] text-slate-100 font-semibold whitespace-nowrap shrink-0 cursor-pointer"
          >
            Đóng
          </button>
        </div>
      </div>
    </div>
  );
};
