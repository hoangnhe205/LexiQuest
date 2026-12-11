import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  Compass,
  Sparkles,
  Star,
  TrendingUp,
  X,
} from 'lucide-react';
import type { HeroSaveState } from '../types/game';
import {
  computeMasteryConstellation,
  STAR_RANK_META,
  type ConstellationClusterId,
  type ConstellationRecommendedAction,
  type MasteryCluster,
} from '../utils/masteryConstellation';
import { playClick } from '../utils/sfx8bit';

interface MasteryConstellationModalProps {
  hero: HeroSaveState;
  onTriggerRecommendedAction: (action: ConstellationRecommendedAction) => void;
  onClose: () => void;
}

const SVG_CENTER_X = 200;
const SVG_CENTER_Y = 185;
const MAX_RADIUS = 122;

function getHexPoint(index: number, radius: number): { x: number; y: number } {
  // Bắt đầu từ đỉnh trên cùng (-90 độ) và đi theo chiều kim đồng hồ
  const angle = -Math.PI / 2 + (index * Math.PI * 2) / 6;
  return {
    x: SVG_CENTER_X + Math.cos(angle) * radius,
    y: SVG_CENTER_Y + Math.sin(angle) * radius,
  };
}

function buildPolygonPoints(radii: number[]): string {
  return radii
    .map((r, i) => {
      const pt = getHexPoint(i, r);
      return `${pt.x.toFixed(1)},${pt.y.toFixed(1)}`;
    })
    .join(' ');
}

const DECORATIVE_STARS = [
  { x: 28, y: 34, r: 1.2 },
  { x: 74, y: 22, r: 1.5 },
  { x: 342, y: 30, r: 1.4 },
  { x: 370, y: 84, r: 1.1 },
  { x: 36, y: 155, r: 1.3 },
  { x: 362, y: 245, r: 1.6 },
  { x: 46, y: 318, r: 1.4 },
  { x: 332, y: 332, r: 1.2 },
  { x: 144, y: 350, r: 1.1 },
  { x: 264, y: 24, r: 1.2 },
];

