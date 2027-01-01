export const DEFAULT_DESKTOP_API_BASE_URL = 'https://lexiquest-1.onrender.com';
export const HERO_SAVE_BUNDLE_FORMAT = 'lexiquest-save' as const;
export const HERO_SAVE_BUNDLE_SCHEMA_VERSION = 1 as const;

const MAX_SAVE_BUNDLE_BYTES = 5 * 1024 * 1024;
const LEXIQUEST_KEY_PATTERN = /^lexiquest[_-]/i;
const SENSITIVE_KEY_PATTERN =
  /(token|auth|secret|session|password|apikey|api_key|jwt|credential|cookie)/i;
const EXCLUDED_SAVE_KEYS = new Set<string>(['lexiquest_chunk_reload_at']);
const FORBIDDEN_OBJECT_KEYS = new Set<string>([
  '__proto__',
  'constructor',
  'prototype',
]);

export interface ResolveApiUrlEnvOverrides {
  apiBaseUrl?: string;
  isTauri?: boolean;
  defaultDesktopBaseUrl?: string;
}

export interface StorageLike {
  readonly length: number;
  key: (index: number) => string | null;
  getItem: (key: string) => string | null;
  setItem?: (key: string, value: string) => void;
}

export interface HeroSaveBundle {
  format: typeof HERO_SAVE_BUNDLE_FORMAT;
  schemaVersion: typeof HERO_SAVE_BUNDLE_SCHEMA_VERSION;
  exportedAt: string;
  payload: Record<string, string>;
}

export type ParseHeroSaveBundleResult =
  | {
      ok: true;
      bundle: HeroSaveBundle;
      keyCount: number;
    }
  | {
      ok: false;
      error: string;
    };

/**
 * Pure runtime detector for Tauri Desktop WebView environments.
 * Does not import any `@tauri-apps/*` packages so the web bundle stays slim.
 */
export function isTauriDesktop(win?: unknown): boolean {
  const target =
    win !== undefined
      ? win
      : typeof window !== 'undefined'
        ? window
        : undefined;

  if (!target || typeof target !== 'object') {
    return false;
  }

  const candidate = target as Record<string, unknown>;
  return (
    ('__TAURI_INTERNALS__' in candidate &&
      candidate.__TAURI_INTERNALS__ !== undefined) ||
    ('__TAURI__' in candidate && candidate.__TAURI__ !== undefined)
  );
}

/**
 * Resolves an API path for Web (relative `/api/...`), explicit `VITE_API_BASE_URL`,
 * or Tauri Desktop (defaults to the Render backend URL).
 */
export function resolveApiUrl(
  path: string,
  envOverrides?: ResolveApiUrlEnvOverrides | string
): string {
  const trimmedPath = String(path || '').trim();
  if (/^https?:\/\//i.test(trimmedPath)) {
    return trimmedPath;
  }

  const normalizedPath = `/${trimmedPath.replace(/^\/+/, '')}`;

  const envBase =
    typeof import.meta !== 'undefined' &&
    import.meta.env &&
    typeof import.meta.env.VITE_API_BASE_URL === 'string'
      ? import.meta.env.VITE_API_BASE_URL
      : '';

  const rawBase =
    typeof envOverrides === 'string'
      ? envOverrides
      : envOverrides?.apiBaseUrl !== undefined
        ? envOverrides.apiBaseUrl
        : envBase;

  let base = String(rawBase || '')
    .trim()
    .replace(/\/+$/, '');

  const tauriMode =
    typeof envOverrides === 'object' &&
    envOverrides !== null &&
    typeof envOverrides.isTauri === 'boolean'
      ? envOverrides.isTauri
      : isTauriDesktop();

  if (
    !base &&
    tauriMode &&
    typeof envOverrides !== 'string' &&
    envOverrides?.apiBaseUrl === undefined
  ) {
    const fallbackBase =
      envOverrides?.defaultDesktopBaseUrl ?? DEFAULT_DESKTOP_API_BASE_URL;
    base = String(fallbackBase || '')
      .trim()
      .replace(/\/+$/, '');
  }

  return base ? `${base}${normalizedPath}` : normalizedPath;
}

type FullscreenDocument = Document & {
  webkitFullscreenElement?: Element | null;
  webkitExitFullscreen?: () => Promise<void> | void;
};

type FullscreenElement = HTMLElement & {
  webkitRequestFullscreen?: () => Promise<void> | void;
};

/**
 * Checks whether the browser/WebView2 document is currently in fullscreen mode.
 */
