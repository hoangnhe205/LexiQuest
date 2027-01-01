import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  Coins,
  Gamepad2,
  Lightbulb,
  Loader2,
  MessageSquare,
  Mic,
  MicOff,
  RotateCcw,
  Send,
  Shield,
  Sparkles,
  Swords,
  Trophy,
  Volume2,
  X,
} from 'lucide-react';
import { useI18n } from '../contexts/I18nContext';
import {
  ROLEPLAY_DUEL_SCENARIOS,
  type RoleplayDuelCefr,
  type RoleplayDuelScenario,
  type RoleplayDuelScenarioId,
} from '../data/roleplayScenarios';
import { useVoiceRecognition } from '../hooks/useVoiceRecognition';
import type {
  RoleplayDuelTurnResponse,
  RoleplayGrade,
  RoleplayRubric,
} from '../server/roleplayDuel';
import type { HeroSaveState } from '../types/game';
import { apiUrl } from '../utils/apiConfig';
import { getEffectiveVoiceVolume } from '../utils/audioMixer';
import {
  playClick,
  playCrit,
  playDamage,
  playHit,
  playLevelUp,
  playVictory,
} from '../utils/sfx8bit';
import { useOptionalInputModality } from '../context/SpatialNavProvider';
import {
  buildGuidedReplyBlueprints,
  composeGuidedReply,
} from '../utils/gamepadFallbacks';

export interface RoleplayDuelCompletionPayload {
  scenarioId: RoleplayDuelScenarioId;
  averageScore: number;
  grade: RoleplayGrade;
  xpGained: number;
  goldGained: number;
  turnsPlayed: number;
  bossBroken: boolean;
}

interface RoleplayDuelModalProps {
  hero: HeroSaveState;
  onCompleteDuel: (payload: RoleplayDuelCompletionPayload) => void;
  onClose: () => void;
}

interface DuelBubble {
  id: string;
  role: 'npc' | 'user';
  text: string;
  turnNumber?: number;
  rubric?: RoleplayRubric;
  overallScore?: number;
  damage?: number;
  grade?: RoleplayGrade;
  feedback?: string;
  betterExpressionEn?: string;
}

const ARCHETYPE_BADGE: Record<string, string> = {
  clockwork: '⚙️',
  goblin: '👺',
  undead_knight: '🛡️',
  slime: '🍺',
  dragon_boss: '🐉',
};

const CEFR_BADGE_COLORS: Record<RoleplayDuelCefr, string> = {
  A2: 'border-emerald-400/70 text-emerald-300 bg-emerald-950/60',
  B1: 'border-sky-400/70 text-sky-300 bg-sky-950/60',
  B2: 'border-amber-400/70 text-amber-300 bg-amber-950/60',
  C1: 'border-rose-400/70 text-rose-300 bg-rose-950/60',
};

const GRADE_STYLES: Record<RoleplayGrade, string> = {
  S: 'border-amber-300 bg-amber-500/20 text-amber-200',
  A: 'border-emerald-400 bg-emerald-500/20 text-emerald-200',
  B: 'border-sky-400 bg-sky-500/20 text-sky-200',
  C: 'border-slate-400 bg-slate-600/20 text-slate-200',
};

function computeFinalGrade(avgScore: number): RoleplayGrade {
  if (avgScore >= 88) return 'S';
  if (avgScore >= 74) return 'A';
  if (avgScore >= 55) return 'B';
  return 'C';
}

function speakEnglishSample(text: string): void {
  try {
    if (
      typeof window === 'undefined' ||
      !('speechSynthesis' in window) ||
      typeof SpeechSynthesisUtterance === 'undefined'
    ) {
      return;
    }
    const voiceVolume = getEffectiveVoiceVolume();
    if (voiceVolume <= 0) return;
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = 'en-US';
    utter.rate = 0.96;
    utter.volume = voiceVolume;
    window.speechSynthesis.speak(utter);
  } catch {
    // Bỏ qua an toàn nếu iframe/trình duyệt chặn speechSynthesis
  }
}

