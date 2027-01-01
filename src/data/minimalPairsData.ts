import type {
  JapanesePitchPattern,
  MandarinToneNumber,
} from '../utils/toneContourEngine';

export interface MinimalPairOption {
  native: string;
  reading: string;
  toneOrPitchPattern: string;
  toneCode?: MandarinToneNumber;
  originalTones?: number[];
  pitchPattern?: JapanesePitchPattern;
  moraCount?: number;
  meaningVi: string;
  meaningEn: string;
  audioText: string;
  contourPreview: number[]; // 8 points in Chao scale 1..5
}

export interface MinimalPairEntry {
  id: string;
  language: 'zh' | 'ja';
  levelTag: string;
  options: [MinimalPairOption, MinimalPairOption];
  sandhiNoteVi?: string;
  sandhiNoteEn?: string;
}

const C_T1 = [4.4, 4.4, 4.4, 4.4, 4.4, 4.4, 4.4, 4.4];
const C_T2 = [2.2, 2.4, 2.7, 3.0, 3.4, 3.9, 4.3, 4.6];
const C_T3 = [2.6, 2.0, 1.4, 1.2, 1.5, 2.1, 2.8, 3.5];
const C_T4 = [4.8, 4.4, 3.9, 3.3, 2.7, 2.1, 1.6, 1.2];
const C_T33_SANDHI = [2.3, 2.7, 3.4, 4.1, 2.4, 1.5, 1.9, 3.2]; // [2, 3] spoken
const C_T34 = [2.4, 1.5, 1.7, 2.5, 4.6, 3.8, 2.5, 1.3];

const C_JP_HEIBAN = [2.0, 3.0, 3.7, 3.9, 3.9, 3.9, 3.9, 3.9];
const C_JP_ATAMADAKA = [4.6, 4.2, 3.0, 2.1, 1.7, 1.6, 1.5, 1.5];
const C_JP_NAKADAKA = [2.0, 3.2, 4.3, 4.4, 3.2, 2.2, 1.7, 1.5];
const C_JP_ODAKA = [1.9, 2.6, 3.3, 3.9, 4.3, 4.3, 3.3, 2.1];

/**
 * 25 curated Minimal Pairs (13 Mandarin HSK 1–3 + 12 Japanese JLPT N5–N3).
 */
