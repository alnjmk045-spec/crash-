'use client';

import { useEffect, useState } from 'react';
import { api } from '@/lib/client';

function supported() {
  return (
    typeof window !== 'undefined' &&
    'serviceWorker' in navigator &&
    'PushManager' in window &&
    'Notification' in window
  );
}

function b64ToBytes(base64String: string): Uint8Array {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const raw = atob(base64);
  const out = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i += 1) out[i] = raw.charCodeAt(i);
  return out;
}

/**
 * The one place that asks a member to turn notifications on.
 *
 * Reach is the problem this solves: the platform can already push, but almost
 * nobody is subscribed, so nothing brings anyone back. The card says what the
 * notifications are for - money, account status and the daily bonus - and asks
 * once. It never promises Android push: that has not been seen landing on a
 * real device yet.
 */
export function NotifyEnableCard() {
  const [state, setState] = useState<'checking' | 'ready' | 'denied' | 'unsupported' | 'on'>('checking');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [iosHint, setIosHint] = useState(false);

  useEffect(() => {
    if (!supported()) {
      const ios = /iPad|iPhone|iPod/.test(navigator.userAgent);
      const standalone = window.matchMedia('(display-mode: standalone)').matches;
      setIosHint(ios && !standalone);
      setState('unsupported');
      return;
    }
    let alive = true;
    (async () => {
      try {
        const reg = await navigator.serviceWorker.getRegistration('/');
        const existing = await reg?.pushManager.getSubscription();
        if (!alive) return;
        if (existing) return setState('on');
        setState(Notification.permission === 'denied' ? 'denied' : 'ready');
      } catch {
        if (alive) setState('ready');
      }
    })();
    return () => {
      alive = false;
    };
  }, []);

  async function enable() {
    setBusy(true);
    setError(null);
    try {
      const permission = Notification.permission === 'granted' ? 'granted' : await Notification.requestPermission();
      if (permission !== 'granted') {
        setState('denied');
        setError('الإذن ما اتفتحش. تقدر تفتحه من إعدادات المتصفح في أي وقت.');
        return;
      }
      const reg = (await navigator.serviceWorker.getRegistration('/')) ?? (await navigator.serviceWorker.register('/sw.js', { scope: '/' }));
      const { publicKey } = await api<{ publicKey: string }>('/api/notifications/vapid');
      const sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64ToBytes(publicKey) });
      const json = sub.toJSON() as { endpoint?: string; keys?: { p256dh?: string; auth?: string } };
      await api('/api/notifications/subscribe', {
        method: 'POST',
        json: { endpoint: json.endpoint, keys: { p256dh: json.keys?.p256dh, auth: json.keys?.auth } }
      });
      setState('on');
    } catch {
      setError('تعذّر تفعيل التنبيهات على المتصفح ده. جرّب متصفح تاني أو افتح الموقع من الشاشة الرئيسية.');
    } finally {
      setBusy(false);
    }
  }

  if (state === 'checking' || state === 'on') return null;

  return (
    <section className="mb-3 rounded-2xl border border-gold-500/25 bg-gold-500/[0.06] p-3.5">
      <h2 className="text-sm font-bold text-gold-200">فعّل التنبيهات وانت مش فاتح الموقع</h2>
      <p className="mt-1 text-[11px] leading-relaxed text-white/60">
        بنبلّغك بحاجة واحدة مفيدة: فلوسك (سحب اتوافق، اترفض، أو اتحوّل)، حالة حسابك، والمكافأة اليومية. مفيش إعلانات ومفيش تنبيهات كتير.
      </p>

      {state === 'ready' && (
        <button type="button" onClick={enable} disabled={busy} className="btn-gold mt-3 h-11 w-full text-xs sm:h-9">
          {busy ? 'جارٍ التفعيل…' : 'فعّل التنبيهات'}
        </button>
      )}

      {state === 'denied' && (
        <p className="mt-2 text-[11px] leading-relaxed text-amber-200">
          التنبيهات مقفولة من إعدادات المتصفح. افتح إعدادات الموقع من علامة القفل في شريط العنوان، اسمح بالإشعارات، وارجع للصفحة دي.
        </p>
      )}

      {state === 'unsupported' && (
        <p className="mt-2 text-[11px] leading-relaxed text-amber-200">
          {iosHint
            ? 'على الآيفون: اضغط زر المشاركة ثم «إضافة إلى الشاشة الرئيسية»، وبعدها افتح الموقع من الأيقونة وفعّل التنبيهات.'
            : 'المتصفح ده مش بيدعم التنبيهات. جرّب Chrome أو افتح الموقع من الشاشة الرئيسية.'}
        </p>
      )}

      {error && <p className="mt-2 text-[11px] text-red-300">{error}</p>}
    </section>
  );
}
