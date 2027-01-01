/**
 * Pure Rule-of-Three Cloze Deduction & Adaptive Scaffolding Fade Engine (Wave 37)
 * Zero DOM dependencies. Never leaks per-slot correctness on partial matches.
 */
import type { ClozeEncounter } from '../data/clozeEncounters';
import type { FsrsMemoryStore } from './fsrsMemoryHub';

export type RuleOfThreeStatus = 'incomplete' | 'solved' | 'almost' | 'wrong';

export interface RuleOfThreeResult {
  status: RuleOfThreeStatus;
  locked: boolean;
  filledCount: number;
  maxErrorsHint: number | null;
  borderTone: 'neutral' | 'emerald' | 'amber' | 'rose';
  messageVi: string;
  messageEn: string;
}

export type ScaffoldingVisibility = 'full' | 'dimmed' | 'hidden';

export interface ScaffoldingVisibilityResult {
  visibility: ScaffoldingVisibility;
  stabilityDays: number;
  usedHint: boolean;
  canPeek: boolean;
}

function normalizeAnswer(value: string | null | undefined): string {
  return String(value ?? '').trim().toLowerCase();
}

/**
 * Evaluates a 3-slot Cloze puzzle under the Rule-of-Three lock:
 * - Never reveals which individual slot is correct or wrong.
 * - Unlocks & translates ONLY when all 3 slots are correct simultaneously.
 */
export function evaluateRuleOfThree(
  encounter: ClozeEncounter,
  assignedWords: readonly (string | null | undefined)[]
): RuleOfThreeResult {
  const filled = [0, 1, 2].map((idx) => normalizeAnswer(assignedWords[idx]));
  const filledCount = filled.filter(Boolean).length;

  if (filledCount < 3) {
    return {
      status: 'incomplete',
      locked: false,
      filledCount,
      maxErrorsHint: null,
      borderTone: 'neutral',
      messageVi: `Hãy điền đủ cả 3 ô trống (${filledCount}/3) rồi mới khóa kết quả.`,
      messageEn: `Fill all 3 blanks (${filledCount}/3) before locking your deduction.`,
    };
  }

  let correctCount = 0;
  for (let i = 0; i < 3; i += 1) {
    if (filled[i] === normalizeAnswer(encounter.slots[i].answer)) {
      correctCount += 1;
    }
  }

  if (correctCount === 3) {
    return {
      status: 'solved',
      locked: true,
      filledCount: 3,
      maxErrorsHint: 0,
      borderTone: 'emerald',
      messageVi: '✨ Mở khóa thành công! Toàn bộ cổ thư đã được dịch mượt.',
      messageEn: '✨ Unlocked! The full passage has been restored.',
    };
  }

  if (correctCount === 1 || correctCount === 2) {
    return {
      status: 'almost',
      locked: false,
      filledCount: 3,
      maxErrorsHint: 2,
      borderTone: 'amber',
      messageVi: 'Còn tối đa 2 lỗi sai — Kiểm tra lại ngữ cảnh!',
      messageEn: 'Up to 2 errors remaining — Re-check the context!',
    };
  }

  return {
    status: 'wrong',
    locked: false,
    filledCount: 3,
    maxErrorsHint: 3,
    borderTone: 'rose',
    messageVi: 'Cả 3 từ chưa khớp ngữ cảnh. Hãy đọc lại manh mối ở hai câu liền kề!',
    messageEn: 'None of the three words fit the context. Re-read the surrounding clues!',
  };
}

/**
 * Adaptive Scaffolding Fade driven by FSRS-6 Stability (S days):
 * - isPeeking === true -> 'full' (flags usedHint: true for FSRS grading)
 * - S < 3 days (or unseen) -> 'full'
 * - 3 <= S < 14 days -> 'dimmed'
 * - S >= 14 days -> 'hidden'
 */
export function resolveScaffoldingVisibility(
  conceptId: string,
  fsrsStore: FsrsMemoryStore | null | undefined,
  isPeeking = false
): ScaffoldingVisibilityResult {
  const key = String(conceptId ?? '').trim();
  const normalizedKey = key.toLowerCase();
  const cardEntry =
    fsrsStore?.cards?.[key] ??
    fsrsStore?.cards?.[normalizedKey] ??
    undefined;

  const rawStability = cardEntry?.card?.stability ?? 0;
  const stabilityDays =
    typeof rawStability === 'number' && Number.isFinite(rawStability) && rawStability > 0
      ? Number(rawStability.toFixed(2))
      : 0;

  if (isPeeking) {
    return {
      visibility: 'full',
      stabilityDays,
      usedHint: true,
      canPeek: false,
    };
  }

  if (stabilityDays < 3) {
    return {
      visibility: 'full',
      stabilityDays,
      usedHint: false,
      canPeek: false,
    };
  }

  if (stabilityDays < 14) {
    return {
      visibility: 'dimmed',
      stabilityDays,
      usedHint: false,
      canPeek: true,
    };
  }

  return {
    visibility: 'hidden',
    stabilityDays,
    usedHint: false,
    canPeek: true,
  };
}
