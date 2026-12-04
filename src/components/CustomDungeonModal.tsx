import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  Camera,
  Check,
  CheckCircle2,
  Compass,
  Copy,
  Download,
  Globe,
  Loader2,
  Share2,
  Sparkles,
  Swords,
  Trash2,
  X,
} from 'lucide-react';
import type { ChapterId, EncounterNode, SpriteType } from '../types/game';
import {
  fetchRecentWorkshopDungeons,
  fetchWorkshopDungeonByCode,
  getSavedPlayerName,
  publishDungeonToWorkshop,
  type WorkshopDungeonRecord,
} from '../utils/community';

export interface StoredCustomDungeon {
  id: string;
  titleVi: string;
  topicEn: string;
  cefrLevel: string;
  createdAt: number;
  shareCode?: string;
  authorName?: string;
  encounters: EncounterNode[];
}

interface CustomDungeonModalProps {
  clearedStageIds: string[];
  onStartEncounter: (encounter: EncounterNode) => void;
  onClose: () => void;
}

const DUNGEON_STORAGE_KEY = 'lexiquest_custom_dungeons_v1';

const STAGE_SPRITES: SpriteType[] = [
  'slime',
  'goblin',
  'clock_owl',
  'ink_knight',
  'obsidian_dragon',
];

const TOPIC_PRESETS = [
  {
    label: 'Phỏng vấn IT Backend',
    topic: 'Software Engineer Backend Technical Interview',
    cefr: 'B1-B2',
  },
  {
    label: 'TOEIC Văn phòng',
    topic: 'TOEIC Office Communication, Emails and Deadlines',
    cefr: 'B1',
  },
  {
    label: 'Du lịch & Sân bay',
    topic: 'Airport Check-in, Hotel Booking and Travel Situations',
    cefr: 'A2',
  },
  {
    label: 'IELTS Học thuật',
    topic: 'IELTS Environment, Technology and Academic Vocabulary',
    cefr: 'B2',
  },
];

function mapCefrToChapter(cefr: string): ChapterId {
  if (cefr.includes('B2')) return 'citadel';
  if (cefr.includes('B1')) return 'clockwork';
  return 'meadow';
}

