import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Compass,
  Eye,
  Film,
  Heart,
  Loader2,
  PenTool,
  Play,
  Plus,
  RefreshCw,
  Search,
  Send,
  Skull,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { ARTWORK } from '../data/gameData';
import { apiUrl } from '../utils/apiConfig';
import type {
  CommunityStoryCefrLevel,
  CommunityStoryDraft,
  CommunityStoryFrame,
  CommunityStoryQuestion,
  CommunityStoryRecord,
  HeroSaveState,
} from '../types/game';
import {
  getOrCreateCommunitySyncCode,
  getSavedPlayerName,
  savePlayerName,
} from '../utils/community';
import {
  buildCustomCutsceneFrames,
  buildQuestionsFromLexicon,
  COMMUNITY_STORY_FIRST_CLEAR_REWARD,
  COMMUNITY_STORY_MAX_FRAMES,
  COMMUNITY_STORY_MAX_QUESTIONS,
  COMMUNITY_STORY_MIN_FRAMES,
  COMMUNITY_STORY_MIN_QUESTIONS,
  validateStoryDraft,
} from '../utils/guildVaultAndStories';
import { playClick, playLevelUp } from '../utils/sfx8bit';
import { CutsceneOverlay } from './CutsceneOverlay';

interface CommunityStoryModalProps {
  hero: HeroSaveState;
  onPlayStory: (story: CommunityStoryRecord) => void;
  onLikeStory: (storyId: string) => void;
  onClose: () => void;
}

const CEFR_FILTERS: Array<{ id: 'all' | CommunityStoryCefrLevel; label: string }> = [
  { id: 'all', label: 'Tất cả' },
  { id: 'A1-A2', label: 'A1-A2' },
  { id: 'A2-B1', label: 'A2-B1' },
  { id: 'B1-B2', label: 'B1-B2' },
];

const CEFR_BADGE_CLASS: Record<CommunityStoryCefrLevel, string> = {
  'A1-A2': 'bg-emerald-950/80 border-emerald-400/70 text-emerald-300',
  'A2-B1': 'bg-amber-950/80 border-amber-400/70 text-amber-300',
  'B1-B2': 'bg-rose-950/80 border-rose-400/70 text-rose-300',
};

function getBackdropForCefr(cefr: CommunityStoryCefrLevel): string {
  if (cefr === 'A1-A2') return ARTWORK.meadowBackdrop;
  if (cefr === 'B1-B2') return ARTWORK.citadelBackdrop;
  return ARTWORK.clockworkBackdrop;
}

function createInitialDraft(): CommunityStoryDraft {
  return {
    titleVi: '',
    cefrLevel: 'A2-B1',
    bossName: 'Hộ Vệ Thư Viện Cổ',
    frames: [
      {
        speaker: 'Người Dẫn Chuyện',
        speakerRole: 'narrator',
        textEn: 'Mist covers the hidden library as the knight opens the ancient gate.',
        textVi: 'Sương mù phủ kín thư viện bí mật khi hiệp sĩ đẩy mở cánh cổng cổ xưa.',
      },
      {
        speaker: 'Hộ Vệ Thư Viện Cổ',
        speakerRole: 'boss',
        textEn: 'Only those who understand living words may pass this trial!',
        textVi: 'Chỉ những ai thấu hiểu ngôn từ sống mới được vượt qua thử thách này!',
      },
    ],
    questions: Array.from({ length: 5 }, (_, idx) => ({
      word: '',
      meaningVi: '',
      options: ['', '', '', ''] as [string, string, string, string],
      correctIndex: idx % 4,
      exampleEn: '',
    })),
  };
}

