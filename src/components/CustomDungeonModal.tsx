import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  Camera,
  CheckCircle2,
  Clock,
  Coins,
  Compass,
  FileSpreadsheet,
  FileText,
  Flame,
  Globe2,
  Heart,
  Image as ImageIcon,
  Loader2,
  Play,
  Search,
  Share2,
  Skull,
  Sparkles,
  Swords,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type {
  ChapterId,
  CommunityDungeonRecord,
  CustomDungeonDeck,
  CustomDungeonDifficulty,
  CustomDungeonMode,
  CustomDungeonWord,
  EncounterNode,
  ReadingChallenge,
  SpriteType,
  WritingChallenge,
} from '../types/game';
import { getSavedPlayerName } from '../utils/community';
import { apiUrl } from '../utils/apiConfig';
import {
  compressImageToBase64,
  parseVocabImport,
  type CompressedImageResult,
} from '../utils/vocabImporter';

interface CustomDungeonModalProps {
  clearedStageIds: string[];
  hasCompletedStory?: boolean;
  unwrittenIslandsCleared?: number;
  defaultAuthorName?: string;
  likedCommunityDungeonIds?: string[];
  onLikeCommunityDungeon?: (dungeonId: string) => void;
  onStartEncounter: (encounter: EncounterNode) => void;
  onClose: () => void;
}

const CUSTOM_DECK_STORAGE_KEY = 'lexiquest_custom_deck_dungeons_v1';
const MAX_SAVED_DECKS = 10;

const TOPIC_SUGGESTIONS = [
  {
    label: 'IT & Lập trình',
    prompt: 'IT & Lập trình (Software Engineering, API, Debugging, Architecture)',
  },
  {
    label: 'IELTS Học thuật',
    prompt: 'IELTS Học thuật (Academic Environment, Research, Society & Technology)',
  },
  {
    label: 'Giao tiếp Công sở',
    prompt: 'Giao tiếp Công sở (Meetings, Deadlines, Presentations, Negotiation)',
  },
  {
    label: 'Du lịch',
    prompt: 'Du lịch (Airport, Hotel Booking, Sightseeing & Dining Abroad)',
  },
] as const;

interface DifficultyConfig {
  id: CustomDungeonDifficulty;
  labelVi: string;
  cefr: string;
  chapterId: ChapterId;
  sprite: SpriteType;
  maxHp: number;
  atk: number;
  rewardXp: number;
  rewardGold: number;
  rewardShards: number;
  parryTimeSec: number;
  dodgeTimeSec: number;
  badgeClass: string;
}

const DIFFICULTY_CONFIGS: Record<CustomDungeonDifficulty, DifficultyConfig> = {
  easy: {
    id: 'easy',
    labelVi: 'Dễ',
    cefr: 'A1-A2',
    chapterId: 'meadow',
    sprite: 'slime_king',
    maxHp: 135,
    atk: 14,
    rewardXp: 75,
    rewardGold: 60,
    rewardShards: 2,
    parryTimeSec: 16,
    dodgeTimeSec: 12,
    badgeClass: 'bg-emerald-500/20 border-emerald-400/60 text-emerald-300',
  },
  medium: {
    id: 'medium',
    labelVi: 'Vừa',
    cefr: 'B1',
    chapterId: 'clockwork',
    sprite: 'chronos',
    maxHp: 195,
    atk: 20,
    rewardXp: 125,
    rewardGold: 105,
    rewardShards: 3,
    parryTimeSec: 14,
    dodgeTimeSec: 10,
    badgeClass: 'bg-amber-500/20 border-amber-400/60 text-amber-300',
  },
  hard: {
    id: 'hard',
    labelVi: 'Khó',
    cefr: 'B2-C1',
    chapterId: 'citadel',
    sprite: 'obsidian_dragon',
    maxHp: 260,
    atk: 26,
    rewardXp: 190,
    rewardGold: 165,
    rewardShards: 5,
    parryTimeSec: 13,
    dodgeTimeSec: 9,
    badgeClass: 'bg-rose-500/20 border-rose-400/60 text-rose-300',
  },
};

const WORD_COUNT_OPTIONS = [6, 8, 10, 12] as const;

function loadSavedDecks(): CustomDungeonDeck[] {
  try {
    const raw = localStorage.getItem(CUSTOM_DECK_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (d): d is CustomDungeonDeck =>
          Boolean(
            d &&
              typeof d.id === 'string' &&
              typeof d.dungeonTitle === 'string' &&
              typeof d.bossName === 'string' &&
              Array.isArray(d.words) &&
              d.words.length > 0
          )
      )
      .slice(0, MAX_SAVED_DECKS);
  } catch {
    return [];
  }
}

export function buildCustomDungeonEncounter(deck: CustomDungeonDeck): EncounterNode {
  const cfg = DIFFICULTY_CONFIGS[deck.difficulty] ?? DIFFICULTY_CONFIGS.medium;
  const baseId = `custom_dungeon_${deck.id}`;

  const toReadingChallenge = (
    w: CustomDungeonWord,
    idx: number,
    tier: 'normal' | 'parry' | 'dodge',
    questionPrefix: string
  ): ReadingChallenge => ({
    id: `${baseId}_${tier}_${idx}`,
    skill: 'reading',
    tier,
    focusWord: w.word,
    focusPhonetic: w.ipa,
    focusMeaningVi: w.meaningVi,
    exampleEn: w.exampleEn,
    passage: w.exampleEn,
    clueSubstring: w.word,
    question: `${questionPrefix} "${w.word}"${w.ipa ? ` (${w.ipa})` : ''} có nghĩa tiếng Việt là gì?`,
    options: [...w.options],
    correctIndex: w.correctIndex,
    explanationVi: `${w.word}${w.ipa ? ` (${w.ipa})` : ''}: ${w.meaningVi}. Ví dụ: ${w.exampleVi}`,
  });

  const normalPool: ReadingChallenge[] = deck.words.map((w, idx) =>
    toReadingChallenge(w, idx, 'normal', 'Trong ngữ cảnh câu trên, từ')
  );

  const halfOffset = Math.max(1, Math.floor(deck.words.length / 2));
  const rotatedForParry = [
    ...deck.words.slice(halfOffset),
    ...deck.words.slice(0, halfOffset),
  ];
  const parryPool: ReadingChallenge[] = rotatedForParry.map((w, idx) =>
    toReadingChallenge(w, idx, 'parry', 'ĐỠ ĐÒN! Từ')
  );

  const reversedForDodge = [...deck.words].reverse();
  const dodgePool: ReadingChallenge[] = reversedForDodge.map((w, idx) =>
    toReadingChallenge(w, idx, 'dodge', 'NÉ TRỌNG KÍCH! Chọn nghĩa chính xác của')
  );

  const heavyPool: WritingChallenge[] = deck.words.map((w, idx) => ({
    id: `${baseId}_heavy_${idx}`,
    skill: 'writing',
    tier: 'heavy',
    focusWord: w.word,
    focusPhonetic: w.ipa,
    focusMeaningVi: w.meaningVi,
    exampleEn: w.exampleEn,
    promptVi: `Rèn Trọng Kích: Viết 1 câu tiếng Anh có dùng từ "${w.word}" (${w.meaningVi}) theo chủ đề ${deck.dungeonTitle}.`,
    targetKeywords: [w.word],
    sampleAnswer: w.exampleEn,
  }));

  return {
    id: baseId,
    chapterId: cfg.chapterId,
    stageNumber: 1,
    nameVi: deck.bossName,
    subtitleEn: `${deck.dungeonTitle} · ${cfg.cefr} · ${deck.words.length} từ`,
    kind: 'boss',
    sprite: cfg.sprite,
    cefrLevel: cfg.cefr,
    maxHp: cfg.maxHp,
    atk: cfg.atk,
    recommendedLevel: deck.difficulty === 'hard' ? 5 : deck.difficulty === 'medium' ? 3 : 1,
    rewardXp: cfg.rewardXp,
    rewardGold: cfg.rewardGold,
    rewardShards: cfg.rewardShards,
    lootPoolIds: [],
    isRepeatable: true,
    isAiGenerated: true,
    parryTimeSec: cfg.parryTimeSec,
    dodgeTimeSec: cfg.dodgeTimeSec,
    normalPool,
    heavyPool,
    parryPool,
    dodgePool,
    customDeckWords: deck.words,
    customDeckDifficulty: deck.difficulty,
  };
}

