import { describe, it, expect, vi, beforeEach } from 'vitest';
import { readFileSync } from 'fs';

const state = vi.hoisted(() => ({
  headers: new Map<string, string>(),
  rawCalls: [] as unknown[],
  throwOnRaw: false
}));

vi.mock('next/headers', () => ({
  headers: () => ({
    get: (k: string) => (state.headers.has(k) ? state.headers.get(k)! : null)
  })
}));

vi.mock('@/lib/db', () => ({
  prisma: {
    $executeRaw: async (q: unknown) => {
      state.rawCalls.push(q);
      if (state.throwOnRaw) throw new Error('metric insert failed');
      return 1;
    }
  }
}));

import { normalizeRoute } from '@/lib/command/route-key';
import { noteRequest, recordRequest, hourStart } from '@/lib/command/request-log';

const read = (p: string) => readFileSync(p, 'utf8');

describe('route normalization', () => {
  it('keeps plain routes as they are', () => {
    expect(normalizeRoute('/api/earnings/payout')).toBe('/api/earnings/payout');
    expect(normalizeRoute('/api/club/withdraw')).toBe('/api/club/withdraw');
  });

  it('replaces id segments so a table cannot grow per user', () => {
    expect(normalizeRoute('/api/admin/users/cmx58jix2000ooo5y6qv8ceok/payouts')).toBe('/api/admin/users/:id/payouts');
    expect(normalizeRoute('/api/admin/users/42/payouts')).toBe('/api/admin/users/:id/payouts');
    expect(normalizeRoute('/api/tickets/9f8e7d6c5b4a39281706f5e4d3c2b1a0')).toBe('/api/tickets/:id');
  });

  it('strips the query string', () => {
    expect(normalizeRoute('/api/admin/command?screen=api')).toBe('/api/admin/command');
  });
});

describe('request log recording', () => {
  beforeEach(() => {
    state.headers = new Map();
    state.rawCalls = [];
    state.throwOnRaw = false;
  });

  it('buckets by the hour', () => {
    const a = hourStart(new Date('2026-12-05T21:14:59Z'));
    const b = hourStart(new Date('2026-12-05T21:00:01Z'));
    expect(a.getTime()).toBe(b.getTime());
    expect(hourStart(new Date('2026-12-05T22:00:00Z')).getTime() - a.getTime()).toBe(3600_000);
  });

  it('does nothing when the middleware did not stamp a route', () => {
    noteRequest(false);
    expect(state.rawCalls.length).toBe(0);
  });

  it('records one upsert when a stamped route is present', async () => {
    state.headers.set('x-fortress-route', '/api/earnings/payout');
    state.headers.set('x-fortress-start', String(Date.now() - 12));
    noteRequest(false);
    await new Promise((r) => setTimeout(r, 10));
    expect(state.rawCalls.length).toBe(1);
  });

  it('never throws when the metric insert fails', async () => {
    state.throwOnRaw = true;
    await expect(
      recordRequest({ route: '/api/x', hour: hourStart(), durationMs: 5, failed: false })
    ).resolves.toBeUndefined();
  });
});

describe('the request log is wired where every response passes', () => {
  it('notes requests from ok() and fail()', () => {
    const http = read('src/lib/http.ts');
    expect(http).toContain('noteRequest(false);');
    expect(http).toContain('noteRequest(status >= 500);');
  });

  it('stamps the route in middleware, which cannot reach the database', () => {
    const mw = read('src/middleware.ts');
    expect(mw).toContain("stamped.set('x-fortress-route', normalizeRoute(pathname))");
    expect(mw).toContain("stamped.set('x-fortress-start'");
  });

  it('gives the hourly bucket a unique key', () => {
    const migration = read('prisma/migrations/20261282000003_request_metric/migration.sql');
    expect(migration).toContain('CREATE UNIQUE INDEX "RequestMetric_route_hourStart_key"');
    expect(migration).toContain('Rollback:');
  });

  it('shows the counters on the api screen instead of claiming it cannot measure', () => {
    const collect = read('src/lib/command/collect.ts');
    expect(collect).toContain('FROM "RequestMetric"');
    expect(collect).toContain('الطلبات لكل مسار');
  });
});
