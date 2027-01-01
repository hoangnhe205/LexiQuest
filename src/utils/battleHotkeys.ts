export type BattleHotkeyAction =
  | { type: 'SELECT_CHOICE'; index: 0 | 1 | 2 | 3 }
  | { type: 'REPLAY_TTS' }
  | { type: 'NORMAL_ATTACK' }
  | { type: 'HEAVY_ATTACK' }
  | { type: 'VOICE_CHANT' }
  | { type: 'COMPANION_ULTIMATE' }
  | { type: 'USE_HINT' }
  | { type: 'TOGGLE_LIVE_MANA' }
  | { type: 'CYCLE_STANCE' }
  | { type: 'LANGUAGE_WEAPON' }
  | { type: 'TONE_BLADE' }
  | { type: 'CELESTIAL_BRUSH' };

export interface BattleHotkeyContext {
  isTyping: boolean;
  disabled: boolean;
  hasMultipleChoice: boolean;
  canUltimate: boolean;
}

/**
 * Hàm thuần ánh xạ phím bấm PC trong BattleArena sang hành động chiến đấu.
 * Luôn trả về `null` khi đang nhập liệu (`isTyping`) hoặc đang khóa (`disabled`).
 */
export function resolveBattleHotkeyAction(
  key: string,
  context: BattleHotkeyContext
): BattleHotkeyAction | null {
  if (context.isTyping || context.disabled) {
    return null;
  }

  if (key === '1' || key === '2' || key === '3' || key === '4') {
    if (!context.hasMultipleChoice) {
      return null;
    }
    const index = (Number(key) - 1) as 0 | 1 | 2 | 3;
    return { type: 'SELECT_CHOICE', index };
  }

  if (key === 'Tab') {
    return { type: 'CYCLE_STANCE' };
  }

  if (key === ' ' || key === 'Spacebar' || key === 'Space') {
    return { type: 'REPLAY_TTS' };
  }

  const lower = key.toLowerCase();
  switch (lower) {
    case 'q':
      return { type: 'NORMAL_ATTACK' };
    case 'w':
      return { type: 'HEAVY_ATTACK' };
    case 'e':
      return { type: 'VOICE_CHANT' };
    case 'r':
      return context.canUltimate ? { type: 'COMPANION_ULTIMATE' } : null;
    case 'h':
      return { type: 'USE_HINT' };
    case 'f':
      return { type: 'TOGGLE_LIVE_MANA' };
    case 'c':
      return { type: 'LANGUAGE_WEAPON' };
    case 'v':
      return { type: 'TONE_BLADE' };
    case 'b':
      return { type: 'CELESTIAL_BRUSH' };
    default:
      return null;
  }
}

/**
 * Tính thời gian chờ hiệu ứng chuyển lượt theo chế độ Đánh Nhanh.
 * Khi `fastMode === true`, giảm còn 45% thời gian gốc với ngưỡng tối thiểu 120ms.
 */
export function getBattleTransitionDelay(baseMs: number, fastMode: boolean): number {
  if (!fastMode) {
    return baseMs;
  }
  return Math.max(120, Math.round(baseMs * 0.45));
}

/**
 * Kiểm tra xem phần tử đang focus có phải vùng nhập liệu văn bản hay không
 * để không tranh phím khi người chơi đang gõ câu tiếng Anh.
 */
export function isTypingTarget(target: EventTarget | null): boolean {
  if (!target || typeof target !== 'object') return false;
  const el = target as HTMLElement;
  const tagName = typeof el.tagName === 'string' ? el.tagName.toUpperCase() : '';
  if (tagName === 'INPUT' || tagName === 'TEXTAREA' || tagName === 'SELECT') {
    return true;
  }
  if (el.isContentEditable) {
    return true;
  }
  if (typeof el.closest === 'function' && el.closest('[contenteditable="true"]')) {
    return true;
  }
  return false;
}
