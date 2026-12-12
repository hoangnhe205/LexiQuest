import React, { useEffect, useRef } from 'react';
import type { StoryExpression, StoryNpcId } from '../types/game';
import type { HeroVisualLoadout } from '../utils/heroEquipmentVisuals';

export interface NpcPortraitCanvasProps {
  character: StoryNpcId | 'hero';
  expression?: StoryExpression;
  size?: number;
  heroLoadout?: HeroVisualLoadout;
  className?: string;
}

const GRID = 32;

function px(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  color: string
): void {
  ctx.fillStyle = color;
  ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
}

function drawFaceExpression(
  ctx: CanvasRenderingContext2D,
  expression: StoryExpression,
  eyeColor: string,
  skinColor: string,
  skinShadow: string,
  browColor: string
): void {
  // Mắt trái (11..13, 14..16) và mắt phải (18..20, 14..16)
  if (expression === 'happy') {
    // Mắt cười cong nhẹ
    px(ctx, 11, 14, 3, 1, '#0f172a');
    px(ctx, 12, 13, 1, 1, eyeColor);
    px(ctx, 18, 14, 3, 1, '#0f172a');
    px(ctx, 19, 13, 1, 1, eyeColor);
    // Má hồng nhẹ
    px(ctx, 10, 16, 2, 1, '#fb7185');
    px(ctx, 20, 16, 2, 1, '#fb7185');
    // Lông mày thư thái
    px(ctx, 11, 11, 3, 1, browColor);
    px(ctx, 18, 11, 3, 1, browColor);
    // Miệng cười
    px(ctx, 14, 19, 4, 1, '#be123c');
    px(ctx, 13, 18, 1, 1, '#be123c');
    px(ctx, 18, 18, 1, 1, '#be123c');
    return;
  }

  if (expression === 'angry') {
    // Lông mày chau vào giữa
    px(ctx, 10, 11, 2, 1, browColor);
    px(ctx, 12, 12, 2, 1, browColor);
    px(ctx, 20, 11, 2, 1, browColor);
    px(ctx, 18, 12, 2, 1, browColor);
    // Mắt sắc hẹp
    px(ctx, 11, 14, 3, 2, '#0f172a');
    px(ctx, 12, 14, 2, 1, eyeColor);
    px(ctx, 18, 14, 3, 2, '#0f172a');
    px(ctx, 18, 14, 2, 1, eyeColor);
    // Miệng mím giận
    px(ctx, 14, 19, 4, 1, '#9f1239');
    px(ctx, 13, 20, 1, 1, skinShadow);
    px(ctx, 18, 20, 1, 1, skinShadow);
    // Tia giận góc trên
    px(ctx, 25, 6, 1, 3, '#f43f5e');
    px(ctx, 24, 7, 3, 1, '#f43f5e');
    return;
  }

  if (expression === 'shocked') {
    // Lông mày nhướng cao
    px(ctx, 11, 10, 3, 1, browColor);
    px(ctx, 18, 10, 3, 1, browColor);
    // Mắt mở to
    px(ctx, 11, 13, 3, 3, '#f8fafc');
    px(ctx, 12, 14, 1, 2, '#0f172a');
    px(ctx, 12, 14, 1, 1, eyeColor);
    px(ctx, 18, 13, 3, 3, '#f8fafc');
    px(ctx, 19, 14, 1, 2, '#0f172a');
    px(ctx, 19, 14, 1, 1, eyeColor);
    // Miệng chữ O
    px(ctx, 15, 18, 2, 2, '#881337');
    // Dấu chấm than
    px(ctx, 26, 4, 2, 4, '#fde047');
    px(ctx, 26, 9, 2, 2, '#fde047');
    return;
  }

  if (expression === 'mysterious') {
    // Bóng râm trán & mắt phát sáng
    px(ctx, 10, 11, 12, 2, skinShadow);
    px(ctx, 11, 14, 3, 2, '#0f172a');
    px(ctx, 12, 14, 2, 1, eyeColor);
    px(ctx, 18, 14, 3, 2, '#0f172a');
    px(ctx, 19, 14, 2, 1, eyeColor);
    // Nụ cười mỉm lệch
    px(ctx, 14, 19, 3, 1, skinShadow);
    px(ctx, 17, 18, 2, 1, '#be123c');
    // Hạt huyền bí
    px(ctx, 5, 7, 1, 1, eyeColor);
    px(ctx, 26, 9, 1, 1, eyeColor);
    return;
  }

  // neutral
  px(ctx, 11, 12, 3, 1, browColor);
  px(ctx, 18, 12, 3, 1, browColor);
  px(ctx, 11, 14, 3, 2, '#0f172a');
  px(ctx, 12, 14, 1, 1, eyeColor);
  px(ctx, 18, 14, 3, 2, '#0f172a');
  px(ctx, 19, 14, 1, 1, eyeColor);
  px(ctx, 14, 19, 4, 1, skinShadow);
  px(ctx, 15, 19, 2, 1, skinColor === '#fdba74' ? '#c2410c' : '#b45309');
}

