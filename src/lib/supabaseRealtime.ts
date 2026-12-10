import {
  createClient,
  type RealtimeChannel,
  type SupabaseClient,
} from '@supabase/supabase-js';
import type {
  RealtimeCefrBand,
  RealtimePlayerInfo,
  RealtimeRoomMode,
} from '../utils/realtimeRoom';

// ============================================================================
// SAFE SUPABASE FRONTEND CLIENT (KHÔNG CRASH KHI THIẾU ENV)
// ============================================================================

let cachedClient: SupabaseClient | null | undefined;

function readViteSupabaseEnv(): { url?: string; anonKey?: string } {
  try {
    const env = (import.meta as unknown as { env?: Record<string, string | undefined> })
      ?.env;
    const url = env?.VITE_SUPABASE_URL?.trim();
    const anonKey = env?.VITE_SUPABASE_ANON_KEY?.trim();
    return { url, anonKey };
  } catch {
    return {};
  }
}

/**
 * Tạo (và cache) Supabase client cho frontend Realtime.
 * Nếu thiếu VITE_SUPABASE_URL hoặc VITE_SUPABASE_ANON_KEY sẽ trả về null
 * để tự động chuyển sang BroadcastChannel cục bộ (test 2 tab trên cùng trình duyệt).
 */
export function getSupabaseRealtimeClient(): SupabaseClient | null {
  if (cachedClient !== undefined) {
    return cachedClient;
  }
  const { url, anonKey } = readViteSupabaseEnv();
  if (!url || !anonKey) {
    cachedClient = null;
    return null;
  }
  try {
    cachedClient = createClient(url, anonKey, {
      auth: { persistSession: false, autoRefreshToken: false },
      realtime: {
        params: {
          eventsPerSecond: 10,
        },
      },
    });
    return cachedClient;
  } catch {
    cachedClient = null;
    return null;
  }
}

export function isSupabaseRealtimeConfigured(): boolean {
  return getSupabaseRealtimeClient() !== null;
}

// ============================================================================
// UNIFIED REALTIME ROOM TRANSPORT (SUPABASE REALTIME + BROADCASTCHANNEL FALLBACK)
// ============================================================================

export type RealtimeTransportKind = 'supabase' | 'broadcast_channel';

export type RealtimeRoomEventType =
  | 'join'
  | 'ready'
  | 'start_match'
  | 'submit_answer'
  | 'rematch'
  | 'leave';

export interface RoomJoinPayload {
  player: RealtimePlayerInfo;
  mode?: RealtimeRoomMode;
  cefrBand?: RealtimeCefrBand;
  isSyncReply?: boolean;
}

export interface RoomReadyPayload {
  playerId: string;
  ready: boolean;
  mode?: RealtimeRoomMode;
  cefrBand?: RealtimeCefrBand;
}

export interface RoomStartMatchPayload {
  seed: number;
  mode: RealtimeRoomMode;
  cefrBand: RealtimeCefrBand;
  hostId: string;
}

export interface RoomSubmitAnswerPayload {
  playerId: string;
  roundIndex: number;
  selectedIndex: number | null;
  isCorrect: boolean;
  responseTimeMs: number;
}

export interface RoomRematchPayload {
  playerId: string;
  requested: boolean;
}

export interface RoomLeavePayload {
  playerId: string;
}

export type RealtimeRoomEventMap = {
  join: RoomJoinPayload;
  ready: RoomReadyPayload;
  start_match: RoomStartMatchPayload;
  submit_answer: RoomSubmitAnswerPayload;
  rematch: RoomRematchPayload;
  leave: RoomLeavePayload;
};

export interface RealtimeRoomTransportCallbacks {
  onStatusChange?: (status: 'connecting' | 'connected' | 'closed') => void;
  onPresenceSync?: (players: RealtimePlayerInfo[]) => void;
  onEvent: <K extends RealtimeRoomEventType>(
    type: K,
    payload: RealtimeRoomEventMap[K]
  ) => void;
}

