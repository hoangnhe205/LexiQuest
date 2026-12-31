import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Coins,
  Eye,
  EyeOff,
  Loader2,
  MessageSquare,
  Mic,
  MicOff,
  RotateCcw,
  Send,
  Sparkles,
  Ticket,
  Trophy,
  Volume2,
  X,
} from 'lucide-react';
import {
  evaluateRoleplaySessionReward,
  ROLEPLAY_FIRST_CLEAR_TICKETS,
  ROLEPLAY_MAX_TURNS,
  ROLEPLAY_PASS_SCORE,
  ROLEPLAY_REWARD_GOLD,
  ROLEPLAY_REWARD_SHARDS,
  ROLEPLAY_SCENARIOS,
  type RoleplayScenarioDefinition,
  type RoleplayScenarioId,
} from '../data/roleplayScenarios';
import { useVoiceRecognition } from '../hooks/useVoiceRecognition';
import type { HeroSaveState } from '../types/game';
import { apiUrl } from '../utils/apiConfig';
import { getEffectiveVoiceVolume } from '../utils/audioMixer';
import {
  playClick,
  playDefeat,
  playLevelUp,
  playVictory,
} from '../utils/sfx8bit';
import { bgm } from '../utils/sound';

export interface RoleplayCompletionPayload {
  scenarioId: RoleplayScenarioId;
  totalScore: number;
  passed: boolean;
  isFirstClear: boolean;
  goldGained: number;
  shardsGained: number;
  ticketsGained: number;
}

interface RoleplayTavernModalProps {
  hero: HeroSaveState;
  onCompleteSession: (payload: RoleplayCompletionPayload) => void;
  onClose: () => void;
}

interface RoleplayMessage {
  id: string;
  role: 'npc' | 'player';
  textEn: string;
  textVi?: string;
  turnNumber?: number;
  turnScore?: number;
  naturalSuggestionEn?: string;
  feedbackVi?: string;
}

const roleplayTtsCache = new Map<string, string>();

