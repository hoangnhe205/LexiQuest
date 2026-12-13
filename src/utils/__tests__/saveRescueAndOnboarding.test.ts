import { describe, expect, it, vi } from 'vitest';
import { CHAPTERS, ENCOUNTERS, INITIAL_HERO_STATE } from '../../data/gameData';
import type { HeroSaveState } from '../../types/game';
import { TRANSLATIONS, translate } from '../i18n';
import { getNextRecommendedAction } from '../onboardingFocus';
import {
  buildBackupFilename,
  extractHeroSavePayload,
  sanitizeCrashReport,
  triggerJsonDownload,
  type SaveStorageLike,
} from '../saveRescue';

function createMemoryStorage(
  entries: Record<string, string> = {}
): SaveStorageLike {
  const keys = Object.keys(entries);
  return {
    get length() {
      return keys.length;
    },
    key(index: number) {
      return keys[index] ?? null;
    },
    getItem(key: string) {
      return Object.prototype.hasOwnProperty.call(entries, key)
        ? entries[key]
        : null;
    },
  };
}

describe('Batch 27 — Save Rescue Utility (extractHeroSavePayload & sanitizeCrashReport)', () => {
  it('1. extractHeroSavePayload xuất đúng các key save LexiQuest thành JSON hợp lệ với appVersion 2.0', () => {
    const storage = createMemoryStorage({
      lexiquest_save_v2: JSON.stringify({ level: 5, gold: 320 }),
      lexiquest_lang: 'en',
      lexiquest_arena_stats_v1: JSON.stringify({ rating: 1120 }),
    });

    const json = extractHeroSavePayload(storage);
    const parsed = JSON.parse(json) as {
      exportedAt: string;
      appVersion: string;
      entries: Record<string, unknown>;
    };

    expect(parsed.appVersion).toBe('2.0');
    expect(Number.isNaN(Date.parse(parsed.exportedAt))).toBe(false);
    expect(parsed.entries).toEqual({
      lexiquest_save_v2: { level: 5, gold: 320 },
      lexiquest_lang: 'en',
      lexiquest_arena_stats_v1: { rating: 1120 },
    });
  });

  it('2. extractHeroSavePayload loại bỏ mọi key auth/token/secret và key không thuộc LexiQuest', () => {
    const storage = createMemoryStorage({
      lexiquest_save_v2: JSON.stringify({ level: 3 }),
      lexiquest_auth_token: 'secret-token-123',
      lexiquest_session_secret: 'abc',
      lexiquest_api_key: 'AIzaTestKey123456789012345',
      'sb-proj-auth-token': '{"access_token":"jwt"}',
      'supabase.auth.token': 'jwt-value',
      unrelated_other_app: 'should-ignore',
    });

    const parsed = JSON.parse(extractHeroSavePayload(storage)) as {
      entries: Record<string, unknown>;
    };

    expect(Object.keys(parsed.entries)).toEqual(['lexiquest_save_v2']);
    expect(parsed.entries.lexiquest_auth_token).toBeUndefined();
    expect(parsed.entries['sb-proj-auth-token']).toBeUndefined();
    expect(parsed.entries.unrelated_other_app).toBeUndefined();
  });

  it('3. extractHeroSavePayload xử lý an toàn khi localStorage rỗng, null hoặc ném lỗi', () => {
    const emptyParsed = JSON.parse(
      extractHeroSavePayload(createMemoryStorage())
    ) as { appVersion: string; entries: Record<string, unknown> };
    expect(emptyParsed.appVersion).toBe('2.0');
    expect(emptyParsed.entries).toEqual({});

    const nullParsed = JSON.parse(extractHeroSavePayload(null)) as {
      entries: Record<string, unknown>;
    };
    expect(nullParsed.entries).toEqual({});

    const brokenStorage: SaveStorageLike = {
      get length() {
        return 2;
      },
      key() {
        throw new Error('SecurityError');
      },
      getItem() {
        throw new Error('SecurityError');
      },
    };
    const brokenParsed = JSON.parse(extractHeroSavePayload(brokenStorage)) as {
      appVersion: string;
      entries: Record<string, unknown>;
    };
    expect(brokenParsed.appVersion).toBe('2.0');
    expect(brokenParsed.entries).toEqual({});
  });

  it('4. sanitizeCrashReport trích xuất name, message và giới hạn stack tối đa 8 dòng', () => {
    const err = new TypeError('Cannot read properties of undefined');
    err.stack = [
      'TypeError: Cannot read properties of undefined',
      '    at BattleArena (BattleArena.tsx:120:5)',
      '    at App (App.tsx:3100:7)',
      '    at line4',
      '    at line5',
      '    at line6',
      '    at line7',
      '    at line8',
      '    at line9_should_be_trimmed',
      '    at line10_should_be_trimmed',
    ].join('\n');

    const componentStack = Array.from(
      { length: 12 },
      (_, idx) => `    at Component${idx + 1}`
    ).join('\n');

    const report = sanitizeCrashReport(err, componentStack);

    expect(report.name).toBe('TypeError');
    expect(report.message).toBe('Cannot read properties of undefined');
    expect(report.stackLines).toHaveLength(8);
    expect(report.stackLines.join('\n')).not.toContain('line9_should_be_trimmed');
    expect(report.componentStackLines).toHaveLength(8);
    expect(report.componentStackLines[7]).toBe('at Component8');
  });

  it('5. sanitizeCrashReport che sạch Bearer token, JWT eyJ..., apiKey= và Google API key', () => {
    const jwt = 'eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiJ1c2VyIn0.signature123';
    const err = new Error(
      `Request failed with Bearer superSecretBearer123 and token=${jwt} and apiKey=AIzaSyDummyKey1234567890abcdefg`
    );
    err.stack = `Error: leaked ${jwt}\n    at fetchWithAuth (api.ts?api_key=myKey123:12:3)`;

    const report = sanitizeCrashReport(
      err,
      `at AuthGate (Bearer anotherSecretToken999)`
    );

    expect(report.formattedText).not.toContain('superSecretBearer123');
    expect(report.formattedText).not.toContain('anotherSecretToken999');
    expect(report.formattedText).not.toContain('signature123');
    expect(report.formattedText).not.toContain('AIzaSyDummyKey1234567890abcdefg');
    expect(report.formattedText).not.toContain('myKey123');
    expect(report.formattedText).toContain('Bearer [REDACTED]');
    expect(report.formattedText).toContain('[REDACTED]');
  });

  it('6. sanitizeCrashReport xử lý an toàn đầu vào không phải Error (string, object, null)', () => {
    expect(sanitizeCrashReport('Raw string crash').message).toBe('Raw string crash');
    expect(sanitizeCrashReport({ code: 500 }).name).toBe('Error');
    expect(sanitizeCrashReport(null).message).toBe('Unknown application error');
  });

  it('7. buildBackupFilename & triggerJsonDownload tạo đúng tên file YYYYMMDD và an toàn khi thiếu DOM', () => {
    const filename = buildBackupFilename(new Date(2026, 11, 5));
    expect(filename).toBe('lexiquest-save-backup-20261205.json');

    // In Node/vitest without DOM, triggerJsonDownload returns false safely without throwing.
    expect(triggerJsonDownload(filename, '{"entries":{}}')).toBe(false);

    // With mocked DOM & URL APIs, triggerJsonDownload creates a link, clicks it, and revokes URL.
    const clickSpy = vi.fn();
    const appendChildSpy = vi.fn();
    const removeChildSpy = vi.fn();
    const createObjectUrlSpy = vi.fn(() => 'blob:lexiquest-test');
    const revokeObjectUrlSpy = vi.fn();

    const fakeLink = {
      href: '',
      download: '',
      style: { display: '' },
      click: clickSpy,
    };

    const prevDocument = (globalThis as { document?: unknown }).document;
    const prevCreateUrl = URL.createObjectURL;
    const prevRevokeUrl = URL.revokeObjectURL;

    Object.defineProperty(globalThis, 'document', {
      value: {
        createElement: vi.fn(() => fakeLink),
        body: {
          appendChild: appendChildSpy,
          removeChild: removeChildSpy,
        },
      },
      configurable: true,
    });
    URL.createObjectURL = createObjectUrlSpy;
    URL.revokeObjectURL = revokeObjectUrlSpy;

    try {
      const ok = triggerJsonDownload(filename, '{"appVersion":"2.0"}');
      expect(ok).toBe(true);
      expect(fakeLink.download).toBe('lexiquest-save-backup-20261205.json');
      expect(clickSpy).toHaveBeenCalledTimes(1);
      expect(revokeObjectUrlSpy).toHaveBeenCalledWith('blob:lexiquest-test');
    } finally {
      Object.defineProperty(globalThis, 'document', {
        value: prevDocument,
        configurable: true,
      });
      URL.createObjectURL = prevCreateUrl;
      URL.revokeObjectURL = prevRevokeUrl;
    }
  });
});

