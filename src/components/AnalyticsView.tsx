import React, { useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  Flame,
  Ghost,
  Headphones,
  Lightbulb,
  Loader2,
  PenTool,
  RotateCcw,
  ShieldAlert,
  Stethoscope,
  Wind,
  XCircle,
} from 'lucide-react';
import { ENCOUNTERS } from '../data/gameData';
import type { HeroSaveState } from '../types/game';
import { apiUrl } from '../utils/apiConfig';

interface AnalyticsViewProps {
  hero: HeroSaveState;
  onHuntShadowMimic: () => void;
  onResetSave: () => void;
}

interface GrammarPattern {
  titleVi: string;
  explanationVi: string;
  exampleBad: string;
  exampleGood: string;
}

interface GrammarDrill {
  promptVi: string;
  buggySentence: string;
  options: string[];
  correctIndex: number;
  explanationVi: string;
}

interface GrammarDoctorReport {
  summaryVi: string;
  strengthsVi: string;
  patterns: GrammarPattern[];
  drills: GrammarDrill[];
  generatedAt: number;
}

const DOCTOR_STORAGE_KEY = 'lexiquest_grammar_doctor_v1';

function loadSavedReport(): GrammarDoctorReport | null {
  try {
    const raw = localStorage.getItem(DOCTOR_STORAGE_KEY);
    return raw ? (JSON.parse(raw) as GrammarDoctorReport) : null;
  } catch {
    return null;
  }
}

