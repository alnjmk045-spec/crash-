'use client';
import { PageHero } from '@/components/PageHero';
import { points as fmtPoints, egpValue as fmtEgpValue, egp } from '@/lib/format/money';

import { useEffect, useState } from 'react';
import { api, money, ago, ApiClientError } from '@/lib/client';
import { cn } from '@/lib/utils';
import { RewardedAdCard } from '@/components/RewardedAdCard';
import TopUpPanel from '@/components/TopUpPanel';
import { AdsterraSmartlink } from '@/components/Adsterra';
import { useIsPlayBuild } from '@/components/AppVariantProvider';
import { PLAY_POINTS_NOTE_AR, PLAY_POINTS_NOTE_EN } from '@/lib/app-variant';

type Points = {
  balance: number;
  level: { level: number; currentFloor: number; nextThreshold: number; percent: number; remaining: number };
  ledger: { id: string; amount: number; reason: string; note: string | null; balanceAfter: number; createdAt: string }[];
  achievements: { id: string; unlockedAt: string; achievement: { titleAr: string; titleEn: string; description: string; points: number } }[];
  disclaimer: string;
  disclaimerEn: string;
  egpValue: number;
  pointsPerEgp: number;
  minRedeemPoints: number;
};

type Earnings = {
  summary: {
    pendingCents: number;
    verifiedCents: number;
    approvedCents: number;
    payableCents: number;
    paidCents: number;
    lifetimeCents: number;
  };
  ledger: { id: string; amountCents: number; currency: string; status: string; reason: string; createdAt: string; campaign: { name: string } | null }[];
  payouts: { id: string; amountCents: number; currency: string; status: string; requestedAt: string }[];
  availableCents: number;
  payoutsEnabled: boolean;
  minPayoutCents: number;
  dailyWithdrawCapCents: number;
  withdrawn24hCents: number;
};

/**
 * System notes are written by the platform, so they follow the page language.
 * A note an admin typed in another language still shows as typed, because it is
 * that person's words, not ours.
 */
const NOTE_EN: Record<string, string> = {
  'رصيد تجريبي للمراجعة — مش مكتسب': 'Demo balance for review — not earned'
};

const REASON_LABEL: Record<string, { ar: string; en: string }> = {
  SIGNUP_BONUS: { ar: 'مكافأة التسجيل', en: 'Signup bonus' },
  DAILY_LOGIN: { ar: 'دخول يومي', en: 'Daily login' },
  VIDEO_PUBLISHED: { ar: 'نشر فيديو', en: 'Video published' },
  VIDEO_LIKE_RECEIVED: { ar: 'إعجاب على فيديو', en: 'Like on your video' },
  COMMENT_RECEIVED: { ar: 'تعليق على فيديو', en: 'Comment on your video' },
  GAME_COMPLETED: { ar: 'إكمال لعبة', en: 'Game completed' },
  GAME_ACHIEVEMENT: { ar: 'إنجاز في لعبة', en: 'Game achievement' },
  DAILY_CHALLENGE: { ar: 'تحدي اليوم', en: 'Daily challenge' },
  REFERRAL: { ar: 'إحالة', en: 'Referral' },
  REFERRAL_JOIN: { ar: 'مكافأة انضمام بدعوة', en: 'Invite join bonus' },
  ADMIN_ADJUSTMENT: { ar: 'تعديل إداري', en: 'Admin adjustment' },
  REDEMPTION: { ar: 'استبدال', en: 'Redemption' },
  TASK_REWARD: { ar: 'مكافأة مهمة', en: 'Task reward' },
  AD_REWARDED: { ar: 'مكافأة إعلان', en: 'Ad reward' }
};

