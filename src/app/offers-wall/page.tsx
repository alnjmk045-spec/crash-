'use client';

import { useEffect, useState } from 'react';
import { api } from '@/lib/client';
import { PageHero } from '@/components/PageHero';

type Config = {
  enabled: boolean;
  network?: string;
  url?: string;
  creditsPerUnit?: number;
  balance: number;
};

/**
 * Partner offer wall (Wannads / AdGate).
 *
 * The wall itself is a network-hosted iframe; everything the member earns from
 * it lands in the offer-credit balance, which is spendable inside the platform
 * and can never be withdrawn or turned into cash.
 */
export default function OffersWallPage() {
  const [config, setConfig] = useState<Config | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api<Config>('/api/offerwall/config')
      .then(setConfig)
      .catch(() => setError('سجّل الدخول عشان تشوف العروض'));
  }, []);

  return (
    <div className="space-y-5">
      <PageHero
        title="عروض إضافية"
        sub="عروض من شبكات شريكة — رصيد العروض للاستخدام داخل فورتريس فقط، ومش قابل للسحب."
      />

      {error && <div className="panel p-4 text-sm text-red-300">{error}</div>}

      {config && (
        <div className="panel flex items-center justify-between p-4">
          <div>
            <p className="muted text-xs">رصيد العروض</p>
            <p className="gold-text text-xl font-black">{config.balance.toLocaleString('en-US')}</p>
          </div>
          <p className="max-w-[55%] text-end text-[11px] leading-relaxed text-white/45">
            رصيد العروض منفصل عن نقاط المنصة وعن المحفظة: بيتصرف على مزايا فورتريس، ومينفعش يتحوّل أو يتسحب.
          </p>
        </div>
      )}

      {config && config.enabled && config.url ? (
        <div className="panel overflow-hidden p-0">
          <iframe
            src={config.url}
            title="Offer wall"
            className="h-[70vh] w-full border-0 bg-white"
            sandbox="allow-scripts allow-same-origin allow-forms allow-popups allow-popups-to-escape-sandbox"
            referrerPolicy="no-referrer-when-downgrade"
          />
        </div>
      ) : (
        config && (
          <div className="panel p-6 text-center">
            <p className="text-sm font-semibold text-white">العروض بتتجهّز</p>
            <p className="muted mx-auto mt-2 max-w-sm text-xs leading-relaxed">
              بنفعّل شبكة العروض حاليًا. أول ما تخلص، هتلاقي العروض هنا وكل عرض مكتمل هيضيف رصيد لعروضك تلقائيًا.
            </p>
          </div>
        )
      )}
    </div>
  );
}
