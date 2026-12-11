export type CombatCameraEventKind =
  | 'idle'
  | 'hero_attack'
  | 'hero_heavy'
  | 'hero_ultimate'
  | 'enemy_attack'
  | 'boss_skill'
  | 'parry';

export interface CameraState {
  x: number;
  y: number;
  zoom: number;
  targetX: number;
  targetZoom: number;
}

export interface CombatCameraTarget {
  targetX: number;
  targetZoom: number;
}

/** 4 hệ số chiều sâu chuẩn cho nền Parallax 4 lớp (xa -> gần mặt đất). */
export const PARALLAX_LAYER_DEPTHS = [0.08, 0.25, 0.55, 1.0] as const;

const CAMERA_DAMPING_SPEED = 7.5;
const EPSILON = 1e-4;

/** Khởi tạo trạng thái camera mặc định ở vị trí cân bằng. */
export function createCameraState(): CameraState {
  return {
    x: 0,
    y: 0,
    zoom: 1,
    targetX: 0,
    targetZoom: 1,
  };
}

/**
 * Trả về góc lia ngang (`targetX`) và độ phóng đại (`targetZoom`) mục tiêu theo sự kiện chiến đấu:
 * - Đòn của Hiệp Sĩ lia sang phải (`targetX > 0`) về phía Quái; đòn mạnh / Tuyệt Chiêu phóng sâu hơn.
 * - Đòn của Quái / Boss lia sang trái (`targetX < 0`) về phía Hiệp Sĩ.
 * - `idle` đưa camera mượt về trung tâm `(0, 1.0)`.
 */
export function getCombatCameraTarget(
  eventKind: CombatCameraEventKind
): CombatCameraTarget {
  switch (eventKind) {
    case 'hero_attack':
      return { targetX: 12, targetZoom: 1.03 };
    case 'hero_heavy':
      return { targetX: 20, targetZoom: 1.07 };
    case 'hero_ultimate':
      return { targetX: 22, targetZoom: 1.08 };
    case 'enemy_attack':
      return { targetX: -14, targetZoom: 1.04 };
    case 'boss_skill':
      return { targetX: -18, targetZoom: 1.06 };
    case 'parry':
      return { targetX: 6, targetZoom: 1.04 };
    case 'idle':
    default:
      return { targetX: 0, targetZoom: 1.0 };
  }
}

/**
 * Nội suy mượt trạng thái camera về mục tiêu bằng exponential damping (không phụ thuộc FPS).
 * Khi `reducedMotion === true`, luôn khóa cứng về `{ x: 0, y: 0, zoom: 1 }`.
 */
export function stepCameraState(
  state: CameraState,
  dt: number,
  reducedMotion = false
): CameraState {
  if (reducedMotion) {
    return {
      x: 0,
      y: 0,
      zoom: 1,
      targetX: 0,
      targetZoom: 1,
    };
  }

  const safeDt = Number.isFinite(dt) ? Math.max(0, Math.min(0.25, dt)) : 0;
  if (safeDt === 0) {
    return { ...state };
  }

  const alpha = 1 - Math.exp(-safeDt * CAMERA_DAMPING_SPEED);
  const rawX = state.x + (state.targetX - state.x) * alpha;
  const rawZoom = state.zoom + (state.targetZoom - state.zoom) * alpha;
  const targetY = -Math.max(0, state.targetZoom - 1) * 14;
  const rawY = state.y + (targetY - state.y) * alpha;

  const nextX = Math.abs(state.targetX - rawX) < EPSILON ? state.targetX : rawX;
  const nextZoom =
    Math.abs(state.targetZoom - rawZoom) < EPSILON ? state.targetZoom : rawZoom;
  const nextY = Math.abs(targetY - rawY) < EPSILON ? targetY : rawY;

  return {
    x: nextX === 0 ? 0 : nextX,
    y: nextY === 0 ? 0 : nextY,
    zoom: nextZoom,
    targetX: state.targetX,
    targetZoom: state.targetZoom,
  };
}

/**
 * Tính độ dịch chuyển ngang chính xác của 1 lớp Parallax theo vị trí camera (`cameraX`),
 * độ sâu (`depth` trong `0.08 | 0.25 | 0.55 | 1.0`) và chu kỳ lặp ngang (`wrapWidth`).
 * Khi camera lia phải (`cameraX > 0`), các lớp nền trượt ngược sang trái (giá trị âm).
 */
export function computeParallaxLayerOffset(
  cameraX: number,
  depth: number,
  wrapWidth: number
): number {
  const safeCamX = Number.isFinite(cameraX) ? cameraX : 0;
  const safeDepth = Number.isFinite(depth) ? depth : 0;
  const raw = -safeCamX * safeDepth;

  if (!Number.isFinite(wrapWidth) || wrapWidth <= 0) {
    return raw === 0 ? 0 : raw;
  }

  const wrapped = raw % wrapWidth;
  return wrapped === 0 ? 0 : wrapped;
}
