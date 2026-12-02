'use client';

export default function Error({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <main className="container-fx flex min-h-[60vh] flex-col items-center justify-center text-center">
      <h1 className="heading text-3xl">حدث خطأ غير متوقع</h1>
      <p className="muted mt-3 max-w-md text-sm">
        تعذّر تحميل هذا القسم. يمكنك المحاولة مرة أخرى أو العودة إلى الصفحة الرئيسية.
      </p>
      <p dir="ltr" className="mt-3 max-w-md break-words text-[11px] text-white/30">{String(error?.message || '').slice(0, 160)}{error?.digest ? ` · ${error.digest}` : ''}</p>
      <div className="mt-6 flex gap-3">
        <button onClick={reset} className="btn btn-gold">إعادة المحاولة</button>
        <a href="/" className="btn btn-ghost">الرئيسية</a>
      </div>
    </main>
  );
}
