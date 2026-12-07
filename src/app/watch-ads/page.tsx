'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { api, ApiClientError } from '@/lib/client';

type Status = {
  enabled: boolean;
  configured: boolean;
  rewardPoints?: number;
  dailyCap?: number;
  earnedToday: number;
  remainingToday: number;
  cooldownUntil: string | null;
  balance: number;
};

const pts = (n: number) => n.toLocaleString('en-US');

/**
 * Rewarded video surface. The ad only plays inside the Android app, and points
 * are credited by Google's own verification callback, so on the web this page
 * says that plainly instead of pretending a video will play.
 */
export default function WatchAdsPage() {
  const [status, setStatus] = useState<Status | null>(null);
  const [err, setErr] = useState('');
  const [needLogin, setNeedLogin] = useState(false);

  useEffect(() => {
    api<Status>('/api/ads/rewarded')
      .then(setStatus)
      .catch((e) => {
        if (e instanceof ApiClientError && e.status === 401) setNeedLogin(true);
        else setErr(e instanceof ApiClientError ? e.message : 'تعذّر تحميل حالة الإعلانات');
      });
  }, []);

  return (
    <div className="mx-auto max-w-2xl space-y-5 py-6">
      <header>
        <p className="eyebrow">إعلانات</p>
        <h1 className="display-lg mt-2 !text-2xl">شاهد واكسب</h1>
        <p className="lede mt-2">
          إعلان كامل = نقاط. النقاط بتتضاف بعد ما جوجل تأكد إن الإعلان اتشاف للآخر، مش بمجرد ما تفتحه.
        </p>
      </header>

      {err && <div className="panel border-red-500/40 p-3 text-sm text-red-300">{err}</div>}

      {needLogin && (
        <div className="panel space-y-3 p-5 text-center">
          <p className="text-sm font-bold text-white">سجّل الدخول الأول</p>
          <Link href="/login" className="btn btn-luxe inline-flex h-9 px-4 text-xs">
            تسجيل الدخول
          </Link>
        </div>
      )}

      {status && !status.enabled && (
        <div className="panel space-y-2 p-5 text-center">
          <p className="text-sm font-black text-white">الإعلانات لسه مش متاحة</p>
          <p className="muted mx-auto max-w-sm text-xs leading-relaxed">
            بنجهّز شبكة إعلانات للمكافآت. أول ما تشتغل، هتلاقي هنا زر تشغيل الإعلان وعدّاد نقاطك اليومي.
            لحد ساعتها تقدر تجمع نقاط من المهام والفيديوهات.
          </p>
          <Link href="/earn" className="btn btn-ghost inline-flex h-9 px-4 text-xs">
            اكسب نقاط
          </Link>
        </div>
      )}

      {status?.enabled && (
        <section className="panel space-y-3 p-4">
          <div className="grid grid-cols-2 gap-3 text-sm">
            <div>
              <p className="muted text-[11px]">مكافأة الإعلان</p>
              <p className="font-black text-gold-300">{pts(status.rewardPoints ?? 60)} نقطة</p>
            </div>
            <div>
              <p className="muted text-[11px]">باقي النهاردة</p>
              <p className="font-black text-white">{pts(status.remainingToday)} نقطة</p>
            </div>
            <div>
              <p className="muted text-[11px]">رصيدك</p>
              <p className="font-black text-white">{pts(status.balance)} نقطة</p>
            </div>
            <div>
              <p className="muted text-[11px]">الحد اليومي</p>
              <p className="font-black text-white">{pts(status.dailyCap ?? 600)} نقطة</p>
            </div>
          </div>
          <p className="muted text-[11px]">
            {status.cooldownUntil
              ? 'استنى شوية قبل الإعلان اللي بعده.'
              : 'الإعلان بيشتغل من تطبيق فورتريس على أندرويد. افتح التطبيق وابدأ من هنا.'}
          </p>
        </section>
      )}
    </div>
  );
}
