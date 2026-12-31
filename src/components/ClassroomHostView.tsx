import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Award,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Crown,
  Download,
  Eye,
  Flame,
  Link2,
  Play,
  RefreshCw,
  Shield,
  SkipForward,
  Sparkles,
  Swords,
  Trophy,
  Users,
} from 'lucide-react';
import { useI18n } from '../contexts/I18nContext';
import { apiUrl } from '../utils/apiConfig';
import {
  CLASSROOM_BOSS_CATALOG,
  CLASSROOM_PRESET_DECKS,
  buildClassroomReportCsv,
  calculateClassroomBossMaxHp,
  formatClassroomCodeDisplay,
  getClassroomPresetQuestions,
  parseCustomClassroomLines,
  type ClassroomKnightClass,
  type ClassroomPresetId,
  type ClassroomReport,
  type ClassroomSessionPublic,
  type ClassroomSourceType,
} from '../utils/classroomEngine';
import {
  createClassroomChannel,
  type ClassroomOnlineStudent,
  type ClassroomRealtimeChannel,
  type ClassroomStudentAttackFxPayload,
} from '../utils/classroomRealtime';
import { playClick, playCrit, playHit, playVictory } from '../utils/sfx8bit';

interface ClassroomHostViewProps {
  defaultSyncCode?: string | null;
}

interface FloatingHitFx {
  id: string;
  label: string;
  isCrit: boolean;
  isCorrect: boolean;
  xRatio: number;
  bornAt: number;
}

interface AttackLogItem {
  id: string;
  studentName: string;
  knightClass: ClassroomKnightClass;
  damageDealt: number;
  isCrit: boolean;
  isCorrect: boolean;
  questionIndex: number;
  timestamp: number;
}

const SAMPLE_CUSTOM_LINES = [
  'idempotent | bất biến khi gọi lặp lại API',
  'resilient | bền bỉ, tự phục hồi sau sự cố',
  'latency | độ trễ truyền tải dữ liệu mạng',
  'throughput | lưu lượng xử lý trên mỗi đơn vị thời gian',
  'Choose the right adjective: "A ___ cloud service" | scalable | scalability | scalably | scale | 0',
  'Prior ___ deploying, run the full test suite. | to | for | with | at | A',
].join('\n');

const EXPECTED_STUDENTS_OPTIONS = [10, 20, 30, 40] as const;
const TIME_LIMIT_OPTIONS = [15, 20, 30] as const;

const OPTION_BADGE_STYLES = [
  {
    letter: 'A',
    border: 'border-rose-400/80',
    bg: 'bg-rose-950/45',
    badge: 'bg-rose-500 text-white',
  },
  {
    letter: 'B',
    border: 'border-sky-400/80',
    bg: 'bg-sky-950/45',
    badge: 'bg-sky-500 text-[#121624]',
  },
  {
    letter: 'C',
    border: 'border-amber-400/80',
    bg: 'bg-amber-950/45',
    badge: 'bg-amber-400 text-[#121624]',
  },
  {
    letter: 'D',
    border: 'border-violet-400/80',
    bg: 'bg-violet-950/45',
    badge: 'bg-violet-500 text-white',
  },
] as const;

function getKnightClassBadge(
  knightClass: ClassroomKnightClass,
  lang: 'vi' | 'en'
): { label: string; colorClass: string; tag: string } {
  if (knightClass === 'arcanist') {
    return {
      label: lang === 'en' ? 'Arcanist' : 'Pháp Sư',
      colorClass: 'border-violet-400/70 text-violet-200 bg-violet-950/60',
      tag: 'ARC',
    };
  }
  if (knightClass === 'scholar') {
    return {
      label: lang === 'en' ? 'Scholar' : 'Học Giả',
      colorClass: 'border-emerald-400/70 text-emerald-200 bg-emerald-950/60',
      tag: 'SCH',
    };
  }
  return {
    label: lang === 'en' ? 'Duelist' : 'Kiếm Sĩ',
    colorClass: 'border-sky-400/70 text-sky-200 bg-sky-950/60',
    tag: 'DUE',
  };
}

function drawPixelBossOnCanvas(
  ctx: CanvasRenderingContext2D,
  archetype: string,
  cx: number,
  cy: number,
  timeSec: number,
  isHitFlashing: boolean,
  isDefeated: boolean
): void {
  const bob = isDefeated ? 10 : Math.sin(timeSec * 3.2) * 4;
  const y = cy + bob;
  const px = 5; // pixel block size

  ctx.save();
  if (isDefeated) {
    ctx.globalAlpha = 0.45;
  }

  // Shadow on floor
  ctx.fillStyle = 'rgba(7, 10, 18, 0.72)';
  ctx.fillRect(cx - 56, cy + 54, 112, 10);

  const primary =
    isHitFlashing
      ? '#ffffff'
      : archetype === 'slime_king'
        ? '#10b981'
        : archetype === 'chronos'
          ? '#f59e0b'
          : archetype === 'wraith'
            ? '#8b5cf6'
            : '#e11d48';

  const secondary =
    isHitFlashing
      ? '#fde047'
      : archetype === 'slime_king'
        ? '#34d399'
        : archetype === 'chronos'
          ? '#fde047'
          : archetype === 'wraith'
            ? '#c4b5fd'
            : '#fb7185';

  const coreDark = isHitFlashing ? '#fef08a' : '#0f172a';

  if (archetype === 'slime_king') {
    // Crown
    ctx.fillStyle = '#fbbf24';
    ctx.fillRect(cx - 6 * px, y - 10 * px, 2 * px, 3 * px);
    ctx.fillRect(cx - 1 * px, y - 12 * px, 2 * px, 5 * px);
    ctx.fillRect(cx + 4 * px, y - 10 * px, 2 * px, 3 * px);
    ctx.fillRect(cx - 6 * px, y - 7 * px, 12 * px, 2 * px);
    // Royal Slime Body
    ctx.fillStyle = primary;
    ctx.fillRect(cx - 10 * px, y - 5 * px, 20 * px, 14 * px);
    ctx.fillRect(cx - 12 * px, y - 2 * px, 24 * px, 10 * px);
    ctx.fillStyle = secondary;
    ctx.fillRect(cx - 8 * px, y - 3 * px, 16 * px, 8 * px);
  } else if (archetype === 'chronos') {
    // Rotating outer clock halo
    const gearOffset = Math.round(Math.sin(timeSec * 4) * 3);
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(cx - 13 * px, y - 4 * px + gearOffset, 3 * px, 8 * px);
    ctx.fillRect(cx + 10 * px, y - 4 * px - gearOffset, 3 * px, 8 * px);
    // Clockwork Titan Armor
    ctx.fillStyle = '#334155';
    ctx.fillRect(cx - 9 * px, y - 9 * px, 18 * px, 18 * px);
    ctx.fillStyle = primary;
    ctx.fillRect(cx - 7 * px, y - 7 * px, 14 * px, 14 * px);
    ctx.fillStyle = secondary;
    ctx.fillRect(cx - 3 * px, y + 1 * px, 6 * px, 4 * px);
  } else if (archetype === 'wraith') {
    // Floating Spectral Cloak
    const wingWave = Math.round(Math.cos(timeSec * 4.2) * 4);
    ctx.fillStyle = '#312e81';
    ctx.fillRect(cx - 12 * px, y - 6 * px + wingWave, 4 * px, 13 * px);
    ctx.fillRect(cx + 8 * px, y - 6 * px + wingWave, 4 * px, 13 * px);
    ctx.fillStyle = primary;
    ctx.fillRect(cx - 8 * px, y - 10 * px, 16 * px, 18 * px);
    ctx.fillStyle = secondary;
    ctx.fillRect(cx - 5 * px, y - 7 * px, 10 * px, 8 * px);
  } else {
    // Obsidian Wyrm Malakor (default)
    const wingLift = Math.round(Math.sin(timeSec * 5) * 5);
    ctx.fillStyle = '#881337';
    ctx.fillRect(cx - 16 * px, y - 8 * px + wingLift, 7 * px, 11 * px);
    ctx.fillRect(cx + 9 * px, y - 8 * px + wingLift, 7 * px, 11 * px);
    // Horns
    ctx.fillStyle = '#fbbf24';
    ctx.fillRect(cx - 7 * px, y - 12 * px, 2 * px, 4 * px);
    ctx.fillRect(cx + 5 * px, y - 12 * px, 2 * px, 4 * px);
    // Dragon Head & Chest
    ctx.fillStyle = primary;
    ctx.fillRect(cx - 9 * px, y - 8 * px, 18 * px, 17 * px);
    ctx.fillStyle = secondary;
    ctx.fillRect(cx - 5 * px, y + 1 * px, 10 * px, 7 * px);
  }

  // Glowing Boss Eyes
  ctx.fillStyle = coreDark;
  ctx.fillRect(cx - 5 * px, y - 3 * px, 3 * px, 3 * px);
  ctx.fillRect(cx + 2 * px, y - 3 * px, 3 * px, 3 * px);
  ctx.fillStyle = '#fef08a';
  ctx.fillRect(cx - 4 * px, y - 2 * px, 2 * px, 2 * px);
  ctx.fillRect(cx + 3 * px, y - 2 * px, 2 * px, 2 * px);

  ctx.restore();
}

