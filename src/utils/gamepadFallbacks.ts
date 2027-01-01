/**
 * 5 Pure Gamepad Fallback Engines (Wave 41)
 * 1. Sentence Builder Chunks (for Writing Heavy Strike)
 * 2. Guided Reply Blueprints (for AI Roleplay Duel)
 * 3. Stroke-Order Rhythm (for Celestial Brush)
 * 4. Analog Tone Contour (for Tone Blade right-stick gestures)
 * 5. Mobile QR / Sync Code Handoff (for Real-Doc Dungeon & OCR)
 */

import {
  classifyMandarinTone,
  MANDARIN_TONE_TEMPLATES,
  type MandarinToneClassification,
  type MandarinToneNumber,
} from './toneContourEngine';

function simpleHash(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i += 1) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function rotateOptionsDeterministically<T>(
  options: readonly T[],
  seed: string
): { items: T[]; correctIndex: number } {
  const len = options.length;
  if (len <= 1) return { items: [...options], correctIndex: 0 };
  const shift = simpleHash(seed) % len;
  const items: T[] = new Array<T>(len);
  let correctIndex = 0;
  for (let i = 0; i < len; i += 1) {
    const dest = (i + shift) % len;
    items[dest] = options[i];
    if (i === 0) correctIndex = dest;
  }
  return { items, correctIndex };
}

// ============================================================================
// 1. SENTENCE BUILDER CHUNKS (Writing Heavy Strike Fallback)
// ============================================================================

export interface SentenceBuilderInput {
  promptVi?: string;
  sampleAnswer?: string;
  targetKeywords?: readonly string[];
  focusWord?: string;
}

export interface SentenceBuilderChunk {
  id: string;
  roleLabelVi: string;
  roleLabelEn: string;
  options: string[];
  correctIndex: number;
}

export interface SentenceBuilderPrompt {
  chunks: SentenceBuilderChunk[];
  expectedSentence: string;
  grammarTipVi: string;
  grammarTipEn: string;
}

export interface SentenceBuilderEvaluation {
  assembledSentence: string;
  isCorrect: boolean;
  correctSlots: number;
  totalSlots: number;
  score: number;
  feedbackVi: string;
  feedbackEn: string;
  wrongSlotIndices: number[];
}

function pickSubjectDistractors(correct: string): [string, string] {
  const lower = correct.toLowerCase();
  if (/\b(i|we|they|you)\b/.test(lower)) {
    return ['She always', 'The knights was'];
  }
  if (/s$/.test(lower.split(/\s+/)[0] || '')) {
    return ['The hero is', 'Our guild was'];
  }
  return ['They are', 'The monsters'];
}

function pickVerbDistractors(correct: string): [string, string] {
  const words = correct.trim().split(/\s+/);
  const first = (words[0] || 'study').toLowerCase();
  const base = first.replace(/(ed|ing|es|s)$/, '') || first;
  if (/ed$/.test(first)) {
    return [`${base}s`, `is ${base}`];
  }
  if (/ing$/.test(first)) {
    return [`${base}ed`, `${base}s`];
  }
  if (/^(will|can|should|must|have|has|had|is|are|was|were)$/.test(first)) {
    const swap =
      first === 'is'
        ? 'are'
        : first === 'are'
          ? 'is'
          : first === 'was'
            ? 'were'
            : first === 'have'
              ? 'has'
              : first === 'has'
                ? 'have'
                : 'never';
    return [
      [swap, ...words.slice(1)].join(' '),
      ['might not', ...words.slice(1)].join(' '),
    ];
  }
  return [`${base}ing`, `are ${base}ed`];
}

function pickObjectDistractors(correct: string, keyword: string): [string, string] {
  const cleanKw = keyword.trim() || 'skill';
  return [
    correct.replace(new RegExp(cleanKw, 'i'), 'nothing').trim() === correct
      ? `without ${cleanKw}`
      : `about ${cleanKw} yesterday`,
    'at the broken tavern',
  ];
}

/**
 * Generates 3–4 sequential syntax chunks (Subject -> Verb/Tense -> Object/Clause [-> Modifier])
 * with 3 choices per chunk (1 correct + 2 close grammar distractors).
 */
