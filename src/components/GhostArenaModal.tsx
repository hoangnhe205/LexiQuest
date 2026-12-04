import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Award,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Crown,
  Link2,
  Loader2,
  Share2,
  Shield,
  Swords,
  X,
  XCircle,
  Zap,
} from 'lucide-react';
import { ENCOUNTERS } from '../data/gameData';
import type { HeroSaveState, ReadingChallenge } from '../types/game';
import {
  fetchGhostArenaBoard,
  getArenaRank,
  getSavedPlayerName,
  pickArenaQuestions,
  savePlayerName,
  syncGhostProfile,
  type GhostFighter,
} from '../utils/community';
import { decoratePlayerName } from '../utils/companionsAndAchievements';
import {
  createPvpChallenge,
  fetchPvpChallenge,
  recordPvpChallengeAttempt,
  type PvpChallengeRecord,
} from '../utils/social';
import { sfx } from '../utils/sound';
import { computeHeroStats, HERO_CLASSES } from '../utils/stats';

interface GhostArenaModalProps {
  hero: HeroSaveState;
  initialChallengeCode?: string | null;
  onClearInitialChallenge?: () => void;
  onArenaReward: (gold: number, xp: number) => void;
  onClose: () => void;
}

const ARENA_LOCAL_KEY = 'lexiquest_arena_stats_v1';

interface LocalArenaProfile {
  rating: number;
  wins: number;
  losses: number;
  avgAnswerMs: number;
  accuracyPct: number;
}

function loadLocalArena(): LocalArenaProfile {
  try {
    const raw = localStorage.getItem(ARENA_LOCAL_KEY);
    if (!raw) {
      return { rating: 1000, wins: 0, losses: 0, avgAnswerMs: 5500, accuracyPct: 75 };
    }
    return JSON.parse(raw) as LocalArenaProfile;
  } catch {
    return { rating: 1000, wins: 0, losses: 0, avgAnswerMs: 5500, accuracyPct: 75 };
  }
}

