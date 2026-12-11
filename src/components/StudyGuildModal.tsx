import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  CalendarCheck,
  Check,
  Copy,
  Crown,
  Flame,
  Loader2,
  LogOut,
  Plus,
  RefreshCw,
  Search,
  Shield,
  Sparkles,
  Swords,
  Trophy,
  Users,
  X,
} from 'lucide-react';
import type { HeroSaveState } from '../types/game';
import { getOrCreateCommunitySyncCode } from '../utils/community';
import { getSavedPlayerName, savePlayerName } from '../utils/community';
import { getHeroClassSpec, normalizeHeroClassId } from '../utils/tacticalBuild';
import { playClick, playLevelUp } from '../utils/sfx8bit';

export type StudyGuildEmblemId =
  | 'flame'
  | 'shield'
  | 'book'
  | 'crown'
  | 'sword'
  | 'owl';

interface GuildSummaryItem {
  id: string;
  name: string;
  motto: string;
  emblem: StudyGuildEmblemId;
  inviteCode: string;
  leaderSyncCode: string;
  memberCount: number;
  maxMembers: number;
  weeklyPoints: number;
  weekKey: string;
  guildStreak: number;
  lastActiveDate: string | null;
  buffPercent: number;
}

interface GuildMemberItem {
  guildId: string;
  syncCode: string;
  playerName: string;
  heroClass: 'duelist' | 'arcanist' | 'scholar';
  level: number;
  role: 'leader' | 'member';
  weeklyContribution: number;
  lastCheckinDate: string | null;
}

interface GuildBuffInfo {
  buffPercent: number;
  isEnhanced: boolean;
  nextThreshold: number;
  pointsToNext: number;
  progressPercent: number;
  labelVi: string;
}

export interface StudyGuildSyncPayload {
  guildId: string | null;
  guildName: string | null;
  guildBuffPercent: number;
}

interface StudyGuildModalProps {
  hero: HeroSaveState;
  onGuildSync: (payload: StudyGuildSyncPayload) => void;
  onClose: () => void;
}

const EMBLEM_OPTIONS: Array<{
  id: StudyGuildEmblemId;
  labelVi: string;
  accent: string;
  bg: string;
  icon: React.ComponentType<{ className?: string; style?: React.CSSProperties }>;
  pixelGlyph: string;
}> = [
  {
    id: 'flame',
    labelVi: 'Ngọn Lửa',
    accent: '#fb923c',
    bg: 'bg-orange-950/75',
    icon: Flame,
    pixelGlyph: '🔥',
  },
  {
    id: 'shield',
    labelVi: 'Khiên Thép',
    accent: '#38bdf8',
    bg: 'bg-sky-950/75',
    icon: Shield,
    pixelGlyph: '🛡️',
  },
  {
    id: 'book',
    labelVi: 'Cổ Thư',
    accent: '#34d399',
    bg: 'bg-emerald-950/75',
    icon: BookOpen,
    pixelGlyph: '📖',
  },
  {
    id: 'crown',
    labelVi: 'Vương Miện',
    accent: '#fbbf24',
    bg: 'bg-amber-950/75',
    icon: Crown,
    pixelGlyph: '👑',
  },
  {
    id: 'sword',
    labelVi: 'Song Kiếm',
    accent: '#f43f5e',
    bg: 'bg-rose-950/75',
    icon: Swords,
    pixelGlyph: '⚔️',
  },
  {
    id: 'owl',
    labelVi: 'Cú Tri Thức',
    accent: '#a78bfa',
    bg: 'bg-violet-950/75',
    icon: Sparkles,
    pixelGlyph: '🦉',
  },
];

const GuildEmblemBadge: React.FC<{
  emblem: StudyGuildEmblemId;
  size?: 'sm' | 'md' | 'lg';
}> = ({ emblem, size = 'md' }) => {
  const def =
    EMBLEM_OPTIONS.find((e) => e.id === emblem) ?? EMBLEM_OPTIONS[1];
  const Icon = def.icon;
  const dimClass =
    size === 'lg'
      ? 'w-14 h-14'
      : size === 'sm'
        ? 'w-9 h-9'
        : 'w-11 h-11';
  const iconClass =
    size === 'lg' ? 'w-7 h-7' : size === 'sm' ? 'w-4 h-4' : 'w-5 h-5';

  return (
    <div
      className={`${dimClass} ${def.bg} border-2 flex items-center justify-center shrink-0`}
      style={{ borderColor: def.accent, color: def.accent }}
      title={def.labelVi}
    >
      <Icon className={iconClass} />
    </div>
  );
};

