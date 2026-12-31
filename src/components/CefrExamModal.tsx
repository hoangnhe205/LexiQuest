import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Award,
  BookOpen,
  CheckCircle2,
  Clock,
  Download,
  GraduationCap,
  Headphones,
  History,
  Keyboard,
  Loader2,
  Mic,
  MicOff,
  PenTool,
  RotateCcw,
  ShieldAlert,
  Sparkles,
  Volume2,
  X,
} from 'lucide-react';
import { CHAPTERS } from '../data/gameData';
import { useVoiceRecognition } from '../hooks/useVoiceRecognition';
import type {
  CefrExamResult,
  CefrSkillId,
  ChapterId,
  HeroSaveState,
} from '../types/game';
import {
  buildCefrExamQuestions,
  CEFR_EXAM_DURATION_SEC,
  CEFR_SKILL_META,
  CEFR_SKILL_ORDER,
  evaluateCefrWritingLocally,
  scoreCefrExam,
  type CefrExamAnswer,
  type CefrExamQuestion,
} from '../utils/cefrExam';
import { renderCefrCertificateDataUrl } from '../utils/certificateCanvas';
import { apiUrl } from '../utils/apiConfig';
import { getEffectiveVoiceVolume } from '../utils/audioMixer';
import { getSavedPlayerName, savePlayerName } from '../utils/community';
import { getEquippedTitle } from '../utils/companionsAndAchievements';
import { playClick, playLevelUp, playVictory } from '../utils/sfx8bit';
import { bgm } from '../utils/sound';
import { scoreSpokenPhrase } from '../utils/voiceAndSyntax';

interface CefrExamModalProps {
  hero: HeroSaveState;
  onSaveResult: (result: CefrExamResult) => void;
  onSelectRecommendedChapter?: (chapterId: ChapterId) => void;
  onClose: () => void;
}

type ExamScreen = 'INTRO' | 'EXAM' | 'RESULT';

