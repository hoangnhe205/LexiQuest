import type { ParallaxLayerImageMap, ParallaxLayerIndex, ParallaxThemeId } from './parallaxStageRenderer';

export interface SpriteAnimationClip {
  row: number;
  startCol: number;
  frames: number;
  fps: number;
  loop: boolean;
}

export interface SpriteSheetSpec {
  id: string;
  src: string;
  frameWidth: number;
  frameHeight: number;
  anchorX?: number;
  anchorY?: number;
  scale?: number;
  offsetY?: number;
  animations: Record<string, SpriteAnimationClip>;
}

export interface SpriteFrameRect {
  sx: number;
  sy: number;
  sw: number;
  sh: number;
  frameIndex: number;
}

export interface DrawSpriteFrameDest {
  /** Tọa độ X neo chân nhân vật trên canvas */
  x: number;
  /** Tọa độ Y neo mặt đất trên canvas */
  y: number;
  scale?: number;
  anchorX?: number;
  anchorY?: number;
  offsetY?: number;
  flipX?: boolean;
  alpha?: number;
  /** Cường độ chớp trắng khi trúng đòn (0..1) */
  hitFlash?: number;
}

export interface SpriteManifest {
  version?: number;
  sprites?: Record<string, SpriteSheetSpec>;
  backgrounds?: Partial<
    Record<
      ParallaxThemeId | string,
      Partial<Record<'layer0' | 'layer1' | 'layer2' | 'layer3', string>>
    >
  >;
}

export interface ReadySpriteAsset {
  spec: SpriteSheetSpec;
  image: CanvasImageSource;
  isOverride: boolean;
}

/**
 * Hàm thuần tính khung cắt `{ sx, sy, sw, sh, frameIndex }` từ `SpriteSheetSpec`:
 * - Tự dự phòng về `'idle'` (hoặc clip đầu tiên) nếu thiếu tên hoạt ảnh.
 * - Hỗ trợ hoạt ảnh lặp (`loop: true`) và hoạt ảnh chạy 1 lần dừng ở khung cuối (`loop: false`).
 */
export function computeSpriteFrameRect(
  spec: SpriteSheetSpec,
  animName: string,
  elapsedSec: number
): SpriteFrameRect {
  const sw = Math.max(1, Math.floor(spec.frameWidth));
  const sh = Math.max(1, Math.floor(spec.frameHeight));

  const animations = spec.animations ?? {};
  const clip: SpriteAnimationClip | undefined =
    animations[animName] ??
    animations.idle ??
    Object.values(animations)[0];

  if (!clip) {
    return { sx: 0, sy: 0, sw, sh, frameIndex: 0 };
  }

  const frames = Math.max(1, Math.floor(clip.frames));
  const fps = Number.isFinite(clip.fps) && clip.fps > 0 ? clip.fps : 0;
  const safeElapsed = Number.isFinite(elapsedSec) ? Math.max(0, elapsedSec) : 0;
  const rawIndex = fps > 0 ? Math.floor(safeElapsed * fps) : 0;

  const frameIndex = clip.loop
    ? rawIndex % frames
    : Math.min(frames - 1, rawIndex);

  const row = Math.max(0, Math.floor(clip.row));
  const startCol = Math.max(0, Math.floor(clip.startCol));

  return {
    sx: (startCol + frameIndex) * sw,
    sy: row * sh,
    sw,
    sh,
    frameIndex,
  };
}

/** Một offscreen canvas nhỏ tái sử dụng cho hiệu ứng chớp trắng `hitFlash` (không cấp phát mỗi frame). */
let sharedFlashCanvas: HTMLCanvasElement | null = null;
let sharedFlashCtx: CanvasRenderingContext2D | null = null;

