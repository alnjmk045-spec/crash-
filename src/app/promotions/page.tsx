'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { PageHero } from '@/components/PageHero';
import { ConfirmButton } from '@/components/ConfirmButton';
import { ExternalPromotions } from '@/components/promotions/ExternalPromotions';
import { api, ApiClientError } from '@/lib/client';

type Kind = 'FEATURED' | 'VERIFIED_BADGE' | 'UPLOAD_SLOTS' | 'BANNER_SLOT';

type Product = {
  id: string;
  kind: Kind;
  name: string;
  description: string | null;
  priceKind: 'POINTS' | 'CASH';
  pricePoints: number;
  durationDays: number;
  stock: number | null;
};

type Order = {
  id: string;
  kind: Kind;
  status: string;
  pricePoints: number;
  startsAt: string;
  endsAt: string;
  product: { name: string; kind: Kind } | null;
};

type Payload = { products: Product[]; mine: Order[]; pointsBalance: number };

const KIND_LABEL: Record<Kind, string> = {
  FEATURED: 'ظهور مميز',
  VERIFIED_BADGE: 'شارة توثيق',
  UPLOAD_SLOTS: 'رفع إضافي',
  BANNER_SLOT: 'بانر في المنصة'
};

const KIND_DESC: Record<Kind, string> = {
  FEATURED: 'بروفايلك أو فيديوك يظهر في مكان أعلى في الرئيسية وفي الشورتس.',
  VERIFIED_BADGE: 'شارة التوثيق جنب اسمك في كل مكان في المنصة.',
  UPLOAD_SLOTS: 'مساحة أكبر للرفع فوق الحد اليومي.',
  BANNER_SLOT: 'مكانك في بانر المنصة للمدة اللي بتختارها.'
};

