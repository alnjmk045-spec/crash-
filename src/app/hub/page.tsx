import Link from 'next/link';
import { cookies } from 'next/headers';
import { getSettings } from '@/lib/settings';
import { SPORTS_ENABLED } from '@/lib/feature-flags';
import { getCurrentUser } from '@/lib/auth';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'FORTRESS | Explore' };

type Lang = 'ar' | 'en';

const copy = {
  ar: {
    eyebrow: 'مركز FORTRESS',
    title: 'كل تجربتك في مكان واحد',
    sub: 'اكتشف الألعاب والمحتوى والمجتمع والدعم من بوابة واحدة واضحة وسريعة.',
    explore: 'استكشف الأقسام',
    featured: 'الأقسام الرئيسية',
    more: 'المزيد من FORTRESS',
    open: 'افتح القسم',
    soon: 'غير متاح حاليًا',
    sports: 'الرياضة',
    sportsSub: 'المباريات والبطولات والنتائج الرياضية. يتطلب تفعيل مصدر بيانات موثوق قبل عرض المباريات المباشرة.',
    casino: 'الكازينو',
    casinoSub: 'ادخل إلى ألعاب النقاط الترفيهية والألعاب الأصلية المتاحة على المنصة.',
    games: 'الألعاب',
    gamesSub: 'اكتشف مكتبة الألعاب والتحديات والأنشطة التفاعلية.',
    videos: 'الفيديوهات',
    videosSub: 'شاهد المقاطع واكتشف المحتوى الرائج من صناع المحتوى.',
    rewards: 'المكافآت والعروض',
    rewardsSub: 'تابع العروض والعضوية وبرامج المكافآت المتاحة.',
    community: 'المجتمع',
    communitySub: 'تواصل واكتشف المساحات الاجتماعية المتاحة داخل FORTRESS.',
    support: 'المساعدة والدعم',
    supportSub: 'الوصول إلى مركز المساعدة وطرق التواصل مع فريق الدعم.',
    account: 'حسابك',
    accountSub: 'إدارة ملفك الشخصي وإعدادات الحساب.',
    live: 'تجربة ترفيهية',
    demo: 'ألعاب النقاط الترفيهية فقط',
    safe: 'تظهر الأقسام المتاحة فقط. لا توجد هنا بيانات مباريات مباشرة أو احتمالات غير متصلة بمصدر نتائج موثوق.'
  },
  en: {
    eyebrow: 'FORTRESS HUB',
    title: 'Your experience, all in one place',
    sub: 'Explore games, content, community and support from one clear, fast destination.',
    explore: 'Explore sections',
    featured: 'Main sections',
    more: 'More from FORTRESS',
    open: 'Open section',
    soon: 'Currently unavailable',
    sports: 'Sports',
    sportsSub: 'Matches, tournaments and sports results. A trusted data feed is required before live fixtures can be shown.',
    casino: 'Casino',
    casinoSub: 'Explore entertainment-points games and original experiences available on the platform.',
    games: 'Games',
    gamesSub: 'Discover the game library, challenges and interactive activities.',
    videos: 'Videos',
    videosSub: 'Watch clips and discover trending creator content.',
    rewards: 'Rewards & offers',
    rewardsSub: 'Explore available offers, membership and rewards programs.',
    community: 'Community',
    communitySub: 'Connect and discover the social spaces available inside FORTRESS.',
    support: 'Help & support',
    supportSub: 'Find help resources and ways to contact the support team.',
    account: 'Your account',
    accountSub: 'Manage your profile and account settings.',
    live: 'Entertainment',
    demo: 'Entertainment-points games only',
    safe: 'Only available sections are shown. No live fixtures or odds are displayed without a trusted results feed.'
  }
} as const;

