import React, { useEffect, useRef } from 'react';
import { FloatingPortal } from '@floating-ui/react';
import { X } from 'lucide-react';
import { useOptionalScreenStack } from '../../context/ScreenStackContext';

export interface BottomSheetProps {
  open: boolean;
  onClose: () => void;
  title: React.ReactNode;
  sheetId?: string;
  children: React.ReactNode;
  testId?: string;
  closeLabel?: string;
  maxWidthClass?: string;
}

/**
 * Mobile-first Bottom Sheet (and compact drawer/popover on md+ Desktop).
 * - Renders via FloatingPortal so it stays interactive outside `layer-root` `inert`.
 * - Integrates with Wave 39 `ScreenStackContext` `subSheet` slot so two sheets never stack.
 * - Touch target close button >= 44x44px and respects `env(safe-area-inset-bottom)`.
 */
export const BottomSheet: React.FC<BottomSheetProps> = ({
  open,
  onClose,
  title,
  sheetId,
  children,
  testId = 'bottom-sheet',
  closeLabel = 'Đóng',
  maxWidthClass = 'md:max-w-lg',
}) => {
  const stack = useOptionalScreenStack();
  const openedBySelfRef = useRef(false);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  // Sync with ScreenStackContext Layer 3 (subSheet) when available
  useEffect(() => {
    if (!stack || !sheetId) return;
    if (open) {
      if (stack.state.subSheet?.id !== sheetId) {
        openedBySelfRef.current = true;
        stack.openSubSheet(sheetId, {
          title: typeof title === 'string' ? title : undefined,
        });
      }
    } else if (openedBySelfRef.current) {
      openedBySelfRef.current = false;
      if (stack.state.subSheet?.id === sheetId) {
        stack.closeSubSheet();
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, sheetId]);

  // Reflect external stack pop (Escape key or another subSheet replacing this one)
  useEffect(() => {
    if (!stack || !sheetId || !open) return;
    if (openedBySelfRef.current && stack.state.subSheet?.id !== sheetId) {
      openedBySelfRef.current = false;
      onCloseRef.current();
    }
  }, [stack?.state.subSheet?.id, open, sheetId, stack]);

  // Cleanup subSheet on unmount if still owned by this instance
  useEffect(() => {
    return () => {
      if (openedBySelfRef.current && stack && sheetId && stack.state.subSheet?.id === sheetId) {
        stack.closeSubSheet();
      }
      openedBySelfRef.current = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Fallback Escape handler when mounted outside ScreenStackProvider
  useEffect(() => {
    if (!open || (stack && sheetId)) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        onCloseRef.current();
      }
    };
    window.addEventListener('keydown', handleKeyDown, true);
    return () => window.removeEventListener('keydown', handleKeyDown, true);
  }, [open, stack, sheetId]);

  if (!open) return null;

  return (
    <FloatingPortal>
      <div
        data-testid={testId}
        role="dialog"
        aria-modal="true"
        className="fixed inset-0 z-[75] flex items-end md:items-center justify-center bg-[#070a12]/72 backdrop-blur-[2px] p-0 md:p-4"
        onClick={(e) => {
          if (e.target === e.currentTarget) {
            onClose();
          }
        }}
      >
        <div
          className={`w-full ${maxWidthClass} max-h-[82dvh] flex flex-col bg-[#121624] border-t-2 md:border-2 border-amber-400/75 rounded-t-xl md:rounded-none shadow-[0_-10px_32px_rgba(0,0,0,0.85)] md:shadow-[0_12px_36px_rgba(0,0,0,0.85)] overflow-hidden`}
          style={{ paddingBottom: 'max(0.75rem, env(safe-area-inset-bottom))' }}
        >
          {/* Drag Handle (Mobile) */}
          <div className="flex justify-center pt-2 pb-1 md:hidden" aria-hidden="true">
            <span className="w-10 h-1 rounded-full bg-slate-500/70" />
          </div>

          {/* Header */}
          <div className="flex items-center justify-between gap-2 px-4 py-2 border-b border-[#343e5c] shrink-0">
            <div className="font-pixel text-xs sm:text-sm text-amber-300 truncate">
              {title}
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label={closeLabel}
              data-testid={`${testId}-close`}
              className="inline-flex items-center justify-center min-w-[44px] min-h-[44px] -mr-2 text-slate-300 hover:text-white hover:bg-[#1c2236] cursor-pointer shrink-0"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Scrollable Content */}
          <div className="flex-1 min-h-0 overflow-y-auto px-4 py-3 text-xs sm:text-sm text-slate-200">
            {children}
          </div>
        </div>
      </div>
    </FloatingPortal>
  );
};
