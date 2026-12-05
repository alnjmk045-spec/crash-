'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { api } from '@/lib/client';

type Offer = {
  id: string;
  titleAr: string;
  titleEn: string | null;
  description: string;
  perkAr: string;
  imageUrl: string | null;
  linkUrl: string | null;
  linkLabelAr: string | null;
  linkLabelEn: string | null;
  startsAt: string;
  endsAt: string;
};

function pad(n: number) {
  return n.toString().padStart(2, '0');
}

function Countdown({ endsAt }: { endsAt: string }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(t);
  }, []);
  const left = Math.max(0, new Date(endsAt).getTime() - now);
  const days = Math.floor(left / 86_400_000);
  const h = Math.floor((left % 86_400_000) / 3_600_000);
  const m = Math.floor((left % 3_600_000) / 60_000);
  const s = Math.floor((left % 60_000) / 1000);
  if (left <= 0) return <span className="text-red-400">انتهى</span>;
  return (
    <span dir="ltr" className="font-mono tabular-nums text-gold-300">
      {days > 0 ? `${days}d ` : ''}
      {pad(h)}:{pad(m)}:{pad(s)}
    </span>
  );
}

function OfferCard({ offer, mode }: { offer: Offer; mode: 'live' | 'upcoming' }) {
  return (
    <div className="overflow-hidden rounded-2xl border border-gold-500/20 bg-panel">
      {offer.imageUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={offer.imageUrl} alt={offer.titleAr} className="h-40 w-full object-cover" loading="lazy" />
      ) : null}
      <div className="p-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="font-bold text-gold-100">{offer.titleAr}</h2>
          {offer.perkAr ? <span className="mt-1 inline-block rounded-full border border-gold-500/30 bg-gold-500/10 px-2 py-0.5 text-[11px] text-gold-300">{offer.perkAr}</span> : null}
        </div>
        <span className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] ${mode === 'live' ? 'bg-emerald-500/15 text-emerald-300' : 'bg-white/10 text-white/50'}`}>
          {mode === 'live' ? 'شغال الآن' : 'قادم'}
        </span>
      </div>
      {offer.description ? <p className="muted mt-2 text-sm leading-6">{offer.description}</p> : null}
      <div className="mt-3 flex items-center justify-between border-t border-white/5 pt-2 text-xs">
        {mode === 'live' ? (
          <>
            <span className="text-white/40">ينتهي خلال</span>
            <Countdown endsAt={offer.endsAt} />
          </>
        ) : (
          <>
            <span className="text-white/40">يبدأ</span>
            <span className="text-white/70">{new Date(offer.startsAt).toLocaleString('ar-EG', { dateStyle: 'medium', timeStyle: 'short' })}</span>
          </>
        )}
      </div>
      {offer.linkUrl ? (
        <a
          href={offer.linkUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="btn-luxe mt-3 flex h-10 items-center justify-center text-sm"
        >
          {offer.linkLabelAr || 'فتح العرض'}
        </a>
      ) : null}
      </div>
    </div>
  );
}

export function OffersClient() {
  const [live, setLive] = useState<Offer[]>([]);
  const [upcoming, setUpcoming] = useState<Offer[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let on = true;
    api<{ live: Offer[]; upcoming: Offer[] }>('/api/offers')
      .then((d) => {
        if (!on) return;
        setLive(d.live);
        setUpcoming(d.upcoming);
      })
      .catch(() => {})
      .finally(() => on && setLoading(false));
    return () => {
      on = false;
    };
  }, []);

  const empty = useMemo(() => !loading && live.length === 0 && upcoming.length === 0, [loading, live, upcoming]);

  return (
    <section className="mt-6 space-y-3">
      {loading ? <div className="skeleton h-28 w-full" /> : null}
      {empty ? (
        <div className="rounded-2xl border border-white/10 bg-panel px-6 py-12 text-center">
          <svg viewBox="0 0 24 24" className="mx-auto h-8 w-8 text-gold-400/80" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M20 12v9H4v-9M2 7h20v5H2zM12 22V7M12 7H7.5a2.5 2.5 0 0 1 0-5C11 2 12 7 12 7Zm0 0h4.5a2.5 2.5 0 0 0 0-5C13 2 12 7 12 7Z" />
          </svg>
          <p className="mt-3 text-base font-bold text-white">مفيش عروض شغالة دلوقتي</p>
          <p className="muted mx-auto mt-1 max-w-sm text-sm leading-relaxed">
            العروض بتنزل على فترات، وأول ما ينزل عرض جديد هيظهر هنا فورًا مع وقته المتبقي.
          </p>
          <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
            <Link href="/earn" className="btn-luxe h-10 px-5 text-sm">اكسب نقاط</Link>
            <Link href="/rewards" className="btn btn-ghost h-10 px-5 text-sm">المكافآت</Link>
          </div>
        </div>
      ) : null}
      {live.map((o) => (
        <OfferCard key={o.id} offer={o} mode="live" />
      ))}
      {upcoming.map((o) => (
        <OfferCard key={o.id} offer={o} mode="upcoming" />
      ))}
    </section>
  );
}