export function buildSentenceBuilderPrompt(
  questionOrTarget: SentenceBuilderInput | string
): SentenceBuilderPrompt {
  const input: SentenceBuilderInput =
    typeof questionOrTarget === 'string'
      ? { sampleAnswer: questionOrTarget }
      : questionOrTarget;

  const keywords = (input.targetKeywords ?? []).filter(Boolean);
  const primaryKw = keywords[0] || input.focusWord || 'courage';
  const rawSample = (input.sampleAnswer || '').trim().replace(/[.!?]+$/, '');

  let sText = 'The scholar';
  let vText = 'studies';
  let oText = `the ancient ${primaryKw}`;
  let mText = 'with confidence';

  if (rawSample.length > 0) {
    const tokens = rawSample.split(/\s+/).filter(Boolean);
    if (tokens.length >= 8) {
      const sEnd = Math.min(2, Math.floor(tokens.length * 0.25));
      const vEnd = Math.min(sEnd + 2, Math.floor(tokens.length * 0.5));
      const oEnd = Math.min(tokens.length - 2, Math.floor(tokens.length * 0.78));
      sText = tokens.slice(0, Math.max(1, sEnd)).join(' ');
      vText = tokens.slice(Math.max(1, sEnd), Math.max(2, vEnd)).join(' ');
      oText = tokens.slice(Math.max(2, vEnd), Math.max(3, oEnd)).join(' ');
      mText = tokens.slice(Math.max(3, oEnd)).join(' ');
    } else if (tokens.length >= 5) {
      sText = tokens.slice(0, 2).join(' ');
      vText = tokens.slice(2, 3).join(' ');
      oText = tokens.slice(3).join(' ');
      mText = '';
    } else if (tokens.length >= 3) {
      sText = tokens[0];
      vText = tokens[1];
      oText = tokens.slice(2).join(' ');
      mText = '';
    } else {
      oText = tokens.join(' ');
      mText = '';
    }
  } else if (keywords.length >= 2) {
    oText = `${keywords[0]} and ${keywords[1]}`;
  }

  const seedBase = `${rawSample}|${primaryKw}|${input.promptVi ?? ''}`;
  const sOpts = rotateOptionsDeterministically(
    [sText, ...pickSubjectDistractors(sText)],
    `${seedBase}:s`
  );
  const vOpts = rotateOptionsDeterministically(
    [vText, ...pickVerbDistractors(vText)],
    `${seedBase}:v`
  );
  const oOpts = rotateOptionsDeterministically(
    [oText, ...pickObjectDistractors(oText, primaryKw)],
    `${seedBase}:o`
  );

  const chunks: SentenceBuilderChunk[] = [
    {
      id: 'slot-subject',
      roleLabelVi: 'Chủ ngữ',
      roleLabelEn: 'Subject',
      options: sOpts.items,
      correctIndex: sOpts.correctIndex,
    },
    {
      id: 'slot-verb',
      roleLabelVi: 'Động từ / Thì',
      roleLabelEn: 'Verb / Tense',
      options: vOpts.items,
      correctIndex: vOpts.correctIndex,
    },
    {
      id: 'slot-object',
      roleLabelVi: 'Tân ngữ / Mệnh đề',
      roleLabelEn: 'Object / Clause',
      options: oOpts.items,
      correctIndex: oOpts.correctIndex,
    },
  ];

  if (mText) {
    const mOpts = rotateOptionsDeterministically(
      [mText, 'for never', 'because tired'],
      `${seedBase}:m`
    );
    chunks.push({
      id: 'slot-modifier',
      roleLabelVi: 'Trạng ngữ',
      roleLabelEn: 'Modifier',
      options: mOpts.items,
      correctIndex: mOpts.correctIndex,
    });
  }

  const expectedSentence = `${chunks.map((c) => c.options[c.correctIndex]).join(' ')}.`;

  return {
    chunks,
    expectedSentence,
    grammarTipVi: `Giữ đúng trật tự Chủ ngữ → Động từ/Thì → Tân ngữ và hòa hợp số ít/số nhiều với từ khóa "${primaryKw}".`,
    grammarTipEn: `Keep Subject → Verb/Tense → Object order and subject-verb agreement with "${primaryKw}".`,
  };
}

/**
 * Joins chosen chunk indices into a sentence, grades accuracy per slot, and returns feedback.
 */
