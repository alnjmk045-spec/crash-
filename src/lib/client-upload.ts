import { api } from './client';
import type { ChatMediaKind } from './chat-media';

const PURPOSE = { image: 'chat-image', audio: 'chat-audio', video: 'chat-video' } as const;
const LIMIT = { image: 10, audio: 10, video: 50 } as const;

type Sig = { cloudName: string; apiKey: string; timestamp: number; folder: string; signature: string; uploadUrl: string; maxBytes: number; allowedFormats: string[] };

/** Uploads a file straight to Cloudinary with a server-signed payload; returns the https URL. */
export async function uploadChatMedia(file: Blob, kind: ChatMediaKind): Promise<string> {
  if (file.size > LIMIT[kind] * 1024 * 1024) throw new Error(`الملف أكبر من ${LIMIT[kind]} ميجا`);
  const r = await api<{ upload: Sig }>('/api/upload/signature', { method: 'POST', body: JSON.stringify({ purpose: PURPOSE[kind] }) });
  const u = r.upload;
  const fd = new FormData();
  fd.append('file', file);
  fd.append('api_key', u.apiKey);
  fd.append('timestamp', String(u.timestamp));
  fd.append('folder', u.folder);
  fd.append('allowed_formats', u.allowedFormats.join(','));
  fd.append('max_file_size', String(u.maxBytes));
  fd.append('signature', u.signature);
  const res = await fetch(u.uploadUrl, { method: 'POST', body: fd });
  const j = (await res.json().catch(() => ({}))) as { secure_url?: string };
  if (!res.ok || !j.secure_url) throw new Error('فشل رفع الملف');
  return j.secure_url;
}