function getReusableFlashBuffer(
  w: number,
  h: number
): { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D } | null {
  if (typeof document === 'undefined' || typeof document.createElement !== 'function') {
    return null;
  }
  if (!sharedFlashCanvas) {
    sharedFlashCanvas = document.createElement('canvas');
    sharedFlashCtx = sharedFlashCanvas.getContext('2d');
  }
  if (!sharedFlashCanvas || !sharedFlashCtx) return null;

  const safeW = Math.max(1, Math.ceil(w));
  const safeH = Math.max(1, Math.ceil(h));
  if (sharedFlashCanvas.width < safeW) sharedFlashCanvas.width = safeW;
  if (sharedFlashCanvas.height < safeH) sharedFlashCanvas.height = safeH;
  return { canvas: sharedFlashCanvas, ctx: sharedFlashCtx };
}

/**
 * Vẽ 1 khung hình từ ảnh PNG spritesheet lên Canvas 2D với `imageSmoothingEnabled = false`.
 * Hỗ trợ lật ngang `flipX`, độ mờ `alpha` và chớp trắng `hitFlash` qua offscreen canvas tái sử dụng.
 */
export function drawSpriteFrame(
  ctx: CanvasRenderingContext2D | null | undefined,
  img: CanvasImageSource | null | undefined,
  rect: SpriteFrameRect,
  dest: DrawSpriteFrameDest
): boolean {
  if (!ctx || !img || typeof ctx.drawImage !== 'function') {
    return false;
  }

  const scale =
    typeof dest.scale === 'number' && Number.isFinite(dest.scale) && dest.scale > 0
      ? dest.scale
      : 1;
  const anchorX =
    typeof dest.anchorX === 'number' && Number.isFinite(dest.anchorX)
      ? dest.anchorX
      : 0.5;
  const anchorY =
    typeof dest.anchorY === 'number' && Number.isFinite(dest.anchorY)
      ? dest.anchorY
      : 1;
  const offsetY =
    typeof dest.offsetY === 'number' && Number.isFinite(dest.offsetY)
      ? dest.offsetY
      : 0;
  const alpha =
    typeof dest.alpha === 'number' && Number.isFinite(dest.alpha)
      ? Math.max(0, Math.min(1, dest.alpha))
      : 1;
  const hitFlash =
    typeof dest.hitFlash === 'number' && Number.isFinite(dest.hitFlash)
      ? Math.max(0, Math.min(1, dest.hitFlash))
      : 0;

  if (alpha <= 0.001) return false;

  const dw = Math.max(1, Math.round(rect.sw * scale));
  const dh = Math.max(1, Math.round(rect.sh * scale));
  const dx = Math.round(-dw * anchorX);
  const dy = Math.round(-dh * anchorY + offsetY);

  try {
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.globalAlpha = alpha;
    ctx.translate(Math.round(dest.x), Math.round(dest.y));
    if (dest.flipX) {
      ctx.scale(-1, 1);
    }

    ctx.drawImage(img, rect.sx, rect.sy, rect.sw, rect.sh, dx, dy, dw, dh);

    if (hitFlash > 0.02) {
      const flashBuf = getReusableFlashBuffer(rect.sw, rect.sh);
      if (flashBuf) {
        const fctx = flashBuf.ctx;
        fctx.save();
        fctx.imageSmoothingEnabled = false;
        fctx.globalCompositeOperation = 'source-over';
        fctx.clearRect(0, 0, rect.sw, rect.sh);
        fctx.drawImage(
          img,
          rect.sx,
          rect.sy,
          rect.sw,
          rect.sh,
          0,
          0,
          rect.sw,
          rect.sh
        );
        fctx.globalCompositeOperation = 'source-atop';
        fctx.fillStyle = '#ffffff';
        fctx.fillRect(0, 0, rect.sw, rect.sh);
        fctx.restore();

        ctx.globalAlpha = alpha * hitFlash;
        ctx.drawImage(flashBuf.canvas, 0, 0, rect.sw, rect.sh, dx, dy, dw, dh);
      }
    }

    ctx.restore();
    return true;
  } catch {
    try {
      ctx.restore();
    } catch {
      // ignore
    }
    return false;
  }
}

type ImageEntryStatus = 'loading' | 'loaded' | 'failed';

