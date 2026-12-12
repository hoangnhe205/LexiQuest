import { describe, expect, it, vi } from 'vitest';
import {
  parseDistIndexHtml,
  validateDistIndexHtml,
} from '../../../scripts/smoke-test-helpers.mjs';
import {
  CHUNK_RELOAD_STORAGE_KEY,
  clearStaleServiceWorkersAndCaches,
  isChunkLoadErrorMessage,
  shouldAttemptChunkReload,
  type StorageLike,
} from '../pwaRecovery';

function createMemoryStorage(initial: Record<string, string> = {}): {
  storage: StorageLike;
  store: Map<string, string>;
} {
  const store = new Map<string, string>(Object.entries(initial));
  const storage: StorageLike = {
    getItem: (key) => store.get(key) ?? null,
    setItem: (key, value) => {
      store.set(key, value);
    },
  };
  return { storage, store };
}

describe('Wave 23 — PWA Chunk Recovery & Cooldown Guard', () => {
  it('1. shouldAttemptChunkReload cho phép reload lần đầu và ghi timestamp vào storage', () => {
    const { storage, store } = createMemoryStorage();
    const allowed = shouldAttemptChunkReload(storage, 100_000, 30_000);

    expect(allowed).toBe(true);
    expect(store.get(CHUNK_RELOAD_STORAGE_KEY)).toBe('100000');
  });

  it('2. shouldAttemptChunkReload chặn reload lặp lại khi chưa hết cooldownMs', () => {
    const { storage, store } = createMemoryStorage();
    expect(shouldAttemptChunkReload(storage, 100_000, 30_000)).toBe(true);
    expect(shouldAttemptChunkReload(storage, 115_000, 30_000)).toBe(false);
    expect(shouldAttemptChunkReload(storage, 129_999, 30_000)).toBe(false);
    expect(store.get(CHUNK_RELOAD_STORAGE_KEY)).toBe('100000');
  });

  it('3. shouldAttemptChunkReload cho phép reload lại sau khi hết cooldownMs và cập nhật timestamp mới', () => {
    const { storage, store } = createMemoryStorage();
    expect(shouldAttemptChunkReload(storage, 100_000, 30_000)).toBe(true);
    expect(shouldAttemptChunkReload(storage, 130_000, 30_000)).toBe(true);
    expect(store.get(CHUNK_RELOAD_STORAGE_KEY)).toBe('130000');
  });

  it('4. shouldAttemptChunkReload xử lý an toàn khi storage null, ném lỗi hoặc giá trị cũ bị hỏng', () => {
    expect(shouldAttemptChunkReload(null, 100_000, 30_000)).toBe(false);

    const brokenStorage: StorageLike = {
      getItem: () => {
        throw new Error('QuotaExceededError');
      },
      setItem: () => {
        throw new Error('QuotaExceededError');
      },
    };
    expect(shouldAttemptChunkReload(brokenStorage, 100_000, 30_000)).toBe(false);

    const { storage } = createMemoryStorage({
      [CHUNK_RELOAD_STORAGE_KEY]: 'not-a-number',
    });
    expect(shouldAttemptChunkReload(storage, 100_000, 30_000)).toBe(true);
  });

  it('5. isChunkLoadErrorMessage nhận diện chính xác lỗi tải chunk và bỏ qua lỗi thường', () => {
    expect(
      isChunkLoadErrorMessage(
        'Failed to fetch dynamically imported module: https://example.com/assets/TownHubView-123.js'
      )
    ).toBe(true);
    expect(isChunkLoadErrorMessage('ChunkLoadError: Loading chunk 4 failed.')).toBe(
      true
    );
    expect(
      isChunkLoadErrorMessage(new Error('Importing a module script failed.'))
    ).toBe(true);
    expect(isChunkLoadErrorMessage('Network timeout on /api/quiz')).toBe(false);
  });
});

