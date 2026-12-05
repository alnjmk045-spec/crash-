'use client';

import { useState } from 'react';
import { AdminHeading, Badge, Panel, State, useAdminData } from '@/components/admin/AdminUI';
import { api, ago, ApiClientError } from '@/lib/client';

type Note = {
  id: string;
  targetType: string;
  targetId: string;
  body: string;
  pinned: boolean;
  createdAt: string;
  author: { username: string } | null;
};

const TARGET_LABEL: Record<string, string> = {
  user: 'مستخدم',
  payout: 'طلب سحب',
  ticket: 'تذكرة',
  video: 'فيديو',
  report: 'بلاغ'
};

/**
 * ADMIN NOTES — the context the next admin needs and the member never sees.
 * Free text only: no automated decision reads these, and nothing here is shown
 * outside the admin surface.
 */
export default function AdminNotesPage() {
  const [targetType, setTargetType] = useState('user');
  const [targetId, setTargetId] = useState('');
  const [body, setBody] = useState('');
  const [pinned, setPinned] = useState(false);
  const [filterType, setFilterType] = useState('');
  const [filterId, setFilterId] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  const qs = new URLSearchParams();
  if (filterType) qs.set('targetType', filterType);
  if (filterId.trim()) qs.set('targetId', filterId.trim());
  const { data, loading, error, reload } = useAdminData<{ notes: Note[] }>(`/api/admin/notes?${qs.toString()}`);

  async function add() {
    setBusy(true);
    setMsg(null);
    try {
      await api('/api/admin/notes', {
        method: 'POST',
        json: { targetType, targetId: targetId.trim(), body: body.trim(), pinned }
      });
      setBody('');
      setPinned(false);
      setMsg('تم حفظ الملاحظة.');
      reload();
    } catch (e) {
      setMsg(e instanceof ApiClientError ? e.message : 'فشل الحفظ');
    } finally {
      setBusy(false);
    }
  }

  async function remove(id: string) {
    setBusy(true);
    setMsg(null);
    try {
      await api(`/api/admin/notes?id=${id}`, { method: 'DELETE' });
      reload();
    } catch (e) {
      setMsg(e instanceof ApiClientError ? e.message : 'تعذّر الحذف');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-4">
      <AdminHeading
        title="ملاحظات الإدارة"
        subtitle="ملاحظات داخلية على مستخدم أو تذكرة أو طلب سحب — لا تظهر للعضو ولا يقرأها أي قرار آلي"
      />

      <Panel>
        <h3 className="heading mb-3 text-sm">ملاحظة جديدة</h3>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <label className="block">
            <span className="label">نوع الهدف</span>
            <select className="input" value={targetType} onChange={(e) => setTargetType(e.target.value)}>
              {Object.entries(TARGET_LABEL).map(([k, l]) => (
                <option key={k} value={k}>{l}</option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className="label">معرّف الهدف</span>
            <input className="input" dir="ltr" value={targetId} onChange={(e) => setTargetId(e.target.value)} placeholder="cuid…" />
          </label>
          <div className="flex flex-col justify-end gap-2 text-sm">
            <label className="flex items-center gap-2">
              <input type="checkbox" checked={pinned} onChange={(e) => setPinned(e.target.checked)} />
              تثبيت الملاحظة في الأعلى
            </label>
          </div>
          <label className="block sm:col-span-2 lg:col-span-3">
            <span className="label">الملاحظة</span>
            <textarea className="input min-h-24" value={body} onChange={(e) => setBody(e.target.value)} />
          </label>
        </div>
        <button className="btn btn-primary mt-3 text-sm" disabled={busy || body.trim().length < 2 || !targetId.trim()} onClick={add}>
          حفظ الملاحظة
        </button>
        {msg && <p className="mt-2 text-sm text-gold-300">{msg}</p>}
      </Panel>

      <Panel>
        <h3 className="heading mb-3 text-sm">الملاحظات</h3>
        <div className="mb-3 flex flex-wrap gap-2">
          <select className="input h-8 w-auto text-xs" value={filterType} onChange={(e) => setFilterType(e.target.value)}>
            <option value="">كل الأنواع</option>
            {Object.entries(TARGET_LABEL).map(([k, l]) => (
              <option key={k} value={k}>{l}</option>
            ))}
          </select>
          <input
            className="input h-8 w-56 text-xs"
            dir="ltr"
            placeholder="معرّف الهدف"
            value={filterId}
            onChange={(e) => setFilterId(e.target.value)}
          />
        </div>

        <State loading={loading} error={error} empty={!loading && !error && (data?.notes.length ?? 0) === 0} />

        {data && data.notes.length > 0 && (
          <ul className="space-y-2">
            {data.notes.map((n) => (
              <li key={n.id} className="rounded-xl border border-[color:var(--line)] p-3 text-sm">
                <div className="mb-1 flex flex-wrap items-center gap-2 text-xs">
                  <Badge tone="muted">{TARGET_LABEL[n.targetType] ?? n.targetType}</Badge>
                  <span dir="ltr" className="font-mono text-white/40">{n.targetId.slice(0, 12)}</span>
                  {n.pinned && <Badge tone="gold">مثبّتة</Badge>}
                  <span className="muted">@{n.author?.username ?? '—'}</span>
                  <span className="muted">{ago(n.createdAt)}</span>
                  <button className="ms-auto muted text-[11px] hover:text-red-300" disabled={busy} onClick={() => remove(n.id)}>
                    حذف
                  </button>
                </div>
                <p className="whitespace-pre-wrap">{n.body}</p>
              </li>
            ))}
          </ul>
        )}
      </Panel>
    </div>
  );
}
