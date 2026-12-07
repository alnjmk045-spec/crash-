'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { api, ApiClientError } from '@/lib/client';

type Group = {
  slug: string;
  name: string;
  description: string | null;
  owner: string;
  pricePoints: number;
  members: number;
  memberLimit: number | null;
};

type OwnerStats = {
  activeMembers: number;
  payments: number;
  collectedPoints: number;
  platformPoints: number;
  ownerPoints: number;
};

type Payload = { group: Group | null; mine: string | null; ownerStats: OwnerStats | null };

const pts = (n: number) => n.toLocaleString('en-US');

const dateAr = (iso: string) =>
  new Date(iso).toLocaleDateString('ar-EG', { day: 'numeric', month: 'long', year: 'numeric' });

export default function ClubPage() {
  const params = useParams<{ slug: string }>();
  const slug = params?.slug;
  const [data, setData] = useState<Payload | null>(null);
  const [months, setMonths] = useState(1);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');
  const [notFound, setNotFound] = useState(false);

  function load() {
    if (!slug) return;
    api<Payload>(`/api/clubs/${slug}`)
      .then((r) => {
        setData(r);
        setNotFound(!r.group);
        setErr('');
      })
      .catch((e) => setErr(e instanceof ApiClientError ? e.message : 'تعذّر تحميل النادي'));
  }

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [slug]);

  async function join() {
    setBusy(true);
    setErr('');
    setMsg('');
    try {
      const res = await api<{ amountPoints: number; expiresAt: string; balance: number }>(`/api/clubs/${slug}`, {
        method: 'POST',
        json: { months }
      });
      setMsg(
        `اشتراكك اتفعّل لحد ${dateAr(res.expiresAt)}. دفعت ${pts(res.amountPoints)} نقطة، وباقي رصيدك ${pts(res.balance)}.`
      );
      load();
    } catch (e) {
      setErr(e instanceof ApiClientError ? e.message : 'تعذّر إتمام الاشتراك');
    } finally {
      setBusy(false);
    }
  }

  const g = data?.group;
  const total = g ? g.pricePoints * months : 0;

  if (notFound) {
    return (
      <div className="mx-auto max-w-2xl space-y-4 py-10 text-center">
        <p className="text-sm font-bold text-white">النادي مش موجود</p>
        <Link href="/clubs" className="btn btn-ghost h-9 px-4 text-xs">
          كل النوادي
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-2xl space-y-5 py-6">
      <Link href="/clubs" className="muted text-[11px]">
        ← النوادي
      </Link>

      {!g && !err && <div className="panel p-6 text-center text-sm muted">بيتحمّل…</div>}
      {err && <div className="panel border-red-500/40 p-3 text-sm text-red-300">{err}</div>}

      {g && (
        <>
          <header className="overflow-hidden rounded-3xl border border-gold-500/25 bg-ink-850/70 shadow-[0_30px_80px_-50px_rgba(232,182,76,0.6)]">
            {slug === 'fortress-golden-club' && (
              <img
                src="/club-art/golden.webp"
                alt={g.name}
                width={960}
                height={420}
                loading="eager"
                decoding="async"
                className="h-40 w-full object-cover"
              />
            )}
            <div className="space-y-2 p-5">
              <p className="eyebrow">نادي</p>
              <h1 className="display-lg !text-2xl">{g.name}</h1>
              {g.description && <p className="lede mt-1">{g.description}</p>}
              <div className="flex flex-wrap items-center gap-3 pt-1 text-[11px]">
                <span className="muted">صاحب النادي: {g.owner}</span>
                <span className="text-gold-300">
                  {g.members === 0 ? 'كن أول عضو' : `${g.members}${g.memberLimit ? ` / ${g.memberLimit}` : ''} عضو`}
                </span>
                <span className="badge text-[10px]">{pts(g.pricePoints)} نقطة/شهر</span>
              </div>
              <p className="muted text-[11px] leading-relaxed">
                80% من كل اشتراك لصاحب النادي، و20% للمنصة. الدفع بالنقاط بس — من غير كارت.
              </p>
            </div>
          </header>

          {msg && <div className="panel border-emerald-500/40 p-3 text-sm text-emerald-300">{msg}</div>}

          {data?.mine && (
            <div className="panel flex items-center justify-between p-4">
              <span className="text-sm font-bold text-emerald-300">عضو لحد {dateAr(data.mine)}</span>
              <span className="muted text-[11px]">تقدر تجدد في أي وقت</span>
            </div>
          )}

          {data?.ownerStats ? (
            <section className="panel space-y-3 p-4">
              <p className="eyebrow">أرقام النادي</p>
              <div className="grid grid-cols-2 gap-3 text-sm">
                <div>
                  <p className="muted text-[11px]">أعضاء نشطين</p>
                  <p className="font-black text-white">{pts(data.ownerStats.activeMembers)}</p>
                </div>
                <div>
                  <p className="muted text-[11px]">عدد الاشتراكات</p>
                  <p className="font-black text-white">{pts(data.ownerStats.payments)}</p>
                </div>
                <div>
                  <p className="muted text-[11px]">إجمالي المحصّل</p>
                  <p className="font-black text-white">{pts(data.ownerStats.collectedPoints)} نقطة</p>
                </div>
                <div>
                  <p className="muted text-[11px]">حصتك</p>
                  <p className="font-black text-gold-300">{pts(data.ownerStats.ownerPoints)} نقطة</p>
                </div>
              </div>
              <p className="muted text-[11px]">
                نصيب المنصة {pts(data.ownerStats.platformPoints)} نقطة (20%).
              </p>
            </section>
          ) : (
            <section className="panel space-y-3 p-4">
              <p className="eyebrow">اشترك</p>
              <div className="flex gap-2">
                {[1, 3, 6].map((m) => (
                  <button
                    key={m}
                    className={months === m ? 'btn btn-luxe h-9 flex-1 text-xs' : 'btn btn-ghost h-9 flex-1 text-xs'}
                    onClick={() => setMonths(m)}
                  >
                    {m} {m === 1 ? 'شهر' : 'شهور'}
                  </button>
                ))}
              </div>
              <div className="flex items-center justify-between text-sm">
                <span className="muted">الإجمالي</span>
                <span className="font-black text-gold-300">{pts(total)} نقطة</span>
              </div>
              {err && (
                <p className="rounded-xl border border-red-500/40 bg-red-500/10 px-3 py-2 text-xs text-red-200">
                  {err}
                </p>
              )}
              <button className="btn btn-luxe w-full" disabled={busy} onClick={join}>
                {busy ? 'بيدفع…' : data?.mine ? 'جدّد الاشتراك' : 'اشترك بالنقاط'}
              </button>
              <p className="muted text-[11px]">
                الدفع بالنقاط بس. 20% من قيمة الاشتراك للمنصة والباقي لصاحب النادي.
              </p>
            </section>
          )}
        </>
      )}
    </div>
  );
}
