'use client';

import { useEffect, useRef, useState } from 'react';
import type { Lang } from '@/lib/i18n';

/**
 * Google AdSense integration.
 *
 * Everything is driven by environment variables so the same build works in
 * development, on preview deployments and in production without code changes:
 *
 *   NEXT_PUBLIC_ADSENSE_CLIENT   ca-pub-XXXXXXXXXXXXXXXX   (publisher id)
 *   NEXT_PUBLIC_ADSENSE_SLOT     numeric ad-unit id used as the default slot
 *
 * When NEXT_PUBLIC_ADSENSE_CLIENT is missing the components render nothing at
 * all, so the platform keeps working exactly as before until the account is
 * approved by Google and the ids are configured.
 */

import { ADSENSE_CLIENT, ADSENSE_DEFAULT_SLOT, adsenseReady } from '@/lib/adsense';
import { adsenseAllowed } from '@/lib/admode';

declare global {
  interface Window {
    adsbygoogle?: unknown[];
  }
}

/**
 * Loads the AdSense library once, in the root layout. Kept separate from the
 * unit component so a page can render several units with a single script tag.
 */
export function AdSenseScript() {
  if (!adsenseReady() || !adsenseAllowed()) return null;
  // A plain <script> tag is used on purpose: next/script adds a `data-nscript`
  // attribute that AdSense rejects with "AdSense head tag doesn't support
  // data-nscript attribute" in the console, and the loader must stay verbatim
  // so Google's crawler recognises it during site verification.
  return (
    <script
      async
      crossOrigin="anonymous"
      src={`https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${ADSENSE_CLIENT}`}
    />
  );
}

type AdSenseUnitProps = {
  /** Ad-unit id from AdSense → Ads → By ad unit. Falls back to the env default. */
  slot?: string;
  /** auto | horizontal | vertical | rectangle */
  format?: string;
  /** Let Google stretch the unit to the container width. */
  responsive?: boolean;
  /** Label shown above the unit; set to '' to hide it. */
  label?: string;
  /** Screen language from the language cookie; it only picks the default label word. */
  lang?: Lang;
  className?: string;
  /** In-feed units need the layout key + a bit of extra markup. */
  inFeed?: boolean;
  style?: React.CSSProperties;
};

/**
 * A single responsive AdSense placement. Renders nothing when AdSense is not
 * configured, which keeps layouts clean before approval.
 */
export function AdSenseUnit({
  slot,
  format = 'auto',
  responsive = true,
  label,
  lang = 'ar',
  className = '',
  inFeed = false,
  style
}: AdSenseUnitProps) {
  const adLabel = label ?? (lang === 'en' ? 'Ad' : 'إعلان');
  const resolvedSlot = (slot || ADSENSE_DEFAULT_SLOT).trim();
  const ready = adsenseReady() && adsenseAllowed() && /^\d{6,20}$/.test(resolvedSlot);
  const pushed = useRef(false);
  const insRef = useRef<HTMLModElement>(null);
  // Google reports the result on the <ins> itself. Until it says "filled" the
  // label stays hidden, and an "unfilled" result removes the whole slot.
  const [status, setStatus] = useState<string | null>(null);

  useEffect(() => {
    const el = insRef.current;
    if (!ready || !el) return;
    const read = () => setStatus(el.getAttribute('data-ad-status'));
    read();
    const observer = new MutationObserver(read);
    observer.observe(el, { attributes: true, attributeFilter: ['data-ad-status'] });
    return () => observer.disconnect();
  }, [ready, resolvedSlot]);

  useEffect(() => {
    if (!ready || pushed.current) return;
    pushed.current = true;
    try {
      (window.adsbygoogle = window.adsbygoogle || []).push({});
    } catch {
      /* AdSense throws when the same <ins> is filled twice — safe to ignore. */
    }
  }, [ready, resolvedSlot]);

  if (!ready) return null;

  const unfilled = status === 'unfilled';

  return (
    <div className={`w-full ${className}`} hidden={unfilled} style={unfilled ? { display: 'none' } : undefined}>
      {adLabel && status === 'filled' ? (
        <div className="mb-1 text-[10px] uppercase tracking-widest text-white/30">{adLabel}</div>
      ) : null}
      <ins
        ref={insRef}
        className="adsbygoogle block w-full"
        style={{ display: 'block', ...(inFeed ? { minHeight: 250 } : {}), ...style }}
        data-ad-client={ADSENSE_CLIENT}
        data-ad-slot={resolvedSlot}
        data-ad-format={format}
        data-full-width-responsive={responsive ? 'true' : 'false'}
        {...(inFeed ? { 'data-ad-layout-key': '-fb+5w+4e-db+86' } : {})}
      />
    </div>
  );
}

/**
 * Wrapper that only renders its children when AdSense is live. Handy for
 * reserving space in grids without leaving empty gaps before approval.
 */
export function AdSenseGate({ children }: { children: React.ReactNode }) {
  if (!adsenseReady() || !adsenseAllowed()) return null;
  return <>{children}</>;
}