export const AnalyticsView: React.FC<AnalyticsViewProps> = ({
  hero,
  onHuntShadowMimic,
  onResetSave,
}) => {
  const { telemetry } = hero;

  const [doctorReport, setDoctorReport] = useState<GrammarDoctorReport | null>(
    () => loadSavedReport()
  );
  const [doctorLoading, setDoctorLoading] = useState(false);
  const [doctorError, setDoctorError] = useState<string | null>(null);
  const [drillAnswers, setDrillAnswers] = useState<Record<number, number>>({});

  const listenPct =
    telemetry.listening.total > 0
      ? Math.round((telemetry.listening.correct / telemetry.listening.total) * 100)
      : 0;
  const readPct =
    telemetry.reading.total > 0
      ? Math.round((telemetry.reading.correct / telemetry.reading.total) * 100)
      : 0;
  const writePct =
    telemetry.writing.total > 0
      ? Math.round((telemetry.writing.correct / telemetry.writing.total) * 100)
      : 0;
  const avgWriteScore =
    telemetry.writing.total > 0
      ? Math.round(telemetry.writing.totalScore / telemetry.writing.total)
      : 0;

  const parryPct =
    telemetry.parryTotal > 0
      ? Math.round((telemetry.parrySuccess / telemetry.parryTotal) * 100)
      : 0;
  const dodgePct =
    telemetry.dodgeTotal > 0
      ? Math.round((telemetry.dodgeSuccess / telemetry.dodgeTotal) * 100)
      : 0;

  const totalAttempts =
    telemetry.listening.total + telemetry.reading.total + telemetry.writing.total;
  const totalCorrect =
    telemetry.listening.correct + telemetry.reading.correct + telemetry.writing.correct;
  const overallAcc =
    totalAttempts > 0 ? Math.round((totalCorrect / totalAttempts) * 100) : 0;

  const weakWords = Object.values(hero.lexicon)
    .filter((e) => e.wrongCount > 0)
    .sort((a, b) => b.wrongCount - a.wrongCount)
    .slice(0, 10)
    .map((e) => e.word);

  const canRunDoctor =
    telemetry.writingHistory.length > 0 ||
    weakWords.length > 0 ||
    hero.cursedQueue.length > 0;

  const handleRunGrammarDoctor = async () => {
    setDoctorLoading(true);
    setDoctorError(null);
    setDrillAnswers({});

    try {
      const mergedWeak = Array.from(
        new Set([...weakWords, ...hero.cursedQueue.map((c) => c.word)])
      ).slice(0, 12);

      const res = await fetch(apiUrl('/api/ai/grammar-doctor'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          writingHistory: telemetry.writingHistory.slice(0, 10),
          weakWords: mergedWeak,
          skillSummary: {
            listeningPct: listenPct,
            readingPct: readPct,
            writingAvgScore: avgWriteScore,
          },
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Không thể chạy Bác Sĩ Ngữ Pháp.');
      }

      const report: GrammarDoctorReport = {
        summaryVi: data.summaryVi,
        strengthsVi: data.strengthsVi,
        patterns: data.patterns ?? [],
        drills: data.drills ?? [],
        generatedAt: Date.now(),
      };
      setDoctorReport(report);
      localStorage.setItem(DOCTOR_STORAGE_KEY, JSON.stringify(report));
    } catch (err: unknown) {
      setDoctorError(
        err instanceof Error ? err.message : 'Lỗi kết nối Bác Sĩ Ngữ Pháp AI.'
      );
    } finally {
      setDoctorLoading(false);
    }
  };

  const skillRows = [
    {
      label: 'Kỹ năng Nghe (Listening)',
      pct: listenPct,
      correct: telemetry.listening.correct,
      total: telemetry.listening.total,
      barColor: 'bg-sky-400',
      textColor: 'text-sky-400',
      icon: <Headphones className="w-4 h-4 shrink-0" />,
      advice:
        telemetry.listening.total === 0
          ? 'Chưa có lượt Nghe nào — hãy thử trận Slime Âm Tiết!'
          : listenPct < 70
            ? 'Gợi ý: Trang bị Mũ Trùm Lữ Hành hoặc Kính Tinh Thính để bật Nghe chậm 0.75x miễn phí.'
            : 'Phản xạ nghe ngữ cảnh rất tốt!',
    },
    {
      label: 'Kỹ năng Đọc (Reading)',
      pct: readPct,
      correct: telemetry.reading.correct,
      total: telemetry.reading.total,
      barColor: 'bg-emerald-400',
      textColor: 'text-emerald-400',
      icon: <BookOpen className="w-4 h-4 shrink-0" />,
      advice:
        telemetry.reading.total === 0
          ? 'Chưa có lượt Đọc nào — hãy bắt đầu từ Chương 1!'
          : readPct < 70
            ? 'Gợi ý: Farm Áo Choàng Soi Ngữ Cảnh để kích hoạt nút tô sáng manh mối.'
            : 'Khả năng đọc hiểu ngữ cảnh và cấu trúc ngữ pháp rất vững.',
    },
    {
      label: 'Kỹ năng Viết (Writing · Trọng Kích AI chấm)',
      pct: writePct,
      correct: telemetry.writing.correct,
      total: telemetry.writing.total,
      barColor: 'bg-rose-400',
      textColor: 'text-rose-400',
      icon: <PenTool className="w-4 h-4 shrink-0" />,
      advice:
        telemetry.writing.total === 0
          ? 'Chưa có câu Viết nào — chọn Đòn Trọng Kích để luyện viết được AI chấm trực tiếp!'
          : avgWriteScore < 75
            ? 'Gợi ý: Lồng ghép đủ từ khóa mục tiêu và bấm Bác Sĩ Ngữ Pháp AI bên dưới để sửa thói quen hay sai.'
            : 'Điểm AI rất ấn tượng! Vũ khí Viết sẽ giúp bạn tung đòn Chí Mạng cực lớn.',
    },
  ];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-1">
          <h1 className="font-pixel text-xl sm:text-2xl text-white">
            Thống Kê Năng Lực & Phản Xạ Chiến Đấu
          </h1>
          <p className="text-sm text-slate-400">
            Theo dõi độ chính xác Nghe – Đọc – Viết, tỉ lệ Parry/Né Trọng Kích và chẩn đoán điểm yếu bằng AI.
          </p>
        </div>

        <button
          type="button"
          onClick={onResetSave}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-400 hover:text-rose-300 cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          <span>Xóa dữ liệu & chơi lại</span>
        </button>
      </div>

      {/* 4-Column KPI Strip */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="pixel-panel p-4 space-y-1">
          <div className="text-xs text-slate-400">Độ chính xác tổng</div>
          <div className="font-pixel text-2xl text-emerald-400 font-mono-num">
            {overallAcc}%
          </div>
          <div className="text-xs text-slate-400 font-mono-num">
            {totalCorrect}/{totalAttempts} lượt đúng · {hero.clearedNodeIds.length}/{ENCOUNTERS.length} ải
          </div>
        </div>

        <div className="pixel-panel p-4 space-y-1">
          <div className="text-xs text-slate-400 flex items-center gap-1.5">
            <ShieldAlert className="w-3.5 h-3.5 text-sky-400" />
            <span>Tỉ lệ Parry thành công</span>
          </div>
          <div className="font-pixel text-2xl text-sky-400 font-mono-num">
            {parryPct}%
          </div>
          <div className="text-xs text-slate-400 font-mono-num">
            {telemetry.parrySuccess}/{telemetry.parryTotal} lần đỡ phản công
          </div>
        </div>

        <div className="pixel-panel p-4 space-y-1">
          <div className="text-xs text-slate-400 flex items-center gap-1.5">
            <Wind className="w-3.5 h-3.5 text-rose-400" />
            <span>Tỉ lệ Né Trọng Kích</span>
          </div>
          <div className="font-pixel text-2xl text-rose-400 font-mono-num">
            {dodgePct}%
          </div>
          <div className="text-xs text-slate-400 font-mono-num">
            {telemetry.dodgeSuccess}/{telemetry.dodgeTotal} lần né câu khó nhất
          </div>
        </div>

        <div className="pixel-panel p-4 space-y-1">
          <div className="text-xs text-slate-400 flex items-center gap-1.5">
            <Flame className="w-3.5 h-3.5 text-amber-400" />
            <span>Trọng Kích & Thanh tẩy SRS</span>
          </div>
          <div className="font-pixel text-2xl text-amber-400 font-mono-num">
            {telemetry.heavyHits}
          </div>
          <div className="text-xs text-slate-400 font-mono-num">
            Điểm Viết AI: {avgWriteScore}/100 · Đã thanh tẩy {telemetry.purifiedCount}
          </div>
        </div>
      </section>

      {/* Skill Breakdown */}
      <section className="pixel-panel p-5 sm:p-6 space-y-5">
        <h2 className="font-pixel text-base text-white">
          Phân tích 3 kỹ năng Nghe · Đọc · Viết
        </h2>

        <div className="space-y-5">
          {skillRows.map((row) => (
            <div key={row.label} className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
                <span className={`flex items-center gap-2 font-semibold ${row.textColor}`}>
                  {row.icon}
                  {row.label}
                </span>
                <span className="font-mono-num text-slate-200">
                  {row.pct}% ({row.correct}/{row.total} lượt)
                </span>
              </div>
              <div className="h-3 bg-[#121624] border border-[#343e5c] overflow-hidden">
                <div
                  className={`h-full transition-transform duration-300 origin-left ${row.barColor}`}
                  style={{ transform: `scaleX(${row.pct / 100})` }}
                />
              </div>
              <p className="text-xs text-slate-400">{row.advice}</p>
            </div>
          ))}
        </div>

        {hero.cursedQueue.length > 0 && (
          <div className="pt-3 border-t border-[#343e5c] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="text-sm text-slate-300">
              Hàng đợi ôn tập SRS hiện có{' '}
              <strong className="text-rose-400 font-mono-num">
                {hero.cursedQueue.length}
              </strong>{' '}
              từ/câu từng trả lời sai.
            </div>
            <button
              type="button"
              onClick={onHuntShadowMimic}
              className="pixel-btn inline-flex items-center gap-2 px-4 py-2 bg-rose-500 hover:bg-rose-400 text-white text-xs font-bold whitespace-nowrap cursor-pointer"
            >
              <Ghost className="w-4 h-4" />
              <span>Triệu hồi Quái Bóng Tối ôn tập</span>
            </button>
          </div>
        )}
      </section>

      {/* AI Grammar Doctor Section */}
      <section className="pixel-panel p-5 sm:p-6 space-y-4 border-sky-500/50">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <h2 className="font-pixel text-base text-sky-300 flex items-center gap-2">
              <Stethoscope className="w-5 h-5" />
              <span>Bác Sĩ Ngữ Pháp AI (Phân tích điểm yếu)</span>
            </h2>
            <p className="text-xs sm:text-sm text-slate-400">
              Quét 10 câu Viết gần nhất và các từ hay sai để chỉ ra thói quen lỗi ngữ pháp kèm 3 bài tập sửa lỗi nhanh.
            </p>
          </div>

          <button
            type="button"
            disabled={doctorLoading || !canRunDoctor}
            onClick={handleRunGrammarDoctor}
            className="pixel-btn inline-flex items-center gap-2 px-4 py-2.5 bg-sky-500 hover:bg-sky-400 text-[#121624] text-xs sm:text-sm font-bold whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
          >
            {doctorLoading ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Đang chẩn đoán...</span>
              </>
            ) : (
              <>
                <Stethoscope className="w-4 h-4" />
                <span>{doctorReport ? 'Chẩn đoán lại' : 'AI Phân tích điểm yếu'}</span>
              </>
            )}
          </button>
        </div>

        {!canRunDoctor && (
          <div className="p-3 bg-[#121624] border border-[#343e5c] text-xs text-slate-400">
            Hãy viết ít nhất 1 câu Trọng Kích (hoặc đánh vài lượt để hệ thống ghi nhận từ vựng) trước khi gọi Bác Sĩ Ngữ Pháp.
          </div>
        )}

        {doctorError && (
          <div className="p-3 bg-rose-950/60 border border-rose-500/60 text-rose-200 text-xs sm:text-sm flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>{doctorError}</span>
          </div>
        )}

        {doctorReport && (
          <div className="space-y-5 pt-2">
            <div className="p-4 bg-[#121624] border border-sky-500/40 space-y-2">
              <div className="text-sm text-white leading-relaxed">
                {doctorReport.summaryVi}
              </div>
              {doctorReport.strengthsVi && (
                <div className="text-xs text-emerald-300 flex items-start gap-1.5">
                  <Lightbulb className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{doctorReport.strengthsVi}</span>
                </div>
              )}
            </div>

            {doctorReport.patterns.length > 0 && (
              <div className="space-y-2.5">
                <h3 className="text-xs font-semibold text-amber-300 uppercase tracking-wider">
                  Thói quen lỗi cần khắc phục
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  {doctorReport.patterns.map((p, idx) => (
                    <div
                      key={idx}
                      className="p-3.5 bg-[#121624] border border-[#343e5c] space-y-2 text-xs"
                    >
                      <div className="font-bold text-sm text-white">{p.titleVi}</div>
                      <p className="text-slate-300 leading-relaxed">{p.explanationVi}</p>
                      <div className="pt-1 border-t border-[#2c3654] space-y-1 font-mono-num">
                        <div className="text-rose-300">✗ {p.exampleBad}</div>
                        <div className="text-emerald-300">✓ {p.exampleGood}</div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {doctorReport.drills.length > 0 && (
              <div className="space-y-3">
                <h3 className="text-xs font-semibold text-emerald-300 uppercase tracking-wider">
                  3 Bài tập sửa lỗi nhanh (Chữa dứt điểm ngay)
                </h3>
                <div className="space-y-3">
                  {doctorReport.drills.map((drill, dIdx) => {
                    const picked = drillAnswers[dIdx];
                    const answered = picked !== undefined;
                    const isRight = picked === drill.correctIndex;
                    return (
                      <div
                        key={dIdx}
                        className="p-4 bg-[#121624] border border-[#343e5c] space-y-3"
                      >
                        <div className="space-y-1">
                          <div className="text-xs text-amber-300 font-semibold">
                            Bài tập {dIdx + 1}: {drill.promptVi}
                          </div>
                          <div className="text-sm text-white font-mono-num bg-[#181e30] px-3 py-2 border border-[#2c3654]">
                            {drill.buggySentence}
                          </div>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          {drill.options.map((opt, oIdx) => {
                            let cls =
                              'bg-[#1c2236] hover:bg-[#27304d] border-[#343e5c] text-slate-200';
                            if (answered) {
                              if (oIdx === drill.correctIndex) {
                                cls =
                                  'bg-emerald-950/70 border-emerald-400 text-emerald-100';
                              } else if (oIdx === picked) {
                                cls = 'bg-rose-950/70 border-rose-400 text-rose-100';
                              } else {
                                cls = 'bg-[#181e30] border-[#232b44] text-slate-500';
                              }
                            }
                            return (
                              <button
                                key={oIdx}
                                type="button"
                                disabled={answered}
                                onClick={() =>
                                  setDrillAnswers((prev) => ({ ...prev, [dIdx]: oIdx }))
                                }
                                className={`text-left px-3 py-2 border text-xs sm:text-sm cursor-pointer disabled:cursor-default ${cls}`}
                              >
                                <span className="font-mono-num text-sky-400 mr-1.5">
                                  {String.fromCharCode(65 + oIdx)}.
                                </span>
                                {opt}
                              </button>
                            );
                          })}
                        </div>

                        {answered && (
                          <div
                            className={`text-xs flex items-start gap-2 pt-1 ${
                              isRight ? 'text-emerald-300' : 'text-rose-300'
                            }`}
                          >
                            {isRight ? (
                              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                            ) : (
                              <XCircle className="w-4 h-4 shrink-0 mt-0.5" />
                            )}
                            <span>{drill.explanationVi}</span>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        )}
      </section>

      {/* AI Writing History */}
      <section className="pixel-panel p-5 sm:p-6 space-y-4">
        <h2 className="font-pixel text-base text-white">
          Nhật ký Lò Rèn Câu Chữ (AI Chấm Viết gần đây)
        </h2>

        {telemetry.writingHistory.length === 0 ? (
          <p className="text-sm text-slate-400">
            Chưa có lịch sử viết câu. Khi bạn chọn Đòn Trọng Kích dạng Viết trong trận đấu, Gemini AI sẽ lưu lại điểm số và câu sửa chuẩn tại đây.
          </p>
        ) : (
          <div className="space-y-3">
            {telemetry.writingHistory.slice(0, 8).map((entry) => (
              <div
                key={entry.id}
                className="bg-[#121624] border border-[#343e5c] p-4 space-y-2"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono-num">
                  <span className="text-slate-400">Đấu với {entry.monsterNameVi}</span>
                  <span
                    className={
                      entry.verdict === 'CRITICAL'
                        ? 'text-amber-400 font-bold'
                        : entry.verdict === 'HIT'
                          ? 'text-emerald-400 font-bold'
                          : 'text-rose-400 font-bold'
                    }
                  >
                    {entry.verdict} · {entry.score}/100
                  </span>
                </div>
                <div className="text-sm text-white">
                  <span className="text-slate-400">Câu bạn viết: </span>
                  {entry.sentence}
                </div>
                <div className="text-sm text-emerald-300">
                  <span className="text-slate-400">Gợi ý tự nhiên: </span>
                  {entry.correctedSentence}
                </div>
                <div className="text-xs text-slate-400">{entry.feedbackVi}</div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};