export interface RealtimeRoomTransport {
  kind: RealtimeTransportKind;
  channelName: string;
  send: <K extends RealtimeRoomEventType>(
    type: K,
    payload: RealtimeRoomEventMap[K]
  ) => Promise<void>;
  updatePresence: (player: RealtimePlayerInfo) => Promise<void>;
  disconnect: () => void;
}

interface WireMessage<K extends RealtimeRoomEventType = RealtimeRoomEventType> {
  type: K;
  senderId: string;
  payload: RealtimeRoomEventMap[K];
}

const ALL_ROOM_EVENTS: readonly RealtimeRoomEventType[] = [
  'join',
  'ready',
  'start_match',
  'submit_answer',
  'rematch',
  'leave',
];

function extractPresencePlayers(
  state: Record<string, Array<Record<string, unknown>>>
): RealtimePlayerInfo[] {
  const players: RealtimePlayerInfo[] = [];
  const seen = new Set<string>();
  for (const entries of Object.values(state)) {
    if (!Array.isArray(entries)) continue;
    for (const raw of entries) {
      const id = typeof raw.id === 'string' ? raw.id : '';
      if (!id || seen.has(id)) continue;
      seen.add(id);
      players.push({
        id,
        name: typeof raw.name === 'string' ? raw.name : 'Hiệp Sĩ',
        heroClass:
          raw.heroClass === 'arcanist' || raw.heroClass === 'scholar'
            ? raw.heroClass
            : 'duelist',
        level: typeof raw.level === 'number' ? raw.level : 1,
        atk: typeof raw.atk === 'number' ? raw.atk : 25,
        maxHp: typeof raw.maxHp === 'number' ? raw.maxHp : 150,
        ready: Boolean(raw.ready),
        isHost: Boolean(raw.isHost),
      });
    }
  }
  return players;
}

/**
 * Tạo kênh giao tiếp Realtime thống nhất cho mã phòng `roomCode`:
 * - Khi có Supabase env: dùng `supabase.channel('lexiquest-room-' + roomCode)` với Presence + Broadcast.
 * - Khi thiếu Supabase env: tự động dùng `BroadcastChannel('lexiquest-room-' + roomCode)` để test 2 tab mượt mà.
 */