export const GhostArenaModal: React.FC<GhostArenaModalProps> = ({
  hero,
  initialChallengeCode,
  onClearInitialChallenge,
  onArenaReward,
  onClose,
}) => {
  const stats = useMemo(() => computeHeroStats(hero), [hero]);
  const [playerName, setPlayerName] = useState(() => getSavedPlayerName());
  const [myArena, setMyArena] = useState<LocalArenaProfile>(() => loadLocalArena());
  const [fighters, setFighters] = useState<GhostFighter[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Direct Challenge Link state
  const [challengeCodeInput, setChallengeCodeInput] = useState('');
  const [loadingChallenge, setLoadingChallenge] = useState(false);
  const [pendingChallenge, setPendingChallenge] = useState<PvpChallengeRecord | null>(
    null
  );
  const [activeChallenge, setActiveChallenge] = useState<PvpChallengeRecord | null>(
    null
  );
  const [creatingShareLink, setCreatingShareLink] = useState(false);
  const [createdShareInfo, setCreatedShareInfo] = useState<{
    code: string;
    shareUrl: string;
  } | null>(null);
  const [copiedLink, setCopiedLink] = useState(false);

  // Duel state
  const [stage, setStage] = useState<'LOBBY' | 'DUEL' | 'RESULT'>('LOBBY');
  const [opponent, setOpponent] = useState<GhostFighter | null>(null);
  const [questions, setQuestions] = useState<ReadingChallenge[]>([]);
  const [qIndex, setQIndex] = useState(0);
  const [duelStartMs, setDuelStartMs] = useState(0);
  const [elapsedMs, setElapsedMs] = useState(0);
  const [playerCorrect, setPlayerCorrect] = useState(0);
  const [pickedOption, setPickedOption] = useState<number | null>(null);
  const [resultSummary, setResultSummary] = useState<{
    won: boolean;
    playerScore: number;
    playerTotalMs: number;
    ghostScore: number;
    ghostCorrect: number;
    ghostTimeSec: number;
    playerTimeSec: number;
    ratingDelta: number;
    goldReward: number;
    xpReward: number;
  } | null>(null);

  const loadBoard = async () => {
    setLoading(true);
    const res = await fetchGhostArenaBoard();
    setFighters(res.fighters);
    if (res.error) setError(res.error);
    setLoading(false);
  };

  useEffect(() => {
    loadBoard();
  }, []);

  const handleFetchChallengeByCode = async (rawCode: string) => {
    setLoadingChallenge(true);
    setError(null);
    const res = await fetchPvpChallenge(rawCode);
    if (res.ok && res.challenge) {
      setPendingChallenge(res.challenge);
      setChallengeCodeInput('');
    } else {
      setError(res.message);
    }
    setLoadingChallenge(false);
  };

  useEffect(() => {
    if (initialChallengeCode) {
      handleFetchChallengeByCode(initialChallengeCode);
      onClearInitialChallenge?.();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialChallengeCode]);

  useEffect(() => {
    if (stage !== 'DUEL') return;
    const id = window.setInterval(() => {
      setElapsedMs(Date.now() - duelStartMs);
    }, 100);
    return () => window.clearInterval(id);
  }, [stage, duelStartMs]);

  const myRank = getArenaRank(myArena.rating);

  const startDuel = (target: GhostFighter) => {
    const cleanName = playerName.trim() || `HiệpSĩ_Lv${hero.level}`;
    setPlayerName(cleanName);
    savePlayerName(cleanName);

    sfx.heavyCharge(hero.soundEnabled);
    const qs = pickArenaQuestions(ENCOUNTERS, 5);
    setActiveChallenge(null);
    setCreatedShareInfo(null);
    setOpponent(target);
    setQuestions(qs);
    setQIndex(0);
    setPlayerCorrect(0);
    setPickedOption(null);
    setDuelStartMs(Date.now());
    setElapsedMs(0);
    setResultSummary(null);
    setStage('DUEL');
  };

  const startDirectChallengeDuel = (ch: PvpChallengeRecord) => {
    const cleanName = playerName.trim() || `HiệpSĩ_Lv${hero.level}`;
    setPlayerName(cleanName);
    savePlayerName(cleanName);

    sfx.heavyCharge(hero.soundEnabled);
    setActiveChallenge(ch);
    setPendingChallenge(null);
    setCreatedShareInfo(null);
    setOpponent({
      player_name: ch.creator_name,
      hero_level: ch.creator_level,
      hero_class: 'wordweaver',
      atk: 45,
      max_hp: 180,
      rating: 1200,
      wins: 0,
      losses: 0,
      avg_answer_ms: Math.round(
        ch.creator_time_ms / Math.max(1, ch.questions_json.length)
      ),
      accuracy_pct: Math.round(
        (ch.creator_correct / Math.max(1, ch.questions_json.length)) * 100
      ),
    });
    setQuestions(ch.questions_json);
    setQIndex(0);
    setPlayerCorrect(0);
    setPickedOption(null);
    setDuelStartMs(Date.now());
    setElapsedMs(0);
    setResultSummary(null);
    setStage('DUEL');
  };

  const finishDuel = async (finalCorrect: number, totalMs: number) => {
    if (!opponent) return;
    const totalQuestions = Math.max(1, questions.length);
    const playerAcc = Math.round((finalCorrect / totalQuestions) * 100);
    const avgMs = Math.max(800, Math.round(totalMs / totalQuestions));
    const playerSpeedBonus = Math.max(0, Math.round((35000 - totalMs) / 25));

    let ghostCorrect = 0;
    let ghostTotalMs = 0;
    let playerScore = 0;
    let ghostScore = 0;

    if (activeChallenge) {
      // Kèo Thách Đấu trực tiếp: tính điểm công bằng thuần tốc độ + độ chính xác (không lệ thuộc ATK)
      playerScore = finalCorrect * 1000 + playerSpeedBonus;
      ghostCorrect = activeChallenge.creator_correct;
      ghostTotalMs = activeChallenge.creator_time_ms;
      ghostScore = activeChallenge.creator_score;
    } else {
      for (let i = 0; i < totalQuestions; i++) {
        if (Math.random() * 100 < opponent.accuracy_pct) {
          ghostCorrect += 1;
        }
      }
      ghostTotalMs = Math.round(
        opponent.avg_answer_ms * totalQuestions * (0.9 + Math.random() * 0.2)
      );
      const ghostSpeedBonus = Math.max(0, Math.round((35000 - ghostTotalMs) / 25));
      playerScore = finalCorrect * 1000 + playerSpeedBonus + stats.atk * 4;
      ghostScore = ghostCorrect * 1000 + ghostSpeedBonus + opponent.atk * 4;
    }

    const won = playerScore >= ghostScore;

    const ratingDelta = activeChallenge
      ? won
        ? 25
        : -10
      : won
        ? Math.max(
            20,
            Math.min(40, 28 + Math.round((opponent.rating - myArena.rating) / 25))
          )
        : -15;
    const nextRating = Math.max(800, myArena.rating + ratingDelta);

    const goldReward = won ? 55 : 15;
    const xpReward = won ? 60 : 20;

    if (won) sfx.levelUp(hero.soundEnabled);
    else sfx.monsterHit(hero.soundEnabled);

    const nextLocal: LocalArenaProfile = {
      rating: nextRating,
      wins: myArena.wins + (won ? 1 : 0),
      losses: myArena.losses + (won ? 0 : 1),
      avgAnswerMs: Math.round((myArena.avgAnswerMs + avgMs) / 2),
      accuracyPct: Math.round((myArena.accuracyPct + playerAcc) / 2),
    };
    setMyArena(nextLocal);
    try {
      localStorage.setItem(ARENA_LOCAL_KEY, JSON.stringify(nextLocal));
    } catch {
      // ignore
    }

    onArenaReward(goldReward, xpReward);

    setResultSummary({
      won,
      playerScore,
      playerTotalMs: totalMs,
      ghostScore,
      ghostCorrect,
      ghostTimeSec: Number((ghostTotalMs / 1000).toFixed(1)),
      playerTimeSec: Number((totalMs / 1000).toFixed(1)),
      ratingDelta,
      goldReward,
      xpReward,
    });
    setStage('RESULT');

    const cleanName = playerName.trim() || `HiệpSĩ_Lv${hero.level}`;
    const decoratedName = decoratePlayerName(cleanName, hero);

    if (activeChallenge) {
      await recordPvpChallengeAttempt(activeChallenge, decoratedName, playerScore);
    }

    await syncGhostProfile({
      player_name: decoratedName,
      hero_level: hero.level,
      hero_class: hero.heroClass ?? 'wordweaver',
      atk: stats.atk,
      max_hp: stats.maxHp,
      rating: nextLocal.rating,
      wins: nextLocal.wins,
      losses: nextLocal.losses,
      avg_answer_ms: nextLocal.avgAnswerMs,
      accuracy_pct: nextLocal.accuracyPct,
    });
    loadBoard();
  };

  const handleCreateChallengeLink = async () => {
    if (!resultSummary || questions.length === 0) return;
    setCreatingShareLink(true);
    setError(null);

    const cleanName = playerName.trim() || `HiệpSĩ_Lv${hero.level}`;
    const fairScore =
      playerCorrect * 1000 +
      Math.max(0, Math.round((35000 - resultSummary.playerTotalMs) / 25));

    const res = await createPvpChallenge({
      creatorName: decoratePlayerName(cleanName, hero),
      creatorLevel: hero.level,
      creatorScore: fairScore,
      creatorCorrect: playerCorrect,
      creatorTimeMs: resultSummary.playerTotalMs,
      questions,
    });

    if (res.ok && res.code && res.shareUrl) {
      setCreatedShareInfo({ code: res.code, shareUrl: res.shareUrl });
      navigator.clipboard?.writeText(res.shareUrl).catch(() => {});
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2200);
    } else {
      setError(res.message);
    }
    setCreatingShareLink(false);
  };

  const handleAnswer = (optIdx: number) => {
    if (pickedOption !== null) return;
    const currentQ = questions[qIndex];
    if (!currentQ) return;

    const isRight = optIdx === currentQ.correctIndex;
    setPickedOption(optIdx);
    const nextCorrect = playerCorrect + (isRight ? 1 : 0);
    setPlayerCorrect(nextCorrect);

    if (isRight) sfx.slash(hero.soundEnabled);
    else sfx.monsterHit(hero.soundEnabled);

    window.setTimeout(() => {
      if (qIndex + 1 >= questions.length) {
        finishDuel(nextCorrect, Date.now() - duelStartMs);
      } else {
        setQIndex((i) => i + 1);
        setPickedOption(null);
      }
    }, 520);
  };

  const currentQuestion = questions[qIndex];
  const targetGhostDurationMs = activeChallenge
    ? Math.max(4000, activeChallenge.creator_time_ms)
    : opponent
      ? Math.max(5000, opponent.avg_answer_ms * 5)
      : 20000;
  const ghostProgressPct =
    opponent && stage === 'DUEL'
      ? Math.min(100, (elapsedMs / targetGhostDurationMs) * 100)
      : 0;

  const opponentsList = fighters.filter(
    (f) => f.player_name.toLowerCase() !== playerName.trim().toLowerCase()
  );

  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="pixel-panel w-full max-w-3xl max-h-[92vh] overflow-y-auto p-6 space-y-5 relative bg-[#181e30]">
        <button
          type="button"
          onClick={onClose}
          aria-label="Đóng"
          className="absolute top-4 right-4 text-slate-400 hover:text-white cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="flex items-center gap-3 pr-6">
          <Award className="w-6 h-6 text-sky-400 shrink-0" />
          <div>
            <h2 className="font-pixel text-base sm:text-lg text-white">
              Đấu Trường Bóng Ma & Kèo Thách Đấu Link
            </h2>
            <p className="text-xs text-slate-400">
              Đấu tốc độ 5 câu với Bóng Ma hoặc gửi Link Kèo Thách Đấu để bạn bè giải đúng bộ 5 câu của bạn!
            </p>
          </div>
        </div>

        {/* STAGE 1: LOBBY */}
        {stage === 'LOBBY' && (
          <div className="space-y-5">
            {error && (
              <div className="p-2.5 bg-amber-950/50 border border-amber-500/50 text-amber-200 text-xs flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            {/* Incoming Direct Challenge Banner */}
            {pendingChallenge && (
              <div className="p-4 bg-gradient-to-r from-rose-950/70 to-amber-950/60 border-2 border-amber-400 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="text-[11px] font-mono-num text-amber-300 font-bold">
                      KÈO THÁCH ĐẤU TRỰC TIẾP · MÃ {pendingChallenge.code}
                    </div>
                    <div className="font-pixel text-base text-white">
                      {pendingChallenge.creator_name} thách đấu bạn!
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setPendingChallenge(null)}
                    className="text-xs text-slate-400 hover:text-white underline cursor-pointer"
                  >
                    Bỏ qua
                  </button>
                </div>

                <div className="text-xs font-mono-num text-slate-200 flex flex-wrap gap-x-4 gap-y-1">
                  <span>
                    Kỷ lục chủ kèo:{' '}
                    <strong className="text-amber-300">
                      {pendingChallenge.creator_score} điểm
                    </strong>
                  </span>
                  <span>
                    Đúng: {pendingChallenge.creator_correct}/
                    {pendingChallenge.questions_json.length}
                  </span>
                  <span>
                    Thời gian:{' '}
                    {(pendingChallenge.creator_time_ms / 1000).toFixed(1)}s
                  </span>
                  {pendingChallenge.best_challenger_name && (
                    <span className="text-emerald-300">
                      Cao nhất hiện tại: {pendingChallenge.best_challenger_name} (
                      {pendingChallenge.best_challenger_score}đ)
                    </span>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => startDirectChallengeDuel(pendingChallenge)}
                  className="pixel-btn inline-flex items-center gap-2 px-5 py-2.5 bg-amber-500 hover:bg-amber-400 text-[#121624] text-sm font-bold cursor-pointer"
                >
                  <Swords className="w-4 h-4" />
                  <span>Nhận Kèo · Giải Đúng Bộ 5 Câu Này!</span>
                </button>
              </div>
            )}

            {/* My Rank Profile & Challenge Code Input */}
            <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
              <div className="md:col-span-7 p-4 bg-[#121624] border border-sky-500/50 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span
                      className="font-pixel text-xs sm:text-sm px-2 py-0.5 bg-[#181e30] border"
                      style={{ color: myRank.color, borderColor: myRank.color }}
                    >
                      Hạng {myRank.labelVi}
                    </span>
                    <span className="font-mono-num text-sm font-bold text-white">
                      {myArena.rating} Elo
                    </span>
                  </div>
                  <input
                    type="text"
                    value={playerName}
                    onChange={(e) => setPlayerName(e.target.value)}
                    placeholder="Tên Hiệp sĩ PvP..."
                    className="bg-[#181e30] border border-[#343e5c] focus:border-sky-400 focus:outline-none px-2.5 py-1 text-xs text-white w-40"
                  />
                </div>
                <div className="text-[11px] font-mono-num text-slate-400">
                  Thắng {myArena.wins} · Thua {myArena.losses} · TB{' '}
                  {(myArena.avgAnswerMs / 1000).toFixed(1)}s/câu · ATK {stats.atk}
                </div>
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  handleFetchChallengeByCode(challengeCodeInput);
                }}
                className="md:col-span-5 p-4 bg-[#121624] border border-amber-500/40 space-y-2"
              >
                <div className="text-xs font-semibold text-amber-300 flex items-center gap-1.5">
                  <Link2 className="w-3.5 h-3.5" />
                  <span>Nhập Mã Kèo Thách Đấu (6 ký tự)</span>
                </div>
                <div className="flex gap-2">
                  <input
                    type="text"
                    maxLength={6}
                    value={challengeCodeInput}
                    onChange={(e) =>
                      setChallengeCodeInput(e.target.value.toUpperCase())
                    }
                    placeholder="VD: PVP88K"
                    className="flex-1 bg-[#181e30] border border-[#343e5c] focus:border-amber-400 focus:outline-none px-2.5 py-1.5 text-xs font-mono-num uppercase tracking-widest text-white"
                  />
                  <button
                    type="submit"
                    disabled={
                      loadingChallenge || challengeCodeInput.trim().length !== 6
                    }
                    className="pixel-btn px-3 py-1.5 bg-amber-500 hover:bg-amber-400 text-[#121624] text-xs font-bold cursor-pointer disabled:opacity-45"
                  >
                    {loadingChallenge ? '...' : 'Mở Kèo'}
                  </button>
                </div>
              </form>
            </div>

            {/* Opponent Matchmaking List */}
            <div className="space-y-2.5">
              <div className="text-xs font-semibold text-amber-300 flex items-center gap-1.5">
                <Swords className="w-4 h-4" />
                <span>Chọn Bóng Ma khiêu chiến (xong trận có thể tạo Link thách đấu bạn bè):</span>
              </div>

              {loading ? (
                <div className="p-6 text-center text-xs text-slate-400 flex items-center justify-center gap-2 bg-[#121624] border border-[#2c3654]">
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Đang tìm đối thủ trên Đấu Trường...</span>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {opponentsList.slice(0, 6).map((f) => {
                    const rank = getArenaRank(f.rating);
                    const clsName =
                      HERO_CLASSES[f.hero_class as keyof typeof HERO_CLASSES]?.nameVi ??
                      'Hiệp Sĩ';
                    return (
                      <div
                        key={f.player_name}
                        className="p-3.5 bg-[#121624] border border-[#343e5c] hover:border-sky-400/70 flex flex-col justify-between gap-3"
                      >
                        <div className="space-y-1">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-semibold text-sm text-white truncate">
                              {f.player_name}
                            </span>
                            <span
                              className="text-[11px] font-mono-num font-bold shrink-0"
                              style={{ color: rank.color }}
                            >
                              {rank.labelVi} · {f.rating}
                            </span>
                          </div>
                          <div className="text-[11px] font-mono-num text-slate-400">
                            Lv.{f.hero_level} {clsName} · ATK {f.atk}
                          </div>
                          <div className="text-[11px] font-mono-num text-slate-400">
                            Chuẩn xác ~{f.accuracy_pct}% · TB{' '}
                            {(f.avg_answer_ms / 1000).toFixed(1)}s/câu
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() => startDuel(f)}
                          className="pixel-btn w-full py-2 bg-sky-500 hover:bg-sky-400 text-[#121624] text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                        >
                          <Zap className="w-3.5 h-3.5" />
                          <span>Thách đấu Bóng Ma này</span>
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Arena Leaderboard */}
            <div className="space-y-2">
              <div className="text-xs font-semibold text-slate-300">
                Bảng Xếp Hạng Đấu Trường (Top Elo)
              </div>
              <div className="bg-[#121624] border border-[#2c3654] divide-y divide-[#232b44] max-h-44 overflow-y-auto">
                {fighters.slice(0, 10).map((f, idx) => {
                  const r = getArenaRank(f.rating);
                  return (
                    <div
                      key={f.player_name}
                      className="px-4 py-2 flex items-center justify-between text-xs font-mono-num"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span className="w-6 font-bold text-amber-400">
                          {idx === 0 ? (
                            <Crown className="w-3.5 h-3.5 inline" />
                          ) : (
                            `#${idx + 1}`
                          )}
                        </span>
                        <span className="text-white font-semibold truncate">
                          {f.player_name}
                        </span>
                        <span className="text-slate-500">
                          {f.wins}W-{f.losses}L
                        </span>
                      </div>
                      <span className="font-bold" style={{ color: r.color }}>
                        {r.labelVi} ({f.rating})
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* STAGE 2: LIVE SPEED DUEL */}
        {stage === 'DUEL' && opponent && currentQuestion && (
          <div className="space-y-4">
            <div className="p-4 bg-[#121624] border border-[#343e5c] space-y-3">
              <div className="flex items-center justify-between text-xs font-mono-num">
                <span className="text-sky-300 font-bold">
                  Bạn ({playerCorrect}/{questions.length} đúng)
                </span>
                <span className="flex items-center gap-1 text-amber-300 font-bold">
                  <Clock className="w-3.5 h-3.5" />
                  {(elapsedMs / 1000).toFixed(1)}s
                </span>
                <span className="text-rose-300 font-bold truncate max-w-[180px]">
                  {activeChallenge ? 'Chủ kèo: ' : 'Bóng Ma: '}
                  {opponent.player_name}
                </span>
              </div>

              <div className="space-y-1.5">
                <div className="h-2.5 bg-[#1c2236] border border-sky-500/40 overflow-hidden">
                  <div
                    className="h-full bg-sky-400 transition-all duration-200"
                    style={{ width: `${(qIndex / questions.length) * 100}%` }}
                  />
                </div>
                <div className="h-2 bg-[#1c2236] border border-rose-500/40 overflow-hidden">
                  <div
                    className="h-full bg-rose-500 transition-all duration-150"
                    style={{ width: `${ghostProgressPct}%` }}
                  />
                </div>
              </div>
            </div>

            <div className="p-4 bg-[#121624] border-2 border-[#343e5c] space-y-3">
              <div className="text-xs font-mono-num text-amber-300 font-bold">
                CÂU {qIndex + 1} / {questions.length}
                {activeChallenge && ` · KÈO MÃ ${activeChallenge.code}`}
              </div>
              <p className="text-sm sm:text-base text-slate-100 leading-relaxed">
                {currentQuestion.passage}
              </p>
              <div className="text-sm font-semibold text-white">
                {currentQuestion.question}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
                {currentQuestion.options.map((opt, idx) => {
                  let cls =
                    'bg-[#1c2236] hover:bg-[#27304d] border-[#414d70] text-slate-100';
                  if (pickedOption !== null) {
                    if (idx === currentQuestion.correctIndex) {
                      cls = 'bg-emerald-950/70 border-emerald-400 text-emerald-100';
                    } else if (idx === pickedOption) {
                      cls = 'bg-rose-950/70 border-rose-400 text-rose-100';
                    } else {
                      cls = 'bg-[#181e30] border-[#232b44] text-slate-500';
                    }
                  }
                  return (
                    <button
                      key={opt}
                      type="button"
                      disabled={pickedOption !== null}
                      onClick={() => handleAnswer(idx)}
                      className={`text-left p-3 border-2 text-xs sm:text-sm font-medium cursor-pointer disabled:cursor-default ${cls}`}
                    >
                      <span className="font-mono-num text-sky-400 mr-2">
                        {String.fromCharCode(65 + idx)}.
                      </span>
                      {opt}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* STAGE 3: RESULT + CREATE CHALLENGE LINK */}
        {stage === 'RESULT' && resultSummary && opponent && (
          <div className="p-5 bg-[#121624] border-2 border-amber-500/50 space-y-4 text-center">
            <div className="flex justify-center">
              {resultSummary.won ? (
                <CheckCircle2 className="w-10 h-10 text-emerald-400" />
              ) : (
                <XCircle className="w-10 h-10 text-rose-400" />
              )}
            </div>

            <div className="space-y-1">
              <h3 className="font-pixel text-xl text-white">
                {resultSummary.won
                  ? activeChallenge
                    ? 'PHÁ KỶ LỤC KÈO THÁCH ĐẤU!'
                    : 'CHIẾN THẮNG ĐẤU TRƯỜNG!'
                  : 'THẤT BẠI SÁT NÚT!'}
              </h3>
              <p className="text-xs sm:text-sm text-slate-300">
                Điểm Elo:{' '}
                <strong
                  className={`font-mono-num ${
                    resultSummary.ratingDelta >= 0
                      ? 'text-emerald-400'
                      : 'text-rose-400'
                  }`}
                >
                  {resultSummary.ratingDelta >= 0 ? '+' : ''}
                  {resultSummary.ratingDelta}
                </strong>{' '}
                → <strong className="text-amber-300">{myArena.rating} Elo</strong> (Hạng{' '}
                {myRank.labelVi})
              </p>
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs font-mono-num">
              <div className="p-3 bg-[#181e30] border border-sky-500/40 space-y-1">
                <div className="text-sky-300 font-bold">BẠN</div>
                <div className="text-lg font-bold text-white">
                  {resultSummary.playerScore} điểm
                </div>
                <div className="text-slate-400">
                  {playerCorrect}/{questions.length} đúng · {resultSummary.playerTimeSec}s
                </div>
              </div>

              <div className="p-3 bg-[#181e30] border border-rose-500/40 space-y-1">
                <div className="text-rose-300 font-bold truncate">
                  {opponent.player_name}
                </div>
                <div className="text-lg font-bold text-white">
                  {resultSummary.ghostScore} điểm
                </div>
                <div className="text-slate-400">
                  {resultSummary.ghostCorrect}/{questions.length} đúng ·{' '}
                  {resultSummary.ghostTimeSec}s
                </div>
              </div>
            </div>

            <div className="text-xs font-mono-num text-emerald-300 flex flex-wrap items-center justify-center gap-4">
              <span>+{resultSummary.goldReward} Vàng</span>
              <span>+{resultSummary.xpReward} EXP</span>
              <span className="inline-flex items-center gap-1 text-sky-300">
                <Shield className="w-3.5 h-3.5" /> Đã lưu kết quả lên Server
              </span>
            </div>

            {/* Direct Challenge Link Generator */}
            {!activeChallenge && (
              <div className="p-3.5 bg-[#181e30] border border-amber-500/40 space-y-2.5 text-left">
                {createdShareInfo ? (
                  <div className="space-y-2">
                    <div className="text-xs font-semibold text-emerald-300">
                      Đã tạo Kèo Thách Đấu! Quăng link này cho bạn bè giải y hệt 5 câu vừa rồi:
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <code className="flex-1 bg-[#121624] border border-[#343e5c] px-3 py-1.5 text-xs text-amber-300 font-mono-num truncate">
                        {createdShareInfo.shareUrl}
                      </code>
                      <button
                        type="button"
                        onClick={() => {
                          navigator.clipboard
                            ?.writeText(createdShareInfo.shareUrl)
                            .catch(() => {});
                          setCopiedLink(true);
                          setTimeout(() => setCopiedLink(false), 1800);
                        }}
                        className="pixel-btn inline-flex items-center gap-1.5 px-3 py-1.5 bg-amber-500 hover:bg-amber-400 text-[#121624] text-xs font-bold cursor-pointer"
                      >
                        {copiedLink ? (
                          <Check className="w-3.5 h-3.5" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" />
                        )}
                        <span>
                          {copiedLink
                            ? 'Đã copy!'
                            : `Copy Link (Mã ${createdShareInfo.code})`}
                        </span>
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="text-xs text-slate-300">
                      Muốn gạ bạn bè đấu tốc độ <strong>đúng bộ 5 câu vừa rồi</strong>?
                    </div>
                    <button
                      type="button"
                      disabled={creatingShareLink}
                      onClick={handleCreateChallengeLink}
                      className="pixel-btn inline-flex items-center gap-1.5 px-3.5 py-2 bg-sky-500 hover:bg-sky-400 text-[#121624] text-xs font-bold cursor-pointer disabled:opacity-50"
                    >
                      {creatingShareLink ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Share2 className="w-3.5 h-3.5" />
                      )}
                      <span>Tạo Link Kèo Thách Đấu</span>
                    </button>
                  </div>
                )}
              </div>
            )}

            <div className="flex justify-center gap-3 pt-1">
              <button
                type="button"
                onClick={() => setStage('LOBBY')}
                className="pixel-btn px-5 py-2.5 bg-amber-500 hover:bg-amber-400 text-[#121624] text-sm font-bold cursor-pointer"
              >
                Quay lại Sảnh Đấu Trường
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};