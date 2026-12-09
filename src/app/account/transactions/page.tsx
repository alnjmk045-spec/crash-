'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { api } from '@/lib/client';
import { points as fmtPoints } from '@/lib/format/money';
import { cn } from '@/lib/utils';

type Entry = {
  id: string;
  ledger: 'PLAY' | 'DEMO' | 'REWARD' | 'CASH';
  delta: number;
  balanceAfter: number;
  reason: string;
  refType: string | null;
  refId: string | null;
  note: string | null;
  createdAt: string;
};

type Payload = {
  balances: Record<'PLAY' | 'DEMO' | 'REWARD' | 'CASH', number>;
  entries: Entry[];
  note: string;
  cashEnabled: boolean;
};

const LEDGERS = [
  { key: 'ALL', ar: 'الكل', en: 'All' },
  { key: 'PLAY', ar: 'اللعب', en: 'Play' },
  { key: 'DEMO', ar: 'تجريبي', en: 'Demo' },
  { key: 'REWARD', ar: 'المكافآت', en: 'Reward' },
  { key: 'CASH', ar: 'نقدي', en: 'Cash' }
] as const;

const REASON_AR: Record<string, string> = {
  SIGNUP_BONUS: 'مكافأة التسجيل',
  DAILY_LOGIN: 'دخول يومي',
  DAILY_BONUS: 'مكافأة يومية',
  VIDEO_WATCHED: 'مشاهدة فيديو',
  VIDEO_PUBLISHED: 'نشر فيديو',
  VIDEO_LIKE_RECEIVED: 'إعجاب على فيديو',
  COMMENT_RECEIVED: 'تعليق',
  GAME_COMPLETED: 'إكمال لعبة',
  GAME_ACHIEVEMENT: 'إنجاز',
  DAILY_CHALLENGE: 'تحدي يومي',
  REFERRAL: 'إحالة',
  REFERRAL_JOIN: 'مكافأة انضمام بدعوة',
  ADMIN_ADJUSTMENT: 'تعديل إداري',
  REDEMPTION: 'استبدال',
  CASINO_BET: 'رهان كازينو',
  CASINO_WIN: 'فوز كازينو',
  CASINO_REFUND: 'استرداد',
  AD_REWARDED: 'إعلان مكافأة',
  PASSWORD_RESET: 'استعادة كلمة المرور',
  DAILY_DEMO: 'رصيد تجريبي يومي',
  SPORTS_BET: 'رهان رياضي',
  SPORTS_WIN: 'فوز رياضي',
  TRANSFER_IN: 'تحويل وارد',
  TRANSFER_OUT: 'تحويل صادر'
};