export function isFullscreenActive(): boolean {
  if (typeof document === 'undefined') {
    return false;
  }
  const doc = document as FullscreenDocument;
  return Boolean(doc.fullscreenElement || doc.webkitFullscreenElement);
}

/**
 * Safely toggles fullscreen mode using the standard Fullscreen API (with webkit fallback).
 * Returns the target fullscreen state, or the current state if blocked/unsupported.
 */
export async function toggleFullscreen(): Promise<boolean> {
  if (typeof document === 'undefined') {
    return false;
  }

  const doc = document as FullscreenDocument;
  const root = doc.documentElement as FullscreenElement | null;

  try {
    if (isFullscreenActive()) {
      if (typeof doc.exitFullscreen === 'function') {
        await doc.exitFullscreen();
      } else if (typeof doc.webkitExitFullscreen === 'function') {
        await doc.webkitExitFullscreen();
      }
      return isFullscreenActive();
    }

    if (root && typeof root.requestFullscreen === 'function') {
      await root.requestFullscreen();
      return isFullscreenActive();
    }
    if (root && typeof root.webkitRequestFullscreen === 'function') {
      await root.webkitRequestFullscreen();
      return isFullscreenActive();
    }
    return false;
  } catch {
    return isFullscreenActive();
  }
}

/**
 * Generates the standard desktop backup filename: `lexiquest-save-YYYYMMDD.json`.
 */
export function buildDesktopSaveFilename(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `lexiquest-save-${year}${month}${day}.json`;
}

function isExportableSaveKey(key: string): boolean {
  if (!key || FORBIDDEN_OBJECT_KEYS.has(key)) {
    return false;
  }
  if (EXCLUDED_SAVE_KEYS.has(key.toLowerCase())) {
    return false;
  }
  return LEXIQUEST_KEY_PATTERN.test(key) && !SENSITIVE_KEY_PATTERN.test(key);
}

function resolveDefaultStorage(storage?: StorageLike | null): StorageLike | null {
  if (storage !== undefined) {
    return storage;
  }
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage;
    }
  } catch {
    return null;
  }
  return null;
}

/**
 * Collects all LexiQuest localStorage keys (campaign progress, custom language packs,
 * audio mixer settings, etc.) into a portable versioned save bundle.
 */
export function exportHeroSaveBundle(storage?: StorageLike | null): HeroSaveBundle {
  const payload: Record<string, string> = {};
  const target = resolveDefaultStorage(storage);

  if (target) {
    try {
      const totalKeys = Number.isFinite(target.length)
        ? Math.max(0, Math.floor(target.length))
        : 0;
      for (let i = 0; i < totalKeys; i += 1) {
        let key: string | null = null;
        try {
          key = target.key(i);
        } catch {
          key = null;
        }
        if (!key || !isExportableSaveKey(key)) {
          continue;
        }

        let value: string | null = null;
        try {
          value = target.getItem(key);
        } catch {
          value = null;
        }
        if (value !== null) {
          payload[key] = value;
        }
      }
    } catch {
      // Return a valid empty bundle when storage iteration fails.
    }
  }

  return {
    format: HERO_SAVE_BUNDLE_FORMAT,
    schemaVersion: HERO_SAVE_BUNDLE_SCHEMA_VERSION,
    exportedAt: new Date().toISOString(),
    payload,
  };
}

/**
 * Parses and strictly validates an imported LexiQuest save bundle JSON string.
 */
