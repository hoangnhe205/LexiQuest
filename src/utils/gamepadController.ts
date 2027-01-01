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
  | 'NAV_UP'
  | 'NAV_DOWN'
  | 'NAV_LEFT'
  | 'NAV_RIGHT';

export const DEFAULT_GAMEPAD_DEADZONE = 0.45;
export const GAMEPAD_FACE_BADGES = ['A', 'B', 'X', 'Y'] as const;

export const STANDARD_BUTTON_ACTION_MAP: Readonly<Record<number, GamepadAction>> = {
  0: 'OPTION_1', // A / Cross
  1: 'OPTION_2', // B / Circle
  2: 'OPTION_3', // X / Square
  3: 'OPTION_4', // Y / Triangle
  4: 'AUDIO_REPLAY', // LB / L1
  5: 'TOGGLE_READING', // RB / R1
  6: 'CONSUME_LIVE_MANA', // LT / L2
  8: 'CYCLE_STANCE', // Select / Back
  9: 'CANCEL', // Start / Options
  12: 'NAV_UP', // D-pad Up
  13: 'NAV_DOWN', // D-pad Down
  14: 'NAV_LEFT', // D-pad Left
  15: 'NAV_RIGHT', // D-pad Right
};

export type GamepadButtonInput = boolean | { pressed: boolean; value?: number };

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
 * Pure diff helper comparing previous and current gamepad snapshots.
 * Emits rising-edge button presses (no spam while held) and deadzone-filtered left stick navigation.
 */
export function diffGamepadSnapshot(
  prevButtons: readonly GamepadButtonInput[],
  nextButtons: readonly GamepadButtonInput[],
  axes: readonly number[] = [],
  deadzone = DEFAULT_GAMEPAD_DEADZONE,
  prevAxes: readonly number[] = []
): GamepadAction[] {
  const actions: GamepadAction[] = [];
  const emitted = new Set<GamepadAction>();

  for (const [indexStr, action] of Object.entries(STANDARD_BUTTON_ACTION_MAP)) {
    const idx = Number(indexStr);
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
  onAction: (action: GamepadAction, pad: Gamepad) => void;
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
  const prevSnapshots = new Map<number, { buttons: boolean[]; axes: number[] }>();
  let rafId: number | null = null;
  let disposed = false;

  const seedSnapshot = (pad: Gamepad) => {
    prevSnapshots.set(pad.index, {
      buttons: pad.buttons.map((b) => Boolean(b.pressed)),
      axes: [...pad.axes],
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

    for (const pad of pads) {
      const prev = prevSnapshots.get(pad.index) ?? {
        buttons: [],
        axes: [],
      };
      const actions = diffGamepadSnapshot(
        prev.buttons,
        pad.buttons,
        pad.axes,
        deadzone,
        prev.axes
      );
      prevSnapshots.set(pad.index, {
        buttons: pad.buttons.map((b) => Boolean(b.pressed)),
        axes: [...pad.axes],
      });
      for (const action of actions) {
        options.onAction(action, pad);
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
