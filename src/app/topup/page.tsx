'use client';

import { useEffect, useMemo, useState } from 'react';
import { PageHero } from '@/components/PageHero';
import { ConfirmButton } from '@/components/ConfirmButton';
import { api, ApiClientError } from '@/lib/client';

type Route = { method: 'VODAFONE_CASH' | 'INSTAPAY' | 'BANK'; label: string; handle: string };

type Config = {
  open: boolean;
  closedReason: 'DISABLED' | 'NO_ROUTE' | 'NO_RATE' | null;
  egpPer1000Points: number;
  minPoints: number;
  maxPoints: number;
  routes: Route[];
};

type Request = {
  id: string;
  points: number;
  amountCents: number;
  currency: string;
  method: string;
  reference: string | null;
  status: 'PENDING' | 'PAID' | 'REJECTED' | 'CANCELED' | 'EXPIRED';
  reviewNote: string | null;
  createdAt: string;
};

type Payload = { config: Config; mine: Request[]; pointsBalance: number };

const STATUS_LABEL: Record<Request['status'], string> = {
  PENDING: 'مستني تأكيد الإدارة',
  PAID: 'تم الشحن',
  REJECTED: 'مرفوض',
  CANCELED: 'اتلغى',
  EXPIRED: 'فات وقته'
};

function egp(cents: number) {
  return (cents / 100).toLocaleString('ar-EG-u-nu-latn', { minimumFractionDigits: 0, maximumFractionDigits: 2 });
}