describe('Wave 23 — clearStaleServiceWorkersAndCaches Safety', () => {
  it('6. clearStaleServiceWorkersAndCaches gọi unregister() cho mọi SW và chỉ xóa cache workbox/precache', async () => {
    const unregisterA = vi.fn(async () => true);
    const unregisterB = vi.fn(async () => true);
    const deleteCache = vi.fn(async () => true);
    const localStorageClearSpy = vi.fn();

    const fakeLocalStorage = {
      getItem: vi.fn(),
      setItem: vi.fn(),
      removeItem: vi.fn(),
      clear: localStorageClearSpy,
    };
    const originalLocalStorage = (globalThis as { localStorage?: unknown })
      .localStorage;
    Object.defineProperty(globalThis, 'localStorage', {
      value: fakeLocalStorage,
      configurable: true,
    });

    try {
      const result = await clearStaleServiceWorkersAndCaches({
        navigator: {
          serviceWorker: {
            getRegistrations: async () => [
              { unregister: unregisterA },
              { unregister: unregisterB },
            ],
          },
        },
        caches: {
          keys: async () => [
            'workbox-precache-v2-https://lexiquest.onrender.com/',
            'Workbox-Runtime-Cache',
            'precache-legacy-v1',
            'lexiquest-audio-user-cache',
            'custom-avatar-cache',
          ],
          delete: deleteCache,
        },
      });

      expect(unregisterA).toHaveBeenCalledTimes(1);
      expect(unregisterB).toHaveBeenCalledTimes(1);
      expect(result.unregisteredCount).toBe(2);
      expect(deleteCache).toHaveBeenCalledTimes(3);
      expect(result.deletedCaches).toEqual([
        'workbox-precache-v2-https://lexiquest.onrender.com/',
        'Workbox-Runtime-Cache',
        'precache-legacy-v1',
      ]);
      expect(localStorageClearSpy).not.toHaveBeenCalled();
      expect(fakeLocalStorage.removeItem).not.toHaveBeenCalled();
      expect(fakeLocalStorage.setItem).not.toHaveBeenCalled();
    } finally {
      Object.defineProperty(globalThis, 'localStorage', {
        value: originalLocalStorage,
        configurable: true,
      });
    }
  });

  it('7. clearStaleServiceWorkersAndCaches chạy an toàn khi trình duyệt không hỗ trợ serviceWorker hoặc caches', async () => {
    await expect(clearStaleServiceWorkersAndCaches({})).resolves.toEqual({
      unregisteredCount: 0,
      deletedCaches: [],
    });

    await expect(
      clearStaleServiceWorkersAndCaches({
        navigator: {
          serviceWorker: {
            getRegistrations: async () => {
              throw new Error('SecurityError');
            },
          },
        },
        caches: {
          keys: async () => {
            throw new Error('CacheStorage disabled');
          },
          delete: async () => false,
        },
      })
    ).resolves.toEqual({
      unregisteredCount: 0,
      deletedCaches: [],
    });
  });

  it('8. clearStaleServiceWorkersAndCaches vẫn tiếp tục xóa các mục còn lại nếu 1 registration/cache lỗi', async () => {
    const result = await clearStaleServiceWorkersAndCaches({
      navigator: {
        serviceWorker: {
          getRegistrations: async () => [
            {
              unregister: async () => {
                throw new Error('Busy');
              },
            },
            { unregister: async () => true },
          ],
        },
      },
      caches: {
        keys: async () => ['workbox-bad', 'workbox-good'],
        delete: async (name) => {
          if (name === 'workbox-bad') throw new Error('Locked');
          return true;
        },
      },
    });

    expect(result.unregisteredCount).toBe(1);
    expect(result.deletedCaches).toEqual(['workbox-good']);
  });
});

