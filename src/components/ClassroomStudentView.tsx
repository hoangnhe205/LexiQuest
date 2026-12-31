import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  Clock,
  Flame,
  LogOut,
  Shield,
  Sparkles,
  Swords,
  Trophy,
  XCircle,
} from 'lucide-react';
import { useI18n } from '../contexts/I18nContext';
import { apiUrl } from '../utils/apiConfig';
import {
  formatClassroomCodeDisplay,
  isValidClassroomCode,
  normalizeClassroomCode,
  type ClassroomKnightClass,
  type ClassroomLeaderboardEntry,
  type ClassroomReport,
  type ClassroomSessionPublic,
} from '../utils/classroomEngine';
import {
  createClassroomChannel,
  type ClassroomRealtimeChannel,
} from '../utils/classroomRealtime';
import {
  playClick,
  playCrit,
  playDamage,
  playHit,
  playVictory,
} from '../utils/sfx8bit';

interface ClassroomStudentViewProps {
  initialRoomCode?: string | null;
  defaultPlayerName?: string;
  defaultKnightClass?: ClassroomKnightClass;
}

interface StoredStudentIdentity {
  studentId: string;
  studentName: string;
  knightClass: ClassroomKnightClass;
  roomCode?: string;
}

interface AnsweredQuestionState {
  questionIndex: number;
  chosenIndex: number;
  isCorrect: boolean;
  correctIndex: number;
  explanation: string;
  damageDealt: number;
  isCrit: boolean;
  streak: number;
}

const STUDENT_SESSION_KEY = 'lexiquest_classroom_student_v1';

const SKILL_BUTTON_STYLES = [
  {
    letter: 'A',
    btnClass:
      'bg-rose-950/75 hover:bg-rose-900/80 border-rose-400 text-white active:bg-rose-800',
    badgeClass: 'bg-rose-500 text-white',
  },
  {
    letter: 'B',
    btnClass:
      'bg-sky-950/75 hover:bg-sky-900/80 border-sky-400 text-white active:bg-sky-800',
    badgeClass: 'bg-sky-400 text-[#121624]',
  },
  {
    letter: 'C',
    btnClass:
      'bg-amber-950/75 hover:bg-amber-900/80 border-amber-400 text-white active:bg-amber-800',
    badgeClass: 'bg-amber-400 text-[#121624]',
  },
  {
    letter: 'D',
    btnClass:
      'bg-violet-950/75 hover:bg-violet-900/80 border-violet-400 text-white active:bg-violet-800',
    badgeClass: 'bg-violet-500 text-white',
  },
] as const;

