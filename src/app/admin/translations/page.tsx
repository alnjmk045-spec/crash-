'use client';

import { useEffect, useMemo, useState } from 'react';
import { AdminHeading, Badge, Panel, State, useAdminData } from '@/components/admin/AdminUI';
import { api, ApiClientError } from '@/lib/client';

type Cell = { default: string; override: string | null };
type Row = { key: string; values: Record<'ar' | 'en', Cell> };
type Payload = { canWrite: boolean; langs: ('ar' | 'en')[]; rows: Row[]; overridden: number };

/**
 * FORTRESS TRANSLATOR: overrides for the compiled dictionary. An empty field
 * means "use the dictionary value"; typing saves an override.
 */
export default function AdminTranslationsPage() {
  const { data, loading, error, reload } = useAdminData<Payload>('/api/admin/translations');
  const [drafts, setDrafts] = useState<Record<string, { ar: string; en: string }>>({});
  const [q, setQ] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!data) return;
    const next: Record<string, { ar: string; en: string }> = {};
    for (const row of data.rows) next[row.key] = { ar: row.values.ar.override ?? '', en: row.values.en.override ?? '' };
    setDrafts(next);
  }, [data]);

  const dirtyKeys = useMemo(() => {
    if (!data) return [];
    return data.rows
      .filter((row) => {
        const d = drafts[row.key];
        if (!d) return false;
        return (d.ar || '') !== (row.values.ar.override ?? '') || (d.en || '') !== (row.values.en.override ?? '');
      })
      .map((row) => row.key);
  }, [data, drafts]);

  const rows = (data?.rows ?? []).filter((r) => {
    const needle = q.trim().toLowerCase();
    if (!needle) return true;
    return r.key.toLowerCase().includes(needle) || r.values.ar.default.toLowerCase().includes(needle) || r.values.en.default.toLowerCase().includes(needle);
  });

  async function save() {
    if (!data || dirtyKeys.length === 0) return;
    setBusy(true);
    setMsg(null);
    try {
      const updates = dirtyKeys.flatMap((key) => [
        { key, lang: 'ar' as const, value: drafts[key]?.ar ?? '' },
        { key, lang: 'en' as const, value: drafts[key]?.en ?? '' }
      ]);
      const res = await api<{ updated: number; cleared: number }>('/api/admin/translations', { method: 'POST', json: { updates } });
      setMsg(`تم الحفظ: ${res.updated} ترجمة، و${res.cleared} رجعت للنص الأصلي.`);
      reload();
    } catch (e) {
      setMsg(e instanceof ApiClientError ? e.message : 'فشل الحفظ');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-4">
      <AdminHeading
        title="TRANSLATOR — الترجمة"
        subtitle="تعديل نصوص الواجهة فوق القاموس المترجم، من غير نشر كود"
        action={
          data?.canWrite ? (
            <button type="button" className="btn btn-gold h-9 px-3 text-xs" disabled={busy || dirtyKeys.length === 0} onClick={save}>
              {busy ? 'جارٍ الحفظ…' : dirtyKeys.length ? `حفظ (${dirtyKeys.length})` : 'مفيش تغييرات'}
            </button>
          ) : (
            <Badge tone="amber">عرض فقط</Badge>
          )
        }
      />

      {msg && <p className="text-sm text-gold-300">{msg}</p>}

      <State loading={loading} error={error} empty={!loading && !error && !data?.rows.length} />

      {data && data.rows.length > 0 && (
        <Panel>
          <div className="mb-3 flex flex-wrap items-center gap-2">
            <input
              className="input h-10 min-w-[220px] flex-1 text-sm"
              type="search"
              placeholder="ابحث بالمفتاح أو النص…"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              aria-label="بحث في الترجمات"
            />
            <span className="text-[11px] text-white/40">
              {rows.length} من {data.rows.length} · {data.overridden} مفتاح معدّل
            </span>
          </div>

          <table className="w-full border-collapse">
            <thead>
              <tr>
                <th className="sticky top-0 bg-ink-850/95 px-3 py-2 text-right text-[11px] uppercase tracking-wide text-gold-200/70">المفتاح</th>
                <th className="sticky top-0 bg-ink-850/95 px-3 py-2 text-right text-[11px] uppercase tracking-wide text-gold-200/70">العربي</th>
                <th className="sticky top-0 bg-ink-850/95 px-3 py-2 text-right text-[11px] uppercase tracking-wide text-gold-200/70">English</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.key} className="border-t border-white/[0.06] align-top">
                  <td className="px-3 py-2">
                    <span className="font-mono text-[11px] text-gold-200/80" dir="ltr">{row.key}</span>
                    {row.values.ar.override !== null && <Badge tone="gold">معدّل</Badge>}
                  </td>
                  <td className="px-3 py-2">
                    {data.canWrite ? (
                      <div className="space-y-1">
                        <input
                          className="input h-8 w-full text-xs"
                          placeholder={row.values.ar.default || '—'}
                          value={drafts[row.key]?.ar ?? ''}
                          onChange={(e) => setDrafts((d) => ({ ...d, [row.key]: { ar: e.target.value, en: d[row.key]?.en ?? '' } }))}
                          aria-label={`${row.key} بالعربي`}
                        />
                        <p className="text-[10px] text-white/30">الأصلي: {row.values.ar.default || '—'}</p>
                      </div>
                    ) : (
                      <p className="text-xs text-white/70">{row.values.ar.override ?? row.values.ar.default}</p>
                    )}
                  </td>
                  <td className="px-3 py-2">
                    {data.canWrite ? (
                      <div className="space-y-1">
                        <input
                          className="input h-8 w-full text-xs"
                          dir="ltr"
                          placeholder={row.values.en.default || '—'}
                          value={drafts[row.key]?.en ?? ''}
                          onChange={(e) => setDrafts((d) => ({ ...d, [row.key]: { ar: d[row.key]?.ar ?? '', en: e.target.value } }))}
                          aria-label={`${row.key} in English`}
                        />
                        <p className="text-[10px] text-white/30" dir="ltr">default: {row.values.en.default || '—'}</p>
                      </div>
                    ) : (
                      <p className="text-xs text-white/70" dir="ltr">{row.values.en.override ?? row.values.en.default}</p>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="mt-3 text-[11px] leading-relaxed text-white/40">
            سيب الخانة فاضية عشان تستخدم النص الأصلي من القاموس. الحفظ بيتسجل في سجل العمليات، والترجمة بتبان بعد ما الواجهة تقرا من getTranslations.
          </p>
        </Panel>
      )}
    </div>
  );
}
