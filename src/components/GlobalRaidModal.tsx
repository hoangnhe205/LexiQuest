import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Coins,
  Crown,
  Flame,
  Gift,
  Loader2,
  RefreshCw,
  Skull,
  Sparkles,
  Swords,
  Ticket,
  Users,
  X,
  Zap,
} from 'lucide-react';
import { COMPANION_CATALOG, ENCOUNTERS } from '../data/gameData';
import { apiUrl } from '../utils/apiConfig';
import type {
  GlobalRaidBossInfo,
  HeroSaveState,
  ReadingChallenge,
} from '../types/game';
import {
  getCurrentWeekInfo,
  getSavedPlayerName,
  pickArenaQuestions,
  savePlayerName,
} from '../utils/community';
import {
  playClick,
  playCrit,
  playDamage,
  playHit,
  playLevelUp,
  playVictory,
} from '../utils/sfx8bit';
import { computeHeroStats } from '../utils/stats';
import {
  computeActiveSetBonuses,
  computeScholarStreakDamageBonus,
  getHeroClassSpec,
  normalizeHeroClassId,
} from '../utils/tacticalBuild';
import { MonsterSprite } from './PixelSprites';
import { getOrCreateCommunitySyncCode } from '../utils/community';

interface GlobalRaidModalProps {
  hero: HeroSaveState;
  onRaidDamageSubmitted: (weekKey: string, damageDealt: number) => void;
  onClaimWeeklyChest: (weekKey: string) => void;
  onClose: () => void;
}

const TOTAL_RAID_ROUNDS = 10;
const RAID_ROUND_SECONDS = 15;
const MAX_RAID_SESSION_DAMAGE = 15000;

