import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Award,
  CheckCircle2,
  Clock,
  Coins,
  Crown,
  Flame,
  Loader2,
  RefreshCw,
  Shield,
  Sparkles,
  Swords,
  Trophy,
  Upload,
  X,
  XCircle,
  Zap,
} from 'lucide-react';
import { COMPANION_CATALOG, ENCOUNTERS } from '../data/gameData';
import { apiUrl } from '../utils/apiConfig';
import type {
  HeroSaveState,
  PvpGhostProfile,
  PvpGhostSnapshot,
  ReadingChallenge,
} from '../types/game';
import {
  getArenaRank,
  getOrCreateCommunitySyncCode,
  getSavedPlayerName,
  pickArenaQuestions,
  savePlayerName,
} from '../utils/community';
import { getEquippedBadges, resolveBadgesFromIds } from '../utils/achievements';
import { playClick, playCrit, playDamage, playDefeat, playHit, playVictory } from '../utils/sfx8bit';
import { computeHeroStats } from '../utils/stats';
import {
  computeActiveSetBonuses,
  computeScholarStreakDamageBonus,
  computeScholarStreakShield,
  getHeroClassSpec,
  normalizeHeroClassId,
} from '../utils/tacticalBuild';
import {
  AURA_META,
  normalizeAuraId,
  resolveHeroAura,
} from '../utils/visualAura';
import { getAvatarFrameById } from '../utils/lexiPass';
import { HeroAuraFrame } from './HeroAuraFrame';

interface PvpArenaModalProps {
  hero: HeroSaveState;
  onMatchComplete: (payload: {
    won: boolean;
    newRating: number;
    goldReward: number;
    shardsReward: number;
  }) => void;
  onClose: () => void;
}

const TOTAL_DUEL_ROUNDS = 8;
const BASE_ROUND_SECONDS = 12;
const PVP_WIN_GOLD = 90;
const PVP_WIN_SHARDS = 2;

export { getOrCreateCommunitySyncCode };

export function computeHeroCombatPower(hero: HeroSaveState): number {
  const stats = computeHeroStats(hero);
  const setBonus = computeActiveSetBonuses(hero);
  const raw =
    stats.atk * 8 +
    stats.maxHp * 1.5 +
    stats.def * 6 +
    setBonus.activeTiers.length * 60 +
    hero.level * 15;
  return Math.max(100, Math.min(5000, Math.round(raw)));
}

function getHeroClassLabel(classId: string): { nameVi: string; icon: string; color: string } {
  const spec = getHeroClassSpec(classId);
  return { nameVi: spec.nameVi, icon: spec.icon, color: spec.accentColor };
}

interface DuelSummary {
  won: boolean;
  opponentName: string;
  turnsUsed: number;
  correctCount: number;
  totalDamageDealt: number;
  previousRating: number;
  newRating: number;
  ratingDelta: number;
  goldReward: number;
  shardsReward: number;
  serverSynced: boolean;
}

