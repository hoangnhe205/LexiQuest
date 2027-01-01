import React, { useState } from 'react';
import {
  FloatingPortal,
  autoUpdate,
  flip,
  offset,
  shift,
  useClick,
  useDismiss,
  useFloating,
  useFocus,
  useHover,
  useInteractions,
  useRole,
  type Placement,
} from '@floating-ui/react';

export interface SmartTooltipProps {
  content: React.ReactNode;
  children: React.ReactElement;
  placement?: Placement;
  disabled?: boolean;
  className?: string;
  contentClassName?: string;
  testId?: string;
}

/**
 * Edge-safe tooltip powered by `@floating-ui/react`.
 * Prevents clipping inside itch.io 960x540 iframes and 375x812 mobile screens.
 * Supports hover/focus on Desktop and tap on touch devices.
 */
export const SmartTooltip: React.FC<SmartTooltipProps> = ({
  content,
  children,
  placement = 'top',
  disabled = false,
  className = '',
  contentClassName = '',
  testId,
}) => {
  const [isOpen, setIsOpen] = useState(false);

  const { refs, floatingStyles, context } = useFloating({
    open: !disabled && isOpen,
    onOpenChange: (nextOpen) => {
      if (!disabled) setIsOpen(nextOpen);
    },
    placement,
    middleware: [offset(8), flip(), shift({ padding: 8 })],
    whileElementsMounted: autoUpdate,
  });

  const hover = useHover(context, { move: false, delay: { open: 80, close: 60 } });
  const focus = useFocus(context);
  const click = useClick(context, { ignoreMouse: true });
  const dismiss = useDismiss(context);
  const role = useRole(context, { role: 'tooltip' });

  const { getReferenceProps, getFloatingProps } = useInteractions([
    hover,
    focus,
    click,
    dismiss,
    role,
  ]);

  if (disabled || content === null || content === undefined || content === '') {
    return children;
  }

  return (
    <>
      <span
        ref={refs.setReference}
        {...getReferenceProps()}
        className={`inline-flex max-w-full ${className}`}
      >
        {children}
      </span>
      {isOpen && (
        <FloatingPortal>
          <div
            ref={refs.setFloating}
            data-testid={testId}
            style={floatingStyles}
            {...getFloatingProps()}
            className={`z-[80] max-w-[260px] sm:max-w-[300px] px-2.5 py-2 bg-[#121624]/98 border-2 border-amber-400/75 text-[11px] leading-snug text-slate-100 shadow-[0_8px_24px_rgba(0,0,0,0.8)] break-words pointer-events-auto ${contentClassName}`}
          >
            {content}
          </div>
        </FloatingPortal>
      )}
    </>
  );
};