export const RoleplayDuelModal: React.FC<RoleplayDuelModalProps> = ({
  hero,
  onCompleteDuel,
  onClose,
}) => {
  const { lang, t } = useI18n();
  const inputCtx = useOptionalInputModality();
  const [cefrFilter, setCefrFilter] = useState<'ALL' | RoleplayDuelCefr>('ALL');
  const [scenario, setScenario] = useState<RoleplayDuelScenario | null>(null);
  const [bubbles, setBubbles] = useState<DuelBubble[]>([]);
  const [currentTurn, setCurrentTurn] = useState(1);
  const [willpower, setWillpower] = useState(0);
  const [turnScores, setTurnScores] = useState<number[]>([]);
  const [inputText, setInputText] = useState('');
  const [openersVisible, setOpenersVisible] = useState(false);
  const [guidedMode, setGuidedMode] = useState<boolean>(
    () => inputCtx?.modality === 'gamepad'
  );
  const [selectedBlueprintIdx, setSelectedBlueprintIdx] = useState(0);
  const [selectedKeywordIdx, setSelectedKeywordIdx] = useState(0);
  const [sending, setSending] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [floatingDmg, setFloatingDmg] = useState<{
    id: number;
    damage: number;
    grade: RoleplayGrade;
  } | null>(null);
  const [summary, setSummary] = useState<RoleplayDuelCompletionPayload | null>(
    null
  );

  const voiceRec = useVoiceRecognition();
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const completionDispatchedRef = useRef(false);

  const clearedIds = useMemo(
    () => new Set(hero.clearedRoleplayScenarioIds ?? []),
    [hero.clearedRoleplayScenarioIds]
  );

  const filteredScenarios = useMemo(() => {
    if (cefrFilter === 'ALL') return ROLEPLAY_DUEL_SCENARIOS;
    return ROLEPLAY_DUEL_SCENARIOS.filter((s) => s.cefr === cefrFilter);
  }, [cefrFilter]);

  useEffect(() => {
    if (voiceRec.transcript) {
      setInputText(voiceRec.transcript);
    }
  }, [voiceRec.transcript]);

  useEffect(() => {
    scrollRef.current?.scrollTo({
      top: scrollRef.current.scrollHeight,
      behavior: 'smooth',
    });
  }, [bubbles, sending, summary]);

  useEffect(() => {
    return () => {
      voiceRec.stopListening();
      try {
        if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
          window.speechSynthesis.cancel();
        }
      } catch {
        // Ignore
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const usedKeywordsSet = useMemo(() => {
    if (!scenario) return new Set<string>();
    const combined = bubbles
      .filter((b) => b.role === 'user')
      .map((b) => b.text.toLowerCase())
      .join(' ');
    const matched = new Set<string>();
    for (const kw of scenario.targetKeywords) {
      const base = kw.toLowerCase();
      const stem = base.length > 4 ? base.slice(0, -1) : base;
      if (combined.includes(base) || combined.includes(stem)) {
        matched.add(kw);
      }
    }
    return matched;
  }, [bubbles, scenario]);

  const startScenario = (picked: RoleplayDuelScenario) => {
    playClick();
    completionDispatchedRef.current = false;
    setScenario(picked);
    setBubbles([
      {
        id: `npc-open-${picked.id}`,
        role: 'npc',
        text: picked.openingLineEn,
      },
    ]);
    setCurrentTurn(1);
    setWillpower(picked.bossWillpower);
    setTurnScores([]);
    setInputText('');
    setOpenersVisible(false);
    setErrorMsg(null);
    setFloatingDmg(null);
    setSummary(null);
    voiceRec.resetTranscript();
  };

  const handleToggleMic = () => {
    if (!voiceRec.isSupported) return;
    playClick();
    if (voiceRec.isListening) {
      voiceRec.stopListening();
    } else {
      voiceRec.startListening();
    }
  };

  useEffect(() => {
    if (inputCtx?.modality === 'gamepad') {
      setGuidedMode(true);
    }
  }, [inputCtx?.modality]);

  const guidedBlueprints = useMemo(
    () =>
      buildGuidedReplyBlueprints(
        scenario
          ? {
              titleEn: scenario.titleEn,
              npcName: scenario.npcName,
              missionGoalEn: scenario.missionGoalEn,
              targetKeywords: scenario.targetKeywords,
            }
          : undefined
      ),
    [scenario]
  );

  const activeBlueprint = guidedBlueprints[selectedBlueprintIdx] ?? guidedBlueprints[0];
  const composedGuidedText = activeBlueprint
    ? composeGuidedReply(activeBlueprint, selectedKeywordIdx)
    : '';

  const handleSendTurn = async (e?: React.FormEvent, overrideText?: string) => {
    e?.preventDefault();
    if (!scenario || sending || summary) return;
    const trimmed = (overrideText ?? inputText).trim();
    if (!trimmed) return;

    if (voiceRec.isListening) {
      voiceRec.stopListening();
    }
    setErrorMsg(null);
    setOpenersVisible(false);
    setSending(true);

    const turnBeingPlayed = currentTurn;
    const historyPayload = bubbles.map((b) => ({
      role: b.role,
      text: b.text,
    }));

    try {
      const res = await fetch(apiUrl('/api/roleplay/turn'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          scenarioId: scenario.id,
          turnNumber: turnBeingPlayed,
          maxTurns: scenario.maxTurns,
          userMessage: trimmed,
          history: historyPayload,
          uiLanguage: lang,
        }),
      });
      const data = (await res.json()) as RoleplayDuelTurnResponse & {
        error?: string;
      };
      if (!res.ok) {
        throw new Error(data.error || t('roleplayDuel.errorGeneric'));
      }

      const nextWillpower = Math.max(0, willpower - (data.damage || 0));
      setWillpower(nextWillpower);
      setFloatingDmg({
        id: Date.now(),
        damage: data.damage,
        grade: data.grade,
      });

      if (data.grade === 'S' || data.grade === 'A') {
        playCrit();
      } else if (data.grade === 'B') {
        playHit();
      } else {
        playDamage();
      }

      const userBubble: DuelBubble = {
        id: `user-${turnBeingPlayed}-${Date.now()}`,
        role: 'user',
        text: trimmed,
        turnNumber: turnBeingPlayed,
        rubric: data.rubric,
        overallScore: data.overallScore,
        damage: data.damage,
        grade: data.grade,
        feedback: data.feedback,
        betterExpressionEn: data.betterExpressionEn,
      };
      const npcBubble: DuelBubble = {
        id: `npc-${turnBeingPlayed}-${Date.now() + 1}`,
        role: 'npc',
        text: data.npcReplyEn,
        turnNumber: turnBeingPlayed,
      };

      const nextScores = [...turnScores, data.overallScore];
      setTurnScores(nextScores);
      setBubbles((prev) => [...prev, userBubble, npcBubble]);
      setInputText('');
      voiceRec.resetTranscript();

      const isEnded = data.isFinalTurn || turnBeingPlayed >= scenario.maxTurns;
      if (isEnded) {
        const avgScore = Math.round(
          nextScores.reduce((acc, s) => acc + s, 0) /
            Math.max(1, nextScores.length)
        );
        const finalGrade = computeFinalGrade(avgScore);
        const bossBroken = nextWillpower === 0;
        const cefrBonus =
          scenario.cefr === 'C1'
            ? 35
            : scenario.cefr === 'B2'
              ? 20
              : scenario.cefr === 'B1'
                ? 10
                : 0;
        const xpGained =
          55 + Math.round(avgScore * 0.65) + cefrBonus + (bossBroken ? 25 : 0);
        const goldGained =
          45 + Math.round(avgScore * 0.55) + cefrBonus + (bossBroken ? 20 : 0);

        const result: RoleplayDuelCompletionPayload = {
          scenarioId: scenario.id,
          averageScore: avgScore,
          grade: finalGrade,
          xpGained,
          goldGained,
          turnsPlayed: nextScores.length,
          bossBroken,
        };
        setSummary(result);
        if (!completionDispatchedRef.current) {
          completionDispatchedRef.current = true;
          onCompleteDuel(result);
          if (finalGrade === 'S' || finalGrade === 'A') {
            playLevelUp();
          } else {
            playVictory();
          }
        }
      } else {
        setCurrentTurn(turnBeingPlayed + 1);
      }
    } catch (err: unknown) {
      setErrorMsg(
        err instanceof Error ? err.message : t('roleplayDuel.errorGeneric')
      );
    } finally {
      setSending(false);
    }
  };

  const wpPercent =
    scenario && scenario.bossWillpower > 0
      ? Math.max(0, Math.min(100, (willpower / scenario.bossWillpower) * 100))
      : 0;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="roleplay-duel-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-50 bg-black/80 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4"
    >
      <div className="pixel-panel w-full max-w-4xl max-h-[92vh] bg-[#121624] border-2 border-amber-400/80 flex flex-col overflow-hidden shadow-[0_0_36px_rgba(251,191,36,0.2)]">
        {/* Top Modal Header */}
        <div className="flex items-center justify-between gap-3 px-4 sm:px-6 py-3.5 bg-[#181e30] border-b border-[#343e5c]">
          <div className="flex items-center gap-3 min-w-0">
            {scenario && (
              <button
                type="button"
                onClick={() => {
                  playClick();
                  setScenario(null);
                  setSummary(null);
                }}
                className="pixel-btn px-2.5 py-1.5 bg-[#121624] border-[#43507a] text-slate-200 hover:text-amber-300 text-xs font-bold shrink-0 cursor-pointer inline-flex items-center gap-1"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">{t('roleplayDuel.backBtn')}</span>
              </button>
            )}
            <div className="min-w-0">
              <h2
                id="roleplay-duel-title"
                className="font-pixel text-sm sm:text-base text-amber-300 truncate flex items-center gap-2"
              >
                <Swords className="w-4 h-4 shrink-0" />
                <span>
                  {scenario
                    ? lang === 'en'
                      ? scenario.titleEn
                      : scenario.titleVi
                    : t('roleplayDuel.title')}
                </span>
              </h2>
              {!scenario && (
                <p className="text-xs text-slate-400 truncate">
                  {t('roleplayDuel.subtitle')}
                </p>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label={t('roleplayDuel.closeBtn')}
            className="p-1.5 bg-[#121624] border border-[#343e5c] text-slate-300 hover:text-white hover:border-amber-400 cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Scenario Selection View */}
        {!scenario && (
          <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              {(['ALL', 'A2', 'B1', 'B2', 'C1'] as const).map((lvl) => {
                const active = cefrFilter === lvl;
                return (
                  <button
                    key={lvl}
                    type="button"
                    onClick={() => setCefrFilter(lvl)}
                    className={`pixel-btn px-3 py-1 text-xs font-bold cursor-pointer ${
                      active
                        ? 'bg-amber-500 text-[#121624] border-amber-300'
                        : 'bg-[#181e30] border-[#343e5c] text-slate-300 hover:border-amber-400/60'
                    }`}
                  >
                    {lvl === 'ALL' ? t('roleplayDuel.filterAll') : `CEFR ${lvl}`}
                  </button>
                );
              })}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {filteredScenarios.map((sc) => {
                const isCleared = clearedIds.has(sc.id);
                const title = lang === 'en' ? sc.titleEn : sc.titleVi;
                const goal = lang === 'en' ? sc.missionGoalEn : sc.missionGoalVi;
                return (
                  <div
                    key={sc.id}
                    className="pixel-panel p-4 bg-[#181e30] border-[#343e5c] hover:border-amber-400/80 flex flex-col justify-between gap-3 transition-colors"
                  >
                    <div className="space-y-2.5">
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div className="w-10 h-10 bg-[#121624] border border-amber-400/60 flex items-center justify-center text-xl shrink-0">
                            {ARCHETYPE_BADGE[sc.bossArchetype] ?? '⚔️'}
                          </div>
                          <div className="min-w-0">
                            <h3 className="font-pixel text-xs sm:text-sm text-white truncate">
                              {title}
                            </h3>
                            <p className="text-[11px] text-slate-400 truncate">
                              {sc.npcName} · {sc.npcRole}
                            </p>
                          </div>
                        </div>

                        <span
                          className={`px-2 py-0.5 text-[10px] font-mono-num font-bold border shrink-0 ${
                            CEFR_BADGE_COLORS[sc.cefr]
                          }`}
                        >
                          {sc.cefr}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-mono-num">
                        <span className="px-2 py-0.5 bg-[#121624] border border-[#343e5c] text-sky-300">
                          {t('roleplayDuel.turnsBadge', { turns: sc.maxTurns })}
                        </span>
                        <span className="px-2 py-0.5 bg-[#121624] border border-[#343e5c] text-rose-300">
                          {t('roleplayDuel.willpowerBadge', { wp: sc.bossWillpower })}
                        </span>
                        {isCleared && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-emerald-950/70 border border-emerald-400/60 text-emerald-300 font-bold">
                            <CheckCircle2 className="w-3 h-3" />
                            {t('roleplayDuel.clearedBadge')}
                          </span>
                        )}
                      </div>

                      <p className="text-xs text-slate-300 leading-relaxed">
                        <strong className="text-amber-300">
                          {t('roleplayDuel.goalLabel')}{' '}
                        </strong>
                        {goal}
                      </p>

                      <div className="flex flex-wrap items-center gap-1">
                        {sc.targetKeywords.slice(0, 4).map((kw) => (
                          <span
                            key={kw}
                            className="px-1.5 py-0.5 text-[10px] font-mono-num bg-[#121624] border border-[#2c3654] text-slate-400"
                          >
                            #{kw}
                          </span>
                        ))}
                      </div>
                    </div>

                    <button
                      type="button"
                      data-testid={`roleplay-start-${sc.id}`}
                      onClick={() => startScenario(sc)}
                      className="pixel-btn w-full py-2 bg-amber-500 hover:bg-amber-400 text-[#121624] text-xs font-bold cursor-pointer"
                    >
                      {t('roleplayDuel.startBtn')}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Active Duel View */}
        {scenario && (
          <>
            {/* Boss Willpower & Turn HUD */}
            <div className="px-4 sm:px-6 py-3 bg-[#151b2d] border-b border-[#2c3654] space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-11 h-11 bg-[#121624] border-2 border-amber-400 flex items-center justify-center text-2xl shrink-0">
                    {ARCHETYPE_BADGE[scenario.bossArchetype] ?? '⚔️'}
                  </div>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-pixel text-xs sm:text-sm text-white">
                        {scenario.npcName}
                      </span>
                      <span
                        className={`px-1.5 py-0.5 text-[10px] font-mono-num font-bold border ${
                          CEFR_BADGE_COLORS[scenario.cefr]
                        }`}
                      >
                        {scenario.cefr}
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-400 truncate">
                      {scenario.npcRole}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {floatingDmg && (
                    <span
                      key={floatingDmg.id}
                      className="px-2.5 py-1 text-xs font-mono-num font-bold bg-rose-950/85 border border-rose-400 text-rose-200 animate-bounce"
                    >
                      {t('roleplayDuel.damageHit', {
                        dmg: floatingDmg.damage,
                        grade: floatingDmg.grade,
                      })}
                    </span>
                  )}
                  <span className="px-2.5 py-1 text-xs font-mono-num font-bold bg-[#121624] border border-sky-400/60 text-sky-300">
                    {t('roleplayDuel.turnCounter', {
                      current: Math.min(currentTurn, scenario.maxTurns),
                      max: scenario.maxTurns,
                    })}
                  </span>
                </div>
              </div>

              {/* Willpower HP Bar */}
              <div className="space-y-1">
                <div className="flex items-center justify-between text-[11px] font-mono-num">
                  <span className="text-amber-300 font-bold flex items-center gap-1">
                    <Shield className="w-3.5 h-3.5" />
                    {t('roleplayDuel.willpowerLabel')}
                  </span>
                  <span className="text-slate-200 font-bold">
                    {willpower} / {scenario.bossWillpower} WP
                  </span>
                </div>
                <div className="h-3.5 bg-[#0d101b] border border-[#343e5c] overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-rose-500 via-amber-400 to-emerald-400 transition-all duration-500 ease-out"
                    style={{ width: `${wpPercent}%` }}
                  />
                </div>
              </div>

              {/* Mission Goal & Keyword Chips */}
              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                <span className="text-slate-300">
                  <strong className="text-emerald-300">
                    {t('roleplayDuel.goalLabel')}{' '}
                  </strong>
                  {lang === 'en'
                    ? scenario.missionGoalEn
                    : scenario.missionGoalVi}
                </span>
                <div className="flex flex-wrap items-center gap-1">
                  {scenario.targetKeywords.map((kw) => {
                    const hit = usedKeywordsSet.has(kw);
                    return (
                      <span
                        key={kw}
                        className={`px-1.5 py-0.5 font-mono-num border transition-colors ${
                          hit
                            ? 'bg-emerald-950/80 border-emerald-400 text-emerald-300 font-bold'
                            : 'bg-[#121624] border-[#2c3654] text-slate-400'
                        }`}
                      >
                        {hit ? `✓ ${kw}` : kw}
                      </span>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Dialogue History */}
            <div
              ref={scrollRef}
              className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4 bg-[#101421]"
            >
              {bubbles.map((b) => {
                if (b.role === 'npc') {
                  return (
                    <div key={b.id} className="flex items-start gap-3 max-w-[90%]">
                      <div className="w-8 h-8 bg-[#181e30] border border-amber-400/70 flex items-center justify-center text-base shrink-0 mt-0.5">
                        {ARCHETYPE_BADGE[scenario.bossArchetype] ?? '⚔️'}
                      </div>
                      <div className="pixel-panel px-3.5 py-2.5 bg-[#181e30] border-amber-500/40 space-y-2">
                        <p className="text-xs sm:text-sm text-slate-100 leading-relaxed">
                          {b.text}
                        </p>
                        <button
                          type="button"
                          onClick={() => speakEnglishSample(b.text)}
                          className="inline-flex items-center gap-1 text-[11px] text-sky-300 hover:text-sky-200 cursor-pointer"
                        >
                          <Volume2 className="w-3.5 h-3.5" />
                          <span>{t('roleplayDuel.listenBtn')}</span>
                        </button>
                      </div>
                    </div>
                  );
                }

                return (
                  <div
                    key={b.id}
                    className="flex flex-col items-end gap-1.5 ml-auto max-w-[92%]"
                  >
                    <div className="pixel-panel px-3.5 py-2.5 bg-emerald-950/45 border-emerald-500/60 space-y-2 w-full sm:w-auto sm:min-w-[300px]">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[10px] font-mono-num text-emerald-300 font-bold">
                          {t('roleplayDuel.turnCounter', {
                            current: b.turnNumber ?? 1,
                            max: scenario.maxTurns,
                          })}
                        </span>
                        {b.grade && b.damage !== undefined && (
                          <span
                            className={`px-2 py-0.5 text-[10px] font-mono-num font-bold border ${
                              GRADE_STYLES[b.grade]
                            }`}
                          >
                            {t('roleplayDuel.damageHit', {
                              dmg: b.damage,
                              grade: b.grade,
                            })}
                          </span>
                        )}
                      </div>

                      <p className="text-xs sm:text-sm text-white leading-relaxed">
                        {b.text}
                      </p>

                      {b.rubric && (
                        <div className="flex flex-wrap gap-1.5 pt-1 border-t border-emerald-500/30 text-[10px] font-mono-num">
                          <span className="px-2 py-0.5 bg-[#121624] border border-[#343e5c] text-sky-300">
                            {t('roleplayDuel.rubricFluency')}: {b.rubric.fluency}
                          </span>
                          <span className="px-2 py-0.5 bg-[#121624] border border-[#343e5c] text-emerald-300">
                            {t('roleplayDuel.rubricGrammar')}: {b.rubric.grammar}
                          </span>
                          <span className="px-2 py-0.5 bg-[#121624] border border-[#343e5c] text-amber-300">
                            {t('roleplayDuel.rubricRelevance')}: {b.rubric.relevance}
                          </span>
                        </div>
                      )}

                      {b.feedback && (
                        <p className="text-xs text-slate-300 leading-relaxed">
                          {b.feedback}
                        </p>
                      )}

                      {b.betterExpressionEn && (
                        <div className="p-2.5 bg-[#121624] border border-sky-500/40 space-y-1">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[11px] font-bold text-sky-300">
                              {t('roleplayDuel.betterExpression')}
                            </span>
                            <button
                              type="button"
                              onClick={() =>
                                speakEnglishSample(b.betterExpressionEn!)
                              }
                              className="inline-flex items-center gap-1 text-[11px] text-amber-300 hover:text-amber-200 cursor-pointer"
                            >
                              <Volume2 className="w-3.5 h-3.5" />
                              <span>{t('roleplayDuel.listenBtn')}</span>
                            </button>
                          </div>
                          <p className="text-xs text-emerald-200 italic">
                            “{b.betterExpressionEn}”
                          </p>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}

              {sending && (
                <div className="flex items-center gap-2 text-xs text-amber-300 font-mono-num">
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>{t('roleplayDuel.sending')}</span>
                </div>
              )}

              {/* End-of-Duel Summary Card */}
              {summary && (
                <div className="pixel-panel p-5 bg-[#181e30] border-2 border-amber-400 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="space-y-1">
                      <div className="text-[11px] font-pixel text-emerald-300 uppercase">
                        {summary.bossBroken
                          ? t('roleplayDuel.bossBrokenBanner')
                          : t('roleplayDuel.duelCompleteBanner')}
                      </div>
                      <h3 className="font-pixel text-base text-white flex items-center gap-2">
                        <Trophy className="w-5 h-5 text-amber-400" />
                        <span>{t('roleplayDuel.summaryTitle')}</span>
                      </h3>
                    </div>

                    <div
                      className={`px-4 py-2 border-2 font-pixel text-xl ${
                        GRADE_STYLES[summary.grade]
                      }`}
                    >
                      {summary.grade}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                    <div className="p-3 bg-[#121624] border border-[#343e5c] space-y-1">
                      <div className="text-slate-400">
                        {t('roleplayDuel.avgScoreLabel')}
                      </div>
                      <div className="font-pixel text-lg text-sky-300 font-mono-num">
                        {summary.averageScore}/100
                      </div>
                    </div>
                    <div className="p-3 bg-[#121624] border border-[#343e5c] space-y-1">
                      <div className="text-slate-400">
                        {t('roleplayDuel.gradeLabel')}
                      </div>
                      <div className="font-pixel text-lg text-amber-300">
                        {summary.grade}
                      </div>
                    </div>
                    <div className="p-3 bg-[#121624] border border-[#343e5c] space-y-1">
                      <div className="text-slate-400 flex items-center gap-1">
                        <Coins className="w-3.5 h-3.5 text-amber-400" />
                        <span>{t('roleplayDuel.rewardsLabel')}</span>
                      </div>
                      <div className="font-pixel text-sm text-emerald-300 font-mono-num">
                        {t('roleplayDuel.xpGoldReward', {
                          xp: summary.xpGained,
                          gold: summary.goldGained,
                        })}
                      </div>
                    </div>
                  </div>

                  <div className="text-xs text-emerald-300 flex items-center gap-1.5">
                    <Sparkles className="w-4 h-4 shrink-0" />
                    <span>{t('roleplayDuel.speakingUpNote')}</span>
                  </div>

                  <div className="flex flex-wrap gap-2.5 pt-1">
                    <button
                      type="button"
                      onClick={() => startScenario(scenario)}
                      className="pixel-btn px-4 py-2 bg-amber-500 hover:bg-amber-400 text-[#121624] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>{t('roleplayDuel.replayBtn')}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        playClick();
                        setScenario(null);
                        setSummary(null);
                      }}
                      className="pixel-btn px-4 py-2 bg-[#121624] border-[#43507a] hover:border-sky-400 text-slate-200 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <MessageSquare className="w-3.5 h-3.5" />
                      <span>{t('roleplayDuel.changeScenarioBtn')}</span>
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Bottom Input Controls */}
            {!summary && (
              <div className="p-3 sm:p-4 bg-[#181e30] border-t border-[#343e5c] space-y-2.5">
                {errorMsg && (
                  <div className="px-3 py-2 bg-rose-950/70 border border-rose-500/60 text-rose-200 text-xs">
                    {errorMsg}
                  </div>
                )}

                {openersVisible && (
                  <div className="p-2.5 bg-[#121624] border border-amber-400/50 space-y-1.5">
                    <div className="text-[11px] font-semibold text-amber-300">
                      {t('roleplayDuel.openersTitle')}
                    </div>
                    <div className="flex flex-col gap-1.5">
                      {scenario.suggestedOpenersEn.map((opener, idx) => (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => {
                            setInputText(opener);
                            setOpenersVisible(false);
                          }}
                          className="text-left px-2.5 py-1.5 bg-[#181e30] hover:bg-[#232c45] border border-[#343e5c] text-xs text-slate-200 cursor-pointer"
                        >
                          “{opener}”
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {/* Wave 41 Fallback #2: Guided Reply Blueprints (Gamepad-friendly, 0 typing) */}
                {guidedMode && activeBlueprint && (
                  <div
                    data-testid="roleplay-guided-panel"
                    className="p-2.5 bg-[#121624] border-2 border-emerald-400/65 space-y-2.5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                      <span className="font-bold text-emerald-300 inline-flex items-center gap-1.5">
                        <Gamepad2 className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>{t('fallback.guidedReplyTitle')}</span>
                      </span>
                      <span className="text-slate-400">
                        {t('fallback.guidedReplyHint')}
                      </span>
                    </div>

                    <div className="grid grid-cols-3 gap-1.5">
                      {guidedBlueprints.map((bp, idx) => (
                        <button
                          key={bp.id}
                          type="button"
                          data-testid={`guided-stance-${bp.id}`}
                          onClick={() => {
                            playClick();
                            setSelectedBlueprintIdx(idx);
                            setSelectedKeywordIdx(0);
                          }}
                          className={`px-2 py-1.5 border text-[11px] font-bold cursor-pointer transition-colors ${
                            selectedBlueprintIdx === idx
                              ? 'bg-emerald-500 border-emerald-200 text-[#0b1915]'
                              : 'bg-[#181e30] border-[#343e5c] text-slate-200 hover:border-emerald-400/70'
                          }`}
                        >
                          {bp.icon} {lang === 'en' ? bp.labelEn : bp.labelVi}
                        </button>
                      ))}
                    </div>

                    <div className="flex flex-wrap gap-1.5">
                      {activeBlueprint.keywords.map((kw, idx) => (
                        <button
                          key={kw.id}
                          type="button"
                          data-testid={`guided-kw-${idx}`}
                          onClick={() => {
                            playClick();
                            setSelectedKeywordIdx(idx);
                          }}
                          className={`px-2.5 py-1 border text-[11px] font-semibold cursor-pointer ${
                            selectedKeywordIdx === idx
                              ? 'bg-amber-500/25 border-amber-400 text-amber-200'
                              : 'bg-[#181e30] border-[#343e5c] text-slate-300 hover:border-amber-400/60'
                          }`}
                        >
                          #{kw.keyword} · {kw.hintVi}
                        </button>
                      ))}
                    </div>

                    <div className="p-2 bg-[#181e30] border border-[#2f3b5c] flex flex-wrap items-center justify-between gap-2">
                      <p className="text-xs text-slate-100 italic flex-1 min-w-[180px]">
                        “{composedGuidedText}”
                      </p>
                      <button
                        type="button"
                        data-testid="guided-send-btn"
                        disabled={sending}
                        onClick={() => void handleSendTurn(undefined, composedGuidedText)}
                        className="pixel-btn px-3 py-1.5 bg-emerald-500 hover:bg-emerald-400 text-[#121624] text-xs font-bold cursor-pointer shrink-0 disabled:opacity-45"
                      >
                        {t('fallback.guidedSendBtn')}
                      </button>
                    </div>
                  </div>
                )}

                {voiceRec.isListening && (
                  <div className="text-[11px] text-rose-300 font-mono-num flex items-center gap-1.5 animate-pulse">
                    <Mic className="w-3.5 h-3.5" />
                    <span>{t('roleplayDuel.micListening')}</span>
                  </div>
                )}

                <form
                  onSubmit={handleSendTurn}
                  className="flex flex-wrap sm:flex-nowrap items-center gap-2"
                >
                  {voiceRec.isSupported && (
                    <button
                      type="button"
                      onClick={handleToggleMic}
                      title={
                        voiceRec.isListening
                          ? t('roleplayDuel.micStop')
                          : t('roleplayDuel.micStart')
                      }
                      className={`pixel-btn px-3 py-2.5 text-xs font-bold inline-flex items-center gap-1.5 shrink-0 cursor-pointer ${
                        voiceRec.isListening
                          ? 'bg-rose-500 border-rose-300 text-white animate-pulse'
                          : 'bg-[#121624] border-sky-400/70 text-sky-300 hover:bg-sky-950/50'
                      }`}
                    >
                      {voiceRec.isListening ? (
                        <MicOff className="w-4 h-4" />
                      ) : (
                        <Mic className="w-4 h-4" />
                      )}
                      <span className="hidden md:inline">
                        {voiceRec.isListening
                          ? t('roleplayDuel.micStop')
                          : t('roleplayDuel.micStart')}
                      </span>
                    </button>
                  )}

                  <button
                    type="button"
                    data-testid="roleplay-guided-toggle"
                    onClick={() => {
                      playClick();
                      setGuidedMode((v) => !v);
                    }}
                    className={`pixel-btn px-3 py-2.5 text-xs font-bold inline-flex items-center gap-1.5 shrink-0 cursor-pointer ${
                      guidedMode
                        ? 'bg-emerald-500/25 border-emerald-400 text-emerald-200'
                        : 'bg-[#121624] border-[#43507a] text-emerald-300 hover:border-emerald-400'
                    }`}
                  >
                    <Gamepad2 className="w-4 h-4" />
                    <span className="hidden sm:inline">
                      {guidedMode
                        ? t('fallback.switchToTyping')
                        : t('fallback.guidedToggleBtn')}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      playClick();
                      setOpenersVisible((v) => !v);
                    }}
                    className={`pixel-btn px-3 py-2.5 text-xs font-bold inline-flex items-center gap-1.5 shrink-0 cursor-pointer ${
                      openersVisible
                        ? 'bg-amber-500/25 border-amber-400 text-amber-200'
                        : 'bg-[#121624] border-[#43507a] text-amber-300 hover:border-amber-400'
                    }`}
                  >
                    <Lightbulb className="w-4 h-4" />
                    <span className="hidden sm:inline">
                      {t('roleplayDuel.openersBtn')}
                    </span>
                  </button>

                  <input
                    type="text"
                    data-testid="roleplay-duel-input"
                    value={inputText}
                    onChange={(e) => setInputText(e.target.value)}
                    disabled={sending}
                    placeholder={t('roleplayDuel.inputPlaceholder')}
                    className="flex-1 min-w-[180px] px-3 py-2.5 bg-[#121624] border border-[#343e5c] focus:border-amber-400 outline-none text-xs sm:text-sm text-white placeholder:text-slate-500"
                  />

                  <button
                    type="submit"
                    data-testid="roleplay-duel-send"
                    disabled={sending || !inputText.trim()}
                    className="pixel-btn px-4 py-2.5 bg-emerald-500 hover:bg-emerald-400 text-[#121624] text-xs font-bold inline-flex items-center gap-1.5 shrink-0 cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>{t('roleplayDuel.sendBtn')}</span>
                  </button>
                </form>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
};

export default RoleplayDuelModal;
