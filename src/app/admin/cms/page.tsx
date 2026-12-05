'use client';

import { useEffect, useState } from 'react';
import { AdminHeading, Badge, Panel, State, useAdminData } from '@/components/admin/AdminUI';
import { api, ApiClientError } from '@/lib/client';

type Block = { key: string; note: string | null; ar: string; en: string; defaultAr: string; defaultEn: string };
type Payload = { canWrite: boolean; blocks: Block[] };

/**
 * FORTRESS CMS: the site's written content, edited here instead of in code.
 * The layout reads these through getContentBlocks(); this page only writes them.
 */
export default function AdminCmsPage() {
  const { data, loading, error, reload } = useAdminData<Payload>('/api/admin/cms');
  const [drafts, setDrafts] = useState<Record<string, { ar: string; en: string }>>({});
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!data) return;
    const next: Record<string, { ar: string; en: string }> = {};
    for (const b of data.blocks) next[b.key] = { ar: b.ar, en: b.en };
    setDrafts(next);
  }, [data]);

  const dirty = Boolean(
    data?.blocks.some((b) => drafts[b.key] && (drafts[b.key].ar !== b.ar || drafts[b.key].en !== b.en))
  );

  async function save() {
    if (!data) return;
    setBusy(true);
    setMsg(null);
    try {
      await api('/api/admin/cms', {
        method: 'POST',
        json: { blocks: data.blocks.map((b) => ({ key: b.key, ar: drafts[b.key]?.ar ?? b.ar, en: drafts[b.key]?.en ?? b.en })) }
      });
      setMsg('تم حفظ المحتوى. الواجهة هتقراه من أول تحميل جديد.');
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
        title="CMS — محتوى الموقع"
        subtitle="نصوص الواجهة الأساسية بالعربي والإنجليزي، من غير نشر كود جديد"
        action={
          data?.canWrite ? (
            <button type="button" className="btn btn-gold h-9 px-3 text-xs" disabled={!dirty || busy} onClick={save}>
              {busy ? 'جارٍ الحفظ…' : dirty ? 'حفظ التغييرات' : 'مفيش تغييرات'}
            </button>
          ) : (
            <Badge tone="amber">عرض فقط — محتاج صلاحية تعديل الإعدادات</Badge>
          )
        }
      />

      {msg && <p className="text-sm text-gold-300">{msg}</p>}

      <State loading={loading} error={error} empty={!loading && !error && !data?.blocks.length} />

      {data && (
        <div className="space-y-3">
          {data.blocks.map((b) => (
            <Panel key={b.key} className="p-4">
              <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-sm font-semibold">{b.key}</p>
                  {b.note && <p className="text-[11px] text-white/40">{b.note}</p>}
                </div>
                {data.canWrite && (drafts[b.key]?.ar !== b.defaultAr || drafts[b.key]?.en !== b.defaultEn) && (
                  <button
                    type="button"
                    className="text-[10px] text-white/40 hover:text-gold-300"
                    onClick={() => setDrafts((d) => ({ ...d, [b.key]: { ar: b.defaultAr, en: b.defaultEn } }))}
                  >
                    رجّع النص الافتراضي
                  </button>
                )}
              </div>
              <div className="grid gap-2 md:grid-cols-2">
                <div>
                  <label className="label text-[11px]">العربي</label>
                  {data.canWrite ? (
                    <textarea
                      className="input min-h-[54px] text-sm"
                      value={drafts[b.key]?.ar ?? b.ar}
                      onChange={(e) => setDrafts((d) => ({ ...d, [b.key]: { ar: e.target.value, en: d[b.key]?.en ?? b.en } }))}
                      aria-label={`${b.key} بالعربي`}
                    />
                  ) : (
                    <p className="text-sm text-white/70">{b.ar || '—'}</p>
                  )}
                </div>
                <div>
                  <label className="label text-[11px]">English</label>
                  {data.canWrite ? (
                    <textarea
                      className="input min-h-[54px] text-sm"
                      dir="ltr"
                      value={drafts[b.key]?.en ?? b.en}
                      onChange={(e) => setDrafts((d) => ({ ...d, [b.key]: { ar: d[b.key]?.ar ?? b.ar, en: e.target.value } }))}
                      aria-label={`${b.key} in English`}
                    />
                  ) : (
                    <p className="text-sm text-white/70" dir="ltr">{b.en || '—'}</p>
                  )}
                </div>
              </div>
              {b.ar === '' && b.en === '' && <p className="mt-1 text-[10px] text-amber-300/70">فاضي = العنصر مخفي في الواجهة.</p>}
            </Panel>
          ))}
          <p className="text-[11px] leading-relaxed text-white/40">
            القيم بتتخزن في جدول الإعدادات تحت المفتاح cms.blocks، وكل حفظ بيتسجل في سجل العمليات. لو المفتاح مش موجود، الواجهة بتستخدم النص الافتراضي.
          </p>
        </div>
      )}
    </div>
  );
}
