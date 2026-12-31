import type { NextFunction, Request, RequestHandler, Response } from 'express';

export const DEFAULT_TTS_CACHE_MAX_SIZE = 120;
export const DEFAULT_TTS_CACHE_TTL_MS = 24 * 60 * 60 * 1000; // 24 giờ

export const TTS_RATE_LIMIT_MAX_REQUESTS = 40;
export const TTS_RATE_LIMIT_WINDOW_MS = 60 * 1000; // 1 phút

export const AI_RATE_LIMIT_MAX_REQUESTS = 20;
export const AI_RATE_LIMIT_WINDOW_MS = 60 * 1000; // 1 phút

export interface TtsCacheEntry {
  audioBuffer: Buffer;
  audioBase64: string;
  mimeType: string;
}

export interface LruTtlCacheOptions {
  maxSize?: number;
  ttlMs?: number;
  now?: () => number;
}

interface InternalCacheRecord<V> {
  value: V;
  expiresAt: number;
}

/**
 * Chuẩn hóa khóa cache TTS theo từ/câu viết thường, tên giọng đọc và ngôn ngữ (tương thích ngược với en-US).
 */
export function normalizeTtsCacheKey(
  text: string,
  voiceName = 'Kore',
  lang?: string
): string {
  const normalizedVoice = String(voiceName || 'Kore').trim().toLowerCase();
  const normalizedLang = String(lang || '').trim().toLowerCase();
  const normalizedText = String(text || '')
    .trim()
    .replace(/\s+/g, ' ')
    .toLowerCase();
  if (!normalizedLang || normalizedLang === 'en-us') {
    return `${normalizedVoice}::${normalizedText}`;
  }
  return `${normalizedVoice}::${normalizedLang}::${normalizedText}`;
}

/**
 * Bộ nhớ đệm LRU gọn nhẹ có thời gian sống (TTL), không phụ thuộc thư viện ngoài.
 * Tận dụng thứ tự chèn của JavaScript Map để thao tác get/set/evict trong O(1).
 */
export class LruTtlCache<V> {
  public readonly maxSize: number;
  public readonly ttlMs: number;
  private readonly now: () => number;
  private readonly store = new Map<string, InternalCacheRecord<V>>();

  constructor(options: LruTtlCacheOptions = {}) {
    this.maxSize = Math.max(1, Math.floor(options.maxSize ?? DEFAULT_TTS_CACHE_MAX_SIZE));
    this.ttlMs = Math.max(1, Math.floor(options.ttlMs ?? DEFAULT_TTS_CACHE_TTL_MS));
    this.now = options.now ?? (() => Date.now());
  }

  public get(key: string): V | undefined {
    const record = this.store.get(key);
    if (!record) return undefined;

    if (this.now() >= record.expiresAt) {
      this.store.delete(key);
      return undefined;
    }

    // Làm mới vị trí LRU: xóa rồi chèn lại vào cuối Map
    this.store.delete(key);
    this.store.set(key, record);
    return record.value;
  }

  public set(key: string, value: V): void {
    const currentTime = this.now();
    if (this.store.has(key)) {
      this.store.delete(key);
    }

    this.store.set(key, {
      value,
      expiresAt: currentTime + this.ttlMs,
    });

    if (this.store.size > this.maxSize) {
      this.pruneExpired(currentTime);
    }

    while (this.store.size > this.maxSize) {
      const oldestKey = this.store.keys().next().value;
      if (oldestKey === undefined) break;
      this.store.delete(oldestKey);
    }
  }

  public has(key: string): boolean {
    const record = this.store.get(key);
    if (!record) return false;
    if (this.now() >= record.expiresAt) {
      this.store.delete(key);
      return false;
    }
    return true;
  }

  public delete(key: string): boolean {
    return this.store.delete(key);
  }

  public clear(): void {
    this.store.clear();
  }

  public pruneExpired(currentTime: number = this.now()): number {
    let removed = 0;
    for (const [key, record] of this.store.entries()) {
      if (currentTime >= record.expiresAt) {
        this.store.delete(key);
        removed += 1;
      }
    }
    return removed;
  }

  public get size(): number {
    this.pruneExpired();
    return this.store.size;
  }
}

export interface RateLimitOptions {
  maxRequests: number;
  windowMs: number;
  message?: string;
  now?: () => number;
  limiter?: SlidingWindowRateLimiter;
}

