import type { Lang } from '@/lib/i18n';

/**
 * What a visitor sees while the platform is closed. No links, no form, nothing
 * to tap: the whole page is this card.
 */
export function Lockdown({ lang }: { lang: Lang }) {
  const ar = lang === 'ar';
  return (
    <div dir={ar ? 'rtl' : 'ltr'} className="flex min-h-[100dvh] flex-col items-center justify-center gap-4 bg-[#0b1526] px-6 text-center">
      <div className="w-full max-w-sm rounded-2xl border border-white/10 bg-[#131f33] p-6">
        <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#a9d34a]">FORTRESS</p>
        <h1 className="mt-3 text-[22px] font-black leading-snug text-white">
          {ar ? 'المنصة تحت التطوير' : 'The platform is under development'}
        </h1>
        <p className="mt-2 text-[13px] leading-relaxed text-white/60">
          {ar
            ? 'بنعيد بناء المنصة من الأول. بنرجع قريب إن شاء الله.'
            : 'We are rebuilding the platform. Back soon.'}
        </p>
      </div>
      <p className="text-[10px] text-white/25">{ar ? '+18 · نقاط ترفيهية بلا قيمة نقدية' : '+18 · entertainment points, no cash value'}</p>
    </div>
  );
}
