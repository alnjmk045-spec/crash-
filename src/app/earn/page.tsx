import Link from 'next/link';
import { headers } from 'next/headers';
import type { Metadata } from 'next';
import { getSettings } from '@/lib/settings';
import { parseTiers } from '@/lib/wheel';
import { isHiddenPath } from '@/lib/feature-flags';
import { resolveVariant } from '@/lib/app-variant';

export const metadata: Metadata = {
  title: 'اكسب — فورتريس',
  description: 'كل طرق كسب النقاط والمكافآت في فورتريس في مكان واحد: مهام، تحديات، ألعاب، فيديو، مسابقات، واستطلاعات.'
};

type Item = { href: string; title: string; note: string; icon: string };

const GROUPS: { title: string; items: Item[] }[] = [
  {
    title: 'اكسب نقاط',
    items: [
      { href: '/tasks', title: 'المهام اليومية', note: 'مهام بتتجدد كل يوم', icon: 'M9 11l3 3 6-6M4 4h16v16H4z' },
      { href: '/rewards', title: 'التحديات والمكافآت', note: 'تحدي اليوم والمكافآت', icon: 'M12 3l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.4 6.8 19.1l1-5.8L3.5 9.2l5.9-.9L12 3Z' },
      { href: '/shorts', title: 'فيديو', note: 'شاهد واكسب نقاط', icon: 'M6 4h12v16H6zM10 8v8l6-4z' },
      { href: '/invite', title: 'ادعُ أصدقاءك', note: 'نقاط عن كل صديق ينضم', icon: 'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 7a4 4 0 1 0 0 8 4 4 0 0 0 0-8Z' }
    ]
  },
  {
    title: 'العب وتابع',
    items: [
      { href: '/games', title: 'الألعاب', note: 'ألعاب بنقاط', icon: 'M6 12h4m-2-2v4m8-2h.01M18 12h.01M7 7h10a4 4 0 0 1 4 4v3a4 4 0 0 1-7 2H10a4 4 0 0 1-7-2v-3a4 4 0 0 1 4-4Z' },
      { href: '/casino', title: 'الكازينو', note: 'نقاط ترفيهية للعب فقط', icon: 'M12 3 4 7v5c0 5 3.4 8.4 8 9 4.6-.6 8-4 8-9V7l-8-4Z' },
      { href: '/contest', title: 'المسابقات', note: 'مسابقة بجايزة ووقت محدد', icon: 'M8 21h8m-4-4v4M6 3h12v5a6 6 0 0 1-12 0V3Z' },
      { href: '/polls', title: 'الاستطلاعات', note: 'رأيك في المنصة', icon: 'M4 20V10m5 10V4m5 16v-7m5 7V8' }
    ]
  },
  {
    title: 'مكافآت وشراكات',
    items: [
      { href: '/offers', title: 'العروض', note: 'عروض الشركاء', icon: 'M20.59 13.41 12 22 2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82ZM7 7h.01' },
      { href: '/coupons', title: 'الكوبونات', note: 'أكواد خصم من الشركاء', icon: 'M3 8h18v8H3zM3 12h18' },
      { href: '/vip', title: 'مستويات VIP', note: 'مضاعف نقاط أعلى كل مستوى', icon: 'M12 3l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.4 6.8 19.1l1-5.8L3.5 9.2l5.9-.9L12 3Z' },
      { href: '/store', title: 'متجر الخدمات', note: 'خدمات رقمية من المنصة', icon: 'M6 7h12l1 13H5L6 7Zm3 0a3 3 0 0 1 6 0' }
    ]
  }
];

export default async function EarnPage() {
  // The wheel only exists once the owner has set the prizes, and never in the
  // store build: a chance screen has no place in a store submission.
  const [settings, h] = await Promise.all([getSettings(), headers()]);
  const showWheel =
    settings.wheelEnabled && parseTiers(settings.wheelTiers).length > 0 && resolveVariant(h) !== 'play';

  return (
    <div className="fx-page-flat mx-auto max-w-3xl space-y-7 py-6">
      <header className="fx-page-hero fx-rise">
        <img className="ph-art" src="/3d/obj-coins.webp" alt="" width={360} height={360} decoding="async" />
        <div className="relative z-10 min-w-0">
          <p className="eyebrow">اكسب</p>
          <h1 className="display-lg mt-2 !text-2xl">اكسب نقاط ومكافآت</h1>
          <p className="lede mt-2">كل الطرق في مكان واحد: مهام وتحديات وألعاب وفيديو ومسابقات. النقاط بتتحول لجنيهات من المحفظة.</p>
        </div>
      </header>

      {showWheel && (
        <Link
          href="/wheel"
          className="luxe-flat flex items-center gap-3 border-gold-500/30 p-4 transition hover:border-gold-500/60"
        >
          <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-gold-500/15 text-lg text-gold-300">◎</span>
          <span className="min-w-0">
            <span className="block text-sm font-bold text-white">عجلة اليوم</span>
            <span className="mt-0.5 block text-[11px] leading-relaxed text-white/50">
              الجوايز بتتضاف لرصيد المكافآت، وتتصرف في المتجر، مش فلوس.
            </span>
          </span>
          <span className="ms-auto shrink-0 text-white/30">←</span>
        </Link>
      )}

      {GROUPS.map((g) => (
        <section key={g.title} className="space-y-3">
          <h2 className="text-sm font-bold text-white/70">{g.title}</h2>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {g.items.filter((it) => !isHiddenPath(it.href)).map((it) => (
              <Link key={it.href} href={it.href} className="luxe-flat flex flex-col gap-2 p-4 transition hover:border-gold-500/40">
                <span className="grid h-9 w-9 place-items-center rounded-xl bg-gold-500/15 text-gold-300">
                  <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d={it.icon} />
                  </svg>
                </span>
                <span className="text-xs font-bold text-white">{it.title}</span>
                <span className="text-[11px] leading-relaxed text-white/50">{it.note}</span>
              </Link>
            ))}
          </div>
        </section>
      ))}

      <div className="panel p-5 text-center">
        <p className="text-xs text-white/60">عايز تكسب أسرع؟ الباقات المدفوعة بتديك مضاعف نقاط لحد ×2 ومميزات إضافية.</p>
        <Link href="/premium" className="btn-outline mt-3 inline-block h-9 px-4 text-xs">شوف الباقات</Link>
      </div>
    </div>
  );
}
