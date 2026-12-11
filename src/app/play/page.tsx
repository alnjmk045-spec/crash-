import Link from 'next/link';
import { cookies } from 'next/headers';
import { headers } from 'next/headers';
import { getCurrentUser } from '@/lib/auth';
import { resolveVariant } from '@/lib/app-variant';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'العب' };

/**
 * The Play hub: the three places a member can play, behind one door.
 *
 * They used to be three unrelated URLs, two of which appeared in no navigation
 * at all. Nothing here invents a balance or a sign-in: each card says what is
 * behind it and links to the surface that owns the account for it.
 */
export default async function PlayPage() {
  const me = await getCurrentUser().catch(() => null);
  // The Play build has no casino and no club: its gate refuses both routes, so
  // a door to them here would be a link straight into a 404.
  const play = resolveVariant(headers()) === 'play';
  const lang = cookies().get('fortress_lang')?.value === 'en' ? 'en' : 'ar';
  const L = (a: string, e: string) => (lang === 'ar' ? a : e);

  const doors = [
    {
      href: '/games',
      title: L('ألعاب المهارة', 'Skill games'),
      body: L('ألعاب تنافسية بنتيجة بتتحسب، والنقاط بتتحول للمحفظة.', 'Head-to-head games with a score that settles, points to the wallet.'),
      cta: L('افتح الألعاب', 'Open games')
    },
    ...(play
      ? []
      : [
    {
      href: '/casino',
      title: L('الكازينو', 'Casino'),
      body: L('نقاط ترفيهية بس، مفيش فلوس حقيقية ومفيش سحب منها.', 'Entertainment points only, no real money and no cash-out.'),
      cta: L('افتح الكازينو', 'Open casino')
    },
    {
      href: '/club',
      title: L('النادي', 'Club'),
      body: L('مساحة النادي بحسابها وطاولاتها.', 'The club space, with its own account and tables.'),
      cta: L('افتح النادي', 'Open club')
    }
        ])
  ];

  return (
    <div className="mx-auto max-w-3xl space-y-4 pb-24">
      <header>
        <h1 className="heading mt-1 text-2xl">{L('العب', 'Play')}</h1>
        <p className="muted mt-1 text-sm">
          {L('كل أماكن اللعب في مكان واحد.', 'Every place you can play, in one place.')}
          {me ? '' : ` ${L('سجّل دخولك الأول عشان نتايجك تتحفظ.', 'Sign in first so your results are saved.')}`}
        </p>
      </header>

      {doors.length === 1 ? (
        // One door is the whole page in this build, so it is laid out as the
        // page rather than as a single card stranded in empty space.
        <div className="space-y-4">
          <Link href={doors[0].href} className="panel-gold block overflow-hidden p-6 transition hover:border-gold-500/60">
            <span className="grid h-14 w-14 place-items-center rounded-2xl bg-gold-500/15 text-3xl">🎮</span>
            <p className="mt-4 font-display text-xl font-black text-white">{doors[0].title}</p>
            <p className="mt-2 text-sm leading-relaxed text-white/60">{doors[0].body}</p>
            <span className="btn-gold mt-5 inline-block px-4 py-2 text-sm font-bold">{doors[0].cta}</span>
          </Link>

          <div className="grid grid-cols-3 gap-2">
            {[
              [L('العب', 'Play'), L('جولة واحدة', 'One round')],
              [L('الخادم يتحقق', 'Server checks'), L('من نتيجة اللعب', 'from the input log')],
              [L('النقاط للمحفظة', 'Points land'), L('بعد التحقق', 'after it is verified')]
            ].map(([top, bottom]) => (
              <div key={top} className="panel p-3 text-center">
                <p className="text-[11px] font-bold text-white/80">{top}</p>
                <p className="mt-1 text-[10px] text-white/40">{bottom}</p>
              </div>
            ))}
          </div>

          <p className="mx-auto max-w-sm text-center text-[11px] leading-relaxed text-white/70">
            {L('الإصدار ده فيه ألعاب المهارة بس. النقاط مكافآت ترفيهية بلا قيمة نقدية.', 'This build carries the skill games only. Points are entertainment rewards with no cash value.')}
          </p>
        </div>
      ) : (
        <div className="grid gap-3 sm:grid-cols-3">
          {doors.map((d) => (
            <Link key={d.href} href={d.href} className="panel block p-4 transition hover:border-gold-500/40">
              <p className="text-base font-bold">{d.title}</p>
              <p className="muted mt-1 text-xs leading-relaxed">{d.body}</p>
              <p className="mt-3 text-xs font-semibold text-gold-300">{d.cta}</p>
            </Link>
          ))}
        </div>
      )}

      {!me && (
        <p className="rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2 text-xs text-white/60">
          <Link href="/login?next=/play" className="text-gold-300 underline">
            {L('تسجيل الدخول', 'Sign in')}
          </Link>{' '}
          {L('عشان تلعب وتحفظ نتايجك.', 'to play and keep your results.')}
        </p>
      )}
    </div>
  );
}
