'use client';

import { useState } from 'react';

/** Toggles a favourite through the API and shows the server's answer, not a guess. */
export function FavoriteButton({ slug, initial, signedIn }: { slug: string; initial: boolean; signedIn: boolean }) {
  const [on, setOn] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  async function toggle() {
    if (!signedIn) {
      window.location.href = '/login';
      return;
    }
    setBusy(true);
    setErr('');
    try {
      const res = await fetch('/api/games/favorites', {
        method: on ? 'DELETE' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ slug })
      });
      const json = await res.json();
      if (!json.ok) throw new Error(json.error?.message || 'تعذر الحفظ');
      setOn(json.data.favourite === true);
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'تعذر الحفظ');
    } finally {
      setBusy(false);
    }
  }

  return (
    <button
      type="button"
      onClick={toggle}
      disabled={busy}
      aria-pressed={on}
      aria-label={on ? 'إزالة من المفضلة' : 'إضافة للمفضلة'}
      title={err || undefined}
      className={`rounded-full border px-2.5 py-1 text-xs transition ${on ? 'border-gold-500/60 text-gold-300' : 'border-white/15 text-white/50 hover:text-gold-300'}`}
    >
      {on ? '★' : '☆'}
    </button>
  );
}
