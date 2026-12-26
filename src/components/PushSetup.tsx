'use client';

import { useEffect, useState } from 'react';
import { useFloatingSlot } from './FloatingSlot';
import { api } from '@/lib/client';
import { hasPlayed } from '@/lib/play-signal';

const DISMISS_KEY = 'fortress_push_dismissed';

function urlBase64ToUint8Array(base64String: string): Uint8Array {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const raw = atob(base64);
  const output = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i += 1) output[i] = raw.charCodeAt(i);
  return output;
}

function b64url(bytes: Uint8Array): string {
  let bin = '';
  for (let i = 0; i < bytes.length; i += 1) bin += String.fromCharCode(bytes[i]);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function supported() {
  return (
    typeof window !== 'undefined' &&
    'serviceWorker' in navigator &&
    'PushManager' in window &&
    'Notification' in window
  );
}

/**
 * Registers the service worker and asks the visitor for permission to receive
 * notifications while the site is closed. Renders a small dismissible prompt
 * instead of hijacking the page with a modal.
 */
export function PushSetup() {
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!supported()) return;
    if (localStorage.getItem(DISMISS_KEY) === '1') return;

    let alive = true;
    (async () => {
      try {
        const reg = await navigator.serviceWorker.register('/sw.js', { scope: '/', updateViaCache: 'none' });
        const existing = await reg.pushManager.getSubscription();

        // The server may have rotated its VAPID keys. A subscription created
        // with an old key can never be delivered to (the push service answers
        // 403), so detect the mismatch and start over.
        if (existing) {
          const current = await api<{ publicKey: string }>('/api/notifications/vapid').catch(() => null);
          const usedKey = existing.options?.applicationServerKey
            ? b64url(new Uint8Array(existing.options.applicationServerKey as ArrayBuffer))
            : '';
          if (current && usedKey && usedKey !== current.publicKey) {
            await existing.unsubscribe().catch(() => null);
          } else {
            await api('/api/notifications/subscribe', {
              method: 'POST',
              json: {
                endpoint: existing.endpoint,
                keys: {
                  p256dh: btoa(String.fromCharCode(...new Uint8Array(existing.getKey('p256dh') as ArrayBuffer))),
                  auth: btoa(String.fromCharCode(...new Uint8Array(existing.getKey('auth') as ArrayBuffer)))
                }
              }
            }).catch(() => null);
            if (alive) setDone(true);
            return;
          }
        }

        // Permission already granted but no live subscription (e.g. the device
        // was reset) — offer the one-tap re-subscribe.
        // Never in a first session: the ask waits until a round has come back
        // from the server, so it cannot land before the player has played.
        if (!hasPlayed()) return;
        if (Notification.permission === 'granted' && alive) setShow(true);
        else if (Notification.permission === 'default' && alive) setShow(true);
      } catch {
        /* service workers unavailable (private mode) — fail silently */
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
      const permission =
        Notification.permission === 'granted' ? 'granted' : await Notification.requestPermission();
      if (permission !== 'granted') {
        setError('لم يتم منح الإذن. يمكنك تفعيله من إعدادات المتصفح.');
        setBusy(false);
        return;
      }

      const reg = await navigator.serviceWorker.ready;
      const { publicKey } = await api<{ publicKey: string }>('/api/notifications/vapid');
      const sub = await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(publicKey)
      });

      const json = sub.toJSON() as { endpoint?: string; keys?: { p256dh?: string; auth?: string } };
      await api('/api/notifications/subscribe', {
        method: 'POST',
        json: {
          endpoint: json.endpoint,
          keys: { p256dh: json.keys?.p256dh, auth: json.keys?.auth }
        }
      });

      setDone(true);
      setShow(false);
    } catch (e) {
      setError('تعذّر تفعيل الإشعارات. جرّب متصفحًا آخر أو امسح بيانات الموقع.');
    } finally {
      setBusy(false);
    }
  }

  function dismiss() {
    localStorage.setItem(DISMISS_KEY, '1');
    setShow(false);
  }

  const wants = show && !done;
  const slot = useFloatingSlot('push', 30, wants);
  if (!wants || !slot) return null;

  // In the flow, not floating: a fixed card on a phone always ends up over a
  // control, and this one asks on every page. A slim bar pushes the page down
  // instead of covering it.
  return (
    <div
      role="status"
      className="mb-4 flex w-full flex-wrap items-center gap-3 rounded-xl border border-gold-500/30 bg-gold-500/[0.06] px-3 py-2"
    >
      <div className="flex items-center gap-3">
        <div className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-gold-500/15 text-gold-300">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M18 8a6 6 0 1 0-12 0c0 7-3 8-3 8h18s-3-1-3-8" />
            <path d="M13.7 21a2 2 0 0 1-3.4 0" />
          </svg>
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold text-white">فعّل الإشعارات</p>
          <p className="mt-1 text-[11px] leading-relaxed text-white/55">
            نبلغك بالفيديوهات الجديدة، الأرباح، والرسائل حتى لو كان الموقع مغلقًا.
          </p>
          {error && <p className="mt-2 text-[11px] text-red-300">{error}</p>}
        </div>
      </div>
      <div className="ms-auto flex shrink-0 gap-2">
        <button onClick={enable} disabled={busy} className="btn-gold h-8 px-3 text-[11px]">
          {busy ? 'جارٍ التفعيل…' : 'تفعيل'}
        </button>
        <button onClick={dismiss} className="btn-ghost h-8 px-3 text-[11px]">
          لاحقًا
        </button>
      </div>
    </div>
  );
}
