import type { NextFunction, Request, Response } from 'express';
import { describe, expect, it, vi } from 'vitest';
import {
  DEFAULT_TTS_CACHE_MAX_SIZE,
  DEFAULT_TTS_CACHE_TTL_MS,
  LruTtlCache,
  SlidingWindowRateLimiter,
  createRateLimitMiddleware,
  normalizeTtsCacheKey,
} from '../ttsCache';

function createMockExpressReqRes(ip: string) {
  const headers: Record<string, string> = {};
  const setHeader = vi.fn((name: string, value: string) => {
    headers[name.toLowerCase()] = String(value);
  });
  const json = vi.fn();
  const status = vi.fn().mockReturnValue({ json });
  const req = {
    ip,
    headers: {},
    socket: { remoteAddress: ip },
  } as unknown as Request;
  const res = {
    setHeader,
    status,
    json,
  } as unknown as Response;
  const next = vi.fn() as unknown as NextFunction;

  return { req, res, next, status, json, setHeader, headers };
}

describe('normalizeTtsCacheKey', () => {
  it('chuẩn hóa khóa theo từ viết thường, gọn khoảng trắng và giọng đọc', () => {
    const k1 = normalizeTtsCacheKey('  Hello   World  ', 'Kore');
    const k2 = normalizeTtsCacheKey('hello world', 'kore');
    const k3 = normalizeTtsCacheKey('hello world', 'Puck');

    expect(k1).toBe('kore::hello world');
    expect(k1).toBe(k2);
    expect(k1).not.toBe(k3);
  });
});

describe('LruTtlCache', () => {
  it('dùng mặc định maxSize = 120 và ttlMs = 24 giờ', () => {
    const cache = new LruTtlCache<Buffer>();
    expect(cache.maxSize).toBe(DEFAULT_TTS_CACHE_MAX_SIZE);
    expect(cache.maxSize).toBe(120);
    expect(cache.ttlMs).toBe(DEFAULT_TTS_CACHE_TTL_MS);
    expect(cache.ttlMs).toBe(24 * 60 * 60 * 1000);
  });

  it('lưu và trả về đúng giá trị Buffer/chuỗi khi còn hạn', () => {
    let clock = 1_000_000;
    const cache = new LruTtlCache<Buffer>({
      maxSize: 5,
      ttlMs: 10_000,
      now: () => clock,
    });

    const buf = Buffer.from('RIFF-wav-payload');
    cache.set('kore::challenge', buf);

    expect(cache.has('kore::challenge')).toBe(true);
    expect(cache.get('kore::challenge')).toEqual(buf);
    expect(cache.size).toBe(1);
    expect(cache.get('kore::missing')).toBeUndefined();
  });

  it('tự đẩy mục ít dùng gần nhất (LRU) khi vượt quá maxSize', () => {
    let clock = 1_000_000;
    const cache = new LruTtlCache<string>({
      maxSize: 3,
      ttlMs: 60_000,
      now: () => clock,
    });

    cache.set('k1', 'v1');
    cache.set('k2', 'v2');
    cache.set('k3', 'v3');

    // Truy cập k1 để k1 trở thành mục mới dùng gần nhất -> k2 là mục cũ nhất
    expect(cache.get('k1')).toBe('v1');

    // Thêm k4 -> vượt quá maxSize = 3 -> phải đẩy k2
    cache.set('k4', 'v4');

    expect(cache.size).toBe(3);
    expect(cache.get('k2')).toBeUndefined();
    expect(cache.get('k1')).toBe('v1');
    expect(cache.get('k3')).toBe('v3');
    expect(cache.get('k4')).toBe('v4');
  });

  it('hết hạn chính xác theo ttlMs và tự dọn mục quá hạn', () => {
    let clock = 5_000_000;
    const cache = new LruTtlCache<string>({
      maxSize: 10,
      ttlMs: 5_000,
      now: () => clock,
    });

    cache.set('kore::resilient', 'audio-base64');

    // Trước mốc hết hạn 1ms vẫn phải HIT
    clock += 4_999;
    expect(cache.has('kore::resilient')).toBe(true);
    expect(cache.get('kore::resilient')).toBe('audio-base64');

    // Đúng mốc hết hạn (tổng 5000ms từ lúc set) phải MISS
    clock += 1;
    expect(cache.has('kore::resilient')).toBe(false);
    expect(cache.get('kore::resilient')).toBeUndefined();
    expect(cache.size).toBe(0);
  });

  it('cập nhật lại TTL khi ghi đè cùng một khóa', () => {
    let clock = 10_000;
    const cache = new LruTtlCache<string>({
      maxSize: 5,
      ttlMs: 1_000,
      now: () => clock,
    });

    cache.set('k1', 'old');
    clock += 800;
    cache.set('k1', 'new');
    clock += 500; // 1300ms từ lần đầu, nhưng mới 500ms từ lần cập nhật

    expect(cache.get('k1')).toBe('new');
  });
});

