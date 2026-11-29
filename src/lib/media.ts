import { isSafeMediaUrl } from './storage';

/**
 * Images can arrive in two shapes:
 *  1. A hosted https URL from an approved provider (Cloudinary, Unsplash…).
 *  2. An inline `data:image/...;base64,...` payload produced by the browser
 *     after it resized the picture. This is what lets people upload a photo
 *     from their phone with zero storage configuration.
 *
 * Inline payloads are capped so a single profile row can never blow up the
 * database or a page response.
 */
export const MAX_INLINE_IMAGE_CHARS = 700_000; // ≈ 520 KB of binary
const INLINE_PREFIXES = ['data:image/jpeg;base64,', 'data:image/png;base64,', 'data:image/webp;base64,'];

export function isInlineImage(value: string): boolean {
  return INLINE_PREFIXES.some((p) => value.startsWith(p));
}

/** True when the value is a storable, safe image reference. */
export function isAllowedImageValue(value: string): boolean {
  if (isInlineImage(value)) return value.length <= MAX_INLINE_IMAGE_CHARS;
  return isSafeMediaUrl(value);
}

/** Rough byte size of an inline base64 image, used for user-facing limits. */
export function inlineImageBytes(value: string): number {
  const comma = value.indexOf(',');
  if (comma < 0) return 0;
  return Math.floor(((value.length - comma - 1) * 3) / 4);
}
