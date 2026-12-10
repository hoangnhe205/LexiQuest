import type {
  CustomDungeonDeck,
  CustomDungeonDifficulty,
  CustomDungeonWord,
} from '../types/game';

export const VOCAB_IMPORT_MIN_WORDS = 4;
export const VOCAB_IMPORT_MAX_WORDS = 20;

export interface CompressedImageResult {
  imageBase64: string;
  mimeType: 'image/jpeg' | 'image/png' | 'image/webp';
  width: number;
  height: number;
  approxBytes: number;
  dataUrl: string;
}

export interface VocabImportSuccess {
  ok: true;
  deck: CustomDungeonDeck;
  words: CustomDungeonWord[];
  totalLines: number;
  skippedLines: number;
  duplicateCount: number;
  truncatedCount: number;
}

export interface VocabImportFailure {
  ok: false;
  error: string;
  words: CustomDungeonWord[];
  totalLines: number;
  skippedLines: number;
  duplicateCount: number;
  truncatedCount: number;
}

export type VocabImportResult = VocabImportSuccess | VocabImportFailure;

const HEADER_COL0 = new Set([
  'word',
  'term',
  'front',
  'english',
  'vocab',
  'vocabulary',
  'expression',
  'phrase',
  'tu',
  'từ',
  'từ vựng',
  'tu vung',
]);

const HEADER_COL1 = new Set([
  'meaning',
  'meaningvi',
  'meaning_vi',
  'definition',
  'def',
  'back',
  'vietnamese',
  'translation',
  'nghia',
  'nghĩa',
  'định nghĩa',
  'dinh nghia',
  'giải thích',
]);

const FALLBACK_DISTRACTORS_VI = [
  'sự bền bỉ kiên trì',
  'khả năng thích ứng nhanh',
  'quy trình kiểm chứng',
  'chiến lược dự phòng',
  'nguyên tắc cốt lõi',
  'tín hiệu cảnh báo sớm',
  'giải pháp thay thế',
  'nguồn lực trọng yếu',
];

function stripHtmlTags(text: string): string {
  return text
    .replace(/<br\s*\/?>/gi, ' ')
    .replace(/<\/?[^>]+(>|$)/g, '')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/\s+/g, ' ')
    .trim();
}

function parseDelimitedLine(line: string, delimiter: string): string[] {
  const fields: string[] = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];

    if (inQuotes) {
      if (ch === '"') {
        if (i + 1 < line.length && line[i + 1] === '"') {
          current += '"';
          i += 1;
        } else {
          inQuotes = false;
        }
      } else {
        current += ch;
      }
      continue;
    }

    if (ch === '"' && current.trim().length === 0) {
      inQuotes = true;
      current = '';
      continue;
    }

    if (ch === delimiter) {
      fields.push(current.trim());
      current = '';
      continue;
    }

    current += ch;
  }

  fields.push(current.trim());
  return fields;
}

function hasOutsideQuotes(line: string, token: string): boolean {
  let inQuotes = false;
  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && i + 1 < line.length && line[i + 1] === '"') {
        i += 1;
        continue;
      }
      inQuotes = !inQuotes;
      continue;
    }
    if (!inQuotes && line.startsWith(token, i)) {
      return true;
    }
  }
  return false;
}

function splitByDashOutsideQuotes(line: string): string[] {
  const dashTokens = [' - ', ' – ', ' — '];
  let inQuotes = false;

  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && i + 1 < line.length && line[i + 1] === '"') {
        i += 1;
        continue;
      }
      inQuotes = !inQuotes;
      continue;
    }
    if (!inQuotes) {
      for (const token of dashTokens) {
        if (line.startsWith(token, i)) {
          const left = line.slice(0, i).trim().replace(/^"(.*)"$/, '$1');
          const right = line.slice(i + token.length).trim().replace(/^"(.*)"$/, '$1');
          return [left, right];
        }
      }
    }
  }

  return [line.trim()];
}

function splitSmartColumns(line: string): string[] {
  if (hasOutsideQuotes(line, '\t')) {
    return parseDelimitedLine(line, '\t');
  }
  if (hasOutsideQuotes(line, ';')) {
    return parseDelimitedLine(line, ';');
  }
  // Ưu tiên chuẩn CSV nếu dòng bắt đầu bằng ngoặc kép hoặc có cặp ","
  if (line.startsWith('"') && hasOutsideQuotes(line, ',')) {
    return parseDelimitedLine(line, ',');
  }
  if (
    hasOutsideQuotes(line, ' - ') ||
    hasOutsideQuotes(line, ' – ') ||
    hasOutsideQuotes(line, ' — ')
  ) {
    return splitByDashOutsideQuotes(line);
  }
  if (hasOutsideQuotes(line, ',')) {
    return parseDelimitedLine(line, ',');
  }
  return [line.trim()];
}

