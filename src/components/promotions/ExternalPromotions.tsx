'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { ConfirmButton } from '@/components/ConfirmButton';
import { api, ApiClientError } from '@/lib/client';

type Network = 'TELEGRAM' | 'TIKTOK' | 'INSTAGRAM' | 'FACEBOOK';
type Kind = 'MEMBERS' | 'VIEWS' | 'FOLLOWERS' | 'LIKES';

type Service = {
  id: string;
  network: Network;
  kind: Kind;
  name: string;
  description: string | null;
  pricePointsPer1000: number;
  minQuantity: number;
  maxQuantity: number;
};

type Order = {
  id: string;
  network: Network;
  kind: Kind;
  target: string;
  quantity: number;
  pricePoints: number;
  status: string;
  createdAt: string;
  service: { name: string } | null;
};

type Payload = { services: Service[]; mine: Order[]; pointsBalance: number };

const NETWORK_LABEL: Record<Network, string> = {
  TELEGRAM: 'تليجرام',
  TIKTOK: 'تيك توك',
  INSTAGRAM: 'إنستجرام',
  FACEBOOK: 'فيسبوك'
};

const KIND_LABEL: Record<Kind, string> = {
  MEMBERS: 'أعضاء',
  VIEWS: 'مشاهدات',
  FOLLOWERS: 'متابعين',
  LIKES: 'لايكات'
};

const STATUS_LABEL: Record<string, string> = {
  AWAITING_PAYMENT: 'مستني الدفع',
  PAID: 'مدفوع — مستني التنفيذ',
  SENT_TO_PROVIDER: 'اترسل للمزود',
  DELIVERED: 'اتنفذ',
  FAILED: 'فشل',
  REFUNDED: 'فشل ورجعت نقاطك',
  CANCELED: 'اتلغى'
};

function targetHint(network: Network, kind: Kind): string {
  if (network === 'TELEGRAM') {
    return kind === 'MEMBERS' ? 'لينك القناة أو الجروب (@name)' : 'لينك البوست اللي عايز مشاهدات عليه';
  }
  return 'لينك الحساب أو البوست';
}

