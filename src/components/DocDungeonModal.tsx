import React, { useState } from 'react';
import {
  AlertTriangle,
  BookMarked,
  CheckCircle2,
  Coins,
  Crown,
  FileText,
  Flame,
  Loader2,
  Skull,
  Sparkles,
  Swords,
  X,
} from 'lucide-react';
import type { EncounterNode } from '../types/game';
import { apiUrl } from '../utils/apiConfig';
import {
  buildDocDungeonEncounter,
  buildFallbackDocDungeon,
  DOC_DUNGEON_MAX_LENGTH,
  DOC_DUNGEON_MIN_LENGTH,
  DOC_DUNGEON_REWARDS,
  DOC_DUNGEON_SAMPLES,
  type DocBossArchetype,
  type DocDungeonDifficulty,
  type DocDungeonKeyTerm,
  type DocDungeonResult,
} from '../utils/docDungeon';
import { playClick, playLevelUp } from '../utils/sfx8bit';

interface DocDungeonModalProps {
  onStartEncounter: (encounter: EncounterNode) => void;
  onSaveKeyTermsToLexicon: (
    terms: DocDungeonKeyTerm[],
    sourceTitleVi: string
  ) => number;
  onClose: () => void;
}

const ARCHETYPE_BADGE_VI: Record<DocBossArchetype, string> = {
  clockwork: '⚙️ Cổ Máy Cổ Ngữ',
  wraith: '👻 Bóng Ma Tri Thức',
  dragon_boss: '🐉 Hỏa Long Văn Bản',
  undead_knight: '🛡️ Kỵ Sĩ Cổ Thư',
  dummy_golem: '🗿 Golem Bản Thảo',
};

const DIFFICULTY_OPTIONS: readonly {
  id: DocDungeonDifficulty;
  label: string;
  desc: string;
}[] = [
  { id: 'A2-B1', label: 'A2–B1', desc: 'Cơ bản / TOEIC' },
  { id: 'B1-B2', label: 'B1–B2', desc: 'Trung cấp / Công việc' },
  { id: 'B2-C1', label: 'B2–C1', desc: 'Chuyên sâu / Học thuật' },
];

