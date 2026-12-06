'use client';

import { useEffect, useRef, useState } from 'react';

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

    // Someone who never installed the app has nothing to update: the banner
    // belongs to the standalone window, not to a first visit in a browser tab.
    const installed =
      window.matchMedia?.('(display-mode: standalone)').matches ||
      (window.navigator as unknown as { standalone?: boolean }).standalone === true;
    if (!installed) return;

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

  if (!waiting) return null;
  // A slim bar in the page flow, directly under the header, never a floating
  // card: a floating prompt sat over the stake card and the play button on the
  // club pages, which do not reserve the floating space the main shell does.
  // In the flow it pushes the page down instead of covering a control.
  return (
    <div
      role="status"
      className="flex w-full items-center justify-between gap-3 border-b border-gold-500/40 bg-ink-950/95 px-4 py-2 text-white backdrop-blur-xl"
    >
      <span className="text-xs sm:text-sm">🔄 يوجد تحديث جديد للتطبيق</span>
      <button
        type="button"
        className="btn-gold shrink-0 px-3 py-1 text-xs sm:text-sm"
        onClick={() => waiting.postMessage({ type: 'SKIP_WAITING' })}
      >
        اضغط للتحديث
      </button>
    </div>
  );
}
