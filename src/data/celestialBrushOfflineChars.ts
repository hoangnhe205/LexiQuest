/**
 * Offline Celestial Brush Character Data (Wave 38)
 * - 20 foundational JLPT N5 / HSK 1 characters in hanzi-writer / MakeMeAHanzi
 *   coordinate space (x: 0..1024, y: -124..900, Y-axis UP because hanzi-writer
 *   applies `scale(scale, -scale)`).
 * - Every `strokes` SVG path is deterministically generated as a clean closed
 *   calligraphic ribbon around its exact `medians` polyline so visual rendering
 *   and stroke-order quiz hit-testing align 100% offline with zero network calls.
 */

export type CelestialBrushEffectType =
  | 'cleave'
  | 'shield'
  | 'burn'
  | 'heal'
  | 'blind'
  | 'break_lock';

export interface HanziStrokeData {
  strokes: string[];
  medians: number[][][];
}

export interface CelestialBrushCharEntry {
  char: string;
  jaReading: string;
  zhPinyin: string;
  meaningVi: string;
  meaningEn: string;
  effectType: CelestialBrushEffectType;
  strokeData: HanziStrokeData;
}

/**
 * Converts a polyline median (`[x, y][]`) into a clean closed SVG calligraphic ribbon path.
 * Keeps paths compact while rendering crisp ink strokes with tapered endpoints.
 */
function buildBrushStrokePath(median: number[][], halfWidth = 36): string {
  if (median.length === 0) return '';
  if (median.length === 1) {
    const [cx, cy] = median[0];
    const r = halfWidth;
    return `M ${cx - r} ${cy} Q ${cx} ${cy + r} ${cx + r} ${cy} Q ${cx} ${cy - r} ${cx - r} ${cy} Z`;
  }

  const left: [number, number][] = [];
  const right: [number, number][] = [];

  for (let i = 0; i < median.length; i += 1) {
    const prev = median[Math.max(0, i - 1)];
    const next = median[Math.min(median.length - 1, i + 1)];
    const dx = next[0] - prev[0];
    const dy = next[1] - prev[1];
    const len = Math.hypot(dx, dy) || 1;
    const nx = -dy / len;
    const ny = dx / len;
    const t = median.length > 1 ? i / (median.length - 1) : 0.5;
    // Slight brush taper: wider start/mid, crisper tail
    const w =
      i === 0
        ? halfWidth * 0.92
        : i === median.length - 1
          ? halfWidth * 0.65
          : halfWidth * (1.0 - 0.12 * t);

    left.push([
      Math.round(median[i][0] + nx * w),
      Math.round(median[i][1] + ny * w),
    ]);
    right.push([
      Math.round(median[i][0] - nx * w),
      Math.round(median[i][1] - ny * w),
    ]);
  }

  const start = left[0];
  const endTip = median[median.length - 1];
  const parts: string[] = [`M ${start[0]} ${start[1]}`];
  for (let i = 1; i < left.length; i += 1) {
    parts.push(`L ${left[i][0]} ${left[i][1]}`);
  }
  parts.push(`L ${Math.round(endTip[0])} ${Math.round(endTip[1])}`);
  for (let i = right.length - 1; i >= 0; i -= 1) {
    parts.push(`L ${right[i][0]} ${right[i][1]}`);
  }
  parts.push('Z');
  return parts.join(' ');
}

function makeCharData(
  medians: number[][][],
  halfWidth = 34
): HanziStrokeData {
  return {
    medians,
    strokes: medians.map((m) => buildBrushStrokePath(m, halfWidth)),
  };
}

/**
 * 20 core offline characters (N5 / HSK 1).
 * Reminder: in MakeMeAHanzi space, Y=800 is TOP, Y=388 is MIDDLE, Y=-20 is BOTTOM.
 */
