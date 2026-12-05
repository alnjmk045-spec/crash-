'use client';

import { useEffect, useState } from 'react';
import { api, ApiClientError } from '@/lib/client';

type Row = { id: string; slug: string; category: string; titleAr: string; titleEn: string; status: string; views: number; helpful: number; notHelpful: number; author: string; updatedAt: string };

const CATEGORIES = ['getting-started', 'account', 'points', 'wallet', 'games', 'creators', 'community', 'safety', 'support', 'technical'];

/** Knowledge base authoring. Requires the help.manage permission (enforced by the API). */
export default function AdminHelpPage() {
  const [rows, setRows] = useState<Row[] | null>(null);
  const [err, setErr] = useState('');
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState({
    category: 'getting-started',
    titleAr: '',
    titleEn: '',
    bodyAr: '',
    bodyEn: '',
    tags: '',
    status: 'DRAFT'
  });

  function load() {
    api<{ articles: Row[] }>('/api/admin/help')
      .then((r) => setRows(r.articles))
      .catch((e) => {
        setRows([]);
        setErr(e instanceof ApiClientError ? e.message : 'تعذّر تحميل المقالات');
      });
  }
  useEffect(load, []);

  async function create(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setErr('');
    setMsg('');
    try {
      await api('/api/admin/help', {
        method: 'POST',
        json: {
          category: form.category,
          titleAr: form.titleAr.trim(),
          titleEn: form.titleEn.trim(),
          bodyAr: form.bodyAr.trim(),
          bodyEn: form.bodyEn.trim(),
          tags: form.tags.split(',').map((t) => t.trim()).filter(Boolean),
          status: form.status
        }
      });
      setMsg('تم حفظ المقال');
      setForm({ ...form, titleAr: '', titleEn: '', bodyAr: '', bodyEn: '', tags: '' });
      load();
    } catch (e) {
      setErr(e instanceof ApiClientError ? e.message : 'تعذّر حفظ المقال');
    } finally {
      setBusy(false);
    }
  }

  async function setStatus(id: string, status: string) {
    setErr('');
    try {
      await api(`/api/admin/help/${id}`, { method: 'PATCH', json: { status } });
      setRows((r) => (r || []).map((x) => (x.id === id ? { ...x, status } : x)));
    } catch (e) {
      setErr(e instanceof ApiClientError ? e.message : 'تعذّر تحديث الحالة');
    }
  }

  async function remove(id: string) {
    setErr('');
    try {
      await api(`/api/admin/help/${id}`, { method: 'DELETE' });
      setRows((r) => (r || []).filter((x) => x.id !== id));
    } catch (e) {
      setErr(e instanceof ApiClientError ? e.message : 'تعذّر الحذف');
    }
  }

  return (
    <div className="mx-auto max-w-4xl space-y-6 py-6">
      <header>
        <p className="eyebrow">إدارة</p>
        <h1 className="display-lg mt-2 !text-2xl">مركز المساعدة</h1>
        <p className="muted mt-1 text-xs">المقالات المنشورة بس هي اللي بتظهر للأعضاء في /help.</p>
      </header>

      <form onSubmit={create} className="panel space-y-3 p-4">
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="text-xs">
            <span className="muted">القسم</span>
            <select className="input mt-1 h-9 w-full text-xs" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </label>
          <label className="text-xs">
            <span className="muted">الحالة</span>
            <select className="input mt-1 h-9 w-full text-xs" value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>
              <option value="DRAFT">مسودة</option>
              <option value="PUBLISHED">منشور</option>
            </select>
          </label>
          <label className="text-xs">
            <span className="muted">العنوان (عربي)</span>
            <input className="input mt-1 w-full" value={form.titleAr} onChange={(e) => setForm({ ...form, titleAr: e.target.value })} />
          </label>
          <label className="text-xs">
            <span className="muted">Title (English)</span>
            <input className="input mt-1 w-full" value={form.titleEn} onChange={(e) => setForm({ ...form, titleEn: e.target.value })} />
          </label>
        </div>
        <label className="block text-xs">
          <span className="muted">المحتوى (عربي)</span>
          <textarea className="input mt-1 min-h-[110px] w-full" value={form.bodyAr} onChange={(e) => setForm({ ...form, bodyAr: e.target.value })} />
        </label>
        <label className="block text-xs">
          <span className="muted">Body (English)</span>
          <textarea className="input mt-1 min-h-[110px] w-full" value={form.bodyEn} onChange={(e) => setForm({ ...form, bodyEn: e.target.value })} />
        </label>
        <label className="block text-xs">
          <span className="muted">وسوم (فاصلة بينهم)</span>
          <input className="input mt-1 w-full" value={form.tags} onChange={(e) => setForm({ ...form, tags: e.target.value })} placeholder="نقاط, سحب, تحقق" />
        </label>
        <div className="flex items-center gap-3">
          <button type="submit" className="btn-gold text-sm" disabled={busy}>
            {busy ? 'جارٍ الحفظ…' : 'حفظ المقال'}
          </button>
          {msg ? <span className="text-xs text-emerald-300">{msg}</span> : null}
          {err ? <span className="text-xs text-red-300">{err}</span> : null}
        </div>
      </form>

      {rows === null ? <div className="skeleton h-24" /> : null}
      {rows && rows.length === 0 ? <p className="muted text-xs">مفيش مقالات بعد.</p> : null}
      <ul className="space-y-2">
        {(rows || []).map((a) => (
          <li key={a.id} className="panel flex flex-wrap items-center gap-3 p-3">
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm text-white/90">{a.titleAr}</p>
              <p className="muted text-[10px]">
                {a.category} · {a.status} · {a.views} قراءة · 👍 {a.helpful} / 👎 {a.notHelpful} · {a.author}
              </p>
            </div>
            <button type="button" className="chip text-[10px]" onClick={() => setStatus(a.id, a.status === 'PUBLISHED' ? 'DRAFT' : 'PUBLISHED')}>
              {a.status === 'PUBLISHED' ? 'إخفاء' : 'نشر'}
            </button>
            <button type="button" className="chip text-[10px] text-red-300" onClick={() => remove(a.id)}>
              حذف
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
