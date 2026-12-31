import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Coins,
  Hammer,
  Loader2,
  MessageSquare,
  Mic,
  MicOff,
  Send,
  ShoppingBag,
  Sparkles,
  Volume2,
  X,
} from 'lucide-react';
import type { HeroSaveState } from '../types/game';
import { apiUrl } from '../utils/apiConfig';
import { getEffectiveVoiceVolume } from '../utils/audioMixer';

interface TavernModalProps {
  hero: HeroSaveState;
  onPurchaseOrReward: (
    goldDelta: number,
    shardsDelta: number,
    scrollsDelta: number
  ) => void;
  onClose: () => void;
}

type NpcId = 'merchant' | 'blacksmith';

interface ChatMessage {
  id: string;
  role: 'npc' | 'user';
  text: string;
  translationVi?: string;
  score?: number;
  tipVi?: string;
}

const TAVERN_QUEST_CLAIM_KEY = 'lexiquest_tavern_quest_day';

function getTodayKey(): string {
  const d = new Date();
  return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
}

const INITIAL_MESSAGES: Record<NpcId, ChatMessage[]> = {
  merchant: [
    {
      id: 'init-m',
      role: 'npc',
      text: 'Welcome to my stall, adventurer! My Hint Scrolls are 40 Gold and Rune Shard Pouches are 70 Gold. Think you can bargain for a better price in English?',
      translationVi:
        'Chào mừng nhà thám hiểm! Cuộn Gợi Ý giá 40 Vàng và Túi Mảnh Cổ Ngữ giá 70 Vàng. Ngươi có đủ tài ăn nói tiếng Anh để mặc cả giảm giá không?',
    },
  ],
  blacksmith: [
    {
      id: 'init-b',
      role: 'npc',
      text: 'Hail, knight! Take a seat by the forge. Tell me in English — what kind of monster or English skill are you training to conquer today?',
      translationVi:
        'Chào hiệp sĩ! Ngồi xuống cạnh lò rèn đi. Kể ta nghe bằng tiếng Anh xem hôm nay ngươi đang luyện kỹ năng hay săn con quái nào?',
    },
  ],
};

