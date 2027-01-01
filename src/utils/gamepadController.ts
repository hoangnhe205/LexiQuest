export type GamepadAction =
  | 'OPTION_1'
  | 'OPTION_2'
  | 'OPTION_3'
  | 'OPTION_4'
  | 'CONFIRM'
  | 'CANCEL'
  | 'AUDIO_REPLAY'
  | 'TOGGLE_READING'
  | 'CONSUME_LIVE_MANA'
  | 'CYCLE_STANCE'
  | 'QUICK_TRAVEL'
  | 'TAB_PREV'
  | 'TAB_NEXT'
  | 'RIGHT_STICK_CONTOUR'
  | 'NAV_UP'
  | 'NAV_DOWN'
  | 'NAV_LEFT'
  | 'NAV_RIGHT';

export const DEFAULT_GAMEPAD_DEADZONE = 0.45;
export const DEFAULT_RIGHT_STICK_DEADZONE = 0.25;
export const GAMEPAD_FACE_BADGES = ['A', 'B', 'X', 'Y'] as const;

export const STANDARD_BUTTON_ACTION_MAP: Readonly<Record<number, GamepadAction>> = {
  0: 'OPTION_1', // A / Cross (or B on Nintendo)
  1: 'OPTION_2', // B / Circle (or A on Nintendo)
  2: 'OPTION_3', // X / Square
  3: 'OPTION_4', // Y / Triangle
  4: 'AUDIO_REPLAY', // LB / L1
  5: 'TOGGLE_READING', // RB / R1
  6: 'CONSUME_LIVE_MANA', // LT / L2
  8: 'CYCLE_STANCE', // Select / Back / View
  9: 'CANCEL', // Start / Options
  12: 'NAV_UP', // D-pad Up
  13: 'NAV_DOWN', // D-pad Down
  14: 'NAV_LEFT', // D-pad Left
  15: 'NAV_RIGHT', // D-pad Right
};

export type GamepadButtonInput = boolean | { pressed: boolean; value?: number };

export interface RightStickVector {
  x: number;
  y: number;
  active: boolean;
}

export interface DiffGamepadSnapshotOptions {
  /** Swaps B0 and B1 mapping so Nintendo right button (A) confirms and bottom button (B) cancels. */
  swapConfirmCancel?: boolean;
  /** Emits QUICK_TRAVEL on Select/View (B8) instead of CYCLE_STANCE. */
  emitQuickTravelOnSelect?: boolean;
}

function isButtonPressed(input: GamepadButtonInput | undefined): boolean {
  if (typeof input === 'boolean') return input;
  if (input && typeof input === 'object') {
    return Boolean(input.pressed) || (typeof input.value === 'number' && input.value > 0.5);
  }
  return false;
}

function resolveAxisDirs(
  axes: readonly number[],
  deadzone: number
): Set<GamepadAction> {
  const dirs = new Set<GamepadAction>();
  const x = typeof axes[0] === 'number' && Number.isFinite(axes[0]) ? axes[0] : 0;
  const y = typeof axes[1] === 'number' && Number.isFinite(axes[1]) ? axes[1] : 0;

  if (x <= -deadzone) dirs.add('NAV_LEFT');
  else if (x >= deadzone) dirs.add('NAV_RIGHT');

  if (y <= -deadzone) dirs.add('NAV_UP');
  else if (y >= deadzone) dirs.add('NAV_DOWN');

  return dirs;
}

/**
 * Pure helper reading Right Analog Stick axes (`axes[2]`, `axes[3]`) for Tone-Contour gestures.
 */
export function readRightStickVector(
  axes: readonly number[],
  deadzone = DEFAULT_RIGHT_STICK_DEADZONE
): RightStickVector {
  const rawX = typeof axes[2] === 'number' && Number.isFinite(axes[2]) ? axes[2] : 0;
  const rawY = typeof axes[3] === 'number' && Number.isFinite(axes[3]) ? axes[3] : 0;
  const safeDz =
    typeof deadzone === 'number' && Number.isFinite(deadzone) && deadzone >= 0
      ? deadzone
      : DEFAULT_RIGHT_STICK_DEADZONE;
  const mag = Math.hypot(rawX, rawY);
  if (mag < safeDz) {
    return { x: 0, y: 0, active: false };
  }
  return { x: rawX, y: rawY, active: true };
}

