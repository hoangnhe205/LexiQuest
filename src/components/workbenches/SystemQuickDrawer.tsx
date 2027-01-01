import React from 'react';
import { Download, Keyboard, Maximize2, Minimize2, Vibrate, Zap } from 'lucide-react';
import { useI18n } from '../../contexts/I18nContext';
import type { EncounterNode, HeroSaveState } from '../../types/game';
import { playClick } from '../../utils/sfx8bit';
import { LanguagePackModal } from '../LanguagePackModal';
import { AudioControlsModal } from '../AudioControlsModal';
import { CloudSaveModal } from '../CloudSaveModal';
import { SpriteStudioModal } from '../SpriteStudioModal';
import { WorkbenchShell } from './WorkbenchShell';

export interface SystemQuickDrawerProps {
  activeTab: string;
  onSelectTab: (tabId: string) => void;
  onClose: () => void;
  isInert: boolean;
  hero: HeroSaveState;
  activeLanguagePackId: string;
  onSelectActiveLanguagePackId: (packId: string) => void;
  onStartPackBattle: (encounter: EncounterNode, packId: string) => void;
  onOpenEnglishCampaign: () => void;
  isGamepadConnected: boolean;
  gamepadName: string | null;
  isFullscreen: boolean;
  onToggleFullscreen: () => void;
  onSaveRestored: () => void;
  onSyncCodeUpdated: (syncCode: string, updatedAt: string) => void;
  onApplyPulledHero: (
    rawHeroState: Partial<HeroSaveState>,
    syncCode: string,
    updatedAt: string
  ) => void;
  canInstallPwa: boolean;
  onInstallPwa: () => void;
  onChangeGraphicsMode: (mode: 'procedural' | 'spritesheet') => void;
  onToggleParallax: (enabled: boolean) => void;
  onToggleFastBattleMode: () => void;
  onToggleHotkeyHints: () => void;
  onToggleHaptics: () => void;
  urgentTabId?: string | null;
}