export const PvpArenaModal: React.FC<PvpArenaModalProps> = ({
  hero,
  onMatchComplete,
  onClose,
}) => {
  const syncCode = useMemo(
    () => getOrCreateCommunitySyncCode(hero.cloudSyncCode),
    [hero.cloudSyncCode]
  );
  const stats = useMemo(() => computeHeroStats(hero), [hero]);
  const setBonus = useMemo(() => computeActiveSetBonuses(hero), [hero]);
  const heroClassSpec = useMemo(() => getHeroClassSpec(hero.heroClass), [hero.heroClass]);
  const combatPower = useMemo(() => computeHeroCombatPower(hero), [hero]);
  const equippedCompanionDef = useMemo(
    () => COMPANION_CATALOG.find((c) => c.id === hero.equippedCompanion) ?? null,
    [hero.equippedCompanion]
  );
  const myEquippedBadges = useMemo(() => getEquippedBadges(hero), [hero]);
  const myHeroAura = useMemo(() => resolveHeroAura(hero), [hero]);
  const myAvatarFrame = useMemo(
    () => getAvatarFrameById(hero.equippedAvatarFrame),
    [hero.equippedAvatarFrame]
  );

  const currentRating = hero.pvpRating ?? 1000;
  const currentWins = hero.pvpWins ?? 0;
  const rankInfo = getArenaRank(currentRating);

  const [playerName, setPlayerName] = useState(
    () => getSavedPlayerName() || `HiệpSĩ_Lv${hero.level}`
  );
  const [activeTab, setActiveTab] = useState<'opponents' | 'leaderboard'>('opponents');
  const [opponents, setOpponents] = useState<PvpGhostProfile[]>([]);
  const [leaderboard, setLeaderboard] = useState<PvpGhostProfile[]>([]);
  const [loading, setLoading] = useState(true);
  const [registering, setRegistering] = useState(false);
  const [warning, setWarning] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Duel State (8 hiệp trực diện, 12 giây/câu)
  const [stage, setStage] = useState<'LOBBY' | 'DUEL' | 'RESULT'>('LOBBY');
  const [opponent, setOpponent] = useState<PvpGhostProfile | null>(null);
  const [questions, setQuestions] = useState<ReadingChallenge[]>([]);
  const [roundIdx, setRoundIdx] = useState(0);
  const [heroMaxHp, setHeroMaxHp] = useState(200);
  const [heroHp, setHeroHp] = useState(200);
  const [heroShield, setHeroShield] = useState(0);
  const [freeMistakesLeft, setFreeMistakesLeft] = useState(0);
  const [oppMaxHp, setOppMaxHp] = useState(200);
  const [oppHp, setOppHp] = useState(200);
  const [streak, setStreak] = useState(0);
  const [correctCount, setCorrectCount] = useState(0);
  const [totalDamageDealt, setTotalDamageDealt] = useState(0);
  const [timeLeftMs, setTimeLeftMs] = useState(BASE_ROUND_SECONDS * 1000);
  const [pickedOption, setPickedOption] = useState<number | null>(null);
  const [roundLocked, setRoundLocked] = useState(false);
  const [combatLog, setCombatLog] = useState<string>('');
  const [submittingResult, setSubmittingResult] = useState(false);
  const [summary, setSummary] = useState<DuelSummary | null>(null);

  const roundTimerRef = useRef<number | null>(null);
  const roundStartRef = useRef<number>(0);

  const roundDurationSec = useMemo(() => {
    const owlExtra = equippedCompanionDef?.id === 'chrono_owl' ? 2 : 0;
    return BASE_ROUND_SECONDS + owlExtra;
  }, [equippedCompanionDef]);

  const setSummaryText = useMemo(() => {
    if (setBonus.activeTiers.length === 0) return 'Chưa kích hoạt Set';
    return setBonus.activeTiers
      .map((t) => `${t.setNameVi} (${t.piecesRequired}/4)`)
      .join(' · ');
  }, [setBonus.activeTiers]);

  const loadArenaData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const qs = new URLSearchParams({
        syncCode,
        rating: String(currentRating),
      });
      const res = await fetch(apiUrl(`/api/pvp/opponents?${qs.toString()}`));
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(
          typeof data?.error === 'string'
            ? data.error
            : 'Không thể tải danh sách đối thủ Đấu Trường.'
        );
      }
      setOpponents(Array.isArray(data.opponents) ? data.opponents : []);
      setLeaderboard(Array.isArray(data.leaderboard) ? data.leaderboard : []);
      setWarning(typeof data.warning === 'string' ? data.warning : null);
    } catch (err: unknown) {
      setError(
        err instanceof Error
          ? err.message
          : 'Lỗi kết nối máy chủ Đấu Trường Bóng Ma.'
      );
    } finally {
      setLoading(false);
    }
  }, [syncCode, currentRating]);

  useEffect(() => {
    void loadArenaData();
  }, [loadArenaData]);

  useEffect(() => {
    return () => {
      if (roundTimerRef.current !== null) {
        window.clearInterval(roundTimerRef.current);
      }
    };
  }, []);

  const handleRegisterGhost = async () => {
    const cleanName = (playerName.trim() || `HiệpSĩ_Lv${hero.level}`).slice(0, 32);
    savePlayerName(cleanName);
    setPlayerName(cleanName);
    setRegistering(true);
    setError(null);
    setNotice(null);

    const snapshot: PvpGhostSnapshot = {
      setSummary: setSummaryText,
      activeSets: setBonus.activeTiers.map(
        (t) => `${t.setNameVi} (${t.piecesRequired}/4)`
      ),
      companionId: equippedCompanionDef?.id ?? null,
      companionNameVi: equippedCompanionDef?.nameVi ?? null,
      atk: stats.atk,
      maxHp: stats.maxHp,
      def: stats.def,
      weaponNameVi: stats.equippedItems.weapon?.nameVi ?? null,
      equippedBadgeIds: myEquippedBadges.map((b) => b.id),
      auraId: myHeroAura,
      avatarFrameId: hero.equippedAvatarFrame ?? null,
    };

    try {
      playClick();
      const res = await fetch(apiUrl('/api/pvp/register'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          syncCode,
          playerName: cleanName,
          heroClass: normalizeHeroClassId(hero.heroClass),
          level: Math.max(1, Math.min(99, hero.level)),
          combatPower,
          snapshot,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(
          typeof data?.error === 'string'
            ? data.error
            : 'Không thể cập nhật Bóng Ma lên máy chủ.'
        );
      }
      setNotice(
        `Đã cập nhật Bóng Ma "${cleanName}" (${heroClassSpec.nameVi} · Lực chiến ${combatPower}) lên Đấu Trường!`
      );
      void loadArenaData();
    } catch (err: unknown) {
      setError(
        err instanceof Error ? err.message : 'Lỗi kết nối khi cập nhật Bóng Ma.'
      );
    } finally {
      setRegistering(false);
    }
  };

  const finishDuel = useCallback(
    async (
      targetOpp: PvpGhostProfile,
      finalHeroHp: number,
      finalHeroMaxHp: number,
      finalOppHp: number,
      finalOppMaxHp: number,
      turnsUsed: number,
      finalCorrect: number,
      finalDamage: number
    ) => {
      if (roundTimerRef.current !== null) {
        window.clearInterval(roundTimerRef.current);
        roundTimerRef.current = null;
      }

      const heroPct = finalHeroHp / Math.max(1, finalHeroMaxHp);
      const oppPct = finalOppHp / Math.max(1, finalOppMaxHp);
      const won =
        finalOppHp <= 0 ||
        (finalHeroHp > 0 &&
          (heroPct > oppPct || (Math.abs(heroPct - oppPct) < 0.001 && finalCorrect >= 4)));

      if (won) {
        playVictory();
      } else {
        playDefeat();
      }

      const goldBonusMult = 1 + (equippedCompanionDef?.perk.extraGoldPercent ?? 0);
      const goldReward = won ? Math.round(PVP_WIN_GOLD * goldBonusMult) : 0;
      const shardsReward = won ? PVP_WIN_SHARDS : 0;

      const fallbackNewRating = Math.max(800, currentRating + (won ? 25 : -12));
      let newRating = fallbackNewRating;
      let serverSynced = false;

      setSubmittingResult(true);
      try {
        const res = await fetch(apiUrl('/api/pvp/result'), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            syncCode,
            opponentCode: targetOpp.syncCode,
            won,
            turnsUsed: Math.max(1, Math.min(TOTAL_DUEL_ROUNDS, turnsUsed)),
          }),
        });
        const data = await res.json().catch(() => ({}));
        if (res.ok && typeof data.newRating === 'number') {
          newRating = data.newRating;
          serverSynced = true;
        }
      } catch {
        // Fallback sang tính điểm cục bộ nếu mạng gián đoạn
      } finally {
        setSubmittingResult(false);
      }

      const duelSummary: DuelSummary = {
        won,
        opponentName: targetOpp.playerName,
        turnsUsed,
        correctCount: finalCorrect,
        totalDamageDealt: finalDamage,
        previousRating: currentRating,
        newRating,
        ratingDelta: newRating - currentRating,
        goldReward,
        shardsReward,
        serverSynced,
      };

      setSummary(duelSummary);
      setStage('RESULT');
      onMatchComplete({
        won,
        newRating,
        goldReward,
        shardsReward,
      });
    },
    [currentRating, equippedCompanionDef, onMatchComplete, syncCode]
  );

  const resolveRound = useCallback(
    (selectedIdx: number | null, timedOut: boolean) => {
      if (roundLocked || !opponent) return;
      const currentQ = questions[roundIdx];
      if (!currentQ) return;

      if (roundTimerRef.current !== null) {
        window.clearInterval(roundTimerRef.current);
        roundTimerRef.current = null;
      }

      setRoundLocked(true);
      setPickedOption(selectedIdx);

      const elapsedSec = Math.min(
        roundDurationSec,
        Math.max(0.1, (Date.now() - roundStartRef.current) / 1000)
      );
      const remainingSec = Math.max(0, roundDurationSec - elapsedSec);
      const isCorrect = !timedOut && selectedIdx === currentQ.correctIndex;

      let nextHeroHp = heroHp;
      let nextHeroShield = heroShield;
      let nextFreeMistakes = freeMistakesLeft;
      let nextOppHp = oppHp;
      let nextStreak = isCorrect ? streak + 1 : 0;
      let nextCorrect = isCorrect ? correctCount + 1 : correctCount;
      let nextTotalDmg = totalDamageDealt;
      let logText = '';

      if (isCorrect) {
        const speedRatio = remainingSec / roundDurationSec; // 0..1
        const speedMult = 0.85 + speedRatio * 0.75; // 0.85x -> 1.6x
        const classId = normalizeHeroClassId(hero.heroClass);

        let classBonus = 0;
        let bonusTag = '';
        if (classId === 'duelist' && elapsedSec <= 5) {
          classBonus += 0.22;
          bonusTag = ' · Phản Xạ Chớp Nhoáng!';
        } else if (classId === 'arcanist' && (nextStreak >= 2 || elapsedSec <= 6)) {
          classBonus += 0.25;
          bonusTag = ' · Bùng Nổ Cổ Ngữ!';
        } else if (classId === 'scholar') {
          const streakBonus = computeScholarStreakDamageBonus(classId, nextStreak);
          classBonus += streakBonus;
          if (streakBonus > 0) {
            bonusTag = ` · Học Giả +${Math.round(streakBonus * 100)}%`;
          }
          const shieldGain = computeScholarStreakShield(classId, nextStreak, heroMaxHp);
          if (shieldGain > 0) {
            nextHeroShield += shieldGain;
            bonusTag += ` & +${shieldGain} Khiên!`;
          }
        }

        const companionDmgBonus = equippedCompanionDef?.perk.heavyAndVoiceBonus ?? 0;
        const critChance =
          0.12 +
          (speedRatio >= 0.65 ? 0.22 : 0) +
          (equippedCompanionDef?.perk.critBonus ?? 0) +
          stats.perks.critRateBonus;
        const isCrit = Math.random() < critChance;
        const critMult = isCrit ? 1.35 + setBonus.totals.critDamageBonus : 1;

        const baseAtk = stats.atk * (1 + setBonus.totals.atkPercent);
        const dmg = Math.max(
          18,
          Math.round(
            baseAtk *
              1.08 *
              speedMult *
              (1 + classBonus + companionDmgBonus) *
              critMult
          )
        );

        nextOppHp = Math.max(0, oppHp - dmg);
        nextTotalDmg += dmg;

        // Hồi máu theo Set Bonus (mỗi chuỗi 2 câu đúng) hoặc Cú Đồng Hồ khi trả lời nhanh
        let healed = 0;
        if (nextStreak > 0 && nextStreak % 2 === 0 && setBonus.totals.comboHealPercent > 0) {
          healed += Math.max(5, Math.round(heroMaxHp * setBonus.totals.comboHealPercent));
        }
        if (equippedCompanionDef?.id === 'chrono_owl' && elapsedSec <= 6) {
          healed += equippedCompanionDef.perk.parryHeal ?? 10;
        }
        if (healed > 0) {
          nextHeroHp = Math.min(heroMaxHp, heroHp + healed);
        }

        if (isCrit) {
          playCrit();
        } else {
          playHit();
        }

        logText = `CHÍNH XÁC (${elapsedSec.toFixed(1)}s)! Bạn gây ${dmg} sát thương${
          isCrit ? ' CHÍ MẠNG' : ''
        }${bonusTag}${healed > 0 ? ` · Hồi +${healed} HP` : ''}`;
      } else {
        const oppAtk =
          opponent.snapshot.atk ?? Math.round(24 + opponent.combatPower * 0.055);
        const mistakeShield = Math.min(
          0.6,
          stats.perks.mistakeShieldPercent +
            (equippedCompanionDef?.perk.mistakeShieldPercent ?? 0) +
            (normalizeHeroClassId(hero.heroClass) === 'duelist' ? 0.12 : 0)
        );
        const rawCounter = Math.max(
          16,
          Math.round(oppAtk * (timedOut ? 1.15 : 1.0) * (1 - mistakeShield))
        );

        if (nextFreeMistakes > 0) {
          nextFreeMistakes -= 1;
          playClick();
          logText = `${
            timedOut ? 'HẾT GIỜ' : 'TRẢ LỜI SAI'
          }! Bộ Đồng Hồ Thời Không (4/4) đã MIỄN NHIỄM đòn phản công!`;
        } else {
          playDamage();
          let remainingDmg = rawCounter;
          if (nextHeroShield > 0) {
            const absorbed = Math.min(nextHeroShield, remainingDmg);
            nextHeroShield -= absorbed;
            remainingDmg -= absorbed;
          }
          nextHeroHp = Math.max(0, heroHp - remainingDmg);
          logText = `${
            timedOut ? 'HẾT 12 GIÂY' : 'TRẢ LỜI SAI'
          }! ${opponent.playerName} phản đòn gây ${remainingDmg} sát thương! (Đáp án đúng: ${
            currentQ.options[currentQ.correctIndex]
          })`;
        }
      }

      setHeroHp(nextHeroHp);
      setHeroShield(nextHeroShield);
      setFreeMistakesLeft(nextFreeMistakes);
      setOppHp(nextOppHp);
      setStreak(nextStreak);
      setCorrectCount(nextCorrect);
      setTotalDamageDealt(nextTotalDmg);
      setCombatLog(logText);

      const completedRounds = roundIdx + 1;
      const duelEnded =
        nextOppHp <= 0 || nextHeroHp <= 0 || completedRounds >= questions.length;

      window.setTimeout(() => {
        if (duelEnded) {
          void finishDuel(
            opponent,
            nextHeroHp,
            heroMaxHp,
            nextOppHp,
            oppMaxHp,
            completedRounds,
            nextCorrect,
            nextTotalDmg
          );
        } else {
          setRoundIdx(completedRounds);
          setPickedOption(null);
          setRoundLocked(false);
          setTimeLeftMs(roundDurationSec * 1000);
          roundStartRef.current = Date.now();
        }
      }, 1100);
    },
    [
      roundLocked,
      opponent,
      questions,
      roundIdx,
      roundDurationSec,
      heroHp,
      heroShield,
      freeMistakesLeft,
      oppHp,
      streak,
      correctCount,
      totalDamageDealt,
      hero.heroClass,
      heroMaxHp,
      equippedCompanionDef,
      stats.perks.critRateBonus,
      stats.perks.mistakeShieldPercent,
      stats.atk,
      setBonus.totals.critDamageBonus,
      setBonus.totals.atkPercent,
      setBonus.totals.comboHealPercent,
      oppMaxHp,
      finishDuel,
    ]
  );

  // Countdown timer trong mỗi hiệp 12 giây
  useEffect(() => {
    if (stage !== 'DUEL' || roundLocked) return;

    roundStartRef.current = Date.now();
    const totalMs = roundDurationSec * 1000;
    setTimeLeftMs(totalMs);

    const timer = window.setInterval(() => {
      const elapsed = Date.now() - roundStartRef.current;
      const left = Math.max(0, totalMs - elapsed);
      setTimeLeftMs(left);
      if (left <= 0) {
        window.clearInterval(timer);
        resolveRound(null, true);
      }
    }, 80);

    roundTimerRef.current = timer;
    return () => {
      window.clearInterval(timer);
      if (roundTimerRef.current === timer) {
        roundTimerRef.current = null;
      }
    };
  }, [stage, roundIdx, roundLocked, roundDurationSec, resolveRound]);

  const handleChallengeOpponent = (target: PvpGhostProfile) => {
    playClick();
    const cleanName = (playerName.trim() || `HiệpSĩ_Lv${hero.level}`).slice(0, 32);
    savePlayerName(cleanName);

    const pickedQuestions = pickArenaQuestions(ENCOUNTERS, TOTAL_DUEL_ROUNDS);
    const calcHeroMaxHp = Math.max(
      140,
      Math.round(stats.maxHp * (1 + setBonus.totals.hpPercent))
    );
    const calcOppMaxHp = Math.max(
      140,
      Math.round(target.snapshot.maxHp ?? 150 + target.combatPower * 0.24)
    );

    setOpponent(target);
    setQuestions(pickedQuestions);
    setRoundIdx(0);
    setHeroMaxHp(calcHeroMaxHp);
    setHeroHp(calcHeroMaxHp);
    setHeroShield(0);
    setFreeMistakesLeft(setBonus.totals.freeMistakeShieldPerBattle);
    setOppMaxHp(calcOppMaxHp);
    setOppHp(calcOppMaxHp);
    setStreak(0);
    setCorrectCount(0);
    setTotalDamageDealt(0);
    setPickedOption(null);
    setRoundLocked(false);
    setCombatLog(
      `Trận đấu 8 hiệp bắt đầu! Trả lời đúng càng nhanh trong ${roundDurationSec}s sát thương càng cao.`
    );
    setSummary(null);
    setStage('DUEL');
  };

  const currentQuestion = questions[roundIdx];
  const heroHpPct = Math.max(0, Math.min(100, (heroHp / Math.max(1, heroMaxHp)) * 100));
  const oppHpPct = Math.max(0, Math.min(100, (oppHp / Math.max(1, oppMaxHp)) * 100));
  const timePct = Math.max(
    0,
    Math.min(100, (timeLeftMs / (roundDurationSec * 1000)) * 100)
  );

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="pvp-arena-modal-title"
      className="fixed inset-0 z-50 bg-black/80 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4"
    >
      <div className="pixel-panel w-full max-w-4xl max-h-[92vh] overflow-y-auto p-4 sm:p-6 space-y-5 relative bg-[#181e30]">
        <button
          type="button"
          onClick={onClose}
          aria-label="Đóng Đấu Trường Bóng Ma"
          className="absolute top-3.5 right-3.5 p-1.5 text-slate-400 hover:text-white border border-transparent hover:border-[#343e5c] cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>

        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 pr-9">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 bg-sky-950/80 border-2 border-sky-400 flex items-center justify-center text-sky-300 shrink-0">
              <Swords className="w-6 h-6" />
            </div>
            <div>
              <h2
                id="pvp-arena-modal-title"
                className="font-pixel text-base sm:text-lg text-amber-300"
              >
                Đấu Trường Bóng Ma (Async PvP)
              </h2>
              <p className="text-xs text-slate-300">
                So tài 8 hiệp trực diện · Tốc độ {roundDurationSec}s/câu · Thắng +25 Elo, +90 Vàng, +2 Mảnh Cổ Ngữ
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <span
              className="px-3 py-1 text-xs font-pixel bg-[#121624] border-2"
              style={{ color: rankInfo.color, borderColor: rankInfo.color }}
            >
              {rankInfo.labelVi} · {currentRating} ELO
            </span>
            <span className="px-2.5 py-1 text-xs font-mono-num bg-[#121624] border border-emerald-400/50 text-emerald-300">
              {currentWins} Thắng
            </span>
          </div>
        </div>

        {/* LOBBY VIEW */}
        {stage === 'LOBBY' && (
          <>
            {notice && (
              <div
                role="status"
                className="p-3 bg-emerald-950/60 border border-emerald-400/70 text-emerald-200 text-xs sm:text-sm flex items-start gap-2"
              >
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-emerald-300" />
                <span>{notice}</span>
              </div>
            )}

            {warning && (
              <div className="p-3 bg-amber-950/50 border border-amber-400/60 text-amber-200 text-xs flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-300" />
                <span>{warning}</span>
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

            {/* My Ghost Registration Panel */}
            <div className="p-4 bg-[#121624] border-2 border-sky-400/60 space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-pixel text-xs text-sky-300">
                      HỒ SƠ BÓNG MA CỦA TÔI
                    </span>
                    <span className="px-2 py-0.5 text-[10px] font-mono-num bg-[#1c2236] border border-[#343e5c] text-slate-300">
                      Mã: {syncCode}
                    </span>
                    <span className="px-2 py-0.5 text-[10px] font-mono-num bg-amber-500/20 border border-amber-400/60 text-amber-300 font-bold">
                      Lực chiến: {combatPower}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-300">
                    <span
                      className="px-2 py-0.5 bg-[#1c2236] border font-semibold"
                      style={{
                        color: heroClassSpec.accentColor,
                        borderColor: heroClassSpec.accentColor,
                      }}
                    >
                      {heroClassSpec.icon} {heroClassSpec.nameVi} (Lv.{hero.level})
                    </span>
                    <span className="px-2 py-0.5 bg-[#1c2236] border border-[#343e5c] text-amber-200">
                      Set: {setSummaryText}
                    </span>
                    <span className="px-2 py-0.5 bg-[#1c2236] border border-purple-400/50 text-purple-200">
                      Linh Thú: {equippedCompanionDef ? equippedCompanionDef.nameVi : 'Chưa trang bị'}
                    </span>
                    {myAvatarFrame && (
                      <span
                        className={`px-2 py-0.5 bg-[#1c2236] font-bold ${myAvatarFrame.cssClass}`}
                        style={{ color: myAvatarFrame.borderColor }}
                      >
                        {myAvatarFrame.icon} {myAvatarFrame.nameVi}
                      </span>
                    )}
                  </div>
                  {myEquippedBadges.length > 0 && (
                    <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                      <span className="text-[11px] text-amber-300 font-semibold">
                        Huy hiệu đính kèm:
                      </span>
                      {myEquippedBadges.map((badge) => (
                        <span
                          key={badge.id}
                          className="inline-flex items-center gap-1 px-1.5 py-0.5 text-[10px] font-bold bg-[#1c2236] border"
                          style={{
                            color: badge.badgeColor,
                            borderColor: badge.badgeColor,
                          }}
                        >
                          <span aria-hidden="true">{badge.badgeIcon}</span>
                          <span>{badge.titleVi}</span>
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 pt-1">
                <input
                  type="text"
                  maxLength={32}
                  value={playerName}
                  onChange={(e) => setPlayerName(e.target.value)}
                  placeholder="Nhập tên Hiệp Sĩ hiển thị trên Đấu Trường..."
                  className="flex-1 bg-[#1c2236] border-2 border-[#343e5c] focus:border-sky-400 focus:outline-none px-3 py-2 text-xs sm:text-sm text-white"
                />
                <button
                  type="button"
                  disabled={registering}
                  onClick={handleRegisterGhost}
                  className="pixel-btn px-4 py-2 bg-sky-500 hover:bg-sky-400 text-[#121624] font-pixel text-xs font-bold inline-flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer disabled:opacity-60"
                >
                  {registering ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Upload className="w-4 h-4" />
                  )}
                  <span>Cập Nhật Bóng Ma Của Tôi</span>
                </button>
              </div>
            </div>

            {/* Tabs: Opponents vs Top 15 Leaderboard */}
            <div className="flex items-center justify-between gap-2 border-b border-[#2c3654] pb-3">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    playClick();
                    setActiveTab('opponents');
                  }}
                  className={`pixel-btn px-3.5 py-2 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer ${
                    activeTab === 'opponents'
                      ? 'bg-amber-500 text-[#121624] border-amber-300'
                      : 'bg-[#1c2236] text-slate-300 border-[#343e5c] hover:text-white'
                  }`}
                >
                  <Swords className="w-3.5 h-3.5" />
                  <span>Đối Thủ Ghép Cặp ({opponents.length})</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    playClick();
                    setActiveTab('leaderboard');
                  }}
                  className={`pixel-btn px-3.5 py-2 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer ${
                    activeTab === 'leaderboard'
                      ? 'bg-amber-500 text-[#121624] border-amber-300'
                      : 'bg-[#1c2236] text-slate-300 border-[#343e5c] hover:text-white'
                  }`}
                >
                  <Trophy className="w-3.5 h-3.5" />
                  <span>Top 15 Đấu Trường</span>
                </button>
              </div>

              <button
                type="button"
                disabled={loading}
                onClick={() => void loadArenaData()}
                className="px-2.5 py-1.5 bg-[#121624] border border-[#343e5c] hover:border-sky-400 text-xs text-slate-300 hover:text-white inline-flex items-center gap-1.5 cursor-pointer"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
                <span>Làm mới</span>
              </button>
            </div>

            {loading ? (
              <div className="py-10 text-center text-xs text-slate-400 flex items-center justify-center gap-2">
                <Loader2 className="w-4 h-4 animate-spin text-sky-400" />
                <span>Đang tìm Bóng Ma cùng mốc Elo...</span>
              </div>
            ) : activeTab === 'opponents' ? (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {opponents.map((opp) => {
                  const clsMeta = getHeroClassLabel(opp.heroClass);
                  const oppRank = getArenaRank(opp.rating);
                  const oppBadges = resolveBadgesFromIds(opp.snapshot.equippedBadgeIds);
                  const oppAura = normalizeAuraId(opp.snapshot.auraId);
                  const oppFrame = getAvatarFrameById(opp.snapshot.avatarFrameId);
                  return (
                    <HeroAuraFrame
                      key={opp.syncCode}
                      aura={oppAura}
                      compact
                      className="w-full"
                    >
                      <div
                        className={`w-full p-3.5 bg-[#121624] border-2 hover:border-sky-400/70 transition-colors flex flex-col justify-between gap-3 ${
                          oppFrame ? oppFrame.cssClass : 'border-[#343e5c]'
                        }`}
                      >
                        <div className="space-y-1.5">
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5">
                                <span className="font-bold text-sm text-white truncate">
                                  {opp.playerName}
                                </span>
                                {oppFrame && (
                                  <span
                                    title={oppFrame.descriptionVi}
                                    className="px-1.5 py-0.5 text-[10px] font-bold bg-[#1c2236] border shrink-0"
                                    style={{
                                      color: oppFrame.borderColor,
                                      borderColor: oppFrame.borderColor,
                                    }}
                                  >
                                    {oppFrame.icon} {oppFrame.nameVi}
                                  </span>
                                )}
                                {oppAura !== 'none' && (
                                  <span
                                    title={AURA_META[oppAura].nameVi}
                                    className="px-1.5 py-0.5 text-[10px] font-bold bg-[#1c2236] border shrink-0"
                                    style={{
                                      color: AURA_META[oppAura].accentColor,
                                      borderColor: AURA_META[oppAura].accentColor,
                                    }}
                                  >
                                    {AURA_META[oppAura].icon} {AURA_META[oppAura].shortLabelVi}
                                  </span>
                                )}
                                {opp.isNpc && (
                                  <span className="px-1.5 py-0.5 text-[10px] font-mono-num bg-slate-800 border border-slate-500 text-slate-300">
                                    NPC
                                  </span>
                                )}
                              </div>
                              <div className="text-[11px] text-slate-400 flex flex-wrap items-center gap-2 mt-0.5">
                                <span style={{ color: clsMeta.color }}>
                                  {clsMeta.icon} {clsMeta.nameVi} · Lv.{opp.level}
                                </span>
                                <span className="font-mono-num text-amber-300">
                                  LC {opp.combatPower}
                                </span>
                              </div>
                            </div>

                            <span
                              className="px-2 py-0.5 text-[11px] font-mono-num font-bold bg-[#1c2236] border shrink-0"
                              style={{
                                color: oppRank.color,
                                borderColor: oppRank.color,
                              }}
                            >
                              {opp.rating} ELO
                            </span>
                          </div>

                          <div className="text-[11px] text-slate-400 space-y-0.5">
                            {opp.snapshot.setSummary && (
                              <div className="truncate">
                                Set: <span className="text-slate-200">{opp.snapshot.setSummary}</span>
                              </div>
                            )}
                            {opp.snapshot.companionNameVi && (
                              <div className="truncate">
                                Linh Thú:{' '}
                                <span className="text-purple-300">
                                  {opp.snapshot.companionNameVi}
                                </span>
                              </div>
                            )}
                            {oppBadges.length > 0 && (
                              <div className="flex flex-wrap items-center gap-1 pt-1">
                                {oppBadges.map((badge) => (
                                  <span
                                    key={badge.id}
                                    title={badge.titleVi}
                                    className="inline-flex items-center gap-1 px-1.5 py-0.5 text-[10px] font-bold bg-[#1c2236] border"
                                    style={{
                                      color: badge.badgeColor,
                                      borderColor: badge.badgeColor,
                                    }}
                                  >
                                    <span aria-hidden="true">{badge.badgeIcon}</span>
                                    <span className="truncate max-w-[110px]">{badge.titleVi}</span>
                                  </span>
                                ))}
                              </div>
                            )}
                          </div>
                        </div>

                        <div className="flex items-center justify-between gap-2 border-t border-[#262f4a] pt-2.5">
                          <span className="text-[11px] font-mono-num text-slate-400">
                            {opp.wins}W - {opp.losses}L
                          </span>
                          <button
                            type="button"
                            onClick={() => handleChallengeOpponent(opp)}
                            className="pixel-btn px-3.5 py-1.5 bg-rose-500 hover:bg-rose-400 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                          >
                            <Swords className="w-3.5 h-3.5" />
                            <span>Thách Đấu</span>
                          </button>
                        </div>
                      </div>
                    </HeroAuraFrame>
                  );
                })}
              </div>
            ) : (
              <div className="bg-[#121624] border-2 border-[#343e5c] divide-y divide-[#252e47]">
                {leaderboard.length === 0 ? (
                  <div className="p-6 text-center text-xs text-slate-400">
                    Chưa có chiến binh nào ghi danh trên Bảng Xếp Hạng PvP.
                  </div>
                ) : (
                  leaderboard.slice(0, 15).map((entry, idx) => {
                    const clsMeta = getHeroClassLabel(entry.heroClass);
                    const isMe = entry.syncCode === syncCode;
                    const entryBadges = resolveBadgesFromIds(
                      entry.snapshot.equippedBadgeIds
                    );
                    return (
                      <div
                        key={`${entry.syncCode}_${idx}`}
                        className={`px-3.5 py-2.5 flex items-center justify-between gap-3 text-xs ${
                          isMe ? 'bg-sky-950/50' : ''
                        }`}
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <span
                            className={`w-6 text-center font-pixel text-xs shrink-0 ${
                              idx === 0
                                ? 'text-amber-300'
                                : idx === 1
                                  ? 'text-slate-200'
                                  : idx === 2
                                    ? 'text-orange-400'
                                    : 'text-slate-400'
                            }`}
                          >
                            #{idx + 1}
                          </span>
                          <div className="min-w-0">
                            <div className="font-bold text-white truncate flex items-center gap-1.5">
                              {idx === 0 && (
                                <Crown className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                              )}
                              <span className="truncate">{entry.playerName}</span>
                              {isMe && (
                                <span className="px-1.5 py-0.5 text-[10px] bg-sky-500/20 border border-sky-400 text-sky-200">
                                  BẠN
                                </span>
                              )}
                              {entryBadges.map((badge) => (
                                <span
                                  key={badge.id}
                                  title={badge.titleVi}
                                  className="inline-flex items-center gap-0.5 px-1.5 py-0.5 text-[10px] font-bold bg-[#1c2236] border shrink-0"
                                  style={{
                                    color: badge.badgeColor,
                                    borderColor: badge.badgeColor,
                                  }}
                                >
                                  <span aria-hidden="true">{badge.badgeIcon}</span>
                                  <span className="hidden sm:inline">{badge.titleVi}</span>
                                </span>
                              ))}
                            </div>
                            <div className="text-[11px] text-slate-400 truncate">
                              <span style={{ color: clsMeta.color }}>
                                {clsMeta.icon} {clsMeta.nameVi}
                              </span>{' '}
                              · Lv.{entry.level} · LC {entry.combatPower}
                            </div>
                          </div>
                        </div>

                        <div className="text-right shrink-0 font-mono-num">
                          <div className="text-amber-300 font-bold">
                            {entry.rating} ELO
                          </div>
                          <div className="text-[10px] text-slate-400">
                            {entry.wins}W / {entry.losses}L
                          </div>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            )}
          </>
        )}

        {/* DUEL VIEW (8 HIỆP TRỰC DIỆN) */}
        {stage === 'DUEL' && opponent && currentQuestion && (
          <div className="space-y-4">
            {/* HP Bars 2 Sides */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {/* Hero Side */}
              <HeroAuraFrame aura={myHeroAura} compact className="w-full">
                <div className="w-full p-3.5 bg-[#121624] border-2 border-emerald-400/60 space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold text-emerald-300 truncate">
                      {heroClassSpec.icon} {playerName}
                    </span>
                    <span className="font-mono-num text-white font-bold">
                      {heroHp}/{heroMaxHp} HP
                      {heroShield > 0 ? ` (+${heroShield} Khiên)` : ''}
                    </span>
                  </div>
                  <div className="h-3 bg-[#1c2236] border border-[#343e5c] overflow-hidden">
                    <div
                      className="h-full bg-emerald-400 transition-all duration-300"
                      style={{ width: `${heroHpPct}%` }}
                    />
                  </div>
                  <div className="flex items-center justify-between text-[11px] text-slate-400">
                    <span>Chuỗi đúng: {streak}</span>
                    {freeMistakesLeft > 0 && (
                      <span className="text-sky-300 inline-flex items-center gap-1">
                        <Shield className="w-3 h-3" />
                        Miễn sai: {freeMistakesLeft}
                      </span>
                    )}
                  </div>
                </div>
              </HeroAuraFrame>

              {/* Opponent Ghost Side */}
              <HeroAuraFrame
                aura={normalizeAuraId(opponent.snapshot.auraId)}
                compact
                className="w-full"
              >
                <div className="w-full p-3.5 bg-[#121624] border-2 border-rose-400/60 space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold text-rose-300 truncate">
                      {getHeroClassLabel(opponent.heroClass).icon} {opponent.playerName}
                    </span>
                    <span className="font-mono-num text-white font-bold">
                      {oppHp}/{oppMaxHp} HP
                    </span>
                  </div>
                  <div className="h-3 bg-[#1c2236] border border-[#343e5c] overflow-hidden">
                    <div
                      className="h-full bg-rose-500 transition-all duration-300"
                      style={{ width: `${oppHpPct}%` }}
                    />
                  </div>
                  <div className="flex items-center justify-between text-[11px] text-slate-400">
                    <span>{opponent.rating} ELO · LC {opponent.combatPower}</span>
                    <span>
                      Hiệp {roundIdx + 1}/{questions.length}
                    </span>
                  </div>
                </div>
              </HeroAuraFrame>
            </div>

            {/* Speed Timer Bar (12s) */}
            <div className="p-3 bg-[#121624] border border-[#343e5c] space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="inline-flex items-center gap-1.5 font-semibold text-amber-300">
                  <Clock className="w-3.5 h-3.5" />
                  Đồng hồ tốc độ (đúng càng nhanh sát thương càng cao)
                </span>
                <span
                  className={`font-mono-num font-bold ${
                    timeLeftMs <= 3500 ? 'text-rose-400' : 'text-sky-300'
                  }`}
                >
                  {(timeLeftMs / 1000).toFixed(1)}s
                </span>
              </div>
              <div className="h-2.5 bg-[#1c2236] overflow-hidden">
                <div
                  className={`h-full transition-all duration-75 ${
                    timePct > 50
                      ? 'bg-sky-400'
                      : timePct > 25
                        ? 'bg-amber-400'
                        : 'bg-rose-500'
                  }`}
                  style={{ width: `${timePct}%` }}
                />
              </div>
            </div>

            {/* Question Card */}
            <div className="p-4 sm:p-5 bg-[#121624] border-2 border-amber-400/60 space-y-4">
              {currentQuestion.passage && (
                <p className="p-3 bg-[#1c2236] border border-[#343e5c] text-xs sm:text-sm text-slate-200 leading-relaxed">
                  {currentQuestion.passage}
                </p>
              )}

              <div className="font-semibold text-sm sm:text-base text-white">
                {currentQuestion.question}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {currentQuestion.options.map((opt, idx) => {
                  let btnStyle =
                    'bg-[#1c2236] hover:bg-[#262e47] border-[#343e5c] hover:border-amber-400 text-slate-100';
                  if (roundLocked) {
                    if (idx === currentQuestion.correctIndex) {
                      btnStyle =
                        'bg-emerald-900/70 border-emerald-400 text-emerald-100';
                    } else if (idx === pickedOption) {
                      btnStyle = 'bg-rose-900/70 border-rose-400 text-rose-100';
                    } else {
                      btnStyle = 'bg-[#171c2d] border-[#262f4a] text-slate-500';
                    }
                  }

                  return (
                    <button
                      key={`${currentQuestion.id}_${idx}`}
                      type="button"
                      disabled={roundLocked}
                      onClick={() => resolveRound(idx, false)}
                      className={`p-3 border-2 text-left text-xs sm:text-sm font-medium transition-colors cursor-pointer disabled:cursor-default flex items-start gap-2 ${btnStyle}`}
                    >
                      <span className="font-pixel text-[11px] text-amber-300 shrink-0 mt-0.5">
                        {String.fromCharCode(65 + idx)}.
                      </span>
                      <span>{opt}</span>
                    </button>
                  );
                })}
              </div>

              {combatLog && (
                <div className="p-2.5 bg-[#181e30] border border-[#343e5c] text-xs text-amber-200 flex items-center gap-2">
                  <Zap className="w-4 h-4 text-amber-400 shrink-0" />
                  <span>{combatLog}</span>
                </div>
              )}
            </div>
          </div>
        )}

        {/* RESULT VIEW */}
        {stage === 'RESULT' && summary && (
          <div className="p-5 bg-[#121624] border-2 border-amber-400/70 space-y-5 text-center">
            <div className="space-y-2">
              {summary.won ? (
                <Award className="w-12 h-12 text-amber-300 mx-auto" />
              ) : (
                <XCircle className="w-12 h-12 text-rose-400 mx-auto" />
              )}
              <h3
                className={`font-pixel text-lg sm:text-xl ${
                  summary.won ? 'text-emerald-300' : 'text-rose-300'
                }`}
              >
                {summary.won ? 'CHIẾN THẮNG ĐẤU TRƯỜNG!' : 'THẤT BẠI TRƯỚC BÓNG MA'}
              </h3>
              <p className="text-xs sm:text-sm text-slate-300">
                Đối thủ: <strong className="text-white">{summary.opponentName}</strong> ·{' '}
                {summary.turnsUsed} hiệp · Đúng {summary.correctCount}/{summary.turnsUsed} câu · Tổng sát thương{' '}
                <strong className="text-amber-300">{summary.totalDamageDealt}</strong>
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 max-w-xl mx-auto">
              <div className="p-3 bg-[#1c2236] border border-[#343e5c]">
                <div className="text-[11px] text-slate-400">Biến động Elo</div>
                <div
                  className={`font-pixel text-base mt-1 ${
                    summary.ratingDelta >= 0 ? 'text-emerald-300' : 'text-rose-300'
                  }`}
                >
                  {summary.newRating} ({summary.ratingDelta >= 0 ? '+' : ''}
                  {summary.ratingDelta})
                </div>
              </div>

              <div className="p-3 bg-[#1c2236] border border-[#343e5c]">
                <div className="text-[11px] text-slate-400">Thưởng Vàng</div>
                <div className="font-pixel text-base text-amber-300 mt-1 inline-flex items-center gap-1">
                  <Coins className="w-4 h-4" />+{summary.goldReward}
                </div>
              </div>

              <div className="p-3 bg-[#1c2236] border border-[#343e5c]">
                <div className="text-[11px] text-slate-400">Mảnh Cổ Ngữ</div>
                <div className="font-pixel text-base text-sky-300 mt-1 inline-flex items-center gap-1">
                  <Sparkles className="w-4 h-4" />+{summary.shardsReward}
                </div>
              </div>
            </div>

            {submittingResult && (
              <div className="text-xs text-slate-400 inline-flex items-center gap-1.5">
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                <span>Đang đồng bộ Elo lên máy chủ...</span>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
              <button
                type="button"
                onClick={() => {
                  playClick();
                  setStage('LOBBY');
                  void loadArenaData();
                }}
                className="pixel-btn px-5 py-2.5 bg-amber-500 hover:bg-amber-400 text-[#121624] font-pixel text-xs font-bold inline-flex items-center gap-2 cursor-pointer"
              >
                <Flame className="w-4 h-4" />
                <span>Quay Về Sảnh Đấu Trường</span>
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