export interface RateLimitCheckResult {
  allowed: boolean;
  limit: number;
  remaining: number;
  retryAfterSec: number;
  resetAt: number;
}

/**
 * Bộ giới hạn tần suất theo cửa sổ trượt (in-memory sliding window) theo IP.
 */
export class SlidingWindowRateLimiter {
  public readonly maxRequests: number;
  public readonly windowMs: number;
  private readonly now: () => number;
  private readonly hits = new Map<string, number[]>();

  constructor(options: { maxRequests: number; windowMs: number; now?: () => number }) {
    this.maxRequests = Math.max(1, Math.floor(options.maxRequests));
    this.windowMs = Math.max(1, Math.floor(options.windowMs));
    this.now = options.now ?? (() => Date.now());
  }

  public check(ipKey: string, nowMs: number = this.now()): RateLimitCheckResult {
    const key = ipKey.trim() || 'unknown';
    const existing = this.hits.get(key) ?? [];
    const recent = existing.filter((ts) => nowMs - ts < this.windowMs);

    if (recent.length >= this.maxRequests) {
      const oldest = recent[0];
      const resetAt = oldest + this.windowMs;
      const retryAfterSec = Math.max(1, Math.ceil((resetAt - nowMs) / 1000));
      this.hits.set(key, recent);
      return {
        allowed: false,
        limit: this.maxRequests,
        remaining: 0,
        retryAfterSec,
        resetAt,
      };
    }

    recent.push(nowMs);
    this.hits.set(key, recent);

    // Dọn bớt các IP đã hết hạn khi bản đồ lớn để tránh phình bộ nhớ
    if (this.hits.size > 1000) {
      this.prune(nowMs);
    }

    return {
      allowed: true,
      limit: this.maxRequests,
      remaining: Math.max(0, this.maxRequests - recent.length),
      retryAfterSec: 0,
      resetAt: recent[0] + this.windowMs,
    };
  }

  public prune(nowMs: number = this.now()): void {
    for (const [key, timestamps] of this.hits.entries()) {
      const active = timestamps.filter((ts) => nowMs - ts < this.windowMs);
      if (active.length === 0) {
        this.hits.delete(key);
      } else {
        this.hits.set(key, active);
      }
    }
  }

  public reset(ipKey?: string): void {
    if (ipKey !== undefined) {
      this.hits.delete(ipKey.trim() || 'unknown');
    } else {
      this.hits.clear();
    }
  }
}

export function extractClientIp(req: Request): string {
  if (typeof req.ip === 'string' && req.ip.trim()) {
    return req.ip.trim();
  }
  const forwarded = req.headers?.['x-forwarded-for'];
  if (typeof forwarded === 'string' && forwarded.trim()) {
    return forwarded.split(',')[0].trim();
  }
  if (Array.isArray(forwarded) && forwarded[0]) {
    return String(forwarded[0]).trim();
  }
  return req.socket?.remoteAddress || 'unknown';
}

/**
 * Tạo Express middleware giới hạn tần suất theo IP, trả HTTP 429 kèm thông báo tiếng Việt thân thiện.
 */
export function createRateLimitMiddleware(options: RateLimitOptions): RequestHandler {
  const limiter =
    options.limiter ??
    new SlidingWindowRateLimiter({
      maxRequests: options.maxRequests,
      windowMs: options.windowMs,
      now: options.now,
    });

  return (req: Request, res: Response, next: NextFunction) => {
    const ip = extractClientIp(req);
    const result = limiter.check(ip);

    res.setHeader('X-RateLimit-Limit', String(result.limit));
    res.setHeader('X-RateLimit-Remaining', String(result.remaining));

    if (!result.allowed) {
      res.setHeader('Retry-After', String(result.retryAfterSec));
      const baseMsg =
        options.message ??
        'Bạn đang gửi yêu cầu quá nhanh. Vui lòng chờ một chút rồi thử lại nhé!';
      res.status(429).json({
        error: `${baseMsg} (Thử lại sau ${result.retryAfterSec} giây)`,
        retryAfterSec: result.retryAfterSec,
      });
      return;
    }

    next();
  };
}

export const ttsAudioCache = new LruTtlCache<TtsCacheEntry>({
  maxSize: DEFAULT_TTS_CACHE_MAX_SIZE,
  ttlMs: DEFAULT_TTS_CACHE_TTL_MS,
});
