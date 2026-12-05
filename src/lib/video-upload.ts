/**
 * Video upload limits and checks.
 *
 * The Cloudinary free tier holds 25 GB of storage and 25 GB of monthly
 * bandwidth, shared with every image the platform hosts. One oversized upload
 * can eat a large slice of that, so the platform keeps its own ceiling instead
 * of leaving it to the provider. The browser, the upload API and the admin
 * panel all read the numbers from here, so they can never disagree.
 */

export type VideoLimits = {
  maxBytes: number;
  maxSeconds: number;
  formats: string[];
};

export const DEFAULT_VIDEO_MAX_MB = 60;
export const DEFAULT_VIDEO_MAX_SECONDS = 180;
export const ALLOWED_VIDEO_FORMATS = ['mp4', 'webm', 'mov', 'm4v'] as const;

function positiveInt(raw: string | undefined, fallback: number): number {
  const n = Number(raw);
  return Number.isFinite(n) && n > 0 ? Math.floor(n) : fallback;
}

/** Current limits, with the environment able to lower them without a deploy. */
export function videoLimits(env: Record<string, string | undefined> = process.env): VideoLimits {
  return {
    maxBytes: positiveInt(env.MAX_VIDEO_MB, DEFAULT_VIDEO_MAX_MB) * 1024 * 1024,
    maxSeconds: positiveInt(env.MAX_VIDEO_SECONDS, DEFAULT_VIDEO_MAX_SECONDS),
    formats: [...ALLOWED_VIDEO_FORMATS]
  };
}

export function megabytes(bytes: number): number {
  return Math.max(1, Math.round(bytes / 1024 / 1024));
}

/** How each format is written in a message: "MP4 · WebM · MOV". */
const FORMAT_LABEL: Record<string, string> = {
  mp4: 'MP4',
  webm: 'WebM',
  mov: 'MOV',
  m4v: 'M4V',
  jpg: 'JPG',
  jpeg: 'JPEG',
  png: 'PNG',
  webp: 'WebP'
};

/** "MP4 · WebM · MOV" — for messages the uploader actually reads. */
export function formatsLabel(formats: string[]): string {
  return formats.map((f) => FORMAT_LABEL[f] || f.toUpperCase()).join(' · ');
}

/** Lower-case extension of a URL's path, ignoring query and hash. */
export function fileExtension(url: string): string | null {
  try {
    const path = new URL(url).pathname;
    const match = /\.([a-z0-9]{2,5})$/i.exec(path);
    return match ? match[1].toLowerCase() : null;
  } catch {
    return null;
  }
}

export type UploadCheck =
  | { ok: true }
  | { ok: false; code: 'FORMAT' | 'DURATION' | 'SIZE'; message: string };

/**
 * Server-side check for a video about to be saved. The browser checks the same
 * rules before it uploads, but the server never trusts that it did.
 */
export function checkVideoUpload(
  input: { url?: string | null; durationSec?: number | null; sizeBytes?: number | null },
  limits: VideoLimits = videoLimits()
): UploadCheck {
  const ext = input.url ? fileExtension(input.url) : null;
  if (ext && !limits.formats.includes(ext)) {
    return {
      ok: false,
      code: 'FORMAT',
      message: `صيغة الفيديو غير مدعومة. المسموح: ${formatsLabel(limits.formats)}.`
    };
  }

  const duration = Number(input.durationSec ?? 0);
  if (Number.isFinite(duration) && duration > limits.maxSeconds) {
    return {
      ok: false,
      code: 'DURATION',
      message: `مدة الفيديو ${Math.round(duration)} ثانية، والحد الأقصى ${limits.maxSeconds} ثانية. قصّر المقطع وجرّب تاني.`
    };
  }

  const size = Number(input.sizeBytes ?? 0);
  if (Number.isFinite(size) && size > limits.maxBytes) {
    return {
      ok: false,
      code: 'SIZE',
      message: `حجم الملف ${megabytes(size)} ميجابايت، والحد الأقصى ${megabytes(limits.maxBytes)} ميجابايت.`
    };
  }

  return { ok: true };
}
