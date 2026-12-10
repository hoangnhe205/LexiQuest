import type { CefrExamResult, CefrLevelGrade, CefrSkillId } from '../types/game';
import { CEFR_SKILL_META, CEFR_SKILL_ORDER } from './cefrExam';

export interface CefrCertificateParams {
  heroName: string;
  result: CefrExamResult;
  heroTitleVi?: string | null;
}

const LEVEL_BADGE_COLORS: Record<
  CefrLevelGrade,
  { bg: string; border: string; text: string; subtitle: string }
> = {
  A1: {
    bg: '#1e293b',
    border: '#94a3b8',
    text: '#e2e8f0',
    subtitle: 'FOUNDATION EXPLORER · NHẬP MÔN',
  },
  A2: {
    bg: '#064e3b',
    border: '#34d399',
    text: '#6ee7b7',
    subtitle: 'ELEMENTARY KNIGHT · CĂN BẢN',
  },
  B1: {
    bg: '#0c4a6e',
    border: '#38bdf8',
    text: '#7dd3fc',
    subtitle: 'INTERMEDIATE SCHOLAR · TRUNG CẤP',
  },
  B2: {
    bg: '#3b0764',
    border: '#c084fc',
    text: '#e9d5ff',
    subtitle: 'UPPER-INTERMEDIATE CHAMPION · CAO CẤP',
  },
  'B2+': {
    bg: '#451a03',
    border: '#fbbf24',
    text: '#fde68a',
    subtitle: 'GRANDMASTER OF LEXICONIA · TINH ANH',
  },
};

function formatIssuedDateVi(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    return iso.slice(0, 10);
  }
  const dd = String(date.getDate()).padStart(2, '0');
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const yyyy = date.getFullYear();
  return `${dd}/${mm}/${yyyy}`;
}

function drawPixelCornerOrnament(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  dx: number,
  dy: number,
  color: string
) {
  ctx.fillStyle = color;
  ctx.fillRect(x, y, dx * 26, dy * 6);
  ctx.fillRect(x, y, dx * 6, dy * 26);
  ctx.fillRect(x + dx * 10, y + dy * 10, dx * 8, dy * 8);
}

/**
 * Vẽ thẻ Chứng Chỉ Sát Hạch CEFR độ phân giải 1200x675 (Pixel RPG nền tối #0f1424)
 * bằng HTML5 <canvas>, trả về data URL PNG sẵn sàng xem trước hoặc tải xuống.
 */
