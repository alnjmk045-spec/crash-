'use client';

import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import Link from 'next/link';
import { formatBytes, type ApkArtifact } from '@/lib/apk-format';

type Availability = 'checking' | 'ready' | 'missing';
type Stage = 'idle' | 'installing' | 'downloaded';

type BeforeInstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
};

export default function DownloadClient({ artifact }: { artifact: ApkArtifact }) {
  // The file this page offers is the file the dialog describes.
  const APK_URL = artifact.url;
  const [availability, setAvailability] = useState<Availability>('checking');
  const [copied, setCopied] = useState(false);
  const [shared, setShared] = useState(false);
  const [pageUrl, setPageUrl] = useState('');
  const [sheet, setSheet] = useState(false);
  const [stage, setStage] = useState<Stage>('idle');
  const [installed, setInstalled] = useState(false);
  // The sheet is portalled to the body: inside the page it can be trapped by an
  // ancestor's stacking context, and it was drawing behind the bottom bar with
  // its buttons unreachable.
  const [mounted, setMounted] = useState(false);
  const promptRef = useRef<BeforeInstallPromptEvent | null>(null);
  const apkRef = useRef<HTMLAnchorElement>(null);

  useEffect(() => {
    setMounted(true);
    setPageUrl(window.location.origin + '/download');
    fetch(APK_URL, { method: 'HEAD' })
      .then((r) => setAvailability(r.ok ? 'ready' : 'missing'))
      .catch(() => setAvailability('missing'));

    if (window.matchMedia('(display-mode: standalone)').matches) setInstalled(true);

    const onPrompt = (e: Event) => {
      e.preventDefault();
      promptRef.current = e as BeforeInstallPromptEvent;
    };
    const onInstalled = () => setInstalled(true);
    window.addEventListener('beforeinstallprompt', onPrompt);
    window.addEventListener('appinstalled', onInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', onPrompt);
      window.removeEventListener('appinstalled', onInstalled);
    };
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
      title: 'FORTRESS V4.0',
      text: 'حمّل تطبيق فورتريس — فيديو، ألعاب، نقاط ومكافآت.',
      url
    };
    if (typeof navigator !== 'undefined' && navigator.share) {
      try {
        await navigator.share(data);
        setShared(true);
        setTimeout(() => setShared(false), 2200);
      } catch {
        /* cancelled */
      }
    } else {
      await copyLink();
    }
  }

  function openSheet() {
    setStage('idle');
    setSheet(true);
  }

  async function install() {
    setStage('installing');
    // Inside the native shell, hand off to the in-app installer so the system
    // package dialog opens directly (no Files app needed).
    const native = (window as unknown as {
      FortressApp?: { installUpdate?: (url: string, name: string) => void };
    }).FortressApp;
    if (native?.installUpdate) {
      native.installUpdate(new URL(APK_URL, window.location.origin).href, 'fortress-v3.apk');
      setStage('downloaded');
      return;
    }
    // Prefer the native PWA prompt when the browser offers it.
    if (promptRef.current) {
      try {
        await promptRef.current.prompt();
        const choice = await promptRef.current.userChoice;
        promptRef.current = null;
        if (choice.outcome === 'accepted') {
          setInstalled(true);
          setSheet(false);
          return;
        }
      } catch {
        /* fall through to APK */
      }
    }
    // Otherwise pull the APK; Android surfaces the install dialog when the file
    // is opened, and the in-app updater handles it inside the native shell.
    if (apkRef.current) apkRef.current.click();
    setStage('downloaded');
  }

  return (
    <div className="mx-auto max-w-3xl space-y-8">
      <a ref={apkRef} href={APK_URL} download className="hidden" aria-hidden tabIndex={-1} />

      <section className="luxe bracket relative overflow-hidden p-6 text-center sm:p-10">
        <div className="grid-veil pointer-events-none absolute inset-0" />
        <div className="spotlight pointer-events-none absolute inset-x-0 top-0 h-56" />
        <div className="relative">
          <span className="eyebrow justify-center">FORTRESS V4.0 · ANDROID</span>
          <h1 className="display-lg mt-3">
            حمّل <span className="gold-text">تطبيق فورتريس</span>
          </h1>
          <p className="lede mx-auto mt-3 max-w-lg">
            نفس المنصة، على موبايلك. إشعارات فورية، تشغيل أسرع، وإعلانات مكافأة تعطيك نقاطًا إضافية.
          </p>

          <div className="mx-auto mt-6 grid h-24 w-24 place-items-center overflow-hidden rounded-2xl border border-gold-500/30 bg-gold-500/10">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/fortress-icon.png" alt="FORTRESS" className="h-full w-full object-cover" />
          </div>

          <div className="mt-7 flex flex-wrap justify-center gap-3">
            {installed ? (
              <span className="btn-luxe cursor-default">✓ التطبيق مثبّت بالفعل</span>
            ) : availability === 'ready' ? (
              <button onClick={openSheet} className="btn-luxe">
                <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M12 3v12m0 0 4-4m-4 4-4-4M5 21h14" />
                </svg>
                تنزيل وتثبيت
              </button>
            ) : (
              <button
                onClick={openSheet}
                className="btn-luxe"
                title="لم يُنشر ملف APK بعد — يمكنك تثبيت نسخة الويب"
              >
                {availability === 'checking' ? 'جارٍ التحقق…' : 'تثبيت التطبيق'}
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
              ملف الـ APK لم يُرفع بعد إلى <code className="text-gold-400">/public/downloads/</code>. يمكنك الآن تثبيت نسخة الويب
              (PWA) مباشرة، وستعمل صفحة الـ APK تلقائيًا بمجرد إضافة الملف.
            </p>
          )}
        </div>
      </section>

      <section className="grid gap-4 sm:grid-cols-3">
        {[
          { t: '1. اضغط تنزيل', d: 'اضغط «تنزيل وتثبيت» ثم اختر «تثبيت» من النافذة.' },
          { t: '2. اسمح بالتثبيت', d: 'من إعدادات الأندرويد فعّل «تثبيت من مصادر غير معروفة» لهذا المتصفح.' },
          { t: '3. ثبّت وافتح', d: 'اضغط الملف، ثبّته، وافتح فورتريس وسجّل دخولك.' }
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
          انسخ الرابط ده وابعته لأصحابك — أي حد يفتحه يقدر ينزّل التطبيق أو يستخدم الموقع من المتصفح مباشرة.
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

      {/* ── INSTALL / CANCEL SHEET ─────────────────────────────── */}
      {sheet && mounted && createPortal(
        <div
          className="fixed inset-0 z-[80] flex items-end justify-center bg-black/70 backdrop-blur-sm sm:items-center"
          onClick={() => stage !== 'installing' && setSheet(false)}
        >
          <div
            className="w-full max-w-md rounded-t-3xl border border-gold-500/25 bg-ink-900 p-6 shadow-[0_-20px_60px_-20px_rgba(212,175,55,0.4)] sm:rounded-3xl"
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
          >
            <div className="mx-auto mb-4 h-1 w-12 rounded-full bg-white/15 sm:hidden" />

            <div className="flex items-center gap-3">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/fortress-icon.png" alt="" className="h-14 w-14 rounded-2xl object-cover" />
              <div className="min-w-0">
                <h3 className="font-display text-lg font-black text-white">تطبيق FORTRESS</h3>
                <p className="text-[11px] text-white/45">
                  الإصدار {artifact.versionName} · Android · {formatBytes(artifact.bytes) ?? 'الحجم غير متاح'}
                </p>
              </div>
            </div>

            {stage === 'idle' && (
              <>
                <p className="mt-4 text-xs leading-relaxed text-white/60">
                  سيتم تنزيل التطبيق وتثبيته على جهازك. بعد التثبيت هتلاقي أيقونة فورتريس على الشاشة الرئيسية.
                </p>
                <ul className="mt-3 space-y-1.5 text-[11px] text-white/45">
                  <li>✓ إشعارات فورية للفيديوهات والمكافآت</li>
                  <li>✓ تشغيل أسرع وإعلانات مكافأة</li>
                  <li>✓ نفس حسابك ورصيدك</li>
                </ul>
                <div className="mt-5 flex gap-2">
                  <button onClick={install} className="btn-luxe flex-1">
                    تثبيت
                  </button>
                  <button onClick={() => setSheet(false)} className="btn-outline flex-1">
                    إلغاء
                  </button>
                </div>
              </>
            )}

            {stage === 'installing' && (
              <div className="mt-6 flex flex-col items-center gap-3 py-4">
                <span className="fortress-mini-spin !h-9 !w-9" aria-hidden />
                <p className="text-sm font-semibold text-gold-200">جارٍ تجهيز التثبيت…</p>
                <p className="text-[11px] text-white/40">اتبع نافذة التثبيت التي ستظهر على جهازك.</p>
              </div>
            )}

            {stage === 'downloaded' && (
              <>
                <p className="mt-4 text-sm font-semibold text-jade-300">✓ بدأ تنزيل الملف</p>
                <p className="mt-1.5 text-xs leading-relaxed text-white/55">
                  لو ظهرت نافذة «تثبيت» اضغط تثبيت. لو الملف نزل في التنزيلات، افتحه واضغط «تثبيت» — كده التطبيق هيتثبت على جهازك.
                </p>
                <div className="mt-5 flex gap-2">
                  <a href={APK_URL} download className="btn-luxe flex-1">
                    تنزيل مرة أخرى
                  </a>
                  <button onClick={() => setSheet(false)} className="btn-outline flex-1">
                    تم
                  </button>
                </div>
              </>
            )}
          </div>
        </div>,
        document.body
      )}
    </div>
  );
}
