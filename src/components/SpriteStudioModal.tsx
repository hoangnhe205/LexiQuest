import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useI18n } from '../contexts/I18nContext';
import {
  Check,
  Copy,
  Layers,
  Palette,
  Play,
  RotateCcw,
  Sparkles,
  Upload,
  X,
} from 'lucide-react';
import {
  clearPixelFrame,
  createPixelFrame,
  createPixelFx,
  presentFrameToCanvas,
  type FxInstance,
} from '../utils/pixelfxAdapter';
import { loadPixelFxModule } from '../utils/pixelfxRegistry';
import {
  renderParallaxBackground,
  type ParallaxThemeId,
} from '../utils/parallaxStageRenderer';
import {
  computeSpriteFrameRect,
  drawSpriteFrame,
  spriteSheetCache,
  type SpriteSheetSpec,
} from '../utils/spriteSheetEngine';

export interface SpriteStudioModalProps {
  graphicsMode: 'procedural' | 'spritesheet';
  parallaxEnabled: boolean;
  onChangeGraphicsMode: (mode: 'procedural' | 'spritesheet') => void;
  onToggleParallax: (enabled: boolean) => void;
  onClose: () => void;
}

type StudioSlot = 'hero' | 'monster' | 'companion';
type PreviewAnim = 'idle' | 'slash' | 'hurt';

const PREVIEW_W = 320;
const PREVIEW_H = 152;
const PREVIEW_GROUND_Y = 136;

const THEME_LABELS: Array<{ id: ParallaxThemeId; label: string }> = [
  { id: 'meadow_night', label: 'Thảo Nguyên' },
  { id: 'clockwork_dusk', label: 'Chợ Đồng Hồ' },
  { id: 'obsidian_citadel', label: 'Hắc Diện' },
  { id: 'astral_raid', label: 'Cực Quang' },
];

const SLOT_LABELS: Array<{ id: StudioSlot; label: string; defaultSrc: string }> = [
  { id: 'hero', label: 'Hiệp Sĩ (hero)', defaultSrc: '/sprites/hero/knight.png' },
  { id: 'monster', label: 'Quái Vật (monster)', defaultSrc: '/sprites/monsters/slime.png' },
  { id: 'companion', label: 'Linh Thú (companion)', defaultSrc: '/sprites/companions/ink_dragon.png' },
];

