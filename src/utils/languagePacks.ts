import type {
  EncounterNode,
  ListeningChallenge,
  ReadingChallenge,
  SpriteType,
  UiLanguage,
} from '../types/game';
import type {
  LanguagePackData,
  LanguagePackItem,
  LanguagePackManifest,
  LanguagePackProgress,
  LanguagePackSkillType,
  ScriptSystem,
  SpeechLocale,
  TargetLanguageCode,
} from '../types/languagePack';

export const CUSTOM_PACKS_STORAGE_KEY = 'lexiquest_custom_packs_v1';
export const PACK_PROGRESS_STORAGE_KEY = 'lexiquest_pack_progress_v1';
export const ACTIVE_PACK_STORAGE_KEY = 'lexiquest_active_pack_v1';
export const SHOW_READING_HINT_STORAGE_KEY = 'lexiquest_show_reading_hint_v1';
export const MAX_CUSTOM_PACK_BYTES = 512 * 1024; // 512 KB

const RESERVED_BUILTIN_IDS = new Set(['en-cefr', 'ja-jlpt', 'zh-hsk']);
const VALID_TARGET_LANGS = new Set<TargetLanguageCode>(['en', 'ja', 'zh', 'custom']);
const VALID_SPEECH_LOCALES = new Set<SpeechLocale>(['en-US', 'ja-JP', 'zh-CN']);
const VALID_SCRIPT_SYSTEMS = new Set<ScriptSystem>([
  'latin',
  'kana-kanji',
  'hanzi-pinyin',
]);
const VALID_SKILL_TYPES = new Set<LanguagePackSkillType>([
  'vocab',
  'grammar',
  'reading',
  'listening',
]);

export const BUILTIN_LANGUAGE_PACK_MANIFESTS: readonly LanguagePackManifest[] = [
  {
    id: 'en-cefr',
    targetLang: 'en',
    speechLocale: 'en-US',
    scriptSystem: 'latin',
    nameVi: 'Tiếng Anh (108 Ải Chiến Dịch)',
    nameEn: 'English (108 Campaign Stages)',
    nativeName: 'English',
    badge: 'EN',
    levels: ['A1', 'A2', 'B1', 'B2'],
    descriptionVi:
      'Chiến dịch cốt truyện gốc 3 chương · 108 ải rèn luyện đủ 4 kỹ năng Nghe – Nói – Đọc – Viết cùng AI & Gacha.',
    descriptionEn:
      'Original 3-chapter, 108-stage campaign training Listening, Speaking, Reading, and Writing with AI & Gacha.',
    isBuiltIn: true,
    itemCount: 108,
  },
  {
    id: 'ja-jlpt',
    targetLang: 'ja',
    speechLocale: 'ja-JP',
    scriptSystem: 'kana-kanji',
    nameVi: 'Tiếng Nhật (JLPT N5–N3)',
    nameEn: 'Japanese (JLPT N5–N3)',
    nativeName: '日本語',
    badge: 'JA',
    levels: ['N5', 'N4', 'N3'],
    descriptionVi:
      '60 câu chuẩn JLPT N5–N3: Kanji cốt lõi, trợ từ (は/が/に/で/を/へ), đọc hiểu & nghe hiểu kèm Kana + Romaji.',
    descriptionEn:
      '60 JLPT N5–N3 questions: core Kanji, particles (は/が/に/で/を/へ), reading & listening with Kana + Romaji.',
    isBuiltIn: true,
    itemCount: 60,
  },
  {
    id: 'zh-hsk',
    targetLang: 'zh',
    speechLocale: 'zh-CN',
    scriptSystem: 'hanzi-pinyin',
    nameVi: 'Tiếng Trung (HSK 1–3)',
    nameEn: 'Chinese (HSK 1–3)',
    nativeName: '中文 (普通话)',
    badge: 'ZH',
    levels: ['HSK 1', 'HSK 2', 'HSK 3'],
    descriptionVi:
      '60 câu chuẩn HSK 1–3: Hán tự giản thể, Pinyin chuẩn thanh điệu, ngữ pháp (把/被/了/过/的-得-地), đọc & nghe.',
    descriptionEn:
      '60 HSK 1–3 questions: Simplified Hanzi, toned Pinyin, key grammar (把/被/了/过/的-得-地), reading & listening.',
    isBuiltIn: true,
    itemCount: 60,
  },
];

function getStorage(): Storage | null {
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      return null;
    }
    return window.localStorage;
  } catch {
    return null;
  }
}

/**
 * Resolves a BCP-47 speech locale ('en-US' | 'ja-JP' | 'zh-CN') from a target language code or pack ID.
 */
