import Link from 'next/link';
import { cookies } from 'next/headers';
import { getClubAccount } from '@/lib/club/auth';
import { CLUB_GAMES } from '@/lib/club/catalog';
import { prisma } from '@/lib/db';
import { clubMode } from '@/lib/club/compliance';
import { HubClient } from '@/components/club/HubClient';
import type { Lang } from '@/lib/i18n';

export const dynamic = 'force-dynamic';

export default async function ClubHome() {
  const lang: Lang = cookies().get('fortress_lang')?.value === 'en' ? 'en' : 'ar';
  const ar = lang === 'ar';

  let account = null;
  let recent: { slug: string; game: string; stake: number; payout: number; createdAt: Date }[] = [];
  try {
    account = await getClubAccount();
    if (account) {
      const rounds = await prisma.clubGameRound.findMany({
        where: { accountId: account.id, status: 'SETTLED' },
        orderBy: { createdAt: 'desc' },
        take: 8,
        select: { game: true, stake: true, payout: true, createdAt: true }
      });
      const slugByGame = new Map(CLUB_GAMES.map((g) => [g.game, g.slug]));
      recent = rounds.map((r) => ({
        slug: slugByGame.get(r.game) ?? 'roulette',
        game: r.game,
        stake: r.stake,
        payout: r.payout,
        createdAt: r.createdAt
      }));
    }
  } catch {
    account = null;
  }

  // Availability comes from the admin kill switch, never hard-coded.
  let disabled = new Set<string>();
  try {
    const settings = await prisma.clubGameSetting.findMany({ where: { enabled: false }, select: { slug: true } });
    disabled = new Set(settings.map((s) => s.slug));
  } catch {
    disabled = new Set();
  }

  const games = CLUB_GAMES.map((g) => ({
    slug: g.slug,
    game: g.game,
    category: g.category,
    title: ar ? g.titleAr : g.titleEn,
    tagline: ar ? g.taglineAr : g.taglineEn,
    icon: g.icon,
    rtp: g.rtp,
    enabled: !disabled.has(g.slug)
  }));

  const featured = games.find((g) => g.slug === 'crash') ?? games[0];

  return (
    <>
      <section className="club-hero">
        <span className="club-kicker">
          <span aria-hidden>◆</span> {ar ? 'مساحة كازينو مستقلة' : 'A separate casino space'}
        </span>
        <h1>
          {ar ? (
            <>
              مرحبًا بك في <em>FORTRESS CLUB</em>
            </>
          ) : (
            <>
              Welcome to <em>FORTRESS CLUB</em>
            </>
          )}
        </h1>
        <p>
          {ar
            ? 'حساب منفصل، محفظة منفصلة، ورابط منفصل. كل لعبة هنا من تطوير FORTRESS ومحركها يعمل على الخادم بنظام عشوائية قابل للتحقق. لا نعرض أي مزوّد خارجي قبل التعاقد، ولا نعرض لعبة تجريبية كأنها حقيقية.'
            : 'A separate account, a separate wallet and a separate link. Every game here is built by FORTRESS and settled on the server with a verifiable random engine. No third-party provider is shown before a contract exists, and no demo game is ever presented as real.'}
        </p>
        <div className="club-hero-actions">
          {account ? (
            <>
              <Link href={`/club/play/${featured.slug}`} className="club-btn club-btn-gold">
                {ar ? 'ابدأ اللعب' : 'Start playing'}
              </Link>
              <Link href="/club/deposit" className="club-btn club-btn-line">
                {ar ? 'إيداع في المحفظة' : 'Deposit to wallet'}
              </Link>
            </>
          ) : (
            <>
              <Link href="/club/register" className="club-btn club-btn-gold">
                {ar ? 'افتح حساب الكازينو' : 'Open a Club account'}
              </Link>
              <Link href="/club/login" className="club-btn club-btn-line">
                {ar ? 'تسجيل الدخول' : 'Sign in'}
              </Link>
            </>
          )}
          <Link href="/club/agent" className="club-btn club-btn-ghost">
            {ar ? 'دخول الوكلاء' : 'Agent sign-in'}
          </Link>
        </div>
        <p style={{ marginBlockStart: 18, fontSize: 11.5, color: 'var(--c-faint)' }}>
          {clubMode() === 'LIVE'
            ? ar
              ? 'الوضع المباشر مفعّل — السحب متاح بعد التحقق من الهوية.'
              : 'Live mode is on — withdrawals unlock after identity verification.'
            : ar
              ? 'الوضع الحالي: تجريبي. الإيداعات أرصدة اختبار والسحب معطّل حتى موافقة المالك.'
              : 'Current mode: sandbox. Deposits are test credits and withdrawals stay off until owner approval.'}
        </p>
      </section>

      <HubClient
        lang={lang}
        games={games}
        recent={recent.map((r) => ({ ...r, createdAt: r.createdAt.toISOString() }))}
        signedIn={Boolean(account)}
      />
    </>
  );
}
