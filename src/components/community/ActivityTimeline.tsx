'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { api, ago } from '@/lib/client';

type Item = { id: string; type: string; title: string; detail: string | null; href: string | null; points: number | null; at: string };
const TYPES: { key: string; ar: string; en: string }[] = [
  { key: 'all', ar: 'الكل', en: 'All' },
  { key: 'post', ar: 'منشورات', en: 'Posts' },
  { key: 'comment', ar: 'تعليقات', en: 'Comments' },
  { key: 'game', ar: 'ألعاب', en: 'Games' },
  { key: 'achievement', ar: 'إنجازات', en: 'Achievements' },
  { key: 'points', ar: 'نقاط', en: 'Points' },
  { key: 'follow', ar: 'متابعات', en: 'Follows' }
];

export function ActivityTimeline({ lang = 'ar' }: { lang?: 'ar' | 'en' }) {
  const [type, setType] = useState('all');
  const [items, setItems] = useState<Item[] | null>(null);
  const [cursor, setCursor] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  function load(next = false) {
    setBusy(true);
    setErr('');
    const qs = new URLSearchParams({ type, take: '30' });
    if (next && cursor) qs.set('cursor', cursor);
    api<{ items: Item[]; nextCursor: string | null }>(`/api/activity?${qs.toString()}`)
      .then((r) => {
        setItems((prev) => (next ? [...(prev || []), ...r.items] : r.items));
        setCursor(r.nextCursor);
      })
      .catch(() => {
        setItems((prev) => (next ? prev : []));
        setErr(lang === 'ar' ? 'تعذّر تحميل النشاط' : 'Could not load activity');
      })
      .finally(() => setBusy(false));
  }

  useEffect(() => {
    setItems(null);
    load(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [type]);

  return (
    <div className="space-y-4">
      <div className="no-scrollbar flex gap-2 overflow-x-auto">
        {TYPES.map((t) => (
          <button key={t.key} type="button" onClick={() => setType(t.key)} className={`chip whitespace-nowrap ${type === t.key ? 'chip-gold' : ''}`}>
            {lang === 'ar' ? t.ar : t.en}
          </button>
        ))}
      </div>

      {items === null ? <div className="skeleton h-32" /> : null}
      {items && items.length === 0 ? (
        <div className="panel p-6 text-center text-sm text-white/60">{lang === 'ar' ? 'مفيش نشاط في الفترة دي.' : 'No activity here yet.'}</div>
      ) : null}

      <ul className="space-y-2">
        {(items || []).map((i) => (
          <li key={i.id} className="panel flex items-start gap-3 p-3">
            <span className="mt-0.5 text-lg" aria-hidden="true">
              {i.type === 'post' ? '📝' : i.type === 'comment' ? '💬' : i.type === 'game' ? '🎮' : i.type === 'achievement' ? '🏆' : i.type === 'points' ? '🪙' : '👤'}
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-sm text-white/90">
                {i.href ? (
                  <Link href={i.href} className="hover:text-gold-300">
                    {i.title}
                  </Link>
                ) : (
                  i.title
                )}
              </p>
              {i.detail ? <p className="muted mt-0.5 line-clamp-2 text-[11px]">{i.detail}</p> : null}
            </div>
            <span className="muted shrink-0 text-[10px]">{ago(i.at, lang)}</span>
          </li>
        ))}
      </ul>

      {cursor ? (
        <button type="button" className="btn-outline w-full text-sm" onClick={() => load(true)} disabled={busy}>
          {busy ? (lang === 'ar' ? 'جارٍ التحميل…' : 'Loading…') : lang === 'ar' ? 'المزيد' : 'Load more'}
        </button>
      ) : null}
      {err ? <p className="text-[11px] text-red-300">{err}</p> : null}
    </div>
  );
}
