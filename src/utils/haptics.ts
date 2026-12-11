// Hệ thống Rung Phản Hồi Xúc Giác (Mobile Haptics) cho LexiQuest PWA
// An toàn tuyệt đối trên PC, iOS Safari, jsdom & tôn trọng prefers-reduced-motion.

export type HapticKind =
  | 'tap'
  | 'hit'
  | 'crit'
  | 'parry'
  | 'break'
  | 'hurt'
  | 'boss_enrage'
  | 'gacha_epic';

/**
 * Mảng nhịp rung (ms) theo từng sự kiện game feel.
 * Dùng dạng mảng [rung, nghỉ, rung, ...] tương thích chuẩn Navigator.vibrate().
 */
export const HAPTIC_PATTERNS: Record<HapticKind, number[]> = {
  tap: [12],
  hit: [22],
  crit: [30, 20, 48],
  parry: [18, 16, 28],
  break: [36, 24, 36, 24, 62],
  hurt: [52, 30, 42],
  boss_enrage: [65, 35, 65, 35, 95],
  gacha_epic: [28, 22, 40, 22, 60, 25, 85],
};

function prefersReducedMotion(): boolean {
  try {
    if (
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function'
    ) {
      return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    }
    return false;
  } catch {
    return false;
  }
}

/**
 * Kích hoạt rung phản hồi xúc giác cho thiết bị hỗ trợ Navigator.vibrate.
 * Bỏ qua im lặng khi enabled === false, prefers-reduced-motion đang bật,
 * hoặc trình duyệt không hỗ trợ (PC, iOS Safari, jsdom).
 */
export function triggerHaptic(kind: HapticKind, enabled = true): boolean {
  if (!enabled) return false;
  if (prefersReducedMotion()) return false;

  const pattern = HAPTIC_PATTERNS[kind];
  if (!pattern || pattern.length === 0) return false;

  try {
    if (
      typeof navigator === 'undefined' ||
      typeof navigator.vibrate !== 'function'
    ) {
      return false;
    }
    return Boolean(navigator.vibrate(pattern));
  } catch {
    return false;
  }
}