interface CachedImageEntry {
  status: ImageEntryStatus;
  image: HTMLImageElement | null;
}

interface OverrideEntry {
  spec: SpriteSheetSpec;
  image: CanvasImageSource;
}

type ManifestStatus = 'idle' | 'loading' | 'loaded' | 'failed';

function canUseBrowserImage(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof Image !== 'undefined' &&
    typeof window.navigator !== 'undefined' &&
    !/jsdom/i.test(window.navigator.userAgent ?? '')
  );
}

/**
 * Bộ nhớ đệm tải PNG spritesheet bất đồng bộ an toàn:
 * - Tải `/sprites/manifest.json` đúng 1 lần duy nhất (ghi nhớ cả lỗi 404 để không spam request).
 * - Ghi nhớ từng ảnh `loaded | failed` theo URL.
 * - Hỗ trợ nạp thử cục bộ theo phiên (`setOverride`) từ Sprite Studio Modal.
 * - An toàn tuyệt đối trên `jsdom` / môi trường thiếu `Image` hoặc `fetch`.
 */
export class SpriteSheetCache {
  private manifestStatus: ManifestStatus = 'idle';
  private manifest: SpriteManifest | null = null;
  private manifestPromise: Promise<SpriteManifest | null> | null = null;
  private images = new Map<string, CachedImageEntry>();
  private overrides = new Map<string, OverrideEntry>();
  private listeners = new Set<() => void>();

  public getManifestStatus(): ManifestStatus {
    return this.manifestStatus;
  }

  public getManifest(): SpriteManifest | null {
    return this.manifest;
  }

  public subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private emitChange(): void {
    for (const fn of this.listeners) {
      try {
        fn();
      } catch {
        // ignore listener error
      }
    }
  }

  /**
   * Đọc `/sprites/manifest.json` đúng 1 lần duy nhất.
   * Nếu thất bại (404 / offline / môi trường jsdom), đánh dấu `failed` để không gọi lặp lại.
   */
  public loadManifest(url = '/sprites/manifest.json'): Promise<SpriteManifest | null> {
    if (this.manifestStatus === 'loaded') {
      return Promise.resolve(this.manifest);
    }
    if (this.manifestStatus === 'failed') {
      return Promise.resolve(null);
    }
    if (this.manifestPromise) {
      return this.manifestPromise;
    }

    if (typeof fetch !== 'function' || !canUseBrowserImage()) {
      this.manifestStatus = 'failed';
      return Promise.resolve(null);
    }

    this.manifestStatus = 'loading';
    this.manifestPromise = fetch(url, { cache: 'force-cache' })
      .then(async (res) => {
        if (!res.ok) {
          this.manifestStatus = 'failed';
          return null;
        }
        const data = (await res.json()) as SpriteManifest;
        if (!data || typeof data !== 'object') {
          this.manifestStatus = 'failed';
          return null;
        }
        this.manifest = {
          version: typeof data.version === 'number' ? data.version : 1,
          sprites:
            data.sprites && typeof data.sprites === 'object' ? data.sprites : {},
          backgrounds:
            data.backgrounds && typeof data.backgrounds === 'object'
              ? data.backgrounds
              : {},
        };
        this.manifestStatus = 'loaded';
        this.emitChange();
        return this.manifest;
      })
      .catch(() => {
        this.manifestStatus = 'failed';
        return null;
      })
      .finally(() => {
        this.manifestPromise = null;
      });

    return this.manifestPromise;
  }