function formatCountdown(sec: number): string {
  const safe = Math.max(0, Math.floor(sec));
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function formatDateShort(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso.slice(0, 10);
  return `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(
    2,
    '0'
  )}/${d.getFullYear()}`;
}

export const CefrExamModal: React.FC<CefrExamModalProps> = ({
  hero,
  onSaveResult,
  onSelectRecommendedChapter,
  onClose,
}) => {
  const equippedTitle = useMemo(() => getEquippedTitle(hero), [hero]);
  const history = hero.cefrExamHistory ?? [];

  const [screen, setScreen] = useState<ExamScreen>('INTRO');
  const [heroName, setHeroName] = useState(
    () => getSavedPlayerName() || `HiệpSĩ_Lv${hero.level}`
  );
  const [questions, setQuestions] = useState<CefrExamQuestion[]>([]);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [answers, setAnswers] = useState<CefrExamAnswer[]>([]);
  const [timeLeftSec, setTimeLeftSec] = useState(CEFR_EXAM_DURATION_SEC);
  const [examStartedAt, setExamStartedAt] = useState<number>(0);

  // Per-question interaction state
  const [pickedOption, setPickedOption] = useState<number | null>(null);
  const [speakingMode, setSpeakingMode] = useState<'mic' | 'type'>('mic');
  const [speakingTyped, setSpeakingTyped] = useState('');
  const [writingInput, setWritingInput] = useState('');
  const [gradingWriting, setGradingWriting] = useState(false);
  const [stepError, setStepError] = useState<string | null>(null);

  // Audio TTS state
  const [ttsLoading, setTtsLoading] = useState(false);
  const [ttsPlaying, setTtsPlaying] = useState(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  // Result & Certificate preview state
  const [activeResult, setActiveResult] = useState<CefrExamResult | null>(null);
  const [certDataUrl, setCertDataUrl] = useState<string>('');

  const voiceRec = useVoiceRecognition();
  const answersRef = useRef<CefrExamAnswer[]>([]);
  answersRef.current = answers;
  const finishedRef = useRef(false);

  const stopAllAudio = useCallback(() => {
    bgm.duck(false);
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current = null;
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // ignore
      }
    }
    setTtsPlaying(false);
    setTtsLoading(false);
  }, []);

  useEffect(() => {
    return () => {
      voiceRec.stopListening();
      stopAllAudio();
    };
  }, [stopAllAudio, voiceRec.stopListening]);

  // Duck BGM khi đang thu âm giọng nói
  useEffect(() => {
    if (screen === 'EXAM' && voiceRec.isListening) {
      bgm.duck(true);
    } else if (!ttsPlaying) {
      bgm.duck(false);
    }
  }, [screen, voiceRec.isListening, ttsPlaying]);

  const finishExam = useCallback(
    (finalAnswers: CefrExamAnswer[], saveToHistory = true) => {
      if (finishedRef.current) return;
      finishedRef.current = true;
      voiceRec.stopListening();
      stopAllAudio();

      const cleanName = (heroName.trim() || `HiệpSĩ_Lv${hero.level}`).slice(0, 36);
      savePlayerName(cleanName);
      const durationSec = Math.max(
        1,
        Math.min(CEFR_EXAM_DURATION_SEC, Math.round((Date.now() - examStartedAt) / 1000))
      );

      const result = scoreCefrExam(finalAnswers, {
        heroName: cleanName,
        durationSec,
      });

      setActiveResult(result);
      setScreen('RESULT');
      playVictory();
      if (saveToHistory) {
        onSaveResult(result);
      }
    },
    [examStartedAt, hero.level, heroName, onSaveResult, stopAllAudio, voiceRec]
  );

  // Render PNG chứng chỉ mỗi khi activeResult thay đổi
  useEffect(() => {
    if (!activeResult) {
      setCertDataUrl('');
      return;
    }
    const url = renderCefrCertificateDataUrl({
      heroName: activeResult.heroName || heroName || `HiệpSĩ_Lv${hero.level}`,
      result: activeResult,
      heroTitleVi: hero.activeTitle ?? equippedTitle?.titleVi ?? null,
    });
    setCertDataUrl(url);
  }, [activeResult, equippedTitle?.titleVi, hero.activeTitle, hero.level, heroName]);

  // Countdown 10:00 trong phòng thi
  useEffect(() => {
    if (screen !== 'EXAM') return;
    const timer = window.setInterval(() => {
      setTimeLeftSec((prev) => {
        if (prev <= 1) {
          window.clearInterval(timer);
          finishExam(answersRef.current, true);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [screen, finishExam]);

  const handleStartExam = () => {
    playClick();
    const cleanName = (heroName.trim() || `HiệpSĩ_Lv${hero.level}`).slice(0, 36);
    setHeroName(cleanName);
    savePlayerName(cleanName);

    const generated = buildCefrExamQuestions();
    finishedRef.current = false;
    setQuestions(generated);
    setCurrentIdx(0);
    setAnswers([]);
    setTimeLeftSec(CEFR_EXAM_DURATION_SEC);
    setExamStartedAt(Date.now());
    setPickedOption(null);
    setSpeakingMode(voiceRec.isSupported ? 'mic' : 'type');
    setSpeakingTyped('');
    setWritingInput('');
    setStepError(null);
    voiceRec.resetTranscript();
    setActiveResult(null);
    setScreen('EXAM');
  };

  const playExamTts = async (text: string, voiceName = 'Kore') => {
    stopAllAudio();
    setTtsLoading(true);
    setStepError(null);

    const playBrowserFallback = () => {
      if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
        setTtsLoading(false);
        setTtsPlaying(false);
        bgm.duck(false);
        setStepError('Trình duyệt không hỗ trợ phát âm thanh TTS.');
        return;
      }
      try {
        const voiceVolume = getEffectiveVoiceVolume();
        if (voiceVolume <= 0) {
          setTtsLoading(false);
          setTtsPlaying(false);
          bgm.duck(false);
          return;
        }
        window.speechSynthesis.cancel();
        const utt = new SpeechSynthesisUtterance(text);
        utt.lang = 'en-US';
        utt.rate = 0.96;
        utt.volume = voiceVolume;
        utt.onstart = () => {
          setTtsLoading(false);
          setTtsPlaying(true);
          bgm.duck(true);
        };
        utt.onend = () => {
          setTtsPlaying(false);
          bgm.duck(false);
        };
        utt.onerror = () => {
          setTtsLoading(false);
          setTtsPlaying(false);
          bgm.duck(false);
        };
        window.speechSynthesis.speak(utt);
      } catch {
        setTtsLoading(false);
        setTtsPlaying(false);
        bgm.duck(false);
      }
    };

    try {
      const res = await fetch(apiUrl('/api/audio/tts'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text, voiceName }),
      });
      if (!res.ok) {
        playBrowserFallback();
        return;
      }
      const data = await res.json().catch(() => ({}));
      if (!data?.audioBase64) {
        playBrowserFallback();
        return;
      }
      const voiceVolume = getEffectiveVoiceVolume();
      if (voiceVolume <= 0) {
        setTtsLoading(false);
        setTtsPlaying(false);
        bgm.duck(false);
        return;
      }
      const mime = typeof data.mimeType === 'string' ? data.mimeType : 'audio/wav';
      const audio = new Audio(`data:${mime};base64,${data.audioBase64}`);
      audio.volume = voiceVolume;
      audioRef.current = audio;
      audio.onplay = () => {
        setTtsLoading(false);
        setTtsPlaying(true);
        bgm.duck(true);
      };
      audio.onended = () => {
        setTtsPlaying(false);
        bgm.duck(false);
      };
      audio.onerror = () => {
        playBrowserFallback();
      };
      await audio.play();
    } catch {
      playBrowserFallback();
    }
  };

  const advanceWithAnswer = (answer: CefrExamAnswer) => {
    stopAllAudio();
    voiceRec.stopListening();
    voiceRec.resetTranscript();

    const nextAnswers = [...answers, answer];
    setAnswers(nextAnswers);
    setPickedOption(null);
    setSpeakingTyped('');
    setWritingInput('');
    setStepError(null);

    if (currentIdx + 1 >= questions.length) {
      finishExam(nextAnswers, true);
    } else {
      playClick();
      setCurrentIdx((idx) => idx + 1);
    }
  };

  const currentQuestion = questions[currentIdx] ?? null;

  const handleSubmitMcOrListening = () => {
    if (!currentQuestion) return;
    if (
      currentQuestion.skill !== 'reading' &&
      currentQuestion.skill !== 'grammar' &&
      currentQuestion.skill !== 'listening'
    ) {
      return;
    }
    if (pickedOption === null) {
      setStepError('Hãy chọn 1 đáp án trước khi chuyển câu tiếp theo.');
      return;
    }
    const isCorrect = pickedOption === currentQuestion.correctIndex;
    advanceWithAnswer({
      questionId: currentQuestion.id,
      skill: currentQuestion.skill,
      score: isCorrect ? 100 : 0,
      responseText: currentQuestion.options[pickedOption] ?? '',
    });
  };

  const handleSubmitSpeaking = () => {
    if (!currentQuestion || currentQuestion.skill !== 'speaking') return;
    const response = (
      speakingMode === 'mic' ? voiceRec.transcript : speakingTyped
    ).trim();
    if (response.length < 3) {
      setStepError(
        speakingMode === 'mic'
          ? 'Chưa thu được câu đọc của bạn. Hãy bấm Micro để đọc to hoặc chuyển sang Gõ dự phòng.'
          : 'Hãy gõ lại câu tiếng Anh mục tiêu (tối thiểu 3 ký tự).'
      );
      return;
    }

    const evalRes = scoreSpokenPhrase(currentQuestion.targetSentence, response);
    const score = Math.max(0, Math.min(100, Math.round(evalRes.accuracy * 100)));
    advanceWithAnswer({
      questionId: currentQuestion.id,
      skill: 'speaking',
      score,
      responseText: response,
    });
  };

  const handleSubmitWriting = async () => {
    if (!currentQuestion || currentQuestion.skill !== 'writing') return;
    const trimmed = writingInput.trim();
    if (trimmed.length < 4) {
      setStepError('Hãy viết một câu tiếng Anh hoàn chỉnh (tối thiểu 4 ký tự).');
      return;
    }

    setGradingWriting(true);
    setStepError(null);
    let finalScore = 0;

    try {
      const res = await fetch(apiUrl('/api/writing/evaluate'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sentence: trimmed,
          promptContext: currentQuestion.promptVi,
          targetKeywords: currentQuestion.targetKeywords,
          cefrLevel: currentQuestion.cefrTag,
          monsterName: 'Hội Đồng Sát Hạch CEFR',
        }),
      });
      if (res.ok) {
        const data = await res.json().catch(() => ({}));
        if (typeof data?.score === 'number' && Number.isFinite(data.score)) {
          finalScore = Math.max(0, Math.min(100, Math.round(data.score)));
        } else {
          finalScore = evaluateCefrWritingLocally(
            trimmed,
            currentQuestion.targetKeywords
          ).score;
        }
      } else {
        finalScore = evaluateCefrWritingLocally(
          trimmed,
          currentQuestion.targetKeywords
        ).score;
      }
    } catch {
      finalScore = evaluateCefrWritingLocally(
        trimmed,
        currentQuestion.targetKeywords
      ).score;
    } finally {
      setGradingWriting(false);
    }

    advanceWithAnswer({
      questionId: currentQuestion.id,
      skill: 'writing',
      score: finalScore,
      responseText: trimmed,
    });
  };

  const handleDownloadCertificate = () => {
    if (!activeResult || !certDataUrl) return;
    playLevelUp();
    const link = document.createElement('a');
    link.href = certDataUrl;
    link.download = `LexiQuest-CEFR-${activeResult.cefrLevel}.png`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handlePreviewHistoryItem = (entry: CefrExamResult) => {
    playClick();
    setActiveResult(entry);
    setScreen('RESULT');
  };

  const activeSkillIdx = currentQuestion
    ? CEFR_SKILL_ORDER.indexOf(currentQuestion.skill)
    : 0;
  const recommendedChapter = activeResult
    ? CHAPTERS.find((c) => c.id === activeResult.recommendedChapterId) ?? CHAPTERS[0]
    : null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="cefr-exam-modal-title"
      className="fixed inset-0 z-50 bg-black/82 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4"
    >
      <div className="pixel-panel w-full max-w-4xl max-h-[92vh] overflow-y-auto p-4 sm:p-6 space-y-5 relative bg-[#151b2d] border-amber-400/80">
        <button
          type="button"
          onClick={() => {
            stopAllAudio();
            voiceRec.stopListening();
            onClose();
          }}
          aria-label="Đóng Sát Hạch CEFR"
          className="absolute top-3.5 right-3.5 p-1.5 text-slate-400 hover:text-white border border-transparent hover:border-[#343e5c] cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>

        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 pr-9 border-b border-[#2c3654] pb-3.5">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 bg-amber-950/75 border-2 border-amber-400 flex items-center justify-center text-amber-300 shrink-0">
              <GraduationCap className="w-6 h-6" aria-hidden="true" />
            </div>
            <div>
              <h2
                id="cefr-exam-modal-title"
                className="font-pixel text-base sm:text-lg text-amber-300"
              >
                Sát Hạch Thăng Hạng CEFR
              </h2>
              <p className="text-xs text-slate-300">
                15 nhiệm vụ · 5 kỹ năng chuẩn hóa (A1 → B2+) · Cấp Chứng Chỉ PNG LexiQuest
              </p>
            </div>
          </div>

          {screen === 'EXAM' && (
            <div
              className={`px-3.5 py-1.5 border-2 font-mono-num text-sm font-bold inline-flex items-center gap-2 ${
                timeLeftSec <= 60
                  ? 'bg-rose-950/80 border-rose-400 text-rose-200 animate-pulse'
                  : 'bg-[#121624] border-amber-400/70 text-amber-300'
              }`}
            >
              <Clock className="w-4 h-4" />
              <span>{formatCountdown(timeLeftSec)}</span>
            </div>
          )}
        </div>

        {/* MÀN HÌNH 1: GIỚI THIỆU & QUY CHẾ THI */}
        {screen === 'INTRO' && (
          <div className="space-y-5">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="p-4 bg-[#121624] border-2 border-[#343e5c] space-y-3">
                <div className="font-pixel text-xs text-amber-300 flex items-center gap-2">
                  <ShieldAlert className="w-4 h-4 text-amber-400" />
                  <span>QUY CHẾ PHÒNG THI CHUẨN</span>
                </div>
                <ul className="space-y-2 text-xs text-slate-200 leading-relaxed">
                  <li>
                    ▸ <strong className="text-white">15 nhiệm vụ trong 10 phút (600s)</strong>{' '}
                    chia đều 5 kỹ năng (mỗi kỹ năng 3 câu trải từ Chương 1 A1 đến Chương 3 B2).
                  </li>
                  <li>
                    ▸ <strong className="text-rose-300">Không dùng vật phẩm, Linh Thú hay Bùa Chú</strong>{' '}
                    — đo chính xác năng lực tiếng Anh thực tế của bạn.
                  </li>
                  <li>
                    ▸ <strong className="text-sky-300">Kỹ năng Nói</strong> hỗ trợ Micro nhận diện giọng nói và có nút{' '}
                    <strong>Gõ dự phòng</strong> nếu máy không có mic.
                  </li>
                  <li>
                    ▸ <strong className="text-emerald-300">Hoàn thành thi</strong> nhận ngay bảng phân tích điểm mạnh/yếu, chương đề xuất và{' '}
                    <strong>Thẻ Chứng Chỉ PNG (1200×675)</strong> tải về máy.
                  </li>
                </ul>
              </div>

              <div className="p-4 bg-[#121624] border-2 border-[#343e5c] space-y-3">
                <div className="font-pixel text-xs text-sky-300 flex items-center gap-2">
                  <Award className="w-4 h-4 text-sky-400" />
                  <span>CẤU TRÚC 5 PHẦN &amp; MỐC CEFR</span>
                </div>
                <div className="grid grid-cols-5 gap-1.5 text-center">
                  {CEFR_SKILL_ORDER.map((skill) => {
                    const meta = CEFR_SKILL_META[skill];
                    return (
                      <div
                        key={skill}
                        className="p-2 bg-[#1c2236] border border-[#343e5c] space-y-0.5"
                      >
                        <div
                          className="font-bold text-[11px]"
                          style={{ color: meta.accentColor }}
                        >
                          {meta.shortVi}
                        </div>
                        <div className="font-mono-num text-[10px] text-slate-400">
                          3 câu
                        </div>
                      </div>
                    );
                  })}
                </div>

                <div className="grid grid-cols-5 gap-1.5 pt-1 text-center font-mono-num text-[10px]">
                  <div className="p-1.5 bg-slate-900 border border-slate-500 text-slate-300">
                    <div className="font-bold">A1</div>
                    <div>&lt; 35</div>
                  </div>
                  <div className="p-1.5 bg-emerald-950/70 border border-emerald-400/70 text-emerald-300">
                    <div className="font-bold">A2</div>
                    <div>35–54</div>
                  </div>
                  <div className="p-1.5 bg-sky-950/70 border border-sky-400/70 text-sky-300">
                    <div className="font-bold">B1</div>
                    <div>55–74</div>
                  </div>
                  <div className="p-1.5 bg-purple-950/70 border border-purple-400/70 text-purple-300">
                    <div className="font-bold">B2</div>
                    <div>75–89</div>
                  </div>
                  <div className="p-1.5 bg-amber-950/70 border border-amber-400 text-amber-300">
                    <div className="font-bold">B2+</div>
                    <div>≥ 90</div>
                  </div>
                </div>

                <div className="space-y-1 pt-1">
                  <label
                    htmlFor="cefr-hero-name"
                    className="block text-xs font-semibold text-slate-200"
                  >
                    Tên Hiệp Sĩ in trên Chứng Chỉ
                  </label>
                  <input
                    id="cefr-hero-name"
                    type="text"
                    maxLength={36}
                    value={heroName}
                    onChange={(e) => setHeroName(e.target.value)}
                    placeholder="Nhập tên của bạn..."
                    className="w-full bg-[#1c2236] border-2 border-[#343e5c] focus:border-amber-400 focus:outline-none px-3 py-2 text-sm text-white"
                  />
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <div className="text-xs text-slate-400">
                Lịch sử gần nhất: <strong className="text-white">{history.length}/10</strong> lượt thi đã lưu.
              </div>
              <button
                type="button"
                onClick={handleStartExam}
                className="pixel-btn px-6 py-3 bg-amber-500 hover:bg-amber-400 text-[#121624] font-pixel text-xs sm:text-sm font-bold inline-flex items-center gap-2 cursor-pointer"
              >
                <Sparkles className="w-4 h-4" />
                <span>Bắt Đầu Sát Hạch (10:00) →</span>
              </button>
            </div>

            {/* Lịch sử sát hạch */}
            {history.length > 0 && (
              <div className="p-4 bg-[#121624] border-2 border-[#343e5c] space-y-2.5">
                <div className="font-pixel text-xs text-slate-200 flex items-center gap-2">
                  <History className="w-4 h-4 text-amber-300" />
                  <span>LỊCH SỬ CHỨNG CHỈ GẦN NHẤT</span>
                </div>
                <div className="divide-y divide-[#252e47] max-h-48 overflow-y-auto">
                  {history.map((item) => (
                    <div
                      key={item.certificateId}
                      className="py-2 flex flex-wrap items-center justify-between gap-2 text-xs"
                    >
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="px-2 py-0.5 font-pixel text-[11px] bg-amber-500/20 border border-amber-400 text-amber-300">
                          {item.cefrLevel}
                        </span>
                        <span className="font-mono-num font-bold text-white">
                          {item.overallScore}/100
                        </span>
                        <span className="text-slate-400 font-mono-num text-[11px]">
                          {formatDateShort(item.issuedAt)} · {item.certificateId}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => handlePreviewHistoryItem(item)}
                        className="px-2.5 py-1 bg-[#1c2236] hover:bg-[#262e47] border border-sky-400/60 text-sky-300 text-[11px] font-bold cursor-pointer"
                      >
                        Xem &amp; Tải PNG
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* MÀN HÌNH 2: PHÒNG THI ĐẾM NGƯỢC 10:00 */}
        {screen === 'EXAM' && currentQuestion && (
          <div className="space-y-4">
            {/* 5-Section Progress Bar */}
            <div className="grid grid-cols-5 gap-1.5">
              {CEFR_SKILL_ORDER.map((skill, idx) => {
                const meta = CEFR_SKILL_META[skill];
                const isCurrent = idx === activeSkillIdx;
                const isDone = idx < activeSkillIdx;
                return (
                  <div
                    key={skill}
                    className={`p-2 border text-center transition-colors ${
                      isCurrent
                        ? 'bg-[#262e47] border-amber-400 text-white'
                        : isDone
                          ? 'bg-emerald-950/50 border-emerald-400/60 text-emerald-300'
                          : 'bg-[#121624] border-[#2c3654] text-slate-500'
                    }`}
                  >
                    <div className="text-[10px] font-pixel uppercase">
                      Phần {idx + 1}/5
                    </div>
                    <div className="text-xs font-bold truncate">{meta.shortVi}</div>
                  </div>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-2">
                <span
                  className="px-2.5 py-0.5 font-bold border bg-[#121624]"
                  style={{
                    color: CEFR_SKILL_META[currentQuestion.skill].accentColor,
                    borderColor: CEFR_SKILL_META[currentQuestion.skill].accentColor,
                  }}
                >
                  {CEFR_SKILL_META[currentQuestion.skill].labelVi}
                </span>
                <span className="px-2 py-0.5 bg-[#121624] border border-[#343e5c] text-slate-300 font-mono-num">
                  Mốc {currentQuestion.cefrTag}
                </span>
              </div>
              <span className="font-mono-num text-amber-300 font-bold">
                Câu {currentIdx + 1} / {questions.length}
              </span>
            </div>

            {stepError && (
              <div
                role="alert"
                className="p-3 bg-rose-950/70 border border-rose-400 text-rose-200 text-xs flex items-start gap-2"
              >
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-rose-300" />
                <span>{stepError}</span>
              </div>
            )}

            {/* Reading & Grammar UI */}
            {(currentQuestion.skill === 'reading' ||
              currentQuestion.skill === 'grammar') && (
              <div className="p-4 sm:p-5 bg-[#121624] border-2 border-[#343e5c] space-y-4">
                <div className="p-3.5 bg-[#1c2236] border border-[#343e5c] text-sm text-slate-100 leading-relaxed flex items-start gap-2.5">
                  <BookOpen className="w-4 h-4 text-emerald-400 shrink-0 mt-1" />
                  <span>{currentQuestion.passage}</span>
                </div>

                <div className="font-semibold text-sm sm:text-base text-white">
                  {currentQuestion.question}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {currentQuestion.options.map((opt, idx) => (
                    <button
                      key={`${currentQuestion.id}_opt_${idx}`}
                      type="button"
                      onClick={() => {
                        playClick();
                        setPickedOption(idx);
                        setStepError(null);
                      }}
                      className={`p-3 border-2 text-left text-xs sm:text-sm font-medium transition-colors cursor-pointer flex items-start gap-2 ${
                        pickedOption === idx
                          ? 'bg-amber-500/20 border-amber-400 text-white'
                          : 'bg-[#1c2236] hover:bg-[#262e47] border-[#343e5c] text-slate-200'
                      }`}
                    >
                      <span className="font-pixel text-[11px] text-amber-300 shrink-0 mt-0.5">
                        {String.fromCharCode(65 + idx)}.
                      </span>
                      <span>{opt}</span>
                    </button>
                  ))}
                </div>

                <div className="flex justify-end pt-1">
                  <button
                    type="button"
                    onClick={handleSubmitMcOrListening}
                    className="pixel-btn px-5 py-2.5 bg-emerald-500 hover:bg-emerald-400 text-[#121624] font-pixel text-xs font-bold cursor-pointer"
                  >
                    {currentIdx + 1 >= questions.length
                      ? 'Nộp Bài Thi →'
                      : 'Xác Nhận & Câu Tiếp →'}
                  </button>
                </div>
              </div>
            )}

            {/* Listening UI */}
            {currentQuestion.skill === 'listening' && (
              <div className="p-4 sm:p-5 bg-[#121624] border-2 border-sky-400/60 space-y-4">
                <div className="p-4 bg-[#1c2236] border border-sky-400/50 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <Headphones className="w-6 h-6 text-sky-300 shrink-0" />
                    <div className="text-xs text-slate-200">
                      <div className="font-bold text-white">Bản ghi âm Nghe Hiểu (TTS)</div>
                      <div className="text-slate-400">
                        Bấm nút bên cạnh để nghe câu tiếng Anh (nhạc nền sẽ tự giảm âm lượng).
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={ttsLoading}
                    onClick={() =>
                      void playExamTts(
                        currentQuestion.audioText,
                        currentQuestion.voiceName
                      )
                    }
                    className="pixel-btn px-4 py-2 bg-sky-500 hover:bg-sky-400 text-[#121624] font-pixel text-xs font-bold inline-flex items-center justify-center gap-1.5 shrink-0 cursor-pointer disabled:opacity-60"
                  >
                    {ttsLoading ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Volume2 className="w-4 h-4" />
                    )}
                    <span>{ttsPlaying ? 'Đang phát...' : 'Nghe Câu Tiếng Anh'}</span>
                  </button>
                </div>

                <div className="font-semibold text-sm sm:text-base text-white">
                  {currentQuestion.question}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {currentQuestion.options.map((opt, idx) => (
                    <button
                      key={`${currentQuestion.id}_opt_${idx}`}
                      type="button"
                      onClick={() => {
                        playClick();
                        setPickedOption(idx);
                        setStepError(null);
                      }}
                      className={`p-3 border-2 text-left text-xs sm:text-sm font-medium transition-colors cursor-pointer flex items-start gap-2 ${
                        pickedOption === idx
                          ? 'bg-sky-500/20 border-sky-400 text-white'
                          : 'bg-[#1c2236] hover:bg-[#262e47] border-[#343e5c] text-slate-200'
                      }`}
                    >
                      <span className="font-pixel text-[11px] text-sky-300 shrink-0 mt-0.5">
                        {String.fromCharCode(65 + idx)}.
                      </span>
                      <span>{opt}</span>
                    </button>
                  ))}
                </div>

                <div className="flex justify-end pt-1">
                  <button
                    type="button"
                    onClick={handleSubmitMcOrListening}
                    className="pixel-btn px-5 py-2.5 bg-sky-500 hover:bg-sky-400 text-[#121624] font-pixel text-xs font-bold cursor-pointer"
                  >
                    Xác Nhận &amp; Câu Tiếp →
                  </button>
                </div>
              </div>
            )}

            {/* Speaking UI */}
            {currentQuestion.skill === 'speaking' && (
              <div className="p-4 sm:p-5 bg-[#121624] border-2 border-purple-400/60 space-y-4">
                <div className="p-4 bg-[#1c2236] border border-purple-400/50 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-bold text-purple-300">
                      Đọc to câu tiếng Anh sau:
                    </span>
                    <button
                      type="button"
                      disabled={ttsLoading}
                      onClick={() => void playExamTts(currentQuestion.targetSentence)}
                      className="px-2.5 py-1 bg-[#121624] border border-purple-400/60 hover:border-purple-300 text-[11px] text-purple-200 inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Volume2 className="w-3.5 h-3.5" />
                      <span>Nghe mẫu</span>
                    </button>
                  </div>
                  <p className="text-base sm:text-lg font-bold text-white leading-snug">
                    &ldquo;{currentQuestion.targetSentence}&rdquo;
                  </p>
                  <p className="text-xs text-slate-400 italic">
                    Nghĩa: {currentQuestion.hintVi}
                  </p>
                </div>

                {/* Toggle Mic vs Dự phòng gõ */}
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setSpeakingMode('mic');
                      setStepError(null);
                    }}
                    className={`px-3 py-1.5 text-xs font-bold border inline-flex items-center gap-1.5 cursor-pointer ${
                      speakingMode === 'mic'
                        ? 'bg-purple-500 border-purple-300 text-white'
                        : 'bg-[#1c2236] border-[#343e5c] text-slate-300'
                    }`}
                  >
                    <Mic className="w-3.5 h-3.5" />
                    <span>Đọc bằng Micro</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      voiceRec.stopListening();
                      setSpeakingMode('type');
                      setStepError(null);
                    }}
                    className={`px-3 py-1.5 text-xs font-bold border inline-flex items-center gap-1.5 cursor-pointer ${
                      speakingMode === 'type'
                        ? 'bg-amber-500 border-amber-300 text-[#121624]'
                        : 'bg-[#1c2236] border-[#343e5c] text-slate-300'
                    }`}
                  >
                    <Keyboard className="w-3.5 h-3.5" />
                    <span>Gõ dự phòng (Không có Mic)</span>
                  </button>
                </div>

                {speakingMode === 'mic' ? (
                  <div className="p-4 bg-[#1c2236] border border-[#343e5c] space-y-3 text-center">
                    <button
                      type="button"
                      onClick={() => {
                        if (voiceRec.isListening) {
                          voiceRec.stopListening();
                        } else {
                          voiceRec.startListening();
                        }
                      }}
                      className={`pixel-btn px-5 py-2.5 text-xs font-pixel font-bold inline-flex items-center gap-2 cursor-pointer ${
                        voiceRec.isListening
                          ? 'bg-rose-500 hover:bg-rose-400 text-white animate-pulse'
                          : 'bg-purple-500 hover:bg-purple-400 text-white'
                      }`}
                    >
                      {voiceRec.isListening ? (
                        <>
                          <MicOff className="w-4 h-4" />
                          <span>Dừng Thu Âm</span>
                        </>
                      ) : (
                        <>
                          <Mic className="w-4 h-4" />
                          <span>Bắt Đầu Đọc</span>
                        </>
                      )}
                    </button>

                    {voiceRec.error && (
                      <p className="text-xs text-rose-300">{voiceRec.error}</p>
                    )}

                    <div className="p-2.5 bg-[#121624] border border-[#343e5c] text-xs text-left min-h-[44px]">
                      <span className="text-slate-400">Nhận diện: </span>
                      <span className="text-emerald-300 font-semibold">
                        {voiceRec.transcript || '(Chưa có giọng đọc...)'}
                      </span>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-1.5">
                    <label
                      htmlFor="cefr-speaking-fallback"
                      className="block text-xs text-slate-300"
                    >
                      Gõ lại câu tiếng Anh trên (chế độ dự phòng khi không có Microphone):
                    </label>
                    <input
                      id="cefr-speaking-fallback"
                      type="text"
                      value={speakingTyped}
                      onChange={(e) => setSpeakingTyped(e.target.value)}
                      placeholder="Nhập lại câu tiếng Anh chuẩn xác..."
                      className="w-full bg-[#1c2236] border-2 border-[#343e5c] focus:border-amber-400 focus:outline-none px-3 py-2.5 text-sm text-white"
                    />
                  </div>
                )}

                <div className="flex justify-end pt-1">
                  <button
                    type="button"
                    onClick={handleSubmitSpeaking}
                    className="pixel-btn px-5 py-2.5 bg-purple-500 hover:bg-purple-400 text-white font-pixel text-xs font-bold cursor-pointer"
                  >
                    Chấm Phát Âm &amp; Câu Tiếp →
                  </button>
                </div>
              </div>
            )}

            {/* Writing UI */}
            {currentQuestion.skill === 'writing' && (
              <div className="p-4 sm:p-5 bg-[#121624] border-2 border-rose-400/60 space-y-4">
                <div className="space-y-2">
                  <div className="flex items-start gap-2 text-sm text-white font-semibold">
                    <PenTool className="w-4 h-4 text-rose-400 shrink-0 mt-1" />
                    <span>{currentQuestion.promptVi}</span>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-xs text-slate-400">Từ khóa bắt buộc / gợi ý:</span>
                    {currentQuestion.targetKeywords.map((kw) => (
                      <span
                        key={kw}
                        className="px-2 py-0.5 text-xs font-mono-num font-bold bg-rose-950/70 border border-rose-400/70 text-rose-200"
                      >
                        {kw}
                      </span>
                    ))}
                  </div>
                </div>

                <textarea
                  rows={3}
                  maxLength={350}
                  disabled={gradingWriting}
                  value={writingInput}
                  onChange={(e) => setWritingInput(e.target.value)}
                  placeholder="Viết một câu tiếng Anh hoàn chỉnh có dùng các từ khóa ở trên..."
                  className="w-full bg-[#1c2236] border-2 border-[#343e5c] focus:border-rose-400 focus:outline-none px-3 py-2.5 text-sm text-white leading-relaxed"
                />

                <div className="flex items-center justify-between gap-2 pt-1">
                  <span className="text-[11px] text-slate-400">
                    Chấm bằng AI (tự động fallback cục bộ nếu offline).
                  </span>
                  <button
                    type="button"
                    disabled={gradingWriting}
                    onClick={() => void handleSubmitWriting()}
                    className="pixel-btn px-5 py-2.5 bg-rose-500 hover:bg-rose-400 text-white font-pixel text-xs font-bold inline-flex items-center gap-2 cursor-pointer disabled:opacity-60"
                  >
                    {gradingWriting && <Loader2 className="w-4 h-4 animate-spin" />}
                    <span>
                      {currentIdx + 1 >= questions.length
                        ? 'Chấm & Xuất Chứng Chỉ →'
                        : 'Chấm & Câu Tiếp →'}
                    </span>
                  </button>
                </div>
              </div>
            )}

            <div className="flex items-center justify-between text-xs text-slate-400 pt-1">
              <span>Đã trả lời: {answers.length}/{questions.length}</span>
              <button
                type="button"
                onClick={() => finishExam(answers, true)}
                className="text-rose-300 hover:text-rose-200 underline cursor-pointer"
              >
                Nộp bài sớm &amp; Chấm điểm ngay
              </button>
            </div>
          </div>
        )}

        {/* MÀN HÌNH 3: KẾT QUẢ + CHỨNG CHỈ PNG + LỊCH SỬ */}
        {screen === 'RESULT' && activeResult && (
          <div className="space-y-5">
            {/* Summary Banner */}
            <div className="p-4 bg-[#121624] border-2 border-amber-400/75 grid grid-cols-1 md:grid-cols-3 gap-4 items-center">
              <div className="text-center md:text-left space-y-1">
                <div className="text-[11px] font-mono-num text-slate-400 uppercase">
                  Hạng CEFR Đạt Được
                </div>
                <div className="flex items-baseline justify-center md:justify-start gap-3">
                  <span className="font-pixel text-4xl text-amber-300">
                    {activeResult.cefrLevel}
                  </span>
                  <span className="font-mono-num text-lg font-bold text-white">
                    {activeResult.overallScore}/100
                  </span>
                </div>
                <div className="text-[11px] font-mono-num text-slate-400">
                  Mã: {activeResult.certificateId} · {formatDateShort(activeResult.issuedAt)}
                </div>
              </div>

              <div className="space-y-1.5 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-slate-400">Thế mạnh:</span>
                  <span className="font-bold text-emerald-300">
                    {CEFR_SKILL_META[activeResult.strongestSkill].labelVi} (
                    {activeResult.skillScores[activeResult.strongestSkill]}/100)
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-slate-400">Cần cải thiện:</span>
                  <span className="font-bold text-rose-300">
                    {CEFR_SKILL_META[activeResult.weakestSkill].labelVi} (
                    {activeResult.skillScores[activeResult.weakestSkill]}/100)
                  </span>
                </div>
                {recommendedChapter && (
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-slate-400">Chương đề xuất:</span>
                    <span className="font-bold text-sky-300 truncate max-w-[180px]">
                      {recommendedChapter.nameVi}
                    </span>
                  </div>
                )}
              </div>

              <div className="flex flex-col gap-2">
                <button
                  type="button"
                  disabled={!certDataUrl}
                  onClick={handleDownloadCertificate}
                  className="pixel-btn w-full py-2.5 px-4 bg-amber-500 hover:bg-amber-400 text-[#121624] font-pixel text-xs font-bold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                >
                  <Download className="w-4 h-4" />
                  <span>Tải Chứng Chỉ PNG</span>
                </button>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      playClick();
                      setScreen('INTRO');
                    }}
                    className="pixel-btn flex-1 py-2 px-3 bg-[#1c2236] hover:bg-[#262e47] border-[#343e5c] text-slate-200 text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Thi Lại</span>
                  </button>
                  {recommendedChapter && onSelectRecommendedChapter && (
                    <button
                      type="button"
                      onClick={() => {
                        playClick();
                        onSelectRecommendedChapter(recommendedChapter.id);
                        onClose();
                      }}
                      className="pixel-btn flex-1 py-2 px-3 bg-emerald-500 hover:bg-emerald-400 text-[#121624] text-xs font-bold cursor-pointer"
                    >
                      Luyện Chương →
                    </button>
                  )}
                </div>
              </div>
            </div>

            {/* 5 Skill Score Bars */}
            <div className="grid grid-cols-1 sm:grid-cols-5 gap-2.5">
              {CEFR_SKILL_ORDER.map((skill) => {
                const meta = CEFR_SKILL_META[skill];
                const score = activeResult.skillScores[skill];
                return (
                  <div
                    key={skill}
                    className="p-3 bg-[#121624] border border-[#343e5c] space-y-1.5"
                  >
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-bold text-slate-200">{meta.shortVi}</span>
                      <span
                        className="font-mono-num font-bold"
                        style={{ color: meta.accentColor }}
                      >
                        {score}%
                      </span>
                    </div>
                    <div className="h-2 bg-[#1c2236] border border-[#2c3654] overflow-hidden">
                      <div
                        className="h-full"
                        style={{
                          width: `${score}%`,
                          backgroundColor: meta.accentColor,
                        }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Live PNG Certificate Preview */}
            {certDataUrl && (
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-pixel text-amber-300 flex items-center gap-1.5">
                    <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                    <span>XEM TRƯỚC CHỨNG CHỈ PNG (1200×675)</span>
                  </span>
                  <span className="font-mono-num text-slate-400">
                    LexiQuest-CEFR-{activeResult.cefrLevel}.png
                  </span>
                </div>
                <div className="border-2 border-amber-400/60 bg-[#0f1424] p-1.5 shadow-xl">
                  <img
                    src={certDataUrl}
                    alt={`Chứng chỉ LexiQuest CEFR ${activeResult.cefrLevel}`}
                    className="w-full h-auto block"
                  />
                </div>
              </div>
            )}

            {/* Lịch sử thi */}
            {history.length > 0 && (
              <div className="p-3.5 bg-[#121624] border border-[#343e5c] space-y-2">
                <div className="font-pixel text-xs text-slate-300 flex items-center gap-1.5">
                  <History className="w-3.5 h-3.5 text-amber-300" />
                  <span>Lịch sử Sát Hạch ({history.length}/10)</span>
                </div>
                <div className="flex flex-wrap gap-2">
                  {history.map((item) => {
                    const isSelected = item.certificateId === activeResult.certificateId;
                    return (
                      <button
                        key={item.certificateId}
                        type="button"
                        onClick={() => handlePreviewHistoryItem(item)}
                        className={`px-2.5 py-1.5 text-xs font-mono-num border cursor-pointer ${
                          isSelected
                            ? 'bg-amber-500/20 border-amber-400 text-amber-200 font-bold'
                            : 'bg-[#1c2236] border-[#343e5c] text-slate-300 hover:border-sky-400'
                        }`}
                      >
                        {item.cefrLevel} · {item.overallScore}/100 ({formatDateShort(item.issuedAt)})
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