export function evaluateSentenceBuilder(
  chunks: readonly SentenceBuilderChunk[],
  chosenIndices: readonly (number | null | undefined)[]
): SentenceBuilderEvaluation {
  const totalSlots = chunks.length;
  if (totalSlots === 0) {
    return {
      assembledSentence: '',
      isCorrect: false,
      correctSlots: 0,
      totalSlots: 0,
      score: 0,
      feedbackVi: 'Không có khe câu nào để chấm.',
      feedbackEn: 'No syntax slots to grade.',
      wrongSlotIndices: [],
    };
  }

  const parts: string[] = [];
  const wrongSlotIndices: number[] = [];
  let correctSlots = 0;

  for (let i = 0; i < totalSlots; i += 1) {
    const chunk = chunks[i];
    const pickedIdx = chosenIndices[i];
    if (
      typeof pickedIdx === 'number' &&
      pickedIdx >= 0 &&
      pickedIdx < chunk.options.length
    ) {
      parts.push(chunk.options[pickedIdx]);
      if (pickedIdx === chunk.correctIndex) {
        correctSlots += 1;
      } else {
        wrongSlotIndices.push(i);
      }
    } else {
      wrongSlotIndices.push(i);
    }
  }

  const rawJoined = parts.join(' ').replace(/\s+/g, ' ').trim();
  const assembledSentence = rawJoined
    ? `${rawJoined.charAt(0).toUpperCase()}${rawJoined.slice(1)}${/[.!?]$/.test(rawJoined) ? '' : '.'}`
    : '';
  const score = Math.round((correctSlots / totalSlots) * 100);
  const isCorrect = correctSlots === totalSlots;

  const wrongRolesVi = wrongSlotIndices.map((idx) => chunks[idx].roleLabelVi).join(', ');
  const wrongRolesEn = wrongSlotIndices.map((idx) => chunks[idx].roleLabelEn).join(', ');

  return {
    assembledSentence,
    isCorrect,
    correctSlots,
    totalSlots,
    score,
    feedbackVi: isCorrect
      ? `Chuẩn ngữ pháp 100%! (${correctSlots}/${totalSlots} mảnh ghép đúng)`
      : `Đúng ${correctSlots}/${totalSlots} mảnh. Kiểm tra lại: ${wrongRolesVi}.`,
    feedbackEn: isCorrect
      ? `Perfect syntax! (${correctSlots}/${totalSlots} chunks matched)`
      : `Matched ${correctSlots}/${totalSlots} chunks. Check: ${wrongRolesEn}.`,
    wrongSlotIndices,
  };
}

// ============================================================================
// 2. GUIDED REPLY BLUEPRINTS (AI Roleplay Duel Fallback)
// ============================================================================

export type ReplyStanceId = 'negotiate' | 'polite' | 'counter';

export interface GuidedReplyKeywordOption {
  id: string;
  keyword: string;
  phraseEn: string;
  hintVi: string;
}

export interface GuidedReplyBlueprint {
  id: ReplyStanceId;
  icon: string;
  labelVi: string;
  labelEn: string;
  frameTemplate: string; // Uses `{phrase}` placeholder
  keywords: GuidedReplyKeywordOption[];
}

export interface RoleplayScenarioContext {
  titleEn?: string;
  npcName?: string;
  missionGoalEn?: string;
  targetKeywords?: readonly string[];
}

/**
 * Generates 3 attitude reply blueprints (Negotiate / Polite / Counter-argue),
 * each with 3 core keyword phrases so players can duel via gamepad with zero typing.
 */
