export const CHUNK_RELOAD_STORAGE_KEY = 'lexiquest_chunk_reload_at';
export const DEFAULT_CHUNK_RELOAD_COOLDOWN_MS = 30_000;

export type StorageLike = Pick<Storage, 'getItem' | 'setItem'>;

export interface ServiceWorkerRegistrationLike {
  unregister: () => Promise<boolean>;
}

export interface PwaCleanupEnv {
  navigator?: {
    serviceWorker?: {
      getRegistrations?: () => Promise<readonly ServiceWorkerRegistrationLike[]>;
    };
  };
  caches?: {
    keys?: () => Promise<string[]>;
    delete?: (cacheName: string) => Promise<boolean>;
  };
}

export interface PwaCleanupResult {
  unregisteredCount: number;
  deletedCaches: string[];
}

const CHUNK_ERROR_PATTERN =
  /ChunkLoadError|Loading chunk .* failed|Failed to fetch dynamically imported module|Importing a module script failed|error loading dynamically imported module/i;

const STALE_CACHE_NAME_PATTERN = /workbox|precache/i;

/**
 * Pure cooldown guard preventing infinite reload loops when dynamic chunks fail to load.
 */
export function shouldAttemptChunkReload(
  storage: StorageLike | null | undefined,
  nowMs: number = Date.now(),
  cooldownMs: number = DEFAULT_CHUNK_RELOAD_COOLDOWN_MS
): boolean {
  if (!storage || !Number.isFinite(nowMs)) {
    return false;
  }

  try {
    const raw = storage.getItem(CHUNK_RELOAD_STORAGE_KEY);
    if (raw !== null && raw !== '') {
      const lastAttempt = Number(raw);
      if (Number.isFinite(lastAttempt) && nowMs - lastAttempt < cooldownMs) {
        return false;
      }
    }
    storage.setItem(CHUNK_RELOAD_STORAGE_KEY, String(nowMs));
    return true;
  } catch {
    return false;
  }
}

export function isChunkLoadErrorMessage(message: unknown): boolean {
  if (typeof message === 'string') {
    return CHUNK_ERROR_PATTERN.test(message);
  }
  if (message && typeof message === 'object' && 'message' in message) {
    const nested = (message as { message?: unknown }).message;
    return typeof nested === 'string' && CHUNK_ERROR_PATTERN.test(nested);
  }
  return false;
}

/**
 * Unregisters active Service Workers and deletes Workbox/precache caches without touching localStorage.
 */
export async function clearStaleServiceWorkersAndCaches(
  env?: PwaCleanupEnv
): Promise<PwaCleanupResult> {
  let unregisteredCount = 0;
  const deletedCaches: string[] = [];

  const nav =
    env?.navigator ??
    (typeof navigator !== 'undefined'
      ? (navigator as unknown as PwaCleanupEnv['navigator'])
      : undefined);
  const cacheStorage =
    env?.caches ??
    (typeof caches !== 'undefined'
      ? (caches as unknown as PwaCleanupEnv['caches'])
      : undefined);

  try {
    const getRegistrations = nav?.serviceWorker?.getRegistrations;
    if (typeof getRegistrations === 'function') {
      const registrations = await getRegistrations.call(nav!.serviceWorker);
      if (Array.isArray(registrations) && registrations.length > 0) {
        const results = await Promise.allSettled(
          registrations.map((reg) => reg.unregister())
        );
        for (const result of results) {
          if (result.status === 'fulfilled' && result.value) {
            unregisteredCount += 1;
          }
        }
      }
    }
  } catch {
    // Ignore unsupported or restricted ServiceWorker environments (e.g. jsdom, private browsing).
  }

  try {
    const listKeys = cacheStorage?.keys;
    const deleteCache = cacheStorage?.delete;
    if (typeof listKeys === 'function' && typeof deleteCache === 'function') {
      const keys = await listKeys.call(cacheStorage);
      const staleKeys = Array.isArray(keys)
        ? keys.filter(
            (key) =>
              typeof key === 'string' && STALE_CACHE_NAME_PATTERN.test(key)
          )
        : [];
      if (staleKeys.length > 0) {
        const results = await Promise.allSettled(
          staleKeys.map(async (key) => {
            const removed = await deleteCache.call(cacheStorage, key);
            return removed ? key : null;
          })
        );
        for (const result of results) {
          if (result.status === 'fulfilled' && result.value) {
            deletedCaches.push(result.value);
          }
        }
      }
    }
  } catch {
    // Ignore unsupported CacheStorage environments.
  }

  return { unregisteredCount, deletedCaches };
}

function getRecoveryStorage(): StorageLike | null {
  if (typeof window === 'undefined') return null;
  try {
    return window.sessionStorage;
  } catch {
    try {
      return window.localStorage;
    } catch {
      return null;
    }
  }
}

/**
 * Installs global handlers for Vite preload errors and stale dynamic chunk failures.
 */
export function installChunkRecoveryHandler(): () => void {
  if (typeof window === 'undefined') {
    return () => {};
  }

  let recovering = false;

  const triggerRecovery = () => {
    if (recovering) return;
    const storage = getRecoveryStorage();
    if (
      !shouldAttemptChunkReload(
        storage,
        Date.now(),
        DEFAULT_CHUNK_RELOAD_COOLDOWN_MS
      )
    ) {
      return;
    }
    recovering = true;
    void clearStaleServiceWorkersAndCaches().finally(() => {
      window.location.reload();
    });
  };

  const handleVitePreloadError = (event: Event) => {
    event.preventDefault();
    triggerRecovery();
  };

  const handleWindowError = (event: ErrorEvent) => {
    const errName =
      event.error && typeof event.error === 'object'
        ? (event.error as { name?: unknown }).name
        : undefined;
    if (
      errName === 'ChunkLoadError' ||
      isChunkLoadErrorMessage(event.error) ||
      isChunkLoadErrorMessage(event.message)
    ) {
      triggerRecovery();
    }
  };

  const handleUnhandledRejection = (event: PromiseRejectionEvent) => {
    const reason = event.reason;
    const reasonName =
      reason && typeof reason === 'object'
        ? (reason as { name?: unknown }).name
        : undefined;
    if (
      reasonName === 'ChunkLoadError' ||
      isChunkLoadErrorMessage(reason)
    ) {
      triggerRecovery();
    }
  };

  window.addEventListener('vite:preloadError', handleVitePreloadError);
  window.addEventListener('error', handleWindowError);
  window.addEventListener('unhandledrejection', handleUnhandledRejection);

  return () => {
    window.removeEventListener('vite:preloadError', handleVitePreloadError);
    window.removeEventListener('error', handleWindowError);
    window.removeEventListener('unhandledrejection', handleUnhandledRejection);
  };
}
