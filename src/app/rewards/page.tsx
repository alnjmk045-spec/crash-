'use client';
import { PageHero } from '@/components/PageHero';
import { POINTS_RULES, POINTS_PER_EGP } from '@/lib/points';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { AdsterraNativeBanner } from '@/components/Adsterra';
import Link from 'next/link';
import { api, ApiClientError } from '@/lib/client';
import { VIP_TIERS, vipProgress } from '@/lib/levels';

type Balances = { PLAY: number; DEMO: number; REWARD: number; CASH: number };

type WalletPayload = {
  balances: Balances;
  dailyDemo: { amount: number; cap: number };
  note: string;
  noteEn: string;
};

type PointsPayload = {
  balance: number;
  achievements: { id: string; unlockedAt: string; achievement: { titleAr: string; description: string; points: number } }[];
  equippedFrame: string | null;
  frames: { code: string; nameAr: string; nameEn: string; ring: string; unlockHintAr: string; unlockHintEn: string; unlocked: boolean }[];
};

type ReferralPayload = {
  code: string;
  link: string;
  total: number;
  active: number;
  pointsEarned: number;
  rewards: { signup: number; active: number; joinBonus: number };
};

type DailyResult = { granted: boolean; amount: number; balance?: number; reason?: string };

const TXT = {
  ar: {
    kicker: 'مركز المكافآت',
    title: 'مكافآتك في مكان واحد',
    sub: 'أربع محافظ منفصلة، ومكافآت يومية وإنجازات وعضويات VIP ودعوات — كل شيء موثّق ومعروض بشفافية.',
    ledgers: 'المحافظ الأربع',
    play: 'رصيد اللعب',
    demo: 'الرصيد التجريبي',
    reward: 'نقاط المكافآت',
    cash: 'الرصيد النقدي',
    playNote: 'نقاط تُستخدم داخل الألعاب والأنشطة.',
    demoNote: 'رصيد تجريبي مجاني — غير قابل للسحب.',
    rewardNote: 'نقاط المكافآت القابلة للتحويل.',
    daily: 'المكافأة اليومية',
    dailySub: 'احصل على رصيد تجريبي مجاني كل 24 ساعة.',
    claim: 'استلم المكافأة',
    claiming: 'جارٍ الاستلام…',
    claimed: 'تم استلام مكافأة اليوم',
    claimOk: 'تمت إضافة الرصيد التجريبي.',
    claimWait: 'استلمت مكافأتك بالفعل اليوم — عُد بعد 24 ساعة.',
    cap: 'الحد الأقصى للرصيد التجريبي',
    achievements: 'مكافآت الإنجازات',
    achievementsSub: 'إنجازات مفتوحة تلقائيًا حسب نشاطك.',
    frames: 'إطارات الصورة',
    framesSub: 'إطارات تفتحها بإنجازاتك ومستواك، وتظهر حول صورتك في كل مكان.',
    equip: 'تجهيز',
    equipped: 'مجهز',
    locked: 'مقفل',
    unequip: 'إزالة',
    noAch: 'لم تفتح أي إنجاز بعد — ابدأ اللعب أو النشر لتفتح أول إنجاز.',
    vip: 'مكافآت VIP',
    vipSub: 'كل مستوى يرفع مضاعف النقاط ويفتح مزايا إضافية.',
    vipCurrent: 'مستواك الحالي',
    vipNone: 'لم تصل لأي مستوى VIP بعد',
    vipNext: 'المستوى القادم',
    vipMax: 'وصلت لأعلى مستوى',
    progress: 'التقدم',
    points: 'نقطة',
    multiplier: 'مضاعف',
    viewVip: 'عرض كل المستويات',
    referral: 'مكافآت الإحالة',
    referralSub: 'ادعُ أصدقاءك واحصل على نقاط عند التسجيل وعند النشاط.',
    yourCode: 'كود الدعوة',
    copy: 'نسخ',
    copied: 'تم النسخ',
    invited: 'مدعوون',
    activeInvites: 'نشطون',
    earned: 'نقاط مكتسبة',
    signupReward: 'مكافأة التسجيل',
    activeReward: 'مكافأة النشاط',
    invitePage: 'صفحة الدعوات',
    history: 'آخر الحركات',
    allHistory: 'كل الحركات',
    loading: 'جارٍ التحميل…',
    signIn: 'سجّل الدخول لعرض مكافآتك.',
    signInCta: 'تسجيل الدخول',
    error: 'تعذّر تحميل بيانات المكافآت.'
  },
  en: {
    kicker: 'Reward centre',
    title: 'All your rewards, one place',
    sub: 'Four separate ledgers plus daily rewards, achievements, VIP bonuses and referrals — all documented and shown transparently.',
    ledgers: 'The four ledgers',
    play: 'Play balance',
    demo: 'Demo balance',
    reward: 'Reward points',
    cash: 'Cash balance',
    playNote: 'Points used inside games and activities.',
    demoNote: 'Free demo credit, not withdrawable.',
    rewardNote: 'Reward points convertible to value.',
    daily: 'Daily reward',
    dailySub: 'Collect free demo credit every 24 hours.',
    claim: 'Claim reward',
    claiming: 'Claiming…',
    claimed: 'Claimed today',
    claimOk: 'Demo credit added.',
    claimWait: 'You already claimed today — come back in 24 hours.',
    cap: 'Demo balance cap',
    achievements: 'Achievement rewards',
    achievementsSub: 'Achievements unlock automatically from your activity.',
    frames: 'Avatar frames',
    framesSub: 'Frames unlocked by your achievements and level, shown around your avatar everywhere.',
    equip: 'Equip',
    equipped: 'Equipped',
    locked: 'Locked',
    unequip: 'Remove',
    noAch: 'No achievements yet — play or publish to unlock your first one.',
    vip: 'VIP bonuses',
    vipSub: 'Each level raises your points multiplier and unlocks extra benefits.',
    vipCurrent: 'Your level',
    vipNone: 'No VIP level yet',
    vipNext: 'Next level',
    vipMax: 'Top level reached',
    progress: 'Progress',
    points: 'pts',
    multiplier: 'multiplier',
    viewVip: 'View all levels',
    referral: 'Referral rewards',
    referralSub: 'Invite friends and earn points on sign-up and on activity.',
    yourCode: 'Invite code',
    copy: 'Copy',
    copied: 'Copied',
    invited: 'Invited',
    activeInvites: 'Active',
    earned: 'Points earned',
    signupReward: 'Sign-up reward',
    activeReward: 'Activity reward',
    invitePage: 'Invite page',
    history: 'Recent activity',
    allHistory: 'All activity',
    loading: 'Loading…',
    signIn: 'Sign in to see your rewards.',
    signInCta: 'Sign in',
    error: 'Could not load reward data.'
  }
} as const;

