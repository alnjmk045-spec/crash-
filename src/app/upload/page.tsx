'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { api, ApiClientError } from '@/lib/client';

type Sig = {
  cloudName: string;
  apiKey: string;
  timestamp: number;
  folder: string;
  signature: string;
  uploadUrl: string;
  maxBytes: number;
  allowedFormats: string[];
};

export default function UploadPage() {
  const router = useRouter();
  const fileRef = useRef<HTMLInputElement>(null);
  const [mode, setMode] = useState<'file' | 'url'>('file');
  const [sig, setSig] = useState<Sig | null>(null);
  const [sigError, setSigError] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [duration, setDuration] = useState(0);
  const [caption, setCaption] = useState('');
  const [hashtags, setHashtags] = useState('');
  const [visibility, setVisibility] = useState('PUBLIC');
  const [directUrl, setDirectUrl] = useState('');
  const [progress, setProgress] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [aiBusy, setAiBusy] = useState(false);
  const [aiNote, setAiNote] = useState('');

  useEffect(() => {
    api<{ upload: Sig }>('/api/upload/signature', { method: 'POST' })
      .then((r) => setSig(r.upload))
      .catch((e) => setSigError(e instanceof ApiClientError ? e.message : 'تعذّر تهيئة الرفع'));
  }, []);

  function pick(f: File | null) {
    setError('');
    setFile(f);
    setDuration(0);
    if (!f) return;
    if (sig && f.size > sig.maxBytes) {
      setError(`حجم الملف أكبر من الحد المسموح (${Math.round(sig.maxBytes / 1024 / 1024)}MB).`);
      return;
    }
    const url = URL.createObjectURL(f);
    const v = document.createElement('video');
    v.preload = 'metadata';
    v.onloadedmetadata = () => {
      setDuration(Math.round(v.duration || 0));
      URL.revokeObjectURL(url);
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
            reject(new Error(r?.error?.message || 'فشل رفع الفيديو'));
          }
        } catch {
          reject(new Error('استجابة غير صالحة من خدمة التخزين'));
        }
      };
      xhr.onerror = () => reject(new Error('خطأ في الشبكة أثناء الرفع'));
      xhr.send(fd);
    });
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    if (!caption.trim()) {
      setError('اكتب وصفًا للفيديو.');
      return;
    }
    setBusy(true);
    try {
      let playbackUrl = directUrl.trim();
      let thumbnailUrl: string | undefined;
      let provider = 'EXTERNAL';
      let providerAssetId: string | undefined;
      let durationSec = duration;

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
        const up = await uploadToCloudinary(file, sig);
        playbackUrl = up.url;
        providerAssetId = up.publicId;
        provider = 'CLOUDINARY';
        thumbnailUrl = up.url.replace('/video/upload/', '/video/upload/so_1/').replace(/\.(mp4|webm|mov|m4v)$/i, '.jpg');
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

      await api('/api/videos', {
        method: 'POST',
        json: {
          caption: caption.trim(),
          hashtags: tags,
          visibility,
          provider,
          providerAssetId,
          playbackUrl,
          thumbnailUrl,
          durationSec: Math.max(1, Math.min(600, durationSec)),
          language: 'ar',
          allowComments: true
        }
      });
      router.push('/shorts?sort=latest');
      router.refresh();
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : err instanceof Error ? err.message : 'فشل النشر');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto max-w-2xl">
      <h1 className="heading">رفع فيديو</h1>
      <p className="muted mt-1">انشر مقطعًا قصيرًا في FORTRESS SHORTS.</p>

      <div className="mt-4 flex gap-1 rounded-xl border border-white/10 bg-ink-900/60 p-1">
        <button onClick={() => setMode('file')} className={`tab flex-1 ${mode === 'file' ? 'tab-active' : ''}`}>
          رفع من الجهاز
        </button>
        <button onClick={() => setMode('url')} className={`tab flex-1 ${mode === 'url' ? 'tab-active' : ''}`}>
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
                  accept="video/mp4,video/webm,video/quicktime"
                  className="hidden"
                  onChange={(e) => pick(e.target.files?.[0] || null)}
                />
                <p className="text-sm font-medium text-white/80">
                  {file ? file.name : 'اضغط لاختيار فيديو (MP4 / WebM)'}
                </p>
                <p className="mt-1 text-[11px] text-white/35">
                  {file
                    ? `${(file.size / 1024 / 1024).toFixed(1)}MB${duration ? ` · ${duration}s` : ''}`
                    : `الحد الأقصى ${sig ? Math.round(sig.maxBytes / 1024 / 1024) : 200}MB · حتى 10 دقائق`}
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
              max={600}
              value={duration || ''}
              onChange={(e) => setDuration(Number(e.target.value))}
              className="input"
              placeholder="15"
            />
          </div>
        )}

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
          <label className="label">الخصوصية</label>
          <select value={visibility} onChange={(e) => setVisibility(e.target.value)} className="input">
            <option value="PUBLIC">عام — للجميع</option>
            <option value="FOLLOWERS">للمتابعين فقط</option>
            <option value="PRIVATE">خاص — لي فقط</option>
          </select>
        </div>

        {error && (
          <p className="rounded-xl border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-300">
            {error}
          </p>
        )}

        <button type="submit" disabled={busy} className="btn-gold w-full">
          {busy ? `جارٍ النشر… ${progress ? `${progress}%` : ''}` : 'نشر الفيديو'}
        </button>
        <p className="text-center text-[10px] leading-relaxed text-white/30">
          بنشرك للفيديو أنت توافق على شروط المحتوى. الفيديوهات تُخزَّن لدى مزود خارجي ولا تُحفظ في GitHub أو قاعدة البيانات.
        </p>
      </form>
    </div>
  );
}
