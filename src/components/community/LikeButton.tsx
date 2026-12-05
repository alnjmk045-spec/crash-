'use client';

import Link from 'next/link';
import { useState } from 'react';
import { api, ApiClientError } from '@/lib/client';
import { cn } from '@/lib/utils';

export function LikeButton({ postId, initialLiked, initialCount, signedIn, lang = 'ar' }: { postId: string; initialLiked: boolean; initialCount: number; signedIn: boolean; lang?: 'ar' | 'en' }) {
  const [liked, setLiked] = useState(initialLiked);
  const [count, setCount] = useState(initialCount);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  if (!signedIn) {
    return (
      <Link href="/login" className="chip" title={lang === 'ar' ? 'سجّل الدخول للإعجاب' : 'Sign in to like'}>
        ♡ {count}
      </Link>
    );
  }

  async function toggle() {
    if (busy) return;
    setBusy(true);
    setErr('');
    const prev = { liked, count };
    setLiked(!liked);
    setCount(Math.max(0, count + (liked ? -1 : 1)));
    try {
      const r = await api<{ liked: boolean; likeCount: number }>(`/api/community/posts/${postId}/like`, { method: 'POST' });
      setLiked(r.liked);
      setCount(r.likeCount);
    } catch (e) {
      setLiked(prev.liked);
      setCount(prev.count);
      setErr(e instanceof ApiClientError ? e.message : 'تعذّر تسجيل الإعجاب');
    } finally {
      setBusy(false);
    }
  }

  return (
    <button type="button" onClick={toggle} disabled={busy} aria-pressed={liked} className={cn('chip transition', liked && 'chip-gold')} title={err || undefined}>
      {liked ? '♥' : '♡'} {count}
      {err ? <span className="sr-only">{err}</span> : null}
    </button>
  );
}
