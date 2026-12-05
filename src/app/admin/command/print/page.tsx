'use client';

import { Suspense, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { api, ApiClientError } from '@/lib/client';
import { screenByKey } from '@/lib/command/screens';
import { parseRange, type RangeKey } from '@/lib/command/range';
import type { ScreenPayload } from '@/lib/command/types';

/**
 * Printable report for one screen.
 *
 * The platform has no Arabic-capable PDF library in its dependency set, and
 * adding one just for this would risk the build. So "PDF export" is a print
 * view: the browser's own PDF engine renders it with correct Arabic shaping,
 * and the numbers are exactly the screen's numbers.
 */
function PrintView() {
  const params = useSearchParams();
  const screenKey = params.get('screen') ?? 'overview';
  const rangeKey = (params.get('range') as RangeKey | null) ?? '24h';
  const def = screenByKey(screenKey);
  const [data, setData] = useState<ScreenPayload | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api<ScreenPayload>(`/api/admin/command/${screenKey}?range=${rangeKey}`)
      .then(setData)
      .catch((e) => setError(e instanceof ApiClientError ? e.message : 'تعذّر تحميل التقرير'));
  }, [screenKey, rangeKey]);

  return (
    <main className="container-fx mx-auto max-w-3xl bg-white py-8 text-black print:max-w-none print:py-0" dir="rtl">
      <div className="mb-4 flex items-center justify-between print:hidden">
        <button type="button" className="btn btn-gold h-9 px-3 text-xs" onClick={() => window.print()} disabled={!data}>
          طباعة / حفظ PDF
        </button>
        <button type="button" className="btn btn-ghost h-9 px-3 text-xs" onClick={() => window.close()}>
          إغلاق
        </button>
      </div>

      <header className="mb-4 border-b-2 border-black/80 pb-2">
        <p className="text-[10px] font-bold uppercase tracking-[0.3em] text-black/60">FORTRESS COMMAND CENTER</p>
        <h1 className="text-xl font-black">{def?.ar ?? screenKey}</h1>
        <p className="text-xs text-black/60">
          النافذة: {parseRange(rangeKey).label} · تم التوليد: {data ? new Date(data.generatedAt).toLocaleString('en-GB') : '—'}
        </p>
      </header>

      {error && <p className="text-sm text-red-700">{error}</p>}
      {!data && !error && <p className="text-sm text-black/60">جارٍ التحميل…</p>}

      {data && (
        <>
          <section className="mb-4 grid grid-cols-2 gap-2 sm:grid-cols-3">
            {data.kpis.map((k) => (
              <div key={`${k.label}:${k.value}`} className="border border-black/15 p-2">
                <div className="text-[10px] text-black/60">{k.label}</div>
                <div className="text-sm font-bold tabular-nums" dir="ltr">{k.value}</div>
              </div>
            ))}
          </section>

          {data.tables.map((t) => (
            <section key={t.title} className="mb-4 break-inside-avoid">
              <h2 className="mb-1 text-sm font-bold">{t.title}</h2>
              {t.rows.length === 0 ? (
                <p className="text-xs text-black/60">{t.empty ?? 'مفيش بيانات.'}</p>
              ) : (
                <table className="w-full border-collapse text-[11px]">
                  <thead>
                    <tr>
                      {t.columns.map((c) => (
                        <th key={c.key} className={`border-b border-black/40 px-1.5 py-1 ${c.align === 'end' ? 'text-end' : 'text-start'}`}>
                          {c.label}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {t.rows.map((row, i) => (
                      <tr key={i}>
                        {t.columns.map((c) => (
                          <td key={c.key} className={`border-b border-black/10 px-1.5 py-1 ${c.align === 'end' ? 'text-end tabular-nums' : 'text-start'}`}>
                            {row[c.key] ?? '—'}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </section>
          ))}

          {data.unavailable.length > 0 && (
            <section className="mb-4 border border-black/30 p-2">
              <h2 className="text-xs font-bold">بيانات غير متاحة</h2>
              <ul className="mt-1 space-y-1">
                {data.unavailable.map((u) => (
                  <li key={u.what} className="text-[10px] leading-relaxed">
                    <strong>{u.what}:</strong> {u.why}
                  </li>
                ))}
              </ul>
            </section>
          )}
        </>
      )}
    </main>
  );
}

export default function PrintPage() {
  return (
    <Suspense fallback={<p className="p-6 text-sm">جارٍ التحميل…</p>}>
      <PrintView />
    </Suspense>
  );
}