export const SystemQuickDrawer: React.FC<SystemQuickDrawerProps> = ({
  activeTab,
  onSelectTab,
  onClose,
  isInert,
  hero,
  activeLanguagePackId,
  onSelectActiveLanguagePackId,
  onStartPackBattle,
  onOpenEnglishCampaign,
  isGamepadConnected,
  gamepadName,
  isFullscreen,
  onToggleFullscreen,
  onSaveRestored,
  onSyncCodeUpdated,
  onApplyPulledHero,
  canInstallPwa,
  onInstallPwa,
  onChangeGraphicsMode,
  onToggleParallax,
  onToggleFastBattleMode,
  onToggleHotkeyHints,
  onToggleHaptics,
  urgentTabId,
}) => {
  const { lang, setLang } = useI18n();

  return (
    <WorkbenchShell
      workbenchId="system"
      activeTab={activeTab}
      onSelectTab={onSelectTab}
      onClose={onClose}
      isInert={isInert}
      variant="drawer"
      urgentTabId={urgentTabId}
    >
      {activeTab === 'language' && (
        <div className="space-y-4">
          {/* UI Language Toggle */}
          <div className="pixel-panel p-3 bg-[#161c2e] border-[#343e5c] flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="text-xs font-pixel text-amber-300">
                {lang === 'en' ? 'Interface Language' : 'Ngôn Ngữ Giao Diện'}
              </div>
              <div className="text-[11px] text-slate-400">
                {lang === 'en'
                  ? 'Switches labels and tooltips between Vietnamese & English.'
                  : 'Đổi nhãn & hướng dẫn giao diện giữa Tiếng Việt và English.'}
              </div>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                data-testid="system-ui-lang-vi"
                onClick={() => {
                  playClick();
                  setLang('vi');
                }}
                className={`px-3 py-1.5 text-xs font-pixel border cursor-pointer ${
                  lang === 'vi'
                    ? 'bg-amber-500 border-amber-200 text-[#121624]'
                    : 'bg-[#121624] border-[#343e5c] text-slate-300'
                }`}
              >
                VI
              </button>
              <button
                type="button"
                data-testid="system-ui-lang-en"
                onClick={() => {
                  playClick();
                  setLang('en');
                }}
                className={`px-3 py-1.5 text-xs font-pixel border cursor-pointer ${
                  lang === 'en'
                    ? 'bg-amber-500 border-amber-200 text-[#121624]'
                    : 'bg-[#121624] border-[#343e5c] text-slate-300'
                }`}
              >
                EN
              </button>
            </div>
          </div>

          {/* Language Packs (EN / JA / ZH / Custom JSON) */}
          <div className="workbench-modal-host">
            <LanguagePackModal
              activePackId={activeLanguagePackId}
              onSelectActivePackId={onSelectActiveLanguagePackId}
              onStartPackBattle={onStartPackBattle}
              onOpenEnglishCampaign={onOpenEnglishCampaign}
              onClose={onClose}
            />
          </div>
        </div>
      )}

      {activeTab === 'audio_input' && (
        <div className="workbench-modal-host">
          <AudioControlsModal
            isGamepadConnected={isGamepadConnected}
            gamepadName={gamepadName}
            isFullscreen={isFullscreen}
            onToggleFullscreen={onToggleFullscreen}
            onSaveRestored={onSaveRestored}
            onClose={onClose}
          />
        </div>
      )}

      {activeTab === 'cloud_save' && (
        <div className="space-y-4">
          {canInstallPwa && (
            <div className="pixel-panel p-3 bg-emerald-950/50 border-emerald-400/70 flex flex-wrap items-center justify-between gap-2">
              <div className="text-xs text-emerald-100">
                <strong className="font-pixel text-emerald-300 block">
                  {lang === 'en' ? 'Install LexiQuest PWA' : 'Cài đặt ứng dụng PWA'}
                </strong>
                <span className="text-[11px] text-emerald-200/80">
                  {lang === 'en'
                    ? 'Play faster & study offline on desktop or mobile.'
                    : 'Mở nhanh & học ngoại tuyến trên máy tính hoặc điện thoại.'}
                </span>
              </div>
              <button
                type="button"
                onClick={onInstallPwa}
                className="pixel-btn inline-flex items-center gap-1.5 px-3 py-1.5 bg-emerald-500 hover:bg-emerald-400 text-[#121624] text-xs font-bold cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" aria-hidden="true" />
                {lang === 'en' ? 'Install' : 'Cài App'}
              </button>
            </div>
          )}

          <div className="workbench-modal-host">
            <CloudSaveModal
              hero={hero}
              onSyncCodeUpdated={onSyncCodeUpdated}
              onApplyPulledHero={onApplyPulledHero}
              onClose={onClose}
            />
          </div>
        </div>
      )}

      {activeTab === 'visual_a11y' && (
        <div className="space-y-4">
          {/* Quick Accessibility Toggles */}
          <div className="pixel-panel p-3 bg-[#161c2e] border-[#343e5c] grid grid-cols-1 sm:grid-cols-2 gap-2">
            <button
              type="button"
              onClick={onToggleFastBattleMode}
              className={`flex items-center justify-between gap-2 px-3 py-2 border text-xs font-bold cursor-pointer ${
                hero.fastBattleMode
                  ? 'bg-amber-950/70 border-amber-400 text-amber-200'
                  : 'bg-[#121624] border-[#343e5c] text-slate-300'
              }`}
            >
              <span className="inline-flex items-center gap-1.5">
                <Zap className="w-3.5 h-3.5" aria-hidden="true" />
                {lang === 'en' ? 'Fast Battle' : 'Đánh Nhanh'}
              </span>
              <span>{hero.fastBattleMode ? 'ON' : 'OFF'}</span>
            </button>

            <button
              type="button"
              onClick={onToggleHotkeyHints}
              className={`flex items-center justify-between gap-2 px-3 py-2 border text-xs font-bold cursor-pointer ${
                hero.showHotkeyHints !== false
                  ? 'bg-sky-950/70 border-sky-400 text-sky-200'
                  : 'bg-[#121624] border-[#343e5c] text-slate-300'
              }`}
            >
              <span className="inline-flex items-center gap-1.5">
                <Keyboard className="w-3.5 h-3.5" aria-hidden="true" />
                {lang === 'en' ? 'Hotkey Hints' : 'Gợi Ý Phím'}
              </span>
              <span>{hero.showHotkeyHints !== false ? 'ON' : 'OFF'}</span>
            </button>

            <button
              type="button"
              onClick={onToggleHaptics}
              className={`flex items-center justify-between gap-2 px-3 py-2 border text-xs font-bold cursor-pointer ${
                hero.hapticsEnabled !== false
                  ? 'bg-emerald-950/70 border-emerald-400 text-emerald-200'
                  : 'bg-[#121624] border-[#343e5c] text-slate-300'
              }`}
            >
              <span className="inline-flex items-center gap-1.5">
                <Vibrate className="w-3.5 h-3.5" aria-hidden="true" />
                {lang === 'en' ? 'Haptics' : 'Rung Phản Hồi'}
              </span>
              <span>{hero.hapticsEnabled !== false ? 'ON' : 'OFF'}</span>
            </button>

            <button
              type="button"
              onClick={onToggleFullscreen}
              className="flex items-center justify-between gap-2 px-3 py-2 bg-[#121624] hover:bg-[#1e2640] border border-[#343e5c] text-slate-200 text-xs font-bold cursor-pointer"
            >
              <span className="inline-flex items-center gap-1.5">
                {isFullscreen ? (
                  <Minimize2 className="w-3.5 h-3.5" aria-hidden="true" />
                ) : (
                  <Maximize2 className="w-3.5 h-3.5" aria-hidden="true" />
                )}
                {lang === 'en' ? 'Fullscreen (F11)' : 'Toàn Màn Hình'}
              </span>
              <span>{isFullscreen ? 'ON' : 'OFF'}</span>
            </button>
          </div>

          <div className="workbench-modal-host">
            <SpriteStudioModal
              graphicsMode={hero.graphicsMode ?? 'spritesheet'}
              parallaxEnabled={hero.parallaxEnabled ?? true}
              onChangeGraphicsMode={onChangeGraphicsMode}
              onToggleParallax={onToggleParallax}
              onClose={onClose}
            />
          </div>
        </div>
      )}
    </WorkbenchShell>
  );
};
