'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useState } from 'react';
import { api, money } from '@/lib/client';
import type { Lang } from '@/lib/i18n';

type Props = {
  lang: Lang;
  account: { username: string; status: string } | null;
  wallet: { balance: number; locked: number; currency: string } | null;
  agent: { code: string; name: string } | null;
  mode: 'LIVE' | 'SANDBOX';
  children: React.ReactNode;
};

const T = {
  ar: {
    club: 'كازينو',
    games: 'الألعاب',
    wallet: 'المحفظة',
    deposit: 'إيداع',
    withdraw: 'سحب',
    account: 'حسابي',
    agent: 'الوكلاء',
    tournaments: 'البطولات',
    signIn: 'دخول',
    signOut: 'خروج',
    register: 'حساب جديد',
    sandbox: 'وضع تجريبي — أرصدة اختبار',
    live: 'وضع مباشر',
    balance: 'الرصيد',
    locked: 'محتجز'
  },
  en: {
    club: 'CLUB',
    games: 'Games',
    wallet: 'Wallet',
    deposit: 'Deposit',
    withdraw: 'Withdraw',
    account: 'Account',
    agent: 'Agents',
    tournaments: 'Tournaments',
    signIn: 'Sign in',
    signOut: 'Sign out',
    register: 'Create account',
    sandbox: 'Sandbox mode — test credits',
    live: 'Live mode',
    balance: 'Balance',
    locked: 'on hold'
  }
};

export function ClubShell({ lang, account, wallet, agent, mode, children }: Props) {
  const t = T[lang];
  const path = usePathname() || '';
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  const bare = /^\/club\/(login|register)\/?$/.test(path) || /^\/club\/agent\/login\/?$/.test(path);

  const nav = [
    { href: '/club', label: t.games },
    { href: '/club/wallet', label: t.wallet },
    { href: '/club/deposit', label: t.deposit },
    { href: '/club/withdraw', label: t.withdraw },
    { href: '/club/tournaments', label: t.tournaments },
    { href: '/club/account', label: t.account }
    // The public agent entry stays out until the marketing agent is built: it
    // pointed at the cash-agent login, which is not a visitor's door.
  ];

  async function signOut() {
    setBusy(true);
    try {
      await api('/api/club/auth/logout', { method: 'POST' });
      router.push('/club/login');
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  function toggleLang() {
    const next = lang === 'ar' ? 'en' : 'ar';
    document.cookie = `fortress_lang=${next}; path=/; max-age=31536000; samesite=lax`;
    router.refresh();
  }

  if (bare) {
    return (
      <>
        {children}
        <div style={{ textAlign: 'center', paddingBottom: 30 }}>
          <button type="button" className="club-ghost-btn" onClick={toggleLang}>
            {lang === 'ar' ? 'English' : 'العربية'}
          </button>
        </div>
      </>
    );
  }

  return (
    <>
      <header className="club-header">
        <Link href="/club" className="club-brand">
          <span className="club-brand-mark">♛</span>
          <span>
            FORTRESS
            <small>{t.club}</small>
          </span>
        </Link>

        <nav className="club-nav" aria-label={t.games}>
          {nav.map((n) => (
            <Link key={n.href} href={n.href} data-active={path === n.href || (n.href !== '/club' && path.startsWith(n.href))}>
              {n.label}
            </Link>
          ))}
        </nav>

        {wallet && (
          <div className="club-balance" title={mode === 'SANDBOX' ? t.sandbox : t.live}>
            <span style={{ opacity: 0.65, fontSize: 11 }}>{t.balance}</span>
            <b>{money(wallet.balance, wallet.currency, lang === 'ar' ? 'ar-EG' : 'en-US')}</b>
            {wallet.locked > 0 && (
              <span style={{ fontSize: 10.5, color: '#ffd97a' }}>
                +{money(wallet.locked, wallet.currency, lang === 'ar' ? 'ar-EG' : 'en-US')} {t.locked}
              </span>
            )}
          </div>
        )}

        <button type="button" className="club-ghost-btn" onClick={toggleLang} aria-label="Language">
          {lang === 'ar' ? 'EN' : 'ع'}
        </button>

        {account ? (
          <button type="button" className="club-ghost-btn" onClick={signOut} disabled={busy}>
            {t.signOut}
          </button>
        ) : agent ? (
          <Link href="/club/agent" className="club-ghost-btn">
            {agent.name}
          </Link>
        ) : (
          <>
            <Link href="/club/login" className="club-ghost-btn">
              {t.signIn}
            </Link>
            <Link href="/club/register" className="club-btn club-btn-gold" style={{ padding: '8px 14px' }}>
              {t.register}
            </Link>
          </>
        )}
      </header>

      {mode === 'SANDBOX' && (
        <div
          style={{
            background: 'rgba(255,193,7,0.1)',
            borderBlockEnd: '1px solid rgba(255,193,7,0.25)',
            color: '#ffd97a',
            fontSize: 11.5,
            fontWeight: 600,
            textAlign: 'center',
            padding: '7px 14px'
          }}
        >
          {lang === 'ar'
            ? 'وضع تجريبي: كل الإيداعات أرصدة اختبار ولا يمكن سحبها. التشغيل الحقيقي يتطلب موافقة المالك ومراجعة قانونية مستقلة.'
            : 'Sandbox mode: every deposit is test credit and cannot be withdrawn. Real money requires owner approval and an independent legal review.'}
        </div>
      )}

      <main className="club-main">{children}</main>
    </>
  );
}