describe('Wave 23 — Smoke-Test dist/index.html Parser & Validator', () => {
  const validWebHtml = `<!doctype html>
<html lang="vi">
  <head>
    <script type="module" crossorigin src="/assets/index-ABC.js"></script>
    <link rel="modulepreload" crossorigin href="/assets/react-vendor-123.js">
    <link rel="modulepreload" crossorigin href="/assets/gameData-456.js">
    <link rel="stylesheet" crossorigin href="/assets/index-XYZ.css">
    <script id="vite-plugin-pwa:register-sw" src="/registerSW.js"></script>
  </head>
  <body><div id="root"></div></body>
</html>`;

  const validItchHtml = `<!doctype html>
<html lang="vi">
  <head>
    <script type="module" crossorigin src="./assets/index-ABC.js"></script>
    <link rel="modulepreload" crossorigin href="./assets/react-vendor-123.js">
    <link rel="stylesheet" crossorigin href="./assets/index-XYZ.css">
  </head>
  <body><div id="root"></div></body>
</html>`;

  it('9. validateDistIndexHtml chấp nhận cả bản web (/assets/) và itch (./assets/) hợp lệ', () => {
    const webResult = validateDistIndexHtml(validWebHtml, {
      maxStartupTags: 10,
      existingFiles: new Set([
        'assets/index-ABC.js',
        'assets/react-vendor-123.js',
        'assets/gameData-456.js',
        'assets/index-XYZ.css',
        'registerSW.js',
      ]),
    });
    expect(webResult.ok).toBe(true);
    expect(webResult.errors).toEqual([]);
    expect(webResult.stats.startupTagCount).toBe(4);

    const itchResult = validateDistIndexHtml(validItchHtml, {
      maxStartupTags: 10,
      existingFiles: new Set([
        'assets/index-ABC.js',
        'assets/react-vendor-123.js',
        'assets/index-XYZ.css',
      ]),
    });
    expect(itchResult.ok).toBe(true);
    expect(itchResult.stats.startupTagCount).toBe(2);
  });

  it('10. validateDistIndexHtml báo lỗi khi thiếu phần tử #root', () => {
    const noRootHtml = validWebHtml.replace('<div id="root"></div>', '<main></main>');
    const res = validateDistIndexHtml(noRootHtml, {
      existingFiles: () => true,
    });

    expect(res.ok).toBe(false);
    expect(res.errors.some((e) => e.includes('#root'))).toBe(true);
  });

  it('11. validateDistIndexHtml báo lỗi khi thiếu tệp JS hoặc CSS được tham chiếu trong dist/assets/', () => {
    const res = validateDistIndexHtml(validWebHtml, {
      existingFiles: new Set([
        'assets/index-ABC.js',
        'assets/react-vendor-123.js',
        // Thiếu assets/gameData-456.js và assets/index-XYZ.css
        'registerSW.js',
      ]),
    });

    expect(res.ok).toBe(false);
    expect(res.errors.some((e) => e.includes('gameData-456.js'))).toBe(true);
    expect(res.errors.some((e) => e.includes('index-XYZ.css'))).toBe(true);
  });

  it('12. validateDistIndexHtml phát hiện vượt quá 10 thẻ script/modulepreload và đường dẫn rỗng/hỏng', () => {
    const manyPreloads = Array.from(
      { length: 10 },
      (_, idx) => `<link rel="modulepreload" href="/assets/chunk-${idx}.js">`
    ).join('\n');
    const bloatedHtml = `<!doctype html>
<html>
  <head>
    <script type="module" src="/assets/index.js"></script>
    <script type="module" src=""></script>
    ${manyPreloads}
  </head>
  <body><div id="root"></div></body>
</html>`;

    const parsed = parseDistIndexHtml(bloatedHtml);
    expect(parsed.startupTagCount).toBe(12);
    expect(parsed.brokenPaths.length).toBeGreaterThanOrEqual(1);

    const res = validateDistIndexHtml(bloatedHtml, {
      maxStartupTags: 10,
      existingFiles: () => true,
    });
    expect(res.ok).toBe(false);
    expect(res.errors.some((e) => e.includes('> 10'))).toBe(true);
    expect(res.errors.some((e) => e.includes('rỗng hoặc hỏng'))).toBe(true);
  });
});
