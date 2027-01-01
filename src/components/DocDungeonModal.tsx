import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  BookMarked,
  Check,
  CheckCircle2,
  Coins,
  Copy,
  Crown,
  FileText,
  Flame,
  Gamepad2,
  KeyRound,
  Link2,
  Loader2,
  QrCode,
  RefreshCw,
  Share2,
  Skull,
  Sparkles,
  Swords,
  Trophy,
  Users,
  X,
} from 'lucide-react';
import type { EncounterNode } from '../types/game';
import { useI18n } from '../contexts/I18nContext';
import { apiUrl } from '../utils/apiConfig';
import {
  buildDocDungeonEncounter,
  buildFallbackDocDungeon,
  DOC_DUNGEON_MAX_LENGTH,
  DOC_DUNGEON_MIN_LENGTH,
  DOC_DUNGEON_REWARDS,
  DOC_DUNGEON_SAMPLES,
  type DocBossArchetype,
  type DocDungeonDifficulty,
  type DocDungeonKeyTerm,
  type DocDungeonResult,
} from '../utils/docDungeon';
import { playClick, playLevelUp } from '../utils/sfx8bit';
import { getOrCreateCommunitySyncCode } from '../utils/community';
import {
  useGamepadInterceptor,
  useOptionalInputModality,
} from '../context/SpatialNavProvider';
import {
  buildMobileHandoffUrl,
  buildSyncQrMatrix,
} from '../utils/gamepadFallbacks';

interface SharedLeaderboardEntry {
  playerName: string;
  score: number;
  accuracy: number;
  clearedAt: string;
}

interface LoadedSharedDungeon {
  code: string;
  dungeon: DocDungeonResult;
  authorName: string;
  playCount: number;
  leaderboard: SharedLeaderboardEntry[];
}

interface DocDungeonModalProps {
  onStartEncounter: (encounter: EncounterNode) => void;
  onSaveKeyTermsToLexicon: (
    terms: DocDungeonKeyTerm[],
    sourceTitleVi: string
  ) => number;
  onClose: () => void;
  initialShareCode?: string | null;
  defaultAuthorName?: string;
}

const ARCHETYPE_BADGE_VI: Record<DocBossArchetype, string> = {
  clockwork: '⚙️ Cổ Máy Cổ Ngữ',
  wraith: '👻 Bóng Ma Tri Thức',
  dragon_boss: '🐉 Hỏa Long Văn Bản',
  undead_knight: '🛡️ Kỵ Sĩ Cổ Thư',
  dummy_golem: '🗿 Golem Bản Thảo',
};

const ARCHETYPE_BADGE_EN: Record<DocBossArchetype, string> = {
  clockwork: '⚙️ Clockwork Archivist',
  wraith: '👻 Cipher Wraith',
  dragon_boss: '🐉 Wyrm of Lore',
  undead_knight: '🛡️ Codex Knight',
  dummy_golem: '🗿 Draft Golem',
};

const DIFFICULTY_OPTIONS: readonly {
  id: DocDungeonDifficulty;
  label: string;
  descVi: string;
  descEn: string;
}[] = [
  { id: 'A2-B1', label: 'A2–B1', descVi: 'Cơ bản / TOEIC', descEn: 'Foundation / TOEIC' },
  { id: 'B1-B2', label: 'B1–B2', descVi: 'Trung cấp / Công việc', descEn: 'Intermediate / Work' },
  { id: 'B2-C1', label: 'B2–C1', descVi: 'Chuyên sâu / Học thuật', descEn: 'Advanced / Academic' },
];

const SHARE_CODE_REGEX = /^[A-HJ-NP-Z2-9]{6}$/;
const PUBLIC_SHARE_ORIGIN = 'https://lexiquest-1.onrender.com';

function normalizeInputCode(raw: string): string {
  return String(raw ?? '')
    .trim()
    .replace(/[\s-]+/g, '')
    .toUpperCase()
    .slice(0, 6);
}