export default function PromotionsPage() {
  const [data, setData] = useState<Payload | null>(null);
  const [error, setError] = useState('');
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState<string | null>(null);

  function load() {
    api<Payload>('/api/promotions')
      .then(setData)
      .catch((e) => setError(e instanceof ApiClientError ? e.message : 'تعذّر تحميل العروض'));
  }

  useEffect(load, []);

  async function buy(productId: string) {
    setBusy(productId);
    setMsg('');
    try {
      await api('/api/promotions', { method: 'POST', json: { productId } });
      setMsg('تم. العرض شغّال دلوقتي وهيوقف لوحده لما مدته تخلص.');
      load();
    } catch (e) {
      setMsg(e instanceof ApiClientError ? e.message : 'مقدرناش نكمل الشراء');
    } finally {
      setBusy(null);
    }
  }

  return (
    <main>
      <PageHero art="/3d/obj-cards.webp" title="ترويج" sub="عروض داخل المنصة تدفعها بنقاطك: ظهور أعلى، شارة توثيق، رفع إضافي، أو بانر." />

      <div className="container-fx space-y-5 py-6">
        {msg && <p className="rounded-xl border border-gold-500/25 bg-gold-500/10 px-3 py-2 text-xs text-gold-200">{msg}</p>}
        {error && data && <p className="rounded-xl border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-300">{error}</p>}

        {!data && error && (
          <div className="fx-band-soft rounded-2xl border border-gold-500/25 bg-[linear-gradient(160deg,rgba(230,178,68,.10),rgba(0,0,0,.55))] p-5">
            <p className="eyebrow">ترويج</p>
            <h2 className="mt-2 text-xl font-black text-white">تشترى بالظهور، مش بالفلوس</h2>
            <p className="mt-2 text-xs leading-relaxed text-white/60">
              هنا تدفع من نقاطك عشان تاخد مساحة أكبر جوه فورتريس: فيديوك يطلع فوق، حسابك ياخد شارة توثيق، ترفع
              أكتر في اليوم، أو بانر يظهر على الرئيسية. كل عرض بمدة محددة ويقف لوحده لما المدة تخلص.
            </p>
            <div className="mt-4 grid gap-2 sm:grid-cols-2">
              {[
                ['ظهور أعلى', 'فيديوك في أول الصفحة قبل الباقي'],
                ['شارة توثيق', 'علامة جنب اسمك في كل مكان'],
                ['رفع إضافي', 'مساحة زيادة للفيديوهات اليوم'],
                ['بانر', 'مساحتك على الرئيسية']
              ].map(([t, b]) => (
                <div key={t} className="rounded-xl border border-white/[0.07] bg-black/40 px-3 py-2">
                  <p className="text-xs font-bold text-gold-200">{t}</p>
                  <p className="mt-0.5 text-[11px] leading-relaxed text-white/45">{b}</p>
                </div>
              ))}
            </div>
            <div className="mt-4 flex flex-wrap gap-2">
              <Link href="/login" className="btn-luxe h-10 px-5 text-xs">سجّل دخول تشوف العروض</Link>
              <Link href="/topup" className="btn-outline h-10 px-5 text-xs">اشحن نقاطك</Link>
            </div>
          </div>
        )}

        {data && (
          <div className="flex flex-wrap items-center gap-3 text-xs text-white/55">
            <p>
              رصيدك: <span className="font-bold text-gold-300">{data.pointsBalance.toLocaleString('en-US')}</span> نقطة
            </p>
            <a href="/topup" className="text-gold-300/90 underline-offset-2 hover:underline">
              محتاج نقاط؟ اشحن رصيدك
            </a>
          </div>
        )}

        {data && data.products.length === 0 && (
          <div className="panel p-8 text-center">
            <p className="text-sm text-white/60">مفيش عروض معروضة دلوقتي.</p>
            <p className="mt-1 text-[11px] text-white/35">القسم بيفتح أول ما الإدارة تضيف عرض. تابعنا.</p>
          </div>
        )}

        <div className="grid gap-3 sm:grid-cols-2">
          {(data?.products ?? []).map((p) => (
            <div key={p.id} className="panel p-4">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-sm font-bold text-white">{p.name}</p>
                  <p className="mt-0.5 text-[11px] text-white/45">{KIND_LABEL[p.kind]}</p>
                </div>
                <span className="chip text-[10px]">{p.durationDays} يوم</span>
              </div>
              <p className="mt-2 text-xs leading-relaxed text-white/55">{p.description || KIND_DESC[p.kind]}</p>
              <div className="mt-3 flex items-center justify-between gap-2">
                <p className="text-sm font-bold text-gold-300">
                  {p.priceKind === 'POINTS' ? `${p.pricePoints.toLocaleString('en-US')} نقطة` : 'كاش — قريب'}
                </p>
                {p.priceKind === 'POINTS' ? (
                  <ConfirmButton
                    label="اشتري"
                    question={`تشتري «${p.name}» بـ ${p.pricePoints.toLocaleString('en-US')} نقطة؟`}
                    confirmLabel="أكيد"
                    disabled={busy === p.id}
                    onConfirm={() => buy(p.id)}
                    className="btn btn-gold h-8 px-3 text-xs"
                  />
                ) : (
                  <span className="text-[11px] text-white/35">الدفع كاش لسه مش متاح</span>
                )}
              </div>
              {p.stock !== null && <p className="mt-2 text-[10px] text-white/35">المتاح: {p.stock}</p>}
            </div>
          ))}
        </div>

        <ExternalPromotions balance={data?.pointsBalance ?? 0} />

        {data && data.mine.length > 0 && (
          <section>
            <h2 className="heading mb-2 text-lg">عروضك</h2>
            <div className="panel divide-y divide-white/[0.05]">
              {data.mine.map((o) => (
                <div key={o.id} className="flex items-center justify-between px-4 py-3">
                  <div>
                    <p className="text-sm text-white/85">{o.product?.name ?? KIND_LABEL[o.kind]}</p>
                    <p className="text-[10px] text-white/35">
                      {o.status === 'ACTIVE'
                        ? `شغّال لحد ${new Date(o.endsAt).toLocaleString('ar-EG')}`
                        : o.status === 'EXPIRED'
                          ? 'انتهى'
                          : o.status}
                    </p>
                  </div>
                  <span className="chip text-[9px]">{o.pricePoints.toLocaleString('en-US')} نقطة</span>
                </div>
              ))}
            </div>
          </section>
        )}
      </div>
    </main>
  );
}
