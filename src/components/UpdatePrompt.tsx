'use client';

import { useEffect, useRef, useState } from 'react';
import { useFloatingSlot } from './FloatingSlot';

/**
 * Registers the service worker and shows "update available, tap to update"
 * when a new deploy is waiting. Checks on open, on focus and hourly.
 */
export function UpdatePrompt() {
  const [waiting, setWaiting] = useState<ServiceWorker | null>(null);
  const reloading = useRef(false);

  useEffect(() => {
    if (typeof window === 'undefined' || !('serviceWorker' in navigator)) return;
    let reg: ServiceWorkerRegistration | undefined;
    let timer: ReturnType<typeof setInterval> | undefined;

    const track = (r: ServiceWorkerRegistration) => {
      if (r.waiting && navigator.serviceWorker.controller) setWaiting(r.waiting);
      r.addEventListener('updatefound', () => {
        const nw = r.installing;
        if (!nw) return;
        nw.addEventListener('statechange', () => {
          if (nw.state === 'installed' && navigator.serviceWorker.controller) setWaiting(nw);
        });
      });
    };

    const check = () => reg?.update().catch(() => null);

    navigator.serviceWorker
      .register('/sw.js', { scope: '/', updateViaCache: 'none' })
      .then((r) => {
        reg = r;
        track(r);
        check();
      })
      .catch(() => null);

    const onVisible = () => {
      if (document.visibilityState === 'visible') check();
    };
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('focus', check);
    timer = setInterval(check, 60 * 60 * 1000);

    const onController = () => {
      if (reloading.current) return;
      reloading.current = true;
      window.location.reload();
    };
    navigator.serviceWorker.addEventListener('controllerchange', onController);

    return () => {
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('focus', check);
      navigator.serviceWorker.removeEventListener('controllerchange', onController);
      if (timer) clearInterval(timer);
    };
  }, []);

  const slot = useFloatingSlot('update', 100, Boolean(waiting));
  if (!waiting || !slot) return null;
  return (
    <div
      role="status"
      className="fixed inset-x-3 bottom-20 z-[100] mx-auto flex max-w-md items-center justify-between gap-3 rounded-2xl border border-gold-500/40 bg-ink-950/95 p-3 shadow-2xl backdrop-blur-xl lg:bottom-6"
    >
      <span className="text-sm text-white">🔄 يوجد تحديث جديد للتطبيق</span>
      <button
        type="button"
        className="btn-gold px-4 py-1.5 text-sm"
        onClick={() => waiting.postMessage({ type: 'SKIP_WAITING' })}
      >
        اضغط للتحديث
      </button>
    </div>
  );
}