export const ClassroomHostView: React.FC<ClassroomHostViewProps> = ({
  defaultSyncCode,
}) => {
  const { lang, t } = useI18n();

  // Setup state
  const [roomTitleInput, setRoomTitleInput] = useState('');
  const [sourceType, setSourceType] = useState<ClassroomSourceType>('preset');
  const [presetId, setPresetId] = useState<ClassroomPresetId>('it_english');
  const [customText, setCustomText] = useState(SAMPLE_CUSTOM_LINES);
  const [sharedDungeonCode, setSharedDungeonCode] = useState('');
  const [capturedSyncCode, setCapturedSyncCode] = useState(
    defaultSyncCode ?? ''
  );
  const [expectedStudents, setExpectedStudents] = useState<number>(20);
  const [timeLimitSec, setTimeLimitSec] = useState<number>(20);
  const [bossArchetype, setBossArchetype] =
    useState<string>('obsidian_dragon');

  // Live session state
  const [creating, setCreating] = useState(false);
  const [actionBusy, setActionBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [roomCode, setRoomCode] = useState<string | null>(null);
  const [hostToken, setHostToken] = useState<string | null>(null);
  const [session, setSession] = useState<ClassroomSessionPublic | null>(null);
  const [onlineStudents, setOnlineStudents] = useState<
    ClassroomOnlineStudent[]
  >([]);
  const [copiedKind, setCopiedKind] = useState<'code' | 'link' | null>(null);

  // Active battle FX & report state
  const [timeLeftSec, setTimeLeftSec] = useState<number>(20);
  const [attackLogs, setAttackLogs] = useState<AttackLogItem[]>([]);
  const [report, setReport] = useState<ClassroomReport | null>(null);
  const [loadingReport, setLoadingReport] = useState(false);

  const channelRef = useRef<ClassroomRealtimeChannel | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const floatingFxRef = useRef<FloatingHitFx[]>([]);
  const shakeUntilMsRef = useRef<number>(0);
  const flashUntilMsRef = useRef<number>(0);
  const bossStateRef = useRef<{
    archetype: string;
    currentHp: number;
    maxHp: number;
  }>({
    archetype: 'obsidian_dragon',
    currentHp: 1200,
    maxHp: 1200,
  });

  const parsedCustomPreview = useMemo(
    () =>
      sourceType === 'custom_text' ? parseCustomClassroomLines(customText) : [],
    [customText, sourceType]
  );

  const estimatedQuestionsCount = useMemo(() => {
    if (sourceType === 'preset') {
      return getClassroomPresetQuestions(presetId).questions.length;
    }
    if (sourceType === 'custom_text') {
      return Math.max(1, parsedCustomPreview.length);
    }
    return 8;
  }, [parsedCustomPreview.length, presetId, sourceType]);

  const estimatedBossHp = useMemo(
    () =>
      calculateClassroomBossMaxHp(expectedStudents, estimatedQuestionsCount),
    [estimatedQuestionsCount, expectedStudents]
  );

  useEffect(() => {
    if (session) {
      bossStateRef.current = {
        archetype: session.bossArchetype,
        currentHp: session.bossCurrentHp,
        maxHp: session.bossMaxHp,
      };
    }
  }, [session]);

  const triggerBossHitAnimation = useCallback(
    (fx: ClassroomStudentAttackFxPayload) => {
      const now = performance.now();
      if (fx.isCorrect && fx.damageDealt > 0) {
        shakeUntilMsRef.current = now + (fx.isCrit ? 420 : 260);
        flashUntilMsRef.current = now + 150;
        if (fx.isCrit) {
          playCrit();
        } else {
          playHit();
        }
      }

      const label =
        fx.isCorrect && fx.damageDealt > 0
          ? `${fx.studentName} -${fx.damageDealt} HP${fx.isCrit ? ' CRIT!' : '!'}`
          : `${fx.studentName} MISS`;

      floatingFxRef.current = [
        ...floatingFxRef.current.slice(-16),
        {
          id: `${fx.studentId}_${fx.questionIndex}_${now}`,
          label,
          isCrit: fx.isCrit,
          isCorrect: fx.isCorrect,
          xRatio: 0.24 + ((fx.studentName.length * 17 + fx.damageDealt) % 52) / 100,
          bornAt: now,
        },
      ];

      setAttackLogs((prev) =>
        [
          {
            id: `${fx.studentId}_${fx.questionIndex}_${fx.timestamp}`,
            studentName: fx.studentName,
            knightClass: fx.knightClass,
            damageDealt: fx.damageDealt,
            isCrit: fx.isCrit,
            isCorrect: fx.isCorrect,
            questionIndex: fx.questionIndex,
            timestamp: fx.timestamp,
          },
          ...prev,
        ].slice(0, 18)
      );

      setSession((prev) => {
        if (!prev || prev.roomCode !== fx.roomCode) return prev;
        const nextHp = Math.min(prev.bossCurrentHp, fx.bossCurrentHp);
        const sameQ = fx.questionIndex === prev.currentQuestionIndex;
        return {
          ...prev,
          bossCurrentHp: nextHp,
          answeredCount: sameQ ? prev.answeredCount + 1 : prev.answeredCount,
        };
      });
    },
    []
  );

  // Kết nối Realtime Channel khi có roomCode
  useEffect(() => {
    if (!roomCode) return;
    const ch = createClassroomChannel(roomCode, {
      role: 'host',
      onPresenceChange: (students) => {
        setOnlineStudents(students);
      },
      onStudentAttackFx: (payload) => {
        triggerBossHitAnimation(payload);
      },
    });
    channelRef.current = ch;

    return () => {
      ch.destroy();
      channelRef.current = null;
    };
  }, [roomCode, triggerBossHitAnimation]);

  // Poll nhẹ trạng thái phòng khi đang lobby / active để đảm bảo đồng bộ kể cả khi khác thiết bị không có Supabase Realtime
  useEffect(() => {
    if (!roomCode || !session || session.status === 'finished') return;
    const timer = window.setInterval(() => {
      fetch(apiUrl(`/api/classroom/sessions/${encodeURIComponent(roomCode)}`))
        .then((r) => (r.ok ? r.json() : null))
        .then((data: ClassroomSessionPublic | null) => {
          if (!data || !data.roomCode) return;
          setSession(data);
        })
        .catch(() => {});
    }, 2500);

    return () => window.clearInterval(timer);
  }, [roomCode, session?.status]);

  // Đồng hồ đếm ngược cho câu hỏi đang mở
  useEffect(() => {
    if (!session || session.status !== 'active') return;
    const limitSec = session.settings.timeLimitSec || timeLimitSec || 20;

    const updateClock = () => {
      if (session.answerRevealed) {
        setTimeLeftSec(0);
        return;
      }
      const startedMs = session.questionStartedAt
        ? Date.parse(session.questionStartedAt)
        : Date.now();
      const elapsedSec = Math.max(0, (Date.now() - startedMs) / 1000);
      const remaining = Math.max(0, Math.ceil(limitSec - elapsedSec));
      setTimeLeftSec(remaining);
    };

    updateClock();
    const timer = window.setInterval(updateClock, 250);
    return () => window.clearInterval(timer);
  }, [
    session?.status,
    session?.currentQuestionIndex,
    session?.questionStartedAt,
    session?.answerRevealed,
    session?.settings.timeLimitSec,
    timeLimitSec,
  ]);

  // Canvas World Boss Arena loop khi ở màn hình Active
  useEffect(() => {
    if (!session || session.status !== 'active') return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    const render = (now: number) => {
      const w = canvas.width;
      const h = canvas.height;
      const timeSec = now / 1000;

      ctx.clearRect(0, 0, w, h);

      // Nền hầm ngục pixel
      const bgGrad = ctx.createLinearGradient(0, 0, 0, h);
      bgGrad.addColorStop(0, '#0d1220');
      bgGrad.addColorStop(0.7, '#182038');
      bgGrad.addColorStop(1, '#111626');
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, w, h);

      // Các cột đá cổ ngữ nền
      ctx.fillStyle = '#1e2946';
      for (const pxCol of [46, 138, w - 168, w - 76]) {
        ctx.fillRect(pxCol, 18, 26, h - 54);
        ctx.fillStyle = '#28365c';
        ctx.fillRect(pxCol + 4, 18, 6, h - 54);
        ctx.fillStyle = '#1e2946';
      }

      // Mặt sàn đá đấu trường
      ctx.fillStyle = '#13192b';
      ctx.fillRect(0, h - 42, w, 42);
      ctx.fillStyle = '#334155';
      ctx.fillRect(0, h - 42, w, 3);

      // Hạt lửa ma thuật bay lơ lửng
      for (let i = 0; i < 10; i += 1) {
        const ex = ((i * 73 + timeSec * 22) % (w - 20)) + 10;
        const ey = h - 48 - ((i * 37 + timeSec * 28) % (h - 70));
        ctx.fillStyle = i % 2 === 0 ? '#fbbf24' : '#38bdf8';
        ctx.fillRect(Math.round(ex), Math.round(ey), 3, 3);
      }

      // Hiệu ứng rung khi bị học viên tấn công
      const isShaking = now < shakeUntilMsRef.current;
      const shakeX = isShaking ? Math.sin(now * 0.09) * 8 : 0;
      const shakeY = isShaking ? Math.cos(now * 0.12) * 4 : 0;
      const isFlashing = now < flashUntilMsRef.current;
      const { archetype, currentHp } = bossStateRef.current;

      drawPixelBossOnCanvas(
        ctx,
        archetype,
        Math.round(w / 2 + shakeX),
        Math.round(h / 2 - 6 + shakeY),
        timeSec,
        isFlashing,
        currentHp <= 0
      );

      // Chữ sát thương bay gắn tên học viên
      const activeFx = floatingFxRef.current.filter(
        (item) => now - item.bornAt < 1750
      );
      floatingFxRef.current = activeFx;

      ctx.textAlign = 'center';
      for (const fx of activeFx) {
        const age = (now - fx.bornAt) / 1750;
        const alpha = age < 0.75 ? 1 : Math.max(0, 1 - (age - 0.75) / 0.25);
        const fxX = Math.round(w * fx.xRatio);
        const fxY = Math.round(h * 0.56 - age * 78);

        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.font = fx.isCrit
          ? 'bold 16px ui-monospace, SFMono-Regular, Menlo, monospace'
          : 'bold 14px ui-monospace, SFMono-Regular, Menlo, monospace';
        ctx.fillStyle = '#090d16';
        ctx.fillText(fx.label, fxX + 2, fxY + 2);
        ctx.fillStyle = !fx.isCorrect
          ? '#94a3b8'
          : fx.isCrit
            ? '#fde047'
            : '#fb7185';
        ctx.fillText(fx.label, fxX, fxY);
        ctx.restore();
      }

      rafId = window.requestAnimationFrame(render);
    };

    rafId = window.requestAnimationFrame(render);
    return () => window.cancelAnimationFrame(rafId);
  }, [session?.status]);

  // Tự tải báo cáo khi chuyển sang màn Finished
  const loadReport = useCallback(async (code: string) => {
    setLoadingReport(true);
    try {
      const res = await fetch(
        apiUrl(`/api/classroom/sessions/${encodeURIComponent(code)}/report`)
      );
      if (res.ok) {
        const data = (await res.json()) as ClassroomReport;
        setReport(data);
        if (data.bossDefeated) {
          playVictory();
        }
      }
    } catch {
      // ignore network error
    } finally {
      setLoadingReport(false);
    }
  }, []);

  useEffect(() => {
    if (roomCode && session?.status === 'finished') {
      void loadReport(roomCode);
    }
  }, [loadReport, roomCode, session?.status]);

  const handleCreateSession = async (e: React.FormEvent) => {
    e.preventDefault();
    playClick();
    setErrorMsg(null);

    if (sourceType === 'custom_text' && parsedCustomPreview.length === 0) {
      setErrorMsg(t('classroom.host.customHint'));
      return;
    }

    setCreating(true);
    try {
      const payload: Record<string, unknown> = {
        source: sourceType,
        expectedStudents,
        timeLimitSec,
        bossArchetype,
        uiLanguage: lang,
      };
      if (roomTitleInput.trim()) {
        payload.title = roomTitleInput.trim();
      }
      if (sourceType === 'preset') {
        payload.presetId = presetId;
      } else if (sourceType === 'custom_text') {
        payload.customText = customText;
      } else if (sourceType === 'shared_dungeon') {
        payload.sharedDungeonCode = sharedDungeonCode.trim().toUpperCase();
      } else if (sourceType === 'captured_words') {
        payload.capturedSyncCode = capturedSyncCode.trim().toUpperCase();
      }

      const res = await fetch(apiUrl('/api/classroom/sessions'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setErrorMsg(
          typeof data?.error === 'string'
            ? data.error
            : 'Không thể khởi tạo phòng đấu trường lúc này.'
        );
        return;
      }

      setRoomCode(String(data.roomCode));
      setHostToken(String(data.hostToken));
      setSession(data.session as ClassroomSessionPublic);
      setAttackLogs([]);
      setReport(null);
    } catch {
      setErrorMsg('Không thể kết nối máy chủ LexiQuest. Vui lòng thử lại.');
    } finally {
      setCreating(false);
    }
  };

  const handleHostStateAction = async (
    action: 'start' | 'reveal' | 'next' | 'finish'
  ) => {
    if (!roomCode || !hostToken || actionBusy) return;
    playClick();
    setActionBusy(true);
    setErrorMsg(null);
    try {
      const res = await fetch(
        apiUrl(`/api/classroom/sessions/${encodeURIComponent(roomCode)}/state`),
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ hostToken, action }),
        }
      );
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setErrorMsg(
          typeof data?.error === 'string'
            ? data.error
            : 'Không thể cập nhật trạng thái phòng.'
        );
        return;
      }

      const updated = data.session as ClassroomSessionPublic;
      setSession(updated);

      if (channelRef.current) {
        await channelRef.current.broadcast('host_state_update', {
          roomCode: updated.roomCode,
          status: updated.status,
          currentQuestionIndex: updated.currentQuestionIndex,
          answerRevealed: updated.answerRevealed,
          questionStartedAt: updated.questionStartedAt,
          bossCurrentHp: updated.bossCurrentHp,
          bossMaxHp: updated.bossMaxHp,
          updatedAt: Date.now(),
        });

        if (updated.status === 'finished') {
          await channelRef.current.broadcast('session_finished', {
            roomCode: updated.roomCode,
            bossDefeated: updated.bossCurrentHp <= 0,
            bossCurrentHp: updated.bossCurrentHp,
            bossMaxHp: updated.bossMaxHp,
            timestamp: Date.now(),
          });
        }
      }
    } catch {
      setErrorMsg('Lỗi mạng khi đồng bộ trạng thái phòng.');
    } finally {
      setActionBusy(false);
    }
  };

  const handleCopy = async (kind: 'code' | 'link') => {
    if (!roomCode) return;
    playClick();
    const text =
      kind === 'code'
        ? roomCode
        : `${window.location.origin}${window.location.pathname}?classroom=${roomCode}`;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKind(kind);
      window.setTimeout(() => setCopiedKind(null), 1800);
    } catch {
      // ignore clipboard errors
    }
  };

  const handleDownloadCsv = () => {
    if (!report) return;
    playClick();
    const csvContent = buildClassroomReportCsv(report);
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `lexiquest-classroom-${report.roomCode}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleResetToSetup = () => {
    playClick();
    channelRef.current?.destroy();
    channelRef.current = null;
    setRoomCode(null);
    setHostToken(null);
    setSession(null);
    setReport(null);
    setOnlineStudents([]);
    setAttackLogs([]);
    setErrorMsg(null);
  };

  // ==========================================================================
  // 1. MÀN SETUP PHÒNG HỌC
  // ==========================================================================
  if (!session || !roomCode) {
    return (
      <form
        onSubmit={handleCreateSession}
        data-testid="classroom-host-setup"
        className="space-y-5"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#2c3654] pb-3">
          <h3 className="font-pixel text-sm sm:text-base text-amber-300">
            {t('classroom.host.setupTitle')}
          </h3>
          <span className="px-2.5 py-1 text-xs font-mono-num font-bold bg-rose-950/70 border border-rose-400/70 text-rose-200">
            {t('classroom.host.estimatedHp', {
              hp: estimatedBossHp.toLocaleString(),
            })}
          </span>
        </div>

        {errorMsg && (
          <div
            role="alert"
            className="p-3 bg-rose-950/80 border border-rose-400 text-rose-200 text-xs sm:text-sm flex items-center gap-2"
          >
            <AlertTriangle className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>{errorMsg}</span>
          </div>
        )}

        <div>
          <label
            htmlFor="classroom-title-input"
            className="block text-xs font-bold text-slate-300 mb-1.5"
          >
            {t('classroom.host.roomTitleLabel')}
          </label>
          <input
            id="classroom-title-input"
            type="text"
            maxLength={120}
            value={roomTitleInput}
            onChange={(e) => setRoomTitleInput(e.target.value)}
            placeholder={t('classroom.host.roomTitlePlaceholder')}
            className="w-full px-3.5 py-2.5 bg-[#0f1320] border border-[#343e5c] focus:border-amber-400 text-sm text-white outline-none"
          />
        </div>

        {/* Nguồn bộ đề */}
        <div className="space-y-3">
          <span className="block text-xs font-bold text-slate-300">
            {t('classroom.host.sourceLabel')}
          </span>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {(
              [
                { id: 'preset', labelKey: 'classroom.host.sourcePreset' },
                { id: 'custom_text', labelKey: 'classroom.host.sourceCustom' },
                {
                  id: 'shared_dungeon',
                  labelKey: 'classroom.host.sourceShared',
                },
                {
                  id: 'captured_words',
                  labelKey: 'classroom.host.sourceCaptured',
                },
              ] as const
            ).map((tab) => {
              const active = sourceType === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  data-testid={`classroom-source-${tab.id}`}
                  onClick={() => {
                    playClick();
                    setSourceType(tab.id);
                  }}
                  className={`pixel-btn px-3 py-2.5 text-xs font-bold cursor-pointer transition-colors ${
                    active
                      ? 'bg-amber-500 text-[#121624] border-amber-300'
                      : 'bg-[#161c2e] border-[#343e5c] text-slate-200 hover:border-amber-400/60'
                  }`}
                >
                  {t(tab.labelKey)}
                </button>
              );
            })}
          </div>

          {sourceType === 'preset' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
              {(
                Object.keys(CLASSROOM_PRESET_DECKS) as ClassroomPresetId[]
              ).map((pid) => {
                const deck = CLASSROOM_PRESET_DECKS[pid];
                const selected = presetId === pid;
                return (
                  <button
                    key={pid}
                    type="button"
                    onClick={() => {
                      playClick();
                      setPresetId(pid);
                      setBossArchetype(deck.defaultBossArchetype);
                    }}
                    className={`p-3 text-left border-2 transition-colors cursor-pointer ${
                      selected
                        ? 'bg-[#1f2942] border-amber-400 text-white'
                        : 'bg-[#121624] border-[#2c3654] text-slate-300 hover:border-amber-400/50'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-xs sm:text-sm">
                        {lang === 'en' ? deck.labelEn : deck.labelVi}
                      </span>
                      <span className="px-2 py-0.5 text-[10px] font-mono-num font-bold bg-[#0d111c] border border-cyan-400/60 text-cyan-300 shrink-0">
                        {deck.cefr} · {deck.questions.length} Qs
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          )}

          {sourceType === 'custom_text' && (
            <div className="space-y-2 pt-1">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="text-slate-400">
                  {t('classroom.host.customHint')}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    playClick();
                    setCustomText(SAMPLE_CUSTOM_LINES);
                  }}
                  className="text-amber-300 hover:text-amber-200 font-bold underline cursor-pointer"
                >
                  {t('classroom.host.insertSampleBtn')}
                </button>
              </div>
              <textarea
                rows={5}
                data-testid="classroom-custom-textarea"
                value={customText}
                onChange={(e) => setCustomText(e.target.value)}
                className="w-full p-3 bg-[#0f1320] border border-[#343e5c] focus:border-amber-400 text-xs sm:text-sm font-mono text-slate-100 outline-none"
              />
              <div className="text-xs font-mono-num text-emerald-300 font-semibold">
                {t('classroom.host.parsedPreview', {
                  count: parsedCustomPreview.length,
                })}
              </div>
            </div>
          )}

          {sourceType === 'shared_dungeon' && (
            <div className="pt-1">
              <label className="block text-xs font-bold text-slate-300 mb-1.5">
                {t('classroom.host.sharedCodeLabel')}
              </label>
              <input
                type="text"
                maxLength={8}
                value={sharedDungeonCode}
                onChange={(e) =>
                  setSharedDungeonCode(e.target.value.toUpperCase())
                }
                placeholder="K7M9P2"
                className="w-full sm:w-64 px-3.5 py-2.5 bg-[#0f1320] border border-[#343e5c] focus:border-amber-400 font-mono-num uppercase tracking-widest text-sm text-white outline-none"
              />
            </div>
          )}

          {sourceType === 'captured_words' && (
            <div className="pt-1">
              <label className="block text-xs font-bold text-slate-300 mb-1.5">
                {t('classroom.host.capturedCodeLabel')}
              </label>
              <input
                type="text"
                maxLength={8}
                value={capturedSyncCode}
                onChange={(e) =>
                  setCapturedSyncCode(e.target.value.toUpperCase())
                }
                placeholder="K7M9P2"
                className="w-full sm:w-64 px-3.5 py-2.5 bg-[#0f1320] border border-[#343e5c] focus:border-amber-400 font-mono-num uppercase tracking-widest text-sm text-white outline-none"
              />
            </div>
          )}
        </div>

        {/* Sĩ số & Thời gian mỗi câu */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="space-y-2">
            <span className="block text-xs font-bold text-slate-300">
              {t('classroom.host.expectedStudentsLabel')}
            </span>
            <div className="grid grid-cols-4 gap-2">
              {EXPECTED_STUDENTS_OPTIONS.map((cnt) => (
                <button
                  key={cnt}
                  type="button"
                  onClick={() => {
                    playClick();
                    setExpectedStudents(cnt);
                  }}
                  className={`pixel-btn py-2 text-xs font-mono-num font-bold cursor-pointer ${
                    expectedStudents === cnt
                      ? 'bg-cyan-500 text-[#121624] border-cyan-300'
                      : 'bg-[#161c2e] border-[#343e5c] text-slate-200 hover:border-cyan-400/60'
                  }`}
                >
                  {cnt}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <span className="block text-xs font-bold text-slate-300">
              {t('classroom.host.timeLimitLabel')}
            </span>
            <div className="grid grid-cols-3 gap-2">
              {TIME_LIMIT_OPTIONS.map((sec) => (
                <button
                  key={sec}
                  type="button"
                  onClick={() => {
                    playClick();
                    setTimeLimitSec(sec);
                  }}
                  className={`pixel-btn py-2 text-xs font-mono-num font-bold cursor-pointer ${
                    timeLimitSec === sec
                      ? 'bg-emerald-500 text-[#121624] border-emerald-300'
                      : 'bg-[#161c2e] border-[#343e5c] text-slate-200 hover:border-emerald-400/60'
                  }`}
                >
                  {sec}s
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Chọn Boss */}
        <div className="space-y-2">
          <span className="block text-xs font-bold text-slate-300">
            {t('classroom.host.bossSelectLabel')}
          </span>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
            {CLASSROOM_BOSS_CATALOG.map((boss) => {
              const selected = bossArchetype === boss.archetype;
              return (
                <button
                  key={boss.archetype}
                  type="button"
                  onClick={() => {
                    playClick();
                    setBossArchetype(boss.archetype);
                  }}
                  className={`p-3 text-left border-2 transition-colors cursor-pointer ${
                    selected
                      ? 'bg-[#23192d] border-rose-400 text-white'
                      : 'bg-[#121624] border-[#2c3654] text-slate-300 hover:border-rose-400/50'
                  }`}
                >
                  <div className="font-bold text-xs sm:text-sm text-rose-200 truncate">
                    {lang === 'en' ? boss.nameEn : boss.nameVi}
                  </div>
                  <div className="text-[11px] text-slate-400 truncate mt-0.5">
                    {lang === 'en' ? boss.subtitleEn : boss.subtitleVi}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        <div className="pt-2 flex justify-end">
          <button
            type="submit"
            disabled={creating}
            data-testid="classroom-host-create-btn"
            className="pixel-btn w-full sm:w-auto px-6 py-3.5 bg-amber-500 hover:bg-amber-400 disabled:opacity-60 text-[#121624] font-bold text-sm sm:text-base cursor-pointer"
          >
            {creating
              ? t('classroom.host.creating')
              : t('classroom.host.createBtn')}
          </button>
        </div>
      </form>
    );
  }

  // ==========================================================================
  // 2. MÀN PHÒNG CHỜ (LOBBY — TỐI ƯU MÁY CHIẾU 1280x720+)
  // ==========================================================================
  if (session.status === 'lobby') {
    return (
      <div data-testid="classroom-host-lobby" className="space-y-6">
        <div className="pixel-panel p-5 sm:p-7 bg-gradient-to-r from-[#12182b] via-[#1b233d] to-[#12182b] border-2 border-amber-400 text-center space-y-4">
          <div className="text-xs sm:text-sm font-pixel text-amber-300 tracking-wider">
            {t('classroom.host.lobbyPinLabel')}
          </div>
          <div
            data-testid="classroom-host-pin"
            className="font-pixel text-4xl sm:text-6xl lg:text-7xl text-white tracking-widest select-all py-2"
          >
            {formatClassroomCodeDisplay(roomCode)}
          </div>
          <p className="text-xs sm:text-sm text-slate-300 max-w-2xl mx-auto">
            {t('classroom.host.joinGuide')}
          </p>

          <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
            <button
              type="button"
              onClick={() => void handleCopy('code')}
              className="pixel-btn inline-flex items-center gap-2 px-4 py-2.5 bg-[#161e33] hover:bg-[#222d4a] border-amber-400/70 text-amber-200 text-xs sm:text-sm font-bold cursor-pointer"
            >
              {copiedKind === 'code' ? (
                <Check className="w-4 h-4 text-emerald-400" aria-hidden="true" />
              ) : (
                <Copy className="w-4 h-4" aria-hidden="true" />
              )}
              <span>
                {copiedKind === 'code'
                  ? t('classroom.host.copied')
                  : t('classroom.host.copyCode')}
              </span>
            </button>

            <button
              type="button"
              onClick={() => void handleCopy('link')}
              className="pixel-btn inline-flex items-center gap-2 px-4 py-2.5 bg-[#161e33] hover:bg-[#222d4a] border-cyan-400/70 text-cyan-200 text-xs sm:text-sm font-bold cursor-pointer"
            >
              {copiedKind === 'link' ? (
                <Check className="w-4 h-4 text-emerald-400" aria-hidden="true" />
              ) : (
                <Link2 className="w-4 h-4" aria-hidden="true" />
              )}
              <span>
                {copiedKind === 'link'
                  ? t('classroom.host.copied')
                  : t('classroom.host.copyLink')}
              </span>
            </button>
          </div>
        </div>

        {/* Thông tin Boss & Danh sách Hiệp Sĩ đã tham gia */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
          <div className="lg:col-span-4 pixel-panel p-4 bg-[#14192b] border border-rose-400/60 flex flex-col justify-between gap-4">
            <div className="space-y-2">
              <span className="inline-flex items-center gap-1.5 px-2 py-0.5 text-[11px] font-mono-num font-bold bg-rose-950/80 border border-rose-400/70 text-rose-200">
                <Flame className="w-3.5 h-3.5" aria-hidden="true" />
                <span>WORLD BOSS</span>
              </span>
              <h4 className="font-pixel text-base sm:text-lg text-rose-300">
                {session.bossName}
              </h4>
              <p className="text-xs text-slate-300">{session.title}</p>
            </div>

            <div className="space-y-2 text-xs font-mono-num border-t border-[#2c3654] pt-3">
              <div className="flex justify-between">
                <span className="text-slate-400">Boss Max HP:</span>
                <span className="text-rose-300 font-bold">
                  {session.bossMaxHp.toLocaleString()} HP
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Questions:</span>
                <span className="text-amber-300 font-bold">
                  {session.totalQuestions}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Timer:</span>
                <span className="text-cyan-300 font-bold">
                  {session.settings.timeLimitSec}s / Q
                </span>
              </div>
            </div>
          </div>

          <div className="lg:col-span-8 pixel-panel p-4 bg-[#14192b] border border-[#343e5c] flex flex-col justify-between gap-4">
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h4 className="font-pixel text-xs sm:text-sm text-cyan-300 flex items-center gap-2">
                  <Users className="w-4 h-4" aria-hidden="true" />
                  <span>
                    {t('classroom.host.knightsJoined', {
                      count: onlineStudents.length,
                    })}
                  </span>
                </h4>
              </div>

              {onlineStudents.length === 0 ? (
                <div className="py-10 text-center text-xs sm:text-sm text-slate-400 border border-dashed border-[#2c3654]">
                  {t('classroom.host.waitingKnights')}
                </div>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2.5 max-h-56 overflow-y-auto pr-1">
                  {onlineStudents.map((stu) => {
                    const badge = getKnightClassBadge(stu.knightClass, lang);
                    return (
                      <div
                        key={stu.studentId}
                        data-testid={`lobby-knight-${stu.studentId}`}
                        className="px-3 py-2 bg-[#0f1320] border border-[#343e5c] flex items-center justify-between gap-2"
                      >
                        <span className="text-xs sm:text-sm font-bold text-white truncate">
                          {stu.studentName}
                        </span>
                        <span
                          className={`px-1.5 py-0.5 text-[10px] font-mono-num font-bold border shrink-0 ${badge.colorClass}`}
                        >
                          {badge.tag}
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#2c3654] pt-3">
              <button
                type="button"
                onClick={handleResetToSetup}
                className="px-3 py-2 text-xs text-slate-400 hover:text-white cursor-pointer"
              >
                ← {t('classroom.host.setupTitle')}
              </button>

              <button
                type="button"
                disabled={actionBusy}
                data-testid="classroom-host-start-btn"
                onClick={() => void handleHostStateAction('start')}
                className="pixel-btn inline-flex items-center gap-2 px-6 py-3 bg-emerald-500 hover:bg-emerald-400 disabled:opacity-60 text-[#121624] font-bold text-sm sm:text-base cursor-pointer"
              >
                <Play className="w-4 h-4" aria-hidden="true" />
                <span>
                  {t('classroom.host.startBattleBtn', {
                    count: session.totalQuestions,
                  })}
                </span>
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // ==========================================================================
  // 3. MÀN CHIẾN TRƯỜNG THỜI GIAN THỰC (ACTIVE — PROJECTOR ARENA)
  // ==========================================================================
  if (session.status === 'active') {
    const bossHpPercent = Math.max(
      0,
      Math.min(100, Math.round((session.bossCurrentHp / session.bossMaxHp) * 100))
    );
    const q = session.currentQuestion;
    const expectedDenominator = Math.max(
      onlineStudents.length,
      session.participantCount,
      session.settings.expectedStudents
    );

    return (
      <div data-testid="classroom-host-active" className="space-y-4">
        {/* Top Bar: Room PIN + Boss HP Bar */}
        <div className="pixel-panel p-3.5 sm:p-4 bg-[#141a2d] border-2 border-rose-500/80 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <span className="px-2.5 py-1 bg-amber-500 text-[#121624] font-pixel text-xs font-bold">
                PIN: {formatClassroomCodeDisplay(roomCode)}
              </span>
              <h3 className="font-pixel text-sm sm:text-lg text-rose-300">
                {session.bossName}
              </h3>
            </div>
            <div className="font-mono-num text-sm sm:text-base font-bold text-white">
              {session.bossCurrentHp.toLocaleString()} /{' '}
              {session.bossMaxHp.toLocaleString()} HP ({bossHpPercent}%)
            </div>
          </div>

          <div className="w-full h-5 bg-[#0b0e18] border-2 border-[#343e5c] overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-rose-600 via-rose-500 to-amber-400 transition-all duration-300"
              style={{ width: `${bossHpPercent}%` }}
            />
          </div>
        </div>

        {/* World Boss Canvas + Live Attack Log */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className="lg:col-span-8 pixel-panel bg-[#0d1220] border border-[#343e5c] overflow-hidden">
            <canvas
              ref={canvasRef}
              width={640}
              height={210}
              data-testid="classroom-boss-canvas"
              aria-label={session.bossName}
              className="w-full h-[180px] sm:h-[210px] block object-cover"
            />
          </div>

          <div className="lg:col-span-4 pixel-panel p-3.5 bg-[#131829] border border-[#343e5c] flex flex-col max-h-[210px]">
            <div className="text-xs font-pixel text-amber-300 pb-2 border-b border-[#2c3654] flex items-center gap-1.5">
              <Swords className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{t('classroom.host.attackLogTitle')}</span>
            </div>
            <div className="flex-1 overflow-y-auto space-y-1.5 pt-2 pr-1 text-xs font-mono-num">
              {attackLogs.length === 0 ? (
                <p className="text-slate-400 italic py-4 text-center">
                  {t('classroom.host.attackLogEmpty')}
                </p>
              ) : (
                attackLogs.map((log) => (
                  <div
                    key={log.id}
                    className={`px-2.5 py-1.5 border flex items-center justify-between gap-2 ${
                      log.isCorrect
                        ? log.isCrit
                          ? 'bg-amber-950/50 border-amber-400/70 text-amber-200'
                          : 'bg-rose-950/40 border-rose-400/50 text-rose-200'
                        : 'bg-[#0f1320] border-[#2c3654] text-slate-400'
                    }`}
                  >
                    <span className="font-bold truncate">{log.studentName}</span>
                    <span className="shrink-0 font-bold">
                      {log.isCorrect
                        ? `-${log.damageDealt} HP!${log.isCrit ? ' CRIT' : ''}`
                        : '0 HP'}
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>

        {/* Question Projector Panel */}
        {q && (
          <div className="pixel-panel p-4 sm:p-6 bg-[#151c30] border-2 border-cyan-400/80 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <span className="px-3 py-1 bg-cyan-500 text-[#121624] font-pixel text-xs font-bold">
                  {t('classroom.host.questionCounter', {
                    current: session.currentQuestionIndex + 1,
                    total: session.totalQuestions,
                  })}
                </span>
                <span className="px-2.5 py-1 bg-[#0f1320] border border-[#343e5c] text-xs font-mono-num text-slate-200 font-bold">
                  {t('classroom.host.answeredCounter', {
                    answered: session.answeredCount,
                    expected: expectedDenominator,
                  })}
                </span>
              </div>

              <div
                className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 border-2 font-mono-num text-sm sm:text-base font-bold ${
                  timeLeftSec <= 5 && !session.answerRevealed
                    ? 'bg-rose-950 border-rose-400 text-rose-200 animate-pulse'
                    : 'bg-[#0f1320] border-amber-400 text-amber-300'
                }`}
              >
                <Clock className="w-4 h-4" aria-hidden="true" />
                <span>
                  {timeLeftSec > 0
                    ? t('classroom.host.timeLeft', { sec: timeLeftSec })
                    : t('classroom.host.timeUp')}
                </span>
              </div>
            </div>

            <p
              data-testid="classroom-host-prompt"
              className="text-base sm:text-xl lg:text-2xl font-bold text-white leading-snug"
            >
              {q.prompt}
            </p>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {q.options.map((opt, idx) => {
                const style = OPTION_BADGE_STYLES[idx] ?? OPTION_BADGE_STYLES[0];
                const isRevealed = session.answerRevealed;
                const isCorrectOpt =
                  isRevealed && typeof q.correctIndex === 'number'
                    ? idx === q.correctIndex
                    : false;

                return (
                  <div
                    key={`${q.id}_opt_${idx}`}
                    className={`p-3.5 sm:p-4 border-2 flex items-center gap-3 transition-all ${
                      isRevealed
                        ? isCorrectOpt
                          ? 'bg-emerald-950/80 border-emerald-400 text-white shadow-[0_0_18px_rgba(16,185,129,0.3)]'
                          : 'bg-[#0f1320]/70 border-[#28324e] text-slate-400 opacity-70'
                        : `${style.bg} ${style.border} text-white`
                    }`}
                  >
                    <span
                      className={`w-8 h-8 flex items-center justify-center font-pixel text-xs font-bold shrink-0 ${
                        isRevealed && isCorrectOpt
                          ? 'bg-emerald-400 text-[#121624]'
                          : style.badge
                      }`}
                    >
                      {style.letter}
                    </span>
                    <span className="text-sm sm:text-lg font-semibold flex-1 break-words">
                      {opt}
                    </span>
                    {isRevealed && isCorrectOpt && (
                      <CheckCircle2
                        className="w-6 h-6 text-emerald-400 shrink-0"
                        aria-hidden="true"
                      />
                    )}
                  </div>
                );
              })}
            </div>

            {session.answerRevealed && q.explanation && (
              <div className="p-3 bg-emerald-950/50 border border-emerald-400/70 text-emerald-100 text-xs sm:text-sm">
                <strong className="text-emerald-300">💡 </strong>
                {q.explanation}
              </div>
            )}

            {/* Host Control Buttons */}
            <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[#2c3654]">
              <div className="flex flex-wrap items-center gap-2.5">
                {!session.answerRevealed ? (
                  <button
                    type="button"
                    disabled={actionBusy}
                    data-testid="classroom-host-reveal-btn"
                    onClick={() => void handleHostStateAction('reveal')}
                    className="pixel-btn inline-flex items-center gap-2 px-4 py-2.5 bg-amber-500 hover:bg-amber-400 text-[#121624] font-bold text-xs sm:text-sm cursor-pointer"
                  >
                    <Eye className="w-4 h-4" aria-hidden="true" />
                    <span>{t('classroom.host.revealBtn')}</span>
                  </button>
                ) : (
                  <span className="px-3 py-2 bg-emerald-950/70 border border-emerald-400/70 text-emerald-300 text-xs font-bold">
                    {t('classroom.host.revealedBadge')}
                  </span>
                )}

                {session.currentQuestionIndex + 1 < session.totalQuestions && (
                  <button
                    type="button"
                    disabled={actionBusy}
                    data-testid="classroom-host-next-btn"
                    onClick={() => void handleHostStateAction('next')}
                    className="pixel-btn inline-flex items-center gap-2 px-4 py-2.5 bg-cyan-500 hover:bg-cyan-400 text-[#121624] font-bold text-xs sm:text-sm cursor-pointer"
                  >
                    <SkipForward className="w-4 h-4" aria-hidden="true" />
                    <span>{t('classroom.host.nextBtn')}</span>
                  </button>
                )}
              </div>

              <button
                type="button"
                disabled={actionBusy}
                data-testid="classroom-host-finish-btn"
                onClick={() => void handleHostStateAction('finish')}
                className="pixel-btn inline-flex items-center gap-2 px-4 py-2.5 bg-rose-500 hover:bg-rose-400 text-white font-bold text-xs sm:text-sm cursor-pointer"
              >
                <Trophy className="w-4 h-4" aria-hidden="true" />
                <span>{t('classroom.host.finishBtn')}</span>
              </button>
            </div>
          </div>
        )}
      </div>
    );
  }

  // ==========================================================================
  // 4. MÀN BÁO CÁO TỔNG KẾT & XUẤT CSV (FINISHED)
  // ==========================================================================
  const activeReport = report;

  return (
    <div data-testid="classroom-host-report" className="space-y-6">
      <div
        className={`pixel-panel p-5 text-center border-2 ${
          (activeReport?.bossDefeated ?? session.bossCurrentHp <= 0)
            ? 'bg-gradient-to-r from-emerald-950/85 via-[#182c2b] to-amber-950/75 border-amber-400'
            : 'bg-gradient-to-r from-[#1a1830] via-[#241b35] to-[#1a1830] border-sky-400'
        }`}
      >
        <div className="font-pixel text-sm sm:text-xl text-amber-300">
          {(activeReport?.bossDefeated ?? session.bossCurrentHp <= 0)
            ? t('classroom.report.victoryBanner')
            : t('classroom.report.survivedBanner')}
        </div>
        <div className="text-xs sm:text-sm text-slate-300 mt-1.5">
          {session.title} · {session.bossName} (PIN:{' '}
          {formatClassroomCodeDisplay(roomCode)})
        </div>
      </div>

      {loadingReport && !activeReport ? (
        <div className="py-12 text-center text-sm text-slate-300 flex items-center justify-center gap-2">
          <RefreshCw className="w-4 h-4 animate-spin" aria-hidden="true" />
          <span>Loading report...</span>
        </div>
      ) : (
        activeReport && (
          <>
            {/* 3 Thẻ KPI Tổng Quan */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
              <div className="pixel-panel p-4 bg-[#141a2e] border border-emerald-400/70">
                <div className="text-xs text-slate-400">
                  {t('classroom.report.kpiAccuracy')}
                </div>
                <div className="font-pixel text-2xl text-emerald-300 mt-1">
                  {activeReport.classAccuracy}%
                </div>
              </div>

              <div className="pixel-panel p-4 bg-[#141a2e] border border-rose-400/70">
                <div className="text-xs text-slate-400">
                  {t('classroom.report.kpiTotalDamage')}
                </div>
                <div className="font-pixel text-2xl text-rose-300 mt-1">
                  {activeReport.totalDamage.toLocaleString()} HP
                </div>
              </div>

              <div className="pixel-panel p-4 bg-[#141a2e] border border-cyan-400/70">
                <div className="text-xs text-slate-400">
                  {t('classroom.report.kpiParticipants')}
                </div>
                <div className="font-pixel text-2xl text-cyan-300 mt-1">
                  {activeReport.participantCount}
                </div>
              </div>
            </div>

            {/* Bục Top 3 MVP */}
            {activeReport.leaderboard.length > 0 && (
              <div className="space-y-3">
                <h4 className="font-pixel text-xs sm:text-sm text-amber-300 flex items-center gap-2">
                  <Crown className="w-4 h-4" aria-hidden="true" />
                  <span>{t('classroom.report.mvpTitle')}</span>
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {activeReport.leaderboard.slice(0, 3).map((mvp) => {
                    const clsBadge = getKnightClassBadge(mvp.knightClass, lang);
                    const medalStyle =
                      mvp.rank === 1
                        ? 'border-amber-400 bg-amber-950/35 text-amber-300'
                        : mvp.rank === 2
                          ? 'border-slate-300 bg-slate-800/45 text-slate-200'
                          : 'border-orange-400 bg-orange-950/35 text-orange-300';

                    return (
                      <div
                        key={mvp.studentId}
                        className={`pixel-panel p-4 border-2 ${medalStyle} space-y-2`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-pixel text-sm">
                            #{mvp.rank} MVP
                          </span>
                          <span
                            className={`px-2 py-0.5 text-[10px] font-mono-num font-bold border ${clsBadge.colorClass}`}
                          >
                            {clsBadge.label}
                          </span>
                        </div>
                        <div className="text-base font-bold text-white truncate">
                          {mvp.studentName}
                        </div>
                        <div className="text-xs font-mono-num text-slate-300 flex justify-between">
                          <span>{mvp.totalDamage.toLocaleString()} DMG</span>
                          <span>
                            {mvp.correctCount}/{mvp.answeredCount} ({mvp.accuracy}%)
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Top 5 Câu Cả Lớp Sai Nhiều Nhất & Bảng Xếp Hạng Đầy Đủ */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
              <div className="lg:col-span-6 pixel-panel p-4 bg-[#14192b] border border-rose-400/60 space-y-3">
                <h4 className="font-pixel text-xs sm:text-sm text-rose-300 flex items-center gap-2">
                  <Sparkles className="w-4 h-4" aria-hidden="true" />
                  <span>{t('classroom.report.missedTitle')}</span>
                </h4>

                {activeReport.topMissedQuestions.length === 0 ? (
                  <p className="text-xs sm:text-sm text-emerald-300 py-4">
                    {t('classroom.report.missedEmpty')}
                  </p>
                ) : (
                  <div className="space-y-2.5 max-h-72 overflow-y-auto pr-1">
                    {activeReport.topMissedQuestions.slice(0, 5).map((mq) => (
                      <div
                        key={`missed_${mq.questionIndex}`}
                        className="p-3 bg-[#0f1320] border border-[#2c3654] space-y-1.5"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-mono-num font-bold text-amber-300">
                            Q{mq.questionIndex + 1}
                          </span>
                          <span className="px-2 py-0.5 text-[11px] font-mono-num font-bold bg-rose-950 border border-rose-400/70 text-rose-200">
                            {t('classroom.report.wrongRateBadge', {
                              rate: mq.wrongRate,
                              wrong: mq.wrongCount,
                              total: mq.totalAttempts,
                            })}
                          </span>
                        </div>
                        <p className="text-xs sm:text-sm text-white font-semibold">
                          {mq.prompt}
                        </p>
                        <div className="text-xs text-emerald-300">
                          <strong>
                            {t('classroom.host.correctAnswerLabel')}{' '}
                          </strong>
                          <span>{mq.correctOption}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="lg:col-span-6 pixel-panel p-4 bg-[#14192b] border border-[#343e5c] space-y-3">
                <h4 className="font-pixel text-xs sm:text-sm text-cyan-300 flex items-center gap-2">
                  <Award className="w-4 h-4" aria-hidden="true" />
                  <span>{t('classroom.report.leaderboardTitle')}</span>
                </h4>

                {activeReport.leaderboard.length === 0 ? (
                  <p className="text-xs sm:text-sm text-slate-400 py-4">
                    {t('classroom.report.leaderboardEmpty')}
                  </p>
                ) : (
                  <div className="max-h-72 overflow-y-auto">
                    <table className="w-full text-left text-xs font-mono-num">
                      <thead className="text-slate-400 border-b border-[#2c3654]">
                        <tr>
                          <th className="py-1.5 pr-2">
                            {t('classroom.report.colRank')}
                          </th>
                          <th className="py-1.5 pr-2">
                            {t('classroom.report.colStudent')}
                          </th>
                          <th className="py-1.5 pr-2 text-right">
                            {t('classroom.report.colDamage')}
                          </th>
                          <th className="py-1.5 pr-2 text-right">
                            {t('classroom.report.colAccuracy')}
                          </th>
                          <th className="py-1.5 text-right">
                            {t('classroom.report.colSpeed')}
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#1f2740]">
                        {activeReport.leaderboard.map((row) => (
                          <tr key={row.studentId} className="text-slate-200">
                            <td className="py-2 pr-2 font-bold text-amber-300">
                              #{row.rank}
                            </td>
                            <td className="py-2 pr-2 font-sans font-semibold truncate max-w-[140px]">
                              {row.studentName}
                            </td>
                            <td className="py-2 pr-2 text-right text-rose-300 font-bold">
                              {row.totalDamage}
                            </td>
                            <td className="py-2 pr-2 text-right text-emerald-300">
                              {row.correctCount}/{row.answeredCount}
                            </td>
                            <td className="py-2 text-right text-slate-400">
                              {(row.avgResponseMs / 1000).toFixed(1)}s
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>

            {/* Action Footer: Xuất CSV & Tạo Phòng Mới */}
            <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[#2c3654]">
              <button
                type="button"
                onClick={handleResetToSetup}
                className="pixel-btn inline-flex items-center gap-2 px-4 py-2.5 bg-[#1b233a] hover:bg-[#263152] border-[#43507a] text-slate-200 text-xs sm:text-sm font-bold cursor-pointer"
              >
                <Shield className="w-4 h-4" aria-hidden="true" />
                <span>{t('classroom.report.newRoomBtn')}</span>
              </button>

              <button
                type="button"
                data-testid="classroom-export-csv-btn"
                onClick={handleDownloadCsv}
                className="pixel-btn inline-flex items-center gap-2 px-5 py-3 bg-emerald-500 hover:bg-emerald-400 text-[#121624] font-bold text-xs sm:text-sm cursor-pointer"
              >
                <Download className="w-4 h-4" aria-hidden="true" />
                <span>{t('classroom.report.exportCsvBtn')}</span>
              </button>
            </div>
          </>
        )
      )}
    </div>
  );
};
