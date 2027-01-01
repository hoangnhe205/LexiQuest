import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Award,
  BookOpen,
  Check,
  Coins,
  Eye,
  EyeOff,
  Heart,
  Lock,
  Play,
  RotateCcw,
  ScrollText,
  Sparkles,
  Volume2,
  X,
} from 'lucide-react';
import { useI18n } from '../contexts/I18nContext';
import {
  STORY_CHAPTERS,
  STORY_ENDINGS,
  getStoryChapterById,
  type StoryChapter,
  type StoryChoice,
  type StoryLocationId,
} from '../data/storyCampaign';
import type {
  HeroSaveState,
  StoryChoiceTone,
  StoryEndingId,
  StoryNpcId,
  StoryProgressState,
} from '../types/game';
import { resolveHeroVisualLoadout } from '../utils/heroEquipmentVisuals';
import {
  applyStoryChoice,
  getAvailableStoryChoices,
  isStoryChapterUnlocked,
  normalizeStoryProgress,
  resolveStoryEnding,
  type AffinityChangeEntry,
} from '../utils/storyEngine';
import { playClick } from '../utils/sfx8bit';
import { getEffectiveVoiceVolume } from '../utils/audioMixer';
import { NpcPortraitCanvas } from './NpcPortraitCanvas';

interface StoryVNModalProps {
  hero: HeroSaveState;
  onUpdateStoryProgress: (
    nextProgress: StoryProgressState,
    bonusGold?: number
  ) => void;
  onClose: () => void;
}

const NPC_META: Record<
  StoryNpcId,
  { nameVi: string; nameEn: string; roleVi: string; roleEn: string; color: string }
> = {
  aldric: {
    nameVi: 'Chỉ huy Aldric',
    nameEn: 'Commander Aldric',
    roleVi: 'Thủ Lĩnh Cổng Thành',
    roleEn: 'Gate Commander',
    color: '#f59e0b',
  },
  lyra: {
    nameVi: 'Đại Pháp Sư Lyra',
    nameEn: 'Archmage Lyra',
    roleVi: 'Người Giữ Thư Viện',
    roleEn: 'Archive Archmage',
    color: '#C084FC',
  },
  vex: {
    nameVi: 'Kẻ Ẩn Danh Vex',
    nameEn: 'Shadow Broker Vex',
    roleVi: 'Mạng Lưới Hoàng Hôn',
    roleEn: 'Twilight Network',
    color: '#38bdf8',
  },
};

const TONE_BADGE_STYLE: Record<StoryChoiceTone, string> = {
  diplomacy: 'bg-amber-950/80 border-amber-400/70 text-amber-200',
  scholarly: 'bg-purple-950/80 border-purple-400/70 text-purple-200',
  bold: 'bg-rose-950/80 border-rose-400/70 text-rose-200',
  idiom_check: 'bg-emerald-950/80 border-emerald-400/80 text-emerald-200',
};

const LOCATION_BACKDROP: Record<
  StoryLocationId,
  { gradient: string; accent: string }
> = {
  gate: {
    gradient: 'from-[#221914] via-[#1b2236] to-[#121624]',
    accent: '#f59e0b',
  },
  archive: {
    gradient: 'from-[#1f1333] via-[#1b1f38] to-[#121624]',
    accent: '#C084FC',
  },
  underpass: {
    gradient: 'from-[#0d1924] via-[#162033] to-[#121624]',
    accent: '#38bdf8',
  },
  sanctum: {
    gradient: 'from-[#241b12] via-[#1f1833] to-[#121624]',
    accent: '#fbbf24',
  },
};

function speakEnglishDialogue(text: string): void {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  try {
    const voiceVolume = getEffectiveVoiceVolume();
    if (voiceVolume <= 0) return;
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = 'en-US';
    utter.rate = 0.96;
    utter.volume = voiceVolume;
    window.speechSynthesis.speak(utter);
  } catch {
    // Ignore environments without speechSynthesis audio output
  }
}