function loadSavedDungeons(): StoredCustomDungeon[] {
  try {
    const raw = localStorage.getItem(DUNGEON_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

// Nén ảnh chụp điện thoại/máy tính xuống tối đa 1400px JPEG để gửi lên AI siêu nhanh
function compressImageToJpegBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Không thể đọc file ảnh.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('File ảnh bị lỗi hoặc không được hỗ trợ.'));
      img.onload = () => {
        const maxSide = 1400;
        let { width, height } = img;
        if (width > maxSide || height > maxSide) {
          const ratio = Math.min(maxSide / width, maxSide / height);
          width = Math.round(width * ratio);
          height = Math.round(height * ratio);
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Trình duyệt không hỗ trợ xử lý ảnh.'));
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL('image/jpeg', 0.82));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

export const CustomDungeonModal: React.FC<CustomDungeonModalProps> = ({
  clearedStageIds,
  onStartEncounter,
  onClose,
}) => {
  const [dungeons, setDungeons] = useState<StoredCustomDungeon[]>(() =>
    loadSavedDungeons()
  );
  const [selectedDungeonId, setSelectedDungeonId] = useState<string | null>(
    () => loadSavedDungeons()[0]?.id ?? null
  );

  const [leftTab, setLeftTab] = useState<'create' | 'workshop'>('create');
  const [topic, setTopic] = useState('');
  const [vocabText, setVocabText] = useState('');
  const [cefrLevel, setCefrLevel] = useState('B1');
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Snap-to-Dungeon state
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [scanningImage, setScanningImage] = useState(false);
  const [scanPreviewUrl, setScanPreviewUrl] = useState<string | null>(null);

  // Workshop state
  const [importCode, setImportCode] = useState('');
  const [workshopLoading, setWorkshopLoading] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [workshopNotice, setWorkshopNotice] = useState<string | null>(null);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);
  const [communityList, setCommunityList] = useState<WorkshopDungeonRecord[]>([]);

  useEffect(() => {
    try {
      localStorage.setItem(DUNGEON_STORAGE_KEY, JSON.stringify(dungeons));
    } catch {
      // ignore
    }
  }, [dungeons]);

  useEffect(() => {
    if (leftTab === 'workshop') {
      fetchRecentWorkshopDungeons().then(setCommunityList);
    }
  }, [leftTab]);

  const handleScanImageFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    e.target.value = '';

    setScanningImage(true);
    setError(null);
    setWorkshopNotice(null);

    try {
      const dataUrl = await compressImageToJpegBase64(file);
      setScanPreviewUrl(dataUrl);

      const res = await fetch('/api/ai/scan-vocab-image', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          imageBase64: dataUrl,
          mimeType: 'image/jpeg',
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Không thể quét ảnh tài liệu.');
      }

      if (data.suggestedTopic) setTopic(data.suggestedTopic);
      if (data.cefrLevel) setCefrLevel(data.cefrLevel);
      if (Array.isArray(data.vocabList) && data.vocabList.length > 0) {
        setVocabText(data.vocabList.join(', '));
      }
      setWorkshopNotice(
        data.noteVi ||
          `Đã quét được ${data.vocabList?.length ?? 0} từ vựng! Kiểm tra lại rồi bấm "Khởi tạo Hầm Ngục 5 Ải".`
      );
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Lỗi quét ảnh bằng Gemini AI.');
    } finally {
      setScanningImage(false);
    }
  };

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    const vocabList = vocabText
      .split(/[\n,;]+/)
      .map((s) => s.trim())
      .filter(Boolean)
      .slice(0, 20);

    if (!topic.trim() && vocabList.length < 3) {
      setError(
        'Hãy nhập chủ đề, quét ảnh tài liệu, hoặc dán tối thiểu 3 từ vựng tiếng Anh.'
      );
      return;
    }

    setGenerating(true);
    setError(null);

    try {
      const res = await fetch('/api/ai/custom-dungeon', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          topic: topic.trim(),
          vocabList,
          cefrLevel,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Không thể tạo Hầm Ngục AI.');
      }

      const dungeonId = `cd_${Date.now()}`;
      const chapterId = mapCefrToChapter(cefrLevel);

      const encounters: EncounterNode[] = (data.stages ?? []).map(
        (stage: any, idx: number) => {
          const stageNum = idx + 1;
          const isBoss = stageNum === data.stages.length;
          const baseId = `custom_dungeon_${dungeonId}_s${stageNum}`;
          return {
            id: baseId,
            chapterId,
            stageNumber: stageNum,
            nameVi: stage.monsterNameVi || `Quái Vật Ải ${stageNum}`,
            subtitleEn: `${data.titleVi} · ${stage.monsterSubtitle || `Stage ${stageNum}`}`,
            kind: isBoss ? 'boss' : stageNum === 4 ? 'elite' : 'normal',
            sprite: STAGE_SPRITES[idx % STAGE_SPRITES.length],
            cefrLevel: data.cefrLevel || cefrLevel,
            maxHp: isBoss ? 175 : 95 + idx * 18,
            atk: isBoss ? 22 : 12 + idx * 2,
            recommendedLevel: Math.max(1, stageNum),
            rewardXp: isBoss ? 90 : 40 + idx * 10,
            rewardGold: isBoss ? 75 : 30 + idx * 8,
            rewardShards: isBoss ? 3 : 1,
            lootPoolIds: [],
            isRepeatable: true,
            isAiGenerated: true,
            parryTimeSec: isBoss ? 12 : 15,
            dodgeTimeSec: isBoss ? 8 : 10,
            normalPool: [
              {
                id: `${baseId}_nr`,
                skill: 'reading',
                ...stage.normalReading,
                exampleEn: stage.normalReading?.passage || '',
              },
              {
                id: `${baseId}_nl`,
                skill: 'listening',
                voiceName: stageNum % 2 === 0 ? 'Puck' : 'Kore',
                ...stage.normalListening,
                exampleEn: stage.normalListening?.audioText || '',
              },
            ],
            heavyPool: [
              {
                id: `${baseId}_hw`,
                skill: 'writing',
                ...stage.heavyWriting,
                exampleEn: stage.heavyWriting?.sampleAnswer || '',
              },
            ],
            parryPool: [
              {
                id: `${baseId}_pr`,
                skill: 'reading',
                ...stage.parryChallenge,
                exampleEn: stage.parryChallenge?.passage || '',
              },
            ],
            dodgePool: [
              {
                id: `${baseId}_dg`,
                skill: 'reading',
                ...stage.dodgeChallenge,
                exampleEn: stage.dodgeChallenge?.passage || '',
              },
            ],
          };
        }
      );

      const newDungeon: StoredCustomDungeon = {
        id: dungeonId,
        titleVi: data.titleVi || topic.trim() || 'Hầm Ngục Tự Tạo',
        topicEn: data.topicEn || topic.trim(),
        cefrLevel: data.cefrLevel || cefrLevel,
        createdAt: Date.now(),
        encounters,
      };

      setDungeons((prev) => [newDungeon, ...prev].slice(0, 12));
      setSelectedDungeonId(newDungeon.id);
      setTopic('');
      setVocabText('');
      setScanPreviewUrl(null);
    } catch (err: unknown) {
      setError(
        err instanceof Error ? err.message : 'Lỗi kết nối khi tạo Hầm Ngục AI.'
      );
    } finally {
      setGenerating(false);
    }
  };

  const handlePublishWorkshop = async (dungeon: StoredCustomDungeon) => {
    setPublishing(true);
    setWorkshopNotice(null);
    setError(null);

    const res = await publishDungeonToWorkshop({
      titleVi: dungeon.titleVi,
      topicEn: dungeon.topicEn,
      cefrLevel: dungeon.cefrLevel,
      authorName: getSavedPlayerName() || 'Hiệp Sĩ Lexi',
      encounters: dungeon.encounters,
    });

    if (res.ok && res.code) {
      setDungeons((prev) =>
        prev.map((d) =>
          d.id === dungeon.id ? { ...d, shareCode: res.code } : d
        )
      );
      setWorkshopNotice(res.message);
    } else {
      setError(res.message);
    }
    setPublishing(false);
  };

  const importWorkshopRecord = (rec: WorkshopDungeonRecord) => {
    const existing = dungeons.find((d) => d.shareCode === rec.share_code);
    if (existing) {
      setSelectedDungeonId(existing.id);
      setWorkshopNotice(
        `Hầm Ngục mã ${rec.share_code} đã có sẵn trong danh sách của bạn.`
      );
      return;
    }

    const imported: StoredCustomDungeon = {
      id: `ws_${rec.share_code}_${Date.now()}`,
      titleVi: rec.title_vi,
      topicEn: rec.topic_en,
      cefrLevel: rec.cefr_level,
      createdAt: Date.now(),
      shareCode: rec.share_code,
      authorName: rec.author_name,
      encounters: rec.encounters_json,
    };

    setDungeons((prev) => [imported, ...prev].slice(0, 12));
    setSelectedDungeonId(imported.id);
    setWorkshopNotice(`Đã nhập thành công "${rec.title_vi}" (Mã ${rec.share_code})!`);
  };

  const handleImportByCode = async (e: React.FormEvent) => {
    e.preventDefault();
    setWorkshopLoading(true);
    setError(null);
    setWorkshopNotice(null);

    const res = await fetchWorkshopDungeonByCode(importCode);
    if (res.ok && res.record) {
      importWorkshopRecord(res.record);
      setImportCode('');
    } else {
      setError(res.message);
    }
    setWorkshopLoading(false);
  };

  const handleCopyCode = (code: string) => {
    navigator.clipboard?.writeText(code).catch(() => {});
    setCopiedCode(code);
    setTimeout(() => setCopiedCode(null), 1800);
  };

  const handleDeleteDungeon = (id: string) => {
    setDungeons((prev) => {
      const next = prev.filter((d) => d.id !== id);
      if (selectedDungeonId === id) {
        setSelectedDungeonId(next[0]?.id ?? null);
      }
      return next;
    });
  };

  const activeDungeon =
    dungeons.find((d) => d.id === selectedDungeonId) ?? dungeons[0] ?? null;

  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="pixel-panel w-full max-w-4xl max-h-[92vh] overflow-y-auto p-6 space-y-5 relative bg-[#181e30]">
        <button
          type="button"
          onClick={onClose}
          aria-label="Đóng"
          className="absolute top-4 right-4 text-slate-400 hover:text-white cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="flex items-center gap-3 pr-6">
          <Compass className="w-6 h-6 text-emerald-400 shrink-0" />
          <div>
            <h2 className="font-pixel text-base sm:text-lg text-white">
              Hầm Ngục Tự Tạo AI · Quét Ảnh & Workshop
            </h2>
            <p className="text-xs text-slate-400">
              Chụp ảnh tài liệu ôn thi, nhập chủ đề tạo 5 ải bằng AI, hoặc nhập mã 6 ký tự từ bạn bè.
            </p>
          </div>
        </div>

        {workshopNotice && (
          <div className="p-2.5 bg-emerald-950/60 border border-emerald-500/60 text-emerald-200 text-xs font-semibold">
            {workshopNotice}
          </div>
        )}

        {error && (
          <div className="p-2.5 bg-rose-950/60 border border-rose-500/60 text-rose-200 text-xs flex items-start gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Left Panel: Switch between Create AI (with Snap-to-Dungeon) & Workshop */}
          <div className="lg:col-span-5 bg-[#121624] border border-[#343e5c] p-4 space-y-4">
            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={() => {
                  setLeftTab('create');
                  setError(null);
                }}
                className={`py-2 text-xs font-bold border flex items-center justify-center gap-1.5 cursor-pointer ${
                  leftTab === 'create'
                    ? 'bg-emerald-500 border-emerald-400 text-[#121624]'
                    : 'bg-[#181e30] border-[#343e5c] text-slate-300 hover:text-white'
                }`}
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>Tạo AI / Quét Ảnh</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setLeftTab('workshop');
                  setError(null);
                }}
                className={`py-2 text-xs font-bold border flex items-center justify-center gap-1.5 cursor-pointer ${
                  leftTab === 'workshop'
                    ? 'bg-sky-500 border-sky-400 text-[#121624]'
                    : 'bg-[#181e30] border-[#343e5c] text-slate-300 hover:text-white'
                }`}
              >
                <Globe className="w-3.5 h-3.5" />
                <span>Workshop Mã 6 ký tự</span>
              </button>
            </div>

            {leftTab === 'create' ? (
              <form onSubmit={handleGenerate} className="space-y-3.5">
                {/* Snap-to-Dungeon Image Upload */}
                <div className="p-3 bg-[#181e30] border border-dashed border-amber-400/60 space-y-2">
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    onChange={handleScanImageFile}
                    className="hidden"
                  />
                  <div className="flex items-center justify-between gap-2">
                    <div className="text-xs font-semibold text-amber-300 flex items-center gap-1.5">
                      <Camera className="w-4 h-4 shrink-0" />
                      <span>Quét ảnh vở / slide bài giảng</span>
                    </div>
                    <button
                      type="button"
                      disabled={scanningImage || generating}
                      onClick={() => fileInputRef.current?.click()}
                      className="pixel-btn px-2.5 py-1.5 bg-amber-500 hover:bg-amber-400 text-[#121624] text-[11px] font-bold cursor-pointer disabled:opacity-50"
                    >
                      {scanningImage ? 'Đang quét...' : 'Chọn / Chụp ảnh'}
                    </button>
                  </div>

                  {scanningImage ? (
                    <div className="flex items-center gap-2 text-[11px] text-amber-200">
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      <span>Gemini Vision đang trích xuất từ vựng tiếng Anh từ ảnh...</span>
                    </div>
                  ) : scanPreviewUrl ? (
                    <div className="flex items-center gap-2.5 pt-1">
                      <img
                        src={scanPreviewUrl}
                        alt="Ảnh tài liệu vừa quét"
                        className="w-12 h-12 object-cover border border-amber-400/50 shrink-0"
                      />
                      <span className="text-[11px] text-slate-300">
                        Đã điền từ vựng từ ảnh vào ô bên dưới. Bạn có thể chỉnh sửa thêm trước khi tạo ải.
                      </span>
                    </div>
                  ) : (
                    <p className="text-[11px] text-slate-400">
                      Tải ảnh chụp bảng từ vựng, trang sách hoặc slide tiếng Anh để AI tự nhặt từ tạo màn chơi.
                    </p>
                  )}
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {TOPIC_PRESETS.map((p) => (
                    <button
                      key={p.label}
                      type="button"
                      onClick={() => {
                        setTopic(p.topic);
                        setCefrLevel(p.cefr);
                      }}
                      className="px-2 py-1 text-[11px] bg-[#1c2236] hover:bg-[#27304d] border border-[#343e5c] text-slate-300 cursor-pointer"
                    >
                      {p.label}
                    </button>
                  ))}
                </div>

                <div className="space-y-1">
                  <label className="block text-xs text-slate-300 font-semibold">
                    Chủ đề / Mục tiêu học
                  </label>
                  <input
                    type="text"
                    value={topic}
                    onChange={(e) => setTopic(e.target.value)}
                    placeholder="VD: Phỏng vấn IT, 600 từ TOEIC, Giao tiếp du lịch..."
                    className="w-full bg-[#181e30] border border-[#343e5c] focus:border-emerald-400 focus:outline-none px-3 py-2 text-sm text-white placeholder:text-slate-500"
                  />
                </div>

                <div className="space-y-1">
                  <label className="block text-xs text-slate-300 font-semibold">
                    Danh sách từ vựng cần ôn (tự điền từ ảnh hoặc dán tay)
                  </label>
                  <textarea
                    rows={3}
                    value={vocabText}
                    onChange={(e) => setVocabText(e.target.value)}
                    placeholder="deadline, negotiate, deploy, scalable, troubleshoot..."
                    className="w-full bg-[#181e30] border border-[#343e5c] focus:border-emerald-400 focus:outline-none px-3 py-2 text-xs sm:text-sm text-white placeholder:text-slate-500"
                  />
                </div>

                <div className="space-y-1">
                  <label className="block text-xs text-slate-300 font-semibold">
                    Trình độ CEFR
                  </label>
                  <div className="grid grid-cols-4 gap-1.5">
                    {['A1-A2', 'B1', 'B1-B2', 'B2'].map((lv) => (
                      <button
                        key={lv}
                        type="button"
                        onClick={() => setCefrLevel(lv)}
                        className={`py-1.5 text-xs font-mono-num font-bold border cursor-pointer ${
                          cefrLevel === lv
                            ? 'bg-emerald-500 border-emerald-400 text-[#121624]'
                            : 'bg-[#181e30] border-[#343e5c] text-slate-300 hover:text-white'
                        }`}
                      >
                        {lv}
                      </button>
                    ))}
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={generating || scanningImage}
                  className="pixel-btn w-full py-2.5 bg-emerald-500 hover:bg-emerald-400 text-[#121624] text-sm font-bold flex items-center justify-center gap-2 cursor-pointer disabled:opacity-55"
                >
                  {generating ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>AI đang xây 5 ải (10–20s)...</span>
                    </>
                  ) : (
                    <>
                      <Sparkles className="w-4 h-4" />
                      <span>Khởi tạo Hầm Ngục 5 Ải</span>
                    </>
                  )}
                </button>
              </form>
            ) : (
              <div className="space-y-4">
                <form onSubmit={handleImportByCode} className="space-y-2">
                  <label className="block text-xs text-slate-300 font-semibold">
                    Nhập mã chia sẻ Workshop (6 ký tự)
                  </label>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      maxLength={6}
                      value={importCode}
                      onChange={(e) => setImportCode(e.target.value.toUpperCase())}
                      placeholder="VD: LQ7X9A"
                      className="flex-1 bg-[#181e30] border border-[#343e5c] focus:border-sky-400 focus:outline-none px-3 py-2 text-sm font-mono-num uppercase tracking-widest text-white placeholder:text-slate-500"
                    />
                    <button
                      type="submit"
                      disabled={workshopLoading || importCode.trim().length !== 6}
                      className="pixel-btn inline-flex items-center gap-1.5 px-3.5 py-2 bg-sky-500 hover:bg-sky-400 text-[#121624] text-xs font-bold cursor-pointer disabled:opacity-45"
                    >
                      {workshopLoading ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Download className="w-3.5 h-3.5" />
                      )}
                      <span>Tải về</span>
                    </button>
                  </div>
                </form>

                <div className="space-y-2 border-t border-[#2c3654] pt-3">
                  <div className="text-xs font-semibold text-amber-300">
                    Hầm Ngục Cộng Đồng mới chia sẻ
                  </div>
                  {communityList.length === 0 ? (
                    <p className="text-xs text-slate-500">
                      Chưa có hầm ngục nào trên Workshop. Hãy tạo 1 hầm ngục rồi bấm &ldquo;Chia sẻ Workshop&rdquo;!
                    </p>
                  ) : (
                    <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
                      {communityList.map((rec) => (
                        <div
                          key={rec.share_code}
                          className="p-2.5 bg-[#181e30] border border-[#343e5c] flex items-center justify-between gap-2"
                        >
                          <div className="min-w-0">
                            <div className="text-xs font-semibold text-white truncate">
                              {rec.title_vi}
                            </div>
                            <div className="text-[11px] font-mono-num text-slate-400">
                              Mã{' '}
                              <span className="text-sky-300 font-bold">
                                {rec.share_code}
                              </span>{' '}
                              · {rec.cefr_level} · {rec.play_count} lượt
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => importWorkshopRecord(rec)}
                            className="pixel-btn px-2.5 py-1.5 bg-[#262e47] hover:bg-[#323d5e] border-[#4b5b87] text-sky-200 text-[11px] font-bold shrink-0 cursor-pointer"
                          >
                            Nhập
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Right Panel: Saved Dungeons & Stage Picker */}
          <div className="lg:col-span-7 space-y-4">
            {dungeons.length === 0 ? (
              <div className="p-8 bg-[#121624] border border-[#343e5c] text-center space-y-2">
                <BookOpen className="w-8 h-8 text-slate-500 mx-auto" />
                <div className="text-sm font-semibold text-slate-300">
                  Chưa có Hầm Ngục Tự Tạo nào
                </div>
                <p className="text-xs text-slate-500">
                  Quét ảnh vở học hoặc chọn 1 chủ đề bên trái để AI tạo 5 ải ngay lập tức.
                </p>
              </div>
            ) : (
              <>
                <div className="flex flex-wrap gap-2">
                  {dungeons.map((d) => {
                    const clearedCount = d.encounters.filter((e) =>
                      clearedStageIds.includes(e.id)
                    ).length;
                    const isActive = activeDungeon?.id === d.id;
                    return (
                      <div
                        key={d.id}
                        className={`flex items-center gap-1.5 px-3 py-1.5 border text-xs ${
                          isActive
                            ? 'bg-emerald-950/60 border-emerald-400 text-emerald-200'
                            : 'bg-[#121624] border-[#343e5c] text-slate-300'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => setSelectedDungeonId(d.id)}
                          className="font-semibold cursor-pointer"
                        >
                          {d.titleVi} ({clearedCount}/{d.encounters.length})
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteDungeon(d.id)}
                          title="Xóa hầm ngục này"
                          className="text-slate-500 hover:text-rose-400 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    );
                  })}
                </div>

                {activeDungeon && (
                  <div className="bg-[#121624] border border-[#343e5c] p-4 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#2c3654] pb-3">
                      <div className="min-w-0">
                        <div className="font-pixel text-sm text-amber-300">
                          {activeDungeon.titleVi}
                        </div>
                        <div className="text-xs text-slate-400">
                          {activeDungeon.topicEn} · {activeDungeon.cefrLevel}
                          {activeDungeon.authorName &&
                            ` · Tác giả: ${activeDungeon.authorName}`}
                        </div>
                      </div>

                      {activeDungeon.shareCode ? (
                        <button
                          type="button"
                          onClick={() => handleCopyCode(activeDungeon.shareCode!)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-sky-950/60 border border-sky-400/70 text-sky-200 text-xs font-mono-num font-bold cursor-pointer"
                          title="Bấm để sao chép mã 6 ký tự"
                        >
                          {copiedCode === activeDungeon.shareCode ? (
                            <Check className="w-3.5 h-3.5 text-emerald-400" />
                          ) : (
                            <Copy className="w-3.5 h-3.5" />
                          )}
                          <span>Mã: {activeDungeon.shareCode}</span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          disabled={publishing}
                          onClick={() => handlePublishWorkshop(activeDungeon)}
                          className="pixel-btn inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#262e47] hover:bg-[#323d5e] border-[#4b5b87] text-sky-300 text-xs font-bold cursor-pointer disabled:opacity-50"
                        >
                          {publishing ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <Share2 className="w-3.5 h-3.5" />
                          )}
                          <span>Chia sẻ Workshop</span>
                        </button>
                      )}
                    </div>

                    <div className="space-y-2.5">
                      {activeDungeon.encounters.map((enc) => {
                        const isCleared = clearedStageIds.includes(enc.id);
                        const isBoss = enc.kind === 'boss';
                        return (
                          <div
                            key={enc.id}
                            className={`p-3 bg-[#181e30] border flex flex-wrap items-center justify-between gap-3 ${
                              isBoss
                                ? 'border-rose-500/60'
                                : isCleared
                                  ? 'border-emerald-500/50'
                                  : 'border-[#343e5c]'
                            }`}
                          >
                            <div className="space-y-0.5 min-w-0">
                              <div className="flex items-center gap-2 text-xs">
                                <span
                                  className={`font-mono-num font-bold ${
                                    isBoss ? 'text-rose-400' : 'text-amber-300'
                                  }`}
                                >
                                  {isBoss ? 'BOSS ẢI 5' : `ẢI ${enc.stageNumber}`}
                                </span>
                                {isCleared && (
                                  <span className="inline-flex items-center gap-1 text-emerald-400 font-semibold">
                                    <CheckCircle2 className="w-3.5 h-3.5" />
                                    Đã vượt
                                  </span>
                                )}
                              </div>
                              <div className="font-semibold text-sm text-white truncate">
                                {enc.nameVi}
                              </div>
                              <div className="text-[11px] font-mono-num text-slate-400">
                                HP {enc.maxHp} · ATK {enc.atk} · +{enc.rewardXp} EXP · +
                                {enc.rewardGold}V
                              </div>
                            </div>

                            <button
                              type="button"
                              onClick={() => {
                                onStartEncounter(enc);
                                onClose();
                              }}
                              className={`pixel-btn inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold cursor-pointer ${
                                isBoss
                                  ? 'bg-rose-500 hover:bg-rose-400 text-white'
                                  : 'bg-amber-500 hover:bg-amber-400 text-[#121624]'
                              }`}
                            >
                              <Swords className="w-3.5 h-3.5" />
                              <span>{isCleared ? 'Đánh lại' : 'Khiêu chiến'}</span>
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};