export const MINIMAL_PAIRS_DATA: readonly MinimalPairEntry[] = [
  // === CHINESE (13 pairs) ===
  {
    id: 'zh-mai-buy-sell',
    language: 'zh',
    levelTag: 'HSK 1',
    options: [
      {
        native: '买',
        reading: 'mǎi',
        toneOrPitchPattern: 'Thanh 3 (214)',
        toneCode: 3,
        meaningVi: 'mua',
        meaningEn: 'to buy',
        audioText: '买',
        contourPreview: [...C_T3],
      },
      {
        native: '卖',
        reading: 'mài',
        toneOrPitchPattern: 'Thanh 4 (51)',
        toneCode: 4,
        meaningVi: 'bán',
        meaningEn: 'to sell',
        audioText: '卖',
        contourPreview: [...C_T4],
      },
    ],
  },
  {
    id: 'zh-ma-mother-horse',
    language: 'zh',
    levelTag: 'HSK 1',
    options: [
      {
        native: '妈',
        reading: 'mā',
        toneOrPitchPattern: 'Thanh 1 (55)',
        toneCode: 1,
        meaningVi: 'mẹ',
        meaningEn: 'mother',
        audioText: '妈',
        contourPreview: [...C_T1],
      },
      {
        native: '马',
        reading: 'mǎ',
        toneOrPitchPattern: 'Thanh 3 (214)',
        toneCode: 3,
        meaningVi: 'con ngựa',
        meaningEn: 'horse',
        audioText: '马',
        contourPreview: [...C_T3],
      },
    ],
  },
  {
    id: 'zh-shu-book-tree',
    language: 'zh',
    levelTag: 'HSK 1',
    options: [
      {
        native: '书',
        reading: 'shū',
        toneOrPitchPattern: 'Thanh 1 (55)',
        toneCode: 1,
        meaningVi: 'quyển sách',
        meaningEn: 'book',
        audioText: '书',
        contourPreview: [...C_T1],
      },
      {
        native: '树',
        reading: 'shù',
        toneOrPitchPattern: 'Thanh 4 (51)',
        toneCode: 4,
        meaningVi: 'cái cây',
        meaningEn: 'tree',
        audioText: '树',
        contourPreview: [...C_T4],
      },
    ],
  },
  {
    id: 'zh-wen-ask-kiss',
    language: 'zh',
    levelTag: 'HSK 2',
    options: [
      {
        native: '问',
        reading: 'wèn',
        toneOrPitchPattern: 'Thanh 4 (51)',
        toneCode: 4,
        meaningVi: 'hỏi',
        meaningEn: 'to ask',
        audioText: '问',
        contourPreview: [...C_T4],
      },
      {
        native: '吻',
        reading: 'wěn',
        toneOrPitchPattern: 'Thanh 3 (214)',
        toneCode: 3,
        meaningVi: 'hôn',
        meaningEn: 'to kiss',
        audioText: '吻',
        contourPreview: [...C_T3],
      },
    ],
  },
  {
    id: 'zh-ba-eight-dad',
    language: 'zh',
    levelTag: 'HSK 1',
    options: [
      {
        native: '八',
        reading: 'bā',
        toneOrPitchPattern: 'Thanh 1 (55)',
        toneCode: 1,
        meaningVi: 'số tám',
        meaningEn: 'eight',
        audioText: '八',
        contourPreview: [...C_T1],
      },
      {
        native: '爸',
        reading: 'bà',
        toneOrPitchPattern: 'Thanh 4 (51)',
        toneCode: 4,
        meaningVi: 'bố / cha',
        meaningEn: 'father / dad',
        audioText: '爸',
        contourPreview: [...C_T4],
      },
    ],
  },
  {
    id: 'zh-tang-soup-sugar',
    language: 'zh',
    levelTag: 'HSK 2',
    options: [
      {
        native: '汤',
        reading: 'tāng',
        toneOrPitchPattern: 'Thanh 1 (55)',
        toneCode: 1,
        meaningVi: 'canh / súp',
        meaningEn: 'soup',
        audioText: '汤',
        contourPreview: [...C_T1],
      },
      {
        native: '糖',
        reading: 'táng',
        toneOrPitchPattern: 'Thanh 2 (35)',
        toneCode: 2,
        meaningVi: 'đường / kẹo',
        meaningEn: 'sugar / candy',
        audioText: '糖',
        contourPreview: [...C_T2],
      },
    ],
  },
  {
    id: 'zh-zhu-pig-bamboo',
    language: 'zh',
    levelTag: 'HSK 2',
    options: [
      {
        native: '猪',
        reading: 'zhū',
        toneOrPitchPattern: 'Thanh 1 (55)',
        toneCode: 1,
        meaningVi: 'con lợn',
        meaningEn: 'pig',
        audioText: '猪',
        contourPreview: [...C_T1],
      },
      {
        native: '竹',
        reading: 'zhú',
        toneOrPitchPattern: 'Thanh 2 (35)',
        toneCode: 2,
        meaningVi: 'cây tre',
        meaningEn: 'bamboo',
        audioText: '竹',
        contourPreview: [...C_T2],
      },
    ],
  },
  {
    id: 'zh-yi-one-hundred-million',
    language: 'zh',
    levelTag: 'HSK 2',
    options: [
      {
        native: '一',
        reading: 'yī',
        toneOrPitchPattern: 'Thanh 1 (55)',
        toneCode: 1,
        meaningVi: 'số một',
        meaningEn: 'one',
        audioText: '一',
        contourPreview: [...C_T1],
      },
      {
        native: '亿',
        reading: 'yì',
        toneOrPitchPattern: 'Thanh 4 (51)',
        toneCode: 4,
        meaningVi: 'một trăm triệu',
        meaningEn: 'hundred million',
        audioText: '亿',
        contourPreview: [...C_T4],
      },
    ],
  },
  {
    id: 'zh-shuijiao-sleep-dumpling',
    language: 'zh',
    levelTag: 'HSK 1',
    options: [
      {
        native: '睡觉',
        reading: 'shuìjiào',
        toneOrPitchPattern: 'Thanh 4–4',
        toneCode: 4,
        meaningVi: 'đi ngủ',
        meaningEn: 'to sleep',
        audioText: '睡觉',
        contourPreview: [4.6, 3.8, 2.5, 1.5, 4.5, 3.5, 2.2, 1.2],
      },
      {
        native: '水饺',
        reading: 'shuǐjiǎo',
        toneOrPitchPattern: 'Thanh 3–3 → 2–3',
        toneCode: 2,
        originalTones: [3, 3],
        meaningVi: 'sủi cảo',
        meaningEn: 'dumplings',
        audioText: '水饺',
        contourPreview: [...C_T33_SANDHI],
      },
    ],
    sandhiNoteVi: '水饺 có hai thanh 3 liên tiếp [3,3] → tự biến điệu thành [2,3] (shuíjiǎo).',
    sandhiNoteEn: '水饺 has two consecutive 3rd tones [3,3] → Tone 3 sandhi turns it into [2,3] (shuíjiǎo).',
  },
  {
    id: 'zh-kan-look-chop',
    language: 'zh',
    levelTag: 'HSK 2',
    options: [
      {
        native: '看',
        reading: 'kàn',
        toneOrPitchPattern: 'Thanh 4 (51)',
        toneCode: 4,
        meaningVi: 'nhìn / xem',
        meaningEn: 'to look / watch',
        audioText: '看',
        contourPreview: [...C_T4],
      },
      {
        native: '砍',
        reading: 'kǎn',
        toneOrPitchPattern: 'Thanh 3 (214)',
        toneCode: 3,
        meaningVi: 'chặt / chém',
        meaningEn: 'to chop / hack',
        audioText: '砍',
        contourPreview: [...C_T3],
      },
    ],
  },
  {
    id: 'zh-qing-please-light',
    language: 'zh',
    levelTag: 'HSK 2',
    options: [
      {
        native: '请',
        reading: 'qǐng',
        toneOrPitchPattern: 'Thanh 3 (214)',
        toneCode: 3,
        meaningVi: 'xin mời / nhờ',
        meaningEn: 'please / invite',
        audioText: '请',
        contourPreview: [...C_T3],
      },
      {
        native: '轻',
        reading: 'qīng',
        toneOrPitchPattern: 'Thanh 1 (55)',
        toneCode: 1,
        meaningVi: 'nhẹ nhàng',
        meaningEn: 'lightweight',
        audioText: '轻',
        contourPreview: [...C_T1],
      },
    ],
  },
  {
    id: 'zh-mai-buy-bury',
    language: 'zh',
    levelTag: 'HSK 3',
    options: [
      {
        native: '买',
        reading: 'mǎi',
        toneOrPitchPattern: 'Thanh 3 (214)',
        toneCode: 3,
        meaningVi: 'mua',
        meaningEn: 'to buy',
        audioText: '买',
        contourPreview: [...C_T3],
      },
      {
        native: '埋',
        reading: 'mái',
        toneOrPitchPattern: 'Thanh 2 (35)',
        toneCode: 2,
        meaningVi: 'chôn giấu',
        meaningEn: 'to bury',
        audioText: '埋',
        contourPreview: [...C_T2],
      },
    ],
  },
  {
    id: 'zh-nihao-sandhi',
    language: 'zh',
    levelTag: 'HSK 1',
    options: [
      {
        native: '你好',
        reading: 'nǐhǎo (đọc níhǎo)',
        toneOrPitchPattern: 'Thanh 3–3 → 2–3',
        toneCode: 2,
        originalTones: [3, 3],
        meaningVi: 'xin chào',
        meaningEn: 'hello',
        audioText: '你好',
        contourPreview: [...C_T33_SANDHI],
      },
      {
        native: '拟号',
        reading: 'nǐhào',
        toneOrPitchPattern: 'Thanh 3–4',
        toneCode: 3,
        originalTones: [3, 4],
        meaningVi: 'mã số dự thảo',
        meaningEn: 'draft number',
        audioText: '拟号',
        contourPreview: [...C_T34],
      },
    ],
    sandhiNoteVi: '你好 gốc là [3,3], nhưng theo luật biến điệu thanh 3 phải đọc là [2,3] (níhǎo).',
    sandhiNoteEn: '你好 is underlying [3,3], spoken as [2,3] (níhǎo) under Mandarin Tone 3 sandhi.',
  },

  // === JAPANESE (12 pairs) ===
  {
    id: 'ja-hashi-bridge-chopsticks',
    language: 'ja',
    levelTag: 'N5',
    options: [
      {
        native: '橋',
        reading: 'はし (LH)',
        toneOrPitchPattern: 'Odaka (尾高)',
        pitchPattern: 'odaka',
        moraCount: 2,
        meaningVi: 'cây cầu',
        meaningEn: 'bridge',
        audioText: 'はしが',
        contourPreview: [...C_JP_ODAKA],
      },
      {
        native: '箸',
        reading: 'はし (HL)',
        toneOrPitchPattern: 'Atamadaka (頭高)',
        pitchPattern: 'atamadaka',
        moraCount: 2,
        meaningVi: 'đôi đũa',
        meaningEn: 'chopsticks',
        audioText: 'はしを',
        contourPreview: [...C_JP_ATAMADAKA],
      },
    ],
  },
  {
    id: 'ja-ame-rain-candy',
    language: 'ja',
    levelTag: 'N5',
    options: [
      {
        native: '雨',
        reading: 'あめ (HL)',
        toneOrPitchPattern: 'Atamadaka (頭高)',
        pitchPattern: 'atamadaka',
        moraCount: 2,
        meaningVi: 'cơn mưa',
        meaningEn: 'rain',
        audioText: 'あめが',
        contourPreview: [...C_JP_ATAMADAKA],
      },
      {
        native: '飴',
        reading: 'あめ (LH)',
        toneOrPitchPattern: 'Heiban (平板)',
        pitchPattern: 'heiban',
        moraCount: 2,
        meaningVi: 'viên kẹo',
        meaningEn: 'candy',
        audioText: 'あめを',
        contourPreview: [...C_JP_HEIBAN],
      },
    ],
  },
  {
    id: 'ja-kaki-oyster-persimmon',
    language: 'ja',
    levelTag: 'N4',
    options: [
      {
        native: '牡蠣',
        reading: 'かき (HL)',
        toneOrPitchPattern: 'Atamadaka (頭高)',
        pitchPattern: 'atamadaka',
        moraCount: 2,
        meaningVi: 'con hàu',
        meaningEn: 'oyster',
        audioText: 'かきが',
        contourPreview: [...C_JP_ATAMADAKA],
      },
      {
        native: '柿',
        reading: 'かき (LH)',
        toneOrPitchPattern: 'Heiban (平板)',
        pitchPattern: 'heiban',
        moraCount: 2,
        meaningVi: 'quả hồng',
        meaningEn: 'persimmon',
        audioText: 'かきを',
        contourPreview: [...C_JP_HEIBAN],
      },
    ],
  },
  {
    id: 'ja-kami-god-paper',
    language: 'ja',
    levelTag: 'N5',
    options: [
      {
        native: '神',
        reading: 'かみ (HL)',
        toneOrPitchPattern: 'Atamadaka (頭高)',
        pitchPattern: 'atamadaka',
        moraCount: 2,
        meaningVi: 'thần linh',
        meaningEn: 'deity / god',
        audioText: 'かみが',
        contourPreview: [...C_JP_ATAMADAKA],
      },
      {
        native: '紙',
        reading: 'かみ (LH)',
        toneOrPitchPattern: 'Odaka (尾高)',
        pitchPattern: 'odaka',
        moraCount: 2,
        meaningVi: 'tờ giấy',
        meaningEn: 'paper',
        audioText: 'かみを',
        contourPreview: [...C_JP_ODAKA],
      },
    ],
  },
  {
    id: 'ja-sake-salmon-alcohol',
    language: 'ja',
    levelTag: 'N4',
    options: [
      {
        native: '鮭',
        reading: 'さけ (HL)',
        toneOrPitchPattern: 'Atamadaka (頭高)',
        pitchPattern: 'atamadaka',
        moraCount: 2,
        meaningVi: 'cá hồi',
        meaningEn: 'salmon',
        audioText: 'さけが',
        contourPreview: [...C_JP_ATAMADAKA],
      },
      {
        native: '酒',
        reading: 'さけ (LH)',
        toneOrPitchPattern: 'Heiban (平板)',
        pitchPattern: 'heiban',
        moraCount: 2,
        meaningVi: 'rượu sake',
        meaningEn: 'alcohol / sake',
        audioText: 'さけを',
        contourPreview: [...C_JP_HEIBAN],
      },
    ],
  },
  {
    id: 'ja-kumo-spider-cloud',
    language: 'ja',
    levelTag: 'N4',
    options: [
      {
        native: '蜘蛛',
        reading: 'くも (HL)',
        toneOrPitchPattern: 'Atamadaka (頭高)',
        pitchPattern: 'atamadaka',
        moraCount: 2,
        meaningVi: 'con nhện',
        meaningEn: 'spider',
        audioText: 'くもが',
        contourPreview: [...C_JP_ATAMADAKA],
      },
      {
        native: '雲',
        reading: 'くも (LH)',
        toneOrPitchPattern: 'Odaka (尾高)',
        pitchPattern: 'odaka',
        moraCount: 2,
        meaningVi: 'đám mây',
        meaningEn: 'cloud',
        audioText: 'くもを',
        contourPreview: [...C_JP_ODAKA],
      },
    ],
  },
  {
    id: 'ja-hana-flower-nose',
    language: 'ja',
    levelTag: 'N5',
    options: [
      {
        native: '花',
        reading: 'はな (LH-drop)',
        toneOrPitchPattern: 'Odaka (尾高)',
        pitchPattern: 'odaka',
        moraCount: 2,
        meaningVi: 'bông hoa',
        meaningEn: 'flower',
        audioText: 'はなが',
        contourPreview: [...C_JP_ODAKA],
      },
      {
        native: '鼻',
        reading: 'はな (LH-flat)',
        toneOrPitchPattern: 'Heiban (平板)',
        pitchPattern: 'heiban',
        moraCount: 2,
        meaningVi: 'cái mũi',
        meaningEn: 'nose',
        audioText: 'はなは',
        contourPreview: [...C_JP_HEIBAN],
      },
    ],
  },
  {
    id: 'ja-kiri-awl-fog',
    language: 'ja',
    levelTag: 'N3',
    options: [
      {
        native: '錐',
        reading: 'きり (HL)',
        toneOrPitchPattern: 'Atamadaka (頭高)',
        pitchPattern: 'atamadaka',
        moraCount: 2,
        meaningVi: 'cái dùi',
        meaningEn: 'awl / gimlet',
        audioText: 'きりが',
        contourPreview: [...C_JP_ATAMADAKA],
      },
      {
        native: '霧',
        reading: 'きり (LH)',
        toneOrPitchPattern: 'Heiban (平板)',
        pitchPattern: 'heiban',
        moraCount: 2,
        meaningVi: 'sương mù',
        meaningEn: 'fog / mist',
        audioText: 'きりは',
        contourPreview: [...C_JP_HEIBAN],
      },
    ],
  },
  {
    id: 'ja-atsui-hot-thick',
    language: 'ja',
    levelTag: 'N5',
    options: [
      {
        native: '暑い',
        reading: 'あつい (LHL)',
        toneOrPitchPattern: 'Nakadaka (中高)',
        pitchPattern: 'nakadaka',
        moraCount: 3,
        meaningVi: 'nóng bức',
        meaningEn: 'hot (weather)',
        audioText: 'あつい',
        contourPreview: [...C_JP_NAKADAKA],
      },
      {
        native: '厚い',
        reading: 'あつい (LHH)',
        toneOrPitchPattern: 'Heiban (平板)',
        pitchPattern: 'heiban',
        moraCount: 3,
        meaningVi: 'dày dặn',
        meaningEn: 'thick',
        audioText: 'あついです',
        contourPreview: [...C_JP_HEIBAN],
      },
    ],
  },
  {
    id: 'ja-kaeru-frog-return',
    language: 'ja',
    levelTag: 'N4',
    options: [
      {
        native: '蛙',
        reading: 'かえる (LHH)',
        toneOrPitchPattern: 'Heiban (平板)',
        pitchPattern: 'heiban',
        moraCount: 3,
        meaningVi: 'con ếch',
        meaningEn: 'frog',
        audioText: 'かえるが',
        contourPreview: [...C_JP_HEIBAN],
      },
      {
        native: '帰る',
        reading: 'かえる (HLL)',
        toneOrPitchPattern: 'Atamadaka (頭高)',
        pitchPattern: 'atamadaka',
        moraCount: 3,
        meaningVi: 'trở về nhà',
        meaningEn: 'to return home',
        audioText: 'かえるよ',
        contourPreview: [...C_JP_ATAMADAKA],
      },
    ],
  },
  {
    id: 'ja-iru-exist-shoot',
    language: 'ja',
    levelTag: 'N3',
    options: [
      {
        native: '居る',
        reading: 'いる (LH)',
        toneOrPitchPattern: 'Heiban (平板)',
        pitchPattern: 'heiban',
        moraCount: 2,
        meaningVi: 'ở / tồn tại',
        meaningEn: 'to exist / stay',
        audioText: 'いるよ',
        contourPreview: [...C_JP_HEIBAN],
      },
      {
        native: '射る',
        reading: 'いる (HL)',
        toneOrPitchPattern: 'Atamadaka (頭高)',
        pitchPattern: 'atamadaka',
        moraCount: 2,
        meaningVi: 'bắn tên',
        meaningEn: 'to shoot (arrow)',
        audioText: 'いる',
        contourPreview: [...C_JP_ATAMADAKA],
      },
    ],
  },
  {
    id: 'ja-kiru-cut-wear',
    language: 'ja',
    levelTag: 'N5',
    options: [
      {
        native: '切る',
        reading: 'きる (HL)',
        toneOrPitchPattern: 'Atamadaka (頭高)',
        pitchPattern: 'atamadaka',
        moraCount: 2,
        meaningVi: 'cắt',
        meaningEn: 'to cut',
        audioText: 'きる',
        contourPreview: [...C_JP_ATAMADAKA],
      },
      {
        native: '着る',
        reading: 'きる (LH)',
        toneOrPitchPattern: 'Heiban (平板)',
        pitchPattern: 'heiban',
        moraCount: 2,
        meaningVi: 'mặc áo',
        meaningEn: 'to wear',
        audioText: 'きるよ',
        contourPreview: [...C_JP_HEIBAN],
      },
    ],
  },
];

export function getMinimalPairsByLanguage(
  language?: 'zh' | 'ja' | 'all'
): MinimalPairEntry[] {
  if (!language || language === 'all') {
    return [...MINIMAL_PAIRS_DATA];
  }
  return MINIMAL_PAIRS_DATA.filter((p) => p.language === language);
}
