/** Offer-field validation shared by the admin API and tests. */

/** Links on offer cards must be plain web links — blocks javascript: and data: URLs. */
export function isHttpUrl(url: string): boolean {
  try {
    const u = new URL(url);
    return u.protocol === 'https:' || u.protocol === 'http:';
  } catch {
    return false;
  }
}

/** Offer images must come from our Cloudinary account delivery host and be a real image file. */
export function isCloudinaryImageUrl(url: string): boolean {
  try {
    const u = new URL(url);
    if (u.protocol !== 'https:') return false;
    if (u.hostname !== 'res.cloudinary.com') return false;
    return /\.(jpe?g|png|webp)(\?.*)?$/i.test(u.pathname);
  } catch {
    return false;
  }
}
