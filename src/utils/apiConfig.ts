import { resolveApiUrl } from './desktopRuntime';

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
 * Ghép base URL với `path` để hỗ trợ cả Render (same-origin),
 * Android Capacitor, HTML5 itch.io và Desktop Tauri v2 (cross-origin).
 */
export function apiUrl(path: string, overrideBase?: string): string {
  return resolveApiUrl(path, overrideBase);
}
