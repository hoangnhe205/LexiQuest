import React from 'react';
import { Mic, MicOff, Zap } from 'lucide-react';
import { useInertRef } from '../../context/ScreenStackContext';
import { useI18n } from '../../contexts/I18nContext';
import type { FocusOverdrivePreview } from '../../utils/battleViewportLayout';
import {
  MAX_LIVE_MANA,
  type CombatStance,
  type FocusGaugeState,
} from '../../utils/tacticalCombatEngine';
import { SmartTooltip } from '../ui/SmartTooltip';
import { FOCUS_ZONE_TOKENS } from '../../utils/wcagDesignTokens';

export interface BattleLeftWingProps {
  width: number;
  dimmed: boolean;
  isTutorial: boolean;
  heroLevel: number;
  heroHp: number;
  heroMaxHp: number;
  heroShield: number;
  heroAtk: number;
  heroDef: number;
  heroClassIcon: string;
  heroClassName: string;
  heroClassColor: string;
  heroClassDesc: string;
  ultimateCharge: number;
  comboStreak: number;
  freeMistakeShieldsLeft: number;
  freeMistakeShieldMax: number;
  dodgeCritBuff: boolean;
  focusGauge: FocusGaugeState;
  focusPreview: FocusOverdrivePreview | null;
  noMicMode: boolean;
  onToggleNoMicMode: () => void;
  combatStance: CombatStance;
  stanceSwitchedThisTurn: boolean;
  flowStanceUnlocked: boolean;
  onSelectStance: (stance: CombatStance) => void;
  liveMana: number;
  liveManaArmed: boolean;
  onToggleLiveMana: () => void;
  hotkeyHintsEnabled: boolean;
  gamepadConnected: boolean;
  tutorialStepNumber?: number;
  tutorialTotalSteps?: number;
  tutorialTip?: string;
}

