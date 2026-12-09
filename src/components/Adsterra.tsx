'use client';

import { useEffect, useRef, useState } from 'react';
import {
  ADSTERRA_NATIVE_ID,
  ADSTERRA_SMARTLINK_URL,
  nativeBannerReady,
  normalizeAdsterraSrc,
  popunderReady,
  smartlinkReady,
  socialBarReady,
  ADSTERRA_POPUNDER_SRC,
  ADSTERRA_SOCIALBAR_SRC,
  ADSTERRA_NATIVE_SRC
} from '@/lib/adsterra';
import type { Lang } from '@/lib/i18n';

/**
 * Adsterra ad units.
 *
 * Adsterra delivers its formats by injecting an `invoke.js` script into the
 * page. React does not execute <script> tags rendered through JSX, so each
 * component appends a real script element to <head> once and remembers it in a
 * module-level set — navigating between pages never loads the same unit twice.
 */

const injected = new Set<string>();

function injectScript(src: string, id: string): HTMLScriptElement | null {
  if (typeof document === 'undefined') return null;
  const absolute = normalizeAdsterraSrc(src);
  if (!absolute) return null;

  const existing = document.getElementById(id) as HTMLScriptElement | null;
  if (existing) return existing;
  if (injected.has(absolute)) return null;

  const el = document.createElement('script');
  el.id = id;
  el.src = absolute;
  el.async = true;
  el.setAttribute('data-cfasync', 'false');
  el.setAttribute('data-adsterra', 'true');
  document.head.appendChild(el);
  injected.add(absolute);
  return el;
}

/**
 * Popunder + Social Bar. Both are site-wide formats, so they live in the root
 * layout and are mounted once per session.
 */
export function AdsterraSiteFormats() {
  useEffect(() => {
    if (popunderReady()) injectScript(ADSTERRA_POPUNDER_SRC, 'adsterra-popunder');
    if (socialBarReady()) injectScript(ADSTERRA_SOCIALBAR_SRC, 'adsterra-socialbar');
  }, []);

  return null;
}

/**
 * Native Banner, rendered inside a sandboxed iframe.
 *
 * The network's script runs in an opaque origin (no allow-same-origin), so it
 * cannot read or change our page, cookies or storage, and without
 * allow-top-navigation it cannot send the page anywhere. Anything it draws,
 * including a full-viewport layer, is clipped to this box. A tap outside the box
 * never reaches it, so it cannot open a tab from a tap on a real control. The
 * box has a fixed height and takes no space until the unit reports it has filled.
 */
export function buildNativeSrcDoc(src: string, id: string): string {
  return `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>html,body{margin:0;padding:0;background:transparent;overflow:hidden}</style></head><body><div id="${id}"></div><script async data-cfasync="false" src="${src}"></script><script>(function(){var c=document.getElementById(${JSON.stringify(id)});function r(){try{parent.postMessage({fortressAd:${JSON.stringify(id)},filled:c.childElementCount>0},"*")}catch(e){}}new MutationObserver(r).observe(c,{childList:true,subtree:true});setTimeout(r,3000);})();</script></body></html>`;
}

export function AdsterraNativeBanner({
  className = '',
  lang = 'ar',
  label,
  minHeight = 250
}: {
  className?: string;
  /** Screen language from the language cookie; it only picks the word on the label. */
  lang?: Lang;
  label?: string;
  minHeight?: number;
}) {
  const adLabel = label ?? (lang === 'en' ? 'Ad' : 'إعلان');
  const frame = useRef<HTMLIFrameElement | null>(null);
  const [filled, setFilled] = useState(false);
  const ready = nativeBannerReady();

  useEffect(() => {
    if (!ready) return;
    const onMessage = (e: MessageEvent) => {
      if (e.source !== frame.current?.contentWindow) return;
      const d = e.data as { fortressAd?: string; filled?: boolean } | null;
      if (d && d.fortressAd === ADSTERRA_NATIVE_ID) setFilled(Boolean(d.filled));
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, [ready]);

  if (!ready) return null;

  return (
    <div className={`w-full ${className}`}>
      {adLabel && filled ? (
        <div className="mb-1 text-[10px] uppercase tracking-widest text-white/30">{adLabel}</div>
      ) : null}
      <div
        className={filled ? 'overflow-hidden rounded-xl border border-white/[0.06] bg-ink-900/40' : 'overflow-hidden'}
        style={filled ? { height: minHeight } : { height: 0 }}
      >
        <iframe
          ref={frame}
          title={adLabel}
          loading="lazy"
          referrerPolicy="no-referrer"
          sandbox="allow-scripts allow-popups allow-popups-to-escape-sandbox"
          srcDoc={buildNativeSrcDoc(normalizeAdsterraSrc(ADSTERRA_NATIVE_SRC), ADSTERRA_NATIVE_ID)}
          style={{ width: '100%', height: minHeight, border: 0, display: 'block', background: 'transparent' }}
        />
      </div>
    </div>
  );
}

/**
 * Smartlink button — a direct link to Adsterra's offer flow. Always opens in a
 * new tab and is marked as a sponsored link.
 */
export function AdsterraSmartlink({
  children,
  lang = 'ar',
  className = 'btn-ghost w-full'
}: {
  children?: React.ReactNode;
  lang?: Lang;
  className?: string;
}) {
  const text = children ?? (lang === 'en' ? 'See more offers' : 'اكتشف عروضًا أخرى');
  if (!smartlinkReady()) return null;
  return (
    <a
      href={ADSTERRA_SMARTLINK_URL}
      target="_blank"
      rel="nofollow sponsored noopener noreferrer"
      className={className}
    >
      {text}
    </a>
  );
}