export const CELESTIAL_BRUSH_OFFLINE_CHARS: readonly CelestialBrushCharEntry[] = [
  {
    char: '一',
    jaReading: 'いち (ichi)',
    zhPinyin: 'yī',
    meaningVi: 'số một / nhất kích',
    meaningEn: 'one / single cut',
    effectType: 'cleave',
    strokeData: makeCharData([
      [[150, 390], [512, 412], [876, 428]],
    ], 40),
  },
  {
    char: '二',
    jaReading: 'に (ni)',
    zhPinyin: 'èr',
    meaningVi: 'số hai / song kiếm',
    meaningEn: 'two / twin strike',
    effectType: 'break_lock',
    strokeData: makeCharData([
      [[270, 620], [512, 636], [760, 646]],
      [[140, 200], [512, 224], [884, 240]],
    ], 36),
  },
  {
    char: '三',
    jaReading: 'さん (san)',
    zhPinyin: 'sān',
    meaningVi: 'số ba / tam tài',
    meaningEn: 'three / triad seal',
    effectType: 'break_lock',
    strokeData: makeCharData([
      [[250, 690], [512, 706], [774, 718]],
      [[300, 440], [512, 452], [726, 462]],
      [[130, 170], [512, 192], [894, 208]],
    ], 34),
  },
  {
    char: '十',
    jaReading: 'じゅう (jū)',
    zhPinyin: 'shí',
    meaningVi: 'số mười / thập tự',
    meaningEn: 'ten / cross ward',
    effectType: 'shield',
    strokeData: makeCharData([
      [[140, 450], [512, 474], [884, 492]],
      [[512, 815], [512, 430], [512, -20]],
    ], 36),
  },
  {
    char: '人',
    jaReading: 'ひと / じん (hito)',
    zhPinyin: 'rén',
    meaningVi: 'con người',
    meaningEn: 'person / human',
    effectType: 'heal',
    strokeData: makeCharData([
      [[520, 810], [450, 560], [320, 280], [140, 30]],
      [[480, 500], [600, 320], [740, 150], [890, 40]],
    ], 38),
  },
  {
    char: '大',
    jaReading: 'おお / だい (ō / dai)',
    zhPinyin: 'dà',
    meaningVi: 'to lớn / đại trảm',
    meaningEn: 'big / great cleave',
    effectType: 'cleave',
    strokeData: makeCharData([
      [[180, 510], [512, 535], [844, 550]],
      [[512, 825], [470, 520], [350, 230], [150, 20]],
      [[500, 480], [625, 300], [760, 135], [895, 25]],
    ], 34),
  },
  {
    char: '小',
    jaReading: 'ちい / しょう (chī / shō)',
    zhPinyin: 'xiǎo',
    meaningVi: 'nhỏ bé / điểm huyệt',
    meaningEn: 'small / pinpoint',
    effectType: 'blind',
    strokeData: makeCharData([
      [[512, 810], [512, 400], [512, 40], [395, 110]],
      [[310, 520], [230, 360], [145, 220]],
      [[700, 520], [790, 365], [880, 225]],
    ], 34),
  },
  {
    char: '口',
    jaReading: 'くち / こう (kuchi)',
    zhPinyin: 'kǒu',
    meaningVi: 'cái miệng / phong ấn',
    meaningEn: 'mouth / seal gate',
    effectType: 'shield',
    strokeData: makeCharData([
      [[240, 670], [260, 380], [280, 90]],
      [[245, 665], [520, 685], [780, 695], [760, 390], [740, 115]],
      [[280, 120], [515, 135], [745, 145]],
    ], 32),
  },
  {
    char: '日',
    jaReading: 'ひ / にち (hi / nichi)',
    zhPinyin: 'rì',
    meaningVi: 'mặt trời / quang ấn',
    meaningEn: 'sun / day',
    effectType: 'burn',
    strokeData: makeCharData([
      [[270, 740], [275, 400], [280, 40]],
      [[275, 735], [520, 755], [755, 760], [750, 410], [745, 50]],
      [[280, 410], [512, 422], [745, 430]],
      [[285, 95], [512, 108], [740, 115]],
    ], 32),
  },
  {
    char: '月',
    jaReading: 'つき / げつ (tsuki)',
    zhPinyin: 'yuè',
    meaningVi: 'mặt trăng / nguyệt thuẫn',
    meaningEn: 'moon / month',
    effectType: 'shield',
    strokeData: makeCharData([
      [[305, 765], [295, 440], [245, 190], [160, -10]],
      [[310, 760], [540, 780], [735, 785], [735, 360], [730, 10], [600, 95]],
      [[305, 505], [520, 520], [730, 525]],
      [[280, 275], [510, 290], [728, 295]],
    ], 30),
  },
  {
    char: '山',
    jaReading: 'やま / さん (yama)',
    zhPinyin: 'shān',
    meaningVi: 'ngọn núi / thạch bích',
    meaningEn: 'mountain / bastion',
    effectType: 'shield',
    strokeData: makeCharData([
      [[512, 815], [512, 460], [512, 150]],
      [[225, 560], [218, 250], [210, 145], [512, 160], [820, 180]],
      [[810, 575], [818, 300], [825, 45]],
    ], 34),
  },
  {
    char: '川',
    jaReading: 'かわ (kawa)',
    zhPinyin: 'chuān',
    meaningVi: 'dòng sông / thủy liệu',
    meaningEn: 'river / flow',
    effectType: 'heal',
    strokeData: makeCharData([
      [[290, 750], [285, 440], [245, 190], [175, 25]],
      [[520, 730], [520, 440], [520, 160]],
      [[780, 810], [780, 400], [780, -25]],
    ], 34),
  },
  {
    char: '木',
    jaReading: 'き / もく (ki / moku)',
    zhPinyin: 'mù',
    meaningVi: 'cái cây / mộc sinh',
    meaningEn: 'tree / wood',
    effectType: 'heal',
    strokeData: makeCharData([
      [[185, 560], [512, 580], [840, 595]],
      [[512, 845], [512, 420], [512, -35]],
      [[500, 550], [375, 360], [240, 185], [120, 65]],
      [[525, 540], [650, 355], [785, 185], [910, 75]],
    ], 32),
  },
  {
    char: '火',
    jaReading: 'ひ / か (hi / ka)',
    zhPinyin: 'huǒ',
    meaningVi: 'ngọn lửa / hỏa diệm',
    meaningEn: 'fire / ignite',
    effectType: 'burn',
    strokeData: makeCharData([
      [[255, 580], [285, 465], [305, 375]],
      [[775, 625], [685, 515], [600, 425]],
      [[512, 835], [495, 535], [390, 255], [160, 20]],
      [[495, 465], [615, 290], [750, 130], [895, 20]],
    ], 34),
  },
  {
    char: '水',
    jaReading: 'みず / すい (mizu)',
    zhPinyin: 'shuǐ',
    meaningVi: 'nước / thanh tẩy',
    meaningEn: 'water / purify',
    effectType: 'heal',
    strokeData: makeCharData([
      [[512, 835], [512, 430], [512, 20], [395, 115]],
      [[165, 520], [360, 540], [310, 345], [150, 140]],
      [[785, 645], [665, 525], [545, 425]],
      [[520, 455], [645, 290], [775, 150], [900, 65]],
    ], 32),
  },
  {
    char: '土',
    jaReading: 'つち / ど (tsuchi)',
    zhPinyin: 'tǔ',
    meaningVi: 'đất / đại địa thuẫn',
    meaningEn: 'earth / soil',
    effectType: 'shield',
    strokeData: makeCharData([
      [[255, 480], [512, 495], [770, 510]],
      [[512, 825], [512, 460], [512, 115]],
      [[135, 105], [512, 128], [890, 142]],
    ], 36),
  },
  {
    char: '田',
    jaReading: 'た / でん (ta / den)',
    zhPinyin: 'tián',
    meaningVi: 'ruộng đồng / kết giới',
    meaningEn: 'field / grid ward',
    effectType: 'shield',
    strokeData: makeCharData([
      [[210, 725], [220, 390], [230, 55]],
      [[215, 720], [515, 738], [815, 745], [805, 405], [790, 75]],
      [[512, 725], [512, 400], [512, 95]],
      [[225, 405], [512, 418], [800, 425]],
      [[235, 95], [512, 108], [785, 118]],
    ], 30),
  },
  {
    char: '力',
    jaReading: 'ちから / りょく (chikara)',
    zhPinyin: 'lì',
    meaningVi: 'sức mạnh / phá giáp',
    meaningEn: 'power / strength',
    effectType: 'cleave',
    strokeData: makeCharData([
      [[220, 600], [530, 635], [775, 650], [745, 340], [685, 95], [555, 155]],
      [[512, 835], [475, 535], [355, 255], [160, 20]],
    ], 36),
  },
  {
    char: '女',
    jaReading: 'おんな / じょ (onna)',
    zhPinyin: 'nǚ',
    meaningVi: 'phụ nữ / huyễn ảnh',
    meaningEn: 'woman / veil',
    effectType: 'blind',
    strokeData: makeCharData([
      [[480, 825], [385, 535], [310, 330], [565, 210], [775, 75]],
      [[665, 530], [610, 320], [455, 125], [205, 15]],
      [[115, 510], [512, 540], [905, 560]],
    ], 32),
  },
  {
    char: '明',
    jaReading: 'あか / めい (mei)',
    zhPinyin: 'míng',
    meaningVi: 'sáng tỏ / phá khóa',
    meaningEn: 'bright / clarity',
    effectType: 'break_lock',
    strokeData: makeCharData([
      [[140, 680], [140, 420], [140, 170]],
      [[145, 675], [275, 690], [390, 695], [390, 430], [390, 185]],
      [[145, 440], [265, 450], [385, 455]],
      [[148, 200], [265, 210], [382, 215]],
      [[545, 745], [540, 430], [495, 190], [420, 20]],
      [[550, 740], [720, 760], [860, 765], [860, 360], [855, 25], [735, 105]],
      [[545, 495], [700, 508], [855, 515]],
      [[525, 285], [690, 298], [852, 305]],
    ], 24),
  },
];

