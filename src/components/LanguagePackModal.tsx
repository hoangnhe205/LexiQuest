import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  Globe,
  Loader2,
  Package,
  Swords,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { useI18n } from '../contexts/I18nContext';
import type { EncounterNode } from '../types/game';
import type { LanguagePackManifest } from '../types/languagePack';
import {
  BUILTIN_LANGUAGE_PACK_MANIFESTS,
  buildLanguagePackEncounter,
  buildSampleCustomPackTemplate,
  deleteCustomLanguagePack,
  getShowReadingHintPreference,
  loadCustomLanguagePacks,
  loadLanguagePackById,
  loadPackProgress,
  saveCustomLanguagePack,
  setActiveLanguagePackId,
  setShowReadingHintPreference,
  toPackManifest,
  validateCustomLanguagePack,
} from '../utils/languagePacks';
import { playClick } from '../utils/sfx8bit';

interface LanguagePackModalProps {
  activePackId: string;
  onSelectActivePackId: (packId: string) => void;
  onStartPackBattle: (encounter: EncounterNode, packId: string) => void;
  onOpenEnglishCampaign: () => void;
  onClose: () => void;
}

const CJK_FONT_STYLE: React.CSSProperties = {
  fontFamily:
    "'Noto Sans JP', 'Hiragino Sans', 'Yu Gothic', 'Meiryo', 'Noto Sans SC', 'PingFang SC', 'Microsoft YaHei', system-ui, sans-serif",
};

function getPackFlag(manifest: LanguagePackManifest): string {
  if (manifest.id === 'en-cefr') return '🇬🇧';
  if (manifest.targetLang === 'ja') return '🇯🇵';
  if (manifest.targetLang === 'zh') return '🇨🇳';
  return '📦';
}

