import { prisma } from './db';

/**
 * Funnel counters. Deliberately anonymous: one row per day per event name and
 * nothing else — no user id, no IP, no user agent, no session. Enough to see
 * where first-time visitors drop off without keeping a record of anyone.
 */
export const METRICS = [
  'landing_view',
  'signup_start',
  'signup_done',
  'daily_claim',
  'daily_return',
  // Run markers: proves a scheduled job actually fired on a given day, even
  // when it found nothing to send.
  'nudge_run',
  'shift_sweep_run',
  // Delivery outcomes for a scheduled push run. Without these the only record
  // of a push was the response body of the cron call, which nobody keeps, so
  // "did the devices get it" had no answer the next day.
  'push_sent',
  'push_failed',
  // The commission accrual job. Without it a scheduler that silently stopped
  // calling the route looks exactly like a program with no partners.
  'commission_run'
] as const;
export type MetricName = (typeof METRICS)[number];

const dayFmt = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Africa/Cairo',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit'
});

/** YYYY-MM-DD in Africa/Cairo — the platform's own day. */
export function cairoDayKey(at: Date = new Date()): string {
  return dayFmt.format(at);
}

/** Best-effort: a counter never breaks the page or the request it rides on. */
export async function bump(name: MetricName, n = 1): Promise<void> {
  try {
    const day = cairoDayKey();
    await prisma.dailyMetric.upsert({
      where: { day_name: { day, name } },
      create: { day, name, count: n },
      update: { count: { increment: n } }
    });
  } catch {
    /* counters are diagnostics, never load-bearing */
  }
}

/** Members already counted today by this server instance: saves a round-trip per page view. */
const countedToday = new Set<string>();

/**
 * Records that a member was active today — once per member per Cairo day — and
 * bumps the daily-return counter for it. The unique (userId, day) row is the
 * real guarantee; the in-memory set only avoids a database call on every page.
 */
export async function bumpMemberDay(userId: string): Promise<void> {
  const day = cairoDayKey();
  const key = `${userId}:${day}`;
  if (countedToday.has(key)) return;
  try {
    const r = await prisma.memberDay.createMany({ data: [{ userId, day }], skipDuplicates: true });
    if (countedToday.size > 5000) countedToday.clear();
    countedToday.add(key);
    if (r.count > 0) await bump('daily_return');
  } catch {
    /* counters are diagnostics, never load-bearing */
  }
}

export type FunnelDay = { day: string; counts: Record<string, number> };

/** Last `days` days of counters, newest first. Days with no traffic still appear. */
export async function funnel(days = 14): Promise<FunnelDay[]> {
  const out: FunnelDay[] = [];
  const now = new Date();
  const keys: string[] = [];
  for (let i = 0; i < days; i += 1) keys.push(cairoDayKey(new Date(now.getTime() - i * 86400000)));
  const rows = await prisma.dailyMetric.findMany({ where: { day: { in: keys } } });
  const byDay = new Map<string, Record<string, number>>();
  for (const r of rows) {
    const rec = byDay.get(r.day) ?? {};
    rec[r.name] = r.count;
    byDay.set(r.day, rec);
  }
  for (const key of keys) out.push({ day: key, counts: byDay.get(key) ?? {} });
  return out;
}