export const GlobalRaidModal: React.FC<GlobalRaidModalProps> = ({
  hero,
  onRaidDamageSubmitted,
  onClaimWeeklyChest,
  onClose,
}) => {
  const syncCode = useMemo(
    () => getOrCreateCommunitySyncCode(hero.cloudSyncCode),
    [hero.cloudSyncCode]
  );
  const stats = useMemo(() => computeHeroStats(hero), [hero]);
  const setBonus = useMemo(() => computeActiveSetBonuses(hero), [hero]);
  const heroClassSpec = useMemo(() => getHeroClassSpec(hero.heroClass), [hero.heroClass]);
  const equippedCompanionDef = useMemo(
    () => COMPANION_CATALOG.find((c) => c.id === hero.equippedCompanion) ?? null,
    [hero.equippedCompanion]
  );
  const { resetCountdownVi } = getCurrentWeekInfo();

  const [playerName, setPlayerName] = useState(
    () => getSavedPlayerName() || `HiệpSĩ_Lv${hero.level}`
  );
  const [boss, setBoss] = useState<GlobalRaidBossInfo | null>(null);
  const [loading, setLoading] = useState(true);
  const [warning, setWarning] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Raid Battle State (10 Hiệp)
  const [stage, setStage] = useState<'LOBBY' | 'RAID' | 'SUMMARY'>('LOBBY');
  const [questions, setQuestions] = useState<ReadingChallenge[]>([]);
  const [roundIdx, setRoundIdx] = useState(0);
  const [combo, setCombo] = useState(0);
  const [correctCount, setCorrectCount] = useState(0);
  const [sessionDamage, setSessionDamage] = useState(0);
  const [timeLeftMs, setTimeLeftMs] = useState(RAID_ROUND_SECONDS * 1000);
  const [pickedOption, setPickedOption] = useState<number | null>(null);
  const [roundLocked, setRoundLocked] = useState(false);
  const [roundFeedback, setRoundFeedback] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [lastSubmittedDamage, setLastSubmittedDamage] = useState(0);

  const timerRef = useRef<number | null>(null);
  const roundStartRef = useRef<number>(0);

  const loadRaidStatus = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(apiUrl('/api/global-raid'));
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.boss) {
        throw new Error(
          typeof data?.error === 'string'
            ? data.error
            : 'Không thể tải dữ liệu World Boss Toàn Server.'
        );
      }
      setBoss(data.boss as GlobalRaidBossInfo);
      setWarning(typeof data.warning === 'string' ? data.warning : null);
    } catch (err: unknown) {
      setError(
        err instanceof Error
          ? err.message
          : 'Lỗi kết nối máy chủ Global Raid.'
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadRaidStatus();
  }, [loadRaidStatus]);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) {
        window.clearInterval(timerRef.current);
      }
    };
  }, []);

  const submitSessionDamage = useCallback(
    async (finalDamage: number) => {
      if (timerRef.current !== null) {
        window.clearInterval(timerRef.current);
        timerRef.current = null;
      }

      const clampedDamage = Math.max(
        1,
        Math.min(MAX_RAID_SESSION_DAMAGE, Math.round(finalDamage))
      );
      const cleanName = (playerName.trim() || `HiệpSĩ_Lv${hero.level}`).slice(0, 32);
      savePlayerName(cleanName);

      setSubmitting(true);
      setError(null);
      setLastSubmittedDamage(clampedDamage);

      try {
        const res = await fetch(apiUrl('/api/global-raid/attack'), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            playerName: cleanName,
            syncCode,
            damageDealt: clampedDamage,
          }),
        });
        const data = await res.json().catch(() => ({}));
        if (res.ok && data.boss) {
          setBoss(data.boss as GlobalRaidBossInfo);
          onRaidDamageSubmitted((data.boss as GlobalRaidBossInfo).weekKey, clampedDamage);
          setNotice(
            `Đã giáng ${clampedDamage.toLocaleString('vi-VN')} sát thương lên ${
              (data.boss as GlobalRaidBossInfo).bossName
            }!`
          );
          playVictory();
        } else {
          // Vẫn ghi nhận đóng góp cục bộ nếu server chưa cấu hình Supabase
          const fallbackWeekKey = boss?.weekKey ?? getCurrentWeekInfo().weekKey;
          onRaidDamageSubmitted(fallbackWeekKey, clampedDamage);
          setBoss((prev) =>
            prev
              ? {
                  ...prev,
                  currentHp: Math.max(0, prev.currentHp - clampedDamage),
                }
              : prev
          );
          setWarning(
            typeof data?.error === 'string'
              ? data.error
              : 'Đã ghi nhận sát thương cục bộ (máy chủ chưa kết nối Supabase).'
          );
        }
      } catch {
        const fallbackWeekKey = boss?.weekKey ?? getCurrentWeekInfo().weekKey;
        onRaidDamageSubmitted(fallbackWeekKey, clampedDamage);
        setWarning('Mất kết nối máy chủ — đã lưu tạm đóng góp Raid của bạn.');
      } finally {
        setSubmitting(false);
        setStage('SUMMARY');
      }
    },
    [boss?.weekKey, hero.level, onRaidDamageSubmitted, playerName, syncCode]
  );

  const resolveRaidRound = useCallback(
    (selectedIdx: number | null, timedOut: boolean) => {
      if (roundLocked) return;
      const currentQ = questions[roundIdx];
      if (!currentQ) return;

      if (timerRef.current !== null) {
        window.clearInterval(timerRef.current);
        timerRef.current = null;
      }

      setRoundLocked(true);
      setPickedOption(selectedIdx);

      const elapsedSec = Math.min(
        RAID_ROUND_SECONDS,
        Math.max(0.1, (Date.now() - roundStartRef.current) / 1000)
      );
      const remainingSec = Math.max(0, RAID_ROUND_SECONDS - elapsedSec);
      const isCorrect = !timedOut && selectedIdx === currentQ.correctIndex;

      let nextCombo = isCorrect ? combo + 1 : 0;
      let nextCorrect = isCorrect ? correctCount + 1 : correctCount;
      let nextDamage = sessionDamage;

      if (isCorrect) {
        const speedBonus = 0.9 + (remainingSec / RAID_ROUND_SECONDS) * 0.65;
        const comboBonus = 1 + Math.min(0.6, (nextCombo - 1) * 0.1);
        const classId = normalizeHeroClassId(hero.heroClass);
        const classMult =
          classId === 'scholar'
            ? 1 + computeScholarStreakDamageBonus(classId, nextCombo)
            : classId === 'arcanist'
              ? 1.2
              : elapsedSec <= 6
                ? 1.22
                : 1.05;
        const companionMult =
          1 + (equippedCompanionDef?.perk.heavyAndVoiceBonus ?? 0);
        const isCrit =
          Math.random() <
          0.18 +
            (remainingSec >= 9 ? 0.2 : 0) +
            (equippedCompanionDef?.perk.critBonus ?? 0) +
            stats.perks.critRateBonus;
        const critMult = isCrit ? 1.45 + setBonus.totals.critDamageBonus : 1;

        const basePower = Math.max(
          260,
          Math.round(stats.atk * (1 + setBonus.totals.atkPercent) * 11.5)
        );
        const hitDmg = Math.round(
          basePower * speedBonus * comboBonus * classMult * companionMult * critMult
        );

        nextDamage = Math.min(MAX_RAID_SESSION_DAMAGE, sessionDamage + hitDmg);
        if (isCrit) {
          playCrit();
        } else {
          playHit();
        }
        setRoundFeedback(
          `TRÚNG ĐIỂM YẾU (${elapsedSec.toFixed(1)}s)! +${hitDmg.toLocaleString(
            'vi-VN'
          )} sát thương${isCrit ? ' CHÍ MẠNG' : ''} · Combo x${nextCombo}`
        );
      } else {
        playDamage();
        // Đòn trượt vẫn cào nhẹ 50 sát thương tượng trưng nếu đã có combo trước đó
        const graze = 35;
        nextDamage = Math.min(MAX_RAID_SESSION_DAMAGE, sessionDamage + graze);
        setRoundFeedback(
          `${timedOut ? 'HẾT GIỜ' : 'TRẢ LỜI SAI'}! Đáp án đúng: "${
            currentQ.options[currentQ.correctIndex]
          }" (+${graze} sát thương sượt)`
        );
      }

      setCombo(nextCombo);
      setCorrectCount(nextCorrect);
      setSessionDamage(nextDamage);

      const nextRound = roundIdx + 1;
      window.setTimeout(() => {
        if (nextRound >= questions.length) {
          void submitSessionDamage(nextDamage);
        } else {
          setRoundIdx(nextRound);
          setPickedOption(null);
          setRoundLocked(false);
          setTimeLeftMs(RAID_ROUND_SECONDS * 1000);
          roundStartRef.current = Date.now();
        }
      }, 950);
    },
    [
      roundLocked,
      questions,
      roundIdx,
      combo,
      correctCount,
      sessionDamage,
      hero.heroClass,
      equippedCompanionDef,
      stats.perks.critRateBonus,
      stats.atk,
      setBonus.totals.critDamageBonus,
      setBonus.totals.atkPercent,
      submitSessionDamage,
    ]
  );

  useEffect(() => {
    if (stage !== 'RAID' || roundLocked) return;

    roundStartRef.current = Date.now();
    const totalMs = RAID_ROUND_SECONDS * 1000;
    setTimeLeftMs(totalMs);

    const timer = window.setInterval(() => {
      const elapsed = Date.now() - roundStartRef.current;
      const left = Math.max(0, totalMs - elapsed);
      setTimeLeftMs(left);
      if (left <= 0) {
        window.clearInterval(timer);
        resolveRaidRound(null, true);
      }
    }, 80);

    timerRef.current = timer;
    return () => {
      window.clearInterval(timer);
      if (timerRef.current === timer) {
        timerRef.current = null;
      }
    };
  }, [stage, roundIdx, roundLocked, resolveRaidRound]);

  const handleStartRaid = () => {
    playClick();
    const cleanName = (playerName.trim() || `HiệpSĩ_Lv${hero.level}`).slice(0, 32);
    savePlayerName(cleanName);
    setPlayerName(cleanName);
    setNotice(null);
    setError(null);

    const pool = pickArenaQuestions(ENCOUNTERS, TOTAL_RAID_ROUNDS);
    setQuestions(pool);
    setRoundIdx(0);
    setCombo(0);
    setCorrectCount(0);
    setSessionDamage(0);
    setPickedOption(null);
    setRoundLocked(false);
    setRoundFeedback(
      'Đột kích 10 hiệp bắt đầu! Giữ chuỗi Combo cao & trả lời nhanh để bùng nổ sát thương.'
    );
    setStage('RAID');
  };

  const handleClaimChest = () => {
    if (!boss || !canClaimChest) return;
    playLevelUp();
    onClaimWeeklyChest(boss.weekKey);
    setNotice(
      'Đã nhận Rương Chiến Công World Boss: +2 Cuộn Triệu Hồi, +250 Vàng, +10 Mảnh Cổ Ngữ!'
    );
  };

  const weekKey = boss?.weekKey ?? getCurrentWeekInfo().weekKey;
  const localWeekDamage = hero.raidContributedWeeks?.[weekKey] ?? 0;
  const serverContributor = boss?.topContributors.find(
    (c) => c.syncCode === syncCode
  );
  const myWeekDamage = Math.max(
    localWeekDamage,
    serverContributor?.totalDamage ?? 0
  );
  const alreadyClaimed = (hero.raidClaimedWeeks ?? []).includes(weekKey);
  const isBossDefeated = Boolean(boss && boss.currentHp === 0);
  const canClaimChest = isBossDefeated && myWeekDamage > 0 && !alreadyClaimed;

  const hpPct = boss
    ? Math.max(0, Math.min(100, (boss.currentHp / Math.max(1, boss.maxHp)) * 100))
    : 100;
  const currentQuestion = questions[roundIdx];
  const timePct = Math.max(
    0,
    Math.min(100, (timeLeftMs / (RAID_ROUND_SECONDS * 1000)) * 100)
  );

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="global-raid-modal-title"
      className="fixed inset-0 z-50 bg-black/80 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4"
    >
      <div className="pixel-panel w-full max-w-3xl max-h-[92vh] overflow-y-auto p-4 sm:p-6 space-y-5 relative bg-[#181e30]">
        <button
          type="button"
          onClick={onClose}
          aria-label="Đóng World Boss Toàn Server"
          className="absolute top-3.5 right-3.5 p-1.5 text-slate-400 hover:text-white border border-transparent hover:border-[#343e5c] cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>

        {/* Header */}
        <div className="flex items-start sm:items-center gap-3 pr-9">
          <div className="w-11 h-11 bg-rose-950/80 border-2 border-rose-400 flex items-center justify-center text-rose-300 shrink-0">
            <Skull className="w-6 h-6" />
          </div>
          <div>
            <h2
              id="global-raid-modal-title"
              className="font-pixel text-base sm:text-lg text-rose-300"
            >
              World Boss Toàn Server (Global Raid)
            </h2>
            <p className="text-xs text-slate-300 flex flex-wrap items-center gap-2 mt-0.5">
              <span className="inline-flex items-center gap-1 text-amber-300 font-mono-num">
                <Clock className="w-3.5 h-3.5" />
                Tuần {weekKey} · {resetCountdownVi}
              </span>
            </p>
          </div>
        </div>

        {/* LOBBY STAGE */}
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
                className="p-3 bg-rose-950/70 border border-rose-500/70 text-rose-200 text-xs flex items-start gap-2"
              >
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-rose-300" />
                <span>{error}</span>
              </div>
            )}

            {/* Boss Status Card */}
            <div className="p-4 sm:p-5 bg-[#121624] border-2 border-rose-500/70 space-y-4">
              {loading || !boss ? (
                <div className="py-10 text-center text-xs text-slate-400 flex items-center justify-center gap-2">
                  <Loader2 className="w-4 h-4 animate-spin text-rose-400" />
                  <span>Đang đồng bộ thanh máu World Boss toàn server...</span>
                </div>
              ) : (
                <>
                  <div className="flex flex-col sm:flex-row items-center gap-5">
                    <div className="shrink-0 animate-sprite-bob">
                      <MonsterSprite sprite={boss.bossSprite} size={96} />
                    </div>

                    <div className="flex-1 w-full space-y-2.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <h3 className="font-pixel text-sm sm:text-base text-white">
                            {boss.bossName}
                          </h3>
                          <p className="text-xs text-slate-400">{boss.bossSubtitle}</p>
                        </div>

                        <div className="flex items-center gap-2 text-xs font-mono-num">
                          <span className="px-2 py-0.5 bg-[#1c2236] border border-sky-400/50 text-sky-300 inline-flex items-center gap-1">
                            <Users className="w-3.5 h-3.5" />
                            {boss.participantsCount} Hiệp sĩ
                          </span>
                          <button
                            type="button"
                            onClick={() => void loadRaidStatus()}
                            title="Làm mới trạng thái Boss"
                            className="p-1.5 bg-[#1c2236] border border-[#343e5c] hover:border-amber-400 text-slate-300 hover:text-white cursor-pointer"
                          >
                            <RefreshCw className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>

                      {/* Massive Shared HP Bar */}
                      <div className="space-y-1">
                        <div className="flex items-center justify-between text-xs font-mono-num">
                          <span className="text-rose-300 font-bold">
                            {isBossDefeated
                              ? 'ĐÃ BỊ TOÀN SERVER HẠ GỤC!'
                              : 'HP CHUNG TOÀN SERVER'}
                          </span>
                          <span className="text-white font-bold">
                            {boss.currentHp.toLocaleString('vi-VN')} /{' '}
                            {boss.maxHp.toLocaleString('vi-VN')} ({hpPct.toFixed(1)}%)
                          </span>
                        </div>
                        <div className="h-4 bg-[#1c2236] border-2 border-rose-500/60 overflow-hidden">
                          <div
                            className={`h-full transition-all duration-500 ${
                              isBossDefeated
                                ? 'bg-emerald-500'
                                : 'bg-gradient-to-r from-rose-600 via-rose-500 to-amber-500'
                            }`}
                            style={{ width: `${hpPct}%` }}
                          />
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-300">
                        <span>
                          Đóng góp tuần này của bạn:{' '}
                          <strong className="font-mono-num text-amber-300">
                            {myWeekDamage.toLocaleString('vi-VN')} DMG
                          </strong>
                        </span>
                        <span className="text-[11px] text-slate-400">
                          {heroClassSpec.icon} {heroClassSpec.nameVi} · ATK {stats.atk}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Player Name + Raid CTA */}
                  <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 border-t border-[#262f4a] pt-3.5">
                    <input
                      type="text"
                      maxLength={32}
                      value={playerName}
                      onChange={(e) => setPlayerName(e.target.value)}
                      placeholder="Tên Hiệp Sĩ ghi danh Bảng Vàng..."
                      className="flex-1 bg-[#1c2236] border-2 border-[#343e5c] focus:border-rose-400 focus:outline-none px-3 py-2 text-xs sm:text-sm text-white"
                    />
                    <button
                      type="button"
                      onClick={handleStartRaid}
                      className="pixel-btn px-4 py-2.5 bg-rose-500 hover:bg-rose-400 text-white font-pixel text-xs font-bold inline-flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer"
                    >
                      <Swords className="w-4 h-4" />
                      <span>Tham Chiến Raid (10 Hiệp)</span>
                    </button>
                  </div>

                  {/* Weekly Victory Chest Button */}
                  <div
                    className={`p-3.5 border-2 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                      canClaimChest
                        ? 'bg-amber-950/45 border-amber-400 shadow-[0_0_20px_rgba(251,191,36,0.2)]'
                        : 'bg-[#171c2e] border-[#343e5c]'
                    }`}
                  >
                    <div className="space-y-0.5">
                      <div className="flex items-center gap-1.5 font-pixel text-xs text-amber-300">
                        <Gift className="w-4 h-4" />
                        <span>Rương Chiến Công Toàn Server</span>
                      </div>
                      <p className="text-[11px] text-slate-300">
                        {alreadyClaimed
                          ? `Bạn đã nhận Rương Chiến Công tuần ${weekKey}.`
                          : isBossDefeated && myWeekDamage > 0
                            ? 'World Boss đã gục ngã! Bấm nhận ngay phần thưởng chiến công của bạn.'
                            : isBossDefeated
                              ? 'Boss đã bị hạ gục — hãy đóng góp ít nhất 1 lượt Raid để mở khóa rương!'
                              : 'Mở khóa khi máu chung Boss chạm 0 HP và bạn có đóng góp sát thương tuần này.'}
                      </p>
                    </div>

                    <button
                      type="button"
                      disabled={!canClaimChest}
                      onClick={handleClaimChest}
                      className={`pixel-btn px-3.5 py-2 text-xs font-bold inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 ${
                        canClaimChest
                          ? 'bg-amber-400 hover:bg-amber-300 text-[#121624] border-yellow-200 cursor-pointer animate-pulse'
                          : 'bg-[#121624] border-[#343e5c] text-slate-500 cursor-not-allowed'
                      }`}
                    >
                      {alreadyClaimed ? (
                        <>
                          <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                          <span>Đã Nhận Tuần Này</span>
                        </>
                      ) : (
                        <>
                          <Ticket className="w-3.5 h-3.5" />
                          <span>
                            Nhận Rương Chiến Công (+2 Cuộn Triệu Hồi, +250 Vàng, +10 Mảnh)
                          </span>
                        </>
                      )}
                    </button>
                  </div>
                </>
              )}
            </div>

            {/* Top 10 Damage Contributors */}
            <div className="bg-[#121624] border-2 border-[#343e5c] p-4 space-y-3">
              <div className="flex items-center justify-between border-b border-[#262f4a] pb-2">
                <h3 className="font-pixel text-xs sm:text-sm text-amber-300 flex items-center gap-2">
                  <Crown className="w-4 h-4" />
                  <span>Bảng Vàng Top 10 Sát Thương Tuần</span>
                </h3>
                <span className="text-[11px] font-mono-num text-slate-400">
                  {boss?.topContributors.length ?? 0}/10
                </span>
              </div>

              {!boss || boss.topContributors.length === 0 ? (
                <p className="text-xs text-slate-400 py-3 text-center">
                  Chưa có hiệp sĩ nào tấn công World Boss tuần này. Hãy là người tiên phong!
                </p>
              ) : (
                <div className="divide-y divide-[#232b42]">
                  {boss.topContributors.slice(0, 10).map((entry, idx) => {
                    const isMe = entry.syncCode === syncCode;
                    return (
                      <div
                        key={`${entry.syncCode}_${idx}`}
                        className={`py-2 px-2 flex items-center justify-between gap-3 text-xs ${
                          isMe ? 'bg-rose-950/35' : ''
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span
                            className={`w-6 font-pixel text-xs text-center shrink-0 ${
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
                          <span className="font-bold text-white truncate">
                            {entry.playerName}
                          </span>
                          {isMe && (
                            <span className="px-1.5 py-0.5 text-[10px] bg-rose-500/20 border border-rose-400 text-rose-200">
                              BẠN
                            </span>
                          )}
                        </div>

                        <div className="font-mono-num text-right shrink-0">
                          <span className="text-amber-300 font-bold">
                            {entry.totalDamage.toLocaleString('vi-VN')} DMG
                          </span>
                          <span className="text-[10px] text-slate-400 ml-2">
                            ({entry.attacksCount} lượt)
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </>
        )}

        {/* RAID 10-ROUND STAGE */}
        {stage === 'RAID' && currentQuestion && (
          <div className="space-y-4">
            <div className="grid grid-cols-3 gap-2.5 text-center">
              <div className="p-2.5 bg-[#121624] border border-[#343e5c]">
                <div className="text-[10px] text-slate-400 uppercase">Hiệp Raid</div>
                <div className="font-pixel text-sm text-white mt-0.5">
                  {roundIdx + 1}/{questions.length}
                </div>
              </div>
              <div className="p-2.5 bg-[#121624] border border-amber-400/60">
                <div className="text-[10px] text-amber-300 uppercase">Tổng Sát Thương</div>
                <div className="font-pixel text-sm text-amber-300 font-mono-num mt-0.5">
                  {sessionDamage.toLocaleString('vi-VN')}
                </div>
              </div>
              <div className="p-2.5 bg-[#121624] border border-rose-400/60">
                <div className="text-[10px] text-rose-300 uppercase">Chuỗi Combo</div>
                <div className="font-pixel text-sm text-rose-300 mt-0.5">
                  x{combo}
                </div>
              </div>
            </div>

            {/* Timer */}
            <div className="p-3 bg-[#121624] border border-[#343e5c] space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-300 inline-flex items-center gap-1.5">
                  <Flame className="w-3.5 h-3.5 text-amber-400" />
                  {boss?.bossName ?? 'World Boss'}
                </span>
                <span className="font-mono-num font-bold text-sky-300">
                  {(timeLeftMs / 1000).toFixed(1)}s
                </span>
              </div>
              <div className="h-2.5 bg-[#1c2236] overflow-hidden">
                <div
                  className={`h-full transition-all duration-75 ${
                    timePct > 50
                      ? 'bg-emerald-400'
                      : timePct > 25
                        ? 'bg-amber-400'
                        : 'bg-rose-500'
                  }`}
                  style={{ width: `${timePct}%` }}
                />
              </div>
            </div>

            {/* Question */}
            <div className="p-4 sm:p-5 bg-[#121624] border-2 border-rose-400/60 space-y-4">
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
                    'bg-[#1c2236] hover:bg-[#262e47] border-[#343e5c] hover:border-rose-400 text-slate-100';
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
                      onClick={() => resolveRaidRound(idx, false)}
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

              {roundFeedback && (
                <div className="p-2.5 bg-[#181e30] border border-[#343e5c] text-xs text-amber-200 flex items-center gap-2">
                  <Zap className="w-4 h-4 text-amber-400 shrink-0" />
                  <span>{roundFeedback}</span>
                </div>
              )}
            </div>
          </div>
        )}

        {/* SUMMARY STAGE */}
        {stage === 'SUMMARY' && (
          <div className="p-5 bg-[#121624] border-2 border-amber-400/70 space-y-5 text-center">
            <Sparkles className="w-11 h-11 text-amber-300 mx-auto" />
            <div className="space-y-1.5">
              <h3 className="font-pixel text-base sm:text-lg text-amber-300">
                HOÀN TẤT ĐỢT ĐỘT KÍCH 10 HIỆP!
              </h3>
              <p className="text-xs sm:text-sm text-slate-300">
                Bạn đã trả lời đúng <strong className="text-emerald-300">{correctCount}/{TOTAL_RAID_ROUNDS}</strong> câu và gửi{' '}
                <strong className="text-rose-300 font-mono-num">
                  {lastSubmittedDamage.toLocaleString('vi-VN')} sát thương
                </strong>{' '}
                vào thanh máu chung của toàn server!
              </p>
            </div>

            {submitting ? (
              <div className="text-xs text-slate-400 inline-flex items-center gap-2">
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Đang cập nhật sát thương lên máy chủ...</span>
              </div>
            ) : (
              <div className="flex flex-wrap items-center justify-center gap-3">
                <div className="px-4 py-2 bg-[#1c2236] border border-[#343e5c] text-xs font-mono-num text-amber-300 inline-flex items-center gap-1.5">
                  <Coins className="w-3.5 h-3.5" />
                  Tổng đóng góp tuần: {myWeekDamage.toLocaleString('vi-VN')} DMG
                </div>
              </div>
            )}

            <button
              type="button"
              onClick={() => {
                playClick();
                setStage('LOBBY');
                void loadRaidStatus();
              }}
              className="pixel-btn px-5 py-2.5 bg-amber-500 hover:bg-amber-400 text-[#121624] font-pixel text-xs font-bold cursor-pointer"
            >
              Xem Bảng Vàng &amp; Thanh Máu Boss
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