export const LanguagePackModal: React.FC<LanguagePackModalProps> = ({
  activePackId,
  onSelectActivePackId,
  onStartPackBattle,
  onOpenEnglishCampaign,
  onClose,
}) => {
  const { lang, t } = useI18n();
  const [customPacks, setCustomPacks] = useState(() => loadCustomLanguagePacks());
  const [selectedPackId, setSelectedPackId] = useState<string>(
    activePackId || 'ja-jlpt'
  );
  const [selectedLevel, setSelectedLevel] = useState<string>('all');
  const [showReadingHint, setShowReadingHint] = useState<boolean>(() =>
    getShowReadingHintPreference()
  );
  const [launching, setLaunching] = useState(false);
  const [importErrors, setImportErrors] = useState<string[]>([]);
  const [importSuccess, setImportSuccess] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [onClose]);

  const customManifests = useMemo(
    () => customPacks.map(toPackManifest),
    [customPacks]
  );

  const allManifests = useMemo(
    () => [...BUILTIN_LANGUAGE_PACK_MANIFESTS, ...customManifests],
    [customManifests]
  );

  const selectedManifest = useMemo(
    () =>
      allManifests.find((m) => m.id === selectedPackId) ??
      BUILTIN_LANGUAGE_PACK_MANIFESTS[0],
    [allManifests, selectedPackId]
  );

  const handleSelectPackCard = (packId: string) => {
    playClick();
    setSelectedPackId(packId);
    setSelectedLevel('all');
    setImportErrors([]);
  };

  const handleToggleReadingHint = () => {
    playClick();
    setShowReadingHint((prev) => {
      const next = !prev;
      setShowReadingHintPreference(next);
      return next;
    });
  };

  const handleLaunchBattle = async () => {
    playClick();
    if (selectedManifest.id === 'en-cefr') {
      setActiveLanguagePackId('en-cefr');
      onSelectActivePackId('en-cefr');
      onOpenEnglishCampaign();
      return;
    }

    setLaunching(true);
    setImportErrors([]);
    try {
      const pack = await loadLanguagePackById(selectedManifest.id);
      if (!pack || pack.items.length === 0) {
        setImportErrors([
          lang === 'en'
            ? 'Could not load this language pack.'
            : 'Không thể tải dữ liệu gói ngôn ngữ này.',
        ]);
        return;
      }

      const progress = loadPackProgress(pack.id);
      const encounter = buildLanguagePackEncounter(pack, {
        levelTag: selectedLevel,
        count: 8,
        uiLanguage: lang,
        showReadingHintDefault: showReadingHint,
        excludeIds: progress.seenItemIds.slice(-16),
      });

      setActiveLanguagePackId(pack.id);
      onSelectActivePackId(pack.id);
      onStartPackBattle(encounter, pack.id);
    } finally {
      setLaunching(false);
    }
  };

  const handleDownloadTemplate = () => {
    playClick();
    const template = buildSampleCustomPackTemplate();
    const json = JSON.stringify(template, null, 2);
    const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${template.id}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    playClick();
    setImportErrors([]);
    setImportSuccess(null);

    try {
      const text = await file.text();
      const validation = validateCustomLanguagePack(text);
      if (!validation.ok) {
        setImportErrors(validation.errors);
        return;
      }
      const nextPacks = saveCustomLanguagePack(validation.pack);
      setCustomPacks(nextPacks);
      setSelectedPackId(validation.pack.id);
      setSelectedLevel('all');
      setImportSuccess(
        t('langPack.importSuccess', {
          name: lang === 'en' ? validation.pack.nameEn : validation.pack.nameVi,
          count: validation.pack.items.length,
        })
      );
    } catch {
      setImportErrors([
        lang === 'en'
          ? 'Could not read the selected file.'
          : 'Không thể đọc tệp JSON đã chọn.',
      ]);
    }
  };

  const handleDeleteCustom = (packId: string) => {
    playClick();
    const next = deleteCustomLanguagePack(packId);
    setCustomPacks(next);
    if (selectedPackId === packId) {
      setSelectedPackId('ja-jlpt');
      setSelectedLevel('all');
    }
    if (activePackId === packId) {
      onSelectActivePackId('en-cefr');
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-2 sm:p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label={t('langPack.modalTitle')}
      data-testid="language-pack-modal"
    >
      <div className="pixel-panel w-full max-w-5xl max-h-[92vh] overflow-y-auto bg-[#121624] border-2 border-cyan-400/85 p-4 sm:p-6 space-y-5 shadow-[0_18px_48px_rgba(0,0,0,0.85)]">
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b-2 border-[#2c3654] pb-3.5">
          <div className="space-y-1 min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <Globe className="w-5 h-5 text-cyan-300 shrink-0" aria-hidden="true" />
              <h2 className="font-pixel text-sm sm:text-base text-cyan-300">
                {t('langPack.modalTitle')}
              </h2>
            </div>
            <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
              {t('langPack.modalSubtitle')}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t('langPack.closeAria')}
            className="pixel-btn p-2 bg-[#1c2236] hover:bg-[#262e47] border-[#343e5c] text-slate-200 cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        {/* Built-in Language Packs */}
        <div className="space-y-2.5">
          <h3 className="text-xs font-pixel uppercase text-amber-300">
            {t('langPack.builtInSection')}
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {BUILTIN_LANGUAGE_PACK_MANIFESTS.map((manifest) => {
              const selected = selectedManifest.id === manifest.id;
              const progress = loadPackProgress(manifest.id);
              return (
                <button
                  key={manifest.id}
                  type="button"
                  data-testid={`lang-pack-card-${manifest.id}`}
                  onClick={() => handleSelectPackCard(manifest.id)}
                  className={`p-4 text-left border-2 transition-colors cursor-pointer flex flex-col justify-between gap-3 ${
                    selected
                      ? 'bg-[#1b2740] border-amber-400 shadow-[0_0_16px_rgba(251,191,36,0.2)]'
                      : 'bg-[#161c2e] border-[#2e3856] hover:border-cyan-400/65'
                  }`}
                >
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xl" aria-hidden="true">
                        {getPackFlag(manifest)}
                      </span>
                      <span className="px-2 py-0.5 text-[10px] font-mono-num font-bold bg-[#0f1320] border border-cyan-400/60 text-cyan-200">
                        {manifest.badge} · {manifest.speechLocale}
                      </span>
                    </div>
                    <div>
                      <div className="font-bold text-sm text-white">
                        {lang === 'en' ? manifest.nameEn : manifest.nameVi}
                      </div>
                      <div
                        className="text-xs text-amber-300 font-semibold mt-0.5"
                        style={CJK_FONT_STYLE}
                      >
                        {manifest.nativeName}
                      </div>
                    </div>
                    <p className="text-[11px] text-slate-300 leading-relaxed">
                      {lang === 'en'
                        ? manifest.descriptionEn
                        : manifest.descriptionVi}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-1.5 pt-2 border-t border-[#2c3654] text-[10px] font-mono-num text-slate-300">
                    <span>
                      {manifest.id === 'en-cefr'
                        ? 'A1–B2 · 108 stages'
                        : t('langPack.itemsUnit', { count: manifest.itemCount })}
                    </span>
                    {manifest.id !== 'en-cefr' && (
                      <span className="text-emerald-300">
                        {t('langPack.progressLabel', {
                          mastered: progress.masteredItemIds.length,
                          total: manifest.itemCount,
                          wins: progress.battlesWon,
                        })}
                      </span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Custom Imported Packs */}
        <div className="space-y-2.5">
          <h3 className="text-xs font-pixel uppercase text-emerald-300">
            {t('langPack.customSection')} ({customManifests.length})
          </h3>
          {customManifests.length === 0 ? (
            <div className="p-3 bg-[#151a2b] border border-dashed border-[#343e5c] text-xs text-slate-400">
              {t('langPack.customEmpty')}
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {customManifests.map((manifest) => {
                const selected = selectedManifest.id === manifest.id;
                const progress = loadPackProgress(manifest.id);
                return (
                  <div
                    key={manifest.id}
                    className={`p-3.5 border-2 flex items-start justify-between gap-3 ${
                      selected
                        ? 'bg-[#1b2740] border-emerald-400'
                        : 'bg-[#161c2e] border-[#2e3856]'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => handleSelectPackCard(manifest.id)}
                      className="text-left flex-1 min-w-0 space-y-1 cursor-pointer"
                    >
                      <div className="flex flex-wrap items-center gap-2">
                        <Package
                          className="w-4 h-4 text-emerald-300 shrink-0"
                          aria-hidden="true"
                        />
                        <span className="font-bold text-sm text-white truncate">
                          {lang === 'en' ? manifest.nameEn : manifest.nameVi}
                        </span>
                        <span className="px-1.5 py-0.5 text-[10px] font-mono-num bg-[#0f1320] border border-emerald-400/60 text-emerald-200">
                          {manifest.badge} · {manifest.itemCount}
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-300 font-mono-num">
                        {t('langPack.progressLabel', {
                          mastered: progress.masteredItemIds.length,
                          total: manifest.itemCount,
                          wins: progress.battlesWon,
                        })}
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteCustom(manifest.id)}
                      title={t('langPack.deletePackBtn')}
                      className="pixel-btn px-2 py-1.5 bg-rose-950/60 hover:bg-rose-900/80 border-rose-400/60 text-rose-200 text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer shrink-0"
                    >
                      <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>{t('langPack.deletePackBtn')}</span>
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Selected Pack Launch Bar */}
        <section className="p-4 bg-[#161c2e] border-2 border-[#343e5c] space-y-4">
          {selectedManifest.id !== 'en-cefr' ? (
            <>
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                <div className="space-y-2">
                  <span className="block text-xs font-bold text-slate-200">
                    {t('langPack.levelFilterLabel')}:{' '}
                    <span className="text-amber-300" style={CJK_FONT_STYLE}>
                      {selectedManifest.nativeName}
                    </span>
                  </span>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        playClick();
                        setSelectedLevel('all');
                      }}
                      className={`pixel-btn px-3 py-1.5 text-xs font-bold cursor-pointer ${
                        selectedLevel === 'all'
                          ? 'bg-cyan-500 text-[#121624] border-cyan-300'
                          : 'bg-[#121624] border-[#343e5c] text-slate-200 hover:border-cyan-400/60'
                      }`}
                    >
                      {t('langPack.levelAll')}
                    </button>
                    {selectedManifest.levels.map((lvl) => (
                      <button
                        key={lvl}
                        type="button"
                        data-testid={`lang-pack-level-${lvl.replace(/\s+/g, '-')}`}
                        onClick={() => {
                          playClick();
                          setSelectedLevel(lvl);
                        }}
                        className={`pixel-btn px-3 py-1.5 text-xs font-mono-num font-bold cursor-pointer ${
                          selectedLevel === lvl
                            ? 'bg-amber-500 text-[#121624] border-amber-300'
                            : 'bg-[#121624] border-[#343e5c] text-slate-200 hover:border-amber-400/60'
                        }`}
                      >
                        {lvl}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Toggle Reading Hint */}
                <button
                  type="button"
                  role="switch"
                  aria-checked={showReadingHint}
                  data-testid="lang-pack-reading-toggle"
                  onClick={handleToggleReadingHint}
                  className={`p-3 border-2 text-left transition-colors cursor-pointer max-w-sm ${
                    showReadingHint
                      ? 'bg-emerald-950/50 border-emerald-400 text-emerald-100'
                      : 'bg-[#121624] border-[#343e5c] text-slate-300'
                  }`}
                >
                  <div className="flex items-center justify-between gap-3">
                    <span className="text-xs font-bold">
                      {t('langPack.showReadingToggle')}
                    </span>
                    <span
                      className={`px-2 py-0.5 text-[10px] font-mono-num font-bold border ${
                        showReadingHint
                          ? 'bg-emerald-500 text-[#121624] border-emerald-200'
                          : 'bg-[#1c2236] text-slate-400 border-[#343e5c]'
                      }`}
                    >
                      {showReadingHint ? 'ON' : 'OFF'}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-300 mt-1">
                    {t('langPack.showReadingDesc')}
                  </p>
                </button>
              </div>
            </>
          ) : (
            <p className="text-xs sm:text-sm text-slate-300">
              {lang === 'en'
                ? selectedManifest.descriptionEn
                : selectedManifest.descriptionVi}
            </p>
          )}

          <div className="flex justify-end">
            <button
              type="button"
              disabled={launching}
              data-testid="lang-pack-start-battle"
              onClick={() => void handleLaunchBattle()}
              className="pixel-btn inline-flex items-center justify-center gap-2 px-5 py-3 bg-amber-500 hover:bg-amber-400 text-[#121624] text-xs sm:text-sm font-bold cursor-pointer disabled:opacity-60"
            >
              {launching ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                  <span>{t('langPack.loadingPack')}</span>
                </>
              ) : selectedManifest.id === 'en-cefr' ? (
                <span>{t('langPack.openEnglishCampaignBtn')}</span>
              ) : (
                <>
                  <Swords className="w-4 h-4" aria-hidden="true" />
                  <span>{t('langPack.startBattleBtn')}</span>
                </>
              )}
            </button>
          </div>
        </section>

        {/* Import / Export Custom JSON Pack */}
        <section className="p-4 bg-[#151a2b] border border-[#343e5c] space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h3 className="text-xs font-pixel text-sky-300">
              {t('langPack.importExportTitle')}
            </h3>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                data-testid="lang-pack-download-template"
                onClick={handleDownloadTemplate}
                className="pixel-btn inline-flex items-center gap-1.5 px-3 py-2 bg-[#1c2236] hover:bg-[#262e47] border-[#43507a] text-sky-200 text-xs font-bold cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{t('langPack.downloadTemplateBtn')}</span>
              </button>
              <button
                type="button"
                data-testid="lang-pack-import-btn"
                onClick={() => fileInputRef.current?.click()}
                className="pixel-btn inline-flex items-center gap-1.5 px-3 py-2 bg-emerald-600 hover:bg-emerald-500 border-emerald-300 text-white text-xs font-bold cursor-pointer"
              >
                <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{t('langPack.importJsonBtn')}</span>
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept=".json,application/json"
                className="hidden"
                onChange={(e) => void handleImportFile(e)}
              />
            </div>
          </div>

          {importSuccess && (
            <div className="p-3 bg-emerald-950/60 border border-emerald-400 text-emerald-200 text-xs flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{importSuccess}</span>
            </div>
          )}

          {importErrors.length > 0 && (
            <div
              role="alert"
              className="p-3 bg-rose-950/70 border border-rose-400 text-rose-200 text-xs space-y-1"
            >
              <div className="flex items-center gap-2 font-bold">
                <AlertTriangle className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>{t('langPack.importErrorTitle')}</span>
              </div>
              <ul className="list-disc list-inside space-y-0.5">
                {importErrors.map((err, i) => (
                  <li key={i}>{err}</li>
                ))}
              </ul>
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