export function ExternalPromotions({ balance }: { balance: number }) {
  const router = useRouter();
  const [data, setData] = useState<Payload | null>(null);
  const [error, setError] = useState('');
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState<string | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);
  const [target, setTarget] = useState('');
  const [quantity, setQuantity] = useState('');

  function load() {
    api<Payload>('/api/promotions/external')
      .then(setData)
      .catch((e) => setError(e instanceof ApiClientError ? e.message : 'تعذّر تحميل خدمات الترويج الخارجي'));
  }

  useEffect(load, []);

  function open(s: Service) {
    setOpenId(s.id);
    setTarget('');
    setQuantity(String(s.minQuantity));
    setMsg('');
  }

  const selected = data?.services.find((s) => s.id === openId) ?? null;
  const qty = Number(quantity);
  const total =
    selected && Number.isFinite(qty) && qty > 0 ? Math.ceil((qty * selected.pricePointsPer1000) / 1000) : null;

  async function buy(s: Service) {
    setBusy(s.id);
    setMsg('');
    try {
      await api('/api/promotions/external', {
        method: 'POST',
        json: { serviceId: s.id, target: target.trim(), quantity: Number(quantity) }
      });
      setMsg('تم. الطلب دخل قائمة التنفيذ والنقاط اتخصمت.');
      setOpenId(null);
      load();
      // The balance line above this section is server-rendered; refresh it too.
      router.refresh();
    } catch (e) {
      setMsg(e instanceof ApiClientError ? e.message : 'مقدرناش نكمل الطلب');
    } finally {
      setBusy(null);
    }
  }

  const services = data?.services ?? [];

  // Nothing on offer means nothing to say. The section used to render its
  // heading and a "views, followers and likes" line whether or not any service
  // was switched on, which advertised an offer the platform may never run, to
  // signed-out visitors included. It now appears only when a service is live.
  if (services.length === 0) return null;

  return (
    <section>
      <h2 className="heading mb-1 text-lg">ترويج خارجي</h2>
      <p className="mb-3 text-[11px] leading-relaxed text-white/45">
        خدمات على حساباتك على منصات تانية. السعر لكل 1000 وحدة ظاهر قبل ما تأكّد، والطلب بيتنفّذ بعد مراجعة، ولو ما اتنفّذش بترجع نقاطك.
      </p>

      {msg && <p className="mb-3 rounded-xl border border-gold-500/25 bg-gold-500/10 px-3 py-2 text-xs text-gold-200">{msg}</p>}
      {error && <p className="mb-3 rounded-xl border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-300">{error}</p>}

      <div className="grid gap-3 sm:grid-cols-2">
        {services.map((s) => (
          <div key={s.id} className="panel p-4">
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="text-sm font-bold text-white">{s.name}</p>
                <p className="mt-0.5 text-[11px] text-white/45">
                  {NETWORK_LABEL[s.network]} · {KIND_LABEL[s.kind]}
                </p>
              </div>
              <span className="chip text-[10px]">
                {s.minQuantity.toLocaleString('en-US')}–{s.maxQuantity.toLocaleString('en-US')}
              </span>
            </div>
            {s.description && <p className="mt-2 text-xs leading-relaxed text-white/55">{s.description}</p>}
            <p className="mt-3 text-sm font-bold text-gold-300">
              {s.pricePointsPer1000.toLocaleString('en-US')} نقطة لكل 1000
            </p>

            {openId === s.id ? (
              <div className="mt-3 space-y-2">
                <input
                  className="input w-full"
                  placeholder={targetHint(s.network, s.kind)}
                  value={target}
                  onChange={(e) => setTarget(e.target.value.slice(0, 300))}
                />
                <input
                  className="input w-full"
                  inputMode="numeric"
                  value={quantity}
                  onChange={(e) => setQuantity(e.target.value.replace(/[^0-9]/g, ''))}
                />
                <p className="text-[11px] text-white/55">
                  الإجمالي: <span className="font-bold text-gold-300">{total === null ? '—' : `${total.toLocaleString('en-US')} نقطة`}</span>
                  {' · '}رصيدك: {balance.toLocaleString('en-US')}
                </p>
                <div className="flex items-center gap-2">
                  <ConfirmButton
                    label="أكّد الطلب"
                    question={`تدفع ${total === null ? '—' : `${total.toLocaleString('en-US')} نقطة`} مقابل ${quantity || 0} ${KIND_LABEL[s.kind]} على ${target || 'الهدف'}؟`}
                    confirmLabel="أيوه"
                    disabled={busy === s.id || total === null || target.trim().length < 3}
                    onConfirm={() => buy(s)}
                    className="btn btn-gold h-8 px-3 text-xs"
                  />
                  <button className="btn btn-ghost h-8 px-3 text-xs" onClick={() => setOpenId(null)}>
                    إلغاء
                  </button>
                </div>
              </div>
            ) : (
              <button className="btn btn-gold mt-3 h-8 px-3 text-xs" onClick={() => open(s)}>
                اطلب
              </button>
            )}
          </div>
        ))}
      </div>

      {data && data.mine.length > 0 && (
        <div className="mt-4">
          <h3 className="heading mb-2 text-base">طلباتك الخارجية</h3>
          <div className="panel divide-y divide-white/[0.05]">
            {data.mine.map((o) => (
              <div key={o.id} className="flex items-center justify-between gap-2 px-4 py-3">
                <div>
                  <p className="text-sm text-white/85">{o.service?.name ?? o.kind}</p>
                  <p className="text-[10px] text-white/35">
                    {o.quantity.toLocaleString('en-US')} · {o.target} · {new Date(o.createdAt).toLocaleDateString('ar-EG')}
                  </p>
                </div>
                <span className="chip text-[9px]">{STATUS_LABEL[o.status] ?? o.status}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
