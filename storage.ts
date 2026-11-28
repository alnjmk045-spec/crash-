import { createHash } from 'crypto';

export type UploadSignature = {
  provider: 'cloudinary';
  cloudName: string;
  apiKey: string;
  timestamp: number;
  folder: string;
  signature: string;
  uploadUrl: string;
  maxBytes: number;
  allowedFormats: string[];
};

/**
 * Cloudinary signed upload. The API secret NEVER reaches the browser:
 * the browser only receives a short-lived signature.
 * Returns null when Cloudinary is not configured, so callers can return a
 * clear 503 instead of pretending uploads work.
 */
export function cloudinarySignature(userId: string): UploadSignature | null {
  const cloudName = process.env.CLOUDINARY_CLOUD_NAME;
  const apiKey = process.env.CLOUDINARY_API_KEY;
  const apiSecret = process.env.CLOUDINARY_API_SECRET;
  if (!cloudName || !apiKey || !apiSecret) return null;

  const folder = `${process.env.CLOUDINARY_UPLOAD_FOLDER || 'fortress'}/videos/${userId}`;
  const timestamp = Math.floor(Date.now() / 1000);
  // Cloudinary signs alphabetically sorted params (excluding file/api_key).
  const toSign = `folder=${folder}&timestamp=${timestamp}${apiSecret}`;
  const signature = createHash('sha1').update(toSign).digest('hex');

  return {
    provider: 'cloudinary',
    cloudName,
    apiKey,
    timestamp,
    folder,
    signature,
    uploadUrl: `https://api.cloudinary.com/v1_1/${cloudName}/video/upload`,
    maxBytes: Number(process.env.MAX_VIDEO_MB || 200) * 1024 * 1024,
    allowedFormats: ['mp4', 'webm', 'mov', 'm4v']
  };
}

export function storageConfigured(): boolean {
  return Boolean(
    process.env.CLOUDINARY_CLOUD_NAME && process.env.CLOUDINARY_API_KEY && process.env.CLOUDINARY_API_SECRET
  );
}

/** Only allow media URLs from configured providers — blocks javascript: and open redirects. */
export function isSafeMediaUrl(url: string): boolean {
  try {
    const u = new URL(url);
    if (u.protocol !== 'https:') return false;
    const allowed = ['res.cloudinary.com', 'image.mux.com', 'stream.mux.com', 'images.unsplash.com'];
    return allowed.some((h) => u.hostname === h || u.hostname.endsWith(`.${h}`));
  } catch {
    return false;
  }
}
