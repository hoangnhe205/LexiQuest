import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  Calendar,
  CheckCircle2,
  Flame,
  Ghost,
  Headphones,
  Lightbulb,
  Loader2,
  Mic,
  PenTool,
  RotateCcw,
  ShieldAlert,
  Stethoscope,
  Target,
  Wind,
  XCircle,
} from 'lucide-react';
import { useI18n } from '../contexts/I18nContext';
import { ENCOUNTERS } from '../data/gameData';
import type { HeroSaveState, LearningSkillKey } from '../types/game';
import { apiUrl } from '../utils/apiConfig';
import {
  buildActivityHeatmapGrid,
  computeStudyStreaks,
  detectWeakestSkillAndAction,
  normalizeLearningTelemetry,
  type ActivityHeatmapGridCell,
  type WeaknessTargetAction,
} from '../utils/learningAnalytics';

interface AnalyticsViewProps {
  hero: HeroSaveState;
  onHuntShadowMimic: () => void;
  onResetSave: () => void;
  onPatchWeaknessAction?: (action: WeaknessTargetAction) => void;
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

const HEATMAP_SVG_COLORS: Record<0 | 1 | 2 | 3 | 4, string> = {
  0: '#161c2e',
  1: '#115e59',
  2: '#059669',
  3: '#10b981',
  4: '#34d399',
};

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
  onPatchWeaknessAction,
}) => {
  const { lang, t } = useI18n();
  const { telemetry } = hero;

  const [doctorReport, setDoctorReport] = useState<GrammarDoctorReport | null>(
    () => loadSavedReport()
  );
  const [doctorLoading, setDoctorLoading] = useState(false);
  const [doctorError, setDoctorError] = useState<string | null>(null);
  const [drillAnswers, setDrillAnswers] = useState<Record<number, number>>({});
  const [hoveredCell, setHoveredCell] = useState<ActivityHeatmapGridCell | null>(
    null
  );

  const learningTelemetry = useMemo(
    () => normalizeLearningTelemetry(hero.learningTelemetry, hero),
    [hero]
  );

  const heatmapCells = useMemo(
    () => buildActivityHeatmapGrid(learningTelemetry.dailyActivity, 12),
    [learningTelemetry.dailyActivity]
  );

  const streaks = useMemo(
    () => computeStudyStreaks(learningTelemetry.dailyActivity),
    [learningTelemetry.dailyActivity]
  );

  const weakness = useMemo(
    () => detectWeakestSkillAndAction(learningTelemetry, hero.cursedQueue.length),
    [learningTelemetry, hero.cursedQueue.length]
  );

  const skillLabelMap: Record<LearningSkillKey, string> = {
    listening: t('analytics.skillListening'),
    speaking: t('analytics.skillSpeaking'),
    reading: t('analytics.skillReading'),
    writing: t('analytics.skillWriting'),
  };

  // Radar geometry (pure SVG 280x260)
  const radarCenterX = 140;
  const radarCenterY = 130;
  const radarMaxR = 76;
  const radarAxes: Array<{
    key: LearningSkillKey;
    label: string;
    score: number;
    dx: number;
    dy: number;
    labelX: number;
    labelY: number;
    anchor: 'middle' | 'start' | 'end';
  }> = [
    {
      key: 'listening',
      label: t('analytics.skillListening'),
      score: learningTelemetry.skills.listening,
      dx: 0,
      dy: -1,
      labelX: radarCenterX,
      labelY: radarCenterY - radarMaxR - 18,
      anchor: 'middle',
    },
    {
      key: 'speaking',
      label: t('analytics.skillSpeaking'),
      score: learningTelemetry.skills.speaking,
      dx: 1,
      dy: 0,
      labelX: radarCenterX + radarMaxR + 12,
      labelY: radarCenterY - 2,
      anchor: 'start',
    },
    {
      key: 'reading',
      label: t('analytics.skillReading'),
      score: learningTelemetry.skills.reading,
      dx: 0,
      dy: 1,
      labelX: radarCenterX,
      labelY: radarCenterY + radarMaxR + 18,
      anchor: 'middle',
    },
    {
      key: 'writing',
      label: t('analytics.skillWriting'),
      score: learningTelemetry.skills.writing,
      dx: -1,
      dy: 0,
      labelX: radarCenterX - radarMaxR - 12,
      labelY: radarCenterY - 2,
      anchor: 'end',
    },
  ];

  const radarVertices = radarAxes.map((ax) => {
    const ratio = Math.max(0.08, Math.min(1, ax.score / 100));
    return {
      ...ax,
      px: radarCenterX + ax.dx * radarMaxR * ratio,
      py: radarCenterY + ax.dy * radarMaxR * ratio,
    };
  });
  const radarPolygonPoints = radarVertices
    .map((v) => `${v.px.toFixed(1)},${v.py.toFixed(1)}`)
    .join(' ');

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
          uiLanguage: lang,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || t('analytics.doctorError'));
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
        err instanceof Error ? err.message : t('analytics.doctorError')
      );
    } finally {
      setDoctorLoading(false);
    }
  };

  const handlePatchClick = () => {
    if (onPatchWeaknessAction) {
      onPatchWeaknessAction(weakness.targetAction);
      return;
    }
    if (weakness.targetAction === 'cursed_review') {
      onHuntShadowMimic();
    }
  };

  const skillRows = [
    {
      label: t('analytics.skillListening'),
      pct: listenPct,
      correct: telemetry.listening.correct,
      total: telemetry.listening.total,
      barColor: 'bg-sky-400',
      textColor: 'text-sky-400',
      icon: <Headphones className="w-4 h-4 shrink-0" />,
      advice:
        lang === 'en'
          ? telemetry.listening.total === 0
            ? 'No listening turns yet — try a battle to calibrate your listening score!'
            : listenPct < 70
              ? 'Tip: Equip listening-focus gear to enable slow 0.75x audio playback.'
              : 'Strong contextual listening comprehension!'
          : telemetry.listening.total === 0
            ? 'Chưa có lượt Nghe nào — hãy thử trận Slime Âm Tiết!'
            : listenPct < 70
              ? 'Gợi ý: Trang bị Mũ Trùm Lữ Hành hoặc Kính Tinh Thính để bật Nghe chậm 0.75x miễn phí.'
              : 'Phản xạ nghe ngữ cảnh rất tốt!',
    },
    {
      label: t('analytics.skillReading'),
      pct: readPct,
      correct: telemetry.reading.correct,
      total: telemetry.reading.total,
      barColor: 'bg-emerald-400',
      textColor: 'text-emerald-400',
      icon: <BookOpen className="w-4 h-4 shrink-0" />,
      advice:
        lang === 'en'
          ? telemetry.reading.total === 0
            ? 'No reading turns yet — start from Chapter 1 or a Real-Doc Dungeon!'
            : readPct < 70
              ? 'Tip: Use click-to-translate on unfamiliar words and Real-Doc Dungeons.'
              : 'Solid reading comprehension and vocabulary-in-context.'
          : telemetry.reading.total === 0
            ? 'Chưa có lượt Đọc nào — hãy bắt đầu từ Chương 1!'
            : readPct < 70
              ? 'Gợi ý: Farm Áo Choàng Soi Ngữ Cảnh để kích hoạt nút tô sáng manh mối.'
              : 'Khả năng đọc hiểu ngữ cảnh và cấu trúc ngữ pháp rất vững.',
    },
    {
      label: t('analytics.skillWriting'),
      pct: writePct,
      correct: telemetry.writing.correct,
      total: telemetry.writing.total,
      barColor: 'bg-rose-400',
      textColor: 'text-rose-400',
      icon: <PenTool className="w-4 h-4 shrink-0" />,
      advice:
        lang === 'en'
          ? telemetry.writing.total === 0
            ? 'No writing attempts yet — choose Heavy Strike to practice AI-graded sentences!'
            : avgWriteScore < 75
              ? 'Tip: Include target keywords and run AI Grammar Doctor below to fix recurring errors.'
              : 'Impressive AI writing scores! Writing weapons will deal massive Crit damage.'
          : telemetry.writing.total === 0
            ? 'Chưa có câu Viết nào — chọn Đòn Trọng Kích để luyện viết được AI chấm trực tiếp!'
            : avgWriteScore < 75
              ? 'Gợi ý: Lồng ghép đủ từ khóa mục tiêu và bấm Bác Sĩ Ngữ Pháp AI bên dưới để sửa thói quen hay sai.'
              : 'Điểm AI rất ấn tượng! Vũ khí Viết sẽ giúp bạn tung đòn Chí Mạng cực lớn.',
    },
  ];

  // Heatmap SVG layout: 12 columns x 7 rows
  const cellSize = 16;
  const cellGap = 4;
  const step = cellSize + cellGap;
  const svgWidth = 12 * step - cellGap + 4;
  const svgHeight = 7 * step - cellGap + 4;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-1">
          <h1 className="font-pixel text-xl sm:text-2xl text-white">
            {t('analytics.pageTitle')}
          </h1>
          <p className="text-sm text-slate-400">{t('analytics.pageSubtitle')}</p>
        </div>

        <button
          type="button"
          onClick={onResetSave}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-400 hover:text-rose-300 cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          <span>{t('analytics.resetSave')}</span>
        </button>
      </div>

      {/* Featured Card: Vá Lỗ Hổng Hôm Nay / Patch Today's Weakness */}
      <section className="pixel-panel p-5 border-2 border-amber-400/80 bg-gradient-to-r from-[#1a1f33] via-[#211c33] to-[#16202e] flex flex-col lg:flex-row lg:items-center justify-between gap-4 shadow-[0_0_24px_rgba(251,191,36,0.12)]">
        <div className="space-y-2 min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="font-pixel text-sm sm:text-base text-amber-300 flex items-center gap-2">
              <Target className="w-4 h-4 shrink-0" />
              <span>{t('analytics.patchTitle')}</span>
            </h2>
            <span className="px-2 py-0.5 text-[11px] font-mono-num font-bold bg-[#121624] border border-rose-400/70 text-rose-300">
              {t('analytics.patchWeakestBadge', {
                skill: skillLabelMap[weakness.weakestSkill],
                score: weakness.score,
              })}
            </span>
            {hero.cursedQueue.length > 0 && (
              <span className="px-2 py-0.5 text-[11px] font-mono-num font-bold bg-[#121624] border border-amber-400/60 text-amber-200">
                {t('analytics.patchCursedBadge', {
                  count: hero.cursedQueue.length,
                })}
              </span>
            )}
          </div>
          <p className="text-xs sm:text-sm text-slate-200 leading-relaxed">
            {t(weakness.reasonKey)}
          </p>
        </div>

        <button
          type="button"
          onClick={handlePatchClick}
          className="pixel-btn px-4 py-2.5 bg-amber-500 hover:bg-amber-400 text-[#121624] text-xs sm:text-sm font-bold whitespace-nowrap shrink-0 cursor-pointer"
        >
          {t(`analytics.patchCta.${weakness.targetAction}`)}
        </button>
      </section>

      {/* Skill Map Row: Pure SVG 4-Skill Radar + Pure SVG 12-Week Study Heatmap */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* 4-Skill Radar Chart (Pure SVG) */}
        <div className="lg:col-span-5 pixel-panel p-5 space-y-4 flex flex-col justify-between">
          <div className="space-y-1">
            <h2 className="font-pixel text-sm sm:text-base text-emerald-300 flex items-center gap-2">
              <Mic className="w-4 h-4 shrink-0" />
              <span>{t('analytics.radarTitle')}</span>
            </h2>
            <p className="text-xs text-slate-400">{t('analytics.radarSubtitle')}</p>
          </div>

          <div className="flex items-center justify-center">
            <svg
              data-testid="analytics-radar-svg"
              viewBox="0 0 280 260"
              className="w-full max-w-[300px] h-auto select-none"
              role="img"
              aria-label={t('analytics.radarTitle')}
            >
              {/* 4 concentric diamond rings (25 / 50 / 75 / 100) */}
              {[0.25, 0.5, 0.75, 1].map((scale) => {
                const r = radarMaxR * scale;
                const pts = [
                  `${radarCenterX},${radarCenterY - r}`,
                  `${radarCenterX + r},${radarCenterY}`,
                  `${radarCenterX},${radarCenterY + r}`,
                  `${radarCenterX - r},${radarCenterY}`,
                ].join(' ');
                return (
                  <polygon
                    key={scale}
                    points={pts}
                    fill={scale === 1 ? 'rgba(18, 22, 36, 0.75)' : 'none'}
                    stroke="#343e5c"
                    strokeWidth={scale === 1 ? 1.5 : 1}
                    strokeDasharray={scale < 1 ? '3 3' : undefined}
                  />
                );
              })}

              {/* Cross axes */}
              <line
                x1={radarCenterX}
                y1={radarCenterY - radarMaxR}
                x2={radarCenterX}
                y2={radarCenterY + radarMaxR}
                stroke="#2c3654"
                strokeWidth="1"
              />
              <line
                x1={radarCenterX - radarMaxR}
                y1={radarCenterY}
                x2={radarCenterX + radarMaxR}
                y2={radarCenterY}
                stroke="#2c3654"
                strokeWidth="1"
              />

              {/* Ring percentage markers */}
              {[25, 50, 75, 100].map((val) => (
                <text
                  key={val}
                  x={radarCenterX + 4}
                  y={radarCenterY - radarMaxR * (val / 100) + 10}
                  fill="#64748b"
                  fontSize="8"
                  fontFamily="monospace"
                >
                  {val}
                </text>
              ))}

              {/* Skill data polygon */}
              <polygon
                points={radarPolygonPoints}
                fill="rgba(16, 185, 129, 0.28)"
                stroke="#34d399"
                strokeWidth="2.5"
              />

              {/* Glowing vertices & corner labels */}
              {radarVertices.map((v) => (
                <g key={v.key}>
                  <circle
                    cx={v.px}
                    cy={v.py}
                    r="6"
                    fill="rgba(52, 211, 153, 0.25)"
                  />
                  <circle
                    cx={v.px}
                    cy={v.py}
                    r="3.5"
                    fill="#34d399"
                    stroke="#121624"
                    strokeWidth="1.5"
                  />
                  <text
                    x={v.labelX}
                    y={v.labelY}
                    textAnchor={v.anchor}
                    fill="#e2e8f0"
                    fontSize="10"
                    fontWeight="bold"
                  >
                    {v.label.split(' ')[0]}
                  </text>
                  <text
                    x={v.labelX}
                    y={v.labelY + 13}
                    textAnchor={v.anchor}
                    fill="#34d399"
                    fontSize="10"
                    fontFamily="monospace"
                    fontWeight="bold"
                  >
                    {v.score}/100
                  </text>
                </g>
              ))}
            </svg>
          </div>

          <div className="grid grid-cols-2 gap-2 text-xs font-mono-num pt-1 border-t border-[#2c3654]">
            {radarAxes.map((ax) => (
              <div
                key={ax.key}
                className="flex items-center justify-between px-2.5 py-1.5 bg-[#121624] border border-[#2c3654]"
              >
                <span className="text-slate-300 truncate">{ax.label}</span>
                <span className="text-emerald-300 font-bold">{ax.score}</span>
              </div>
            ))}
          </div>
        </div>

        {/* 12-Week Study Streak Heatmap (Pure SVG) */}
        <div className="lg:col-span-7 pixel-panel p-5 space-y-4 flex flex-col justify-between">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="space-y-1">
              <h2 className="font-pixel text-sm sm:text-base text-sky-300 flex items-center gap-2">
                <Calendar className="w-4 h-4 shrink-0" />
                <span>{t('analytics.heatmapTitle')}</span>
              </h2>
              <p className="text-xs text-slate-400">
                {t('analytics.heatmapSubtitle')}
              </p>
            </div>
          </div>

          {/* Streak KPI Pills */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
            <div className="p-2.5 bg-[#121624] border border-[#343e5c] space-y-0.5">
              <div className="text-slate-400">{t('analytics.currentStreak')}</div>
              <div className="font-pixel text-base text-amber-300 font-mono-num">
                {t('analytics.daysUnit', { count: streaks.currentStreak })}
              </div>
            </div>
            <div className="p-2.5 bg-[#121624] border border-[#343e5c] space-y-0.5">
              <div className="text-slate-400">{t('analytics.bestStreak')}</div>
              <div className="font-pixel text-base text-emerald-300 font-mono-num">
                {t('analytics.daysUnit', { count: streaks.bestStreak })}
              </div>
            </div>
            <div className="p-2.5 bg-[#121624] border border-[#343e5c] space-y-0.5">
              <div className="text-slate-400">{t('analytics.activeDays30')}</div>
              <div className="font-pixel text-base text-sky-300 font-mono-num">
                {t('analytics.daysUnit', { count: streaks.activeDaysLast30 })}
              </div>
            </div>
            <div className="p-2.5 bg-[#121624] border border-[#343e5c] space-y-0.5">
              <div className="text-slate-400">{t('analytics.roleplaySessions')}</div>
              <div className="font-pixel text-base text-purple-300 font-mono-num">
                {learningTelemetry.roleplaySessionsCompleted}
              </div>
            </div>
          </div>

          {/* 84-Day SVG Heatmap Grid */}
          <div className="p-3 bg-[#121624] border border-[#343e5c] overflow-x-auto">
            <svg
              data-testid="analytics-heatmap-svg"
              viewBox={`0 0 ${svgWidth} ${svgHeight}`}
              className="w-full min-w-[260px] max-w-[440px] h-auto mx-auto block"
              role="img"
              aria-label={t('analytics.heatmapTitle')}
            >
              {heatmapCells.map((cell, idx) => {
                const col = Math.floor(idx / 7);
                const row = idx % 7;
                const x = 2 + col * step;
                const y = 2 + row * step;
                const fill = HEATMAP_SVG_COLORS[cell.level];
                const isActive = hoveredCell?.dateKey === cell.dateKey;
                return (
                  <rect
                    key={cell.dateKey}
                    x={x}
                    y={y}
                    width={cellSize}
                    height={cellSize}
                    rx="2"
                    fill={fill}
                    stroke={isActive ? '#fbbf24' : '#26314d'}
                    strokeWidth={isActive ? '1.8' : '1'}
                    className="cursor-pointer transition-colors"
                    onMouseEnter={() => setHoveredCell(cell)}
                    onFocus={() => setHoveredCell(cell)}
                    tabIndex={0}
                  >
                    <title>
                      {t('analytics.tooltipTurns', {
                        date: cell.dateKey,
                        count: cell.count,
                      })}
                    </title>
                  </rect>
                );
              })}
            </svg>
          </div>

          {/* Tooltip & Legend */}
          <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="font-mono-num text-slate-300">
              {hoveredCell
                ? t('analytics.tooltipTurns', {
                    date: hoveredCell.dateKey,
                    count: hoveredCell.count,
                  })
                : t('analytics.hoverHint')}
            </div>

            <div className="flex items-center gap-1.5 text-[11px] text-slate-400">
              <span>{t('analytics.less')}</span>
              {([0, 1, 2, 3, 4] as const).map((lvl) => (
                <span
                  key={lvl}
                  className="inline-block w-3.5 h-3.5 border border-[#2c3654]"
                  style={{ backgroundColor: HEATMAP_SVG_COLORS[lvl] }}
                />
              ))}
              <span>{t('analytics.more')}</span>
            </div>
          </div>
        </div>
      </section>

      {/* 4-Column KPI Strip */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="pixel-panel p-4 space-y-1">
          <div className="text-xs text-slate-400">{t('analytics.kpiOverallAcc')}</div>
          <div className="font-pixel text-2xl text-emerald-400 font-mono-num">
            {overallAcc}%
          </div>
          <div className="text-xs text-slate-400 font-mono-num">
            {t('analytics.kpiAccSub', {
              correct: totalCorrect,
              total: totalAttempts,
              cleared: hero.clearedNodeIds.length,
              stages: ENCOUNTERS.length,
            })}
          </div>
        </div>

        <div className="pixel-panel p-4 space-y-1">
          <div className="text-xs text-slate-400 flex items-center gap-1.5">
            <ShieldAlert className="w-3.5 h-3.5 text-sky-400" />
            <span>{t('analytics.kpiParryRate')}</span>
          </div>
          <div className="font-pixel text-2xl text-sky-400 font-mono-num">
            {parryPct}%
          </div>
          <div className="text-xs text-slate-400 font-mono-num">
            {t('analytics.kpiParrySub', {
              success: telemetry.parrySuccess,
              total: telemetry.parryTotal,
            })}
          </div>
        </div>

        <div className="pixel-panel p-4 space-y-1">
          <div className="text-xs text-slate-400 flex items-center gap-1.5">
            <Wind className="w-3.5 h-3.5 text-rose-400" />
            <span>{t('analytics.kpiDodgeRate')}</span>
          </div>
          <div className="font-pixel text-2xl text-rose-400 font-mono-num">
            {dodgePct}%
          </div>
          <div className="text-xs text-slate-400 font-mono-num">
            {t('analytics.kpiDodgeSub', {
              success: telemetry.dodgeSuccess,
              total: telemetry.dodgeTotal,
            })}
          </div>
        </div>

        <div className="pixel-panel p-4 space-y-1">
          <div className="text-xs text-slate-400 flex items-center gap-1.5">
            <Flame className="w-3.5 h-3.5 text-amber-400" />
            <span>{t('analytics.kpiHeavySrs')}</span>
          </div>
          <div className="font-pixel text-2xl text-amber-400 font-mono-num">
            {telemetry.heavyHits}
          </div>
          <div className="text-xs text-slate-400 font-mono-num">
            {t('analytics.kpiHeavySub', {
              avg: avgWriteScore,
              purified: telemetry.purifiedCount,
            })}
          </div>
        </div>
      </section>

      {/* Skill Breakdown */}
      <section className="pixel-panel p-5 sm:p-6 space-y-5">
        <h2 className="font-pixel text-base text-white">
          {t('analytics.breakdownTitle')}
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
                  {t('analytics.turnsCount', {
                    pct: row.pct,
                    correct: row.correct,
                    total: row.total,
                  })}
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
              {t('analytics.cursedQueueSummary', {
                count: hero.cursedQueue.length,
              })}
            </div>
            <button
              type="button"
              onClick={onHuntShadowMimic}
              className="pixel-btn inline-flex items-center gap-2 px-4 py-2 bg-rose-500 hover:bg-rose-400 text-white text-xs font-bold whitespace-nowrap cursor-pointer"
            >
              <Ghost className="w-4 h-4" />
              <span>{t('analytics.summonShadowMimic')}</span>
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
              <span>{t('analytics.doctorTitle')}</span>
            </h2>
            <p className="text-xs sm:text-sm text-slate-400">
              {t('analytics.doctorDesc')}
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
                <span>{t('analytics.doctorRunning')}</span>
              </>
            ) : (
              <>
                <Stethoscope className="w-4 h-4" />
                <span>
                  {doctorReport
                    ? t('analytics.doctorRerun')
                    : t('analytics.doctorRun')}
                </span>
              </>
            )}
          </button>
        </div>

        {!canRunDoctor && (
          <div className="p-3 bg-[#121624] border border-[#343e5c] text-xs text-slate-400">
            {t('analytics.doctorEmptyNotice')}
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
                  {t('analytics.doctorPatterns')}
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
                  {t('analytics.doctorDrills')}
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
                            {t('analytics.doctorDrillLabel', {
                              num: dIdx + 1,
                              prompt: drill.promptVi,
                            })}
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
          {t('analytics.writingLogTitle')}
        </h2>

        {telemetry.writingHistory.length === 0 ? (
          <p className="text-sm text-slate-400">{t('analytics.writingLogEmpty')}</p>
        ) : (
          <div className="space-y-3">
            {telemetry.writingHistory.slice(0, 8).map((entry) => (
              <div
                key={entry.id}
                className="bg-[#121624] border border-[#343e5c] p-4 space-y-2"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono-num">
                  <span className="text-slate-400">
                    {t('analytics.writingLogVs', { name: entry.monsterNameVi })}
                  </span>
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
                  <span className="text-slate-400">
                    {t('analytics.writingLogYourSentence')}
                  </span>
                  {entry.sentence}
                </div>
                <div className="text-sm text-emerald-300">
                  <span className="text-slate-400">
                    {t('analytics.writingLogNatural')}
                  </span>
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

export default AnalyticsView;