export function buildGuidedReplyBlueprints(
  scenarioContext?: RoleplayScenarioContext
): GuidedReplyBlueprint[] {
  const kws = (scenarioContext?.targetKeywords ?? []).filter(
    (k) => typeof k === 'string' && k.trim().length > 0
  );
  const kw1 = kws[0] ?? 'timeline';
  const kw2 = kws[1] ?? 'priority';
  const kw3 = kws[2] ?? 'agreement';

  return [
    {
      id: 'negotiate',
      icon: '🤝',
      labelVi: 'Thương lượng',
      labelEn: 'Negotiate',
      frameTemplate: 'If we focus on {phrase}, we can reach a fair outcome for both sides.',
      keywords: [
        {
          id: 'neg-1',
          keyword: kw1,
          phraseEn: `a clear ${kw1}`,
          hintVi: `Nhấn mạnh ${kw1} rõ ràng`,
        },
        {
          id: 'neg-2',
          keyword: kw2,
          phraseEn: `our top ${kw2}`,
          hintVi: `Ưu tiên ${kw2} hàng đầu`,
        },
        {
          id: 'neg-3',
          keyword: kw3,
          phraseEn: `a mutual ${kw3}`,
          hintVi: `Đạt ${kw3} đôi bên`,
        },
      ],
    },
    {
      id: 'polite',
      icon: '🎩',
      labelVi: 'Lịch sự',
      labelEn: 'Polite',
      frameTemplate: 'Thank you for your patience. I would appreciate discussing {phrase} with you.',
      keywords: [
        {
          id: 'pol-1',
          keyword: kw1,
          phraseEn: `the ${kw1} carefully`,
          hintVi: `Trao đổi kỹ về ${kw1}`,
        },
        {
          id: 'pol-2',
          keyword: kw2,
          phraseEn: `each ${kw2} step by step`,
          hintVi: `Xem xét từng ${kw2}`,
        },
        {
          id: 'pol-3',
          keyword: kw3,
          phraseEn: `a lasting ${kw3}`,
          hintVi: `Hướng tới ${kw3} bền vững`,
        },
      ],
    },
    {
      id: 'counter',
      icon: '⚡',
      labelVi: 'Phản biện',
      labelEn: 'Counter-argue',
      frameTemplate: 'I see your point, however ignoring {phrase} could create bigger risks later.',
      keywords: [
        {
          id: 'cnt-1',
          keyword: kw1,
          phraseEn: `the real ${kw1}`,
          hintVi: `Chỉ ra rủi ro về ${kw1}`,
        },
        {
          id: 'cnt-2',
          keyword: kw2,
          phraseEn: `this critical ${kw2}`,
          hintVi: `Bảo vệ ${kw2} then chốt`,
        },
        {
          id: 'cnt-3',
          keyword: kw3,
          phraseEn: `our original ${kw3}`,
          hintVi: `Nhắc lại ${kw3} ban đầu`,
        },
      ],
    },
  ];
}

export function composeGuidedReply(
  blueprint: GuidedReplyBlueprint,
  keywordIndex: number
): string {
  const safeIdx = Math.max(0, Math.min(blueprint.keywords.length - 1, keywordIndex));
  const chosen = blueprint.keywords[safeIdx];
  return blueprint.frameTemplate.replace('{phrase}', chosen.phraseEn);
}

// ============================================================================
// 3. STROKE-ORDER RHYTHM (Celestial Brush Fallback)
// ============================================================================

export type StrokeDirection =
  | 'right'
  | 'down'
  | 'down_left'
  | 'down_right'
  | 'up_right'
  | 'hook';

export interface StrokeDirectionMeta {
  direction: StrokeDirection;
  symbol: string;
  labelVi: string;
  labelEn: string;
  gamepadHint: string;
}

export const STROKE_DIRECTION_META: Readonly<Record<StrokeDirection, StrokeDirectionMeta>> = {
  right: {
    direction: 'right',
    symbol: '→',
    labelVi: 'Ngang',
    labelEn: 'Horizontal',
    gamepadHint: '→',
  },
  down: {
    direction: 'down',
    symbol: '↓',
    labelVi: 'Sổ',
    labelEn: 'Vertical',
    gamepadHint: '↓',
  },
  down_left: {
    direction: 'down_left',
    symbol: '↙',
    labelVi: 'Phẩy',
    labelEn: 'Down-Left',
    gamepadHint: '←',
  },
  down_right: {
    direction: 'down_right',
    symbol: '↘',
    labelVi: 'Mác / Chấm',
    labelEn: 'Down-Right',
    gamepadHint: 'A',
  },
  up_right: {
    direction: 'up_right',
    symbol: '↗',
    labelVi: 'Hất',
    labelEn: 'Up-Right',
    gamepadHint: '↑',
  },
  hook: {
    direction: 'hook',
    symbol: '⤵',
    labelVi: 'Gập / Móc',
    labelEn: 'Turn / Hook',
    gamepadHint: 'X',
  },
};

export interface StrokeRhythmStepResult {
  matched: boolean;
  expectedDir: StrokeDirection;
  inputDir: StrokeDirection;
  feedbackVi: string;
  feedbackEn: string;
}

