'use client';

import Link from 'next/link';
import { useState } from 'react';
import { api, ApiClientError } from '@/lib/client';
import { cn } from '@/lib/utils';

export function JoinButton({ slug, initialJoined, initialCount, signedIn, lang = 'ar', isOwner = false }: { slug: string; initialJoined: boolean; initialCount: number; signedIn: boolean; lang?: 'ar' | 'en'; isOwner?: boolean }) {
  const [joined, setJoined] = useState(initialJoined);
  const [count, setCount] = useState(initialCount);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  if (!signedIn) {
    return (
      <Link href="/login" className="btn-gold text-sm">
        {lang === 'ar' ? 'سجّل الدخول للانضمام' : 'Sign in to join'}
      </Link>
    );
  }
  if (isOwner) {
    return <span className="chip chip-gold">{lang === 'ar' ? 'أنت المالك' : 'You own this'} · {count}</span>;
  }

  async function toggle() {
    if (busy) return;
    setBusy(true);
    setErr('');
    try {
      const r = await api<{ joined: boolean; memberCount: number }>(`/api/community/spaces/${slug}/join`, { method: 'POST' });
      setJoined(r.joined);
      setCount(r.memberCount);
    } catch (e) {
      setErr(e instanceof ApiClientError ? e.message : 'تعذّر تحديث العضوية');
    } finally {
      setBusy(false);
    }
  }

  return (
    <span className="inline-flex items-center gap-2">
      <button type="button" onClick={toggle} disabled={busy} className={cn(joined ? 'btn-outline text-sm' : 'btn-gold text-sm')}>
        {joined ? (lang === 'ar' ? 'عضو · إلغاء' : 'Joined · leave') : lang === 'ar' ? 'انضم' : 'Join'} · {count}
      </button>
      {err ? <span className="text-[11px] text-red-300">{err}</span> : null}
    </span>
  );
}
