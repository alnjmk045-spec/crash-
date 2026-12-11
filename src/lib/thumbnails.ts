/**
 * Thumbnails served from our own domain.
 *
 * The seeded videos and ad creatives were filed with stock photos hosted on
 * images.unsplash.com, so every feed render reached out to someone else's
 * server: their uptime became ours, and their logs learned who looked at what.
 * The same photos are now bundled under /public/art/thumbs and any stock URL is
 * mapped to the local copy here. Everything we host ourselves (uploads,
 * Cloudinary, Mux) is passed through untouched.
 */

/** Unsplash photo id → the copy we serve. */
const LOCAL_THUMBS: Record<string, string> = {
  '1447752875215': '/art/thumbs/1447752875215.webp',
  '1469474968028': '/art/thumbs/1469474968028.webp',
  '1470071459604': '/art/thumbs/1470071459604.webp',
  '1492691527719': '/art/thumbs/1492691527719.webp',
  '1500534314209': '/art/thumbs/1500534314209.webp',
  '1516035069371': '/art/thumbs/1516035069371.webp',
  '1519681393784': '/art/thumbs/1519681393784.webp',
  '1522199755839': '/art/thumbs/1522199755839.webp'
};

/** Used when a stock URL is one we did not bundle. */
export const FALLBACK_THUMBNAIL = '/art/thumbs/1470071459604.webp';

/**
 * A thumbnail URL that never points at a third-party host. A stock photo we
 * bundled comes back as our own path; a stock photo we did not comes back as
 * the local fallback; anything else is left exactly as it is.
 */
export function ownThumbnail(url: string | null | undefined, fallback: string = FALLBACK_THUMBNAIL): string {
  if (!url) return fallback;
  if (!url.includes('images.unsplash.com')) return url;
  const id = url.match(/photo-(\d+)/)?.[1];
  return (id && LOCAL_THUMBS[id]) || fallback;
}