export function resolveSpeechLocale(
  targetLangOrPackId?: string | null
): SpeechLocale {
  const normalized = String(targetLangOrPackId ?? '').trim().toLowerCase();
  if (!normalized) return 'en-US';
  if (
    normalized === 'ja' ||
    normalized === 'ja-jp' ||
    normalized === 'ja-jlpt' ||
    normalized.startsWith('ja-') ||
    normalized.startsWith('ja_')
  ) {
    return 'ja-JP';
  }
  if (
    normalized === 'zh' ||
    normalized === 'zh-cn' ||
    normalized === 'zh-hsk' ||
    normalized.startsWith('zh-') ||
    normalized.startsWith('zh_')
  ) {
    return 'zh-CN';
  }
  return 'en-US';
}

export function loadCustomLanguagePacks(): LanguagePackData[] {
  const storage = getStorage();
  if (!storage) return [];
  try {
    const raw = storage.getItem(CUSTOM_PACKS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const valid: LanguagePackData[] = [];
    for (const entry of parsed) {
      const check = validateCustomLanguagePack(entry);
      if (check.ok) {
        valid.push(check.pack);
      }
    }
    return valid;
  } catch {
    return [];
  }
}

export function saveCustomLanguagePack(
  pack: LanguagePackData
): LanguagePackData[] {
  const existing = loadCustomLanguagePacks().filter((p) => p.id !== pack.id);
  const next = [{ ...pack, isBuiltIn: false, itemCount: pack.items.length }, ...existing];
  const storage = getStorage();
  if (storage) {
    try {
      storage.setItem(CUSTOM_PACKS_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage quota errors cleanly
    }
  }
  return next;
}

export function deleteCustomLanguagePack(packId: string): LanguagePackData[] {
  const next = loadCustomLanguagePacks().filter((p) => p.id !== packId);
  const storage = getStorage();
  if (storage) {
    try {
      storage.setItem(CUSTOM_PACKS_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore
    }
  }
  if (getActiveLanguagePackId() === packId) {
    setActiveLanguagePackId('en-cefr');
  }
  return next;
}

export function toPackManifest(pack: LanguagePackData): LanguagePackManifest {
  return {
    id: pack.id,
    targetLang: pack.targetLang,
    speechLocale: pack.speechLocale,
    scriptSystem: pack.scriptSystem,
    nameVi: pack.nameVi,
    nameEn: pack.nameEn,
    nativeName: pack.nativeName,
    badge: pack.badge,
    levels: [...pack.levels],
    descriptionVi: pack.descriptionVi,
    descriptionEn: pack.descriptionEn,
    isBuiltIn: pack.isBuiltIn,
    itemCount: pack.items.length,
  };
}

export function listAllLanguagePackManifests(): LanguagePackManifest[] {
  const customManifests = loadCustomLanguagePacks().map(toPackManifest);
  return [...BUILTIN_LANGUAGE_PACK_MANIFESTS, ...customManifests];
}

export function getActiveLanguagePackId(): string {
  const storage = getStorage();
  if (!storage) return 'en-cefr';
  try {
    const val = storage.getItem(ACTIVE_PACK_STORAGE_KEY)?.trim();
    return val || 'en-cefr';
  } catch {
    return 'en-cefr';
  }
}

export function setActiveLanguagePackId(packId: string): void {
  const storage = getStorage();
  if (!storage) return;
  try {
    storage.setItem(ACTIVE_PACK_STORAGE_KEY, packId.trim() || 'en-cefr');
  } catch {
    // Ignore
  }
}

export function getShowReadingHintPreference(): boolean {
  const storage = getStorage();
  if (!storage) return true;
  try {
    const raw = storage.getItem(SHOW_READING_HINT_STORAGE_KEY);
    if (raw === '0' || raw === 'false') return false;
    return true;
  } catch {
    return true;
  }
}

export function setShowReadingHintPreference(show: boolean): void {
  const storage = getStorage();
  if (!storage) return;
  try {
    storage.setItem(SHOW_READING_HINT_STORAGE_KEY, show ? '1' : '0');
  } catch {
    // Ignore
  }
}

/**
 * Dynamically lazy-loads built-in packs (`ja-jlpt`, `zh-hsk`) as separate Vite chunks,
 * or resolves custom packs from `lexiquest_custom_packs_v1`.
 */
export async function loadLanguagePackById(
  packId: string
): Promise<LanguagePackData | null> {
  const cleanId = String(packId ?? '').trim();
  if (cleanId === 'ja-jlpt') {
    const mod = await import('../data/packs/jaJlptPack');
    return mod.JA_JLPT_PACK;
  }
  if (cleanId === 'zh-hsk') {
    const mod = await import('../data/packs/zhHskPack');
    return mod.ZH_HSK_PACK;
  }
  if (cleanId === 'en-cefr') {
    const manifest = BUILTIN_LANGUAGE_PACK_MANIFESTS[0];
    return { ...manifest, items: [] };
  }
  const customPacks = loadCustomLanguagePacks();
  return customPacks.find((p) => p.id === cleanId) ?? null;
}

function createMulberry32(seed: number): () => number {
  let state = (Math.floor(seed) || 1) >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffleWithRng<T>(items: readonly T[], rng: () => number): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export interface SelectPackQuestionsOptions {
  levelTag?: string;
  count?: number;
  excludeIds?: string[];
  seed?: number;
}

/**
 * Selects battle questions from a LanguagePack with safe shuffling,
 * optional level filtering, exclusion of recently seen IDs, and balanced skill distribution.
 */
export function selectPackBattleQuestions(
  pack: LanguagePackData,
  options: SelectPackQuestionsOptions = {}
): LanguagePackItem[] {
  const requestedCount = Math.max(1, Math.min(30, Math.floor(options.count ?? 8)));
  const rng =
    typeof options.seed === 'number' && Number.isFinite(options.seed)
      ? createMulberry32(options.seed)
      : Math.random;

  const levelFilter = options.levelTag?.trim();
  const levelPool =
    levelFilter && levelFilter.toLowerCase() !== 'all'
      ? pack.items.filter(
          (item) => item.levelTag.toLowerCase() === levelFilter.toLowerCase()
        )
      : [...pack.items];

  const sourcePool = levelPool.length > 0 ? levelPool : [...pack.items];
  const excludedSet = new Set(
    (options.excludeIds ?? []).map((id) => String(id).trim()).filter(Boolean)
  );

  const primaryPool = sourcePool.filter((item) => !excludedSet.has(item.id));
  const fallbackPool = sourcePool.filter((item) => excludedSet.has(item.id));

  const pickBalanced = (pool: LanguagePackItem[], targetCount: number): LanguagePackItem[] => {
    const buckets: Record<LanguagePackSkillType, LanguagePackItem[]> = {
      vocab: [],
      grammar: [],
      reading: [],
      listening: [],
    };
    for (const item of pool) {
      if (buckets[item.skillType]) {
        buckets[item.skillType].push(item);
      } else {
        buckets.vocab.push(item);
      }
    }

    const order: LanguagePackSkillType[] = ['vocab', 'grammar', 'reading', 'listening'];
    for (const key of order) {
      buckets[key] = shuffleWithRng(buckets[key], rng);
    }

    const picked: LanguagePackItem[] = [];
    const seen = new Set<string>();
    let round = 0;

    while (picked.length < targetCount) {
      let addedThisRound = false;
      for (const key of order) {
        if (picked.length >= targetCount) break;
        const candidate = buckets[key][round];
        if (candidate && !seen.has(candidate.id)) {
          seen.add(candidate.id);
          picked.push(candidate);
          addedThisRound = true;
        }
      }
      if (!addedThisRound) break;
      round += 1;
    }

    return picked;
  };

  const selected = pickBalanced(primaryPool, requestedCount);
  if (selected.length < requestedCount && fallbackPool.length > 0) {
    const selectedIds = new Set(selected.map((i) => i.id));
    const remainingFallback = fallbackPool.filter((i) => !selectedIds.has(i.id));
    const extra = pickBalanced(remainingFallback, requestedCount - selected.length);
    selected.push(...extra);
  }

  return shuffleWithRng(selected, rng);
}

function getUtf8ByteLength(text: string): number {
  if (typeof TextEncoder !== 'undefined') {
    return new TextEncoder().encode(text).length;
  }
  return text.length * 2;
}

export type ValidateCustomPackResult =
  | { ok: true; pack: LanguagePackData }
  | { ok: false; errors: string[] };

/**
 * Strictly validates a custom LanguagePack JSON string or object:
 * - Payload <= 512 KB
 * - 4..300 items
 * - Each item has 4 non-empty options, integer correctIndex in 0..3, unique id
 * - Disallows overwriting built-in pack IDs (`en-cefr`, `ja-jlpt`, `zh-hsk`)
 */
export function validateCustomLanguagePack(
  rawInput: unknown
): ValidateCustomPackResult {
  const errors: string[] = [];
  let serialized = '';
  let parsed: unknown = rawInput;

  if (typeof rawInput === 'string') {
    serialized = rawInput;
    if (getUtf8ByteLength(serialized) > MAX_CUSTOM_PACK_BYTES) {
      return {
        ok: false,
        errors: [
          `Dung lượng gói vượt quá giới hạn tối đa ${MAX_CUSTOM_PACK_BYTES / 1024} KB.`,
        ],
      };
    }
    try {
      parsed = JSON.parse(rawInput);
    } catch {
      return {
        ok: false,
        errors: ['File JSON không hợp lệ (lỗi cú pháp khi phân tích JSON).'],
      };
    }
  } else {
    try {
      serialized = JSON.stringify(rawInput ?? null);
    } catch {
      return {
        ok: false,
        errors: ['Không thể tuần tự hóa dữ liệu gói ngôn ngữ.'],
      };
    }
    if (getUtf8ByteLength(serialized) > MAX_CUSTOM_PACK_BYTES) {
      return {
        ok: false,
        errors: [
          `Dung lượng gói vượt quá giới hạn tối đa ${MAX_CUSTOM_PACK_BYTES / 1024} KB.`,
        ],
      };
    }
  }

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return {
      ok: false,
      errors: ['Gói ngôn ngữ phải là một đối tượng JSON (JSON object).'],
    };
  }

  const obj = parsed as Record<string, unknown>;
  const id = typeof obj.id === 'string' ? obj.id.trim() : '';
  if (!id || id.length < 2 || id.length > 64) {
    errors.push('Trường "id" bắt buộc và phải dài từ 2 đến 64 ký tự.');
  } else if (RESERVED_BUILTIN_IDS.has(id.toLowerCase())) {
    errors.push(`Mã gói "${id}" trùng với gói mặc định của hệ thống. Hãy chọn id khác.`);
  }

  const targetLang =
    typeof obj.targetLang === 'string'
      ? (obj.targetLang.trim() as TargetLanguageCode)
      : undefined;
  if (!targetLang || !VALID_TARGET_LANGS.has(targetLang)) {
    errors.push(
      'Trường "targetLang" phải là một trong: "en", "ja", "zh", "custom".'
    );
  }

  const speechLocale =
    typeof obj.speechLocale === 'string'
      ? (obj.speechLocale.trim() as SpeechLocale)
      : undefined;
  if (!speechLocale || !VALID_SPEECH_LOCALES.has(speechLocale)) {
    errors.push(
      'Trường "speechLocale" phải là một trong: "en-US", "ja-JP", "zh-CN".'
    );
  }

  const scriptSystem =
    typeof obj.scriptSystem === 'string'
      ? (obj.scriptSystem.trim() as ScriptSystem)
      : undefined;
  if (!scriptSystem || !VALID_SCRIPT_SYSTEMS.has(scriptSystem)) {
    errors.push(
      'Trường "scriptSystem" phải là một trong: "latin", "kana-kanji", "hanzi-pinyin".'
    );
  }

  const nameVi = typeof obj.nameVi === 'string' ? obj.nameVi.trim() : '';
  const nameEn = typeof obj.nameEn === 'string' ? obj.nameEn.trim() : '';
  if (!nameVi) errors.push('Thiếu tên tiếng Việt ("nameVi").');
  if (!nameEn) errors.push('Thiếu tên tiếng Anh ("nameEn").');

  const rawItems = obj.items;
  if (!Array.isArray(rawItems)) {
    errors.push('Trường "items" phải là một mảng câu hỏi.');
  } else {
    if (rawItems.length < 4) {
      errors.push('Gói tùy chỉnh phải có tối thiểu 4 câu hỏi trong "items".');
    }
    if (rawItems.length > 300) {
      errors.push('Gói tùy chỉnh chỉ cho phép tối đa 300 câu hỏi trong "items".');
    }
  }

  const normalizedItems: LanguagePackItem[] = [];
  const seenItemIds = new Set<string>();
  const levelSet = new Set<string>();

  if (Array.isArray(rawItems)) {
    rawItems.forEach((rawItem, idx) => {
      const label = `items[${idx}]`;
      if (!rawItem || typeof rawItem !== 'object' || Array.isArray(rawItem)) {
        errors.push(`${label}: phải là object.`);
        return;
      }
      const item = rawItem as Record<string, unknown>;
      const itemId = typeof item.id === 'string' ? item.id.trim() : '';
      if (!itemId) {
        errors.push(`${label}.id: không được để trống.`);
      } else if (seenItemIds.has(itemId)) {
        errors.push(`${label}.id: bị trùng "${itemId}".`);
      } else {
        seenItemIds.add(itemId);
      }

      const levelTag =
        typeof item.levelTag === 'string' ? item.levelTag.trim() : '';
      if (!levelTag) {
        errors.push(`${label}.levelTag: không được để trống.`);
      } else {
        levelSet.add(levelTag);
      }

      const skillType =
        typeof item.skillType === 'string'
          ? (item.skillType.trim() as LanguagePackSkillType)
          : undefined;
      if (!skillType || !VALID_SKILL_TYPES.has(skillType)) {
        errors.push(
          `${label}.skillType: phải là "vocab", "grammar", "reading" hoặc "listening".`
        );
      }

      const prompt = typeof item.prompt === 'string' ? item.prompt.trim() : '';
      if (!prompt) errors.push(`${label}.prompt: không được để trống.`);

      const nativeText =
        typeof item.nativeText === 'string' ? item.nativeText.trim() : '';
      if (!nativeText) errors.push(`${label}.nativeText: không được để trống.`);

      const meaningVi =
        typeof item.meaningVi === 'string' ? item.meaningVi.trim() : '';
      if (!meaningVi) errors.push(`${label}.meaningVi: không được để trống.`);

      const meaningEn =
        typeof item.meaningEn === 'string' ? item.meaningEn.trim() : '';
      if (!meaningEn) errors.push(`${label}.meaningEn: không được để trống.`);

      const optionsRaw = item.options;
      let cleanOptions: string[] = [];
      if (!Array.isArray(optionsRaw) || optionsRaw.length !== 4) {
        errors.push(`${label}.options: phải có đúng 4 phương án trả lời.`);
      } else {
        cleanOptions = optionsRaw.map((opt) =>
          typeof opt === 'string' ? opt.trim() : ''
        );
        if (cleanOptions.some((opt) => !opt)) {
          errors.push(`${label}.options: không được chứa phương án rỗng.`);
        }
      }

      const correctIndex = item.correctIndex;
      if (
        typeof correctIndex !== 'number' ||
        !Number.isInteger(correctIndex) ||
        correctIndex < 0 ||
        correctIndex > 3
      ) {
        errors.push(
          `${label}.correctIndex: phải là số nguyên trong khoảng 0..3.`
        );
      }

      if (
        itemId &&
        levelTag &&
        skillType &&
        VALID_SKILL_TYPES.has(skillType) &&
        prompt &&
        nativeText &&
        meaningVi &&
        meaningEn &&
        cleanOptions.length === 4 &&
        cleanOptions.every(Boolean) &&
        typeof correctIndex === 'number' &&
        Number.isInteger(correctIndex) &&
        correctIndex >= 0 &&
        correctIndex <= 3
      ) {
        normalizedItems.push({
          id: itemId,
          levelTag,
          skillType,
          prompt,
          nativeText,
          readingHint:
            typeof item.readingHint === 'string' && item.readingHint.trim()
              ? item.readingHint.trim()
              : undefined,
          meaningVi,
          meaningEn,
          options: cleanOptions,
          correctIndex,
          exampleNative:
            typeof item.exampleNative === 'string' && item.exampleNative.trim()
              ? item.exampleNative.trim()
              : undefined,
          exampleReading:
            typeof item.exampleReading === 'string' && item.exampleReading.trim()
              ? item.exampleReading.trim()
              : undefined,
          exampleTranslationVi:
            typeof item.exampleTranslationVi === 'string' &&
            item.exampleTranslationVi.trim()
              ? item.exampleTranslationVi.trim()
              : undefined,
          exampleTranslationEn:
            typeof item.exampleTranslationEn === 'string' &&
            item.exampleTranslationEn.trim()
              ? item.exampleTranslationEn.trim()
              : undefined,
          audioText:
            typeof item.audioText === 'string' && item.audioText.trim()
              ? item.audioText.trim()
              : undefined,
        });
      }
    });
  }

  if (errors.length > 0) {
    return { ok: false, errors: errors.slice(0, 12) };
  }

  const rawLevels = Array.isArray(obj.levels)
    ? obj.levels
        .map((l) => (typeof l === 'string' ? l.trim() : ''))
        .filter(Boolean)
    : [];
  const levels = rawLevels.length > 0 ? Array.from(new Set(rawLevels)) : Array.from(levelSet);

  const pack: LanguagePackData = {
    id,
    targetLang: targetLang!,
    speechLocale: speechLocale!,
    scriptSystem: scriptSystem!,
    nameVi,
    nameEn,
    nativeName:
      typeof obj.nativeName === 'string' && obj.nativeName.trim()
        ? obj.nativeName.trim()
        : nameVi,
    badge:
      typeof obj.badge === 'string' && obj.badge.trim()
        ? obj.badge.trim().slice(0, 6).toUpperCase()
        : targetLang!.toUpperCase(),
    levels,
    descriptionVi:
      typeof obj.descriptionVi === 'string' && obj.descriptionVi.trim()
        ? obj.descriptionVi.trim()
        : `Gói ngôn ngữ tùy chỉnh (${normalizedItems.length} câu hỏi).`,
    descriptionEn:
      typeof obj.descriptionEn === 'string' && obj.descriptionEn.trim()
        ? obj.descriptionEn.trim()
        : `Custom language pack (${normalizedItems.length} items).`,
    isBuiltIn: false,
    itemCount: normalizedItems.length,
    items: normalizedItems,
  };

  return { ok: true, pack };
}

/**
 * Generates a valid sample custom JSON pack template users can download and customize.
 */
export function buildSampleCustomPackTemplate(): LanguagePackData {
  return {
    id: 'my-custom-ja-pack',
    targetLang: 'ja',
    speechLocale: 'ja-JP',
    scriptSystem: 'kana-kanji',
    nameVi: 'Gói Tự Tạo: Du Lịch Nhật Bản',
    nameEn: 'Custom Pack: Japan Travel Essentials',
    nativeName: '旅行の日本語',
    badge: 'CUST',
    levels: ['Basic', 'Intermediate'],
    descriptionVi:
      'Mẫu JSON chuẩn gồm 6 câu hỏi để bạn tự biên soạn gói từ vựng/ngữ pháp riêng và nạp vào LexiQuest.',
    descriptionEn:
      'Sample 6-item JSON template you can edit and import into LexiQuest.',
    isBuiltIn: false,
    itemCount: 6,
    items: [
      {
        id: 'custom-01',
        levelTag: 'Basic',
        skillType: 'vocab',
        prompt: 'Chọn nghĩa đúng của từ sau:',
        nativeText: '切符',
        readingHint: 'きっぷ (kippu)',
        meaningVi: 'vé (tàu/xe)',
        meaningEn: 'ticket',
        options: ['vé (tàu/xe)', 'hành lý', 'bản đồ', 'hộ chiếu'],
        correctIndex: 0,
        exampleNative: '駅で切符を買います。',
        exampleReading: 'えきで きっぷを かいます (eki de kippu o kaimasu)',
        exampleTranslationVi: 'Tôi mua vé ở nhà ga.',
        exampleTranslationEn: 'I buy a ticket at the station.',
        audioText: '切符。駅で切符を買います。',
      },
      {
        id: 'custom-02',
        levelTag: 'Basic',
        skillType: 'grammar',
        prompt: 'Chọn trợ từ thích hợp:',
        nativeText: 'ホテル（　）チェックインします。',
        readingHint: 'ほてる （　） ちぇっくいん します (hoteru __ chekkuin shimasu)',
        meaningVi: 'Làm thủ tục nhận phòng tại khách sạn.',
        meaningEn: 'Check in at the hotel.',
        options: ['を', 'で', 'が', 'へ'],
        correctIndex: 1,
        exampleNative: 'ホテルでチェックインします。',
        exampleReading: 'ほてるで ちぇっくいん します (hoteru de chekkuin shimasu)',
        exampleTranslationVi: 'Tôi nhận phòng tại khách sạn.',
        exampleTranslationEn: 'I check in at the hotel.',
        audioText: 'ホテルでチェックインします。',
      },
      {
        id: 'custom-03',
        levelTag: 'Basic',
        skillType: 'reading',
        prompt: 'Đọc câu ngắn sau và chọn nghĩa đúng:',
        nativeText: 'お会計をお願いします。',
        readingHint: 'おかいけいを おねがいします (okaikei o onegaishimasu)',
        meaningVi: 'Cho tôi tính tiền nhé.',
        meaningEn: 'Check, please.',
        options: [
          'Cho tôi gọi thêm nước',
          'Quán mở cửa mấy giờ?',
          'Cho tôi tính tiền nhé',
          'Nhà vệ sinh ở đâu?',
        ],
        correctIndex: 2,
        exampleNative: 'すみません、お会計をお願いします。',
        exampleReading: 'すみません、おかいけいを おねがいします (sumimasen, okaikei o onegaishimasu)',
        exampleTranslationVi: 'Xin lỗi, cho tôi thanh toán ạ.',
        exampleTranslationEn: 'Excuse me, could I get the bill please?',
        audioText: 'お会計をお願いします。',
      },
      {
        id: 'custom-04',
        levelTag: 'Intermediate',
        skillType: 'listening',
        prompt: 'Nghe câu hỏi tại sân bay và chọn nghĩa đúng:',
        nativeText: '搭乗口は何番ですか。',
        readingHint: 'とうじょうぐちは なんばんですか (tōjōguchi wa nanban desu ka)',
        meaningVi: 'Cổng lên máy bay số mấy vậy?',
        meaningEn: 'What number is the boarding gate?',
        options: [
          'Chuyến bay mấy giờ khởi hành?',
          'Vali nặng bao nhiêu ký?',
          'Quầy đổi tiền ở tầng nào?',
          'Cổng lên máy bay số mấy?',
        ],
        correctIndex: 3,
        exampleNative: '搭乗口は五番です。',
        exampleReading: 'とうじょうぐちは ごばんです (tōjōguchi wa goban desu)',
        exampleTranslationVi: 'Cổng lên máy bay là số 5.',
        exampleTranslationEn: 'The boarding gate is number 5.',
        audioText: '搭乗口は何番ですか。',
      },
      {
        id: 'custom-05',
        levelTag: 'Intermediate',
        skillType: 'vocab',
        prompt: 'Chọn nghĩa đúng của từ sau:',
        nativeText: '予約',
        readingHint: 'よやく (yoyaku)',
        meaningVi: 'đặt trước (phòng/bàn)',
        meaningEn: 'reservation / booking',
        options: ['đặt trước', 'hủy bỏ', 'hoàn tiền', 'kiểm tra'],
        correctIndex: 0,
        exampleNative: 'レストランを予約しました。',
        exampleReading: 'れすとらんを よやく しました (resutoran o yoyaku shimashita)',
        exampleTranslationVi: 'Tôi đã đặt bàn nhà hàng trước rồi.',
        exampleTranslationEn: 'I made a reservation at the restaurant.',
        audioText: '予約。レストランを予約しました。',
      },
      {
        id: 'custom-06',
        levelTag: 'Intermediate',
        skillType: 'reading',
        prompt: 'Theo biển báo, bạn cần làm gì?',
        nativeText: 'ここでは靴を脱いでください。',
        readingHint: 'ここでは くつを ぬいで ください (koko de wa kutsu o nuide kudasai)',
        meaningVi: 'Vui lòng cởi giày ở đây.',
        meaningEn: 'Please take off your shoes here.',
        options: [
          'Vui lòng đội mũ bảo hiểm',
          'Vui lòng cởi giày ở đây',
          'Không được chụp ảnh',
          'Giữ trật tự trong phòng',
        ],
        correctIndex: 1,
        exampleNative: '家に入るときは靴を脱ぎます。',
        exampleReading: 'いえに はいるときは くつを ぬぎます (ie ni hairu toki wa kutsu o nugimasu)',
        exampleTranslationVi: 'Khi vào nhà thì cởi giày ra.',
        exampleTranslationEn: 'Take off your shoes when entering the house.',
        audioText: 'ここでは靴を脱いでください。',
      },
    ],
  };
}

function emptyProgress(packId: string): LanguagePackProgress {
  return {
    packId,
    battlesCompleted: 0,
    battlesWon: 0,
    masteredItemIds: [],
    seenItemIds: [],
    totalCorrect: 0,
    totalAnswered: 0,
    lastPlayedAt: 0,
  };
}

export function loadAllPackProgress(): Record<string, LanguagePackProgress> {
  const storage = getStorage();
  if (!storage) return {};
  try {
    const raw = storage.getItem(PACK_PROGRESS_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return {};
    }
    return parsed as Record<string, LanguagePackProgress>;
  } catch {
    return {};
  }
}

export function loadPackProgress(packId: string): LanguagePackProgress {
  const all = loadAllPackProgress();
  const entry = all[packId];
  if (!entry || typeof entry !== 'object') {
    return emptyProgress(packId);
  }
  return {
    packId,
    battlesCompleted: Math.max(0, Number(entry.battlesCompleted) || 0),
    battlesWon: Math.max(0, Number(entry.battlesWon) || 0),
    masteredItemIds: Array.isArray(entry.masteredItemIds)
      ? Array.from(new Set(entry.masteredItemIds.filter((x) => typeof x === 'string')))
      : [],
    seenItemIds: Array.isArray(entry.seenItemIds)
      ? Array.from(new Set(entry.seenItemIds.filter((x) => typeof x === 'string')))
      : [],
    totalCorrect: Math.max(0, Number(entry.totalCorrect) || 0),
    totalAnswered: Math.max(0, Number(entry.totalAnswered) || 0),
    lastPlayedAt: Math.max(0, Number(entry.lastPlayedAt) || 0),
  };
}

/**
 * Updates mastery progress for a specific LanguagePack in `lexiquest_pack_progress_v1`
 * (completely isolated from `lexiquest_save_v2`).
 */
export function savePackProgress(
  packId: string,
  update: {
    won: boolean;
    answeredItemIds: string[];
    correctItemIds: string[];
  }
): LanguagePackProgress {
  const all = loadAllPackProgress();
  const current = loadPackProgress(packId);
  const seenSet = new Set([...current.seenItemIds, ...update.answeredItemIds]);
  const masteredSet = new Set([
    ...current.masteredItemIds,
    ...update.correctItemIds,
  ]);

  const updated: LanguagePackProgress = {
    packId,
    battlesCompleted: current.battlesCompleted + 1,
    battlesWon: current.battlesWon + (update.won ? 1 : 0),
    masteredItemIds: Array.from(masteredSet),
    seenItemIds: Array.from(seenSet),
    totalCorrect: current.totalCorrect + update.correctItemIds.length,
    totalAnswered: current.totalAnswered + update.answeredItemIds.length,
    lastPlayedAt: Date.now(),
  };

  all[packId] = updated;
  const storage = getStorage();
  if (storage) {
    try {
      storage.setItem(PACK_PROGRESS_STORAGE_KEY, JSON.stringify(all));
    } catch {
      // Ignore storage quota errors
    }
  }
  return updated;
}

export interface BuildPackEncounterOptions {
  levelTag?: string;
  count?: number;
  uiLanguage?: UiLanguage;
  showReadingHintDefault?: boolean;
  excludeIds?: string[];
  seed?: number;
}

/**
 * Converts a LanguagePackData + selected level into a playable BattleArena Boss EncounterNode.
 */
export function buildLanguagePackEncounter(
  pack: LanguagePackData,
  options: BuildPackEncounterOptions = {}
): EncounterNode {
  const uiLanguage: UiLanguage = options.uiLanguage === 'en' ? 'en' : 'vi';
  const levelTag =
    options.levelTag && options.levelTag.trim().toLowerCase() !== 'all'
      ? options.levelTag.trim()
      : 'all';
  const count = Math.max(4, Math.min(12, Math.floor(options.count ?? 8)));
  const selected = selectPackBattleQuestions(pack, {
    levelTag,
    count,
    excludeIds: options.excludeIds,
    seed: options.seed,
  });

  const ts = Date.now();
  const speechLocale = pack.speechLocale || resolveSpeechLocale(pack.targetLang);

  const challenges = selected.map((item, idx): ReadingChallenge | ListeningChallenge => {
    const meaning = uiLanguage === 'en' ? item.meaningEn : item.meaningVi;
    const exampleTrans =
      uiLanguage === 'en'
        ? item.exampleTranslationEn || item.exampleTranslationVi
        : item.exampleTranslationVi || item.exampleTranslationEn;
    const explanation = [
      `${item.nativeText}${item.readingHint ? ` (${item.readingHint})` : ''}: ${meaning}.`,
      item.exampleNative
        ? `${uiLanguage === 'en' ? 'Example' : 'Ví dụ'}: ${item.exampleNative}${exampleTrans ? ` — ${exampleTrans}` : ''}`
        : '',
    ]
      .filter(Boolean)
      .join(' ');

    const base = {
      id: `lp-${pack.id}-${item.id}-${ts}-${idx}`,
      tier: idx >= Math.floor(selected.length / 2) ? ('heavy' as const) : ('normal' as const),
      focusWord: item.nativeText,
      focusPhonetic: item.readingHint,
      focusMeaningVi: meaning,
      focusDefinitionEn: item.meaningEn,
      exampleEn: item.exampleNative || item.nativeText,
      nativeText: item.nativeText,
      readingHint: item.readingHint,
      audioText: item.audioText || item.nativeText,
      speechLocale,
      packItemId: item.id,
      levelTag: item.levelTag,
      packSkillType: item.skillType,
      exampleReading: item.exampleReading,
      exampleTranslation: exampleTrans,
    };

    if (item.skillType === 'listening') {
      const listening: ListeningChallenge = {
        ...base,
        skill: 'listening',
        audioText: item.audioText || item.nativeText,
        voiceName: 'Kore',
        question: item.prompt,
        options: [...item.options],
        correctIndex: item.correctIndex,
        explanationVi: explanation,
      };
      return listening;
    }

    const reading: ReadingChallenge = {
      ...base,
      skill: 'reading',
      passage: item.nativeText,
      clueSubstring: '',
      question: item.prompt,
      options: [...item.options],
      correctIndex: item.correctIndex,
      explanationVi: explanation,
    };
    return reading;
  });

  const bossSprite: SpriteType =
    pack.targetLang === 'ja'
      ? 'chronos'
      : pack.targetLang === 'zh'
        ? 'obsidian_dragon'
        : 'librarian';

  const levelDisplay =
    levelTag === 'all' ? pack.levels.join('–') || 'ALL' : levelTag;
  const nameVi =
    pack.targetLang === 'ja'
      ? `Hộ Pháp Cổ Ngữ Nhật (${levelDisplay})`
      : pack.targetLang === 'zh'
        ? `Chân Long Hán Tự (${levelDisplay})`
        : `${pack.nameVi} (${levelDisplay})`;
  const nameEn =
    pack.targetLang === 'ja'
      ? `Japanese Kana Warden (${levelDisplay})`
      : pack.targetLang === 'zh'
        ? `Hanzi Dragon Sovereign (${levelDisplay})`
        : `${pack.nameEn} (${levelDisplay})`;

  const half = Math.max(1, Math.ceil(challenges.length / 2));

  return {
    id: `langpack_${pack.id}_${ts}`,
    chapterId: pack.targetLang === 'ja' ? 'clockwork' : 'citadel',
    nameVi: uiLanguage === 'en' ? nameEn : nameVi,
    subtitleEn: `${pack.nativeName} · ${levelDisplay} · ${selected.length} Qs`,
    kind: 'boss',
    sprite: bossSprite,
    cefrLevel: levelDisplay,
    maxHp: 210,
    atk: 18,
    recommendedLevel: 1,
    rewardXp: 120,
    rewardGold: 85,
    rewardShards: 3,
    lootPoolIds: [],
    isRepeatable: true,
    isAiGenerated: true,
    parryTimeSec: 16,
    dodgeTimeSec: 13,
    normalPool: challenges.slice(0, half),
    heavyPool: challenges.slice(half).length > 0 ? challenges.slice(half) : challenges,
    parryPool: challenges.slice(0, Math.min(4, challenges.length)),
    dodgePool: challenges.slice(-Math.min(4, challenges.length)),
    languagePackMeta: {
      packId: pack.id,
      targetLang: pack.targetLang,
      speechLocale,
      scriptSystem: pack.scriptSystem,
      levelTag,
      packNameVi: pack.nameVi,
      packNameEn: pack.nameEn,
      nativeName: pack.nativeName,
      badge: pack.badge,
      showReadingHintDefault: options.showReadingHintDefault ?? true,
    },
  };
}
