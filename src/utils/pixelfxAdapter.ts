import {
  clearFrame,
  composite,
  createFrame,
  createFx,
  hex,
  painterFor,
} from '../lib/pixelfx/core/index.js';

export type Palette = readonly string[];

export interface FrameBuffer {
  w: number;
  h: number;
  ox: number;
  oy: number;
  color: Uint32Array;
  light: Uint32Array;
}

export type FxLayer = 'back' | 'front';

export interface FxMeta {
  name?: string;
  desc?: string;
  tags?: readonly string[];
  size?: readonly number[];
  origin?: readonly number[];
  duration?: number;
  loop?: boolean;
  fps?: number;
  bg?: string;
  actor?: number;
  options?: Record<string, unknown>;
}

export interface FxOptions {
  x?: number;
  y?: number;
  flip?: boolean;
  angle?: number;
  seed?: number;
  palette?: Palette | string[];
  light?: number;
  [key: string]: unknown;
}

export interface FxModule {
  meta?: FxMeta;
  create?: (opts: Record<string, unknown>) => {
    update?: (dt: number, opts: Record<string, unknown>) => void;
    draw?: (painter: PainterLike, t: number, opts: Record<string, unknown>) => void;
    drawBack?: (painter: PainterLike, t: number, opts: Record<string, unknown>) => void;
  };
  update?: (dt: number, opts: Record<string, unknown>) => void;
  draw?: (painter: PainterLike, t: number, opts: Record<string, unknown>) => void;
  drawBack?: (painter: PainterLike, t: number, opts: Record<string, unknown>) => void;
}

export interface FxInstance {
  readonly meta: FxMeta;
  readonly options: Record<string, unknown>;
  readonly t: number;
  update(dt: number): void;
  draw(frame: FrameBuffer, layer?: FxLayer): void;
  stop(): void;
  done(): boolean;
}

export interface PainterLike {
  reset(): PainterLike;
  place(x: number, y: number, flip?: boolean, angle?: number): PainterLike;
  put(sx: number, sy: number, color: number, alpha?: number): void;
  add(sx: number, sy: number, color: number, k?: number): void;
  blendPx(sx: number, sy: number, color: number, alpha: number): void;
  blend(x: number, y: number, color: number, alpha: number): void;
  disc(
    cx: number,
    cy: number,
    r: number,
    color: number | ((d: number, ang: number) => number),
    alpha: number | ((d: number, ang: number) => number)
  ): void;
  px(x: number, y: number, color: number): void;
  dot(x: number, y: number, color: number, alpha?: number): void;
  light(x: number, y: number, color: number, k?: number): void;
  rect(x: number, y: number, w: number, h: number, color: number, alpha?: number): void;
  line(
    x0: number,
    y0: number,
    x1: number,
    y1: number,
    color: number,
    alpha?: number
  ): void;
  poly(
    pts: ReadonlyArray<readonly [number, number]>,
    color: number,
    alpha?: number
  ): void;
  tri(
    x0: number,
    y0: number,
    x1: number,
    y1: number,
    x2: number,
    y2: number,
    color: number,
    alpha?: number
  ): void;
  circle(cx: number, cy: number, r: number, color: number, alpha?: number): void;
  ellipse(
    cx: number,
    cy: number,
    rx: number,
    ry: number,
    color: number,
    alpha?: number
  ): void;
  glow(x: number, y: number, r: number, color: number, k?: number): void;
  glowLine(
    x0: number,
    y0: number,
    x1: number,
    y1: number,
    r: number,
    color: number,
    k?: number
  ): void;
  glowRing(
    x: number,
    y: number,
    R: number,
    r: number,
    color: number,
    k?: number
  ): void;
}

export function hexToUint32(color: string | number): number {
  if (typeof color === 'number') return color >>> 0;
  return hex(color) >>> 0;
}

export function createPixelFrame(
  w: number,
  h: number,
  ox = 0,
  oy = 0
): FrameBuffer {
  const safeW = Math.max(1, Math.floor(w));
  const safeH = Math.max(1, Math.floor(h));
  return createFrame(safeW, safeH, ox, oy) as FrameBuffer;
}

export function clearPixelFrame(frame: FrameBuffer): FrameBuffer {
  return clearFrame(frame) as FrameBuffer;
}

export function getFramePainter(frame: FrameBuffer): PainterLike {
  return painterFor(frame) as unknown as PainterLike;
}

export function createPixelFx(
  mod: FxModule,
  options: FxOptions = {}
): FxInstance {
  const sanitized: Record<string, unknown> = { ...options };
  if (Array.isArray(options.palette)) {
    sanitized.palette = [...options.palette];
  }
  return createFx(mod as never, sanitized as never) as unknown as FxInstance;
}

export function compositeFrameToRgba(
  frame: FrameBuffer,
  out?: Uint8ClampedArray,
  bg: number | Uint32Array | null = null,
  lightK = 1
): Uint8ClampedArray {
  const target = out ?? new Uint8ClampedArray(frame.w * frame.h * 4);
  composite(frame as never, target as never, bg as never, lightK);
  return target;
}

export function canUseCanvasImageData(): boolean {
  return typeof ImageData !== 'undefined';
}

/**
 * Safely blits a composited FrameBuffer onto a 2D canvas context.
 * Returns `false` (without throwing) when running in headless/jsdom environments
 * where `ImageData` or 2D canvas methods are unavailable.
 */
export function presentFrameToCanvas(
  ctx: CanvasRenderingContext2D | null | undefined,
  frame: FrameBuffer,
  rgbaScratch?: Uint8ClampedArray,
  bg: number | Uint32Array | null = null,
  lightK = 1
): boolean {
  if (!ctx || typeof ctx.putImageData !== 'function') {
    return false;
  }

  const rgba = compositeFrameToRgba(frame, rgbaScratch, bg, lightK);

  try {
    if (typeof ImageData !== 'undefined') {
      const clamped =
        rgba.buffer instanceof ArrayBuffer
          ? (rgba as Uint8ClampedArray<ArrayBuffer>)
          : new Uint8ClampedArray(rgba);
      const imageData = new ImageData(clamped, frame.w, frame.h);
      ctx.putImageData(imageData, 0, 0);
      return true;
    }

    if (typeof ctx.createImageData === 'function') {
      const imageData = ctx.createImageData(frame.w, frame.h);
      imageData.data.set(rgba);
      ctx.putImageData(imageData, 0, 0);
      return true;
    }
  } catch {
    return false;
  }

  return false;
}
