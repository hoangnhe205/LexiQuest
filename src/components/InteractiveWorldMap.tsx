import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  Coins,
  Compass,
  Crown,
  Flame,
  Lock,
  MapPin,
  Shield,
  Sparkles,
  Star,
  Swords,
} from 'lucide-react';
import { ENCOUNTERS } from '../data/gameData';
import type { ChapterId, EncounterNode, HeroSaveState } from '../types/game';
import { triggerHaptic } from '../utils/haptics';
import { playClick } from '../utils/sfx8bit';
import { getTotalQuestionCount } from '../utils/stats';
import {
  buildChapterTrailNodes,
  buildTrailSvgPath,
  computeContinentRegionsProgress,
  CONTINENT_CONNECTIONS,
  CONTINENT_VIEWBOX,
  resolveHeroCurrentStageId,
  STAGES_PER_CHAPTER,
  TRAIL_VIEWBOX,
  type ChapterTrailNode,
  type ContinentRegionProgress,
} from '../utils/worldMapNodes';
import { MonsterSprite } from './PixelSprites';

interface InteractiveWorldMapProps {
  hero: HeroSaveState;
  selectedChapter: ChapterId;
  onSelectChapter: (chapter: ChapterId) => void;
  onStartEncounter: (encounter: EncounterNode) => void;
}

type MapSubView = 'overview' | 'trail';

