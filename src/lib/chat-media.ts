import { mediaPurposeConfig, type MediaPurpose } from './storage';

export type ChatMediaKind = 'image' | 'audio' | 'video';

export const CHAT_PURPOSE: Record<ChatMediaKind, MediaPurpose> = {
  image: 'chat-image',
  audio: 'chat-audio',
  video: 'chat-video'
};

/**
 * A chat media URL is valid only if it is an https Cloudinary delivery URL that
 * sits in the sender's own chat folder for that kind, with an allowed extension.
 * This stops javascript:/data: URLs, foreign hosts, and reusing someone else's upload.
 */
export function isChatMediaUrl(url: string, kind: ChatMediaKind, userId: string, base = process.env.CLOUDINARY_UPLOAD_FOLDER || 'fortress'): boolean {
  try {
    const u = new URL(url);
    if (u.protocol !== 'https:' || u.hostname !== 'res.cloudinary.com') return false;
    const cfg = mediaPurposeConfig(CHAT_PURPOSE[kind]);
    if (!u.pathname.includes(`/${base}/${cfg.folder}/${userId}/`)) return false;
    if (u.pathname.includes('..')) return false;
    const ext = u.pathname.split('.').pop()?.toLowerCase() ?? '';
    return cfg.formats.includes(ext);
  } catch {
    return false;
  }
}

export function mediaPreviewText(kind: string | null | undefined): string {
  return kind === 'audio' ? '🎤 رسالة صوتية' : kind === 'video' ? '🎬 فيديو' : '📷 صورة';
}
