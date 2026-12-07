'use client';

import { useEffect, useRef, useState } from 'react';
import { api, ApiClientError } from '@/lib/client';
import { ALLOWED_CTA_ROUTES, CTA_LABEL_MAX } from '@/lib/cta';
import { LEADERBOARD_ENABLED } from '@/lib/feature-flags';
import { formatsLabel } from '@/lib/video-upload';

type Sig = {
  apiKey: string;
  timestamp: number;
  folder: string;
  signature: string;
  uploadUrl: string;
  maxBytes: number;
  maxSeconds?: number;
  allowedFormats: string[];
};

const MB = 1024 * 1024;

const CTA_ROUTES: { href: string; label: string }[] = [
  { href: '/download', label: 'تحميل التطبيق' },
  { href: '/earn', label: 'اكسب نقاط' },
  { href: '/games', label: 'الألعاب' },
  { href: '/casino', label: 'اللعب والترفيه' },
  { href: '/shorts', label: 'شورتس' },
  { href: '/contest', label: 'المسابقة' },
  { href: '/polls', label: 'الاستطلاعات' },
  { href: '/rewards', label: 'المكافآت' },
  { href: '/tasks', label: 'المهام' },
  { href: '/store', label: 'المتجر' },
  { href: '/vip', label: 'عضوية VIP' },
  { href: '/leaderboard', label: 'المتصدرين' },
  { href: '/invite', label: 'الدعوات' },
  { href: '/wallet', label: 'المحفظة' },
  { href: '/offers', label: 'العروض' }
]
  .filter((r) => (ALLOWED_CTA_ROUTES as readonly string[]).includes(r.href))
  .filter((r) => LEADERBOARD_ENABLED || r.href !== '/leaderboard');

/**
 * Upload a video straight from the admin panel.
 *
 * A moderator's own upload goes live as soon as it is saved (they are the
 * review), so this panel says so instead of pretending it waits in a queue.
 */
