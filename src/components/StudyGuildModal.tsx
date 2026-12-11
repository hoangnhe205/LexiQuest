import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Archive,
  BookOpen,
  CalendarCheck,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Crown,
  Flame,
  Gift,
  HandHeart,
  Loader2,
  LogOut,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  Shield,
  Skull,
  Sparkles,
  Swords,
  Ticket,
  Trophy,
  Users,
  X,
  Zap,
} from 'lucide-react';
import { COMPANION_CATALOG, ENCOUNTERS } from '../data/gameData';
import { apiUrl } from '../utils/apiConfig';
import {
  normalizeGearRarity,
  type BorrowedGuildItemState,
  type GearItem,
  type GearSlot,
  type GuildRaidBossInfo,
  type GuildVaultItemInfo,
  type HeroSaveState,
  type ReadingChallenge,
} from '../types/game';
import {
  getCurrentWeekInfo,
  getOrCreateCommunitySyncCode,
  getSavedPlayerName,
  pickArenaQuestions,
  savePlayerName,
} from '../utils/community';
import { getLocalDateKey } from '../utils/dailyQuests';
import {
  canDonateItemToGuildVault,
  formatBorrowTimeRemainingVi,
  getRemainingGuildRaidAttacksToday,
  GUILD_RAID_DAILY_ATTACK_LIMIT,
  GUILD_RAID_MAX_DAMAGE,
  GUILD_RAID_ROUNDS,
  GUILD_VAULT_MAX_ITEMS,
  isBorrowedGuildItemActive,
} from '../utils/guildVaultAndStories';
import { computeHeroStats, getGearStats } from '../utils/stats';
import {
  computeActiveSetBonuses,
  computeScholarStreakDamageBonus,
  getHeroClassSpec,
  normalizeHeroClassId,
} from '../utils/tacticalBuild';
import {
  playClick,
  playCrit,
  playDamage,
  playHit,
  playLevelUp,
  playVictory,
} from '../utils/sfx8bit';
import { GearPixelIcon, MonsterSprite } from './PixelSprites';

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
  onDonateGuildItem?: (itemId: string) => void;
  onBorrowGuildItem?: (borrowed: BorrowedGuildItemState) => void;
  onReturnGuildItem?: () => void;
  onGuildRaidAttackSubmitted?: (todayDate: string, damageDealt: number) => void;
  onClaimGuildRaidChest?: (weekKey: string) => void;
  onClose: () => void;
}

const GUILD_RAID_ROUND_SECONDS = 15;

const SLOT_LABELS_VI: Record<GearSlot, string> = {
  weapon: 'Vũ Khí',
  helm: 'Mũ',
  armor: 'Giáp',
  relic: 'Di Vật',
};

const RARITY_STYLES: Record<
  string,
  { labelVi: string; border: string; badge: string }
