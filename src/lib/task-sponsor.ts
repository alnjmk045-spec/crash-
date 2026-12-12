/**
 * Sponsored tasks.
 *
 * A sponsored task is an ordinary task with a name on it: same metric, same
 * target, same reward, same claim path. The sponsor is attribution only, so
 * nothing here touches points, gating or price. The one rule that matters is
 * that a card never shows a sponsor it cannot name, and a link is only ever an
 * absolute http(s) address, so a stored value can never become a `javascript:`
 * href on a member's screen.
 */

export const SPONSOR_NAME_MAX = 60;
export const SPONSOR_URL_MAX = 500;

export class SponsorError extends Error {}

/** Collapse whitespace and trim. Too long is an error, never a silent cut. */
export function normalizeSponsorName(raw: string | null | undefined): string | null {
  const name = (raw ?? '').replace(/\s+/g, ' ').trim();
  return name || null;
}

/**
 * An absolute http(s) address, or nothing. Anything else comes back null, so a
 * value that slipped past validation still cannot render as a link.
 */
export function normalizeSponsorUrl(raw: string | null | undefined): string | null {
  const value = (raw ?? '').trim();
  if (!value) return null;
  let parsed: URL;
  try {
    parsed = new URL(value);
  } catch {
    return null;
  }
  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return null;
  if (!parsed.hostname || !parsed.hostname.includes('.')) return null;
  return parsed.toString();
}

export type SponsorColumns = { name: string | null; url: string | null; logoUrl: string | null };

/**
 * Validate what the admin is about to store. Empty is allowed for every field;
 * a value that is present but wrong is refused with a message the admin can act
 * on, rather than saved and quietly ignored on the card.
 */
export function validateSponsorForWrite(input: {
  name?: string | null;
  url?: string | null;
  logoUrl?: string | null;
}): SponsorColumns {
  const name = normalizeSponsorName(input.name);
  if (name && name.length > SPONSOR_NAME_MAX) {
    throw new SponsorError(`اسم الراعي أطول من ${SPONSOR_NAME_MAX} حرف`);
  }
  const rawUrl = (input.url ?? '').trim();
  if (rawUrl.length > SPONSOR_URL_MAX) throw new SponsorError(`لينك الراعي أطول من ${SPONSOR_URL_MAX} حرف`);
  const rawLogo = (input.logoUrl ?? '').trim();
  if (rawLogo.length > SPONSOR_URL_MAX) throw new SponsorError(`لينك شعار الراعي أطول من ${SPONSOR_URL_MAX} حرف`);

  const url = rawUrl ? normalizeSponsorUrl(rawUrl) : null;
  if (rawUrl && !url) throw new SponsorError('لينك الراعي لازم يكون عنوان كامل يبدأ بـ https://');
  const logoUrl = rawLogo ? normalizeSponsorUrl(rawLogo) : null;
  if (rawLogo && !logoUrl) throw new SponsorError('لينك شعار الراعي لازم يكون عنوان كامل يبدأ بـ https://');

  return { name, url, logoUrl };
}

export type SponsorBadge = { name: string; url: string | null; logoUrl: string | null };

/**
 * What a member's card shows, from whatever is stored. A link or a logo without
 * a name is not a sponsor, because a logo nobody can attribute is just an image
 * on a card. Bad stored values degrade to "no link" instead of breaking the list.
 */
export function sponsorBadge(row: {
  sponsorName?: string | null;
  sponsorUrl?: string | null;
  sponsorLogoUrl?: string | null;
}): SponsorBadge | null {
  const name = normalizeSponsorName(row.sponsorName);
  if (!name) return null;
  return {
    name: name.length > SPONSOR_NAME_MAX ? name.slice(0, SPONSOR_NAME_MAX) : name,
    url: normalizeSponsorUrl(row.sponsorUrl),
    logoUrl: normalizeSponsorUrl(row.sponsorLogoUrl)
  };
}
