'use client';

import Link from 'next/link';
import { egp } from '@/lib/format/money';
import { useEffect, useState } from 'react';
import { api, money, fmt, ago, ApiClientError } from '@/lib/client';
import { ownThumbnail } from '@/lib/thumbnails';

type Stats = {
  totals: {
    videos: number;
    views: number;
    qualifiedViews: number;
    likes: number;
    comments: number;
    followers: number;
    watchSeconds: number;
  };
  videos: {
    id: string;
    caption: string;
    thumbnailUrl: string | null;
    status: string;
    visibility: string;
    viewCount: number;
    qualifiedViews: number;
    likeCount: number;
    commentCount: number;
    createdAt: string;
  }[];
  earnings: { pendingCents: number; verifiedCents: number; approvedCents: number; payableCents: number; paidCents: number; lifetimeCents: number };
  payable: { currency: string; cents: number }[];
  ledger: { id: string; amountCents: number; currency: string; status: string; createdAt: string }[];
  violations: { id: string; title: string; body: string; createdAt: string }[];
};

/** Arabic labels for the two status chips under each post. */
/**
 * Payable earnings with their own currency. When the entries span more than one
 * currency the figure is withheld, because adding them would be a false total.
 */
function payableLabel(rows: { currency: string; cents: number }[]): string {
  if (rows.length === 0) return egp(0, 'ar');
  if (rows.length > 1) return 'عملات مختلفة';
  return rows[0].currency === 'EGP' ? egp(rows[0].cents, 'ar') : `${money(rows[0].cents, rows[0].currency, 'ar-EG')}`;
}

const STATUS_LABEL: Record<string, string> = {
  DRAFT: 'قيد المراجعة',
  PUBLISHED: 'منشور',
  PROCESSING: 'قيد المعالجة',
  BLOCKED: 'محظور',
  REJECTED: 'مرفوض',
  DELETED: 'محذوف'
};

const VISIBILITY_LABEL: Record<string, string> = {
  PUBLIC: 'عام',
  FOLLOWERS: 'للمتابعين',
  PRIVATE: 'خاص'
};

export default function StudioClient() {
  const [data, setData] = useState<Stats | null>(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api<Stats>('/api/creator/stats')
      .then(setData)
      .catch((e) => setError(e instanceof ApiClientError ? e.message : 'تعذّر تحميل الاستوديو'));
  }, []);

  async function apply() {
    setBusy(true);
    setNotice('');
    try {
      await api('/api/creator/apply', { method: 'POST', json: {} });
      setNotice('تم قبولك في برنامج صنّاع المحتوى!');
    } catch (e) {
      setNotice(e instanceof ApiClientError ? e.message : 'تعذّر التقديم');
    } finally {
      setBusy(false);
    }
  }

  if (error) {
    return (
      <div className="panel mx-auto max-w-md p-6 text-center">
        <p className="text-sm text-red-300">{error}</p>
        <Link href="/login" className="btn-gold mt-4">تسجيل الدخول</Link>
      </div>
    );
  }
  if (!data) return <div className="skeleton h-64" />;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="heading">استوديو المبدع</h1>
          <p className="muted mt-1">أداء فيديوهاتك، أرباحك، وتحذيراتك.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Link href="/studio/analytics" className="btn-ghost text-xs">التحليلات</Link>
          <Link href="/studio/playlists" className="btn-ghost text-xs">قوائم التشغيل</Link>
          <Link href="/upload" className="btn-gold">رفع فيديو</Link>
        </div>
      </div>

      {notice && (
        <p className="rounded-xl border border-gold-500/25 bg-gold-500/10 px-3 py-2 text-xs text-gold-200">{notice}</p>
      )}

      <section className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[
          ['فيديوهات', fmt(data.totals.videos)],
          ['مشاهدات', fmt(data.totals.views)],
          ['مشاهدات مؤهلة', fmt(data.totals.qualifiedViews)],
          ['وقت مشاهدة', `${fmt(Math.round(data.totals.watchSeconds / 60))} د`],
          ['إعجابات', fmt(data.totals.likes)],
          ['تعليقات', fmt(data.totals.comments)],
          ['متابعون', fmt(data.totals.followers)],
          ['أرباح قابلة للصرف', payableLabel(data.payable)]
        ].map(([label, value]) => (
          <div key={label} className="stat">
            <p className="text-[10px] text-white/40">{label}</p>
            <p className="mt-1 font-display text-lg font-bold text-gold-300">{value}</p>
          </div>
        ))}
      </section>

      <section className="panel p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-base font-bold text-white">برنامج صنّاع المحتوى</h2>
            <p className="mt-1 text-[11px] text-white/45">
              يتطلب 3 فيديوهات منشورة على الأقل، وبدون بلاغات مفتوحة. الأرباح منفصلة عن النقاط.
            </p>
          </div>
          <button onClick={apply} disabled={busy} className="btn-ghost text-xs">
            {busy ? 'جارٍ التقديم…' : 'تقديم للبرنامج'}
          </button>
        </div>
      </section>

      <section>
        <h2 className="heading mb-3 text-xl">فيديوهاتي</h2>
        {data.videos.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-white/10 px-6 py-10 text-center text-sm text-white/40">
            لا فيديوهات بعد.
          </div>
        ) : (
          <div className="panel divide-y divide-white/[0.05]">
            {data.videos.map((v) => (
              <div key={v.id} className="flex items-center gap-3 p-3">
                <div className="h-14 w-10 shrink-0 overflow-hidden rounded-lg bg-ink-900">
                  {v.thumbnailUrl && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={ownThumbnail(v.thumbnailUrl)} alt="" className="h-full w-full object-cover" />
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm text-white/85">{v.caption}</p>
                  <p className="text-[10px] text-white/35">
                    {ago(v.createdAt)} · {fmt(v.viewCount)} مشاهدة · {fmt(v.qualifiedViews)} مؤهلة
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-1.5">
                  <span className="chip text-[9px]">{VISIBILITY_LABEL[v.visibility] || v.visibility}</span>
                  <span className={v.status === 'DRAFT' ? 'chip text-[9px]' : 'chip-gold text-[9px]'}>
                    {STATUS_LABEL[v.status] || v.status}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="grid gap-4 lg:grid-cols-2">
        <div>
          <h2 className="heading mb-3 text-xl">أرباح حديثة</h2>
          <div className="panel divide-y divide-white/[0.05]">
            {data.ledger.length === 0 && <p className="p-5 text-center text-xs text-white/40">لا أرباح بعد.</p>}
            {data.ledger.map((l) => (
              <div key={l.id} className="flex items-center justify-between px-4 py-2.5">
                <span className="text-[11px] text-white/40">{ago(l.createdAt)}</span>
                <span className="text-sm font-semibold text-gold-300">{l.currency && l.currency !== 'EGP' ? money(l.amountCents, l.currency, 'ar-EG') : egp(l.amountCents, 'ar')}</span>
                <span className="chip text-[9px]">{l.status}</span>
              </div>
            ))}
          </div>
        </div>

        <div>
          <h2 className="heading mb-3 text-xl">تحذيرات وبلاغات</h2>
          <div className="panel divide-y divide-white/[0.05]">
            {data.violations.length === 0 && <p className="p-5 text-center text-xs text-white/40">لا تحذيرات — ممتاز!</p>}
            {data.violations.map((v) => (
              <div key={v.id} className="px-4 py-3">
                <p className="text-xs font-semibold text-amber-200">{v.title}</p>
                <p className="mt-0.5 text-[11px] text-white/50">{v.body}</p>
                <p className="mt-0.5 text-[10px] text-white/30">{ago(v.createdAt)}</p>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
