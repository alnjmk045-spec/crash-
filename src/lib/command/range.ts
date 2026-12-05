/**
 * Time ranges and Cairo-local day boundaries for the COMMAND CENTER.
 *
 * Every screen accepts one of these ranges; the collector turns it into a
 * `from` instant and a bucket width. Day boundaries are Cairo's, because that
 * is where the owner and the staff work.
 */
export type RangeKey = '1h' | '6h' | '24h' | '7d' | '30d';
export type Bucket = 'hour' | 'day';

export type Range = {
  key: RangeKey;
  label: string;
  from: Date;
  to: Date;
  bucket: Bucket;
  /** Width of the window in hours, handy for "per hour" maths. */
  hours: number;
};

export const RANGE_OPTIONS: { key: RangeKey; ar: string; hours: number; bucket: Bucket }[] = [
  { key: '1h', ar: 'آخر ساعة', hours: 1, bucket: 'hour' },
  { key: '6h', ar: 'آخر 6 ساعات', hours: 6, bucket: 'hour' },
  { key: '24h', ar: 'آخر 24 ساعة', hours: 24, bucket: 'hour' },
  { key: '7d', ar: 'آخر 7 أيام', hours: 24 * 7, bucket: 'day' },
  { key: '30d', ar: 'آخر 30 يوم', hours: 24 * 30, bucket: 'day' }
];

export const DEFAULT_RANGE: RangeKey = '24h';

export function isRangeKey(value: string | null | undefined): value is RangeKey {
  return Boolean(value) && RANGE_OPTIONS.some((r) => r.key === value);
}

export function parseRange(input: string | null | undefined, now: Date = new Date()): Range {
  const key: RangeKey = isRangeKey(input) ? (input as RangeKey) : DEFAULT_RANGE;
  const option = RANGE_OPTIONS.find((r) => r.key === key)!;
  return {
    key,
    label: option.ar,
    from: new Date(now.getTime() - option.hours * 3600_000),
    to: now,
    bucket: option.bucket,
    hours: option.hours
  };
}

/** Minutes Cairo is ahead of UTC at the given instant (handles Egypt's DST). */
export function cairoOffsetMinutes(at: Date): number {
  try {
    const parts = new Intl.DateTimeFormat('en-US', { timeZone: 'Africa/Cairo', timeZoneName: 'longOffset' }).formatToParts(at);
    const tz = parts.find((p) => p.type === 'timeZoneName')?.value ?? 'GMT+00:00';
    const m = tz.match(/GMT([+-])(\d{1,2})(?::(\d{2}))?/);
    if (!m) return 0;
    const sign = m[1] === '-' ? -1 : 1;
    return sign * (Number(m[2]) * 60 + Number(m[3] ?? 0));
  } catch {
    return 0;
  }
}

/** The UTC instant at which the current Cairo day started. */
export function cairoDayStart(at: Date = new Date()): Date {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Africa/Cairo',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  }).formatToParts(at);
  const get = (t: string) => Number(parts.find((p) => p.type === t)?.value ?? 0);
  const utcMidnight = Date.UTC(get('year'), get('month') - 1, get('day'));
  return new Date(utcMidnight - cairoOffsetMinutes(at) * 60_000);
}

/** Human label for a bucket key coming back from SQL ("2026-12-05 14:00"). */
export function bucketLabel(raw: string, bucket: Bucket): string {
  const [date, time = '00:00'] = raw.split(' ');
  const [, month, day] = date.split('-');
  if (bucket === 'hour') return `${day}/${month} ${time}`;
  return `${day}/${month}`;
}
