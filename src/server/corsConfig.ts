import type { RequestHandler } from 'express';

const CORS_ALLOWED_METHODS = 'GET,POST,PUT,DELETE,OPTIONS';
const CORS_ALLOWED_HEADERS = 'Content-Type,Authorization';

function normalizeOriginEntry(raw: string): string {
  return raw.trim().replace(/\/+$/, '');
}

function matchesCustomPattern(
  originLower: string,
  hostnameLower: string,
  protocolLower: string,
  patternRaw: string
): boolean {
  const pattern = normalizeOriginEntry(patternRaw).toLowerCase();
  if (!pattern) return false;

  if (pattern === '*') return true;
  if (originLower === pattern) return true;

  // Hỗ trợ dạng wildcard như `*.example.com` hoặc `https://*.example.com`
  if (pattern.startsWith('https://*.') || pattern.startsWith('http://*.')) {
    const schemeEnd = pattern.indexOf('://');
    const expectedProtocol = `${pattern.slice(0, schemeEnd)}:`;
    const suffix = pattern.slice(schemeEnd + 5); // bỏ `://*.` -> còn `example.com`
    return (
      protocolLower === expectedProtocol &&
      (hostnameLower === suffix || hostnameLower.endsWith(`.${suffix}`))
    );
  }

  if (pattern.startsWith('*.')) {
    const suffix = pattern.slice(2);
    return hostnameLower === suffix || hostnameLower.endsWith(`.${suffix}`);
  }

  return hostnameLower === pattern;
}

/**
 * Hàm thuần kiểm tra origin có được phép gọi API cross-origin (Render, itch.io, Capacitor) hay không.
 */
export function isAllowedCorsOrigin(
  origin?: string | null,
  extraEnv?: string
): boolean {
  if (!origin || !origin.trim()) {
    return true;
  }

  const trimmed = normalizeOriginEntry(origin);
  if (!trimmed) {
    return true;
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return false;
  }

  const originLower = trimmed.toLowerCase();
  const protocolLower = parsed.protocol.toLowerCase();
  const hostnameLower = parsed.hostname.toLowerCase();

  // Danh sách tùy biến từ ALLOWED_ORIGINS (phân tách bởi dấu phẩy)
  const rawExtra =
    extraEnv !== undefined ? extraEnv : process.env.ALLOWED_ORIGINS ?? '';
  if (rawExtra.trim()) {
    const entries = rawExtra.split(',').map((s) => s.trim()).filter(Boolean);
    for (const entry of entries) {
      if (
        matchesCustomPattern(originLower, hostnameLower, protocolLower, entry)
      ) {
        return true;
      }
    }
  }

  if (protocolLower === 'capacitor:' && hostnameLower === 'localhost') {
    return true;
  }
  if (protocolLower === 'ionic:' && hostnameLower === 'localhost') {
    return true;
  }
  if (protocolLower === 'tauri:' && hostnameLower === 'localhost') {
    return true;
  }
  if (
    (protocolLower === 'http:' || protocolLower === 'https:') &&
    hostnameLower === 'tauri.localhost'
  ) {
    return true;
  }
  if (
    (protocolLower === 'http:' || protocolLower === 'https:') &&
    (hostnameLower === 'localhost' || hostnameLower === '127.0.0.1')
  ) {
    return true;
  }

  if (protocolLower === 'https:') {
    if (
      hostnameLower === 'onrender.com' ||
      hostnameLower.endsWith('.onrender.com')
    ) {
      return true;
    }
    if (hostnameLower === 'itch.io' || hostnameLower.endsWith('.itch.io')) {
      return true;
    }
    if (hostnameLower === 'itch.zone' || hostnameLower.endsWith('.itch.zone')) {
      return true;
    }
    if (hostnameLower.endsWith('.ssl.hwcdn.net')) {
      return true;
    }
  }

  return false;
}

/**
 * Kiểm tra origin đến từ tiện ích trình duyệt Chrome / Chromium (`chrome-extension://<id>`).
 */
export function isChromeExtensionOrigin(origin?: string | null): boolean {
  if (!origin || !origin.trim()) return false;
  try {
    const parsed = new URL(normalizeOriginEntry(origin));
    return (
      parsed.protocol.toLowerCase() === 'chrome-extension:' &&
      /^[a-z0-9]{16,64}$/i.test(parsed.hostname)
    );
  } catch {
    return false;
  }
}

/**
 * Kiểm tra đường dẫn request có thuộc nhóm `/api/captured-words*` hay không.
 */
export function isCapturedWordsRoutePath(reqPath?: string | null): boolean {
  if (!reqPath) return false;
  const cleanPath = reqPath.split('?')[0].trim();
  return (
    cleanPath === '/api/captured-words' ||
    cleanPath.startsWith('/api/captured-words/')
  );
}

/**
 * Kiểm tra CORS theo cả origin và đường dẫn request:
 * - Giữ nguyên chính sách `isAllowedCorsOrigin` cho toàn bộ API hiện có.
 * - Mở thêm `chrome-extension://*` riêng cho nhóm `/api/captured-words*`.
 */
export function isAllowedCorsOriginForPath(
  origin?: string | null,
  reqPath?: string | null,
  extraEnv?: string
): boolean {
  if (isAllowedCorsOrigin(origin, extraEnv)) {
    return true;
  }
  if (isCapturedWordsRoutePath(reqPath) && isChromeExtensionOrigin(origin)) {
    return true;
  }
  return false;
}

/**
 * Express middleware xử lý CORS & OPTIONS preflight cho web, itch.io, Capacitor Android
 * và `chrome-extension://*` trên nhóm route `/api/captured-words*`.
 */
export function createCorsMiddleware(): RequestHandler {
  return (req, res, next) => {
    const originHeader = req.headers.origin;
    const origin = Array.isArray(originHeader)
      ? originHeader[0]
      : originHeader;

    const reqPath = req.originalUrl || req.url || req.path || '';
    const allowed = isAllowedCorsOriginForPath(origin, reqPath);

    if (origin && allowed) {
      res.setHeader('Access-Control-Allow-Origin', origin);
      res.setHeader('Vary', 'Origin');
      res.setHeader('Access-Control-Allow-Methods', CORS_ALLOWED_METHODS);
      res.setHeader('Access-Control-Allow-Headers', CORS_ALLOWED_HEADERS);
    }

    if (req.method === 'OPTIONS') {
      if (origin && !allowed) {
        return res.status(403).json({ error: 'CORS origin not allowed' });
      }
      return res.status(204).end();
    }

    next();
  };
}