export const StudyGuildModal: React.FC<StudyGuildModalProps> = ({
  hero,
  onGuildSync,
  onClose,
}) => {
  const syncCode = useMemo(
    () => getOrCreateCommunitySyncCode(hero.cloudSyncCode),
    [hero.cloudSyncCode]
  );
  const heroClassId = useMemo(
    () => normalizeHeroClassId(hero.heroClass),
    [hero.heroClass]
  );

  const [playerName, setPlayerName] = useState<string>(
    () => getSavedPlayerName() || `HiệpSĩ_Lv${hero.level}`
  );
  const [myGuild, setMyGuild] = useState<GuildSummaryItem | null>(null);
  const [members, setMembers] = useState<GuildMemberItem[]>([]);
  const [buff, setBuff] = useState<GuildBuffInfo | null>(null);
  const [checkedInToday, setCheckedInToday] = useState<boolean>(false);
  const [weekKey, setWeekKey] = useState<string>('');
  const [topGuilds, setTopGuilds] = useState<GuildSummaryItem[]>([]);
  const [supabaseConfigured, setSupabaseConfigured] = useState<boolean>(true);

  const [loading, setLoading] = useState<boolean>(true);
  const [busy, setBusy] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [noticeMsg, setNoticeMsg] = useState<string | null>(null);

  // Tabs
  const [noGuildTab, setNoGuildTab] = useState<'browse' | 'create'>('browse');
  const [inGuildTab, setInGuildTab] = useState<'overview' | 'ranking'>(
    'overview'
  );

  // Forms
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [inviteCodeInput, setInviteCodeInput] = useState<string>('');
  const [guildNameInput, setGuildNameInput] = useState<string>('');
  const [guildMottoInput, setGuildMottoInput] = useState<string>('');
  const [selectedEmblem, setSelectedEmblem] =
    useState<StudyGuildEmblemId>('shield');
  const [copiedCode, setCopiedCode] = useState<boolean>(false);
  const [confirmLeave, setConfirmLeave] = useState<boolean>(false);

  const fetchTopGuilds = useCallback(async (q: string) => {
    try {
      const qs = q.trim() ? `?q=${encodeURIComponent(q.trim())}` : '';
      const res = await fetch(`/api/guilds${qs}`);
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error || 'Không thể tải danh sách Bang Hội.');
      }
      setTopGuilds(Array.isArray(data.guilds) ? data.guilds : []);
      if (typeof data.weekKey === 'string') setWeekKey(data.weekKey);
      if (data.supabaseConfigured === false) {
        setSupabaseConfigured(false);
      }
    } catch (err: unknown) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Lỗi tải danh sách Bang Hội.'
      );
    }
  }, []);

  const loadAll = useCallback(
    async (q = searchQuery) => {
      setLoading(true);
      setErrorMsg(null);
      try {
        const [meRes, listRes] = await Promise.all([
          fetch(`/api/guilds/me?syncCode=${encodeURIComponent(syncCode)}`),
          fetch(
            q.trim()
              ? `/api/guilds?q=${encodeURIComponent(q.trim())}`
              : '/api/guilds'
          ),
        ]);

        const meData = await meRes.json();
        const listData = await listRes.json();

        if (meData.supabaseConfigured === false || listData.supabaseConfigured === false) {
          setSupabaseConfigured(false);
        } else {
          setSupabaseConfigured(true);
        }

        if (meRes.ok) {
          const g = (meData.guild ?? null) as GuildSummaryItem | null;
          setMyGuild(g);
          setMembers(Array.isArray(meData.members) ? meData.members : []);
          setBuff((meData.buff ?? null) as GuildBuffInfo | null);
          setCheckedInToday(Boolean(meData.checkedInToday));
          if (typeof meData.weekKey === 'string') setWeekKey(meData.weekKey);

          if (meData.supabaseConfigured !== false) {
            onGuildSync({
              guildId: g ? g.id : null,
              guildName: g ? g.name : null,
              guildBuffPercent: g ? g.buffPercent : 0,
            });
          }
        } else if (meData?.error) {
          setErrorMsg(meData.error);
        }

        if (listRes.ok) {
          setTopGuilds(Array.isArray(listData.guilds) ? listData.guilds : []);
        }
      } catch {
        setErrorMsg('Không thể kết nối máy chủ Bang Hội lúc này.');
      } finally {
        setLoading(false);
      }
    },
    [onGuildSync, searchQuery, syncCode]
  );

  useEffect(() => {
    void loadAll('');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [syncCode]);

  const handleCreateGuild = async (e: React.FormEvent) => {
    e.preventDefault();
    playClick();
    setErrorMsg(null);
    setNoticeMsg(null);

    const cleanPlayer = playerName.trim() || `HiệpSĩ_Lv${hero.level}`;
    savePlayerName(cleanPlayer);

    if (guildNameInput.trim().length < 3 || guildNameInput.trim().length > 32) {
      setErrorMsg('Tên Bang Hội cần từ 3 đến 32 ký tự.');
      return;
    }

    setBusy(true);
    try {
      const res = await fetch('/api/guilds/create', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          syncCode,
          playerName: cleanPlayer,
          heroClass: heroClassId,
          level: hero.level,
          name: guildNameInput.trim(),
          motto: guildMottoInput.trim(),
          emblem: selectedEmblem,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data?.error || 'Không thể lập Bang Hội.');
        return;
      }

      playLevelUp();
      const created = data.guild as GuildSummaryItem;
      setMyGuild(created);
      setMembers(Array.isArray(data.members) ? data.members : []);
      setBuff((data.buff ?? null) as GuildBuffInfo | null);
      setCheckedInToday(Boolean(data.checkedInToday));
      setGuildNameInput('');
      setGuildMottoInput('');
      setNoticeMsg(
        `Đã thành lập Bang "${created.name}"! Mã mời: ${created.inviteCode} (Buff +${created.buffPercent}% Vàng & EXP đã kích hoạt).`
      );
      onGuildSync({
        guildId: created.id,
        guildName: created.name,
        guildBuffPercent: created.buffPercent,
      });
      void fetchTopGuilds(searchQuery);
    } catch {
      setErrorMsg('Lỗi mạng khi lập Bang Hội.');
    } finally {
      setBusy(false);
    }
  };

  const handleJoinByCode = async (rawCode: string) => {
    playClick();
    setErrorMsg(null);
    setNoticeMsg(null);

    const code = rawCode.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (code.length !== 6) {
      setErrorMsg('Mã mời Bang Hội cần đúng 6 ký tự.');
      return;
    }

    const cleanPlayer = playerName.trim() || `HiệpSĩ_Lv${hero.level}`;
    savePlayerName(cleanPlayer);

    setBusy(true);
    try {
      const res = await fetch('/api/guilds/join', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          syncCode,
          playerName: cleanPlayer,
          heroClass: heroClassId,
          level: hero.level,
          inviteCode: code,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data?.error || 'Không thể gia nhập Bang Hội.');
        return;
      }

      playLevelUp();
      const joined = data.guild as GuildSummaryItem;
      setMyGuild(joined);
      setMembers(Array.isArray(data.members) ? data.members : []);
      setBuff((data.buff ?? null) as GuildBuffInfo | null);
      setCheckedInToday(Boolean(data.checkedInToday));
      setInviteCodeInput('');
      setNoticeMsg(
        `Chào mừng gia nhập Bang "${joined.name}"! Kích hoạt Buff +${joined.buffPercent}% Vàng & EXP.`
      );
      onGuildSync({
        guildId: joined.id,
        guildName: joined.name,
        guildBuffPercent: joined.buffPercent,
      });
      void fetchTopGuilds(searchQuery);
    } catch {
      setErrorMsg('Lỗi mạng khi gia nhập Bang Hội.');
    } finally {
      setBusy(false);
    }
  };

  const handleDailyCheckin = async () => {
    if (!myGuild || checkedInToday || busy) return;
    playClick();
    setErrorMsg(null);
    setNoticeMsg(null);
    setBusy(true);

    try {
      const res = await fetch('/api/guilds/contribute', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          syncCode,
          points: 20,
          isCheckin: true,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data?.error || 'Không thể điểm danh hôm nay.');
        if (data?.alreadyCheckedIn) {
          setCheckedInToday(true);
        }
        return;
      }

      playLevelUp();
      const updated = data.guild as GuildSummaryItem;
      setMyGuild(updated);
      setBuff((data.buff ?? null) as GuildBuffInfo | null);
      setCheckedInToday(true);
      setNoticeMsg(
        `Điểm danh thành công! +20 điểm tuần cho Bang "${updated.name}" · Chuỗi Bang Hội: ${updated.guildStreak} ngày!`
      );
      onGuildSync({
        guildId: updated.id,
        guildName: updated.name,
        guildBuffPercent: updated.buffPercent,
      });
      await loadAll(searchQuery);
    } catch {
      setErrorMsg('Lỗi mạng khi điểm danh Bang Hội.');
    } finally {
      setBusy(false);
    }
  };

  const handleLeaveGuild = async () => {
    if (!myGuild || busy) return;
    playClick();
    setErrorMsg(null);
    setNoticeMsg(null);
    setBusy(true);

    try {
      const res = await fetch('/api/guilds/leave', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ syncCode }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data?.error || 'Không thể rời Bang Hội.');
        return;
      }

      setMyGuild(null);
      setMembers([]);
      setBuff(null);
      setCheckedInToday(false);
      setConfirmLeave(false);
      setNoticeMsg(
        data.guildDeleted
          ? 'Bạn là thành viên cuối cùng nên Bang Hội đã được giải tán.'
          : 'Bạn đã rời khỏi Bang Hội thành công.'
      );
      onGuildSync({
        guildId: null,
        guildName: null,
        guildBuffPercent: 0,
      });
      void fetchTopGuilds(searchQuery);
    } catch {
      setErrorMsg('Lỗi mạng khi rời Bang Hội.');
    } finally {
      setBusy(false);
    }
  };

  const handleCopyInvite = async () => {
    if (!myGuild) return;
    playClick();
    try {
      await navigator.clipboard.writeText(myGuild.inviteCode);
    } catch {
      // ignore clipboard restrictions
    }
    setCopiedCode(true);
    window.setTimeout(() => setCopiedCode(false), 1800);
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    playClick();
    void fetchTopGuilds(searchQuery);
  };

  const activeBuffPercent = myGuild?.buffPercent ?? buff?.buffPercent ?? 10;
  const weeklyPts = myGuild?.weeklyPoints ?? 0;
  const buffProgressPct = Math.min(100, Math.round((weeklyPts / 500) * 100));

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-2.5 sm:p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Bang Hội Học Tập LexiQuest"
    >
      <div className="pixel-panel w-full max-w-4xl bg-[#121624] border-2 border-indigo-400/85 shadow-[0_0_36px_rgba(99,102,241,0.22)] max-h-[94vh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-4 sm:px-6 py-3.5 bg-[#1c2236] border-b-2 border-[#343e5c] flex flex-wrap items-center justify-between gap-2.5 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 bg-[#121624] border-2 border-indigo-400/80 flex items-center justify-center text-indigo-300 shrink-0">
              <Users className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="font-pixel text-xs sm:text-sm text-indigo-300 truncate">
                BANG HỘI HỌC TẬP (STUDY GUILDS)
              </h2>
              <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-400 mt-0.5">
                <span className="font-mono-num">
                  Mã Hiệp Sĩ: <strong className="text-amber-300">{syncCode}</strong>
                </span>
                {weekKey && (
                  <>
                    <span>·</span>
                    <span className="font-mono-num">Tuần {weekKey}</span>
                  </>
                )}
                <span>·</span>
                <span className="text-emerald-300 font-semibold">
                  Buff +10% → +15% Vàng &amp; EXP
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                playClick();
                void loadAll(searchQuery);
              }}
              className="pixel-btn px-2.5 py-1.5 bg-[#121624] hover:bg-[#262e47] border-[#343e5c] text-slate-200 text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
              title="Làm mới dữ liệu Bang Hội"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            </button>
            <button
              type="button"
              onClick={() => {
                playClick();
                onClose();
              }}
              className="pixel-btn px-2.5 py-1.5 bg-[#121624] hover:bg-[#262e47] border-[#343e5c] text-slate-200 text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
            >
              <X className="w-4 h-4" />
              <span>Đóng</span>
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="p-4 sm:p-6 overflow-y-auto flex-1 space-y-4">
          {!supabaseConfigured && (
            <div className="p-3 bg-amber-950/60 border border-amber-400/70 text-amber-200 text-xs flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 text-amber-300 shrink-0 mt-0.5" />
              <span>
                Máy chủ chưa cấu hình Supabase (<code>SUPABASE_URL</code> /{' '}
                <code>SUPABASE_SERVICE_ROLE_KEY</code>). Vui lòng thiết lập để lưu
                trữ Bang Hội trực tuyến.
              </span>
            </div>
          )}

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

          {noticeMsg && (
            <div className="p-3 bg-emerald-950/70 border-2 border-emerald-400/80 text-emerald-200 text-xs sm:text-sm flex items-center justify-between gap-2">
              <span>{noticeMsg}</span>
              <button
                type="button"
                onClick={() => setNoticeMsg(null)}
                className="text-emerald-300 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

          {loading ? (
            <div className="py-12 flex flex-col items-center justify-center gap-3 text-slate-300">
              <Loader2 className="w-7 h-7 animate-spin text-indigo-400" />
              <span className="text-xs font-pixel">
                ĐANG TẢI DỮ LIỆU BANG HỘI...
              </span>
            </div>
          ) : !myGuild ? (
            /* ==================== CHƯA CÓ BANG ==================== */
            <div className="space-y-4">
              {/* Thanh nhập tên người chơi */}
              <div className="p-3.5 bg-[#1c2236] border border-[#343e5c] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="text-xs text-slate-300">
                  Tên hiển thị trong Bang Hội{' '}
                  <span className="text-slate-400">
                    (Lv.{hero.level} · {getHeroClassSpec(heroClassId).nameVi})
                  </span>
                </div>
                <input
                  type="text"
                  value={playerName}
                  maxLength={24}
                  onChange={(e) => setPlayerName(e.target.value)}
                  placeholder="Tên Hiệp Sĩ của bạn..."
                  className="px-3 py-1.5 bg-[#121624] border-2 border-[#43507a] focus:border-indigo-400 outline-none text-sm text-white font-semibold w-full sm:w-56"
                />
              </div>

              {/* 2 Tabs: Tìm Bang / Nhập Mã Mời vs Lập Bang Mới */}
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    playClick();
                    setNoGuildTab('browse');
                  }}
                  className={`pixel-btn py-2.5 text-xs sm:text-sm font-pixel cursor-pointer flex items-center justify-center gap-2 ${
                    noGuildTab === 'browse'
                      ? 'bg-indigo-500 text-white border-indigo-300'
                      : 'bg-[#1c2236] text-slate-300 border-[#343e5c] hover:text-white'
                  }`}
                >
                  <Search className="w-4 h-4" />
                  <span>Tìm Bang / Mã Mời</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    playClick();
                    setNoGuildTab('create');
                  }}
                  className={`pixel-btn py-2.5 text-xs sm:text-sm font-pixel cursor-pointer flex items-center justify-center gap-2 ${
                    noGuildTab === 'create'
                      ? 'bg-amber-500 text-[#121624] border-yellow-200'
                      : 'bg-[#1c2236] text-slate-300 border-[#343e5c] hover:text-white'
                  }`}
                >
                  <Plus className="w-4 h-4" />
                  <span>Lập Bang Mới</span>
                </button>
              </div>

              {noGuildTab === 'browse' ? (
                <div className="space-y-4">
                  {/* Form nhập mã mời 6 ký tự */}
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      void handleJoinByCode(inviteCodeInput);
                    }}
                    className="p-4 bg-[#1c2236] border-2 border-indigo-400/60 flex flex-col sm:flex-row sm:items-center gap-3"
                  >
                    <div className="flex-1 min-w-0">
                      <div className="text-xs font-pixel text-indigo-300">
                        GIA NHẬP BẰNG MÃ MỜI 6 KÝ TỰ
                      </div>
                      <p className="text-[11px] text-slate-400 mt-0.5">
                        Nhận Buff +10% (hoặc +15% khi đạt 500 điểm tuần) Vàng &amp;
                        EXP sau mọi trận đấu!
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        value={inviteCodeInput}
                        maxLength={6}
                        onChange={(e) =>
                          setInviteCodeInput(
                            e.target.value
                              .toUpperCase()
                              .replace(/[^A-Z0-9]/g, '')
                              .slice(0, 6)
                          )
                        }
                        placeholder="VD: K7M9P2"
                        className="w-36 px-3 py-2 bg-[#121624] border-2 border-[#43507a] focus:border-indigo-400 outline-none text-center font-mono-num font-bold tracking-widest text-amber-300 uppercase text-sm"
                      />
                      <button
                        type="submit"
                        disabled={busy}
                        className="pixel-btn px-4 py-2 bg-indigo-500 hover:bg-indigo-400 text-white text-xs sm:text-sm font-bold whitespace-nowrap cursor-pointer disabled:opacity-50"
                      >
                        Gia Nhập
                      </button>
                    </div>
                  </form>

                  {/* Tìm kiếm Top 20 Bang công khai */}
                  <div className="space-y-3">
                    <form
                      onSubmit={handleSearchSubmit}
                      className="flex items-center gap-2"
                    >
                      <input
                        type="text"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder="Tìm theo tên Bang hoặc mã mời..."
                        className="flex-1 px-3 py-2 bg-[#1c2236] border-2 border-[#343e5c] focus:border-indigo-400 outline-none text-xs sm:text-sm text-white"
                      />
                      <button
                        type="submit"
                        className="pixel-btn px-4 py-2 bg-[#262e47] hover:bg-[#323d5e] border-[#4b5b87] text-slate-100 text-xs sm:text-sm font-bold inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <Search className="w-4 h-4" />
                        <span>Tìm</span>
                      </button>
                    </form>

                    {topGuilds.length === 0 ? (
                      <div className="p-8 bg-[#1c2236] border border-[#343e5c] text-center space-y-2">
                        <Users className="w-8 h-8 text-slate-500 mx-auto" />
                        <div className="text-sm font-bold text-slate-300">
                          Chưa tìm thấy Bang Hội nào phù hợp
                        </div>
                        <p className="text-xs text-slate-400">
                          Hãy chuyển sang tab <strong>Lập Bang Mới</strong> để
                          tạo Bang Hội đầu tiên và mời bạn bè học chung!
                        </p>
                      </div>
                    ) : (
                      <div className="space-y-2.5">
                        {topGuilds.map((g, idx) => {
                          const isFull = g.memberCount >= g.maxMembers;
                          return (
                            <div
                              key={g.id}
                              className="p-3.5 bg-[#1c2236] border-2 border-[#343e5c] hover:border-indigo-400/70 flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-colors"
                            >
                              <div className="flex items-start sm:items-center gap-3 min-w-0">
                                <span className="font-mono-num text-xs font-bold text-amber-300 w-6 text-center shrink-0">
                                  #{idx + 1}
                                </span>
                                <GuildEmblemBadge emblem={g.emblem} size="sm" />
                                <div className="min-w-0">
                                  <div className="flex flex-wrap items-center gap-2">
                                    <span className="font-bold text-sm text-white truncate">
                                      {g.name}
                                    </span>
                                    <span className="px-1.5 py-0.5 text-[10px] font-mono-num font-bold bg-[#121624] border border-emerald-400/60 text-emerald-300">
                                      Buff +{g.buffPercent}%
                                    </span>
                                    <span className="px-1.5 py-0.5 text-[10px] font-mono-num bg-[#121624] border border-orange-400/50 text-orange-300">
                                      🔥 {g.guildStreak} ngày
                                    </span>
                                  </div>
                                  {g.motto && (
                                    <p className="text-xs text-slate-400 truncate mt-0.5">
                                      &ldquo;{g.motto}&rdquo;
                                    </p>
                                  )}
                                  <div className="text-[11px] font-mono-num text-slate-400 mt-1 flex flex-wrap gap-2">
                                    <span>
                                      Điểm tuần:{' '}
                                      <strong className="text-amber-300">
                                        {g.weeklyPoints}
                                      </strong>
                                    </span>
                                    <span>·</span>
                                    <span>
                                      Thành viên: {g.memberCount}/{g.maxMembers}
                                    </span>
                                    <span>·</span>
                                    <span>Mã: {g.inviteCode}</span>
                                  </div>
                                </div>
                              </div>

                              <button
                                type="button"
                                disabled={busy || isFull}
                                onClick={() => void handleJoinByCode(g.inviteCode)}
                                className={`pixel-btn px-3.5 py-2 text-xs font-bold whitespace-nowrap shrink-0 ${
                                  isFull
                                    ? 'bg-[#121624] border-[#343e5c] text-slate-500 cursor-not-allowed'
                                    : 'bg-indigo-500 hover:bg-indigo-400 text-white cursor-pointer'
                                }`}
                              >
                                {isFull ? 'Đã đầy' : 'Gia Nhập →'}
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>
              ) : (
                /* Tab Lập Bang Mới */
                <form
                  onSubmit={handleCreateGuild}
                  className="p-4 sm:p-5 bg-[#1c2236] border-2 border-amber-400/60 space-y-4"
                >
                  <div className="space-y-2">
                    <label className="text-xs font-bold text-slate-200 block">
                      Chọn Huy Hiệu Bang Hội (6 biểu tượng Pixel)
                    </label>
                    <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
                      {EMBLEM_OPTIONS.map((opt) => {
                        const Icon = opt.icon;
                        const selected = selectedEmblem === opt.id;
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => {
                              playClick();
                              setSelectedEmblem(opt.id);
                            }}
                            className={`p-2.5 border-2 flex flex-col items-center gap-1.5 cursor-pointer transition-colors ${
                              selected
                                ? 'bg-[#262e47] border-amber-400'
                                : 'bg-[#121624] border-[#343e5c] hover:border-slate-400'
                            }`}
                          >
                            <Icon
                              className="w-5 h-5"
                              style={{ color: opt.accent }}
                            />
                            <span className="text-[10px] font-bold text-slate-200">
                              {opt.labelVi}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <label
                      htmlFor="study-guild-name"
                      className="text-xs font-bold text-slate-200 block"
                    >
                      Tên Bang Hội (3 – 32 ký tự) *
                    </label>
                    <input
                      id="study-guild-name"
                      type="text"
                      value={guildNameInput}
                      maxLength={32}
                      required
                      onChange={(e) => setGuildNameInput(e.target.value)}
                      placeholder="VD: Hiệp Sĩ IELTS 7.5"
                      className="w-full px-3.5 py-2.5 bg-[#121624] border-2 border-[#43507a] focus:border-amber-400 outline-none text-sm text-white font-semibold"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label
                      htmlFor="study-guild-motto"
                      className="text-xs font-bold text-slate-200 block"
                    >
                      Khẩu Hiệu Bang (tối đa 80 ký tự)
                    </label>
                    <input
                      id="study-guild-motto"
                      type="text"
                      value={guildMottoInput}
                      maxLength={80}
                      onChange={(e) => setGuildMottoInput(e.target.value)}
                      placeholder="VD: Mỗi ngày 1 trận thắng, giữ chuỗi không nghỉ!"
                      className="w-full px-3.5 py-2.5 bg-[#121624] border-2 border-[#43507a] focus:border-amber-400 outline-none text-sm text-slate-100"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={busy}
                    className="pixel-btn w-full py-3 bg-amber-500 hover:bg-amber-400 text-[#121624] font-pixel text-xs sm:text-sm font-bold cursor-pointer disabled:opacity-50"
                  >
                    {busy ? 'Đang khởi tạo...' : 'Thành Lập Bang Hội (Miễn Phí)'}
                  </button>
                </form>
              )}
            </div>
          ) : (
            /* ==================== ĐÃ Ở TRONG BANG ==================== */
            <div className="space-y-4">
              {/* Tabs: Bang Của Tôi & Top 20 Bang Hội */}
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    playClick();
                    setInGuildTab('overview');
                  }}
                  className={`pixel-btn py-2.5 text-xs sm:text-sm font-pixel cursor-pointer flex items-center justify-center gap-2 ${
                    inGuildTab === 'overview'
                      ? 'bg-indigo-500 text-white border-indigo-300'
                      : 'bg-[#1c2236] text-slate-300 border-[#343e5c] hover:text-white'
                  }`}
                >
                  <Shield className="w-4 h-4" />
                  <span>Bang Của Tôi</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    playClick();
                    setInGuildTab('ranking');
                  }}
                  className={`pixel-btn py-2.5 text-xs sm:text-sm font-pixel cursor-pointer flex items-center justify-center gap-2 ${
                    inGuildTab === 'ranking'
                      ? 'bg-amber-500 text-[#121624] border-yellow-200'
                      : 'bg-[#1c2236] text-slate-300 border-[#343e5c] hover:text-white'
                  }`}
                >
                  <Trophy className="w-4 h-4" />
                  <span>Top 20 Bang Hội</span>
                </button>
              </div>

              {inGuildTab === 'overview' ? (
                <div className="space-y-4">
                  {/* Guild Hero Card */}
                  <div className="p-4 sm:p-5 bg-gradient-to-r from-[#1c2236] via-[#212642] to-[#1c2236] border-2 border-indigo-400/80 space-y-4">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                      <div className="flex items-start sm:items-center gap-3.5 min-w-0">
                        <GuildEmblemBadge emblem={myGuild.emblem} size="lg" />
                        <div className="min-w-0 space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <h3 className="font-pixel text-sm sm:text-base text-white truncate">
                              {myGuild.name}
                            </h3>
                            <span className="px-2 py-0.5 text-[11px] font-mono-num font-bold bg-orange-950/80 border border-orange-400 text-orange-300 inline-flex items-center gap-1">
                              <Flame className="w-3.5 h-3.5" />
                              Chuỗi {myGuild.guildStreak} ngày
                            </span>
                          </div>
                          {myGuild.motto && (
                            <p className="text-xs text-slate-300 italic">
                              &ldquo;{myGuild.motto}&rdquo;
                            </p>
                          )}
                          <div className="text-xs font-mono-num text-slate-400">
                            Thành viên: {myGuild.memberCount}/
                            {myGuild.maxMembers} · Mã Mời:{' '}
                            <strong className="text-amber-300 tracking-wider">
                              {myGuild.inviteCode}
                            </strong>
                          </div>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={handleCopyInvite}
                          className="pixel-btn px-3.5 py-2 bg-[#121624] hover:bg-[#262e47] border-amber-400/70 text-amber-300 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          {copiedCode ? (
                            <>
                              <Check className="w-3.5 h-3.5" />
                              <span>Đã chép {myGuild.inviteCode}</span>
                            </>
                          ) : (
                            <>
                              <Copy className="w-3.5 h-3.5" />
                              <span>Sao chép mã</span>
                            </>
                          )}
                        </button>

                        <button
                          type="button"
                          disabled={checkedInToday || busy}
                          onClick={handleDailyCheckin}
                          className={`pixel-btn px-4 py-2 text-xs font-bold inline-flex items-center gap-1.5 ${
                            checkedInToday
                              ? 'bg-emerald-950/70 border-emerald-400/70 text-emerald-300 cursor-default'
                              : 'bg-emerald-500 hover:bg-emerald-400 text-[#121624] cursor-pointer'
                          }`}
                        >
                          <CalendarCheck className="w-4 h-4" />
                          <span>
                            {checkedInToday
                              ? 'Đã Điểm Danh Hôm Nay ✓'
                              : 'Điểm Danh Ngày (+20 điểm)'}
                          </span>
                        </button>
                      </div>
                    </div>

                    {/* Thanh tiến độ Buff Tuần */}
                    <div className="p-3.5 bg-[#121624] border border-[#343e5c] space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                        <span className="font-bold text-indigo-300 inline-flex items-center gap-1.5">
                          <Sparkles className="w-4 h-4 text-amber-300" />
                          Buff Bang Hội hiện tại:{' '}
                          <strong className="text-emerald-300 font-pixel">
                            +{activeBuffPercent}% Vàng &amp; EXP
                          </strong>
                        </span>
                        <span className="font-mono-num text-amber-300 font-bold">
                          {weeklyPts} / 500 điểm tuần
                        </span>
                      </div>
                      <div className="h-3.5 bg-[#1c2236] border border-[#343e5c] overflow-hidden">
                        <div
                          className={`h-full transition-all duration-300 ${
                            weeklyPts >= 500
                              ? 'bg-gradient-to-r from-emerald-500 to-amber-400'
                              : 'bg-gradient-to-r from-indigo-500 to-cyan-400'
                          }`}
                          style={{ width: `${buffProgressPct}%` }}
                        />
                      </div>
                      <p className="text-[11px] text-slate-400">
                        {buff?.labelVi ??
                          (weeklyPts >= 500
                            ? 'Đã mở khóa Buff +15% Vàng & EXP cho toàn bộ thành viên trong tuần này!'
                            : `Cần thêm ${Math.max(0, 500 - weeklyPts)} điểm để nâng Buff từ +10% lên +15% (Thắng mỗi trận +10 điểm, Điểm Danh +20 điểm).`)}
                      </p>
                    </div>
                  </div>

                  {/* Danh sách thành viên */}
                  <div className="p-4 bg-[#1c2236] border-2 border-[#343e5c] space-y-3">
                    <div className="flex items-center justify-between gap-2 border-b border-[#343e5c] pb-2">
                      <h4 className="font-pixel text-xs text-amber-300">
                        THÀNH VIÊN &amp; CỐNG HIẾN TUẦN ({members.length})
                      </h4>
                      <span className="text-[11px] text-slate-400">
                        Xếp theo điểm tuần giảm dần
                      </span>
                    </div>

                    <div className="space-y-2">
                      {members.map((m, idx) => {
                        const cls = getHeroClassSpec(m.heroClass);
                        const isMe = m.syncCode === syncCode;
                        return (
                          <div
                            key={m.syncCode}
                            className={`px-3 py-2.5 border flex items-center justify-between gap-2 text-xs ${
                              isMe
                                ? 'bg-indigo-950/50 border-indigo-400/70'
                                : 'bg-[#121624] border-[#2e3856]'
                            }`}
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              <span className="font-mono-num text-amber-300 font-bold w-5 text-center shrink-0">
                                {idx + 1}
                              </span>
                              <span className="text-base shrink-0">
                                {cls.icon}
                              </span>
                              <div className="min-w-0">
                                <div className="flex items-center gap-1.5">
                                  <span className="font-bold text-white truncate">
                                    {m.playerName}
                                  </span>
                                  {m.role === 'leader' && (
                                    <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 text-[10px] font-bold bg-amber-500/20 border border-amber-400 text-amber-300 shrink-0">
                                      <Crown className="w-3 h-3" />
                                      Bang Chủ
                                    </span>
                                  )}
                                  {isMe && (
                                    <span className="text-[10px] text-indigo-300 font-bold">
                                      (Bạn)
                                    </span>
                                  )}
                                </div>
                                <div className="text-[11px] text-slate-400">
                                  {cls.nameVi} · Lv.{m.level}
                                </div>
                              </div>
                            </div>

                            <div className="font-mono-num font-bold text-emerald-300 shrink-0">
                              +{m.weeklyContribution} điểm
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* Nút Rời Bang */}
                  <div className="flex items-center justify-end gap-2 pt-1">
                    {!confirmLeave ? (
                      <button
                        type="button"
                        onClick={() => {
                          playClick();
                          setConfirmLeave(true);
                        }}
                        className="pixel-btn px-4 py-2 bg-[#1c2236] hover:bg-rose-950/70 border-rose-500/60 text-rose-300 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <LogOut className="w-3.5 h-3.5" />
                        <span>Rời Bang</span>
                      </button>
                    ) : (
                      <div className="flex flex-wrap items-center gap-2 p-2.5 bg-rose-950/60 border border-rose-400 text-xs">
                        <span className="text-rose-200 font-semibold">
                          Xác nhận rời Bang &ldquo;{myGuild.name}&rdquo;?
                        </span>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={handleLeaveGuild}
                          className="pixel-btn px-3 py-1 bg-rose-600 hover:bg-rose-500 text-white font-bold cursor-pointer"
                        >
                          Rời Ngay
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmLeave(false)}
                          className="pixel-btn px-3 py-1 bg-[#1c2236] text-slate-200 font-bold cursor-pointer"
                        >
                          Hủy
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              ) : (
                /* Tab Top 20 Bang Hội */
                <div className="space-y-3">
                  <form
                    onSubmit={handleSearchSubmit}
                    className="flex items-center gap-2"
                  >
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Lọc Top 20 theo tên Bang hoặc mã mời..."
                      className="flex-1 px-3 py-2 bg-[#1c2236] border-2 border-[#343e5c] focus:border-amber-400 outline-none text-xs sm:text-sm text-white"
                    />
                    <button
                      type="submit"
                      className="pixel-btn px-4 py-2 bg-[#262e47] hover:bg-[#323d5e] border-[#4b5b87] text-slate-100 text-xs sm:text-sm font-bold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Search className="w-4 h-4" />
                      <span>Tìm</span>
                    </button>
                  </form>

                  <div className="space-y-2">
                    {topGuilds.map((g, idx) => {
                      const isMine = g.id === myGuild.id;
                      return (
                        <div
                          key={g.id}
                          className={`p-3 border-2 flex items-center justify-between gap-3 ${
                            isMine
                              ? 'bg-indigo-950/60 border-amber-400'
                              : 'bg-[#1c2236] border-[#343e5c]'
                          }`}
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <span className="font-mono-num text-sm font-bold text-amber-300 w-7 text-center shrink-0">
                              #{idx + 1}
                            </span>
                            <GuildEmblemBadge emblem={g.emblem} size="sm" />
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span className="font-bold text-sm text-white truncate">
                                  {g.name}
                                </span>
                                {isMine && (
                                  <span className="px-1.5 py-0.5 text-[10px] font-bold bg-amber-500 text-[#121624]">
                                    BANG CỦA BẠN
                                  </span>
                                )}
                              </div>
                              <div className="text-[11px] font-mono-num text-slate-400">
                                {g.memberCount}/{g.maxMembers} thành viên · 🔥{' '}
                                {g.guildStreak} ngày · Buff +{g.buffPercent}%
                              </div>
                            </div>
                          </div>
                          <div className="font-mono-num text-sm font-bold text-amber-300 shrink-0">
                            {g.weeklyPoints} điểm
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
