'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { api, ApiClientError } from '@/lib/client';
import { ALLOWED_CTA_ROUTES, CTA_LABEL_MAX } from '@/lib/cta';
import { LEADERBOARD_ENABLED } from '@/lib/feature-flags';
import { formatsLabel } from '@/lib/video-upload';

type Sig = {
  cloudName: string;
  apiKey: string;
  timestamp: number;
  folder: string;
  signature: string;
  uploadUrl: string;
  maxBytes: number;
  maxSeconds?: number;
  allowedFormats: string[];
};

/** Arabic labels for the button destinations a post may use. */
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

const MB = 1024 * 1024;

export default function UploadPage() {
  const router = useRouter();
  const fileRef = useRef<HTMLInputElement>(null);
  const thumbRef = useRef<HTMLInputElement>(null);
  const [mode, setMode] = useState<'file' | 'url'>('file');
  const [sig, setSig] = useState<Sig | null>(null);
  const [sigError, setSigError] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [duration, setDuration] = useState(0);
  const [title, setTitle] = useState('');
  const [caption, setCaption] = useState('');
  const [hashtags, setHashtags] = useState('');
  const [visibility, setVisibility] = useState('PUBLIC');
  const [ctaLabel, setCtaLabel] = useState('');
  const [ctaHref, setCtaHref] = useState('');
  const [thumbUrl, setThumbUrl] = useState('');
  const [thumbBusy, setThumbBusy] = useState(false);
  const [directUrl, setDirectUrl] = useState('');
  const [progress, setProgress] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [aiBusy, setAiBusy] = useState(false);
  const [aiNote, setAiNote] = useState('');
  const [sent, setSent] = useState<'DRAFT' | 'PUBLISHED' | null>(null);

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
        setError(`مدة الفيديو ${secs} ثانية، والحد الأقصى ${maxSeconds} ثانية. قصّره وجرّب تاني.`);
      }
    };
    v.onerror = () => {
      URL.revokeObjectURL(url);
      setFile(null);
      setError('الملف مش فيديو مقروء. جرّب ملف MP4 أو WebM تاني.');
    };
    v.src = url;
  }

  async function uploadToCloudinary(f: File, s: Sig): Promise<{ url: string; publicId: string }> {
    const fd = new FormData();
    fd.append('file', f);
    fd.append('api_key', s.apiKey);
    fd.append('timestamp', String(s.timestamp));
    fd.append('signature', s.signature);
    fd.append('folder', s.folder);
    fd.append('allowed_formats', s.allowedFormats.join(','));

    return new Promise((resolve, reject) => {
      const xhr = new XMLHttpRequest();
      xhr.open('POST', s.uploadUrl);
      xhr.upload.onprogress = (e) => {
        if (e.lengthComputable) setProgress(Math.round((e.loaded / e.total) * 100));
      };
      xhr.onload = () => {
        try {
          const r = JSON.parse(xhr.responseText);
          if (xhr.status >= 200 && xhr.status < 300 && r.secure_url) {
            resolve({ url: r.secure_url, publicId: r.public_id });
          } else {
            const raw = String(r?.error?.message || '');
            reject(
              new Error(
                /format/i.test(raw)
                  ? `الصيغة مش مدعومة. المسموح: ${formatsLabel(s.allowedFormats)}.`
                  : raw || 'فشل رفع الفيديو'
              )
            );
          }
        } catch {
          reject(new Error('استجابة غير صالحة من خدمة التخزين'));
        }
      };
      xhr.onerror = () => reject(new Error('خطأ في الشبكة أثناء الرفع'));
      xhr.send(fd);
    });
  }

  /** Optional cover picture: uploaded on its own small signature. */
  async function pickThumb(f: File | null) {
    if (!f) return;
    setError('');
    if (f.size > 5 * MB) {
      setError('صورة الغلاف أكبر من 5 ميجابايت.');
      return;
    }
    setThumbBusy(true);
    try {
      const r = await api<{ upload: Sig }>('/api/upload/signature', {
        method: 'POST',
        json: { purpose: 'post-thumb' }
      });
      const s = r.upload;
      const fd = new FormData();
      fd.append('file', f);
      fd.append('api_key', s.apiKey);
      fd.append('timestamp', String(s.timestamp));
      fd.append('signature', s.signature);
      fd.append('folder', s.folder);
      fd.append('allowed_formats', s.allowedFormats.join(','));
      const res = await fetch(s.uploadUrl, { method: 'POST', body: fd });
      const json = await res.json();
      if (!json?.secure_url) throw new Error('فشل رفع صورة الغلاف');
      setThumbUrl(json.secure_url);
    } catch (e) {
      setError(e instanceof ApiClientError ? e.message : e instanceof Error ? e.message : 'فشل رفع صورة الغلاف');
    } finally {
      setThumbBusy(false);
    }
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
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
      let playbackUrl = directUrl.trim();
      let thumbnailUrl: string | undefined = thumbUrl || undefined;
      let provider = 'EXTERNAL';
      let providerAssetId: string | undefined;
      let durationSec = duration;
      let sizeBytes: number | undefined;

      if (mode === 'file') {
        if (!file || !sig) {
          setError('اختر ملف فيديو أولًا.');
          setBusy(false);
          return;
        }
        if (!durationSec) {
          setError('تعذّر قراءة مدة الفيديو. جرّب ملفًا آخر.');
          setBusy(false);
          return;
        }
        sizeBytes = file.size;
        const up = await uploadToCloudinary(file, sig);
        playbackUrl = up.url;
        providerAssetId = up.publicId;
        provider = 'CLOUDINARY';
        if (!thumbnailUrl) {
          thumbnailUrl = up.url
            .replace('/video/upload/', '/video/upload/so_1/')
            .replace(/\.(mp4|webm|mov|m4v)$/i, '.jpg');
        }
      } else {
        if (!playbackUrl) {
          setError('أدخل رابط فيديو مباشر (https).');
          setBusy(false);
          return;
        }
        durationSec = duration || 15;
      }

      const tags = hashtags
        .split(/[\s,]+/)
        .map((h) => h.replace(/^#/, '').trim())
        .filter(Boolean)
        .slice(0, 10);

      const r = await api<{ status: 'DRAFT' | 'PUBLISHED' }>('/api/videos', {
        method: 'POST',
        json: {
          title: title.trim() || undefined,
          caption: caption.trim(),
          hashtags: tags,
          visibility,
          provider,
          providerAssetId,
          playbackUrl,
          thumbnailUrl,
          durationSec: Math.max(1, durationSec),
          sizeBytes,
          ctaLabel: ctaLabel.trim() || undefined,
          ctaHref: ctaHref || undefined,
          language: 'ar',
          allowComments: true
        }
      });
      setSent(r.status);
      router.refresh();
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : err instanceof Error ? err.message : 'فشل النشر');
    } finally {
      setBusy(false);
    }
  }

  if (sent) {
    return (
      <div className="mx-auto max-w-md py-10 text-center">
        <div className="panel p-6">
          <div className="mx-auto grid h-14 w-14 place-items-center rounded-full border border-gold-500/40 bg-gold-500/10 text-2xl">
            ✓
          </div>
          <h1 className="heading mt-4 text-lg">
            {sent === 'PUBLISHED' ? 'الفيديو اتنشر' : 'الفيديو وصل للمراجعة'}
          </h1>
          <p className="muted mt-2 text-sm leading-relaxed">
            {sent === 'PUBLISHED'
              ? 'البوست ظاهر دلوقتي في شورتس.'
              : 'الإدارة بتراجع المحتوى قبل النشر. هيوصلك إشعار أول ما يتراجع، وتقدر تتابع حالته من استوديو المبدع.'}
          </p>
          <div className="mt-5 flex flex-col gap-2">
            <Link href="/studio" className="btn-gold">استوديو المبدع</Link>
            <button
              type="button"
              onClick={() => {
                setSent(null);
                setTitle('');
                setCaption('');
                setHashtags('');
                setCtaLabel('');
                setCtaHref('');
                setThumbUrl('');
                setFile(null);
                setDuration(0);
                setProgress(0);
                setDirectUrl('');
              }}
              className="btn-ghost"
            >
              ارفع فيديو تاني
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-2xl">
      <h1 className="heading">رفع فيديو</h1>
      <p className="muted mt-1">انشر مقطعًا قصيرًا في FORTRESS SHORTS. كل بوست بيتراجع قبل ما يظهر للناس.</p>

      <div className="mt-4 flex gap-1 rounded-xl border border-white/10 bg-ink-900/60 p-1">
        <button type="button" onClick={() => setMode('file')} className={`tab flex-1 ${mode === 'file' ? 'tab-active' : ''}`}>
          رفع من الجهاز
        </button>
        <button type="button" onClick={() => setMode('url')} className={`tab flex-1 ${mode === 'url' ? 'tab-active' : ''}`}>
          رابط فيديو مباشر
        </button>
      </div>

      <form onSubmit={submit} className="panel mt-4 space-y-4 p-5">
        {mode === 'file' && (
          <div>
            {sigError ? (
              <div className="rounded-xl border border-gold-500/25 bg-gold-500/[0.07] p-4 text-xs leading-relaxed text-white/70">
                <p className="font-semibold text-gold-200">الرفع المباشر غير متاح حاليًا</p>
                <p className="mt-1">
                  يمكنك مع ذلك نشر فيديوك الآن باستخدام تبويب «رابط فيديو مباشر» — النتيجة واحدة.
                </p>
                <button type="button" onClick={() => setMode('url')} className="btn-gold mt-3 h-8 px-4 text-[11px]">
                  استخدم رابط مباشر
                </button>
              </div>
            ) : (
              <div
                onClick={() => fileRef.current?.click()}
                className="grid cursor-pointer place-items-center rounded-xl border border-dashed border-white/15 bg-ink-900/40 px-4 py-10 text-center transition hover:border-gold-500/40"
              >
                <input
                  ref={fileRef}
                  type="file"
                  accept="video/mp4,video/webm,video/quicktime,video/x-m4v"
                  className="hidden"
                  onChange={(e) => pick(e.target.files?.[0] || null)}
                />
                <p className="text-sm font-medium text-white/80">
                  {file ? file.name : 'اضغط لاختيار فيديو'}
                </p>
                <p className="mt-1 text-[11px] text-white/35">
                  {file
                    ? `${(file.size / MB).toFixed(1)} ميجابايت${duration ? ` · ${duration} ثانية` : ''}`
                    : `${formatsLabel(allowedFormats)} · حتى ${maxMb} ميجابايت · حتى ${maxSeconds} ثانية`}
                </p>
              </div>
            )}
            {progress > 0 && progress < 100 && (
              <div className="mt-3 h-2 overflow-hidden rounded-full bg-white/10">
                <div className="h-full bg-gold-sheen transition-all" style={{ width: `${progress}%` }} />
              </div>
            )}
          </div>
        )}

        {mode === 'url' && (
          <div>
            <label className="label">رابط الفيديو (Cloudinary / Mux)</label>
            <input
              value={directUrl}
              onChange={(e) => setDirectUrl(e.target.value)}
              className="input"
              placeholder="https://res.cloudinary.com/…/video/upload/…mp4"
              dir="ltr"
            />
            <p className="mt-1 text-[10px] text-white/35">
              يُسمح فقط بروابط https من نطاقات التخزين المعتمدة.
            </p>
            <label className="label mt-3">المدة بالثواني</label>
            <input
              type="number"
              min={1}
              max={maxSeconds}
              value={duration || ''}
              onChange={(e) => setDuration(Number(e.target.value))}
              className="input"
              placeholder="15"
            />
          </div>
        )}

        <div>
          <label className="label">عنوان قصير (اختياري)</label>
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            maxLength={120}
            className="input"
            placeholder="عنوان يظهر فوق الوصف"
          />
        </div>

        <div>
          <div className="flex items-center justify-between gap-2">
            <label className="label">الوصف</label>
            <button
              type="button"
              disabled={aiBusy}
              onClick={async () => {
                setAiBusy(true);
                setAiNote('');
                try {
                  const r = await api<{ caption: string; hashtags: string[] }>('/api/ai/caption', {
                    method: 'POST',
                    json: { draft: caption, kind: 'video' }
                  });
                  setCaption(r.caption.slice(0, 600));
                  if (r.hashtags.length) setHashtags(r.hashtags.join(' '));
                  setAiNote('تم توليد وصف وهاشتاقات جاهزة ✨');
                } catch (e) {
                  setAiNote(e instanceof ApiClientError ? e.message : 'تعذّر توليد الوصف');
                } finally {
                  setAiBusy(false);
                }
              }}
              className="mb-1 flex items-center gap-1.5 rounded-full border border-gold-500/40 bg-gold-500/10 px-2.5 py-1 text-[11px] font-semibold text-gold-200 transition hover:bg-gold-500/20 disabled:opacity-50"
            >
              <span>✨</span>
              {aiBusy ? 'بيجهّز…' : 'اقترح وصف بالـ AI'}
            </button>
          </div>
          <textarea
            value={caption}
            onChange={(e) => setCaption(e.target.value)}
            rows={3}
            maxLength={600}
            className="input resize-none"
            placeholder="اكتب وصفًا جذابًا…"
          />
          {aiNote && <p className="mt-1 text-[11px] text-gold-300/80">{aiNote}</p>}
        </div>

        <div>
          <label className="label">هاشتاقات (بمسافات)</label>
          <input
            value={hashtags}
            onChange={(e) => setHashtags(e.target.value)}
            className="input"
            placeholder="ترفيه ذكاء ألعاب"
          />
        </div>

        <div>
          <label className="label">صورة الغلاف (اختياري)</label>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => thumbRef.current?.click()}
              disabled={thumbBusy}
              className="btn-ghost h-9 px-3 text-xs"
            >
              {thumbBusy ? 'بيرفع…' : thumbUrl ? 'غيّر الصورة' : 'اختر صورة'}
            </button>
            {thumbUrl && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={thumbUrl} alt="غلاف" className="h-12 w-20 rounded-lg object-cover" />
            )}
            <input
              ref={thumbRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              className="hidden"
              onChange={(e) => pickThumb(e.target.files?.[0] || null)}
            />
          </div>
          <p className="mt-1 text-[10px] text-white/35">من غير صورة، بناخد لقطة تلقائية من الفيديو.</p>
        </div>

        <div className="grid gap-2 sm:grid-cols-2">
          <div>
            <label className="label">زر البوست (اختياري)</label>
            <input
              value={ctaLabel}
              onChange={(e) => setCtaLabel(e.target.value)}
              maxLength={CTA_LABEL_MAX}
              className="input"
              placeholder="مثال: ابدأ اللعب"
            />
          </div>
          <div>
            <label className="label">مسار الزر</label>
            <select value={ctaHref} onChange={(e) => setCtaHref(e.target.value)} className="input">
              <option value="">بدون زر</option>
              {CTA_ROUTES.map((r) => (
                <option key={r.href} value={r.href}>
                  {r.label} — {r.href}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <label className="label">الخصوصية</label>
          <select value={visibility} onChange={(e) => setVisibility(e.target.value)} className="input">
            <option value="PUBLIC">عام — للجميع</option>
            <option value="FOLLOWERS">للمتابعين فقط</option>
            <option value="PRIVATE">خاص — لي فقط</option>
          </select>
        </div>

        {error && (
          <p className="rounded-xl border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs leading-relaxed text-red-300">
            {error}
          </p>
        )}

        <button type="submit" disabled={busy} className="btn-gold w-full">
          {busy ? `جارٍ الرفع… ${progress ? `${progress}%` : ''}` : 'إرسال للمراجعة'}
        </button>
        <p className="text-center text-[10px] leading-relaxed text-white/30">
          بنشرك للفيديو أنت توافق على شروط المحتوى. الفيديوهات تُخزَّن لدى مزود خارجي ولا تُحفظ في GitHub أو قاعدة البيانات.
        </p>
      </form>
    </div>
  );
}
