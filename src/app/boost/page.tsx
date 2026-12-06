'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { api, ApiClientError } from '@/lib/client';

type Option = { hours: number; points: number };
type Payload = {
  pricePerDay: number;
  weight: number;
  options: Option[];
  active: { endsAt: string; points: number } | null;
  signedIn: boolean;
};

const pts = (n: number) => n.toLocaleString('en-US');

const dateAr = (iso: string) =>
  new Date(iso).toLocaleDateString('ar-EG', { day: 'numeric', month: 'long', hour: 'numeric', minute: '2-digit' });

export default function BoostPage() {
  const [data, setData] = useState<Payload | null>(null);
  const [balance, setBalance] = useState<number | null>(null);
  const [hours, setHours] = useState(24);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  function load() {
    api<Payload>('/api/boosts')
      .then(setData)
      .catch((e) => setErr(e instanceof ApiClientError ? e.message : 'تعذّر تحميل البوست'));
    api<{ balance: number }>('/api/store/points')
      .then((r) => setBalance(r.balance))
      .catch(() => setBalance(null));
  }

  useEffect(() => {
    load();
  }, []);

  async function buy() {
    setBusy(true);
    setErr('');
    setMsg('');
    try {
      const res = await api<{ hours: number; points: number; endsAt: string; balance: number }>('/api/boosts', {
        method: 'POST',
        json: { hours }
      });
      setMsg(`البوست اتفعّل ${res.hours} ساعة لحد ${dateAr(res.endsAt)}. دفعت ${pts(res.points)} نقطة.`);
      load();
    } catch (e) {
      setErr(e instanceof ApiClientError ? e.message : 'تعذّر شراء البوست');
    } finally {
      setBusy(false);
    }
  }

  const chosen = data?.options.find((o) => o.hours === hours);
  const cost = chosen?.points ?? 0;

  return (
    <div className="mx-auto max-w-2xl space-y-5 py-6">
      <header>
        <p className="eyebrow">بوست</p>
        <h1 className="display-lg mt-2 !text-2xl">بوست الترند</h1>
        <p className="lede mt-2">
          خلّي حسابك يبان أكتر في الترند لمدة محددة. البوست بيزوّد وزنك {data?.weight ?? 3} أضعاف،
          وبالنقاط بس.
        </p>
      </header>

      {err && <div className="panel border-red-500/40 p-3 text-sm text-red-300">{err}</div>}
      {msg && <div className="panel border-emerald-500/40 p-3 text-sm text-emerald-300">{msg}</div>}

      {data?.active && (
        <div className="panel flex items-center justify-between p-4">
          <span className="text-sm font-bold text-emerald-300">بوست شغال</span>
          <span className="muted text-[11px]">لحد {dateAr(data.active.endsAt)}</span>
        </div>
      )}

      {data && !data.signedIn && (
        <div className="panel space-y-3 p-5 text-center">
          <p className="text-sm font-bold text-white">سجّل الدخول الأول</p>
          <Link href="/login" className="btn btn-luxe inline-flex h-9 px-4 text-xs">
            تسجيل الدخول
          </Link>
        </div>
      )}

      {data?.signedIn && (
        <section className="panel space-y-3 p-4">
          <div className="flex items-center justify-between text-sm">
            <span className="muted">السعر</span>
            <span className="font-black text-gold-300">{pts(data.pricePerDay)} نقطة / 24 ساعة</span>
          </div>
          {balance !== null && (
            <div className="flex items-center justify-between text-sm">
              <span className="muted">رصيدك</span>
              <span className={balance >= cost ? 'text-white' : 'text-red-300'}>{pts(balance)} نقطة</span>
            </div>
          )}

          <div className="flex gap-2">
            {data.options.map((o) => (
              <button
                key={o.hours}
                className={hours === o.hours ? 'btn btn-luxe h-9 flex-1 text-xs' : 'btn btn-ghost h-9 flex-1 text-xs'}
                onClick={() => setHours(o.hours)}
              >
                {o.hours} ساعة
              </button>
            ))}
          </div>

          <div className="flex items-center justify-between text-sm">
            <span className="muted">الإجمالي</span>
            <span className="font-black text-gold-300">{pts(cost)} نقطة</span>
          </div>

          {balance !== null && balance < cost && (
            <p className="rounded-xl border border-red-500/40 bg-red-500/10 px-3 py-2 text-xs text-red-200">
              ناقصك {pts(cost - balance)} نقطة عشان تشتري البوست. اجمع النقاط من «اكسب» وبعدين ارجع هنا.
            </p>
          )}

          <button className="btn btn-luxe w-full" disabled={busy || (balance !== null && balance < cost)} onClick={buy}>
            {busy ? 'بيتفعّل…' : `فعّل البوست ${hours} ساعة`}
          </button>

          <p className="muted text-[11px]">
            البوست بالنقاط بس، ومش بيضمن مكان محدد في الترند. بيزوّد وزن حسابك لما الترند يترتّب.
          </p>
        </section>
      )}
    </div>
  );
}
