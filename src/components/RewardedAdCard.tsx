'use client';

import { useCallback, useEffect, useState } from 'react';
import { api, ApiClientError } from '@/lib/client';
import { cn } from '@/lib/utils';

/**
 * Native bridge exposed by the Android wrapper (see `mobile/android`).
 * The WebView injects `window.FortressAds`; in a normal browser it is absent.
 */
type FortressAdsBridge = {
  isAvailable?: () => boolean;
  showRewarded: (customData: string) => void;
};

declare global {
  interface Window {
    FortressAds?: FortressAdsBridge;
    __fortressAdReward?: (payload: string) => void;
    __fortressAdClosed?: (payload: string) => void;
    __fortressAdFailed?: (payload: string) => void;
  }
}

type Status = {
  enabled: boolean;
  configured: boolean;
  pointsPerAd: number;
  dailyCap: number;
  minIntervalSec: number;
  earnedToday: number;
  remainingToday: number;
  cooldownUntil: string | null;
  balance: number;
};

type Phase = 'idle' | 'loading' | 'showing' | 'waiting' | 'done' | 'error';

/**
 * "Watch an ad, earn points" card.
 *
 * On the website it explains that rewarded ads live in the Android app. Inside
 * the Android wrapper it asks the server for a signed token, hands it to the
 * native SDK, and waits for the SSV callback to credit the points.
 */
export function RewardedAdCard({ onCredited }: { onCredited?: () => void }) {
  const [status, setStatus] = useState<Status | null>(null);
  const [native, setNative] = useState(false);
  const [phase, setPhase] = useState<Phase>('idle');
  const [message, setMessage] = useState('');

  const load = useCallback(() => {
    api<Status>('/api/ads/rewarded')
      .then(setStatus)
      .catch(() => setStatus(null));
  }, []);

  useEffect(() => {
    load();
    setNative(typeof window !== 'undefined' && !!window.FortressAds);
  }, [load]);

  // Callbacks invoked by the native layer through `evaluateJavascript`.
  useEffect(() => {
    window.__fortressAdReward = () => {
      setPhase('waiting');
      setMessage('تم إكمال الإعلان — جارٍ إضافة النقاط…');
      // Google's SSV callback usually lands within a couple of seconds.
      let tries = 0;
      const timer = setInterval(() => {
        tries += 1;
        api<Status>('/api/ads/rewarded')
          .then((s) => {
            setStatus(s);
            if (s.earnedToday > (status?.earnedToday ?? 0) || tries >= 5) {
              clearInterval(timer);
              setPhase('done');
              setMessage(`تمت إضافة ${s.pointsPerAd} نقطة إلى رصيدك ✓`);
              onCredited?.();
            }
          })
          .catch(() => {
            if (tries >= 5) {
              clearInterval(timer);
              setPhase('done');
              setMessage('سيتم إضافة النقاط خلال لحظات.');
              onCredited?.();
            }
          });
      }, 2000);
    };

    window.__fortressAdClosed = () => {
      setPhase((p) => (p === 'waiting' ? p : 'idle'));
      setMessage((m) => (m.includes('جارٍ') ? m : 'لم يكتمل الإعلان — لم تُضف نقاط.'));
    };

    window.__fortressAdFailed = (payload: string) => {
      setPhase('error');
      setMessage(payload || 'تعذّر تحميل الإعلان — تحقّق من الاتصال وحاول مجددًا.');
    };

    return () => {
      delete window.__fortressAdReward;
      delete window.__fortressAdClosed;
      delete window.__fortressAdFailed;
    };
  }, [onCredited, status?.earnedToday]);

  async function watch() {
    if (!window.FortressAds) {
      setPhase('error');
      setMessage('إعلانات المكافأة تعمل داخل تطبيق الأندرويد فقط.');
      return;
    }
    setPhase('loading');
    setMessage('');
    try {
      const r = await api<{ token: string; pointsPerAd: number }>('/api/ads/rewarded', { method: 'POST' });
      setPhase('showing');
      window.FortressAds.showRewarded(r.token);
    } catch (e) {
      setPhase('error');
      setMessage(e instanceof ApiClientError ? e.message : 'تعذّر بدء الإعلان');
    }
  }

  const remaining = status?.remainingToday ?? 0;
  const disabled = phase === 'loading' || phase === 'showing' || phase === 'waiting' || remaining <= 0;

  // Reward ads are served by the Android wrapper's AdMob bridge. In a browser
  // there is nothing this button can do, so the card does not render at all.
  if (!native) return null;
  // And while the surface is switched off (no publisher account of ours behind
  // the unit) the card does not offer an ad to anyone, in the app either.
  if (!status?.enabled || (status?.pointsPerAd ?? 0) <= 0) return null;

  return (
    <section className="panel p-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="font-display text-lg font-bold text-white">شاهد إعلانًا واكسب نقاطًا</h2>
          <p className="mt-1 text-xs leading-relaxed text-white/50">
            إعلان مكافأة واحد = <span className="font-bold text-gold-300">{status?.pointsPerAd ?? 10} نقطة</span>
            {' · '}
            الحد اليومي {status?.dailyCap ?? 100} نقطة
          </p>
        </div>
        <span className="rounded-full border border-gold-500/30 bg-gold-500/10 px-3 py-1 text-[11px] font-bold text-gold-300">
          {remaining} نقطة متاحة اليوم
        </span>
      </div>

      <button
        onClick={watch}
        disabled={disabled}
        className={cn('btn-gold mt-4 w-full', disabled && 'opacity-60')}
      >
        {phase === 'loading' && 'جارٍ التحضير…'}
        {phase === 'showing' && 'جارٍ عرض الإعلان…'}
        {phase === 'waiting' && 'جارٍ إضافة النقاط…'}
        {(phase === 'idle' || phase === 'done' || phase === 'error') &&
          (remaining > 0 ? 'شاهد الإعلان الآن' : 'وصلت للحد اليومي')}
      </button>

      {message && (
        <p
          className={cn(
            'mt-3 text-[11px] leading-relaxed',
            phase === 'error' ? 'text-red-300' : 'text-gold-200/80'
          )}
        >
          {message}
        </p>
      )}
    </section>
  );
}
