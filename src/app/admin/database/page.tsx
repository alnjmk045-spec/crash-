'use client';

import Link from 'next/link';
import { AdminHeading, Panel, State, Td, Th, useAdminData } from '@/components/admin/AdminUI';

type Block = {
  title: string;
  columns: { key: string; label: string; align?: 'start' | 'end' }[];
  rows: Record<string, string | number | null>[];
  empty?: string;
  note?: string;
};

type Payload = {
  generatedAt: string;
  kpis: { label: string; value: string; hint?: string }[];
  tables: Block[];
  unavailable: { what: string; why: string }[];
  notes: string[];
};

/**
 * Database analytics: live row counts per table from the COMMAND CENTER
 * database collector — the same definition the wall uses, so the two never
 * disagree.
 */
export default function AdminDatabasePage() {
  const { data, loading, error } = useAdminData<Payload>('/api/admin/database');

  return (
    <div className="space-y-4">
      <AdminHeading
        title="تحليلات قاعدة البيانات"
        subtitle="عدد الصفوف لكل جدول وقت الفتح، وأكبر الجداول — من غير أي تقديرات"
        action={<Link href="/admin/command/database" className="btn-outline text-xs">شاشة القيادة</Link>}
      />

      <State loading={loading} error={error} empty={!loading && !error && !data?.tables.length} />

      {data && (
        <>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            {data.kpis.map((k) => (
              <Panel key={k.label} className="p-3.5">
                <p className="text-[11px] text-white/45">{k.label}</p>
                <p className="mt-1 text-2xl font-bold text-gold-300" dir="ltr">{k.value}</p>
                {k.hint && <p className="mt-0.5 text-[10px] text-white/35">{k.hint}</p>}
              </Panel>
            ))}
          </div>

          {data.unavailable.length > 0 && (
            <Panel className="border-amber-500/30">
              <h3 className="mb-1 text-sm font-semibold text-amber-200">مش متاح قياسه</h3>
              <ul className="space-y-1 text-xs text-amber-100/80">
                {data.unavailable.map((u) => (
                  <li key={u.what}>• {u.what}: {u.why}</li>
                ))}
              </ul>
            </Panel>
          )}

          {data.tables.map((t) => (
            <Panel key={t.title}>
              <h3 className="mb-2 text-sm font-semibold text-white/80">{t.title}</h3>
              {t.rows.length === 0 ? (
                <p className="py-4 text-center text-xs text-white/40">{t.empty ?? 'مفيش بيانات.'}</p>
              ) : (
                <table className="w-full border-collapse">
                  <thead>
                    <tr>{t.columns.map((c) => <Th key={c.key}>{c.label}</Th>)}</tr>
                  </thead>
                  <tbody>
                    {t.rows.map((row, i) => (
                      <tr key={i} className="border-t border-white/[0.06]">
                        {t.columns.map((c) => (
                          <Td key={c.key} className={c.align === 'end' ? 'text-end' : ''}>
                            {row[c.key] === null || row[c.key] === undefined ? '—' : String(row[c.key])}
                          </Td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
              {t.note && <p className="mt-2 text-[11px] text-white/40">{t.note}</p>}
            </Panel>
          ))}

          {data.notes.length > 0 && (
            <p className="text-[11px] leading-relaxed text-white/40">{data.notes.join(' · ')}</p>
          )}
          <p className="text-[10px] text-white/30">اتجمع في {new Date(data.generatedAt).toLocaleString('en-GB', { timeZone: 'Africa/Cairo' })} (القاهرة)</p>
        </>
      )}
    </div>
  );
}
