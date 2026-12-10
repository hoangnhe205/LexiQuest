import type { Request, Response } from 'express';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { healthCheckHandler } from '../health';

function createMockResponse() {
  const json = vi.fn();
  const status = vi.fn().mockReturnValue({ json });
  const res = { status, json } as unknown as Response;
  return { res, status, json };
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe('healthCheckHandler', () => {
  it('trả về HTTP 200 với đúng 3 trường status, uptime (>= 0) và timestamp (number)', () => {
    const req = {} as Request;
    const { res, status, json } = createMockResponse();

    const before = Date.now();
    healthCheckHandler(req, res);
    const after = Date.now();

    expect(status).toHaveBeenCalledTimes(1);
    expect(status).toHaveBeenCalledWith(200);
    expect(json).toHaveBeenCalledTimes(1);

    const payload = json.mock.calls[0][0] as Record<string, unknown>;
    expect(Object.keys(payload).sort()).toEqual(['status', 'timestamp', 'uptime']);
    expect(payload.status).toBe('ok');
    expect(typeof payload.uptime).toBe('number');
    expect(Number.isInteger(payload.uptime)).toBe(true);
    expect(payload.uptime as number).toBeGreaterThanOrEqual(0);
    expect(typeof payload.timestamp).toBe('number');
    expect(payload.timestamp as number).toBeGreaterThanOrEqual(before);
    expect(payload.timestamp as number).toBeLessThanOrEqual(after);
  });

  it('làm tròn xuống uptime từ process.uptime() và dùng Date.now() cho timestamp', () => {
    vi.spyOn(process, 'uptime').mockReturnValue(42.987);
    vi.spyOn(Date, 'now').mockReturnValue(1730000000000);

    const req = {} as Request;
    const { res, status, json } = createMockResponse();

    healthCheckHandler(req, res);

    expect(status).toHaveBeenCalledWith(200);
    expect(json).toHaveBeenCalledWith({
      status: 'ok',
      uptime: 42,
      timestamp: 1730000000000,
    });
  });
});