export function parseAndValidateHeroSaveBundle(
  rawJson: string
): ParseHeroSaveBundleResult {
  if (typeof rawJson !== 'string' || !rawJson.trim()) {
    return {
      ok: false,
      error: 'File sao lưu rỗng hoặc không phải văn bản JSON.',
    };
  }

  const byteSize =
    typeof TextEncoder !== 'undefined'
      ? new TextEncoder().encode(rawJson).length
      : rawJson.length;
  if (byteSize > MAX_SAVE_BUNDLE_BYTES) {
    return {
      ok: false,
      error: 'File sao lưu vượt quá giới hạn tối đa 5 MB.',
    };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson);
  } catch {
    return {
      ok: false,
      error: 'Nội dung file không phải định dạng JSON hợp lệ.',
    };
  }

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return {
      ok: false,
      error: 'Cấu trúc file sao lưu phải là một đối tượng JSON.',
    };
  }

  const obj = parsed as Record<string, unknown>;
  if (obj.format !== HERO_SAVE_BUNDLE_FORMAT) {
    return {
      ok: false,
      error: `Sai định dạng file (cần format: "${HERO_SAVE_BUNDLE_FORMAT}").`,
    };
  }

  if (obj.schemaVersion !== HERO_SAVE_BUNDLE_SCHEMA_VERSION) {
    return {
      ok: false,
      error: `Phiên bản schema không được hỗ trợ (cần schemaVersion: ${HERO_SAVE_BUNDLE_SCHEMA_VERSION}).`,
    };
  }

  if (
    !obj.payload ||
    typeof obj.payload !== 'object' ||
    Array.isArray(obj.payload)
  ) {
    return {
      ok: false,
      error: 'Thiếu trường "payload" hợp lệ trong file sao lưu.',
    };
  }

  const rawPayload = obj.payload as Record<string, unknown>;
  const keys = Object.keys(rawPayload);
  if (keys.length === 0) {
    return {
      ok: false,
      error: 'File sao lưu không chứa dữ liệu tiến độ nào (payload rỗng).',
    };
  }

  const normalizedPayload: Record<string, string> = {};
  for (const key of keys) {
    if (!isExportableSaveKey(key)) {
      return {
        ok: false,
        error: `Phát hiện khóa dữ liệu không hợp lệ hoặc không được phép: "${key}".`,
      };
    }

    const rawVal = rawPayload[key];
    if (typeof rawVal === 'string') {
      normalizedPayload[key] = rawVal;
    } else if (rawVal !== null && typeof rawVal === 'object') {
      try {
        normalizedPayload[key] = JSON.stringify(rawVal);
      } catch {
        return {
          ok: false,
          error: `Không thể chuyển đổi giá trị của khóa "${key}".`,
        };
      }
    } else {
      return {
        ok: false,
        error: `Giá trị của khóa "${key}" phải là chuỗi hoặc đối tượng JSON.`,
      };
    }
  }

  if ('lexiquest_save_v2' in normalizedPayload) {
    try {
      const heroParsed: unknown = JSON.parse(
        normalizedPayload.lexiquest_save_v2
      );
      if (
        !heroParsed ||
        typeof heroParsed !== 'object' ||
        Array.isArray(heroParsed)
      ) {
        return {
          ok: false,
          error: 'Dữ liệu tiến độ chính (lexiquest_save_v2) bị hỏng.',
        };
      }
    } catch {
      return {
        ok: false,
        error: 'Dữ liệu tiến độ chính (lexiquest_save_v2) không phải JSON hợp lệ.',
      };
    }
  }

  const optionalWave36ObjectKeys = [
    'lexiquest_fsrs_memory_v1',
    'lexiquest_parallel_elo_v1',
    'lexiquest_affix_overrides_v1',
    'lexiquest_daily_loop_v1',
    'lexiquest_input_prefs_v1',
    'lexiquest_a11y_prefs_v1',
  ] as const;
  for (const w36Key of optionalWave36ObjectKeys) {
    if (w36Key in normalizedPayload) {
      try {
        const parsedKey: unknown = JSON.parse(normalizedPayload[w36Key]);
        if (
          !parsedKey ||
          typeof parsedKey !== 'object' ||
          Array.isArray(parsedKey)
        ) {
          return {
            ok: false,
            error: `Dữ liệu phụ (${w36Key}) bị hỏng hoặc sai cấu trúc.`,
          };
        }
      } catch {
        return {
          ok: false,
          error: `Dữ liệu phụ (${w36Key}) không phải JSON hợp lệ.`,
        };
      }
    }
  }

  const exportedAt =
    typeof obj.exportedAt === 'string' && obj.exportedAt.trim()
      ? obj.exportedAt
      : new Date().toISOString();

  return {
    ok: true,
    bundle: {
      format: HERO_SAVE_BUNDLE_FORMAT,
      schemaVersion: HERO_SAVE_BUNDLE_SCHEMA_VERSION,
      exportedAt,
      payload: normalizedPayload,
    },
    keyCount: Object.keys(normalizedPayload).length,
  };
}

/**
 * Safely writes a validated HeroSaveBundle into localStorage and returns the number of keys applied.
 */
export function applyHeroSaveBundle(
  bundle: HeroSaveBundle,
  storage?: Pick<Storage, 'setItem'> | null
): number {
  const target =
    storage !== undefined
      ? storage
      : typeof window !== 'undefined' && window.localStorage
        ? window.localStorage
        : null;

  if (!target || typeof target.setItem !== 'function') {
    return 0;
  }

  let appliedCount = 0;
  for (const [key, value] of Object.entries(bundle.payload)) {
    if (!isExportableSaveKey(key) || typeof value !== 'string') {
      continue;
    }
    target.setItem(key, value);
    appliedCount += 1;
  }
  return appliedCount;
}
