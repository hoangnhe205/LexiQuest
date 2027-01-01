import React from 'react';
import { Zap } from 'lucide-react';
import { useInertRef } from '../../context/ScreenStackContext';
import { useI18n } from '../../contexts/I18nContext';
import { GachaCompanionSprite } from '../PixelSprites';
import { CompanionSprite } from '../CompanionSprite';
import { SmartTooltip } from '../ui/SmartTooltip';
import type { CompanionId, LegacyCompanionId } from '../../types/game';
import type { CompanionStage } from '../../utils/companionsAndAchievements';

export interface BattleStatusBadgeItem {
  id: string;
  icon: string;
  label: string;
  description: string;
  turns?: number;
  toneClass: string;
}

export interface BattleRightWingProps {
  width: number;
  dimmed: boolean;
  enemyNameVi: string;
  enemyHp: number;
  enemyMaxHp: number;
  bossEnraged: boolean;
  weaknessIcon: string;
  weaknessLabel: string;
  weaknessColor: string;
  breakShield: number;
  breakMaxShield: number;
  isEnemyBroken: boolean;
  // Gacha companion
  gachaCompanion: {
    id: CompanionId;
    nameVi: string;
    accentColor: string;
    perkLabelVi: string;
    level: number;
  } | null;
  companionRage: number;
  companionRageCost: number;
  companionUltName?: string;
  companionUltDesc?: string;
  canActivateCompanionUlt: boolean;
  onActivateCompanionUlt: () => void;
  // Legacy companion fallback
  legacyCompanion: {
    id: LegacyCompanionId;
    name: string;
    skillName: string;
    accentColor: string;
    stage: CompanionStage;
    used: boolean;
    canUse: boolean;
  } | null;
  onUseLegacyCompanion: () => void;
  // Status & Affixes (max 4 visible + overflow +N)
  statusItems: BattleStatusBadgeItem[];
  affixLogs: string[];
  hotkeyHintsEnabled: boolean;
  enemyIntentType?: 'parry' | 'dodge';
  enemyIntentSummary?: string;
  expectedEnemyDamage?: number;
}

const MAX_VISIBLE_STATUS = 4;