export const CELESTIAL_BRUSH_OFFLINE_MAP: Readonly<
  Record<string, CelestialBrushCharEntry>
> = Object.fromEntries(
  CELESTIAL_BRUSH_OFFLINE_CHARS.map((entry) => [entry.char, entry])
);

export const CELESTIAL_BRUSH_EFFECT_META: Record<
  CelestialBrushEffectType,
  {
    icon: string;
    labelVi: string;
    labelEn: string;
    color: string;
  }
> = {
  cleave: {
    icon: '⚔️',
    labelVi: 'Trảm Kích',
    labelEn: 'Cleave',
    color: '#f43f5e',
  },
  shield: {
    icon: '🛡️',
    labelVi: 'Kết Giới Khiên',
    labelEn: 'Shield Ward',
    color: '#38bdf8',
  },
  burn: {
    icon: '🔥',
    labelVi: 'Hỏa Diệm Đốt',
    labelEn: 'Ignite Burn',
    color: '#fb923c',
  },
  heal: {
    icon: '💚',
    labelVi: 'Thủy Liệu Hồi HP',
    labelEn: 'Vital Heal',
    color: '#34d399',
  },
  blind: {
    icon: '🌫️',
    labelVi: 'Huyễn Ảnh Làm Mù',
    labelEn: 'Ink Blind',
    color: '#a78bfa',
  },
  break_lock: {
    icon: '🔓',
    labelVi: 'Phá Khóa Chiêu',
    labelEn: 'Lock Break',
    color: '#fbbf24',
  },
};