export const SpriteStudioModal: React.FC<SpriteStudioModalProps> = ({
  graphicsMode,
  parallaxEnabled,
  onChangeGraphicsMode,
  onToggleParallax,
  onClose,
}) => {
  const { t } = useI18n();
  const [slot, setSlot] = useState<StudioSlot>('hero');
  const [previewTheme, setPreviewTheme] = useState<ParallaxThemeId>('meadow_night');
  const [previewAnim, setPreviewAnim] = useState<PreviewAnim>('idle');

  const [frameWidth, setFrameWidth] = useState(48);
  const [frameHeight, setFrameHeight] = useState(48);
  const [scale, setScale] = useState(1.2);
  const [fps, setFps] = useState(8);
  const [idleFrames, setIdleFrames] = useState(4);
  const [slashFrames, setSlashFrames] = useState(4);
  const [hurtFrames, setHurtFrames] = useState(2);

  const [fileName, setFileName] = useState<string | null>(null);
  const [imageSize, setImageSize] = useState<{ w: number; h: number } | null>(null);
  const [loadedImg, setLoadedImg] = useState<HTMLImageElement | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);

  const [activeOverrides, setActiveOverrides] = useState<string[]>(() =>
    spriteSheetCache.getOverrideIds()
  );
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [copiedJson, setCopiedJson] = useState(false);

  const objectUrlRef = useRef<string | null>(null);
  const previewCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const activeFxRef = useRef<FxInstance[]>([]);
  const animClockRef = useRef(0);
  const frameReadoutRef = useRef<HTMLSpanElement | null>(null);

  // Dọn sạch URL.createObjectURL khi đóng modal
  useEffect(() => {
    return () => {
      if (objectUrlRef.current) {
        URL.revokeObjectURL(objectUrlRef.current);
        objectUrlRef.current = null;
      }
    };
  }, []);

  // Đóng bằng phím Escape
  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [onClose]);

  const maxRows = useMemo(() => {
    if (!imageSize || frameHeight <= 0) return 3;
    return Math.max(1, Math.floor(imageSize.h / frameHeight));
  }, [imageSize, frameHeight]);

  const spec: SpriteSheetSpec = useMemo(() => {
    const slotMeta = SLOT_LABELS.find((s) => s.id === slot) ?? SLOT_LABELS[0];
    const safeW = Math.max(8, Math.min(512, Math.floor(frameWidth) || 32));
    const safeH = Math.max(8, Math.min(512, Math.floor(frameHeight) || 32));
    const safeFps = Math.max(1, Math.min(30, Math.floor(fps) || 8));
    const safeScale = Math.max(0.25, Math.min(4, Number(scale) || 1));

    const slashRow = Math.min(1, maxRows - 1);
    const hurtRow = Math.min(2, maxRows - 1);

    return {
      id: slot,
      src: fileName ? `/sprites/${slot}/${fileName}` : slotMeta.defaultSrc,
      frameWidth: safeW,
      frameHeight: safeH,
      anchorX: 0.5,
      anchorY: 1,
      scale: Number(safeScale.toFixed(2)),
      offsetY: 0,
      animations: {
        idle: {
          row: 0,
          startCol: 0,
          frames: Math.max(1, Math.min(32, Math.floor(idleFrames) || 1)),
          fps: safeFps,
          loop: true,
        },
        slash: {
          row: slashRow,
          startCol: 0,
          frames: Math.max(1, Math.min(32, Math.floor(slashFrames) || 1)),
          fps: Math.min(30, Math.round(safeFps * 1.35)),
          loop: false,
        },
        hurt: {
          row: hurtRow,
          startCol: 0,
          frames: Math.max(1, Math.min(32, Math.floor(hurtFrames) || 1)),
          fps: safeFps,
          loop: false,
        },
      },
    };
  }, [slot, fileName, frameWidth, frameHeight, fps, scale, idleFrames, slashFrames, hurtFrames, maxRows]);

  const manifestSnippet = useMemo(
    () => JSON.stringify({ [spec.id]: spec }, null, 2),
    [spec]
  );

  // Reset bộ đếm hoạt ảnh khi đổi clip xem thử
  useEffect(() => {
    animClockRef.current = 0;
  }, [previewAnim, loadedImg]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadError(null);
    setStatusMessage(null);

    if (objectUrlRef.current) {
      URL.revokeObjectURL(objectUrlRef.current);
      objectUrlRef.current = null;
    }

    const nextUrl = URL.createObjectURL(file);
    objectUrlRef.current = nextUrl;

    const img = new Image();
    img.onload = () => {
      if (img.naturalWidth <= 0 || img.naturalHeight <= 0) {
        setUploadError('Không đọc được kích thước ảnh PNG hợp lệ.');
        return;
      }
      setLoadedImg(img);
      setFileName(file.name);
      setImageSize({ w: img.naturalWidth, h: img.naturalHeight });

      // Tự gợi ý kích thước khung hợp lý theo ảnh vừa nạp
      if (img.naturalHeight <= 64) {
        setFrameWidth(img.naturalHeight);
        setFrameHeight(img.naturalHeight);
      } else if (img.naturalHeight % 64 === 0) {
        setFrameWidth(64);
        setFrameHeight(64);
      } else if (img.naturalHeight % 48 === 0) {
        setFrameWidth(48);
        setFrameHeight(48);
      } else if (img.naturalHeight % 32 === 0) {
        setFrameWidth(32);
        setFrameHeight(32);
      }
    };
    img.onerror = () => {
      setUploadError('File không phải ảnh PNG/WebP hợp lệ.');
      setLoadedImg(null);
      setImageSize(null);
    };
    img.src = nextUrl;
  };

  const triggerPreviewFx = async () => {
    animClockRef.current = 0;
    setPreviewAnim('slash');
    const mod = await loadPixelFxModule('melee/sword-slash');
    if (!mod) return;
    const fx = createPixelFx(mod, {
      x: Math.round(PREVIEW_W * 0.56),
      y: PREVIEW_GROUND_Y - 14,
      flip: slot === 'monster',
      palette: ['#1e1b4b', '#3b82f6', '#38bdf8', '#7dd3fc', '#e0f2fe', '#ffffff'],
      seed: Math.floor(Math.random() * 997),
    });
    activeFxRef.current.push(fx);
  };

  const handleApplyToSession = () => {
    if (!loadedImg || loadedImg.naturalWidth <= 0) {
      setStatusMessage('Hãy chọn 1 file ảnh PNG spritesheet trước khi áp dụng.');
      return;
    }

    // Chụp ảnh vào canvas độc lập để vẫn giữ sắc nét sau khi đóng modal & revokeObjectURL
    const snapCanvas = document.createElement('canvas');
    snapCanvas.width = loadedImg.naturalWidth;
    snapCanvas.height = loadedImg.naturalHeight;
    const snapCtx = snapCanvas.getContext('2d');
    if (snapCtx) {
      snapCtx.imageSmoothingEnabled = false;
      snapCtx.drawImage(loadedImg, 0, 0);
    }

    spriteSheetCache.setOverride(slot, spec, snapCtx ? snapCanvas : loadedImg);
    if (graphicsMode !== 'spritesheet') {
      onChangeGraphicsMode('spritesheet');
    }
    setActiveOverrides(spriteSheetCache.getOverrideIds());
    setStatusMessage(
      `Đã áp dụng "${fileName ?? 'spritesheet.png'}" cho [${slot}] trong phiên hiện tại!`
    );
  };

  const handleClearOverrides = () => {
    spriteSheetCache.clearOverride();
    setActiveOverrides([]);
    setStatusMessage('Đã gỡ toàn bộ bản thử cục bộ (quay về manifest.json / đồ họa code).');
  };

  const handleCopyJson = async () => {
    try {
      if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
        await navigator.clipboard.writeText(manifestSnippet);
      } else {
        const ta = document.createElement('textarea');
        ta.value = manifestSnippet;
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
      }
      setCopiedJson(true);
      window.setTimeout(() => setCopiedJson(false), 2000);
    } catch {
      setStatusMessage('Không thể copy tự động — bạn có thể bôi đen JSON bên dưới.');
    }
  };

  // Vòng lặp xem thử trực tiếp trên canvas 320x152 (Nền Parallax + Spritesheet PNG + PixelFX)
  useEffect(() => {
    const canvas = previewCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const fxFrame = createPixelFrame(PREVIEW_W, PREVIEW_H);
    const fxRgba = new Uint8ClampedArray(PREVIEW_W * PREVIEW_H * 4);
    const fxCanvas = document.createElement('canvas');
    fxCanvas.width = PREVIEW_W;
    fxCanvas.height = PREVIEW_H;
    const fxCtx = fxCanvas.getContext('2d');

    let rafId = 0;
    let lastTs = performance.now();
    let totalClock = 0;
    let unmounted = false;

    const tick = (now: number) => {
      if (unmounted) return;
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTs) / 1000));
      lastTs = now;
      totalClock += dt;
      animClockRef.current += dt;

      const clip = spec.animations[previewAnim] ?? spec.animations.idle;
      const clipDuration =
        clip && clip.fps > 0 ? Math.max(0.2, clip.frames / clip.fps) : 0.6;
      if (previewAnim !== 'idle' && animClockRef.current > clipDuration + 0.45) {
        animClockRef.current = 0;
      }

      const camX = parallaxEnabled ? Math.sin(totalClock * 0.9) * 14 : 0;
      renderParallaxBackground(ctx, {
        theme: previewTheme,
        width: PREVIEW_W,
        height: PREVIEW_H,
        groundY: PREVIEW_GROUND_Y,
        cameraX: camX,
        cameraZoom: 1,
        timeSec: totalClock,
        reducedMotion: !parallaxEnabled,
      });

      const spriteX = Math.round(PREVIEW_W * 0.4);
      // Bóng tiếp đất 2 lớp
      ctx.save();
      ctx.fillStyle = 'rgba(8, 12, 24, 0.42)';
      ctx.fillRect(spriteX - 14, PREVIEW_GROUND_Y - 1, 28, 4);
      ctx.fillStyle = 'rgba(6, 9, 20, 0.65)';
      ctx.fillRect(spriteX - 9, PREVIEW_GROUND_Y, 18, 2);
      ctx.restore();

      const rect = computeSpriteFrameRect(spec, previewAnim, animClockRef.current);
      if (loadedImg) {
        drawSpriteFrame(ctx, loadedImg, rect, {
          x: spriteX,
          y: PREVIEW_GROUND_Y,
          scale: spec.scale ?? 1,
          anchorX: spec.anchorX ?? 0.5,
          anchorY: spec.anchorY ?? 1,
          offsetY: spec.offsetY ?? 0,
          flipX: slot === 'monster',
          hitFlash:
            previewAnim === 'hurt'
              ? Math.max(0, 1 - animClockRef.current * 3.5)
              : 0,
        });
      } else {
        // Khung giữ chỗ hướng dẫn nạp ảnh PNG
        ctx.save();
        ctx.strokeStyle = 'rgba(251, 191, 36, 0.7)';
        ctx.lineWidth = 1;
        ctx.strokeRect(
          spriteX - Math.round(spec.frameWidth * 0.5),
          PREVIEW_GROUND_Y - spec.frameHeight,
          spec.frameWidth,
          spec.frameHeight
        );
        ctx.restore();
      }

      if (frameReadoutRef.current) {
        frameReadoutRef.current.textContent = `Clip: ${previewAnim} · Frame ${rect.frameIndex + 1}/${clip?.frames ?? 1} · sx:${rect.sx} sy:${rect.sy} (${rect.sw}×${rect.sh})`;
      }

      // Cập nhật & vẽ PixelFX cạnh nhân vật
      const liveFx: FxInstance[] = [];
      clearPixelFrame(fxFrame);
      let hasFx = false;
      for (const fx of activeFxRef.current) {
        fx.update(dt);
        if (!fx.done()) {
          fx.draw(fxFrame, 'back');
          fx.draw(fxFrame, 'front');
          liveFx.push(fx);
          hasFx = true;
        }
      }
      activeFxRef.current = liveFx;

      if (hasFx && fxCtx && presentFrameToCanvas(fxCtx, fxFrame, fxRgba, null, 1.08)) {
        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(fxCanvas, 0, 0);
      }

      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => {
      unmounted = true;
      window.cancelAnimationFrame(rafId);
      activeFxRef.current = [];
    };
  }, [loadedImg, spec, previewAnim, previewTheme, parallaxEnabled, slot]);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Cài đặt Đồ Họa & Xưởng Thử Spritesheet PNG"
      className="fixed inset-0 z-50 bg-black/80 backdrop-blur-xs flex items-center justify-center p-2.5 sm:p-4 overflow-y-auto"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="pixel-panel w-full max-w-4xl bg-[#121624] border-2 border-amber-400/80 shadow-[0_20px_60px_rgba(0,0,0,0.85)] text-slate-100 max-h-[92vh] overflow-y-auto">
        {/* Header */}
        <div className="sticky top-0 z-10 flex items-center justify-between gap-3 px-4 py-3 bg-[#1c2236] border-b-2 border-[#343e5c]">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 bg-[#121624] border border-amber-400/70 flex items-center justify-center shrink-0">
              <Palette className="w-4 h-4 text-amber-300" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <h2 className="font-pixel text-sm sm:text-base text-amber-300 truncate">
                {t('spriteStudio.title')}
              </h2>
              <p className="text-[11px] text-slate-400 truncate">
                {t('spriteStudio.subtitle')}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t('spriteStudio.closeAria')}
            className="pixel-btn p-1.5 bg-[#121624] hover:bg-[#262e47] border-[#43507a] text-slate-300 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 space-y-4">
          {/* 1. Công tắc nhanh chế độ đồ họa & Parallax */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div className="bg-[#1c2236] border border-[#343e5c] p-3 space-y-2">
              <div className="flex items-center gap-1.5 font-pixel text-xs text-sky-300">
                <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{t('spriteStudio.graphicsMode')}</span>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => onChangeGraphicsMode('procedural')}
                  className={`pixel-btn px-2.5 py-2 text-left text-xs cursor-pointer transition-colors ${
                    graphicsMode === 'procedural'
                      ? 'bg-sky-500/20 border-sky-400 text-sky-200'
                      : 'bg-[#121624] border-[#343e5c] text-slate-400 hover:text-slate-200'
                  }`}
                >
                  <div className="font-bold">Pixel Code</div>
                  <div className="text-[10px] opacity-80">Thuần code 16-bit</div>
                </button>
                <button
                  type="button"
                  onClick={() => onChangeGraphicsMode('spritesheet')}
                  className={`pixel-btn px-2.5 py-2 text-left text-xs cursor-pointer transition-colors ${
                    graphicsMode === 'spritesheet'
                      ? 'bg-amber-500/20 border-amber-400 text-amber-200'
                      : 'bg-[#121624] border-[#343e5c] text-slate-400 hover:text-slate-200'
                  }`}
                >
                  <div className="font-bold">PNG Spritesheet</div>
                  <div className="text-[10px] opacity-80">Tự dự phòng code</div>
                </button>
              </div>
            </div>

            <div className="bg-[#1c2236] border border-[#343e5c] p-3 flex flex-col justify-between gap-2">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 font-pixel text-xs text-emerald-300">
                  <Layers className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{t('spriteStudio.parallaxToggle')}</span>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={parallaxEnabled}
                  onClick={() => onToggleParallax(!parallaxEnabled)}
                  className={`pixel-btn px-3 py-1 text-xs font-bold cursor-pointer ${
                    parallaxEnabled
                      ? 'bg-emerald-500/20 border-emerald-400 text-emerald-200'
                      : 'bg-[#121624] border-[#343e5c] text-slate-400'
                  }`}
                >
                  {parallaxEnabled ? 'ĐANG BẬT' : 'ĐANG TẮT'}
                </button>
              </div>
              <p className="text-[11px] text-slate-400 leading-relaxed">
                4 lớp nền chiều sâu (0.08 / 0.25 / 0.55 / 1.0) lia &amp; phóng mượt theo từng đòn đánh. Tắt nếu muốn giữ ảnh nền tĩnh cổ điển.
              </p>
            </div>
          </div>

          {/* 2. Xưởng Thử & Cắt Khung Spritesheet PNG Trực Tiếp */}
          <div className="bg-[#1c2236] border border-[#343e5c] p-3.5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#2e3856] pb-2">
              <div>
                <h3 className="font-pixel text-xs text-amber-300">
                  XƯỞNG THỬ &amp; CẮT KHUNG SPRITESHEET PNG TRỰC TIẾP
                </h3>
                <p className="text-[11px] text-slate-400">
                  Chọn file `.png` từ máy (ví dụ gói pixel từ itch.io), chỉnh kích thước ô và xem thử ngay cạnh hiệu ứng `pixelfx`.
                </p>
              </div>
              {activeOverrides.length > 0 && (
                <button
                  type="button"
                  onClick={handleClearOverrides}
                  className="pixel-btn inline-flex items-center gap-1 px-2.5 py-1 text-[11px] bg-rose-950/60 border-rose-400/70 text-rose-200 hover:bg-rose-900/60 cursor-pointer"
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>Gỡ bản thử ({activeOverrides.join(', ')})</span>
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5">
              {/* Cột trái: Nạp file + Thông số cắt khung */}
              <div className="lg:col-span-5 space-y-2.5">
                <div className="space-y-1">
                  <label className="block text-[11px] font-bold text-slate-300">
                    Vị trí áp dụng
                  </label>
                  <div className="grid grid-cols-3 gap-1.5">
                    {SLOT_LABELS.map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => setSlot(item.id)}
                        className={`px-2 py-1.5 border text-[11px] font-bold cursor-pointer ${
                          slot === item.id
                            ? 'bg-amber-500/20 border-amber-400 text-amber-200'
                            : 'bg-[#121624] border-[#343e5c] text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        {item.id === 'hero'
                          ? 'Hiệp Sĩ'
                          : item.id === 'monster'
                            ? 'Quái Vật'
                            : 'Linh Thú'}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="pixel-btn w-full flex items-center justify-center gap-2 px-3 py-2 bg-[#121624] hover:bg-[#262e47] border-sky-400/70 text-sky-200 text-xs font-bold cursor-pointer">
                    <Upload className="w-4 h-4 shrink-0" />
                    <span className="truncate">
                      {fileName ? `Đã chọn: ${fileName}` : 'Chọn File .PNG Spritesheet...'}
                    </span>
                    <input
                      type="file"
                      accept="image/png,image/webp"
                      onChange={handleFileChange}
                      className="sr-only"
                    />
                  </label>
                  {imageSize && (
                    <p className="mt-1 text-[10px] font-mono-num text-emerald-300">
                      Kích thước ảnh: {imageSize.w}×{imageSize.h}px · Lưới ước tính:{' '}
                      {Math.max(1, Math.floor(imageSize.w / Math.max(1, frameWidth)))} cột ×{' '}
                      {maxRows} hàng
                    </p>
                  )}
                  {uploadError && (
                    <p className="mt-1 text-[11px] text-rose-400">{uploadError}</p>
                  )}
                </div>

                {/* Thông số frameWidth / frameHeight / scale / fps */}
                <div className="grid grid-cols-2 gap-2 text-xs">
                  <label className="space-y-1">
                    <span className="text-[11px] text-slate-300">frameWidth (px)</span>
                    <input
                      type="number"
                      min={8}
                      max={512}
                      value={frameWidth}
                      onChange={(e) => setFrameWidth(Number(e.target.value))}
                      className="w-full px-2 py-1 bg-[#121624] border border-[#343e5c] font-mono-num text-slate-100"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="text-[11px] text-slate-300">frameHeight (px)</span>
                    <input
                      type="number"
                      min={8}
                      max={512}
                      value={frameHeight}
                      onChange={(e) => setFrameHeight(Number(e.target.value))}
                      className="w-full px-2 py-1 bg-[#121624] border border-[#343e5c] font-mono-num text-slate-100"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="text-[11px] text-slate-300">Tỷ lệ (scale)</span>
                    <input
                      type="number"
                      min={0.25}
                      max={4}
                      step={0.1}
                      value={scale}
                      onChange={(e) => setScale(Number(e.target.value))}
                      className="w-full px-2 py-1 bg-[#121624] border border-[#343e5c] font-mono-num text-slate-100"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="text-[11px] text-slate-300">Tốc độ (FPS)</span>
                    <input
                      type="number"
                      min={1}
                      max={30}
                      value={fps}
                      onChange={(e) => setFps(Number(e.target.value))}
                      className="w-full px-2 py-1 bg-[#121624] border border-[#343e5c] font-mono-num text-slate-100"
                    />
                  </label>
                </div>

                {/* Số khung cho idle / slash / hurt */}
                <div className="grid grid-cols-3 gap-2 text-xs">
                  <label className="space-y-1">
                    <span className="text-[10px] text-slate-300">Khung Idle</span>
                    <input
                      type="number"
                      min={1}
                      max={32}
                      value={idleFrames}
                      onChange={(e) => setIdleFrames(Number(e.target.value))}
                      className="w-full px-2 py-1 bg-[#121624] border border-[#343e5c] font-mono-num text-slate-100"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="text-[10px] text-slate-300">Khung Slash</span>
                    <input
                      type="number"
                      min={1}
                      max={32}
                      value={slashFrames}
                      onChange={(e) => setSlashFrames(Number(e.target.value))}
                      className="w-full px-2 py-1 bg-[#121624] border border-[#343e5c] font-mono-num text-slate-100"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="text-[10px] text-slate-300">Khung Hurt</span>
                    <input
                      type="number"
                      min={1}
                      max={32}
                      value={hurtFrames}
                      onChange={(e) => setHurtFrames(Number(e.target.value))}
                      className="w-full px-2 py-1 bg-[#121624] border border-[#343e5c] font-mono-num text-slate-100"
                    />
                  </label>
                </div>
              </div>

              {/* Cột phải: Khung xem thử Canvas live + nút hành động */}
              <div className="lg:col-span-7 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-1.5">
                  <div className="flex items-center gap-1">
                    {(['idle', 'slash', 'hurt'] as PreviewAnim[]).map((animKey) => (
                      <button
                        key={animKey}
                        type="button"
                        onClick={() => {
                          animClockRef.current = 0;
                          setPreviewAnim(animKey);
                        }}
                        className={`px-2 py-1 border text-[11px] font-bold uppercase cursor-pointer ${
                          previewAnim === animKey
                            ? 'bg-sky-500/20 border-sky-400 text-sky-200'
                            : 'bg-[#121624] border-[#343e5c] text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        {animKey}
                      </button>
                    ))}
                  </div>
                  <button
                    type="button"
                    onClick={() => void triggerPreviewFx()}
                    className="pixel-btn inline-flex items-center gap-1 px-2.5 py-1 bg-indigo-600/30 hover:bg-indigo-600/45 border-indigo-400 text-indigo-200 text-[11px] font-bold cursor-pointer"
                  >
                    <Play className="w-3 h-3" />
                    <span>⚡ Thử PixelFX</span>
                  </button>
                </div>

                {/* Live Pixel Canvas */}
                <div className="relative bg-[#0c1020] border-2 border-[#343e5c] overflow-hidden">
                  <canvas
                    ref={previewCanvasRef}
                    width={PREVIEW_W}
                    height={PREVIEW_H}
                    className="block w-full h-44 sm:h-52"
                    style={{ imageRendering: 'pixelated' }}
                  />
                  {!loadedImg && (
                    <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                      <span className="px-2.5 py-1 bg-[#121624]/85 border border-amber-400/50 text-[11px] text-amber-200">
                        Chọn file PNG bên trái để xem khung cắt trực tiếp
                      </span>
                    </div>
                  )}
                  <div className="px-2.5 py-1 bg-[#121624]/90 border-t border-[#2e3856] flex flex-wrap items-center justify-between gap-2 text-[10px] font-mono-num text-slate-300">
                    <span ref={frameReadoutRef}>Clip: idle</span>
                    <div className="flex items-center gap-1">
                      {THEME_LABELS.map((th) => (
                        <button
                          key={th.id}
                          type="button"
                          onClick={() => setPreviewTheme(th.id)}
                          className={`px-1.5 py-0.5 border text-[9px] cursor-pointer ${
                            previewTheme === th.id
                              ? 'bg-amber-500/25 border-amber-400 text-amber-200'
                              : 'bg-[#1c2236] border-[#343e5c] text-slate-400'
                          }`}
                        >
                          {th.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Nút Áp Dụng Thử + Copy JSON */}
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={handleApplyToSession}
                    disabled={!loadedImg}
                    className={`pixel-btn flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-bold ${
                      loadedImg
                        ? 'bg-amber-500 hover:bg-amber-400 text-[#121624] border-amber-300 cursor-pointer'
                        : 'bg-[#121624] text-slate-500 border-[#2e3856] cursor-not-allowed'
                    }`}
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>Áp Dụng Thử Vào Trận (Phiên Hiện Tại)</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => void handleCopyJson()}
                    className="pixel-btn inline-flex items-center gap-1.5 px-3 py-2 bg-[#121624] hover:bg-[#262e47] border-emerald-400/70 text-emerald-300 text-xs font-bold cursor-pointer"
                  >
                    {copiedJson ? (
                      <>
                        <Check className="w-3.5 h-3.5" />
                        <span>Đã Copy JSON!</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        <span>Copy JSON cho manifest.json</span>
                      </>
                    )}
                  </button>
                </div>

                {statusMessage && (
                  <div className="px-2.5 py-1.5 bg-emerald-950/50 border border-emerald-500/50 text-[11px] text-emerald-200">
                    {statusMessage}
                  </div>
                )}
              </div>
            </div>

            {/* Khung JSON tham khảo gọn */}
            <details className="bg-[#121624] border border-[#2e3856] p-2">
              <summary className="text-[11px] font-bold text-slate-300 cursor-pointer select-none">
                Xem đoạn JSON sinh sẵn cho `public/sprites/manifest.json`
              </summary>
              <pre className="mt-2 p-2 bg-[#0b0f1b] border border-[#252e47] text-[10px] font-mono-num text-sky-200 overflow-x-auto max-h-40">
                {manifestSnippet}
              </pre>
            </details>
          </div>
        </div>
      </div>
    </div>
  );
};

export default SpriteStudioModal;
