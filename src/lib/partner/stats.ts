import { prisma } from '../db';

/**
 * Daily numbers for a partner: clicks, signups and approved commission.
 *
 * Buckets are calendar days in UTC and always contiguous, so a chart never
 * skips an empty day and a total is the sum of the bars the partner sees.
 */

export type DailyBucket = {
  /** yyyy-mm-dd */
  date: string;
  clicks: number;
  signups: number;
  commissionPoints: number;
};

/** The UTC day key of a timestamp. */
export function dayKey(date: Date): string {
  return date.toISOString().slice(0, 10);
}

/** `days` day keys ending with today, oldest first. */
export function dayKeys(days: number, now: Date = new Date()): string[] {
  const count = Math.min(Math.max(Math.trunc(days), 1), 90);
  const keys: string[] = [];
  for (let i = count - 1; i >= 0; i--) {
    const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
    d.setUTCDate(d.getUTCDate() - i);
    keys.push(dayKey(d));
  }
  return keys;
}

/** An all-zero series of the given length. */
export function emptySeries(days: number, now: Date = new Date()): DailyBucket[] {
  return dayKeys(days, now).map((date) => ({ date, clicks: 0, signups: 0, commissionPoints: 0 }));
}

/**
 * Folds rows into the series by day. Rows outside the series are ignored rather
 * than widening it, so the bars always match the range the partner asked for.
 */
export function foldIntoSeries(
  series: DailyBucket[],
  rows: { at: Date; kind: 'click' | 'signup' | 'commission'; points?: number }[]
): DailyBucket[] {
  const byDate = new Map(series.map((bucket) => [bucket.date, bucket]));
  for (const row of rows) {
    const bucket = byDate.get(dayKey(row.at));
    if (!bucket) continue;
    if (row.kind === 'click') bucket.clicks += 1;
    else if (row.kind === 'signup') bucket.signups += 1;
    else bucket.commissionPoints += Math.max(0, Math.trunc(row.points ?? 0));
  }
  return series;
}

/** Totals for a series, so the UI never re-adds the bars itself. */
export function seriesTotals(series: DailyBucket[]) {
  return series.reduce(
    (acc, bucket) => ({
      clicks: acc.clicks + bucket.clicks,
      signups: acc.signups + bucket.signups,
      commissionPoints: acc.commissionPoints + bucket.commissionPoints
    }),
    { clicks: 0, signups: 0, commissionPoints: 0 }
  );
}

/** Reads the partner's rows for the window and folds them into a daily series. */
export async function partnerDailyStats(partnerId: string, days: number) {
  const series = emptySeries(days);
  const oldest = series[0]?.date ?? dayKey(new Date());
  const since = new Date(`${oldest}T00:00:00.000Z`);

  const [clicks, commissions] = await Promise.all([
    prisma.partnerClick.findMany({
      where: { partnerId, createdAt: { gte: since } },
      select: { createdAt: true, convertedUserId: true }
    }),
    prisma.commissionEntry.findMany({
      where: { partnerId, createdAt: { gte: since }, status: { in: ['PENDING', 'APPROVED'] } },
      select: { createdAt: true, amountPoints: true }
    })
  ]);

  const rows: { at: Date; kind: 'click' | 'signup' | 'commission'; points?: number }[] = [];
  for (const click of clicks) {
    rows.push({ at: click.createdAt, kind: 'click' });
    if (click.convertedUserId) rows.push({ at: click.createdAt, kind: 'signup' });
  }
  for (const entry of commissions) {
    rows.push({ at: entry.createdAt, kind: 'commission', points: entry.amountPoints });
  }

  const filled = foldIntoSeries(series, rows);
  return { days: series.length, series: filled, totals: seriesTotals(filled) };
}
