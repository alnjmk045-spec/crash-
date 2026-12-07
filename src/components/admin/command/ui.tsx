'use client';

import { useCallback, useEffect, useState } from 'react';
import { Ratio } from '@/components/Ratio';
import Link from 'next/link';
import { api, ApiClientError } from '@/lib/client';
import type { ScreenPayload, Metric, TableBlock, SeriesBlock } from '@/lib/command/types';
import { RANGE_OPTIONS, type RangeKey } from '@/lib/command/range';
import { useCommand } from './context';

const BUCKET_BY_RANGE = Object.fromEntries(RANGE_OPTIONS.map((r) => [r.key, r.bucket])) as Record<RangeKey, 'hour' | 'day'>;

/**
 * Axis tick from a bucket stamp ("YYYY-MM-DD HH:MM"). An hourly window reads as
 * the hour, a daily one as day/month, and the year only appears when the window
 * actually crosses one - a bare "12-05T00:00" read like a bug.
 */
export function axisLabel(x: string, bucket: 'hour' | 'day', withYear: boolean): string {
  const [date, time = ''] = x.split(' ');
  const [y, m, d] = (date ?? '').split('-');
  if (!y || !m || !d) return x;
  const year = withYear ? `/${y.slice(2)}` : '';
  if (bucket === 'hour') return withYear ? `${d}/${m}${year} ${time}` : time;
  return `${d}/${m}${year}`;
}




/* ------------------------------------------------------------------- pieces */

const TONE: Record<string, string> = {
  gold: 'text-gold-300',
  jade: 'text-emerald-300',
  ruby: 'text-red-300',
  amber: 'text-amber-300',
  muted: 'text-white/70'
};

export function Kpi({ metric }: { metric: Metric }) {
  return (
    <div className="relative overflow-hidden rounded-2xl border border-white/[0.07] bg-white/[0.03] p-3.5 text-start">
      <span aria-hidden="true" className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-gold-400/50 to-transparent" />
      <div className="text-[11px] leading-tight text-white/60">{metric.label}</div>
      <div
        className={`mt-1 whitespace-nowrap font-display text-[clamp(13px,4vw,18px)] font-black leading-tight tabular-nums ${TONE[metric.tone ?? 'gold'] ?? TONE.gold}`}
        dir="ltr"
      >
        {metric.value}
      </div>
      {metric.hint && <div className="mt-0.5 text-[10px] text-white/55">{metric.hint}</div>}
    </div>
  );
}

export function KpiGrid({ metrics }: { metrics: Metric[] }) {
  return (
    <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 xl:grid-cols-4">
      {metrics.map((m) => (
        <Kpi key={`${m.label}:${m.value}`} metric={m} />
      ))}
    </div>
  );
}

/** Small bar chart over real counts. No smoothing, no invented points. */
export function Bars({ series, bucket = 'hour' }: { series: SeriesBlock; bucket?: 'hour' | 'day' }) {
  const max = Math.max(1, ...series.points.map((p) => p.y));
  const total = series.points.reduce((a, p) => a + p.y, 0);
  const first = series.points[0]?.x ?? '';
  const last = series.points[series.points.length - 1]?.x ?? '';
  const withYear = first.slice(0, 4) !== last.slice(0, 4);
  return (
    <div className="rounded-2xl border border-white/[0.07] bg-white/[0.02] p-3.5">
      <div className="mb-2 flex items-baseline justify-between gap-2">
        <h4 className="text-xs font-semibold text-white/80">{series.title}</h4>
        <span className="text-[10px] text-white/55" dir="ltr">
          {total.toLocaleString('en-US')}
        </span>
      </div>
      {series.points.length === 0 ? (
        <p className="py-6 text-center text-[11px] text-white/55">مفيش بيانات في النافذة دي.</p>
      ) : (
        <>
          <div className="flex h-24 items-end gap-[3px]" dir="ltr">
            {series.points.map((p) => (
              <div key={p.x} className="group relative flex h-full flex-1 items-end" title={`${p.x}: ${p.y}`}>
                <div
                  className="w-full rounded-t bg-gradient-to-t from-gold-600/70 to-gold-300 opacity-80 transition group-hover:opacity-100"
                  style={{ height: `${Math.max(p.y ? 6 : 1.5, (p.y / max) * 100)}%` }}
                />
              </div>
            ))}
          </div>
          <div className="mt-1 flex justify-between text-[10px] text-white/50" dir="ltr">
            <span>{axisLabel(first, bucket, withYear)}</span>
            <span>{axisLabel(last, bucket, withYear)}</span>
          </div>
        </>
      )}
    </div>
  );
}