export const DocDungeonModal: React.FC<DocDungeonModalProps> = ({
  onStartEncounter,
  onSaveKeyTermsToLexicon,
  onClose,
}) => {
  const [sourceText, setSourceText] = useState('');
  const [customTitle, setCustomTitle] = useState('');
  const [difficulty, setDifficulty] = useState<DocDungeonDifficulty>('B1-B2');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [generated, setGenerated] = useState<DocDungeonResult | null>(null);
  const [savedTermsCount, setSavedTermsCount] = useState<number | null>(null);

  const trimmedLen = sourceText.trim().length;
  const isLengthValid =
    trimmedLen >= DOC_DUNGEON_MIN_LENGTH &&
    trimmedLen <= DOC_DUNGEON_MAX_LENGTH;

  const handleApplySample = (sampleId: 'api_cloud' | 'toeic_office' | 'ai_tech') => {
    const sample = DOC_DUNGEON_SAMPLES.find((s) => s.id === sampleId);
    if (!sample) return;
    playClick();
    setSourceText(sample.sourceText);
    setCustomTitle(sample.titleVi);
    setDifficulty(sample.difficulty);
    setErrorMsg(null);
    setGenerated(null);
    setSavedTermsCount(null);
  };

  const handleGenerate = async () => {
    const trimmed = sourceText.trim();
    if (trimmed.length < DOC_DUNGEON_MIN_LENGTH) {
      setErrorMsg(
        `Văn bản cần tối thiểu ${DOC_DUNGEON_MIN_LENGTH} ký tự để AI phân tích đầy đủ ngữ cảnh (hiện tại: ${trimmed.length}).`
      );
      return;
    }
    if (trimmed.length > DOC_DUNGEON_MAX_LENGTH) {
      setErrorMsg(
        `Văn bản vượt quá giới hạn ${DOC_DUNGEON_MAX_LENGTH} ký tự (hiện tại: ${trimmed.length}). Hãy cắt bớt đoạn dài nhé.`
      );
      return;
    }

    playClick();
    setLoading(true);
    setErrorMsg(null);
    setSavedTermsCount(null);

    try {
      const res = await fetch(apiUrl('/api/doc-dungeon/generate'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sourceText: trimmed,
          difficulty,
          customTitle: customTitle.trim() || undefined,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        if (res.status === 400 && typeof data?.error === 'string') {
          setErrorMsg(data.error);
          return;
        }
        const fallback = buildFallbackDocDungeon(
          trimmed,
          customTitle.trim() || undefined,
          difficulty
        );
        setGenerated(fallback);
        playLevelUp();
        return;
      }

      setGenerated(data as DocDungeonResult);
      playLevelUp();
    } catch {
      const fallback = buildFallbackDocDungeon(
        trimmed,
        customTitle.trim() || undefined,
        difficulty
      );
      setGenerated(fallback);
      playLevelUp();
    } finally {
      setLoading(false);
    }
  };

  const handleSaveAllTerms = () => {
    if (!generated || generated.keyTerms.length === 0) return;
    playClick();
    const saved = onSaveKeyTermsToLexicon(
      generated.keyTerms,
      generated.dungeonTitleVi
    );
    setSavedTermsCount(saved);
  };

  const handleEnterBattle = () => {
    if (!generated) return;
    playClick();
    const encounter = buildDocDungeonEncounter(generated, sourceText);
    onStartEncounter(encounter);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/80 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label="Hầm Ngục Tài Liệu Thật"
    >
      <div className="pixel-panel w-full max-w-4xl bg-[#121624] border-2 border-amber-400/80 shadow-[0_20px_50px_rgba(0,0,0,0.85)] max-h-[92vh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-4 sm:px-6 py-3.5 bg-[#1c2236] border-b-2 border-[#343e5c] flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 bg-amber-500/15 border-2 border-amber-400 flex items-center justify-center text-amber-300 shrink-0">
              <FileText className="w-5 h-5" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="font-pixel text-sm sm:text-base text-amber-300 truncate">
                  Hầm Ngục Tài Liệu Thật (Real-Doc Dungeon)
                </h2>
                <span className="px-2 py-0.5 text-[10px] font-mono-num font-bold bg-emerald-950/70 border border-emerald-400/60 text-emerald-300">
                  +{DOC_DUNGEON_REWARDS.gold}V · +{DOC_DUNGEON_REWARDS.runeShards} Mảnh · +{DOC_DUNGEON_REWARDS.passXp} Pass XP
                </span>
              </div>
              <p className="text-xs text-slate-300 truncate">
                Dán email, bài báo, tài liệu kỹ thuật hoặc đề TOEIC/IELTS để AI dựng Boss &amp; 6–8 câu hỏi thực chiến.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng Hầm Ngục Tài Liệu"
            className="pixel-btn p-2 bg-[#121624] hover:bg-[#262e47] border-[#43507a] text-slate-300 hover:text-white cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-4 sm:p-6 overflow-y-auto space-y-5">
          {/* Quick Samples */}
          <div className="space-y-2">
            <div className="text-xs font-bold text-sky-300 flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Mẫu thử nhanh 1 bấm:</span>
            </div>
            <div className="flex flex-wrap gap-2">
              {DOC_DUNGEON_SAMPLES.map((sample) => (
                <button
                  key={sample.id}
                  type="button"
                  onClick={() => handleApplySample(sample.id)}
                  className="pixel-btn px-3 py-1.5 bg-[#1c2236] hover:bg-[#262e47] border-[#43507a] hover:border-amber-400/70 text-xs font-semibold text-slate-200 cursor-pointer"
                >
                  {sample.labelVi} ({sample.difficulty})
                </button>
              ))}
            </div>
          </div>

          {/* Input Form */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-2 space-y-1.5">
              <label
                htmlFor="doc-dungeon-title"
                className="block text-xs font-semibold text-slate-300"
              >
                Tên Hầm Ngục (tùy chọn)
              </label>
              <input
                id="doc-dungeon-title"
                type="text"
                maxLength={100}
                value={customTitle}
                onChange={(e) => setCustomTitle(e.target.value)}
                placeholder="VD: Ôn Tài Liệu REST API · Hợp Đồng Q3..."
                className="w-full px-3 py-2 bg-[#1c2236] border-2 border-[#343e5c] focus:border-amber-400 outline-none text-xs sm:text-sm text-white placeholder:text-slate-500"
              />
            </div>

            <div className="space-y-1.5">
              <span className="block text-xs font-semibold text-slate-300">
                Cấp độ CEFR
              </span>
              <div className="grid grid-cols-3 gap-1.5">
                {DIFFICULTY_OPTIONS.map((opt) => {
                  const active = difficulty === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      title={opt.desc}
                      onClick={() => {
                        playClick();
                        setDifficulty(opt.id);
                      }}
                      className={`px-2 py-2 text-xs font-mono-num font-bold border-2 cursor-pointer transition-colors ${
                        active
                          ? 'bg-amber-500/20 border-amber-400 text-amber-200'
                          : 'bg-[#1c2236] border-[#343e5c] text-slate-300 hover:border-slate-400'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2 text-xs">
              <label
                htmlFor="doc-dungeon-source"
                className="font-semibold text-slate-200"
              >
                Nội dung tài liệu tiếng Anh (tối thiểu {DOC_DUNGEON_MIN_LENGTH} ký tự)
              </label>
              <span
                className={`font-mono-num font-bold ${
                  isLengthValid ? 'text-emerald-300' : 'text-amber-300'
                }`}
              >
                {trimmedLen} / {DOC_DUNGEON_MAX_LENGTH} ký tự
              </span>
            </div>
            <textarea
              id="doc-dungeon-source"
              rows={6}
              value={sourceText}
              onChange={(e) => setSourceText(e.target.value)}
              placeholder="Dán đoạn tài liệu tiếng Anh của bạn tại đây (email công việc, tài liệu kỹ thuật, tin tức, bài đọc TOEIC/IELTS)..."
              className="w-full p-3 bg-[#1c2236] border-2 border-[#343e5c] focus:border-amber-400 outline-none text-xs sm:text-sm text-slate-100 leading-relaxed placeholder:text-slate-500 resize-y"
            />
          </div>

          {errorMsg && (
            <div className="p-3 bg-rose-950/60 border border-rose-400/70 text-rose-200 text-xs sm:text-sm flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 text-rose-300 shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="text-[11px] text-slate-400">
              Thắng Boss thưởng ngay{' '}
              <span className="text-amber-300 font-bold">
                +{DOC_DUNGEON_REWARDS.gold} Vàng
              </span>
              ,{' '}
              <span className="text-sky-300 font-bold">
                +{DOC_DUNGEON_REWARDS.runeShards} Mảnh Cổ Ngữ
              </span>{' '}
              &amp;{' '}
              <span className="text-emerald-300 font-bold">
                +{DOC_DUNGEON_REWARDS.passXp} Pass XP
              </span>
              .
            </div>

            <button
              type="button"
              disabled={loading}
              onClick={handleGenerate}
              className="pixel-btn inline-flex items-center gap-2 px-4 py-2.5 bg-amber-500 hover:bg-amber-400 disabled:opacity-50 text-[#121624] text-xs sm:text-sm font-bold cursor-pointer"
            >
              {loading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Đang phân tích tài liệu...</span>
                </>
              ) : (
                <>
                  <Swords className="w-4 h-4" />
                  <span>⚔️ Dựng Hầm Ngục Boss</span>
                </>
              )}
            </button>
          </div>

          {/* Preview Result */}
          {generated && (
            <div className="space-y-4 pt-3 border-t-2 border-[#343e5c]">
              {/* Boss & Summary Card */}
              <div className="pixel-panel p-4 bg-[#1c2236] border-2 border-amber-400/75 space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-start gap-3">
                    <div className="w-12 h-12 bg-[#121624] border-2 border-rose-400/80 flex items-center justify-center text-rose-300 shrink-0">
                      <Skull className="w-6 h-6" aria-hidden="true" />
                    </div>
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="font-pixel text-sm sm:text-base text-amber-300">
                          {generated.dungeonTitleVi}
                        </h3>
                        <span className="px-2 py-0.5 text-[10px] font-mono-num font-bold bg-[#121624] border border-sky-400/60 text-sky-300">
                          {generated.difficulty}
                        </span>
                        {generated.fallback && (
                          <span className="px-2 py-0.5 text-[10px] font-bold bg-amber-950/70 border border-amber-400/60 text-amber-200">
                            Phân tích cục bộ
                          </span>
                        )}
                      </div>
                      <div className="flex flex-wrap items-center gap-2 text-xs text-rose-300 font-semibold">
                        <span>Boss: {generated.bossNameVi}</span>
                        <span className="text-slate-500">·</span>
                        <span className="text-slate-300">
                          {ARCHETYPE_BADGE_VI[generated.bossArchetype]}
                        </span>
                        <span className="text-slate-500">·</span>
                        <span className="text-emerald-300 font-mono-num">
                          {generated.questions.length} câu hỏi thực chiến
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono-num shrink-0">
                    <span className="inline-flex items-center gap-1 px-2 py-1 bg-[#121624] border border-amber-400/60 text-amber-300">
                      <Coins className="w-3.5 h-3.5" />+{DOC_DUNGEON_REWARDS.gold}
                    </span>
                    <span className="inline-flex items-center gap-1 px-2 py-1 bg-[#121624] border border-sky-400/60 text-sky-300">
                      <Sparkles className="w-3.5 h-3.5" />+{DOC_DUNGEON_REWARDS.runeShards}
                    </span>
                    <span className="inline-flex items-center gap-1 px-2 py-1 bg-[#121624] border border-emerald-400/60 text-emerald-300">
                      <Crown className="w-3.5 h-3.5" />+{DOC_DUNGEON_REWARDS.passXp} Pass
                    </span>
                  </div>
                </div>

                <p className="text-xs sm:text-sm text-slate-200 leading-relaxed bg-[#121624] border border-[#2c3654] p-3">
                  <strong className="text-amber-300">Tóm tắt nội dung: </strong>
                  {generated.summaryVi}
                </p>
              </div>

              {/* Extracted Key Terms */}
              <div className="pixel-panel p-4 bg-[#1c2236] border border-[#343e5c] space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="text-xs sm:text-sm font-bold text-sky-300 flex items-center gap-2">
                    <BookMarked className="w-4 h-4" />
                    <span>
                      Từ khóa trích xuất từ tài liệu ({generated.keyTerms.length})
                    </span>
                  </div>

                  <button
                    type="button"
                    disabled={
                      generated.keyTerms.length === 0 ||
                      savedTermsCount !== null
                    }
                    onClick={handleSaveAllTerms}
                    className={`pixel-btn inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold cursor-pointer ${
                      savedTermsCount !== null
                        ? 'bg-emerald-950/70 border-emerald-400 text-emerald-300'
                        : 'bg-sky-500 hover:bg-sky-400 text-[#121624]'
                    }`}
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>
                      {savedTermsCount !== null
                        ? `Đã lưu ${savedTermsCount} từ vào Từ Điển`
                        : 'Lưu Toàn Bộ Từ Khóa Vào Từ Điển'}
                    </span>
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {generated.keyTerms.map((term) => (
                    <div
                      key={term.word}
                      className="p-2.5 bg-[#121624] border border-[#2c3654] space-y-1"
                    >
                      <div className="flex flex-wrap items-baseline justify-between gap-2">
                        <span className="font-bold text-xs sm:text-sm text-amber-300">
                          {term.word}
                        </span>
                        {term.ipa && (
                          <span className="text-[11px] font-mono-num text-slate-400">
                            {term.ipa}
                          </span>
                        )}
                      </div>
                      <div className="text-xs text-emerald-300 font-medium">
                        {term.meaningVi}
                      </div>
                      <div className="text-[11px] text-slate-400 italic leading-snug">
                        &ldquo;{term.contextEn}&rdquo;
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Action Footer */}
              <div className="flex flex-wrap items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={onClose}
                  className="pixel-btn px-4 py-2.5 bg-[#1c2236] hover:bg-[#262e47] border-[#43507a] text-slate-200 text-xs sm:text-sm font-semibold cursor-pointer"
                >
                  Đóng
                </button>
                <button
                  type="button"
                  onClick={handleEnterBattle}
                  className="pixel-btn inline-flex items-center gap-2 px-5 py-2.5 bg-gradient-to-r from-rose-600 to-amber-500 hover:from-rose-500 hover:to-amber-400 text-white text-xs sm:text-sm font-bold cursor-pointer shadow-[0_0_20px_rgba(244,63,94,0.3)]"
                >
                  <Flame className="w-4 h-4" />
                  <span>🔥 Tiến Vào Đánh Boss</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
