'use client';
import { PageHero } from '@/components/PageHero';
import { points as fmtPoints, egpValue as fmtEgpValue, egp } from '@/lib/format/money';

import { useEffect, useState } from 'react';
import { api, money, ago, ApiClientError } from '@/lib/client';
import { cn } from '@/lib/utils';
import { RewardedAdCard } from '@/components/RewardedAdCard';
import { AdsterraSmartlink } from '@/components/Adsterra';

type Points = {
  balance: number;
  level: { level: number; currentFloor: number; nextThreshold: number; percent: number; remaining: number };
  ledger: { id: string; amount: number; reason: string; note: string | null; balanceAfter: number; createdAt: string }[];
  achievements: { id: string; unlockedAt: string; achievement: { titleAr: string; description: string; points: number } }[];
  disclaimer: string;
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

const REASON_AR: Record<string, string> = {
  SIGNUP_BONUS: 'مكافأة التسجيل',
  DAILY_LOGIN: 'دخول يومي',
  VIDEO_PUBLISHED: 'نشر فيديو',
  VIDEO_LIKE_RECEIVED: 'إعجاب على فيديو',
  COMMENT_RECEIVED: 'تعليق على فيديو',
  GAME_COMPLETED: 'إكمال لعبة',
  GAME_ACHIEVEMENT: 'إنجاز في لعبة',
  DAILY_CHALLENGE: 'تحدي اليوم',
  REFERRAL: 'إحالة',
  REFERRAL_JOIN: 'مكافأة انضمام بدعوة',
  ADMIN_ADJUSTMENT: 'تعديل إداري',
  REDEMPTION: 'استبدال',
  TASK_REWARD: 'مكافأة مهمة',
  AD_REWARDED: 'مكافأة إعلان'
};

export default function WalletClient() {
  const [points, setPoints] = useState<Points | null>(null);
  const [earnings, setEarnings] = useState<Earnings | null>(null);
  const [tab, setTab] = useState<'points' | 'earnings'>('points');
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
    api<Points>('/api/points').then(setPoints).catch((e) => setError(e instanceof ApiClientError ? e.message : 'تعذّر التحميل'));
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
      setRedeemed(`تم تحويل ${r.creditedEgp} جنيه إلى الأرباح — اطلب الصرف من تبويب «الأرباح».`);
      load();
      setTab('earnings');
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'تعذّر التحويل');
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
      setPayoutMsg('تم إرسال طلب السحب ✅ هيتم التحويل خلال ٢٤–٤٨ ساعة.');
      load();
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'تعذّر إنشاء الطلب');
    } finally {
      setBusy(false);
    }
  }

  if (error && !points) {
    return (
      <div className="mx-auto max-w-2xl space-y-6">
        <PageHero kicker="FORTRESS WALLET" icon="◈" title="المحفظة" sub="نقاطك وأرباحك وكل حركة في مكان واحد." />
      <div className="panel p-6 text-center">
        <p className="text-sm text-red-300">{error}</p>
        <a href="/login" className="btn-gold mt-4">تسجيل الدخول</a>
      </div>
      </div>
    );
  }

  if (!points) return <div className="skeleton h-64" />;

  const pct = Math.max(0, Math.min(100, Number.isFinite(points.level.percent) ? Math.round(points.level.percent) : 0));

  return (
    <div className="space-y-6">
      <PageHero kicker="FORTRESS WALLET" icon="◈" title="المحفظة" sub="نقاطك وأرباحك وكل حركة في مكان واحد." compact />

      <div className="flex gap-1 rounded-xl border border-white/10 bg-ink-900/60 p-1">
        <button onClick={() => setTab('points')} className={cn('tab flex-1', tab === 'points' && 'tab-active')}>
          النقاط
        </button>
        <button onClick={() => setTab('earnings')} className={cn('tab flex-1', tab === 'earnings' && 'tab-active')}>
          الأرباح
        </button>
      </div>

      {tab === 'points' ? (
        <>
          <section id="redeem" className="panel-gold fx-rise relative overflow-hidden p-6 shadow-[0_0_50px_-20px_rgba(212,175,55,.5)]">
            <div className="pointer-events-none absolute -end-10 -top-10 h-40 w-40 rounded-full bg-gold-500/20 blur-3xl" />
            <p className="text-xs text-white/50">رصيد النقاط</p>
            <p className="mt-1 font-display text-4xl font-black text-gold-300">{fmtPoints(points.balance, 'ar')} ★</p>
            <div className="mt-4">
              <div className="flex items-center justify-between text-[11px] text-white/50">
                <span>المستوى {points.level.level}</span>
                <span>{fmtPoints(points.level.remaining, 'ar')} نقطة للمستوى التالي</span>
              </div>
              <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-white/10">
                <div className="h-full bg-gold-sheen transition-all" style={{ width: `${pct}%` }} />
              </div>
            </div>
            <p className="mt-4 rounded-xl border border-gold-500/20 bg-ink-950/40 px-3 py-2 text-[11px] leading-relaxed text-gold-200/80">
              {points.disclaimer}
              {points.egpValue >= 1 && (
                <>
                  <br />
                  رصيدك الحالي = {fmtEgpValue(points.egpValue, 'ar')}
                </>
              )}
            </p>
            <button
              onClick={redeem}
              disabled={busy || points.balance < points.minRedeemPoints}
              className="btn-gold mt-3 w-full"
            >
              {busy
                ? 'جارٍ التحويل…'
                : points.balance < points.minRedeemPoints
                  ? `يحتاج ${fmtPoints(points.minRedeemPoints - points.balance, 'ar')} نقطة أكثر للتحويل`
                  : `حوّل ${fmtPoints(points.balance, 'ar')} نقطة إلى ${fmtEgpValue(points.egpValue, 'ar')}`}
            </button>
            {redeemed && (
              <p className="mt-2 text-center text-[11px] text-emerald-300">{redeemed}</p>
            )}
          </section>

          <a href="/tasks" className="btn-ghost w-full">🎯 المهام اليومية والمكافآت</a>

          <a href="/topup" className="btn-ghost w-full">💳 اشحن رصيدك بفلوس</a>

          <RewardedAdCard onCredited={load} />

          <section className="panel p-5">
            <h2 className="heading text-lg">إزاي تزوّد رصيدك؟</h2>
            <p className="mt-1 text-[11px] text-white/45">
              كل حركة بتتسجّل في سجل النقاط تحت، والرصيد بيتحدّث فورًا.
            </p>
            <div className="mt-4 space-y-2">
              {[
                ['شاهد فيديو لمدة 15 ثانية أو أكثر', '+2 ★'],
                ['الدخول اليومي', '+5 ★'],
                ['انشر فيديو', '+20 ★'],
                ['التعليقات والإعجابات على فيديوهاتك', '+1 ★ لكل واحد'],
                ['أكمل لعبة أو تحدي اليوم', '+10 إلى +25 ★'],
                ['دعوة صديق للمنصة', '+50 ★']
              ].map(([label, value]) => (
                <div key={label} className="flex items-center justify-between rounded-xl border border-white/[0.06] bg-ink-900/50 px-3 py-2.5">
                  <span className="text-[12px] text-white/70">{label}</span>
                  <span className="shrink-0 text-[12px] font-bold text-gold-300">{value}</span>
                </div>
              ))}
            </div>
            <AdsterraSmartlink className="btn-ghost mt-3 w-full">اكتشف عروضًا أخرى</AdsterraSmartlink>
            <p className="mt-3 text-[10px] leading-relaxed text-white/35">
              الحد اليومي للمشاهدة 400 نقطة، وللألعاب 150 نقطة — عشان المكافأة تفضل متاحة للجميع وماتتستغلّش.
            </p>
          </section>

          {points.achievements.length > 0 && (
            <section>
              <h2 className="heading mb-3 text-xl">الإنجازات</h2>
              <div className="grid gap-2 sm:grid-cols-2">
                {points.achievements.map((a) => (
                  <div key={a.id} className="flex items-center gap-3 rounded-xl border border-white/[0.06] bg-ink-850/60 p-3">
                    <span className="grid h-9 w-9 place-items-center rounded-lg bg-gold-500/12 text-gold-300">🏅</span>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-white">{a.achievement.titleAr}</p>
                      <p className="truncate text-[11px] text-white/40">{a.achievement.description} · +{a.achievement.points}</p>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}

          <section>
            <h2 className="heading mb-3 text-xl">سجل النقاط</h2>
            <div className="panel divide-y divide-white/[0.05]">
              {points.ledger.length === 0 && <p className="p-5 text-center text-xs text-white/40">لا حركات بعد.</p>}
              {points.ledger.map((l) => (
                <div key={l.id} className="flex items-center justify-between px-4 py-3">
                  <div>
                    <p className="text-sm text-white/85">{REASON_AR[l.reason] || l.reason}</p>
                    {/* A row that was not earned says so, right where it is read. */}
                    {l.note && <p className="text-[10px] leading-relaxed text-amber-300/70">{l.note}</p>}
                    <p className="text-[10px] text-white/35">{ago(l.createdAt)}</p>
                  </div>
                  <div className="text-end">
                    <p className={cn('text-sm font-bold', l.amount >= 0 ? 'text-gold-300' : 'text-red-300')}>
                      {l.amount >= 0 ? '+' : '-'}{fmtPoints(Math.abs(l.amount), 'ar')}
                    </p>
                    <p className="text-[10px] text-white/30">الرصيد {fmtPoints(l.balanceAfter, 'ar')}</p>
                  </div>
                </div>
              ))}
            </div>
          </section>
        </>
      ) : (
        <>
          {!earnings ? (
            <div className="skeleton h-40" />
          ) : (
            <>
              {mixedEarnings ? (
                <section className="panel p-4">
                  <p className="text-sm font-bold text-amber-300">أرباحك مسجّلة بأكثر من عملة ({earningsCurrencies.join(' / ')})</p>
                  <p className="mt-1 text-[11px] leading-relaxed text-white/55">
                    مش بنعرض أرقام مجمّعة هنا لأن جمع مبالغ بعملات مختلفة يطلع رقم غلط. كل قيد في «سجل الأرباح» تحت معروض بعملته.
                  </p>
                </section>
              ) : (
                <section className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                  {[
                    ['معلّق', earnings.summary.pendingCents],
                    ['موثّق', earnings.summary.verifiedCents],
                    ['معتمد', earnings.summary.approvedCents],
                    ['قابل للصرف', earnings.summary.payableCents],
                    ['مدفوع', earnings.summary.paidCents],
                    ['الإجمالي', earnings.summary.lifetimeCents]
                  ].map(([label, cents]) => (
                    <div key={label as string} className="stat">
                      <p className="text-[10px] text-white/40">{label}</p>
                      <p className="mt-1 text-lg font-bold text-gold-300">{money(cents as number, earningsCurrency, 'ar-EG-u-nu-latn')}</p>
                    </div>
                  ))}
                </section>
              )}

              <section className="panel p-5">
                <h2 className="font-display text-base font-bold text-white">طلب سحب</h2>
                <p className="mt-1 text-[11px] leading-relaxed text-white/45">
                  السحب متوقف لحد ما وضع التشغيل الحقيقي يتفعّل. التحويل من النقاط لرصيد الأرباح هو اللي شغّال دلوقتي.
                </p>
                <p className="mt-2 text-xs text-white/60">
                  المتاح للسحب الآن:{' '}
                  <span className="font-bold text-gold-300">
                    {mixedEarnings ? 'قيد المراجعة — الأرباح بأكثر من عملة' : money(earnings.availableCents, earningsCurrency, 'ar-EG-u-nu-latn')}
                  </span>
                </p>
                {earnings.availableCents >= earnings.minPayoutCents ? (
                <form onSubmit={requestPayout} className="mt-3 space-y-2">
                  <select value={method} onChange={(e) => setMethod(e.target.value as typeof method)} className="input">
                    <option value="vodafone_cash">فودافون كاش</option>
                    <option value="instapay">إنستاباي</option>
                    <option value="bank_transfer">تحويل بنكي</option>
                    <option value="wise">Wise</option>
                    <option value="paypal">PayPal</option>
                  </select>
                  <input
                    value={reference}
                    onChange={(e) => setReference(e.target.value)}
                    className="input"
                    placeholder={
                      method === 'vodafone_cash' ? 'رقم فودافون كاش'
                      : method === 'instapay' ? 'عنوان إنستاباي (IPA)'
                      : method === 'bank_transfer' ? 'رقم الحساب / IBAN'
                      : method === 'wise' ? 'بريد Wise'
                      : 'بريد PayPal'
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
                      placeholder={`الحد الأدنى ${money(earnings.minPayoutCents, 'EGP', 'ar-EG-u-nu-latn')}`}
                    />
                    <button
                      disabled={busy || mixedEarnings || !amount || reference.trim().length < 3 || earnings.availableCents < earnings.minPayoutCents}
                      className="btn-gold"
                    >
                      إرسال
                    </button>
                  </div>
                  {payoutMsg && <p className="text-[11px] text-emerald-300">{payoutMsg}</p>}
                  {earnings.dailyWithdrawCapCents > 0 && (
                    <p className="text-[11px] text-white/40">
                      الحد الأقصى للسحب {money(earnings.dailyWithdrawCapCents, 'EGP', 'ar-EG-u-nu-latn')} كل 24 ساعة.
                      {earnings.withdrawn24hCents > 0
                        ? ` سحبت ${money(earnings.withdrawn24hCents, 'EGP', 'ar-EG-u-nu-latn')} خلال آخر 24 ساعة.`
                        : ''}
                    </p>
                  )}
                </form>
                ) : (
                  <p className="mt-3 rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2 text-[11px] leading-relaxed text-white/50">
                    مفيش رصيد أرباح كافي للسحب لسه. أقل مبلغ للسحب {egp(earnings.minPayoutCents, 'ar')}، والتحويل من النقاط هو اللي بيوصل ليه.
                  </p>
                )}
                {earnings.availableCents < earnings.minPayoutCents && (
                  <p className="mt-2 text-[11px] text-white/40">
                    تحتاج {money(earnings.minPayoutCents - earnings.availableCents, 'EGP', 'ar-EG-u-nu-latn')} إضافية للوصول للحد الأدنى.
                  </p>
                )}
                {error && <p className="mt-2 text-xs text-red-300">{error}</p>}
              </section>

              <section>
                <h2 className="heading mb-3 text-xl">سجل الأرباح</h2>
                <div className="panel divide-y divide-white/[0.05]">
                  {earnings.ledger.length === 0 && (
                    <div className="p-6 text-center">
                      <p className="text-xs text-white/40">لا أرباح مسجّلة بعد.</p>
                      <p className="mt-1 text-[11px] text-white/30">
                        حوّل نقاطك إلى أرباح من تبويب «النقاط» — كل ١٠٠ نقطة = ١ جنيه.
                      </p>
                      <button onClick={() => setTab('points')} className="btn btn-ghost mt-3 h-8 px-3 text-xs">
                        الذهاب إلى النقاط
                      </button>
                    </div>
                  )}
                  {earnings.ledger.map((l) => (
                    <div key={l.id} className="flex items-center justify-between px-4 py-3">
                      <div>
                        <p className="text-sm text-white/85">{l.campaign?.name || l.reason}</p>
                        <p className="text-[10px] text-white/35">{ago(l.createdAt)}</p>
                      </div>
                      <div className="text-end">
                        <p className="text-sm font-bold text-gold-300">{money(l.amountCents, l.currency || 'EGP', 'ar-EG-u-nu-latn')}</p>
                        <span className="chip text-[9px]">{l.status}</span>
                      </div>
                    </div>
                  ))}
                </div>
              </section>

              {earnings.payouts.length > 0 && (
                <section>
                  <h2 className="heading mb-3 text-xl">طلبات الصرف</h2>
                  <div className="panel divide-y divide-white/[0.05]">
                    {earnings.payouts.map((p) => (
                      <div key={p.id} className="flex items-center justify-between px-4 py-3">
                        <div>
                          <p className="text-sm text-white/85">{money(p.amountCents, p.currency || 'EGP', 'ar-EG-u-nu-latn')}</p>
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