export function Table({ table }: { table: TableBlock }) {
  const [q, setQ] = useState('');
  const needle = q.trim().toLowerCase();
  const rows = needle
    ? table.rows.filter((r) => Object.values(r).some((v) => String(v ?? '').toLowerCase().includes(needle)))
    : table.rows;

  return (
    <section className="overflow-hidden rounded-2xl border border-white/[0.07] bg-white/[0.02]">
      <header className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.06] px-3.5 py-2.5">
        <h3 className="text-sm font-semibold text-white/90">{table.title}</h3>
        <div className="flex items-center gap-2">
          <span className="text-[10px] text-white/55" dir="ltr">
            <Ratio a={rows.length} b={table.rows.length} />
          </span>
          {table.rows.length > 6 && (
            <input
              className="input h-8 w-36 text-[11px]"
              type="search"
              placeholder="بحث…"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              aria-label={`بحث في ${table.title}`}
            />
          )}
        </div>
      </header>
      {table.rows.length === 0 ? (
        <p className="px-3.5 py-8 text-center text-xs text-white/55">{table.empty ?? 'مفيش بيانات.'}</p>
      ) : (
        <>
          {/* Phone: one card per row, so a narrow screen never scrolls sideways to read a row. */}
          <ul className="divide-y divide-white/[0.04] sm:hidden">
            {rows.map((row, i) => (
              <li key={i} className="px-3.5 py-2.5">
                <p className="break-words text-[12px] font-semibold text-white/90">
                  {table.columns[0] && row[table.columns[0].key] !== null && row[table.columns[0].key] !== undefined && row[table.columns[0].key] !== ''
                    ? row[table.columns[0].key]
                    : '—'}
                </p>
                <dl className="mt-1 space-y-0.5">
                  {table.columns.slice(1).map((c) => (
                    <div key={c.key} className="flex items-baseline justify-between gap-3">
                      <dt className="shrink-0 text-[10px] text-white/60">{c.label}</dt>
                      <dd
                        className={`min-w-0 break-words text-end text-[11px] text-white/75 ${c.align === 'end' ? 'tabular-nums' : ''}`}
                        dir={c.align === 'end' ? 'ltr' : undefined}
                      >
                        {row[c.key] === null || row[c.key] === undefined || row[c.key] === '' ? '—' : row[c.key]}
                      </dd>
                    </div>
                  ))}
                </dl>
              </li>
            ))}
          </ul>
          <div className="hidden max-h-[420px] overflow-auto sm:block">
          <table className="w-full min-w-[560px] border-collapse text-start">
            <thead>
              <tr>
                {table.columns.map((c) => (
                  <th
                    key={c.key}
                    className={`sticky top-0 z-10 whitespace-nowrap border-b border-white/[0.06] bg-ink-900/95 px-3 py-2 text-[10px] font-semibold uppercase tracking-wide text-gold-200/60 ${
                      c.align === 'end' ? 'text-end' : 'text-start'
                    }`}
                  >
                    {c.label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((row, i) => (
                <tr key={i} className="border-b border-white/[0.03] last:border-0 hover:bg-white/[0.03]">
                  {table.columns.map((c) => (
                    <td
                      key={c.key}
                      className={`whitespace-nowrap px-3 py-2 text-[12px] text-white/80 ${c.align === 'end' ? 'text-end tabular-nums' : 'text-start'}`}
                      dir={c.align === 'end' ? 'ltr' : undefined}
                    >
                      {row[c.key] === null || row[c.key] === undefined || row[c.key] === '' ? '—' : row[c.key]}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
          </div>
        </>
      )}
      {table.note && <p className="border-t border-white/[0.05] px-3.5 py-2 text-[10px] text-white/55">{table.note}</p>}
    </section>
  );
}

/**
 * The chart row follows how many charts there are: one chart takes the width,
 * two take halves, three or more use the wide grid. A fixed three-column grid
 * left a visible hole on every two-series screen.
 */
function seriesGridClass(count: number, compact: boolean): string {
  if (count === 1) return '';
  if (count === 2 || compact) return 'md:grid-cols-2';
  return 'md:grid-cols-2 xl:grid-cols-3';
}

export function Unavailable({ items }: { items: { what: string; why: string }[] }) {
  if (items.length === 0) return null;
  return (
    <section className="rounded-2xl border border-amber-500/25 bg-amber-500/[0.06] p-3.5">
      <h3 className="mb-1.5 text-xs font-bold text-amber-200">بيانات غير متاحة — وده السبب</h3>
      <ul className="space-y-1.5">
        {items.map((u) => (
          <li key={u.what} className="text-[11px] leading-relaxed text-amber-100/80">
            <span className="font-semibold text-amber-200">{u.what}:</span> {u.why}
          </li>
        ))}
      </ul>
    </section>
  );
}

/* -------------------------------------------------------------------- data */

export function useScreenData(screenKey: string) {
  const { range, tick } = useCommand();
  const [data, setData] = useState<ScreenPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState<number | null>(null);

  const load = useCallback(() => {
    let alive = true;
    api<ScreenPayload>(`/api/admin/command/${screenKey}?range=${range}`)
      .then((r) => {
        if (!alive) return;
        setData(r);
        setError(null);
      })
      .catch((e) => {
        if (!alive) return;
        setError(e instanceof ApiClientError ? e.message : 'تعذّر تحميل بيانات الشاشة');
        setStatus(e instanceof ApiClientError ? e.status : null);
      })
      .finally(() => alive && setLoading(false));
    return () => {
      alive = false;
    };
  }, [screenKey, range]);

  useEffect(() => {
    setLoading(true);
    return load();
  }, [load, tick]);

  return { data, loading, error, status, reload: load };
}

export function ScreenBody({
  data,
  loading,
  error,
  onRetry,
  status = null,
  compact = false
}: {
  data: ScreenPayload | null;
  loading: boolean;
  error: string | null;
  onRetry: () => void;
  /** HTTP status of the failed request, so 403 reads as a permission answer. */
  status?: number | null;
  compact?: boolean;
}) {
  if (loading && !data) {
    return (
      <div className="space-y-2.5" role="status" aria-label="جارٍ التحميل">
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="skeleton h-20 w-full rounded-2xl" />
          ))}
        </div>
        <div className="skeleton h-32 w-full rounded-2xl" />
        <div className="skeleton h-48 w-full rounded-2xl" />
      </div>
    );
  }
  if (error && !data) {
    if (status === 403) {
      return (
        <div role="alert" className="rounded-2xl border border-amber-500/30 bg-amber-500/[0.07] p-4 text-sm text-amber-100">
          <p className="font-semibold">الشاشة دي مش من ضمن صلاحياتك</p>
          <p className="mt-1 text-[11px] text-amber-100/70">{error}</p>
          <p className="mt-1 text-[10px] text-amber-100/50">لو محتاجها، صلاحيات حسابك بتتعدّل من مركز الأدوار والصلاحيات.</p>
        </div>
      );
    }
    if (status === 504) {
      return (
        <div role="alert" className="rounded-2xl border border-amber-500/30 bg-amber-500/[0.07] p-4 text-sm text-amber-100">
          <p className="font-semibold">الشاشة اتأخرت في التجميع</p>
          <p className="mt-1 text-[11px] text-amber-100/70">{error}</p>
          <button type="button" className="btn btn-ghost mt-3 h-8 px-3 text-xs" onClick={onRetry}>
            جرّب تاني
          </button>
        </div>
      );
    }
    return (
      <div role="alert" className="rounded-2xl border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-200">
        <p>{error}</p>
        <button type="button" className="btn btn-ghost mt-3 h-8 px-3 text-xs" onClick={onRetry}>
          جرّب تاني
        </button>
      </div>
    );
  }
  if (!data) return null;

  return (
    <div className="space-y-3">
      {error && (
        <p role="alert" className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-[11px] text-amber-200">
          فشل التحديث الأخير: {error} — المعروض آخر بيانات نجحت.
        </p>
      )}
      <KpiGrid metrics={data.kpis} />
      {data.series.length > 0 && (
        <div className={`grid gap-2.5 ${seriesGridClass(data.series.length, compact)}`}>
          {data.series.map((s) => (
            <Bars key={s.title} series={s} bucket={BUCKET_BY_RANGE[data.range as RangeKey] ?? 'hour'} />
          ))}
        </div>
      )}
      <Unavailable items={data.unavailable} />
      {data.tables.map((t) => (
        <Table key={t.title} table={t} />
      ))}
      {data.notes.length > 0 && (
        <ul className="space-y-1 px-1">
          {data.notes.map((note) => (
            <li key={note} className="text-[10px] leading-relaxed text-white/50">
              {note}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export function ScreenHeader({ title, blurb, screenKey }: { title: string; blurb: string; screenKey: string }) {
  const { range } = useCommand();
  return (
    <div className="mb-3 flex flex-wrap items-end justify-between gap-2">
      <div>
        <h2 className="heading text-lg">{title}</h2>
        <p className="muted mt-0.5 text-[11px]">{blurb}</p>
      </div>
      <div className="flex items-center gap-2">
        <Link
          className="btn btn-ghost h-11 px-3 text-[11px] sm:h-8 sm:px-2.5"
          href={`/api/admin/command/export?screen=${screenKey}&range=${range}`}
          prefetch={false}
        >
          تصدير CSV
        </Link>
        <Link
          className="btn btn-ghost h-11 px-3 text-[11px] sm:h-8 sm:px-2.5"
          href={`/admin/command/print?screen=${screenKey}&range=${range}`}
          target="_blank"
        >
          طباعة / PDF
        </Link>
      </div>
    </div>
  );
}
