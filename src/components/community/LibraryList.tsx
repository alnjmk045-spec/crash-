'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { api, ago, ApiClientError } from '@/lib/client';

type Row = { id: string; kind: string; targetId: string; title: string; href: string; createdAt?: string; viewedAt?: string };

/**
 * Shared list for Favorites and Recently viewed. Both read a private per-member
 * list; the only difference is the endpoint and the time field.
 */
export function LibraryList({ mode, lang = 'ar' }: { mode: 'favorites' | 'history'; lang?: 'ar' | 'en' }) {
  const [rows, setRows] = useState<Row[] | null>(null);
  const [kind, setKind] = useState('all');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  function load() {
    const qs = kind === 'all' ? '' : `?kind=${kind}`;
    api<{ items: Row[] }>(`/api/${mode}${qs}`)
      .then((r) => setRows(r.items))
      .catch(() => setRows([]));
  }
  useEffect(load, [kind]);

  async function clearAll() {
    if (busy) return;
    setBusy(true);
    setErr('');
    try {
      await api(`/api/history`, { method: 'DELETE' });
      setRows([]);
    } catch (e) {
      setErr(e instanceof ApiClientError ? e.message : lang === 'ar' ? 'تعذّر المسح' : 'Could not clear');
    } finally {
      setBusy(false);
    }
  }

  async function remove(row: Row) {
    setErr('');
    try {
      await api('/api/favorites', { method: 'POST', json: { kind: row.kind, targetId: row.targetId, title: row.title, href: row.href } });
      setRows((r) => (r || []).filter((x) => x.id !== row.id));
    } catch (e) {
      setErr(e instanceof ApiClientError ? e.message : lang === 'ar' ? 'تعذّر الإزالة' : 'Could not remove');
    }
  }

  const kinds = mode === 'favorites' ? ['all', 'video', 'post', 'article', 'game', 'creator'] : ['all', 'video', 'post', 'article', 'game', 'creator', 'space'];

  return (
    <div className="space-y-4">
      <div className="no-scrollbar flex gap-2 overflow-x-auto">
        {kinds.map((k) => (
          <button key={k} type="button" onClick={() => setKind(k)} className={`chip whitespace-nowrap ${kind === k ? 'chip-gold' : ''}`}>
            {k === 'all' ? (lang === 'ar' ? 'الكل' : 'All') : k}
          </button>
        ))}
        {mode === 'history' && (rows || []).length > 0 ? (
          <button type="button" onClick={clearAll} className="chip ml-auto whitespace-nowrap text-red-300" disabled={busy}>
            {lang === 'ar' ? 'امسح السجل' : 'Clear history'}
          </button>
        ) : null}
      </div>

      {rows === null ? <div className="skeleton h-24" /> : null}
      {rows && rows.length === 0 ? (
        <div className="panel p-6 text-center text-sm text-white/60">
          {mode === 'favorites'
            ? lang === 'ar'
              ? 'مفيش حاجة محفوظة بعد. اضغط ☆ على أي منشور أو مقال أو فيديو.'
              : 'Nothing saved yet. Tap ☆ on any post, article or video.'
            : lang === 'ar'
              ? 'سجل المشاهدة فاضي.'
              : 'Your viewing history is empty.'}
        </div>
      ) : null}

      <ul className="space-y-2">
        {(rows || []).map((r) => (
          <li key={r.id} className="panel flex items-center gap-3 p-3">
            <span className="chip !px-2 !py-0.5 text-[10px]">{r.kind}</span>
            <Link href={r.href} className="min-w-0 flex-1 truncate text-sm text-white/90 hover:text-gold-300">
              {r.title}
            </Link>
            <span className="muted shrink-0 text-[10px]">{ago(r.viewedAt || r.createdAt || new Date().toISOString(), lang)}</span>
            {mode === 'favorites' ? (
              <button type="button" className="chip text-[10px] text-red-300" onClick={() => remove(r)}>
                ✕
              </button>
            ) : null}
          </li>
        ))}
      </ul>
      {err ? <p className="text-[11px] text-red-300">{err}</p> : null}
    </div>
  );
}
