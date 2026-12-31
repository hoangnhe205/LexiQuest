import type { RealtimeChannel } from '@supabase/supabase-js';
import { getSupabaseRealtimeClient } from '../lib/supabaseRealtime';
import {
  normalizeClassroomCode,
  type ClassroomKnightClass,
  type ClassroomSessionStatus,
} from './classroomEngine';

export type ClassroomRole = 'host' | 'student';

export type ClassroomBroadcastEvent =
  | 'host_state_update'
  | 'student_attack_fx'
  | 'session_finished';

export interface ClassroomOnlineStudent {
  studentId: string;
  studentName: string;
  knightClass: ClassroomKnightClass;
  joinedAt: number;
}

export interface ClassroomHostStateUpdatePayload {
  roomCode: string;
  status: ClassroomSessionStatus;
  currentQuestionIndex: number;
  answerRevealed: boolean;
  questionStartedAt: string | null;
  bossCurrentHp?: number;
  bossMaxHp?: number;
  updatedAt: number;
}

export interface ClassroomStudentAttackFxPayload {
  roomCode: string;
  studentId: string;
  studentName: string;
  knightClass: ClassroomKnightClass;
  questionIndex: number;
  isCorrect: boolean;
  damageDealt: number;
  isCrit: boolean;
  bossCurrentHp: number;
  bossMaxHp: number;
  streak: number;
  timestamp: number;
}

export interface ClassroomSessionFinishedPayload {
  roomCode: string;
  bossDefeated: boolean;
  bossCurrentHp: number;
  bossMaxHp: number;
  timestamp: number;
}

export interface ClassroomEventPayloadMap {
  host_state_update: ClassroomHostStateUpdatePayload;
  student_attack_fx: ClassroomStudentAttackFxPayload;
  session_finished: ClassroomSessionFinishedPayload;
}

export interface ClassroomChannelOptions {
  role: ClassroomRole;
  studentId?: string;
  studentName?: string;
  knightClass?: ClassroomKnightClass;
  onPresenceChange?: (students: ClassroomOnlineStudent[]) => void;
  onHostStateUpdate?: (payload: ClassroomHostStateUpdatePayload) => void;
  onStudentAttackFx?: (payload: ClassroomStudentAttackFxPayload) => void;
  onSessionFinished?: (payload: ClassroomSessionFinishedPayload) => void;
  onStatusChange?: (status: 'connecting' | 'connected' | 'closed') => void;
}

export interface ClassroomRealtimeChannel {
  roomCode: string;
  hasSupabaseRealtime: boolean;
  broadcast: <K extends ClassroomBroadcastEvent>(
    event: K,
    payload: ClassroomEventPayloadMap[K]
  ) => Promise<void>;
  on: <K extends ClassroomBroadcastEvent>(
    event: K,
    listener: (payload: ClassroomEventPayloadMap[K]) => void
  ) => () => void;
  onPresence: (
    listener: (students: ClassroomOnlineStudent[]) => void
  ) => () => void;
  updateStudentProfile: (profile: {
    studentName: string;
    knightClass: ClassroomKnightClass;
  }) => Promise<void>;
  getOnlineStudents: () => ClassroomOnlineStudent[];
  destroy: () => void;
}

type InternalLocalEvent =
  | ClassroomBroadcastEvent
  | 'local_presence_join'
  | 'local_presence_query'
  | 'local_presence_leave';

interface WireEnvelope {
  msgId: string;
  senderInstanceId: string;
  event: InternalLocalEvent;
  payload: unknown;
}

const PUBLIC_BROADCAST_EVENTS: readonly ClassroomBroadcastEvent[] = [
  'host_state_update',
  'student_attack_fx',
  'session_finished',
];

function createInstanceId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `cls_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 9)}`;
}

function sanitizeKnightClass(raw: unknown): ClassroomKnightClass {
  return raw === 'arcanist' || raw === 'scholar' ? raw : 'duelist';
}