function isHeaderRow(col0: string, col1: string): boolean {
  const left = col0.toLowerCase().trim();
  const right = col1.toLowerCase().trim();
  return HEADER_COL0.has(left) && HEADER_COL1.has(right);
}

function isPhoneticLike(text: string): boolean {
  const trimmed = text.trim();
  return (
    (trimmed.startsWith('/') && trimmed.endsWith('/') && trimmed.length >= 3) ||
    (trimmed.startsWith('[') && trimmed.endsWith(']') && trimmed.length >= 3)
  );
}

function deterministicHash(seed: string): number {
  let hash = 2166136261;
  for (let i = 0; i < seed.length; i += 1) {
    hash ^= seed.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function buildOptionsForWord(
  meaningVi: string,
  allMeanings: string[],
  wordIndex: number,
  word: string
): { options: [string, string, string, string]; correctIndex: number } {
  const targetLower = meaningVi.toLowerCase();
  const pool = allMeanings.filter((m) => m.toLowerCase() !== targetLower);

  const distractors: string[] = [];
  const used = new Set<string>([targetLower]);

  // Lấy nhiễu từ chính danh sách vừa nhập theo bước xoay vòng đều
  const startOffset = pool.length > 0 ? (wordIndex * 3 + 1) % pool.length : 0;
  for (let step = 0; step < pool.length && distractors.length < 3; step += 1) {
    const candidate = pool[(startOffset + step) % pool.length];
    const key = candidate.toLowerCase();
    if (!used.has(key)) {
      used.add(key);
      distractors.push(candidate);
    }
  }

  // Bù kho dự phòng nếu danh sách nhập có nhiều từ trùng nghĩa tiếng Việt
  for (
    let i = 0;
    i < FALLBACK_DISTRACTORS_VI.length && distractors.length < 3;
    i += 1
  ) {
    const candidate =
      FALLBACK_DISTRACTORS_VI[(wordIndex + i) % FALLBACK_DISTRACTORS_VI.length];
    const key = candidate.toLowerCase();
    if (!used.has(key)) {
      used.add(key);
      distractors.push(candidate);
    }
  }

  const correctIndex = deterministicHash(`${word}_${wordIndex}`) % 4;
  const arranged: string[] = [];
  let dPtr = 0;
  for (let slot = 0; slot < 4; slot += 1) {
    if (slot === correctIndex) {
      arranged.push(meaningVi);
    } else {
      arranged.push(distractors[dPtr] ?? `Nghĩa dự phòng ${dPtr + 1}`);
      dPtr += 1;
    }
  }

  return {
    options: [arranged[0], arranged[1], arranged[2], arranged[3]],
    correctIndex,
  };
}

/**
 * Hàm thuần phân tích file / văn bản CSV, TSV, TXT (Quizlet / Anki) thành bộ từ vựng CustomDungeonDeck.
 * Hỗ trợ dấu phân cách: \t, , (kèm chuỗi trong ngoặc kép "..."), ; và " - ".
 */
export function parseVocabImport(
  rawText: string,
  dungeonTitle?: string,
  difficulty: CustomDungeonDifficulty = 'medium'
): VocabImportResult {
  const normalizedText = String(rawText ?? '')
    .replace(/^\uFEFF/, '')
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n');

  const rawLines = normalizedText.split('\n');
  let skippedLines = 0;
  let duplicateCount = 0;

  interface ParsedRow {
    word: string;
    meaningVi: string;
    ipa: string;
    exampleEn: string;
  }

  const rows: ParsedRow[] = [];
  const seenWords = new Set<string>();

  for (const rawLine of rawLines) {
    const trimmed = rawLine.trim();
    if (!trimmed) {
      skippedLines += 1;
      continue;
    }
    // Bỏ qua dòng metadata/comment của Anki (#separator:tab, #html:false...)
    if (trimmed.startsWith('#')) {
      skippedLines += 1;
      continue;
    }

    const cols = splitSmartColumns(trimmed).map((c) => stripHtmlTags(c));
    if (cols.length < 2) {
      skippedLines += 1;
      continue;
    }

    const word = cols[0].trim();
    const meaningVi = cols[1].trim();
    if (!word || !meaningVi) {
      skippedLines += 1;
      continue;
    }

    if (isHeaderRow(word, meaningVi)) {
      skippedLines += 1;
      continue;
    }

    const wordKey = word.toLowerCase();
    if (seenWords.has(wordKey)) {
      duplicateCount += 1;
      continue;
    }

    let ipa = '';
    let exampleEn = '';
    const col2 = cols[2]?.trim() ?? '';
    const col3 = cols[3]?.trim() ?? '';

    if (col2 && isPhoneticLike(col2)) {
      ipa = col2;
      exampleEn = col3;
    } else if (col2) {
      exampleEn = col2;
      if (col3 && isPhoneticLike(col3)) {
        ipa = col3;
      }
    }

    seenWords.add(wordKey);
    rows.push({
      word: word.slice(0, 64),
      meaningVi: meaningVi.slice(0, 120),
      ipa: ipa.slice(0, 48),
      exampleEn:
        exampleEn.slice(0, 220) ||
        `Practice using "${word}" in your daily English conversation.`,
    });
  }

  const truncatedCount = Math.max(0, rows.length - VOCAB_IMPORT_MAX_WORDS);
  const cappedRows = rows.slice(0, VOCAB_IMPORT_MAX_WORDS);
  const allMeanings = cappedRows.map((r) => r.meaningVi);

  const words: CustomDungeonWord[] = cappedRows.map((row, idx) => {
    const { options, correctIndex } = buildOptionsForWord(
      row.meaningVi,
      allMeanings,
      idx,
      row.word
    );
    return {
      word: row.word,
      ipa: row.ipa,
      phonetic: row.ipa,
      meaningVi: row.meaningVi,
      options,
      correctIndex,
      exampleEn: row.exampleEn,
      exampleVi: row.meaningVi,
    };
  });

  if (words.length < VOCAB_IMPORT_MIN_WORDS) {
    return {
      ok: false,
      error: `Cần tối thiểu ${VOCAB_IMPORT_MIN_WORDS} từ vựng hợp lệ để dựng Hầm Ngục (hiện nhận diện được ${words.length} từ). Mỗi dòng gồm: từ tiếng Anh + dấu phân cách (Tab, dấu phẩy, dấu chấm phẩy hoặc " - ") + nghĩa tiếng Việt.`,
      words,
      totalLines: rawLines.length,
      skippedLines,
      duplicateCount,
      truncatedCount,
    };
  }

  const cleanTitle =
    dungeonTitle && dungeonTitle.trim()
      ? dungeonTitle.trim().slice(0, 100)
      : `Hầm Ngục Nhập Từ (${words.length} từ)`;

  const deck: CustomDungeonDeck = {
    id: `csv_${Date.now()}_${deterministicHash(words[0].word) % 10000}`,
    mode: 'csv',
    difficulty,
    dungeonTitle: cleanTitle,
    bossName: 'Thủ Thư Lưu Trữ Cổ Ngữ',
    words,
    createdAt: Date.now(),
  };

  return {
    ok: true,
    deck,
    words,
    totalLines: rawLines.length,
    skippedLines,
    duplicateCount,
    truncatedCount,
  };
}

/**
 * Nén ảnh chụp sách/tài liệu bằng HTML5 <canvas> trước khi gửi lên Gemini Vision OCR.
 */
export async function compressImageToBase64(
  file: File,
  maxWidth = 1280,
  quality = 0.8
): Promise<CompressedImageResult> {
  if (typeof document === 'undefined' || typeof Image === 'undefined') {
    throw new Error('Trình duyệt không hỗ trợ nén ảnh bằng Canvas.');
  }

  const safeMaxWidth = Math.max(320, Math.min(2400, Math.round(maxWidth)));
  const safeQuality = Math.max(0.3, Math.min(0.95, quality));

  const sourceDataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('Không thể đọc tệp hình ảnh.'));
      }
    };
    reader.onerror = () => reject(new Error('Lỗi đọc tệp hình ảnh từ thiết bị.'));
    reader.readAsDataURL(file);
  });

  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error('Tệp chọn vào không phải hình ảnh hợp lệ.'));
    image.src = sourceDataUrl;
  });

  const srcWidth = img.naturalWidth || img.width || safeMaxWidth;
  const srcHeight = img.naturalHeight || img.height || safeMaxWidth;
  const scale = srcWidth > safeMaxWidth ? safeMaxWidth / srcWidth : 1;
  const targetWidth = Math.max(1, Math.round(srcWidth * scale));
  const targetHeight = Math.max(1, Math.round(srcHeight * scale));

  const canvas = document.createElement('canvas');
  canvas.width = targetWidth;
  canvas.height = targetHeight;

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Không thể khởi tạo ngữ cảnh vẽ Canvas 2D để nén ảnh.');
  }

  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, targetWidth, targetHeight);
  ctx.drawImage(img, 0, 0, targetWidth, targetHeight);

  const mimeType: 'image/jpeg' | 'image/png' | 'image/webp' =
    file.type === 'image/webp' ? 'image/webp' : 'image/jpeg';

  const dataUrl = canvas.toDataURL(mimeType, safeQuality);
  const commaIdx = dataUrl.indexOf(',');
  const imageBase64 = commaIdx >= 0 ? dataUrl.slice(commaIdx + 1) : dataUrl;

  return {
    imageBase64,
    mimeType,
    width: targetWidth,
    height: targetHeight,
    approxBytes: Math.round((imageBase64.length * 3) / 4),
    dataUrl,
  };
}
