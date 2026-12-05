import type { Metadata } from 'next';
import { cookies } from 'next/headers';
import './club.css';
import { ClubShell } from '@/components/club/ClubShell';
import { getClubAccount } from '@/lib/club/auth';
import { getClubAgent } from '@/lib/club/agent-auth';
import { prisma } from '@/lib/db';
import { clubMode } from '@/lib/club/compliance';
import type { Lang } from '@/lib/i18n';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: { default: 'FORTRESS CLUB', template: '%s · FORTRESS CLUB' },
  description:
    'FORTRESS CLUB — a separate casino space with its own account, its own wallet and its own deposit and withdrawal flow. 18+ only.',
  robots: { index: false, follow: false }
};

export default async function ClubLayout({ children }: { children: React.ReactNode }) {
  const lang: Lang = cookies().get('fortress_lang')?.value === 'en' ? 'en' : 'ar';

  let account: { username: string; status: string } | null = null;
  let wallet: { balance: number; locked: number; currency: string } | null = null;
  let agent: { code: string; name: string } | null = null;

  try {
    const me = await getClubAccount();
    if (me) {
      account = { username: me.username, status: me.status };
      const w = await prisma.clubWallet.findUnique({ where: { accountId: me.id } });
      wallet = { balance: w?.balance ?? 0, locked: w?.locked ?? 0, currency: w?.currency ?? me.currency };
    }
    const ag = await getClubAgent();
    if (ag) agent = { code: ag.code, name: ag.name };
  } catch {
    // A missing database must not take the whole Club UI down: the shell simply
    // renders signed-out and the API layer reports the real error.
  }

  return (
    <div className="club-root" dir={lang === 'ar' ? 'rtl' : 'ltr'} lang={lang}>
      <ClubShell lang={lang} account={account} wallet={wallet} agent={agent} mode={clubMode()}>
        {children}
      </ClubShell>
    </div>
  );
}