export function VideoUploadPanel({ onUploaded }: { onUploaded?: () => void }) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [sig, setSig] = useState<Sig | null>(null);
  const [sigError, setSigError] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [duration, setDuration] = useState(0);
  const [title, setTitle] = useState('');
  const [caption, setCaption] = useState('');
  const [hashtags, setHashtags] = useState('');
  const [ctaLabel, setCtaLabel] = useState('');
  const [ctaHref, setCtaHref] = useState('');
  const [visibility, setVisibility] = useState('PUBLIC');
  const [progress, setProgress] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [okMsg, setOkMsg] = useState('');

  useEffect(() => {
    api<{ upload: Sig }>('/api/upload/signature', { method: 'POST' })
      .then((r) => setSig(r.upload))
      .catch((e) => setSigError(e instanceof ApiClientError ? e.message : 'تعذّر تهيئة الرفع'));
  }, []);

  const maxMb = sig ? Math.round(sig.maxBytes / MB) : 60;
  const maxSeconds = sig?.maxSeconds || 180;
  const allowedFormats = sig?.allowedFormats || ['mp4', 'webm', 'mov', 'm4v'];

  function pick(f: File | null) {
    setError('');
    setOkMsg('');
    setFile(f);
    setDuration(0);
    if (!f) return;
    const ext = (f.name.split('.').pop() || '').toLowerCase();
    if (!allowedFormats.includes(ext)) {
      setFile(null);
      setError(`الصيغة «${ext || 'غير معروفة'}» مش مدعومة. المسموح: ${formatsLabel(allowedFormats)}.`);
      return;
    }
    if (f.size > maxMb * MB) {
      setFile(null);
      setError(`حجم الملف ${(f.size / MB).toFixed(1)} ميجابايت، والحد الأقصى ${maxMb} ميجابايت.`);
      return;
    }
    const url = URL.createObjectURL(f);
    const v = document.createElement('video');
    v.preload = 'metadata';
    v.onloadedmetadata = () => {
      const secs = Math.round(v.duration || 0);
      setDuration(secs);
      URL.revokeObjectURL(url);
      if (secs > maxSeconds) {
        setFile(null);
        setError(`مدة الفيديو ${secs} ثانية، والحد الأقصى ${maxSeconds} ثانية.`);
      }
    };
    v.src = url;
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setOkMsg('');
    if (!file || !sig) {
      setError('اختر ملف فيديو الأول.');
      return;
    }
    if (!caption.trim()) {
      setError('اكتب وصفًا للفيديو.');
      return;
    }
    if (Boolean(ctaLabel.trim()) !== Boolean(ctaHref)) {
      setError('زر البوست محتاج عنوان ومسار مع بعض، أو سيبه فاضي.');
      return;
    }
    setBusy(true);
    try {
      const fd = new FormData();
      fd.append('file', file);
      fd.append('api_key', sig.apiKey);
      fd.append('timestamp', String(sig.timestamp));
      fd.append('signature', sig.signature);
      fd.append('folder', sig.folder);
      fd.append('allowed_formats', sig.allowedFormats.join(','));

      const uploaded = await new Promise<{ url: string; publicId: string }>((resolve, reject) => {
        const xhr = new XMLHttpRequest();
        xhr.open('POST', sig.uploadUrl);
        xhr.upload.onprogress = (ev) => {
          if (ev.lengthComputable) setProgress(Math.round((ev.loaded / ev.total) * 100));
        };
        xhr.onload = () => {
          try {
            const r = JSON.parse(xhr.responseText);
            if (xhr.status >= 200 && xhr.status < 300 && r.secure_url) {
              resolve({ url: r.secure_url, publicId: r.public_id });
            } else {
              reject(new Error(r?.error?.message || 'فشل رفع الفيديو'));
            }
          } catch {
            reject(new Error('استجابة غير صالحة من خدمة التخزين'));
          }
        };
        xhr.onerror = () => reject(new Error('خطأ في الشبكة أثناء الرفع'));
        xhr.send(fd);
      });

      const thumbnailUrl = uploaded.url
        .replace('/video/upload/', '/video/upload/so_1/')
        .replace(/\.(mp4|webm|mov|m4v)$/i, '.jpg');

      await api('/api/videos', {
        method: 'POST',
        json: {
          title: title.trim() || undefined,
          caption: caption.trim(),
          hashtags: hashtags
            .split(/[\s,]+/)
            .map((h) => h.replace(/^#/, '').trim())
            .filter(Boolean)
            .slice(0, 10),
          visibility,
          provider: 'CLOUDINARY',
          providerAssetId: uploaded.publicId,
          playbackUrl: uploaded.url,
          thumbnailUrl,
          durationSec: Math.max(1, duration),
          sizeBytes: file.size,
          ctaLabel: ctaLabel.trim() || undefined,
          ctaHref: ctaHref || undefined,
          language: 'ar',
          allowComments: true
        }
      });

      setOkMsg('الفيديو اتنشر. ظاهر في شورتس دلوقتي.');
      setFile(null);
      setTitle('');
      setCaption('');
      setHashtags('');
      setCtaLabel('');
      setCtaHref('');
      setDuration(0);
      setProgress(0);
      onUploaded?.();
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : err instanceof Error ? err.message : 'فشل الرفع');
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="panel space-y-3 p-4">
      <p className="text-sm font-semibold text-white">رفع فيديو من لوحة الإدارة</p>
      <p className="text-[11px] leading-relaxed text-white/40">
        رفعك أنت يظهر فورًا لأنك المراجع. الفيديوهات المرفوعة من المستخدمين بتستنى في قائمة المراجعة.
      </p>

      {sigError && (
        <p className="rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-300">
          {sigError}
        </p>
      )}

      <div
        onClick={() => fileRef.current?.click()}
        className="cursor-pointer rounded-xl border border-dashed border-white/15 bg-ink-900/40 px-4 py-6 text-center transition hover:border-gold-500/40"
      >
        <input
          ref={fileRef}
          type="file"
          accept="video/mp4,video/webm,video/quicktime,video/x-m4v"
          className="hidden"
          onChange={(e) => pick(e.target.files?.[0] || null)}
        />
        <p className="text-sm text-white/80">{file ? file.name : 'اختر ملف فيديو'}</p>
        <p className="mt-1 text-[11px] text-white/35">
          {file
            ? `${(file.size / MB).toFixed(1)} ميجابايت${duration ? ` · ${duration} ثانية` : ''}`
            : `${formatsLabel(allowedFormats)} · حتى ${maxMb} ميجابايت · حتى ${maxSeconds} ثانية`}
        </p>
      </div>

      {progress > 0 && progress < 100 && (
        <div className="h-2 overflow-hidden rounded-full bg-white/10">
          <div className="h-full bg-gold-sheen transition-all" style={{ width: `${progress}%` }} />
        </div>
      )}

      <div className="grid gap-2 sm:grid-cols-2">
        <input
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          maxLength={120}
          className="input"
          placeholder="عنوان قصير (اختياري)"
        />
        <select value={visibility} onChange={(e) => setVisibility(e.target.value)} className="input">
          <option value="PUBLIC">عام</option>
          <option value="FOLLOWERS">للمتابعين</option>
          <option value="PRIVATE">خاص</option>
        </select>
      </div>

      <textarea
        value={caption}
        onChange={(e) => setCaption(e.target.value)}
        rows={2}
        maxLength={600}
        className="input resize-none"
        placeholder="الوصف"
      />

      <input
        value={hashtags}
        onChange={(e) => setHashtags(e.target.value)}
        className="input"
        placeholder="هاشتاقات بمسافات (اختياري)"
      />

      <div className="grid gap-2 sm:grid-cols-2">
        <input
          value={ctaLabel}
          onChange={(e) => setCtaLabel(e.target.value)}
          maxLength={CTA_LABEL_MAX}
          className="input"
          placeholder="عنوان الزر (اختياري)"
        />
        <select value={ctaHref} onChange={(e) => setCtaHref(e.target.value)} className="input">
          <option value="">بدون زر</option>
          {CTA_ROUTES.map((r) => (
            <option key={r.href} value={r.href}>
              {r.label} — {r.href}
            </option>
          ))}
        </select>
      </div>

      {error && (
        <p className="rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs leading-relaxed text-red-300">
          {error}
        </p>
      )}
      {okMsg && (
        <p className="rounded-lg border border-jade-400/30 bg-jade-400/10 px-3 py-2 text-xs text-jade-300">{okMsg}</p>
      )}

      <button type="submit" disabled={busy} className="btn-gold w-full">
        {busy ? `جارٍ الرفع… ${progress ? `${progress}%` : ''}` : 'رفع ونشر'}
      </button>
    </form>
  );
}