function classifySingleStrokeMedian(median: readonly number[][]): StrokeDirection {
  if (!Array.isArray(median) || median.length < 2) {
    return 'down_right';
  }

  const start = median[0];
  const end = median[median.length - 1];
  const dx = end[0] - start[0];
  const dy = end[1] - start[1]; // MakeMeAHanzi Y-axis points UP

  // Detect sharp corner/turn or hook (e.g., 橫折 / 豎鉤 in 口, 日, 月, 明, 力, 女)
  if (median.length >= 3) {
    let segDirs: { ux: number; uy: number; len: number }[] = [];
    for (let i = 1; i < median.length; i += 1) {
      const sx = median[i][0] - median[i - 1][0];
      const sy = median[i][1] - median[i - 1][1];
      const len = Math.hypot(sx, sy);
      if (len >= 65) {
        segDirs.push({ ux: sx / len, uy: sy / len, len });
      }
    }
    if (segDirs.length >= 2) {
      let minDot = 1;
      for (let i = 1; i < segDirs.length; i += 1) {
        const dot =
          segDirs[i].ux * segDirs[i - 1].ux + segDirs[i].uy * segDirs[i - 1].uy;
        if (dot < minDot) minDot = dot;
      }
      // Angle change >= ~65 deg indicates a turn/hook stroke
      if (minDot < 0.42) {
        return 'hook';
      }
    }
  }

  const absX = Math.abs(dx);
  const absY = Math.abs(dy);

  // Nearly horizontal stroke (一, 二, 三, 十[1], 木[1])
  if (absX >= absY * 1.9) {
    if (dy > absX * 0.2 && dx > 0) return 'up_right';
    return 'right';
  }

  // Rising stroke (提 / 挑)
  if (dy > 0 && dx > 0 && dy > absX * 0.22) {
    return 'up_right';
  }

  // Nearly vertical stroke (十[2], 木[2], 日[1], 口[1])
  if (absY >= absX * 2.2 && dy < 0) {
    return 'down';
  }

  // Diagonal downward strokes (撇 down_left, 捺 down_right)
  if (dy < 0 && dx < 0) return 'down_left';
  if (dy < 0 && dx > 0) return 'down_right';

  return 'right';
}

/**
 * Converts MakeMeAHanzi / `celestialBrushOfflineChars.ts` `medians` directly into a
 * rhythmic sequence of stroke directions for D-Pad / Analog input.
 */
export function extractStrokeDirectionSequence(
  medians: readonly (readonly (readonly number[])[])[]
): StrokeDirection[] {
  if (!Array.isArray(medians) || medians.length === 0) {
    return [];
  }
  return medians.map((m) => classifySingleStrokeMedian(m as number[][]));
}

export function evaluateStrokeRhythmStep(
  expectedDir: StrokeDirection,
  inputDir: StrokeDirection
): StrokeRhythmStepResult {
  const matched = expectedDir === inputDir;
  const expMeta = STROKE_DIRECTION_META[expectedDir];
  const inpMeta = STROKE_DIRECTION_META[inputDir];
  return {
    matched,
    expectedDir,
    inputDir,
    feedbackVi: matched
      ? `Chuẩn nét ${expMeta.symbol} (${expMeta.labelVi})!`
      : `Lệch nhịp! Cần nét ${expMeta.symbol} (${expMeta.labelVi}), vừa bấm ${inpMeta.symbol}.`,
    feedbackEn: matched
      ? `Matched stroke ${expMeta.symbol} (${expMeta.labelEn})!`
      : `Missed! Expected ${expMeta.symbol} (${expMeta.labelEn}), got ${inpMeta.symbol}.`,
  };
}

// ============================================================================
// 4. ANALOG TONE CONTOUR (Tone Blade Right-Stick Fallback)
// ============================================================================

export interface StickPoint {
  x: number;
  y: number;
}

export interface AnalogToneResult {
  tone: MandarinToneNumber;
  contour: number[];
  classification: MandarinToneClassification;
  gestureSymbol: '→' | '↗' | '↘↗' | '↘';
}

/**
 * Maps a right-analog-stick gesture trajectory (Standard Gamepad API: y < 0 is UP, y > 0 is DOWN)
 * to a Mandarin tone and an 8-point Chao contour (1..5) compatible with `toneContourEngine.ts`.
 * - `→`  flat horizontal      => Tone 1 (55)
 * - `↗`  rising               => Tone 2 (35)
 * - `↘↗` dip then rise        => Tone 3 (214)
 * - `↘`  falling              => Tone 4 (51)
 */
