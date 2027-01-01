/**
 * Pure Battle Viewport Layout Calculator & Focus Overdrive Preview (Wave 40)
 * - Zero DOM dependencies so every preset is unit-testable to the exact pixel.
 * - Guarantees integer pixel scaling (scale: 1 | 2) and zero horizontal overflow on 375px mobile.
 */

import {
  advanceFocusGauge,
  type FocusGaugeState,
  type FocusZone,
  type TacticalSkill,
} from './tacticalCombatEngine';

export type BattleViewportPresetId =
  | 'desktop_720p'
  | 'itch_960_mode_b'
  | 'itch_960_mode_a'
  | 'mobile_keyboard_compact'
  | 'mobile_portrait';

export interface CanvasCropRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface BattleViewportInput {
  width: number;
  height: number;
  hasLongPrompt?: boolean;
  isKeyboardOpen?: boolean;
}

export interface BattleViewportPreset {
  id: BattleViewportPresetId;
  headerHeight: number;
  stageHeight: number;
  trayHeight: number;
  totalHeight: number;
  canvasCrop: CanvasCropRect;
  scale: 1 | 2;
  canvasCssWidth: number;
  canvasCssHeight: number;
  wingWidth: number;
  safeMarginX: number;
  maxContainerWidth: number;
  isMobile: boolean;
  isCompactStage: boolean;
  showSideWings: boolean;
}

export interface FocusOverdrivePreview {
  predictedValue: number;
  predictedZone: FocusZone;
  delta: number;
  isHighlightedMatch: boolean;
}

export function computeBattleViewportPreset(
  input: BattleViewportInput
): BattleViewportPreset {
  const safeW =
    typeof input.width === 'number' && Number.isFinite(input.width) && input.width > 0
      ? input.width
      : 1280;
  const safeH =
    typeof input.height === 'number' && Number.isFinite(input.height) && input.height > 0
      ? input.height
      : 720;
  const hasLongPrompt = Boolean(input.hasLongPrompt);
  const isKeyboardOpen = Boolean(input.isKeyboardOpen);

  if (safeW >= 1180 && safeH >= 680) {
    return {
      id: 'desktop_720p',
      headerHeight: 48,
      stageHeight: 360,
      trayHeight: 312,
      totalHeight: 720,
      canvasCrop: { x: 0, y: 0, w: 400, h: 176 },
      scale: 2,
      canvasCssWidth: 800,
      canvasCssHeight: 352,
      wingWidth: 224,
      safeMarginX: 16,
      maxContainerWidth: 1280,
      isMobile: false,
      isCompactStage: false,
      showSideWings: true,
    };
  }

  if (safeW >= 880 && hasLongPrompt) {
    return {
      id: 'itch_960_mode_a',
      headerHeight: 40,
      stageHeight: 184,
      trayHeight: 316,
      totalHeight: 540,
      canvasCrop: { x: 0, y: 0, w: 400, h: 176 },
      scale: 1,
      canvasCssWidth: 400,
      canvasCssHeight: 176,
      wingWidth: 264,
      safeMarginX: 16,
      maxContainerWidth: 960,
      isMobile: false,
      isCompactStage: false,
      showSideWings: true,
    };
  }

  if (safeW >= 880 && !hasLongPrompt) {
    return {
      id: 'itch_960_mode_b',
      headerHeight: 40,
      stageHeight: 264,
      trayHeight: 236,
      totalHeight: 540,
      canvasCrop: { x: 40, y: 24, w: 320, h: 128 },
      scale: 2,
      canvasCssWidth: 640,
      canvasCssHeight: 256,
      wingWidth: 144,
      safeMarginX: 16,
      maxContainerWidth: 960,
      isMobile: false,
      isCompactStage: false,
      showSideWings: true,
    };
  }

  if (isKeyboardOpen) {
    const headerHeight = 40;
    const stageHeight = 48;
    const trayHeight = Math.max(200, Math.round(safeH - 88));
    return {
      id: 'mobile_keyboard_compact',
      headerHeight,
      stageHeight,
      trayHeight,
      totalHeight: headerHeight + stageHeight + trayHeight,
      canvasCrop: { x: 24, y: 0, w: 352, h: 176 },
      scale: 1,
      canvasCssWidth: Math.max(0, Math.min(352, Math.floor(safeW - 16))),
      canvasCssHeight: 48,
      wingWidth: 0,
      safeMarginX: 8,
      maxContainerWidth: Math.floor(safeW),
      isMobile: true,
      isCompactStage: true,
      showSideWings: false,
    };
  }

  const headerHeight = 40;
  const stageHeight = 196;
  const trayHeight = Math.max(300, Math.round(safeH - 236));
  return {
    id: 'mobile_portrait',
    headerHeight,
    stageHeight,
    trayHeight,
    totalHeight: headerHeight + stageHeight + trayHeight,
    canvasCrop: { x: 24, y: 0, w: 352, h: 176 },
    scale: 1,
    canvasCssWidth: Math.max(240, Math.min(352, Math.floor(safeW - 16))),
    canvasCssHeight: 176,
    wingWidth: 0,
    safeMarginX: 8,
    maxContainerWidth: Math.floor(safeW),
    isMobile: true,
    isCompactStage: false,
    showSideWings: false,
  };
}

/**
 * Pure non-mutating predictor for the Focus Overdrive Ghost Preview Arrow.
 * Simulates executing `candidateSkill` accurately without altering live combat state.
 */
export function previewFocusOverdriveTarget(
  focusState: FocusGaugeState,
  candidateSkill: TacticalSkill | null,
  noMicMode = false,
  skillPool?: readonly TacticalSkill[]
): FocusOverdrivePreview {
  if (candidateSkill === null) {
    return {
      predictedValue: focusState.value,
      predictedZone: focusState.zone,
      delta: 0,
      isHighlightedMatch: false,
    };
  }

  const snapshot: FocusGaugeState = { ...focusState };
  const next = advanceFocusGauge(snapshot, {
    usedSkill: candidateSkill,
    isCorrect: true,
    tookDamage: false,
    noMicMode,
    skillPool,
  });

  return {
    predictedValue: next.value,
    predictedZone: next.zone,
    delta: next.value - focusState.value,
    isHighlightedMatch:
      next.value < focusState.value ||
      (focusState.value === 0 && candidateSkill === focusState.highlightedSkill),
  };
}
