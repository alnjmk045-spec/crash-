'use client';

import { useEffect, useRef, useState } from 'react';
import { api } from '@/lib/client';
import type { Lang } from '@/lib/i18n';
import { ownThumbnail } from '@/lib/thumbnails';

type Ad = {
  campaignId: string;
  creativeId: string;
  headline: string;
  body: string;
  mediaUrl: string;
  thumbnailUrl: string | null;
  ctaText: string;
  ctaUrl: string;
  type: string;
  advertiser: string;
};

/** Fire-and-forget tracking that survives the navigation caused by a click. */
function track(creativeId: string, type: 'IMPRESSION' | 'CLICK') {
  const payload = JSON.stringify({ creativeId, type });
  if (type === 'CLICK' && typeof navigator !== 'undefined' && 'sendBeacon' in navigator) {
    navigator.sendBeacon('/api/ads/event', new Blob([payload], { type: 'application/json' }));
    return;
  }
  api('/api/ads/event', { method: 'POST', json: { creativeId, type } }).catch(() => null);
}

export function AdSlot({
  placement = 'FEED',
  compact = false,
  lang = 'ar',
  className = ''
}: {
  placement?: string;
  compact?: boolean;
  /** Screen language from the language cookie. The creative itself keeps the language its advertiser wrote it in. */
  lang?: Lang;
  className?: string;
}) {
  const [ad, setAd] = useState<Ad | null>(null);
  const seen = useRef(false);

  useEffect(() => {
    let alive = true;
    api<{ ad: Ad | null }>(`/api/ads/serve?placement=${placement}`)
      .then((r) => alive && setAd(r.ad))
      .catch(() => null);
    return () => {
      alive = false;
    };
  }, [placement]);

  useEffect(() => {
    if (!ad || seen.current) return;
    seen.current = true;
    track(ad.creativeId, 'IMPRESSION');
  }, [ad]);

  if (!ad) return null;

  function onClick() {
    if (!ad) return;
    track(ad.creativeId, 'CLICK');
    const url = ad.ctaUrl || '/';
    if (url.startsWith('/')) window.location.href = url;
    else window.open(url, '_blank', 'noopener,noreferrer');
  }

  const isVideo = ad.type === 'VIDEO' && ad.mediaUrl;

  return (
    <div
      className={`relative overflow-hidden rounded-2xl border border-gold-500/25 bg-gradient-to-br from-gold-500/[0.12] via-ink-850 to-ink-900 p-4 ${className}`}
    >
      <div className="mb-2 flex items-center justify-between">
        <span className="rounded-full bg-gold-500/15 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-gold-300">
          {lang === 'en' ? 'Sponsored' : 'إعلان مدفوع'}
        </span>
        <span className="truncate text-[10px] text-white/40">{ad.advertiser}</span>
      </div>

      <div className={compact ? 'flex items-center gap-3' : 'space-y-2'}>
        {isVideo ? (
          <video
            src={ad.mediaUrl}
            poster={ad.thumbnailUrl ? ownThumbnail(ad.thumbnailUrl) : undefined}
            className={compact ? 'h-14 w-14 rounded-lg object-cover' : 'h-36 w-full rounded-xl object-cover'}
            muted
            loop
            playsInline
            autoPlay
          />
        ) : (
          ad.thumbnailUrl && (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={ownThumbnail(ad.thumbnailUrl)}
              alt=""
              loading="eager"
              decoding="async"
              // The creative arrives with the client-side ad fetch, so it is
              // fetched at the highest priority and the frame is filled with
              // lacquer meanwhile: an empty box reads as a broken ad.
              fetchPriority="high"
              className={
                compact
                  ? 'h-14 w-14 rounded-lg bg-ink-850 object-cover'
                  : 'h-36 w-full rounded-xl bg-ink-850 object-cover'
              }
            />
          )
        )}
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold text-white">{ad.headline}</p>
          <p className="line-clamp-2 text-xs text-white/55">{ad.body}</p>
        </div>
      </div>

      <button onClick={onClick} className="btn-gold mt-3 h-9 w-full text-xs">
        {ad.ctaText || (lang === 'en' ? 'Learn more' : 'اعرف المزيد')}
      </button>
    </div>
  );
}
