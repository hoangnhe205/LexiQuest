import React, { useEffect } from 'react';
import { useFocusable } from '@noriginmedia/norigin-spatial-navigation';
import { useOptionalInputModality } from '../../context/SpatialNavProvider';

export interface SpatialFocusItemProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  focusKey?: string;
  onActivate?: () => void;
  testId?: string;
}

/**
 * Reusable focusable button participating in `@noriginmedia/norigin-spatial-navigation`
 * with XAG 113 multi-signal `.lq-spatial-focused` ring & auto-scroll in gamepad mode.
 */
export const SpatialFocusItem: React.FC<SpatialFocusItemProps> = ({
  focusKey: propFocusKey,
  onActivate,
  onClick,
  disabled,
  className = '',
  testId,
  children,
  ...rest
}) => {
  const inputCtx = useOptionalInputModality();
  const { ref, focused, focusKey } = useFocusable<object, HTMLButtonElement>({
    focusKey: propFocusKey,
    focusable: !disabled,
    onEnterPress: () => {
      if (disabled) return;
      if (onActivate) onActivate();
      else ref.current?.click();
    },
  });

  useEffect(() => {
    if (focused && inputCtx?.modality === 'gamepad' && ref.current) {
      if (typeof ref.current.scrollIntoView === 'function') {
        ref.current.scrollIntoView({ block: 'nearest', inline: 'nearest' });
      }
    }
  }, [focused, inputCtx?.modality, ref]);

  return (
    <button
      ref={ref}
      type={rest.type ?? 'button'}
      disabled={disabled}
      data-testid={testId}
      data-spatial-key={focusKey}
      onClick={onClick}
      className={`${className}${focused ? ' lq-spatial-focused' : ''}`}
      {...rest}
    >
      {children}
    </button>
  );
};