export default function TopUpPage() {
  const [data, setData] = useState<Payload | null>(null);
  const [error, setError] = useState('');
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const [points, setPoints] = useState('1000');
  const [method, setMethod] = useState<Route['method'] | ''>('');
  const [reference, setReference] = useState('');
  const [note, setNote] = useState('');

  function load() {
    api<Payload>('/api/topups')
      .then((d) => {
        setData(d);
        if (!method && d.config.routes[0]) setMethod(d.config.routes[0].method);
      })
      .catch((e) => setError(e instanceof ApiClientError ? e.message : 'تعذّر تحميل صفحة الشحن'));
  }

  useEffect(load, []);

  const config = data?.config;
  const pending = (data?.mine ?? []).find((r) => r.status === 'PENDING') ?? null;

  const total = useMemo(() => {
    const n = Number(points);
    if (!config || !config.egpPer1000Points || !Number.isFinite(n) || n <= 0) return null;
    return Math.ceil((n * config.egpPer1000Points * 100) / 1000);
  }, [points, config]);

  async function submit() {
    if (!config) return;
    setBusy(true);
    setMsg('');
    try {
      await api('/api/topups', {
        method: 'POST',
        json: { points: Number(points), method, reference: reference.trim() || undefined, note: note.trim() || undefined }
      });
      setMsg('تم إرسال الطلب. حوّل المبلغ على الرقم اللي فوق، والإدارة هتأكد إنه وصل وتضيف النقاط.');
      setReference('');
      setNote('');
      load();
    } catch (e) {
      setMsg(e instanceof ApiClientError ? e.message : 'مقدرناش نرسل الطلب');
    } finally {
      setBusy(false);
    }
  }

  async function cancel(id: string) {
    setBusy(true);
    setMsg('');
    try {
      await api(`/api/topups?id=${encodeURIComponent(id)}`, { method: 'DELETE' });
      setMsg('تم إلغاء الطلب.');
      load();
    } catch (e) {
      setMsg(e instanceof ApiClientError ? e.message : 'مقدرناش نلغي الطلب');
    } finally {
      setBusy(false);
    }
  }

  const chosenRoute = config?.routes.find((r) => r.method === method) ?? null;

  return (
    <main>
      <PageHero
        title="شحن الرصيد"
        sub="اشحن نقاطك بفلوس عن طريق فودافون كاش أو إنستاباي. النقاط بتتحول بعد ما الإدارة تأكد إن المبلغ وصل."
      />

      <div className="container-fx space-y-5 py-6">
        {msg && <p className="rounded-xl border border-gold-500/25 bg-gold-500/10 px-3 py-2 text-xs text-gold-200">{msg}</p>}
        {error && <p className="rounded-xl border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-300">{error}</p>}

        {data && (
          <p className="text-xs text-white/55">
            رصيدك: <span className="font-bold text-gold-300">{data.pointsBalance.toLocaleString('en-US')}</span> نقطة
          </p>
        )}

        {config && !config.open && (
          <div className="panel p-6 text-center">
            <p className="text-sm font-bold text-white">الشحن مش مفتوح دلوقتي</p>
            <p className="mx-auto mt-2 max-w-md text-xs leading-relaxed text-white/50">
              {config.closedReason === 'NO_ROUTE'
                ? 'الإدارة لسه محددتش رقم التحويل اللي تبعت عليه. لحد ما يتحدد، تقدر تجمع نقاط من المهام والفيديوهات والهدايا اليومية.'
                : 'التحويل بالنقاط مش متاح دلوقتي. تقدر تجمع نقاط من المهام والفيديوهات والهدايا اليومية في الوقت الحالي.'}
            </p>
          </div>
        )}

        {config && config.open && (
          <section className="panel p-4">
            <h2 className="heading text-lg">اطلب شحن</h2>
            <p className="mt-1 text-[11px] text-white/45">
              سعر الألف نقطة دلوقتي: <span className="font-bold text-gold-300">{config.egpPer1000Points.toLocaleString('ar-EG-u-nu-latn')} ج.م</span>
            </p>

            {pending ? (
              <div className="mt-4 rounded-xl border border-gold-500/25 bg-gold-500/[0.07] p-3">
                <p className="text-xs text-gold-200">
                  عندك طلب شحن مستني: {pending.points.toLocaleString('en-US')} نقطة مقابل {egp(pending.amountCents)} ج.م. الإدارة هتأكده قريب.
                </p>
                <ConfirmButton
                  label="إلغاء الطلب"
                  question="تلغي طلب الشحن المستني ده؟"
                  confirmLabel="ألغي"
                  disabled={busy}
                  onConfirm={() => cancel(pending.id)}
                  className="btn h-8 px-3 text-xs mt-2"
                />
              </div>
            ) : (
              <div className="mt-3 space-y-3">
                <div>
                  <label className="text-[11px] text-white/50">عدد النقاط</label>
                  <input
                    className="input mt-1 w-full"
                    inputMode="numeric"
                    value={points}
                    onChange={(e) => setPoints(e.target.value.replace(/[^0-9]/g, ''))}
                    placeholder={`من ${config.minPoints} لـ ${config.maxPoints}`}
                  />
                  <p className="mt-1 text-[10px] text-white/35">
                    من {config.minPoints.toLocaleString('en-US')} لـ {config.maxPoints.toLocaleString('en-US')} نقطة
                  </p>
                </div>

                <div>
                  <label className="text-[11px] text-white/50">طريقة الدفع</label>
                  <div className="mt-1 flex flex-wrap gap-2">
                    {config.routes.map((r) => (
                      <button
                        key={r.method}
                        type="button"
                        onClick={() => setMethod(r.method)}
                        className={`chip text-[11px] ${method === r.method ? 'border-gold-500/60 text-gold-200' : ''}`}
                      >
                        {r.label}
                      </button>
                    ))}
                  </div>
                  {chosenRoute && (
                    <p className="mt-2 rounded-lg bg-white/[0.04] px-3 py-2 text-[11px] text-white/60">
                      ابعت على {chosenRoute.label}: <span className="font-bold text-white/85">{chosenRoute.handle}</span>
                    </p>
                  )}
                </div>

                <div>
                  <label className="text-[11px] text-white/50">الرقم اللي بعت منه (اختياري)</label>
                  <input
                    className="input mt-1 w-full"
                    value={reference}
                    onChange={(e) => setReference(e.target.value.slice(0, 80))}
                    placeholder="مثال: 010xxxxxxxx"
                  />
                  <p className="mt-1 text-[10px] text-white/35">بيسهّل مطابقة التحويل بسرعة.</p>
                </div>

                <div>
                  <label className="text-[11px] text-white/50">ملاحظة (اختياري)</label>
                  <input
                    className="input mt-1 w-full"
                    value={note}
                    onChange={(e) => setNote(e.target.value.slice(0, 300))}
                  />
                </div>

                <div className="flex items-center justify-between gap-3 border-t border-white/[0.06] pt-3">
                  <p className="text-sm text-white/70">
                    الإجمالي:{' '}
                    <span className="font-bold text-gold-300">{total === null ? '—' : `${egp(total)} ج.م`}</span>
                  </p>
                  <ConfirmButton
                    label="أرسل الطلب"
                    question={`تطلب ${points || '0'} نقطة مقابل ${total === null ? '—' : `${egp(total)} ج.م`}؟ الطلب مش هيضيف نقاط غير بعد ما الإدارة تأكد إن المبلغ وصل.`}
                    confirmLabel="أرسل"
                    disabled={busy || total === null}
                    onConfirm={submit}
                    className="btn btn-gold h-9 px-4 text-xs"
                  />
                </div>
              </div>
            )}
          </section>
        )}

        {data && data.mine.length > 0 && (
          <section>
            <h2 className="heading mb-2 text-lg">طلباتك</h2>
            <div className="panel divide-y divide-white/[0.05]">
              {data.mine.map((r) => (
                <div key={r.id} className="flex items-center justify-between gap-2 px-4 py-3">
                  <div>
                    <p className="text-sm text-white/85">
                      {r.points.toLocaleString('en-US')} نقطة · {egp(r.amountCents)} ج.م
                    </p>
                    <p className="text-[10px] text-white/35">
                      {STATUS_LABEL[r.status]} · {new Date(r.createdAt).toLocaleDateString('ar-EG-u-nu-latn')}
                      {r.reviewNote ? ` · ${r.reviewNote}` : ''}
                    </p>
                  </div>
                  <span className="chip text-[9px]">{STATUS_LABEL[r.status]}</span>
                </div>
              ))}
            </div>
          </section>
        )}
      </div>
    </main>
  );
}