export const StoryVNModal: React.FC<StoryVNModalProps> = ({
  hero,
  onUpdateStoryProgress,
  onClose,
}) => {
  const { lang, t } = useI18n();
  const isVi = lang === 'vi';

  const progress = useMemo(
    () => normalizeStoryProgress(hero.storyProgress),
    [hero.storyProgress]
  );
  const heroLoadout = useMemo(() => resolveHeroVisualLoadout(hero), [hero]);

  const [mode, setMode] = useState<'hub' | 'scene' | 'ending'>('hub');
  const [activeChapterId, setActiveChapterId] = useState<string | null>(null);
  const [activeSceneId, setActiveSceneId] = useState<string | null>(null);
  const [showViSubtitles, setShowViSubtitles] = useState<boolean>(true);
  const [typedChars, setTypedChars] = useState<number>(0);
  const [affinityToast, setAffinityToast] = useState<AffinityChangeEntry[] | null>(
    null
  );
  const [resolvedEndingId, setResolvedEndingId] = useState<StoryEndingId | null>(
    null
  );
  const [endingBonusAwarded, setEndingBonusAwarded] = useState<number>(0);
  const toastTimerRef = useRef<number | null>(null);

  const activeChapter: StoryChapter | undefined = activeChapterId
    ? getStoryChapterById(activeChapterId)
    : undefined;
  const activeScene = activeChapter?.scenes.find((s) => s.id === activeSceneId);

  const fullDialogueText = activeScene?.textEn ?? '';
  const isTypingDone = typedChars >= fullDialogueText.length;

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        try {
          window.speechSynthesis.cancel();
        } catch {
          // ignore
        }
      }
    };
  }, []);

  useEffect(() => {
    if (mode !== 'scene' || !activeScene) return;
    setTypedChars(0);
    const len = activeScene.textEn.length;
    if (len === 0) return;

    const timer = window.setInterval(() => {
      setTypedChars((prev) => {
        if (prev >= len) {
          window.clearInterval(timer);
          return len;
        }
        return Math.min(len, prev + 2);
      });
    }, 18);

    return () => window.clearInterval(timer);
  }, [mode, activeScene?.id, activeScene?.textEn]);

  const startChapter = (chapter: StoryChapter) => {
    playClick();
    setActiveChapterId(chapter.id);
    setActiveSceneId(chapter.startSceneId);
    setAffinityToast(null);
    setMode('scene');
  };

  const handleCompleteTyping = () => {
    if (!activeScene) return;
    if (!isTypingDone) {
      setTypedChars(activeScene.textEn.length);
    }
  };

  const handleSelectChoice = (choice: StoryChoice) => {
    if (!activeChapter) return;
    playClick();

    const result = applyStoryChoice(progress, choice, activeChapter.id);
    let updatedProgress = result.nextProgress;
    let bonusGold = 0;

    if (result.affinityChanges.length > 0) {
      setAffinityToast(result.affinityChanges);
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
      toastTimerRef.current = window.setTimeout(() => {
        setAffinityToast(null);
      }, 2400);
    }

    if (result.triggersEnding) {
      const ending = resolveStoryEnding(updatedProgress);
      const alreadyUnlocked = updatedProgress.unlockedEndings.includes(
        ending.endingId
      );
      const nextEndings = alreadyUnlocked
        ? updatedProgress.unlockedEndings
        : [...updatedProgress.unlockedEndings, ending.endingId];
      bonusGold = alreadyUnlocked ? 0 : ending.rewardGold;

      updatedProgress = {
        ...updatedProgress,
        unlockedEndings: nextEndings,
        flags: {
          ...updatedProgress.flags,
          story_cloak_theme: ending.rewardCloakTheme,
        },
        equippedTitle:
          updatedProgress.equippedTitle ??
          (isVi ? ending.titleBadgeVi : ending.titleBadgeEn),
      };

      onUpdateStoryProgress(updatedProgress, bonusGold);
      setResolvedEndingId(ending.endingId);
      setEndingBonusAwarded(bonusGold);
      setMode('ending');
      return;
    }

    onUpdateStoryProgress(updatedProgress, 0);

    if (result.nextSceneId) {
      setActiveSceneId(result.nextSceneId);
    } else {
      setMode('hub');
      setActiveChapterId(null);
      setActiveSceneId(null);
    }
  };

  const handleEquipEndingTitle = (endingId: StoryEndingId) => {
    playClick();
    const def = STORY_ENDINGS[endingId];
    const titleLabel = isVi ? def.titleBadgeVi : def.titleBadgeEn;
    onUpdateStoryProgress({
      ...progress,
      equippedTitle: titleLabel,
      flags: {
        ...progress.flags,
        story_cloak_theme: def.rewardCloakTheme,
      },
    });
  };

  const availableChoices = useMemo(() => {
    if (!activeScene) return [];
    return getAvailableStoryChoices(activeScene, progress);
  }, [activeScene, progress]);

  const activeEndingDef = resolvedEndingId
    ? STORY_ENDINGS[resolvedEndingId]
    : null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={t('storyVN.title')}
      className="fixed inset-0 z-50 bg-black/80 backdrop-blur-xs flex items-center justify-center p-2 sm:p-4 overflow-y-auto"
    >
      <div className="pixel-panel w-full max-w-4xl bg-[#121624] border-2 border-amber-400/80 shadow-[0_0_32px_rgba(251,191,36,0.18)] flex flex-col max-h-[92vh] overflow-hidden">
        {/* Modal Header */}
        <div className="flex items-center justify-between gap-3 px-4 py-3 bg-[#181e30] border-b-2 border-[#343e5c]">
          <div className="flex items-center gap-2.5 min-w-0">
            <ScrollText className="w-5 h-5 text-amber-400 shrink-0" aria-hidden="true" />
            <div className="min-w-0">
              <h2 className="font-pixel text-sm sm:text-base text-amber-300 truncate">
                {t('storyVN.title')}
              </h2>
              <p className="text-[11px] text-slate-400 truncate">
                {mode === 'scene' && activeChapter
                  ? isVi
                    ? activeChapter.titleVi
                    : activeChapter.titleEn
                  : t('storyVN.subtitle')}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {mode !== 'hub' && (
              <button
                type="button"
                onClick={() => {
                  playClick();
                  setMode('hub');
                }}
                className="pixel-btn px-2.5 py-1.5 bg-[#232b44] hover:bg-[#2d3859] border-[#43507a] text-slate-200 text-xs font-bold cursor-pointer"
              >
                {t('storyVN.backToHub')}
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label={t('storyVN.close')}
              className="pixel-btn p-1.5 bg-[#232b44] hover:bg-rose-950/70 border-[#43507a] text-slate-200 cursor-pointer"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Modal Body */}
        <div className="p-4 sm:p-5 overflow-y-auto space-y-5 flex-1">
          {mode === 'hub' && (
            <>
              {/* Affinity Strip */}
              <section className="space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-pixel text-xs text-slate-200 flex items-center gap-1.5">
                    <Heart className="w-3.5 h-3.5 text-rose-400" aria-hidden="true" />
                    <span>{t('storyVN.affinityTitle')}</span>
                  </h3>
                  {progress.equippedTitle && (
                    <span className="px-2 py-0.5 text-[11px] font-pixel bg-amber-950/80 border border-amber-400 text-amber-200">
                      ✦ {progress.equippedTitle}
                    </span>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {(['aldric', 'lyra', 'vex'] as StoryNpcId[]).map((npcId) => {
                    const meta = NPC_META[npcId];
                    const score = progress.affinity[npcId];
                    return (
                      <div
                        key={npcId}
                        className="bg-[#181e30] border border-[#343e5c] p-3 flex items-center gap-3"
                      >
                        <div
                          className="border-2 shrink-0 bg-[#121624]"
                          style={{ borderColor: meta.color }}
                        >
                          <NpcPortraitCanvas
                            character={npcId}
                            expression={score >= 55 ? 'happy' : 'neutral'}
                            size={52}
                          />
                        </div>
                        <div className="min-w-0 flex-1 space-y-1">
                          <div
                            className="text-xs font-bold truncate"
                            style={{ color: meta.color }}
                          >
                            {isVi ? meta.nameVi : meta.nameEn}
                          </div>
                          <div className="text-[10px] text-slate-400 truncate">
                            {isVi ? meta.roleVi : meta.roleEn}
                          </div>
                          <div className="flex items-center gap-2">
                            <div className="flex-1 h-2 bg-[#121624] border border-[#343e5c] overflow-hidden">
                              <div
                                className="h-full transition-all duration-300"
                                style={{
                                  width: `${score}%`,
                                  backgroundColor: meta.color,
                                }}
                              />
                            </div>
                            <span className="text-[11px] font-mono-num font-bold text-slate-200">
                              {score}/100
                            </span>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>

              {/* 4 Interactive Chapters */}
              <section className="space-y-2.5">
                <h3 className="font-pixel text-xs text-slate-200 flex items-center gap-1.5">
                  <BookOpen className="w-3.5 h-3.5 text-amber-400" aria-hidden="true" />
                  <span>
                    {t('storyVN.chaptersTitle')} ({progress.completedChapters.length}/
                    {STORY_CHAPTERS.length})
                  </span>
                </h3>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {STORY_CHAPTERS.map((chapter, idx) => {
                    const unlocked = isStoryChapterUnlocked(idx, progress);
                    const completed = progress.completedChapters.includes(chapter.id);
                    const npcMeta = NPC_META[chapter.featuredNpc];

                    return (
                      <div
                        key={chapter.id}
                        className={`p-3.5 border-2 flex flex-col justify-between gap-3 ${
                          completed
                            ? 'bg-[#172131] border-emerald-500/70'
                            : unlocked
                              ? 'bg-[#1a2036] border-amber-400/75'
                              : 'bg-[#141826] border-[#2c344f] opacity-70'
                        }`}
                      >
                        <div className="flex items-start gap-3">
                          <div
                            className="border shrink-0 bg-[#121624]"
                            style={{ borderColor: npcMeta.color }}
                          >
                            <NpcPortraitCanvas
                              character={chapter.featuredNpc}
                              expression={completed ? 'happy' : 'neutral'}
                              size={56}
                            />
                          </div>
                          <div className="min-w-0 space-y-1">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="font-pixel text-xs text-white">
                                {isVi ? chapter.titleVi : chapter.titleEn}
                              </span>
                            </div>
                            <p className="text-xs text-slate-300 leading-relaxed">
                              {isVi ? chapter.subtitleVi : chapter.subtitleEn}
                            </p>
                            <div className="flex items-center gap-2 pt-0.5">
                              {completed ? (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-bold bg-emerald-950/80 border border-emerald-400/70 text-emerald-300">
                                  <Check className="w-3 h-3" aria-hidden="true" />
                                  {t('storyVN.completed')}
                                </span>
                              ) : unlocked ? (
                                <span className="px-2 py-0.5 text-[10px] font-bold bg-amber-950/80 border border-amber-400/70 text-amber-200">
                                  {t('storyVN.ready')}
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-bold bg-[#121624] border border-[#343e5c] text-slate-400">
                                  <Lock className="w-3 h-3" aria-hidden="true" />
                                  {t('storyVN.locked')}
                                </span>
                              )}
                            </div>
                          </div>
                        </div>

                        <button
                          type="button"
                          data-testid={`story-chapter-start-${chapter.id}`}
                          disabled={!unlocked}
                          onClick={() => startChapter(chapter)}
                          className={`pixel-btn w-full py-2 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${
                            completed
                              ? 'bg-[#262e47] hover:bg-[#323d5e] border-[#4b5b87] text-slate-100'
                              : 'bg-amber-500 hover:bg-amber-400 text-[#121624]'
                          }`}
                        >
                          {completed ? (
                            <>
                              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>{t('storyVN.replayChapter')}</span>
                            </>
                          ) : (
                            <>
                              <Play className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>{t('storyVN.playChapter')}</span>
                            </>
                          )}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </section>

              {/* 3 Endings Collection */}
              <section className="space-y-2.5">
                <h3 className="font-pixel text-xs text-slate-200 flex items-center gap-1.5">
                  <Award className="w-3.5 h-3.5 text-yellow-400" aria-hidden="true" />
                  <span>
                    {t('storyVN.endingsTitle')} ({progress.unlockedEndings.length}/3)
                  </span>
                </h3>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {(Object.keys(STORY_ENDINGS) as StoryEndingId[]).map((endId) => {
                    const def = STORY_ENDINGS[endId];
                    const unlocked = progress.unlockedEndings.includes(endId);
                    const badgeLabel = isVi ? def.titleBadgeVi : def.titleBadgeEn;
                    const isEquipped = progress.equippedTitle === badgeLabel;

                    return (
                      <div
                        key={endId}
                        className={`p-3 border flex flex-col justify-between gap-2.5 ${
                          unlocked
                            ? 'bg-[#181e30]'
                            : 'bg-[#131726] border-[#29314a] opacity-70'
                        }`}
                        style={{
                          borderColor: unlocked ? def.accentColor : undefined,
                        }}
                      >
                        <div className="space-y-1">
                          <div
                            className="font-pixel text-xs"
                            style={{ color: unlocked ? def.accentColor : '#94a3b8' }}
                          >
                            {unlocked
                              ? isVi
                                ? def.titleVi
                                : def.titleEn
                              : t('storyVN.endingLockedTitle')}
                          </div>
                          <p className="text-[11px] text-slate-300 leading-relaxed">
                            {unlocked
                              ? isVi
                                ? def.summaryVi
                                : def.summaryEn
                              : t('storyVN.endingLockedDesc')}
                          </p>
                        </div>

                        {unlocked && (
                          <button
                            type="button"
                            onClick={() => handleEquipEndingTitle(endId)}
                            className={`pixel-btn w-full py-1.5 text-[11px] font-bold cursor-pointer ${
                              isEquipped
                                ? 'bg-emerald-950/70 border-emerald-400 text-emerald-300'
                                : 'bg-[#252e47] hover:bg-[#313c5c] border-[#4b5b87] text-amber-200'
                            }`}
                          >
                            {isEquipped
                              ? t('storyVN.titleEquipped')
                              : t('storyVN.equipTitle')}
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              </section>
            </>
          )}

          {mode === 'scene' && activeScene && (
            <div className="space-y-4">
              {/* Visual Novel Stage */}
              <div
                className={`relative border-2 border-[#343e5c] bg-gradient-to-b ${LOCATION_BACKDROP[activeScene.location].gradient} p-4 sm:p-5 overflow-hidden`}
              >
                {/* Location Pill + Affinity Toast */}
                <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
                  <span
                    className="px-2.5 py-1 text-[11px] font-pixel bg-[#121624]/90 border"
                    style={{
                      color: LOCATION_BACKDROP[activeScene.location].accent,
                      borderColor: `${LOCATION_BACKDROP[activeScene.location].accent}80`,
                    }}
                  >
                    📍 {isVi ? activeScene.locationLabelVi : activeScene.locationLabelEn}
                  </span>

                  {affinityToast && affinityToast.length > 0 && (
                    <div className="flex flex-wrap items-center gap-1.5 animate-pulse">
                      {affinityToast.map((ch) => (
                        <span
                          key={ch.npc}
                          className={`px-2 py-0.5 text-[11px] font-mono-num font-bold border ${
                            ch.delta >= 0
                              ? 'bg-emerald-950/90 border-emerald-400 text-emerald-300'
                              : 'bg-rose-950/90 border-rose-400 text-rose-300'
                          }`}
                        >
                          {ch.delta >= 0 ? `+${ch.delta}` : ch.delta}{' '}
                          {NPC_META[ch.npc].nameEn.split(' ').slice(-1)[0]}
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                {/* Portraits Row */}
                <div className="flex items-end justify-between gap-4 px-2 sm:px-6 pt-2">
                  {/* Left: Active NPC */}
                  <div
                    className={`flex flex-col items-center gap-1.5 transition-transform duration-200 ${
                      activeScene.speaker !== 'hero'
                        ? 'scale-105 opacity-100'
                        : 'scale-95 opacity-70'
                    }`}
                  >
                    <div
                      className="p-1 bg-[#121624] border-2"
                      style={{
                        borderColor:
                          activeScene.speaker !== 'hero'
                            ? NPC_META[activeScene.speaker].color
                            : NPC_META[activeChapter?.featuredNpc ?? 'aldric'].color,
                      }}
                    >
                      <NpcPortraitCanvas
                        character={
                          activeScene.speaker !== 'hero'
                            ? activeScene.speaker
                            : activeChapter?.featuredNpc ?? 'aldric'
                        }
                        expression={
                          activeScene.speaker !== 'hero'
                            ? activeScene.expression
                            : 'neutral'
                        }
                        size={96}
                      />
                    </div>
                  </div>

                  {/* Right: Hero */}
                  <div
                    className={`flex flex-col items-center gap-1.5 transition-transform duration-200 ${
                      activeScene.speaker === 'hero'
                        ? 'scale-105 opacity-100'
                        : 'scale-95 opacity-75'
                    }`}
                  >
                    <div className="p-1 bg-[#121624] border-2 border-amber-400/80">
                      <NpcPortraitCanvas
                        character="hero"
                        expression={
                          activeScene.speaker === 'hero'
                            ? activeScene.expression
                            : 'neutral'
                        }
                        heroLoadout={heroLoadout}
                        size={96}
                      />
                    </div>
                  </div>
                </div>
              </div>

              {/* Dialogue Box */}
              <div
                data-testid="story-vn-dialogue-box"
                onClick={handleCompleteTyping}
                className="bg-[#181e30] border-2 border-amber-400/75 p-4 space-y-3 cursor-pointer"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#343e5c] pb-2">
                  <span className="font-pixel text-xs sm:text-sm text-amber-300">
                    {isVi ? activeScene.speakerNameVi : activeScene.speakerNameEn}
                  </span>

                  <div
                    className="flex items-center gap-2"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <button
                      type="button"
                      onClick={() => speakEnglishDialogue(activeScene.textEn)}
                      className="pixel-btn px-2.5 py-1 bg-[#252e47] hover:bg-[#313c5c] border-[#4b5b87] text-sky-200 text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Volume2 className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>{t('storyVN.listenEn')}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setShowViSubtitles((v) => !v)}
                      className="pixel-btn px-2.5 py-1 bg-[#252e47] hover:bg-[#313c5c] border-[#4b5b87] text-slate-200 text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                    >
                      {showViSubtitles ? (
                        <EyeOff className="w-3.5 h-3.5" aria-hidden="true" />
                      ) : (
                        <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                      )}
                      <span>
                        {showViSubtitles
                          ? t('storyVN.hideViSub')
                          : t('storyVN.showViSub')}
                      </span>
                    </button>
                  </div>
                </div>

                <p className="text-sm sm:text-base text-white leading-relaxed font-medium min-h-[3.2rem]">
                  {activeScene.textEn.slice(0, typedChars)}
                  {!isTypingDone && (
                    <span className="inline-block w-2 h-4 bg-amber-300 ml-0.5 animate-pulse align-middle" />
                  )}
                </p>

                {showViSubtitles && (
                  <p className="text-xs sm:text-sm text-slate-300 leading-relaxed border-t border-[#2a3350] pt-2">
                    {activeScene.textVi}
                  </p>
                )}

                {!isTypingDone && (
                  <div className="text-[10px] text-amber-300/80 text-right">
                    {t('storyVN.clickToReveal')}
                  </div>
                )}
              </div>

              {/* Branching Choices */}
              <div className="space-y-2">
                {availableChoices.map((choice) => (
                  <button
                    key={choice.id}
                    type="button"
                    data-testid="story-vn-choice"
                    onClick={() => handleSelectChoice(choice)}
                    className="w-full text-left p-3 bg-[#161c2e] hover:bg-[#212944] border-2 border-[#343e5c] hover:border-amber-400 transition-colors cursor-pointer space-y-1"
                  >
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`px-2 py-0.5 text-[10px] font-bold border uppercase ${TONE_BADGE_STYLE[choice.tone]}`}
                      >
                        [{t(`storyVN.tone.${choice.tone}`)}]
                      </span>
                      {choice.condition && (
                        <span className="px-2 py-0.5 text-[10px] font-bold bg-amber-950/70 border border-amber-400/70 text-amber-200">
                          ✨ {t('storyVN.unlockedBranch')}
                        </span>
                      )}
                    </div>
                    <div className="text-xs sm:text-sm text-white font-semibold leading-snug">
                      {choice.labelEn}
                    </div>
                    {showViSubtitles && (
                      <div className="text-[11px] text-slate-400 leading-snug">
                        {choice.labelVi}
                      </div>
                    )}
                  </button>
                ))}
              </div>
            </div>
          )}

          {mode === 'ending' && activeEndingDef && (
            <div className="p-5 bg-gradient-to-b from-[#1e2238] to-[#121624] border-2 border-amber-400 space-y-5 text-center">
              <div className="flex justify-center">
                <div
                  className="p-1.5 bg-[#121624] border-2"
                  style={{ borderColor: activeEndingDef.accentColor }}
                >
                  <NpcPortraitCanvas
                    character={activeEndingDef.npcId}
                    expression="happy"
                    size={96}
                  />
                </div>
              </div>

              <div className="space-y-2">
                <div className="inline-flex items-center gap-1.5 px-3 py-1 text-xs font-pixel bg-amber-950/80 border border-amber-400 text-amber-200">
                  <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{t('storyVN.endingReached')}</span>
                </div>
                <h3
                  className="font-pixel text-lg sm:text-xl"
                  style={{ color: activeEndingDef.accentColor }}
                >
                  {isVi ? activeEndingDef.titleVi : activeEndingDef.titleEn}
                </h3>
                <p className="text-xs sm:text-sm text-slate-200 max-w-2xl mx-auto leading-relaxed">
                  {isVi ? activeEndingDef.summaryVi : activeEndingDef.summaryEn}
                </p>
              </div>

              <div className="flex flex-wrap items-center justify-center gap-3 text-xs font-mono-num">
                {endingBonusAwarded > 0 && (
                  <span className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-amber-950/70 border border-amber-400 text-amber-200 font-bold">
                    <Coins className="w-4 h-4" aria-hidden="true" />+
                    {endingBonusAwarded} {isVi ? 'Vàng' : 'Gold'}
                  </span>
                )}
                <span className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-purple-950/70 border border-purple-400 text-purple-200 font-bold">
                  <Award className="w-4 h-4" aria-hidden="true" />
                  {isVi
                    ? activeEndingDef.titleBadgeVi
                    : activeEndingDef.titleBadgeEn}
                </span>
              </div>

              <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => handleEquipEndingTitle(activeEndingDef.endingId)}
                  className="pixel-btn px-4 py-2 bg-amber-500 hover:bg-amber-400 text-[#121624] text-xs font-bold cursor-pointer"
                >
                  {t('storyVN.equipTitle')}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    playClick();
                    setMode('hub');
                  }}
                  className="pixel-btn px-4 py-2 bg-[#252e47] hover:bg-[#313c5c] border-[#4b5b87] text-white text-xs font-bold cursor-pointer"
                >
                  {t('storyVN.backToHub')}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default StoryVNModal;
