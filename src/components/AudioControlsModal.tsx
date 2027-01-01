import React, { useEffect, useRef, useState } from 'react';
import {
  Download,
  Gamepad2,
  Headphones,
  Keyboard,
  Maximize2,
  Minimize2,
  Music,
  RotateCcw,
  Save,
  Upload,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { useI18n } from '../contexts/I18nContext';
import {
  DEFAULT_AUDIO_MIXER_SETTINGS,
  getEffectiveChannelVolume,
  loadAudioMixerSettings,
  saveAudioMixerSettings,
  subscribeAudioMixer,
  updateAudioMixerSettings,
  type AudioMixerSettings,
} from '../utils/audioMixer';
import { bgm8bit } from '../utils/bgm8bit';
import {
  applyHeroSaveBundle,
  buildDesktopSaveFilename,
  exportHeroSaveBundle,
  parseAndValidateHeroSaveBundle,
} from '../utils/desktopRuntime';
import { triggerJsonDownload } from '../utils/saveRescue';
import { playClick, playForgeSuccess } from '../utils/sfx8bit';
import { speakWithBrowserTts } from '../utils/speechTts';

export interface AudioControlsModalProps {
  onClose: () => void;
  isGamepadConnected?: boolean;
  gamepadName?: string | null;
  isFullscreen?: boolean;
  onToggleFullscreen?: () => void;
  onSaveRestored?: (restoredCount: number) => void;
}

export const AudioControlsModal: React.FC<AudioControlsModalProps> = ({
  onClose,
  isGamepadConnected = false,
  gamepadName = null,
  isFullscreen = false,
  onToggleFullscreen,
  onSaveRestored,
}) => {
  const { t } = useI18n();
  const [settings, setSettings] = useState<AudioMixerSettings>(() =>
    loadAudioMixerSettings()
  );
  const [saveNotice, setSaveNotice] = useState<{
    kind: 'success' | 'error';
    message: string;
  } | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    return subscribeAudioMixer((next) => setSettings(next));
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const handlePatch = (patch: Partial<AudioMixerSettings>) => {
    const next = updateAudioMixerSettings(patch);
    setSettings(next);
  };

  const handleReset = () => {
    const next = saveAudioMixerSettings({ ...DEFAULT_AUDIO_MIXER_SETTINGS });
    setSettings(next);
    playClick();
  };

  const handleTestBgm = () => {
    bgm8bit.unlockAudio();
    if (!settings.muted && settings.bgmVolume > 0) {
      bgm8bit.setEnabled(true);
      if (bgm8bit.getVolume() <= 0.01) {
        bgm8bit.setVolume(0.25);
      }
      bgm8bit.playTheme(bgm8bit.getTheme());
    }
    playClick();
  };

  const handleTestSfx = () => {
    playForgeSuccess();
  };

  const handleTestVoice = () => {
    speakWithBrowserTts('Welcome to LexiQuest!', {
      locale: 'en-US',
      rate: 0.95,
    });
  };

  const handleExportSave = () => {
    const bundle = exportHeroSaveBundle();
    const filename = buildDesktopSaveFilename();
    const count = Object.keys(bundle.payload).length;
    const jsonContent = JSON.stringify(bundle, null, 2);
    triggerJsonDownload(filename, jsonContent);
    playForgeSuccess();
    setSaveNotice({
      kind: 'success',
      message: t('desktop.saveExportSuccess', { filename, count }),
    });
  };

  const handleImportFileChange = async (
    event: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    try {
      const rawText = await file.text();
      const parsed = parseAndValidateHeroSaveBundle(rawText);
      if (!parsed.ok) {
        setSaveNotice({
          kind: 'error',
          message: t('desktop.saveImportError', { reason: parsed.error }),
        });
        return;
      }

      const appliedCount = applyHeroSaveBundle(parsed.bundle);
      setSettings(loadAudioMixerSettings());
      playForgeSuccess();
      onSaveRestored?.(appliedCount);
      setSaveNotice({
        kind: 'success',
        message: t('desktop.saveImportSuccess', { count: appliedCount }),
      });
    } catch {
      setSaveNotice({
        kind: 'error',
        message: t('desktop.saveReadError'),
      });
    }
  };

  const bgmPct = Math.round(getEffectiveChannelVolume(settings, 'bgm') * 100);
  const sfxPct = Math.round(getEffectiveChannelVolume(settings, 'sfx') * 100);
  const voicePct = Math.round(getEffectiveChannelVolume(settings, 'voice') * 100);

  const controlsRows = [
    {
      gamepad: 'A / ✕',
      keyboard: '1 / Q',
      action: t('controls.actionOption1'),
    },
    {
      gamepad: 'B / ○',
      keyboard: '2 / W',
      action: t('controls.actionOption2'),
    },
    {
      gamepad: 'X / □',
      keyboard: '3 / E',
      action: t('controls.actionOption3'),
    },
    {
      gamepad: 'Y / △',
      keyboard: '4 / R',
      action: t('controls.actionOption4'),
    },
    {
      gamepad: 'LB / L1',
      keyboard: 'Space',
      action: t('controls.actionAudioReplay'),
    },
    {
      gamepad: 'RB / R1',
      keyboard: 'H',
      action: t('controls.actionPeekScaffolding'),
    },
    {
      gamepad: 'LT / L2',
      keyboard: 'F',
      action: t('controls.actionLiveMana'),
    },
    {
      gamepad: '—',
      keyboard: 'C',
      action: t('controls.actionLanguageWeapon'),
    },
    {
      gamepad: 'A / B (pairs)',
      keyboard: 'V',
      action: t('controls.actionToneBlade'),
    },
    {
      gamepad: '—',
      keyboard: 'B',
      action: t('controls.actionCelestialBrush'),
    },
    {
      gamepad: 'Select / Back',
      keyboard: 'Tab',
      action: t('controls.actionCycleStance'),
    },
    {
      gamepad: 'D-Pad / L-Stick',
      keyboard: '← ↑ ↓ →',
      action: t('controls.actionNavigate'),
    },
    {
      gamepad: 'Start / Options',
      keyboard: 'Esc / H',
      action: t('controls.actionCancelHint'),
    },
    {
      gamepad: '—',
      keyboard: 'F11',
      action: t('controls.actionFullscreen'),
    },
  ];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={t('audio.modalTitle')}
      data-testid="audio-controls-modal"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-3 sm:p-4 backdrop-blur-sm"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="pixel-panel w-full max-w-2xl bg-[#121624] border-2 border-amber-400/80 p-4 sm:p-6 space-y-5 max-h-[90vh] overflow-y-auto shadow-[0_16px_48px_rgba(0,0,0,0.85)]">
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b-2 border-[#343e5c] pb-3">
          <div className="space-y-1 min-w-0">
            <h2 className="font-pixel text-sm sm:text-base text-amber-300 flex items-center gap-2">
              <Volume2 className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span className="truncate">{t('audio.modalTitle')}</span>
            </h2>
            <p className="text-xs text-slate-300">{t('audio.modalSubtitle')}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t('audio.closeAria')}
            className="pixel-btn p-2 bg-[#1c2236] hover:bg-[#262e47] border-[#43507a] text-slate-200 cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        {/* Master Mute + Reset + Gamepad Status */}
        <div className="flex flex-wrap items-center justify-between gap-2 bg-[#181e30] border border-[#343e5c] px-3.5 py-2.5">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              data-testid="audio-master-mute-btn"
              onClick={() => handlePatch({ muted: !settings.muted })}
              className={`pixel-btn inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold cursor-pointer ${
                settings.muted
                  ? 'bg-rose-950/80 border-rose-400 text-rose-200'
                  : 'bg-emerald-950/60 border-emerald-400/70 text-emerald-200'
              }`}
            >
              {settings.muted ? (
                <VolumeX className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              ) : (
                <Volume2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              )}
              <span>
                {settings.muted ? t('audio.masterMuted') : t('audio.masterOn')}
              </span>
            </button>

            <button
              type="button"
              onClick={handleReset}
              className="pixel-btn inline-flex items-center gap-1.5 px-2.5 py-1.5 bg-[#1c2236] hover:bg-[#262e47] border-[#43507a] text-slate-200 text-xs font-bold cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>{t('audio.resetBtn')}</span>
            </button>

            {onToggleFullscreen && (
              <button
                type="button"
                data-testid="audio-modal-fullscreen-btn"
                onClick={onToggleFullscreen}
                aria-pressed={isFullscreen}
                className={`pixel-btn inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-bold cursor-pointer ${
                  isFullscreen
                    ? 'bg-cyan-950/70 border-cyan-400/75 text-cyan-200'
                    : 'bg-[#1c2236] hover:bg-[#262e47] border-[#43507a] text-slate-200'
                }`}
              >
                {isFullscreen ? (
                  <Minimize2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                ) : (
                  <Maximize2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                )}
                <span>
                  {isFullscreen
                    ? t('desktop.exitFullscreenBtn')
                    : t('desktop.fullscreenBtn')}
                </span>
              </button>
            )}
          </div>

          <div
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-bold border ${
              isGamepadConnected
                ? 'bg-emerald-950/70 border-emerald-400/70 text-emerald-200'
                : 'bg-[#121624] border-[#343e5c] text-slate-400'
            }`}
            title={gamepadName ?? undefined}
          >
            <Gamepad2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>
              {isGamepadConnected
                ? t('gamepad.statusConnected')
                : t('gamepad.statusDisconnected')}
            </span>
          </div>
        </div>

        {/* 3 Independent Channel Sliders */}
        <div className="space-y-3">
          {/* BGM */}
          <div className="bg-[#181e30] border border-[#343e5c] p-3.5 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="mixer-bgm-slider"
                className="flex items-center gap-2 text-xs sm:text-sm font-bold text-amber-300"
              >
                <Music className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>{t('audio.bgmLabel')}</span>
              </label>
              <div className="flex items-center gap-2">
                <span
                  data-testid="audio-bgm-pct"
                  className="font-mono-num text-xs font-bold text-white w-10 text-right"
                >
                  {bgmPct}%
                </span>
                <button
                  type="button"
                  onClick={handleTestBgm}
                  className="pixel-btn px-2 py-1 bg-[#1c2236] hover:bg-[#262e47] border-amber-400/60 text-amber-200 text-[10px] font-bold cursor-pointer"
                >
                  {t('audio.testBtn')}
                </button>
              </div>
            </div>
            <input
              id="mixer-bgm-slider"
              data-testid="audio-bgm-slider"
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={settings.bgmVolume}
              onChange={(e) =>
                handlePatch({ bgmVolume: Number(e.target.value), muted: false })
              }
              className="w-full h-2 accent-amber-400 cursor-pointer"
            />
          </div>

          {/* SFX */}
          <div className="bg-[#181e30] border border-[#343e5c] p-3.5 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="mixer-sfx-slider"
                className="flex items-center gap-2 text-xs sm:text-sm font-bold text-sky-300"
              >
                <Volume2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>{t('audio.sfxLabel')}</span>
              </label>
              <div className="flex items-center gap-2">
                <span
                  data-testid="audio-sfx-pct"
                  className="font-mono-num text-xs font-bold text-white w-10 text-right"
                >
                  {sfxPct}%
                </span>
                <button
                  type="button"
                  onClick={handleTestSfx}
                  className="pixel-btn px-2 py-1 bg-[#1c2236] hover:bg-[#262e47] border-sky-400/60 text-sky-200 text-[10px] font-bold cursor-pointer"
                >
                  {t('audio.testBtn')}
                </button>
              </div>
            </div>
            <input
              id="mixer-sfx-slider"
              data-testid="audio-sfx-slider"
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={settings.sfxVolume}
              onChange={(e) =>
                handlePatch({ sfxVolume: Number(e.target.value), muted: false })
              }
              className="w-full h-2 accent-sky-400 cursor-pointer"
            />
          </div>

          {/* Voice / TTS */}
          <div className="bg-[#181e30] border border-[#343e5c] p-3.5 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="mixer-voice-slider"
                className="flex items-center gap-2 text-xs sm:text-sm font-bold text-emerald-300"
              >
                <Headphones className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>{t('audio.voiceLabel')}</span>
              </label>
              <div className="flex items-center gap-2">
                <span
                  data-testid="audio-voice-pct"
                  className="font-mono-num text-xs font-bold text-white w-10 text-right"
                >
                  {voicePct}%
                </span>
                <button
                  type="button"
                  onClick={handleTestVoice}
                  className="pixel-btn px-2 py-1 bg-[#1c2236] hover:bg-[#262e47] border-emerald-400/60 text-emerald-200 text-[10px] font-bold cursor-pointer"
                >
                  {t('audio.testBtn')}
                </button>
              </div>
            </div>
            <input
              id="mixer-voice-slider"
              data-testid="audio-voice-slider"
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={settings.voiceVolume}
              onChange={(e) =>
                handlePatch({ voiceVolume: Number(e.target.value), muted: false })
              }
              className="w-full h-2 accent-emerald-400 cursor-pointer"
            />
          </div>
        </div>

        {/* Local Save Backup & Restore */}
        <section
          data-testid="local-save-backup-section"
          className="bg-[#181e30] border border-[#343e5c] p-3.5 space-y-2.5"
        >
          <div className="space-y-1">
            <h3 className="font-pixel text-xs text-amber-300 flex items-center gap-2">
              <Save className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{t('desktop.saveBackupTitle')}</span>
            </h3>
            <p className="text-xs text-slate-300 leading-relaxed">
              {t('desktop.saveBackupDesc')}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              data-testid="save-export-btn"
              onClick={handleExportSave}
              className="pixel-btn inline-flex items-center gap-1.5 px-3 py-1.5 bg-amber-500/20 hover:bg-amber-500/30 border-amber-400/75 text-amber-200 text-xs font-bold cursor-pointer"
            >
              <Download className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>{t('desktop.exportSaveBtn')}</span>
            </button>

            <button
              type="button"
              data-testid="save-import-btn"
              onClick={() => fileInputRef.current?.click()}
              className="pixel-btn inline-flex items-center gap-1.5 px-3 py-1.5 bg-sky-500/20 hover:bg-sky-500/30 border-sky-400/75 text-sky-200 text-xs font-bold cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>{t('desktop.importSaveBtn')}</span>
            </button>

            <input
              ref={fileInputRef}
              type="file"
              accept=".json,application/json"
              data-testid="save-import-input"
              onChange={(e) => void handleImportFileChange(e)}
              className="hidden"
            />
          </div>

          {saveNotice && (
            <div
              role={saveNotice.kind === 'error' ? 'alert' : 'status'}
              data-testid="save-backup-notice"
              className={`px-3 py-2 text-xs border ${
                saveNotice.kind === 'success'
                  ? 'bg-emerald-950/70 border-emerald-400/70 text-emerald-200'
                  : 'bg-rose-950/70 border-rose-400/70 text-rose-200'
              }`}
            >
              {saveNotice.message}
            </div>
          )}
        </section>

        {/* Keyboard & Gamepad Quick Reference */}
        <section className="space-y-2.5 pt-1 border-t border-[#343e5c]">
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-pixel text-xs text-cyan-300 flex items-center gap-2">
              <Keyboard className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{t('controls.sectionTitle')}</span>
            </h3>
            <span className="text-[10px] font-mono-num text-slate-400">
              Xbox / PlayStation / PC
            </span>
          </div>

          <div className="overflow-x-auto border border-[#343e5c] bg-[#161c2e]">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#1c2236] text-slate-300 border-b border-[#343e5c]">
                <tr>
                  <th className="px-3 py-2 font-bold">
                    {t('controls.colGamepad')}
                  </th>
                  <th className="px-3 py-2 font-bold">
                    {t('controls.colKeyboard')}
                  </th>
                  <th className="px-3 py-2 font-bold">
                    {t('controls.colAction')}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#252e47]">
                {controlsRows.map((row) => (
                  <tr key={`${row.gamepad}-${row.keyboard}`} className="hover:bg-[#1c2236]/60">
                    <td className="px-3 py-1.5 font-mono-num font-bold text-amber-300 whitespace-nowrap">
                      [{row.gamepad}]
                    </td>
                    <td className="px-3 py-1.5 font-mono-num text-sky-300 whitespace-nowrap">
                      {row.keyboard}
                    </td>
                    <td className="px-3 py-1.5 text-slate-200">{row.action}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </div>
  );
};

export default AudioControlsModal;
