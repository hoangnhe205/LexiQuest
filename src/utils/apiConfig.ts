const DEFAULT_API_BASE_URL = '';

/**
 * Chuẩn hóa chuỗi API base URL, loại bỏ toàn bộ dấu `/` ở cuối.
 * Mặc định trả về `''` khi chạy chung origin trên Render.
 */
export function getApiBaseUrl(overrideBase?: string): string {
  const envBase =
    typeof import.meta !== 'undefined' &&
    import.meta.env &&
    typeof import.meta.env.VITE_API_BASE_URL === 'string'
      ? import.meta.env.VITE_API_BASE_URL
      : DEFAULT_API_BASE_URL;

  const raw = overrideBase !== undefined ? overrideBase : envBase;
  return String(raw || '')
    .trim()
    .replace(/\/+$/, '');
}

/**
 * Ghép `getApiBaseUrl()` với `path` để hỗ trợ cả Render (same-origin),
 * Android Capacitor và HTML5 itch.io (cross-origin).
 */
export function apiUrl(path: string, overrideBase?: string): string {
  const trimmedPath = String(path || '').trim();
  if (/^https?:\/\//i.test(trimmedPath)) {
    return trimmedPath;
  }

  const normalizedPath = trimmedPath.startsWith('/')
    ? trimmedPath
    : `/${trimmedPath}`;
  const base = getApiBaseUrl(overrideBase);
  return base ? `${base}${normalizedPath}` : normalizedPath;
}