export const CustomDungeonModal: React.FC<CustomDungeonModalProps> = ({
  clearedStageIds,
  hasCompletedStory = false,
  unwrittenIslandsCleared = 0,
  defaultAuthorName,
  likedCommunityDungeonIds = [],
  onLikeCommunityDungeon,
  onStartEncounter,
  onClose,
}) => {
  const [activeTab, setActiveTab] = useState<'my_dungeons' | 'community'>('my_dungeons');
  const [decks, setDecks] = useState<CustomDungeonDeck[]>(() => loadSavedDecks());
  const [selectedDeckId, setSelectedDeckId] = useState<string | null>(
    () => loadSavedDecks()[0]?.id ?? null
  );

  const [mode, setMode] = useState<CustomDungeonMode>('topic');
  const [topicInput, setTopicInput] = useState('');
  const [textInput, setTextInput] = useState('');
  const [difficulty, setDifficulty] = useState<CustomDungeonDifficulty>('medium');
  const [wordCount, setWordCount] = useState<number>(10);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Chế độ 3: Chụp / Tải Ảnh Sách OCR (Gemini Vision)
  const [compressedImage, setCompressedImage] =
    useState<CompressedImageResult | null>(null);
  const [imageFileName, setImageFileName] = useState<string>('');
  const [imageCompressing, setImageCompressing] = useState(false);
  const [focusNote, setFocusNote] = useState('');
  const imageInputRef = useRef<HTMLInputElement | null>(null);

  // Chế độ 4: Nhập CSV / Anki / Quizlet
  const [csvRawText, setCsvRawText] = useState('');
  const [csvTitle, setCsvTitle] = useState('');
  const [csvFileName, setCsvFileName] = useState('');
  const csvFileInputRef = useRef<HTMLInputElement | null>(null);

  const csvPreview = useMemo(
    () =>
      csvRawText.trim().length > 0
        ? parseVocabImport(csvRawText, csvTitle, difficulty)
        : null,
    [csvRawText, csvTitle, difficulty]
  );

  // Chợ Hầm Ngục Cộng Đồng
  const [communityDungeons, setCommunityDungeons] = useState<CommunityDungeonRecord[]>([]);
  const [communityLoading, setCommunityLoading] = useState(false);
  const [communityWarning, setCommunityWarning] = useState<string | null>(null);
  const [communitySort, setCommunitySort] = useState<'likes' | 'recent'>('likes');
  const [communityQuery, setCommunityQuery] = useState('');
  const [sharingDeckId, setSharingDeckId] = useState<string | null>(null);
  const [sharedDeckIds, setSharedDeckIds] = useState<string[]>([]);
  const [likingDungeonId, setLikingDungeonId] = useState<string | null>(null);

  const fetchCommunityMarket = useCallback(
    async (sort: 'likes' | 'recent', queryText: string) => {
      setCommunityLoading(true);
      setError(null);
      try {
        const params = new URLSearchParams({ sort });
        if (queryText.trim()) {
          params.set('q', queryText.trim());
        }
        const res = await fetch(apiUrl(`/api/community-dungeons?${params.toString()}`));
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          throw new Error(
            typeof data?.error === 'string'
              ? data.error
              : 'Không thể tải Chợ Hầm Ngục Cộng Đồng.'
          );
        }
        setCommunityDungeons(
          Array.isArray(data.dungeons) ? (data.dungeons as CommunityDungeonRecord[]) : []
        );
        setCommunityWarning(typeof data.warning === 'string' ? data.warning : null);
      } catch (err: unknown) {
        setError(
          err instanceof Error
            ? err.message
            : 'Lỗi kết nối Chợ Hầm Ngục Cộng Đồng.'
        );
      } finally {
        setCommunityLoading(false);
      }
    },
    []
  );

  useEffect(() => {
    if (activeTab === 'community') {
      void fetchCommunityMarket(communitySort, communityQuery);
    }
  }, [activeTab, communitySort, fetchCommunityMarket]);

  const handleShareDeckToMarket = async (deck: CustomDungeonDeck) => {
    setSharingDeckId(deck.id);
    setError(null);
    setNotice(null);
    const authorName = (
      defaultAuthorName?.trim() ||
      getSavedPlayerName().trim() ||
      'Hiệp Sĩ LexiQuest'
    ).slice(0, 32);

    try {
      const res = await fetch(apiUrl('/api/community-dungeons'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          authorName,
          dungeonTitle: deck.dungeonTitle,
          bossName: deck.bossName,
          difficulty: deck.difficulty,
          words: deck.words,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(
          typeof data?.error === 'string'
            ? data.error
            : 'Không thể chia sẻ Hầm Ngục lên Chợ Cộng Đồng.'
        );
      }
      setSharedDeckIds((prev) =>
        prev.includes(deck.id) ? prev : [...prev, deck.id]
      );
      setNotice(
        `Đã chia sẻ "${deck.dungeonTitle}" lên Chợ Hầm Ngục Cộng Đồng thành công!`
      );
    } catch (err: unknown) {
      setError(
        err instanceof Error
          ? err.message
          : 'Lỗi kết nối khi chia sẻ Hầm Ngục lên Chợ.'
      );
    } finally {
      setSharingDeckId(null);
    }
  };

  const handleLikeCommunityDungeon = async (dungeon: CommunityDungeonRecord) => {
    if (likedCommunityDungeonIds.includes(dungeon.id) || likingDungeonId === dungeon.id) {
      return;
    }
    setLikingDungeonId(dungeon.id);
    setError(null);
    try {
      const res = await fetch(apiUrl(`/api/community-dungeons/${encodeURIComponent(dungeon.id)}/action`), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ type: 'like' }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(
          typeof data?.error === 'string'
            ? data.error
            : 'Không thể thả tim lúc này.'
        );
      }
      setCommunityDungeons((prev) =>
        prev.map((item) =>
          item.id === dungeon.id
            ? {
                ...item,
                likesCount:
                  typeof data.likesCount === 'number'
                    ? data.likesCount
                    : item.likesCount + 1,
              }
            : item
        )
      );
      onLikeCommunityDungeon?.(dungeon.id);
    } catch (err: unknown) {
      setError(
        err instanceof Error ? err.message : 'Lỗi kết nối khi thả tim Hầm Ngục.'
      );
    } finally {
      setLikingDungeonId(null);
    }
  };

  const handlePlayCommunityDungeon = (dungeon: CommunityDungeonRecord) => {
    // Ghi nhận lượt chơi nền không chặn vào trận
    void fetch(apiUrl(`/api/community-dungeons/${encodeURIComponent(dungeon.id)}/action`), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ type: 'play' }),
    }).catch(() => {});

    const asDeck: CustomDungeonDeck = {
      id: `community_${dungeon.id}`,
      mode: 'topic',
      difficulty: dungeon.difficulty,
      dungeonTitle: dungeon.dungeonTitle,
      bossName: dungeon.bossName,
      words: dungeon.words,
      createdAt: Date.now(),
    };
    const encounter = buildCustomDungeonEncounter(asDeck);
    onStartEncounter(encounter);
    onClose();
  };

  useEffect(() => {
    try {
      localStorage.setItem(
        CUSTOM_DECK_STORAGE_KEY,
        JSON.stringify(decks.slice(0, MAX_SAVED_DECKS))
      );
    } catch {
      // Ignore storage quota errors safely
    }
  }, [decks]);

  const currentInput = mode === 'topic' ? topicInput : textInput;

  const handleSelectBookImage = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    setNotice(null);
    setImageCompressing(true);
    try {
      const compressed = await compressImageToBase64(file, 1280, 0.8);
      if (compressed.imageBase64.length > 3 * 1024 * 1024) {
        const smaller = await compressImageToBase64(file, 960, 0.65);
        setCompressedImage(smaller);
      } else {
        setCompressedImage(compressed);
      }
      setImageFileName(file.name);
    } catch (err: unknown) {
      setCompressedImage(null);
      setImageFileName('');
      setError(
        err instanceof Error
          ? err.message
          : 'Không thể đọc hoặc nén hình ảnh đã chọn.'
      );
    } finally {
      setImageCompressing(false);
      e.target.value = '';
    }
  };

  const handleSelectCsvFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    setNotice(null);
    try {
      const text = await file.text();
      setCsvRawText(text);
      setCsvFileName(file.name);
      if (!csvTitle.trim()) {
        const baseName = file.name.replace(/\.(csv|tsv|txt)$/i, '').trim();
        if (baseName) setCsvTitle(baseName.slice(0, 80));
      }
    } catch {
      setError('Không thể đọc tệp CSV/TXT/TSV đã chọn.');
    } finally {
      e.target.value = '';
    }
  };

  const handleSummonDungeon = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);

    if (mode === 'csv') {
      const parsed = parseVocabImport(csvRawText, csvTitle, difficulty);
      if (!parsed.ok) {
        setError(parsed.error);
        return;
      }
      setDecks((prev) => [parsed.deck, ...prev].slice(0, MAX_SAVED_DECKS));
      setSelectedDeckId(parsed.deck.id);
      setNotice(
        `Đã dựng Hầm Ngục "${parsed.deck.dungeonTitle}" với ${parsed.words.length} từ vựng từ CSV/Anki${
          parsed.duplicateCount > 0 ? ` (khử ${parsed.duplicateCount} từ trùng)` : ''
        }!`
      );
      return;
    }

    if (mode === 'image') {
      if (!compressedImage) {
        setError('Hãy chụp hoặc tải lên một ảnh trang sách, slide hoặc vở ghi trước khi quét.');
        return;
      }
      setLoading(true);
      try {
        const res = await fetch(apiUrl('/api/dungeon/generate-from-image'), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            imageBase64: compressedImage.imageBase64,
            mimeType: compressedImage.mimeType,
            focusNote: focusNote.trim() || undefined,
            difficulty,
          }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          throw new Error(
            typeof data?.error === 'string'
              ? data.error
              : 'Không thể quét ảnh sách OCR lúc này.'
          );
        }
        if (!Array.isArray(data.words) || data.words.length === 0) {
          throw new Error('Không tìm thấy từ vựng hợp lệ trong ảnh. Hãy thử chụp lại rõ hơn.');
        }

        const normalizedWords: CustomDungeonWord[] = data.words.map(
          (w: Record<string, unknown>) => {
            const ipa = String(w.ipa || w.phonetic || '').trim();
            const meaningVi = String(w.meaningVi || '').trim();
            const opts = Array.isArray(w.options)
              ? w.options.map((o) => String(o ?? '')).slice(0, 4)
              : [meaningVi, 'Khác 1', 'Khác 2', 'Khác 3'];
            while (opts.length < 4) opts.push(`Lựa chọn ${opts.length + 1}`);
            return {
              word: String(w.word || '').trim(),
              ipa,
              phonetic: ipa,
              meaningVi,
              options: [opts[0], opts[1], opts[2], opts[3]],
              correctIndex:
                typeof w.correctIndex === 'number' &&
                w.correctIndex >= 0 &&
                w.correctIndex < 4
                  ? w.correctIndex
                  : 0,
              exampleEn: String(w.exampleEn || '').trim(),
              exampleVi: String(w.exampleVi || meaningVi).trim(),
            };
          }
        );

        const newDeck: CustomDungeonDeck = {
          id: `ocr_${Date.now()}`,
          mode: 'image',
          difficulty:
            data.difficulty === 'easy' ||
            data.difficulty === 'medium' ||
            data.difficulty === 'hard'
              ? data.difficulty
              : difficulty,
          dungeonTitle: String(data.dungeonTitle || 'Hầm Ngục Quét Ảnh Sách'),
          bossName: String(data.bossName || 'Hộ Vệ Trang Sách Cổ'),
          words: normalizedWords,
          createdAt: Date.now(),
        };

        setDecks((prev) => [newDeck, ...prev].slice(0, MAX_SAVED_DECKS));
        setSelectedDeckId(newDeck.id);
        setNotice(
          `Đã quét OCR thành công "${newDeck.dungeonTitle}" với ${newDeck.words.length} từ vựng và Boss ${newDeck.bossName}!`
        );
      } catch (err: unknown) {
        setError(
          err instanceof Error
            ? err.message
            : 'Lỗi kết nối máy chủ khi quét ảnh OCR bằng Gemini Vision.'
        );
      } finally {
        setLoading(false);
      }
      return;
    }

    const trimmed = currentInput.trim();
    if (trimmed.length < 3) {
      setError(
        mode === 'topic'
          ? 'Hãy nhập chủ đề (tối thiểu 3 ký tự) hoặc chọn 1 nút gợi ý nhanh.'
          : 'Hãy dán đoạn văn tiếng Anh dài tối thiểu 3 ký tự để AI trích xuất từ vựng.'
      );
      return;
    }
    if (trimmed.length > 2500) {
      setError('Nội dung đầu vào vượt quá giới hạn 2500 ký tự. Hãy rút gọn bớt nhé.');
      return;
    }

    setLoading(true);

    try {
      const res = await fetch(apiUrl('/api/dungeon/generate'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode,
          input: trimmed,
          difficulty,
          wordCount,
        }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(
          typeof data?.error === 'string'
            ? data.error
            : 'Không thể triệu hồi Hầm Ngục AI lúc này.'
        );
      }

      if (!Array.isArray(data.words) || data.words.length === 0) {
        throw new Error('Gemini AI chưa trả về bộ từ vựng hợp lệ. Vui lòng thử lại.');
      }

      const newDeck: CustomDungeonDeck = {
        id: `deck_${Date.now()}`,
        mode,
        difficulty:
          data.difficulty === 'easy' ||
          data.difficulty === 'medium' ||
          data.difficulty === 'hard'
            ? data.difficulty
            : difficulty,
        dungeonTitle: String(data.dungeonTitle || 'Hầm Ngục Cổ Ngữ AI'),
        bossName: String(data.bossName || 'Hộ Vệ Cổ Ngữ'),
        words: data.words as CustomDungeonWord[],
        createdAt: Date.now(),
      };

      setDecks((prev) => [newDeck, ...prev].slice(0, MAX_SAVED_DECKS));
      setSelectedDeckId(newDeck.id);
      setNotice(
        `Đã triệu hồi thành công "${newDeck.dungeonTitle}" với ${newDeck.words.length} từ vựng và Boss ${newDeck.bossName}!`
      );
    } catch (err: unknown) {
      setError(
        err instanceof Error
          ? err.message
          : 'Lỗi kết nối máy chủ khi triệu hồi Hầm Ngục AI.'
      );
    } finally {
      setLoading(false);
    }
  };

  const handleLaunchBattle = (deck: CustomDungeonDeck) => {
    const encounter = buildCustomDungeonEncounter(deck);
    onStartEncounter(encounter);
    onClose();
  };

  const handleDeleteDeck = (deckId: string) => {
    setDecks((prev) => {
      const next = prev.filter((d) => d.id !== deckId);
      if (selectedDeckId === deckId) {
        setSelectedDeckId(next[0]?.id ?? null);
      }
      return next;
    });
  };

  const activeDeck = decks.find((d) => d.id === selectedDeckId) ?? decks[0] ?? null;
  const activeDiffCfg = activeDeck
    ? DIFFICULTY_CONFIGS[activeDeck.difficulty] ?? DIFFICULTY_CONFIGS.medium
    : DIFFICULTY_CONFIGS[difficulty];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="custom-dungeon-modal-title"
      className="fixed inset-0 z-50 bg-black/80 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4"
    >
      <div className="pixel-panel w-full max-w-5xl max-h-[92vh] overflow-y-auto p-4 sm:p-6 space-y-5 relative bg-[#1c2236]">
        <button
          type="button"
          onClick={onClose}
          aria-label="Đóng Hầm Ngục AI"
          className="absolute top-3.5 right-3.5 p-1.5 text-slate-400 hover:text-white border border-transparent hover:border-[#343e5c] cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>

        {/* Header */}
        <div className="flex items-start sm:items-center gap-3 pr-8">
          <div className="w-11 h-11 bg-[#121624] border-2 border-emerald-400/70 flex items-center justify-center text-emerald-400 shrink-0">
            <Compass className="w-6 h-6" aria-hidden="true" />
          </div>
          <div className="space-y-0.5">
            <h2
              id="custom-dungeon-modal-title"
              className="font-pixel text-base sm:text-lg text-amber-400"
            >
              Hầm Ngục Tự Tạo Bằng Gemini AI
            </h2>
            <p className="text-xs sm:text-sm text-slate-300">
              Nhập chủ đề hoặc dán đoạn văn tiếng Anh để Gemini AI triệu hồi bộ từ vựng kèm Boss riêng cho bạn.
            </p>
          </div>
        </div>

        {/* Post-Story Lore Banner: The Unwritten Sea */}
        {hasCompletedStory && (
          <div className="p-4 bg-gradient-to-r from-[#121b30] via-[#15243b] to-[#12262e] border-2 border-cyan-400/70 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-[0_0_24px_rgba(34,211,238,0.16)]">
            <div className="space-y-1 min-w-0">
              <div className="inline-flex items-center gap-1.5 px-2 py-0.5 bg-cyan-500/20 border border-cyan-400/60 text-cyan-200 font-pixel text-[10px]">
                <Sparkles className="w-3 h-3" aria-hidden="true" />
                <span>NGOẠI TRUYỆN · HẬU CHIẾN LEXICONIA</span>
              </div>
              <h3 className="font-pixel text-xs sm:text-sm text-cyan-200">
                Ngoại Truyện: Biển Vô Tự (The Unwritten Sea)
              </h3>
              <p className="text-xs text-slate-200 leading-relaxed">
                Sau khi Bản Giao Ước Câm Lặng khép lại, hải trình của Hiệp Sĩ Học Giả vươn ra Biển Vô Tự — nơi mỗi chủ đề hay đoạn văn bạn mang tới sẽ kết tinh thành một hòn đảo ngôn ngữ hoàn toàn mới.
              </p>
            </div>
            <div className="px-3.5 py-2.5 bg-[#0e1526] border-2 border-cyan-400/60 text-center shrink-0">
              <div className="text-[10px] uppercase tracking-wider text-cyan-300/90 font-semibold">
                Hòn đảo đã khai phá
              </div>
              <div className="font-pixel text-lg sm:text-xl text-amber-300 font-mono-num">
                {unwrittenIslandsCleared}
              </div>
            </div>
          </div>
        )}

        {notice && (
          <div
            role="status"
            className="p-3 bg-emerald-950/60 border border-emerald-400/70 text-emerald-200 text-xs sm:text-sm flex items-start gap-2"
          >
            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-emerald-300" />
            <span>{notice}</span>
          </div>
        )}

        {error && (
          <div
            role="alert"
            className="p-3 bg-rose-950/70 border border-rose-500/70 text-rose-200 text-xs sm:text-sm flex items-start gap-2"
          >
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-rose-300" />
            <span>{error}</span>
          </div>
        )}

        {/* Top-Level Navigation Tabs: My AI Dungeons vs Community Market */}
        <div
          role="tablist"
          aria-label="Khu vực Hầm Ngục AI"
          className="flex flex-wrap items-center gap-2 border-b border-[#2c3654] pb-3"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'my_dungeons'}
            onClick={() => {
              setActiveTab('my_dungeons');
              setError(null);
            }}
            className={`pixel-btn px-4 py-2 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer ${
              activeTab === 'my_dungeons'
                ? 'bg-emerald-500 border-emerald-300 text-[#121624]'
                : 'bg-[#121624] border-[#343e5c] text-slate-300 hover:text-white'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>Hầm Ngục AI Của Tôi</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'community'}
            onClick={() => {
              setActiveTab('community');
              setError(null);
            }}
            className={`pixel-btn px-4 py-2 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer ${
              activeTab === 'community'
                ? 'bg-amber-500 border-amber-300 text-[#121624]'
                : 'bg-[#121624] border-[#343e5c] text-slate-300 hover:text-white'
            }`}
          >
            <Globe2 className="w-3.5 h-3.5" />
            <span>Chợ Cộng Đồng</span>
          </button>
        </div>

        {activeTab === 'community' ? (
          <div className="space-y-4">
            {/* Search & Sort Controls */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void fetchCommunityMarket(communitySort, communityQuery);
              }}
              className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 bg-[#121624] border-2 border-[#343e5c] p-3"
            >
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={communityQuery}
                  onChange={(e) => setCommunityQuery(e.target.value)}
                  placeholder="Tìm kiếm theo tên hầm ngục, chủ đề, Boss hoặc tác giả..."
                  className="w-full bg-[#1c2236] border-2 border-[#343e5c] focus:border-amber-400 focus:outline-none pl-9 pr-3 py-2 text-xs sm:text-sm text-white placeholder:text-slate-500"
                />
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="submit"
                  className="pixel-btn px-3 py-2 bg-sky-500 hover:bg-sky-400 text-[#121624] text-xs font-bold cursor-pointer"
                >
                  Tìm
                </button>
                <button
                  type="button"
                  onClick={() => setCommunitySort('likes')}
                  className={`pixel-btn px-3 py-2 text-xs font-bold inline-flex items-center gap-1 cursor-pointer ${
                    communitySort === 'likes'
                      ? 'bg-rose-500 border-rose-300 text-white'
                      : 'bg-[#1c2236] border-[#343e5c] text-slate-300 hover:text-white'
                  }`}
                >
                  <Heart className="w-3.5 h-3.5" />
                  <span>Nhiều Tim</span>
                </button>
                <button
                  type="button"
                  onClick={() => setCommunitySort('recent')}
                  className={`pixel-btn px-3 py-2 text-xs font-bold inline-flex items-center gap-1 cursor-pointer ${
                    communitySort === 'recent'
                      ? 'bg-amber-500 border-amber-300 text-[#121624]'
                      : 'bg-[#1c2236] border-[#343e5c] text-slate-300 hover:text-white'
                  }`}
                >
                  <Clock className="w-3.5 h-3.5" />
                  <span>Mới Nhất</span>
                </button>
              </div>
            </form>

            {communityWarning && (
              <div className="p-3 bg-amber-950/50 border border-amber-400/60 text-amber-200 text-xs flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-300" />
                <span>{communityWarning}</span>
              </div>
            )}

            {communityLoading ? (
              <div className="py-12 text-center text-xs text-slate-400 flex items-center justify-center gap-2">
                <Loader2 className="w-4 h-4 animate-spin text-amber-400" />
                <span>Đang tải Chợ Hầm Ngục Cộng Đồng...</span>
              </div>
            ) : communityDungeons.length === 0 ? (
              <div className="p-8 bg-[#121624] border-2 border-dashed border-[#343e5c] text-center space-y-2">
                <Globe2 className="w-9 h-9 text-slate-500 mx-auto" />
                <div className="font-pixel text-sm text-slate-300">
                  Chưa có Hầm Ngục Cộng Đồng nào khớp bộ lọc
                </div>
                <p className="text-xs text-slate-400 max-w-md mx-auto">
                  Hãy chuyển sang tab <strong className="text-emerald-300">Hầm Ngục AI Của Tôi</strong>, triệu hồi một bộ từ vựng hay rồi bấm <strong className="text-sky-300">Chia sẻ lên Chợ</strong> để chia sẻ cùng cộng đồng nhé!
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                {communityDungeons.map((item) => {
                  const cfg =
                    DIFFICULTY_CONFIGS[item.difficulty] ?? DIFFICULTY_CONFIGS.medium;
                  const liked = likedCommunityDungeonIds.includes(item.id);
                  const isLiking = likingDungeonId === item.id;
                  return (
                    <div
                      key={item.id}
                      className="p-4 bg-[#121624] border-2 border-[#343e5c] hover:border-amber-400/70 transition-colors flex flex-col justify-between gap-3"
                    >
                      <div className="space-y-2">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span
                              className={`px-2 py-0.5 text-[10px] font-mono-num font-bold border ${cfg.badgeClass}`}
                            >
                              {cfg.labelVi} · {cfg.cefr}
                            </span>
                            <span className="px-2 py-0.5 text-[10px] font-mono-num bg-[#1c2236] border border-[#343e5c] text-slate-300">
                              {item.words.length} từ
                            </span>
                          </div>
                          <span className="text-[11px] text-slate-400">
                            Tác giả: <strong className="text-sky-300">{item.authorName}</strong>
                          </span>
                        </div>

                        <div>
                          <h3 className="font-pixel text-sm text-amber-300 leading-snug">
                            {item.dungeonTitle}
                          </h3>
                          <div className="text-xs text-rose-300 mt-0.5 inline-flex items-center gap-1">
                            <Skull className="w-3.5 h-3.5 shrink-0" />
                            <span>Boss: {item.bossName}</span>
                          </div>
                        </div>

                        <div className="flex flex-wrap gap-1.5 pt-0.5">
                          {item.words.slice(0, 5).map((w, idx) => (
                            <span
                              key={`${item.id}_preview_${idx}`}
                              className="px-2 py-0.5 text-[11px] bg-[#1c2236] border border-[#2c3654] text-slate-200"
                            >
                              {w.word}
                            </span>
                          ))}
                          {item.words.length > 5 && (
                            <span className="px-2 py-0.5 text-[11px] text-slate-400">
                              +{item.words.length - 5} từ
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center justify-between gap-2 border-t border-[#262f4a] pt-3">
                        <div className="flex items-center gap-3 text-xs font-mono-num text-slate-300">
                          <button
                            type="button"
                            disabled={liked || isLiking}
                            onClick={() => void handleLikeCommunityDungeon(item)}
                            className={`px-2.5 py-1.5 border inline-flex items-center gap-1.5 text-xs font-bold transition-colors ${
                              liked
                                ? 'bg-rose-950/70 border-rose-400 text-rose-300 cursor-default'
                                : 'bg-[#1c2236] hover:bg-rose-950/60 border-[#343e5c] hover:border-rose-400 text-slate-200 hover:text-rose-300 cursor-pointer'
                            }`}
                          >
                            {isLiking ? (
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            ) : (
                              <Heart
                                className={`w-3.5 h-3.5 ${liked ? 'fill-rose-400 text-rose-400' : ''}`}
                              />
                            )}
                            <span>{liked ? 'Đã Tim' : 'Thả Tim'}</span>
                            <span>({item.likesCount})</span>
                          </button>

                          <span className="inline-flex items-center gap-1 text-slate-400">
                            <Play className="w-3.5 h-3.5" />
                            {item.playsCount} lượt
                          </span>
                        </div>

                        <button
                          type="button"
                          onClick={() => handlePlayCommunityDungeon(item)}
                          className="pixel-btn px-3.5 py-1.5 bg-amber-500 hover:bg-amber-400 text-[#121624] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <Swords className="w-3.5 h-3.5" />
                          <span>Vào Chiến Đấu</span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Left Column: Summon Form */}
          <form
            onSubmit={handleSummonDungeon}
            className="lg:col-span-5 bg-[#121624] border-2 border-[#343e5c] p-4 space-y-4"
          >
            {/* 4 Input Mode Tabs */}
            <div role="tablist" aria-label="Chế độ tạo hầm ngục" className="grid grid-cols-2 gap-2">
              <button
                type="button"
                role="tab"
                aria-selected={mode === 'topic'}
                disabled={loading}
                onClick={() => {
                  setMode('topic');
                  setError(null);
                }}
                className={`pixel-btn py-2 px-2 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer ${
                  mode === 'topic'
                    ? 'bg-emerald-500 border-emerald-300 text-[#121624]'
                    : 'bg-[#1c2236] border-[#343e5c] text-slate-300 hover:text-white'
                }`}
              >
                <Sparkles className="w-3.5 h-3.5 shrink-0" />
                <span>Theo chủ đề</span>
              </button>

              <button
                type="button"
                role="tab"
                aria-selected={mode === 'text'}
                disabled={loading}
                onClick={() => {
                  setMode('text');
                  setError(null);
                }}
                className={`pixel-btn py-2 px-2 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer ${
                  mode === 'text'
                    ? 'bg-sky-500 border-sky-300 text-[#121624]'
                    : 'bg-[#1c2236] border-[#343e5c] text-slate-300 hover:text-white'
                }`}
              >
                <FileText className="w-3.5 h-3.5 shrink-0" />
                <span>Từ đoạn văn</span>
              </button>

              <button
                type="button"
                role="tab"
                aria-selected={mode === 'image'}
                disabled={loading}
                onClick={() => {
                  setMode('image');
                  setError(null);
                }}
                className={`pixel-btn py-2 px-2 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer ${
                  mode === 'image'
                    ? 'bg-violet-500 border-violet-300 text-white'
                    : 'bg-[#1c2236] border-[#343e5c] text-slate-300 hover:text-white'
                }`}
              >
                <Camera className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">Chụp / Tải Ảnh Sách (AI)</span>
              </button>

              <button
                type="button"
                role="tab"
                aria-selected={mode === 'csv'}
                disabled={loading}
                onClick={() => {
                  setMode('csv');
                  setError(null);
                }}
                className={`pixel-btn py-2 px-2 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer ${
                  mode === 'csv'
                    ? 'bg-amber-500 border-amber-300 text-[#121624]'
                    : 'bg-[#1c2236] border-[#343e5c] text-slate-300 hover:text-white'
                }`}
              >
                <FileSpreadsheet className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">Nhập CSV / Anki</span>
              </button>
            </div>

            {mode === 'topic' ? (
              <div className="space-y-3">
                <div className="space-y-1.5">
                  <div className="text-[11px] font-semibold text-slate-400 uppercase tracking-wide">
                    Gợi ý nhanh
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    {TOPIC_SUGGESTIONS.map((item) => (
                      <button
                        key={item.label}
                        type="button"
                        disabled={loading}
                        onClick={() => {
                          setTopicInput(item.prompt);
                          setError(null);
                        }}
                        className="px-2.5 py-2 text-left text-xs font-semibold bg-[#1c2236] hover:bg-[#262e47] border border-[#343e5c] hover:border-emerald-400/70 text-slate-200 transition-colors cursor-pointer disabled:opacity-50"
                      >
                        {item.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="custom-dungeon-topic"
                    className="block text-xs font-semibold text-slate-200"
                  >
                    Chủ đề muốn luyện tập
                  </label>
                  <input
                    id="custom-dungeon-topic"
                    type="text"
                    maxLength={2500}
                    disabled={loading}
                    value={topicInput}
                    onChange={(e) => setTopicInput(e.target.value)}
                    placeholder="VD: Phỏng vấn Frontend React, Từ vựng tài chính..."
                    className="w-full bg-[#1c2236] border-2 border-[#343e5c] focus:border-emerald-400 focus:outline-none px-3 py-2.5 text-sm text-white placeholder:text-slate-500"
                  />
                </div>
              </div>
            ) : mode === 'text' ? (
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <label
                    htmlFor="custom-dungeon-text"
                    className="block text-xs font-semibold text-slate-200"
                  >
                    Dán bài báo / đoạn văn tiếng Anh
                  </label>
                  <span
                    className={`text-[11px] font-mono-num ${
                      textInput.length > 2500 ? 'text-rose-400 font-bold' : 'text-slate-400'
                    }`}
                  >
                    {textInput.length}/2500
                  </span>
                </div>
                <textarea
                  id="custom-dungeon-text"
                  rows={6}
                  maxLength={2500}
                  disabled={loading}
                  value={textInput}
                  onChange={(e) => setTextInput(e.target.value)}
                  placeholder="Paste an English article, email, or study passage here (3–2500 characters)..."
                  className="w-full bg-[#1c2236] border-2 border-[#343e5c] focus:border-sky-400 focus:outline-none px-3 py-2.5 text-xs sm:text-sm text-white placeholder:text-slate-500 leading-relaxed"
                />
              </div>
            ) : mode === 'image' ? (
              <div className="space-y-3">
                <input
                  ref={imageInputRef}
                  type="file"
                  accept="image/*"
                  capture="environment"
                  onChange={handleSelectBookImage}
                  className="hidden"
                />
                <div className="p-3.5 bg-[#1c2236] border-2 border-dashed border-violet-400/70 space-y-3 text-center">
                  {compressedImage ? (
                    <div className="space-y-2">
                      <img
                        src={compressedImage.dataUrl}
                        alt="Xem trước trang sách đã chọn"
                        className="max-h-44 mx-auto border border-[#343e5c] object-contain bg-black/40"
                      />
                      <div className="text-[11px] font-mono-num text-slate-300 flex flex-wrap items-center justify-center gap-2">
                        <span className="truncate max-w-[180px]">{imageFileName || 'Ảnh đã nén'}</span>
                        <span className="text-violet-300">
                          {compressedImage.width}x{compressedImage.height}px · ~
                          {Math.max(1, Math.round(compressedImage.approxBytes / 1024))} KB
                        </span>
                      </div>
                    </div>
                  ) : (
                    <div className="py-3 space-y-1.5">
                      <ImageIcon className="w-8 h-8 text-violet-300 mx-auto" />
                      <div className="text-xs font-semibold text-white">
                        Chụp trang sách giáo khoa, slide bài giảng hoặc vở ghi
                      </div>
                      <p className="text-[11px] text-slate-400">
                        Ảnh sẽ tự động nén tối ưu (≤1280px) trước khi gửi Gemini Vision OCR bóc tách 6–12 từ vựng.
                      </p>
                    </div>
                  )}

                  <div className="flex flex-wrap items-center justify-center gap-2">
                    <button
                      type="button"
                      disabled={loading || imageCompressing}
                      onClick={() => imageInputRef.current?.click()}
                      className="pixel-btn px-3 py-1.5 bg-violet-600 hover:bg-violet-500 border-violet-300 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                    >
                      {imageCompressing ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Camera className="w-3.5 h-3.5" />
                      )}
                      <span>{compressedImage ? 'Chọn / Chụp Ảnh Khác' : 'Chụp / Tải Ảnh Sách'}</span>
                    </button>
                    {compressedImage && (
                      <button
                        type="button"
                        disabled={loading}
                        onClick={() => {
                          setCompressedImage(null);
                          setImageFileName('');
                        }}
                        className="px-2.5 py-1.5 bg-[#121624] border border-[#343e5c] hover:border-rose-400 text-xs text-slate-300 hover:text-rose-300 cursor-pointer"
                      >
                        Xóa ảnh
                      </button>
                    )}
                  </div>
                </div>

                <div className="space-y-1">
                  <label
                    htmlFor="ocr-focus-note"
                    className="block text-xs font-semibold text-slate-200"
                  >
                    Ghi chú trọng tâm (tùy chọn)
                  </label>
                  <input
                    id="ocr-focus-note"
                    type="text"
                    maxLength={220}
                    disabled={loading}
                    value={focusNote}
                    onChange={(e) => setFocusNote(e.target.value)}
                    placeholder="VD: Tập trung các từ in đậm, thuật ngữ chuyên ngành..."
                    className="w-full bg-[#1c2236] border-2 border-[#343e5c] focus:border-violet-400 focus:outline-none px-3 py-2 text-xs sm:text-sm text-white placeholder:text-slate-500"
                  />
                </div>
              </div>
            ) : (
              <div className="space-y-3">
                <input
                  ref={csvFileInputRef}
                  type="file"
                  accept=".csv,.tsv,.txt,text/csv,text/tab-separated-values,text/plain"
                  onChange={handleSelectCsvFile}
                  className="hidden"
                />

                <div className="flex flex-wrap items-center justify-between gap-2">
                  <button
                    type="button"
                    disabled={loading}
                    onClick={() => csvFileInputRef.current?.click()}
                    className="pixel-btn px-3 py-1.5 bg-amber-500/20 hover:bg-amber-500/35 border-amber-400/70 text-amber-200 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    <span>Tải file .csv / .tsv / .txt</span>
                  </button>
                  {csvFileName && (
                    <span className="text-[11px] font-mono-num text-emerald-300 truncate max-w-[180px]">
                      {csvFileName}
                    </span>
                  )}
                </div>

                <div className="space-y-1">
                  <label
                    htmlFor="csv-dungeon-title"
                    className="block text-xs font-semibold text-slate-200"
                  >
                    Tên Hầm Ngục (tùy chọn)
                  </label>
                  <input
                    id="csv-dungeon-title"
                    type="text"
                    maxLength={100}
                    value={csvTitle}
                    onChange={(e) => setCsvTitle(e.target.value)}
                    placeholder="VD: Bộ Anki IELTS Writing Task 2..."
                    className="w-full bg-[#1c2236] border-2 border-[#343e5c] focus:border-amber-400 focus:outline-none px-3 py-2 text-xs sm:text-sm text-white placeholder:text-slate-500"
                  />
                </div>

                <div className="space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <label
                      htmlFor="csv-raw-input"
                      className="block text-xs font-semibold text-slate-200"
                    >
                      Dán danh sách từ vựng (Quizlet / Anki / CSV)
                    </label>
                    <span className="text-[10px] text-slate-400">4–20 từ · Offline</span>
                  </div>
                  <textarea
                    id="csv-raw-input"
                    rows={5}
                    value={csvRawText}
                    onChange={(e) => setCsvRawText(e.target.value)}
                    placeholder={
                      'word,meaning\nresilient,"kiên cường, bền bỉ"\nmitigate - giảm nhẹ\nubiquitous\tphổ biến khắp nơi\ninnovative;đổi mới sáng tạo'
                    }
                    className="w-full bg-[#1c2236] border-2 border-[#343e5c] focus:border-amber-400 focus:outline-none px-3 py-2 text-xs font-mono-num text-white placeholder:text-slate-500 leading-relaxed"
                  />
                </div>

                {csvPreview && (
                  <div
                    className={`p-2.5 border text-xs flex flex-wrap items-center justify-between gap-2 ${
                      csvPreview.ok
                        ? 'bg-emerald-950/50 border-emerald-400/60 text-emerald-200'
                        : 'bg-amber-950/50 border-amber-400/60 text-amber-200'
                    }`}
                  >
                    <span className="font-semibold">
                      {csvPreview.ok
                        ? `✓ Nhận diện ${csvPreview.words.length} từ hợp lệ sẵn sàng dựng Hầm Ngục`
                        : `Hiện có ${csvPreview.words.length}/4 từ hợp lệ (cần tối thiểu 4 từ)`}
                    </span>
                    <span className="text-[11px] font-mono-num text-slate-300">
                      {csvPreview.duplicateCount > 0 && `Trùng: ${csvPreview.duplicateCount} · `}
                      {csvPreview.truncatedCount > 0 && `Cắt tối đa 20 từ`}
                    </span>
                  </div>
                )}
              </div>
            )}

            {/* Difficulty Selector */}
            <div className="space-y-1.5">
              <div className="text-xs font-semibold text-slate-200">Chọn độ khó</div>
              <div className="grid grid-cols-3 gap-2">
                {(['easy', 'medium', 'hard'] as const).map((diff) => {
                  const cfg = DIFFICULTY_CONFIGS[diff];
                  const active = difficulty === diff;
                  return (
                    <button
                      key={diff}
                      type="button"
                      disabled={loading}
                      onClick={() => setDifficulty(diff)}
                      className={`py-2 px-2 border-2 text-center transition-colors cursor-pointer disabled:opacity-50 ${
                        active
                          ? diff === 'easy'
                            ? 'bg-emerald-500 border-emerald-300 text-[#121624]'
                            : diff === 'medium'
                              ? 'bg-amber-500 border-amber-300 text-[#121624]'
                              : 'bg-rose-500 border-rose-300 text-white'
                          : 'bg-[#1c2236] border-[#343e5c] text-slate-300 hover:border-slate-400'
                      }`}
                    >
                      <div className="font-pixel text-xs font-bold">{cfg.labelVi}</div>
                      <div
                        className={`text-[10px] font-mono-num mt-0.5 ${
                          active
                            ? diff === 'hard'
                              ? 'text-rose-100'
                              : 'text-[#121624]/85'
                            : 'text-slate-400'
                        }`}
                      >
                        {cfg.cefr} · +{cfg.rewardGold}V
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Word Count Selector (chỉ áp dụng cho tạo theo chủ đề / đoạn văn) */}
            {(mode === 'topic' || mode === 'text') && (
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-slate-200">Số từ vựng</span>
                  <span className="font-mono-num text-amber-300 font-bold">
                    {wordCount} từ
                  </span>
                </div>
                <div className="grid grid-cols-4 gap-1.5">
                  {WORD_COUNT_OPTIONS.map((count) => (
                    <button
                      key={count}
                      type="button"
                      disabled={loading}
                      onClick={() => setWordCount(count)}
                      className={`py-1.5 text-xs font-mono-num font-bold border cursor-pointer disabled:opacity-50 ${
                        wordCount === count
                          ? 'bg-amber-500/25 border-amber-400 text-amber-300'
                          : 'bg-[#1c2236] border-[#343e5c] text-slate-400 hover:text-white'
                      }`}
                    >
                      {count}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Submit Button */}
            <button
              type="submit"
              disabled={
                loading ||
                imageCompressing ||
                (mode === 'image' && !compressedImage) ||
                (mode === 'csv' && !(csvPreview?.ok ?? false))
              }
              className={`pixel-btn w-full py-3 px-4 font-pixel text-xs sm:text-sm font-bold flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed ${
                mode === 'image'
                  ? 'bg-violet-500 hover:bg-violet-400 text-white'
                  : mode === 'csv'
                    ? 'bg-amber-500 hover:bg-amber-400 text-[#121624]'
                    : 'bg-emerald-500 hover:bg-emerald-400 text-[#121624]'
              }`}
            >
              {loading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin shrink-0" />
                  <span>
                    {mode === 'image'
                      ? 'Đang quét ảnh OCR bằng Gemini Vision...'
                      : 'Đang triệu hồi Hầm Ngục AI...'}
                  </span>
                </>
              ) : mode === 'image' ? (
                <>
                  <Camera className="w-4 h-4 shrink-0" />
                  <span>Quét &amp; Tạo Hầm Ngục</span>
                </>
              ) : mode === 'csv' ? (
                <>
                  <FileSpreadsheet className="w-4 h-4 shrink-0" />
                  <span>Tạo Hầm Ngục Từ CSV / Anki</span>
                </>
              ) : (
                <>
                  <Sparkles className="w-4 h-4 shrink-0" />
                  <span>Triệu Hồi Hầm Ngục</span>
                </>
              )}
            </button>

            <p className="text-[11px] text-slate-500 leading-relaxed">
              Giới hạn bảo vệ API: tối đa 5 lượt triệu hồi / 5 phút. Sau khi chiến thắng, toàn bộ từ vựng sẽ tự động lưu vào Sổ Từ Vựng.
            </p>
          </form>

          {/* Right Column: Active Preview + Saved Dungeons List */}
          <div className="lg:col-span-7 space-y-4">
            {/* Active / Newly Summoned Deck Preview */}
            {activeDeck ? (
              <div className="bg-[#121624] border-2 border-amber-400/60 p-4 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 border-b border-[#2c3654] pb-3.5">
                  <div className="space-y-1.5 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`px-2 py-0.5 text-[11px] font-mono-num font-bold border ${activeDiffCfg.badgeClass}`}
                      >
                        {activeDiffCfg.labelVi} · {activeDiffCfg.cefr}
                      </span>
                      <span className="px-2 py-0.5 text-[11px] font-mono-num bg-[#1c2236] border border-[#343e5c] text-slate-300">
                        {activeDeck.words.length} từ vựng
                      </span>
                      {clearedStageIds.includes(`custom_dungeon_${activeDeck.id}`) && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-bold bg-emerald-950/70 border border-emerald-400/60 text-emerald-300">
                          <CheckCircle2 className="w-3 h-3" />
                          Đã chinh phục
                        </span>
                      )}
                    </div>

                    <h3 className="font-pixel text-base sm:text-lg text-amber-300 leading-snug">
                      {activeDeck.dungeonTitle}
                    </h3>

                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-300">
                      <span className="inline-flex items-center gap-1.5 text-rose-300 font-semibold">
                        <Skull className="w-3.5 h-3.5 shrink-0" />
                        Boss: {activeDeck.bossName}
                      </span>
                      <span className="font-mono-num text-amber-300 inline-flex items-center gap-1">
                        <Coins className="w-3.5 h-3.5" />+{activeDiffCfg.rewardGold} Vàng
                      </span>
                      <span className="font-mono-num text-emerald-300 inline-flex items-center gap-1">
                        <Flame className="w-3.5 h-3.5" />+{activeDiffCfg.rewardXp} EXP
                      </span>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleLaunchBattle(activeDeck)}
                    className="pixel-btn px-4 py-2.5 bg-amber-500 hover:bg-amber-400 text-[#121624] font-pixel text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Swords className="w-4 h-4 shrink-0" />
                    <span>Vào Chiến Đấu</span>
                  </button>
                </div>

                {/* Vocabulary Deck Preview List */}
                <div className="space-y-2">
                  <div className="text-xs font-semibold text-slate-400">
                    Bộ từ vựng trong Hầm Ngục ({activeDeck.words.length} từ):
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-56 overflow-y-auto pr-1">
                    {activeDeck.words.map((w, idx) => (
                      <div
                        key={`${activeDeck.id}_${w.word}_${idx}`}
                        className="p-2.5 bg-[#1c2236] border border-[#343e5c] space-y-0.5"
                      >
                        <div className="flex items-baseline justify-between gap-2">
                          <span className="font-bold text-xs sm:text-sm text-white truncate">
                            {idx + 1}. {w.word}
                          </span>
                          {w.ipa && (
                            <span className="text-[11px] font-mono-num text-sky-300 shrink-0">
                              {w.ipa}
                            </span>
                          )}
                        </div>
                        <div className="text-xs text-emerald-300 font-medium">
                          {w.meaningVi}
                        </div>
                        <div className="text-[11px] text-slate-400 italic line-clamp-1">
                          {w.exampleEn}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            ) : (
              <div className="p-8 bg-[#121624] border-2 border-dashed border-[#343e5c] text-center space-y-2">
                <BookOpen className="w-9 h-9 text-slate-500 mx-auto" />
                <div className="font-pixel text-sm text-slate-300">
                  Chưa có Hầm Ngục nào được triệu hồi
                </div>
                <p className="text-xs text-slate-400 max-w-md mx-auto">
                  Chọn 1 chủ đề gợi ý nhanh hoặc dán đoạn văn tiếng Anh ở bên trái, rồi bấm{' '}
                  <strong className="text-emerald-300">Triệu Hồi Hầm Ngục</strong> để bắt đầu!
                </p>
              </div>
            )}

            {/* Saved Dungeons List (Max 10 in localStorage) */}
            <div className="bg-[#121624] border-2 border-[#343e5c] p-4 space-y-3">
              <div className="flex items-center justify-between gap-2 border-b border-[#2c3654] pb-2.5">
                <h3 className="font-pixel text-xs sm:text-sm text-white">
                  Hầm Ngục Đã Lưu
                </h3>
                <span className="text-xs font-mono-num text-slate-400">
                  {decks.length}/{MAX_SAVED_DECKS} bộ
                </span>
              </div>

              {decks.length === 0 ? (
                <p className="text-xs text-slate-500 py-2">
                  Danh sách trống. Tối đa {MAX_SAVED_DECKS} Hầm Ngục tự tạo gần nhất sẽ được lưu tự động trên máy của bạn để đánh lại bất cứ lúc nào.
                </p>
              ) : (
                <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
                  {decks.map((deck) => {
                    const cfg =
                      DIFFICULTY_CONFIGS[deck.difficulty] ?? DIFFICULTY_CONFIGS.medium;
                    const isSelected = activeDeck?.id === deck.id;
                    const isCleared = clearedStageIds.includes(
                      `custom_dungeon_${deck.id}`
                    );

                    return (
                      <div
                        key={deck.id}
                        className={`p-3 border flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 transition-colors ${
                          isSelected
                            ? 'bg-[#1c2236] border-amber-400/80'
                            : 'bg-[#171c2e] border-[#343e5c] hover:border-slate-500'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => setSelectedDeckId(deck.id)}
                          className="text-left min-w-0 flex-1 space-y-1 cursor-pointer"
                        >
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="font-semibold text-xs sm:text-sm text-white truncate">
                              {deck.dungeonTitle}
                            </span>
                            <span
                              className={`px-1.5 py-0.5 text-[10px] font-mono-num font-bold border ${cfg.badgeClass}`}
                            >
                              {cfg.labelVi}
                            </span>
                            {isCleared && (
                              <CheckCircle2
                                className="w-3.5 h-3.5 text-emerald-400 shrink-0"
                                aria-label="Đã chinh phục"
                              />
                            )}
                          </div>
                          <div className="text-[11px] text-slate-400 truncate">
                            Boss: <span className="text-rose-300">{deck.bossName}</span> ·{' '}
                            <span className="font-mono-num">{deck.words.length} từ</span> ·{' '}
                            {deck.mode === 'text'
                              ? 'Từ đoạn văn'
                              : deck.mode === 'image'
                                ? 'Quét ảnh OCR'
                                : deck.mode === 'csv'
                                  ? 'Nhập CSV/Anki'
                                  : 'Theo chủ đề'}
                          </div>
                        </button>

                        <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            disabled={
                              sharingDeckId === deck.id ||
                              sharedDeckIds.includes(deck.id)
                            }
                            onClick={() => void handleShareDeckToMarket(deck)}
                            title="Chia sẻ Hầm Ngục này lên Chợ Cộng Đồng"
                            className={`pixel-btn px-2.5 py-1.5 text-xs font-bold inline-flex items-center gap-1 cursor-pointer disabled:opacity-65 ${
                              sharedDeckIds.includes(deck.id)
                                ? 'bg-emerald-950/70 border-emerald-400 text-emerald-300'
                                : 'bg-sky-500/20 hover:bg-sky-500/35 border-sky-400/70 text-sky-200'
                            }`}
                          >
                            {sharingDeckId === deck.id ? (
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            ) : sharedDeckIds.includes(deck.id) ? (
                              <CheckCircle2 className="w-3.5 h-3.5" />
                            ) : (
                              <Share2 className="w-3.5 h-3.5" />
                            )}
                            <span>
                              {sharedDeckIds.includes(deck.id)
                                ? 'Đã Chia Sẻ'
                                : 'Chia sẻ lên Chợ'}
                            </span>
                          </button>

                          <button
                            type="button"
                            onClick={() => handleLaunchBattle(deck)}
                            className="pixel-btn px-3 py-1.5 bg-amber-500 hover:bg-amber-400 text-[#121624] text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                          >
                            <Swords className="w-3.5 h-3.5" />
                            <span>Vào Chiến Đấu</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => handleDeleteDeck(deck.id)}
                            aria-label={`Xóa ${deck.dungeonTitle}`}
                            title="Xóa bộ này"
                            className="p-2 bg-[#121624] border border-[#343e5c] hover:border-rose-400 text-slate-400 hover:text-rose-300 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
        )}
      </div>
    </div>
  );
};
