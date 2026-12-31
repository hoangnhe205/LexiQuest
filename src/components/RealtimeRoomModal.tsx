import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Clock,
  Coins,
  Copy,
  Crown,
  Flame,
  LogOut,
  Radio,
  RefreshCw,
  Shield,
  Skull,
  Sparkles,
  Swords,
  Users,
  Volume2,
  Wifi,
  X,
  XCircle,
  Zap,
} from 'lucide-react';
import type { HeroSaveState } from '../types/game';
import {
  createRealtimeRoomTransport,
  isSupabaseRealtimeConfigured,
  type RealtimeRoomTransport,
} from '../lib/supabaseRealtime';
import {
  buildCoopBossProfile,
  buildSeededMatchQuestions,
  generateRoomCode,
  isValidRoomCode,
  normalizeRoomCode,
  REALTIME_DAILY_REWARD_LIMIT,
  REALTIME_REWARD_GOLD,
  REALTIME_REWARD_SHARDS,
  REALTIME_ROUND_COUNT,
  REALTIME_ROUND_MS,
  REALTIME_ROUND_SECONDS,
  resolveCoopRound,
  resolvePvpRound,
  type CoopBossProfile,
  type CoopRoundResolution,
  type PlayerRoundAnswer,
  type PvpRoundResolution,
  type RealtimeCefrBand,
  type RealtimeMatchQuestion,
  type RealtimePlayerInfo,
  type RealtimeRoomMode,
} from '../utils/realtimeRoom';
import { getSavedPlayerName, savePlayerName } from '../utils/community';
import { getLocalDateKey } from '../utils/dailyQuests';
import { computeHeroStats } from '../utils/stats';
import { getHeroClassSpec, normalizeHeroClassId } from '../utils/tacticalBuild';
import {
  playClick,
  playCrit,
  playDamage,
  playHit,
  playLevelUp,
} from '../utils/sfx8bit';
import { getEffectiveVoiceVolume } from '../utils/audioMixer';
import { MonsterSprite } from './PixelSprites';

export interface RealtimeMatchRewardPayload {
  won: boolean;
  mode: RealtimeRoomMode;
  goldReward: number;
  shardsReward: number;
  rewardClaimed: boolean;
  dateKey: string;
}

interface RealtimeRoomModalProps {
  hero: HeroSaveState;
  onMatchComplete: (payload: RealtimeMatchRewardPayload) => void;
  onClose: () => void;
}

type ScreenStage = 'lobby' | 'waiting' | 'battle' | 'summary';

interface RoundOutcomeSnapshot {
  pvp?: PvpRoundResolution;
  coop?: CoopRoundResolution;
  hostAnswer: PlayerRoundAnswer;
  guestAnswer: PlayerRoundAnswer;
}

interface MatchSummaryState {
  outcome: 'win' | 'loss' | 'draw';
  mode: RealtimeRoomMode;
  roundsPlayed: number;
  myCorrect: number;
  peerCorrect: number;
  maxSharedCombo: number;
  bossRemainingHp: number;
  bossMaxHp: number;
  myRemainingHp: number;
  peerRemainingHp: number;
  goldReward: number;
  shardsReward: number;
  rewardClaimed: boolean;
  reasonVi: string;
}

const CEFR_OPTIONS: Array<{
  id: RealtimeCefrBand;
  label: string;
  desc: string;
}> = [
  { id: 'A1-A2', label: 'A1 – A2', desc: 'Thảo Nguyên · Cơ bản' },
  { id: 'A2-B1', label: 'A2 – B1', desc: 'Chợ Đồng Hồ · Trung cấp' },
  { id: 'B1-B2', label: 'B1 – B2', desc: 'Thành Trì · Nâng cao' },
];

