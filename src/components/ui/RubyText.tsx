import React from 'react';

export interface RubyTextProps {
  baseText: string;
  reading?: string | null;
  showReading: boolean;
  dimmed?: boolean;
  lang?: 'ja' | 'zh' | 'en' | 'vi';
  className?: string;
  rtClassName?: string;
}

/**
 * Multi-script <ruby><rb>...</rb><rt>...</rt></ruby> renderer for Japanese Furigana & Chinese Pinyin.
 * - Uses React.createElement('rb', ...) because @types/react omits <rb> from JSX.IntrinsicElements.
 * - Compatible with Wave 37 Progressive Scaffolding Fade via `dimmed`.
 */
export const RubyText: React.FC<RubyTextProps> = ({
  baseText,
  reading,
  showReading,
  dimmed = false,
  lang,
  className = '',
  rtClassName = '',
}) => {
  const cleanReading = typeof reading === 'string' ? reading.trim() : '';

  if (!showReading || !cleanReading) {
    return (
      <span lang={lang} className={className}>
        {baseText}
      </span>
    );
  }

  return (
    <ruby lang={lang} className={`lq-ruby ${className}`.trim()}>
      {React.createElement('rb', null, baseText)}
      <rt
        className={`${
          dimmed ? 'opacity-45 hover:opacity-85 transition-opacity' : ''
        } ${rtClassName}`.trim()}
      >
        {cleanReading}
      </rt>
    </ruby>
  );
};

export default RubyText;
