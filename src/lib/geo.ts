import { normalizeCountry } from './countries';

/**
 * Connection geography.
 *
 * Vercel injects `x-vercel-ip-country` on every request at the edge; Cloudflare
 * injects `cf-ipcountry`. Both are ISO 3166-1 alpha-2. We never call an external
 * geo API: the header is already there, it is free, and it adds no latency.
 */

export function detectCountry(req: Request): string | null {
  const h = req.headers;
  return (
    normalizeCountry(h.get('x-vercel-ip-country')) ||
    normalizeCountry(h.get('cf-ipcountry')) ||
    normalizeCountry(h.get('x-country-code')) ||
    null
  );
}

/**
 * Masks an IP before it is persisted.
 *
 * We keep enough of the address to recognise abuse (same /24 for IPv4, same /48
 * for IPv6) but drop the host part, so the database never holds a full,
 * directly identifying address. The full address is still available in Vercel's
 * request logs if law enforcement ever needs it.
 */
export function maskIp(ip: string | null | undefined): string | null {
  if (!ip) return null;
  const value = ip.trim();
  if (!value || value === '0.0.0.0' || value === '::1') return null;

  if (value.includes(':')) {
    // IPv6: keep the first three groups, zero the rest.
    const groups = value.split(':').filter(Boolean);
    return `${groups.slice(0, 3).join(':')}::`;
  }

  const parts = value.split('.');
  if (parts.length !== 4) return null;
  return `${parts[0]}.${parts[1]}.${parts[2]}.x`;
}