export const InteractiveWorldMap: React.FC<InteractiveWorldMapProps> = ({
  hero,
  selectedChapter,
  onSelectChapter,
  onStartEncounter,
}) => {
  const [subView, setSubView] = useState<MapSubView>('overview');
  const [lockedNotice, setLockedNotice] = useState<string | null>(null);
  const trailScrollRef = useRef<HTMLDivElement | null>(null);

  const hapticsEnabled = hero.hapticsEnabled ?? true;

  const heroCurrentStageId = useMemo(
    () => resolveHeroCurrentStageId(hero.clearedNodeIds),
    [hero.clearedNodeIds]
  );

  const regionsProgress = useMemo(
    () =>
      computeContinentRegionsProgress(hero.clearedNodeIds, heroCurrentStageId),
    [hero.clearedNodeIds, heroCurrentStageId]
  );

  const totalClearedStages = useMemo(
    () => regionsProgress.reduce((sum, r) => sum + r.clearedCount, 0),
    [regionsProgress]
  );

  const activeRegion =
    regionsProgress.find((r) => r.id === selectedChapter) ?? regionsProgress[0];

  const trailNodes = useMemo(
    () =>
      buildChapterTrailNodes(
        selectedChapter,
        hero.clearedNodeIds,
        heroCurrentStageId
      ),
    [selectedChapter, hero.clearedNodeIds, heroCurrentStageId]
  );

  const chapterEncountersMap = useMemo(() => {
    const map = new Map<string, EncounterNode>();
    for (const enc of ENCOUNTERS) {
      if (enc.chapterId === selectedChapter) {
        map.set(enc.id, enc);
      }
    }
    return map;
  }, [selectedChapter]);

  const defaultSelectedNodeId = useMemo(() => {
    const currentNode = trailNodes.find((n) => n.status === 'current');
    if (currentNode) return currentNode.id;
    const lastCleared = [...trailNodes]
      .reverse()
      .find((n) => n.status === 'cleared');
    return lastCleared?.id ?? trailNodes[0]?.id ?? '';
  }, [trailNodes]);

  const [selectedStageId, setSelectedStageId] = useState<string>(
    defaultSelectedNodeId
  );

  useEffect(() => {
    setSelectedStageId(defaultSelectedNodeId);
  }, [defaultSelectedNodeId, selectedChapter]);

  const scrollToStageNode = (
    node: ChapterTrailNode | undefined,
    smooth = true
  ) => {
    const scroller = trailScrollRef.current;
    if (!scroller || !node) return;
    const targetLeft = Math.max(0, node.x - scroller.clientWidth / 2);
    try {
      if (typeof scroller.scrollTo === 'function') {
        scroller.scrollTo({
          left: targetLeft,
          behavior: smooth ? 'smooth' : 'auto',
        });
      } else {
        scroller.scrollLeft = targetLeft;
      }
    } catch {
      scroller.scrollLeft = targetLeft;
    }
  };

  // Tự động cuộn mượt tới ải hiện tại khi mở Con Đường Chương
  useEffect(() => {
    if (subView !== 'trail') return;
    const targetNode =
      trailNodes.find((n) => n.status === 'current') ??
      trailNodes.find((n) => n.id === selectedStageId) ??
      trailNodes[0];
    const timer = window.setTimeout(() => {
      scrollToStageNode(targetNode, true);
    }, 60);
    return () => window.clearTimeout(timer);
  }, [subView, selectedChapter, trailNodes, selectedStageId]);

  const handleOpenRegion = (region: ContinentRegionProgress) => {
    playClick();
    triggerHaptic('tap', hapticsEnabled);
    if (!region.unlocked) {
      const prevRegion = regionsProgress.find(
        (r) => r.order === region.order - 1
      );
      setLockedNotice(
        `Vùng đất ${region.nameVi} đang bị sương mù phong ấn! Hãy hạ Boss Ải 36 của ${
          prevRegion?.nameVi ?? 'chương trước'
        } để mở đường.`
      );
      return;
    }
    setLockedNotice(null);
    onSelectChapter(region.id);
    setSubView('trail');
  };

  const fullTrailPath = useMemo(
    () => buildTrailSvgPath(trailNodes),
    [trailNodes]
  );

  const litTrailPath = useMemo(() => {
    let highestUnlockedIdx = -1;
    trailNodes.forEach((n, idx) => {
      if (n.status === 'cleared' || n.status === 'current') {
        highestUnlockedIdx = idx;
      }
    });
    if (highestUnlockedIdx <= 0) return '';
    return buildTrailSvgPath(trailNodes.slice(0, highestUnlockedIdx + 1));
  }, [trailNodes]);

  const selectedTrailNode =
    trailNodes.find((n) => n.id === selectedStageId) ?? trailNodes[0];
  const selectedEncounter = selectedTrailNode
    ? chapterEncountersMap.get(selectedTrailNode.id) ?? null
    : null;
  const isSelectedUnlocked =
    selectedTrailNode?.status === 'cleared' ||
    selectedTrailNode?.status === 'current';

  const regionById = useMemo(() => {
    const map: Record<ChapterId, ContinentRegionProgress> = {
      meadow: regionsProgress[0],
      clockwork: regionsProgress[1],
      citadel: regionsProgress[2],
    };
    return map;
  }, [regionsProgress]);

  if (subView === 'overview') {
    return (
      <section
        aria-label="Bản đồ tổng quan Lục Địa Lexiconia"
        className="pixel-panel p-4 sm:p-5 space-y-4"
      >
        {/* Continent Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-amber-400 font-pixel text-sm sm:text-base">
              <Compass className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>LỤC ĐỊA LEXICONIA · 3 CHƯƠNG (108 ẢI)</span>
            </div>
            <p className="text-xs sm:text-sm text-slate-300">
              Chọn một vùng đất để bước vào Con Đường 36 Ải. Vượt Boss cuối vùng
              để xua tan sương mù mở chương tiếp theo.
            </p>
          </div>
          <div className="flex items-center gap-2.5 shrink-0">
            <span className="px-2.5 py-1 bg-[#121624] border border-[#343e5c] text-xs font-mono-num text-amber-300">
              Tổng tiến độ: {totalClearedStages}/108 ải
            </span>
            <button
              type="button"
              onClick={() => {
                const heroRegion =
                  regionsProgress.find((r) => r.hasCurrentHero) ??
                  regionsProgress[0];
                handleOpenRegion(heroRegion);
              }}
              className="pixel-btn px-3 py-1.5 bg-amber-500 hover:bg-amber-400 text-[#121624] text-xs font-bold whitespace-nowrap cursor-pointer"
            >
              Tới ải hiện tại
            </button>
          </div>
        </div>

        {lockedNotice && (
          <div
            role="status"
            className="px-3.5 py-2.5 bg-rose-950/60 border border-rose-500/70 text-rose-200 text-xs sm:text-sm flex items-center justify-between gap-3"
          >
            <span className="flex items-center gap-2">
              <Lock className="w-4 h-4 shrink-0 text-rose-400" />
              {lockedNotice}
            </span>
            <button
              type="button"
              onClick={() => setLockedNotice(null)}
              className="text-xs font-bold underline cursor-pointer shrink-0"
            >
              Đóng
            </button>
          </div>
        )}

        {/* Interactive SVG Continent Map */}
        <div className="relative bg-[#0c101d] border-2 border-[#343e5c] overflow-hidden">
          <svg
            viewBox={`0 0 ${CONTINENT_VIEWBOX.width} ${CONTINENT_VIEWBOX.height}`}
            role="img"
            aria-label="Bản đồ lục địa 3 vùng đất Lexiconia"
            className="w-full h-auto block select-none"
          >
            <defs>
              <radialGradient id="oceanGlow" cx="50%" cy="48%" r="62%">
                <stop offset="0%" stopColor="#1a2440" />
                <stop offset="100%" stopColor="#0a0e1a" />
              </radialGradient>
              <linearGradient id="meadowLand" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#14532d" />
                <stop offset="55%" stopColor="#166534" />
                <stop offset="100%" stopColor="#064e3b" />
              </linearGradient>
              <linearGradient id="clockworkLand" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#78350f" />
                <stop offset="55%" stopColor="#92400e" />
                <stop offset="100%" stopColor="#451a03" />
              </linearGradient>
              <linearGradient id="citadelLand" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#3b0764" />
                <stop offset="55%" stopColor="#4c0519" />
                <stop offset="100%" stopColor="#18181b" />
              </linearGradient>
              <filter id="routeGlow" x="-20%" y="-20%" width="140%" height="140%">
                <feGaussianBlur stdDeviation="3" result="blur" />
                <feMerge>
                  <feMergeNode in="blur" />
                  <feMergeNode in="SourceGraphic" />
                </feMerge>
              </filter>
            </defs>

            {/* Ocean & Pixel Cartography Grid */}
            <rect
              x="0"
              y="0"
              width={CONTINENT_VIEWBOX.width}
              height={CONTINENT_VIEWBOX.height}
              fill="url(#oceanGlow)"
            />
            {[90, 180, 270, 360].map((y) => (
              <line
                key={`lat-${y}`}
                x1="0"
                y1={y}
                x2={CONTINENT_VIEWBOX.width}
                y2={y}
                stroke="#1e293b"
                strokeWidth="1"
                strokeDasharray="4 6"
              />
            ))}
            {[150, 300, 450, 600, 750].map((x) => (
              <line
                key={`lon-${x}`}
                x1={x}
                y1="0"
                x2={x}
                y2={CONTINENT_VIEWBOX.height}
                stroke="#1e293b"
                strokeWidth="1"
                strokeDasharray="4 6"
              />
            ))}

            {/* Decorative Compass Rose */}
            <g transform="translate(830, 65)" opacity="0.55">
              <circle
                cx="0"
                cy="0"
                r="24"
                fill="#121624"
                stroke="#475569"
                strokeWidth="1.5"
              />
              <polygon points="0,-20 5,-4 0,-8 -5,-4" fill="#f59e0b" />
              <polygon points="0,20 4,4 0,8 -4,4" fill="#64748b" />
              <polygon points="20,0 4,4 8,0 4,-4" fill="#64748b" />
              <polygon points="-20,0 -4,4 -8,0 -4,-4" fill="#64748b" />
              <text
                x="0"
                y="-26"
                textAnchor="middle"
                fill="#fbbf24"
                fontSize="9"
                fontFamily="monospace"
                fontWeight="bold"
              >
                N
              </text>
            </g>

            {/* REGION 1: Thảo Nguyên Khởi Nguyên (Meadow Island + Trees) */}
            <g>
              <path
                d="M 55 275 Q 72 195 160 185 Q 252 178 292 232 Q 315 285 268 335 Q 190 368 100 342 Q 48 320 55 275 Z"
                fill="url(#meadowLand)"
                stroke="#34d399"
                strokeWidth="2.5"
              />
              {/* Rolling emerald hills */}
              <path
                d="M 92 285 Q 132 248 176 282 Q 214 252 256 288"
                fill="none"
                stroke="#34d399"
                strokeOpacity="0.45"
                strokeWidth="3"
              />
              {/* Pixel Ancient Trees */}
              <g transform="translate(105, 224)" shapeRendering="crispEdges">
                <rect x="6" y="16" width="4" height="10" fill="#78350f" />
                <rect x="0" y="6" width="16" height="10" fill="#10b981" />
                <rect x="3" y="0" width="10" height="8" fill="#34d399" />
              </g>
              <g transform="translate(222, 212)" shapeRendering="crispEdges">
                <rect x="7" y="18" width="5" height="12" fill="#78350f" />
                <rect x="0" y="6" width="19" height="12" fill="#059669" />
                <rect x="4" y="0" width="11" height="8" fill="#6ee7b7" />
              </g>
              <g transform="translate(132, 294)" shapeRendering="crispEdges">
                <rect x="5" y="12" width="4" height="8" fill="#78350f" />
                <rect x="1" y="4" width="12" height="8" fill="#10b981" />
                <rect x="3" y="0" width="8" height="5" fill="#34d399" />
              </g>
            </g>

            {/* REGION 2: Chợ Đồng Hồ Hoàng Hôn (Clockwork Island + Gears & Tower) */}
            <g opacity={regionById.clockwork.unlocked ? 1 : 0.45}>
              <path
                d="M 342 175 Q 355 100 448 86 Q 545 80 578 145 Q 596 205 538 242 Q 445 268 370 232 Q 332 210 342 175 Z"
                fill="url(#clockworkLand)"
                stroke={regionById.clockwork.unlocked ? '#fbbf24' : '#475569'}
                strokeWidth="2.5"
              />
              {/* Pixel Clock Tower */}
              <g transform="translate(494, 102)" shapeRendering="crispEdges">
                <rect x="6" y="12" width="18" height="44" fill="#b45309" />
                <rect x="3" y="6" width="24" height="6" fill="#d97706" />
                <polygon points="15,-4 28,6 2,6" fill="#f59e0b" />
                <circle cx="15" cy="24" r="6" fill="#fef3c7" stroke="#78350f" strokeWidth="1.5" />
                <line x1="15" y1="24" x2="15" y2="20" stroke="#121624" strokeWidth="1.5" />
                <line x1="15" y1="24" x2="18" y2="24" stroke="#121624" strokeWidth="1.5" />
              </g>
              {/* Decorative Brass Gear */}
              <g transform="translate(396, 152)">
                <circle
                  cx="0"
                  cy="0"
                  r="14"
                  fill="none"
                  stroke="#fbbf24"
                  strokeWidth="4"
                  strokeDasharray="5 3"
                />
                <circle cx="0" cy="0" r="5" fill="#fef08a" />
              </g>
            </g>

            {/* REGION 3: Thành Trì Hắc Diện (Obsidian Citadel + Fortress) */}
            <g opacity={regionById.citadel.unlocked ? 1 : 0.4}>
              <path
                d="M 624 238 Q 642 152 732 146 Q 828 146 858 214 Q 872 288 812 332 Q 724 358 648 318 Q 612 290 624 238 Z"
                fill="url(#citadelLand)"
                stroke={regionById.citadel.unlocked ? '#fb7185' : '#475569'}
                strokeWidth="2.5"
              />
              {/* Obsidian Fortress Spires */}
              <g transform="translate(756, 158)" shapeRendering="crispEdges">
                <rect x="4" y="24" width="38" height="30" fill="#27272a" />
                <rect x="0" y="12" width="12" height="42" fill="#3f3f46" />
                <rect x="34" y="12" width="12" height="42" fill="#3f3f46" />
                <rect x="16" y="4" width="14" height="50" fill="#18181b" />
                <polygon points="23,-8 31,4 15,4" fill="#f43f5e" />
                <rect x="20" y="38" width="6" height="16" fill="#be123c" />
                <rect x="4" y="20" width="4" height="5" fill="#fb7185" />
                <rect x="38" y="20" width="4" height="5" fill="#fb7185" />
              </g>
              {/* Volcanic Fissure Glow */}
              <path
                d="M 656 286 L 688 274 L 712 290 L 748 278"
                fill="none"
                stroke="#f43f5e"
                strokeWidth="2"
                strokeOpacity="0.7"
              />
            </g>

            {/* Glowing Connecting Routes between Regions */}
            {CONTINENT_CONNECTIONS.map((conn) => {
              const fromReg = regionById[conn.from];
              const toReg = regionById[conn.to];
              const pathD = `M ${fromReg.x} ${fromReg.y} Q ${conn.controlX} ${conn.controlY} ${toReg.x} ${toReg.y}`;
              const routeProgress = fromReg.clearedCount / STAGES_PER_CHAPTER;
              const isLit = routeProgress > 0;
              return (
                <g key={conn.id}>
                  {/* Base dashed route */}
                  <path
                    d={pathD}
                    fill="none"
                    stroke="#334155"
                    strokeWidth="6"
                    strokeLinecap="round"
                    strokeDasharray="8 8"
                  />
                  {/* Progressive glowing overlay */}
                  {isLit && (
                    <path
                      d={pathD}
                      fill="none"
                      stroke={toReg.unlocked ? '#fbbf24' : fromReg.accentColor}
                      strokeWidth="4.5"
                      strokeLinecap="round"
                      pathLength={100}
                      strokeDasharray={`${Math.max(8, Math.round(routeProgress * 100))} 100`}
                      filter="url(#routeGlow)"
                    />
                  )}
                </g>
              );
            })}

            {/* Fog of War Overlays for Locked Regions */}
            {regionsProgress
              .filter((r) => !r.unlocked)
              .map((region) => (
                <g
                  key={`fog-${region.id}`}
                  pointerEvents="none"
                  opacity="0.82"
                >
                  <ellipse
                    cx={region.x}
                    cy={region.y}
                    rx="116"
                    ry="78"
                    fill="#090d18"
                    fillOpacity="0.65"
                  />
                  <ellipse
                    cx={region.x - 36}
                    cy={region.y - 18}
                    rx="46"
                    ry="22"
                    fill="#1e293b"
                    fillOpacity="0.55"
                  />
                  <ellipse
                    cx={region.x + 38}
                    cy={region.y + 18}
                    rx="52"
                    ry="24"
                    fill="#1e293b"
                    fillOpacity="0.55"
                  />
                </g>
              ))}

            {/* Clickable Region Landmarks & Hero Pin */}
            {regionsProgress.map((region) => {
              const isSelected = region.id === selectedChapter;
              return (
                <g
                  key={region.id}
                  transform={`translate(${region.x}, ${region.y})`}
                  onClick={() => handleOpenRegion(region)}
                  role="button"
                  tabIndex={0}
                  aria-label={`${region.nameVi} (${region.clearedCount}/${region.totalStages} ải)${
                    region.unlocked ? '' : ' - Đang khóa'
                  }`}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      handleOpenRegion(region);
                    }
                  }}
                  className="cursor-pointer focus:outline-none"
                >
                  {/* Outer glow ring */}
                  <circle
                    cx="0"
                    cy="0"
                    r={isSelected ? 30 : 25}
                    fill={region.unlocked ? '#121624' : '#0f172a'}
                    stroke={region.unlocked ? region.accentColor : '#475569'}
                    strokeWidth={isSelected ? 3.5 : 2.5}
                  />
                  <circle
                    cx="0"
                    cy="0"
                    r="18"
                    fill={region.unlocked ? region.accentColor : '#1e293b'}
                    fillOpacity={region.unlocked ? 0.22 : 0.7}
                  />

                  {/* Center Chapter Number or Lock */}
                  <text
                    x="0"
                    y="5"
                    textAnchor="middle"
                    fill={region.unlocked ? '#f8fafc' : '#94a3b8'}
                    fontSize="13"
                    fontWeight="bold"
                    fontFamily="monospace"
                  >
                    {region.unlocked ? `CH.${region.order}` : '🔒'}
                  </text>

                  {/* Blinking Knight Pin for Current Hero Position */}
                  {region.hasCurrentHero && (
                    <g transform="translate(0, -44)">
                      <circle
                        cx="0"
                        cy="0"
                        r="14"
                        fill="#f59e0b"
                        fillOpacity="0.28"
                        className="animate-ping motion-reduce:animate-none"
                      />
                      <rect
                        x="-14"
                        y="-13"
                        width="28"
                        height="22"
                        rx="3"
                        fill="#f59e0b"
                        stroke="#121624"
                        strokeWidth="2"
                      />
                      <text
                        x="0"
                        y="3"
                        textAnchor="middle"
                        fontSize="13"
                        fill="#121624"
                        fontWeight="bold"
                      >
                        ⚔️
                      </text>
                      <polygon points="-5,9 5,9 0,16" fill="#f59e0b" />
                    </g>
                  )}

                  {/* Region Label Plate */}
                  <g transform="translate(0, 48)">
                    <rect
                      x="-96"
                      y="-14"
                      width="192"
                      height="38"
                      rx="3"
                      fill="#121624"
                      fillOpacity="0.94"
                      stroke={region.unlocked ? region.accentColor : '#334155'}
                      strokeWidth="1.5"
                    />
                    <text
                      x="0"
                      y="1"
                      textAnchor="middle"
                      fill={region.unlocked ? '#ffffff' : '#94a3b8'}
                      fontSize="11.5"
                      fontWeight="bold"
                    >
                      {region.nameVi}
                    </text>
                    <text
                      x="0"
                      y="16"
                      textAnchor="middle"
                      fill={region.unlocked ? '#fbbf24' : '#64748b'}
                      fontSize="10"
                      fontFamily="monospace"
                    >
                      {region.unlocked
                        ? `${region.cefrLevel} · ${region.clearedCount}/${region.totalStages} ải (${region.completionPercent}%)`
                        : 'Chưa mở khóa · Hạ Boss trước'}
                    </text>
                  </g>
                </g>
              );
            })}
          </svg>
        </div>

        {/* 3 Region Quick-Tap Cards (Mobile & PC Accessible) */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
          {regionsProgress.map((region) => (
            <button
              key={region.id}
              type="button"
              onClick={() => handleOpenRegion(region)}
              className={`battle-touch-btn text-left p-4 border-2 transition-colors cursor-pointer space-y-2.5 ${
                !region.unlocked
                  ? 'bg-[#121624]/80 border-[#28314b] opacity-75 hover:border-slate-500'
                  : region.hasCurrentHero
                    ? 'bg-[#1c2236] border-amber-400/85 hover:bg-[#242c46]'
                    : 'bg-[#1c2236] border-[#343e5c] hover:border-amber-400/60 hover:bg-[#242c46]'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div
                    className="text-[11px] font-mono-num font-bold"
                    style={{
                      color: region.unlocked ? region.accentColor : '#94a3b8',
                    }}
                  >
                    CHƯƠNG {region.order} · {region.cefrLevel}
                  </div>
                  <div className="font-pixel text-sm text-white mt-0.5">
                    {region.nameVi}
                  </div>
                </div>
                {region.hasCurrentHero ? (
                  <span className="px-2 py-0.5 bg-amber-500/20 border border-amber-400 text-amber-300 text-[10px] font-bold shrink-0">
                    📍 Ải {region.currentStageNumber}
                  </span>
                ) : !region.unlocked ? (
                  <Lock className="w-4 h-4 text-slate-400 shrink-0" />
                ) : region.isCompleted ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                ) : null}
              </div>

              <p className="text-xs text-slate-300 leading-relaxed">
                {region.subtitleVi}
              </p>

              <div className="space-y-1">
                <div className="flex items-center justify-between text-[11px] font-mono-num text-slate-300">
                  <span>{region.terrainLabelVi}</span>
                  <span>
                    {region.clearedCount}/{region.totalStages} (
                    {region.completionPercent}%)
                  </span>
                </div>
                <div className="h-2 bg-[#121624] border border-[#343e5c] overflow-hidden">
                  <div
                    className="h-full transition-all duration-300"
                    style={{
                      width: `${region.completionPercent}%`,
                      backgroundColor: region.unlocked
                        ? region.accentColor
                        : '#475569',
                    }}
                  />
                </div>
              </div>
            </button>
          ))}
        </div>
      </section>
    );
  }

  // === SUB-VIEW 2: CON ĐƯỜNG CHƯƠNG (36 ẢI NGOẰN NGOÈO) ===
  return (
    <section
      aria-label={`Con đường 36 ải ${activeRegion.nameVi}`}
      className="pixel-panel p-4 sm:p-5 space-y-4"
    >
      {/* Trail Header Bar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 border-b border-[#343e5c] pb-3.5">
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => {
              playClick();
              triggerHaptic('tap', hapticsEnabled);
              setSubView('overview');
            }}
            className="pixel-btn inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#262e47] hover:bg-[#323d5e] border-[#4b5b87] text-slate-100 text-xs font-bold cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Tổng Quan Lục Địa</span>
          </button>

          <div>
            <div className="font-pixel text-sm sm:text-base text-white flex items-center gap-2">
              <span>{activeRegion.nameVi}</span>
              <span
                className="text-[11px] font-mono-num px-1.5 py-0.5 bg-[#121624] border"
                style={{
                  color: activeRegion.accentColor,
                  borderColor: activeRegion.accentColor,
                }}
              >
                {activeRegion.clearedCount}/{activeRegion.totalStages} ải
              </span>
            </div>
            <div className="text-xs text-slate-400">
              {activeRegion.cefrLevel} · Kéo ngang hoặc bấm vào bất kỳ ải nào để
              xem trước quái và vào trận.
            </div>
          </div>
        </div>

        {/* Chapter Switcher + Quick Jump */}
        <div className="flex flex-wrap items-center gap-1.5">
          {regionsProgress.map((reg) => {
            const active = reg.id === selectedChapter;
            return (
              <button
                key={reg.id}
                type="button"
                disabled={!reg.unlocked}
                onClick={() => {
                  playClick();
                  triggerHaptic('tap', hapticsEnabled);
                  onSelectChapter(reg.id);
                }}
                className={`battle-touch-btn px-2.5 py-1.5 text-xs font-semibold border transition-colors cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${
                  active
                    ? 'bg-amber-500 border-amber-300 text-[#121624] font-bold'
                    : 'bg-[#121624] border-[#343e5c] text-slate-300 hover:border-amber-400/60'
                }`}
              >
                Ch.{reg.order} {!reg.unlocked && '🔒'}
              </button>
            );
          })}
          <button
            type="button"
            onClick={() => {
              const target =
                trailNodes.find((n) => n.status === 'current') ?? trailNodes[0];
              if (target) {
                setSelectedStageId(target.id);
                scrollToStageNode(target, true);
              }
            }}
            className="battle-touch-btn px-2.5 py-1.5 text-xs font-semibold bg-[#121624] border border-amber-400/60 text-amber-300 hover:bg-[#262e47] cursor-pointer"
          >
            📍 Ải hiện tại
          </button>
          <button
            type="button"
            onClick={() => {
              const bossNode = trailNodes[trailNodes.length - 1];
              if (bossNode) {
                setSelectedStageId(bossNode.id);
                scrollToStageNode(bossNode, true);
              }
            }}
            className="battle-touch-btn px-2.5 py-1.5 text-xs font-semibold bg-[#121624] border border-rose-400/60 text-rose-300 hover:bg-[#262e47] cursor-pointer"
          >
            👑 Boss 36
          </button>
        </div>
      </div>

      {/* Scrollable 36-Stage Winding Pixel Trail */}
      <div className="relative bg-[#0c101d] border-2 border-[#343e5c]">
        <div
          ref={trailScrollRef}
          className="overflow-x-auto pb-2"
          style={{ WebkitOverflowScrolling: 'touch' }}
        >
          <svg
            viewBox={`0 0 ${TRAIL_VIEWBOX.width} ${TRAIL_VIEWBOX.height}`}
            width={TRAIL_VIEWBOX.width}
            height={TRAIL_VIEWBOX.height}
            role="img"
            aria-label={`Đường mòn 36 ải ${activeRegion.nameVi}`}
            className="block select-none"
          >
            <defs>
              <linearGradient id="trailBgMeadow" x1="0%" y1="0%" x2="0%" y2="100%">
                <stop offset="0%" stopColor="#0e1b22" />
                <stop offset="100%" stopColor="#0a1614" />
              </linearGradient>
              <linearGradient id="trailBgClockwork" x1="0%" y1="0%" x2="0%" y2="100%">
                <stop offset="0%" stopColor="#1c1512" />
                <stop offset="100%" stopColor="#120e18" />
              </linearGradient>
              <linearGradient id="trailBgCitadel" x1="0%" y1="0%" x2="0%" y2="100%">
                <stop offset="0%" stopColor="#1b0e1e" />
                <stop offset="100%" stopColor="#0e0b16" />
              </linearGradient>
            </defs>

            {/* Biome-specific Canvas Background */}
            <rect
              x="0"
              y="0"
              width={TRAIL_VIEWBOX.width}
              height={TRAIL_VIEWBOX.height}
              fill={
                selectedChapter === 'meadow'
                  ? 'url(#trailBgMeadow)'
                  : selectedChapter === 'clockwork'
                    ? 'url(#trailBgClockwork)'
                    : 'url(#trailBgCitadel)'
              }
            />

            {/* Subtle repeating biome silhouettes */}
            {Array.from({ length: 14 }).map((_, i) => {
              const bx = 90 + i * 190;
              if (selectedChapter === 'meadow') {
                return (
                  <g key={`scenery-${i}`} opacity="0.22" transform={`translate(${bx}, 44)`}>
                    <rect x="6" y="18" width="4" height="12" fill="#78350f" />
                    <rect x="0" y="6" width="16" height="12" fill="#10b981" />
                    <rect x="3" y="0" width="10" height="7" fill="#34d399" />
                  </g>
                );
              }
              if (selectedChapter === 'clockwork') {
                return (
                  <g key={`scenery-${i}`} opacity="0.2" transform={`translate(${bx}, 58)`}>
                    <circle
                      cx="0"
                      cy="0"
                      r="18"
                      fill="none"
                      stroke="#f59e0b"
                      strokeWidth="4"
                      strokeDasharray="6 4"
                    />
                    <circle cx="0" cy="0" r="6" fill="#fbbf24" />
                  </g>
                );
              }
              return (
                <g key={`scenery-${i}`} opacity="0.22" transform={`translate(${bx}, 38)`}>
                  <polygon points="10,0 20,26 0,26" fill="#be123c" />
                  <polygon points="24,8 32,26 16,26" fill="#7e22ce" />
                </g>
              );
            })}

            {/* Base Winding Trail Path */}
            <path
              d={fullTrailPath}
              fill="none"
              stroke="#25304a"
              strokeWidth="12"
              strokeLinecap="round"
            />
            <path
              d={fullTrailPath}
              fill="none"
              stroke="#475569"
              strokeWidth="3"
              strokeDasharray="7 7"
              strokeLinecap="round"
            />

            {/* Lit Cleared Progress Trail */}
            {litTrailPath && (
              <path
                d={litTrailPath}
                fill="none"
                stroke={activeRegion.accentColor}
                strokeWidth="6"
                strokeLinecap="round"
              />
            )}

            {/* 36 Stage Nodes */}
            {trailNodes.map((node) => {
              const isSelected = node.id === selectedTrailNode?.id;
              const radius = node.isBoss ? 24 : node.isElite ? 19 : 15;
              const isCleared = node.status === 'cleared';
              const isCurrent = node.status === 'current';
              const fill = isCleared
                ? node.isBoss
                  ? '#be123c'
                  : '#065f46'
                : isCurrent
                  ? '#b45309'
                  : '#182034';
              const stroke = isSelected
                ? '#fef08a'
                : isCurrent
                  ? '#fbbf24'
                  : isCleared
                    ? '#34d399'
                    : node.isBoss
                      ? '#f43f5e'
                      : node.isElite
                        ? '#f59e0b'
                        : '#3b486b';

              return (
                <g
                  key={node.id}
                  transform={`translate(${node.x}, ${node.y})`}
                  onClick={() => {
                    playClick();
                    triggerHaptic('tap', hapticsEnabled);
                    setSelectedStageId(node.id);
                  }}
                  role="button"
                  tabIndex={0}
                  aria-label={`Ải ${node.stageNumber}${
                    node.isBoss
                      ? ' Boss Chương'
                      : node.isElite
                        ? ' Tinh Anh'
                        : ''
                  } - ${
                    isCleared
                      ? 'Đã vượt'
                      : isCurrent
                        ? 'Hiện tại'
                        : 'Chưa mở'
                  }`}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      setSelectedStageId(node.id);
                    }
                  }}
                  className="cursor-pointer focus:outline-none"
                >
                  {/* Selection / Current Pulse Halo */}
                  {(isCurrent || isSelected) && (
                    <circle
                      cx="0"
                      cy="0"
                      r={radius + 8}
                      fill="none"
                      stroke={isCurrent ? '#fbbf24' : '#38bdf8'}
                      strokeWidth="2.5"
                      strokeDasharray={isCurrent ? undefined : '4 3'}
                      opacity="0.85"
                    />
                  )}

                  {/* Node Circle */}
                  <circle
                    cx="0"
                    cy="0"
                    r={radius}
                    fill={fill}
                    stroke={stroke}
                    strokeWidth={isSelected || node.isBoss ? 3.5 : 2.5}
                  />

                  {/* Stage Number / Icon */}
                  <text
                    x="0"
                    y="4"
                    textAnchor="middle"
                    fill={
                      isCleared || isCurrent
                        ? '#ffffff'
                        : node.isBoss
                          ? '#fda4af'
                          : '#94a3b8'
                    }
                    fontSize={node.isBoss ? '13' : '11'}
                    fontFamily="monospace"
                    fontWeight="bold"
                  >
                    {node.isBoss ? '👑' : node.stageNumber}
                  </text>

                  {/* Elite / Boss Mini Tag */}
                  {node.isElite && (
                    <text
                      x="0"
                      y={radius + 14}
                      textAnchor="middle"
                      fill="#fbbf24"
                      fontSize="9"
                      fontFamily="monospace"
                      fontWeight="bold"
                    >
                      ★ TINH ANH
                    </text>
                  )}
                  {node.isBoss && (
                    <text
                      x="0"
                      y={radius + 15}
                      textAnchor="middle"
                      fill="#fb7185"
                      fontSize="10"
                      fontFamily="monospace"
                      fontWeight="bold"
                    >
                      BOSS 36
                    </text>
                  )}

                  {/* Cleared Checkmark Dot */}
                  {isCleared && (
                    <g transform={`translate(${radius - 3}, ${-radius + 3})`}>
                      <circle cx="0" cy="0" r="6" fill="#10b981" stroke="#121624" strokeWidth="1.5" />
                      <text
                        x="0"
                        y="3"
                        textAnchor="middle"
                        fill="#121624"
                        fontSize="8"
                        fontWeight="bold"
                      >
                        ✓
                      </text>
                    </g>
                  )}

                  {/* Current Hero Knight Marker */}
                  {isCurrent && (
                    <g transform={`translate(0, ${-radius - 22})`}>
                      <rect
                        x="-14"
                        y="-10"
                        width="28"
                        height="18"
                        rx="3"
                        fill="#f59e0b"
                        stroke="#121624"
                        strokeWidth="1.5"
                      />
                      <text
                        x="0"
                        y="3"
                        textAnchor="middle"
                        fontSize="11"
                        fill="#121624"
                        fontWeight="bold"
                      >
                        ⚔️
                      </text>
                    </g>
                  )}

                  {/* NPC Unlock Milestone Badge (Ải 3 Lyra, Ải 8 Aldric, Ải 36 Valerius) */}
                  {node.milestoneBadge && (
                    <g
                      transform={`translate(0, ${
                        node.y > 165 ? -radius - (isCurrent ? 44 : 24) : radius + (node.isBoss ? 30 : 20)
                      })`}
                    >
                      <rect
                        x="-38"
                        y="-10"
                        width="76"
                        height="19"
                        rx="3"
                        fill="#121624"
                        stroke={node.milestoneBadge.accentColor}
                        strokeWidth="1.5"
                      />
                      <text
                        x="0"
                        y="3"
                        textAnchor="middle"
                        fill={node.milestoneBadge.accentColor}
                        fontSize="9"
                        fontWeight="bold"
                      >
                        ★ {node.milestoneBadge.npcNameVi}
                      </text>
                    </g>
                  )}
                </g>
              );
            })}
          </svg>
        </div>

        {/* Trail Legend */}
        <div className="px-3.5 py-2 bg-[#121624] border-t border-[#2c3654] flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-slate-300">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 inline-block" />
            Đã vượt
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-amber-400 inline-block" />
            Ải hiện tại
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Star className="w-3 h-3 text-amber-400" />
            Tinh Anh (Ải 6, 12, 18, 24, 30)
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Crown className="w-3 h-3 text-rose-400" />
            Boss Chương (Ải 36)
          </span>
          {selectedChapter === 'meadow' && (
            <span className="inline-flex items-center gap-1.5 text-purple-300">
              <MapPin className="w-3 h-3" />
              Mốc NPC: Ải 3 (Lyra) · Ải 8 (Aldric) · Ải 36 (Valerius)
            </span>
          )}
        </div>
      </div>

      {/* Selected Stage Preview Card */}
      {selectedTrailNode && selectedEncounter && (
        <div className="pixel-panel-elevated p-4 sm:p-5 flex flex-col md:flex-row md:items-center justify-between gap-4 border-amber-400/60">
          <div className="flex items-start sm:items-center gap-4 min-w-0">
            <div className="w-20 h-20 sm:w-24 sm:h-24 bg-[#121624] border-2 border-[#343e5c] flex items-center justify-center shrink-0 relative">
              <MonsterSprite
                sprite={selectedEncounter.sprite}
                size={selectedEncounter.kind === 'boss' ? 84 : 72}
                className={
                  isSelectedUnlocked
                    ? 'animate-sprite-bob'
                    : 'grayscale opacity-50'
                }
              />
              {!isSelectedUnlocked && (
                <div className="absolute inset-0 bg-[#121624]/60 flex items-center justify-center">
                  <Lock className="w-5 h-5 text-slate-300" />
                </div>
              )}
            </div>

            <div className="space-y-1.5 min-w-0">
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className="font-mono-num font-bold px-2 py-0.5 bg-[#121624] border border-[#343e5c] text-amber-300">
                  Ải {selectedTrailNode.stageNumber}/{STAGES_PER_CHAPTER}
                </span>
                <span
                  className={`font-semibold ${
                    selectedEncounter.kind === 'boss'
                      ? 'text-rose-400'
                      : selectedEncounter.kind === 'elite'
                        ? 'text-amber-400'
                        : 'text-emerald-400'
                  }`}
                >
                  {selectedEncounter.kind === 'boss'
                    ? 'Boss Chương'
                    : selectedEncounter.kind === 'elite'
                      ? 'Quái Tinh Anh'
                      : 'Quái Thường'}
                </span>
                <span className="font-mono-num text-slate-400">
                  CEFR {selectedEncounter.cefrLevel}
                </span>
                {selectedTrailNode.status === 'cleared' && (
                  <span className="inline-flex items-center gap-1 text-emerald-400 font-semibold">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    Đã vượt
                  </span>
                )}
              </div>

              <h3 className="font-pixel text-base sm:text-lg text-white leading-snug">
                {selectedEncounter.nameVi}
              </h3>

              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs font-mono-num text-slate-300">
                <span className="inline-flex items-center gap-1 text-emerald-300">
                  <Shield className="w-3.5 h-3.5" />
                  HP {selectedEncounter.maxHp}
                </span>
                <span className="inline-flex items-center gap-1 text-rose-300">
                  <Swords className="w-3.5 h-3.5" />
                  ATK {selectedEncounter.atk}
                </span>
                <span>{getTotalQuestionCount(selectedEncounter)} câu hỏi</span>
                <span className="text-slate-400">
                  Parry {selectedEncounter.parryTimeSec ?? 15}s · Né{' '}
                  {selectedEncounter.dodgeTimeSec ?? 10}s
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-mono-num">
                <span className="text-sky-300">
                  +{selectedEncounter.rewardXp} EXP
                </span>
                <span className="inline-flex items-center gap-1 text-amber-300">
                  <Coins className="w-3.5 h-3.5" />+{selectedEncounter.rewardGold}{' '}
                  Vàng
                </span>
                <span className="inline-flex items-center gap-1 text-purple-300">
                  <Sparkles className="w-3.5 h-3.5" />+
                  {selectedEncounter.rewardShards} Mảnh Cổ Ngữ
                </span>
              </div>

              {selectedTrailNode.milestoneBadge && (
                <div
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-[#121624] border text-xs font-semibold"
                  style={{
                    color: selectedTrailNode.milestoneBadge.accentColor,
                    borderColor: selectedTrailNode.milestoneBadge.accentColor,
                  }}
                >
                  <Sparkles className="w-3.5 h-3.5 shrink-0" />
                  <span>
                    Mốc mở khóa {selectedTrailNode.milestoneBadge.fullNameVi} —{' '}
                    {selectedTrailNode.milestoneBadge.unlockAreaVi}
                  </span>
                </div>
              )}
            </div>
          </div>

          <div className="flex flex-col items-stretch sm:items-end gap-1.5 shrink-0">
            <button
              type="button"
              disabled={!isSelectedUnlocked}
              onClick={() => {
                if (!isSelectedUnlocked) return;
                triggerHaptic('tap', hapticsEnabled);
                onStartEncounter(selectedEncounter);
              }}
              className={`pixel-btn min-h-[46px] px-5 py-2.5 text-sm font-bold inline-flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${
                selectedEncounter.kind === 'boss'
                  ? 'bg-rose-500 hover:bg-rose-400 text-white'
                  : 'bg-amber-500 hover:bg-amber-400 text-[#121624]'
              }`}
            >
              {selectedEncounter.kind === 'boss' ? (
                <Flame className="w-4 h-4 shrink-0" />
              ) : (
                <Swords className="w-4 h-4 shrink-0" />
              )}
              <span>
                {isSelectedUnlocked ? '⚔️ Vào Trận Ngay' : '🔒 Chưa mở khóa'}
              </span>
            </button>
            {!isSelectedUnlocked && (
              <span className="text-[11px] text-slate-400 text-center sm:text-right">
                Vượt Ải {Math.max(1, selectedTrailNode.stageNumber - 1)} để mở
              </span>
            )}
          </div>
        </div>
      )}
    </section>
  );
};
