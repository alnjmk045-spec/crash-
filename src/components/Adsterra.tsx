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
 * Native Banner — an in-feed rectangle that blends with the surrounding cards.
 * Adsterra fills the `<div id="container-…">` element referenced by its script.
 */
export function AdsterraNativeBanner({
  className = '',
  label = 'إعلان',
  minHeight = 250
}: {
  className?: string;
  label?: string;
  minHeight?: number;
}) {
  const [mounted, setMounted] = useState(false);
  const holder = useRef<HTMLDivElement | null>(null);
  const inner = useRef<HTMLDivElement | null>(null);
  // Adsterra gives no "no fill" signal, so the slot counts as filled only once
  // its script has put something inside the container. Until then it takes no space.
  const [filled, setFilled] = useState(false);

  useEffect(() => {
    const el = inner.current;
    if (!el) return;
    const read = () => setFilled(el.childElementCount > 0);
    read();
    const observer = new MutationObserver(read);
    observer.observe(el, { childList: true, subtree: true });
    return () => observer.disconnect();
  }, [mounted]);

  useEffect(() => {
    if (!nativeBannerReady()) return;
    setMounted(true);
    // Wait one frame so the container exists before the script looks for it.
    const t = window.setTimeout(() => {
      injectScript(ADSTERRA_NATIVE_SRC, 'adsterra-native');
    }, 0);
    return () => window.clearTimeout(t);
  }, []);

  if (!nativeBannerReady()) return null;

  return (
    <div className={`w-full ${className}`}>
      {label && filled ? (
        <div className="mb-1 text-[10px] uppercase tracking-widest text-white/30">{label}</div>
      ) : null}
      <div
        ref={holder}
        className={filled ? 'overflow-hidden rounded-xl border border-white/[0.06] bg-ink-900/40' : 'overflow-hidden'}
        style={filled ? { minHeight } : { height: 0 }}
      >
        <div ref={inner} id={ADSTERRA_NATIVE_ID || undefined} />
      </div>
    </div>
  );
}

/**
 * Smartlink button — a direct link to Adsterra's offer flow. Always opens in a
 * new tab and is marked as a sponsored link.
 */
export function AdsterraSmartlink({
  children = 'اكتشف عروضًا أخرى',
  className = 'btn-ghost w-full'
}: {
  children?: React.ReactNode;
  className?: string;
}) {
  if (!smartlinkReady()) return null;
  return (
    <a
      href={ADSTERRA_SMARTLINK_URL}
      target="_blank"
      rel="nofollow sponsored noopener noreferrer"
      className={className}
    >
      {children}
    </a>
  );
}
