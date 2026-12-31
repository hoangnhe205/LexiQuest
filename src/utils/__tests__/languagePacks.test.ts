import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  BUILTIN_LANGUAGE_PACK_MANIFESTS,
  MAX_CUSTOM_PACK_BYTES,
  PACK_PROGRESS_STORAGE_KEY,
  buildLanguagePackEncounter,
  buildSampleCustomPackTemplate,
  loadLanguagePackById,
  loadPackProgress,
  resolveSpeechLocale,
  savePackProgress,
  selectPackBattleQuestions,
  validateCustomLanguagePack,
} from '../languagePacks';

function createMemoryStorage(): Storage {
  const map = new Map<string, string>();
  return {
    get length() {
      return map.size;
    },
    clear() {
      map.clear();
    },
    getItem(key: string) {
      return map.has(key) ? map.get(key)! : null;
    },
    key(index: number) {
      return Array.from(map.keys())[index] ?? null;
    },
    removeItem(key: string) {
      map.delete(key);
    },
    setItem(key: string, value: string) {
      map.set(key, String(value));
    },
  };
}

describe('Batch 32 — languagePacks engine & built-in packs', () => {
  const originalWindow = (globalThis as { window?: unknown }).window;

  beforeEach(() => {
    (globalThis as { window?: unknown }).window = {
      localStorage: createMemoryStorage(),
    };
  });

  afterEach(() => {
    if (originalWindow === undefined) {
      delete (globalThis as { window?: unknown }).window;
    } else {
      (globalThis as { window?: unknown }).window = originalWindow;
    }
  });

  it('1. BUILTIN_LANGUAGE_PACK_MANIFESTS có đủ 3 gói en-cefr, ja-jlpt, zh-hsk', () => {
    const ids = BUILTIN_LANGUAGE_PACK_MANIFESTS.map((m) => m.id);
    expect(ids).toEqual(['en-cefr', 'ja-jlpt', 'zh-hsk']);
    expect(BUILTIN_LANGUAGE_PACK_MANIFESTS.every((m) => m.isBuiltIn)).toBe(true);
  });

  it('2. loadLanguagePackById("ja-jlpt") tải >= 60 câu chia đều N5 (20), N4 (20), N3 (20)', async () => {
    const pack = await loadLanguagePackById('ja-jlpt');
    expect(pack).not.toBeNull();
    expect(pack!.targetLang).toBe('ja');
    expect(pack!.speechLocale).toBe('ja-JP');
    expect(pack!.items.length).toBeGreaterThanOrEqual(60);

    const byLevel = pack!.items.reduce<Record<string, number>>((acc, item) => {
      acc[item.levelTag] = (acc[item.levelTag] ?? 0) + 1;
      return acc;
    }, {});
    expect(byLevel.N5).toBe(20);
    expect(byLevel.N4).toBe(20);
    expect(byLevel.N3).toBe(20);
  });

  it('3. mọi câu trong ja-jlpt đều có 4 phương án, correctIndex hợp lệ, id duy nhất và readingHint', async () => {
    const pack = (await loadLanguagePackById('ja-jlpt'))!;
    const ids = new Set<string>();
    for (const item of pack.items) {
      expect(ids.has(item.id)).toBe(false);
      ids.add(item.id);
      expect(item.options).toHaveLength(4);
      expect(new Set(item.options).size).toBe(4);
      expect(Number.isInteger(item.correctIndex)).toBe(true);
      expect(item.correctIndex).toBeGreaterThanOrEqual(0);
      expect(item.correctIndex).toBeLessThanOrEqual(3);
      expect(item.readingHint?.trim().length).toBeGreaterThan(0);
      expect(item.audioText?.trim().length).toBeGreaterThan(0);
      expect(item.meaningVi.trim().length).toBeGreaterThan(0);
      expect(item.meaningEn.trim().length).toBeGreaterThan(0);
    }
  });

  it('4. loadLanguagePackById("zh-hsk") tải >= 60 câu chia đều HSK 1 (20), HSK 2 (20), HSK 3 (20)', async () => {
    const pack = await loadLanguagePackById('zh-hsk');
    expect(pack).not.toBeNull();
    expect(pack!.targetLang).toBe('zh');
    expect(pack!.speechLocale).toBe('zh-CN');
    expect(pack!.items.length).toBeGreaterThanOrEqual(60);

    const byLevel = pack!.items.reduce<Record<string, number>>((acc, item) => {
      acc[item.levelTag] = (acc[item.levelTag] ?? 0) + 1;
      return acc;
    }, {});
    expect(byLevel['HSK 1']).toBe(20);
    expect(byLevel['HSK 2']).toBe(20);
    expect(byLevel['HSK 3']).toBe(20);
  });

  it('5. mọi câu trong zh-hsk đều có 4 phương án, correctIndex hợp lệ, id duy nhất và Pinyin readingHint', async () => {
    const pack = (await loadLanguagePackById('zh-hsk'))!;
    const ids = new Set<string>();
    for (const item of pack.items) {
      expect(ids.has(item.id)).toBe(false);
      ids.add(item.id);
      expect(item.options).toHaveLength(4);
      expect(new Set(item.options).size).toBe(4);
      expect(Number.isInteger(item.correctIndex)).toBe(true);
      expect(item.correctIndex).toBeGreaterThanOrEqual(0);
      expect(item.correctIndex).toBeLessThanOrEqual(3);
      expect(item.readingHint?.trim().length).toBeGreaterThan(0);
      expect(item.audioText?.trim().length).toBeGreaterThan(0);
      expect(item.meaningVi.trim().length).toBeGreaterThan(0);
      expect(item.meaningEn.trim().length).toBeGreaterThan(0);
    }
  });

  it('6. resolveSpeechLocale ánh xạ chính xác sang en-US, ja-JP, zh-CN', () => {
    expect(resolveSpeechLocale('en')).toBe('en-US');
    expect(resolveSpeechLocale('en-cefr')).toBe('en-US');
    expect(resolveSpeechLocale('ja')).toBe('ja-JP');
    expect(resolveSpeechLocale('ja-jlpt')).toBe('ja-JP');
    expect(resolveSpeechLocale('JA-JP')).toBe('ja-JP');
    expect(resolveSpeechLocale('zh')).toBe('zh-CN');
    expect(resolveSpeechLocale('zh-hsk')).toBe('zh-CN');
    expect(resolveSpeechLocale('ZH-CN')).toBe('zh-CN');
    expect(resolveSpeechLocale(undefined)).toBe('en-US');
    expect(resolveSpeechLocale('custom')).toBe('en-US');
  });

  it('7. selectPackBattleQuestions lọc đúng theo bậc trình độ và không lặp câu', async () => {
    const pack = (await loadLanguagePackById('ja-jlpt'))!;
    const picked = selectPackBattleQuestions(pack, {
      levelTag: 'N5',
      count: 8,
      seed: 42,
    });
    expect(picked).toHaveLength(8);
    expect(picked.every((item) => item.levelTag === 'N5')).toBe(true);
    expect(new Set(picked.map((item) => item.id)).size).toBe(8);
  });

  it('8. selectPackBattleQuestions phân bổ cân bằng kỹ năng và tôn trọng excludeIds', async () => {
    const pack = (await loadLanguagePackById('zh-hsk'))!;
    const excludeIds = pack.items
      .filter((i) => i.levelTag === 'HSK 1')
      .slice(0, 4)
      .map((i) => i.id);

    const picked = selectPackBattleQuestions(pack, {
      levelTag: 'HSK 1',
      count: 8,
      excludeIds,
      seed: 99,
    });
    expect(picked).toHaveLength(8);
    expect(picked.every((i) => !excludeIds.includes(i.id))).toBe(true);
    const skillTypes = new Set(picked.map((i) => i.skillType));
    expect(skillTypes.size).toBe(4);
  });

  it('9. validateCustomLanguagePack chấp nhận mẫu chuẩn từ buildSampleCustomPackTemplate() (cả object và chuỗi JSON)', () => {
    const template = buildSampleCustomPackTemplate();
    const resObj = validateCustomLanguagePack(template);
    expect(resObj.ok).toBe(true);

    const resJson = validateCustomLanguagePack(JSON.stringify(template));
    expect(resJson.ok).toBe(true);
    if (resJson.ok) {
      expect(resJson.pack.isBuiltIn).toBe(false);
      expect(resJson.pack.itemCount).toBe(template.items.length);
    }
  });

  it('10. validateCustomLanguagePack từ chối gói thiếu trường hoặc ít hơn 4 câu', () => {
    const resMissing = validateCustomLanguagePack({ id: 'bad' });
    expect(resMissing.ok).toBe(false);

    const template = buildSampleCustomPackTemplate();
    const tooFew = { ...template, items: template.items.slice(0, 3) };
    const resFew = validateCustomLanguagePack(tooFew);
    expect(resFew.ok).toBe(false);
    if (!resFew.ok) {
      expect(resFew.errors.some((e) => e.includes('4'))).toBe(true);
    }
  });

  it('11. validateCustomLanguagePack từ chối correctIndex sai hoặc options không đủ 4', () => {
    const template = buildSampleCustomPackTemplate();
    const badIndex = {
      ...template,
      items: template.items.map((item, idx) =>
        idx === 0 ? { ...item, correctIndex: 4 } : item
      ),
    };
    expect(validateCustomLanguagePack(badIndex).ok).toBe(false);

    const badOpts = {
      ...template,
      items: template.items.map((item, idx) =>
        idx === 0 ? { ...item, options: ['A', 'B', 'C'] } : item
      ),
    };
    expect(validateCustomLanguagePack(badOpts).ok).toBe(false);
  });

  it('12. validateCustomLanguagePack từ chối id câu trùng và payload vượt 512 KB', () => {
    const template = buildSampleCustomPackTemplate();
    const dupIds = {
      ...template,
      items: template.items.map((item) => ({ ...item, id: 'same-id' })),
    };
    expect(validateCustomLanguagePack(dupIds).ok).toBe(false);

    const huge = JSON.stringify({
      ...template,
      descriptionVi: 'x'.repeat(MAX_CUSTOM_PACK_BYTES + 1024),
    });
    expect(validateCustomLanguagePack(huge).ok).toBe(false);
  });

  it('13. savePackProgress / loadPackProgress lưu tách biệt khỏi lexiquest_save_v2', () => {
    window.localStorage.setItem('lexiquest_save_v2', '{"level":12}');
    savePackProgress('ja-jlpt', {
      won: true,
      answeredItemIds: ['ja-n5-01', 'ja-n5-02'],
      correctItemIds: ['ja-n5-01'],
    });
    const loaded = loadPackProgress('ja-jlpt');
    expect(loaded.battlesCompleted).toBe(1);
    expect(loaded.battlesWon).toBe(1);
    expect(loaded.masteredItemIds).toEqual(['ja-n5-01']);
    expect(loaded.seenItemIds).toEqual(['ja-n5-01', 'ja-n5-02']);
    expect(window.localStorage.getItem('lexiquest_save_v2')).toBe('{"level":12}');
    expect(window.localStorage.getItem(PACK_PROGRESS_STORAGE_KEY)).toContain(
      'ja-jlpt'
    );
  });

  it('14. buildLanguagePackEncounter tạo EncounterNode Boss hợp lệ với languagePackMeta', async () => {
    const pack = (await loadLanguagePackById('ja-jlpt'))!;
    const encounter = buildLanguagePackEncounter(pack, {
      levelTag: 'N4',
      count: 6,
      uiLanguage: 'vi',
      showReadingHintDefault: false,
      seed: 7,
    });
    expect(encounter.id.startsWith('langpack_ja-jlpt_')).toBe(true);
    expect(encounter.kind).toBe('boss');
    expect(encounter.languagePackMeta?.speechLocale).toBe('ja-JP');
    expect(encounter.languagePackMeta?.targetLang).toBe('ja');
    expect(encounter.languagePackMeta?.showReadingHintDefault).toBe(false);
    expect(encounter.normalPool.length).toBeGreaterThan(0);
    expect(encounter.heavyPool.length).toBeGreaterThan(0);
  });
});