/**
 * Pure diff helper comparing previous and current gamepad snapshots.
 * Emits rising-edge button presses (no spam while held) and deadzone-filtered left stick navigation.
 */
export function diffGamepadSnapshot(
  prevButtons: readonly GamepadButtonInput[],
  nextButtons: readonly GamepadButtonInput[],
  axes: readonly number[] = [],
  deadzone = DEFAULT_GAMEPAD_DEADZONE,
  prevAxes: readonly number[] = [],
  options?: DiffGamepadSnapshotOptions
): GamepadAction[] {
  const actions: GamepadAction[] = [];
  const emitted = new Set<GamepadAction>();
  const swap = Boolean(options?.swapConfirmCancel);
  const quickTravelOnSelect = Boolean(options?.emitQuickTravelOnSelect);

  for (const [indexStr, baseAction] of Object.entries(STANDARD_BUTTON_ACTION_MAP)) {
    const idx = Number(indexStr);
    let action: GamepadAction = baseAction;
    if (swap) {
      if (idx === 0) action = 'OPTION_2';
      else if (idx === 1) action = 'OPTION_1';
    }
    if (quickTravelOnSelect && idx === 8) {
      action = 'QUICK_TRAVEL';
    }

    const wasPressed = isButtonPressed(prevButtons[idx]);
    const isPressed = isButtonPressed(nextButtons[idx]);
    if (!wasPressed && isPressed && !emitted.has(action)) {
      actions.push(action);
      emitted.add(action);
    }
  }

  const safeDeadzone =
    typeof deadzone === 'number' && Number.isFinite(deadzone) && deadzone > 0
      ? deadzone
      : DEFAULT_GAMEPAD_DEADZONE;

  const prevDirs = resolveAxisDirs(prevAxes, safeDeadzone);
  const nextDirs = resolveAxisDirs(axes, safeDeadzone);

  for (const dir of nextDirs) {
    if (!prevDirs.has(dir) && !emitted.has(dir)) {
      actions.push(dir);
      emitted.add(dir);
    }
  }

  return actions;
}

export interface GamepadConnectionInfo {
  connected: boolean;
  name: string | null;
  index: number | null;
}

export interface StartGamepadPollingOptions {
  deadzone?: number;
  rightStickDeadzone?: number;
  swapConfirmCancel?: boolean | (() => boolean);
  emitQuickTravelOnSelect?: boolean | (() => boolean);
  onAction: (action: GamepadAction, pad: Gamepad) => void;
  onRightStick?: (vec: RightStickVector, pad: Gamepad) => void;
  onAnyInput?: (pad: Gamepad) => void;
  onConnectionChange?: (info: GamepadConnectionInfo) => void;
}

function getConnectedGamepads(): Gamepad[] {
  if (typeof navigator === 'undefined' || typeof navigator.getGamepads !== 'function') {
    return [];
  }
  try {
    const list = navigator.getGamepads();
    if (!list) return [];
    const result: Gamepad[] = [];
    for (let i = 0; i < list.length; i += 1) {
      const gp = list[i];
      if (gp && gp.connected) {
        result.push(gp);
      }
    }
    return result;
  } catch {
    return [];
  }
}

/**
 * Starts a low-overhead Standard Gamepad polling loop.
 * Uses requestAnimationFrame ONLY while at least one gamepad is connected (0% CPU otherwise).
 */
