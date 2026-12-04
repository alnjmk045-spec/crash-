import { liveAd } from '@/lib/ad-requests';

/** The paid sponsored ad slot. Renders nothing until an advertiser is live. */
export default async function SponsoredAd() {
  const ad = await liveAd().catch(() => null);
  if (!ad) return null;
  return (
    <a
      href={`/api/advertise/${ad.id}/click`}
      target="_blank"
      rel="noopener noreferrer nofollow sponsored"
      className="luxe-flat block overflow-hidden p-4 transition hover:border-gold-500/40"
    >
      <p className="text-[9.5px] font-bold uppercase tracking-[0.2em] text-white/30">إعلان مدفوع</p>
      {ad.imageUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={ad.imageUrl} alt={ad.title} className="mt-2 h-28 w-full rounded-lg object-cover" loading="lazy" />
      ) : null}
      <p className="mt-2 text-sm font-bold text-white">{ad.title}</p>
      <p className="mt-1 line-clamp-2 text-[11.5px] leading-relaxed text-white/50">{ad.body}</p>
      <p className="mt-2 text-[11px] font-semibold text-gold-300">{ad.business} ←</p>
    </a>
  );
}
