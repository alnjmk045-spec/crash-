'use client';

import { useEffect, useState } from 'react';
import { api, ApiClientError } from '@/lib/client';

/** Adds a video to one of the member's playlists. Used on the creator analytics page. */
export function PlaylistPicker({ videoId, lang = 'ar' }: { videoId: string; lang?: 'ar' | 'en' }) {
  const [lists, setLists] = useState<{ id: string; title: string }[]>([]);
  const [chosen, setChosen] = useState('');
  const [state, setState] = useState<'idle' | 'busy' | 'done' | 'error'>('idle');
  const [err, setErr] = useState('');

  useEffect(() => {
    api<{ playlists: { id: string; title: string }[] }>('/api/playlists')
      .then((r) => {
        setLists(r.playlists);
        if (r.playlists[0]) setChosen(r.playlists[0].id);
      })
      .catch(() => setLists([]));
  }, []);

  if (lists.length === 0) return <span className="muted text-[10px]">{lang === 'ar' ? 'اعمل قائمة الأول' : 'Create a playlist first'}</span>;

  async function add() {
    if (!chosen) return;
    setState('busy');
    setErr('');
    try {
      await api(`/api/playlists/${chosen}/items`, { method: 'POST', json: { videoId } });
      setState('done');
    } catch (e) {
      setState('error');
      setErr(e instanceof ApiClientError ? e.message : 'error');
    }
  }

  return (
    <span className="inline-flex items-center gap-1">
      <select className="input h-7 text-[10px]" value={chosen} onChange={(e) => setChosen(e.target.value)}>
        {lists.map((l) => (
          <option key={l.id} value={l.id}>
            {l.title}
          </option>
        ))}
      </select>
      <button type="button" className="chip text-[10px]" onClick={add} disabled={state === 'busy'}>
        {state === 'done' ? (lang === 'ar' ? 'تمت الإضافة ✓' : 'Added ✓') : lang === 'ar' ? 'ضيف' : 'Add'}
      </button>
      {state === 'error' ? <span className="text-[10px] text-red-300">{err}</span> : null}
    </span>
  );
}
