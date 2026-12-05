'use client';

import { ErrorState } from '@/components/v4/ErrorState';

export default function Error({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const isEn = typeof document !== 'undefined' && document.documentElement.lang === 'en';
  return (
    <main>
      <ErrorState
        code="!"
        title={isEn ? 'Something went wrong' : 'حدث خطأ غير متوقع'}
        description={
          isEn
            ? 'This section could not be loaded. Try again, or go back to the home page.'
            : 'تعذّر تحميل هذا القسم. يمكنك المحاولة مرة أخرى أو العودة إلى الصفحة الرئيسية.'
        }
        detail={`${String(error?.message || '').slice(0, 160)}${error?.digest ? ` · ${error.digest}` : ''}`}
        action={
          <>
            <button onClick={reset} className="v4-btn v4-btn--gold">
              {isEn ? 'Try again' : 'إعادة المحاولة'}
            </button>
            <a href="/" className="v4-btn v4-btn--ghost">
              {isEn ? 'Home' : 'الرئيسية'}
            </a>
          </>
        }
      />
    </main>
  );
}
