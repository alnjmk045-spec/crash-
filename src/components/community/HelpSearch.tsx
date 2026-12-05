'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { api } from '@/lib/client';

type Article = { id: string; slug: string; category: string; titleAr: string; titleEn: string; tags: string[]; views: number };

/** Live knowledge-base search against /api/help/articles. */
export function HelpSearch({ lang = 'ar', initialQuery = '' }: { lang?: 'ar' | 'en'; initialQuery?: string }) {
  const [q, setQ] = useState(initialQuery);
  const [rows, setRows] = useState<Article[] | null>(null);
  const [err, setErr] = useState('');

  useEffect(() => {
    const handle = setTimeout(() => {
      api<{ articles: Article[] }>(`/api/help/articles?q=${encodeURIComponent(q)}`)
        .then((r) => {
          setRows(r.articles);
          setErr('');
        })
        .catch(() => {
          setRows([]);
          setErr(lang === 'ar' ? 'تعذّر البحث دلوقتي' : 'Search is unavailable right now');
        });
    }, 250);
    return () => clearTimeout(handle);
  }, [q, lang]);

  return (
    <div className="space-y-3">
      <input
        className="input w-full"
        value={q}
        onChange={(e) => setQ(e.target.value)}
        placeholder={lang === 'ar' ? 'ابحث في مركز المساعدة…' : 'Search the help center…'}
        aria-label={lang === 'ar' ? 'بحث' : 'Search'}
      />
      {rows === null ? <div className="skeleton h-12" /> : null}
      {rows && rows.length === 0 && q.trim() ? (
        <p className="muted text-xs">{lang === 'ar' ? 'مفيش مقال مطابق. جرّب كلمة تانية أو افتح تذكرة دعم.' : 'No matching article. Try another word or open a support ticket.'}</p>
      ) : null}
      {rows && rows.length > 0 ? (
        <ul className="space-y-2">
          {rows.map((a) => (
            <li key={a.id}>
              <Link href={`/help/${a.slug}`} className="panel block p-3 hover:border-gold-500/40">
                <p className="text-sm text-white/90">{lang === 'ar' ? a.titleAr : a.titleEn}</p>
                <p className="muted mt-1 text-[11px]">
                  {a.category} · {a.views} {lang === 'ar' ? 'قراءة' : 'views'}
                </p>
              </Link>
            </li>
          ))}
        </ul>
      ) : null}
      {err ? <p className="text-[11px] text-red-300">{err}</p> : null}
    </div>
  );
}
