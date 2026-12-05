'use client';

/**
 * FORTRESS V4 — last-resort error boundary.
 *
 * Renders when the root layout itself fails, so it must bring its own
 * html/body. Inline styles only: the global stylesheet may not have loaded.
 */
export default function GlobalError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <html lang="ar" dir="rtl">
      <body
        style={{
          margin: 0,
          minHeight: '100vh',
          display: 'grid',
          placeItems: 'center',
          background:
            'radial-gradient(120% 80% at 50% -20%, rgba(212,175,55,0.14), transparent 60%), #05050a',
          color: '#f6f4ee',
          fontFamily: '"Segoe UI", Tahoma, system-ui, sans-serif',
          padding: '2rem'
        }}
      >
        <div style={{ maxWidth: 520, textAlign: 'center' }}>
          <div
            style={{
              width: 76,
              height: 76,
              margin: '0 auto 1.5rem',
              display: 'grid',
              placeItems: 'center',
              borderRadius: 26,
              border: '1px solid rgba(212,175,55,0.35)',
              background: 'rgba(212,175,55,0.08)',
              color: '#f0d98b',
              fontSize: 30
            }}
            aria-hidden="true"
          >
            ♛
          </div>
          <h1 style={{ fontSize: 26, margin: '0 0 0.6rem', fontWeight: 800 }}>تعذّر تحميل المنصة</h1>
          <p style={{ color: 'rgba(246,244,238,0.55)', fontSize: 14, lineHeight: 1.7, margin: 0 }}>
            حدث خطأ في تحميل الصفحة الأساسية. أعد المحاولة، وإن تكرر الخطأ فالمشكلة مؤقتة من جهتنا.
          </p>
          <p style={{ color: 'rgba(246,244,238,0.3)', fontSize: 11, marginTop: 12, direction: 'ltr' }}>
            {String(error?.message || '').slice(0, 160)}
            {error?.digest ? ` · ${error.digest}` : ''}
          </p>
          <button
            onClick={reset}
            style={{
              marginTop: 22,
              padding: '0.75rem 1.5rem',
              borderRadius: 14,
              border: '1px solid rgba(249,237,184,0.5)',
              background: 'linear-gradient(135deg, #fff8dd, #e3c163 40%, #d4af37)',
              color: '#0a0a0c',
              fontWeight: 800,
              fontSize: 14,
              cursor: 'pointer'
            }}
          >
            إعادة المحاولة
          </button>
        </div>
      </body>
    </html>
  );
}
