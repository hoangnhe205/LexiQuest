import React from 'react';
import { useI18n } from '../../contexts/I18nContext';
import { MAX_LIVE_MANA, type BossPhase2Rule, type CombatStance, type SkillLockState } from '../../utils/tacticalCombatEngine';
import { SmartTooltip } from '../ui/SmartTooltip';
import { SKILL_LOCK_TOKENS } from '../../utils/wcagDesignTokens';

export interface SpatialBannerItem {
  id: number;
  side: 'hero' | 'enemy';
  text: string;
  tone: 'crit' | 'hit' | 'heal' | 'damage' | 'parry' | 'dodge';
}

export interface SpatialArenaOverlaysProps {
  compact?: boolean;
  isTutorial: boolean;
  combatStance: CombatStance;
  liveMana: number;
  liveManaArmed: boolean;
  skillLocks: SkillLockState | null;
  bossPhase2Rule: BossPhase2Rule | null;
  isInkReadingHidden: boolean;
  showBossEnrageBanner: boolean;
  enemyIntentType: 'parry' | 'dodge';
  expectedEnemyDamage: number;
  enemyDefenseSec: number;
  banners: SpatialBannerItem[];
  companionName?: string | null;
  companionColor?: string;
  companionReady?: boolean;
  /** Compact HP strip shown at top of stage during deep language phases on Desktop */
  showPhaseMiniBar?: boolean;
  heroHp?: number;
  heroMaxHp?: number;
  enemyHp?: number;
  enemyMaxHp?: number;
}

