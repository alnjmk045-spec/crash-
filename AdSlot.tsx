'use client';

import { useEffect, useRef, useState } from 'react';
import { api } from '@/lib/client';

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

export function AdSlot({ placement = 'FEED', compact = false }: { placement?: string; compact?: boolean }) {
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
    api('/api/ads/event', { method: 'POST', json: { creativeId: ad.creativeId, type: 'IMPRESSION' } }).catch(
      () => null
    );
  }, [ad]);

  if (!ad) return null;

  function onClick() {
    if (!ad) return;
    api('/api/ads/event', { method: 'POST', json: { creativeId: ad.creativeId, type: 'CLICK' } }).catch(
      () => null
    );
    window.open(ad.ctaUrl, '_blank', 'noopener,noreferrer');
  }

  return (
    <div className="relative overflow-hidden rounded-2xl border border-gold-500/25 bg-gradient-to-br from-gold-500/[0.12] via-ink-850 to-ink-900 p-4">
      <div className="mb-2 flex items-center justify-between">
        <span className="rounded-full bg-gold-500/15 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-gold-300">
          Sponsored
        </span>
        <span className="text-[10px] text-white/40">{ad.advertiser}</span>
      </div>
      <div className={compact ? 'flex items-center gap-3' : 'space-y-2'}>
        {ad.thumbnailUrl && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={ad.thumbnailUrl} alt="" className={compact ? 'h-14 w-14 rounded-lg object-cover' : 'h-36 w-full rounded-xl object-cover'} />
        )}
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold text-white">{ad.headline}</p>
          <p className="line-clamp-2 text-xs text-white/55">{ad.body}</p>
        </div>
      </div>
      <button onClick={onClick} className="btn-gold mt-3 h-9 w-full text-xs">
        {ad.ctaText || 'Learn more'}
      </button>
    </div>
  );
}
