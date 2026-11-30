'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';

const APK_URL = process.env.NEXT_PUBLIC_APK_URL || '/downloads/fortress-v3.apk';

type Availability = 'checking' | 'ready' | 'missing';

export default function DownloadPage() {
  const [availability, setAvailability] = useState<Availability>('checking');
  const [copied, setCopied] = useState(false);
  const [shared, setShared] = useState(false);
  const [pageUrl, setPageUrl] = useState('');

  useEffect(() => {
    setPageUrl(window.location.origin + '/download');
    // A HEAD request tells us whether the APK has actually been published yet,
    // so we never show a download button that 404s.
    fetch(APK_URL, { method: 'HEAD' })
      .then((r) => setAvailability(r.ok ? 'ready' : 'missing'))
      .catch(() => setAvailability('missing'));
  }, []);

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(pageUrl || window.location.href);
      setCopied(true);
      setTimeout(() => setCopied(false), 2200);
    } catch {
      setCopied(false);
    }
  }

  async function share() {
    const url = pageUrl || window.location.href;
    const data = {
      title: 'FORTRESS V3.0',
      text: 'حمّل تطبيق فورتريس — فيديو، ألعاب، نقاط ومكافآت.',
      url
    };
    if (typeof navigator !== 'undefined' && navigator.share) {
      try {
        await navigator.share(data);
        setShared(true);
        setTimeout(() => setShared(false), 2200);
      } catch {
        /* user cancelled */
      }
    } else {
      await copyLink();
    }
  }

  return (
    <div className="mx-auto max-w-3xl space-y-8">
      <section className="luxe bracket relative overflow-hidden p-6 text-center sm:p-10">
        <div className="grid-veil pointer-events-none absolute inset-0" />
        <div className="spotlight pointer-events-none absolute inset-x-0 top-0 h-56" />
        <div className="relative">
          <span className="eyebrow justify-center">FORTRESS V3.0 · ANDROID</span>
          <h1 className="display-lg mt-3">
            حمّل <span className="gold-text">تطبيق فورتريس</span>
          </h1>
          <p className="lede mx-auto mt-3 max-w-lg">
            نفس المنصة، على موبايلك. إشعارات فورية، تشغيل أسرع، وإعلانات مكافأة تعطيك نقاطًا إضافية.
          </p>

          <div className="mx-auto mt-6 grid h-24 w-24 place-items-center rounded-2xl border border-gold-500/30 bg-gold-500/10">
            <svg viewBox="0 0 24 24" className="h-11 w-11 text-gold-300" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
              <rect x="6" y="2" width="12" height="20" rx="2.5" />
              <path d="M11 18h2" />
            </svg>
          </div>

          <div className="mt-7 flex flex-wrap justify-center gap-3">
            {availability === 'ready' ? (
              <a href={APK_URL} download className="btn-luxe">
                <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M12 3v12m0 0 4-4m-4 4-4-4M5 21h14" />
                </svg>
                تنزيل APK
              </a>
            ) : (
              <button
                disabled
                className="btn-luxe cursor-not-allowed opacity-60"
                title="لم يتم نشر ملف APK بعد"
              >
                {availability === 'checking' ? 'جارٍ التحقق…' : 'APK قيد البناء'}
              </button>
            )}

            <button onClick={share} className="btn-outline">
              <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="18" cy="5" r="3" />
                <circle cx="6" cy="12" r="3" />
                <circle cx="18" cy="19" r="3" />
                <path d="m8.6 13.5 6.8 4M15.4 6.5l-6.8 4" />
              </svg>
              {shared ? 'تمت المشاركة ✓' : 'شارك الرابط'}
            </button>

            <button onClick={copyLink} className="btn-outline">
              <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
                <rect x="9" y="9" width="12" height="12" rx="2" />
                <path d="M5 15V5a2 2 0 0 1 2-2h10" />
              </svg>
              {copied ? 'تم النسخ ✓' : 'انسخ الرابط'}
            </button>
          </div>

          {availability === 'missing' && (
            <p className="mt-4 text-[11px] text-white/40">
              ملف الـ APK لم يُرفع بعد إلى <code className="text-gold-400">/public/downloads/</code>. الصفحة جاهزة وستعمل
              تلقائيًا بمجرد إضافة الملف.
            </p>
          )}
        </div>
      </section>

      <section className="grid gap-4 sm:grid-cols-3">
        {[
          { t: '١. نزّل الملف', d: 'اضغط «تنزيل APK» وانتظر انتهاء التنزيل.' },
          { t: '٢. اسمح بالتثبيت', d: 'من إعدادات الأندرويد فعّل «تثبيت من مصادر غير معروفة» لهذا المتصفح.' },
          { t: '٣. ثبّت وافتح', d: 'اضغط الملف، ثبّته، وافتح فورتريس وسجّل دخولك.' }
        ].map((s) => (
          <div key={s.t} className="luxe-flat p-5">
            <p className="text-sm font-bold text-gold-200">{s.t}</p>
            <p className="mt-1.5 text-xs leading-relaxed text-white/50">{s.d}</p>
          </div>
        ))}
      </section>

      <section className="luxe-flat p-5">
        <h2 className="font-display text-base font-bold text-white">مشاركة مباشرة</h2>
        <p className="mt-2 text-xs leading-relaxed text-white/50">
          انسخ الرابط ده وابعته لأصحابك — أي حد يفتحه هيقدر ينزّل التطبيق أو يستخدم الموقع من المتصفح مباشرة.
        </p>
        <div className="mt-3 flex items-center gap-2 rounded-xl border border-white/[0.08] bg-ink-900/70 px-3 py-2.5">
          <code className="flex-1 truncate text-[11.5px] text-gold-200">{pageUrl || '/download'}</code>
          <button onClick={copyLink} className="shrink-0 text-[11px] font-bold text-gold-400 hover:text-gold-200">
            {copied ? '✓' : 'نسخ'}
          </button>
        </div>
      </section>

      <div className="text-center">
        <Link href="/" className="text-xs font-semibold text-white/45 hover:text-gold-300">
          ← العودة للرئيسية
        </Link>
      </div>
    </div>
  );
}