export function mapRightStickToMandarinTone(
  vectorHistory: readonly StickPoint[]
): AnalogToneResult {
  const valid = vectorHistory.filter(
    (p) => p && Number.isFinite(p.x) && Number.isFinite(p.y) && Math.hypot(p.x, p.y) >= 0.15
  );

  let tone: MandarinToneNumber = 1;

  if (valid.length >= 2) {
    // Invert Gamepad Y so UP is positive pitch
    const pitchY = valid.map((p) => -p.y);
    const startY = pitchY[0];
    const endY = pitchY[pitchY.length - 1];
    const netDelta = endY - startY;
    const interior = pitchY.length >= 3 ? pitchY.slice(1, -1) : pitchY;
    const minY = Math.min(...interior);
    const maxY = Math.max(...pitchY);
    const dipFromStart = startY - minY;
    const riseFromDip = endY - minY;

    // Dip-then-rise gesture (Tone 3: ↘↗)
    if (valid.length >= 3 && dipFromStart >= 0.25 && riseFromDip >= 0.25) {
      tone = 3;
    } else if (netDelta >= 0.32 || (maxY >= 0.45 && startY < 0.2 && endY > 0.2)) {
      // Rising gesture (Tone 2: ↗)
      tone = 2;
    } else if (netDelta <= -0.32 || (startY > 0.2 && endY < -0.2)) {
      // Falling gesture (Tone 4: ↘)
      tone = 4;
    } else {
      // Fallback: inspect average vertical direction for held tilts (↗ / ↘ / →)
      const avgY = pitchY.reduce((a, b) => a + b, 0) / pitchY.length;
      if (avgY >= 0.45) tone = 2;
      else if (avgY <= -0.45) tone = 4;
      else tone = 1;
    }
  } else if (valid.length === 1) {
    const py = -valid[0].y;
    if (py >= 0.4) tone = 2;
    else if (py <= -0.4) tone = 4;
    else tone = 1;
  }

  const contour = [...MANDARIN_TONE_TEMPLATES[tone]];
  const classification = classifyMandarinTone(contour);
  const symbolMap: Record<MandarinToneNumber, '→' | '↗' | '↘↗' | '↘'> = {
    1: '→',
    2: '↗',
    3: '↘↗',
    4: '↘',
  };

  return {
    tone,
    contour,
    classification,
    gestureSymbol: symbolMap[tone],
  };
}

// ============================================================================
// 5. MOBILE QR / SYNC CODE HANDOFF (Real-Doc Dungeon & OCR Fallback)
// ============================================================================

/**
 * Builds a clean mobile handoff URL linking a phone / Chrome Extension to the player's sync code.
 */
export function buildMobileHandoffUrl(baseUrl: string, syncCode: string): string {
  const cleanBase = String(baseUrl || 'https://lexiquest-1.onrender.com')
    .trim()
    .replace(/\/+$/, '');
  const cleanCode = String(syncCode || '')
    .trim()
    .replace(/[^A-Za-z0-9]/g, '')
    .toUpperCase()
    .slice(0, 12);
  return `${cleanBase}/?handoff=doc-dungeon&sync=${encodeURIComponent(cleanCode)}`;
}

/**
 * Generates a deterministic 21×21 QR-style boolean matrix purely in TypeScript
 * (zero external npm packages) with authentic finder patterns and timing stripes
 * so the Sync Handoff panel renders a crisp pixel QR SVG offline.
 */
export function buildSyncQrMatrix(payload: string, size = 21): boolean[][] {
  const n = Math.max(17, Math.min(29, size));
  const matrix: boolean[][] = Array.from({ length: n }, () =>
    Array<boolean>(n).fill(false)
  );
  const reserved: boolean[][] = Array.from({ length: n }, () =>
    Array<boolean>(n).fill(false)
  );

  const stampFinder = (row: number, col: number) => {
    for (let r = -1; r <= 7; r += 1) {
      for (let c = -1; c <= 7; c += 1) {
        const rr = row + r;
        const cc = col + c;
        if (rr < 0 || rr >= n || cc < 0 || cc >= n) continue;
        reserved[rr][cc] = true;
        if (r === -1 || r === 7 || c === -1 || c === 7) {
          matrix[rr][cc] = false;
        } else {
          const isBorder = r === 0 || r === 6 || c === 0 || c === 6;
          const isInner = r >= 2 && r <= 4 && c >= 2 && c <= 4;
          matrix[rr][cc] = isBorder || isInner;
        }
      }
    }
  };

  stampFinder(0, 0);
  stampFinder(0, n - 7);
  stampFinder(n - 7, 0);

  // Timing patterns
  for (let i = 8; i < n - 8; i += 1) {
    reserved[6][i] = true;
    matrix[6][i] = i % 2 === 0;
    reserved[i][6] = true;
    matrix[i][6] = i % 2 === 0;
  }

  // Deterministic hash-seeded data modules
  let seed = simpleHash(payload || 'LEXIQUEST');
  for (let r = 0; r < n; r += 1) {
    for (let c = 0; c < n; c += 1) {
      if (reserved[r][c]) continue;
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      matrix[r][c] = (seed & 1) === 1;
    }
  }

  return matrix;
}
