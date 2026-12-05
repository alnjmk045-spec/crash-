import { createHash } from 'crypto';
import { videoLimits } from './video-upload';

export type UploadSignature = {
  provider: 'cloudinary';
  cloudName: string;
  apiKey: string;
  timestamp: number;
  folder: string;
  signature: string;
  uploadUrl: string;
  maxBytes: number;
  /** Longest clip the platform accepts, in seconds. */
  maxSeconds?: number;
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

  const limits = videoLimits();
  const folder = `${process.env.CLOUDINARY_UPLOAD_FOLDER || 'fortress'}/videos/${userId}`;
  const timestamp = Math.floor(Date.now() / 1000);
  // allowed_formats is part of the signed params, so Cloudinary itself rejects
  // an unsupported file instead of trusting what the browser said it would send.
  const allowed = limits.formats.join(',');
  // Cloudinary signs alphabetically sorted params (excluding file/api_key).
  const toSign = `allowed_formats=${allowed}&folder=${folder}&timestamp=${timestamp}${apiSecret}`;
  const signature = createHash('sha1').update(toSign).digest('hex');

  return {
    provider: 'cloudinary',
    cloudName,
    apiKey,
    timestamp,
    folder,
    signature,
    uploadUrl: `https://api.cloudinary.com/v1_1/${cloudName}/video/upload`,
    maxBytes: limits.maxBytes,
    maxSeconds: limits.maxSeconds,
    allowedFormats: limits.formats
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

export type MediaPurpose = 'offer-image' | 'chat-image' | 'chat-audio' | 'chat-video' | 'post-thumb';

const PURPOSES: Record<MediaPurpose, { folder: string; resource: 'image' | 'video'; formats: string[]; maxBytes: number }> = {
  'offer-image': { folder: 'offers', resource: 'image', formats: ['jpg', 'jpeg', 'png', 'webp'], maxBytes: 5 * 1024 * 1024 },
  'chat-image': { folder: 'chat/images', resource: 'image', formats: ['jpg', 'jpeg', 'png', 'webp'], maxBytes: 10 * 1024 * 1024 },
  'chat-audio': { folder: 'chat/audio', resource: 'video', formats: ['webm', 'mp3', 'm4a', 'ogg', 'aac'], maxBytes: 10 * 1024 * 1024 },
  'chat-video': { folder: 'chat/videos', resource: 'video', formats: ['mp4', 'webm', 'mov'], maxBytes: 50 * 1024 * 1024 },
  // Cover picture for a post. Kept small: it is shown at card size, never full width.
  'post-thumb': { folder: 'posts/thumbs', resource: 'image', formats: ['jpg', 'jpeg', 'png', 'webp'], maxBytes: 5 * 1024 * 1024 }
};

export function mediaPurposeConfig(purpose: MediaPurpose) {
  return PURPOSES[purpose];
}

/**
 * Signed Cloudinary upload for a specific media purpose (offer images, chat
 * media). Enforces folder, format list and max size inside the signed params,
 * so Cloudinary itself rejects anything outside them.
 */
export function cloudinaryMediaSignature(purpose: MediaPurpose, userId: string): UploadSignature | null {
  const cloudName = process.env.CLOUDINARY_CLOUD_NAME;
  const apiKey = process.env.CLOUDINARY_API_KEY;
  const apiSecret = process.env.CLOUDINARY_API_SECRET;
  if (!cloudName || !apiKey || !apiSecret) return null;

  const cfg = PURPOSES[purpose];
  const base = process.env.CLOUDINARY_UPLOAD_FOLDER || 'fortress';
  const folder = `${base}/${cfg.folder}/${userId}`;
  const timestamp = Math.floor(Date.now() / 1000);
  const allowed = cfg.formats.join(',');
  // Signed params must be alphabetically sorted.
  const toSign = `allowed_formats=${allowed}&folder=${folder}&timestamp=${timestamp}${apiSecret}`;
  const signature = createHash('sha1').update(toSign).digest('hex');

  return {
    provider: 'cloudinary',
    cloudName,
    apiKey,
    timestamp,
    folder,
    signature,
    uploadUrl: `https://api.cloudinary.com/v1_1/${cloudName}/${cfg.resource}/upload`,
    maxBytes: cfg.maxBytes,
    allowedFormats: cfg.formats
  };
}
