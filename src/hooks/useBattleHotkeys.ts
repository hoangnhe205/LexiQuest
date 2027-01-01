import { useEffect, useRef } from 'react';
import {
  isTypingTarget,
  resolveBattleHotkeyAction,
  type BattleHotkeyAction,
} from '../utils/battleHotkeys';

export interface UseBattleHotkeysOptions {
  disabled: boolean;
  hasMultipleChoice: boolean;
  canUltimate: boolean;
  canContinueFeedback?: boolean;
  onAction: (action: BattleHotkeyAction) => boolean | void;
  onContinueFeedback?: () => void;
}

/**
 * Hook lắng nghe phím tắt bàn phím PC trong trận đấu:
 * - Tự động bỏ qua khi focus nằm trong INPUT, TEXTAREA, SELECT hoặc contentEditable.
 * - Bỏ qua khi giữ Ctrl / Alt / Meta để không đè phím tắt trình duyệt.
 * - Chặn `e.preventDefault()` cho Space khi kích hoạt phát âm TTS hoặc tiếp tục lượt.
 */
export function useBattleHotkeys(options: UseBattleHotkeysOptions): void {
  const latestRef = useRef(options);
  latestRef.current = options;

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) {
        return;
      }

      const isTyping = isTypingTarget(e.target);
      const {
        disabled,
        hasMultipleChoice,
        canUltimate,
        canContinueFeedback,
        onAction,
        onContinueFeedback,
      } = latestRef.current;

      if (isTyping) {
        return;
      }

      // Ưu tiên nhấn Enter hoặc Space để qua lượt trong màn hình phản hồi kết quả lượt
      if (
        canContinueFeedback &&
        onContinueFeedback &&
        (e.key === 'Enter' || e.key === ' ' || e.code === 'Space')
      ) {
        e.preventDefault();
        onContinueFeedback();
        return;
      }

      const action = resolveBattleHotkeyAction(e.key, {
        isTyping,
        disabled,
        hasMultipleChoice,
        canUltimate,
      });

      if (!action) {
        return;
      }

      const handled = onAction(action);
      if (handled !== false) {
        if (
          action.type === 'REPLAY_TTS' ||
          action.type === 'SELECT_CHOICE' ||
          action.type === 'NORMAL_ATTACK' ||
          action.type === 'HEAVY_ATTACK' ||
          action.type === 'VOICE_CHANT' ||
          action.type === 'COMPANION_ULTIMATE' ||
          action.type === 'USE_HINT' ||
          action.type === 'TOGGLE_LIVE_MANA' ||
          action.type === 'CYCLE_STANCE' ||
          action.type === 'LANGUAGE_WEAPON' ||
          action.type === 'TONE_BLADE' ||
          action.type === 'CELESTIAL_BRUSH'
        ) {
          e.preventDefault();
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);
}
