'use client';

import { useEffect, useState } from 'react';
import { api, ApiClientError } from '@/lib/client';

type Playlist = { id: string; title: string; description: string | null; visibility: string; itemCount: number; updatedAt: string };
type Item = { videoId: string; title: string; thumbnailUrl: string | null; durationSec: number; viewCount: number; status: string };

export function PlaylistManager({ lang = 'ar' }: { lang?: 'ar' | 'en' }) {
  const [lists, setLists] = useState<Playlist[] | null>(null);
  const [open, setOpen] = useState<string | null>(null);
  const [items, setItems] = useState<Record<string, Item[]>>({});
  const [title, setTitle] = useState('');
  const [visibility, setVisibility] = useState('PUBLIC');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [msg, setMsg] = useState('');

  function load() {
    api<{ playlists: Playlist[] }>('/api/playlists')
      .then((r) => setLists(r.playlists))
      .catch(() => setLists([]));
  }
  useEffect(load, []);

  async function create(e: React.FormEvent) {
    e.preventDefault();
    if (title.trim().length < 2 || busy) return;
    setBusy(true);
    setErr('');
    try {
      await api('/api/playlists', { method: 'POST', json: { title: title.trim(), visibility } });
      setTitle('');
      setMsg(lang === 'ar' ? 'تم إنشاء القائمة' : 'Playlist created');
      load();
    } catch (e) {
      setErr(e instanceof ApiClientError ? e.message : lang === 'ar' ? 'تعذّر إنشاء القائمة' : 'Could not create the playlist');
    } finally {
      setBusy(false);
    }
  }

  async function openList(id: string) {
    if (open === id) {
      setOpen(null);
      return;
    }
    setOpen(id);
    if (!items[id]) {
      try {
        const r = await api<{ playlist: { items: Item[] } }>(`/api/playlists/${id}`);
        setItems((m) => ({ ...m, [id]: r.playlist.items }));
      } catch {
        setItems((m) => ({ ...m, [id]: [] }));
      }
    }
  }

  async function removeItem(playlistId: string, videoId: string) {
    setErr('');
    try {
      await api(`/api/playlists/${playlistId}/items`, { method: 'DELETE', json: { videoId } });
      setItems((m) => ({ ...m, [playlistId]: (m[playlistId] || []).filter((i) => i.videoId !== videoId) }));
      setLists((l) => (l || []).map((p) => (p.id === playlistId ? { ...p, itemCount: Math.max(0, p.itemCount - 1) } : p)));
    } catch (e) {
      setErr(e instanceof ApiClientError ? e.message : lang === 'ar' ? 'تعذّر إزالة الفيديو' : 'Could not remove the video');
    }
  }

  async function removePlaylist(id: string) {
    setErr('');
    try {
      await api(`/api/playlists/${id}`, { method: 'DELETE' });
      setLists((l) => (l || []).filter((p) => p.id !== id));
      if (open === id) setOpen(null);
    } catch (e) {
      setErr(e instanceof ApiClientError ? e.message : lang === 'ar' ? 'تعذّر حذف القائمة' : 'Could not delete the playlist');
    }
  }

  return (
    <div className="space-y-4">
      <form onSubmit={create} className="panel flex flex-wrap items-end gap-3 p-4">
        <label className="min-w-[200px] flex-1 text-xs">
          <span className="muted">{lang === 'ar' ? 'اسم القائمة' : 'Playlist name'}</span>
          <input className="input mt-1 w-full" value={title} onChange={(e) => setTitle(e.target.value.slice(0, 80))} placeholder={lang === 'ar' ? 'أفضل اللحظات' : 'Best moments'} />
        </label>
        <label className="text-xs">
          <span className="muted">{lang === 'ar' ? 'الظهور' : 'Visibility'}</span>
          <select className="input mt-1 h-9 text-xs" value={visibility} onChange={(e) => setVisibility(e.target.value)}>
            <option value="PUBLIC">{lang === 'ar' ? 'عام' : 'Public'}</option>
            <option value="UNLISTED">{lang === 'ar' ? 'بالرابط فقط' : 'Unlisted'}</option>
            <option value="PRIVATE">{lang === 'ar' ? 'خاص' : 'Private'}</option>
          </select>
        </label>
        <button type="submit" className="btn-gold text-sm" disabled={busy || title.trim().length < 2}>
          {busy ? (lang === 'ar' ? 'جارٍ…' : 'Working…') : lang === 'ar' ? 'أنشئ' : 'Create'}
        </button>
      </form>

      {err ? <p className="rounded-xl border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-300">{err}</p> : null}
      {msg ? <p className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-300">{msg}</p> : null}

      {lists === null ? <div className="skeleton h-24" /> : null}
      {lists && lists.length === 0 ? (
        <div className="panel p-6 text-center text-sm text-white/60">{lang === 'ar' ? 'مفيش قوائم بعد. اعمل أول قائمة من فوق.' : 'No playlists yet. Create your first one above.'}</div>
      ) : null}

      <ul className="space-y-2">
        {(lists || []).map((p) => (
          <li key={p.id} className="panel p-3">
            <div className="flex flex-wrap items-center gap-3">
              <button type="button" onClick={() => openList(p.id)} className="min-w-0 flex-1 text-left">
                <p className="truncate text-sm font-semibold text-white/90">{p.title}</p>
                <p className="muted text-[11px]">
                  {p.itemCount} {lang === 'ar' ? 'فيديو' : 'videos'} · {p.visibility}
                </p>
              </button>
              <button type="button" className="chip text-[11px]" onClick={() => openList(p.id)}>
                {open === p.id ? (lang === 'ar' ? 'إغلاق' : 'Close') : lang === 'ar' ? 'عرض' : 'Open'}
              </button>
              <button type="button" className="chip text-[11px] text-red-300" onClick={() => removePlaylist(p.id)}>
                {lang === 'ar' ? 'حذف' : 'Delete'}
              </button>
            </div>
            {open === p.id ? (
              items[p.id] === undefined ? (
                <div className="skeleton mt-3 h-12" />
              ) : items[p.id].length === 0 ? (
                <p className="muted mt-3 text-[11px]">{lang === 'ar' ? 'القائمة فاضية. ضيف فيديوهات من صفحة تحليلات المبدع.' : 'Empty. Add videos from the creator analytics page.'}</p>
              ) : (
                <ul className="mt-3 space-y-2">
                  {items[p.id].map((i) => (
                    <li key={i.videoId} className="flex items-center gap-3 rounded-lg border border-white/5 bg-white/[0.02] p-2">
                      <span className="text-sm text-white/80">{i.title}</span>
                      <span className="muted ml-auto text-[11px]">{i.viewCount} 👁</span>
                      <button type="button" className="chip text-[10px] text-red-300" onClick={() => removeItem(p.id, i.videoId)}>
                        {lang === 'ar' ? 'إزالة' : 'Remove'}
                      </button>
                    </li>
                  ))}
                </ul>
              )
            ) : null}
          </li>
        ))}
      </ul>
    </div>
  );
}