describe('SlidingWindowRateLimiter & createRateLimitMiddleware', () => {
  it('cho phép request trong ngưỡng, chặn khi vượt giới hạn và mở lại sau cửa sổ thời gian', () => {
    let clock = 1_000_000;
    const limiter = new SlidingWindowRateLimiter({
      maxRequests: 3,
      windowMs: 60_000,
      now: () => clock,
    });

    const r1 = limiter.check('192.168.1.10');
    clock += 1_000;
    const r2 = limiter.check('192.168.1.10');
    clock += 1_000;
    const r3 = limiter.check('192.168.1.10');

    expect(r1.allowed).toBe(true);
    expect(r1.remaining).toBe(2);
    expect(r2.allowed).toBe(true);
    expect(r2.remaining).toBe(1);
    expect(r3.allowed).toBe(true);
    expect(r3.remaining).toBe(0);

    // Lần thứ 4 trong cùng cửa sổ 60s phải bị chặn
    const r4 = limiter.check('192.168.1.10');
    expect(r4.allowed).toBe(false);
    expect(r4.remaining).toBe(0);
    expect(r4.retryAfterSec).toBeGreaterThanOrEqual(57);

    // IP khác không bị ảnh hưởng
    const otherIp = limiter.check('10.0.0.2');
    expect(otherIp.allowed).toBe(true);
    expect(otherIp.remaining).toBe(2);

    // Khi request đầu tiên trượt ra khỏi cửa sổ 60s -> được phép gọi lại
    clock = 1_000_000 + 60_000;
    const r5 = limiter.check('192.168.1.10');
    expect(r5.allowed).toBe(true);
    expect(r5.remaining).toBe(0);
  });

  it('middleware trả về HTTP 429 kèm thông báo tiếng Việt thân thiện và header Retry-After khi vượt ngưỡng', () => {
    let clock = 2_000_000;
    const middleware = createRateLimitMiddleware({
      maxRequests: 2,
      windowMs: 60_000,
      now: () => clock,
      message: 'Bạn gọi API quá nhanh, hãy nghỉ tay một lát nhé!',
    });

    // Request 1 -> cho qua
    const ctx1 = createMockExpressReqRes('203.0.113.5');
    middleware(ctx1.req, ctx1.res, ctx1.next);
    expect(ctx1.next).toHaveBeenCalledTimes(1);
    expect(ctx1.status).not.toHaveBeenCalled();
    expect(ctx1.headers['x-ratelimit-limit']).toBe('2');
    expect(ctx1.headers['x-ratelimit-remaining']).toBe('1');

    // Request 2 -> cho qua
    clock += 500;
    const ctx2 = createMockExpressReqRes('203.0.113.5');
    middleware(ctx2.req, ctx2.res, ctx2.next);
    expect(ctx2.next).toHaveBeenCalledTimes(1);
    expect(ctx2.headers['x-ratelimit-remaining']).toBe('0');

    // Request 3 -> chặn với HTTP 429
    clock += 500;
    const ctx3 = createMockExpressReqRes('203.0.113.5');
    middleware(ctx3.req, ctx3.res, ctx3.next);
    expect(ctx3.next).not.toHaveBeenCalled();
    expect(ctx3.status).toHaveBeenCalledWith(429);
    expect(ctx3.headers['retry-after']).toBeDefined();

    const body = ctx3.json.mock.calls[0][0] as { error: string; retryAfterSec: number };
    expect(body.error).toContain('Bạn gọi API quá nhanh');
    expect(body.retryAfterSec).toBeGreaterThan(0);
  });
});