export const TavernModal: React.FC<TavernModalProps> = ({
  hero,
  onPurchaseOrReward,
  onClose,
}) => {
  const [npcId, setNpcId] = useState<NpcId>('merchant');
  const [threads, setThreads] = useState<Record<NpcId, ChatMessage[]>>(INITIAL_MESSAGES);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [discountPercent, setDiscountPercent] = useState(0);
  const [questUnlocked, setQuestUnlocked] = useState(false);
  const [questClaimedToday, setQuestClaimedToday] = useState(
    () => localStorage.getItem(TAVERN_QUEST_CLAIM_KEY) === getTodayKey()
  );
  const [notice, setNotice] = useState<string | null>(null);

  const [isListening, setIsListening] = useState(false);
  const recognitionRef = useRef<any>(null);
  const scrollRef = useRef<HTMLDivElement | null>(null);

  const messages = threads[npcId];

  useEffect(() => {
    scrollRef.current?.scrollTo({
      top: scrollRef.current.scrollHeight,
      behavior: 'smooth',
    });
  }, [messages, sending]);

  useEffect(() => {
    return () => {
      if (recognitionRef.current) {
        try {
          recognitionRef.current.stop();
        } catch {
          // ignore
        }
      }
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  const flashNotice = (text: string) => {
    setNotice(text);
    setTimeout(() => setNotice(null), 2800);
  };

  const speakNpcText = (text: string) => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    const voiceVolume = getEffectiveVoiceVolume();
    if (voiceVolume <= 0) return;
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = 'en-US';
    u.rate = 0.96;
    u.volume = voiceVolume;
    window.speechSynthesis.speak(u);
  };

  const handleToggleMic = () => {
    if (isListening && recognitionRef.current) {
      recognitionRef.current.stop();
      setIsListening(false);
      return;
    }

    const SpeechRec =
      (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRec) {
      setError('Trình duyệt không hỗ trợ nhận diện giọng nói. Hãy gõ tiếng Anh vào ô chat.');
      return;
    }

    setError(null);
    const recognition = new SpeechRec();
    recognition.lang = 'en-US';
    recognition.interimResults = true;
    recognition.maxAlternatives = 1;
    recognitionRef.current = recognition;

    let finalText = '';
    recognition.onstart = () => setIsListening(true);
    recognition.onresult = (event: any) => {
      let interim = '';
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const chunk = event.results[i][0].transcript;
        if (event.results[i].isFinal) finalText += chunk + ' ';
        else interim += chunk;
      }
      setInput((finalText + interim).trim());
    };
    recognition.onerror = (event: any) => {
      setIsListening(false);
      setError(`Lỗi Mic (${event.error}). Bạn vẫn có thể gõ tiếng Anh trực tiếp.`);
    };
    recognition.onend = () => setIsListening(false);
    recognition.start();
  };

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = input.trim();
    if (!trimmed || sending) return;

    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      text: trimmed,
    };

    const nextThread = [...messages, userMsg];
    setThreads((prev) => ({ ...prev, [npcId]: nextThread }));
    setInput('');
    setSending(true);
    setError(null);

    try {
      const userTurnCount = nextThread.filter((m) => m.role === 'user').length;
      const res = await fetch(apiUrl('/api/ai/tavern-chat'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          npcId,
          history: messages.map((m) => ({ role: m.role, text: m.text })),
          message: trimmed,
          currentDiscount: discountPercent,
          turnCount: userTurnCount,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Không thể kết nối NPC.');
      }

      const npcMsg: ChatMessage = {
        id: `n-${Date.now()}`,
        role: 'npc',
        text: data.npcReplyEn,
        translationVi: data.npcReplyVi,
        score: data.naturalnessScore,
        tipVi: data.grammarTipVi,
      };

      setThreads((prev) => ({
        ...prev,
        [npcId]: [...prev[npcId], npcMsg],
      }));

      if (npcId === 'merchant' && data.discountPercent > discountPercent) {
        setDiscountPercent(data.discountPercent);
        flashNotice(`Mặc cả thành công! Giảm giá hiện tại: -${data.discountPercent}%`);
      }

      if (npcId === 'blacksmith' && data.questCompleted && !questClaimedToday) {
        setQuestUnlocked(true);
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Lỗi kết nối Quán Rượu AI.');
    } finally {
      setSending(false);
    }
  };

  const scrollPrice = Math.max(10, Math.round(40 * (1 - discountPercent / 100)));
  const shardPrice = Math.max(20, Math.round(70 * (1 - discountPercent / 100)));

  const handleBuyItem = (item: 'scroll' | 'shards') => {
    const cost = item === 'scroll' ? scrollPrice : shardPrice;
    if (hero.gold < cost) {
      setError('Không đủ Vàng để mua vật phẩm này.');
      return;
    }
    if (item === 'scroll') {
      onPurchaseOrReward(-cost, 0, 1);
      flashNotice(`Đã mua +1 Cuộn Gợi Ý với giá ${cost} Vàng!`);
    } else {
      onPurchaseOrReward(-cost, 2, 0);
      flashNotice(`Đã mua +2 Mảnh Cổ Ngữ với giá ${cost} Vàng!`);
    }
  };

  const handleClaimBlacksmithQuest = () => {
    if (questClaimedToday || !questUnlocked) return;
    localStorage.setItem(TAVERN_QUEST_CLAIM_KEY, getTodayKey());
    setQuestClaimedToday(true);
    onPurchaseOrReward(60, 2, 0);
    flashNotice('Nhận thưởng Nhiệm Vụ Quán Rượu: +60 Vàng & +2 Mảnh Cổ Ngữ!');
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="pixel-panel w-full max-w-3xl max-h-[92vh] flex flex-col overflow-hidden bg-[#181e30] relative">
        {/* Header */}
        <div className="p-5 border-b border-[#343e5c] flex items-start justify-between gap-4">
          <div className="flex items-center gap-3">
            <MessageSquare className="w-6 h-6 text-amber-400 shrink-0" />
            <div>
              <h2 className="font-pixel text-base sm:text-lg text-white">
                Quán Rượu Giao Tiếp (AI Roleplay)
              </h2>
              <p className="text-xs text-slate-400">
                Luyện hội thoại tiếng Anh tự nhiên bằng chữ hoặc Mic để mặc cả giảm giá & mở nhiệm vụ ẩn.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-4">
            <span className="text-xs font-mono-num text-amber-400 flex items-center gap-1">
              <Coins className="w-3.5 h-3.5" />
              {hero.gold}V
            </span>
            <button
              type="button"
              onClick={onClose}
              aria-label="Đóng"
              className="text-slate-400 hover:text-white cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* NPC Selector Tabs */}
        <div className="px-5 pt-3 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => {
              setNpcId('merchant');
              setError(null);
            }}
            className={`pixel-btn inline-flex items-center gap-2 px-3.5 py-2 text-xs font-bold cursor-pointer ${
              npcId === 'merchant'
                ? 'bg-amber-500 text-[#121624]'
                : 'bg-[#121624] border-[#343e5c] text-slate-300 hover:text-white'
            }`}
          >
            <ShoppingBag className="w-3.5 h-3.5" />
            <span>Thương Nhân Barnaby (Mặc cả -{discountPercent}%)</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setNpcId('blacksmith');
              setError(null);
            }}
            className={`pixel-btn inline-flex items-center gap-2 px-3.5 py-2 text-xs font-bold cursor-pointer ${
              npcId === 'blacksmith'
                ? 'bg-sky-500 text-[#121624]'
                : 'bg-[#121624] border-[#343e5c] text-slate-300 hover:text-white'
            }`}
          >
            <Hammer className="w-3.5 h-3.5" />
            <span>
              Thợ Rèn Torin ({questClaimedToday ? 'Đã nhận thưởng hôm nay' : 'Nhiệm vụ ẩn'})
            </span>
          </button>
        </div>

        {/* Action Strip (Shop for Merchant / Quest for Blacksmith) */}
        <div className="px-5 py-3">
          {notice && (
            <div className="mb-2.5 p-2.5 bg-emerald-950/60 border border-emerald-500/60 text-emerald-200 text-xs">
              {notice}
            </div>
          )}

          {npcId === 'merchant' ? (
            <div className="p-3 bg-[#121624] border border-amber-500/40 flex flex-wrap items-center justify-between gap-3 text-xs">
              <div className="text-slate-300">
                Mức giảm giá đã mặc cả:{' '}
                <strong className="text-amber-300 font-mono-num">
                  -{discountPercent}%
                </strong>{' '}
                (Tối đa -50%)
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={hero.gold < scrollPrice}
                  onClick={() => handleBuyItem('scroll')}
                  className="pixel-btn px-3 py-1.5 bg-[#262e47] hover:bg-[#323d5e] border-[#4b5b87] text-amber-200 font-bold font-mono-num cursor-pointer disabled:opacity-45"
                >
                  +1 Cuộn Gợi Ý ({scrollPrice}V)
                </button>
                <button
                  type="button"
                  disabled={hero.gold < shardPrice}
                  onClick={() => handleBuyItem('shards')}
                  className="pixel-btn px-3 py-1.5 bg-[#262e47] hover:bg-[#323d5e] border-[#4b5b87] text-sky-200 font-bold font-mono-num cursor-pointer disabled:opacity-45"
                >
                  +2 Mảnh Cổ Ngữ ({shardPrice}V)
                </button>
              </div>
            </div>
          ) : (
            <div className="p-3 bg-[#121624] border border-sky-500/40 flex flex-wrap items-center justify-between gap-3 text-xs">
              <div className="text-slate-300 flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-sky-400 shrink-0" />
                <span>
                  {questClaimedToday
                    ? 'Bạn đã hoàn thành hội thoại Thợ Rèn hôm nay. Quay lại vào ngày mai!'
                    : questUnlocked
                      ? 'Thợ Rèn rất ấn tượng với tiếng Anh của bạn! Bấm nhận thưởng ngay.'
                      : 'Trò chuyện tự nhiên bằng tiếng Anh với Torin (tối thiểu 2 lượt) để nhận +60 Vàng & +2 Mảnh Cổ Ngữ.'}
                </span>
              </div>
              {questUnlocked && !questClaimedToday && (
                <button
                  type="button"
                  onClick={handleClaimBlacksmithQuest}
                  className="pixel-btn inline-flex items-center gap-1.5 px-3.5 py-1.5 bg-emerald-500 hover:bg-emerald-400 text-[#121624] font-bold cursor-pointer"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>Nhận +60V & +2M</span>
                </button>
              )}
            </div>
          )}
        </div>

        {/* Chat Log */}
        <div
          ref={scrollRef}
          className="flex-1 overflow-y-auto px-5 pb-3 space-y-3 min-h-[240px] max-h-[380px]"
        >
          {messages.map((m) => (
            <div
              key={m.id}
              className={`flex flex-col ${
                m.role === 'user' ? 'items-end' : 'items-start'
              }`}
            >
              <div
                className={`max-w-[88%] p-3.5 border text-sm space-y-1.5 ${
                  m.role === 'user'
                    ? 'bg-sky-950/60 border-sky-500/60 text-white'
                    : 'bg-[#121624] border-[#343e5c] text-slate-100'
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <p className="leading-relaxed">{m.text}</p>
                  {m.role === 'npc' && (
                    <button
                      type="button"
                      onClick={() => speakNpcText(m.text)}
                      title="Nghe NPC nói"
                      className="text-sky-400 hover:text-sky-300 shrink-0 mt-0.5 cursor-pointer"
                    >
                      <Volume2 className="w-4 h-4" />
                    </button>
                  )}
                </div>

                {m.translationVi && (
                  <p className="text-xs text-slate-400 border-t border-[#2c3654] pt-1.5">
                    {m.translationVi}
                  </p>
                )}

                {(m.score !== undefined || m.tipVi) && (
                  <div className="text-[11px] text-amber-300/90 bg-amber-950/30 border border-amber-500/30 px-2.5 py-1.5">
                    {m.score !== undefined && (
                      <span className="font-mono-num font-bold mr-2">
                        [Độ tự nhiên: {m.score}/100]
                      </span>
                    )}
                    {m.tipVi}
                  </div>
                )}
              </div>
            </div>
          ))}

          {sending && (
            <div className="flex items-center gap-2 text-xs text-slate-400">
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
              <span>NPC đang suy nghĩ câu trả lời...</span>
            </div>
          )}
        </div>

        {/* Input Form */}
        <form
          onSubmit={handleSend}
          className="p-4 border-t border-[#343e5c] bg-[#121624] space-y-2"
        >
          {error && (
            <div className="text-xs text-rose-300 flex items-center gap-1.5">
              <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleToggleMic}
              title={isListening ? 'Dừng ghi âm' : 'Nói tiếng Anh qua Mic'}
              className={`pixel-btn p-2.5 shrink-0 cursor-pointer ${
                isListening
                  ? 'bg-rose-500 text-white animate-pulse'
                  : 'bg-[#262e47] hover:bg-[#323d5e] border-[#4b5b87] text-amber-300'
              }`}
            >
              {isListening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
            </button>

            <input
              type="text"
              value={input}
              disabled={sending}
              onChange={(e) => setInput(e.target.value)}
              placeholder={
                npcId === 'merchant'
                  ? 'VD: Could you give me a discount? I am a loyal customer...'
                  : 'VD: Today I am practicing listening skills to defeat the dragon...'
              }
              className="flex-1 bg-[#181e30] border border-[#343e5c] focus:border-amber-400 focus:outline-none px-3.5 py-2 text-sm text-white placeholder:text-slate-500"
            />

            <button
              type="submit"
              disabled={sending || input.trim().length < 2}
              className="pixel-btn inline-flex items-center gap-1.5 px-4 py-2 bg-amber-500 hover:bg-amber-400 text-[#121624] text-sm font-bold cursor-pointer disabled:opacity-45"
            >
              <Send className="w-4 h-4" />
              <span className="hidden sm:inline">Gửi</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};