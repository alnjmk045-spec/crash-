import type { ReactNode } from 'react';
import { PageHero } from '@/components/PageHero';
import { AccountNav } from './AccountNav';
import type { Lang } from '@/lib/account-settings';

/** Hero + section nav wrapper every /account page shares. */
export function AccountPageShell({
  lang,
  active,
  kicker,
  title,
  sub,
  children
}: {
  lang: Lang;
  active: string;
  kicker: string;
  title: string;
  sub?: string;
  children: ReactNode;
}) {
  return (
    <div className="mx-auto max-w-3xl space-y-5 py-6">
      <PageHero kicker={kicker} title={title} sub={sub} icon="⚙️" compact />
      <AccountNav lang={lang} active={active} />
      {children}
    </div>
  );
}
