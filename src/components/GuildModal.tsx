import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Check,
  Coins,
  Copy,
  Crown,
  Gift,
  Link2,
  Loader2,
  LogOut,
  Plus,
  RefreshCw,
  Shield,
  Sparkles,
  Users,
  X,
} from 'lucide-react';
import type { HeroSaveState } from '../types/game';
import {
  getCurrentWeekInfo,
  getSavedPlayerName,
  savePlayerName,
} from '../utils/community';
import {
  createGuild,
  fetchGuildDetail,
  fetchGuildLeaderboard,
  GUILD_CHEST_TIERS,
  joinGuild,
  leaveGuild,
  type GuildChestTier,
  type GuildMemberRecord,
  type GuildRecord,
} from '../utils/social';

interface GuildModalProps {
  hero: HeroSaveState;
  initialJoinCode?: string | null;
  onGuildChanged: (guildCode: string | null) => void;
  onClaimGuildChest: (weekKey: string, tier: GuildChestTier) => void;
  onClearInitialCode?: () => void;
  onClose: () => void;
}

export const GuildModal: React.FC<GuildModalProps> = ({
  hero,
  initialJoinCode,
  onGuildChanged,
  onClaimGuildChest,
  onClearInitialCode,
  onClose,
}) => {
  const { weekKey, resetCountdownVi } = getCurrentWeekInfo();
  const [playerName, setPlayerName] = useState(() => getSavedPlayerName());
  const [tab, setTab] = useState<'my_guild' | 'leaderboard'>('my_guild');
  const [subMode, setSubMode] = useState<'join' | 'create'>('join');

  // Create/Join inputs
  const [joinCode, setJoinCode] = useState(() => initialJoinCode ?? '');
  const [newGuildName, setNewGuildName] = useState('');
  const [newGuildDesc, setNewGuildDesc] = useState('');

  // Loaded data
  const [guild, setGuild] = useState<GuildRecord | null>(null);
  const [members, setMembers] = useState<GuildMemberRecord[]>([]);
  const [leaderboard, setLeaderboard] = useState<GuildRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [copiedFlag, setCopiedFlag] = useState<'code' | 'link' | null>(null);

  const loadAll = async () => {
    setLoading(true);
    setError(null);

   const [lbRes, detailRes] = await Promise.all([
      fetchGuildLeaderboard(),
      hero.guildCode
        ? fetchGuildDetail(hero.guildCode)
        : Promise.resolve({
            guild: null,
            members: [] as GuildMemberRecord[],
            error: undefined as string | undefined,
          }),
    ]);

    setLeaderboard(lbRes.guilds);
    if (lbRes.error) setError(lbRes.error);

    if (hero.guildCode) {
      if (detailRes.error) setError(detailRes.error);
      setGuild(detailRes.guild);
      setMembers(detailRes.members);
    } else {
      setGuild(null);
      setMembers([]);
    }
    setLoading(false);
  };

  useEffect(() => {
    loadAll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hero.guildCode]);

  useEffect(() => {
    if (initialJoinCode) {
      setJoinCode(initialJoinCode.toUpperCase());
      setSubMode('join');
      setTab('my_guild');
      setNotice(`Bạn được mời vào Bang Hội mã ${initialJoinCode.toUpperCase()}! Nhập tên rồi bấm Gia nhập.`);
      onClearInitialCode?.();
    }
  }, [initialJoinCode, onClearInitialCode]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanPlayer = playerName.trim() || `HiệpSĩ_Lv${hero.level}`;
    setPlayerName(cleanPlayer);
    savePlayerName(cleanPlayer);

    setBusy(true);
    setError(null);
    setNotice(null);

    const res = await createGuild({
      name: newGuildName,
      description: newGuildDesc,
      playerName: cleanPlayer,
      heroLevel: hero.level,
    });

    if (res.ok && res.code) {
      onGuildChanged(res.code);
      setNotice(res.message);
      setNewGuildName('');
      setNewGuildDesc('');
    } else {
      setError(res.message);
    }
    setBusy(false);
  };

  const handleJoin = async (targetCode: string) => {
    const cleanPlayer = playerName.trim() || `HiệpSĩ_Lv${hero.level}`;
    setPlayerName(cleanPlayer);
    savePlayerName(cleanPlayer);

    setBusy(true);
    setError(null);
    setNotice(null);

    const res = await joinGuild({
      code: targetCode,
      playerName: cleanPlayer,
      heroLevel: hero.level,
    });

    if (res.ok && res.code) {
      onGuildChanged(res.code);
      setNotice(res.message);
      setJoinCode('');
      setTab('my_guild');
    } else {
      setError(res.message);
    }
    setBusy(false);
  };

  const handleLeave = async () => {
    if (!hero.guildCode) return;
    setBusy(true);
    const cleanPlayer = playerName.trim() || getSavedPlayerName();
    await leaveGuild(hero.guildCode, cleanPlayer);
    onGuildChanged(null);
    setGuild(null);
    setMembers([]);
    setNotice('Đã rời khỏi Bang Hội.');
    setBusy(false);
  };

  const handleCopy = (kind: 'code' | 'link', text: string) => {
    navigator.clipboard?.writeText(text).catch(() => {});
    setCopiedFlag(kind);
    setTimeout(() => setCopiedFlag(null), 1800);
  };

  const claimedThisWeek = hero.guildChestClaims?.[weekKey] ?? [];
  const maxChestXp = GUILD_CHEST_TIERS[GUILD_CHEST_TIERS.length - 1].targetXp;
  const guildXpPct = guild
    ? Math.min(100, Math.round((guild.weekly_xp / maxChestXp) * 100))
    : 0;

  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="pixel-panel w-full max-w-3xl max-h-[92vh] overflow-y-auto p-6 space-y-5 relative bg-[#181e30]">
        <button
          type="button"
          onClick={onClose}
          aria-label="Đóng"
          className="absolute top-4 right-4 text-slate-400 hover:text-white cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="flex items-center gap-3 pr-6">
          <Users className="w-6 h-6 text-indigo-400 shrink-0" />
          <div>
            <h2 className="font-pixel text-base sm:text-lg text-white">
              Bang Hội & Lớp Học (Đua XP Tuần)
            </h2>
            <p className="text-xs text-slate-400">
              Lập nhóm học chung bằng mã 6 ký tự · Mọi trận thắng đều cộng XP vào rương thưởng tuần · {resetCountdownVi}
            </p>
          </div>
        </div>

        {/* Main Tab Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#343e5c] pb-3">
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setTab('my_guild')}
              className={`pixel-btn px-3.5 py-2 text-xs font-bold cursor-pointer ${
                tab === 'my_guild'
                  ? 'bg-indigo-500 text-white'
                  : 'bg-[#121624] border-[#343e5c] text-slate-300 hover:text-white'
              }`}
            >
              {guild ? `Bang Hội: ${guild.name}` : 'Tham Gia / Lập Bang'}
            </button>
            <button
              type="button"
              onClick={() => setTab('leaderboard')}
              className={`pixel-btn px-3.5 py-2 text-xs font-bold cursor-pointer ${
                tab === 'leaderboard'
                  ? 'bg-amber-500 text-[#121624]'
                  : 'bg-[#121624] border-[#343e5c] text-slate-300 hover:text-white'
              }`}
            >
              BXH Bang Hội Tuần (Top 15)
            </button>
          </div>

          <button
            type="button"
            onClick={loadAll}
            title="Làm mới dữ liệu Bang Hội"
            className="text-slate-400 hover:text-white cursor-pointer"
          >
            <RefreshCw className="w-4 h-4" />
          </button>
        </div>

        {notice && (
          <div className="p-2.5 bg-emerald-950/60 border border-emerald-500/60 text-emerald-200 text-xs font-semibold">
            {notice}
          </div>
        )}

        {error && (
          <div className="p-2.5 bg-rose-950/60 border border-rose-500/60 text-rose-200 text-xs flex items-start gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        {loading ? (
          <div className="p-10 text-center text-xs text-slate-400 flex items-center justify-center gap-2">
            <Loader2 className="w-4 h-4 animate-spin" />
            <span>Đang tải dữ liệu Bang Hội...</span>
          </div>
        ) : tab === 'leaderboard' ? (
          /* TAB 2: GUILD LEADERBOARD */
          <div className="space-y-2.5">
            <div className="text-xs font-semibold text-amber-300">
              Top 15 Bang Hội / Lớp Học Tuần {weekKey}
            </div>
            <div className="bg-[#121624] border border-[#2c3654] divide-y divide-[#232b44]">
              {leaderboard.length === 0 ? (
                <div className="p-6 text-center text-xs text-slate-400">
                  Chưa có Bang Hội nào trên server. Hãy là người đầu tiên lập Bang Hội!
                </div>
              ) : (
                leaderboard.map((g, idx) => (
                  <div
                    key={g.code}
                    className="px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs font-mono-num"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span
                        className={`w-6 font-bold ${
                          idx === 0
                            ? 'text-amber-400'
                            : idx === 1
                              ? 'text-slate-200'
                              : idx === 2
                                ? 'text-orange-400'
                                : 'text-slate-500'
                        }`}
                      >
                        {idx === 0 ? (
                          <Crown className="w-4 h-4 inline" />
                        ) : (
                          `#${idx + 1}`
                        )}
                      </span>
                      <div className="min-w-0">
                        <div className="text-white font-semibold truncate">
                          {g.name}{' '}
                          <span className="text-indigo-300 font-normal">
                            [{g.code}]
                          </span>
                        </div>
                        <div className="text-[11px] text-slate-400">
                          {g.member_count} thành viên · Thủ lĩnh: {g.leader_name}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-3">
                      <span className="text-emerald-400 font-bold">
                        {g.weekly_xp.toLocaleString('vi-VN')} XP tuần
                      </span>
                      {!hero.guildCode && (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => handleJoin(g.code)}
                          className="pixel-btn px-2.5 py-1 bg-indigo-500 hover:bg-indigo-400 text-white text-[11px] font-bold cursor-pointer"
                        >
                          Vào Bang
                        </button>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        ) : !guild ? (
          /* TAB 1A: NO GUILD YET (JOIN OR CREATE) */
          <div className="space-y-4">
            <div className="p-3.5 bg-[#121624] border border-[#343e5c] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <label className="text-xs font-semibold text-slate-300">
                Tên Hiệp sĩ của bạn trong Bang Hội:
              </label>
              <input
                type="text"
                value={playerName}
                onChange={(e) => setPlayerName(e.target.value)}
                placeholder="VD: Hoang_65HTTT"
                className="bg-[#181e30] border border-[#343e5c] focus:border-indigo-400 focus:outline-none px-3 py-1.5 text-sm text-white sm:w-64"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setSubMode('join')}
                className={`py-2 text-xs font-bold border cursor-pointer ${
                  subMode === 'join'
                    ? 'bg-indigo-500 border-indigo-400 text-white'
                    : 'bg-[#121624] border-[#343e5c] text-slate-300'
                }`}
              >
                Gia nhập bằng Mã 6 ký tự
              </button>
              <button
                type="button"
                onClick={() => setSubMode('create')}
                className={`py-2 text-xs font-bold border cursor-pointer ${
                  subMode === 'create'
                    ? 'bg-emerald-500 border-emerald-400 text-[#121624]'
                    : 'bg-[#121624] border-[#343e5c] text-slate-300'
                }`}
              >
                + Lập Bang Hội / Lớp Học Mới
              </button>
            </div>

            {subMode === 'join' ? (
              <div className="space-y-4">
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    handleJoin(joinCode);
                  }}
                  className="p-4 bg-[#121624] border border-indigo-500/40 space-y-3"
                >
                  <div className="text-xs font-semibold text-indigo-300">
                    Nhập mã mời 6 ký tự từ bạn bè / trưởng nhóm:
                  </div>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      maxLength={6}
                      value={joinCode}
                      onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                      placeholder="VD: 65HTTT"
                      className="flex-1 bg-[#181e30] border border-[#343e5c] focus:border-indigo-400 focus:outline-none px-3 py-2 text-sm font-mono-num uppercase tracking-widest text-white"
                    />
                    <button
                      type="submit"
                      disabled={busy || joinCode.trim().length !== 6}
                      className="pixel-btn px-5 py-2 bg-indigo-500 hover:bg-indigo-400 text-white text-xs font-bold cursor-pointer disabled:opacity-45"
                    >
                      {busy ? 'Đang vào...' : 'Gia nhập'}
                    </button>
                  </div>
                </form>

                {leaderboard.length > 0 && (
                  <div className="space-y-2">
                    <div className="text-xs font-semibold text-slate-300">
                      Hoặc chọn nhanh Bang Hội đang hoạt động:
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      {leaderboard.slice(0, 4).map((g) => (
                        <div
                          key={g.code}
                          className="p-3 bg-[#121624] border border-[#343e5c] flex items-center justify-between gap-2"
                        >
                          <div className="min-w-0">
                            <div className="text-xs font-bold text-white truncate">
                              {g.name}
                            </div>
                            <div className="text-[11px] font-mono-num text-slate-400">
                              Mã {g.code} · {g.member_count} TV · {g.weekly_xp} XP
                            </div>
                          </div>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => handleJoin(g.code)}
                            className="pixel-btn px-2.5 py-1.5 bg-[#262e47] hover:bg-[#323d5e] border-[#4b5b87] text-indigo-300 text-xs font-bold shrink-0 cursor-pointer"
                          >
                            Vào
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <form
                onSubmit={handleCreate}
                className="p-4 bg-[#121624] border border-emerald-500/40 space-y-3"
              >
                <div className="space-y-1">
                  <label className="block text-xs font-semibold text-slate-300">
                    Tên Bang Hội / Lớp Học
                  </label>
                  <input
                    type="text"
                    maxLength={32}
                    value={newGuildName}
                    onChange={(e) => setNewGuildName(e.target.value)}
                    placeholder="VD: Hội Ôn TOEIC 800+, Lớp 65HTTT..."
                    className="w-full bg-[#181e30] border border-[#343e5c] focus:border-emerald-400 focus:outline-none px-3 py-2 text-sm text-white"
                  />
                </div>
                <div className="space-y-1">
                  <label className="block text-xs font-semibold text-slate-300">
                    Khẩu hiệu / Mục tiêu học tập (tuỳ chọn)
                  </label>
                  <input
                    type="text"
                    maxLength={120}
                    value={newGuildDesc}
                    onChange={(e) => setNewGuildDesc(e.target.value)}
                    placeholder="VD: Mỗi ngày cày 30 phút lấy Rương Vàng!"
                    className="w-full bg-[#181e30] border border-[#343e5c] focus:border-emerald-400 focus:outline-none px-3 py-2 text-sm text-white"
                  />
                </div>
                <button
                  type="submit"
                  disabled={busy || newGuildName.trim().length < 2}
                  className="pixel-btn inline-flex items-center gap-1.5 px-5 py-2.5 bg-emerald-500 hover:bg-emerald-400 text-[#121624] text-xs sm:text-sm font-bold cursor-pointer disabled:opacity-45"
                >
                  <Plus className="w-4 h-4" />
                  <span>{busy ? 'Đang khởi tạo...' : 'Tạo Bang Hội & Lấy Mã Mời'}</span>
                </button>
              </form>
            )}
          </div>
        ) : (
          /* TAB 1B: MY GUILD DASHBOARD */
          <div className="space-y-5">
            {/* Guild Banner */}
            <div className="p-4 bg-[#121624] border-2 border-indigo-500/60 space-y-3">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <Shield className="w-5 h-5 text-indigo-400" />
                    <h3 className="font-pixel text-base sm:text-lg text-white">
                      {guild.name}
                    </h3>
                  </div>
                  {guild.description && (
                    <p className="text-xs text-slate-300">{guild.description}</p>
                  )}
                  <div className="text-[11px] font-mono-num text-slate-400">
                    Thủ lĩnh: {guild.leader_name} · {guild.member_count} thành viên · Tổng tích luỹ:{' '}
                    {guild.total_xp.toLocaleString('vi-VN')} XP
                  </div>
                </div>

                {/* Invite Code & Share Link */}
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleCopy('code', guild.code)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-indigo-950/70 border border-indigo-400/70 text-indigo-200 text-xs font-mono-num font-bold cursor-pointer"
                    title="Sao chép mã 6 ký tự"
                  >
                    {copiedFlag === 'code' ? (
                      <Check className="w-3.5 h-3.5 text-emerald-400" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                    <span>Mã: {guild.code}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      handleCopy(
                        'link',
                        `${window.location.origin}/?guild=${guild.code}`
                      )
                    }
                    className="pixel-btn inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#262e47] hover:bg-[#323d5e] border-[#4b5b87] text-sky-300 text-xs font-bold cursor-pointer"
                  >
                    {copiedFlag === 'link' ? (
                      <Check className="w-3.5 h-3.5 text-emerald-400" />
                    ) : (
                      <Link2 className="w-3.5 h-3.5" />
                    )}
                    <span>{copiedFlag === 'link' ? 'Đã copy link!' : 'Copy Link Mời'}</span>
                  </button>
                </div>
              </div>

              {/* Weekly XP Progress & 3 Chests */}
              <div className="pt-3 border-t border-[#2c3654] space-y-3">
                <div className="flex items-center justify-between text-xs font-mono-num">
                  <span className="text-emerald-300 font-bold">
                    Tiến độ Rương Tuần ({weekKey})
                  </span>
                  <span className="text-white font-bold">
                    {guild.weekly_xp.toLocaleString('vi-VN')} /{' '}
                    {maxChestXp.toLocaleString('vi-VN')} XP
                  </span>
                </div>
                <div className="h-3 bg-[#1c2236] border border-[#343e5c] overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-indigo-500 via-sky-400 to-emerald-400 transition-all duration-300"
                    style={{ width: `${guildXpPct}%` }}
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  {GUILD_CHEST_TIERS.map((tier) => {
                    const reached = guild.weekly_xp >= tier.targetXp;
                    const claimed = claimedThisWeek.includes(tier.id);
                    return (
                      <div
                        key={tier.id}
                        className={`p-3 bg-[#181e30] border space-y-2 ${
                          reached && !claimed
                            ? 'border-amber-400 bg-amber-950/20'
                            : claimed
                              ? 'border-emerald-500/50'
                              : 'border-[#343e5c]'
                        }`}
                      >
                        <div className="flex items-center justify-between text-[11px] font-mono-num">
                          <span className="font-bold text-white">
                            {tier.labelVi}
                          </span>
                          <span className="text-slate-400">{tier.targetXp} XP</span>
                        </div>
                        <div className="flex items-center gap-3 text-xs font-mono-num">
                          <span className="text-amber-400 flex items-center gap-1">
                            <Coins className="w-3.5 h-3.5" />+{tier.rewardGold}V
                          </span>
                          <span className="text-sky-400 flex items-center gap-1">
                            <Sparkles className="w-3.5 h-3.5" />+{tier.rewardShards}M
                          </span>
                        </div>
                        <button
                          type="button"
                          disabled={!reached || claimed}
                          onClick={() => {
                            onClaimGuildChest(weekKey, tier);
                            setNotice(
                              `Đã mở ${tier.labelVi}: +${tier.rewardGold} Vàng & +${tier.rewardShards} Mảnh Cổ Ngữ!`
                            );
                          }}
                          className={`pixel-btn w-full py-1.5 text-xs font-bold flex items-center justify-center gap-1 cursor-pointer disabled:cursor-not-allowed ${
                            claimed
                              ? 'bg-emerald-950/70 border-emerald-500/50 text-emerald-300'
                              : reached
                                ? 'bg-amber-500 hover:bg-amber-400 text-[#121624]'
                                : 'bg-[#121624] border-[#2c3654] text-slate-500'
                          }`}
                        >
                          {claimed ? (
                            <>
                              <Check className="w-3.5 h-3.5" />
                              <span>Đã nhận</span>
                            </>
                          ) : (
                            <>
                              <Gift className="w-3.5 h-3.5" />
                              <span>{reached ? 'Mở Rương' : 'Chưa đủ XP'}</span>
                            </>
                          )}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Member Roster */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-300">
                  Bảng đóng góp thành viên ({members.length})
                </span>
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleLeave}
                  className="inline-flex items-center gap-1 text-xs text-slate-400 hover:text-rose-400 cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>Rời Bang Hội</span>
                </button>
              </div>

              <div className="bg-[#121624] border border-[#2c3654] divide-y divide-[#232b44] max-h-52 overflow-y-auto">
                {members.map((m, idx) => (
                  <div
                    key={m.player_name}
                    className="px-4 py-2.5 flex items-center justify-between text-xs font-mono-num"
                  >
                    <div className="flex items-center gap-3">
                      <span className="w-5 text-slate-500 font-bold">#{idx + 1}</span>
                      <span className="text-white font-semibold">
                        {m.player_name}
                      </span>
                      <span className="text-slate-500">Lv.{m.hero_level}</span>
                    </div>
                    <span className="text-emerald-400 font-bold">
                      +{m.weekly_xp.toLocaleString('vi-VN')} XP tuần
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};