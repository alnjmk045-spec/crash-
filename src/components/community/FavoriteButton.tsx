'use client';

import { useState } from 'react';
import { api, ApiClientError } from '@/lib/client';
import { cn } from '@/lib/utils';

/** Save/unsave any item into Favorites. `initial` comes from the server read. */
export function FavoriteButton({
  kind,
  targetId,
  title,
  href,
  initial,
  signedIn
}: {
  kind: string;
  targetId: string;
  title: string;
  href: string;
  initial: boolean;
  signedIn: boolean;
}) {
  const [on, setOn] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  if (!signedIn) return null;

  async function toggle() {
    if (busy) return;
    setBusy(true);
    setErr('');
    try {
      const r = await api<{ favorited: boolean }>('/api/favorites', { method: 'POST', json: { kind, targetId, title, href } });
      setOn(r.favorited);
    } catch (e) {
      setErr(e instanceof ApiClientError ? e.message : 'تعذّر الحفظ');
    } finally {
      setBusy(false);
    }
  }

  return (
    <button type="button" onClick={toggle} disabled={busy} className={cn('chip', on && 'chip-gold')} aria-pressed={on} title={err || (on ? 'إزالة من المفضلة' : 'حفظ في المفضلة')}>
      {on ? '★' : '☆'}
    </button>
  );
}