/**
 * Tạo kênh giao tiếp thời gian thực lai cho Đấu Trường Lớp Học:
 * - Nếu có `VITE_SUPABASE_URL` & `VITE_SUPABASE_ANON_KEY`: kết nối Supabase Realtime (`classroom:${roomCode}`)
 *   với cả `presence` (theo dõi học viên online) và `broadcast` (`host_state_update`, `student_attack_fx`, `session_finished`).
 * - Luôn chạy song song `BroadcastChannel('lexiquest-classroom-' + roomCode)` để test nhiều tab cục bộ
 *   hoặc bản tĩnh không có Supabase vẫn đồng bộ phòng chờ, chữ sát thương bay & thanh máu Boss tức thì.
 */
export function createClassroomChannel(
  roomCode: string,
  options: ClassroomChannelOptions
): ClassroomRealtimeChannel {
  const cleanCode = normalizeClassroomCode(roomCode);
  const instanceId = createInstanceId();
  let destroyed = false;

  let currentStudentName = options.studentName?.trim() || 'Hiệp Sĩ';
  let currentKnightClass: ClassroomKnightClass = sanitizeKnightClass(
    options.knightClass
  );
  const localStudentId =
    options.role === 'student'
      ? options.studentId?.trim() || `stu_${instanceId.slice(0, 8)}`
      : `host_${instanceId.slice(0, 8)}`;

  const listeners: {
    [K in ClassroomBroadcastEvent]: Set<
      (payload: ClassroomEventPayloadMap[K]) => void
    >;
  } = {
    host_state_update: new Set(),
    student_attack_fx: new Set(),
    session_finished: new Set(),
  };

  if (options.onHostStateUpdate) {
    listeners.host_state_update.add(options.onHostStateUpdate);
  }
  if (options.onStudentAttackFx) {
    listeners.student_attack_fx.add(options.onStudentAttackFx);
  }
  if (options.onSessionFinished) {
    listeners.session_finished.add(options.onSessionFinished);
  }

  const presenceListeners = new Set<
    (students: ClassroomOnlineStudent[]) => void
  >();
  if (options.onPresenceChange) {
    presenceListeners.add(options.onPresenceChange);
  }

  // Khử trùng lặp thông điệp khi chạy song song Supabase Realtime + BroadcastChannel
  const seenMsgIds = new Set<string>();
  const seenMsgOrder: string[] = [];
  const markMessageSeen = (msgId: string): boolean => {
    if (!msgId || seenMsgIds.has(msgId)) return false;
    seenMsgIds.add(msgId);
    seenMsgOrder.push(msgId);
    while (seenMsgOrder.length > 160) {
      const oldest = seenMsgOrder.shift();
      if (oldest) seenMsgIds.delete(oldest);
    }
    return true;
  };

  const supabasePresenceMap = new Map<string, ClassroomOnlineStudent>();
  const localBcPresenceMap = new Map<string, ClassroomOnlineStudent>();

  if (options.role === 'student') {
    localBcPresenceMap.set(localStudentId, {
      studentId: localStudentId,
      studentName: currentStudentName,
      knightClass: currentKnightClass,
      joinedAt: Date.now(),
    });
  }

  const computeMergedStudents = (): ClassroomOnlineStudent[] => {
    const merged = new Map<string, ClassroomOnlineStudent>();
    for (const [sid, info] of localBcPresenceMap.entries()) {
      merged.set(sid, info);
    }
    for (const [sid, info] of supabasePresenceMap.entries()) {
      merged.set(sid, info);
    }
    return Array.from(merged.values()).sort((a, b) => a.joinedAt - b.joinedAt);
  };

  const notifyPresence = () => {
    if (destroyed) return;
    const list = computeMergedStudents();
    for (const fn of presenceListeners) {
      fn(list);
    }
  };

  const dispatchPublicEvent = <K extends ClassroomBroadcastEvent>(
    event: K,
    payload: ClassroomEventPayloadMap[K]
  ) => {
    if (destroyed) return;
    for (const fn of listeners[event]) {
      fn(payload);
    }
  };

  // 1. BroadcastChannel song song / fallback cục bộ
  const bcName = `lexiquest-classroom-${cleanCode}`;
  const bc =
    typeof BroadcastChannel !== 'undefined'
      ? new BroadcastChannel(bcName)
      : null;

  const postLocalBc = (event: InternalLocalEvent, payload: unknown, msgId?: string) => {
    if (destroyed || !bc) return;
    const envelope: WireEnvelope = {
      msgId: msgId ?? createInstanceId(),
      senderInstanceId: instanceId,
      event,
      payload,
    };
    try {
      bc.postMessage(envelope);
    } catch {
      // Ignore closed BroadcastChannel errors
    }
  };

  if (bc) {
    bc.onmessage = (evt: MessageEvent) => {
      if (destroyed) return;
      const env = evt.data as WireEnvelope | undefined;
      if (!env || typeof env !== 'object' || env.senderInstanceId === instanceId) {
        return;
      }

      if (env.event === 'local_presence_join') {
        const raw = env.payload as Partial<ClassroomOnlineStudent> | undefined;
        if (raw && typeof raw.studentId === 'string' && raw.studentId.trim()) {
          localBcPresenceMap.set(raw.studentId.trim(), {
            studentId: raw.studentId.trim(),
            studentName:
              typeof raw.studentName === 'string' && raw.studentName.trim()
                ? raw.studentName.trim()
                : 'Hiệp Sĩ',
            knightClass: sanitizeKnightClass(raw.knightClass),
            joinedAt:
              typeof raw.joinedAt === 'number' ? raw.joinedAt : Date.now(),
          });
          notifyPresence();
        }
        return;
      }

      if (env.event === 'local_presence_query') {
        if (options.role === 'student') {
          postLocalBc('local_presence_join', {
            studentId: localStudentId,
            studentName: currentStudentName,
            knightClass: currentKnightClass,
            joinedAt:
              localBcPresenceMap.get(localStudentId)?.joinedAt ?? Date.now(),
          });
        }
        return;
      }

      if (env.event === 'local_presence_leave') {
        const raw = env.payload as { studentId?: string } | undefined;
        if (raw?.studentId && localBcPresenceMap.delete(raw.studentId)) {
          notifyPresence();
        }
        return;
      }

      if (
        (PUBLIC_BROADCAST_EVENTS as readonly string[]).includes(env.event) &&
        markMessageSeen(env.msgId)
      ) {
        const pubEvt = env.event as ClassroomBroadcastEvent;
        dispatchPublicEvent(
          pubEvt,
          env.payload as ClassroomEventPayloadMap[typeof pubEvt]
        );
      }
    };
  }

  // Đồng bộ presence cục bộ ngay khi mở kênh
  if (options.role === 'student') {
    postLocalBc('local_presence_join', {
      studentId: localStudentId,
      studentName: currentStudentName,
      knightClass: currentKnightClass,
      joinedAt: Date.now(),
    });
  } else {
    postLocalBc('local_presence_query', { roomCode: cleanCode });
  }

  // 2. Supabase Realtime (nếu có cấu hình VITE_SUPABASE_URL & VITE_SUPABASE_ANON_KEY)
  const supabase = getSupabaseRealtimeClient();
  let supaChannel: RealtimeChannel | null = null;
  let supaSubscribed = false;

  options.onStatusChange?.('connecting');

  if (supabase) {
    supaChannel = supabase.channel(`classroom:${cleanCode}`, {
      config: {
        broadcast: { self: false },
        presence: { key: localStudentId },
      },
    });

    supaChannel.on('presence', { event: 'sync' }, () => {
      if (destroyed || !supaChannel) return;
      const rawState = supaChannel.presenceState() as Record<
        string,
        Array<Record<string, unknown>>
      >;
      supabasePresenceMap.clear();
      for (const entries of Object.values(rawState)) {
        if (!Array.isArray(entries)) continue;
        for (const item of entries) {
          if (item.role !== 'student') continue;
          const sid =
            typeof item.studentId === 'string' ? item.studentId.trim() : '';
          if (!sid) continue;
          supabasePresenceMap.set(sid, {
            studentId: sid,
            studentName:
              typeof item.studentName === 'string' && item.studentName.trim()
                ? item.studentName.trim()
                : 'Hiệp Sĩ',
            knightClass: sanitizeKnightClass(item.knightClass),
            joinedAt:
              typeof item.joinedAt === 'number' ? item.joinedAt : Date.now(),
          });
        }
      }
      notifyPresence();
    });

    for (const pubEvt of PUBLIC_BROADCAST_EVENTS) {
      supaChannel.on('broadcast', { event: pubEvt }, (msg) => {
        if (destroyed) return;
        const env = msg?.payload as WireEnvelope | undefined;
        if (
          !env ||
          env.senderInstanceId === instanceId ||
          !markMessageSeen(env.msgId)
        ) {
          return;
        }
        dispatchPublicEvent(
          pubEvt,
          env.payload as ClassroomEventPayloadMap[typeof pubEvt]
        );
      });
    }

    supaChannel.subscribe((status) => {
      if (destroyed || !supaChannel) return;
      if (status === 'SUBSCRIBED') {
        supaSubscribed = true;
        options.onStatusChange?.('connected');
        void supaChannel.track({
          role: options.role,
          studentId: localStudentId,
          studentName: currentStudentName,
          knightClass: currentKnightClass,
          joinedAt: Date.now(),
        });
      } else if (status === 'CLOSED' || status === 'CHANNEL_ERROR') {
        if (!bc) {
          options.onStatusChange?.('closed');
        }
      }
    });
  } else {
    queueMicrotask(() => {
      if (!destroyed) {
        options.onStatusChange?.('connected');
        notifyPresence();
      }
    });
  }

  const handleBeforeUnload = () => {
    if (options.role === 'student') {
      postLocalBc('local_presence_leave', { studentId: localStudentId });
    }
  };
  if (typeof window !== 'undefined') {
    window.addEventListener('beforeunload', handleBeforeUnload);
  }

  return {
    roomCode: cleanCode,
    hasSupabaseRealtime: Boolean(supabase),

    async broadcast(event, payload) {
      if (destroyed) return;
      const msgId = createInstanceId();
      markMessageSeen(msgId);

      // Phát song song qua BroadcastChannel cục bộ
      postLocalBc(event, payload, msgId);

      // Phát qua Supabase Realtime nếu có
      if (supaChannel && supaSubscribed) {
        const envelope: WireEnvelope = {
          msgId,
          senderInstanceId: instanceId,
          event,
          payload,
        };
        try {
          await supaChannel.send({
            type: 'broadcast',
            event,
            payload: envelope,
          });
        } catch {
          // BroadcastChannel fallback still works locally
        }
      }
    },

    on(event, listener) {
      listeners[event].add(listener);
      return () => {
        listeners[event].delete(listener);
      };
    },

    onPresence(listener) {
      presenceListeners.add(listener);
      listener(computeMergedStudents());
      return () => {
        presenceListeners.delete(listener);
      };
    },

    async updateStudentProfile(profile) {
      if (destroyed || options.role !== 'student') return;
      currentStudentName = profile.studentName.trim() || currentStudentName;
      currentKnightClass = sanitizeKnightClass(profile.knightClass);
      const updated: ClassroomOnlineStudent = {
        studentId: localStudentId,
        studentName: currentStudentName,
        knightClass: currentKnightClass,
        joinedAt:
          localBcPresenceMap.get(localStudentId)?.joinedAt ?? Date.now(),
      };
      localBcPresenceMap.set(localStudentId, updated);
      notifyPresence();
      postLocalBc('local_presence_join', updated);

      if (supaChannel && supaSubscribed) {
        try {
          await supaChannel.track({
            role: 'student',
            ...updated,
          });
        } catch {
          // ignore
        }
      }
    },

    getOnlineStudents() {
      return computeMergedStudents();
    },

    destroy() {
      if (destroyed) return;
      destroyed = true;

      if (typeof window !== 'undefined') {
        window.removeEventListener('beforeunload', handleBeforeUnload);
      }

      if (options.role === 'student') {
        try {
          bc?.postMessage({
            msgId: createInstanceId(),
            senderInstanceId: instanceId,
            event: 'local_presence_leave',
            payload: { studentId: localStudentId },
          } satisfies WireEnvelope);
        } catch {
          // ignore
        }
      }

      if (bc) {
        try {
          bc.close();
        } catch {
          // ignore
        }
      }

      if (supaChannel && supabase) {
        try {
          void supaChannel.untrack();
          void supabase.removeChannel(supaChannel);
        } catch {
          // ignore
        }
      }

      listeners.host_state_update.clear();
      listeners.student_attack_fx.clear();
      listeners.session_finished.clear();
      presenceListeners.clear();
      supabasePresenceMap.clear();
      localBcPresenceMap.clear();
      options.onStatusChange?.('closed');
    },
  };
}
