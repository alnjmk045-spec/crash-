'use client';

import { useEffect, useState } from 'react';
import { api, ApiClientError } from '@/lib/client';

type SavedFilter = { id: string; name: string; params: Record<string, string | number | boolean | null> };

/**
 * Saved views for a list page.
 *
 * The page owns its filters and passes the current state in; this component only
 * stores that state under a name and hands it back when the admin clicks a view.
 * Applying a view is a plain callback, so the page stays the only place that
 * decides what a filter means.
 */
export function SavedViews({
  scope,
  current,
  onApply
}: {
  scope: 'users' | 'tickets' | 'audit' | 'moderation' | 'complaints';
  current: Record<string, string | number | boolean | null>;
  onApply: (params: Record<string, string | number | boolean | null>) => void;
}) {
  const [views, setViews] = useState<SavedFilter[]>([]);
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  async function load() {
    try {
      const r = await api<{ filters: SavedFilter[] }>(`/api/admin/saved-filters?scope=${scope}`);
      setViews(r.filters);
    } catch {
      // A saved-view list is a convenience: if it cannot load, the page still works.
      setViews([]);
    }
  }

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scope]);

  async function save() {
    if (!name.trim()) return;
    setBusy(true);
    setMsg(null);
    try {
      await api('/api/admin/saved-filters', { method: 'POST', json: { scope, name: name.trim(), params: current } });
      setName('');
      setMsg('تم حفظ العرض.');
      void load();
    } catch (e) {
      setMsg(e instanceof ApiClientError ? e.message : 'فشل الحفظ');
    } finally {
      setBusy(false);
    }
  }

  async function remove(id: string) {
    setBusy(true);
    try {
      await api(`/api/admin/saved-filters?id=${id}`, { method: 'DELETE' });
      void load();
    } catch {
      setMsg('تعذّر الحذف');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mb-2 flex flex-wrap items-center gap-2 text-xs">
      <span className="muted">عروض محفوظة:</span>
      {views.length === 0 && <span className="muted">لا يوجد بعد</span>}
      {views.map((v) => (
        <span key={v.id} className="flex items-center gap-1 rounded-full border border-[color:var(--line)] px-2 py-0.5">
          <button className="hover:text-gold-300" onClick={() => onApply(v.params)} title="تطبيق هذا العرض">
            {v.name}
          </button>
          <button className="muted hover:text-red-300" disabled={busy} onClick={() => remove(v.id)} title="حذف العرض">
            ×
          </button>
        </span>
      ))}
      <input
        className="input h-7 w-32 text-[11px]"
        placeholder="اسم العرض"
        value={name}
        onChange={(e) => setName(e.target.value)}
      />
      <button className="btn btn-ghost h-7 px-2 text-[11px]" disabled={busy || !name.trim()} onClick={save}>
        حفظ الحالي
      </button>
      {msg && <span className="text-gold-300">{msg}</span>}
    </div>
  );
}
