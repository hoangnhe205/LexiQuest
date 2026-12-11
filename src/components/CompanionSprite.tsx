import React from 'react';
import type { LegacyCompanionId } from '../types/game';
import type { CompanionStage } from '../utils/companionsAndAchievements';

export const CompanionSprite: React.FC<{
  companionId: LegacyCompanionId;
  stage: CompanionStage;
  size?: number;
}> = ({ companionId, stage, size = 64 }) => {
  const crownGlow = stage === 3;
  const auraColor =
    companionId === 'rune_owl'
      ? '#10b981'
      : companionId === 'echo_cat'
        ? '#38bdf8'
        : '#f43f5e';

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 16 16"
      className="pixel-art shrink-0"
      aria-hidden="true"
    >
      {stage >= 2 && (
        <rect
          x="1"
          y="1"
          width="14"
          height="14"
          rx="2"
          fill={auraColor}
          opacity={stage === 3 ? 0.24 : 0.12}
        />
      )}

      {crownGlow && (
        <>
          <rect x="5" y="1" width="1" height="2" fill="#fbbf24" />
          <rect x="7" y="0" width="2" height="3" fill="#fde047" />
          <rect x="10" y="1" width="1" height="2" fill="#fbbf24" />
        </>
      )}

      {companionId === 'rune_owl' && (
        <>
          <rect x="4" y="3" width="2" height="2" fill="#059669" />
          <rect x="10" y="3" width="2" height="2" fill="#059669" />
          <rect x="4" y="4" width="8" height="9" fill="#10b981" />
          <rect x="5" y="8" width="6" height="4" fill="#d1fae5" />
          <rect x="2" y="6" width="2" height="5" fill={stage >= 2 ? '#34d399' : '#047857'} />
          <rect x="12" y="6" width="2" height="5" fill={stage >= 2 ? '#34d399' : '#047857'} />
          <rect x="5" y="5" width="2" height="2" fill="#fef08a" />
          <rect x="9" y="5" width="2" height="2" fill="#fef08a" />
          <rect x="6" y="6" width="1" height="1" fill="#0f172a" />
          <rect x="10" y="6" width="1" height="1" fill="#0f172a" />
          <rect x="7" y="7" width="2" height="1" fill="#f59e0b" />
          <rect x="5" y="13" width="2" height="2" fill="#f59e0b" />
          <rect x="9" y="13" width="2" height="2" fill="#f59e0b" />
        </>
      )}

      {companionId === 'echo_cat' && (
        <>
          <rect x="3" y="3" width="2" height="3" fill="#0284c7" />
          <rect x="11" y="3" width="2" height="3" fill="#0284c7" />
          <rect x="4" y="4" width="1" height="1" fill="#f9a8d4" />
          <rect x="11" y="4" width="1" height="1" fill="#f9a8d4" />
          <rect x="3" y="5" width="10" height="8" fill="#38bdf8" />
          <rect x="5" y="9" width="6" height="4" fill="#e0f2fe" />
          <rect x="5" y="7" width="2" height="2" fill="#0f172a" />
          <rect x="9" y="7" width="2" height="2" fill="#0f172a" />
          <rect x="5" y="7" width="1" height="1" fill="#ffffff" />
          <rect x="9" y="7" width="1" height="1" fill="#ffffff" />
          <rect x="7" y="9" width="2" height="1" fill="#fb7185" />
          {stage >= 2 && (
            <>
              <rect x="2" y="6" width="1" height="4" fill="#fbbf24" />
              <rect x="13" y="6" width="1" height="4" fill="#fbbf24" />
            </>
          )}
          <rect x="13" y="10" width="2" height="2" fill="#0ea5e9" />
          <rect x="14" y="8" width="1" height="2" fill="#7dd3fc" />
        </>
      )}

      {companionId === 'ink_dragon' && (
        <>
          <rect x="4" y="2" width="1" height="2" fill="#fbbf24" />
          <rect x="11" y="2" width="1" height="2" fill="#fbbf24" />
          <rect x="1" y="6" width="3" height="4" fill={stage >= 2 ? '#fb7185' : '#9f1239'} />
          <rect x="12" y="6" width="3" height="4" fill={stage >= 2 ? '#fb7185' : '#9f1239'} />
          <rect x="4" y="4" width="8" height="9" fill="#e11d48" />
          <rect x="6" y="8" width="4" height="5" fill="#fecdd3" />
          <rect x="5" y="6" width="2" height="2" fill="#fde047" />
          <rect x="9" y="6" width="2" height="2" fill="#fde047" />
          <rect x="6" y="6" width="1" height="1" fill="#0f172a" />
          <rect x="9" y="6" width="1" height="1" fill="#0f172a" />
          <rect x="7" y="9" width="2" height="1" fill="#fbbf24" />
          <rect x="5" y="13" width="2" height="2" fill="#9f1239" />
          <rect x="9" y="13" width="2" height="2" fill="#9f1239" />
        </>
      )}
    </svg>
  );
};
