import fs from 'fs';
import path from 'path';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { buildOpenApiSpec } from '../openapiSpec';
import {
  DEFAULT_KEEP_ALIVE_TABLE,
  KEEP_ALIVE_COOLDOWN_MS,
  resetSupabaseKeepAliveCache,
  runSupabaseKeepAlive,
} from '../supabaseKeepAlive';

function createMockSupabaseFactory(
  response: { count: number | null; error: { message?: string } | null } = {
    count: 7,
    error: null,
  }
) {
  const limit = vi.fn().mockResolvedValue(response);
  const select = vi.fn().mockReturnValue({ limit });
  const from = vi.fn().mockReturnValue({ select });
  const factory = vi.fn().mockReturnValue({ from });
  return { factory, from, select, limit };
}

describe('Batch 33 — supabaseKeepAlive & OpenAPI / Workflow', () => {
  beforeEach(() => {
    resetSupabaseKeepAliveCache();
  });

  it('1. skips gracefully without throwing when Supabase env vars are missing', async () => {
    const res = await runSupabaseKeepAlive({
      env: {},
      now: 1_700_000_000_000,
    });

    expect(res).toEqual({
      configured: false,
      ok: true,
      skipped: true,
      cached: false,
      latencyMs: 0,
      checkedAt: new Date(1_700_000_000_000).toISOString(),
    });
  });

  it('2. runs a lightweight head-only count exact query with limit(1) when configured', async () => {
    const mock = createMockSupabaseFactory({ count: 14, error: null });
    const res = await runSupabaseKeepAlive({
      env: {
        SUPABASE_URL: 'https://example.supabase.co',
        SUPABASE_SERVICE_ROLE_KEY: 'test-service-key',
      },
      now: 1_700_000_000_000,
      createSupabaseClient: mock.factory,
    });

    expect(mock.factory).toHaveBeenCalledTimes(1);
    expect(mock.from).toHaveBeenCalledWith(DEFAULT_KEEP_ALIVE_TABLE);
    expect(mock.select).toHaveBeenCalledWith('*', { head: true, count: 'exact' });
    expect(mock.limit).toHaveBeenCalledWith(1);
    expect(res.configured).toBe(true);
    expect(res.ok).toBe(true);
    expect(res.cached).toBe(false);
    expect(res.table).toBe(DEFAULT_KEEP_ALIVE_TABLE);
    expect(res.rowCount).toBe(14);
  });

  it('3. enforces a 10-minute cooldown and returns cached: true without repeating DB query', async () => {
    const mock = createMockSupabaseFactory({ count: 3, error: null });
    const env = {
      SUPABASE_URL: 'https://example.supabase.co',
      SUPABASE_ANON_KEY: 'test-anon-key',
    };
    const t0 = 1_700_000_000_000;

    const first = await runSupabaseKeepAlive({
      env,
      now: t0,
      createSupabaseClient: mock.factory,
    });
    const second = await runSupabaseKeepAlive({
      env,
      now: t0 + KEEP_ALIVE_COOLDOWN_MS - 1_000,
      createSupabaseClient: mock.factory,
    });

    expect(first.cached).toBe(false);
    expect(second.cached).toBe(true);
    expect(mock.factory).toHaveBeenCalledTimes(1);
    expect(mock.limit).toHaveBeenCalledTimes(1);
  });

  it('4. bypasses cooldown when force: true and after 10 minutes elapse', async () => {
    const mock = createMockSupabaseFactory({ count: 9, error: null });
    const env = {
      SUPABASE_URL: 'https://example.supabase.co',
      SUPABASE_SERVICE_ROLE_KEY: 'test-service-key',
    };
    const t0 = 1_700_000_000_000;

    await runSupabaseKeepAlive({ env, now: t0, createSupabaseClient: mock.factory });
    const forced = await runSupabaseKeepAlive({
      env,
      now: t0 + 1_000,
      force: true,
      createSupabaseClient: mock.factory,
    });
    const expired = await runSupabaseKeepAlive({
      env,
      now: t0 + 1_000 + KEEP_ALIVE_COOLDOWN_MS,
      createSupabaseClient: mock.factory,
    });

    expect(forced.cached).toBe(false);
    expect(expired.cached).toBe(false);
    expect(mock.factory).toHaveBeenCalledTimes(3);
  });

  it('5. returns ok: false safely without throwing when Supabase query errors', async () => {
    const mock = createMockSupabaseFactory({
      count: null,
      error: { message: 'relation does not exist' },
    });

    const res = await runSupabaseKeepAlive({
      env: {
        SUPABASE_URL: 'https://example.supabase.co',
        SUPABASE_SERVICE_ROLE_KEY: 'test-service-key',
      },
      now: 1_700_000_000_000,
      createSupabaseClient: mock.factory,
    });

    expect(res.configured).toBe(true);
    expect(res.ok).toBe(false);
    expect(res.cached).toBe(false);
    expect(res.error).toContain('relation does not exist');
  });

  it('6. .github/workflows/supabase-keepalive.yml exists with cron schedule and workflow_dispatch', () => {
    const workflowPath = path.resolve(
      process.cwd(),
      '.github/workflows/supabase-keepalive.yml'
    );
    expect(fs.existsSync(workflowPath)).toBe(true);

    const content = fs.readFileSync(workflowPath, 'utf8');
    expect(content).toContain("cron: '0 6 */3 * *'");
    expect(content).toContain('workflow_dispatch');
    expect(content).toContain('--retry 3');
    expect(content).toContain('/health?db=1');
  });

  it('7. buildOpenApiSpec() documents /api/health/keepalive and /health?db=1 under System', () => {
    const spec = buildOpenApiSpec();
    const keepAlivePath = spec.paths['/api/health/keepalive'] as
      | { get?: { tags?: string[] } }
      | undefined;
    const healthPath = spec.paths['/health'] as
      | { get?: { tags?: string[]; parameters?: Array<{ name: string }> } }
      | undefined;

    expect(keepAlivePath?.get?.tags).toContain('System');
    expect(healthPath?.get?.tags).toContain('System');
    expect(healthPath?.get?.parameters?.some((p) => p.name === 'db')).toBe(true);
    expect(spec.components.schemas.SupabaseKeepAliveStatus).toBeDefined();
  });
});
