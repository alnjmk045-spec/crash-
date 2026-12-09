import Link from 'next/link';
import { cookies } from 'next/headers';
import { VIP_TIERS, vipProgress } from '@/lib/levels';
import { prisma } from '@/lib/db';
import { getCurrentUser } from '@/lib/auth';
import type { Lang } from '@/lib/i18n';
import { PageHero } from '@/components/PageHero';

export const dynamic = 'force-dynamic';

export const metadata = {
  title: 'مستويات VIP',
  description:
    'ستة مستويات VIP على FORTRESS — من 1,000 نقطة لحد 21,000 نقطة. كل مستوى بيفتح مزايا حقيقية ومضاعف نقاط أعلى.'
};

function nfmt(n: number, lang: 'ar' | 'en'): string {
  return new Intl.NumberFormat(lang === 'ar' ? 'ar-EG-u-nu-latn' : 'en-US').format(Math.trunc(n));
}

export default async function VipPage() {
  const cookieLang = cookies().get('fortress_lang')?.value;
  const lang: Lang = cookieLang === 'en' ? 'en' : 'ar';
  const isAr = lang === 'ar';

  let balance = 0;
  let signedIn = false;
  try {
    const user = await getCurrentUser();
    if (user) {
      signedIn = true;
      const row = await prisma.user.findUnique({
        where: { id: user.id },
        select: { pointsBalance: true }
      });
      balance = row?.pointsBalance ?? 0;
    }
  } catch {
    /* anonymous visitor */
  }

  const progress = vipProgress(balance);

  return (
    <div className="container-fx py-8">
      <PageHero
        kicker="FORTRESS VIP"
        title={isAr ? 'ستة مستويات. مزايا حقيقية.' : 'Six levels. Real perks.'}
        sub={
          isAr
            ? 'اجمع النقاط واطلع في السلم. كل مستوى بيفتح مزايا جديدة ويزوّد مضاعف النقاط — وآخر مستوى هو VIP 6 الأسطوري.'
            : 'Collect points and climb the ladder. Every level unlocks new perks and raises your points multiplier — the top level is Legendary VIP 6.'
        }
      >
        <div className="flex flex-wrap gap-2">
          {VIP_TIERS.map((t) => (
            <span key={t.level} className="fx-pip" style={{ borderColor: `${t.color}88`, color: t.color }}>
              <span aria-hidden="true">{t.icon}</span> VIP {t.level}
            </span>
          ))}
        </div>
      </PageHero>

      {signedIn && (
        <section className="panel-gold fx-rise mx-auto mt-8 max-w-3xl p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="muted text-xs">{isAr ? 'رصيدك الحالي' : 'Your balance'}</p>
              <p className="gold-text text-2xl font-black">{nfmt(balance, lang)}</p>
            </div>
            <div className="text-end">
              <p className="muted text-xs">{isAr ? 'مستواك' : 'Your level'}</p>
              <p className="text-lg font-bold text-white">
                {progress.tier ? `${progress.tier.icon} ${isAr ? progress.tier.name : progress.tier.nameEn}` : isAr ? 'لسه مش VIP' : 'Not VIP yet'}
              </p>
            </div>
          </div>
          <div className="mt-4 h-2.5 w-full overflow-hidden rounded-full bg-white/10">
            <div
              className="h-full rounded-full bg-gold-sheen transition-all"
              style={{ width: `${progress.percent}%` }}
            />
          </div>
          <p className="muted mt-2 text-xs">
            {progress.isMax
              ? isAr
                ? 'وصلت لأعلى مستوى — VIP 6 🔥'
                : 'You reached the top — VIP 6 🔥'
              : isAr
                ? `فاضل ${nfmt(progress.remaining, lang)} نقطة لمستوى ${progress.nextTier?.name}`
                : `${nfmt(progress.remaining, lang)} points to ${progress.nextTier?.nameEn}`}
          </p>
        </section>
      )}

      <div className="mt-8 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {VIP_TIERS.map((tier) => {
          const reached = progress.level >= tier.level;
          const isCurrent = progress.level === tier.level;
          return (
            <article
              key={tier.level}
              className={`fx-tier fx-rise relative overflow-hidden p-5 ${isCurrent ? 'fx-tier-current' : ''} ${reached ? '' : 'fx-tier-locked'}`}
              style={{ ['--tier' as string]: tier.color, animationDelay: `${tier.level * 70}ms` }}
            >
              <span className="fx-tier-num" aria-hidden="true">{tier.level}</span>
              <div
                className="pointer-events-none absolute -end-10 -top-10 h-32 w-32 rounded-full opacity-20 blur-2xl"
                style={{ background: tier.color }}
              />
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="fx-medal">{tier.icon}</p>
                  <h2 className="mt-2 text-lg font-bold" style={{ color: tier.color }}>
                    {isAr ? tier.name : tier.nameEn}
                  </h2>
                </div>
                {reached && (
                  <span className="chip text-[10px]" style={{ background: `${tier.color}22`, color: tier.color }}>
                    {isAr ? 'مفتوح' : 'Unlocked'}
                  </span>
                )}
              </div>

              <div className="mt-4 rounded-xl bg-white/[0.04] px-3 py-2.5">
                <p className="muted text-[11px]">{isAr ? 'يبدأ من' : 'Starts at'}</p>
                <p className="text-xl font-black text-white">{nfmt(tier.threshold, lang)}</p>
                <p className="muted text-[11px]">{isAr ? 'نقطة' : 'points'}</p>
              </div>

              <p className="mt-3 text-xs font-semibold" style={{ color: tier.color }}>
                {isAr ? `مضاعف النقاط ×${tier.multiplier}` : `Points multiplier ×${tier.multiplier}`}
              </p>

              <ul className="mt-3 space-y-2">
                {tier.perks.map((perk) => (
                  <li key={perk.label} className="flex gap-2 text-xs">
                    <span className="mt-0.5 text-gold-400">✓</span>
                    <span>
                      <span className="font-semibold text-white/90">{perk.label}</span>
                      <span className="muted block text-[11px] leading-relaxed">{perk.detail}</span>
                    </span>
                  </li>
                ))}
              </ul>
            </article>
          );
        })}
      </div>

      <section className="panel mx-auto mt-8 max-w-3xl p-5">
        <h2 className="heading text-lg">{isAr ? 'إزاي تكسب نقاط؟' : 'How to earn points'}</h2>
        <ul className="muted mt-3 grid gap-2 text-sm sm:grid-cols-2">
          <li>• {isAr ? 'مشاهدة فيديو: 2 نقطة' : 'Watch a video: 2 points'}</li>
          <li>• {isAr ? 'نشر فيديو: 20 نقطة' : 'Publish a video: 20 points'}</li>
          <li>• {isAr ? 'إكمال لعبة: 10 نقاط' : 'Complete a game: 10 points'}</li>
          <li>• {isAr ? 'التحدي اليومي: 25 نقطة' : 'Daily challenge: 25 points'}</li>
          <li>• {isAr ? 'تسجيل الدخول اليومي: 5 نقاط' : 'Daily login: 5 points'}</li>
          <li>• {isAr ? 'إعجاب أو تعليق على فيديوك: 1 نقطة' : 'Like or comment on your video: 1 point'}</li>
        </ul>
      </section>

      <div className="mt-8 flex flex-wrap justify-center gap-3">
        <Link href="/wallet" className="btn btn-gold">
          {isAr ? 'المحفظة والنقاط' : 'Wallet & points'}
        </Link>
        <Link href="/premium" className="btn btn-ghost">
          {isAr ? 'باقات العضوية' : 'Membership plans'}
        </Link>
      </div>
    </div>
  );
}
