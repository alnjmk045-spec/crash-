'use client';

import { useEffect, useState } from 'react';
import { api } from '@/lib/client';

type Update = {
  slug: string;
  titleAr: string;
  bodyAr: string;
  category: string;
  pinned: boolean;
  publishedAt: string;
};

const when = (iso: string) =>
  new Date(iso).toLocaleDateString('ar-EG', { day: 'numeric', month: 'long', year: 'numeric' });

export default function NewsPage() {
  const [updates, setUpdates] = useState<Update[] | null>(null);
  const [err, setErr] = useState('');

  useEffect(() => {
    api<{ updates: Update[] }>('/api/news')
      .then((r) => setUpdates(r.updates))
      .catch(() => setErr('تعذّر تحميل التحديثات'));
  }, []);

  return (
    <div className="mx-auto max-w-2xl space-y-5 py-6">
      <header>
        <p className="eyebrow">أخبار</p>
        <h1 className="display-lg mt-2 !text-2xl">آخر تحديثات فورتريس</h1>
        <p className="lede mt-2">كل اللي اتفتح واتغيّر على المنصة، بالترتيب.</p>
      </header>

      {err && <div className="panel border-red-500/40 p-3 text-sm text-red-300">{err}</div>}
      {updates === null && !err && <div className="panel p-6 text-center text-sm muted">بيتحمّل…</div>}

      <div className="space-y-3">
        {(updates ?? []).map((u) => (
          <article key={u.slug} className="panel space-y-2 p-4">
            <div className="flex items-start justify-between gap-2">
              <h2 className="text-sm font-black text-white">{u.titleAr}</h2>
              {u.pinned && <span className="badge shrink-0 text-[10px]">مثبّت</span>}
            </div>
            <p className="muted text-[10px]">{when(u.publishedAt)}</p>
            <p className="text-xs leading-relaxed text-white/80">{u.bodyAr}</p>
          </article>
        ))}
      </div>
    </div>
  );
}