function createStudentSessionId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `stu_${crypto.randomUUID().replace(/-/g, '').slice(0, 14)}`;
  }
  return `stu_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

function loadOrCreateStudentIdentity(
  defaultName: string,
  defaultClass: ClassroomKnightClass
): StoredStudentIdentity {
  try {
    const raw = sessionStorage.getItem(STUDENT_SESSION_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<StoredStudentIdentity>;
      if (typeof parsed.studentId === 'string' && parsed.studentId.length >= 4) {
        return {
          studentId: parsed.studentId,
          studentName:
            typeof parsed.studentName === 'string' && parsed.studentName.trim()
              ? parsed.studentName.trim()
              : defaultName,
          knightClass:
            parsed.knightClass === 'arcanist' || parsed.knightClass === 'scholar'
              ? parsed.knightClass
              : defaultClass,
          roomCode:
            typeof parsed.roomCode === 'string' ? parsed.roomCode : undefined,
        };
      }
    }
  } catch {
    // ignore storage errors
  }

  const created: StoredStudentIdentity = {
    studentId: createStudentSessionId(),
    studentName: defaultName,
    knightClass: defaultClass,
  };
  try {
    sessionStorage.setItem(STUDENT_SESSION_KEY, JSON.stringify(created));
  } catch {
    // ignore
  }
  return created;
}

function persistStudentIdentity(identity: StoredStudentIdentity): void {
  try {
    sessionStorage.setItem(STUDENT_SESSION_KEY, JSON.stringify(identity));
  } catch {
    // ignore
  }
}

export const ClassroomStudentView: React.FC<ClassroomStudentViewProps> = ({
  initialRoomCode,
  defaultPlayerName = '',
  defaultKnightClass = 'duelist',
}) => {
  const { t } = useI18n();

  const initialIdentity = useMemo(
    () => loadOrCreateStudentIdentity(defaultPlayerName, defaultKnightClass),
    [defaultKnightClass, defaultPlayerName]
  );

  const [studentId] = useState<string>(initialIdentity.studentId);
  const [pinInput, setPinInput] = useState<string>(() => {
    const fromProp = normalizeClassroomCode(initialRoomCode ?? '');
    if (isValidClassroomCode(fromProp)) return fromProp;
    return initialIdentity.roomCode ?? '';
  });
  const [studentName, setStudentName] = useState<string>(
    initialIdentity.studentName
  );
  const [knightClass, setKnightClass] = useState<ClassroomKnightClass>(
    initialIdentity.knightClass
  );

  const [joining, setJoining] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [session, setSession] = useState<ClassroomSessionPublic | null>(null);
  const [streak, setStreak] = useState<number>(0);
  const [timeLeftSec, setTimeLeftSec] = useState<number>(20);
  const [answeredMap, setAnsweredMap] = useState<
    Record<number, AnsweredQuestionState>
  >({});
  const [finalReport, setFinalReport] = useState<ClassroomReport | null>(null);

  const channelRef = useRef<ClassroomRealtimeChannel | null>(null);
  const questionShownAtMsRef = useRef<number>(Date.now());

  useEffect(() => {
    const cleanProp = normalizeClassroomCode(initialRoomCode ?? '');
    if (isValidClassroomCode(cleanProp)) {
      setPinInput(cleanProp);
    }
  }, [initialRoomCode]);

  const fetchSessionState = useCallback(async (code: string) => {
    try {
      const res = await fetch(
        apiUrl(`/api/classroom/sessions/${encodeURIComponent(code)}`)
      );
      if (!res.ok) return null;
      const data = (await res.json()) as ClassroomSessionPublic;
      setSession((prev) => {
        if (
          !prev ||
          prev.currentQuestionIndex !== data.currentQuestionIndex ||
          prev.status !== data.status
        ) {
          questionShownAtMsRef.current = Date.now();
        }
        return data;
      });
      return data;
    } catch {
      return null;
    }
  }, []);

  // Kết nối Realtime Channel khi học viên đã vào phòng
  useEffect(() => {
    const activeCode = session?.roomCode;
    if (!activeCode) return;

    const ch = createClassroomChannel(activeCode, {
      role: 'student',
      studentId,
      studentName: studentName.trim() || 'Hiệp Sĩ',
      knightClass,
      onHostStateUpdate: (payload) => {
        if (payload.roomCode !== activeCode) return;
        void fetchSessionState(activeCode);
      },
      onStudentAttackFx: (payload) => {
        if (payload.roomCode !== activeCode) return;
        setSession((prev) =>
          prev
            ? {
                ...prev,
                bossCurrentHp: Math.min(
                  prev.bossCurrentHp,
                  payload.bossCurrentHp
                ),
              }
            : prev
        );
      },
      onSessionFinished: (payload) => {
        if (payload.roomCode !== activeCode) return;
        void fetchSessionState(activeCode);
      },
    });

    channelRef.current = ch;
    return () => {
      ch.destroy();
      channelRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session?.roomCode, studentId]);

  // Poll dự phòng mỗi 2.5s để trên mạng di động không có WebSocket vẫn nhận câu mới tức thì
  useEffect(() => {
    const activeCode = session?.roomCode;
    if (!activeCode || session?.status === 'finished') return;

    const timer = window.setInterval(() => {
      void fetchSessionState(activeCode);
    }, 2500);

    return () => window.clearInterval(timer);
  }, [fetchSessionState, session?.roomCode, session?.status]);

  // Đồng hồ đếm ngược trên điện thoại
  useEffect(() => {
    if (!session || session.status !== 'active') return;
    const limitSec = session.settings.timeLimitSec || 20;

    const tick = () => {
      if (session.answerRevealed) {
        setTimeLeftSec(0);
        return;
      }
      const startedMs = session.questionStartedAt
        ? Date.parse(session.questionStartedAt)
        : questionShownAtMsRef.current;
      const elapsedSec = Math.max(0, (Date.now() - startedMs) / 1000);
      setTimeLeftSec(Math.max(0, Math.ceil(limitSec - elapsedSec)));
    };

    tick();
    const timer = window.setInterval(tick, 250);
    return () => window.clearInterval(timer);
  }, [
    session?.status,
    session?.currentQuestionIndex,
    session?.questionStartedAt,
    session?.answerRevealed,
    session?.settings.timeLimitSec,
  ]);

  // Tải bảng tổng kết cá nhân khi trận đấu kết thúc
  useEffect(() => {
    if (!session || session.status !== 'finished') return;
    let cancelled = false;
    fetch(
      apiUrl(
        `/api/classroom/sessions/${encodeURIComponent(session.roomCode)}/report`
      )
    )
      .then((r) => (r.ok ? r.json() : null))
      .then((data: ClassroomReport | null) => {
        if (cancelled || !data) return;
        setFinalReport(data);
        if (data.bossDefeated) {
          playVictory();
        }
      })
      .catch(() => {});

    return () => {
      cancelled = true;
    };
  }, [session?.roomCode, session?.status]);

  const handleJoinRoom = async (e: React.FormEvent) => {
    e.preventDefault();
    playClick();
    setErrorMsg(null);

    const cleanCode = normalizeClassroomCode(pinInput);
    if (!isValidClassroomCode(cleanCode)) {
      setErrorMsg('Mã phòng phải gồm đúng 6 chữ số (100000–999999).');
      return;
    }

    const cleanName = studentName.trim();
    if (!cleanName) {
      setErrorMsg('Vui lòng nhập tên hiển thị của bạn.');
      return;
    }

    setJoining(true);
    try {
      const res = await fetch(
        apiUrl(`/api/classroom/sessions/${encodeURIComponent(cleanCode)}`)
      );
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setErrorMsg(
          typeof data?.error === 'string'
            ? data.error
            : `Không tìm thấy phòng "${cleanCode}".`
        );
        return;
      }

      persistStudentIdentity({
        studentId,
        studentName: cleanName,
        knightClass,
        roomCode: cleanCode,
      });

      questionShownAtMsRef.current = Date.now();
      setAnsweredMap({});
      setFinalReport(null);
      setStreak(0);
      setSession(data as ClassroomSessionPublic);
    } catch {
      setErrorMsg('Không thể kết nối tới phòng học. Hãy kiểm tra mạng và thử lại.');
    } finally {
      setJoining(false);
    }
  };

  const handleSelectOption = async (chosenIndex: number) => {
    if (!session || session.status !== 'active' || submitting) return;
    const qIdx = session.currentQuestionIndex;
    if (answeredMap[qIdx]) return;

    playClick();
    setSubmitting(true);
    setErrorMsg(null);

    const startedMs = session.questionStartedAt
      ? Date.parse(session.questionStartedAt)
      : questionShownAtMsRef.current;
    const responseMs = Math.max(
      250,
      Math.round(
        Math.min(
          (session.settings.timeLimitSec || 20) * 1000,
          Date.now() - startedMs
        )
      )
    );

    try {
      const res = await fetch(
        apiUrl(
          `/api/classroom/sessions/${encodeURIComponent(session.roomCode)}/answer`
        ),
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            studentId,
            studentName: studentName.trim() || 'Hiệp Sĩ',
            knightClass,
            questionIndex: qIdx,
            chosenIndex,
            responseMs,
          }),
        }
      );

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setErrorMsg(
          typeof data?.error === 'string'
            ? data.error
            : 'Không thể gửi câu trả lời.'
        );
        return;
      }

      const isCorrect = Boolean(data.isCorrect);
      const isCrit = Boolean(data.isCrit);
      const damageDealt = Number(data.damageDealt) || 0;
      const nextStreak = Number(data.streak) || 0;
      const bossCurrentHp =
        typeof data.bossCurrentHp === 'number'
          ? data.bossCurrentHp
          : session.bossCurrentHp;

      if (isCorrect) {
        if (isCrit) {
          playCrit();
        } else {
          playHit();
        }
      } else {
        playDamage();
      }

      setStreak(nextStreak);
      setAnsweredMap((prev) => ({
        ...prev,
        [qIdx]: {
          questionIndex: qIdx,
          chosenIndex,
          isCorrect,
          correctIndex: Number(data.correctIndex) || 0,
          explanation: String(data.explanation ?? ''),
          damageDealt,
          isCrit,
          streak: nextStreak,
        },
      }));

      setSession((prev) =>
        prev ? { ...prev, bossCurrentHp } : prev
      );

      if (data.accepted && channelRef.current) {
        await channelRef.current.broadcast('student_attack_fx', {
          roomCode: session.roomCode,
          studentId,
          studentName: studentName.trim() || 'Hiệp Sĩ',
          knightClass,
          questionIndex: qIdx,
          isCorrect,
          damageDealt,
          isCrit,
          bossCurrentHp,
          bossMaxHp: session.bossMaxHp,
          streak: nextStreak,
          timestamp: Date.now(),
        });
      }
    } catch {
      setErrorMsg('Mất kết nối tạm thời khi gửi đáp án. Hãy bấm thử lại!');
    } finally {
      setSubmitting(false);
    }
  };

  const handleLeaveRoom = () => {
    playClick();
    channelRef.current?.destroy();
    channelRef.current = null;
    setSession(null);
    setFinalReport(null);
    setAnsweredMap({});
    setErrorMsg(null);
  };

  // ==========================================================================
  // 1. MÀN NHẬP MÃ 6 SỐ + TÊN + CHỨC NGHIỆP (TỐI ƯU MOBILE 375x812)
  // ==========================================================================
  if (!session) {
    const classCards: Array<{
      id: ClassroomKnightClass;
      nameKey: string;
      perkKey: string;
      icon: React.ReactNode;
      activeBorder: string;
    }> = [
      {
        id: 'duelist',
        nameKey: 'classroom.student.classDuelist',
        perkKey: 'classroom.student.classDuelistPerk',
        icon: <Swords className="w-4 h-4 text-sky-300" aria-hidden="true" />,
        activeBorder: 'border-sky-400 bg-sky-950/50',
      },
      {
        id: 'arcanist',
        nameKey: 'classroom.student.classArcanist',
        perkKey: 'classroom.student.classArcanistPerk',
        icon: (
          <Sparkles className="w-4 h-4 text-violet-300" aria-hidden="true" />
        ),
        activeBorder: 'border-violet-400 bg-violet-950/50',
      },
      {
        id: 'scholar',
        nameKey: 'classroom.student.classScholar',
        perkKey: 'classroom.student.classScholarPerk',
        icon: (
          <BookOpen className="w-4 h-4 text-emerald-300" aria-hidden="true" />
        ),
        activeBorder: 'border-emerald-400 bg-emerald-950/50',
      },
    ];

    return (
      <form
        onSubmit={handleJoinRoom}
        data-testid="classroom-student-join-form"
        className="max-w-md mx-auto w-full space-y-4 overflow-x-hidden"
      >
        <h3 className="font-pixel text-sm sm:text-base text-cyan-300 text-center">
          {t('classroom.student.joinTitle')}
        </h3>

        {errorMsg && (
          <div
            role="alert"
            className="p-3 bg-rose-950/80 border border-rose-400 text-rose-200 text-xs flex items-center gap-2"
          >
            <AlertTriangle className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span className="break-words">{errorMsg}</span>
          </div>
        )}

        <div>
          <label
            htmlFor="classroom-student-pin"
            className="block text-xs font-bold text-slate-300 mb-1.5"
          >
            {t('classroom.student.pinLabel')}
          </label>
          <input
            id="classroom-student-pin"
            data-testid="classroom-student-pin-input"
            type="text"
            inputMode="numeric"
            maxLength={7}
            value={pinInput}
            onChange={(e) =>
              setPinInput(e.target.value.replace(/[^\d\s]/g, '').slice(0, 7))
            }
            placeholder={t('classroom.student.pinPlaceholder')}
            className="w-full px-4 py-3 bg-[#0d111d] border-2 border-cyan-400/70 focus:border-amber-400 text-center font-pixel text-xl text-white tracking-widest outline-none"
          />
        </div>

        <div>
          <label
            htmlFor="classroom-student-name"
            className="block text-xs font-bold text-slate-300 mb-1.5"
          >
            {t('classroom.student.nameLabel')}
          </label>
          <input
            id="classroom-student-name"
            data-testid="classroom-student-name-input"
            type="text"
            maxLength={32}
            value={studentName}
            onChange={(e) => setStudentName(e.target.value)}
            placeholder={t('classroom.student.namePlaceholder')}
            className="w-full px-3.5 py-3 bg-[#0d111d] border border-[#343e5c] focus:border-cyan-400 text-sm text-white outline-none"
          />
        </div>

        <div className="space-y-2">
          <span className="block text-xs font-bold text-slate-300">
            {t('classroom.student.classLabel')}
          </span>
          <div className="grid grid-cols-1 gap-2">
            {classCards.map((cls) => {
              const selected = knightClass === cls.id;
              return (
                <button
                  key={cls.id}
                  type="button"
                  data-testid={`classroom-class-${cls.id}`}
                  onClick={() => {
                    playClick();
                    setKnightClass(cls.id);
                  }}
                  className={`w-full p-3 border-2 text-left flex items-center justify-between gap-3 transition-colors cursor-pointer min-h-[52px] ${
                    selected
                      ? cls.activeBorder
                      : 'bg-[#121624] border-[#2c3654] hover:border-slate-500'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    {cls.icon}
                    <div className="min-w-0">
                      <div className="text-xs sm:text-sm font-bold text-white">
                        {t(cls.nameKey)}
                      </div>
                      <div className="text-[11px] text-slate-300 truncate">
                        {t(cls.perkKey)}
                      </div>
                    </div>
                  </div>
                  {selected && (
                    <CheckCircle2
                      className="w-4 h-4 text-amber-300 shrink-0"
                      aria-hidden="true"
                    />
                  )}
                </button>
              );
            })}
          </div>
        </div>

        <button
          type="submit"
          disabled={joining}
          data-testid="classroom-student-join-btn"
          className="pixel-btn w-full py-3.5 bg-cyan-500 hover:bg-cyan-400 disabled:opacity-60 text-[#121624] font-bold text-sm sm:text-base cursor-pointer min-h-[48px]"
        >
          {joining
            ? t('classroom.student.joining')
            : t('classroom.student.joinBtn')}
        </button>
      </form>
    );
  }

  const bossHpPct = Math.max(
    0,
    Math.min(
      100,
      Math.round((session.bossCurrentHp / session.bossMaxHp) * 100)
    )
  );

  // ==========================================================================
  // 2. MÀN CHỜ HOST BẮT ĐẦU (LOBBY)
  // ==========================================================================
  if (session.status === 'lobby') {
    return (
      <div
        data-testid="classroom-student-lobby"
        className="max-w-md mx-auto w-full space-y-4 text-center overflow-x-hidden"
      >
        <div className="pixel-panel p-5 bg-[#141a2e] border-2 border-cyan-400/80 space-y-3">
          <span className="inline-block px-3 py-1 bg-amber-500 text-[#121624] font-pixel text-xs font-bold">
            PIN: {formatClassroomCodeDisplay(session.roomCode)}
          </span>
          <h3 className="font-pixel text-base text-white break-words">
            {session.title}
          </h3>
          <div className="text-xs text-rose-300 font-bold">
            Boss: {session.bossName} ({session.bossMaxHp.toLocaleString()} HP)
          </div>
          <div className="p-3 bg-[#0d111d] border border-[#2c3654] text-xs text-cyan-200 leading-relaxed">
            {t('classroom.student.waitingHost')}
          </div>
        </div>

        <button
          type="button"
          onClick={handleLeaveRoom}
          className="inline-flex items-center gap-1.5 text-xs text-slate-400 hover:text-white cursor-pointer py-2"
        >
          <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
          <span>{t('classroom.student.leaveRoomBtn')}</span>
        </button>
      </div>
    );
  }

  // ==========================================================================
  // 3. MÀN CÂU HỎI & PHẢN HỒI SÁT THƯƠNG TỨC THÌ (ACTIVE)
  // ==========================================================================
  if (session.status === 'active') {
    const q = session.currentQuestion;
    const myAnswer = answeredMap[session.currentQuestionIndex];

    return (
      <div
        data-testid="classroom-student-active"
        className="max-w-md mx-auto w-full space-y-3.5 overflow-x-hidden"
      >
        {/* Compact Boss HP Bar */}
        <div className="pixel-panel p-3 bg-[#14192b] border border-rose-400/70 space-y-1.5">
          <div className="flex items-center justify-between gap-2 text-xs">
            <span className="font-bold text-rose-300 truncate">
              <Flame
                className="w-3.5 h-3.5 inline mr-1 -mt-0.5"
                aria-hidden="true"
              />
              {session.bossName}
            </span>
            <span className="font-mono-num text-slate-200 font-bold shrink-0">
              {session.bossCurrentHp.toLocaleString()} HP ({bossHpPct}%)
            </span>
          </div>
          <div className="w-full h-3 bg-[#0b0e18] border border-[#343e5c] overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-rose-600 to-amber-400 transition-all duration-300"
              style={{ width: `${bossHpPct}%` }}
            />
          </div>
        </div>

        {/* Question Header Strip */}
        <div className="flex items-center justify-between gap-2 text-xs font-mono-num">
          <span className="px-2.5 py-1 bg-cyan-500 text-[#121624] font-pixel font-bold">
            {t('classroom.host.questionCounter', {
              current: session.currentQuestionIndex + 1,
              total: session.totalQuestions,
            })}
          </span>

          {streak > 0 && (
            <span className="px-2.5 py-1 bg-amber-950 border border-amber-400 text-amber-300 font-bold">
              {t('classroom.student.streakBadge', { count: streak })}
            </span>
          )}

          <span
            className={`inline-flex items-center gap-1 px-2.5 py-1 border font-bold ${
              timeLeftSec <= 5 && !session.answerRevealed
                ? 'bg-rose-950 border-rose-400 text-rose-200'
                : 'bg-[#121624] border-[#343e5c] text-amber-300'
            }`}
          >
            <Clock className="w-3.5 h-3.5" aria-hidden="true" />
            <span>
              {timeLeftSec > 0
                ? t('classroom.host.timeLeft', { sec: timeLeftSec })
                : t('classroom.host.timeUp')}
            </span>
          </span>
        </div>

        {errorMsg && (
          <div
            role="alert"
            className="p-2.5 bg-rose-950/80 border border-rose-400 text-rose-200 text-xs"
          >
            {errorMsg}
          </div>
        )}

        {q && (
          <div className="pixel-panel p-3.5 bg-[#151c30] border border-cyan-400/60">
            <p className="text-sm sm:text-base font-bold text-white leading-snug break-words">
              {q.prompt}
            </p>
          </div>
        )}

        {/* 4 Nút Kỹ Năng Lớn hoặc Phản hồi tức thì sau khi nộp */}
        {q && !myAnswer && !session.answerRevealed && (
          <div className="grid grid-cols-1 gap-2.5">
            {q.options.map((opt, idx) => {
              const style =
                SKILL_BUTTON_STYLES[idx] ?? SKILL_BUTTON_STYLES[0];
              return (
                <button
                  key={`${q.id}_stu_opt_${idx}`}
                  type="button"
                  disabled={submitting}
                  data-testid={`classroom-student-option-${idx}`}
                  onClick={() => void handleSelectOption(idx)}
                  className={`w-full p-3.5 border-2 text-left flex items-center gap-3 transition-colors cursor-pointer min-h-[56px] disabled:opacity-60 ${style.btnClass}`}
                >
                  <span
                    className={`w-8 h-8 flex items-center justify-center font-pixel text-xs font-bold shrink-0 ${style.badgeClass}`}
                  >
                    {style.letter}
                  </span>
                  <span className="text-sm font-semibold flex-1 break-words">
                    {opt}
                  </span>
                </button>
              );
            })}
          </div>
        )}

        {myAnswer && (
          <div
            data-testid="classroom-student-feedback"
            className={`pixel-panel p-4 border-2 space-y-2.5 ${
              myAnswer.isCorrect
                ? 'bg-emerald-950/65 border-emerald-400'
                : 'bg-rose-950/65 border-rose-400'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 font-pixel text-xs sm:text-sm text-white">
                {myAnswer.isCorrect ? (
                  <CheckCircle2
                    className="w-5 h-5 text-emerald-400 shrink-0"
                    aria-hidden="true"
                  />
                ) : (
                  <XCircle
                    className="w-5 h-5 text-rose-400 shrink-0"
                    aria-hidden="true"
                  />
                )}
                <span>
                  {myAnswer.isCorrect
                    ? t('classroom.student.hitTitle')
                    : t('classroom.student.missTitle')}
                </span>
              </div>

              {myAnswer.isCorrect && (
                <span className="px-2.5 py-1 bg-amber-400 text-[#121624] font-mono-num text-xs font-bold shrink-0">
                  -{myAnswer.damageDealt} HP
                  {myAnswer.isCrit ? ` · ${t('classroom.student.critBadge')}` : ''}
                </span>
              )}
            </div>

            {q && !myAnswer.isCorrect && (
              <div className="text-xs text-emerald-200 break-words">
                <strong>{t('classroom.host.correctAnswerLabel')} </strong>
                <span>{q.options[myAnswer.correctIndex] ?? ''}</span>
              </div>
            )}

            {myAnswer.explanation && (
              <p className="text-xs text-slate-200 leading-relaxed break-words">
                💡 {myAnswer.explanation}
              </p>
            )}

            <p className="text-[11px] text-slate-300 italic pt-1">
              {t('classroom.student.waitNextHint')}
            </p>
          </div>
        )}

        {!myAnswer && session.answerRevealed && q && (
          <div className="pixel-panel p-4 bg-[#14192b] border border-amber-400/70 space-y-2">
            <div className="text-xs font-bold text-amber-300">
              {t('classroom.host.revealedBadge')}
            </div>
            {typeof q.correctIndex === 'number' && (
              <div className="text-xs text-emerald-300 break-words">
                <strong>{t('classroom.host.correctAnswerLabel')} </strong>
                <span>{q.options[q.correctIndex] ?? ''}</span>
              </div>
            )}
            <p className="text-[11px] text-slate-300 italic">
              {t('classroom.student.waitNextHint')}
            </p>
          </div>
        )}
      </div>
    );
  }

  // ==========================================================================
  // 4. THẺ TỔNG KẾT CÁ NHÂN CUỐI TRẬN (FINISHED)
  // ==========================================================================
  const myEntry: ClassroomLeaderboardEntry | null =
    finalReport?.leaderboard.find((e) => e.studentId === studentId) ?? null;

  return (
    <div
      data-testid="classroom-student-summary"
      className="max-w-md mx-auto w-full space-y-4 overflow-x-hidden"
    >
      <div className="pixel-panel p-5 bg-gradient-to-b from-[#161f38] to-[#111626] border-2 border-amber-400 text-center space-y-3">
        <Trophy
          className="w-10 h-10 text-amber-400 mx-auto"
          aria-hidden="true"
        />
        <h3 className="font-pixel text-sm sm:text-base text-amber-300">
          {t('classroom.student.summaryTitle')}
        </h3>
        <div className="text-xs text-slate-300 font-semibold">
          {studentName} · {session.title}
        </div>

        {myEntry ? (
          <div className="grid grid-cols-3 gap-2 pt-2">
            <div className="p-2.5 bg-[#0d111d] border border-amber-400/60">
              <div className="text-[11px] text-slate-400">
                {t('classroom.student.yourRank')}
              </div>
              <div className="font-pixel text-base text-amber-300 mt-1">
                #{myEntry.rank}
              </div>
            </div>

            <div className="p-2.5 bg-[#0d111d] border border-rose-400/60">
              <div className="text-[11px] text-slate-400">
                {t('classroom.student.yourDamage')}
              </div>
              <div className="font-pixel text-base text-rose-300 mt-1">
                {myEntry.totalDamage}
              </div>
            </div>

            <div className="p-2.5 bg-[#0d111d] border border-emerald-400/60">
              <div className="text-[11px] text-slate-400">
                {t('classroom.student.yourCorrect')}
              </div>
              <div className="font-pixel text-base text-emerald-300 mt-1">
                {myEntry.correctCount}/{session.totalQuestions}
              </div>
            </div>
          </div>
        ) : (
          <p className="text-xs text-slate-400 py-3">
            {t('classroom.student.noSubmissionNote')}
          </p>
        )}
      </div>

      <button
        type="button"
        onClick={handleLeaveRoom}
        className="pixel-btn w-full py-3 bg-[#1c2236] hover:bg-[#262e47] border-[#43507a] text-white text-xs sm:text-sm font-bold cursor-pointer inline-flex items-center justify-center gap-2"
      >
        <Shield className="w-4 h-4" aria-hidden="true" />
        <span>{t('classroom.student.leaveRoomBtn')}</span>
      </button>
    </div>
  );
};
