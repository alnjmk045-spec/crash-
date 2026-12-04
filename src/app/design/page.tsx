import type { Metadata } from 'next';

export const metadata: Metadata = { title: 'Design system', robots: { index: false, follow: false } };

const SWATCHES = [
  ['ink-950', '#050505'], ['ink-850', '#101012'], ['ink-700', '#1f1f24'],
  ['gold-100', '#faedbf'], ['gold-300', '#efc95a'], ['gold-500', '#d4af37'], ['gold-700', '#8f6f1f'],
  ['ruby-500', '#e11d48'], ['jade-500', '#10b981'], ['sapphire-500', '#2563eb']
];

export default function DesignPage() {
  return (
    <main className="container-fx space-y-10 py-8">
      <section className="fx-hero fx-rise">
        <span className="eyebrow keep-tracking">FORTRESS V4</span>
        <h1 className="fx-title mt-4 text-4xl sm:text-6xl">شاهد · العب · اربح</h1>
        <p className="lede mt-3 max-w-xl">منصة واحدة للفيديو القصير والألعاب والمكافآت. تصميم أسود وذهبي بهوية التاج والدرع.</p>
        <div className="mt-6 flex flex-wrap gap-3">
          <button className="fx-btn">ابدأ الآن</button>
          <button className="fx-btn-ghost">اعرف أكثر</button>
        </div>
      </section>

      <section className="space-y-4">
        <h2 className="fx-section">الألوان</h2>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
          {SWATCHES.map(([n, c], i) => (
            <div key={n} className="fx-card fx-rise !p-3" style={{ '--i': i } as React.CSSProperties}>
              <div className="h-14 rounded-xl border border-white/10" style={{ background: c }} />
              <div className="mt-2 text-xs font-bold">{n}</div>
              <div className="text-[11px] text-white/45" dir="ltr">{c}</div>
            </div>
          ))}
        </div>
      </section>

      <section className="space-y-4">
        <h2 className="fx-section">الخطوط والحجم</h2>
        <div className="fx-card space-y-2">
          <div className="fx-title text-5xl">عنوان رئيسي ضخم</div>
          <div className="font-display text-3xl font-bold">عنوان قسم بخط كوفي</div>
          <p className="text-base">نص أساسي بخط Cairo، مريح للقراءة على الموبايل، يدعم العربية أولاً مع اللاتيني.</p>
          <p className="muted">نص ثانوي خافت للتفاصيل والتعليقات.</p>
          <div className="keep-tracking font-display text-xl tracking-[0.3em] text-gold-300">FORTRESS V3.0</div>
        </div>
      </section>

      <section className="space-y-4">
        <h2 className="fx-section">أرقام وبطاقات</h2>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {[['12,750', 'رصيد النقاط الترفيهية'], ['48', 'مستوى اللاعب'], ['1.2M', 'مشاهدات'], ['9', 'مهام اليوم']].map(([a, b], i) => (
            <div key={b} className="fx-stat fx-rise" style={{ '--i': i } as React.CSSProperties}>
              <b>{a}</b>
              <span>{b}</span>
            </div>
          ))}
        </div>
        <div className="grid gap-3 sm:grid-cols-3">
          {['شورتس', 'ألعاب', 'مكافآت'].map((t, i) => (
            <div key={t} className="fx-card fx-rise" style={{ '--i': i } as React.CSSProperties}>
              <span className="pill-tag pill-tag-gold keep-tracking">NEW</span>
              <h3 className="mt-3 text-lg font-bold">{t}</h3>
              <p className="muted mt-1">وصف قصير للبطاقة مع تأثير لمعان عند التمرير.</p>
            </div>
          ))}
        </div>
      </section>

      <section className="space-y-4">
        <h2 className="fx-section">أزرار وحقول</h2>
        <div className="fx-card flex flex-wrap items-center gap-3">
          <button className="fx-btn">زر أساسي</button>
          <button className="fx-btn-ghost">زر ثانوي</button>
          <button className="btn-danger">حذف</button>
          <input className="input max-w-xs" placeholder="اكتب هنا" />
          <span className="chip-gold">وسم</span>
        </div>
      </section>
    </main>
  );
}
