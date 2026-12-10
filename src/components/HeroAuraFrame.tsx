import React from 'react';
import type { AuraId } from '../types/game';
import { AURA_META, normalizeAuraId } from '../utils/visualAura';

interface HeroAuraFrameProps {
  aura?: AuraId | null;
  children: React.ReactNode;
  className?: string;
  compact?: boolean;
  showBadge?: boolean;
}

/**
 * Khung Hào Quang Ngoại Trang (CSS animations nhẹ, tôn trọng prefers-reduced-motion).
 * Hỗ trợ 4 hào quang: mythic_gold, obsidian_storm, clockwork_chrono, meadow_bloom.
 */
export const HeroAuraFrame: React.FC<HeroAuraFrameProps> = ({
  aura,
  children,
  className = '',
  compact = false,
  showBadge = false,
}) => {
  const safeAura = normalizeAuraId(aura);
  const meta = AURA_META[safeAura];

  if (safeAura === 'none') {
    return <div className={`relative inline-flex ${className}`}>{children}</div>;
  }

  const auraClass = `hero-aura-${safeAura.replace('_', '-')}`;

  return (
    <div
      data-aura={safeAura}
      title={`${meta.nameVi} — ${meta.descriptionVi}`}
      className={`hero-aura-frame ${auraClass} ${compact ? 'hero-aura-compact' : ''} relative inline-flex ${className}`}
    >
      {/* Layer hiệu ứng nền / vòng xoay / tia sét */}
      <span aria-hidden="true" className="hero-aura-ring pointer-events-none" />

      {/* Hạt sáng đặc trưng theo từng loại Hào Quang */}
      {safeAura === 'mythic_gold' && (
        <span aria-hidden="true" className="hero-aura-particles pointer-events-none">
          <span className="hero-aura-ember ember-1" />
          <span className="hero-aura-ember ember-2" />
          <span className="hero-aura-ember ember-3" />
          {!compact && <span className="hero-aura-ember ember-4" />}
        </span>
      )}

      {safeAura === 'obsidian_storm' && (
        <span aria-hidden="true" className="hero-aura-particles pointer-events-none">
          <span className="hero-aura-bolt bolt-1" />
          <span className="hero-aura-bolt bolt-2" />
        </span>
      )}

      {safeAura === 'clockwork_chrono' && (
        <span aria-hidden="true" className="hero-aura-chrono-orbit pointer-events-none" />
      )}

      {safeAura === 'meadow_bloom' && (
        <span aria-hidden="true" className="hero-aura-particles pointer-events-none">
          <span className="hero-aura-mote mote-1" />
          <span className="hero-aura-mote mote-2" />
          <span className="hero-aura-mote mote-3" />
        </span>
      )}

      {/* Nội dung nhân vật / thẻ */}
      <div className="relative z-10 w-full">{children}</div>

      {showBadge && (
        <span
          className="absolute -bottom-2 left-1/2 -translate-x-1/2 z-20 px-1.5 py-0.5 text-[9px] font-pixel whitespace-nowrap bg-[#121624]/95 border leading-none shadow"
          style={{
            color: meta.accentColor,
            borderColor: meta.accentColor,
          }}
        >
          {meta.icon} {meta.shortLabelVi}
        </span>
      )}
    </div>
  );
};
