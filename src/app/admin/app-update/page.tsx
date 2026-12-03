'use client';

import { useEffect, useState } from 'react';
import { useAdminData, AdminHeading, Panel } from '@/components/admin/AdminUI';
import { api, ApiClientError } from '@/lib/client';

type U = { versionCode: number; versionName: string; url: string; changelog: string; force: boolean };

export default function AdminAppUpdate() {
  const { data, loading } = useAdminData<{ update: U }>('/api/admin/app-update');
  const [f, setF] = useState<U | null>(null);
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (data) setF(data.update);
  }, [data]);

  async function save() {
    if (!f) return;
    setBusy(true);
    setMsg('');
    try {
      await api('/api/admin/app-update', { method: 'PUT', body: JSON.stringify({ ...f, versionCode: Number(f.versionCode) }) });
      setMsg('تم الحفظ. المستخدمين هيشوفوا رسالة التحديث عند فتح التطبيق.');
    } catch (e) {
      setMsg(e instanceof ApiClientError ? e.message : 'فشل الحفظ');
    } finally {
      setBusy(false);
    }
  }

  const input = 'h-10 w-full rounded-xl border border-white/10 bg-ink-900/60 px-3 text-sm text-white/90';
  return (
    <div className="space-y-4">
      <AdminHeading title="تحديث التطبيق" subtitle="لما تنشر رقم إصدار أعلى من المثبّت، التطبيق يعرض رسالة تحديث ويحمّل الـ APK" />
      <Panel>
        {loading || !f ? (
          <div className="skeleton h-28 w-full" />
        ) : (
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="text-[11px] text-white/40">
              رقم الإصدار (versionCode، لازم يكون أعلى من المثبّت)
              <input type="number" className={input} value={f.versionCode} onChange={(e) => setF({ ...f, versionCode: Number(e.target.value) })} />
            </label>
            <label className="text-[11px] text-white/40">
              اسم الإصدار
              <input className={input} value={f.versionName} onChange={(e) => setF({ ...f, versionName: e.target.value })} />
            </label>
            <label className="text-[11px] text-white/40 sm:col-span-2">
              مسار الـ APK (على نفس الموقع)
              <input className={input} dir="ltr" value={f.url} onChange={(e) => setF({ ...f, url: e.target.value })} />
            </label>
            <label className="text-[11px] text-white/40 sm:col-span-2">
              ما الجديد
              <textarea className="min-h-20 w-full rounded-xl border border-white/10 bg-ink-900/60 px-3 py-2 text-sm text-white/90" value={f.changelog} onChange={(e) => setF({ ...f, changelog: e.target.value })} />
            </label>
            <label className="flex items-center gap-2 text-xs text-white/60 sm:col-span-2">
              <input type="checkbox" checked={f.force} onChange={(e) => setF({ ...f, force: e.target.checked })} />
              تحديث إجباري (بدون زر لاحقًا)
            </label>
            <div className="flex items-center gap-3 sm:col-span-2">
              <button className="btn-luxe h-10 px-5" disabled={busy} onClick={save}>حفظ</button>
              {msg ? <span className="text-xs text-gold-300">{msg}</span> : null}
            </div>
            <p className="text-[11px] text-white/40 sm:col-span-2">ملف الـ APK نفسه لازم يتحط في public/downloads ويتنشر الأول. متغيّرش رقم الإصدار قبل ما الملف الجديد يكون موجود.</p>
          </div>
        )}
      </Panel>
    </div>
  );
}
