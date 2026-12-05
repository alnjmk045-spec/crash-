/** Uniform payload every COMMAND CENTER screen returns. */
export type Tone = 'gold' | 'jade' | 'ruby' | 'amber' | 'muted';

export type Metric = { label: string; value: string; hint?: string; tone?: Tone };

export type Column = { key: string; label: string; align?: 'start' | 'end' };

export type Row = Record<string, string | number | null>;

export type TableBlock = {
  title: string;
  columns: Column[];
  rows: Row[];
  /** Shown when rows is empty. Never a fake row. */
  empty?: string;
  note?: string;
};

export type SeriesBlock = { title: string; points: { x: string; y: number }[]; unit?: string };

export type Unavailable = { what: string; why: string };

export type ScreenPayload = {
  screen: string;
  range: string;
  generatedAt: string;
  kpis: Metric[];
  series: SeriesBlock[];
  tables: TableBlock[];
  unavailable: Unavailable[];
  notes: string[];
};

export function blankPayload(screen: string, range: string, at: Date = new Date()): ScreenPayload {
  return { screen, range, generatedAt: at.toISOString(), kpis: [], series: [], tables: [], unavailable: [], notes: [] };
}

/** Number formatting used everywhere in the console: Latin digits, grouped. */
export function n(value: number | null | undefined): string {
  if (value === null || value === undefined || Number.isNaN(value)) return '—';
  return new Intl.NumberFormat('en-US').format(value);
}

/** Money in cents shown as a two-decimal figure with its currency. */
export function money(cents: number | null | undefined, currency = 'USD'): string {
  if (cents === null || cents === undefined) return '—';
  return `${new Intl.NumberFormat('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(cents / 100)} ${currency}`;
}

/** Percent with one decimal, for RTP / margins. */
export function pct(value: number | null | undefined): string {
  if (value === null || value === undefined || Number.isNaN(value)) return '—';
  return `${(value * 100).toFixed(1)}%`;
}

/** "منذ 3 دقائق" style age, used for queues. */
export function ago(from: Date | string | null | undefined, now: Date = new Date()): string {
  if (!from) return '—';
  const ms = now.getTime() - new Date(from).getTime();
  if (ms < 0) return 'الآن';
  const min = Math.floor(ms / 60_000);
  if (min < 1) return 'أقل من دقيقة';
  if (min < 60) return `${min} دقيقة`;
  const hours = Math.floor(min / 60);
  if (hours < 24) return `${hours} ساعة`;
  const days = Math.floor(hours / 24);
  return `${days} يوم`;
}

/** Cairo wall-clock time for tables. */
export function cairoTime(value: Date | string | null | undefined): string {
  if (!value) return '—';
  try {
    return new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Africa/Cairo',
      day: '2-digit',
      month: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false
    }).format(new Date(value));
  } catch {
    return '—';
  }
}