  /** Nạp trước 1 ảnh PNG theo URL và ghi nhớ kết quả (không gọi lại nếu lỗi 404). */
  public requestImage(src: string): HTMLImageElement | null {
    const cleanSrc = src.trim();
    if (!cleanSrc) return null;

    const existing = this.images.get(cleanSrc);
    if (existing) {
      return existing.status === 'loaded' ? existing.image : null;
    }

    if (!canUseBrowserImage()) {
      this.images.set(cleanSrc, { status: 'failed', image: null });
      return null;
    }

    const entry: CachedImageEntry = { status: 'loading', image: null };
    this.images.set(cleanSrc, entry);

    try {
      const img = new Image();
      img.decoding = 'async';
      img.onload = () => {
        if (img.naturalWidth > 0 && img.naturalHeight > 0) {
          entry.status = 'loaded';
          entry.image = img;
          this.emitChange();
        } else {
          entry.status = 'failed';
          entry.image = null;
        }
      };
      img.onerror = () => {
        entry.status = 'failed';
        entry.image = null;
      };
      img.src = cleanSrc;
    } catch {
      entry.status = 'failed';
      entry.image = null;
    }

    return null;
  }

  /** Đăng ký spritesheet thử cục bộ trong phiên hiện tại (từ Sprite Studio). */
  public setOverride(
    id: string,
    spec: SpriteSheetSpec,
    image: CanvasImageSource
  ): void {
    const key = id.trim().toLowerCase();
    if (!key) return;
    this.overrides.set(key, { spec, image });
    this.emitChange();
  }

  public clearOverride(id?: string): void {
    if (id === undefined) {
      if (this.overrides.size === 0) return;
      this.overrides.clear();
      this.emitChange();
      return;
    }
    const key = id.trim().toLowerCase();
    if (this.overrides.delete(key)) {
      this.emitChange();
    }
  }

  public hasOverride(id: string): boolean {
    return this.overrides.has(id.trim().toLowerCase());
  }

  public getOverrideIds(): string[] {
    return Array.from(this.overrides.keys());
  }

  /**
   * Tra cứu spritesheet đã sẵn sàng vẽ theo danh sách khóa ưu tiên (ví dụ `['hero', 'knight']`).
   * Ưu tiên bản thử cục bộ (Sprite Studio) trước `manifest.json`.
   */
  public getReadySprite(
    keys: string | readonly (string | null | undefined)[]
  ): ReadySpriteAsset | null {
    const list = typeof keys === 'string' ? [keys] : keys;
    for (const rawKey of list) {
      if (!rawKey) continue;
      const key = rawKey.trim().toLowerCase();
      if (!key) continue;

      const ov = this.overrides.get(key);
      if (ov) {
        return { spec: ov.spec, image: ov.image, isOverride: true };
      }

      const spec =
        this.manifest?.sprites?.[rawKey] ?? this.manifest?.sprites?.[key];
      if (spec && spec.src) {
        const img = this.requestImage(spec.src);
        if (img) {
          return { spec, image: img, isOverride: false };
        }
      }
    }
    return null;
  }

  /**
   * Lấy bản đồ ảnh nền PNG theo lớp (`0..3`) cho 1 chủ đề Parallax nếu có khai báo trong `manifest.json`.
   * Không tự đoán URL để tránh spam request 404.
   */
  public getBackgroundLayerImages(
    theme: ParallaxThemeId
  ): ParallaxLayerImageMap | undefined {
    const bgConfig = this.manifest?.backgrounds?.[theme];
    if (!bgConfig) return undefined;

    const map: ParallaxLayerImageMap = {};
    let hasAny = false;
    const keys: Array<[ParallaxLayerIndex, 'layer0' | 'layer1' | 'layer2' | 'layer3']> = [
      [0, 'layer0'],
      [1, 'layer1'],
      [2, 'layer2'],
      [3, 'layer3'],
    ];

    for (const [idx, prop] of keys) {
      const src = bgConfig[prop];
      if (typeof src === 'string' && src.trim().length > 0) {
        const img = this.requestImage(src);
        if (img) {
          map[idx] = img;
          hasAny = true;
        }
      }
    }

    return hasAny ? map : undefined;
  }

  public resetForTests(): void {
    this.manifestStatus = 'idle';
    this.manifest = null;
    this.manifestPromise = null;
    this.images.clear();
    this.overrides.clear();
    this.listeners.clear();
  }
}

export const spriteSheetCache = new SpriteSheetCache();