export default function WalletClient({ lang }: { lang: 'ar' | 'en' }) {
  const ar = lang === 'ar';
  const L = (a: string, e: string) => (ar ? a : e);
  const fmtMoney = (cents: number, currency = 'EGP') => money(cents, currency, ar ? 'ar-EG-u-nu-latn' : 'en-US');
  const [points, setPoints] = useState<Points | null>(null);
  const [earnings, setEarnings] = useState<Earnings | null>(null);
  // Top-up lives here now: the wallet is the one screen with every way in and
  // out of the balance, and the Play build never sees this tab at all.
  const [tab, setTab] = useState<'points' | 'earnings' | 'topup'>('points');
  // Google Play build: points stay visible, the conversion and payout routes
  // do not exist (blocked server-side in middleware), so their UI goes too.
  const play = useIsPlayBuild();
  // Creator money can be recorded in more than one currency. When it is, the
  // summed tiles would be a false number, so they are replaced by a note and
  // every entry below shows its own currency.
  const earningsCurrencies = earnings
    ? [...new Set(earnings.ledger.map((l) => (l.currency || 'EGP').toUpperCase()))].sort()
    : [];
  const mixedEarnings = earningsCurrencies.length > 1;
  const earningsCurrency = earningsCurrencies[0] ?? 'EGP';
  const [error, setError] = useState('');
  const [amount, setAmount] = useState('');
  const [method, setMethod] = useState<'vodafone_cash' | 'instapay' | 'bank_transfer' | 'wise' | 'paypal'>('vodafone_cash');
  const [reference, setReference] = useState('');
  const [busy, setBusy] = useState(false);
  const [redeemed, setRedeemed] = useState('');
  const [payoutMsg, setPayoutMsg] = useState('');

  function load() {
    api<Points>('/api/points').then(setPoints).catch((e) => setError(e instanceof ApiClientError ? e.message : L('تعذّر التحميل','Could not load')));
    api<Earnings>('/api/earnings').then(setEarnings).catch(() => null);
  }

  useEffect(load, []);

  async function redeem() {
    if (!points) return;
    setBusy(true);
    setError('');
    setRedeemed('');
    try {
      const r = await api<{ creditedEgp: number }>('/api/points/redeem', {
        method: 'POST',
        json: { points: points.balance }
      });
      setRedeemed(`${L('تم تحويل','Converted')} ${fmtEgpValue(Number(r.creditedEgp), lang)} ${L('إلى الأرباح — تلاقيها في تبويب «الأرباح». السحب متوقف لحد ما وضع التشغيل الحقيقي يتفعّل.','into your earnings — you will find them in the Earnings tab. Withdrawals are paused until live mode is enabled.')}`);
      load();
      setTab('earnings');
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : L('تعذّر التحويل','Could not convert'));
    } finally {
      setBusy(false);
    }
  }

  async function requestPayout(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError('');
    setPayoutMsg('');
    try {
      await api('/api/earnings/payout', {
        method: 'POST',
        json: {
          amountCents: Math.round(Number(amount) * 100),
          method,
          reference: reference.trim()
        }
      });
      setAmount('');
      setPayoutMsg(L('تم إرسال طلب السحب — فريق الدفع هيراجعه.','Payout request sent — the payment team will review it.'));
      load();
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : L('تعذّر إنشاء الطلب','Could not create the request'));
    } finally {
      setBusy(false);
    }
  }

  if (error && !points) {
    return (
      <div className="mx-auto max-w-2xl space-y-6">
        <PageHero kicker="FORTRESS WALLET" icon="◈" title={L('المحفظة','Wallet')} sub={L('نقاطك وأرباحك وكل حركة في مكان واحد.','Your points, earnings and every movement in one place.')} />
      <div className="panel p-6 text-center">
        <p className="text-sm text-red-300">{error}</p>
        <a href="/login" className="btn-gold mt-4">{L('تسجيل الدخول','Sign in')}</a>
      </div>
      </div>
    );
  }

  if (!points) return <div className="skeleton h-64" />;

  const pct = Math.max(0, Math.min(100, Number.isFinite(points.level.percent) ? Math.round(points.level.percent) : 0));

  return (
    <div className="space-y-6">
      <PageHero kicker="FORTRESS WALLET" icon="◈" art="/3d/hero-wallet.webp" title={L('المحفظة','Wallet')} sub={L('نقاطك وأرباحك وكل حركة في مكان واحد.','Your points, earnings and every movement in one place.')} compact />

      {/* One tab is not a choice: in the Play build the strip is not rendered at
          all, so the screen does not show a track with an empty slot in it. */}
      {!play && (
      <div className="flex gap-1 rounded-xl border border-white/10 bg-ink-900/60 p-1">
        <button onClick={() => setTab('points')} className={cn('tab flex-1', tab === 'points' && 'tab-active')}>
          {L('النقاط','Points')}
        </button>
        {!play && (
          <button onClick={() => setTab('earnings')} className={cn('tab flex-1', tab === 'earnings' && 'tab-active')}>
            {L('الأرباح','Earnings')}
          </button>
        )}
        {!play && (
          <button onClick={() => setTab('topup')} className={cn('tab flex-1', tab === 'topup' && 'tab-active')}>
            {L('شحن','Top up')}
          </button>
        )}
      </div>
      )}

      {tab === 'points' ? (
        <>
          <section id="redeem" className="panel-gold fx-rise relative overflow-hidden p-6 shadow-[0_0_50px_-20px_rgba(212,175,55,.5)]">
            <div className="pointer-events-none absolute -end-10 -top-10 h-40 w-40 rounded-full bg-gold-500/20 blur-3xl" />
            <p className="text-xs text-white/50">{L('رصيد النقاط','Points balance')}</p>
            <p className="mt-1 font-display text-4xl font-black text-gold-300">{fmtPoints(points.balance, lang)} ★</p>
            <div className="mt-4">
              <div className="flex items-center justify-between text-[11px] text-white/50">
                <span>{L('المستوى','Level')} {points.level.level}</span>
                <span>{fmtPoints(points.level.remaining, lang)} {L('نقطة للمستوى التالي','points to the next level')}</span>
              </div>
              <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-white/10">
                <div className="h-full bg-gold-sheen transition-all" style={{ width: `${pct}%` }} />
              </div>
            </div>
            <p className="mt-4 rounded-xl border border-gold-500/20 bg-ink-950/40 px-3 py-2 text-[11px] leading-relaxed text-gold-200/80">
              {play ? (ar ? PLAY_POINTS_NOTE_AR : PLAY_POINTS_NOTE_EN) : ar ? points.disclaimer : points.disclaimerEn}
              {!play && points.egpValue >= 1 && (
                <>
                  <br />
                  {L('رصيدك الحالي =','Current balance =')} {fmtEgpValue(points.egpValue, lang)}
                </>
              )}
            </p>
            {!play && (
            <button
              onClick={redeem}
              disabled={busy || points.balance < points.minRedeemPoints}
              className="btn-gold mt-3 w-full"
            >
              {busy
                ? L('جارٍ التحويل…','Converting…')
                : points.balance < points.minRedeemPoints
                  ? `${fmtPoints(points.minRedeemPoints - points.balance, lang)} ${L('نقطة أكثر للتحويل','more points to convert')}`
                  : `${L('حوّل','Convert')} ${fmtPoints(points.balance, lang)} ${L('نقطة إلى','points into')} ${fmtEgpValue(points.egpValue, lang)}`}
            </button>
            )}
            {redeemed && (
              <p className="mt-2 text-center text-[11px] text-emerald-300">{redeemed}</p>
            )}
          </section>

          <a href="/tasks" className="btn-ghost w-full">🎯 {L('المهام اليومية والمكافآت','Daily tasks and rewards')}</a>

          {!play && (
            <button onClick={() => setTab('topup')} className="btn-ghost w-full">💳 {L('اشحن رصيدك بفلوس','Top up with money')}</button>
          )}

          <RewardedAdCard onCredited={load} />

          <section className="panel p-5">
            <h2 className="heading text-lg">{L('إزاي تزوّد رصيدك؟','How to raise your balance')}</h2>
            <p className="mt-1 text-[11px] text-white/45">
              {L('كل حركة بتتسجّل في سجل النقاط تحت، والرصيد بيتحدّث فورًا.','Every movement is recorded in the points log below, and the balance updates immediately.')}
            </p>
            <div className="mt-4 space-y-2">
              {[
                [L('شاهد فيديو لمدة 15 ثانية أو أكثر','Watch a video for 15 seconds or more'), '+2 ★'],
                [L('الدخول اليومي','Daily login'), '+5 ★'],
                [L('انشر فيديو','Publish a video'), '+20 ★'],
                [L('التعليقات والإعجابات على فيديوهاتك','Comments and likes on your videos'), L('+1 ★ لكل واحد','+1 ★ each')],
                [L('أكمل لعبة أو تحدي اليوم','Finish a game or the daily challenge'), L('+10 إلى +25 ★','+10 to +25 ★')],
                [L('دعوة صديق للمنصة','Invite a friend'), '+50 ★']
              ].map(([label, value]) => (
                <div key={label} className="flex items-center justify-between rounded-xl border border-white/[0.06] bg-ink-900/50 px-3 py-2.5">
                  <span className="text-[12px] text-white/70">{label}</span>
                  <span className="shrink-0 text-[12px] font-bold text-gold-300">{value}</span>
                </div>
              ))}
            </div>
            <AdsterraSmartlink className="btn-ghost mt-3 w-full">{L('اكتشف عروضًا أخرى','Discover more offers')}</AdsterraSmartlink>
            <p className="mt-3 text-[10px] leading-relaxed text-white/35">
              {L('الحد اليومي للمشاهدة 400 نقطة، وللألعاب 150 نقطة — عشان المكافأة تفضل متاحة للجميع وماتتستغلّش.','Daily caps: 400 points for watching and 150 for games, so the reward stays available to everyone and cannot be farmed.')}
            </p>
          </section>

          {points.achievements.length > 0 && (
            <section>
              <h2 className="heading mb-3 text-xl">{L('الإنجازات','Achievements')}</h2>
              <div className="grid gap-2 sm:grid-cols-2">
                {points.achievements.map((a) => (
                  <div key={a.id} className="flex items-center gap-3 rounded-xl border border-white/[0.06] bg-ink-850/60 p-3">
                    <span className="grid h-9 w-9 place-items-center rounded-lg bg-gold-500/12 text-gold-300">🏅</span>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-white">{ar ? a.achievement.titleAr : a.achievement.titleEn}</p>
                      <p className="truncate text-[11px] text-white/40">{ar && <>{a.achievement.description} · </>}+{a.achievement.points}</p>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}

          <section>
            <h2 className="heading mb-3 text-xl">{L('سجل النقاط','Points log')}</h2>
            <div className="panel divide-y divide-white/[0.05]">
              {points.ledger.length === 0 && <p className="p-5 text-center text-xs text-white/40">{L('لا حركات بعد.','No movements yet.')}</p>}
              {points.ledger.map((l) => (
                <div key={l.id} className="flex items-center justify-between px-4 py-3">
                  <div>
                    <p className="text-sm text-white/85">{REASON_LABEL[l.reason]?.[lang] || l.reason}</p>
                    {/* A row that was not earned says so, right where it is read. */}
                    {l.note && <p className="text-[10px] leading-relaxed text-amber-300/70">{ar ? l.note : (NOTE_EN[l.note] ?? l.note)}</p>}
                    <p className="text-[10px] text-white/35">{ago(l.createdAt, lang)}</p>
                  </div>
                  <div className="text-end">
                    <p className={cn('text-sm font-bold', l.amount >= 0 ? 'text-gold-300' : 'text-red-300')}>
                      {l.amount >= 0 ? '+' : '-'}{fmtPoints(Math.abs(l.amount), 'ar')}
                    </p>
                    <p className="text-[10px] text-white/30">{L('الرصيد','Balance')} {fmtPoints(l.balanceAfter, lang)}</p>
                  </div>
                </div>
              ))}
            </div>
          </section>
        </>
      ) : tab === 'topup' ? (
        <TopUpPanel />
      ) : (
        <>
          {!earnings ? (
            <div className="skeleton h-40" />
          ) : (
            <>
              {mixedEarnings ? (
                <section className="panel p-4">
                  <p className="text-sm font-bold text-amber-300">{L('أرباحك مسجّلة بأكثر من عملة','Your earnings are recorded in more than one currency')} ({earningsCurrencies.join(' / ')})</p>
                  <p className="mt-1 text-[11px] leading-relaxed text-white/55">
                    {L('مش بنعرض أرقام مجمّعة هنا لأن جمع مبالغ بعملات مختلفة يطلع رقم غلط. كل قيد في «سجل الأرباح» تحت معروض بعملته.','We do not show a combined figure here, because adding amounts in different currencies gives a wrong number. Every entry in the earnings log below is shown in its own currency.')}
                  </p>
                </section>
              ) : (
                <section className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                  {[
                    [L('معلّق','Pending'), earnings.summary.pendingCents],
                    [L('موثّق','Verified'), earnings.summary.verifiedCents],
                    [L('معتمد','Approved'), earnings.summary.approvedCents],
                    [L('قابل للصرف','Payable'), earnings.summary.payableCents],
                    [L('مدفوع','Paid'), earnings.summary.paidCents],
                    [L('الإجمالي','Lifetime'), earnings.summary.lifetimeCents]
                  ].map(([label, cents]) => (
                    <div key={label as string} className="stat">
                      <p className="text-[10px] text-white/40">{label}</p>
                      <p className="mt-1 text-lg font-bold text-gold-300">{fmtMoney(cents as number, earningsCurrency)}</p>
                    </div>
                  ))}
                </section>
              )}

              <section className="panel p-5">
                <h2 className="font-display text-base font-bold text-white">{L('طلب سحب','Payout request')}</h2>
                <p className="mt-1 text-[11px] leading-relaxed text-white/45">
                  {L('السحب متوقف لحد ما وضع التشغيل الحقيقي يتفعّل. التحويل من النقاط لرصيد الأرباح هو اللي شغّال دلوقتي.','Withdrawals are paused until live mode is enabled. Converting points into your earnings balance is what works today.')}
                </p>
                <p className="mt-2 text-xs text-white/60">
                  {L('المتاح للسحب الآن:','Available to withdraw:')}{' '}
                  <span className="font-bold text-gold-300">
                    {mixedEarnings ? L('قيد المراجعة — الأرباح بأكثر من عملة','Under review — earnings in more than one currency') : fmtMoney(earnings.availableCents, earningsCurrency)}
                  </span>
                </p>
                {earnings.availableCents >= earnings.minPayoutCents ? (
                <form onSubmit={requestPayout} className="mt-3 space-y-2">
                  <select value={method} onChange={(e) => setMethod(e.target.value as typeof method)} className="input">
                    <option value="vodafone_cash">{L('فودافون كاش','Vodafone Cash')}</option>
                    <option value="instapay">{L('إنستاباي','InstaPay')}</option>
                    <option value="bank_transfer">{L('تحويل بنكي','Bank transfer')}</option>
                    <option value="wise">Wise</option>
                    <option value="paypal">PayPal</option>
                  </select>
                  <input
                    value={reference}
                    onChange={(e) => setReference(e.target.value)}
                    className="input"
                    placeholder={
                      method === 'vodafone_cash' ? L('رقم فودافون كاش','Vodafone Cash number')
                      : method === 'instapay' ? L('عنوان إنستاباي (IPA)','InstaPay address (IPA)')
                      : method === 'bank_transfer' ? L('رقم الحساب / IBAN','Account number / IBAN')
                      : method === 'wise' ? L('بريد Wise','Wise email')
                      : L('بريد PayPal','PayPal email')
                    }
                  />
                  <div className="grid grid-cols-[1fr_auto] gap-2">
                    <input
                      type="number"
                      min={earnings.minPayoutCents / 100}
                      max={
                        (earnings.dailyWithdrawCapCents > 0
                          ? Math.min(earnings.availableCents, Math.max(0, earnings.dailyWithdrawCapCents - earnings.withdrawn24hCents))
                          : earnings.availableCents) / 100
                      }
                      step="0.01"
                      value={amount}
                      onChange={(e) => setAmount(e.target.value)}
                      className="input"
                      placeholder={`${L('الحد الأدنى','Minimum')} ${fmtMoney(earnings.minPayoutCents)}`}
                    />
                    <button
                      disabled={busy || mixedEarnings || !amount || reference.trim().length < 3 || earnings.availableCents < earnings.minPayoutCents}
                      className="btn-gold"
                    >
                      {L('إرسال','Send')}
                    </button>
                  </div>
                  {payoutMsg && <p className="text-[11px] text-emerald-300">{payoutMsg}</p>}
                  {earnings.dailyWithdrawCapCents > 0 && (
                    <p className="text-[11px] text-white/40">
                      {L('الحد الأقصى للسحب','Withdrawal cap')} {fmtMoney(earnings.dailyWithdrawCapCents)} {L('كل 24 ساعة.','every 24 hours.')}
                      {earnings.withdrawn24hCents > 0
                        ? ` ${L('سحبت','You withdrew')} ${fmtMoney(earnings.withdrawn24hCents)} ${L('خلال آخر 24 ساعة.','in the last 24 hours.')}`
                        : ''}
                    </p>
                  )}
                </form>
                ) : (
                  <p className="mt-3 rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2 text-[11px] leading-relaxed text-white/50">
                    {L('مفيش رصيد أرباح كافي للسحب لسه. أقل مبلغ للسحب','No earnings balance to withdraw yet. The minimum payout is')} {egp(earnings.minPayoutCents, lang)}{L('، والتحويل من النقاط هو اللي بيوصل ليه.','. Converting points is what gets you there.')}
                  </p>
                )}
                {earnings.availableCents < earnings.minPayoutCents && (
                  <p className="mt-2 text-[11px] text-white/40">
                    {L('تحتاج','You need')} {fmtMoney(earnings.minPayoutCents - earnings.availableCents)} {L('إضافية للوصول للحد الأدنى.','more to reach the minimum.')}
                  </p>
                )}
                {error && <p className="mt-2 text-xs text-red-300">{error}</p>}
              </section>

              <section>
                <h2 className="heading mb-3 text-xl">{L('سجل الأرباح','Earnings log')}</h2>
                <div className="panel divide-y divide-white/[0.05]">
                  {earnings.ledger.length === 0 && (
                    <div className="p-6 text-center">
                      <p className="text-xs text-white/40">{L('لا أرباح مسجّلة بعد.','No earnings recorded yet.')}</p>
                      <p className="mt-1 text-[11px] text-white/30">
                        {L('حوّل نقاطك إلى أرباح من تبويب «النقاط» — كل 100 نقطة = 1.00 ج.م.','Convert your points into earnings from the Points tab — every 100 points = 1.00 ج.م.')}
                      </p>
                      <button onClick={() => setTab('points')} className="btn btn-ghost mt-3 h-8 px-3 text-xs">
                        {L('الذهاب إلى النقاط','Go to points')}
                      </button>
                    </div>
                  )}
                  {earnings.ledger.map((l) => (
                    <div key={l.id} className="flex items-center justify-between px-4 py-3">
                      <div>
                        <p className="text-sm text-white/85">{l.campaign?.name || l.reason}</p>
                        <p className="text-[10px] text-white/35">{ago(l.createdAt, lang)}</p>
                      </div>
                      <div className="text-end">
                        <p className="text-sm font-bold text-gold-300">{fmtMoney(l.amountCents, l.currency || 'EGP')}</p>
                        <span className="chip text-[9px]">{l.status}</span>
                      </div>
                    </div>
                  ))}
                </div>
              </section>

              {earnings.payouts.length > 0 && (
                <section>
                  <h2 className="heading mb-3 text-xl">{L('طلبات الصرف','Payout requests')}</h2>
                  <div className="panel divide-y divide-white/[0.05]">
                    {earnings.payouts.map((p) => (
                      <div key={p.id} className="flex items-center justify-between px-4 py-3">
                        <div>
                          <p className="text-sm text-white/85">{fmtMoney(p.amountCents, p.currency || 'EGP')}</p>
                          <p className="text-[10px] text-white/35">{ago(p.requestedAt)}</p>
                        </div>
                        <span className="chip text-[9px]">{p.status}</span>
                      </div>
                    ))}
                  </div>
                </section>
              )}
            </>
          )}
        </>
      )}
    </div>
  );
}