export const SpatialArenaOverlays: React.FC<SpatialArenaOverlaysProps> = ({
  compact = false,
  isTutorial,
  combatStance,
  liveMana,
  liveManaArmed,
  skillLocks,
  bossPhase2Rule,
  isInkReadingHidden,
  showBossEnrageBanner,
  enemyIntentType,
  expectedEnemyDamage,
  enemyDefenseSec,
  banners,
  companionName,
  companionColor = '#fcd34d',
  companionReady = false,
  showPhaseMiniBar = false,
  heroHp = 0,
  heroMaxHp = 1,
  enemyHp = 0,
  enemyMaxHp = 1,
}) => {
  const { t } = useI18n();

  const stanceRingClass =
    combatStance === 'guard'
      ? 'bg-sky-400/35 border-sky-300 shadow-[0_0_16px_rgba(56,189,248,0.65)]'
      : combatStance === 'assault'
        ? 'bg-orange-500/35 border-orange-300 shadow-[0_0_16px_rgba(251,146,60,0.75)]'
        : 'bg-emerald-400/35 border-emerald-300 shadow-[0_0_18px_rgba(52,211,153,0.8)]';

  let phase2ShortLabel = '';
  let phase2DetailLabel = '';
  if (bossPhase2Rule?.active) {
    switch (bossPhase2Rule.archetype) {
      case 'time_eater':
        phase2ShortLabel = `⏳ ${bossPhase2Rule.actionCounter}/${bossPhase2Rule.maxActionsBeforeCut}`;
        phase2DetailLabel =
          t('battle.tactical.phase2TimeEater', {
            count: bossPhase2Rule.actionCounter,
            max: bossPhase2Rule.maxActionsBeforeCut,
          }) +
          (bossPhase2Rule.atkBuffStacks > 0
            ? t('battle.tactical.phase2TimeEaterStacks', {
                pct: bossPhase2Rule.atkBuffStacks * 10,
              })
            : '');
        break;
      case 'ink_corruptor':
        phase2ShortLabel = `🖋️ ${bossPhase2Rule.inkBlurTurns}${t('battle.hud.turnUnitShort')}`;
        phase2DetailLabel =
          t('battle.tactical.phase2InkCorruptor', {
            turns: bossPhase2Rule.inkBlurTurns,
          }) +
          (isInkReadingHidden ? ` · ${t('battle.tactical.phase2InkHintHidden')}` : '');
        break;
      case 'memory_leech':
        phase2ShortLabel = bossPhase2Rule.cursedBomb?.purified
          ? '✨ OK'
          : bossPhase2Rule.cursedBomb?.exploded
            ? '💥 BOOM'
            : `💀 ${bossPhase2Rule.cursedBomb?.fuseTurns ?? 0}${t('battle.hud.turnUnitShort')}`;
        phase2DetailLabel = bossPhase2Rule.cursedBomb?.purified
          ? t('battle.tactical.phase2MemoryPurified')
          : bossPhase2Rule.cursedBomb?.exploded
            ? t('battle.tactical.phase2MemoryExploded')
            : t('battle.tactical.phase2MemoryLeech', {
                word: bossPhase2Rule.cursedBomb?.word ?? 'lexicon',
                turns: bossPhase2Rule.cursedBomb?.fuseTurns ?? 0,
              });
        break;
      case 'register_warden':
        phase2ShortLabel = bossPhase2Rule.nuanceBarrier ? '⚖️ -50%' : '⚖️ OK';
        phase2DetailLabel = bossPhase2Rule.nuanceBarrier
          ? t('battle.tactical.phase2RegisterWarden')
          : t('battle.tactical.phase2RegisterBroken');
        break;
    }
  }

  return (
    <div className="absolute inset-0 z-20 pointer-events-none select-none overflow-hidden">
      {/* Compact HP Strip during Deep Language Phase */}
      {showPhaseMiniBar && (
        <div
          data-testid="battle-phase-mini-hp"
          className="absolute top-1 left-1/2 -translate-x-1/2 z-30 flex items-center gap-3 px-3 py-1 bg-[#121624]/92 border border-amber-400/70 text-[10px] font-mono-num whitespace-nowrap"
        >
          <span className="text-emerald-300 font-bold">
            HP {heroHp}/{heroMaxHp}
          </span>
          <span className="text-slate-500">vs</span>
          <span className="text-rose-300 font-bold">
            BOSS {enemyHp}/{enemyMaxHp}
          </span>
        </div>
      )}

      {/* Boss Enrage Banner (<= 30% HP) */}
      {showBossEnrageBanner && (
        <div
          role="status"
          aria-live="polite"
          className="absolute top-2 left-1/2 -translate-x-1/2 z-30 px-3 py-1 lq-panel-9slice-danger text-amber-200 lq-font-display font-pixel text-[10px] sm:text-xs shadow-[0_0_20px_rgba(244,63,94,0.75)] whitespace-nowrap"
        >
          {t('battle.hud.bossEnrageBanner')}
        </div>
      )}

      {/* Boss-Anchored Cluster (top-right / right above Boss sprite) */}
      <div className="absolute top-1.5 right-1.5 sm:top-2 sm:right-2 flex flex-col items-end gap-1 max-w-[66%]">
        {/* Intent + Expected Damage */}
        <div
          data-testid="spatial-boss-intent"
          className={`px-1.5 py-0.5 border text-[9px] sm:text-[10px] font-mono-num font-bold backdrop-blur-[1px] ${
            enemyIntentType === 'dodge'
              ? 'bg-rose-950/90 border-rose-400 text-rose-200'
              : 'bg-[#121624]/88 border-sky-400/75 text-sky-200'
          }`}
        >
          {enemyIntentType === 'dodge' ? '💥' : '⚔️'} ~{expectedEnemyDamage} {t('battle.hud.dmgShort')} · {enemyDefenseSec}s
        </div>

        {/* Skill Locks Row + Countdown + Unparryable Tag */}
        {!isTutorial && skillLocks && (
          <div
            data-testid="battle-skill-locks"
            className="flex flex-wrap items-center justify-end gap-1"
          >
            {skillLocks.stunnedTurns > 0 ? (
              <span className="px-1.5 py-0.5 bg-amber-500 text-[#121624] font-pixel text-[9px] animate-pulse">
                {t('battle.tactical.bossStunned')}
              </span>
            ) : (
              <>
                <div className="flex items-center gap-0.5 bg-[#121624]/90 border border-[#343e5c] px-1 py-0.5">
                  {skillLocks.locks.map((lock) => {
                    const skillToken = SKILL_LOCK_TOKENS[lock.skill];
                    return (
                      <span
                        key={lock.id}
                        title={t(`battle.tactical.skillShort.${lock.skill}`)}
                        data-shape-icon={skillToken.shapeIcon}
                        style={lock.broken ? undefined : { color: skillToken.hex }}
                        className={`inline-flex items-center gap-0.5 px-1 text-[9px] font-bold ${
                          lock.broken ? 'text-slate-500 line-through' : ''
                        }`}
                      >
                        <span aria-hidden="true">
                          {lock.broken ? '○' : skillToken.symbol}
                        </span>
                        {!compact && (
                          <span>{t(`battle.tactical.skillShort.${lock.skill}`)}</span>
                        )}
                      </span>
                    );
                  })}
                  <span className="ml-1 text-[9px] font-mono-num font-bold text-amber-300">
                    {skillLocks.turnsUntilCast}{t('battle.hud.turnUnitShort')}
                  </span>
                </div>
                {skillLocks.telegraphType === 'unparryable' && (
                  <span className="px-1.5 py-0.5 lq-panel-9slice-danger text-rose-100 text-[9px] font-bold motion-safe:animate-pulse">
                    ▲ {t('battle.tactical.unparryable')}
                  </span>
                )}
              </>
            )}
          </div>
        )}

        {/* Single Boss Phase 2 Badge (click/hover opens SmartTooltip) */}
        {!isTutorial && bossPhase2Rule?.active && (
          <SmartTooltip content={phase2DetailLabel} placement="bottom-end">
            <button
              type="button"
              data-testid="battle-phase2-badge"
              className="pointer-events-auto px-1.5 py-0.5 bg-purple-950/92 border border-purple-400 text-purple-100 text-[9px] sm:text-[10px] font-bold cursor-help hover:bg-purple-900/90"
            >
              P2 · {phase2ShortLabel}
            </button>
          </SmartTooltip>
        )}
      </div>

      {/* Hero-Anchored Cluster (bottom-left around Hero sprite) */}
      <div
        className="absolute bottom-[6%] flex flex-col items-center"
        style={{ left: compact ? '10%' : '11%' }}
      >
        {/* 0-3 Glowing Live Mana Runes beside Knight */}
        {!isTutorial && liveMana > 0 && (
          <div
            data-testid="spatial-hero-live-mana"
            className="flex items-center gap-1 mb-1"
            aria-label={`Live Mana ${liveMana}/${MAX_LIVE_MANA}`}
          >
            {Array.from({ length: liveMana }).map((_, idx) => (
              <span
                key={idx}
                className={`inline-block w-2.5 h-2.5 rotate-45 border ${
                  liveManaArmed
                    ? 'bg-cyan-200 border-white shadow-[0_0_10px_rgba(103,232,249,1)] motion-safe:animate-pulse'
                    : 'bg-sky-400 border-sky-100 shadow-[0_0_6px_rgba(56,189,248,0.85)]'
                }`}
              />
            ))}
          </div>
        )}

        {/* Floating Damage Banners (Hero) */}
        <div className="relative h-5 w-16 flex items-center justify-center">
          {banners
            .filter((b) => b.side === 'hero')
            .map((b) => (
              <span
                key={b.id}
                className={`absolute -top-8 font-pixel text-[10px] sm:text-xs whitespace-nowrap animate-float-damage ${
                  b.tone === 'heal' || b.tone === 'dodge'
                    ? 'text-emerald-300'
                    : 'text-rose-400'
                }`}
              >
                {b.text}
              </span>
            ))}
        </div>

        {/* Stance Foot Halo Ring */}
        <div
          data-testid="spatial-hero-stance-ring"
          data-stance={combatStance}
          className={`rounded-full border-2 ${compact ? 'w-14 h-3.5' : 'w-20 h-4'} ${stanceRingClass} transition-colors duration-200`}
        />

        {companionName && !compact && (
          <span
            className={`mt-0.5 max-w-[110px] truncate text-[9px] font-bold px-1 py-0.2 bg-[#121624]/88 border ${
              companionReady
                ? 'border-yellow-300 shadow-[0_0_8px_rgba(251,191,36,0.75)]'
                : 'border-amber-400/50'
            }`}
            style={{ color: companionColor }}
          >
            {companionName}
          </span>
        )}
      </div>

      {/* Enemy Floating Damage Banners */}
      <div
        className="absolute bottom-[36%] flex items-center justify-center"
        style={{ right: compact ? '12%' : '14%' }}
      >
        {banners
          .filter((b) => b.side === 'enemy')
          .map((b) => (
            <span
              key={b.id}
              className={`absolute font-pixel text-[10px] sm:text-xs whitespace-nowrap animate-float-damage ${
                b.tone === 'crit'
                  ? 'text-amber-300'
                  : b.tone === 'parry'
                    ? 'text-sky-300'
                    : 'text-emerald-300'
              }`}
            >
              {b.text}
            </span>
          ))}
      </div>
    </div>
  );
};