export function renderCefrCertificateDataUrl(params: CefrCertificateParams): string {
  if (typeof document === 'undefined') {
    return '';
  }

  const canvas = document.createElement('canvas');
  canvas.width = 1200;
  canvas.height = 675;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return '';
  }

  const W = canvas.width;
  const H = canvas.height;
  const { result } = params;
  const safeHeroName = (params.heroName || 'Hiệp Sĩ LexiQuest').trim().slice(0, 36);
  const badgeStyle = LEVEL_BADGE_COLORS[result.cefrLevel] ?? LEVEL_BADGE_COLORS.B1;

  // 1. Nền tối sang trọng #0f1424 + ánh sáng góc nhẹ
  ctx.fillStyle = '#0f1424';
  ctx.fillRect(0, 0, W, H);

  const glow = ctx.createRadialGradient(W * 0.5, H * 0.35, 40, W * 0.5, H * 0.45, 580);
  glow.addColorStop(0, 'rgba(245, 158, 11, 0.14)');
  glow.addColorStop(0.55, 'rgba(56, 189, 248, 0.05)');
  glow.addColorStop(1, 'rgba(15, 20, 36, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, W, H);

  // Lưới pixel mờ tinh tế
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.045)';
  ctx.lineWidth = 1;
  for (let gx = 40; gx < W; gx += 40) {
    ctx.beginPath();
    ctx.moveTo(gx, 0);
    ctx.lineTo(gx, H);
    ctx.stroke();
  }
  for (let gy = 40; gy < H; gy += 40) {
    ctx.beginPath();
    ctx.moveTo(0, gy);
    ctx.lineTo(W, gy);
    ctx.stroke();
  }

  // 2. Khung viền đôi vàng kim
  ctx.strokeStyle = '#f59e0b';
  ctx.lineWidth = 6;
  ctx.strokeRect(20, 20, W - 40, H - 40);

  ctx.strokeStyle = '#fde68a';
  ctx.lineWidth = 2;
  ctx.strokeRect(34, 34, W - 68, H - 68);

  // Họa tiết góc Pixel RPG
  drawPixelCornerOrnament(ctx, 42, 42, 1, 1, '#fbbf24');
  drawPixelCornerOrnament(ctx, W - 42, 42, -1, 1, '#fbbf24');
  drawPixelCornerOrnament(ctx, 42, H - 42, 1, -1, '#fbbf24');
  drawPixelCornerOrnament(ctx, W - 42, H - 42, -1, -1, '#fbbf24');

  // 3. Huy hiệu LexiQuest trên cùng
  const emblemX = W / 2;
  const emblemY = 82;
  ctx.fillStyle = '#1c2236';
  ctx.strokeStyle = '#fbbf24';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(emblemX, emblemY - 26);
  ctx.lineTo(emblemX + 26, emblemY - 12);
  ctx.lineTo(emblemX + 22, emblemY + 14);
  ctx.lineTo(emblemX, emblemY + 28);
  ctx.lineTo(emblemX - 22, emblemY + 14);
  ctx.lineTo(emblemX - 26, emblemY - 12);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#fbbf24';
  ctx.font = 'bold 20px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('LQ', emblemX, emblemY + 2);

  // Tiêu đề chứng chỉ
  ctx.fillStyle = '#fbbf24';
  ctx.font = 'bold 26px "Silkscreen", "JetBrains Mono", monospace';
  ctx.fillText('LEXIQUEST ACADEMY · CHỨNG CHỈ SÁT HẠCH CEFR', W / 2, 138);

  ctx.fillStyle = '#94a3b8';
  ctx.font = '600 15px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText('OFFICIAL ENGLISH PROFICIENCY CERTIFICATION · 5-SKILL ASSESSMENT', W / 2, 166);

  // Thanh phân cách vàng kim
  ctx.fillStyle = 'rgba(251, 191, 36, 0.45)';
  ctx.fillRect(190, 184, W - 380, 2);

  // 4. Cột trái: Tên Hiệp Sĩ + Huy hiệu Hạng CEFR lớn
  ctx.textAlign = 'left';
  ctx.fillStyle = '#94a3b8';
  ctx.font = '600 14px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText('CHỨNG NHẬN TRAO CHO HIỆP SĨ', 80, 226);

  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 40px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText(safeHeroName, 80, 272);

  if (params.heroTitleVi) {
    ctx.fillStyle = '#38bdf8';
    ctx.font = 'bold 16px "JetBrains Mono", monospace';
    ctx.fillText(`★ ${params.heroTitleVi}`, 80, 306);
  }

  // Khung hạng CEFR nổi bật
  const cardX = 80;
  const cardY = 336;
  const cardW = 430;
  const cardH = 212;

  ctx.fillStyle = badgeStyle.bg;
  ctx.fillRect(cardX, cardY, cardW, cardH);
  ctx.strokeStyle = badgeStyle.border;
  ctx.lineWidth = 4;
  ctx.strokeRect(cardX, cardY, cardW, cardH);

  ctx.fillStyle = '#cbd5e1';
  ctx.font = 'bold 14px "JetBrains Mono", monospace';
  ctx.fillText('HẠNG NĂNG LỰC ĐẠT ĐƯỢC', cardX + 28, cardY + 34);

  ctx.fillStyle = badgeStyle.text;
  ctx.font = 'bold 84px "Silkscreen", "JetBrains Mono", monospace';
  ctx.fillText(result.cefrLevel, cardX + 28, cardY + 114);

  // Điểm tổng bên phải khung CEFR
  ctx.textAlign = 'right';
  ctx.fillStyle = '#fbbf24';
  ctx.font = 'bold 44px "JetBrains Mono", monospace';
  ctx.fillText(`${result.overallScore}`, cardX + cardW - 28, cardY + 98);
  ctx.fillStyle = '#94a3b8';
  ctx.font = 'bold 16px "JetBrains Mono", monospace';
  ctx.fillText('/ 100 ĐIỂM', cardX + cardW - 28, cardY + 132);

  ctx.textAlign = 'left';
  ctx.fillStyle = badgeStyle.border;
  ctx.font = 'bold 13px "JetBrains Mono", monospace';
  ctx.fillText(badgeStyle.subtitle, cardX + 28, cardY + 184);

  // 5. Cột phải: 5 thanh điểm kỹ năng
  const rightX = 560;
  const rightW = 560;
  const panelY = 216;
  const panelH = 332;

  ctx.fillStyle = '#151b2e';
  ctx.fillRect(rightX, panelY, rightW, panelH);
  ctx.strokeStyle = '#343e5c';
  ctx.lineWidth = 2;
  ctx.strokeRect(rightX, panelY, rightW, panelH);

  ctx.fillStyle = '#fbbf24';
  ctx.font = 'bold 16px "Silkscreen", "JetBrains Mono", monospace';
  ctx.fillText('BIỂU ĐỒ ĐIỂM 5 KỸ NĂNG', rightX + 24, panelY + 32);

  const barStartY = panelY + 66;
  const rowGap = 52;
  const barX = rightX + 24;
  const barW = rightW - 48;

  CEFR_SKILL_ORDER.forEach((skill: CefrSkillId, idx: number) => {
    const meta = CEFR_SKILL_META[skill];
    const score = Math.max(0, Math.min(100, result.skillScores[skill] ?? 0));
    const y = barStartY + idx * rowGap;

    ctx.textAlign = 'left';
    ctx.fillStyle = '#e2e8f0';
    ctx.font = 'bold 15px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.fillText(`${meta.labelVi} (${meta.labelEn})`, barX, y);

    ctx.textAlign = 'right';
    ctx.fillStyle = meta.accentColor;
    ctx.font = 'bold 16px "JetBrains Mono", monospace';
    ctx.fillText(`${score}/100`, barX + barW, y);

    // Track
    const trackY = y + 12;
    const trackH = 16;
    ctx.fillStyle = '#0f1424';
    ctx.fillRect(barX, trackY, barW, trackH);
    ctx.strokeStyle = '#343e5c';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(barX, trackY, barW, trackH);

    // Fill
    const fillW = Math.max(score > 0 ? 6 : 0, Math.round((barW - 4) * (score / 100)));
    ctx.fillStyle = meta.accentColor;
    ctx.fillRect(barX + 2, trackY + 2, fillW, trackH - 4);
  });

  // 6. Chân trang: Ngày cấp, Mã chứng chỉ & Dấu ấn LexiQuest
  ctx.fillStyle = 'rgba(52, 62, 92, 0.9)';
  ctx.fillRect(80, 576, W - 160, 2);

  ctx.textAlign = 'left';
  ctx.fillStyle = '#94a3b8';
  ctx.font = '600 13px "JetBrains Mono", monospace';
  ctx.fillText(`NGÀY CẤP: ${formatIssuedDateVi(result.issuedAt)}`, 80, 606);
  ctx.fillStyle = '#fbbf24';
  ctx.fillText(`MÃ CHỨNG CHỈ: ${result.certificateId}`, 80, 628);

  ctx.textAlign = 'right';
  ctx.fillStyle = '#cbd5e1';
  ctx.font = '600 13px "Plus Jakarta Sans", system-ui, sans-serif';
  const strongLabel = CEFR_SKILL_META[result.strongestSkill]?.labelVi ?? '';
  const weakLabel = CEFR_SKILL_META[result.weakestSkill]?.labelVi ?? '';
  ctx.fillText(`Thế mạnh: ${strongLabel}  ·  Cần trau dồi: ${weakLabel}`, W - 80, 606);
  ctx.fillStyle = '#38bdf8';
  ctx.font = 'bold 13px "JetBrains Mono", monospace';
  ctx.fillText('VERIFIED BY LEXIQUEST RPG ENGINE', W - 80, 628);

  return canvas.toDataURL('image/png');
}
