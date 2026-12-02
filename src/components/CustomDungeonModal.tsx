import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  Compass,
  Loader2,
  Sparkles,
  Swords,
  Trash2,
  X,
} from 'lucide-react';
import type { ChapterId, EncounterNode, SpriteType } from '../types/game';

export interface StoredCustomDungeon {
  id: string;
  titleVi: string;
  topicEn: string;
  cefrLevel: string;
  createdAt: number;
  shareCode?: string;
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
  { label: 'Phỏng vấn IT Backend', topic: 'Software Engineer Backend Technical Interview', cefr: 'B1-B2' },
  { label: 'TOEIC Văn phòng', topic: 'TOEIC Office Communication, Emails and Deadlines', cefr: 'B1' },
  { label: 'Du lịch & Sân bay', topic: 'Airport Check-in, Hotel Booking and Travel Situations', cefr: 'A2' },
  { label: 'IELTS Học thuật', topic: 'IELTS Environment, Technology and Academic Vocabulary', cefr: 'B2' },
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

  const [topic, setTopic] = useState('');
  const [vocabText, setVocabText] = useState('');
  const [cefrLevel, setCefrLevel] = useState('B1');
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(DUNGEON_STORAGE_KEY, JSON.stringify(dungeons));
    } catch {
      // ignore
    }
  }, [dungeons]);

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    const vocabList = vocabText
      .split(/[\n,;]+/)
      .map((s) => s.trim())
      .filter(Boolean)
      .slice(0, 20);

    if (!topic.trim() && vocabList.length < 3) {
      setError('Hãy nhập chủ đề hoặc dán tối thiểu 3 từ vựng tiếng Anh (cách nhau bằng dấu phẩy hoặc xuống dòng).');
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

      setDungeons((prev) => [newDungeon, ...prev].slice(0, 10));
      setSelectedDungeonId(newDungeon.id);
      setTopic('');
      setVocabText('');
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Lỗi kết nối khi tạo Hầm Ngục AI.');
    } finally {
      setGenerating(false);
    }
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
              Hầm Ngục Tự Tạo AI (5 Ải + Boss)
            </h2>
            <p className="text-xs text-slate-400">
              Nhập chủ đề học tập hoặc dán danh sách từ vựng ôn thi — Gemini AI sẽ đẻ ra ngay một hầm ngục 5 ải trọn vẹn 4 kỹ năng.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Left: Creator Form */}
          <form
            onSubmit={handleGenerate}
            className="lg:col-span-5 bg-[#121624] border border-[#343e5c] p-4 space-y-3.5"
          >
            <div className="text-xs font-semibold text-amber-300 flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5" />
              <span>Tạo Hầm Ngục Mới</span>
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
                Hoặc dán danh sách từ vựng cần ôn (tối đa 20 từ)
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

            {error && (
              <div className="p-2.5 bg-rose-950/60 border border-rose-500/60 text-rose-200 text-xs flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={generating}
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

          {/* Right: Saved Dungeons & Stage Picker */}
          <div className="lg:col-span-7 space-y-4">
            {dungeons.length === 0 ? (
              <div className="p-8 bg-[#121624] border border-[#343e5c] text-center space-y-2">
                <BookOpen className="w-8 h-8 text-slate-500 mx-auto" />
                <div className="text-sm font-semibold text-slate-300">
                  Chưa có Hầm Ngục Tự Tạo nào
                </div>
                <p className="text-xs text-slate-500">
                  Chọn 1 chủ đề gợi ý bên trái hoặc dán danh sách từ vựng thi cử của bạn để bắt đầu.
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
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#2c3654] pb-2.5">
                      <div>
                        <div className="font-pixel text-sm text-amber-300">
                          {activeDungeon.titleVi}
                        </div>
                        <div className="text-xs text-slate-400">
                          {activeDungeon.topicEn} · {activeDungeon.cefrLevel}
                        </div>
                      </div>
                      <span className="text-xs font-mono-num text-emerald-400">
                        {
                          activeDungeon.encounters.filter((e) =>
                            clearedStageIds.includes(e.id)
                          ).length
                        }
                        /{activeDungeon.encounters.length} ải hoàn thành
                      </span>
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
                                HP {enc.maxHp} · ATK {enc.atk} · +{enc.rewardXp} EXP · +{enc.rewardGold}V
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