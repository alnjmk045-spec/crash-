'use client';

export default function Error({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <main className="container-fx flex min-h-[60vh] flex-col items-center justify-center text-center">
      <h1 className="heading text-3xl">حدث خطأ غير متوقع</h1>
      <p className="muted mt-3 max-w-md text-sm">
        تعذّر تحميل هذا القسم. يمكنك المحاولة مرة أخرى أو العودة إلى الصفحة الرئيسية.
      </p>
      <div className="mt-6 flex gap-3">
        <button onClick={reset} className="btn btn-gold">إعادة المحاولة</button>
        <a href="/" className="btn btn-ghost">الرئيسية</a>
      </div>
    </main>
  );
}