export const NpcPortraitCanvas: React.FC<NpcPortraitCanvasProps> = ({
  character,
  expression = 'neutral',
  size = 96,
  heroLoadout,
  className = '',
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.clearRect(0, 0, GRID, GRID);
    ctx.imageSmoothingEnabled = false;

    if (character === 'aldric') {
      // Nền ấm Chỉ huy
      px(ctx, 0, 0, 32, 32, '#1f1614');
      px(ctx, 1, 1, 30, 30, '#2a1d17');
      px(ctx, 3, 4, 1, 1, '#fbbf24');
      px(ctx, 28, 5, 1, 1, '#fb923c');

      // Áo choàng & Giáp vai vàng-đỏ
      px(ctx, 4, 22, 24, 10, '#7c2d12');
      px(ctx, 3, 21, 7, 6, '#d97706');
      px(ctx, 4, 22, 5, 4, '#fbbf24');
      px(ctx, 22, 21, 7, 6, '#d97706');
      px(ctx, 23, 22, 5, 4, '#fbbf24');
      px(ctx, 10, 22, 12, 10, '#475569');
      px(ctx, 14, 23, 4, 9, '#b45309');
      px(ctx, 15, 24, 2, 3, '#fde047');

      // Tóc bạc & râu cằm
      px(ctx, 9, 5, 14, 4, '#cbd5e1');
      px(ctx, 8, 7, 16, 4, '#94a3b8');
      px(ctx, 8, 11, 2, 6, '#94a3b8');
      px(ctx, 22, 11, 2, 6, '#94a3b8');

      // Khuôn mặt
      px(ctx, 10, 10, 12, 11, '#fdba74');
      px(ctx, 10, 10, 2, 10, '#f59e0b');
      // Râu bạc gọn
      px(ctx, 10, 18, 12, 4, '#e2e8f0');
      px(ctx, 12, 21, 8, 2, '#cbd5e1');

      drawFaceExpression(ctx, expression, '#38bdf8', '#fdba74', '#c2410c', '#e2e8f0');
      return;
    }

    if (character === 'lyra') {
      // Nền thư viện huyền bí
      px(ctx, 0, 0, 32, 32, '#161128');
      px(ctx, 1, 1, 30, 30, '#20163b');
      px(ctx, 4, 4, 1, 1, '#e879f9');
      px(ctx, 27, 4, 1, 1, '#fde047');

      // Mũ trùm tím Pháp sư
      px(ctx, 7, 4, 18, 6, '#581c87');
      px(ctx, 6, 7, 20, 14, '#6b21a8');
      px(ctx, 8, 9, 16, 12, '#3b0764');

      // Vòng trán vàng & ngọc cổ ngữ
      px(ctx, 10, 8, 12, 2, '#f59e0b');
      px(ctx, 15, 7, 2, 3, '#fef08a');
      px(ctx, 15, 8, 2, 1, '#38bdf8');

      // Khuôn mặt
      px(ctx, 10, 10, 12, 11, '#fed7aa');
      px(ctx, 10, 10, 1, 10, '#fdba74');

      // Áo bào & Cầu phép bên phải
      px(ctx, 5, 22, 22, 10, '#4c1d95');
      px(ctx, 9, 22, 14, 10, '#6d28d9');
      px(ctx, 14, 22, 4, 10, '#fbbf24');
      px(ctx, 25, 19, 4, 4, '#38bdf8');
      px(ctx, 26, 20, 2, 2, '#e0f2fe');

      drawFaceExpression(ctx, expression, '#c084fc', '#fed7aa', '#c2410c', '#7e22ce');
      return;
    }

    if (character === 'vex') {
      // Nền hành lang đèn lồng bóng tối
      px(ctx, 0, 0, 32, 32, '#0d131f');
      px(ctx, 1, 1, 30, 30, '#131b2b');
      px(ctx, 26, 4, 2, 3, '#f43f5e');
      px(ctx, 26, 5, 1, 1, '#ffe4e6');

      // Mũ trùm tối màu & Khăn choàng che cổ
      px(ctx, 7, 4, 18, 7, '#1e293b');
      px(ctx, 6, 8, 20, 13, '#0f172a');
      px(ctx, 9, 10, 14, 9, '#e2b18e');
      // Bóng râm mũ trùm
      px(ctx, 9, 10, 14, 3, '#1e293b');

      // Áo choàng & Khăn cổ đỏ thẫm
      px(ctx, 4, 21, 24, 11, '#1e293b');
      px(ctx, 8, 19, 16, 4, '#881337');
      px(ctx, 10, 20, 12, 2, '#be123c');
      px(ctx, 13, 23, 6, 9, '#334155');
      px(ctx, 15, 24, 2, 2, '#38bdf8');

      drawFaceExpression(ctx, expression, '#22d3ee', '#e2b18e', '#9a6b52', '#334155');
      return;
    }

    // Hero portrait — đồng bộ màu giáp, mũ & áo choàng theo HeroVisualLoadout
    const armor = heroLoadout?.armorPrimary ?? '#4a5b82';
    const trim = heroLoadout?.armorTrim ?? '#cbd5e1';
    const crest = heroLoadout?.helmCrest ?? '#f59e0b';
    const cloak = heroLoadout?.cloakColor ?? '#34589e';
    const visor = heroLoadout?.hasAura ? heroLoadout.auraColor : '#7dd3fc';

    px(ctx, 0, 0, 32, 32, '#111827');
    px(ctx, 1, 1, 30, 30, '#182238');

    // Áo choàng nền
    px(ctx, 4, 21, 24, 11, cloak);
    // Cầu vai & Giáp ngực
    px(ctx, 5, 21, 7, 6, armor);
    px(ctx, 5, 21, 7, 2, trim);
    px(ctx, 20, 21, 7, 6, armor);
    px(ctx, 20, 21, 7, 2, trim);
    px(ctx, 10, 22, 12, 10, armor);
    px(ctx, 14, 23, 4, 4, trim);

    // Chỏm mũ hoặc Vương Miện
    if (heroLoadout?.isCrownHelm) {
      px(ctx, 9, 10, 14, 11, '#e2b18e');
      px(ctx, 9, 9, 14, 3, '#3b2f5c');
      px(ctx, 8, 6, 16, 4, '#fbbf24');
      px(ctx, 9, 4, 3, 2, '#fde047');
      px(ctx, 14, 3, 4, 3, '#fef08a');
      px(ctx, 20, 4, 3, 2, '#fde047');
      drawFaceExpression(ctx, expression, visor, '#e2b18e', '#a86e56', '#3b2f5c');
    } else {
      // Mào lông mũ
      px(ctx, 12, 3, 8, 4, crest);
      px(ctx, 9, 5, 5, 3, crest);
      // Mũ trụ
      px(ctx, 9, 7, 14, 14, armor);
      px(ctx, 15, 7, 2, 13, trim);
      px(ctx, 10, 13, 12, 4, '#0f1326');
      // Ánh mắt khe mũ phản ứng theo biểu cảm
      if (expression === 'happy') {
        px(ctx, 11, 14, 3, 1, visor);
        px(ctx, 18, 14, 3, 1, visor);
        px(ctx, 12, 13, 1, 1, '#ffffff');
        px(ctx, 19, 13, 1, 1, '#ffffff');
      } else if (expression === 'angry') {
        px(ctx, 11, 14, 3, 2, '#f43f5e');
        px(ctx, 18, 14, 3, 2, '#f43f5e');
      } else if (expression === 'shocked') {
        px(ctx, 11, 13, 3, 3, '#fde047');
        px(ctx, 18, 13, 3, 3, '#fde047');
        px(ctx, 26, 4, 2, 4, '#fde047');
        px(ctx, 26, 9, 2, 2, '#fde047');
      } else {
        px(ctx, 11, 14, 3, 2, visor);
        px(ctx, 18, 14, 3, 2, visor);
      }
    }
  }, [character, expression, heroLoadout]);

  return (
    <canvas
      ref={canvasRef}
      width={GRID}
      height={GRID}
      aria-label={`${character} (${expression})`}
      className={`block shrink-0 ${className}`}
      style={{
        width: `${size}px`,
        height: `${size}px`,
        imageRendering: 'pixelated',
      }}
    />
  );
};

export default NpcPortraitCanvas;
