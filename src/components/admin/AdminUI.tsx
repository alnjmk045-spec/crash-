'use client';

import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { Ratio } from '@/components/Ratio';
import { api, ApiClientError } from '@/lib/client';

export function useAdminData<T>(path: string) {
  const [data, setData] = useState<T | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  function reload() {
    setLoading(true);
    api<T>(path)
      .then((r) => {
        setData(r);
        setError(null);
      })
      .catch((e) => setError(e instanceof ApiClientError ? e.message : 'تعذّر تحميل البيانات'))
      .finally(() => setLoading(false));
  }

  useEffect(reload, [path]);
  return { data, loading, error, reload, setData };
}

export function AdminHeading({ title, subtitle, action }: { title: string; subtitle?: string; action?: ReactNode }) {
  return (
    <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
      <div className="min-w-0">
        <h2 className="heading flex items-center gap-2 text-xl">
          <span aria-hidden="true" className="inline-block h-5 w-1 rounded-full bg-gold-sheen" />
          {title}
        </h2>
        {subtitle && <p className="muted mt-1 text-xs">{subtitle}</p>}
      </div>
      {action}
    </div>
  );
}

export function Panel({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <div className={`panel overflow-x-auto p-4 shadow-[0_18px_50px_-30px_rgba(0,0,0,0.9)] ${className}`}>{children}</div>;
}

export function State({ loading, error, empty }: { loading: boolean; error: string | null; empty?: boolean }) {
  if (loading) {
    return (
      <div className="space-y-2" role="status" aria-label="جارٍ التحميل">
        <div className="skeleton h-10 w-full" />
        <div className="skeleton h-10 w-full" />
        <div className="skeleton h-10 w-4/5" />
      </div>
    );
  }
  if (error) {
    return (
      <p role="alert" className="rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-300">
        {error}
      </p>
    );
  }
  if (empty) {
    return (
      <div className="panel grid place-items-center gap-2 p-8 text-center">
        <span className="grid h-12 w-12 place-items-center rounded-full border border-gold-500/25 bg-gold-500/[0.06] text-gold-300" aria-hidden="true">◇</span>
        <p className="text-sm text-white/60">لا توجد بيانات هنا بعد.</p>
      </div>
    );
  }
  return null;
}

export function Badge({ tone = 'muted', children }: { tone?: 'gold' | 'green' | 'red' | 'amber' | 'muted'; children: ReactNode }) {
  const map = {
    gold: 'bg-gold-500/15 text-gold-300 ring-gold-500/30',
    green: 'bg-emerald-500/15 text-emerald-300 ring-emerald-500/30',
    red: 'bg-red-500/15 text-red-300 ring-red-500/30',
    amber: 'bg-amber-500/15 text-amber-300 ring-amber-500/30',
    muted: 'bg-white/[0.06] text-gray-300 ring-white/10'
  } as const;
  return (
    <span className={`inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2 py-0.5 text-[11px] font-medium ring-1 ring-inset ${map[tone]}`}>
      <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-current opacity-80" />
      {children}
    </span>
  );
}

export function Th({ children }: { children?: ReactNode }) {
  return <th className="sticky top-0 whitespace-nowrap bg-ink-850/95 px-3 py-2.5 text-right text-[11px] font-semibold uppercase tracking-wide text-gold-200/70">{children}</th>;
}

export function Td({ children, className = '', colSpan }: { children?: ReactNode; className?: string; colSpan?: number }) {
  return (
    <td colSpan={colSpan} className={`whitespace-nowrap px-3 py-2.5 text-sm ${className}`}>
      {children}
    </td>
  );
}

/** Client-side search + pagination over a list that is already loaded. */
export function usePaged<T>(items: T[] | undefined, match: (item: T, q: string) => boolean, pageSize = 15) {
  const [q, setQ] = useState('');
  const [page, setPage] = useState(0);
  const filtered = useMemo(() => {
    const list = items ?? [];
    const needle = q.trim().toLowerCase();
    return needle ? list.filter((i) => match(i, needle)) : list;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [items, q]);
  const pages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safe = Math.min(page, pages - 1);
  const rows = filtered.slice(safe * pageSize, safe * pageSize + pageSize);
  return { q, setQ: (v: string) => { setQ(v); setPage(0); }, page: safe, setPage, pages, rows, total: filtered.length, all: items?.length ?? 0 };
}

export function TableTools({ q, setQ, total, all, placeholder = 'بحث…', children }: { q: string; setQ: (v: string) => void; total: number; all: number; placeholder?: string; children?: ReactNode }) {
  return (
    <div className="mb-3 flex flex-wrap items-center gap-2">
      <div className="relative min-w-[200px] flex-1">
        <input className="input h-10 pe-9 text-sm" type="search" placeholder={placeholder} value={q} onChange={(e) => setQ(e.target.value)} aria-label={placeholder} />
        <span aria-hidden="true" className="pointer-events-none absolute end-3 top-1/2 -translate-y-1/2 text-white/30">⌕</span>
      </div>
      {children}
      <span className="text-[11px] text-white/40">{total === all ? `${all} سجل` : `${total} من ${all}`}</span>
    </div>
  );
}

export function Pager({ page, pages, setPage }: { page: number; pages: number; setPage: (n: number) => void }) {
  if (pages <= 1) return null;
  return (
    <div className="mt-3 flex items-center justify-center gap-2 text-xs">
      <button type="button" className="btn btn-ghost h-8 px-3" disabled={page === 0} onClick={() => setPage(page - 1)}>السابق</button>
      <span className="text-white/50"><Ratio a={page + 1} b={pages} /></span>
      <button type="button" className="btn btn-ghost h-8 px-3" disabled={page >= pages - 1} onClick={() => setPage(page + 1)}>التالي</button>
    </div>
  );
}
