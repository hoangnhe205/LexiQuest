export interface SaveStorageLike {
  readonly length: number;
  key: (index: number) => string | null;
  getItem: (key: string) => string | null;
}

export interface HeroSaveBackupPayload {
  exportedAt: string;
  appVersion: '2.0';
  entries: Record<string, unknown>;
}

export interface SanitizedCrashReport {
  name: string;
  message: string;
  stackLines: string[];
  componentStackLines: string[];
  formattedText: string;
}

const SENSITIVE_KEY_PATTERN =
  /(token|auth|secret|session|password|apikey|api_key|jwt|credential|cookie)/i;
const LEXIQUEST_KEY_PATTERN = /^lexiquest[_-]/i;

const MAX_STACK_LINES = 8;

function resolveStorage(storage?: SaveStorageLike | null): SaveStorageLike | null {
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
 * Extracts LexiQuest progress keys from storage (skipping token/auth keys)
 * and serializes them into a portable v2.0 JSON backup string.
 */
export function extractHeroSavePayload(storage?: SaveStorageLike | null): string {
  const entries: Record<string, unknown> = {};
  const targetStorage = resolveStorage(storage);

  if (targetStorage) {
    try {
      const totalKeys = Number.isFinite(targetStorage.length)
        ? Math.max(0, Math.floor(targetStorage.length))
        : 0;
      for (let i = 0; i < totalKeys; i += 1) {
        let key: string | null = null;
        try {
          key = targetStorage.key(i);
        } catch {
          key = null;
        }
        if (!key || !LEXIQUEST_KEY_PATTERN.test(key) || SENSITIVE_KEY_PATTERN.test(key)) {
          continue;
        }

        let raw: string | null = null;
        try {
          raw = targetStorage.getItem(key);
        } catch {
          raw = null;
        }
        if (raw === null) {
          continue;
        }

        const trimmed = raw.trim();
        if (trimmed.startsWith('{') || trimmed.startsWith('[')) {
          try {
            entries[key] = JSON.parse(raw);
          } catch {
            entries[key] = raw;
          }
        } else {
          entries[key] = raw;
        }
      }
    } catch {
      // Return valid JSON payload even if storage iteration fails.
    }
  }

  const payload: HeroSaveBackupPayload = {
    exportedAt: new Date().toISOString(),
    appVersion: '2.0',
    entries,
  };

  return JSON.stringify(payload, null, 2);
}

/**
 * Redacts Bearer tokens, JWTs, API keys, and credential parameters from crash text.
 */
export function redactSensitiveText(input: string): string {
  if (!input) return '';
  return input
    .replace(/Bearer\s+[A-Za-z0-9\-._~+/]+=*/gi, 'Bearer [REDACTED]')
    .replace(/eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+(?:\.[A-Za-z0-9_-]*)?/g, '[REDACTED_JWT]')
    .replace(/AIza[0-9A-Za-z_-]{20,}/g, '[REDACTED_API_KEY]')
    .replace(/sk-[0-9A-Za-z_-]{16,}/g, '[REDACTED_API_KEY]')
    .replace(
      /((?:api[_-]?key|apikey|access[_-]?token|refresh[_-]?token|auth[_-]?token|token|secret|authorization)\s*[:=]\s*["']?)([^"'\s&;,)}\]]+)(["']?)/gi,
      '$1[REDACTED]$3'
    );
}

function toCappedSanitizedLines(raw?: string | null): string[] {
  if (typeof raw !== 'string' || !raw.trim()) {
    return [];
  }
  return raw
    .split(/\r?\n/)
    .map((line) => redactSensitiveText(line.trim()))
    .filter((line) => line.length > 0)
    .slice(0, MAX_STACK_LINES);
}

/**
 * Extracts error name, message, and up to 8 stack lines with secrets scrubbed.
 */
export function sanitizeCrashReport(
  error: unknown,
  componentStack?: string | null
): SanitizedCrashReport {
  let rawName = 'Error';
  let rawMessage = 'Unknown application error';
  let rawStack = '';

  if (error instanceof Error) {
    rawName = error.name || 'Error';
    rawMessage = error.message || 'Unknown application error';
    rawStack = typeof error.stack === 'string' ? error.stack : '';
  } else if (typeof error === 'string') {
    rawMessage = error || 'Unknown application error';
  } else if (error && typeof error === 'object') {
    const errObj = error as { name?: unknown; message?: unknown; stack?: unknown };
    if (typeof errObj.name === 'string' && errObj.name.trim()) {
      rawName = errObj.name;
    }
    if (typeof errObj.message === 'string' && errObj.message.trim()) {
      rawMessage = errObj.message;
    } else {
      try {
        rawMessage = JSON.stringify(error);
      } catch {
        rawMessage = String(error);
      }
    }
    if (typeof errObj.stack === 'string') {
      rawStack = errObj.stack;
    }
  }

  const name = redactSensitiveText(rawName).slice(0, 120) || 'Error';
  const message =
    redactSensitiveText(rawMessage).slice(0, 500) || 'Unknown application error';
  const stackLines = toCappedSanitizedLines(rawStack);
  const componentStackLines = toCappedSanitizedLines(componentStack);

  const sections: string[] = [`[${name}]: ${message}`];
  if (stackLines.length > 0) {
    sections.push(`Stack:\n${stackLines.join('\n')}`);
  }
  if (componentStackLines.length > 0) {
    sections.push(`Component Stack:\n${componentStackLines.join('\n')}`);
  }

  return {
    name,
    message,
    stackLines,
    componentStackLines,
    formattedText: sections.join('\n\n'),
  };
}

/**
 * Generates the standard backup filename: lexiquest-save-backup-YYYYMMDD.json.
 */
export function buildBackupFilename(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `lexiquest-save-backup-${year}${month}${day}.json`;
}

/**
 * Safely triggers a JSON file download in browser environments.
 */
export function triggerJsonDownload(filename: string, jsonContent: string): boolean {
  if (
    typeof document === 'undefined' ||
    typeof Blob === 'undefined' ||
    typeof URL === 'undefined' ||
    typeof URL.createObjectURL !== 'function'
  ) {
    return false;
  }

  try {
    const blob = new Blob([jsonContent], {
      type: 'application/json;charset=utf-8',
    });
    const objectUrl = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = objectUrl;
    link.download = filename;
    link.style.display = 'none';
    const container = document.body ?? document.documentElement;
    if (container && typeof container.appendChild === 'function') {
      container.appendChild(link);
      link.click();
      container.removeChild(link);
    } else {
      link.click();
    }
    if (typeof URL.revokeObjectURL === 'function') {
      URL.revokeObjectURL(objectUrl);
    }
    return true;
  } catch {
    return false;
  }
}