export default function TransactionsPage() {
  const [data, setData] = useState<Payload | null>(null);
  const [ledger, setLedger] = useState<string>('ALL');
  const [err, setErr] = useState<string | null>(null);
  const [lang, setLang] = useState<'ar' | 'en'>('ar');

  useEffect(() => {
    setLang((document.documentElement.lang as 'ar' | 'en') || 'ar');
    const q = ledger === 'ALL' ? '' : `?ledger=${ledger}`;
    api<Payload>(`/api/wallet${q}`)
      .then(setData)
      .catch((e) => setErr(e?.message || 'Error'));
  }, [ledger]);

  const totals = useMemo(() => {
    const out: Record<string, number> = {};
    for (const e of data?.entries ?? []) out[e.ledger] = (out[e.ledger] ?? 0) + e.delta;
    return out;
  }, [data]);

  const t = (ar: string, en: string) => (lang === 'ar' ? ar : en);

  return (
    <div className="space-y-5">
      <div>
        <Link href="/account" className="text-xs text-gold-400 hover:text-gold-200">
          ← {t('حسابي', 'Account')}
        </Link>
        <h1 className="mt-1 heading">{t('سجل المعاملات', 'Transaction history')}</h1>
        <p className="muted mt-1 text-sm">
          {t(
            'كل حركة مالية في أرصدتك الأربعة، مستقلة ومسجّلة على الخادم.',
            'Every movement across your four balances, kept separate and recorded server-side.'
          )}
        </p>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {(['PLAY', 'DEMO', 'REWARD', 'CASH'] as const).map((k) => (
          <div key={k} className="rounded-2xl border border-white/10 bg-white/[0.02] p-4">
            <p className="text-[10px] uppercase tracking-widest text-white/40">
              {t(
                { PLAY: 'اللعب', DEMO: 'تجريبي', REWARD: 'المكافآت', CASH: 'نقدي' }[k],
                { PLAY: 'Play', DEMO: 'Demo', REWARD: 'Reward', CASH: 'Cash' }[k]
              )}
            </p>
            <p className="mt-1 text-lg font-black text-gold-300">{data ? fmtPoints(data.balances[k], lang) : '—'}</p>
            <p className={cn('mt-0.5 text-[10px]', (totals[k] ?? 0) >= 0 ? 'text-jade-400' : 'text-ruby-400')}>
              {(totals[k] ?? 0) >= 0 ? '+' : ''}
              {fmtPoints(totals[k] ?? 0, lang)} {t('في هذه الصفحة', 'on this page')}
            </p>
          </div>
        ))}
      </div>

      <div className="flex flex-wrap gap-2">
        {LEDGERS.map((l) => (
          <button
            key={l.key}
            onClick={() => setLedger(l.key)}
            className={cn(
              'rounded-full border px-4 py-1.5 text-xs font-bold transition',
              ledger === l.key
                ? 'border-gold-500/60 bg-gold-500/15 text-gold-200'
                : 'border-white/10 bg-white/[0.03] text-white/55 hover:text-white'
            )}
          >
            {lang === 'ar' ? l.ar : l.en}
          </button>
        ))}
      </div>

      {err && <p className="text-sm text-ruby-300">{err}</p>}

      <div className="overflow-hidden rounded-2xl border border-white/10">
        {!data ? (
          <p className="p-6 text-sm text-white/40">…</p>
        ) : data.entries.length === 0 ? (
          <p className="p-6 text-center text-sm text-white/45">{t('لا توجد معاملات بعد.', 'No transactions yet.')}</p>
        ) : (
          <ul className="divide-y divide-white/[0.06]">
            {data.entries.map((e) => (
              <li key={`${e.ledger}-${e.id}`} className="flex items-center gap-3 px-4 py-3">
                <span
                  className={cn(
                    'grid h-9 w-9 shrink-0 place-items-center rounded-xl text-xs font-black',
                    e.ledger === 'PLAY'
                      ? 'bg-gold-500/12 text-gold-300'
                      : e.ledger === 'DEMO'
                        ? 'bg-neon-cyan/12 text-neon-cyan'
                        : e.ledger === 'REWARD'
                          ? 'bg-jade-500/12 text-jade-300'
                          : 'bg-white/10 text-white/60'
                  )}
                >
                  {e.ledger[0]}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold text-white/85">
                    {lang === 'ar' ? REASON_AR[e.reason] ?? e.reason : e.reason}
                  </p>
                  <p className="truncate text-[11px] text-white/35">
                    {new Date(e.createdAt).toLocaleString(lang === 'ar' ? 'ar-EG-u-nu-latn' : 'en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })}
                    {e.note ? ` · ${e.note}` : ''}
                  </p>
                </div>
                <div className="text-end">
                  <p className={cn('text-sm font-black', e.delta >= 0 ? 'text-jade-400' : 'text-ruby-400')}>
                    {e.delta >= 0 ? '+' : ''}
                    {fmtPoints(e.delta, lang)}
                  </p>
                  <p className="text-[10px] text-white/30">{fmtPoints(e.balanceAfter, lang)}</p>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>

      {data && lang === 'ar' && (
        <p className="text-center text-[11px] text-white/30">{data.note}</p>
      )}
    </div>
  );
}