export const CommunityStoryModal: React.FC<CommunityStoryModalProps> = ({
  hero,
  onPlayStory,
  onLikeStory,
  onClose,
}) => {
  const syncCode = useMemo(
    () => getOrCreateCommunitySyncCode(hero.cloudSyncCode),
    [hero.cloudSyncCode]
  );

  const [activeTab, setActiveTab] = useState<'explore' | 'create'>('explore');

  // Explore state
  const [stories, setStories] = useState<CommunityStoryRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [warning, setWarning] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [noticeMsg, setNoticeMsg] = useState<string | null>(null);
  const [cefrFilter, setCefrFilter] = useState<'all' | CommunityStoryCefrLevel>(
    'all'
  );
  const [sortBy, setSortBy] = useState<'likes' | 'recent'>('likes');
  const [searchQuery, setSearchQuery] = useState('');
  const [likingId, setLikingId] = useState<string | null>(null);

  // Create state (3-step wizard)
  const [authorName, setAuthorName] = useState<string>(
    () => getSavedPlayerName() || `HiệpSĩ_Lv${hero.level}`
  );
  const [editorStep, setEditorStep] = useState<1 | 2 | 3>(1);
  const [draft, setDraft] = useState<CommunityStoryDraft>(() =>
    createInitialDraft()
  );
  const [publishing, setPublishing] = useState(false);
  const [previewCutsceneOpen, setPreviewCutsceneOpen] = useState(false);

  const likedSet = useMemo(
    () => new Set(hero.likedCommunityStoryIds ?? []),
    [hero.likedCommunityStoryIds]
  );
  const clearedSet = useMemo(
    () => new Set(hero.clearedCommunityStoryIds ?? []),
    [hero.clearedCommunityStoryIds]
  );

  const fetchStories = useCallback(
    async (
      nextSort: 'likes' | 'recent' = sortBy,
      nextCefr: 'all' | CommunityStoryCefrLevel = cefrFilter,
      nextQuery: string = searchQuery
    ) => {
      setLoading(true);
      setErrorMsg(null);
      setWarning(null);
      try {
        const params = new URLSearchParams();
        params.set('sort', nextSort);
        if (nextCefr !== 'all') params.set('cefr', nextCefr);
        if (nextQuery.trim()) params.set('q', nextQuery.trim());

        const res = await fetch(apiUrl(`/api/community-stories?${params.toString()}`));
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          throw new Error(
            data?.error || 'Không thể tải danh sách Cốt Truyện Cộng Đồng.'
          );
        }
        setStories(Array.isArray(data.stories) ? data.stories : []);
        if (typeof data.warning === 'string') {
          setWarning(data.warning);
        }
      } catch (err: unknown) {
        setErrorMsg(
          err instanceof Error
            ? err.message
            : 'Lỗi kết nối máy chủ Cốt Truyện Cộng Đồng.'
        );
      } finally {
        setLoading(false);
      }
    },
    [cefrFilter, searchQuery, sortBy]
  );

  useEffect(() => {
    void fetchStories(sortBy, cefrFilter, searchQuery);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sortBy, cefrFilter]);

  const handleLikeStoryClick = async (story: CommunityStoryRecord) => {
    if (likedSet.has(story.id) || likingId) return;
    playClick();
    setLikingId(story.id);
    onLikeStory(story.id);
    setStories((prev) =>
      prev.map((s) =>
        s.id === story.id ? { ...s, likesCount: s.likesCount + 1 } : s
      )
    );
    try {
      await fetch(apiUrl(`/api/community-stories/${encodeURIComponent(story.id)}/action`), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ type: 'like' }),
      });
    } catch {
      // keep optimistic like locally
    } finally {
      setLikingId(null);
    }
  };

  const handlePlayStoryClick = (story: CommunityStoryRecord) => {
    playClick();
    fetch(apiUrl(`/api/community-stories/${encodeURIComponent(story.id)}/action`), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ type: 'play' }),
    }).catch(() => {});
    onPlayStory(story);
  };

  // ============================================================================
  // EDITOR HELPERS
  // ============================================================================

  const updateFrame = (
    index: number,
    patch: Partial<CommunityStoryFrame>
  ) => {
    setDraft((prev) => ({
      ...prev,
      frames: prev.frames.map((f, idx) =>
        idx === index ? { ...f, ...patch } : f
      ),
    }));
  };

  const addFrame = () => {
    if (draft.frames.length >= COMMUNITY_STORY_MAX_FRAMES) return;
    playClick();
    setDraft((prev) => ({
      ...prev,
      frames: [
        ...prev.frames,
        {
          speaker: 'Hiệp Sĩ Học Giả',
          speakerRole: 'hero',
          textEn: '',
          textVi: '',
        },
      ],
    }));
  };

  const removeFrame = (index: number) => {
    if (draft.frames.length <= COMMUNITY_STORY_MIN_FRAMES) return;
    playClick();
    setDraft((prev) => ({
      ...prev,
      frames: prev.frames.filter((_, idx) => idx !== index),
    }));
  };

  const updateQuestion = (
    index: number,
    patch: Partial<CommunityStoryQuestion>
  ) => {
    setDraft((prev) => ({
      ...prev,
      questions: prev.questions.map((q, idx) =>
        idx === index ? { ...q, ...patch } : q
      ),
    }));
  };

  const updateQuestionOption = (
    qIndex: number,
    optIndex: number,
    value: string
  ) => {
    setDraft((prev) => ({
      ...prev,
      questions: prev.questions.map((q, idx) => {
        if (idx !== qIndex) return q;
        const nextOpts: [string, string, string, string] = [...q.options] as [
          string,
          string,
          string,
          string,
        ];
        nextOpts[optIndex] = value;
        return { ...q, options: nextOpts };
      }),
    }));
  };

  const addQuestion = () => {
    if (draft.questions.length >= COMMUNITY_STORY_MAX_QUESTIONS) return;
    playClick();
    setDraft((prev) => ({
      ...prev,
      questions: [
        ...prev.questions,
        {
          word: '',
          meaningVi: '',
          options: ['', '', '', ''],
          correctIndex: 0,
          exampleEn: '',
        },
      ],
    }));
  };

  const removeQuestion = (index: number) => {
    if (draft.questions.length <= COMMUNITY_STORY_MIN_QUESTIONS) return;
    playClick();
    setDraft((prev) => ({
      ...prev,
      questions: prev.questions.filter((_, idx) => idx !== index),
    }));
  };

  const handleAutofillFromLexicon = () => {
    playClick();
    const { questions, fromLexiconCount } = buildQuestionsFromLexicon(
      hero.lexicon,
      6
    );
    setDraft((prev) => ({
      ...prev,
      questions,
    }));
    setErrorMsg(null);
    setNoticeMsg(
      fromLexiconCount > 0
        ? `Đã nạp nhanh ${questions.length} câu hỏi (${fromLexiconCount} từ từ Từ Điển Cá Nhân của bạn)! Bạn có thể chỉnh sửa lại trước khi xuất bản.`
        : `Từ Điển Cá Nhân chưa có đủ từ nên đã nạp ${questions.length} từ vựng mẫu Lexiconia để bạn tùy biến nhanh!`
    );
  };

  const handleOpenPreviewCutscene = () => {
    playClick();
    const validFrames = draft.frames.filter(
      (f) => f.speaker.trim() && (f.textEn.trim() || f.textVi.trim())
    );
    if (validFrames.length === 0) {
      setErrorMsg('Hãy điền ít nhất 1 khung thoại trước khi Xem Thử Cutscene.');
      return;
    }
    setErrorMsg(null);
    setPreviewCutsceneOpen(true);
  };

  const handlePublishStory = async () => {
    playClick();
    setErrorMsg(null);
    setNoticeMsg(null);

    const validation = validateStoryDraft(draft);
    if (!validation.valid) {
      setErrorMsg(validation.firstError || 'Bản thảo cốt truyện chưa hợp lệ.');
      return;
    }

    const cleanAuthor = (authorName.trim() || `HiệpSĩ_Lv${hero.level}`).slice(
      0,
      32
    );
    savePlayerName(cleanAuthor);

    setPublishing(true);
    try {
      const res = await fetch(apiUrl('/api/community-stories'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          authorCode: syncCode,
          authorName: cleanAuthor,
          titleVi: draft.titleVi.trim(),
          cefrLevel: draft.cefrLevel,
          bossName: draft.bossName.trim(),
          frames: draft.frames,
          questions: draft.questions,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setErrorMsg(data?.error || 'Không thể xuất bản Cốt Truyện lên cộng đồng.');
        return;
      }

      playLevelUp();
      setDraft(createInitialDraft());
      setEditorStep(1);
      setActiveTab('explore');
      setSortBy('recent');
      setNoticeMsg(
        `Đã xuất bản cốt truyện "${data.story?.titleVi ?? draft.titleVi}" lên Thư Viện Cộng Đồng!`
      );
      void fetchStories('recent', cefrFilter, searchQuery);
    } catch {
      setErrorMsg('Lỗi mạng khi xuất bản Cốt Truyện Cộng Đồng.');
    } finally {
      setPublishing(false);
    }
  };

  const previewFrames = useMemo(
    () => buildCustomCutsceneFrames(draft.frames, draft.cefrLevel),
    [draft.cefrLevel, draft.frames]
  );

  return (
    <>
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Cốt Truyện Cộng Đồng LexiQuest"
        className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-2.5 sm:p-4 backdrop-blur-sm"
      >
        <div className="pixel-panel w-full max-w-5xl bg-[#121624] border-2 border-violet-400/85 shadow-[0_0_38px_rgba(167,139,250,0.22)] max-h-[94vh] flex flex-col overflow-hidden">
          {/* Header */}
          <div className="px-4 sm:px-6 py-3.5 bg-[#1c2236] border-b-2 border-[#343e5c] flex flex-wrap items-center justify-between gap-2.5 shrink-0">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 bg-violet-950/80 border-2 border-violet-400 flex items-center justify-center text-violet-300 shrink-0">
                <Film className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <h2 className="font-pixel text-xs sm:text-sm text-amber-300 truncate">
                  CỐT TRUYỆN CỘNG ĐỒNG (COMMUNITY STORY BUILDER)
                </h2>
                <p className="text-[11px] text-slate-400 mt-0.5 truncate">
                  Chơi nhiệm vụ cốt truyện điện ảnh do cộng đồng sáng tác (+
                  {COMMUNITY_STORY_FIRST_CLEAR_REWARD.gold} Vàng, +
                  {COMMUNITY_STORY_FIRST_CLEAR_REWARD.runeShards} Mảnh lần đầu) hoặc tự biên tập Cutscene &amp; Boss!
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <span className="hidden sm:inline-flex items-center gap-1 px-2 py-1 text-[11px] font-mono-num bg-[#121624] border border-emerald-400/60 text-emerald-300">
                <CheckCircle2 className="w-3.5 h-3.5" />
                Đã vượt: {clearedSet.size}
              </span>
              <button
                type="button"
                onClick={() => {
                  playClick();
                  onClose();
                }}
                className="pixel-btn px-2.5 py-1.5 bg-[#121624] hover:bg-[#262e47] border-[#343e5c] text-slate-200 text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
              >
                <X className="w-4 h-4" />
                <span>Đóng</span>
              </button>
            </div>
          </div>

          {/* Main Tabs */}
          <div className="px-4 sm:px-6 pt-3 pb-2 bg-[#161b2c] border-b border-[#2b3452] grid grid-cols-2 gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                playClick();
                setActiveTab('explore');
              }}
              className={`pixel-btn py-2.5 text-xs sm:text-sm font-pixel flex items-center justify-center gap-2 cursor-pointer ${
                activeTab === 'explore'
                  ? 'bg-violet-500 text-white border-violet-300'
                  : 'bg-[#1c2236] text-slate-300 border-[#343e5c] hover:text-white'
              }`}
            >
              <Compass className="w-4 h-4" />
              <span>Khám Phá Truyện</span>
            </button>

            <button
              type="button"
              onClick={() => {
                playClick();
                setActiveTab('create');
              }}
              className={`pixel-btn py-2.5 text-xs sm:text-sm font-pixel flex items-center justify-center gap-2 cursor-pointer ${
                activeTab === 'create'
                  ? 'bg-amber-500 text-[#121624] border-yellow-200'
                  : 'bg-[#1c2236] text-slate-300 border-[#343e5c] hover:text-white'
              }`}
            >
              <PenTool className="w-4 h-4" />
              <span>Sáng Tác Cốt Truyện</span>
            </button>
          </div>

          {/* Body */}
          <div className="p-4 sm:p-6 overflow-y-auto flex-1 space-y-4">
            {warning && (
              <div className="p-3 bg-amber-950/60 border border-amber-400/70 text-amber-200 text-xs flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 text-amber-300 shrink-0 mt-0.5" />
                <span>{warning}</span>
              </div>
            )}

            {errorMsg && (
              <div className="p-3 bg-rose-950/70 border-2 border-rose-500/80 text-rose-200 text-xs sm:text-sm flex items-center justify-between gap-2">
                <span>{errorMsg}</span>
                <button
                  type="button"
                  onClick={() => setErrorMsg(null)}
                  className="text-rose-300 hover:text-white cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            )}

            {noticeMsg && (
              <div className="p-3 bg-emerald-950/70 border-2 border-emerald-400/80 text-emerald-200 text-xs sm:text-sm flex items-center justify-between gap-2">
                <span>{noticeMsg}</span>
                <button
                  type="button"
                  onClick={() => setNoticeMsg(null)}
                  className="text-emerald-300 hover:text-white cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            )}

            {/* ==================== TAB 1: KHÁM PHÁ TRUYỆN ==================== */}
            {activeTab === 'explore' ? (
              <div className="space-y-4">
                {/* Filter + Sort + Search Bar */}
                <div className="p-3.5 bg-[#1c2236] border-2 border-[#343e5c] space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2.5">
                    <div className="flex flex-wrap items-center gap-1.5">
                      {CEFR_FILTERS.map((f) => (
                        <button
                          key={f.id}
                          type="button"
                          onClick={() => {
                            playClick();
                            setCefrFilter(f.id);
                          }}
                          className={`px-2.5 py-1 text-xs font-bold border cursor-pointer transition-colors ${
                            cefrFilter === f.id
                              ? 'bg-violet-500 border-violet-300 text-white'
                              : 'bg-[#121624] border-[#343e5c] text-slate-300 hover:text-white'
                          }`}
                        >
                          {f.label}
                        </button>
                      ))}
                    </div>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          playClick();
                          setSortBy('likes');
                        }}
                        className={`px-2.5 py-1 text-xs font-bold border inline-flex items-center gap-1 cursor-pointer ${
                          sortBy === 'likes'
                            ? 'bg-rose-500 border-rose-300 text-white'
                            : 'bg-[#121624] border-[#343e5c] text-slate-300 hover:text-white'
                        }`}
                      >
                        <Heart className="w-3.5 h-3.5" />
                        <span>Nhiều Tim</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          playClick();
                          setSortBy('recent');
                        }}
                        className={`px-2.5 py-1 text-xs font-bold border inline-flex items-center gap-1 cursor-pointer ${
                          sortBy === 'recent'
                            ? 'bg-sky-500 border-sky-300 text-[#121624]'
                            : 'bg-[#121624] border-[#343e5c] text-slate-300 hover:text-white'
                        }`}
                      >
                        <Sparkles className="w-3.5 h-3.5" />
                        <span>Mới Nhất</span>
                      </button>
                    </div>
                  </div>

                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      playClick();
                      void fetchStories(sortBy, cefrFilter, searchQuery);
                    }}
                    className="flex items-center gap-2"
                  >
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Tìm theo tên truyện, tên Boss hoặc tên tác giả..."
                      className="flex-1 px-3 py-2 bg-[#121624] border-2 border-[#343e5c] focus:border-violet-400 outline-none text-xs sm:text-sm text-white"
                    />
                    <button
                      type="submit"
                      className="pixel-btn px-3.5 py-2 bg-[#262e47] hover:bg-[#323d5e] border-[#4b5b87] text-slate-100 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Search className="w-3.5 h-3.5" />
                      <span>Tìm</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        playClick();
                        void fetchStories(sortBy, cefrFilter, searchQuery);
                      }}
                      title="Làm mới danh sách"
                      className="pixel-btn p-2 bg-[#121624] hover:bg-[#262e47] border-[#343e5c] text-slate-300 cursor-pointer"
                    >
                      <RefreshCw
                        className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`}
                      />
                    </button>
                  </form>
                </div>

                {/* Story Grid */}
                {loading ? (
                  <div className="py-12 flex flex-col items-center justify-center gap-2 text-slate-300">
                    <Loader2 className="w-7 h-7 animate-spin text-violet-400" />
                    <span className="font-pixel text-xs">
                      ĐANG TẢI THƯ VIỆN CỐT TRUYỆN CỘNG ĐỒNG...
                    </span>
                  </div>
                ) : stories.length === 0 ? (
                  <div className="p-8 bg-[#1c2236] border-2 border-[#343e5c] text-center space-y-3">
                    <Film className="w-9 h-9 text-violet-400 mx-auto" />
                    <div className="font-pixel text-sm text-white">
                      Chưa có cốt truyện cộng đồng nào phù hợp
                    </div>
                    <p className="text-xs text-slate-400 max-w-md mx-auto">
                      Hãy chuyển sang tab <strong>Sáng Tác Cốt Truyện</strong> để trở thành tác giả đầu tiên viết Cutscene song ngữ và dựng Boss cho cộng đồng!
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        playClick();
                        setActiveTab('create');
                      }}
                      className="pixel-btn px-4 py-2 bg-amber-500 hover:bg-amber-400 text-[#121624] font-pixel text-xs font-bold cursor-pointer"
                    >
                      Bắt Đầu Sáng Tác Ngay →
                    </button>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                    {stories.map((story) => {
                      const isLiked = likedSet.has(story.id);
                      const isCleared = clearedSet.has(story.id);
                      return (
                        <article
                          key={story.id}
                          className="pixel-panel p-4 bg-[#1c2236] border-2 border-[#343e5c] hover:border-violet-400/80 flex flex-col justify-between gap-3 transition-colors"
                        >
                          <div className="space-y-2">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <span
                                className={`px-2 py-0.5 text-[10px] font-mono-num font-bold border ${CEFR_BADGE_CLASS[story.cefrLevel]}`}
                              >
                                {story.cefrLevel}
                              </span>
                              <div className="flex items-center gap-1.5">
                                {isCleared && (
                                  <span className="px-2 py-0.5 text-[10px] font-bold bg-emerald-950/80 border border-emerald-400 text-emerald-300 inline-flex items-center gap-1">
                                    <CheckCircle2 className="w-3 h-3" />
                                    Đã vượt
                                  </span>
                                )}
                                <span className="text-[11px] font-mono-num text-slate-400">
                                  ▶ {story.playsCount} lượt
                                </span>
                              </div>
                            </div>

                            <h3 className="font-pixel text-sm text-white leading-snug">
                              {story.titleVi}
                            </h3>

                            <div className="text-xs text-slate-300 flex flex-wrap items-center gap-2">
                              <span>
                                Tác giả:{' '}
                                <strong className="text-amber-300">
                                  {story.authorName}
                                </strong>
                              </span>
                              <span>·</span>
                              <span className="inline-flex items-center gap-1 text-rose-300">
                                <Skull className="w-3.5 h-3.5" />
                                {story.bossName}
                              </span>
                            </div>

                            {story.frames[0] && (
                              <p className="p-2.5 bg-[#121624] border border-[#2c3654] text-xs text-slate-300 italic line-clamp-2">
                                &ldquo;{story.frames[0].textEn}&rdquo;
                              </p>
                            )}

                            <div className="text-[11px] font-mono-num text-slate-400 flex items-center gap-3">
                              <span>{story.frames.length} khung thoại</span>
                              <span>·</span>
                              <span>{story.questions.length} câu hỏi Boss</span>
                              {!isCleared && (
                                <>
                                  <span>·</span>
                                  <span className="text-amber-300 font-semibold">
                                    Lần đầu: +{COMMUNITY_STORY_FIRST_CLEAR_REWARD.gold}V, +
                                    {COMMUNITY_STORY_FIRST_CLEAR_REWARD.runeShards} Mảnh
                                  </span>
                                </>
                              )}
                            </div>
                          </div>

                          <div className="flex items-center justify-between gap-2 pt-2.5 border-t border-[#2c3654]">
                            <button
                              type="button"
                              disabled={isLiked || likingId === story.id}
                              onClick={() => void handleLikeStoryClick(story)}
                              className={`pixel-btn px-3 py-1.5 text-xs font-bold inline-flex items-center gap-1.5 ${
                                isLiked
                                  ? 'bg-rose-950/75 border-rose-400 text-rose-300 cursor-default'
                                  : 'bg-[#121624] hover:bg-rose-950/60 border-[#343e5c] hover:border-rose-400 text-slate-200 cursor-pointer'
                              }`}
                            >
                              <Heart
                                className={`w-3.5 h-3.5 ${isLiked ? 'fill-current text-rose-400' : ''}`}
                              />
                              <span className="font-mono-num">
                                {story.likesCount}
                              </span>
                              <span>{isLiked ? 'Đã Tim' : 'Thả Tim'}</span>
                            </button>

                            <button
                              type="button"
                              onClick={() => handlePlayStoryClick(story)}
                              className="pixel-btn px-4 py-1.5 bg-amber-500 hover:bg-amber-400 text-[#121624] font-pixel text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                            >
                              <Play className="w-3.5 h-3.5 fill-current" />
                              <span>Chơi Nhiệm Vụ</span>
                            </button>
                          </div>
                        </article>
                      );
                    })}
                  </div>
                )}
              </div>
            ) : (
              /* ==================== TAB 2: SÁNG TÁC CỐT TRUYỆN (3 BƯỚC) ==================== */
              <div className="space-y-4">
                {/* 3-Step Wizard Stepper */}
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { step: 1 as const, label: '1. Thông Tin & Bối Cảnh' },
                    {
                      step: 2 as const,
                      label: `2. Khung Thoại (${draft.frames.length}/${COMMUNITY_STORY_MAX_FRAMES})`,
                    },
                    {
                      step: 3 as const,
                      label: `3. Boss & Câu Hỏi (${draft.questions.length}/${COMMUNITY_STORY_MAX_QUESTIONS})`,
                    },
                  ].map((s) => (
                    <button
                      key={s.step}
                      type="button"
                      onClick={() => {
                        playClick();
                        setEditorStep(s.step);
                      }}
                      className={`py-2 px-2.5 border-2 text-[11px] sm:text-xs font-pixel text-center cursor-pointer transition-colors ${
                        editorStep === s.step
                          ? 'bg-amber-500 border-yellow-200 text-[#121624] font-bold'
                          : 'bg-[#1c2236] border-[#343e5c] text-slate-300 hover:text-white'
                      }`}
                    >
                      {s.label}
                    </button>
                  ))}
                </div>

                {/* BƯỚC 1: THÔNG TIN & BỐI CẢNH */}
                {editorStep === 1 && (
                  <div className="p-4 sm:p-5 bg-[#1c2236] border-2 border-amber-400/60 space-y-4">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div className="space-y-1.5">
                        <label className="text-xs font-bold text-slate-200 block">
                          Tiêu Đề Cốt Truyện (4–60 ký tự) *
                        </label>
                        <input
                          type="text"
                          value={draft.titleVi}
                          maxLength={60}
                          onChange={(e) =>
                            setDraft((prev) => ({
                              ...prev,
                              titleVi: e.target.value,
                            }))
                          }
                          placeholder="VD: Bí Ẩn Khu Vườn Động Từ Thất Lạc"
                          className="w-full px-3 py-2 bg-[#121624] border-2 border-[#43507a] focus:border-amber-400 outline-none text-sm text-white font-semibold"
                        />
                      </div>

                      <div className="space-y-1.5">
                        <label className="text-xs font-bold text-slate-200 block">
                          Bút Danh Tác Giả *
                        </label>
                        <input
                          type="text"
                          value={authorName}
                          maxLength={32}
                          onChange={(e) => setAuthorName(e.target.value)}
                          placeholder="Tên Hiệp Sĩ của bạn..."
                          className="w-full px-3 py-2 bg-[#121624] border-2 border-[#43507a] focus:border-amber-400 outline-none text-sm text-white"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div className="space-y-1.5">
                        <label className="text-xs font-bold text-slate-200 block">
                          Tên Boss Cuối Cốt Truyện *
                        </label>
                        <input
                          type="text"
                          value={draft.bossName}
                          maxLength={60}
                          onChange={(e) =>
                            setDraft((prev) => ({
                              ...prev,
                              bossName: e.target.value,
                            }))
                          }
                          placeholder="VD: Bóng Ma Cú Pháp Azrael"
                          className="w-full px-3 py-2 bg-[#121624] border-2 border-[#43507a] focus:border-amber-400 outline-none text-sm text-white"
                        />
                      </div>

                      <div className="space-y-1.5">
                        <label className="text-xs font-bold text-slate-200 block">
                          Mức CEFR &amp; Bối Cảnh
                        </label>
                        <div className="grid grid-cols-3 gap-2">
                          {(['A1-A2', 'A2-B1', 'B1-B2'] as const).map((lvl) => (
                            <button
                              key={lvl}
                              type="button"
                              onClick={() => {
                                playClick();
                                setDraft((prev) => ({ ...prev, cefrLevel: lvl }));
                              }}
                              className={`py-2 text-xs font-mono-num font-bold border-2 cursor-pointer ${
                                draft.cefrLevel === lvl
                                  ? 'bg-violet-500 border-violet-200 text-white'
                                  : 'bg-[#121624] border-[#343e5c] text-slate-300 hover:text-white'
                              }`}
                            >
                              {lvl}
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>

                    <div className="p-3 bg-[#121624] border border-[#343e5c] text-xs text-slate-300">
                      Bối cảnh tự động theo mức CEFR:{' '}
                      <strong className="text-amber-300">
                        {draft.cefrLevel === 'A1-A2'
                          ? 'Thảo Nguyên Thì Thầm (Dễ · Slime King)'
                          : draft.cefrLevel === 'A2-B1'
                            ? 'Chợ Đồng Hồ Cổ (Vừa · Chúa Tể Chronos)'
                            : 'Thành Trì Hắc Diện Thạch (Khó · Hắc Long Malakor)'}
                      </strong>
                    </div>
                  </div>
                )}

                {/* BƯỚC 2: SOẠN 2–5 KHUNG THOẠI SONG NGỮ */}
                {editorStep === 2 && (
                  <div className="space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-xs text-slate-300">
                        Soạn từ <strong>2 đến 5 khung thoại</strong> song ngữ Anh / Việt. Mỗi khung sẽ phát hiệu ứng Letterbox + Typewriter 8-bit!
                      </p>
                      <button
                        type="button"
                        disabled={draft.frames.length >= COMMUNITY_STORY_MAX_FRAMES}
                        onClick={addFrame}
                        className="pixel-btn px-3 py-1.5 bg-emerald-500 hover:bg-emerald-400 text-[#121624] text-xs font-bold inline-flex items-center gap-1 cursor-pointer disabled:opacity-40"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Thêm Khung Thoại</span>
                      </button>
                    </div>

                    <div className="space-y-3">
                      {draft.frames.map((frame, idx) => (
                        <div
                          key={idx}
                          className="p-3.5 bg-[#1c2236] border-2 border-[#343e5c] space-y-2.5"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="font-pixel text-xs text-amber-300">
                              KHUNG THOẠI #{idx + 1}
                            </span>
                            <div className="flex items-center gap-2">
                              <select
                                value={frame.speakerRole ?? 'narrator'}
                                onChange={(e) =>
                                  updateFrame(idx, {
                                    speakerRole: e.target
                                      .value as CommunityStoryFrame['speakerRole'],
                                  })
                                }
                                className="px-2 py-1 bg-[#121624] border border-[#43507a] text-xs text-slate-200 outline-none"
                              >
                                <option value="narrator">Người Dẫn Chuyện</option>
                                <option value="hero">Anh Hùng</option>
                                <option value="boss">Boss / Chủ Tể</option>
                              </select>
                              <button
                                type="button"
                                disabled={
                                  draft.frames.length <= COMMUNITY_STORY_MIN_FRAMES
                                }
                                onClick={() => removeFrame(idx)}
                                className="p-1.5 bg-[#121624] border border-rose-500/60 text-rose-300 hover:bg-rose-950 cursor-pointer disabled:opacity-35"
                                title="Xóa khung thoại"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>

                          <input
                            type="text"
                            value={frame.speaker}
                            maxLength={48}
                            onChange={(e) =>
                              updateFrame(idx, { speaker: e.target.value })
                            }
                            placeholder="Tên nhân vật phát biểu (VD: Hiệp Sĩ Học Giả)..."
                            className="w-full px-3 py-1.5 bg-[#121624] border border-[#43507a] focus:border-amber-400 outline-none text-xs sm:text-sm text-white font-semibold"
                          />

                          <textarea
                            rows={2}
                            value={frame.textEn}
                            maxLength={260}
                            onChange={(e) =>
                              updateFrame(idx, { textEn: e.target.value })
                            }
                            placeholder="Lời thoại Tiếng Anh (English dialogue)..."
                            className="w-full px-3 py-1.5 bg-[#121624] border border-[#43507a] focus:border-sky-400 outline-none text-xs sm:text-sm text-sky-100"
                          />

                          <textarea
                            rows={2}
                            value={frame.textVi}
                            maxLength={260}
                            onChange={(e) =>
                              updateFrame(idx, { textVi: e.target.value })
                            }
                            placeholder="Bản dịch Tiếng Việt..."
                            className="w-full px-3 py-1.5 bg-[#121624] border border-[#43507a] focus:border-amber-400 outline-none text-xs sm:text-sm text-slate-100"
                          />
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* BƯỚC 3: CẤU HÌNH BOSS & 5–8 CÂU HỎI */}
                {editorStep === 3 && (
                  <div className="space-y-3">
                    <div className="p-3.5 bg-[#1c2236] border-2 border-sky-400/60 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="text-xs text-slate-200">
                        <strong className="text-sky-300">
                          Bộ câu hỏi trận Boss ({draft.questions.length}/
                          {COMMUNITY_STORY_MAX_QUESTIONS})
                        </strong>
                        <p className="text-[11px] text-slate-400 mt-0.5">
                          Cần từ 5 đến 8 câu hỏi trắc nghiệm từ vựng (đủ 4 đáp án và chọn đúng đáp án).
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={handleAutofillFromLexicon}
                          className="pixel-btn px-3 py-1.5 bg-sky-500 hover:bg-sky-400 text-[#121624] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <BookOpen className="w-3.5 h-3.5" />
                          <span>Nạp nhanh từ Từ Điển Cá Nhân</span>
                        </button>
                        <button
                          type="button"
                          disabled={
                            draft.questions.length >= COMMUNITY_STORY_MAX_QUESTIONS
                          }
                          onClick={addQuestion}
                          className="pixel-btn px-3 py-1.5 bg-emerald-500 hover:bg-emerald-400 text-[#121624] text-xs font-bold inline-flex items-center gap-1 cursor-pointer disabled:opacity-40"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>Thêm Câu</span>
                        </button>
                      </div>
                    </div>

                    <div className="space-y-3">
                      {draft.questions.map((q, qIdx) => (
                        <div
                          key={qIdx}
                          className="p-3.5 bg-[#1c2236] border-2 border-[#343e5c] space-y-2.5"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-pixel text-xs text-amber-300">
                              CÂU HỎI #{qIdx + 1}
                            </span>
                            <button
                              type="button"
                              disabled={
                                draft.questions.length <=
                                COMMUNITY_STORY_MIN_QUESTIONS
                              }
                              onClick={() => removeQuestion(qIdx)}
                              className="p-1.5 bg-[#121624] border border-rose-500/60 text-rose-300 hover:bg-rose-950 cursor-pointer disabled:opacity-35"
                              title="Xóa câu hỏi"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                            <input
                              type="text"
                              value={q.word}
                              maxLength={60}
                              onChange={(e) =>
                                updateQuestion(qIdx, { word: e.target.value })
                              }
                              placeholder="Từ tiếng Anh (VD: courage)..."
                              className="px-3 py-1.5 bg-[#121624] border border-[#43507a] focus:border-amber-400 outline-none text-xs sm:text-sm text-white font-semibold"
                            />
                            <input
                              type="text"
                              value={q.meaningVi}
                              maxLength={140}
                              onChange={(e) =>
                                updateQuestion(qIdx, {
                                  meaningVi: e.target.value,
                                })
                              }
                              placeholder="Nghĩa tiếng Việt (VD: lòng dũng cảm)..."
                              className="px-3 py-1.5 bg-[#121624] border border-[#43507a] focus:border-amber-400 outline-none text-xs sm:text-sm text-emerald-200"
                            />
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                            {q.options.map((opt, oIdx) => {
                              const isCorrect = q.correctIndex === oIdx;
                              return (
                                <div
                                  key={oIdx}
                                  className={`flex items-center gap-1.5 p-1.5 border ${
                                    isCorrect
                                      ? 'bg-emerald-950/50 border-emerald-400'
                                      : 'bg-[#121624] border-[#343e5c]'
                                  }`}
                                >
                                  <button
                                    type="button"
                                    onClick={() =>
                                      updateQuestion(qIdx, { correctIndex: oIdx })
                                    }
                                    title="Đánh dấu là đáp án đúng"
                                    className={`px-2 py-1 text-[10px] font-pixel font-bold cursor-pointer shrink-0 ${
                                      isCorrect
                                        ? 'bg-emerald-500 text-[#121624]'
                                        : 'bg-[#1c2236] text-slate-400 hover:text-white'
                                    }`}
                                  >
                                    {String.fromCharCode(65 + oIdx)}
                                  </button>
                                  <input
                                    type="text"
                                    value={opt}
                                    maxLength={120}
                                    onChange={(e) =>
                                      updateQuestionOption(
                                        qIdx,
                                        oIdx,
                                        e.target.value
                                      )
                                    }
                                    placeholder={`Đáp án ${String.fromCharCode(65 + oIdx)}...`}
                                    className="flex-1 min-w-0 bg-transparent outline-none text-xs text-slate-100 px-1"
                                  />
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Editor Action Footer */}
                <div className="p-3.5 bg-[#1c2236] border-2 border-[#343e5c] flex flex-wrap items-center justify-between gap-2.5">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={editorStep === 1}
                      onClick={() => {
                        playClick();
                        setEditorStep((s) => (s > 1 ? ((s - 1) as 1 | 2 | 3) : s));
                      }}
                      className="pixel-btn px-3 py-2 bg-[#121624] hover:bg-[#262e47] border-[#343e5c] text-slate-200 text-xs font-bold inline-flex items-center gap-1 cursor-pointer disabled:opacity-40"
                    >
                      <ChevronLeft className="w-4 h-4" />
                      <span>Quay lại</span>
                    </button>
                    {editorStep < 3 && (
                      <button
                        type="button"
                        onClick={() => {
                          playClick();
                          setEditorStep((s) =>
                            s < 3 ? ((s + 1) as 1 | 2 | 3) : s
                          );
                        }}
                        className="pixel-btn px-3.5 py-2 bg-indigo-500 hover:bg-indigo-400 text-white text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                      >
                        <span>Bước Tiếp Theo</span>
                        <ChevronRight className="w-4 h-4" />
                      </button>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={handleOpenPreviewCutscene}
                      className="pixel-btn px-3.5 py-2 bg-[#121624] hover:bg-[#262e47] border-violet-400/80 text-violet-300 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Eye className="w-4 h-4" />
                      <span>Xem Thử Cutscene</span>
                    </button>

                    <button
                      type="button"
                      disabled={publishing}
                      onClick={() => void handlePublishStory()}
                      className="pixel-btn px-4 py-2 bg-amber-500 hover:bg-amber-400 text-[#121624] font-pixel text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                    >
                      {publishing ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <Send className="w-4 h-4" />
                      )}
                      <span>
                        {publishing
                          ? 'Đang Xuất Bản...'
                          : 'Xuất Bản Lên Cộng Đồng'}
                      </span>
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Live Preview Cutscene Overlay */}
      {previewCutsceneOpen && (
        <CutsceneOverlay
          customFrames={previewFrames}
          customTitleVi={draft.titleVi.trim() || 'Xem Thử Cốt Truyện'}
          customChapterLabel={`Xem Thử Cutscene · ${draft.cefrLevel} · Tác giả: ${authorName}`}
          customBackdropUrl={getBackdropForCefr(draft.cefrLevel)}
          onComplete={() => setPreviewCutsceneOpen(false)}
        />
      )}
    </>
  );
};
