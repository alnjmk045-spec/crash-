/**
 * Post buttons.
 *
 * An image post can carry one button, and that button always stays inside the
 * app: a single-slash path such as `/earn`, `/games` or the APK at
 * `/downloads/fortress-v3.apk`. An external URL is never accepted, so a post can
 * not be turned into an outbound link.
 */
export const CTA_LABEL_MAX = 30;

export function isInternalRoute(href: string): boolean {
  const value = href.trim();
  if (value.length < 2 || value.length > 200) return false;
  if (!value.startsWith('/') || value.startsWith('//')) return false;
  if (value.includes('://') || value.includes('\\')) return false;
  if (/[\s<>"']/.test(value)) return false;
  return true;
}

export function isSafeCtaLabel(label: string): boolean {
  const value = label.trim();
  return value.length >= 2 && value.length <= CTA_LABEL_MAX;
}
