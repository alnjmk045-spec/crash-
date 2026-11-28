'use client';

import { useEffect, useState, type ReactNode } from 'react';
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
    <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
      <div>
        <h2 className="heading text-lg">{title}</h2>
        {subtitle && <p className="muted text-xs">{subtitle}</p>}
      </div>
      {action}
    </div>
  );
}

export function Panel({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <div className={`panel overflow-x-auto p-4 ${className}`}>{children}</div>;
}

export function State({ loading, error, empty }: { loading: boolean; error: string | null; empty?: boolean }) {
  if (loading) return <div className="skeleton h-32 w-full" />;
  if (error) return <p className="rounded-lg bg-red-500/10 p-3 text-sm text-red-300">{error}</p>;
  if (empty) return <p className="muted p-4 text-sm">لا توجد بيانات.</p>;
  return null;
}

export function Badge({ tone = 'muted', children }: { tone?: 'gold' | 'green' | 'red' | 'amber' | 'muted'; children: ReactNode }) {
  const map = {
    gold: 'bg-gold-500/15 text-gold-300',
    green: 'bg-emerald-500/15 text-emerald-300',
    red: 'bg-red-500/15 text-red-300',
    amber: 'bg-amber-500/15 text-amber-300',
    muted: 'bg-ink-700 text-gray-300'
  } as const;
  return <span className={`inline-block rounded-full px-2 py-0.5 text-[11px] font-medium ${map[tone]}`}>{children}</span>;
}

export function Th({ children }: { children?: ReactNode }) {
  return <th className="whitespace-nowrap px-3 py-2 text-right text-xs font-semibold text-gray-400">{children}</th>;
}

export function Td({ children, className = '' }: { children?: ReactNode; className?: string }) {
  return <td className={`whitespace-nowrap px-3 py-2 text-sm ${className}`}>{children}</td>;
}