export const RoleplayTavernModal: React.FC<RoleplayTavernModalProps> = ({
  hero,
  onCompleteSession,
  onClose,
}) => {
  const [selectedScenario, setSelectedScenario] =
    useState<RoleplayScenarioDefinition | null>(null);
  const [messages, setMessages] = useState<RoleplayMessage[]>([]);
  const [completedTurns, setCompletedTurns] = useState(0);
  const [totalScore, setTotalScore] = useState(0);
  const [inputText, setInputText] = useState('');
  const [sending, setSending] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [showTranslations, setShowTranslations] = useState(true);
  const [playingMessageId, setPlayingMessageId] = useState<string | null>(null);
  const [loadingTtsId, setLoadingTtsId] = useState<string | null>(null);
  const [sessionResult, setSessionResult] =
    useState<RoleplayCompletionPayload | null>(null);

  const voiceRec = useVoiceRecognition();
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const chatScrollRef = useRef<HTMLDivElement | null>(null);
  const sessionCompletedRef = useRef(false);

  const clearedIds = useMemo(
    () => new Set(hero.clearedRoleplayScenarioIds ?? []),
    [hero.clearedRoleplayScenarioIds]
  );

  // Đồng bộ transcript giọng nói từ useVoiceRecognition vào ô nhập
  useEffect(() => {
    if (voiceRec.transcript) {
      setInputText(voiceRec.transcript);
    }
  }, [voiceRec.transcript]);

  // Cuộn mượt xuống tin nhắn mới nhất
  useEffect(() => {
    chatScrollRef.current?.scrollTo({
      top: chatScrollRef.current.scrollHeight,
      behavior: 'smooth',
    });
  }, [messages, sending, sessionResult]);

  // Dọn dẹp audio và micro khi đóng modal
  useEffect(() => {
    return () => {
      bgm.duck(false);
      voiceRec.stopListening();
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current = null;
      }
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const stopAllAudio = () => {
    bgm.duck(false);
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current = null;
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    setPlayingMessageId(null);
  };

  const handleStartScenario = (scenario: RoleplayScenarioDefinition) => {
    playClick();
    stopAllAudio();
    voiceRec.stopListening();
    voiceRec.resetTranscript();
    sessionCompletedRef.current = false;
    setSelectedScenario(scenario);
    setMessages([
      {
        id: `npc-open-${scenario.id}-${Date.now()}`,
        role: 'npc',
        textEn: scenario.openingLineEn,
        textVi: scenario.openingLineVi,
      },
    ]);
    setCompletedTurns(0);
    setTotalScore(0);
    setInputText('');
    setErrorMsg(null);
    setSessionResult(null);
  };

  const handleBackToSelect = () => {
    playClick();
    stopAllAudio();
    voiceRec.stopListening();
    voiceRec.resetTranscript();
    setSelectedScenario(null);
    setErrorMsg(null);
    setSessionResult(null);
  };

  const handlePlayTts = async (
    msgId: string,
    text: string,
    voiceName: RoleplayScenarioDefinition['voiceName']
  ) => {
    if (!text.trim() || loadingTtsId === msgId) return;
    if (playingMessageId === msgId) {
      stopAllAudio();
      return;
    }

    stopAllAudio();

    const speakFallback = () => {
      if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
        setPlayingMessageId(null);
        bgm.duck(false);
        return;
      }
      const voiceVolume = getEffectiveVoiceVolume();
      if (voiceVolume <= 0) {
        setPlayingMessageId(null);
        bgm.duck(false);
        return;
      }
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = 'en-US';
      utterance.rate = 0.95;
      utterance.volume = voiceVolume;
      const voices = window.speechSynthesis.getVoices();
      const enVoice =
        voices.find((v) => v.lang.startsWith('en-US')) ??
        voices.find((v) => v.lang.startsWith('en'));
      if (enVoice) utterance.voice = enVoice;
      utterance.onstart = () => {
        setPlayingMessageId(msgId);
        bgm.duck(true);
      };
      utterance.onend = () => {
        setPlayingMessageId(null);
        bgm.duck(false);
      };
      utterance.onerror = () => {
        setPlayingMessageId(null);
        bgm.duck(false);
      };
      window.speechSynthesis.speak(utterance);
    };

    const cacheKey = `${voiceName}::${text.trim()}`;
    try {
      let base64 = roleplayTtsCache.get(cacheKey);
      if (!base64) {
        setLoadingTtsId(msgId);
        const res = await fetch(apiUrl('/api/audio/tts'), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ text: text.trim().slice(0, 350), voiceName }),
        });
        const data = await res.json();
        if (!res.ok || !data.audioBase64) {
          throw new Error('tts-fallback');
        }
        base64 = data.audioBase64 as string;
        roleplayTtsCache.set(cacheKey, base64);
      }

      const voiceVolume = getEffectiveVoiceVolume();
      if (voiceVolume <= 0) {
        setPlayingMessageId(null);
        bgm.duck(false);
        return;
      }
      const audio = new Audio(`data:audio/wav;base64,${base64}`);
      audio.volume = voiceVolume;
      audioRef.current = audio;
      audio.onplay = () => {
        setPlayingMessageId(msgId);
        bgm.duck(true);
      };
      audio.onended = () => {
        setPlayingMessageId(null);
        bgm.duck(false);
      };
      audio.onerror = () => speakFallback();
      await audio.play();
    } catch {
      speakFallback();
    } finally {
      setLoadingTtsId(null);
    }
  };

  const handleToggleMic = () => {
    if (sending || sessionResult) return;
    if (voiceRec.isListening) {
      voiceRec.stopListening();
      bgm.duck(false);
      return;
    }
    stopAllAudio();
    playClick();
    bgm.duck(true);
    voiceRec.startListening();
  };

  const handleSubmitTurn = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedScenario || sending || sessionResult) return;

    const trimmed = inputText.trim();
    if (trimmed.length < 2) {
      setErrorMsg('Hãy nhập hoặc nói tối thiểu 2 ký tự tiếng Anh.');
      return;
    }
    if (trimmed.length > 400) {
      setErrorMsg('Câu trả lời tối đa 400 ký tự.');
      return;
    }

    if (voiceRec.isListening) {
      voiceRec.stopListening();
      bgm.duck(false);
    }

    const nextTurnNumber = completedTurns + 1;
    if (nextTurnNumber > ROLEPLAY_MAX_TURNS) return;

    const playerMsg: RoleplayMessage = {
      id: `player-${nextTurnNumber}-${Date.now()}`,
      role: 'player',
      textEn: trimmed,
      turnNumber: nextTurnNumber,
    };

    const historyPayload = messages.map((m) => ({
      role: m.role,
      text: m.textEn,
    }));

    setMessages((prev) => [...prev, playerMsg]);
    setInputText('');
    voiceRec.resetTranscript();
    setSending(true);
    setErrorMsg(null);

    try {
      const res = await fetch(apiUrl('/api/roleplay/turn'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          scenarioId: selectedScenario.id,
          turnNumber: nextTurnNumber,
          history: historyPayload,
          playerMessage: trimmed,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(
          data.error || 'Không thể kết nối NPC Quán Trọ AI lúc này.'
        );
      }

      const turnScore = Math.max(
        0,
        Math.min(20, Math.round(Number(data.turnScore) || 0))
      );
      const nextTotalScore = totalScore + turnScore;
      const isFinal = Boolean(data.isFinalTurn) || nextTurnNumber >= ROLEPLAY_MAX_TURNS;

      const npcMsg: RoleplayMessage = {
        id: `npc-${nextTurnNumber}-${Date.now()}`,
        role: 'npc',
        textEn: String(data.npcReplyEn || 'Thank you for your reply!'),
        textVi: String(data.npcReplyVi || ''),
        turnNumber: nextTurnNumber,
        turnScore,
        naturalSuggestionEn: String(data.naturalSuggestionEn || ''),
        feedbackVi: String(data.feedbackVi || ''),
      };

      setMessages((prev) => [...prev, npcMsg]);
      setCompletedTurns(nextTurnNumber);
      setTotalScore(nextTotalScore);

      if (isFinal && !sessionCompletedRef.current) {
        sessionCompletedRef.current = true;
        const alreadyCleared = clearedIds.has(selectedScenario.id);
        const reward = evaluateRoleplaySessionReward(
          nextTotalScore,
          alreadyCleared
        );
        const completion: RoleplayCompletionPayload = {
          scenarioId: selectedScenario.id,
          totalScore: nextTotalScore,
          passed: reward.passed,
          isFirstClear: reward.passed && !alreadyCleared,
          goldGained: reward.gold,
          shardsGained: reward.runeShards,
          ticketsGained: reward.summonTickets,
        };
        setSessionResult(completion);
        onCompleteSession(completion);
        if (completion.isFirstClear) {
          playLevelUp();
        } else if (completion.passed) {
          playVictory();
        } else {
          playDefeat();
        }
      } else {
        playClick();
      }
    } catch (err: unknown) {
      // Hoàn lại tin nhắn người chơi vào ô nhập để không mất công gõ nếu server báo 503/lỗi
      setMessages((prev) => prev.filter((m) => m.id !== playerMsg.id));
      setInputText(trimmed);
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Lỗi kết nối Quán Trọ Nhập Vai AI.'
      );
    } finally {
      setSending(false);
    }
  };

  const clearedCount = ROLEPLAY_SCENARIOS.filter((s) =>
    clearedIds.has(s.id)
  ).length;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="roleplay-tavern-title"
      className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-2 sm:p-4"
    >
      <div className="pixel-panel w-full max-w-4xl max-h-[94vh] flex flex-col bg-[#121624] border-amber-400/75 overflow-hidden">
        {/* Header */}
        <div className="px-4 sm:px-6 py-4 bg-[#1c2236] border-b-2 border-[#343e5c] flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 bg-amber-950/75 border-2 border-amber-400 flex items-center justify-center text-amber-300 shrink-0">
              <MessageSquare className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2
                id="roleplay-tavern-title"
                className="font-pixel text-sm sm:text-lg text-amber-300 truncate"
              >
                Quán Trọ Nhập Vai AI (Roleplay Tavern)
              </h2>
              <p className="text-[11px] sm:text-xs text-slate-300 truncate">
                Hội thoại 5 lượt bằng Micro hoặc Gõ phím · Đã vượt qua:{' '}
                <span className="font-mono-num font-bold text-emerald-300">
                  {clearedCount}/{ROLEPLAY_SCENARIOS.length}
                </span>{' '}
                · Tổng phiên:{' '}
                <span className="font-mono-num font-bold text-sky-300">
                  {hero.roleplaySessionsCompleted ?? 0}
                </span>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {selectedScenario && (
              <button
                type="button"
                onClick={handleBackToSelect}
                className="pixel-btn inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#121624] hover:bg-[#262e47] border-[#43507a] text-slate-200 text-xs font-bold cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Đổi kịch bản</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                playClick();
                onClose();
              }}
              aria-label="Đóng Quán Trọ AI"
              className="p-2 bg-[#121624] hover:bg-[#262e47] border border-[#343e5c] text-slate-300 hover:text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* SCREEN 1: CHỌN KỊCH BẢN */}
        {!selectedScenario ? (
          <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-5">
            <div className="p-4 bg-[#1c2236] border border-amber-400/50 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs sm:text-sm">
              <div className="space-y-1">
                <div className="font-pixel text-xs text-amber-300">
                  THỂ LỆ NHẬP VAI 5 LƯỢT
                </div>
                <p className="text-slate-300 leading-relaxed">
                  Đối đáp tự nhiên bằng tiếng Anh với NPC trong{' '}
                  <strong className="text-white">5 lượt</strong> (tối đa 20 điểm/lượt). Đạt từ{' '}
                  <strong className="text-emerald-300 font-mono-num">
                    {ROLEPLAY_PASS_SCORE}/100 điểm
                  </strong>{' '}
                  để vượt qua kịch bản và nhận kho báu!
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2 shrink-0 text-xs font-mono-num">
                <span className="inline-flex items-center gap-1 px-2.5 py-1 bg-[#121624] border border-amber-400/50 text-amber-300 font-bold">
                  <Coins className="w-3.5 h-3.5" />+{ROLEPLAY_REWARD_GOLD}V
                </span>
                <span className="inline-flex items-center gap-1 px-2.5 py-1 bg-[#121624] border border-sky-400/50 text-sky-300 font-bold">
                  <Sparkles className="w-3.5 h-3.5" />+{ROLEPLAY_REWARD_SHARDS} Mảnh
                </span>
                <span className="inline-flex items-center gap-1 px-2.5 py-1 bg-[#121624] border border-purple-400/50 text-purple-300 font-bold">
                  <Ticket className="w-3.5 h-3.5" />+{ROLEPLAY_FIRST_CLEAR_TICKETS} Cuộn (Lần đầu)
                </span>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {ROLEPLAY_SCENARIOS.map((sc) => {
                const isCleared = clearedIds.has(sc.id);
                return (
                  <div
                    key={sc.id}
                    className="pixel-panel p-4 bg-[#1c2236] border-2 flex flex-col justify-between gap-4 transition-colors"
                    style={{
                      borderColor: isCleared ? '#34d399' : `${sc.accentColor}99`,
                    }}
                  >
                    <div className="space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className="px-2 py-0.5 text-[11px] font-mono-num font-bold bg-[#121624] border"
                          style={{
                            color: sc.accentColor,
                            borderColor: sc.accentColor,
                          }}
                        >
                          CEFR {sc.cefrLevel}
                        </span>
                        {isCleared ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-bold bg-emerald-950/80 border border-emerald-400 text-emerald-300">
                            <CheckCircle2 className="w-3 h-3" />
                            Đã vượt qua
                          </span>
                        ) : (
                          <span className="px-2 py-0.5 text-[10px] font-bold bg-[#121624] border border-[#343e5c] text-slate-400">
                            Chưa vượt qua
                          </span>
                        )}
                      </div>

                      <div>
                        <h3
                          className="font-pixel text-sm leading-snug"
                          style={{ color: sc.accentColor }}
                        >
                          {sc.titleVi}
                        </h3>
                        <p className="text-[11px] text-slate-400 mt-0.5">
                          NPC: {sc.npcNameVi}
                        </p>
                      </div>

                      <div className="p-3 bg-[#121624] border border-[#2c3654] space-y-1.5 text-xs">
                        <div className="font-semibold text-amber-300">
                          Mục tiêu giao tiếp:
                        </div>
                        <p className="text-slate-200 leading-relaxed">
                          {sc.goalVi}
                        </p>
                        <p className="text-[11px] text-slate-400 leading-relaxed pt-1 border-t border-[#242c47]">
                          {sc.settingVi}
                        </p>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleStartScenario(sc)}
                      className="pixel-btn w-full py-2.5 px-3 bg-amber-500 hover:bg-amber-400 text-[#121624] text-xs font-bold cursor-pointer"
                    >
                      {isCleared
                        ? 'Luyện lại kịch bản →'
                        : 'Bắt đầu nhập vai (5 lượt) →'}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        ) : (
          /* SCREEN 2: HỘI THOẠI 5 LƯỢT */
          <>
            {/* Scenario Progress Strip */}
            <div className="px-4 sm:px-6 py-2.5 bg-[#171c2e] border-b border-[#343e5c] flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex flex-wrap items-center gap-2 min-w-0">
                <span
                  className="font-pixel text-xs"
                  style={{ color: selectedScenario.accentColor }}
                >
                  {selectedScenario.titleVi}
                </span>
                <span className="px-2 py-0.5 font-mono-num text-[11px] bg-[#121624] border border-[#343e5c] text-slate-300">
                  {selectedScenario.cefrLevel}
                </span>
                <span className="hidden md:inline text-slate-400 truncate max-w-sm">
                  · {selectedScenario.goalVi}
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    playClick();
                    setShowTranslations((v) => !v);
                  }}
                  className="inline-flex items-center gap-1 px-2.5 py-1 bg-[#121624] hover:bg-[#262e47] border border-[#343e5c] text-slate-200 text-[11px] font-semibold cursor-pointer"
                >
                  {showTranslations ? (
                    <Eye className="w-3.5 h-3.5 text-emerald-300" />
                  ) : (
                    <EyeOff className="w-3.5 h-3.5 text-slate-400" />
                  )}
                  <span>{showTranslations ? 'Ẩn dịch VI' : 'Hiện dịch VI'}</span>
                </button>

                <span className="px-2.5 py-1 font-mono-num font-bold bg-[#121624] border border-sky-400/60 text-sky-300">
                  Lượt {Math.min(completedTurns + (sessionResult ? 0 : 1), ROLEPLAY_MAX_TURNS)}/
                  {ROLEPLAY_MAX_TURNS}
                </span>

                <span
                  className={`px-2.5 py-1 font-mono-num font-bold bg-[#121624] border ${
                    totalScore >= ROLEPLAY_PASS_SCORE
                      ? 'border-emerald-400 text-emerald-300'
                      : 'border-amber-400/60 text-amber-300'
                  }`}
                >
                  Điểm: {totalScore}/100
                </span>
              </div>
            </div>

            {/* Chat Log */}
            <div
              ref={chatScrollRef}
              className="flex-1 overflow-y-auto px-4 sm:px-6 py-4 space-y-4 min-h-[260px]"
            >
              {messages.map((m) => (
                <div
                  key={m.id}
                  className={`flex flex-col ${
                    m.role === 'player' ? 'items-end' : 'items-start'
                  }`}
                >
                  <div
                    className={`max-w-[92%] sm:max-w-[84%] p-3.5 border-2 space-y-2 ${
                      m.role === 'player'
                        ? 'bg-sky-950/60 border-sky-400/70 text-white'
                        : 'bg-[#1c2236] border-[#3a4569] text-slate-100'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="space-y-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold">
                          <span
                            style={{
                              color:
                                m.role === 'player'
                                  ? '#7dd3fc'
                                  : selectedScenario.accentColor,
                            }}
                          >
                            {m.role === 'player'
                              ? `Hiệp Sĩ · Lượt ${m.turnNumber}`
                              : selectedScenario.npcNameVi}
                          </span>
                          {m.turnScore !== undefined && (
                            <span
                              className={`px-1.5 py-0.5 font-mono-num text-[10px] border ${
                                m.turnScore >= 14
                                  ? 'bg-emerald-950/80 border-emerald-400 text-emerald-300'
                                  : m.turnScore >= 10
                                    ? 'bg-amber-950/80 border-amber-400 text-amber-300'
                                    : 'bg-rose-950/80 border-rose-400 text-rose-300'
                              }`}
                            >
                              +{m.turnScore}/20 điểm
                            </span>
                          )}
                        </div>
                        <p className="text-sm sm:text-base leading-relaxed text-white">
                          {m.textEn}
                        </p>
                      </div>

                      {m.role === 'npc' && (
                        <button
                          type="button"
                          onClick={() =>
                            handlePlayTts(
                              m.id,
                              m.textEn,
                              selectedScenario.voiceName
                            )
                          }
                          disabled={loadingTtsId === m.id}
                          title="Nghe giọng đọc TTS"
                          className={`pixel-btn p-2 shrink-0 cursor-pointer ${
                            playingMessageId === m.id
                              ? 'bg-sky-500 text-[#121624] border-sky-200'
                              : 'bg-[#121624] hover:bg-[#262e47] border-[#43507a] text-sky-300'
                          }`}
                        >
                          {loadingTtsId === m.id ? (
                            <Loader2 className="w-4 h-4 animate-spin" />
                          ) : (
                            <Volume2 className="w-4 h-4" />
                          )}
                        </button>
                      )}
                    </div>

                    {m.role === 'npc' && showTranslations && m.textVi && (
                      <p className="text-xs text-slate-300 border-t border-[#2c3654] pt-2 italic">
                        {m.textVi}
                      </p>
                    )}

                    {/* Feedback & Natural Suggestion Box */}
                    {m.role === 'npc' &&
                      (m.feedbackVi || m.naturalSuggestionEn) && (
                        <div className="p-2.5 bg-[#121624] border border-amber-400/45 space-y-1.5 text-xs">
                          {m.feedbackVi && (
                            <div className="text-amber-200 leading-relaxed">
                              <strong className="text-amber-300">
                                Góp ý lượt {m.turnNumber}:{' '}
                              </strong>
                              {m.feedbackVi}
                            </div>
                          )}
                          {m.naturalSuggestionEn && (
                            <div className="p-2 bg-emerald-950/40 border border-emerald-400/45 flex items-start justify-between gap-2">
                              <div className="min-w-0">
                                <span className="text-[11px] font-bold text-emerald-300 block">
                                  Cách nói tự nhiên hơn:
                                </span>
                                <span className="text-emerald-100 font-medium">
                                  &ldquo;{m.naturalSuggestionEn}&rdquo;
                                </span>
                              </div>
                              <button
                                type="button"
                                onClick={() =>
                                  handlePlayTts(
                                    `${m.id}-sugg`,
                                    m.naturalSuggestionEn!,
                                    'Kore'
                                  )
                                }
                                title="Nghe câu mẫu tự nhiên"
                                className="p-1.5 bg-[#121624] hover:bg-[#262e47] border border-emerald-400/50 text-emerald-300 shrink-0 cursor-pointer"
                              >
                                <Volume2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          )}
                        </div>
                      )}
                  </div>
                </div>
              ))}

              {sending && (
                <div className="inline-flex items-center gap-2 px-3 py-2 bg-[#1c2236] border border-[#343e5c] text-xs text-amber-300">
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>{selectedScenario.npcNameVi} đang lắng nghe và chấm điểm...</span>
                </div>
              )}

              {/* Final 5-Turn Summary Card */}
              {sessionResult && (
                <div
                  className={`pixel-panel p-5 border-2 space-y-4 ${
                    sessionResult.passed
                      ? 'bg-emerald-950/35 border-emerald-400'
                      : 'bg-rose-950/35 border-rose-400'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5">
                      <Trophy
                        className={`w-6 h-6 shrink-0 ${
                          sessionResult.passed
                            ? 'text-amber-300'
                            : 'text-rose-300'
                        }`}
                      />
                      <div>
                        <h3 className="font-pixel text-sm sm:text-base text-white">
                          {sessionResult.passed
                            ? 'VƯỢT QUA KỊCH BẢN NHẬP VAI!'
                            : 'CHƯA ĐẠT NGƯỠNG 65/100'}
                        </h3>
                        <p className="text-xs text-slate-300">
                          {sessionResult.passed
                            ? 'Phong thái giao tiếp tiếng Anh của bạn đã chinh phục thành công NPC!'
                            : `Bạn cần tối thiểu ${ROLEPLAY_PASS_SCORE}/100 điểm để nhận phần thưởng. Hãy xem lại các gợi ý tự nhiên ở trên và thử lại nhé!`}
                        </p>
                      </div>
                    </div>

                    <div className="px-3.5 py-2 bg-[#121624] border-2 border-amber-400 text-center font-mono-num">
                      <div className="text-[10px] text-slate-400 uppercase">
                        Tổng Điểm
                      </div>
                      <div
                        className={`text-lg font-bold ${
                          sessionResult.passed
                            ? 'text-emerald-300'
                            : 'text-rose-300'
                        }`}
                      >
                        {sessionResult.totalScore}/100
                      </div>
                    </div>
                  </div>

                  {sessionResult.passed && (
                    <div className="flex flex-wrap items-center gap-2.5 p-3 bg-[#121624] border border-emerald-400/50 text-xs font-mono-num">
                      <span className="text-slate-300 font-sans font-semibold">
                        Phần thưởng đã cộng:
                      </span>
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 bg-amber-950/60 border border-amber-400/60 text-amber-300 font-bold">
                        <Coins className="w-3.5 h-3.5" />+
                        {sessionResult.goldGained} Vàng
                      </span>
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 bg-sky-950/60 border border-sky-400/60 text-sky-300 font-bold">
                        <Sparkles className="w-3.5 h-3.5" />+
                        {sessionResult.shardsGained} Mảnh Cổ Ngữ
                      </span>
                      {sessionResult.ticketsGained > 0 && (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 bg-purple-950/70 border border-purple-400 text-purple-200 font-bold">
                          <Ticket className="w-3.5 h-3.5" />+
                          {sessionResult.ticketsGained} Cuộn Triệu Hồi (Lần đầu thắng!)
                        </span>
                      )}
                    </div>
                  )}

                  <div className="flex flex-wrap items-center gap-2.5">
                    <button
                      type="button"
                      onClick={() => handleStartScenario(selectedScenario)}
                      className="pixel-btn inline-flex items-center gap-1.5 px-4 py-2 bg-amber-500 hover:bg-amber-400 text-[#121624] text-xs font-bold cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>Thử lại kịch bản này</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleBackToSelect}
                      className="pixel-btn px-4 py-2 bg-[#1c2236] hover:bg-[#262e47] border-[#43507a] text-white text-xs font-bold cursor-pointer"
                    >
                      Chọn kịch bản khác
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Input Form (hidden once 5 turns finished) */}
            {!sessionResult && (
              <form
                onSubmit={handleSubmitTurn}
                className="p-4 bg-[#1c2236] border-t-2 border-[#343e5c] space-y-2.5"
              >
                {/* Quick starter chips on turn 1 */}
                {completedTurns === 0 && (
                  <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                    <span className="text-slate-400">Gợi ý mở lời:</span>
                    {selectedScenario.sampleRepliesEn.map((sample, idx) => (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => {
                          playClick();
                          setInputText(sample);
                        }}
                        className="px-2 py-1 bg-[#121624] hover:bg-[#262e47] border border-[#343e5c] text-sky-200 text-left truncate max-w-full cursor-pointer"
                      >
                        &ldquo;{sample}&rdquo;
                      </button>
                    ))}
                  </div>
                )}

                {(errorMsg || voiceRec.error) && (
                  <div
                    role="alert"
                    className="p-2.5 bg-rose-950/60 border border-rose-500/70 text-rose-200 text-xs flex items-center gap-2"
                  >
                    <AlertTriangle className="w-4 h-4 shrink-0" />
                    <span>{errorMsg || voiceRec.error}</span>
                  </div>
                )}

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={sending}
                    onClick={handleToggleMic}
                    title={
                      voiceRec.isListening
                        ? 'Dừng ghi âm Micro'
                        : 'Nói tiếng Anh qua Micro'
                    }
                    className={`pixel-btn p-2.5 shrink-0 cursor-pointer disabled:opacity-45 ${
                      voiceRec.isListening
                        ? 'bg-rose-500 hover:bg-rose-400 text-white animate-pulse'
                        : 'bg-[#121624] hover:bg-[#262e47] border-amber-400/70 text-amber-300'
                    }`}
                  >
                    {voiceRec.isListening ? (
                      <MicOff className="w-4 h-4" />
                    ) : (
                      <Mic className="w-4 h-4" />
                    )}
                  </button>

                  <input
                    type="text"
                    value={inputText}
                    disabled={sending}
                    maxLength={400}
                    onChange={(e) => setInputText(e.target.value)}
                    placeholder={
                      voiceRec.isListening
                        ? 'Đang lắng nghe giọng nói tiếng Anh của bạn...'
                        : 'Gõ hoặc bấm Micro để trả lời NPC bằng tiếng Anh...'
                    }
                    className="flex-1 bg-[#121624] border-2 border-[#343e5c] focus:border-amber-400 focus:outline-none px-3.5 py-2 text-sm text-white placeholder:text-slate-500"
                  />

                  <button
                    type="submit"
                    disabled={sending || inputText.trim().length < 2}
                    className="pixel-btn inline-flex items-center gap-1.5 px-4 py-2 bg-amber-500 hover:bg-amber-400 text-[#121624] text-xs sm:text-sm font-bold cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
                  >
                    <Send className="w-4 h-4" />
                    <span className="hidden sm:inline">Gửi</span>
                  </button>
                </div>

                <div className="flex items-center justify-between text-[11px] text-slate-400 font-mono-num">
                  <span>
                    {voiceRec.isListening
                      ? '● Micro đang thu âm (en-US)...'
                      : voiceRec.isSupported
                        ? 'Hỗ trợ Micro tiếng Anh & Gõ phím trực tiếp'
                        : 'Trình duyệt không có Micro — hãy gõ tiếng Anh trực tiếp'}
                  </span>
                  <span>{inputText.trim().length}/400</span>
                </div>
              </form>
            )}
          </>
        )}
      </div>
    </div>
  );
};