export default async function FortressHubPage() {
  const lang: Lang = cookies().get('fortress_lang')?.value === 'en' ? 'en' : 'ar';
  const t = copy[lang];
  const [settings, me] = await Promise.all([
    getSettings().catch(() => null),
    getCurrentUser().catch(() => null)
  ]);
  const casinoOn = Boolean(settings?.casinoEnabled);
  const cards = [
    ...(SPORTS_ENABLED ? [{ href: '/sports', title: t.sports, sub: t.sportsSub, mark: '01', tag: t.live, tone: 'sports' }] : []),
    ...(casinoOn ? [{ href: '/casino', title: t.casino, sub: t.casinoSub, mark: '02', tag: t.demo, tone: 'casino' }] : []),
    { href: '/games', title: t.games, sub: t.gamesSub, mark: '03', tag: t.live, tone: 'games' },
    { href: '/shorts', title: t.videos, sub: t.videosSub, mark: '04', tag: t.live, tone: 'videos' }
  ];
  const secondary = [
    { href: '/offers', title: t.rewards, sub: t.rewardsSub },
    { href: '/community', title: t.community, sub: t.communitySub },
    { href: '/support', title: t.support, sub: t.supportSub },
    { href: me ? `/u/${me.username}` : '/login', title: t.account, sub: t.accountSub }
  ];

  return (
    <main dir={lang === 'ar' ? 'rtl' : 'ltr'} className="mx-auto w-full max-w-7xl space-y-9 px-3 pb-12 sm:px-6">
      <section className="relative isolate overflow-hidden rounded-[28px] border border-gold-500/25 bg-[radial-gradient(ellipse_at_80%_0%,rgba(194,151,55,.18),transparent_42%),linear-gradient(135deg,#17130b,#090909_60%,#111)] px-5 py-9 sm:px-9 sm:py-12">
        <div className="pointer-events-none absolute -end-20 -bottom-32 h-72 w-72 rounded-full bg-gold-500/10 blur-3xl" />
        <div className="relative max-w-3xl">
          <p className="text-[11px] font-black tracking-[.24em] text-gold-300">{t.eyebrow}</p>
          <h1 className="mt-3 text-3xl font-black leading-tight text-white sm:text-5xl">{t.title}</h1>
          <p className="mt-4 max-w-2xl text-sm leading-7 text-white/60 sm:text-base">{t.sub}</p>
          <a href="#sections" className="mt-7 inline-flex rounded-xl border border-gold-400/40 bg-gold-400 px-5 py-3 text-sm font-black text-black transition hover:bg-gold-300">{t.explore}</a>
        </div>
      </section>

      <section id="sections" className="space-y-4">
        <div className="flex items-end justify-between gap-3">
          <div>
            <p className="text-[10px] font-bold tracking-[.2em] text-gold-400">FORTRESS / 01</p>
            <h2 className="mt-1 text-xl font-black text-white sm:text-2xl">{t.featured}</h2>
          </div>
          <span className="text-[10px] text-white/35">BLACK / GOLD</span>
        </div>
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {cards.map((card) => (
            <Link key={card.href} href={card.href} className="group relative flex min-h-56 flex-col overflow-hidden rounded-2xl border border-white/10 bg-[#101012] p-5 transition duration-200 hover:-translate-y-1 hover:border-gold-400/45 hover:bg-[#15130e]">
              <div className="pointer-events-none absolute -end-10 -top-12 h-36 w-36 rounded-full bg-gold-400/[.07] blur-2xl transition group-hover:bg-gold-400/[.14]" />
              <div className="relative flex items-center justify-between">
                <span className="text-[10px] font-black tracking-[.2em] text-gold-400">{card.mark}</span>
                <span className="rounded-full border border-white/10 px-2.5 py-1 text-[9px] font-bold text-white/45">{card.tag}</span>
              </div>
              <div className="relative mt-auto pt-9">
                <h3 className="text-xl font-black text-white">{card.title}</h3>
                <p className="mt-2 min-h-[3.5rem] text-xs leading-6 text-white/50">{card.sub}</p>
                <span className="mt-4 inline-flex items-center gap-2 text-xs font-black text-gold-300">{t.open}<span aria-hidden="true">{lang === 'ar' ? '←' : '→'}</span></span>
              </div>
            </Link>
          ))}
        </div>
      </section>

      <section className="space-y-4">
        <div>
          <p className="text-[10px] font-bold tracking-[.2em] text-gold-400">FORTRESS / 02</p>
          <h2 className="mt-1 text-xl font-black text-white sm:text-2xl">{t.more}</h2>
        </div>
        <div className="grid gap-3 md:grid-cols-2">
          {secondary.map((item, index) => (
            <Link key={item.href} href={item.href} className="group flex items-center gap-4 rounded-2xl border border-white/10 bg-white/[.025] p-4 transition hover:border-gold-400/35 hover:bg-white/[.045]">
              <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl border border-gold-500/20 bg-gold-500/[.07] text-xs font-black text-gold-300">{String(index + 5).padStart(2, '0')}</span>
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-black text-white">{item.title}</span>
                <span className="mt-1 block text-xs leading-5 text-white/45">{item.sub}</span>
              </span>
              <span className="text-lg text-gold-400 transition group-hover:translate-x-[-3px]">{lang === 'ar' ? '‹' : '›'}</span>
            </Link>
          ))}
        </div>
      </section>

      <p className="rounded-xl border border-white/[.07] bg-white/[.02] px-4 py-3 text-center text-[11px] leading-6 text-white/35">{t.safe}</p>
    </main>
  );
}