export const BattleRightWing: React.FC<BattleRightWingProps> = ({
  width,
  dimmed,
  enemyNameVi,
  enemyHp,
  enemyMaxHp,
  bossEnraged,
  weaknessIcon,
  weaknessLabel,
  weaknessColor,
  breakShield,
  breakMaxShield,
  isEnemyBroken,
  gachaCompanion,
  companionRage,
  companionRageCost,
  companionUltName,
  companionUltDesc,
  canActivateCompanionUlt,
  onActivateCompanionUlt,
  legacyCompanion,
  onUseLegacyCompanion,
  statusItems,
  affixLogs,
  hotkeyHintsEnabled,
  enemyIntentType = 'parry',
  enemyIntentSummary,
  expectedEnemyDamage,
}) => {
  const { t } = useI18n();
  const inertRef = useInertRef<HTMLElement>(dimmed);
  const compact = width <= 160;
  const enemyHpPct = Math.max(0, Math.min(100, (enemyHp / Math.max(1, enemyMaxHp)) * 100));

  const rageRatio =
    companionRageCost > 0
      ? Math.max(0, Math.min(1, companionRage / companionRageCost))
      : 0;
  const ringRadius = 24;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringOffset = ringCircumference * (1 - rageRatio);

  const visibleStatuses = statusItems.slice(0, MAX_VISIBLE_STATUS);
  const overflowStatuses = statusItems.slice(MAX_VISIBLE_STATUS);

  return (
    <aside
      ref={inertRef}
      data-testid="battle-right-wing"
      data-phase-dimmed={dimmed ? 'true' : 'false'}
      style={{ width, containerType: 'inline-size' }}
      className={`h-full shrink-0 flex flex-col justify-between gap-1.5 overflow-hidden transition-opacity duration-150 motion-reduce:transition-none ${
        dimmed ? 'opacity-20 pointer-events-none' : 'opacity-100'
      }`}
    >
      {/* 1. Compact Enemy HP & Break Card */}
      <div
        className={`bg-[#121624]/92 border p-2 space-y-1 ${
          isEnemyBroken
            ? 'border-amber-400 shadow-[0_0_12px_rgba(251,191,36,0.35)]'
            : bossEnraged
              ? 'border-rose-500'
              : 'border-[#343e5c]'
        }`}
      >
        <div className="flex items-center justify-between gap-1 text-[10px]">
          <span className="font-pixel text-amber-400 truncate">
            {enemyNameVi}
          </span>
          {bossEnraged && (
            <span className="px-1 py-0.5 bg-rose-600 text-white text-[8px] font-bold shrink-0">
              P2
            </span>
          )}
        </div>
        <div className="text-[10px] font-mono-num text-slate-200 flex items-center justify-between">
          <span>HP {enemyHp}/{enemyMaxHp}</span>
          <span className="font-bold" style={{ color: weaknessColor }}>
            {weaknessIcon} {isEnemyBroken ? t('battle.hud.breakShort') : `${breakShield}/${breakMaxShield}`}
          </span>
        </div>
        <div className="h-2.5 bg-[#1c2236] border border-[#343e5c] overflow-hidden">
          <div
            className={`h-full transition-transform duration-300 origin-left ${
              bossEnraged ? 'bg-gradient-to-r from-rose-600 to-amber-500' : 'bg-rose-500'
            }`}
            style={{ transform: `scaleX(${enemyHpPct / 100})` }}
          />
        </div>
        {!compact && (
          <div className="text-[9px] text-slate-400 truncate">
            {isEnemyBroken
              ? t('battle.hud.breakActive')
              : `${t('battle.hud.weaknessLabel')}: ${weaknessLabel}`}
          </div>
        )}
      </div>

      {/* 2. Companion Rage Arc Ring */}
      {gachaCompanion ? (
        <div
          className={`bg-[#121624]/92 border p-2 flex items-center gap-2 ${
            canActivateCompanionUlt
              ? 'border-yellow-300 shadow-[0_0_16px_rgba(251,191,36,0.38)]'
              : 'border-[#343e5c]'
          }`}
        >
          <SmartTooltip
            placement="left"
            content={
              <div className="space-y-1">
                <div className="font-bold" style={{ color: gachaCompanion.accentColor }}>
                  {gachaCompanion.nameVi} · Lv.{gachaCompanion.level}
                </div>
                <div className="text-slate-300">{gachaCompanion.perkLabelVi}</div>
                {companionUltName && (
                  <div className="pt-1 border-t border-slate-700">
                    <div className="font-bold text-amber-300">{companionUltName}</div>
                    <div className="text-slate-300">{companionUltDesc}</div>
                  </div>
                )}
              </div>
            }
          >
            <button
              type="button"
              disabled={!canActivateCompanionUlt}
              onClick={onActivateCompanionUlt}
              aria-label={companionUltName ?? gachaCompanion.nameVi}
              className={`relative w-14 h-14 shrink-0 flex items-center justify-center rounded-full ${
                canActivateCompanionUlt ? 'cursor-pointer motion-safe:animate-pulse' : 'cursor-default'
              }`}
            >
              <svg
                width="56"
                height="56"
                viewBox="0 0 56 56"
                className="absolute inset-0 -rotate-90"
                aria-hidden="true"
              >
                <circle
                  cx="28"
                  cy="28"
                  r={ringRadius}
                  fill="#171d31"
                  stroke="#2c3654"
                  strokeWidth="4"
                />
                <circle
                  cx="28"
                  cy="28"
                  r={ringRadius}
                  fill="none"
                  stroke={canActivateCompanionUlt ? '#fde047' : '#38bdf8'}
                  strokeWidth="4"
                  strokeLinecap="round"
                  strokeDasharray={ringCircumference}
                  strokeDashoffset={ringOffset}
                  className="transition-all duration-300"
                />
              </svg>
              <div className="relative z-10 pointer-events-none">
                <GachaCompanionSprite companionId={gachaCompanion.id} size={28} />
              </div>
            </button>
          </SmartTooltip>

          {!compact && (
            <div className="flex-1 min-w-0 space-y-1">
              <div className="text-[10px] font-bold truncate" style={{ color: gachaCompanion.accentColor }}>
                {gachaCompanion.nameVi}
              </div>
              <div className="text-[9px] font-mono-num text-slate-300">
                {t('battle.hud.rageLabel')}: {companionRage}/{companionRageCost}
              </div>
              <button
                type="button"
                disabled={!canActivateCompanionUlt}
                onClick={onActivateCompanionUlt}
                className={`w-full pixel-btn py-1 px-1.5 text-[9px] font-bold inline-flex items-center justify-center gap-1 ${
                  canActivateCompanionUlt
                    ? 'bg-gradient-to-r from-amber-400 to-yellow-300 border-yellow-100 text-[#121624] cursor-pointer'
                    : 'bg-[#1c2236] border-[#343e5c] text-slate-400 cursor-not-allowed opacity-65'
                }`}
              >
                <Zap className="w-2.5 h-2.5 shrink-0" />
                <span className="truncate">
                  {canActivateCompanionUlt ? t('battle.hud.castUltShort') : `${Math.round(rageRatio * 100)}%`}
                </span>
                {hotkeyHintsEnabled && <span>[R]</span>}
              </button>
            </div>
          )}
        </div>
      ) : legacyCompanion ? (
        <div className="bg-[#121624]/92 border border-[#343e5c] p-2 flex items-center gap-2">
          <div className="shrink-0">
            <CompanionSprite
              companionId={legacyCompanion.id}
              stage={legacyCompanion.stage}
              size={28}
            />
          </div>
          {!compact && (
            <div className="flex-1 min-w-0 space-y-1">
              <div className="text-[10px] font-bold truncate" style={{ color: legacyCompanion.accentColor }}>
                {legacyCompanion.name}
              </div>
              <button
                type="button"
                disabled={!legacyCompanion.canUse}
                onClick={onUseLegacyCompanion}
                className="w-full pixel-btn py-1 px-1.5 bg-amber-500 hover:bg-amber-400 text-[#121624] text-[9px] font-bold cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed truncate"
              >
                {legacyCompanion.used ? '1/1' : legacyCompanion.skillName}
              </button>
            </div>
          )}
        </div>
      ) : (
        <div
          data-testid="battle-right-intent-card"
          className={`bg-[#121624]/92 border p-2 space-y-1.5 ${
            enemyIntentType === 'dodge'
              ? 'border-rose-400/65'
              : 'border-sky-400/55'
          }`}
        >
          <div className="flex items-center justify-between gap-1 text-[9px] font-mono-num">
            <span className="font-pixel text-slate-300 truncate">
              {t('battle.hud.intentLabel')}
            </span>
            {expectedEnemyDamage !== undefined && (
              <span
                className={`font-bold shrink-0 ${
                  enemyIntentType === 'dodge' ? 'text-rose-300' : 'text-sky-300'
                }`}
              >
                ~{expectedEnemyDamage} {t('battle.hud.dmgShort')}
              </span>
            )}
          </div>
          <div
            className={`text-[10px] font-bold leading-snug line-clamp-2 ${
              enemyIntentType === 'dodge' ? 'text-rose-300' : 'text-sky-300'
            }`}
          >
            {enemyIntentType === 'dodge' ? '💥 ' : '⚔️ '}
            {enemyIntentSummary ?? ''}
          </div>
          {!compact && (
            <div className="pt-1 border-t border-[#262f4b] space-y-0.5">
              <div className="text-[9px] font-semibold text-slate-300 truncate">
                🐾 {t('battle.hud.companionEmptyTitle')}
              </div>
              <p className="text-[9px] text-slate-400 leading-snug line-clamp-2">
                {t('battle.hud.companionEmptyHint')}
              </p>
            </div>
          )}
        </div>
      )}

      {/* 3. Compressed Status & Mechanical Affixes Strip (max 4 icons + overflow +N) */}
      <div className="bg-[#121624]/92 border border-[#343e5c] p-2 space-y-1.5">
        <div className="flex items-center justify-between text-[9px] font-pixel text-slate-400">
          <span>{t('battle.hud.effectsLabel')}</span>
          <span className="font-mono-num">{statusItems.length}</span>
        </div>

        {statusItems.length === 0 ? (
          <div className="text-[9px] text-slate-500 truncate">
            {t('battle.hud.noEffects')}
          </div>
        ) : (
          <div
            data-testid="battle-status-strip"
            className="flex flex-wrap items-center gap-1"
          >
            {visibleStatuses.map((item) => (
              <SmartTooltip
                key={item.id}
                placement="left"
                content={
                  <div className="space-y-0.5">
                    <div className="font-bold text-amber-300">
                      {item.icon} {item.label}
                    </div>
                    <div className="text-slate-300">{item.description}</div>
                  </div>
                }
              >
                <span
                  tabIndex={0}
                  className={`inline-flex items-center gap-0.5 px-1.5 py-0.5 border text-[10px] font-mono-num font-bold cursor-help ${item.toneClass}`}
                >
                  <span aria-hidden="true">{item.icon}</span>
                  {item.turns !== undefined && <span>{item.turns}{t('battle.hud.turnUnitShort')}</span>}
                </span>
              </SmartTooltip>
            ))}

            {overflowStatuses.length > 0 && (
              <SmartTooltip
                placement="left"
                testId="battle-status-overflow-tooltip"
                content={
                  <ul className="space-y-1.5">
                    {overflowStatuses.map((item) => (
                      <li key={item.id} className="space-y-0.5">
                        <div className="font-bold text-amber-300">
                          {item.icon} {item.label}
                          {item.turns !== undefined ? ` (${item.turns}${t('battle.hud.turnUnitShort')})` : ''}
                        </div>
                        <div className="text-slate-300 text-[10px]">{item.description}</div>
                      </li>
                    ))}
                  </ul>
                }
              >
                <button
                  type="button"
                  data-testid="battle-status-overflow-btn"
                  className="px-1.5 py-0.5 border border-amber-400/70 bg-amber-950/70 text-amber-200 text-[10px] font-mono-num font-bold cursor-pointer hover:bg-amber-900/75"
                >
                  +{overflowStatuses.length}
                </button>
              </SmartTooltip>
            )}
          </div>
        )}

        {affixLogs.length > 0 && (
          <div
            data-testid="battle-affix-logs"
            className="text-[9px] text-amber-200 bg-amber-950/40 border border-amber-400/40 px-1.5 py-0.5 truncate"
            title={affixLogs[0]}
          >
            {affixLogs[0]}
          </div>
        )}
      </div>
    </aside>
  );
};