> = {
  basic: {
    labelVi: 'Cơ Bản',
    border: 'border-slate-400/60',
    badge: 'bg-slate-800 border-slate-400/60 text-slate-200',
  },
  intermediate: {
    labelVi: 'Trung Cấp',
    border: 'border-emerald-400/70',
    badge: 'bg-emerald-950/80 border-emerald-400/70 text-emerald-300',
  },
  advanced: {
    labelVi: 'Cao Cấp',
    border: 'border-sky-400/75',
    badge: 'bg-sky-950/80 border-sky-400/75 text-sky-300',
  },
  epic: {
    labelVi: 'Sử Thi',
    border: 'border-violet-400/80',
    badge: 'bg-violet-950/80 border-violet-400/80 text-violet-300',
  },
  legendary: {
    labelVi: 'Huyền Thoại',
    border: 'border-amber-400/85',
    badge: 'bg-amber-950/80 border-amber-400/85 text-amber-300',
  },
};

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
  onDonateGuildItem,
  onBorrowGuildItem,
  onReturnGuildItem,
  onGuildRaidAttackSubmitted,
  onClaimGuildRaidChest,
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
  const heroStats = useMemo(() => computeHeroStats(hero), [hero]);
  const setBonus = useMemo(() => computeActiveSetBonuses(hero), [hero]);
  const equippedCompanionDef = useMemo(
    () => COMPANION_CATALOG.find((c) => c.id === hero.equippedCompanion) ?? null,
    [hero.equippedCompanion]
  );
  const { resetCountdownVi } = getCurrentWeekInfo();

  const [playerName, setPlayerName] = useState<string>(
    () => getSavedPlayerName() || `HiệpSĩ_Lv${hero.level}`
  );
  const [myGuild, setMyGuild] = useState<GuildSummaryItem | null>(null);
  const [members, setMembers] = useState<GuildMemberItem[]>([]);
  const [buff, setBuff] = useState<GuildBuffInfo | null>(null);
  const [checkedInToday, setCheckedInToday] = useState<boolean>(false);
  const [weekKey, setWeekKey] = useState<string>('');
  const [todayDate, setTodayDate] = useState<string>(() => getLocalDateKey());
  const [topGuilds, setTopGuilds] = useState<GuildSummaryItem[]>([]);
  const [supabaseConfigured, setSupabaseConfigured] = useState<boolean>(true);

  const [loading, setLoading] = useState<boolean>(true);
  const [busy, setBusy] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [noticeMsg, setNoticeMsg] = useState<string | null>(null);

  // Tabs
  const [noGuildTab, setNoGuildTab] = useState<'browse' | 'create'>('browse');
  const [inGuildTab, setInGuildTab] = useState<
    'overview' | 'vault' | 'raid' | 'ranking'
  >('overview');

  // Forms
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [inviteCodeInput, setInviteCodeInput] = useState<string>('');
  const [guildNameInput, setGuildNameInput] = useState<string>('');
  const [guildMottoInput, setGuildMottoInput] = useState<string>('');
  const [selectedEmblem, setSelectedEmblem] =
    useState<StudyGuildEmblemId>('shield');
  const [copiedCode, setCopiedCode] = useState<boolean>(false);
  const [confirmLeave, setConfirmLeave] = useState<boolean>(false);

  // Đợt 15: Kho Đồ Bang Hội (Guild Vault)
  const [vaultItems, setVaultItems] = useState<GuildVaultItemInfo[]>([]);
  const [vaultLoading, setVaultLoading] = useState<boolean>(false);
  const [vaultWarning, setVaultWarning] = useState<string | null>(null);
  const [vaultBusyId, setVaultBusyId] = useState<string | null>(null);

  // Đợt 15: Đột Kích Boss Bang Hội (Guild Raid Boss — 8 Hiệp)
  const [guildRaid, setGuildRaid] = useState<GuildRaidBossInfo | null>(null);
  const [raidLoading, setRaidLoading] = useState<boolean>(false);
  const [raidWarning, setRaidWarning] = useState<string | null>(null);
  const [raidStage, setRaidStage] = useState<'LOBBY' | 'FIGHT' | 'SUMMARY'>(
    'LOBBY'
  );
  const [raidQuestions, setRaidQuestions] = useState<ReadingChallenge[]>([]);
  const [raidRoundIdx, setRaidRoundIdx] = useState(0);
  const [raidCombo, setRaidCombo] = useState(0);
  const [raidCorrectCount, setRaidCorrectCount] = useState(0);
  const [raidSessionDamage, setRaidSessionDamage] = useState(0);
  const [raidTimeLeftMs, setRaidTimeLeftMs] = useState(
    GUILD_RAID_ROUND_SECONDS * 1000
  );
  const [raidPickedOption, setRaidPickedOption] = useState<number | null>(null);
  const [raidRoundLocked, setRaidRoundLocked] = useState(false);
  const [raidFeedback, setRaidFeedback] = useState('');
  const [raidSubmitting, setRaidSubmitting] = useState(false);
  const [lastRaidSubmittedDmg, setLastRaidSubmittedDmg] = useState(0);

  const raidTimerRef = useRef<number | null>(null);
  const raidRoundStartRef = useRef<number>(0);

  useEffect(() => {
    return () => {
      if (raidTimerRef.current !== null) {
        window.clearInterval(raidTimerRef.current);
      }
    };
  }, []);

  const fetchTopGuilds = useCallback(async (q: string) => {
    try {
      const qs = q.trim() ? `?q=${encodeURIComponent(q.trim())}` : '';
      const res = await fetch(apiUrl(`/api/guilds${qs}`));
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

  const fetchGuildVault = useCallback(async (guildId: string) => {
    setVaultLoading(true);
    setVaultWarning(null);
    try {
      const res = await fetch(apiUrl(`/api/guilds/${encodeURIComponent(guildId)}/vault`));
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data?.error || 'Không thể tải Kho Đồ Bang Hội.');
      }
      setVaultItems(Array.isArray(data.items) ? data.items : []);
      if (typeof data.warning === 'string') {
        setVaultWarning(data.warning);
      }
    } catch (err: unknown) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Lỗi tải Kho Đồ Bang Hội.'
      );
    } finally {
      setVaultLoading(false);
    }
  }, []);

  const fetchGuildRaid = useCallback(async (guildId: string) => {
    setRaidLoading(true);
    setRaidWarning(null);
    try {
      const res = await fetch(apiUrl(`/api/guilds/${encodeURIComponent(guildId)}/raid`));
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data?.error || 'Không thể tải Đột Kích Boss Bang.');
      }
      if (data.raid) {
        setGuildRaid(data.raid as GuildRaidBossInfo);
      }
      if (typeof data.warning === 'string') {
        setRaidWarning(data.warning);
      }
    } catch (err: unknown) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Lỗi tải Đột Kích Boss Bang.'
      );
    } finally {
      setRaidLoading(false);
    }
  }, []);

  const loadAll = useCallback(
    async (q = searchQuery) => {
      setLoading(true);
      setErrorMsg(null);
      try {
        const [meRes, listRes] = await Promise.all([
          fetch(apiUrl(`/api/guilds/me?syncCode=${encodeURIComponent(syncCode)}`)),
          fetch(
            apiUrl(
              q.trim()
                ? `/api/guilds?q=${encodeURIComponent(q.trim())}`
                : '/api/guilds'
            )
          ),
        ]);

        const meData = await meRes.json();
        const listData = await listRes.json();

        if (
          meData.supabaseConfigured === false ||
          listData.supabaseConfigured === false
        ) {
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
          if (typeof meData.todayDate === 'string') setTodayDate(meData.todayDate);

          if (meData.supabaseConfigured !== false) {
            onGuildSync({
              guildId: g ? g.id : null,
              guildName: g ? g.name : null,
              guildBuffPercent: g ? g.buffPercent : 0,
            });
          }

          if (g) {
            void fetchGuildVault(g.id);
            void fetchGuildRaid(g.id);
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
    [fetchGuildRaid, fetchGuildVault, onGuildSync, searchQuery, syncCode]
  );

  useEffect(() => {
    void loadAll('');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [syncCode]);

  // ============================================================================
  // HANDLERS BANG HỘI CƠ BẢN
  // ============================================================================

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
      const res = await fetch(apiUrl('/api/guilds/create'), {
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
      void fetchGuildVault(created.id);
      void fetchGuildRaid(created.id);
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
      const res = await fetch(apiUrl('/api/guilds/join'), {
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
      void fetchGuildVault(joined.id);
      void fetchGuildRaid(joined.id);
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
      const res = await fetch(apiUrl('/api/guilds/contribute'), {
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
      const res = await fetch(apiUrl('/api/guilds/leave'), {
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
      setVaultItems([]);
      setGuildRaid(null);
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
      onReturnGuildItem?.();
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

  // ============================================================================
  // HANDLERS KHO ĐỒ BANG HỘI (GUILD VAULT)
  // ============================================================================

  const handleDonateItem = async (item: GearItem) => {
    if (!myGuild || vaultBusyId) return;
    const check = canDonateItemToGuildVault(item, hero.equipped);
    if (!check.allowed) {
      setErrorMsg(check.reasonVi || 'Không thể quyên góp vật phẩm này.');
      return;
    }

    playClick();
    setErrorMsg(null);
    setNoticeMsg(null);
    setVaultBusyId(item.id);
    const cleanPlayer = playerName.trim() || `HiệpSĩ_Lv${hero.level}`;
    savePlayerName(cleanPlayer);

    try {
      const res = await fetch(
        apiUrl(`/api/guilds/${encodeURIComponent(myGuild.id)}/vault/donate`),
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            syncCode,
            playerName: cleanPlayer,
            item,
          }),
        }
      );
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setErrorMsg(data?.error || 'Không thể quyên góp vào Kho Đồ Bang.');
        return;
      }

      playLevelUp();
      onDonateGuildItem?.(item.id);
      if (data.vaultItem) {
        setVaultItems((prev) => [data.vaultItem as GuildVaultItemInfo, ...prev]);
      } else {
        void fetchGuildVault(myGuild.id);
      }

      const addedPts = Number(data.pointsAdded) || check.points;
      const nextBuffPct = Number(data.buffPercent) || myGuild.buffPercent;
      const nextWeeklyPts =
        typeof data.guildWeeklyPoints === 'number'
          ? data.guildWeeklyPoints
          : myGuild.weeklyPoints + addedPts;

      setMyGuild((prev) =>
        prev
          ? {
              ...prev,
              weeklyPoints: nextWeeklyPts,
              buffPercent: nextBuffPct,
            }
          : prev
      );
      onGuildSync({
        guildId: myGuild.id,
        guildName: myGuild.name,
        guildBuffPercent: nextBuffPct,
      });
      setNoticeMsg(
        `Đã quyên góp "${item.nameVi}" vào Kho Đồ Bang! Nhận +${addedPts} điểm cống hiến tuần.`
      );
    } catch {
      setErrorMsg('Lỗi mạng khi quyên góp vào Kho Đồ Bang.');
    } finally {
      setVaultBusyId(null);
    }
  };

  const handleBorrowItem = async (vaultEntry: GuildVaultItemInfo) => {
    if (!myGuild || vaultBusyId) return;
    playClick();
    setErrorMsg(null);
    setNoticeMsg(null);
    setVaultBusyId(vaultEntry.id);
    const cleanPlayer = playerName.trim() || `HiệpSĩ_Lv${hero.level}`;
    savePlayerName(cleanPlayer);

    try {
      const res = await fetch(
        apiUrl(`/api/guilds/${encodeURIComponent(myGuild.id)}/vault/borrow`),
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            syncCode,
            playerName: cleanPlayer,
            vaultItemId: vaultEntry.id,
          }),
        }
      );
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setErrorMsg(data?.error || 'Không thể mượn vật phẩm từ Kho Bang.');
        return;
      }

      playLevelUp();
      const updatedEntry = (data.vaultItem ?? vaultEntry) as GuildVaultItemInfo;
      const expiresAt =
        typeof data.expiresAt === 'number'
          ? data.expiresAt
          : updatedEntry.borrowedUntilMs ?? Date.now() + 24 * 60 * 60 * 1000;

      setVaultItems((prev) =>
        prev.map((v) => (v.id === updatedEntry.id ? updatedEntry : v))
      );
      onBorrowGuildItem?.({
        vaultItemId: updatedEntry.id,
        guildId: myGuild.id,
        item: updatedEntry.item,
        expiresAt,
      });
      setNoticeMsg(
        `Đã mượn "${updatedEntry.item.nameVi}" trong 24 giờ! Chỉ số & Set Bonus đã tạm thời kích hoạt mà không mất đồ gốc của bạn.`
      );
    } catch {
      setErrorMsg('Lỗi mạng khi mượn vật phẩm từ Kho Bang.');
    } finally {
      setVaultBusyId(null);
    }
  };

  const handleReturnItem = async (vaultItemId: string) => {
    if (!myGuild || vaultBusyId) return;
    playClick();
    setErrorMsg(null);
    setNoticeMsg(null);
    setVaultBusyId(vaultItemId);

    try {
      const res = await fetch(
        apiUrl(`/api/guilds/${encodeURIComponent(myGuild.id)}/vault/return`),
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            syncCode,
            vaultItemId,
          }),
        }
      );
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setErrorMsg(data?.error || 'Không thể trả vật phẩm về Kho Bang.');
        return;
      }

      setVaultItems((prev) =>
        prev.map((v) =>
          v.id === vaultItemId
            ? {
                ...v,
                borrowerCode: null,
                borrowerName: null,
                borrowedUntil: null,
                borrowedUntilMs: null,
              }
            : v
        )
      );
      onReturnGuildItem?.();
      setNoticeMsg('Đã trả sớm trang bị về Kho Đồ Bang Hội thành công!');
    } catch {
      setErrorMsg('Lỗi mạng khi trả vật phẩm về Kho Bang.');
    } finally {
      setVaultBusyId(null);
    }
  };

  // ============================================================================
  // HANDLERS ĐỘT KÍCH BOSS BANG HỘI (GUILD RAID BOSS — 8 HIỆP)
  // ============================================================================

  const submitGuildRaidDamage = useCallback(
    async (finalDamage: number) => {
      if (raidTimerRef.current !== null) {
        window.clearInterval(raidTimerRef.current);
        raidTimerRef.current = null;
      }
      if (!myGuild) return;

      const clampedDamage = Math.max(
        1,
        Math.min(GUILD_RAID_MAX_DAMAGE, Math.round(finalDamage))
      );
      const cleanPlayer = (playerName.trim() || `HiệpSĩ_Lv${hero.level}`).slice(
        0,
        32
      );
      savePlayerName(cleanPlayer);

      setRaidSubmitting(true);
      setErrorMsg(null);
      setLastRaidSubmittedDmg(clampedDamage);

      try {
        const res = await fetch(
          apiUrl(`/api/guilds/${encodeURIComponent(myGuild.id)}/raid/attack`),
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              syncCode,
              playerName: cleanPlayer,
              damageDealt: clampedDamage,
            }),
          }
        );
        const data = await res.json().catch(() => ({}));
        if (res.ok && data.raid) {
          setGuildRaid(data.raid as GuildRaidBossInfo);
          onGuildRaidAttackSubmitted?.(todayDate, clampedDamage);
          setNoticeMsg(
            `Đã giáng ${clampedDamage.toLocaleString('vi-VN')} sát thương lên Boss Bang "${(data.raid as GuildRaidBossInfo).bossName}"!`
          );
          playVictory();
        } else {
          setGuildRaid((prev) =>
            prev
              ? {
                  ...prev,
                  currentHp: Math.max(0, prev.currentHp - clampedDamage),
                }
              : prev
          );
          onGuildRaidAttackSubmitted?.(todayDate, clampedDamage);
          setRaidWarning(
            typeof data?.error === 'string'
              ? data.error
              : 'Đã ghi nhận lượt đột kích cục bộ (máy chủ chưa kết nối Supabase).'
          );
        }
      } catch {
        onGuildRaidAttackSubmitted?.(todayDate, clampedDamage);
        setRaidWarning('Mất kết nối máy chủ — đã lưu tạm lượt Đột Kích Bang.');
      } finally {
        setRaidSubmitting(false);
        setRaidStage('SUMMARY');
      }
    },
    [
      hero.level,
      myGuild,
      onGuildRaidAttackSubmitted,
      playerName,
      syncCode,
      todayDate,
    ]
  );

  const resolveGuildRaidRound = useCallback(
    (selectedIdx: number | null, timedOut: boolean) => {
      if (raidRoundLocked) return;
      const currentQ = raidQuestions[raidRoundIdx];
      if (!currentQ) return;

      if (raidTimerRef.current !== null) {
        window.clearInterval(raidTimerRef.current);
        raidTimerRef.current = null;
      }

      setRaidRoundLocked(true);
      setRaidPickedOption(selectedIdx);

      const elapsedSec = Math.min(
        GUILD_RAID_ROUND_SECONDS,
        Math.max(0.1, (Date.now() - raidRoundStartRef.current) / 1000)
      );
      const remainingSec = Math.max(0, GUILD_RAID_ROUND_SECONDS - elapsedSec);
      const isCorrect = !timedOut && selectedIdx === currentQ.correctIndex;

      const nextCombo = isCorrect ? raidCombo + 1 : 0;
      const nextCorrect = isCorrect ? raidCorrectCount + 1 : raidCorrectCount;
      let nextDamage = raidSessionDamage;

      if (isCorrect) {
        const speedBonus = 0.9 + (remainingSec / GUILD_RAID_ROUND_SECONDS) * 0.65;
        const comboBonus = 1 + Math.min(0.6, (nextCombo - 1) * 0.1);
        const classMult =
          heroClassId === 'scholar'
            ? 1 + computeScholarStreakDamageBonus(heroClassId, nextCombo)
            : heroClassId === 'arcanist'
              ? 1.2
              : elapsedSec <= 6
                ? 1.22
                : 1.05;
        const companionMult =
          1 + (equippedCompanionDef?.perk.heavyAndVoiceBonus ?? 0);
        const isCrit =
          Math.random() <
          0.18 +
            (remainingSec >= 9 ? 0.2 : 0) +
            (equippedCompanionDef?.perk.critBonus ?? 0) +
            heroStats.perks.critRateBonus;
        const critMult = isCrit ? 1.45 + setBonus.totals.critDamageBonus : 1;

        const basePower = Math.max(
          260,
          Math.round(heroStats.atk * (1 + setBonus.totals.atkPercent) * 11.5)
        );
        const hitDmg = Math.round(
          basePower * speedBonus * comboBonus * classMult * companionMult * critMult
        );

        nextDamage = Math.min(GUILD_RAID_MAX_DAMAGE, raidSessionDamage + hitDmg);
        if (isCrit) playCrit();
        else playHit();
        setRaidFeedback(
          `TRÚNG ĐIỂM YẾU (${elapsedSec.toFixed(1)}s)! +${hitDmg.toLocaleString('vi-VN')} DMG${isCrit ? ' CHÍ MẠNG' : ''} · Combo x${nextCombo}`
        );
      } else {
        playDamage();
        const graze = 35;
        nextDamage = Math.min(GUILD_RAID_MAX_DAMAGE, raidSessionDamage + graze);
        setRaidFeedback(
          `${timedOut ? 'HẾT GIỜ' : 'TRẢ LỜI SAI'}! Đáp án đúng: "${currentQ.options[currentQ.correctIndex]}" (+${graze} DMG sượt)`
        );
      }

      setRaidCombo(nextCombo);
      setRaidCorrectCount(nextCorrect);
      setRaidSessionDamage(nextDamage);

      const nextRound = raidRoundIdx + 1;
      window.setTimeout(() => {
        if (nextRound >= raidQuestions.length) {
          void submitGuildRaidDamage(nextDamage);
        } else {
          setRaidRoundIdx(nextRound);
          setRaidPickedOption(null);
          setRaidRoundLocked(false);
          setRaidTimeLeftMs(GUILD_RAID_ROUND_SECONDS * 1000);
          raidRoundStartRef.current = Date.now();
        }
      }, 900);
    },
    [
      equippedCompanionDef,
      heroClassId,
      heroStats.atk,
      heroStats.perks.critRateBonus,
      raidCombo,
      raidCorrectCount,
      raidQuestions,
      raidRoundIdx,
      raidRoundLocked,
      raidSessionDamage,
      setBonus.totals.atkPercent,
      setBonus.totals.critDamageBonus,
      submitGuildRaidDamage,
    ]
  );

  useEffect(() => {
    if (raidStage !== 'FIGHT' || raidRoundLocked) return;

    raidRoundStartRef.current = Date.now();
    const totalMs = GUILD_RAID_ROUND_SECONDS * 1000;
    setRaidTimeLeftMs(totalMs);

    const timer = window.setInterval(() => {
      const elapsed = Date.now() - raidRoundStartRef.current;
      const left = Math.max(0, totalMs - elapsed);
      setRaidTimeLeftMs(left);
      if (left <= 0) {
        window.clearInterval(timer);
        resolveGuildRaidRound(null, true);
      }
    }, 80);

    raidTimerRef.current = timer;
    return () => {
      window.clearInterval(timer);
      if (raidTimerRef.current === timer) {
        raidTimerRef.current = null;
      }
    };
  }, [raidStage, raidRoundIdx, raidRoundLocked, resolveGuildRaidRound]);

  const handleStartGuildRaid = () => {
    if (!myGuild || !guildRaid) return;
    const remaining = getRemainingGuildRaidAttacksToday(hero, todayDate);
    if (remaining <= 0) {
      setErrorMsg('Bạn đã dùng hết 2 lượt Đột Kích Boss Bang hôm nay!');
      return;
    }
    if (guildRaid.currentHp <= 0) {
      setErrorMsg('Boss Bang tuần này đã bị hạ gục! Hãy nhận Rương Bang Hội.');
      return;
    }

    playClick();
    setErrorMsg(null);
    setNoticeMsg(null);
    const pool = pickArenaQuestions(ENCOUNTERS, GUILD_RAID_ROUNDS);
    setRaidQuestions(pool);
    setRaidRoundIdx(0);
    setRaidCombo(0);
    setRaidCorrectCount(0);
    setRaidSessionDamage(0);
    setRaidPickedOption(null);
    setRaidRoundLocked(false);
    setRaidFeedback(
      'Đột kích Boss Bang 8 hiệp bắt đầu! Trả lời nhanh và giữ chuỗi Combo để gây sát thương tối đa.'
    );
    setRaidStage('FIGHT');
  };

  const handleClaimGuildRaidChest = () => {
    if (!guildRaid) return;
    if (guildRaid.currentHp > 0) return;
    if ((hero.guildRaidClaimedWeeks ?? []).includes(guildRaid.weekKey)) return;
    playLevelUp();
    onClaimGuildRaidChest?.(guildRaid.weekKey);
    setNoticeMsg(
      'Đã nhận Rương Bang Hội: +250 Vàng, +10 Mảnh Cổ Ngữ, +2 Cuộn Triệu Hồi!'
    );
  };

  // ============================================================================
  // COMPUTED UI VALUES
  // ============================================================================

  const activeBuffPercent = myGuild?.buffPercent ?? buff?.buffPercent ?? 10;
  const weeklyPts = myGuild?.weeklyPoints ?? 0;
  const buffProgressPct = Math.min(100, Math.round((weeklyPts / 500) * 100));

  const nowMs = Date.now();
  const activeBorrowedItem = isBorrowedGuildItemActive(
    hero.borrowedGuildItem,
    nowMs
  )
    ? hero.borrowedGuildItem
    : null;

  const hasActiveServerBorrow = vaultItems.some(
    (v) =>
      v.borrowerCode === syncCode &&
      v.borrowedUntilMs !== null &&
      v.borrowedUntilMs > nowMs
  );
  const alreadyBorrowingAny = Boolean(activeBorrowedItem || hasActiveServerBorrow);

  const spareInventoryItems = useMemo(() => {
    const equippedIds = new Set(
      Object.values(hero.equipped).filter((id): id is string => Boolean(id))
    );
    return hero.inventory.filter((item) => !equippedIds.has(item.id));
  }, [hero.equipped, hero.inventory]);

  const remainingRaidAttacks = getRemainingGuildRaidAttacksToday(
    hero,
    todayDate
  );
  const raidWeekKey = guildRaid?.weekKey ?? weekKey;
  const isGuildBossDefeated = Boolean(guildRaid && guildRaid.currentHp === 0);
  const guildRaidAlreadyClaimed = Boolean(
    raidWeekKey && (hero.guildRaidClaimedWeeks ?? []).includes(raidWeekKey)
  );
  const canClaimGuildRaidChest =
    isGuildBossDefeated && !guildRaidAlreadyClaimed;
  const raidHpPct = guildRaid
    ? Math.max(
        0,
        Math.min(100, (guildRaid.currentHp / Math.max(1, guildRaid.maxHp)) * 100)
      )
    : 100;
  const currentRaidQuestion = raidQuestions[raidRoundIdx];
  const raidTimePct = Math.max(
    0,
    Math.min(100, (raidTimeLeftMs / (GUILD_RAID_ROUND_SECONDS * 1000)) * 100)
  );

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
                        EXP, mở khóa Kho Đồ Bang &amp; Đột Kích Boss Bang!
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
              {/* 4 Tabs: Bang Của Tôi | Kho Đồ Bang (X/30) | Đột Kích Bang | Top 20 */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    playClick();
                    setInGuildTab('overview');
                  }}
                  className={`pixel-btn py-2 px-2 text-[11px] sm:text-xs font-pixel cursor-pointer flex items-center justify-center gap-1.5 ${
                    inGuildTab === 'overview'
                      ? 'bg-indigo-500 text-white border-indigo-300'
                      : 'bg-[#1c2236] text-slate-300 border-[#343e5c] hover:text-white'
                  }`}
                >
                  <Shield className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">Bang Của Tôi</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    playClick();
                    setInGuildTab('vault');
                    if (myGuild) void fetchGuildVault(myGuild.id);
                  }}
                  className={`pixel-btn py-2 px-2 text-[11px] sm:text-xs font-pixel cursor-pointer flex items-center justify-center gap-1.5 ${
                    inGuildTab === 'vault'
                      ? 'bg-emerald-500 text-[#121624] border-emerald-200'
                      : 'bg-[#1c2236] text-slate-300 border-[#343e5c] hover:text-white'
                  }`}
                >
                  <Archive className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">
                    Kho Đồ ({vaultItems.length}/{GUILD_VAULT_MAX_ITEMS})
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    playClick();
                    setInGuildTab('raid');
                    if (myGuild) void fetchGuildRaid(myGuild.id);
                  }}
                  className={`pixel-btn relative py-2 px-2 text-[11px] sm:text-xs font-pixel cursor-pointer flex items-center justify-center gap-1.5 ${
                    inGuildTab === 'raid'
                      ? 'bg-rose-500 text-white border-rose-300'
                      : 'bg-[#1c2236] text-slate-300 border-[#343e5c] hover:text-white'
                  }`}
                >
                  <Skull className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">Đột Kích Bang</span>
                  {canClaimGuildRaidChest && (
                    <span className="w-2 h-2 rounded-full bg-amber-300 animate-ping shrink-0" />
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => {
                    playClick();
                    setInGuildTab('ranking');
                  }}
                  className={`pixel-btn py-2 px-2 text-[11px] sm:text-xs font-pixel cursor-pointer flex items-center justify-center gap-1.5 ${
                    inGuildTab === 'ranking'
                      ? 'bg-amber-500 text-[#121624] border-yellow-200'
                      : 'bg-[#1c2236] text-slate-300 border-[#343e5c] hover:text-white'
                  }`}
                >
                  <Trophy className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">Top 20 Bang</span>
                </button>
              </div>

              {inGuildTab === 'overview' && (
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
                            : `Cần thêm ${Math.max(0, 500 - weeklyPts)} điểm để nâng Buff từ +10% lên +15% (Thắng mỗi trận +10, Điểm Danh +20, Quyên Góp Kho Bang +10–35).`)}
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
              )}

              {/* ==================== TAB KHO ĐỒ BANG (GUILD VAULT) ==================== */}
              {inGuildTab === 'vault' && (
                <div className="space-y-4">
                  {vaultWarning && (
                    <div className="p-3 bg-amber-950/60 border border-amber-400/70 text-amber-200 text-xs flex items-start gap-2">
                      <AlertTriangle className="w-4 h-4 text-amber-300 shrink-0 mt-0.5" />
                      <span>{vaultWarning}</span>
                    </div>
                  )}

                  {/* Thanh trạng thái trang bị đang mượn */}
                  {activeBorrowedItem && (
                    <div className="p-3.5 bg-emerald-950/45 border-2 border-emerald-400/80 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-11 h-11 bg-[#121624] border-2 border-emerald-400 flex items-center justify-center shrink-0">
                          <GearPixelIcon
                            slot={activeBorrowedItem.item.slot}
                            rarity={normalizeGearRarity(activeBorrowedItem.item.rarity)}
                            size={30}
                          />
                        </div>
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="px-1.5 py-0.5 text-[10px] font-pixel bg-emerald-500 text-[#121624] font-bold">
                              ĐANG MƯỢN 24H
                            </span>
                            <span className="font-bold text-sm text-white truncate">
                              {activeBorrowedItem.item.nameVi}
                              {activeBorrowedItem.item.upgradeLevel > 0
                                ? ` +${activeBorrowedItem.item.upgradeLevel}`
                                : ''}
                            </span>
                          </div>
                          <div className="text-[11px] text-emerald-200 mt-0.5 font-mono-num">
                            Ô {SLOT_LABELS_VI[activeBorrowedItem.item.slot]} · Đang tạm áp dụng chỉ số &amp; Set Bonus (đồ gốc được bảo toàn) ·{' '}
                            <strong className="text-amber-300">
                              {formatBorrowTimeRemainingVi(activeBorrowedItem.expiresAt, nowMs)}
                            </strong>
                          </div>
                        </div>
                      </div>

                      <button
                        type="button"
                        disabled={vaultBusyId !== null}
                        onClick={() =>
                          void handleReturnItem(activeBorrowedItem.vaultItemId)
                        }
                        className="pixel-btn px-3.5 py-2 bg-[#1c2236] hover:bg-amber-500 hover:text-[#121624] border-amber-400/80 text-amber-300 text-xs font-bold inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        <span>Trả Sớm</span>
                      </button>
                    </div>
                  )}

                  {/* Danh sách trang bị trong Kho Bang (X/30) */}
                  <div className="p-4 bg-[#1c2236] border-2 border-emerald-400/60 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#343e5c] pb-2.5">
                      <div>
                        <h3 className="font-pixel text-xs sm:text-sm text-emerald-300">
                          KHO ĐỒ BANG HỘI ({vaultItems.length}/{GUILD_VAULT_MAX_ITEMS})
                        </h3>
                        <p className="text-[11px] text-slate-400 mt-0.5">
                          Mượn tối đa 1 món trong 24 giờ để tăng lực chiến &amp; kích Set Bonus. Hết 24 giờ tự động hoàn trả về Kho.
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => myGuild && void fetchGuildVault(myGuild.id)}
                        className="pixel-btn px-2.5 py-1.5 bg-[#121624] hover:bg-[#262e47] border-[#343e5c] text-slate-200 text-xs inline-flex items-center gap-1 cursor-pointer"
                      >
                        <RefreshCw
                          className={`w-3.5 h-3.5 ${vaultLoading ? 'animate-spin' : ''}`}
                        />
                        <span>Làm mới</span>
                      </button>
                    </div>

                    {vaultLoading ? (
                      <div className="py-8 flex items-center justify-center gap-2 text-xs text-slate-400">
                        <Loader2 className="w-4 h-4 animate-spin text-emerald-400" />
                        <span>Đang tải Kho Đồ Bang...</span>
                      </div>
                    ) : vaultItems.length === 0 ? (
                      <div className="p-6 bg-[#121624] border border-[#2c3654] text-center space-y-1.5">
                        <Archive className="w-7 h-7 text-slate-500 mx-auto" />
                        <div className="text-xs font-bold text-slate-300">
                          Kho Đồ Bang hiện chưa có trang bị nào
                        </div>
                        <p className="text-[11px] text-slate-400">
                          Hãy quyên góp trang bị dư bên dưới để đồng đội mượn và nhận ngay +10 đến +35 điểm cống hiến!
                        </p>
                      </div>
                    ) : (
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        {vaultItems.map((entry) => {
                          const rarityKey = normalizeGearRarity(entry.rarity);
                          const rarityStyle =
                            RARITY_STYLES[rarityKey] ?? RARITY_STYLES.basic;
                          const stats = getGearStats(entry.item);
                          const isMineDonor = entry.donorCode === syncCode;
                          const isBorrowedByMe =
                            entry.borrowerCode === syncCode &&
                            entry.borrowedUntilMs !== null &&
                            entry.borrowedUntilMs > nowMs;
                          const isBorrowedByOther =
                            Boolean(entry.borrowerCode) &&
                            !isBorrowedByMe &&
                            entry.borrowedUntilMs !== null &&
                            entry.borrowedUntilMs > nowMs;
                          const isAvailable =
                            !isBorrowedByMe && !isBorrowedByOther;

                          return (
                            <div
                              key={entry.id}
                              className={`p-3.5 bg-[#121624] border-2 ${rarityStyle.border} flex flex-col justify-between gap-3`}
                            >
                              <div className="flex items-start gap-3">
                                <div className="w-11 h-11 bg-[#1c2236] border border-[#343e5c] flex items-center justify-center shrink-0">
                                  <GearPixelIcon
                                    slot={entry.item.slot}
                                    rarity={rarityKey}
                                    size={30}
                                  />
                                </div>
                                <div className="min-w-0 flex-1 space-y-1">
                                  <div className="flex flex-wrap items-center gap-1.5">
                                    <span className="font-bold text-xs sm:text-sm text-white truncate">
                                      {entry.item.nameVi}
                                      {entry.item.upgradeLevel > 0
                                        ? ` +${entry.item.upgradeLevel}`
                                        : ''}
                                    </span>
                                    <span
                                      className={`px-1.5 py-0.5 text-[10px] font-bold border ${rarityStyle.badge}`}
                                    >
                                      {rarityStyle.labelVi}
                                    </span>
                                  </div>

                                  <div className="text-[11px] font-mono-num text-slate-300 flex flex-wrap gap-2">
                                    <span className="text-slate-400">
                                      {SLOT_LABELS_VI[entry.item.slot]}
                                    </span>
                                    {stats.atk > 0 && (
                                      <span className="text-rose-300">
                                        +{stats.atk} ATK
                                      </span>
                                    )}
                                    {stats.hp > 0 && (
                                      <span className="text-emerald-300">
                                        +{stats.hp} HP
                                      </span>
                                    )}
                                    {stats.def > 0 && (
                                      <span className="text-sky-300">
                                        +{stats.def} DEF
                                      </span>
                                    )}
                                  </div>

                                  {entry.item.perkLabelVi && (
                                    <div className="text-[11px] text-amber-200/90 truncate">
                                      ★ {entry.item.perkLabelVi}
                                    </div>
                                  )}

                                  <div className="text-[10px] text-slate-400">
                                    Quyên góp bởi:{' '}
                                    <strong className="text-slate-200">
                                      {entry.donorName}
                                      {isMineDonor ? ' (Bạn)' : ''}
                                    </strong>
                                  </div>
                                </div>
                              </div>

                              <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#262f4a]">
                                {isAvailable ? (
                                  <span className="px-2 py-0.5 text-[10px] font-bold bg-emerald-950/75 border border-emerald-400/70 text-emerald-300">
                                    ● Sẵn sàng
                                  </span>
                                ) : isBorrowedByMe ? (
                                  <span className="px-2 py-0.5 text-[10px] font-bold bg-sky-950/80 border border-sky-400/70 text-sky-300 font-mono-num">
                                    Bạn đang mượn ·{' '}
                                    {formatBorrowTimeRemainingVi(
                                      entry.borrowedUntilMs,
                                      nowMs
                                    )}
                                  </span>
                                ) : (
                                  <span className="px-2 py-0.5 text-[10px] font-bold bg-amber-950/70 border border-amber-400/60 text-amber-300 font-mono-num truncate">
                                    {entry.borrowerName} đang mượn ·{' '}
                                    {formatBorrowTimeRemainingVi(
                                      entry.borrowedUntilMs,
                                      nowMs
                                    )}
                                  </span>
                                )}

                                {isBorrowedByMe ? (
                                  <button
                                    type="button"
                                    disabled={vaultBusyId !== null}
                                    onClick={() => void handleReturnItem(entry.id)}
                                    className="pixel-btn px-3 py-1.5 bg-amber-500 hover:bg-amber-400 text-[#121624] text-[11px] font-bold whitespace-nowrap cursor-pointer disabled:opacity-50"
                                  >
                                    {vaultBusyId === entry.id
                                      ? 'Đang trả...'
                                      : 'Trả Sớm'}
                                  </button>
                                ) : isAvailable && !isMineDonor ? (
                                  <button
                                    type="button"
                                    disabled={
                                      vaultBusyId !== null || alreadyBorrowingAny
                                    }
                                    title={
                                      alreadyBorrowingAny
                                        ? 'Bạn đang mượn một món đồ khác, hãy trả trước'
                                        : 'Mượn trang bị này trong 24 giờ'
                                    }
                                    onClick={() => void handleBorrowItem(entry)}
                                    className={`pixel-btn px-3 py-1.5 text-[11px] font-bold whitespace-nowrap ${
                                      alreadyBorrowingAny
                                        ? 'bg-[#1c2236] border-[#343e5c] text-slate-500 cursor-not-allowed'
                                        : 'bg-emerald-500 hover:bg-emerald-400 text-[#121624] cursor-pointer'
                                    }`}
                                  >
                                    {vaultBusyId === entry.id
                                      ? 'Đang mượn...'
                                      : 'Mượn 24h'}
                                  </button>
                                ) : isMineDonor ? (
                                  <span className="text-[10px] text-indigo-300 font-semibold">
                                    Vật phẩm bạn tặng
                                  </span>
                                ) : null}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  {/* Ngăn chọn trang bị dư từ túi đồ để Quyên Góp */}
                  <div className="p-4 bg-[#1c2236] border-2 border-amber-400/60 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#343e5c] pb-2">
                      <div className="flex items-center gap-2">
                        <HandHeart className="w-4 h-4 text-amber-300" />
                        <h4 className="font-pixel text-xs text-amber-300">
                          QUYÊN GÓP TRANG BỊ DƯ TỪ TÚI ĐỒ ({spareInventoryItems.length})
                        </h4>
                      </div>
                      <span className="text-[11px] text-slate-400 font-mono-num">
                        Basic +10 · Inter +15 · Adv +25 · Epic +35 (Chặn Legendary)
                      </span>
                    </div>

                    {spareInventoryItems.length === 0 ? (
                      <p className="text-xs text-slate-400 py-3 text-center">
                        Bạn hiện không có trang bị dư nào ngoài các món đang mặc. Hãy triệu hồi Gacha hoặc săn ải để có thêm đồ chia sẻ cho Bang!
                      </p>
                    ) : (
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 max-h-64 overflow-y-auto pr-1">
                        {spareInventoryItems.map((item) => {
                          const rarityKey = normalizeGearRarity(item.rarity);
                          const rarityStyle =
                            RARITY_STYLES[rarityKey] ?? RARITY_STYLES.basic;
                          const stats = getGearStats(item);
                          const check = canDonateItemToGuildVault(item, hero.equipped);
                          const vaultFull = vaultItems.length >= GUILD_VAULT_MAX_ITEMS;

                          return (
                            <div
                              key={item.id}
                              className="p-3 bg-[#121624] border border-[#343e5c] flex items-center justify-between gap-2.5"
                            >
                              <div className="flex items-center gap-2.5 min-w-0">
                                <div className="w-9 h-9 bg-[#1c2236] border border-[#343e5c] flex items-center justify-center shrink-0">
                                  <GearPixelIcon
                                    slot={item.slot}
                                    rarity={rarityKey}
                                    size={24}
                                  />
                                </div>
                                <div className="min-w-0">
                                  <div className="flex items-center gap-1.5">
                                    <span className="text-xs font-bold text-white truncate">
                                      {item.nameVi}
                                      {item.upgradeLevel > 0
                                        ? ` +${item.upgradeLevel}`
                                        : ''}
                                    </span>
                                    <span
                                      className={`px-1 py-0.5 text-[9px] font-bold border shrink-0 ${rarityStyle.badge}`}
                                    >
                                      {rarityStyle.labelVi}
                                    </span>
                                  </div>
                                  <div className="text-[10px] font-mono-num text-slate-400">
                                    {SLOT_LABELS_VI[item.slot]}
                                    {stats.atk > 0 ? ` · +${stats.atk} ATK` : ''}
                                    {stats.hp > 0 ? ` · +${stats.hp} HP` : ''}
                                    {stats.def > 0 ? ` · +${stats.def} DEF` : ''}
                                  </div>
                                </div>
                              </div>

                              {check.allowed ? (
                                <button
                                  type="button"
                                  disabled={vaultBusyId !== null || vaultFull}
                                  onClick={() => void handleDonateItem(item)}
                                  className={`pixel-btn px-2.5 py-1.5 text-[11px] font-bold whitespace-nowrap shrink-0 ${
                                    vaultFull
                                      ? 'bg-[#1c2236] border-[#343e5c] text-slate-500 cursor-not-allowed'
                                      : 'bg-amber-500 hover:bg-amber-400 text-[#121624] cursor-pointer'
                                  }`}
                                >
                                  {vaultBusyId === item.id
                                    ? 'Đang gửi...'
                                    : `Quyên Góp (+${check.points}đ)`}
                                </button>
                              ) : (
                                <span
                                  title={check.reasonVi}
                                  className="px-2 py-1 text-[10px] font-bold bg-rose-950/60 border border-rose-500/60 text-rose-300 shrink-0"
                                >
                                  Khóa Legendary
                                </span>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* ==================== TAB ĐỘT KÍCH BOSS BANG HỘI ==================== */}
              {inGuildTab === 'raid' && (
                <div className="space-y-4">
                  {raidWarning && (
                    <div className="p-3 bg-amber-950/60 border border-amber-400/70 text-amber-200 text-xs flex items-start gap-2">
                      <AlertTriangle className="w-4 h-4 text-amber-300 shrink-0 mt-0.5" />
                      <span>{raidWarning}</span>
                    </div>
                  )}

                  {raidStage === 'LOBBY' && (
                    <>
                      <div className="p-4 sm:p-5 bg-[#1c2236] border-2 border-rose-500/75 space-y-4">
                        {raidLoading || !guildRaid ? (
                          <div className="py-10 flex items-center justify-center gap-2 text-xs text-slate-400">
                            <Loader2 className="w-5 h-5 animate-spin text-rose-400" />
                            <span>Đang triệu hồi Boss Đột Kích Bang tuần này...</span>
                          </div>
                        ) : (
                          <>
                            <div className="flex flex-col sm:flex-row items-center gap-5">
                              <div className="shrink-0 animate-sprite-bob p-2 bg-[#121624] border-2 border-rose-500/60">
                                <MonsterSprite
                                  sprite={guildRaid.bossSprite}
                                  size={92}
                                />
                              </div>

                              <div className="flex-1 w-full space-y-2.5">
                                <div className="flex flex-wrap items-start justify-between gap-2">
                                  <div>
                                    <div className="inline-flex items-center gap-1.5 text-[10px] font-mono-num text-amber-300 mb-0.5">
                                      <Clock className="w-3 h-3" />
                                      <span>
                                        Tuần {guildRaid.weekKey} · {resetCountdownVi}
                                      </span>
                                    </div>
                                    <h3 className="font-pixel text-sm sm:text-base text-white">
                                      {guildRaid.bossName}
                                    </h3>
                                    <p className="text-xs text-slate-400">
                                      {guildRaid.bossSubtitle}
                                    </p>
                                  </div>

                                  <div className="flex items-center gap-2">
                                    <span className="px-2.5 py-1 text-xs font-mono-num font-bold bg-[#121624] border border-sky-400/70 text-sky-300">
                                      Lượt hôm nay: {remainingRaidAttacks}/
                                      {GUILD_RAID_DAILY_ATTACK_LIMIT}
                                    </span>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        myGuild && void fetchGuildRaid(myGuild.id)
                                      }
                                      className="p-1.5 bg-[#121624] border border-[#343e5c] hover:border-amber-400 text-slate-300 hover:text-white cursor-pointer"
                                      title="Làm mới máu Boss Bang"
                                    >
                                      <RefreshCw className="w-3.5 h-3.5" />
                                    </button>
                                  </div>
                                </div>

                                {/* Thanh máu Boss Bang 80,000 HP */}
                                <div className="space-y-1">
                                  <div className="flex items-center justify-between text-xs font-mono-num">
                                    <span className="font-bold text-rose-300">
                                      {isGuildBossDefeated
                                        ? 'BOSS BANG ĐÃ BỊ HẠ GỤC!'
                                        : 'HP BOSS ĐỘT KÍCH BANG'}
                                    </span>
                                    <span className="text-white font-bold">
                                      {guildRaid.currentHp.toLocaleString('vi-VN')} /{' '}
                                      {guildRaid.maxHp.toLocaleString('vi-VN')} (
                                      {raidHpPct.toFixed(1)}%)
                                    </span>
                                  </div>
                                  <div className="h-4 bg-[#121624] border-2 border-rose-500/70 overflow-hidden">
                                    <div
                                      className={`h-full transition-all duration-500 ${
                                        isGuildBossDefeated
                                          ? 'bg-emerald-500'
                                          : 'bg-gradient-to-r from-rose-600 via-rose-500 to-amber-400'
                                      }`}
                                      style={{ width: `${raidHpPct}%` }}
                                    />
                                  </div>
                                </div>

                                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                                  <span className="text-xs text-slate-300">
                                    Lực chiến hiện tại:{' '}
                                    <strong className="font-mono-num text-amber-300">
                                      ATK {heroStats.atk}
                                    </strong>
                                    {activeBorrowedItem && (
                                      <span className="ml-1.5 px-1.5 py-0.5 text-[10px] bg-emerald-950/80 border border-emerald-400/60 text-emerald-300">
                                        +Đồ Mượn Kho Bang
                                      </span>
                                    )}
                                  </span>

                                  <button
                                    type="button"
                                    disabled={
                                      remainingRaidAttacks <= 0 ||
                                      isGuildBossDefeated ||
                                      busy
                                    }
                                    onClick={handleStartGuildRaid}
                                    className={`pixel-btn px-4 py-2 text-xs font-pixel font-bold inline-flex items-center gap-2 whitespace-nowrap ${
                                      remainingRaidAttacks <= 0 ||
                                      isGuildBossDefeated
                                        ? 'bg-[#121624] border-[#343e5c] text-slate-500 cursor-not-allowed'
                                        : 'bg-rose-500 hover:bg-rose-400 text-white cursor-pointer'
                                    }`}
                                  >
                                    <Swords className="w-4 h-4" />
                                    <span>
                                      {isGuildBossDefeated
                                        ? 'Boss Đã Bị Hạ Gục'
                                        : remainingRaidAttacks <= 0
                                          ? 'Hết Lượt Hôm Nay (0/2)'
                                          : `Tấn Công Boss Bang (${GUILD_RAID_ROUNDS} Hiệp)`}
                                    </span>
                                  </button>
                                </div>
                              </div>
                            </div>

                            {/* Rương Bang Hội (+250 Vàng, +10 Mảnh, +2 Cuộn) */}
                            <div
                              className={`p-3.5 border-2 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                                canClaimGuildRaidChest
                                  ? 'bg-amber-950/50 border-amber-400 shadow-[0_0_20px_rgba(251,191,36,0.22)]'
                                  : 'bg-[#121624] border-[#343e5c]'
                              }`}
                            >
                              <div className="space-y-0.5">
                                <div className="flex items-center gap-1.5 font-pixel text-xs text-amber-300">
                                  <Gift className="w-4 h-4" />
                                  <span>Rương Chiến Công Bang Hội</span>
                                </div>
                                <p className="text-[11px] text-slate-300">
                                  {guildRaidAlreadyClaimed
                                    ? `Bạn đã nhận Rương Bang Hội tuần ${raidWeekKey}.`
                                    : isGuildBossDefeated
                                      ? 'Boss Bang đã gục ngã! Bấm nhận ngay phần thưởng chiến công của cả Bang.'
                                      : 'Hợp sức cùng thành viên Bang hạ gục 80.000 HP Boss tuần để mở Rương Bang Hội!'}
                                </p>
                              </div>

                              <button
                                type="button"
                                disabled={!canClaimGuildRaidChest}
                                onClick={handleClaimGuildRaidChest}
                                className={`pixel-btn px-3.5 py-2 text-xs font-bold inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 ${
                                  canClaimGuildRaidChest
                                    ? 'bg-amber-400 hover:bg-amber-300 text-[#121624] border-yellow-200 cursor-pointer animate-pulse'
                                    : 'bg-[#1c2236] border-[#343e5c] text-slate-500 cursor-not-allowed'
                                }`}
                              >
                                {guildRaidAlreadyClaimed ? (
                                  <>
                                    <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                                    <span>Đã Nhận Tuần Này</span>
                                  </>
                                ) : (
                                  <>
                                    <Ticket className="w-3.5 h-3.5" />
                                    <span>
                                      Nhận Rương Bang Hội (+250 Vàng, +10 Mảnh, +2 Cuộn)
                                    </span>
                                  </>
                                )}
                              </button>
                            </div>
                          </>
                        )}
                      </div>

                      {/* Bảng xếp hạng đóng góp sát thương nội bộ Bang */}
                      <div className="p-4 bg-[#1c2236] border-2 border-[#343e5c] space-y-3">
                        <div className="flex items-center justify-between border-b border-[#343e5c] pb-2">
                          <h4 className="font-pixel text-xs text-amber-300 flex items-center gap-2">
                            <Crown className="w-4 h-4" />
                            <span>BẢNG ĐÓNG GÓP SÁT THƯƠNG NỘI BỘ BANG</span>
                          </h4>
                          <span className="text-[11px] font-mono-num text-slate-400">
                            {guildRaid?.contributors.length ?? 0} thành viên tham chiến
                          </span>
                        </div>

                        {!guildRaid || guildRaid.contributors.length === 0 ? (
                          <p className="text-xs text-slate-400 py-4 text-center">
                            Chưa có thành viên nào tấn công Boss Bang tuần này. Hãy là người khai hỏa đầu tiên!
                          </p>
                        ) : (
                          <div className="space-y-1.5">
                            {guildRaid.contributors.map((entry, idx) => {
                              const isMe = entry.syncCode === syncCode;
                              return (
                                <div
                                  key={`${entry.syncCode}_${idx}`}
                                  className={`px-3 py-2 border flex items-center justify-between gap-2 text-xs ${
                                    isMe
                                      ? 'bg-rose-950/45 border-rose-400/70'
                                      : 'bg-[#121624] border-[#2e3856]'
                                  }`}
                                >
                                  <div className="flex items-center gap-2.5 min-w-0">
                                    <span className="font-pixel text-xs text-amber-300 w-6 text-center shrink-0">
                                      #{idx + 1}
                                    </span>
                                    <span className="font-bold text-white truncate">
                                      {entry.playerName}
                                    </span>
                                    {isMe && (
                                      <span className="px-1.5 py-0.5 text-[10px] bg-rose-500/25 border border-rose-400 text-rose-200 font-bold">
                                        BẠN
                                      </span>
                                    )}
                                  </div>
                                  <div className="font-mono-num shrink-0">
                                    <strong className="text-amber-300">
                                      {entry.totalDamage.toLocaleString('vi-VN')} DMG
                                    </strong>
                                    <span className="text-[10px] text-slate-400 ml-1.5">
                                      ({entry.attacksCount} lượt)
                                    </span>
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    </>
                  )}

                  {/* Trận Đột Kích Boss Bang 8 Hiệp */}
                  {raidStage === 'FIGHT' && currentRaidQuestion && (
                    <div className="space-y-4">
                      <div className="grid grid-cols-3 gap-2.5 text-center">
                        <div className="p-2.5 bg-[#1c2236] border border-[#343e5c]">
                          <div className="text-[10px] text-slate-400 uppercase">
                            Hiệp Đột Kích
                          </div>
                          <div className="font-pixel text-sm text-white mt-0.5">
                            {raidRoundIdx + 1}/{raidQuestions.length}
                          </div>
                        </div>
                        <div className="p-2.5 bg-[#1c2236] border border-amber-400/60">
                          <div className="text-[10px] text-amber-300 uppercase">
                            Sát Thương Đợt Này
                          </div>
                          <div className="font-pixel text-sm text-amber-300 font-mono-num mt-0.5">
                            {raidSessionDamage.toLocaleString('vi-VN')}
                          </div>
                        </div>
                        <div className="p-2.5 bg-[#1c2236] border border-rose-400/60">
                          <div className="text-[10px] text-rose-300 uppercase">
                            Combo
                          </div>
                          <div className="font-pixel text-sm text-rose-300 mt-0.5">
                            x{raidCombo}
                          </div>
                        </div>
                      </div>

                      <div className="p-3 bg-[#1c2236] border border-[#343e5c] space-y-1.5">
                        <div className="flex items-center justify-between text-xs">
                          <span className="text-slate-200 inline-flex items-center gap-1.5 font-semibold">
                            <Flame className="w-3.5 h-3.5 text-rose-400" />
                            {guildRaid?.bossName ?? 'Boss Bang Hội'}
                          </span>
                          <span className="font-mono-num font-bold text-sky-300">
                            {(raidTimeLeftMs / 1000).toFixed(1)}s
                          </span>
                        </div>
                        <div className="h-2.5 bg-[#121624] overflow-hidden">
                          <div
                            className={`h-full transition-all duration-75 ${
                              raidTimePct > 50
                                ? 'bg-emerald-400'
                                : raidTimePct > 25
                                  ? 'bg-amber-400'
                                  : 'bg-rose-500'
                            }`}
                            style={{ width: `${raidTimePct}%` }}
                          />
                        </div>
                      </div>

                      <div className="p-4 sm:p-5 bg-[#1c2236] border-2 border-rose-400/70 space-y-4">
                        {currentRaidQuestion.passage && (
                          <p className="p-3 bg-[#121624] border border-[#343e5c] text-xs sm:text-sm text-slate-200 leading-relaxed">
                            {currentRaidQuestion.passage}
                          </p>
                        )}
                        <div className="font-semibold text-sm sm:text-base text-white">
                          {currentRaidQuestion.question}
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                          {currentRaidQuestion.options.map((opt, idx) => {
                            let btnStyle =
                              'bg-[#121624] hover:bg-[#262e47] border-[#343e5c] hover:border-rose-400 text-slate-100';
                            if (raidRoundLocked) {
                              if (idx === currentRaidQuestion.correctIndex) {
                                btnStyle =
                                  'bg-emerald-900/70 border-emerald-400 text-emerald-100';
                              } else if (idx === raidPickedOption) {
                                btnStyle =
                                  'bg-rose-900/70 border-rose-400 text-rose-100';
                              } else {
                                btnStyle =
                                  'bg-[#121624] border-[#262f4a] text-slate-500';
                              }
                            }
                            return (
                              <button
                                key={`${currentRaidQuestion.id}_${idx}`}
                                type="button"
                                disabled={raidRoundLocked}
                                onClick={() => resolveGuildRaidRound(idx, false)}
                                className={`p-3 border-2 text-left text-xs sm:text-sm font-medium transition-colors cursor-pointer disabled:cursor-default flex items-start gap-2 ${btnStyle}`}
                              >
                                <span className="font-pixel text-[11px] text-amber-300 shrink-0 mt-0.5">
                                  {String.fromCharCode(65 + idx)}.
                                </span>
                                <span>{opt}</span>
                              </button>
                            );
                          })}
                        </div>

                        {raidFeedback && (
                          <div className="p-2.5 bg-[#121624] border border-[#343e5c] text-xs text-amber-200 flex items-center gap-2">
                            <Zap className="w-4 h-4 text-amber-400 shrink-0" />
                            <span>{raidFeedback}</span>
                          </div>
                        )}
                      </div>
                    </div>
                  )}

                  {/* Tổng kết đợt Đột Kích 8 Hiệp */}
                  {raidStage === 'SUMMARY' && (
                    <div className="p-5 bg-[#1c2236] border-2 border-amber-400/80 text-center space-y-4">
                      <Sparkles className="w-10 h-10 text-amber-300 mx-auto" />
                      <div className="space-y-1">
                        <h3 className="font-pixel text-sm sm:text-base text-amber-300">
                          HOÀN TẤT ĐỢT ĐỘT KÍCH BOSS BANG (8 HIỆP)!
                        </h3>
                        <p className="text-xs sm:text-sm text-slate-300">
                          Trả lời đúng{' '}
                          <strong className="text-emerald-300">
                            {raidCorrectCount}/{GUILD_RAID_ROUNDS}
                          </strong>{' '}
                          hiệp · Tổng sát thương gây ra:{' '}
                          <strong className="font-mono-num text-amber-300">
                            {lastRaidSubmittedDmg.toLocaleString('vi-VN')} DMG
                          </strong>
                        </p>
                      </div>

                      {raidSubmitting ? (
                        <div className="flex items-center justify-center gap-2 text-xs text-slate-300">
                          <Loader2 className="w-4 h-4 animate-spin text-amber-300" />
                          <span>Đang đồng bộ sát thương lên Boss Bang...</span>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            playClick();
                            setRaidStage('LOBBY');
                          }}
                          className="pixel-btn px-5 py-2.5 bg-amber-500 hover:bg-amber-400 text-[#121624] font-pixel text-xs font-bold cursor-pointer"
                        >
                          Quay Lại Đột Kích Bang
                        </button>
                      )}
                    </div>
                  )}
                </div>
              )}

              {/* ==================== TAB TOP 20 BANG HỘI ==================== */}
              {inGuildTab === 'ranking' && (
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
