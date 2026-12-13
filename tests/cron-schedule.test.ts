import { afterEach, describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { GET as commissions } from '../src/app/api/cron/commissions/route';

/**
 * The scheduled jobs are configured in a JSON file that nothing type-checks and
 * nothing imports, so a job can go missing or point at a route that no longer
 * exists without a single test turning red. These tests read the file the way
 * Vercel does and check it against the routes that actually exist.
 */
type Cron = { path: string; schedule: string };
const crons = (): Cron[] => JSON.parse(readFileSync('vercel.json', 'utf8')).crons ?? [];

describe('cron schedule', () => {
  it('every entry points at a route that exists and answers GET', () => {
    const list = crons();
    expect(list.length).toBeGreaterThan(0);
    for (const c of list) {
      const route = readFileSync(`src/app${c.path}/route.ts`, 'utf8');
      expect(route, c.path).toContain('export async function GET');
    }
  });

  it('the commission accrual job is scheduled', () => {
    expect(crons().some((c) => c.path === '/api/cron/commissions')).toBe(true);
  });

  it('every expression is valid and runs at most once a day', () => {
    // The project is on a Hobby plan, which refuses any expression that runs
    // more than once a day at deploy time. Catching it here costs a second.
    for (const c of crons()) {
      const fields = c.schedule.trim().split(/\s+/);
      expect(fields, c.path).toHaveLength(5);
      const [minute, hour, dom, month, dow] = fields;
      expect(minute, c.path).toMatch(/^\d+$/);
      expect(hour, c.path).toMatch(/^\d+$/);
      expect(dom, c.path).toBe('*');
      expect(month, c.path).toBe('*');
      expect(dow, c.path).toBe('*');
    }
  });

  describe('the commission route', () => {
    const before = process.env.CRON_SECRET;
    afterEach(() => {
      if (before === undefined) delete process.env.CRON_SECRET;
      else process.env.CRON_SECRET = before;
    });

    it('refuses with 401, not 500, when CRON_SECRET is unset', async () => {
      delete process.env.CRON_SECRET;
      const res = await commissions(new Request('https://example.test/api/cron/commissions'));
      expect(res.status).toBe(401);
    });

    it('refuses a caller with the wrong secret', async () => {
      process.env.CRON_SECRET = 'the-right-one';
      const res = await commissions(
        new Request('https://example.test/api/cron/commissions', { headers: { authorization: 'Bearer the-wrong-one' } })
      );
      expect(res.status).toBe(401);
    });
  });
});
