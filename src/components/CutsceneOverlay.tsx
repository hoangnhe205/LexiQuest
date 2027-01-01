import React, { useCallback, useEffect, useState } from 'react';
import { BookOpen, FastForward, Sparkles } from 'lucide-react';
import type {
  CutsceneDefinition,
  CutsceneFrame,
  CutsceneSpeakerRole,
} from '../data/cutscenes';
import { ARTWORK } from '../data/gameData';
import {
  playClick,
  playDamage,
  playGemSocket,
  playTypewriterBeep,
} from '../utils/sfx8bit';
import { MonsterSprite, PixelImage } from './PixelSprites';

interface CutsceneOverlayProps {
  cutscene?: CutsceneDefinition;
  customFrames?: CutsceneFrame[];
  customTitleVi?: string;
  customChapterLabel?: string;
  customBackdropUrl?: string;
  onComplete: () => void;
}

const ROLE_STYLES: Record<
  CutsceneSpeakerRole,
  {
    badge: string;
    border: string;
    nameColor: string;
    roleTag: string;
    glow: string;
  }
> = {
  narrator: {
    badge: 'bg-amber-950/85 border-amber-400/70 text-amber-300',
    border: 'border-amber-400/60',
    nameColor: 'text-amber-300',
    roleTag: 'DẪN CHUYỆN',
    glow: 'shadow-[0_0_28px_rgba(245,158,11,0.2)]',
  },
  hero: {
    badge: 'bg-sky-950/85 border-sky-400/70 text-sky-300',
    border: 'border-sky-400/70',
    nameColor: 'text-sky-300',
    roleTag: 'ANH HÙNG',
    glow: 'shadow-[0_0_28px_rgba(56,189,248,0.25)]',
  },
  boss: {
    badge: 'bg-rose-950/85 border-rose-500/70 text-rose-300',
    border: 'border-rose-500/70',
    nameColor: 'text-rose-300',
    roleTag: 'CHỦ TỂ',
    glow: 'shadow-[0_0_32px_rgba(244,63,94,0.3)]',
  },
};