export const MasteryConstellationModal: React.FC<MasteryConstellationModalProps> = ({
  hero,
  onTriggerRecommendedAction,
  onClose,
}) => {
  const constellation = useMemo(() => computeMasteryConstellation(hero), [hero]);
  const [selectedId, setSelectedId] = useState<ConstellationClusterId>(
    constellation.weakestCluster.id
  );

  const selectedCluster: MasteryCluster =
    constellation.clusters.find((c) => c.id === selectedId) ??
    constellation.weakestCluster;

  const dataPolygonPoints = buildPolygonPoints(
    constellation.clusters.map((c) => Math.max(18, (c.score / 100) * MAX_RADIUS))
  );

  const handleLaunchAction = (action: ConstellationRecommendedAction) => {
    playClick();
    onClose();
    onTriggerRecommendedAction(action);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-2.5 sm:p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Bản Đồ Tinh Tú Tri Thức Mastery Constellation"
    >
      <div className="pixel-panel w-full max-w-5xl bg-[#0e1322] border-2 border-indigo-400/80 max-h-[92vh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-4 sm:px-6 py-3.5 bg-[#161d33] border-b-2 border-[#343e5c] flex items-start sm:items-center justify-between gap-3">
          <div className="min-w-0 space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <Sparkles className="w-5 h-5 text-indigo-300 shrink-0" aria-hidden="true" />
              <h2 className="font-pixel text-sm sm:text-base text-amber-300 truncate">
                Bản Đồ Tinh Tú Tri Thức — Mastery Constellation
              </h2>
            </div>
            <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono-num text-slate-300">
              <span className="px-2 py-0.5 bg-[#121624] border border-indigo-400/60 text-indigo-200">
                Tổng Tinh Thông: {constellation.overallMastery}/100
              </span>
              <span className="px-2 py-0.5 bg-[#121624] border border-emerald-400/60 text-emerald-300">
                Mạnh nhất: {constellation.strongestCluster.shortLabelVi} (
                {constellation.strongestCluster.score}đ)
              </span>
              <span className="px-2 py-0.5 bg-[#121624] border border-rose-400/60 text-rose-300">
                Cần bù: {constellation.weakestCluster.shortLabelVi} (
                {constellation.weakestCluster.score}đ)
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              playClick();
              onClose();
            }}
            className="pixel-btn px-2.5 py-1.5 bg-[#121624] hover:bg-[#262e47] border-[#343e5c] text-slate-200 text-xs font-bold inline-flex items-center gap-1 shrink-0 cursor-pointer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
            <span>Đóng</span>
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4">
          {/* Urgent Gap Spotlight Box */}
          <div className="pixel-panel p-4 bg-gradient-to-r from-[#22162b] via-[#1c1a33] to-[#131b2e] border-2 border-rose-400/75 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start gap-3 min-w-0">
              <div className="w-10 h-10 bg-rose-950/80 border border-rose-400 flex items-center justify-center text-rose-300 shrink-0">
                <AlertCircle className="w-5 h-5" />
              </div>
              <div className="space-y-1 min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-pixel text-xs uppercase text-rose-300">
                    Lỗ Hổng Cần Bù Ngay
                  </span>
                  <span className="px-2 py-0.5 text-[10px] font-mono-num font-bold bg-[#121624] border border-rose-400/60 text-rose-200">
                    {constellation.weakestCluster.nameVi} ·{' '}
                    {constellation.weakestCluster.score}/100
                  </span>
                </div>
                <p className="text-xs sm:text-sm text-slate-200">
                  {constellation.weakestCluster.adviceVi}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() =>
                handleLaunchAction(constellation.weakestCluster.recommendedAction)
              }
              className="pixel-btn px-4 py-2.5 bg-amber-500 hover:bg-amber-400 border-amber-200 text-[#121624] text-xs sm:text-sm font-bold whitespace-nowrap shrink-0 inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <span>Luyện Ngay →</span>
            </button>
          </div>

          {/* Main Grid: Night Sky SVG Map + Selected Star Detail Panel */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
            {/* Left: Hexagonal Night Sky Constellation SVG */}
            <div className="lg:col-span-7 pixel-panel p-4 bg-[radial-gradient(circle_at_center,#1a2240_0%,#0b0f1e_72%,#070a14_100%)] border-indigo-400/60 flex flex-col justify-between gap-3">
              <div className="flex items-center justify-between text-[11px] text-slate-300">
                <span className="font-pixel text-indigo-300 flex items-center gap-1.5">
                  <Compass className="w-3.5 h-3.5" />
                  Bầu Trời 6 Chòm Sao Tri Thức
                </span>
                <span className="text-slate-400">Bấm từng ngôi sao để soi chi tiết</span>
              </div>

              <div className="w-full flex items-center justify-center">
                <svg
                  viewBox="0 0 400 370"
                  className="w-full max-w-[420px] h-auto select-none"
                  role="img"
                  aria-label="Sơ đồ lục giác 6 chòm sao tri thức"
                >
                  <defs>
                    <radialGradient id="constellationFill" cx="50%" cy="50%" r="55%">
                      <stop offset="0%" stopColor="#818cf8" stopOpacity="0.42" />
                      <stop offset="100%" stopColor="#38bdf8" stopOpacity="0.1" />
                    </radialGradient>
                    <filter id="starGlow" x="-50%" y="-50%" width="200%" height="200%">
                      <feGaussianBlur stdDeviation="4" result="blur" />
                      <feMerge>
                        <feMergeNode in="blur" />
                        <feMergeNode in="SourceGraphic" />
                      </feMerge>
                    </filter>
                  </defs>

                  {/* Background Decorative Twinkling Stars */}
                  {DECORATIVE_STARS.map((s, idx) => (
                    <circle
                      key={idx}
                      cx={s.x}
                      cy={s.y}
                      r={s.r}
                      fill="#e2e8f0"
                      opacity={0.35 + (idx % 3) * 0.2}
                    />
                  ))}

                  {/* Concentric Hexagonal Starlight Web */}
                  {[0.33, 0.66, 1].map((scale) => (
                    <polygon
                      key={scale}
                      points={buildPolygonPoints(
                        Array.from({ length: 6 }, () => MAX_RADIUS * scale)
                      )}
                      fill="none"
                      stroke="#334169"
                      strokeWidth={scale === 1 ? 1.4 : 0.9}
                      strokeDasharray={scale === 1 ? undefined : '4 4'}
                    />
                  ))}

                  {/* Radial Constellation Spokes */}
                  {constellation.clusters.map((cluster, idx) => {
                    const outer = getHexPoint(idx, MAX_RADIUS);
                    return (
                      <line
                        key={`spoke-${cluster.id}`}
                        x1={SVG_CENTER_X}
                        y1={SVG_CENTER_Y}
                        x2={outer.x}
                        y2={outer.y}
                        stroke="#2d3a5e"
                        strokeWidth="1"
                      />
                    );
                  })}

                  {/* Hero Mastery Polygon */}
                  <polygon
                    points={dataPolygonPoints}
                    fill="url(#constellationFill)"
                    stroke="#7dd3fc"
                    strokeWidth="2"
                  />

                  {/* Center Overall Mastery Core */}
                  <circle
                    cx={SVG_CENTER_X}
                    cy={SVG_CENTER_Y}
                    r={22}
                    fill="#10172b"
                    stroke="#fbbf24"
                    strokeWidth="1.5"
                  />
                  <text
                    x={SVG_CENTER_X}
                    y={SVG_CENTER_Y - 1}
                    textAnchor="middle"
                    fill="#fde68a"
                    fontSize="13"
                    fontWeight="700"
                    className="font-mono-num"
                  >
                    {constellation.overallMastery}
                  </text>
                  <text
                    x={SVG_CENTER_X}
                    y={SVG_CENTER_Y + 11}
                    textAnchor="middle"
                    fill="#94a3b8"
                    fontSize="7"
                  >
                    MASTERY
                  </text>

                  {/* 6 Interactive Star Vertices */}
                  {constellation.clusters.map((cluster, idx) => {
                    const outer = getHexPoint(idx, MAX_RADIUS);
                    const labelPt = getHexPoint(idx, MAX_RADIUS + 26);
                    const rankMeta = STAR_RANK_META[cluster.rank];
                    const isSelected = cluster.id === selectedCluster.id;
                    const isWeakest = cluster.id === constellation.weakestCluster.id;
                    const nodeRadius =
                      cluster.rank === 'astral'
                        ? 11
                        : cluster.rank === 'radiant'
                          ? 9.5
                          : cluster.rank === 'spark'
                            ? 8
                            : 6.5;

                    return (
                      <g
                        key={cluster.id}
                        role="button"
                        tabIndex={0}
                        aria-label={`${cluster.nameVi}: ${cluster.score} điểm`}
                        onClick={() => {
                          playClick();
                          setSelectedId(cluster.id);
                        }}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            playClick();
                            setSelectedId(cluster.id);
                          }
                        }}
                        className="cursor-pointer outline-none"
                      >
                        {/* Outer Selection / Weakest Halo */}
                        {isSelected && (
                          <circle
                            cx={outer.x}
                            cy={outer.y}
                            r={nodeRadius + 7}
                            fill="none"
                            stroke="#fbbf24"
                            strokeWidth="2"
                            strokeDasharray="3 3"
                          />
                        )}
                        {isWeakest && !isSelected && (
                          <circle
                            cx={outer.x}
                            cy={outer.y}
                            r={nodeRadius + 5}
                            fill="none"
                            stroke="#fb7185"
                            strokeWidth="1.5"
                            opacity="0.85"
                          />
                        )}

                        {/* Star Glow + Core */}
                        <circle
                          cx={outer.x}
                          cy={outer.y}
                          r={nodeRadius + 3}
                          fill={rankMeta.color}
                          opacity={rankMeta.glowOpacity * 0.35}
                          filter="url(#starGlow)"
                        />
                        <circle
                          cx={outer.x}
                          cy={outer.y}
                          r={nodeRadius}
                          fill={rankMeta.color}
                          stroke="#ffffff"
                          strokeWidth={isSelected ? 2 : 1.2}
                        />
                        <text
                          x={outer.x}
                          y={outer.y + 3}
                          textAnchor="middle"
                          fill="#0b1020"
                          fontSize="8.5"
                          fontWeight="800"
                          className="font-mono-num pointer-events-none"
                        >
                          {cluster.score}
                        </text>

                        {/* Star Label */}
                        <text
                          x={labelPt.x}
                          y={labelPt.y}
                          textAnchor="middle"
                          fill={isSelected ? '#fde68a' : '#e2e8f0'}
                          fontSize="10.5"
                          fontWeight={isSelected ? '700' : '600'}
                        >
                          {cluster.shortLabelVi}
                        </text>
                      </g>
                    );
                  })}
                </svg>
              </div>

              {/* Rank Legend */}
              <div className="flex flex-wrap items-center justify-center gap-3 pt-2 border-t border-[#253052] text-[11px]">
                {(['dim', 'spark', 'radiant', 'astral'] as const).map((rankKey) => {
                  const meta = STAR_RANK_META[rankKey];
                  return (
                    <span
                      key={rankKey}
                      className="inline-flex items-center gap-1.5 text-slate-300"
                    >
                      <span
                        className="w-2.5 h-2.5 rounded-full"
                        style={{ backgroundColor: meta.color }}
                      />
                      <span>{meta.labelVi}</span>
                    </span>
                  );
                })}
              </div>
            </div>

            {/* Right: Selected Star Analysis + Quick Switch List */}
            <div className="lg:col-span-5 flex flex-col gap-3">
              {/* Detailed Inspector */}
              <div
                className="pixel-panel p-4 sm:p-5 bg-[#171e34] border-2 space-y-3.5"
                style={{ borderColor: selectedCluster.accentColor }}
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <Star
                        className="w-4 h-4 shrink-0"
                        style={{ color: STAR_RANK_META[selectedCluster.rank].color }}
                      />
                      <h3 className="font-pixel text-sm text-white">
                        {selectedCluster.nameVi}
                      </h3>
                    </div>
                    <span
                      className="inline-block mt-1 px-2 py-0.5 text-[10px] font-bold bg-[#121624] border"
                      style={{
                        color: STAR_RANK_META[selectedCluster.rank].color,
                        borderColor: STAR_RANK_META[selectedCluster.rank].color,
                      }}
                    >
                      Cấp Sao: {STAR_RANK_META[selectedCluster.rank].labelVi}
                    </span>
                  </div>

                  <div className="text-right font-mono-num">
                    <div className="text-2xl font-bold text-white leading-none">
                      {selectedCluster.score}
                    </div>
                    <div className="text-[10px] text-slate-400">/ 100 điểm</div>
                  </div>
                </div>

                {/* Progress Bar */}
                <div className="h-3 bg-[#121624] border border-[#343e5c] overflow-hidden">
                  <div
                    className="h-full transition-all duration-300"
                    style={{
                      width: `${Math.max(3, selectedCluster.score)}%`,
                      backgroundColor: selectedCluster.accentColor,
                    }}
                  />
                </div>

                <div className="p-3 bg-[#121624] border border-[#2d3859] space-y-1">
                  <div className="text-[10px] font-pixel uppercase text-slate-400 flex items-center gap-1">
                    <TrendingUp className="w-3 h-3 text-sky-400" />
                    Chỉ Số Hiện Tại
                  </div>
                  <p className="text-xs text-slate-200 leading-relaxed">
                    {selectedCluster.metricsSummaryVi}
                  </p>
                </div>

                <p className="text-xs text-slate-300 leading-relaxed">
                  <strong className="text-amber-300">Chiến lược bồi đắp:</strong>{' '}
                  {selectedCluster.adviceVi}
                </p>

                <button
                  type="button"
                  onClick={() => handleLaunchAction(selectedCluster.recommendedAction)}
                  className="pixel-btn w-full px-4 py-2.5 bg-indigo-500 hover:bg-indigo-400 border-indigo-200 text-white text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-2 cursor-pointer"
                >
                  <span>{selectedCluster.actionLabelVi}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>

              {/* Compact 6-Star Selector List */}
              <div className="pixel-panel p-3 bg-[#141a2d] border-[#343e5c] space-y-1.5 flex-1">
                <div className="text-[10px] font-pixel uppercase text-slate-400 px-1">
                  Tổng Quan 6 Chòm Sao
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-1.5">
                  {constellation.clusters.map((cluster) => {
                    const active = cluster.id === selectedCluster.id;
                    const rankMeta = STAR_RANK_META[cluster.rank];
                    return (
                      <button
                        key={cluster.id}
                        type="button"
                        onClick={() => {
                          playClick();
                          setSelectedId(cluster.id);
                        }}
                        className={`w-full px-2.5 py-2 border text-left flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                          active
                            ? 'bg-[#262e47] border-amber-400/80 text-white'
                            : 'bg-[#1a2136] hover:bg-[#222a44] border-[#2d3858] text-slate-200'
                        }`}
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <span
                            className="w-2.5 h-2.5 rounded-full shrink-0"
                            style={{ backgroundColor: rankMeta.color }}
                          />
                          <span className="text-xs font-bold truncate">
                            {cluster.nameVi}
                          </span>
                        </div>
                        <span className="font-mono-num text-xs font-bold text-amber-300 shrink-0">
                          {cluster.score}đ
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