export const DocDungeonModal: React.FC<DocDungeonModalProps> = ({
  onStartEncounter,
  onSaveKeyTermsToLexicon,
  onClose,
  initialShareCode = null,
  defaultAuthorName = 'Scholar',
}) => {
  const { lang, t } = useI18n();
  const inputCtx = useOptionalInputModality();
  const normalizedInitialCode = initialShareCode
    ? normalizeInputCode(initialShareCode)
    : '';

  const [activeTab, setActiveTab] = useState<'create' | 'join'>(
    normalizedInitialCode.length === 6 ? 'join' : 'create'
  );
  const [handoffOpen, setHandoffOpen] = useState<boolean>(
    () => inputCtx?.modality === 'gamepad'
  );
  const [handoffStatus, setHandoffStatus] = useState<string | null>(null);
  const [handoffRefreshing, setHandoffRefreshing] = useState(false);
  const syncCode = React.useMemo(() => getOrCreateCommunitySyncCode(), []);
  const handoffUrl = React.useMemo(
    () => buildMobileHandoffUrl(PUBLIC_SHARE_ORIGIN, syncCode),
    [syncCode]
  );
  const qrMatrix = React.useMemo(
    () => buildSyncQrMatrix(handoffUrl, 21),
    [handoffUrl]
  );

  useEffect(() => {
    if (inputCtx?.modality === 'gamepad') {
      setHandoffOpen(true);
    }
  }, [inputCtx?.modality]);

  const handleRefreshHandoff = useCallback(async () => {
    if (handoffRefreshing) return;
    playClick();
    setHandoffRefreshing(true);
    try {
      const res = await fetch(
        apiUrl(`/api/captured-words/${encodeURIComponent(syncCode)}`)
      );
      const data = await res.json().catch(() => ({}));
      const count = Array.isArray(data?.words) ? data.words.length : 0;
      setHandoffStatus(
        lang === 'en'
          ? `Synced ${count} captured item(s) from mobile / extension.`
          : `Đã đồng bộ ${count} mục từ điện thoại / Chrome Extension.`
      );
    } catch {
      setHandoffStatus(
        lang === 'en'
          ? 'Offline mode — waiting for connection to sync.'
          : 'Đang ngoại tuyến — chờ kết nối để đồng bộ.'
      );
    } finally {
      setHandoffRefreshing(false);
    }
  }, [handoffRefreshing, syncCode, lang]);

  useGamepadInterceptor('doc-dungeon-handoff', handoffOpen, (action) => {
    if (action === 'TOGGLE_READING' || action === 'TAB_NEXT') {
      void handleRefreshHandoff();
      return true;
    }
    return false;
  });

  // Tab 1: Create
  const [sourceText, setSourceText] = useState('');
  const [customTitle, setCustomTitle] = useState('');
  const [difficulty, setDifficulty] = useState<DocDungeonDifficulty>('B1-B2');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [generated, setGenerated] = useState<DocDungeonResult | null>(null);
  const [savedTermsCount, setSavedTermsCount] = useState<number | null>(null);

  // Share state
  const [sharing, setSharing] = useState(false);
  const [shareCode, setShareCode] = useState<string | null>(null);
  const [shareError, setShareError] = useState<string | null>(null);
  const [copiedType, setCopiedType] = useState<'code' | 'link' | null>(null);

  // Tab 2: Join by code
  const [joinCodeInput, setJoinCodeInput] = useState(normalizedInitialCode);
  const [joinLoading, setJoinLoading] = useState(false);
  const [joinError, setJoinError] = useState<string | null>(null);
  const [loadedShared, setLoadedShared] = useState<LoadedSharedDungeon | null>(
    null
  );
  const [savedSharedTermsCount, setSavedSharedTermsCount] = useState<
    number | null
  >(null);

  const trimmedLen = sourceText.trim().length;
  const isLengthValid =
    trimmedLen >= DOC_DUNGEON_MIN_LENGTH &&
    trimmedLen <= DOC_DUNGEON_MAX_LENGTH;

  const archetypeBadges =
    lang === 'en' ? ARCHETYPE_BADGE_EN : ARCHETYPE_BADGE_VI;

  const fetchSharedDungeonByCode = useCallback(
    async (rawCode: string) => {
      const code = normalizeInputCode(rawCode);
      if (!SHARE_CODE_REGEX.test(code)) {
        setJoinError(t('docDungeon.invalidCodeError'));
        setLoadedShared(null);
        return;
      }

      setJoinLoading(true);
      setJoinError(null);
      setSavedSharedTermsCount(null);

      try {
        const res = await fetch(
          apiUrl(`/api/doc-dungeon/share/${encodeURIComponent(code)}`)
        );
        const data = await res.json().catch(() => ({}));
        if (!res.ok || !data?.dungeon) {
          setLoadedShared(null);
          setJoinError(t('docDungeon.notFoundError', { code }));
          return;
        }
        setLoadedShared(data as LoadedSharedDungeon);
        playLevelUp();
      } catch {
        setLoadedShared(null);
        setJoinError(t('docDungeon.notFoundError', { code }));
      } finally {
        setJoinLoading(false);
      }
    },
    [t]
  );

  useEffect(() => {
    if (normalizedInitialCode && SHARE_CODE_REGEX.test(normalizedInitialCode)) {
      setActiveTab('join');
      setJoinCodeInput(normalizedInitialCode);
      void fetchSharedDungeonByCode(normalizedInitialCode);
    }
  }, [normalizedInitialCode, fetchSharedDungeonByCode]);

  const handleApplySample = (
    sampleId: 'api_cloud' | 'toeic_office' | 'ai_tech'
  ) => {
    const sample = DOC_DUNGEON_SAMPLES.find((s) => s.id === sampleId);
    if (!sample) return;
    playClick();
    setSourceText(sample.sourceText);
    setCustomTitle(sample.titleVi);
    setDifficulty(sample.difficulty);
    setErrorMsg(null);
    setGenerated(null);
    setSavedTermsCount(null);
    setShareCode(null);
    setShareError(null);
  };

  const handleGenerate = async () => {
    const trimmed = sourceText.trim();
    if (trimmed.length < DOC_DUNGEON_MIN_LENGTH) {
      setErrorMsg(
        lang === 'en'
          ? `Text must be at least ${DOC_DUNGEON_MIN_LENGTH} characters (currently ${trimmed.length}).`
          : `Văn bản cần tối thiểu ${DOC_DUNGEON_MIN_LENGTH} ký tự để AI phân tích đầy đủ ngữ cảnh (hiện tại: ${trimmed.length}).`
      );
      return;
    }
    if (trimmed.length > DOC_DUNGEON_MAX_LENGTH) {
      setErrorMsg(
        lang === 'en'
          ? `Text exceeds the ${DOC_DUNGEON_MAX_LENGTH} character limit (currently ${trimmed.length}).`
          : `Văn bản vượt quá giới hạn ${DOC_DUNGEON_MAX_LENGTH} ký tự (hiện tại: ${trimmed.length}). Hãy cắt bớt đoạn dài nhé.`
      );
      return;
    }

    playClick();
    setLoading(true);
    setErrorMsg(null);
    setSavedTermsCount(null);
    setShareCode(null);
    setShareError(null);

    try {
      const res = await fetch(apiUrl('/api/doc-dungeon/generate'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sourceText: trimmed,
          difficulty,
          customTitle: customTitle.trim() || undefined,
          uiLanguage: lang,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        if (res.status === 400 && typeof data?.error === 'string') {
          setErrorMsg(data.error);
          return;
        }
        const fallback = buildFallbackDocDungeon(
          trimmed,
          customTitle.trim() || undefined,
          difficulty,
          lang
        );
        setGenerated(fallback);
        playLevelUp();
        return;
      }

      setGenerated(data as DocDungeonResult);
      playLevelUp();
    } catch {
      const fallback = buildFallbackDocDungeon(
        trimmed,
        customTitle.trim() || undefined,
        difficulty,
        lang
      );
      setGenerated(fallback);
      playLevelUp();
    } finally {
      setLoading(false);
    }
  };

  const handleShareGenerated = async () => {
    if (!generated || sharing) return;
    playClick();
    setSharing(true);
    setShareError(null);

    try {
      const res = await fetch(apiUrl('/api/doc-dungeon/share'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          dungeon: generated,
          uiLanguage: lang,
          authorName: defaultAuthorName,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.code) {
        setShareError(data?.error || t('docDungeon.shareError'));
        return;
      }
      setShareCode(String(data.code));
      playLevelUp();
    } catch {
      setShareError(t('docDungeon.shareError'));
    } finally {
      setSharing(false);
    }
  };

  const handleCopyShare = async (mode: 'code' | 'link') => {
    if (!shareCode) return;
    playClick();
    const text =
      mode === 'code' ? shareCode : `${PUBLIC_SHARE_ORIGIN}/?dungeon=${shareCode}`;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedType(mode);
      window.setTimeout(() => setCopiedType(null), 1800);
    } catch {
      setShareError(text);
    }
  };

  const handleSaveAllTerms = () => {
    if (!generated || generated.keyTerms.length === 0) return;
    playClick();
    const saved = onSaveKeyTermsToLexicon(
      generated.keyTerms,
      generated.dungeonTitleVi
    );
    setSavedTermsCount(saved);
  };

  const handleSaveSharedTerms = () => {
    if (!loadedShared || loadedShared.dungeon.keyTerms.length === 0) return;
    playClick();
    const saved = onSaveKeyTermsToLexicon(
      loadedShared.dungeon.keyTerms,
      loadedShared.dungeon.dungeonTitleVi
    );
    setSavedSharedTermsCount(saved);
  };

  const handleEnterBattle = () => {
    if (!generated) return;
    playClick();
    const encounter = buildDocDungeonEncounter(generated, sourceText, {
      sharedDungeonCode: shareCode ?? undefined,
      uiLanguage: lang,
    });
    onStartEncounter(encounter);
    onClose();
  };

  const handleEnterSharedBattle = () => {
    if (!loadedShared) return;
    playClick();
    const encounter = buildDocDungeonEncounter(
      loadedShared.dungeon,
      loadedShared.dungeon.summaryVi,
      {
        sharedDungeonCode: loadedShared.code,
        uiLanguage: lang,
      }
    );
    onStartEncounter(encounter);
    onClose();
  };

  const shareFullLink = shareCode
    ? `${PUBLIC_SHARE_ORIGIN}/?dungeon=${shareCode}`
    : '';

  return (
    <div
      className="fixed inset-0 z-50 bg-black/80 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label={t('docDungeon.title')}
    >
      <div className="pixel-panel w-full max-w-4xl bg-[#121624] border-2 border-amber-400/80 shadow-[0_20px_50px_rgba(0,0,0,0.85)] max-h-[92vh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-4 sm:px-6 py-3.5 bg-[#1c2236] border-b-2 border-[#343e5c] flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 bg-amber-500/15 border-2 border-amber-400 flex items-center justify-center text-amber-300 shrink-0">
              <FileText className="w-5 h-5" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="font-pixel text-sm sm:text-base text-amber-300 truncate">
                  {t('docDungeon.title')}
                </h2>
                <span className="px-2 py-0.5 text-[10px] font-mono-num font-bold bg-emerald-950/70 border border-emerald-400/60 text-emerald-300">
                  +{DOC_DUNGEON_REWARDS.gold}G · +{DOC_DUNGEON_REWARDS.runeShards} · +{DOC_DUNGEON_REWARDS.passXp} XP
                </span>
              </div>
              <p className="text-xs text-slate-300 truncate">
                {t('docDungeon.subtitle')}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label={t('docDungeon.closeBtn')}
            className="pixel-btn p-2 bg-[#121624] hover:bg-[#262e47] border-[#43507a] text-slate-300 hover:text-white cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* 2-Tab Navigation Bar */}
        <div className="px-4 sm:px-6 pt-3 bg-[#161c2e] border-b-2 border-[#343e5c] flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => {
              playClick();
              setActiveTab('create');
            }}
            className={`px-4 py-2 text-xs sm:text-sm font-bold border-t-2 border-x-2 cursor-pointer transition-colors ${
              activeTab === 'create'
                ? 'bg-[#121624] border-amber-400 text-amber-300 -mb-[2px]'
                : 'bg-[#1c2236] border-[#343e5c] text-slate-400 hover:text-slate-200'
            }`}
          >
            {t('docDungeon.tabCreate')}
          </button>
          <button
            type="button"
            onClick={() => {
              playClick();
              setActiveTab('join');
            }}
            className={`px-4 py-2 text-xs sm:text-sm font-bold border-t-2 border-x-2 cursor-pointer transition-colors ${
              activeTab === 'join'
                ? 'bg-[#121624] border-cyan-400 text-cyan-300 -mb-[2px]'
                : 'bg-[#1c2236] border-[#343e5c] text-slate-400 hover:text-slate-200'
            }`}
          >
            {t('docDungeon.tabJoin')}
          </button>

          <button
            type="button"
            data-testid="doc-mobile-handoff-toggle"
            onClick={() => {
              playClick();
              setHandoffOpen((v) => !v);
            }}
            className={`ml-auto mb-1.5 px-2.5 py-1 text-[11px] font-bold border inline-flex items-center gap-1.5 cursor-pointer ${
              handoffOpen
                ? 'bg-emerald-500/20 border-emerald-400 text-emerald-200'
                : 'bg-[#121624] border-[#343e5c] text-slate-300 hover:border-emerald-400'
            }`}
          >
            <QrCode className="w-3.5 h-3.5" aria-hidden="true" />
            <span className="hidden sm:inline">{t('fallback.handoffToggleBtn')}</span>
          </button>
        </div>

        {/* Body */}
        <div className="p-4 sm:p-6 overflow-y-auto space-y-5">
          {/* Wave 41 Fallback #5: Mobile QR / 6-Char Sync Code Handoff */}
          {handoffOpen && (
            <div
              data-testid="doc-mobile-handoff-panel"
              className="p-3.5 bg-[#16202e] border-2 border-emerald-400/75 flex flex-col sm:flex-row items-center gap-4"
            >
              <svg
                viewBox={`0 0 ${qrMatrix.length} ${qrMatrix.length}`}
                className="w-24 h-24 bg-white p-1 border border-emerald-300 shrink-0"
                aria-label={`QR ${syncCode}`}
              >
                {qrMatrix.map((row, r) =>
                  row.map((cell, c) =>
                    cell ? (
                      <rect key={`${r}-${c}`} x={c} y={r} width={1} height={1} fill="#0f172a" />
                    ) : null
                  )
                )}
              </svg>
              <div className="flex-1 min-w-0 space-y-1.5 text-center sm:text-left">
                <div className="text-xs font-bold text-emerald-300 inline-flex items-center gap-1.5">
                  <Gamepad2 className="w-4 h-4" aria-hidden="true" />
                  <span>{t('fallback.handoffTitle')}</span>
                </div>
                <div className="font-pixel text-lg sm:text-2xl tracking-[0.25em] text-amber-300">
                  {syncCode}
                </div>
                <div className="text-[11px] font-mono-num text-slate-400 truncate max-w-md">
                  {handoffUrl}
                </div>
                <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2 pt-1">
                  <button
                    type="button"
                    data-testid="doc-handoff-refresh-btn"
                    onClick={() => void handleRefreshHandoff()}
                    disabled={handoffRefreshing}
                    className="pixel-btn inline-flex items-center gap-1.5 px-3 py-1 bg-emerald-500 hover:bg-emerald-400 text-[#121624] text-xs font-bold cursor-pointer disabled:opacity-50"
                  >
                    <RefreshCw
                      className={`w-3.5 h-3.5 ${handoffRefreshing ? 'animate-spin' : ''}`}
                      aria-hidden="true"
                    />
                    <span>
                      [{inputCtx ? inputCtx.getGlyph('TAB_NEXT') : 'RB'}] {t('fallback.handoffRefreshBtn')}
                    </span>
                  </button>
                  {handoffStatus && (
                    <span className="text-[11px] text-emerald-200">{handoffStatus}</span>
                  )}
                </div>
              </div>
            </div>
          )}
          {activeTab === 'create' ? (
            <>
              {/* Quick Samples */}
              <div className="space-y-2">
                <div className="text-xs font-bold text-sky-300 flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{t('docDungeon.samplesLabel')}</span>
                </div>
                <div className="flex flex-wrap gap-2">
                  {DOC_DUNGEON_SAMPLES.map((sample) => (
                    <button
                      key={sample.id}
                      type="button"
                      onClick={() => handleApplySample(sample.id)}
                      className="pixel-btn px-3 py-1.5 bg-[#1c2236] hover:bg-[#262e47] border-[#43507a] hover:border-amber-400/70 text-xs font-semibold text-slate-200 cursor-pointer"
                    >
                      {sample.labelVi} ({sample.difficulty})
                    </button>
                  ))}
                </div>
              </div>

              {/* Input Form */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-2 space-y-1.5">
                  <label
                    htmlFor="doc-dungeon-title"
                    className="block text-xs font-semibold text-slate-300"
                  >
                    {t('docDungeon.titleInputLabel')}
                  </label>
                  <input
                    id="doc-dungeon-title"
                    type="text"
                    maxLength={100}
                    value={customTitle}
                    onChange={(e) => setCustomTitle(e.target.value)}
                    placeholder={t('docDungeon.titlePlaceholder')}
                    className="w-full px-3 py-2 bg-[#1c2236] border-2 border-[#343e5c] focus:border-amber-400 outline-none text-xs sm:text-sm text-white placeholder:text-slate-500"
                  />
                </div>

                <div className="space-y-1.5">
                  <span className="block text-xs font-semibold text-slate-300">
                    {t('docDungeon.cefrLabel')}
                  </span>
                  <div className="grid grid-cols-3 gap-1.5">
                    {DIFFICULTY_OPTIONS.map((opt) => {
                      const active = difficulty === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          title={lang === 'en' ? opt.descEn : opt.descVi}
                          onClick={() => {
                            playClick();
                            setDifficulty(opt.id);
                          }}
                          className={`px-2 py-2 text-xs font-mono-num font-bold border-2 cursor-pointer transition-colors ${
                            active
                              ? 'bg-amber-500/20 border-amber-400 text-amber-200'
                              : 'bg-[#1c2236] border-[#343e5c] text-slate-300 hover:border-slate-400'
                          }`}
                        >
                          {opt.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <label
                    htmlFor="doc-dungeon-source"
                    className="font-semibold text-slate-200"
                  >
                    {t('docDungeon.sourceLabel', { min: DOC_DUNGEON_MIN_LENGTH })}
                  </label>
                  <span
                    className={`font-mono-num font-bold ${
                      isLengthValid ? 'text-emerald-300' : 'text-amber-300'
                    }`}
                  >
                    {t('docDungeon.charsCount', {
                      count: trimmedLen,
                      max: DOC_DUNGEON_MAX_LENGTH,
                    })}
                  </span>
                </div>
                <textarea
                  id="doc-dungeon-source"
                  rows={6}
                  value={sourceText}
                  onChange={(e) => setSourceText(e.target.value)}
                  placeholder={t('docDungeon.sourcePlaceholder')}
                  className="w-full p-3 bg-[#1c2236] border-2 border-[#343e5c] focus:border-amber-400 outline-none text-xs sm:text-sm text-slate-100 leading-relaxed placeholder:text-slate-500 resize-y"
                />
              </div>

              {errorMsg && (
                <div className="p-3 bg-rose-950/60 border border-rose-400/70 text-rose-200 text-xs sm:text-sm flex items-start gap-2">
                  <AlertTriangle className="w-4 h-4 text-rose-300 shrink-0 mt-0.5" />
                  <span>{errorMsg}</span>
                </div>
              )}

              <div className="flex flex-wrap items-center justify-end gap-3">
                <button
                  type="button"
                  disabled={loading}
                  onClick={handleGenerate}
                  className="pixel-btn inline-flex items-center gap-2 px-4 py-2.5 bg-amber-500 hover:bg-amber-400 disabled:opacity-50 text-[#121624] text-xs sm:text-sm font-bold cursor-pointer"
                >
                  {loading ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>{t('docDungeon.generating')}</span>
                    </>
                  ) : (
                    <>
                      <Swords className="w-4 h-4" />
                      <span>{t('docDungeon.generateBtn')}</span>
                    </>
                  )}
                </button>
              </div>

              {/* Preview Result */}
              {generated && (
                <div className="space-y-4 pt-3 border-t-2 border-[#343e5c]">
                  {/* Boss & Summary Card */}
                  <div className="pixel-panel p-4 bg-[#1c2236] border-2 border-amber-400/75 space-y-3">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="flex items-start gap-3">
                        <div className="w-12 h-12 bg-[#121624] border-2 border-rose-400/80 flex items-center justify-center text-rose-300 shrink-0">
                          <Skull className="w-6 h-6" aria-hidden="true" />
                        </div>
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <h3 className="font-pixel text-sm sm:text-base text-amber-300">
                              {generated.dungeonTitleVi}
                            </h3>
                            <span className="px-2 py-0.5 text-[10px] font-mono-num font-bold bg-[#121624] border border-sky-400/60 text-sky-300">
                              {generated.difficulty}
                            </span>
                            {generated.fallback && (
                              <span className="px-2 py-0.5 text-[10px] font-bold bg-amber-950/70 border border-amber-400/60 text-amber-200">
                                {t('docDungeon.localFallback')}
                              </span>
                            )}
                          </div>
                          <div className="flex flex-wrap items-center gap-2 text-xs text-rose-300 font-semibold">
                            <span>Boss: {generated.bossNameVi}</span>
                            <span className="text-slate-500">·</span>
                            <span className="text-slate-300">
                              {archetypeBadges[generated.bossArchetype]}
                            </span>
                            <span className="text-slate-500">·</span>
                            <span className="text-emerald-300 font-mono-num">
                              {t('docDungeon.questionsCount', {
                                count: generated.questions.length,
                              })}
                            </span>
                          </div>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono-num shrink-0">
                        <span className="inline-flex items-center gap-1 px-2 py-1 bg-[#121624] border border-amber-400/60 text-amber-300">
                          <Coins className="w-3.5 h-3.5" />+{DOC_DUNGEON_REWARDS.gold}
                        </span>
                        <span className="inline-flex items-center gap-1 px-2 py-1 bg-[#121624] border border-sky-400/60 text-sky-300">
                          <Sparkles className="w-3.5 h-3.5" />+{DOC_DUNGEON_REWARDS.runeShards}
                        </span>
                        <span className="inline-flex items-center gap-1 px-2 py-1 bg-[#121624] border border-emerald-400/60 text-emerald-300">
                          <Crown className="w-3.5 h-3.5" />+{DOC_DUNGEON_REWARDS.passXp}
                        </span>
                      </div>
                    </div>

                    <p className="text-xs sm:text-sm text-slate-200 leading-relaxed bg-[#121624] border border-[#2c3654] p-3">
                      <strong className="text-amber-300">
                        {t('docDungeon.summaryLabel')}{' '}
                      </strong>
                      {generated.summaryVi}
                    </p>

                    {/* Share Box */}
                    <div className="pt-1 flex flex-col gap-2">
                      {!shareCode ? (
                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            disabled={sharing}
                            onClick={handleShareGenerated}
                            className="pixel-btn inline-flex items-center gap-1.5 px-3.5 py-2 bg-cyan-500/20 hover:bg-cyan-500/30 border-cyan-400 text-cyan-200 text-xs font-bold cursor-pointer disabled:opacity-50"
                          >
                            {sharing ? (
                              <>
                                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                <span>{t('docDungeon.sharing')}</span>
                              </>
                            ) : (
                              <>
                                <Share2 className="w-3.5 h-3.5" />
                                <span>{t('docDungeon.shareBtn')}</span>
                              </>
                            )}
                          </button>
                          {shareError && (
                            <span className="text-xs text-rose-300">
                              {shareError}
                            </span>
                          )}
                        </div>
                      ) : (
                        <div className="p-3 bg-[#121624] border-2 border-cyan-400/80 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                          <div className="space-y-1 min-w-0">
                            <div className="text-[11px] font-semibold text-cyan-300">
                              {t('docDungeon.shareReadyTitle')}
                            </div>
                            <div className="flex flex-wrap items-center gap-2.5">
                              <span className="font-pixel text-base sm:text-lg tracking-[0.22em] text-amber-300">
                                {shareCode}
                              </span>
                              <span className="text-[11px] font-mono-num text-slate-400 truncate max-w-[260px]">
                                {shareFullLink}
                              </span>
                            </div>
                          </div>
                          <div className="flex flex-wrap items-center gap-2 shrink-0">
                            <button
                              type="button"
                              onClick={() => handleCopyShare('code')}
                              className="pixel-btn inline-flex items-center gap-1 px-2.5 py-1.5 bg-[#1c2236] hover:bg-[#262e47] border-amber-400/70 text-amber-200 text-xs font-bold cursor-pointer"
                            >
                              {copiedType === 'code' ? (
                                <Check className="w-3.5 h-3.5 text-emerald-400" />
                              ) : (
                                <Copy className="w-3.5 h-3.5" />
                              )}
                              <span>
                                {copiedType === 'code'
                                  ? t('docDungeon.copied')
                                  : t('docDungeon.copyCode')}
                              </span>
                            </button>
                            <button
                              type="button"
                              onClick={() => handleCopyShare('link')}
                              className="pixel-btn inline-flex items-center gap-1 px-2.5 py-1.5 bg-cyan-500 hover:bg-cyan-400 text-[#121624] text-xs font-bold cursor-pointer"
                            >
                              {copiedType === 'link' ? (
                                <Check className="w-3.5 h-3.5" />
                              ) : (
                                <Link2 className="w-3.5 h-3.5" />
                              )}
                              <span>
                                {copiedType === 'link'
                                  ? t('docDungeon.copied')
                                  : t('docDungeon.copyLink')}
                              </span>
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Extracted Key Terms */}
                  <div className="pixel-panel p-4 bg-[#1c2236] border border-[#343e5c] space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="text-xs sm:text-sm font-bold text-sky-300 flex items-center gap-2">
                        <BookMarked className="w-4 h-4" />
                        <span>
                          {t('docDungeon.keyTermsTitle', {
                            count: generated.keyTerms.length,
                          })}
                        </span>
                      </div>

                      <button
                        type="button"
                        disabled={
                          generated.keyTerms.length === 0 ||
                          savedTermsCount !== null
                        }
                        onClick={handleSaveAllTerms}
                        className={`pixel-btn inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold cursor-pointer ${
                          savedTermsCount !== null
                            ? 'bg-emerald-950/70 border-emerald-400 text-emerald-300'
                            : 'bg-sky-500 hover:bg-sky-400 text-[#121624]'
                        }`}
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>
                          {savedTermsCount !== null
                            ? t('docDungeon.savedTermsBtn', {
                                count: savedTermsCount,
                              })
                            : t('docDungeon.saveTermsBtn')}
                        </span>
                      </button>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      {generated.keyTerms.map((term) => (
                        <div
                          key={term.word}
                          className="p-2.5 bg-[#121624] border border-[#2c3654] space-y-1"
                        >
                          <div className="flex flex-wrap items-baseline justify-between gap-2">
                            <span className="font-bold text-xs sm:text-sm text-amber-300">
                              {term.word}
                            </span>
                            {term.ipa && (
                              <span className="text-[11px] font-mono-num text-slate-400">
                                {term.ipa}
                              </span>
                            )}
                          </div>
                          <div className="text-xs text-emerald-300 font-medium">
                            {term.meaningVi}
                          </div>
                          <div className="text-[11px] text-slate-400 italic leading-snug">
                            &ldquo;{term.contextEn}&rdquo;
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Action Footer */}
                  <div className="flex flex-wrap items-center justify-end gap-3">
                    <button
                      type="button"
                      onClick={onClose}
                      className="pixel-btn px-4 py-2.5 bg-[#1c2236] hover:bg-[#262e47] border-[#43507a] text-slate-200 text-xs sm:text-sm font-semibold cursor-pointer"
                    >
                      {t('docDungeon.closeBtn')}
                    </button>
                    <button
                      type="button"
                      onClick={handleEnterBattle}
                      className="pixel-btn inline-flex items-center gap-2 px-5 py-2.5 bg-gradient-to-r from-rose-600 to-amber-500 hover:from-rose-500 hover:to-amber-400 text-white text-xs sm:text-sm font-bold cursor-pointer shadow-[0_0_20px_rgba(244,63,94,0.3)]"
                    >
                      <Flame className="w-4 h-4" />
                      <span>{t('docDungeon.enterBattleBtn')}</span>
                    </button>
                  </div>
                </div>
              )}
            </>
          ) : (
            /* Tab 2: Join Shared Dungeon by 6-Char Code */
            <div className="space-y-5">
              <div className="p-4 bg-[#1c2236] border-2 border-[#343e5c] space-y-3">
                <label
                  htmlFor="shared-dungeon-code-input"
                  className="block text-xs sm:text-sm font-semibold text-cyan-200"
                >
                  {t('docDungeon.joinPrompt')}
                </label>
                <div className="flex flex-col sm:flex-row gap-2.5">
                  <div className="relative flex-1">
                    <KeyRound className="w-4 h-4 text-cyan-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      id="shared-dungeon-code-input"
                      type="text"
                      maxLength={6}
                      value={joinCodeInput}
                      onChange={(e) =>
                        setJoinCodeInput(normalizeInputCode(e.target.value))
                      }
                      placeholder={t('docDungeon.joinPlaceholder')}
                      className="w-full pl-9 pr-3 py-2.5 bg-[#121624] border-2 border-[#343e5c] focus:border-cyan-400 outline-none font-pixel text-sm sm:text-base tracking-[0.22em] text-amber-300 uppercase"
                    />
                  </div>
                  <button
                    type="button"
                    disabled={joinLoading || joinCodeInput.length !== 6}
                    onClick={() => {
                      playClick();
                      void fetchSharedDungeonByCode(joinCodeInput);
                    }}
                    className="pixel-btn inline-flex items-center justify-center gap-2 px-5 py-2.5 bg-cyan-500 hover:bg-cyan-400 disabled:opacity-45 text-[#121624] text-xs sm:text-sm font-bold whitespace-nowrap cursor-pointer"
                  >
                    {joinLoading ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span>{t('docDungeon.loadingCode')}</span>
                      </>
                    ) : (
                      <span>{t('docDungeon.loadCodeBtn')}</span>
                    )}
                  </button>
                </div>

                {joinError && (
                  <div className="p-3 bg-rose-950/60 border border-rose-400/70 text-rose-200 text-xs sm:text-sm flex items-start gap-2">
                    <AlertTriangle className="w-4 h-4 text-rose-300 shrink-0 mt-0.5" />
                    <span>{joinError}</span>
                  </div>
                )}
              </div>

              {loadedShared && (
                <div className="space-y-4">
                  <div className="pixel-panel p-4 bg-[#1c2236] border-2 border-cyan-400/80 space-y-3">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="flex items-start gap-3">
                        <div className="w-12 h-12 bg-[#121624] border-2 border-rose-400/80 flex items-center justify-center text-rose-300 shrink-0">
                          <Skull className="w-6 h-6" aria-hidden="true" />
                        </div>
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="px-2 py-0.5 text-[11px] font-pixel bg-cyan-500/20 border border-cyan-400 text-cyan-200">
                              #{loadedShared.code}
                            </span>
                            <h3 className="font-pixel text-sm sm:text-base text-amber-300">
                              {loadedShared.dungeon.dungeonTitleVi}
                            </h3>
                            <span className="px-2 py-0.5 text-[10px] font-mono-num font-bold bg-[#121624] border border-sky-400/60 text-sky-300">
                              {loadedShared.dungeon.difficulty}
                            </span>
                          </div>
                          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-300">
                            <span className="text-rose-300 font-semibold">
                              Boss: {loadedShared.dungeon.bossNameVi}
                            </span>
                            <span className="text-slate-500">·</span>
                            <span>
                              {archetypeBadges[loadedShared.dungeon.bossArchetype]}
                            </span>
                            <span className="text-slate-500">·</span>
                            <span>
                              {t('docDungeon.authorLabel', {
                                name: loadedShared.authorName,
                              })}
                            </span>
                            <span className="text-slate-500">·</span>
                            <span className="inline-flex items-center gap-1 text-cyan-300 font-mono-num">
                              <Users className="w-3.5 h-3.5" />
                              {t('docDungeon.playsLabel', {
                                count: loadedShared.playCount,
                              })}
                            </span>
                          </div>
                        </div>
                      </div>
                    </div>

                    <p className="text-xs sm:text-sm text-slate-200 leading-relaxed bg-[#121624] border border-[#2c3654] p-3">
                      {loadedShared.dungeon.summaryVi}
                    </p>

                    {loadedShared.dungeon.keyTerms.length > 0 && (
                      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                        <span className="text-xs text-sky-300 font-semibold">
                          {t('docDungeon.keyTermsTitle', {
                            count: loadedShared.dungeon.keyTerms.length,
                          })}
                        </span>
                        <button
                          type="button"
                          disabled={savedSharedTermsCount !== null}
                          onClick={handleSaveSharedTerms}
                          className={`pixel-btn inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold cursor-pointer ${
                            savedSharedTermsCount !== null
                              ? 'bg-emerald-950/70 border-emerald-400 text-emerald-300'
                              : 'bg-sky-500 hover:bg-sky-400 text-[#121624]'
                          }`}
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>
                            {savedSharedTermsCount !== null
                              ? t('docDungeon.savedTermsBtn', {
                                  count: savedSharedTermsCount,
                                })
                              : t('docDungeon.saveTermsBtn')}
                          </span>
                        </button>
                      </div>
                    )}
                  </div>

                  {/* Top 5 Leaderboard */}
                  <div className="pixel-panel p-4 bg-[#1c2236] border border-[#343e5c] space-y-2.5">
                    <div className="flex items-center gap-2 font-pixel text-xs text-amber-300">
                      <Trophy className="w-4 h-4" />
                      <span>{t('docDungeon.leaderboardTitle')}</span>
                    </div>
                    {loadedShared.leaderboard.length === 0 ? (
                      <p className="text-xs text-slate-400">
                        {t('docDungeon.leaderboardEmpty')}
                      </p>
                    ) : (
                      <div className="space-y-1.5">
                        {loadedShared.leaderboard.map((row, idx) => (
                          <div
                            key={`${row.playerName}-${row.clearedAt}-${idx}`}
                            className="flex items-center justify-between gap-3 px-3 py-2 bg-[#121624] border border-[#2c3654] text-xs font-mono-num"
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              <span
                                className={`font-bold ${
                                  idx === 0
                                    ? 'text-amber-300'
                                    : idx === 1
                                      ? 'text-slate-200'
                                      : idx === 2
                                        ? 'text-orange-300'
                                        : 'text-slate-400'
                                }`}
                              >
                                #{idx + 1}
                              </span>
                              <span className="font-sans font-semibold text-white truncate">
                                {row.playerName}
                              </span>
                            </div>
                            <div className="flex items-center gap-3 shrink-0">
                              <span className="text-emerald-300">
                                {row.accuracy}%
                              </span>
                              <span className="font-bold text-amber-300">
                                {row.score} pts
                              </span>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Action Footer */}
                  <div className="flex flex-wrap items-center justify-end gap-3">
                    <button
                      type="button"
                      onClick={onClose}
                      className="pixel-btn px-4 py-2.5 bg-[#1c2236] hover:bg-[#262e47] border-[#43507a] text-slate-200 text-xs sm:text-sm font-semibold cursor-pointer"
                    >
                      {t('docDungeon.closeBtn')}
                    </button>
                    <button
                      type="button"
                      onClick={handleEnterSharedBattle}
                      className="pixel-btn inline-flex items-center gap-2 px-5 py-2.5 bg-gradient-to-r from-cyan-500 to-emerald-500 hover:from-cyan-400 hover:to-emerald-400 text-[#121624] text-xs sm:text-sm font-bold cursor-pointer"
                    >
                      <Swords className="w-4 h-4" />
                      <span>{t('docDungeon.challengeBtn')}</span>
                    </button>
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