describe('Batch 27 — First-3-Minute Onboarding Focus & Bilingual Landing v2.0', () => {
  it('8. getNextRecommendedAction ưu tiên đánh tiếp ải chiến dịch cho người mới Level 1', () => {
    const newHero: HeroSaveState = {
      ...INITIAL_HERO_STATE,
      level: 1,
      clearedNodeIds: [],
      cursedQueue: [],
    };

    const action = getNextRecommendedAction(newHero);
    expect(action.id).toBe('campaign_next');
    expect(action.nextStageNumber).toBe(1);
    expect(action.showInTownBanner).toBe(true);
    expect(action.ctaVi).toContain('Ải 1');
    expect(action.ctaEn).toContain('Stage 1');
  });

  it('9. getNextRecommendedAction nhắc mở Đài Triệu Hồi Gacha ngay khi qua ải 3 mà chưa triệu hồi', () => {
    const unlockedGachaHero: HeroSaveState = {
      ...INITIAL_HERO_STATE,
      level: 3,
      clearedNodeIds: ['meadow-stage-1', 'meadow-stage-2', 'meadow-stage-3'],
      gachaTotalPulls: 0,
      summonTickets: 3,
      cursedQueue: [],
    };

    const action = getNextRecommendedAction(unlockedGachaHero);
    expect(action.id).toBe('open_gacha');
    expect(action.showInTownBanner).toBe(true);
    expect(action.badgeVi).toContain('3 VÉ');
    expect(action.badgeEn).toContain('3 SUMMON');
  });

  it('10. getNextRecommendedAction ưu tiên thanh tẩy Quái Bóng Tối khi có >= 3 từ bị nguyền', () => {
    const sampleChallenge = ENCOUNTERS[0].normalPool[0];
    const cursedHero: HeroSaveState = {
      ...INITIAL_HERO_STATE,
      level: 2,
      clearedNodeIds: ['meadow-stage-1'],
      cursedQueue: [
        {
          id: 'c1',
          word: 'resilient',
          meaningVi: 'kiên cường',
          chapterId: 'meadow',
          challenge: sampleChallenge,
          addedAt: 1000,
        },
        {
          id: 'c2',
          word: 'mitigate',
          meaningVi: 'giảm nhẹ',
          chapterId: 'meadow',
          challenge: sampleChallenge,
          addedAt: 2000,
        },
        {
          id: 'c3',
          word: 'ephemeral',
          meaningVi: 'phù du',
          chapterId: 'meadow',
          challenge: sampleChallenge,
          addedAt: 3000,
        },
      ],
    };

    const action = getNextRecommendedAction(cursedHero);
    expect(action.id).toBe('purify_cursed');
    expect(action.cursedCount).toBe(3);
    expect(action.showInTownBanner).toBe(true);
  });

  it('11. getNextRecommendedAction ẩn banner tân thủ đối với người chơi đã qua giai đoạn đầu', () => {
    const veteranHero: HeroSaveState = {
      ...INITIAL_HERO_STATE,
      level: 10,
      clearedNodeIds: Array.from({ length: 8 }, (_, idx) => `meadow-stage-${idx + 1}`),
      gachaTotalPulls: 5,
      cursedQueue: [],
    };

    const action = getNextRecommendedAction(veteranHero);
    expect(action.showInTownBanner).toBe(false);
    expect(action.nextStageNumber).toBe(9);
  });

  it('12. Khóa i18n Landing Page đầy đủ ở VI & EN, đồng bộ v2.0 (108 ải, 300 Cổ Vật) và không còn chuỗi v1 cũ', () => {
    const landingKeys = Object.keys(TRANSLATIONS.vi).filter((key) =>
      key.startsWith('landing.')
    );
    expect(landingKeys.length).toBeGreaterThanOrEqual(18);

    const legacyV1Regex =
      /18\s*ải|150\+\s*câu hỏi|\/18\b|6\s*ải\s*mỗi|đồ án ứng dụng|nghe\s*[–-]\s*đọc\s*[–-]\s*viết/i;

    for (const key of landingKeys) {
      const viVal = TRANSLATIONS.vi[key];
      const enVal = TRANSLATIONS.en[key];
      expect(typeof viVal).toBe('string');
      expect(typeof enVal).toBe('string');
      expect(viVal.trim().length).toBeGreaterThan(0);
      expect(enVal.trim().length).toBeGreaterThan(0);
      expect(viVal).not.toMatch(legacyV1Regex);
      expect(enVal).not.toMatch(legacyV1Regex);
    }

    expect(TRANSLATIONS.vi['landing.subtitle']).toBe(
      'RPG Pixel Học Tiếng Anh 4 Kỹ Năng · 3 Vùng Đất · 108 Ải · AI & Gacha'
    );
    expect(TRANSLATIONS.en['landing.subtitle']).toBe(
      '16-bit Pixel RPG for 4 English Skills · 3 Regions · 108 Stages · AI & Gacha'
    );

    const progressEn = translate('en', 'landing.progressSummary', {
      level: 4,
      cleared: 12,
      total: ENCOUNTERS.length,
    });
    expect(progressEn).toBe('Progress auto-saved · Lv.4 · Cleared 12/108 stages');

    const showcaseVi = translate('vi', 'landing.showcaseSummary', {
      regions: CHAPTERS.length,
      stages: ENCOUNTERS.length,
    });
    expect(showcaseVi).toBe('3 Vùng Đất · 108 Ải · 300 Cổ Vật');
  });
});