export function startGamepadPolling(
  options: StartGamepadPollingOptions
): () => void {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') {
    return () => {};
  }

  const deadzone = options.deadzone ?? DEFAULT_GAMEPAD_DEADZONE;
  const rightStickDeadzone = options.rightStickDeadzone ?? DEFAULT_RIGHT_STICK_DEADZONE;
  const prevSnapshots = new Map<
    number,
    { buttons: boolean[]; axes: number[]; rightStickActive: boolean }
  >();
  let rafId: number | null = null;
  let disposed = false;

  const seedSnapshot = (pad: Gamepad) => {
    prevSnapshots.set(pad.index, {
      buttons: pad.buttons.map((b) => Boolean(b.pressed)),
      axes: [...pad.axes],
      rightStickActive: false,
    });
  };

  const stopRaf = () => {
    if (rafId !== null && typeof window.cancelAnimationFrame === 'function') {
      window.cancelAnimationFrame(rafId);
      rafId = null;
    }
  };

  const pollFrame = () => {
    if (disposed) return;
    const pads = getConnectedGamepads();
    if (pads.length === 0) {
      rafId = null;
      return;
    }

    const swapConfirmCancel =
      typeof options.swapConfirmCancel === 'function'
        ? options.swapConfirmCancel()
        : Boolean(options.swapConfirmCancel);
    const emitQuickTravelOnSelect =
      typeof options.emitQuickTravelOnSelect === 'function'
        ? options.emitQuickTravelOnSelect()
        : Boolean(options.emitQuickTravelOnSelect);

    for (const pad of pads) {
      const prev = prevSnapshots.get(pad.index) ?? {
        buttons: [],
        axes: [],
        rightStickActive: false,
      };
      const actions = diffGamepadSnapshot(
        prev.buttons,
        pad.buttons,
        pad.axes,
        deadzone,
        prev.axes,
        { swapConfirmCancel, emitQuickTravelOnSelect }
      );
      const rightStick = readRightStickVector(pad.axes, rightStickDeadzone);

      prevSnapshots.set(pad.index, {
        buttons: pad.buttons.map((b) => Boolean(b.pressed)),
        axes: [...pad.axes],
        rightStickActive: rightStick.active,
      });

      if (actions.length > 0 || rightStick.active) {
        options.onAnyInput?.(pad);
      }

      for (const action of actions) {
        options.onAction(action, pad);
      }

      if (options.onRightStick && (rightStick.active || prev.rightStickActive)) {
        options.onRightStick(rightStick, pad);
      }
    }

    if (typeof window.requestAnimationFrame === 'function') {
      rafId = window.requestAnimationFrame(pollFrame);
    }
  };

  const ensureRaf = () => {
    if (disposed || rafId !== null) return;
    if (typeof window.requestAnimationFrame === 'function') {
      rafId = window.requestAnimationFrame(pollFrame);
    }
  };

  const syncConnections = (notifyIfEmpty = false) => {
    const pads = getConnectedGamepads();
    if (pads.length > 0) {
      const primary = pads[0];
      options.onConnectionChange?.({
        connected: true,
        name: primary.id || 'Gamepad',
        index: primary.index,
      });
      for (const p of pads) {
        if (!prevSnapshots.has(p.index)) {
          seedSnapshot(p);
        }
      }
      ensureRaf();
    } else {
      stopRaf();
      if (notifyIfEmpty) {
        options.onConnectionChange?.({
          connected: false,
          name: null,
          index: null,
        });
      }
    }
  };

  const handleConnected = (event: GamepadEvent) => {
    if (event.gamepad) {
      seedSnapshot(event.gamepad);
    }
    options.onConnectionChange?.({
      connected: true,
      name: event.gamepad?.id || 'Gamepad',
      index: event.gamepad?.index ?? null,
    });
    ensureRaf();
  };

  const handleDisconnected = (event: GamepadEvent) => {
    if (event.gamepad) {
      prevSnapshots.delete(event.gamepad.index);
    }
    syncConnections(true);
  };

  window.addEventListener('gamepadconnected', handleConnected);
  window.addEventListener('gamepaddisconnected', handleDisconnected);

  // Check if a controller is already connected when mounted
  syncConnections(false);

  return () => {
    disposed = true;
    stopRaf();
    prevSnapshots.clear();
    window.removeEventListener('gamepadconnected', handleConnected);
    window.removeEventListener('gamepaddisconnected', handleDisconnected);
  };
}
