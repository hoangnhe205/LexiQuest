import { createClient } from '@supabase/supabase-js';

export const KEEP_ALIVE_COOLDOWN_MS = 10 * 60 * 1000;
export const DEFAULT_KEEP_ALIVE_TABLE = 'shared_dungeons';

export interface SupabaseKeepAliveResult {
  configured: boolean;
  ok: boolean;
  skipped?: boolean;
  cached: boolean;
  latencyMs: number;
  checkedAt: string;
  table?: string;
  rowCount?: number | null;
  error?: string;
}

interface MinimalSupabaseQueryResponse {
  count: number | null;
  error: { message?: string } | null;
}

export interface MinimalSupabaseClient {
  from: (table: string) => {
    select: (
      columns: string,
      opts: { head: true; count: 'exact' }
    ) => {
      limit: (n: number) => Promise<MinimalSupabaseQueryResponse>;
    };
  };
}

export interface SupabaseKeepAliveOptions {
  force?: boolean;
  now?: number;
  table?: string;
  env?: Record<string, string | undefined>;
  createSupabaseClient?: (url: string, key: string) => MinimalSupabaseClient;
}

let lastPingAt: number | null = null;
let lastResult: SupabaseKeepAliveResult | null = null;

export function resetSupabaseKeepAliveCache(): void {
  lastPingAt = null;
  lastResult = null;
}

/**
 * Runs a lightweight head-only query against Supabase Free to keep the project
 * from pausing due to inactivity. Enforces a 10-minute cooldown unless `force: true`.
 */
export async function runSupabaseKeepAlive(
  options: SupabaseKeepAliveOptions = {}
): Promise<SupabaseKeepAliveResult> {
  const now = options.now ?? Date.now();
  const env = options.env ?? process.env;
  const table = options.table ?? DEFAULT_KEEP_ALIVE_TABLE;

  const url = (env.SUPABASE_URL || env.VITE_SUPABASE_URL || '').trim();
  const key = (
    env.SUPABASE_SERVICE_ROLE_KEY ||
    env.SUPABASE_ANON_KEY ||
    env.VITE_SUPABASE_ANON_KEY ||
    ''
  ).trim();

  if (!url || !key) {
    return {
      configured: false,
      ok: true,
      skipped: true,
      cached: false,
      latencyMs: 0,
      checkedAt: new Date(now).toISOString(),
    };
  }

  if (
    !options.force &&
    lastPingAt !== null &&
    lastResult !== null &&
    now - lastPingAt < KEEP_ALIVE_COOLDOWN_MS
  ) {
    return {
      ...lastResult,
      cached: true,
    };
  }

  const startedAt = Date.now();
  try {
    const client: MinimalSupabaseClient = options.createSupabaseClient
      ? options.createSupabaseClient(url, key)
      : (createClient(url, key, {
          auth: { persistSession: false, autoRefreshToken: false },
        }) as unknown as MinimalSupabaseClient);

    const { count, error } = await client
      .from(table)
      .select('*', { head: true, count: 'exact' })
      .limit(1);

    const latencyMs = Math.max(0, Date.now() - startedAt);
    const result: SupabaseKeepAliveResult = {
      configured: true,
      ok: !error,
      cached: false,
      latencyMs,
      checkedAt: new Date(now).toISOString(),
      table,
      rowCount: count ?? null,
      ...(error?.message ? { error: error.message } : {}),
    };

    lastPingAt = now;
    lastResult = result;
    return result;
  } catch (err: unknown) {
    const latencyMs = Math.max(0, Date.now() - startedAt);
    const message = err instanceof Error ? err.message : String(err);
    const result: SupabaseKeepAliveResult = {
      configured: true,
      ok: false,
      cached: false,
      latencyMs,
      checkedAt: new Date(now).toISOString(),
      table,
      rowCount: null,
      error: message,
    };

    lastPingAt = now;
    lastResult = result;
    return result;
  }
}