export const BattleLeftWing: React.FC<BattleLeftWingProps> = ({
  width,
  dimmed,
  isTutorial,
  heroLevel,
  heroHp,
  heroMaxHp,
  heroShield,
  heroAtk,
  heroDef,
  heroClassIcon,
  heroClassName,
  heroClassColor,
  heroClassDesc,
  ultimateCharge,
  comboStreak,
  freeMistakeShieldsLeft,
  freeMistakeShieldMax,
  dodgeCritBuff,
  focusGauge,
  focusPreview,
  noMicMode,
  onToggleNoMicMode,
  combatStance,
  stanceSwitchedThisTurn,
  flowStanceUnlocked,
  onSelectStance,
  liveMana,
  liveManaArmed,
  onToggleLiveMana,
  hotkeyHintsEnabled,
  gamepadConnected,
  tutorialStepNumber,
  tutorialTotalSteps,
  tutorialTip,
}) => {
  const { t } = useI18n();
  const inertRef = useInertRef<HTMLElement>(dimmed);
  const hpPct = Math.max(0, Math.min(100, (heroHp / Math.max(1, heroMaxHp)) * 100));
  const shieldPct = Math.max(0, Math.min(100, (heroShield / Math.max(1, heroMaxHp)) * 100));
  const compact = width <= 160;

  const hasGhost = Boolean(focusPreview && focusPreview.delta !== 0);
  const startPos = Math.max(0, Math.min(100, focusGauge.value));
  const endPos = hasGhost ? Math.max(0, Math.min(100, focusPreview!.predictedValue)) : startPos;
  const ghostLeft = Math.min(startPos, endPos);
  const ghostWidth = Math.abs(endPos - startPos);

  return (
    <aside
      ref={inertRef}
      data-testid="battle-left-wing"
      data-phase-dimmed={dimmed ? 'true' : 'false'}
      style={{ width, containerType: 'inline-size' }}
      className={`h-full shrink-0 flex flex-col justify-between gap-1.5 overflow-hidden transition-opacity duration-150 motion-reduce:transition-none ${
        dimmed ? 'opacity-20 pointer-events-none' : 'opacity-100'
      }`}
    >
      {/* 1. Compact Hero Vital Card */}
      <div className="bg-[#121624]/92 border border-[#343e5c] p-2 space-y-1">
        <div className="flex items-center justify-between gap-1 text-[10px]">
          <SmartTooltip content={heroClassDesc} placement="right">
            <span
              className="font-pixel truncate cursor-help"
              style={{ color: heroClassColor }}
            >
              {heroClassIcon} {compact ? `Lv.${heroLevel}` : `${heroClassName} · Lv.${heroLevel}`}
            </span>
          </SmartTooltip>
          <span className="font-mono-num font-bold text-sky-300 shrink-0">
            {ultimateCharge}%
          </span>
        </div>

        <div className="flex items-center justify-between text-[10px] font-mono-num text-slate-200">
          <span>
            HP {heroHp}/{heroMaxHp}
          </span>
          {heroShield > 0 && (
            <span className="text-cyan-300 font-bold">+{heroShield}🛡️</span>
          )}
        </div>

        <div className="relative h-2.5 bg-[#1c2236] border border-[#343e5c] overflow-hidden">
          <div
            className={`h-full transition-transform duration-300 origin-left ${
              hpPct > 40 ? 'bg-emerald-500' : 'bg-rose-500'
            }`}
            style={{ transform: `scaleX(${hpPct / 100})` }}
          />
          {heroShield > 0 && (
            <div
              className="absolute inset-y-0 left-0 bg-cyan-400/70 transition-transform duration-300 origin-left pointer-events-none"
              style={{ transform: `scaleX(${shieldPct / 100})` }}
            />
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-1 text-[9px] font-mono-num text-slate-400">
          <span>ATK {heroAtk}</span>
          <span>DEF {heroDef}</span>
          {!compact && <span>x{comboStreak}</span>}
          {!compact && dodgeCritBuff && (
            <span className="text-emerald-300 font-bold">+15%C</span>
          )}
          {!compact && freeMistakeShieldMax > 0 && (
            <span className={freeMistakeShieldsLeft > 0 ? 'text-sky-300' : 'text-slate-600 line-through'}>
              ⏳{freeMistakeShieldsLeft}/{freeMistakeShieldMax}
            </span>
          )}
        </div>
      </div>

      {/* 2. Focus Overdrive 3-Zone Gauge + Ghost Preview Arrow */}
      {!isTutorial && (
        <div
          data-testid="battle-focus-gauge"
          className="bg-[#121624]/92 border border-[#343e5c] p-2 space-y-1.5"
        >
          <div className="flex items-center justify-between gap-1">
            <span className="font-pixel text-[10px] text-amber-300 truncate">
              {t('battle.tactical.focusLabel')}
            </span>
            <button
              type="button"
              onClick={onToggleNoMicMode}
              title={noMicMode ? t('battle.tactical.noMicOn') : t('battle.tactical.noMicOff')}
              className={`inline-flex items-center gap-0.5 px-1 py-0.5 border text-[9px] font-bold cursor-pointer shrink-0 ${
                noMicMode
                  ? 'bg-emerald-950/85 border-emerald-400 text-emerald-200'
                  : 'bg-[#1c2236] border-[#343e5c] text-slate-300 hover:text-white'
              }`}
            >
              {noMicMode ? (
                <MicOff className="w-2.5 h-2.5" aria-hidden="true" />
              ) : (
                <Mic className="w-2.5 h-2.5" aria-hidden="true" />
              )}
              {!compact && <span>{noMicMode ? t('battle.hud.micOffShort') : 'MIC'}</span>}
            </button>
          </div>

          <div className="flex items-center justify-between gap-1 text-[9px] font-mono-num">
            <span
              style={{ color: FOCUS_ZONE_TOKENS[focusGauge.zone].textHex }}
              className={`px-1 py-0.5 border font-bold truncate ${
                focusGauge.zone === 'sweet'
                  ? 'bg-emerald-950/80 border-emerald-400/75'
                  : focusGauge.zone === 'overheat'
                    ? 'bg-rose-950/80 border-rose-400/75'
                    : 'bg-amber-950/75 border-amber-400/60'
              }`}
            >
              <span aria-hidden="true" className="mr-0.5">
                {FOCUS_ZONE_TOKENS[focusGauge.zone].symbol}
              </span>
              {focusGauge.zone === 'sweet'
                ? compact
                  ? t('battle.tactical.zoneSweetShort')
                  : t('battle.tactical.zoneSweet')
                : focusGauge.zone === 'overheat'
                  ? compact
                    ? t('battle.tactical.zoneOverheatShort')
                    : t('battle.tactical.zoneOverheat')
                  : compact
                    ? t('battle.tactical.zoneNeutralShort')
                    : t('battle.tactical.zoneNeutral')}{' '}
              {focusGauge.damageMultiplier.toFixed(2)}×
            </span>
            <span className="px-1 py-0.5 bg-sky-950/85 border border-sky-400/70 text-sky-200 font-bold shrink-0">
              ★{t(`battle.tactical.skillShort.${focusGauge.highlightedSkill}`)}
            </span>
          </div>

          {/* 3-Zone Bar with Ghost Preview Arrow */}
          <div className="relative h-3 bg-[#1c2236] border border-[#343e5c] overflow-hidden flex">
            <div
              className="h-full w-[35%] opacity-80"
              style={{ backgroundColor: FOCUS_ZONE_TOKENS.neutral.barHex }}
            />
            <div
              className="h-full w-[40%] opacity-85"
              style={{ backgroundColor: FOCUS_ZONE_TOKENS.sweet.barHex }}
            />
            <div
              className="h-full w-[25%] lq-pattern-overheat"
              style={{ borderLeft: '1px solid #121624' }}
            />

            {/* Ghost Preview Range + Arrow */}
            {hasGhost && focusPreview && (
              <div
                data-testid="battle-focus-ghost-preview"
                aria-hidden="true"
                className={`absolute inset-y-0 pointer-events-none transition-all duration-150 ${
                  focusPreview.isHighlightedMatch
                    ? 'bg-emerald-200/45 border-y border-emerald-200'
                    : 'bg-rose-200/40 border-y border-rose-200'
                }`}
                style={{
                  left: `${ghostLeft}%`,
                  width: `${Math.max(2, ghostWidth)}%`,
                }}
              >
                <span
                  className={`absolute top-1/2 -translate-y-1/2 text-[9px] font-bold leading-none ${
                    focusPreview.delta < 0
                      ? 'left-0 text-emerald-100'
                      : 'right-0 text-rose-100'
                  }`}
                >
                  {focusPreview.delta < 0 ? '◀' : '▶'}
                </span>
              </div>
            )}

            {/* Current Focus Needle */}
            <div
              aria-hidden="true"
              className="absolute inset-y-0 w-1 bg-white shadow-[0_0_6px_rgba(255,255,255,0.95)] transition-all duration-200 motion-reduce:transition-none"
              style={{
                left: `calc(${Math.max(0, Math.min(98, focusGauge.value))}% - 2px)`,
              }}
            />
          </div>

          <div className="flex items-center justify-between text-[9px] font-mono-num text-slate-400">
            <span>{focusGauge.value}/100</span>
            {hasGhost && focusPreview ? (
              <span
                className={
                  focusPreview.isHighlightedMatch
                    ? 'text-emerald-300 font-bold'
                    : 'text-rose-300 font-bold'
                }
              >
                → {focusPreview.predictedValue} ({focusPreview.delta > 0 ? '+' : ''}
                {focusPreview.delta})
              </span>
            ) : (
              <span className="truncate">{t('battle.hud.hoverPreview')}</span>
            )}
          </div>
        </div>
      )}

      {/* 3. Stance Switcher (Tab / RB) + Live Mana (F / LT) */}
      {!isTutorial && (
        <div className="bg-[#121624]/92 border border-[#343e5c] p-2 space-y-1.5">
          <div
            data-testid="battle-stance-switcher"
            className="grid grid-cols-3 gap-1"
          >
            {(['guard', 'assault', 'flow'] as CombatStance[]).map((st) => {
              const isCurrent = combatStance === st;
              const isLockedFlow = st === 'flow' && !flowStanceUnlocked;
              const shortIcon = st === 'guard' ? '🛡️' : st === 'assault' ? '⚔️' : '✨';
              const labelKey =
                st === 'guard'
                  ? 'battle.tactical.stanceGuard'
                  : st === 'assault'
                    ? 'battle.tactical.stanceAssault'
                    : 'battle.tactical.stanceFlow';
              const tooltipDesc = isLockedFlow
                ? t('battle.tactical.flowLockedHint')
                : st === 'guard'
                  ? t('battle.hud.stanceGuardTip')
                  : st === 'assault'
                    ? t('battle.hud.stanceAssaultTip')
                    : t('battle.hud.stanceFlowTip');

              return (
                <SmartTooltip key={st} content={tooltipDesc} placement="right">
                  <button
                    type="button"
                    disabled={isLockedFlow || (stanceSwitchedThisTurn && !isCurrent)}
                    onClick={() => onSelectStance(st)}
                    className={`w-full py-1.5 px-1 border text-[9px] font-bold transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed truncate ${
                      isCurrent
                        ? st === 'guard'
                          ? 'bg-sky-500/25 border-sky-400 text-sky-100'
                          : st === 'assault'
                            ? 'bg-rose-500/25 border-rose-400 text-rose-100'
                            : 'bg-emerald-500/25 border-emerald-400 text-emerald-100'
                        : 'bg-[#1c2236] border-[#343e5c] text-slate-300 hover:border-slate-400'
                    }`}
                  >
                    {compact ? shortIcon : t(labelKey)}
                  </button>
                </SmartTooltip>
              );
            })}
          </div>
          {hotkeyHintsEnabled && !compact && (
            <div className="text-[9px] font-mono-num text-slate-500 text-center">
              [{gamepadConnected ? 'RB' : 'Tab'}] {t('battle.hud.switchStanceHint')}
            </div>
          )}

          <div
            data-testid="battle-live-mana"
            className="flex items-center justify-between gap-1.5 pt-1 border-t border-[#262f4b]"
          >
            <div className="flex items-center gap-1 shrink-0" title={t('battle.tactical.liveManaLabel')}>
              {Array.from({ length: MAX_LIVE_MANA }).map((_, i) => (
                <span
                  key={i}
                  className={`inline-block w-2.5 h-2.5 border rotate-45 ${
                    i < liveMana
                      ? liveManaArmed
                        ? 'bg-cyan-300 border-white shadow-[0_0_8px_rgba(103,232,249,0.95)]'
                        : 'bg-sky-400 border-sky-200'
                      : 'bg-[#1c2236] border-[#343e5c]'
                  }`}
                />
              ))}
            </div>
            <button
              type="button"
              disabled={liveMana <= 0}
              onClick={onToggleLiveMana}
              className={`pixel-btn flex-1 min-w-0 py-1 px-1.5 text-[9px] font-bold inline-flex items-center justify-center gap-1 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                liveManaArmed
                  ? 'bg-cyan-400 border-white text-[#121624] shadow-[0_0_10px_rgba(34,211,238,0.65)]'
                  : 'bg-[#1c2236] hover:bg-[#262e47] border-sky-400/60 text-sky-200'
              }`}
            >
              <Zap className="w-2.5 h-2.5 shrink-0" aria-hidden="true" />
              <span className="truncate">
                {liveManaArmed
                  ? compact
                    ? `+${liveMana * 15}%`
                    : t('battle.tactical.manaArmed', { pct: liveMana * 15 })
                  : compact
                    ? 'Mana'
                    : t('battle.tactical.armMana')}
              </span>
              {hotkeyHintsEnabled && !compact && (
                <span className="text-[8px] font-mono-num opacity-80">
                  [{gamepadConnected ? 'LT' : 'F'}]
                </span>
              )}
            </button>
          </div>
        </div>
      )}

      {/* Tutorial Mode Balanced Wing Cards (fills left gap cleanly without duplicating battle-focus-gauge) */}
      {isTutorial && (
        <>
          <div
            data-testid="battle-left-tutorial-tip"
            className="bg-[#121624]/92 border border-amber-400/55 p-2 space-y-1 min-h-0"
          >
            <div className="flex items-center justify-between gap-1 text-[10px]">
              <span className="font-pixel text-amber-300 truncate">
                {t('battle.hud.tutorialTacticTitle')}
              </span>
              {tutorialStepNumber && tutorialTotalSteps && (
                <span className="px-1 py-0.5 bg-amber-500/20 border border-amber-400/60 text-amber-200 font-mono-num text-[9px] font-bold shrink-0">
                  {tutorialStepNumber}/{tutorialTotalSteps}
                </span>
              )}
            </div>
            {!compact && tutorialTip && (
              <p className="text-[10px] text-slate-300 leading-snug line-clamp-3">
                {tutorialTip}
              </p>
            )}
          </div>

          <div className="bg-[#121624]/92 border border-[#343e5c] p-2 space-y-1.5">
            <div className="flex items-center justify-between gap-1 text-[9px] font-mono-num">
              <span className="text-sky-300 font-bold truncate">
                {t('battle.hud.stanceLabel')}: {t('battle.tactical.stanceGuard')}
              </span>
              <span className="text-slate-400 shrink-0">50/100</span>
            </div>
            <div className="relative h-2 bg-[#1c2236] border border-[#343e5c] overflow-hidden flex opacity-85">
              <div
                className="h-full w-[35%]"
                style={{ backgroundColor: FOCUS_ZONE_TOKENS.neutral.barHex }}
              />
              <div
                className="h-full w-[40%]"
                style={{ backgroundColor: FOCUS_ZONE_TOKENS.sweet.barHex }}
              />
              <div className="h-full w-[25%] lq-pattern-overheat" />
              <div
                aria-hidden="true"
                className="absolute inset-y-0 left-[50%] w-0.5 bg-white"
              />
            </div>
            {!compact && (
              <p className="text-[9px] text-slate-400 leading-snug line-clamp-2">
                {t('battle.hud.tutorialNextGoal')}
              </p>
            )}
          </div>
        </>
      )}
    </aside>
  );
};