export function createRealtimeRoomTransport(
  roomCode: string,
  localPlayer: RealtimePlayerInfo,
  callbacks: RealtimeRoomTransportCallbacks
): RealtimeRoomTransport {
  const cleanCode = roomCode.trim().toUpperCase();
  const channelName = `lexiquest-room-${cleanCode}`;
  const supabase = getSupabaseRealtimeClient();

  if (supabase) {
    callbacks.onStatusChange?.('connecting');
    let currentPresencePlayer = localPlayer;
    let disconnected = false;

    const channel: RealtimeChannel = supabase.channel(channelName, {
      config: {
        broadcast: { self: false },
        presence: { key: localPlayer.id },
      },
    });

    channel.on('presence', { event: 'sync' }, () => {
      if (disconnected) return;
      const state = channel.presenceState() as Record<
        string,
        Array<Record<string, unknown>>
      >;
      callbacks.onPresenceSync?.(extractPresencePlayers(state));
    });

    channel.on('presence', { event: 'leave' }, ({ leftPresences }) => {
      if (disconnected || !Array.isArray(leftPresences)) return;
      for (const entry of leftPresences) {
        const leftId =
          typeof (entry as Record<string, unknown>)?.id === 'string'
            ? String((entry as Record<string, unknown>).id)
            : '';
        if (leftId && leftId !== localPlayer.id) {
          callbacks.onEvent('leave', { playerId: leftId });
        }
      }
    });

    for (const evt of ALL_ROOM_EVENTS) {
      channel.on('broadcast', { event: evt }, (msg) => {
        if (disconnected) return;
        const wrapped = msg?.payload as WireMessage | undefined;
        if (!wrapped || wrapped.senderId === localPlayer.id) return;
        callbacks.onEvent(
          evt,
          wrapped.payload as RealtimeRoomEventMap[typeof evt]
        );
      });
    }

    channel.subscribe((status) => {
      if (disconnected) return;
      if (status === 'SUBSCRIBED') {
        callbacks.onStatusChange?.('connected');
        void channel.track(currentPresencePlayer);
      } else if (status === 'CLOSED' || status === 'CHANNEL_ERROR') {
        callbacks.onStatusChange?.('closed');
      }
    });

    const handleBeforeUnload = () => {
      void channel.send({
        type: 'broadcast',
        event: 'leave',
        payload: {
          type: 'leave',
          senderId: localPlayer.id,
          payload: { playerId: localPlayer.id },
        } satisfies WireMessage<'leave'>,
      });
    };
    if (typeof window !== 'undefined') {
      window.addEventListener('beforeunload', handleBeforeUnload);
    }

    return {
      kind: 'supabase',
      channelName,
      async send(type, payload) {
        if (disconnected) return;
        const message: WireMessage<typeof type> = {
          type,
          senderId: localPlayer.id,
          payload,
        };
        await channel.send({
          type: 'broadcast',
          event: type,
          payload: message,
        });
      },
      async updatePresence(player) {
        currentPresencePlayer = player;
        if (disconnected) return;
        await channel.track(player);
      },
      disconnect() {
        if (disconnected) return;
        disconnected = true;
        if (typeof window !== 'undefined') {
          window.removeEventListener('beforeunload', handleBeforeUnload);
        }
        void channel.send({
          type: 'broadcast',
          event: 'leave',
          payload: {
            type: 'leave',
            senderId: localPlayer.id,
            payload: { playerId: localPlayer.id },
          } satisfies WireMessage<'leave'>,
        });
        void channel.untrack();
        void supabase.removeChannel(channel);
        callbacks.onStatusChange?.('closed');
      },
    };
  }

  // Fallback: BroadcastChannel cục bộ (2 tab cùng trình duyệt)
  callbacks.onStatusChange?.('connecting');
  let disconnected = false;
  const bc =
    typeof BroadcastChannel !== 'undefined'
      ? new BroadcastChannel(channelName)
      : null;

  if (bc) {
    bc.onmessage = (event: MessageEvent) => {
      if (disconnected) return;
      const wrapped = event.data as WireMessage | undefined;
      if (!wrapped || !wrapped.type || wrapped.senderId === localPlayer.id) {
        return;
      }
      callbacks.onEvent(
        wrapped.type,
        wrapped.payload as RealtimeRoomEventMap[typeof wrapped.type]
      );
    };
  }

  const handleBeforeUnload = () => {
    if (!bc) return;
    try {
      bc.postMessage({
        type: 'leave',
        senderId: localPlayer.id,
        payload: { playerId: localPlayer.id },
      } satisfies WireMessage<'leave'>);
    } catch {
      // ignore closed channel
    }
  };
  if (typeof window !== 'undefined') {
    window.addEventListener('beforeunload', handleBeforeUnload);
  }

  // Đánh dấu kết nối ngay lập tức trên BroadcastChannel
  queueMicrotask(() => {
    if (!disconnected) {
      callbacks.onStatusChange?.('connected');
    }
  });

  return {
    kind: 'broadcast_channel',
    channelName,
    async send(type, payload) {
      if (disconnected || !bc) return;
      const message: WireMessage<typeof type> = {
        type,
        senderId: localPlayer.id,
        payload,
      };
      bc.postMessage(message);
    },
    async updatePresence() {
      // BroadcastChannel không có server presence; đồng bộ bằng sự kiện join/ready
    },
    disconnect() {
      if (disconnected) return;
      disconnected = true;
      if (typeof window !== 'undefined') {
        window.removeEventListener('beforeunload', handleBeforeUnload);
      }
      if (bc) {
        try {
          bc.postMessage({
            type: 'leave',
            senderId: localPlayer.id,
            payload: { playerId: localPlayer.id },
          } satisfies WireMessage<'leave'>);
        } catch {
          // ignore
        }
        bc.close();
      }
      callbacks.onStatusChange?.('closed');
    },
  };
}