function createLocalTabPlayerId(): string {
  const rand =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().replace(/-/g, '').slice(0, 10)
      : `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;
  return `rt_${rand}`;
}

function speakListeningPrompt(text: string): void {
  try {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    const voiceVolume = getEffectiveVoiceVolume();
    if (voiceVolume <= 0) return;
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = 'en-US';
    utter.rate = 0.95;
    utter.volume = voiceVolume;
    window.speechSynthesis.speak(utter);
  } catch {
    // ignore speech synthesis error
  }
}

export const RealtimeRoomModal: React.FC<RealtimeRoomModalProps> = ({
  hero,
  onMatchComplete,
  onClose,
}) => {
  const todayKey = useMemo(() => getLocalDateKey(), []);
  const claimedToday =
    hero.realtimeRewardDate === todayKey
      ? Math.max(0, hero.realtimeRewardsClaimedToday ?? 0)
      : 0;
  const remainingRewardSlots = Math.max(
    0,
    REALTIME_DAILY_REWARD_LIMIT - claimedToday
  );

  const heroStats = useMemo(() => computeHeroStats(hero), [hero]);
  const heroClassId = useMemo(
    () => normalizeHeroClassId(hero.heroClass),
    [hero.heroClass]
  );
  const supabaseOnline = useMemo(() => isSupabaseRealtimeConfigured(), []);
  const localPlayerIdRef = useRef<string>(createLocalTabPlayerId());

  // Screen & lobby state
  const [stage, setStage] = useState<ScreenStage>('lobby');
  const [playerName, setPlayerName] = useState<string>(
    () => getSavedPlayerName() || `HiệpSĩ_Lv${hero.level}`
  );
  const [selectedMode, setSelectedMode] = useState<RealtimeRoomMode>('pvp_1v1');
  const [selectedCefr, setSelectedCefr] = useState<RealtimeCefrBand>('A1-A2');
  const [joinCodeInput, setJoinCodeInput] = useState<string>('');
  const [roomCode, setRoomCode] = useState<string>('');
  const [isHost, setIsHost] = useState<boolean>(false);
  const [connectionStatus, setConnectionStatus] = useState<
    'idle' | 'connecting' | 'connected' | 'closed'
  >('idle');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [copiedCode, setCopiedCode] = useState<boolean>(false);

  // Room participants
  const [localReady, setLocalReady] = useState<boolean>(false);
  const [peerPlayer, setPeerPlayer] = useState<RealtimePlayerInfo | null>(null);

  // Active battle state
  const [questions, setQuestions] = useState<RealtimeMatchQuestion[]>([]);
  const [roundIndex, setRoundIndex] = useState<number>(0);
  const [timeLeftMs, setTimeLeftMs] = useState<number>(REALTIME_ROUND_MS);
  const [myHp, setMyHp] = useState<number>(220);
  const [myMaxHp, setMyMaxHp] = useState<number>(220);
  const [peerHp, setPeerHp] = useState<number>(220);
  const [peerMaxHp, setPeerMaxHp] = useState<number>(220);
  const [coopBoss, setCoopBoss] = useState<CoopBossProfile | null>(null);
  const [bossHp, setBossHp] = useState<number>(0);
  const [sharedCombo, setSharedCombo] = useState<number>(0);
  const [maxSharedCombo, setMaxSharedCombo] = useState<number>(0);
  const [myCorrectCount, setMyCorrectCount] = useState<number>(0);
  const [peerCorrectCount, setPeerCorrectCount] = useState<number>(0);

  const [myAnswer, setMyAnswer] = useState<PlayerRoundAnswer | null>(null);
  const [peerAnswer, setPeerAnswer] = useState<PlayerRoundAnswer | null>(null);
  const [roundOutcome, setRoundOutcome] =
    useState<RoundOutcomeSnapshot | null>(null);
  const [showAudioTranscript, setShowAudioTranscript] =
    useState<boolean>(false);

  // Summary & Rematch state
  const [summary, setSummary] = useState<MatchSummaryState | null>(null);
  const [localRematch, setLocalRematch] = useState<boolean>(false);
  const [peerRematch, setPeerRematch] = useState<boolean>(false);

  // Refs to keep callbacks fresh without reconnecting transport
  const transportRef = useRef<RealtimeRoomTransport | null>(null);
  const stageRef = useRef<ScreenStage>(stage);
  const isHostRef = useRef<boolean>(isHost);
  const selectedModeRef = useRef<RealtimeRoomMode>(selectedMode);
  const selectedCefrRef = useRef<RealtimeCefrBand>(selectedCefr);
  const localReadyRef = useRef<boolean>(localReady);
  const peerPlayerRef = useRef<RealtimePlayerInfo | null>(peerPlayer);
  const roundIndexRef = useRef<number>(roundIndex);
  const roundStartMsRef = useRef<number>(Date.now());
  const resolvedRoundRef = useRef<number>(-1);
  const rewardSubmittedRef = useRef<boolean>(false);
  const peerAnswersByRoundRef = useRef<Map<number, PlayerRoundAnswer>>(
    new Map()
  );
  const myAnswerRef = useRef<PlayerRoundAnswer | null>(null);
  const advanceTimerRef = useRef<number | null>(null);
  const claimedTodayRef = useRef<number>(claimedToday);

  stageRef.current = stage;
  isHostRef.current = isHost;
  selectedModeRef.current = selectedMode;
  selectedCefrRef.current = selectedCefr;
  localReadyRef.current = localReady;
  peerPlayerRef.current = peerPlayer;
  roundIndexRef.current = roundIndex;
  myAnswerRef.current = myAnswer;
  claimedTodayRef.current = claimedToday;

  const buildLocalPlayerInfo = useCallback(
    (readyFlag: boolean, hostFlag: boolean): RealtimePlayerInfo => {
      const cleanName = playerName.trim() || `HiệpSĩ_Lv${hero.level}`;
      return {
        id: localPlayerIdRef.current,
        name: cleanName.slice(0, 24),
        heroClass: heroClassId,
        level: hero.level,
        atk: Math.max(22, Math.min(90, heroStats.atk)),
        maxHp: Math.max(180, Math.min(480, Math.round(heroStats.maxHp * 1.4))),
        ready: readyFlag,
        isHost: hostFlag,
      };
    },
    [playerName, hero.level, heroClassId, heroStats.atk, heroStats.maxHp]
  );

  const clearAdvanceTimer = useCallback(() => {
    if (advanceTimerRef.current !== null) {
      window.clearTimeout(advanceTimerRef.current);
      advanceTimerRef.current = null;
    }
  }, []);

  const disconnectTransport = useCallback(() => {
    clearAdvanceTimer();
    if (transportRef.current) {
      transportRef.current.disconnect();
      transportRef.current = null;
    }
    setConnectionStatus('idle');
  }, [clearAdvanceTimer]);

  useEffect(() => {
    return () => {
      disconnectTransport();
      try {
        if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
          window.speechSynthesis.cancel();
        }
      } catch {
        // ignore
      }
    };
  }, [disconnectTransport]);

  const startSeededMatchLocally = useCallback(
    (
      seed: number,
      mode: RealtimeRoomMode,
      cefrBand: RealtimeCefrBand,
      peerSnapshot: RealtimePlayerInfo | null
    ) => {
      clearAdvanceTimer();
      const me = buildLocalPlayerInfo(true, isHostRef.current);
      const other = peerSnapshot ?? peerPlayerRef.current;
      if (!other) return;

      const hostPlayer = isHostRef.current ? me : other;
      const guestPlayer = isHostRef.current ? other : me;

      const matchQuestions = buildSeededMatchQuestions(
        cefrBand,
        seed,
        REALTIME_ROUND_COUNT
      );

      setSelectedMode(mode);
      setSelectedCefr(cefrBand);
      setQuestions(matchQuestions);
      setRoundIndex(0);
      setTimeLeftMs(REALTIME_ROUND_MS);
      setMyMaxHp(me.maxHp);
      setMyHp(me.maxHp);
      setPeerMaxHp(other.maxHp);
      setPeerHp(other.maxHp);
      setSharedCombo(0);
      setMaxSharedCombo(0);
      setMyCorrectCount(0);
      setPeerCorrectCount(0);
      setMyAnswer(null);
      setPeerAnswer(null);
      setRoundOutcome(null);
      setSummary(null);
      setLocalRematch(false);
      setPeerRematch(false);
      setShowAudioTranscript(false);
      peerAnswersByRoundRef.current.clear();
      resolvedRoundRef.current = -1;
      rewardSubmittedRef.current = false;
      roundStartMsRef.current = Date.now();

      if (mode === 'coop_boss') {
        const boss = buildCoopBossProfile(
          cefrBand,
          hostPlayer.atk,
          guestPlayer.atk
        );
        setCoopBoss(boss);
        setBossHp(boss.maxHp);
      } else {
        setCoopBoss(null);
        setBossHp(0);
      }

      setStage('battle');
    },
    [buildLocalPlayerInfo, clearAdvanceTimer]
  );

  const connectToRoom = useCallback(
    (code: string, hostFlag: boolean, mode: RealtimeRoomMode, cefr: RealtimeCefrBand) => {
      disconnectTransport();
      const cleanName = playerName.trim() || `HiệpSĩ_Lv${hero.level}`;
      savePlayerName(cleanName);

      setRoomCode(code);
      setIsHost(hostFlag);
      isHostRef.current = hostFlag;
      setSelectedMode(mode);
      selectedModeRef.current = mode;
      setSelectedCefr(cefr);
      selectedCefrRef.current = cefr;
      setLocalReady(false);
      localReadyRef.current = false;
      setPeerPlayer(null);
      peerPlayerRef.current = null;
      setErrorMsg(null);
      setStage('waiting');

      const localInfo = buildLocalPlayerInfo(false, hostFlag);

      const transport = createRealtimeRoomTransport(code, localInfo, {
        onStatusChange: (status) => {
          setConnectionStatus(status);
        },
        onPresenceSync: (players) => {
          const remote = players.find(
            (p) => p.id !== localPlayerIdRef.current
          );
          if (remote) {
            setPeerPlayer(remote);
          }
        },
        onEvent: (type, payload) => {
          if (type === 'join') {
            const p = payload as {
              player: RealtimePlayerInfo;
              mode?: RealtimeRoomMode;
              cefrBand?: RealtimeCefrBand;
              isSyncReply?: boolean;
            };
            if (p.player.id === localPlayerIdRef.current) return;
            setPeerPlayer(p.player);
            if (!isHostRef.current) {
              if (p.mode) setSelectedMode(p.mode);
              if (p.cefrBand) setSelectedCefr(p.cefrBand);
            }
            // Nếu chưa phải phản hồi đồng bộ thì gửi lại thông tin của mình để tab kia nhìn thấy ngay
            if (!p.isSyncReply && transportRef.current) {
              const mySnapshot = buildLocalPlayerInfo(
                localReadyRef.current,
                isHostRef.current
              );
              void transportRef.current.send('join', {
                player: mySnapshot,
                mode: isHostRef.current ? selectedModeRef.current : undefined,
                cefrBand: isHostRef.current
                  ? selectedCefrRef.current
                  : undefined,
                isSyncReply: true,
              });
            }
            return;
          }

          if (type === 'ready') {
            const p = payload as {
              playerId: string;
              ready: boolean;
              mode?: RealtimeRoomMode;
              cefrBand?: RealtimeCefrBand;
            };
            setPeerPlayer((prev) =>
              prev && prev.id === p.playerId
                ? { ...prev, ready: p.ready }
                : prev
            );
            if (!isHostRef.current) {
              if (p.mode) setSelectedMode(p.mode);
              if (p.cefrBand) setSelectedCefr(p.cefrBand);
            }
            return;
          }

          if (type === 'start_match') {
            const p = payload as {
              seed: number;
              mode: RealtimeRoomMode;
              cefrBand: RealtimeCefrBand;
              hostId: string;
            };
            startSeededMatchLocally(
              p.seed,
              p.mode,
              p.cefrBand,
              peerPlayerRef.current
            );
            return;
          }

          if (type === 'submit_answer') {
            const p = payload as {
              playerId: string;
              roundIndex: number;
              selectedIndex: number | null;
              isCorrect: boolean;
              responseTimeMs: number;
            };
            const answer: PlayerRoundAnswer = {
              selectedIndex: p.selectedIndex,
              isCorrect: p.isCorrect,
              responseTimeMs: p.responseTimeMs,
            };
            peerAnswersByRoundRef.current.set(p.roundIndex, answer);
            if (p.roundIndex === roundIndexRef.current) {
              setPeerAnswer(answer);
            }
            return;
          }

          if (type === 'rematch') {
            const p = payload as { playerId: string; requested: boolean };
            setPeerRematch(p.requested);
            return;
          }

          if (type === 'leave') {
            const p = payload as { playerId: string };
            setPeerPlayer((prev) =>
              prev && prev.id === p.playerId ? null : prev
            );
            setPeerRematch(false);
            if (stageRef.current === 'waiting') {
              setErrorMsg('Bạn cùng phòng vừa rời khỏi phòng chờ.');
            }
          }
        },
      });

      transportRef.current = transport;

      // Gửi tín hiệu join (lặp nhẹ 1 nhịp sau 250ms để bảo đảm BroadcastChannel/Supabase bắt tay xong)
      const sendJoinHello = () => {
        if (!transportRef.current) return;
        void transportRef.current.send('join', {
          player: buildLocalPlayerInfo(localReadyRef.current, hostFlag),
          mode: hostFlag ? mode : undefined,
          cefrBand: hostFlag ? cefr : undefined,
          isSyncReply: false,
        });
      };
      sendJoinHello();
      window.setTimeout(sendJoinHello, 300);
    },
    [
      buildLocalPlayerInfo,
      disconnectTransport,
      hero.level,
      playerName,
      startSeededMatchLocally,
    ]
  );

  // Tự động đồng bộ đáp án peer nếu peer đã nộp trước khi round chuyển sang
  useEffect(() => {
    if (stage !== 'battle') return;
    const queued = peerAnswersByRoundRef.current.get(roundIndex);
    if (queued && !peerAnswer) {
      setPeerAnswer(queued);
    }
  }, [stage, roundIndex, peerAnswer]);

  // Bộ đếm thời gian 12 giây cho từng câu hỏi
  useEffect(() => {
    if (stage !== 'battle' || roundOutcome) return;

    roundStartMsRef.current = Date.now();
    setTimeLeftMs(REALTIME_ROUND_MS);

    const timer = window.setInterval(() => {
      const elapsed = Date.now() - roundStartMsRef.current;
      const remaining = Math.max(0, REALTIME_ROUND_MS - elapsed);
      setTimeLeftMs(remaining);

      if (remaining === 0) {
        // Tự động chốt timeout nếu bản thân chưa trả lời
        if (!myAnswerRef.current) {
          const timeoutAns: PlayerRoundAnswer = {
            selectedIndex: null,
            isCorrect: false,
            responseTimeMs: REALTIME_ROUND_MS,
          };
          setMyAnswer(timeoutAns);
          void transportRef.current?.send('submit_answer', {
            playerId: localPlayerIdRef.current,
            roundIndex: roundIndexRef.current,
            ...timeoutAns,
          });
        }
      }
    }, 100);

    return () => window.clearInterval(timer);
  }, [stage, roundIndex, roundOutcome]);

  // Nếu đã hết 12s + 1.5s grace mà chưa nhận gói từ peer (VD: peer mất kết nối), tự điền timeout để tránh treo
  useEffect(() => {
    if (stage !== 'battle' || roundOutcome || timeLeftMs > 0 || peerAnswer) {
      return;
    }
    const grace = window.setTimeout(() => {
      if (resolvedRoundRef.current === roundIndexRef.current) return;
      const fallbackPeerAns: PlayerRoundAnswer = {
        selectedIndex: null,
        isCorrect: false,
        responseTimeMs: REALTIME_ROUND_MS,
      };
      setPeerAnswer(fallbackPeerAns);
    }, 1500);
    return () => window.clearTimeout(grace);
  }, [stage, roundOutcome, timeLeftMs, peerAnswer]);

  const finalizeMatch = useCallback(
    (finalState: {
      nextMyHp: number;
      nextPeerHp: number;
      nextBossHp: number;
      nextMyCorrect: number;
      nextPeerCorrect: number;
      nextMaxCombo: number;
      roundsPlayed: number;
    }) => {
      let outcome: 'win' | 'loss' | 'draw' = 'draw';
      let reasonVi = '';

      if (selectedMode === 'pvp_1v1') {
        if (finalState.nextMyHp > finalState.nextPeerHp) {
          outcome = 'win';
          reasonVi =
            finalState.nextPeerHp <= 0
              ? 'Bạn đã hạ gục đối thủ trực diện!'
              : 'Hết 10 hiệp — bạn dẫn trước HP và giành chiến thắng!';
        } else if (finalState.nextMyHp < finalState.nextPeerHp) {
          outcome = 'loss';
          reasonVi =
            finalState.nextMyHp <= 0
              ? 'Bạn đã cạn HP trước đối thủ.'
              : 'Hết 10 hiệp — đối thủ còn nhiều HP hơn.';
        } else if (finalState.nextMyCorrect > finalState.nextPeerCorrect) {
          outcome = 'win';
          reasonVi = 'HP hòa nhau nhưng bạn trả lời đúng nhiều câu hơn!';
        } else if (finalState.nextMyCorrect < finalState.nextPeerCorrect) {
          outcome = 'loss';
          reasonVi = 'HP hòa nhau — đối thủ trả lời đúng nhiều hơn.';
        } else {
          outcome = 'draw';
          reasonVi = 'Trận đấu bất phân thắng bại sau 10 hiệp kịch tính!';
        }
      } else {
        // Co-op Boss
        const bossDefeated = finalState.nextBossHp <= 0;
        const teamAlive = finalState.nextMyHp > 0 || finalState.nextPeerHp > 0;
        if (bossDefeated) {
          outcome = 'win';
          reasonVi =
            'Tuyệt vời! Bạn và đồng đội đã phối hợp hạ gục Boss Siêu Khó!';
        } else if (!teamAlive) {
          outcome = 'loss';
          reasonVi = 'Cả đội đã gục ngã trước sức mạnh của Boss Co-op.';
        } else {
          outcome = 'loss';
          reasonVi = `Hết 10 hiệp nhưng Boss vẫn còn ${finalState.nextBossHp} HP! Hãy tăng Đòn Hợp Kích 1.6x ở lượt sau.`;
        }
      }

      const canClaim =
        outcome === 'win' &&
        claimedTodayRef.current < REALTIME_DAILY_REWARD_LIMIT;
      const goldReward = canClaim ? REALTIME_REWARD_GOLD : 0;
      const shardsReward = canClaim ? REALTIME_REWARD_SHARDS : 0;

      if (outcome === 'win') {
        playLevelUp();
      } else {
        playDamage();
      }

      setSummary({
        outcome,
        mode: selectedMode,
        roundsPlayed: finalState.roundsPlayed,
        myCorrect: finalState.nextMyCorrect,
        peerCorrect: finalState.nextPeerCorrect,
        maxSharedCombo: finalState.nextMaxCombo,
        bossRemainingHp: finalState.nextBossHp,
        bossMaxHp: coopBoss?.maxHp ?? 0,
        myRemainingHp: finalState.nextMyHp,
        peerRemainingHp: finalState.nextPeerHp,
        goldReward,
        shardsReward,
        rewardClaimed: canClaim,
        reasonVi,
      });
      setStage('summary');

      if (!rewardSubmittedRef.current) {
        rewardSubmittedRef.current = true;
        onMatchComplete({
          won: outcome === 'win',
          mode: selectedMode,
          goldReward,
          shardsReward,
          rewardClaimed: canClaim,
          dateKey: todayKey,
        });
      }
    },
    [coopBoss?.maxHp, onMatchComplete, selectedMode, todayKey]
  );

  // Giải quyết lượt đấu khi CẢ 2 đã chốt đáp án (100% đồng bộ giữa 2 máy)
  useEffect(() => {
    if (stage !== 'battle' || !myAnswer || !peerAnswer || roundOutcome) return;
    if (resolvedRoundRef.current === roundIndex) return;
    if (!peerPlayer) return;

    resolvedRoundRef.current = roundIndex;

    const me = buildLocalPlayerInfo(true, isHost);
    const hostPlayer = isHost ? me : peerPlayer;
    const guestPlayer = isHost ? peerPlayer : me;
    const hostAns = isHost ? myAnswer : peerAnswer;
    const guestAns = isHost ? peerAnswer : myAnswer;

    const nextMyCorrect = myCorrectCount + (myAnswer.isCorrect ? 1 : 0);
    const nextPeerCorrect = peerCorrectCount + (peerAnswer.isCorrect ? 1 : 0);
    setMyCorrectCount(nextMyCorrect);
    setPeerCorrectCount(nextPeerCorrect);

    let nextMyHp = myHp;
    let nextPeerHp = peerHp;
    let nextBossHp = bossHp;
    let nextCombo = sharedCombo;
    let nextMaxCombo = maxSharedCombo;
    let snapshot: RoundOutcomeSnapshot;

    if (selectedMode === 'pvp_1v1') {
      const res = resolvePvpRound(
        hostAns,
        guestAns,
        hostPlayer.atk,
        guestPlayer.atk
      );
      const dmgToMe = isHost ? res.damageToP1 : res.damageToP2;
      const dmgToPeer = isHost ? res.damageToP2 : res.damageToP1;
      nextMyHp = Math.max(0, myHp - dmgToMe);
      nextPeerHp = Math.max(0, peerHp - dmgToPeer);
      setMyHp(nextMyHp);
      setPeerHp(nextPeerHp);

      if (dmgToPeer > 0 && dmgToMe === 0) {
        playCrit();
      } else if (dmgToPeer > dmgToMe) {
        playHit();
      } else if (dmgToMe > 0) {
        playDamage();
      }

      snapshot = { pvp: res, hostAnswer: hostAns, guestAnswer: guestAns };
    } else {
      const bossAtk = coopBoss?.atk ?? 26;
      const res = resolveCoopRound(
        hostAns,
        guestAns,
        hostPlayer.atk,
        guestPlayer.atk,
        bossAtk,
        sharedCombo
      );
      const dmgToMe = isHost ? res.bossDamageToP1 : res.bossDamageToP2;
      const dmgToPeer = isHost ? res.bossDamageToP2 : res.bossDamageToP1;
      nextMyHp = Math.max(0, myHp - dmgToMe);
      nextPeerHp = Math.max(0, peerHp - dmgToPeer);
      nextBossHp = Math.max(0, bossHp - res.totalDamageToBoss);
      nextCombo = res.nextSharedCombo;
      nextMaxCombo = Math.max(maxSharedCombo, nextCombo);

      setMyHp(nextMyHp);
      setPeerHp(nextPeerHp);
      setBossHp(nextBossHp);
      setSharedCombo(nextCombo);
      setMaxSharedCombo(nextMaxCombo);

      if (res.isSynergyStrike) {
        playCrit();
      } else if (res.totalDamageToBoss > 0) {
        playHit();
      } else {
        playDamage();
      }

      snapshot = { coop: res, hostAnswer: hostAns, guestAnswer: guestAns };
    }

    setRoundOutcome(snapshot);

    const isMatchOver =
      roundIndex + 1 >= questions.length ||
      (selectedMode === 'pvp_1v1' && (nextMyHp <= 0 || nextPeerHp <= 0)) ||
      (selectedMode === 'coop_boss' &&
        (nextBossHp <= 0 || (nextMyHp <= 0 && nextPeerHp <= 0)));

    clearAdvanceTimer();
    advanceTimerRef.current = window.setTimeout(() => {
      if (isMatchOver) {
        finalizeMatch({
          nextMyHp,
          nextPeerHp,
          nextBossHp,
          nextMyCorrect,
          nextPeerCorrect,
          nextMaxCombo,
          roundsPlayed: roundIndex + 1,
        });
      } else {
        setRoundIndex((prev) => prev + 1);
        setMyAnswer(null);
        setPeerAnswer(null);
        setRoundOutcome(null);
        setShowAudioTranscript(false);
      }
    }, 2400);
  }, [
    bossHp,
    buildLocalPlayerInfo,
    clearAdvanceTimer,
    coopBoss?.atk,
    finalizeMatch,
    isHost,
    maxSharedCombo,
    myAnswer,
    myCorrectCount,
    myHp,
    peerAnswer,
    peerCorrectCount,
    peerHp,
    peerPlayer,
    questions.length,
    roundIndex,
    roundOutcome,
    selectedMode,
    sharedCombo,
    stage,
  ]);

  // Khi cả 2 đều bấm Rematch -> Host tự khởi tạo trận mới cùng phòng
  useEffect(() => {
    if (stage !== 'summary') return;
    if (!localRematch || !peerRematch || !peerPlayer) return;
    if (!isHost) return;

    const nextSeed = Math.floor(Math.random() * 2147483646) + 1;
    void transportRef.current?.send('start_match', {
      seed: nextSeed,
      mode: selectedMode,
      cefrBand: selectedCefr,
      hostId: localPlayerIdRef.current,
    });
    startSeededMatchLocally(nextSeed, selectedMode, selectedCefr, peerPlayer);
  }, [
    isHost,
    localRematch,
    peerPlayer,
    peerRematch,
    selectedCefr,
    selectedMode,
    stage,
    startSeededMatchLocally,
  ]);

  const handleCreateRoom = () => {
    playClick();
    const code = generateRoomCode();
    connectToRoom(code, true, selectedMode, selectedCefr);
  };

  const handleJoinRoom = (e: React.FormEvent) => {
    e.preventDefault();
    playClick();
    const normalized = normalizeRoomCode(joinCodeInput);
    if (!isValidRoomCode(normalized)) {
      setErrorMsg(
        'Mã phòng cần đúng 4 ký tự chữ/số hợp lệ (không gồm O, 0, I, 1).'
      );
      return;
    }
    connectToRoom(normalized, false, selectedMode, selectedCefr);
  };

  const handleCopyRoomCode = async () => {
    playClick();
    try {
      await navigator.clipboard.writeText(roomCode);
      setCopiedCode(true);
      window.setTimeout(() => setCopiedCode(false), 1800);
    } catch {
      setCopiedCode(true);
      window.setTimeout(() => setCopiedCode(false), 1800);
    }
  };

  const handleToggleReady = () => {
    playClick();
    const nextReady = !localReady;
    setLocalReady(nextReady);
    localReadyRef.current = nextReady;
    const updatedInfo = buildLocalPlayerInfo(nextReady, isHost);
    void transportRef.current?.updatePresence(updatedInfo);
    void transportRef.current?.send('ready', {
      playerId: localPlayerIdRef.current,
      ready: nextReady,
      mode: isHost ? selectedMode : undefined,
      cefrBand: isHost ? selectedCefr : undefined,
    });
  };

  const handleHostStartMatch = () => {
    if (!isHost || !peerPlayer || !localReady || !peerPlayer.ready) return;
    playClick();
    const seed = Math.floor(Math.random() * 2147483646) + 1;
    void transportRef.current?.send('start_match', {
      seed,
      mode: selectedMode,
      cefrBand: selectedCefr,
      hostId: localPlayerIdRef.current,
    });
    startSeededMatchLocally(seed, selectedMode, selectedCefr, peerPlayer);
  };

  const handleSubmitOption = (optionIndex: number) => {
    if (stage !== 'battle' || myAnswer || roundOutcome) return;
    const currentQ = questions[roundIndex];
    if (!currentQ) return;

    playClick();
    const elapsedMs = Math.max(
      120,
      Math.min(REALTIME_ROUND_MS, Date.now() - roundStartMsRef.current)
    );
    const ans: PlayerRoundAnswer = {
      selectedIndex: optionIndex,
      isCorrect: optionIndex === currentQ.correctIndex,
      responseTimeMs: elapsedMs,
    };
    setMyAnswer(ans);
    void transportRef.current?.send('submit_answer', {
      playerId: localPlayerIdRef.current,
      roundIndex,
      ...ans,
    });
  };

  const handleRequestRematch = () => {
    playClick();
    const next = !localRematch;
    setLocalRematch(next);
    void transportRef.current?.send('rematch', {
      playerId: localPlayerIdRef.current,
      requested: next,
    });
  };

  const handleLeaveToLobby = () => {
    playClick();
    disconnectTransport();
    setStage('lobby');
    setRoomCode('');
    setPeerPlayer(null);
    setLocalReady(false);
    setSummary(null);
    setErrorMsg(null);
  };

  const localInfoPreview = useMemo(
    () => buildLocalPlayerInfo(localReady, isHost),
    [buildLocalPlayerInfo, localReady, isHost]
  );

  const currentQuestion = questions[roundIndex] ?? null;
  const bothReady = Boolean(peerPlayer && localReady && peerPlayer.ready);
  const myClassSpec = getHeroClassSpec(localInfoPreview.heroClass);
  const peerClassSpec = peerPlayer
    ? getHeroClassSpec(peerPlayer.heroClass)
    : null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-2.5 sm:p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Phòng Đấu Bạn Bè 1v1 & Co-op Boss"
    >
      <div className="pixel-panel w-full max-w-4xl bg-[#121624] border-2 border-cyan-400/80 shadow-[0_0_36px_rgba(34,211,238,0.2)] max-h-[94vh] flex flex-col overflow-hidden">
        {/* Top Modal Header */}
        <div className="px-4 sm:px-6 py-3.5 bg-[#1c2236] border-b-2 border-[#343e5c] flex flex-wrap items-center justify-between gap-2.5 shrink-0">
          <div className="flex flex-wrap items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 bg-[#121624] border-2 border-cyan-400/80 flex items-center justify-center text-cyan-300 shrink-0">
              <Swords className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="font-pixel text-xs sm:text-sm text-cyan-300 truncate">
                PHÒNG ĐẤU THỜI GIAN THỰC (1V1 / CO-OP)
              </h2>
              <div className="flex flex-wrap items-center gap-2 mt-0.5">
                {supabaseOnline ? (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-bold bg-emerald-950/80 border border-emerald-400/70 text-emerald-300">
                    <Wifi className="w-3 h-3" />
                    Supabase Realtime Online
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-bold bg-amber-950/80 border border-amber-400/70 text-amber-300">
                    <Radio className="w-3 h-3" />
                    Chế độ 2 Tab Cục Bộ
                  </span>
                )}
                <span className="text-[11px] font-mono-num text-slate-300">
                  Thưởng ngày: {claimedToday}/{REALTIME_DAILY_REWARD_LIMIT} lượt
                  (+{REALTIME_REWARD_GOLD}V, +{REALTIME_REWARD_SHARDS} Mảnh)
                </span>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              playClick();
              disconnectTransport();
              onClose();
            }}
            className="pixel-btn px-2.5 py-1.5 bg-[#121624] hover:bg-[#262e47] border-[#343e5c] text-slate-200 text-xs font-bold inline-flex items-center gap-1 cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
            <span>Đóng</span>
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-4 sm:p-6 overflow-y-auto flex-1 space-y-5">
          {errorMsg && (
            <div className="p-3 bg-rose-950/70 border-2 border-rose-500/80 text-rose-200 text-xs sm:text-sm flex items-center justify-between gap-2">
              <span>{errorMsg}</span>
              <button
                type="button"
                onClick={() => setErrorMsg(null)}
                className="text-rose-300 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

          {/* ==================== STAGE 1: LOBBY ==================== */}
          {stage === 'lobby' && (
            <div className="space-y-5">
              {/* Tên hiển thị */}
              <div className="p-4 bg-[#1c2236] border-2 border-[#343e5c] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="space-y-1">
                  <div className="text-xs font-bold text-amber-300 uppercase tracking-wide">
                    Danh tính chiến đấu
                  </div>
                  <p className="text-xs text-slate-400">
                    {myClassSpec.icon} {myClassSpec.nameVi} · Lv.{hero.level} ·
                    ATK {localInfoPreview.atk} · HP {localInfoPreview.maxHp} ·
                    Thắng Realtime: {hero.realtimeWins ?? 0}
                  </p>
                </div>
                <input
                  type="text"
                  value={playerName}
                  maxLength={24}
                  onChange={(e) => setPlayerName(e.target.value)}
                  placeholder="Nhập tên Hiệp Sĩ..."
                  className="px-3 py-2 bg-[#121624] border-2 border-[#43507a] focus:border-cyan-400 outline-none text-sm text-white font-semibold w-full sm:w-60"
                />
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                {/* Cột trái: Tạo Phòng Mới */}
                <div className="p-4 sm:p-5 bg-[#1c2236] border-2 border-cyan-400/60 space-y-4">
                  <div className="flex items-center justify-between gap-2 border-b border-[#343e5c] pb-2.5">
                    <h3 className="font-pixel text-xs sm:text-sm text-cyan-300">
                      1. TẠO PHÒNG MỚI
                    </h3>
                    <span className="text-[10px] font-mono-num px-2 py-0.5 bg-[#121624] border border-cyan-400/50 text-cyan-200">
                      10 CÂU · 12s/CÂU
                    </span>
                  </div>

                  {/* Chọn chế độ */}
                  <div className="space-y-2">
                    <div className="text-xs font-bold text-slate-300">
                      Chọn Chế Độ Thi Đấu
                    </div>
                    <div className="grid grid-cols-2 gap-2.5">
                      <button
                        type="button"
                        onClick={() => {
                          playClick();
                          setSelectedMode('pvp_1v1');
                        }}
                        className={`p-3 border-2 text-left transition-colors cursor-pointer ${
                          selectedMode === 'pvp_1v1'
                            ? 'bg-sky-950/75 border-sky-400 text-white'
                            : 'bg-[#121624] border-[#343e5c] text-slate-300 hover:border-slate-400'
                        }`}
                      >
                        <div className="flex items-center gap-1.5 font-pixel text-[11px] text-sky-300">
                          <Swords className="w-3.5 h-3.5" />
                          <span>1v1 Bạn Bè</span>
                        </div>
                        <p className="text-[11px] text-slate-400 mt-1">
                          Trả lời đúng nhanh hơn ra đòn trước (tới 1.35x ST)!
                        </p>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          playClick();
                          setSelectedMode('coop_boss');
                        }}
                        className={`p-3 border-2 text-left transition-colors cursor-pointer ${
                          selectedMode === 'coop_boss'
                            ? 'bg-rose-950/75 border-rose-400 text-white'
                            : 'bg-[#121624] border-[#343e5c] text-slate-300 hover:border-slate-400'
                        }`}
                      >
                        <div className="flex items-center gap-1.5 font-pixel text-[11px] text-rose-300">
                          <Skull className="w-3.5 h-3.5" />
                          <span>Co-op Boss</span>
                        </div>
                        <p className="text-[11px] text-slate-400 mt-1">
                          Cả 2 cùng đúng kích hoạt Đòn Hợp Kích 1.6x!
                        </p>
                      </button>
                    </div>
                  </div>

                  {/* Chọn CEFR */}
                  <div className="space-y-2">
                    <div className="text-xs font-bold text-slate-300">
                      Chọn Mức Độ CEFR
                    </div>
                    <div className="grid grid-cols-3 gap-2">
                      {CEFR_OPTIONS.map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => {
                            playClick();
                            setSelectedCefr(opt.id);
                          }}
                          className={`p-2 border-2 text-center cursor-pointer transition-colors ${
                            selectedCefr === opt.id
                              ? 'bg-amber-950/60 border-amber-400 text-amber-200'
                              : 'bg-[#121624] border-[#343e5c] text-slate-300 hover:border-slate-400'
                          }`}
                        >
                          <div className="font-pixel text-[11px]">
                            {opt.label}
                          </div>
                          <div className="text-[10px] text-slate-400 mt-0.5 truncate">
                            {opt.desc}
                          </div>
                        </button>
                      ))}
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={handleCreateRoom}
                    className="pixel-btn w-full py-3 bg-cyan-500 hover:bg-cyan-400 text-[#121624] font-pixel text-xs sm:text-sm font-bold cursor-pointer flex items-center justify-center gap-2"
                  >
                    <Sparkles className="w-4 h-4" />
                    <span>
                      Tạo Phòng ({selectedMode === 'pvp_1v1' ? '1v1' : 'Co-op Boss'})
                    </span>
                  </button>
                </div>

                {/* Cột phải: Vào Phòng Bằng Mã 4 Ký Tự */}
                <form
                  onSubmit={handleJoinRoom}
                  className="p-4 sm:p-5 bg-[#1c2236] border-2 border-amber-400/60 flex flex-col justify-between gap-4"
                >
                  <div className="space-y-4">
                    <div className="flex items-center justify-between gap-2 border-b border-[#343e5c] pb-2.5">
                      <h3 className="font-pixel text-xs sm:text-sm text-amber-300">
                        2. VÀO PHÒNG BẰNG MÃ
                      </h3>
                      <span className="text-[10px] font-mono-num px-2 py-0.5 bg-[#121624] border border-amber-400/50 text-amber-200">
                        4 KÝ TỰ
                      </span>
                    </div>

                    <p className="text-xs text-slate-300 leading-relaxed">
                      Nhập mã phòng 4 ký tự do bạn bè gửi (hoặc từ tab thứ 2 của
                      trình duyệt nếu bạn đang kiểm thử cục bộ).
                    </p>

                    <div className="space-y-2">
                      <label
                        htmlFor="realtime-room-code-input"
                        className="text-xs font-bold text-slate-300 block"
                      >
                        Mã Phòng (VD: K7M2)
                      </label>
                      <input
                        id="realtime-room-code-input"
                        type="text"
                        value={joinCodeInput}
                        maxLength={4}
                        onChange={(e) =>
                          setJoinCodeInput(normalizeRoomCode(e.target.value))
                        }
                        placeholder="ABCD"
                        className="w-full px-4 py-3.5 bg-[#121624] border-2 border-[#43507a] focus:border-amber-400 outline-none text-center font-pixel text-xl tracking-[0.4em] text-amber-300 uppercase"
                      />
                    </div>
                  </div>

                  <div className="space-y-2.5">
                    <button
                      type="submit"
                      className="pixel-btn w-full py-3 bg-amber-500 hover:bg-amber-400 text-[#121624] font-pixel text-xs sm:text-sm font-bold cursor-pointer flex items-center justify-center gap-2"
                    >
                      <Users className="w-4 h-4" />
                      <span>Vào Phòng Ngay</span>
                    </button>
                    <p className="text-[11px] text-slate-400 text-center">
                      {supabaseOnline
                        ? 'Kết nối đa máy thời gian thực qua Supabase Channel.'
                        : 'Đang dùng BroadcastChannel — mở 2 tab cùng URL để ghép cặp ngay!'}
                    </p>
                  </div>
                </form>
              </div>
            </div>
          )}

          {/* ==================== STAGE 2: WAITING ROOM ==================== */}
          {stage === 'waiting' && (
            <div className="space-y-5">
              {/* Mã phòng lớn + sao chép */}
              <div className="p-4 sm:p-5 bg-[#1c2236] border-2 border-amber-400/80 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs text-slate-400 uppercase font-bold">
                      Mã Phòng Đấu
                    </span>
                    <span className="px-2 py-0.5 text-[11px] font-bold bg-[#121624] border border-cyan-400/60 text-cyan-300">
                      {selectedMode === 'pvp_1v1'
                        ? '⚔️ 1v1 Bạn Bè'
                        : '🐉 Co-op Boss Siêu Khó'}
                    </span>
                    <span className="px-2 py-0.5 text-[11px] font-mono-num font-bold bg-[#121624] border border-amber-400/60 text-amber-300">
                      CEFR {selectedCefr}
                    </span>
                  </div>
                  <div className="font-pixel text-3xl sm:text-4xl tracking-[0.3em] text-amber-300">
                    {roomCode}
                  </div>
                  <div className="text-xs text-slate-400">
                    Trạng thái kênh:{' '}
                    <span
                      className={
                        connectionStatus === 'connected'
                          ? 'text-emerald-300 font-semibold'
                          : 'text-amber-300'
                      }
                    >
                      {connectionStatus === 'connected'
                        ? 'Đã kết nối'
                        : 'Đang thiết lập...'}
                    </span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={handleCopyRoomCode}
                    className="pixel-btn px-4 py-2.5 bg-amber-500 hover:bg-amber-400 text-[#121624] text-xs sm:text-sm font-bold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    {copiedCode ? (
                      <>
                        <Check className="w-4 h-4" />
                        <span>Đã Sao Chép!</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-4 h-4" />
                        <span>Sao chép mã</span>
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={handleLeaveToLobby}
                    className="pixel-btn px-3.5 py-2.5 bg-[#121624] hover:bg-[#262e47] border-rose-400/60 text-rose-300 text-xs sm:text-sm font-bold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <LogOut className="w-4 h-4" />
                    <span>Rời Phòng</span>
                  </button>
                </div>
              </div>

              {/* Thẻ 2 người chơi */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {/* Người chơi hiện tại */}
                <div
                  className={`p-4 bg-[#1c2236] border-2 space-y-3 ${
                    localReady ? 'border-emerald-400' : 'border-[#343e5c]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1 text-[11px] font-pixel text-amber-300">
                      {isHost ? (
                        <>
                          <Crown className="w-3.5 h-3.5" /> CHỦ PHÒNG (BẠN)
                        </>
                      ) : (
                        'KHÁCH MỜI (BẠN)'
                      )}
                    </span>
                    <span
                      className={`px-2 py-0.5 text-[11px] font-bold border ${
                        localReady
                          ? 'bg-emerald-950/80 border-emerald-400 text-emerald-300'
                          : 'bg-[#121624] border-slate-500 text-slate-400'
                      }`}
                    >
                      {localReady ? '✓ SẴN SÀNG' : 'CHƯA SẴN SÀNG'}
                    </span>
                  </div>

                  <div className="flex items-center gap-3">
                    <div
                      className="w-12 h-12 bg-[#121624] border-2 flex items-center justify-center text-2xl shrink-0"
                      style={{ borderColor: myClassSpec.accentColor }}
                    >
                      {myClassSpec.icon}
                    </div>
                    <div className="min-w-0">
                      <div className="font-bold text-white truncate">
                        {localInfoPreview.name}
                      </div>
                      <div className="text-xs text-slate-300">
                        {myClassSpec.nameVi} · Lv.{localInfoPreview.level}
                      </div>
                      <div className="text-[11px] font-mono-num text-slate-400">
                        ATK {localInfoPreview.atk} · HP {localInfoPreview.maxHp}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Đối thủ / Đồng đội */}
                <div
                  className={`p-4 bg-[#1c2236] border-2 space-y-3 ${
                    peerPlayer?.ready
                      ? 'border-emerald-400'
                      : peerPlayer
                        ? 'border-cyan-400/70'
                        : 'border-dashed border-[#43507a]'
                  }`}
                >
                  {peerPlayer && peerClassSpec ? (
                    <>
                      <div className="flex items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1 text-[11px] font-pixel text-cyan-300">
                          {peerPlayer.isHost ? (
                            <>
                              <Crown className="w-3.5 h-3.5" /> CHỦ PHÒNG
                            </>
                          ) : selectedMode === 'pvp_1v1' ? (
                            'ĐỐI THỦ'
                          ) : (
                            'ĐỒNG ĐỘI'
                          )}
                        </span>
                        <span
                          className={`px-2 py-0.5 text-[11px] font-bold border ${
                            peerPlayer.ready
                              ? 'bg-emerald-950/80 border-emerald-400 text-emerald-300'
                              : 'bg-[#121624] border-amber-400/60 text-amber-300'
                          }`}
                        >
                          {peerPlayer.ready ? '✓ SẴN SÀNG' : 'ĐANG CHUẨN BỊ'}
                        </span>
                      </div>

                      <div className="flex items-center gap-3">
                        <div
                          className="w-12 h-12 bg-[#121624] border-2 flex items-center justify-center text-2xl shrink-0"
                          style={{ borderColor: peerClassSpec.accentColor }}
                        >
                          {peerClassSpec.icon}
                        </div>
                        <div className="min-w-0">
                          <div className="font-bold text-white truncate">
                            {peerPlayer.name}
                          </div>
                          <div className="text-xs text-slate-300">
                            {peerClassSpec.nameVi} · Lv.{peerPlayer.level}
                          </div>
                          <div className="text-[11px] font-mono-num text-slate-400">
                            ATK {peerPlayer.atk} · HP {peerPlayer.maxHp}
                          </div>
                        </div>
                      </div>
                    </>
                  ) : (
                    <div className="h-full flex flex-col items-center justify-center text-center py-4 space-y-2">
                      <Users className="w-7 h-7 text-slate-500 animate-pulse" />
                      <div className="text-xs font-bold text-slate-300">
                        Đang chờ người chơi thứ 2 vào phòng...
                      </div>
                      <p className="text-[11px] text-slate-400 max-w-xs">
                        Gửi mã <strong className="text-amber-300">{roomCode}</strong> cho bạn bè
                        {!supabaseOnline
                          ? ' hoặc mở thêm 1 tab LexiQuest trên trình duyệt này và nhập mã để test ngay!'
                          : ' để ghép trận thời gian thực!'}
                      </p>
                    </div>
                  )}
                </div>
              </div>

              {/* Nút Sẵn Sàng / Bắt Đầu */}
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-end gap-3 pt-1">
                <button
                  type="button"
                  onClick={handleToggleReady}
                  className={`pixel-btn px-5 py-3 text-xs sm:text-sm font-pixel font-bold cursor-pointer ${
                    localReady
                      ? 'bg-emerald-950/80 border-emerald-400 text-emerald-300 hover:bg-emerald-900/70'
                      : 'bg-sky-500 hover:bg-sky-400 text-[#121624]'
                  }`}
                >
                  {localReady ? '✓ Đã Sẵn Sàng (Bấm để hủy)' : 'Sẵn Sàng'}
                </button>

                {isHost ? (
                  <button
                    type="button"
                    disabled={!bothReady}
                    onClick={handleHostStartMatch}
                    className={`pixel-btn px-6 py-3 text-xs sm:text-sm font-pixel font-bold flex items-center justify-center gap-2 ${
                      bothReady
                        ? 'bg-amber-500 hover:bg-amber-400 text-[#121624] cursor-pointer'
                        : 'bg-[#1c2236] border-[#343e5c] text-slate-500 cursor-not-allowed'
                    }`}
                  >
                    <Swords className="w-4 h-4" />
                    <span>Bắt Đầu Trận Đấu</span>
                  </button>
                ) : (
                  <div className="text-xs text-slate-400 text-center sm:text-right">
                    {bothReady
                      ? 'Cả 2 đã sẵn sàng — đang chờ Chủ Phòng bấm Bắt Đầu...'
                      : 'Hãy bấm Sẵn Sàng để Chủ Phòng bắt đầu trận đấu!'}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* ==================== STAGE 3: REALTIME BATTLE ==================== */}
          {stage === 'battle' && currentQuestion && peerPlayer && (
            <div className="space-y-4">
              {/* Top Battle HUD: Round + Timer */}
              <div className="p-3 bg-[#1c2236] border-2 border-[#343e5c] flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <span className="font-pixel text-xs sm:text-sm text-amber-300">
                    CÂU {roundIndex + 1}/{questions.length}
                  </span>
                  <span className="px-2 py-0.5 text-[11px] font-bold bg-[#121624] border border-cyan-400/60 text-cyan-300">
                    {currentQuestion.skill === 'listening'
                      ? '🎧 Nghe hiểu'
                      : '📖 Đọc & Ngữ pháp'}
                  </span>
                </div>

                <div className="flex items-center gap-2.5 flex-1 sm:flex-initial justify-end">
                  <div className="w-28 sm:w-40 h-3 bg-[#121624] border border-[#343e5c] overflow-hidden">
                    <div
                      className={`h-full transition-all duration-100 ${
                        timeLeftMs <= 4000 ? 'bg-rose-500' : 'bg-cyan-400'
                      }`}
                      style={{
                        width: `${Math.max(
                          0,
                          Math.min(100, (timeLeftMs / REALTIME_ROUND_MS) * 100)
                        )}%`,
                      }}
                    />
                  </div>
                  <span
                    className={`font-mono-num text-sm font-bold inline-flex items-center gap-1 min-w-[52px] justify-end ${
                      timeLeftMs <= 4000
                        ? 'text-rose-400 animate-pulse'
                        : 'text-cyan-300'
                    }`}
                  >
                    <Clock className="w-4 h-4" />
                    {(timeLeftMs / 1000).toFixed(1)}s
                  </span>
                </div>
              </div>

              {/* Combatants HUD: 1v1 vs Co-op Boss */}
              {selectedMode === 'pvp_1v1' ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {/* My HP Card */}
                  <div className="p-3.5 bg-[#1c2236] border-2 border-emerald-400/70 space-y-2">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-bold text-emerald-300 truncate">
                        {myClassSpec.icon} {localInfoPreview.name} (Bạn)
                      </span>
                      <span className="font-mono-num text-white font-bold">
                        {myHp}/{myMaxHp} HP
                      </span>
                    </div>
                    <div className="h-3.5 bg-[#121624] border border-[#343e5c] overflow-hidden">
                      <div
                        className="h-full bg-emerald-500 transition-all duration-300"
                        style={{
                          width: `${Math.max(0, (myHp / Math.max(1, myMaxHp)) * 100)}%`,
                        }}
                      />
                    </div>
                    <div className="text-[11px] text-slate-400 flex items-center justify-between">
                      <span>Đúng: {myCorrectCount}</span>
                      <span>ATK {localInfoPreview.atk}</span>
                    </div>
                  </div>

                  {/* Opponent HP Card */}
                  <div className="p-3.5 bg-[#1c2236] border-2 border-rose-400/70 space-y-2">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-bold text-rose-300 truncate">
                        {peerClassSpec?.icon} {peerPlayer.name} (Đối thủ)
                      </span>
                      <span className="font-mono-num text-white font-bold">
                        {peerHp}/{peerMaxHp} HP
                      </span>
                    </div>
                    <div className="h-3.5 bg-[#121624] border border-[#343e5c] overflow-hidden">
                      <div
                        className="h-full bg-rose-500 transition-all duration-300"
                        style={{
                          width: `${Math.max(0, (peerHp / Math.max(1, peerMaxHp)) * 100)}%`,
                        }}
                      />
                    </div>
                    <div className="text-[11px] text-slate-400 flex items-center justify-between">
                      <span>Đúng: {peerCorrectCount}</span>
                      <span>ATK {peerPlayer.atk}</span>
                    </div>
                  </div>
                </div>
              ) : (
                /* Co-op Boss HUD */
                <div className="space-y-3">
                  {coopBoss && (
                    <div className="p-4 bg-gradient-to-r from-[#24162b] via-[#1c2236] to-[#24162b] border-2 border-rose-500/80 flex flex-col sm:flex-row sm:items-center gap-4">
                      <div className="w-16 h-16 bg-[#121624] border-2 border-rose-400 flex items-center justify-center shrink-0 mx-auto sm:mx-0">
                        <MonsterSprite sprite={coopBoss.sprite} size={56} />
                      </div>
                      <div className="flex-1 space-y-2 min-w-0">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div>
                            <div className="font-pixel text-xs sm:text-sm text-rose-300">
                              {coopBoss.nameVi}
                            </div>
                            <div className="text-[11px] text-slate-400">
                              {coopBoss.subtitleEn} · Boss ATK {coopBoss.atk}
                            </div>
                          </div>
                          <span className="font-mono-num text-sm font-bold text-white">
                            {bossHp}/{coopBoss.maxHp} HP
                          </span>
                        </div>

                        <div className="h-4 bg-[#121624] border border-rose-400/60 overflow-hidden">
                          <div
                            className="h-full bg-gradient-to-r from-rose-600 to-amber-500 transition-all duration-300"
                            style={{
                              width: `${Math.max(
                                0,
                                (bossHp / Math.max(1, coopBoss.maxHp)) * 100
                              )}%`,
                            }}
                          />
                        </div>

                        {/* Thanh Combo Hợp Kích */}
                        <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
                          <div className="flex items-center gap-2">
                            <span
                              className={`inline-flex items-center gap-1 px-2.5 py-0.5 text-[11px] font-pixel border ${
                                sharedCombo > 0
                                  ? 'bg-amber-500 text-[#121624] border-yellow-200'
                                  : 'bg-[#121624] text-amber-300 border-amber-400/50'
                              }`}
                            >
                              <Flame className="w-3.5 h-3.5" />
                              COMBO HỢP KÍCH x{sharedCombo}
                            </span>
                            <span className="text-[11px] text-amber-200/90">
                              Cả 2 cùng đúng → Đòn Hợp Kích 1.6x!
                            </span>
                          </div>
                          <div className="text-[11px] font-mono-num text-slate-300">
                            Bạn: {myHp}/{myMaxHp} HP · {peerPlayer.name}: {peerHp}/
                            {peerMaxHp} HP
                          </div>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Trạng thái chốt đáp án thời gian thực */}
              {!roundOutcome && (peerAnswer || myAnswer) && (
                <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2 bg-amber-950/50 border border-amber-400/70 text-xs">
                  {peerAnswer ? (
                    <span className="font-bold text-amber-300 inline-flex items-center gap-1.5 animate-pulse">
                      <Zap className="w-4 h-4" />
                      {selectedMode === 'pvp_1v1'
                        ? 'Đối thủ đã chốt đáp án!'
                        : 'Đồng đội đã chốt đáp án!'}
                    </span>
                  ) : (
                    <span className="text-slate-300">
                      {selectedMode === 'pvp_1v1'
                        ? 'Đối thủ đang suy nghĩ...'
                        : 'Đồng đội đang suy nghĩ...'}
                    </span>
                  )}
                  {myAnswer && (
                    <span className="text-cyan-300 font-semibold">
                      Bạn đã chốt ({(myAnswer.responseTimeMs / 1000).toFixed(1)}s)
                      — đang chờ công bố kết quả lượt...
                    </span>
                  )}
                </div>
              )}

              {/* Khung câu hỏi */}
              <div className="p-4 sm:p-5 bg-[#1c2236] border-2 border-[#343e5c] space-y-4">
                {currentQuestion.skill === 'reading' && currentQuestion.passage && (
                  <div className="p-3.5 bg-[#121624] border border-[#343e5c] text-sm text-slate-100 leading-relaxed">
                    {currentQuestion.passage}
                  </div>
                )}

                {currentQuestion.skill === 'listening' &&
                  currentQuestion.audioText && (
                    <div className="p-3.5 bg-[#121624] border border-cyan-400/50 space-y-2.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            speakListeningPrompt(currentQuestion.audioText!)
                          }
                          className="pixel-btn px-3.5 py-2 bg-cyan-500 hover:bg-cyan-400 text-[#121624] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <Volume2 className="w-4 h-4" />
                          <span>Nghe Câu Tiếng Anh</span>
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setShowAudioTranscript((prev) => !prev)
                          }
                          className="text-xs text-slate-400 hover:text-cyan-300 underline cursor-pointer"
                        >
                          {showAudioTranscript
                            ? 'Ẩn lời thoại'
                            : 'Hiện lời thoại (nếu loa tắt)'}
                        </button>
                      </div>
                      {showAudioTranscript && (
                        <p className="text-xs sm:text-sm text-cyan-100 italic">
                          &ldquo;{currentQuestion.audioText}&rdquo;
                        </p>
                      )}
                    </div>
                  )}

                <div className="text-sm sm:text-base font-bold text-white">
                  {currentQuestion.question}
                </div>

                {/* 4 phương án trả lời */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {currentQuestion.options.map((opt, idx) => {
                    const letter = String.fromCharCode(65 + idx);
                    const isSelected = myAnswer?.selectedIndex === idx;
                    const isCorrectOpt = idx === currentQuestion.correctIndex;
                    let btnClass =
                      'bg-[#121624] hover:bg-[#262e47] border-[#343e5c] hover:border-cyan-400/70 text-slate-100';

                    if (roundOutcome) {
                      if (isCorrectOpt) {
                        btnClass =
                          'bg-emerald-950/85 border-emerald-400 text-emerald-200';
                      } else if (isSelected && !isCorrectOpt) {
                        btnClass =
                          'bg-rose-950/85 border-rose-400 text-rose-200';
                      } else {
                        btnClass =
                          'bg-[#121624]/60 border-[#262e47] text-slate-500';
                      }
                    } else if (isSelected) {
                      btnClass =
                        'bg-cyan-950/80 border-cyan-400 text-cyan-100';
                    }

                    return (
                      <button
                        key={idx}
                        type="button"
                        disabled={Boolean(myAnswer || roundOutcome)}
                        onClick={() => handleSubmitOption(idx)}
                        className={`p-3 border-2 text-left text-xs sm:text-sm font-semibold flex items-start gap-2.5 transition-colors ${btnClass} ${
                          myAnswer || roundOutcome
                            ? 'cursor-default'
                            : 'cursor-pointer'
                        }`}
                      >
                        <span className="font-pixel text-[11px] px-1.5 py-0.5 bg-[#1c2236] border border-[#43507a] text-amber-300 shrink-0">
                          {letter}
                        </span>
                        <span className="leading-snug">{opt}</span>
                      </button>
                    );
                  })}
                </div>

                {/* Kết quả lượt đấu */}
                {roundOutcome && (
                  <div
                    className={`p-3.5 border-2 space-y-1.5 ${
                      roundOutcome.coop?.isSynergyStrike
                        ? 'bg-amber-950/75 border-amber-400 text-amber-100'
                        : 'bg-[#121624] border-cyan-400/70 text-slate-100'
                    }`}
                  >
                    <div className="flex flex-wrap items-center gap-2 text-xs sm:text-sm font-bold">
                      {roundOutcome.coop?.isSynergyStrike ? (
                        <Zap className="w-4 h-4 text-amber-300 shrink-0" />
                      ) : myAnswer?.isCorrect ? (
                        <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                      ) : (
                        <XCircle className="w-4 h-4 text-rose-400 shrink-0" />
                      )}
                      <span>
                        {roundOutcome.pvp?.summaryVi ??
                          roundOutcome.coop?.summaryVi}
                      </span>
                    </div>
                    <p className="text-xs text-slate-300">
                      <strong className="text-amber-300">
                        {currentQuestion.focusWord}
                      </strong>{' '}
                      ({currentQuestion.focusMeaningVi}):{' '}
                      {currentQuestion.explanationVi}
                    </p>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* ==================== STAGE 4: SUMMARY & REMATCH ==================== */}
          {stage === 'summary' && summary && (
            <div className="space-y-5">
              <div
                className={`p-5 border-2 text-center space-y-2 ${
                  summary.outcome === 'win'
                    ? 'bg-emerald-950/50 border-emerald-400'
                    : summary.outcome === 'draw'
                      ? 'bg-amber-950/50 border-amber-400'
                      : 'bg-rose-950/50 border-rose-400'
                }`}
              >
                <div className="font-pixel text-lg sm:text-xl text-white">
                  {summary.outcome === 'win'
                    ? '🏆 CHIẾN THẮNG HOÀN HẢO!'
                    : summary.outcome === 'draw'
                      ? '⚔️ BẤT PHÂN THẮNG BẠI!'
                      : '💀 THẤT BẠI ĐẦY TIẾC NUỐI'}
                </div>
                <p className="text-xs sm:text-sm text-slate-200">
                  {summary.reasonVi}
                </p>
              </div>

              {/* Bảng thống kê */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-center">
                <div className="p-3 bg-[#1c2236] border border-[#343e5c]">
                  <div className="text-[11px] text-slate-400">Số Hiệp</div>
                  <div className="font-mono-num text-base font-bold text-white">
                    {summary.roundsPlayed}/{REALTIME_ROUND_COUNT}
                  </div>
                </div>
                <div className="p-3 bg-[#1c2236] border border-[#343e5c]">
                  <div className="text-[11px] text-slate-400">Bạn Đúng</div>
                  <div className="font-mono-num text-base font-bold text-emerald-300">
                    {summary.myCorrect} câu
                  </div>
                </div>
                <div className="p-3 bg-[#1c2236] border border-[#343e5c]">
                  <div className="text-[11px] text-slate-400">
                    {summary.mode === 'pvp_1v1' ? 'Đối Thủ Đúng' : 'Đồng Đội Đúng'}
                  </div>
                  <div className="font-mono-num text-base font-bold text-cyan-300">
                    {summary.peerCorrect} câu
                  </div>
                </div>
                <div className="p-3 bg-[#1c2236] border border-[#343e5c]">
                  <div className="text-[11px] text-slate-400">
                    {summary.mode === 'coop_boss'
                      ? 'Max Combo Hợp Kích'
                      : 'HP Còn Lại'}
                  </div>
                  <div className="font-mono-num text-base font-bold text-amber-300">
                    {summary.mode === 'coop_boss'
                      ? `x${summary.maxSharedCombo}`
                      : `${summary.myRemainingHp} HP`}
                  </div>
                </div>
              </div>

              {/* Phần thưởng */}
              <div className="p-4 bg-[#1c2236] border-2 border-amber-400/70 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="space-y-1">
                  <div className="font-pixel text-xs text-amber-300">
                    CHIẾN LỢI PHẨM PHÒNG ĐẤU
                  </div>
                  <p className="text-xs text-slate-300">
                    {summary.rewardClaimed
                      ? 'Chúc mừng! Phần thưởng chiến thắng đã được cộng vào kho của bạn.'
                      : summary.outcome === 'win'
                        ? 'Bạn đã nhận đủ 3/3 lượt thưởng Realtime trong ngày hôm nay.'
                        : 'Thắng trận 1v1 hoặc hạ Boss Co-op để nhận +100 Vàng & +3 Mảnh Cổ Ngữ (tối đa 3 lượt/ngày).'}
                  </p>
                </div>

                {summary.rewardClaimed ? (
                  <div className="flex items-center gap-3 font-mono-num text-sm font-bold shrink-0">
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 bg-[#121624] border border-amber-400 text-amber-300">
                      <Coins className="w-4 h-4" />+{summary.goldReward}
                    </span>
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 bg-[#121624] border border-sky-400 text-sky-300">
                      <Sparkles className="w-4 h-4" />+{summary.shardsReward}
                    </span>
                  </div>
                ) : (
                  <span className="text-xs font-mono-num text-slate-400 shrink-0">
                    Còn lại: {remainingRewardSlots}/{REALTIME_DAILY_REWARD_LIMIT}{' '}
                    lượt/ngày
                  </span>
                )}
              </div>

              {/* Rematch status & actions */}
              {peerRematch && !localRematch && (
                <div className="p-3 bg-cyan-950/60 border border-cyan-400/70 text-cyan-200 text-xs text-center font-semibold">
                  ⚡ Bạn cùng phòng đang mời Đấu Lại (Rematch)! Bấm nút bên dưới
                  để vào trận mới ngay.
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={handleLeaveToLobby}
                  className="pixel-btn px-4 py-2.5 bg-[#1c2236] hover:bg-[#262e47] border-[#343e5c] text-slate-200 text-xs sm:text-sm font-bold cursor-pointer"
                >
                  ← Về Sảnh Phòng Đấu
                </button>

                <button
                  type="button"
                  disabled={!peerPlayer}
                  onClick={handleRequestRematch}
                  className={`pixel-btn px-5 py-2.5 font-pixel text-xs sm:text-sm font-bold inline-flex items-center gap-2 ${
                    !peerPlayer
                      ? 'bg-[#1c2236] border-[#343e5c] text-slate-500 cursor-not-allowed'
                      : localRematch
                        ? 'bg-emerald-950/80 border-emerald-400 text-emerald-300 cursor-pointer'
                        : 'bg-amber-500 hover:bg-amber-400 text-[#121624] cursor-pointer'
                  }`}
                >
                  <RefreshCw className="w-4 h-4" />
                  <span>
                    {localRematch
                      ? 'Đã Bấm Đấu Lại (Chờ bạn...)'
                      : 'Đấu Lại (Rematch)'}
                  </span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