const n = (v: number) => new Intl.NumberFormat('en-US').format(Math.round(v || 0));

export default function RewardsPage() {
  const [lang, setLang] = useState<'ar' | 'en'>('ar');
  const [wallet, setWallet] = useState<WalletPayload | null>(null);
  const [points, setPoints] = useState<PointsPayload | null>(null);
  const [referral, setReferral] = useState<ReferralPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState('');
  const [needAuth, setNeedAuth] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const [copied, setCopied] = useState(false);
  const [frameBusy, setFrameBusy] = useState(false);

  async function equipFrame(frame: string | null) {
    setFrameBusy(true);
    try {
      await api('/api/profile/frame', { method: 'POST', body: JSON.stringify({ frame }) });
      setPoints((p) => (p ? { ...p, equippedFrame: frame } : p));
    } catch {
      /* locked frame or network error: leave state unchanged */
    } finally {
      setFrameBusy(false);
    }
  }

  useEffect(() => {
    setLang(document.documentElement.lang === 'en' ? 'en' : 'ar');
  }, []);

  const t = TXT[lang];

  const load = useCallback(async () => {
    setLoading(true);
    setErr('');
    try {
      const [w, p, r] = await Promise.all([
        api<WalletPayload>('/api/wallet'),
        api<PointsPayload>('/api/points'),
        api<ReferralPayload>('/api/referral').catch(() => null)
      ]);
      setWallet(w);
      setPoints(p);
      setReferral(r);
    } catch (e) {
      if (e instanceof ApiClientError && (e.status === 401 || e.status === 403)) {
        setNeedAuth(true);
      } else {
        setErr(e instanceof ApiClientError ? e.message : TXT[lang].error);
      }
    } finally {
      setLoading(false);
    }
  }, [lang]);

  useEffect(() => {
    void load();
  }, [load]);

  async function claimDaily() {
    setBusy(true);
    setErr('');
    setMsg('');
    try {
      const r = await api<DailyResult>('/api/wallet/daily', { method: 'POST' });
      setMsg(r.granted ? t.claimOk : t.claimWait);
      await load();
    } catch (e) {
      setErr(e instanceof ApiClientError ? e.message : t.error);
    } finally {
      setBusy(false);
    }
  }

  async function copyCode() {
    if (!referral) return;
    try {
      await navigator.clipboard.writeText(referral.code);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      /* clipboard unavailable */
    }
  }

  const vip = useMemo(() => vipProgress(points?.balance ?? 0), [points?.balance]);

  if (loading) {
    return <div className="mx-auto max-w-6xl px-4 py-16 text-center text-sm text-muted">{t.loading}</div>;
  }

  if (needAuth) {
    return (
      <div className="mx-auto flex min-h-[60vh] max-w-2xl flex-col justify-center gap-4 px-4 py-8">
        <PageHero kicker={t.kicker} icon="★" title={t.title} sub={t.sub} />
        <div className="panel p-5">
          <h2 className="text-base font-bold text-white">{t.signIn}</h2>
          <ul className="mt-3 space-y-2 text-xs leading-relaxed text-white/60">
            <li>• {POINTS_RULES.VIDEO_WATCHED} نقطة على كل فيديو مؤهل تشوفه، وبحد أقصى {POINTS_RULES.MAX_DAILY_WATCH_POINTS} نقطة في اليوم.</li>
            <li>• {POINTS_RULES.GAME_COMPLETED} نقطة على كل لعبة تخلصها، وبحد أقصى {POINTS_RULES.MAX_DAILY_GAME_POINTS} نقطة في اليوم.</li>
            <li>• النقاط بتتجمع في المحفظة، وكل {POINTS_PER_EGP} نقطة = 1 جنيه عند التحويل.</li>
          </ul>
          <Link href="/login" className="btn btn-gold mt-4 inline-block">
            {t.signInCta}
          </Link>
        </div>
      </div>
    );
  }

  const b = wallet?.balances ?? { PLAY: 0, DEMO: 0, REWARD: 0, CASH: 0 };

  const cards = [
    { key: 'PLAY', label: t.play, value: b.PLAY, note: t.playNote, icon: '★', accent: 'text-gold' },
    { key: 'DEMO', label: t.demo, value: b.DEMO, note: t.demoNote, icon: '◈', accent: 'text-sky-300' },
    { key: 'REWARD', label: t.reward, value: b.REWARD, note: t.rewardNote, icon: '✦', accent: 'text-emerald-300' },
    { key: 'CASH', label: t.cash, value: b.CASH, icon: '¤', accent: 'text-white/60' }
  ];

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6">
      <div className="mb-8"><PageHero kicker={t.kicker} icon="★" title={t.title} sub={t.sub} /></div>

      {err ? (
        <div className="mb-4 rounded-xl border border-red-500/40 bg-red-500/10 px-4 py-3 text-sm text-red-300">{err}</div>
      ) : null}
      {msg ? (
        <div className="mb-4 rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-300">
          {msg}
        </div>
      ) : null}

      <section>
        <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-white/50">{t.ledgers}</h2>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {cards.map((c) => (
            <div key={c.key} className="rounded-2xl border border-white/10 bg-panel p-4">
              <div className="flex items-center justify-between">
                <span className="text-[11px] uppercase tracking-wide text-white/45">{c.label}</span>
                <span className={`text-lg ${c.accent}`}>{c.icon}</span>
              </div>
              <p className="mt-2 text-2xl font-semibold text-white">{n(c.value)}</p>
              <p className="mt-1 text-[11px] leading-relaxed text-white/35">{c.note}</p>
            </div>
          ))}
        </div>
      </section>

      <div className="mt-6 grid gap-4 lg:grid-cols-2">
        <section className="rounded-2xl border border-gold/25 bg-gradient-to-br from-gold/10 to-transparent p-5">
          <h2 className="text-lg font-semibold text-white">{t.daily}</h2>
          <p className="mt-1 text-sm text-muted">{t.dailySub}</p>
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={claimDaily}
              disabled={busy}
              className="rounded-xl bg-gold px-5 py-2.5 text-sm font-semibold text-black transition hover:bg-goldLight disabled:opacity-50"
            >
              {busy ? t.claiming : t.claim}
            </button>
            <span className="text-xs text-white/45">
              +{n(wallet?.dailyDemo.amount ?? 0)} · {t.cap} {n(wallet?.dailyDemo.cap ?? 0)}
            </span>
          </div>
        </section>

        <section className="rounded-2xl border border-white/10 bg-panel p-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="text-lg font-semibold text-white">{t.vip}</h2>
              <p className="mt-1 text-sm text-muted">{t.vipSub}</p>
            </div>
            <Link href="/vip" className="shrink-0 text-xs font-medium text-gold hover:underline">
              {t.viewVip}
            </Link>
          </div>
          <div className="mt-4">
            <p className="text-sm text-white">
              {vip.tier ? (lang === 'ar' ? vip.tier.name : vip.tier.nameEn) : t.vipNone}
            </p>
            <div className="mt-2 h-2 overflow-hidden rounded-full bg-white/10">
              <div className="h-full rounded-full bg-gold" style={{ width: `${vip.percent}%` }} />
            </div>
            <div className="mt-2 flex justify-between text-[11px] text-white/45">
              <span>
                {t.progress} {vip.percent}%
              </span>
              <span>
                {vip.isMax
                  ? t.vipMax
                  : `${n(vip.remaining)} ${t.points} → ${t.vipNext} ${vip.nextTier ? `VIP ${vip.nextTier.level}` : ''}`}
              </span>
            </div>
            <p className="mt-2 text-[11px] text-gold/70">
              ×{vip.multiplier} {t.multiplier}
            </p>
          </div>
          <div className="mt-4 flex flex-wrap gap-1.5">
            {VIP_TIERS.map((tier) => (
              <span
                key={tier.level}
                className={`rounded-full border px-2.5 py-1 text-[10px] ${
                  vip.level >= tier.level
                    ? 'border-gold/50 bg-gold/15 text-gold'
                    : 'border-white/10 text-white/35'
                }`}
              >
                VIP {tier.level}
              </span>
            ))}
          </div>
        </section>
      </div>

      <div className="mt-6 grid gap-4 lg:grid-cols-2">
        <section className="rounded-2xl border border-white/10 bg-panel p-5">
          <h2 className="text-lg font-semibold text-white">{t.achievements}</h2>
          <p className="mt-1 text-sm text-muted">{t.achievementsSub}</p>
          {points && points.achievements.length > 0 ? (
            <ul className="mt-4 space-y-2">
              {points.achievements.slice(0, 6).map((a) => (
                <li key={a.id} className="flex items-center justify-between gap-3 rounded-xl border border-white/10 bg-black/30 px-3 py-2">
                  <div className="min-w-0">
                    <p className="truncate text-sm text-white">{a.achievement.titleAr}</p>
                    <p className="truncate text-[11px] text-white/40">{a.achievement.description}</p>
                  </div>
                  <span className="shrink-0 rounded-full bg-gold/15 px-2 py-0.5 text-[11px] font-semibold text-gold">
                    +{n(a.achievement.points)}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-4 text-sm text-white/40">{t.noAch}</p>
          )}
        </section>

        <section className="rounded-2xl border border-white/10 bg-panel p-5">
          <h2 className="text-lg font-semibold text-white">{t.frames}</h2>
          <p className="mt-1 text-sm text-muted">{t.framesSub}</p>
          <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3">
            {(points?.frames ?? []).map((f) => (
              <button
                key={f.code}
                disabled={!f.unlocked || frameBusy}
                onClick={() => equipFrame(points?.equippedFrame === f.code ? null : f.code)}
                className={`flex flex-col items-center gap-2 rounded-xl border px-3 py-3 text-center transition ${
                  points?.equippedFrame === f.code
                    ? 'border-gold-500/60 bg-gold-500/10'
                    : f.unlocked
                      ? 'border-white/10 bg-black/30 hover:border-gold-500/30'
                      : 'border-white/5 bg-black/20 opacity-50'
                }`}
              >
                <span className={`inline-flex h-10 w-10 rounded-full bg-gradient-to-br p-[3px] ${f.ring}`}>
                  <span className="h-full w-full rounded-full bg-ink-800" />
                </span>
                <span className="text-xs font-semibold text-white">{lang === 'ar' ? f.nameAr : f.nameEn}</span>
                <span className="text-[10px] text-white/40">
                  {points?.equippedFrame === f.code ? t.equipped : f.unlocked ? t.equip : `${t.locked} · ${lang === 'ar' ? f.unlockHintAr : f.unlockHintEn}`}
                </span>
              </button>
            ))}
          </div>
        </section>

        <section className="rounded-2xl border border-white/10 bg-panel p-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="text-lg font-semibold text-white">{t.referral}</h2>
              <p className="mt-1 text-sm text-muted">{t.referralSub}</p>
            </div>
            <Link href="/invite" className="shrink-0 text-xs font-medium text-gold hover:underline">
              {t.invitePage}
            </Link>
          </div>
          {referral ? (
            <>
              <div className="mt-4 flex items-center gap-2">
                <code className="rounded-lg border border-white/15 bg-black/40 px-3 py-2 text-sm tracking-widest text-gold">
                  {referral.code}
                </code>
                <button
                  type="button"
                  onClick={copyCode}
                  className="rounded-lg border border-white/15 px-3 py-2 text-xs text-white/80 transition hover:border-gold/50 hover:text-gold"
                >
                  {copied ? t.copied : t.copy}
                </button>
              </div>
              <dl className="mt-4 grid grid-cols-3 gap-2 text-center">
                {[
                  [t.invited, referral.total],
                  [t.activeInvites, referral.active],
                  [t.earned, referral.pointsEarned]
                ].map(([label, value]) => (
                  <div key={String(label)} className="rounded-xl border border-white/10 bg-black/30 py-2">
                    <dt className="text-[10px] uppercase tracking-wide text-white/40">{label}</dt>
                    <dd className="text-base font-semibold text-white">{n(Number(value))}</dd>
                  </div>
                ))}
              </dl>
              <p className="mt-3 text-[11px] text-white/35">
                {t.signupReward}: +{n(referral.rewards.signup)} · {t.activeReward}: +{n(referral.rewards.active)}
              </p>
            </>
          ) : (
            <p className="mt-4 text-sm text-white/40">—</p>
          )}
        </section>
      </div>

      <div className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/10 bg-panel px-5 py-4">
        <p className="text-xs text-white/40">{wallet ? (lang === 'ar' ? wallet.note : wallet.noteEn) : ''}</p>
        <Link href="/account/transactions" className="text-xs font-medium text-gold hover:underline">
          {t.allHistory}
        </Link>
      </div>

      <AdsterraNativeBanner className="mt-6" />
    </div>
  );
}
