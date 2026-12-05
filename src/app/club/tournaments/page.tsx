import { cookies } from 'next/headers';
import { getClubAccount } from '@/lib/club/auth';
import { prisma } from '@/lib/db';
import { listTournaments } from '@/lib/club/tournaments';
import { TournamentsClient } from '@/components/club/TournamentsClient';
import type { Lang } from '@/lib/i18n';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Tournaments' };

export default async function ClubTournamentsPage() {
  const lang: Lang = cookies().get('fortress_lang')?.value === 'en' ? 'en' : 'ar';
  const ar = lang === 'ar';
  const account = await getClubAccount().catch(() => null);
  const [tournaments, wallet] = await Promise.all([
    listTournaments(account?.id),
    account ? prisma.clubWallet.findUnique({ where: { accountId: account.id } }) : Promise.resolve(null)
  ]);

  return (
    <>
      <div className="club-section-head">
        <h2>{ar ? 'البطولات' : 'Tournaments'}</h2>
        <span>{ar ? 'تحديات يومية وأسبوعية مجانية' : 'Free daily and weekly challenges'}</span>
      </div>
      <TournamentsClient
        lang={lang}
        currency={wallet?.currency ?? account?.currency ?? 'USD'}
        signedIn={Boolean(account)}
        initial={tournaments}
      />
    </>
  );
}