export const CutsceneOverlay: React.FC<CutsceneOverlayProps> = ({
  cutscene,
  customFrames,
  customTitleVi,
  customChapterLabel,
  customBackdropUrl,
  onComplete,
}) => {
  const [frameIndex, setFrameIndex] = useState(0);
  const [visibleChars, setVisibleChars] = useState(1);
  const [shakeActive, setShakeActive] = useState(false);
  const [flashActive, setFlashActive] = useState(false);
  const [backdropFailed, setBackdropFailed] = useState(false);

  const frames =
    customFrames && customFrames.length > 0
      ? customFrames
      : cutscene?.frames ?? [];
  const effectiveTitleVi =
    customTitleVi ?? cutscene?.titleVi ?? 'Cốt Truyện Cộng Đồng';
  const effectiveChapterLabel =
    customChapterLabel ?? cutscene?.chapterLabel ?? 'Cốt Truyện Tự Sáng Tác';
  const effectiveBackdropUrl =
    customBackdropUrl ?? cutscene?.backdropUrl ?? ARTWORK.meadowBackdrop;
  const effectiveSceneId = cutscene?.id ?? `custom_${effectiveTitleVi}`;

  const currentFrame = frames[Math.min(frameIndex, Math.max(0, frames.length - 1))];
  const fullTextEn = currentFrame?.textEn?.trim() ?? '';
  const fullTextVi = currentFrame?.textVi ?? '';
  const combinedLength = fullTextEn.length + fullTextVi.length;
  const isTyping = visibleChars < combinedLength;
  const isLastFrame = frameIndex >= frames.length - 1;
  const showCredits = Boolean(
    cutscene?.isEnding && (currentFrame?.isCredits || isLastFrame)
  );

  // Khóa cuộn body/html trong suốt thời gian phát cutscene để tránh tràn dọc trên Desktop & Mobile
  useEffect(() => {
    if (typeof document === 'undefined') return;
    const html = document.documentElement;
    const body = document.body;
    const prevHtmlOverflow = html.style.overflow;
    const prevHtmlHeight = html.style.height;
    const prevBodyOverflow = body.style.overflow;
    const prevBodyHeight = body.style.height;
    const prevBodyOverscroll = body.style.overscrollBehavior;

    html.style.overflow = 'hidden';
    html.style.height = '100dvh';
    body.style.overflow = 'hidden';
    body.style.height = '100dvh';
    body.style.overscrollBehavior = 'none';

    return () => {
      html.style.overflow = prevHtmlOverflow;
      html.style.height = prevHtmlHeight;
      body.style.overflow = prevBodyOverflow;
      body.style.height = prevBodyHeight;
      body.style.overscrollBehavior = prevBodyOverscroll;
    };
  }, []);

  // Reset khi đổi sang cảnh phim khác
  useEffect(() => {
    setFrameIndex(0);
    setVisibleChars(1);
    setShakeActive(false);
    setFlashActive(false);
    setBackdropFailed(false);
  }, [effectiveSceneId, effectiveBackdropUrl]);

  // Kích hoạt hiệu ứng shake / flash ngắn hạn mỗi khi chuyển frame (tự tắt, không bao giờ kẹt trắng)
  useEffect(() => {
    if (!currentFrame) return;

    if (currentFrame.effect === 'shake') {
      setShakeActive(true);
      setFlashActive(false);
      playDamage();
      const timer = window.setTimeout(() => setShakeActive(false), 450);
      return () => window.clearTimeout(timer);
    }

    if (currentFrame.effect === 'flash') {
      setShakeActive(false);
      setFlashActive(true);
      playGemSocket();
      const timer = window.setTimeout(() => setFlashActive(false), 500);
      return () => window.clearTimeout(timer);
    }

    setShakeActive(false);
    setFlashActive(false);
    return undefined;
  }, [frameIndex, currentFrame]);

  // Hiệu ứng Typewriter từng ký tự kèm tiếng bíp 8-bit nhẹ (hỗ trợ cả thoại song ngữ EN + VI)
  useEffect(() => {
    if (!currentFrame || visibleChars >= combinedLength) return;

    const combinedText = fullTextEn + fullTextVi;
    const nextChar = combinedText[visibleChars];
    const delay =
      nextChar === '.' || nextChar === '!' || nextChar === '?' || nextChar === '…'
        ? 90
        : nextChar === ',' || nextChar === '—' || nextChar === ':'
          ? 55
          : 24;

    const timer = window.setTimeout(() => {
      const nextCount = visibleChars + 1;
      setVisibleChars(nextCount);
      if (nextChar && !/\s/.test(nextChar) && nextCount % 3 === 1) {
        playTypewriterBeep(currentFrame.speakerRole);
      }
    }, delay);

    return () => window.clearTimeout(timer);
  }, [visibleChars, combinedLength, fullTextEn, fullTextVi, currentFrame]);

  const handleAdvance = useCallback(() => {
    if (!currentFrame) {
      onComplete();
      return;
    }

    if (isTyping) {
      setVisibleChars(combinedLength);
      return;
    }

    playClick();
    if (isLastFrame) {
      onComplete();
      return;
    }

    setFrameIndex((prev) => prev + 1);
    setVisibleChars(1);
  }, [currentFrame, combinedLength, isLastFrame, isTyping, onComplete]);

  const handleSkip = useCallback(
    (e: React.MouseEvent) => {
      e.stopPropagation();
      playClick();
      onComplete();
    },
    [onComplete]
  );

  // Bấm Space hoặc Enter để hiện nhanh / chuyển câu
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Space' || e.key === ' ' || e.key === 'Enter') {
        e.preventDefault();
        handleAdvance();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleAdvance]);

  if (!currentFrame) return null;

  const roleStyle = ROLE_STYLES[currentFrame.speakerRole];
  const displayedTextEn = fullTextEn
    ? fullTextEn.slice(0, Math.min(visibleChars, fullTextEn.length))
    : '';
  const viVisibleCount = Math.max(0, visibleChars - fullTextEn.length);
  const displayedTextVi = fullTextVi.slice(
    0,
    Math.min(viVisibleCount, fullTextVi.length)
  );
  const isTypingEn = fullTextEn.length > 0 && visibleChars < fullTextEn.length;
  const hasCharacterVisual = Boolean(
    !showCredits && (currentFrame.portraitUrl || currentFrame.portraitSprite)
  );

  return (
    <div
      data-testid="cutscene-overlay"
      role="dialog"
      aria-modal="true"
      aria-label={`Cảnh phim: ${effectiveTitleVi}`}
      onClick={handleAdvance}
      className={`fixed inset-0 z-50 h-dvh w-full bg-[#0b0e17] flex flex-col justify-between overflow-hidden select-none cursor-pointer ${
        shakeActive ? 'animate-screen-shake-heavy' : ''
      }`}
    >
      {/* Top Cinema Letterbox Bar */}
      <header className="relative z-30 h-14 sm:h-16 bg-black border-b-2 border-[#262e47] px-4 sm:px-6 flex items-center justify-between gap-3 shrink-0">
        <div className="min-w-0 flex items-center gap-3">
          <span className="px-2 py-0.5 bg-[#1c2236] border border-amber-400/60 font-pixel text-[10px] sm:text-xs text-amber-300 shrink-0">
            {frameIndex + 1}/{frames.length}
          </span>
          <div className="min-w-0">
            <div className="text-[10px] sm:text-xs font-mono-num uppercase tracking-wider text-slate-400 truncate">
              {effectiveChapterLabel}
            </div>
            <h2 className="font-pixel text-xs sm:text-sm text-white truncate">
              {effectiveTitleVi}
            </h2>
          </div>
        </div>

        <button
          type="button"
          onClick={handleSkip}
          className="pixel-btn inline-flex items-center gap-1.5 px-3 sm:px-4 py-1.5 sm:py-2 bg-[#1c2236] hover:bg-[#262e47] border-[#4b5b87] text-amber-300 font-pixel text-[11px] sm:text-xs font-bold shrink-0 cursor-pointer"
        >
          <FastForward className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span>Bỏ qua (Skip)</span>
        </button>
      </header>

      {/* Main Cinematic Viewport (z-0 backdrop -> z-10 character/credits/flash -> z-20 dialogue) */}
      <div className="flex-1 relative min-h-0 flex flex-col justify-end overflow-hidden bg-gradient-to-b from-[#121624] via-[#1c2236] to-[#0b0e17]">
        {/* z-0: Fallback gradient + Moving Backdrop Image */}
        <div className="absolute inset-0 z-0 overflow-hidden bg-gradient-to-b from-[#121624] via-[#1c2236] to-[#0b0e17]">
          {!backdropFailed && effectiveBackdropUrl && (
            <img
              key={effectiveBackdropUrl}
              src={effectiveBackdropUrl}
              alt={effectiveTitleVi}
              referrerPolicy="no-referrer"
              onError={() => setBackdropFailed(true)}
              className="pixel-art w-full h-full object-cover animate-cutscene-ken-burns"
            />
          )}
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#0b0e17]/92 via-[#121624]/40 to-[#0b0e17]/60" />
          <div
            className="pointer-events-none absolute inset-0 opacity-20"
            style={{
              backgroundImage:
                'repeating-linear-gradient(0deg, rgba(0,0,0,0.45) 0px, rgba(0,0,0,0.45) 1px, transparent 1px, transparent 3px)',
            }}
          />
        </div>

        {/* z-10: Center Stage (Character Spotlight or Ending Credits) */}
        {showCredits ? (
          <div className="relative z-10 flex-1 min-h-0 flex items-center justify-center px-4 pt-4 pb-2 overflow-y-auto">
            <div className="w-full max-w-2xl bg-[#121624]/92 border-2 border-amber-400/70 shadow-[0_6px_0_rgba(7,9,16,0.9)] p-4 sm:p-6">
              <div className="animate-cutscene-credits text-center space-y-3">
                <div className="inline-flex items-center gap-2 px-3 py-1 bg-amber-500/15 border border-amber-400/60 text-amber-300 font-pixel text-[11px] sm:text-xs">
                  <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>
                    {cutscene?.endingBadgeVi ?? 'LEXIQUEST — BẢN GIAO ƯỚC CÂM LẶNG'}
                  </span>
                  <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                </div>

                <h3 className="font-pixel text-base sm:text-xl text-white">
                  {cutscene?.endingHeadingVi ?? effectiveTitleVi.toUpperCase()}
                </h3>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-1 text-xs">
                  <div className="p-2 bg-[#1c2236]/95 border border-[#343e5c]">
                    <div className="text-[10px] font-pixel text-emerald-300">HỒI I</div>
                    <div className="text-slate-200 font-medium">Thảo Nguyên Thì Thầm</div>
                    <div className="text-[11px] text-slate-400">Giải phóng Động Từ</div>
                  </div>
                  <div className="p-2 bg-[#1c2236]/95 border border-[#343e5c]">
                    <div className="text-[10px] font-pixel text-amber-300">HỒI II</div>
                    <div className="text-slate-200 font-medium">Chợ Đồng Hồ Cổ</div>
                    <div className="text-[11px] text-slate-400">Cân Bằng &amp; Lắng Nghe</div>
                  </div>
                  <div className="p-2 bg-[#1c2236]/95 border border-[#343e5c]">
                    <div className="text-[10px] font-pixel text-rose-300">HỒI III</div>
                    <div className="text-slate-200 font-medium">Thành Trì Hắc Diện</div>
                    <div className="text-[11px] text-slate-400">Ngôn Ngữ Sống Mãi</div>
                  </div>
                </div>

                <div className="pt-2 border-t border-[#2c3654] space-y-1 text-xs text-slate-300">
                  <p className="font-pixel text-amber-300 text-[11px]">
                    TRI ÂN HIỆP SĨ HỌC GIẢ
                  </p>
                  <p className="text-slate-400">
                    Ý tưởng · Thiết kế Pixel RPG · Âm thanh Chiptune 8-bit · Đội ngũ phát triển LexiQuest
                  </p>
                </div>
              </div>
            </div>
          </div>
        ) : (
          <div className="relative z-10 flex-1 min-h-0 flex items-center justify-center px-4 pt-4 pb-2 pointer-events-none">
            {hasCharacterVisual && (
              <div
                className={`p-2 bg-[#121624]/85 border-2 ${roleStyle.border} ${roleStyle.glow} animate-sprite-bob`}
              >
                {currentFrame.portraitUrl ? (
                  <div className="w-28 h-28 sm:w-40 sm:h-40 overflow-hidden bg-[#1c2236]">
                    <PixelImage
                      key={`stage-${currentFrame.portraitUrl}`}
                      src={currentFrame.portraitUrl}
                      alt={currentFrame.speakerName}
                      fallbackLabel={currentFrame.speakerName}
                      className="w-full h-full object-cover"
                    />
                  </div>
                ) : currentFrame.portraitSprite ? (
                  <div className="w-28 h-28 sm:w-40 sm:h-40 flex items-center justify-center bg-[#1c2236]">
                    <MonsterSprite
                      sprite={currentFrame.portraitSprite}
                      size={112}
                    />
                  </div>
                ) : null}
              </div>
            )}
          </div>
        )}

        {/* Transient White Flash Overlay (z-10, below dialogue z-20, base opacity-0 so reduced-motion never gets stuck white) */}
        {flashActive && (
          <div
            key={`flash-${frameIndex}`}
            className="pointer-events-none absolute inset-0 z-10 bg-white opacity-0 animate-cutscene-flash"
          />
        )}

        {/* z-20: Dialogue Box (always visible above backdrop & effects) */}
        <div className="relative z-20 shrink-0 w-full max-w-4xl mx-auto px-4 sm:px-6 pb-4 sm:pb-6">
          <div className="bg-[#121624]/95 border-2 border-[#414d70] shadow-[0_8px_0_rgba(7,9,16,0.92),inset_0_1px_0_rgba(255,255,255,0.08)]">
            {/* Speaker Nameplate Bar */}
            <div className="bg-[#1c2236] border-b-2 border-[#343e5c] px-4 py-2 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <span
                  className={`px-2 py-0.5 border font-pixel text-[10px] shrink-0 ${roleStyle.badge}`}
                >
                  {roleStyle.roleTag}
                </span>
                <span
                  className={`font-pixel text-xs sm:text-sm truncate ${roleStyle.nameColor}`}
                >
                  {currentFrame.speakerName}
                </span>
              </div>

              <div className="flex items-center gap-1 shrink-0">
                {frames.map((_, idx) => (
                  <span
                    key={idx}
                    className={`h-1.5 transition-all ${
                      idx === frameIndex
                        ? 'w-5 bg-amber-400'
                        : idx < frameIndex
                          ? 'w-2 bg-amber-400/50'
                          : 'w-2 bg-[#343e5c]'
                    }`}
                  />
                ))}
              </div>
            </div>

            {/* Dialogue Content + Portrait */}
            <div className="p-4 sm:p-5 flex flex-col sm:flex-row items-start gap-4">
              {/* Speaker Portrait Frame */}
              <div
                className={`w-20 h-20 sm:w-24 sm:h-24 shrink-0 bg-[#1c2236] border-2 ${roleStyle.border} flex items-center justify-center overflow-hidden shadow-[0_4px_0_rgba(7,9,16,0.85)]`}
              >
                {currentFrame.portraitUrl ? (
                  <PixelImage
                    key={`portrait-${currentFrame.portraitUrl}`}
                    src={currentFrame.portraitUrl}
                    alt={currentFrame.speakerName}
                    fallbackLabel={currentFrame.speakerName.slice(0, 6)}
                    className="w-full h-full object-cover"
                  />
                ) : currentFrame.portraitSprite ? (
                  <MonsterSprite
                    sprite={currentFrame.portraitSprite}
                    size={76}
                    className="animate-sprite-bob"
                  />
                ) : (
                  <div className="flex flex-col items-center justify-center gap-1 text-amber-300/90">
                    <BookOpen className="w-8 h-8" aria-hidden="true" />
                    <span className="font-pixel text-[9px] text-amber-200/80">
                      LORE
                    </span>
                  </div>
                )}
              </div>

              {/* Typewriter Text Area */}
              <div className="flex-1 min-w-0 flex flex-col justify-between min-h-[5.5rem] sm:min-h-[6rem] space-y-2.5">
                <div className="space-y-1.5">
                  {fullTextEn && (
                    <p className="text-sm sm:text-base text-sky-200 italic leading-relaxed tracking-wide">
                      &ldquo;{displayedTextEn}&rdquo;
                      {isTypingEn && (
                        <span
                          aria-hidden="true"
                          className="inline-block w-2 h-4 ml-1 align-middle bg-sky-300 animate-cutscene-cursor"
                        />
                      )}
                    </p>
                  )}
                  {(displayedTextVi || !fullTextEn) && (
                    <p className="text-sm sm:text-base text-slate-100 leading-relaxed tracking-wide">
                      {displayedTextVi}
                      {isTyping && !isTypingEn && (
                        <span
                          aria-hidden="true"
                          className="inline-block w-2 h-4 ml-1 align-middle bg-amber-400 animate-cutscene-cursor"
                        />
                      )}
                    </p>
                  )}
                </div>

                <div className="flex items-center justify-end gap-2 font-pixel text-[10px] sm:text-xs text-amber-300/90">
                  {isTyping ? (
                    <span className="text-slate-400">
                      Nhấn Space / Chạm để hiện cả câu
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1.5">
                      <span>
                        {isLastFrame
                          ? 'Nhấn Space / Chạm để kết thúc'
                          : 'Nhấn Space / Chạm để tiếp tục'}
                      </span>
                      <span className="animate-cutscene-cursor" aria-hidden="true">
                        ▼
                      </span>
                    </span>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Bottom Cinema Letterbox Bar */}
      <footer className="relative z-30 h-10 sm:h-12 bg-black border-t-2 border-[#262e47] px-4 sm:px-6 flex items-center justify-between text-[10px] sm:text-xs text-slate-500 font-pixel shrink-0">
        <span>LEXIQUEST CINEMA ENGINE</span>
        <span className="hidden sm:inline">SPACE / CLICK: TIẾP TỤC</span>
      </footer>
    </div>
  );
};
